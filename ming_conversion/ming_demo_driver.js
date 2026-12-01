/**
 * 《孤城残雪》 Live-Combat Showcase & Automated QA Driver (?demo=1..4)
 * - Respects `window.__mingDemoPaused` so Gate 2 hold-fire tests can drive G.__mingDemoFiring cleanly.
 * - Uses crisp rising-edge single pulses (`pulse < 0.16` in `1.8s` cycle) for single-shot matchlocks.
 */
window.installMingDemoDriver = function (G) {
  if (!G || G.__mingDemoInstalled) return;
  G.__mingDemoInstalled = true;

  const qs = new URLSearchParams(window.location.search);
  const demoMode = qs.get("demo");
  const recMode = qs.get("rec") === "1";
  if (!["1", "2", "3", "4"].includes(demoMode)) return;

  if (G.input && typeof G.input.update === "function" && !G.input.__mingWrapped) {
    const origUpdate = G.input.update.bind(G.input);
    G.input.update = function (dt) {
      origUpdate(dt);
      if (G.__mingDemoFiring) {
        G.input.fire = true;
      }
    };
    G.input.__mingWrapped = true;
  }

  let started = false;
  let t0 = null;
  let stage = 0;
  let alerted = false;

  window.__startMingDemo = () => {
    started = true;
    if (demoMode === "1" && stage === 0) {
      t0 = performance.now();
    } else if (!t0) {
      t0 = performance.now();
    }
  };

  function bootReady() {
    const boot = document.getElementById("boot");
    const bootClear = !boot || boot.style.display === "none" || parseFloat(getComputedStyle(boot).opacity) < 0.1;
    const assetsReady = !window.MING_ASSETS || window.MING_ASSETS.ready;
    return bootClear && assetsReady;
  }

  function findTargetYawPitch() {
    if (!G.enemies || !G.enemies.list || !G.player) return null;
    let best = null;
    let bestScore = 1e9;
    for (const e of G.enemies.list) {
      if (!e || !e.alive || !e.pos) continue;
      const dx = e.pos.x - G.player.pos.x;
      const dz = e.pos.z - G.player.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 2.0 || d > 40) continue;
      if (d < bestScore) {
        bestScore = d;
        best = { dx, dy: (e.pos.y + 1.25) - (G.player.pos.y + 1.62), dz, d };
      }
    }
    if (!best) return null;
    const yaw = Math.atan2(-best.dx, -best.dz);
    const pitch = Math.atan2(best.dy, best.d);
    return { yaw, pitch, dist: best.d };
  }

  function step(now) {
    requestAnimationFrame(step);
    if (window.__mingDemoPaused) return;

    if (!started) {
      if (!recMode && bootReady()) {
        started = true;
        t0 = now;
      } else {
        return;
      }
    }

    const sec = (now - t0) / 1000;

    if (demoMode === "1") {
      if (sec < 2.6) {
        G.__mingDemoFiring = false;
        return;
      }

      if (stage === 0) {
        stage = 1;
        const deployBtn = document.querySelector('[data-act="deploy"]');
        if (deployBtn) deployBtn.click();
        return;
      }

      const t = sec - 2.9;
      if (G.player) {
        G.player.godMode = true;
        const walkProgress = Math.min(1, Math.max(0, t / 3.8));
        G.player.pos.x = -31.5 + walkProgress * 7.5;
        G.player.pos.z = 6.0;

        if (t > 0.8 && !alerted) {
          alerted = true;
          try { if (G.enemies && G.enemies.alert) G.enemies.alert(G.player.pos, 85); } catch {}
        }

        const tgt = t > 1.8 ? findTargetYawPitch() : null;
        if (tgt && stage < 5) {
          let dYaw = tgt.yaw - G.player.yaw;
          while (dYaw > Math.PI) dYaw -= Math.PI * 2;
          while (dYaw < -Math.PI) dYaw += Math.PI * 2;
          G.player.yaw += dYaw * 0.14;
          G.player.pitch += (tgt.pitch - G.player.pitch) * 0.14;
        } else {
          const baseYaw = -Math.PI * 0.5;
          G.player.yaw = baseYaw + Math.sin(Math.max(0, t) * 0.65) * 0.28;
          G.player.pitch = 0.01 + Math.sin(Math.max(0, t) * 0.4) * 0.025;
        }

        const pulse = t % 1.8;
        G.__mingDemoFiring = (t > 1.9 && stage < 5 && pulse < 0.16);
      }

      if (t > 2.3 && stage === 1) {
        stage = 2;
        if (G.weapon && G.weapon.selectSlot) G.weapon.selectSlot(7, true); // [Q] 绣春长刀
      } else if (t > 5.0 && stage === 2) {
        stage = 3;
        if (G.weapon && G.weapon.selectSlot) G.weapon.selectSlot(1, true); // 神机三眼霰弹铳
      } else if (t > 7.4 && stage === 3) {
        stage = 4;
        if (G.weapon && G.weapon.selectSlot) G.weapon.selectSlot(2, true); // 红夷抬枪
      } else if (t > 9.4 && stage === 4) {
        stage = 5;
        G.__mingDemoFiring = false;
        const modal = document.getElementById("ming-relic-modal");
        const r0 = window.MING_NARRATIVE?.relics?.[0];
        if (modal && r0) {
          document.getElementById("mr-title").textContent = r0.title;
          document.getElementById("mr-meta").textContent = r0.meta;
          document.getElementById("mr-seal").textContent = r0.seal;
          document.getElementById("mr-body").textContent = r0.body;
          modal.classList.add("open");
        }
      } else if (t > 11.4 && stage === 5) {
        stage = 6;
        const modal = document.getElementById("ming-relic-modal");
        if (modal) modal.classList.remove("open");
        if (G.weapon && G.weapon.selectSlot) G.weapon.selectSlot(0, true); // 鲁密火绳鸟铳
      }
      return;
    }

    if (stage === 0) {
      stage = 1;
      const deployBtn = document.querySelector('[data-act="deploy"]');
      if (deployBtn) deployBtn.click();
      return;
    }

    const slotByMode = { "2": 2, "3": 1, "4": 0 };
    if (stage === 1 && sec > 0.4) {
      stage = 2;
      if (G.weapon && G.weapon.selectSlot) {
        G.weapon.selectSlot(slotByMode[demoMode] ?? 0, true);
      }
      try { if (G.enemies && G.enemies.alert && G.player) G.enemies.alert(G.player.pos, 90); } catch {}
    }

    if (G.player) {
      G.player.godMode = true;
      if (sec > 0.9 && !alerted) {
        alerted = true;
        try { if (G.enemies && G.enemies.alert) G.enemies.alert(G.player.pos, 95); } catch {}
      }
      const baseYaw = (G.level && G.level.playerStart && G.level.playerStart.yaw) || 0;
      const tgt = sec > 1.2 ? findTargetYawPitch() : null;
      if (tgt) {
        let dYaw = tgt.yaw - G.player.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        G.player.yaw += dYaw * 0.12;
        G.player.pitch += (tgt.pitch - G.player.pitch) * 0.12;
      } else {
        G.player.yaw = baseYaw + Math.sin(sec * 0.6) * 0.24;
        G.player.pitch = 0.015 + Math.sin(sec * 0.4) * 0.025;
      }
      const pulse = sec % 1.8;
      G.__mingDemoFiring = (sec > 1.25 && pulse < 0.16);
    }
  }

  requestAnimationFrame(step);
};
