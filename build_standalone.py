"""Bundles 《孤城残雪》 into a self-contained single-file HTML (works offline & on file://)."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"

MODULE_ORDER = [
    "src/models/geomCraft.js",
    "src/models/materials.js",
    "src/core/engine.js",
    "src/core/physics.js",
    "src/core/player.js",
    "src/models/weapons.js",
    "src/models/architecture.js",
    "src/models/characters.js",
    "src/narrative/script.js",
    "src/audio/soundEngine.js",
    "src/vfx/effects.js",
    "src/combat/weaponSystem.js",
    "src/combat/enemyAI.js",
    "src/world/chapters.js",
    "src/world/levelBuilder.js",
    "src/ui/hud.js",
    "src/main.js",
]


def wrap_three(three_src: str) -> str:
    m = re.search(r"\bexport\s*\{([^}]+)\}\s*;?\s*$", three_src)
    if not m:
        raise RuntimeError("Could not find export block in vendor/three.module.min.js")
    body = three_src[: m.start()]
    pairs = []
    for item in m.group(1).split(","):
        item = item.strip()
        if not item:
            continue
        if " as " in item:
            local, alias = [x.strip() for x in item.split(" as ", 1)]
            pairs.append(f"{alias}: {local}")
        else:
            pairs.append(f"{item}: {item}")
    return f"const THREE = (() => {{\n{body}\nreturn {{ {', '.join(pairs)} }};\n}})();\n"


def mod_var(rel_path: str) -> str:
    return "__mod_" + rel_path.replace("/", "_").replace(".js", "")


def resolve_rel(base_rel: str, imp_path: str) -> str:
    if imp_path == "three":
        return "THREE"
    base_dir = Path(base_rel).parent
    resolved = (base_dir / imp_path).as_posix()
    # Normalize '..' segments
    parts = []
    for p in resolved.split("/"):
        if p == "." or p == "":
            continue
        if p == "..":
            parts.pop()
        else:
            parts.append(p)
    return "/".join(parts)


def transform_module(rel_path: str, src: str) -> str:
    exports = []

    def replace_import(m):
        clause = m.group(1).strip()
        target = resolve_rel(rel_path, m.group(2).strip())
        if target == "THREE":
            if clause == "* as THREE":
                return ""
            return ""
        mv = mod_var(target)
        if clause.startswith("{") and clause.endswith("}"):
            inner = clause[1:-1].replace(" as ", ": ")
            return f"const {{{inner}}} = {mv};"
        return f"const {clause} = {mv};"

    src = re.sub(r"import\s+([\s\S]*?)\s+from\s+['\"]([^'\"]+)['\"]\s*;", replace_import, src)

    # export { a, b }
    def replace_export_list(m):
        for item in m.group(1).split(","):
            item = item.strip()
            if not item:
                continue
            if " as " in item:
                local, alias = [x.strip() for x in item.split(" as ", 1)]
                exports.append(f"{alias}: {local}")
            else:
                exports.append(item)
        return ""

    src = re.sub(r"^\s*export\s*\{([^}]+)\}\s*;?", replace_export_list, src, flags=re.MULTILINE)

    # export function/class/const/let
    def replace_export_decl(m):
        kind = m.group(1)
        name = m.group(2)
        exports.append(name)
        return f"{kind} {name}"

    src = re.sub(
        r"^\s*export\s+(function|class|const|let)\s+([A-Za-z0-9_$]+)",
        replace_export_decl,
        src,
        flags=re.MULTILINE,
    )

    mv = mod_var(rel_path)
    return f"const {mv} = (() => {{\n{src}\nreturn {{ {', '.join(exports)} }};\n}})();\n"


def main():
    DIST.mkdir(parents=True, exist_ok=True)
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    three_src = (ROOT / "vendor" / "three.module.min.js").read_text(encoding="utf-8")

    bundle_parts = [wrap_three(three_src)]
    for rel in MODULE_ORDER:
        mod_src = (ROOT / rel).read_text(encoding="utf-8")
        bundle_parts.append(transform_module(rel, mod_src))

    full_js = "(function(){\n'use strict';\n" + "\n".join(bundle_parts) + "\n})();"
    # Prevent </script> inside JS string literals from closing HTML script tag
    full_js = full_js.replace("</script>", "<\\/script>")

    # Remove importmap and module script tag, insert inline bundle
    html = re.sub(r'<script type="importmap">[\s\S]*?</script>', "", html)
    html = re.sub(
        r'<script type="module" src="\./src/main\.js"></script>',
        lambda _: f"<script>\n{full_js}\n</script>",
        html,
    )

    out_path = DIST / "gucheng-canxue-standalone.html"
    out_path.write_text(html, encoding="utf-8")
    print(f"Standalone build written: {out_path} ({out_path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
