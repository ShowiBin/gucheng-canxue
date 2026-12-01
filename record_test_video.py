"""
Records a real 1280x720 MP4 gameplay test video (test_video.mp4) by driving
Microsoft Edge via Chrome DevTools Protocol (WebSocket stdlib) across native-boot
showcase segments (?demo=1, ?chapter=2&demo=2, ?chapter=3&demo=3, ?chapter=4&demo=4)
AND runs automated 4-Gate QA Acceptance Audits:
  - Gate 1: Wide architecture/horizon screenshots across Ch1..Ch4 (Zero cranes/modern landmarks)
  - Gate 2: Continuous 1.5s trigger-hold test on Slot 0, 1, 2 (strictly non-auto) + Slot 3 (crossbow)
  - Gate 3: Close-up Enemy & NPC screenshots across ALL 4 Chapters + groundDelta checks
  - Gate 4: Zero JS/WebGL errors + valid 1280x720 MP4 output
"""
import base64
import json
import os
import socket
import struct
import subprocess
import tempfile
import time
import urllib.request
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent
EDGE_PATH = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
CDP_PORT = 9229
OUT_MP4 = ROOT / "test_video.mp4"
FPS = 15
WIDTH, HEIGHT = 1280, 720

SEGMENTS = [
    {
        "name": "ch1_menu",
        "url": "http://127.0.0.1:8765/index.html?demo=1&rec=1",
        "wait_hud": False,
        "start_delay": 0.2,
        "duration": 15.5,
        "samples": [
            (1.1, "seg1_menu.png"),
            (5.0, "seg1_npc_weapon.png"),
            (6.2, "seg1_combat_a.png"),
            (6.7, "seg1_combat_b.png"),
            (8.8, "seg1_wallgun.png"),
            (11.4, "seg1_relic.png"),
        ],
        "metric_times": [5.2, 6.7, 8.8, 11.4],
    },
    {
        "name": "ch2",
        "url": "http://127.0.0.1:8765/index.html?chapter=2&demo=2",
        "wait_hud": True,
        "start_delay": 1.4,
        "duration": 6.0,
        "samples": [
            (2.6, "seg2_ch2_a.png"),
            (3.05, "seg2_ch2_b.png"),
        ],
        "metric_times": [1.5, 2.8, 4.5],
    },
    {
        "name": "ch3",
        "url": "http://127.0.0.1:8765/index.html?chapter=3&demo=3",
        "wait_hud": True,
        "start_delay": 1.4,
        "duration": 6.0,
        "samples": [
            (2.6, "seg3_ch3.png"),
            (3.05, "seg3_ch3_b.png"),
        ],
        "metric_times": [1.5, 2.8, 4.5],
    },
    {
        "name": "ch4",
        "url": "http://127.0.0.1:8765/index.html?chapter=4&demo=4",
        "wait_hud": True,
        "start_delay": 1.4,
        "duration": 6.0,
        "samples": [
            (2.6, "seg4_ch4_a.png"),
            (3.05, "seg4_ch4_b.png"),
        ],
        "metric_times": [1.5, 2.8, 4.5],
    },
]


class SimpleWS:
    def __init__(self, host: str, port: int, path: str):
        self.sock = socket.create_connection((host, port), timeout=30)
        key = base64.b64encode(os.urandom(16)).decode()
        req = (
            f"GET {path} HTTP/1.1\r\n"
            f"Host: {host}:{port}\r\n"
            f"Upgrade: websocket\r\n"
            f"Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            f"Sec-WebSocket-Version: 13\r\n\r\n"
        )
        self.sock.sendall(req.encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            buf += self.sock.recv(4096)
        self.msg_id = 0

    def _recv_exact(self, n: int) -> bytes:
        out = bytearray()
        while len(out) < n:
            chunk = self.sock.recv(n - len(out))
            if not chunk:
                raise ConnectionError("WebSocket closed")
            out.extend(chunk)
        return bytes(out)

    def send_text(self, text: str):
        data = text.encode("utf-8")
        mask = os.urandom(4)
        header = bytearray([0x81])
        ln = len(data)
        if ln < 126:
            header.append(0x80 | ln)
        elif ln < 65536:
            header.append(0x80 | 126)
            header.extend(struct.pack("!H", ln))
        else:
            header.append(0x80 | 127)
            header.extend(struct.pack("!Q", ln))
        header.extend(mask)
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
        self.sock.sendall(bytes(header) + masked)

    def recv_frame(self) -> str:
        while True:
            b1, b2 = self._recv_exact(2)
            opcode = b1 & 0x0F
            ln = b2 & 0x7F
            if ln == 126:
                ln = struct.unpack("!H", self._recv_exact(2))[0]
            elif ln == 127:
                ln = struct.unpack("!Q", self._recv_exact(8))[0]
            payload = self._recv_exact(ln)
            if opcode == 0x8:
                raise ConnectionError("WS closed")
            if opcode == 0x9:
                continue
            if opcode == 0x1:
                return payload.decode("utf-8", errors="replace")

    def call(self, method: str, params=None):
        self.msg_id += 1
        cid = self.msg_id
        self.send_text(json.dumps({"id": cid, "method": method, "params": params or {}}))
        while True:
            raw = self.recv_frame()
            obj = json.loads(raw)
            if obj.get("id") == cid:
                if "error" in obj:
                    raise RuntimeError(obj["error"])
                return obj.get("result", {})

    def close(self):
        try:
            self.sock.close()
        except Exception:
            pass


def wait_for_cdp(port: int):
    for _ in range(40):
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=1.5) as r:
                pages = json.loads(r.read().decode())
                for p in pages:
                    if p.get("type") == "page" and "webSocketDebuggerUrl" in p:
                        return p["webSocketDebuggerUrl"]
        except Exception:
            time.sleep(0.25)
    raise RuntimeError("Edge CDP did not become ready")


def wait_segment_ready(ws: SimpleWS, wait_hud: bool):
    expr = (
        "Boolean(window.__G && window.__G.level && window.MING_ASSETS && window.MING_ASSETS.ready && "
        "(!document.getElementById('boot') || parseFloat(getComputedStyle(document.getElementById('boot')).opacity) < 0.1)"
        + (" && document.querySelector('.hud.on')" if wait_hud else "")
        + ")"
    )
    for _ in range(100):
        try:
            ev = ws.call("Runtime.evaluate", {"expression": expr})
            if ev.get("result", {}).get("value"):
                return
        except Exception:
            pass
        time.sleep(0.3)
    raise RuntimeError("Segment did not become ready in time")


def eval_js(ws: SimpleWS, expr: str):
    return ws.call("Runtime.evaluate", {"expression": expr}).get("result", {}).get("value")


def snap_png(ws: SimpleWS, out_path: Path):
    res = ws.call("Page.captureScreenshot", {"format": "jpeg", "quality": 90, "fromSurface": True})
    arr = np.frombuffer(base64.b64decode(res["data"]), dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if bgr is not None:
        cv2.imwrite(str(out_path), bgr)
    return float(bgr.mean()) if bgr is not None else -1.0


def look_at_js(px, py, pz, tx, ty, tz):
    return (
        f"(() => {{"
        f"const G = window.__G; if(!G||!G.player) return false;"
        f"window.__mingDemoPaused = true; G.__mingDemoFiring = false;"
        f"G.player.godMode = true;"
        f"try {{ if (G.weapon && G.weapon.slots && G.weapon.slots[3]) {{ G.weapon.selectSlot(3, true); G.weapon.slots[3].reset && G.weapon.slots[3].reset(); }} }} catch {{}}"
        f"G.player.pos.set({px},{py},{pz});"
        f"const dx = ({tx}) - ({px}), dz = ({tz}) - ({pz}), dy = ({ty}) - ({py} + 1.62);"
        f"G.player.yaw = Math.atan2(-dx, -dz);"
        f"G.player.pitch = Math.atan2(dy, Math.hypot(dx, dz));"
        f"return true;"
        f"}})()"
    )


def look_closest_enemy_js():
    return (
        "(() => {"
        "const G = window.__G; if(!G||!G.enemies||!G.enemies.list||!G.player) return 'none';"
        "window.__mingDemoPaused = true; G.__mingDemoFiring = false; G.player.godMode = true;"
        "try { if (G.weapon && G.weapon.slots && G.weapon.slots[3]) { G.weapon.selectSlot(3, true); G.weapon.slots[3].reset && G.weapon.slots[3].reset(); } } catch {}"
        "const list = G.enemies.list.filter(u => u && u.alive && u.pos);"
        "const origin = new G.THREE.Vector3(), dir = new G.THREE.Vector3();"
        "for (const e of list) {"
        "  const dist = e.type === 'boss4' ? 12.0 : 3.2;"
        "  for (let k = 0; k < 8; k++) {"
        "    const ang = (e.yaw || 0) + k * (Math.PI / 4);"
        "    const cx = e.pos.x + Math.sin(ang) * dist;"
        "    const cz = e.pos.z + Math.cos(ang) * dist;"
        "    const cy = e.type === 'boss4' ? Math.max(2.0, e.pos.y - 2.0) : e.pos.y;"
        "    let blocked = false;"
        "    if (G.physics && G.physics.raycast) {"
        "      origin.set(cx, cy + 1.45, cz);"
        "      dir.set(e.pos.x - cx, (e.pos.y + 1.2) - (cy + 1.45), e.pos.z - cz);"
        "      const dLen = dir.length(); dir.normalize();"
        "      const hit = G.physics.raycast(origin, dir, Math.max(0.5, dLen - 0.6));"
        "      if (hit) blocked = true;"
        "    }"
        "    if (!blocked) {"
        "      G.player.pos.set(cx, cy, cz);"
        "      const dx = e.pos.x - cx, dz = e.pos.z - cz, dy = (e.pos.y + 1.25) - (cy + 1.62);"
        "      G.player.yaw = Math.atan2(-dx, -dz);"
        "      G.player.pitch = Math.atan2(dy, Math.hypot(dx, dz));"
        "      return e.type + '@' + e.pos.x.toFixed(1) + ',' + e.pos.y.toFixed(1) + ',' + e.pos.z.toFixed(1);"
        "    }"
        "  }"
        "}"
        "return 'no_unobstructed_enemy';"
        "})()"
    )


def main():
    if not os.path.exists(EDGE_PATH):
        raise FileNotFoundError(f"Missing Edge at {EDGE_PATH}")

    user_dir = tempfile.mkdtemp(prefix="ming_edge_rec_")
    cmd = [
        EDGE_PATH,
        "--headless=new",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--use-gl=angle",
        "--no-first-run",
        "--no-default-browser-check",
        f"--user-data-dir={user_dir}",
        f"--remote-debugging-port={CDP_PORT}",
        f"--window-size={WIDTH},{HEIGHT}",
        SEGMENTS[0]["url"],
    ]
    proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    ws = None
    writer = None
    try:
        ws_url = wait_for_cdp(CDP_PORT)
        path = ws_url.split(f":{CDP_PORT}", 1)[1]
        ws = SimpleWS("127.0.0.1", CDP_PORT, path)
        ws.call("Page.enable")
        ws.call("Runtime.enable")
        ws.call("Emulation.setDeviceMetricsOverride", {
            "width": WIDTH,
            "height": HEIGHT,
            "deviceScaleFactor": 1,
            "mobile": False,
        })

        sample_dir = ROOT / "_rec_samples"
        sample_dir.mkdir(exist_ok=True)
        for old_p in sample_dir.glob("*.png"):
            old_p.unlink()

        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        writer = cv2.VideoWriter(str(OUT_MP4), fourcc, FPS, (WIDTH, HEIGHT))
        if not writer.isOpened():
            raise RuntimeError("Failed to open VideoWriter")

        total_captured = 0
        total_written = 0
        total_skipped_black = 0
        all_metrics = []
        all_errors = {}

        for idx, seg in enumerate(SEGMENTS):
            if idx > 0:
                ws.call("Page.navigate", {"url": seg["url"]})
                time.sleep(0.6)
            wait_segment_ready(ws, seg["wait_hud"])
            eval_js(ws, "window.__startMingDemo && window.__startMingDemo()")
            time.sleep(seg["start_delay"])

            seg_start = time.perf_counter()
            seg_written = 0
            saved_samples = set()
            sampled_metrics = set()

            while True:
                elapsed = time.perf_counter() - seg_start
                if elapsed >= seg["duration"]:
                    break
                try:
                    res = ws.call("Page.captureScreenshot", {"format": "jpeg", "quality": 86, "fromSurface": True})
                except Exception:
                    continue
                img_bytes = base64.b64decode(res["data"])
                arr = np.frombuffer(img_bytes, dtype=np.uint8)
                bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
                if bgr is None:
                    continue
                if bgr.mean() < 10.0:
                    total_skipped_black += 1
                    continue
                if bgr.shape[1] != WIDTH or bgr.shape[0] != HEIGHT:
                    bgr = cv2.resize(bgr, (WIDTH, HEIGHT))

                total_captured += 1
                now_elapsed = time.perf_counter() - seg_start
                target_frames = max(seg_written + 1, int(now_elapsed * FPS))
                while seg_written < target_frames:
                    writer.write(bgr)
                    seg_written += 1
                    total_written += 1

                for s_sec, s_name in seg["samples"]:
                    if s_name not in saved_samples and now_elapsed >= s_sec:
                        saved_samples.add(s_name)
                        cv2.imwrite(str(sample_dir / s_name), bgr)

                for m_sec in seg.get("metric_times", []):
                    if m_sec not in sampled_metrics and now_elapsed >= m_sec:
                        sampled_metrics.add(m_sec)
                        m_raw = eval_js(ws, "window.__MING_QA_METRICS ? JSON.stringify(window.__MING_QA_METRICS()) : '{}'")
                        m_obj = json.loads(m_raw or "{}")
                        m_obj["segment"] = seg["name"]
                        m_obj["t_sec"] = round(now_elapsed, 2)
                        all_metrics.append(m_obj)

            errs = json.loads(eval_js(ws, "JSON.stringify(window.__errors || [])") or "[]")
            all_errors[seg["name"]] = errs
            print(f"[{seg['name']}] seg_written={seg_written} ({seg_written / FPS:.1f}s) errors={errs}")

        # Release MP4 before running dedicated Gate 1-3 still audits!
        writer.release()
        writer = None

        # === GATE 1, 2, 3 AUTOMATED ACCEPTANCE AUDIT ===
        gate_audit = {"gate1_shots": {}, "gate2_firearm_hold_test": {}, "gate3_enemy_closeups": {}, "errors": all_errors}

        # Audit Ch1: Gate 1 sky + Gate 3 NPCs + Gate 3 enemies + Gate 2 continuous hold-fire test!
        ws.call("Page.navigate", {"url": "http://127.0.0.1:8765/index.html?chapter=1&demo=2"})
        time.sleep(0.6)
        wait_segment_ready(ws, True)
        time.sleep(1.0)
        # Ensure enemies are close and alert
        eval_js(ws, "window.__mingDemoPaused = true; window.__G.enemies.alert(window.__G.player.pos, 95);")
        time.sleep(0.6)

        eval_js(ws, look_at_js(-18.0, 0, 6.0, 37.5, 11.0, -4.0))
        time.sleep(0.35)
        snap_png(ws, sample_dir / "gate1_ch1_sky.png")
        gate_audit["gate1_shots"]["ch1"] = "gate1_ch1_sky.png"

        # Ch1 Peaceful NPCs front close-up (周阿伯 & 小满)
        eval_js(ws, look_at_js(-23.8, 0, 4.3, -26.2, 0.75, 1.7))
        time.sleep(0.35)
        snap_png(ws, sample_dir / "gate3_ch1_npcs.png")

        # Ch1 Combat Enemies unobstructed close-up
        c1_e = eval_js(ws, look_closest_enemy_js())
        time.sleep(0.35)
        snap_png(ws, sample_dir / "gate3_ch1_enemies.png")
        gate_audit["gate3_enemy_closeups"]["ch1"] = c1_e

        # Gate 2: Continuous 1.5s hold-fire test per slot (0, 1, 2, 3)
        eval_js(ws, """(() => {
          window.__qaShotCount = 0;
          if (!window.__qaFireHooked && window.__G && window.__G.events) {
            window.__qaFireHooked = true;
            window.__G.events.on("weapon:fire", () => { window.__qaShotCount++; });
          }
        })()""")
        for slot_idx in [0, 1, 2, 3]:
            eval_js(ws, f"""(() => {{
              const G = window.__G;
              window.__mingDemoPaused = true;
              G.__mingDemoFiring = false;
              G.input.fire = false;
              G.weapon.selectSlot({slot_idx}, true);
              const s = G.weapon.slots[{slot_idx}];
              if (s && s.reset) s.reset();
              window.__qaShotCount = 0;
            }})()""")
            time.sleep(0.35)
            before_info = json.loads(eval_js(ws, f"JSON.stringify({{ammo: window.__G.weapon.slots[{slot_idx}].ammo, magSize: window.__G.weapon.slots[{slot_idx}].magSize, rpm: window.__G.weapon.slots[{slot_idx}].rpm, semiAuto: !!window.__G.weapon.slots[{slot_idx}].semiAuto}})"))
            eval_js(ws, "window.__G.__mingDemoFiring = true;")
            time.sleep(0.35)
            mid_ammo = eval_js(ws, f"window.__G.weapon.slots[{slot_idx}].ammo")
            time.sleep(1.15)
            eval_js(ws, "window.__G.__mingDemoFiring = false; window.__G.input.fire = false;")
            time.sleep(0.1)
            shots = eval_js(ws, "window.__qaShotCount")
            after_ammo = eval_js(ws, f"window.__G.weapon.slots[{slot_idx}].ammo")
            gate_audit["gate2_firearm_hold_test"][f"slot_{slot_idx}"] = {
                **before_info,
                "hold_shots_1_5s": shots,
                "ammo_mid": mid_ammo,
                "ammo_after": after_ammo,
            }

        # Audit Ch2: Gate 1 sky + Gate 3 enemies
        ws.call("Page.navigate", {"url": "http://127.0.0.1:8765/index.html?chapter=2&demo=2"})
        time.sleep(0.6)
        wait_segment_ready(ws, True)
        time.sleep(1.2)
        eval_js(ws, "window.__mingDemoPaused = true; window.__G.enemies.alert(window.__G.player.pos, 95);")
        time.sleep(0.6)
        eval_js(ws, look_at_js(18.0, 0, 18.0, 13.5, 4.0, 2.0))
        time.sleep(0.35)
        snap_png(ws, sample_dir / "gate1_ch2_sky.png")
        gate_audit["gate1_shots"]["ch2"] = "gate1_ch2_sky.png"
        c2_e = eval_js(ws, look_closest_enemy_js())
        time.sleep(0.35)
        snap_png(ws, sample_dir / "gate3_ch2_enemies.png")
        gate_audit["gate3_enemy_closeups"]["ch2"] = c2_e

        # Audit Ch3: Gate 1 sky (unobstructed wide view toward Ming foundry hoist & roofs) + Gate 3 enemies
        ws.call("Page.navigate", {"url": "http://127.0.0.1:8765/index.html?chapter=3&demo=3"})
        time.sleep(0.6)
        wait_segment_ready(ws, True)
        time.sleep(1.2)
        eval_js(ws, "window.__mingDemoPaused = true; window.__G.enemies.alert(window.__G.player.pos, 95);")
        time.sleep(0.6)
        eval_js(ws, look_at_js(16.0, 0, 22.0, -8.0, 8.5, 0.0))
        time.sleep(0.35)
        snap_png(ws, sample_dir / "gate1_ch3_sky.png")
        gate_audit["gate1_shots"]["ch3"] = "gate1_ch3_sky.png"
        c3_e = eval_js(ws, look_closest_enemy_js())
        time.sleep(0.35)
        snap_png(ws, sample_dir / "gate3_ch3_enemies.png")
        gate_audit["gate3_enemy_closeups"]["ch3"] = c3_e

        # Audit Ch4: Gate 1 sky (West South-Gate pavilion + East rotating beacon tower) + Gate 3 enemies
        ws.call("Page.navigate", {"url": "http://127.0.0.1:8765/index.html?chapter=4&demo=4"})
        time.sleep(0.6)
        wait_segment_ready(ws, True)
        time.sleep(1.2)
        eval_js(ws, "window.__mingDemoPaused = true; window.__G.enemies.alert(window.__G.player.pos, 95);")
        time.sleep(0.6)
        eval_js(ws, look_at_js(-12.5, 0, 0.0, -31.6, 3.0, -4.0))
        time.sleep(0.35)
        snap_png(ws, sample_dir / "gate1_ch4_sky.png")
        eval_js(ws, look_at_js(4.0, 0, 1.5, 24.2, 6.2, 0.0))
        time.sleep(0.35)
        snap_png(ws, sample_dir / "gate1_ch4_east.png")
        gate_audit["gate1_shots"]["ch4"] = ["gate1_ch4_sky.png", "gate1_ch4_east.png"]
        c4_e = eval_js(ws, look_closest_enemy_js())
        time.sleep(0.35)
        snap_png(ws, sample_dir / "gate3_ch4_enemies.png")
        gate_audit["gate3_enemy_closeups"]["ch4"] = c4_e

        (sample_dir / "qa_metrics.json").write_text(
            json.dumps({"segment_metrics": all_metrics, "gate_audit": gate_audit}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        print("GATE2_TEST:", json.dumps(gate_audit["gate2_firearm_hold_test"], ensure_ascii=False))
        print(
            f"DONE: captured={total_captured}, skipped_black={total_skipped_black}, "
            f"written={total_written} ({total_written / FPS:.1f}s @ {FPS}fps) -> {OUT_MP4}"
        )
    finally:
        if writer is not None:
            writer.release()
        if ws is not None:
            ws.close()
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except Exception:
            proc.kill()

    if OUT_MP4.exists():
        cap = cv2.VideoCapture(str(OUT_MP4))
        fc = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        fps_v = cap.get(cv2.CAP_PROP_FPS)
        vw = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        vh = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        tail_mean = -1.0
        if fc > 1:
            cap.set(cv2.CAP_PROP_POS_FRAMES, max(0, fc - 5))
            ok, frame = cap.read()
            if ok and frame is not None:
                tail_mean = float(frame.mean())
        cap.release()
        size_mb = OUT_MP4.stat().st_size / (1024 * 1024)
        print(f"VIDEO_CHECK: size={size_mb:.2f}MB frames={fc} fps={fps_v:.1f} res={vw}x{vh} tail_mean={tail_mean:.1f}")


if __name__ == "__main__":
    main()
