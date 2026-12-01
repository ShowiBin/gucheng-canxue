"""
Fetch online Three.js 3D skills, Three.js r170 GLTFLoader/SkeletonUtils,
Mixamo-rigged Xbot.glb, and Poly Haven CC0 1K GLTF hero props + PBR textures.
Idempotent: skips already-downloaded non-empty files.
"""
import json
import struct
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
UA = "MingGame/1.0 (+https://github.com/keaideppk/ppk-3a-fps)"


def fetch_bytes(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def download_file(url: str, dst: Path):
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists() and dst.stat().st_size > 0:
        return
    data = fetch_bytes(url)
    dst.write_bytes(data)
    print(f"  [OK] {dst.relative_to(ROOT)} ({len(data):,} bytes)")


def fetch_skills():
    print("=== 1. Downloading Online 3D Skills ===")
    skills = [
        ("https://raw.githubusercontent.com/MengTo/Skills/main/agent-skills/3d/3d-high-poly-models/SKILL.md",
         ROOT / ".agents/skills/3d-high-poly-models/SKILL.md"),
        ("https://raw.githubusercontent.com/MengTo/Skills/main/agent-skills/3d/3d-kasumidera-ultra-realism/SKILL.md",
         ROOT / ".agents/skills/3d-kasumidera-ultra-realism/SKILL.md"),
        ("https://raw.githubusercontent.com/MengTo/Skills/main/agent-skills/3d/3d-metal-material/SKILL.md",
         ROOT / ".agents/skills/3d-metal-material/SKILL.md"),
        ("https://raw.githubusercontent.com/MengTo/Skills/main/agent-skills/3d/3d-wood-material/SKILL.md",
         ROOT / ".agents/skills/3d-wood-material/SKILL.md"),
        ("https://raw.githubusercontent.com/MengTo/Skills/main/agent-skills/3d/3d-cloth-material/SKILL.md",
         ROOT / ".agents/skills/3d-cloth-material/SKILL.md"),
        ("https://raw.githubusercontent.com/CloudAI-X/threejs-skills/main/skills/threejs-loaders/SKILL.md",
         ROOT / ".agents/skills/threejs-loaders/SKILL.md"),
        ("https://raw.githubusercontent.com/CloudAI-X/threejs-skills/main/skills/threejs-animation/SKILL.md",
         ROOT / ".agents/skills/threejs-animation/SKILL.md"),
    ]
    for url, dst in skills:
        try:
            download_file(url, dst)
        except Exception as e:
            print(f"  [WARN] skill {url}: {e}")


def fetch_three_loaders():
    print("=== 2. Downloading Three.js r170 GLTFLoader, SkeletonUtils & Xbot.glb ===")
    files = [
        ("https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/jsm/loaders/GLTFLoader.js",
         ROOT / "vendor/GLTFLoader.js"),
        ("https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/jsm/utils/SkeletonUtils.js",
         ROOT / "vendor/SkeletonUtils.js"),
        ("https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/models/gltf/Xbot.glb",
         ROOT / "assets/models/Xbot.glb"),
        ("https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/models/gltf/Soldier.glb",
         ROOT / "assets/models/Soldier.glb"),
        ("https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/models/gltf/readyplayer.me.glb",
         ROOT / "assets/models/readyplayer.me.glb"),
    ]
    for url, dst in files:
        download_file(url, dst)


def fetch_polyhaven_models():
    print("=== 3. Downloading Poly Haven CC0 1K GLTF Hero Props ===")
    slugs = [
        "cannon_01",
        "wooden_handle_saber",
        "kite_shield",
        "wooden_lantern_01",
        "wine_barrel_01",
        "wooden_crate_01",
    ]
    ok = 0
    for slug in slugs:
        try:
            meta = json.loads(fetch_bytes(f"https://api.polyhaven.com/files/{slug}").decode("utf-8"))
            gltf_entry = meta.get("gltf", {}).get("1k", {}).get("gltf")
            if not gltf_entry:
                # fallback to 2k if 1k absent
                for res_k in ("2k", "4k"):
                    if meta.get("gltf", {}).get(res_k, {}).get("gltf"):
                        gltf_entry = meta["gltf"][res_k]["gltf"]
                        break
            if not gltf_entry:
                print(f"  [WARN] No gltf entry for {slug}")
                continue
            model_dir = ROOT / "assets/models" / slug
            gltf_url = gltf_entry["url"]
            gltf_name = Path(gltf_url).name
            download_file(gltf_url, model_dir / f"{slug}_1k.gltf")
            for rel_path, inc in gltf_entry.get("include", {}).items():
                download_file(inc["url"], model_dir / rel_path)
            ok += 1
        except Exception as e:
            print(f"  [WARN] model {slug}: {e}")
    print(f"  Downloaded {ok}/{len(slugs)} Poly Haven GLTF hero props")


def fetch_polyhaven_textures():
    print("=== 4. Querying & Downloading Poly Haven CC0 1K PBR Textures ===")
    tex_index = json.loads(fetch_bytes("https://api.polyhaven.com/assets?type=textures").decode("utf-8"))

    def pick_slug(candidates):
        for c in candidates:
            if c in tex_index:
                return c
        for k, v in tex_index.items():
            hay = (k + " " + " ".join(v.get("tags", [])) + " " + v.get("name", "")).lower()
            if any(c in hay for c in candidates):
                return k
        return None

    targets = {
        "wood": pick_slug(["dark_wood", "wood_table_001", "weathered_brown_planks", "walnut"]),
        "iron": pick_slug(["rusty_metal_02", "corrugated_iron", "metal_plate", "forged_iron", "rusty_metal"]),
        "leather": pick_slug(["brown_leather", "leather_red_02", "leather_white", "leather"]),
        "cloth": pick_slug(["fabric_pattern_07", "denim_fabric", "coarse_linen", "linen_cloth"]),
    }
    print("  Selected texture slugs:", targets)

    for slot, slug in targets.items():
        if not slug:
            print(f"  [WARN] No texture slug found for {slot}")
            continue
        meta = json.loads(fetch_bytes(f"https://api.polyhaven.com/files/{slug}").decode("utf-8"))
        slot_dir = ROOT / "assets/textures" / slot
        # Grab Diffuse / diff, nor_gl, Rough / arm at 1k jpg (or png fallback)
        wanted_channels = {
            "diff": ["Diffuse", "diff", "albedo", "Color"],
            "nor": ["nor_gl", "NormalGL"],
            "rough": ["Rough", "rough", "arm"],
        }
        for out_key, ch_names in wanted_channels.items():
            chosen_url = None
            for ch in ch_names:
                ch_obj = meta.get(ch, {}).get("1k", {})
                if isinstance(ch_obj, dict):
                    for fmt in ("jpg", "png"):
                        if fmt in ch_obj and "url" in ch_obj[fmt]:
                            chosen_url = (ch_obj[fmt]["url"], fmt)
                            break
                if chosen_url:
                    break
            if chosen_url:
                url, fmt = chosen_url
                download_file(url, slot_dir / f"{out_key}.{fmt}")
            else:
                print(f"  [WARN] {slug} missing channel {out_key} (available: {list(meta.keys())})")


def inspect_xbot_and_loaders():
    print("=== 5. Inspecting Xbot.glb & Loader Imports ===")
    xbot = ROOT / "assets/models/Xbot.glb"
    raw = xbot.read_bytes()
    magic, version, length = struct.unpack("<III", raw[:12])
    chunk_len, chunk_type = struct.unpack("<II", raw[12:20])
    assert magic == 0x46546C67 and chunk_type == 0x4E4F534A
    gltf = json.loads(raw[20:20 + chunk_len].decode("utf-8"))
    nodes = [n.get("name") for n in gltf.get("nodes", [])]
    meshes = [m.get("name") for m in gltf.get("meshes", [])]
    anims = [a.get("name") for a in gltf.get("animations", [])]
    print("  Xbot meshes:", meshes)
    print("  Xbot animations:", anims)
    print("  Xbot nodes:", nodes)

    for fn in ("GLTFLoader.js", "SkeletonUtils.js"):
        txt = (ROOT / "vendor" / fn).read_text(encoding="utf-8")
        lines = txt.splitlines()[:35]
        print(f"  --- {fn} top lines ---")
        for i, ln in enumerate(lines, 1):
            if "import" in ln or i <= 25:
                print(f"    {i}: {ln}")
        print(f"  --- {fn} bottom lines ---")
        for i, ln in enumerate(txt.splitlines()[-8:], len(txt.splitlines()) - 7):
            print(f"    {i}: {ln}")


if __name__ == "__main__":
    fetch_skills()
    fetch_three_loaders()
    fetch_polyhaven_models()
    fetch_polyhaven_textures()
    inspect_xbot_and_loaders()
