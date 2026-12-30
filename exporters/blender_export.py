"""ProjectPassport Blender exporter. Read-only data inspection; writes JSON only.

From CLI:
blender --background --disable-autoexec project.blend --python blender_export.py -- --output passport.json
blender --background --python blender_export.py -- --inventory --output receiver.json
"""
import argparse
import json
import re
import sys
from pathlib import Path
import bpy

MAX_ITEMS = 10_000
MAX_BYTES = 2 * 1024 * 1024

def clean(value, limit=300):
    return re.sub(r"[\x00-\x1f\x7f]", " ", str(value)).strip()[:limit]

def block_label(block):
    return clean(str(block.name).replace("\\", "/").rsplit("/", 1)[-1], 160) or "Unnamed datablock"

def portable(path):
    parts = path.split("/")
    return path == path.strip() and all(p and p not in (".", "..") and not re.search(r'[<>:"|?*\\\x00-\x1f\x7f]', p)
               and not re.search(r"[. ]$", p)
               and not re.match(r"^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)", p, re.I) for p in parts)

def record_notes(notes, message):
    if len(notes) < 99:
        notes.append(clean(message, 600))
    elif len(notes) == 99:
        notes.append("Additional notes omitted; review the Blender project manually.")

def make_project():
    if not bpy.data.filepath:
        raise RuntimeError("Save the Blender project before exporting a passport.")
    blend = Path(bpy.data.filepath).resolve()
    root = blend.parent
    version = ".".join(str(v) for v in bpy.app.version)
    requirements = [{"kind":"application","name":"Blender","version":version,"rule":"exact",
                     "note":"Exporter runtime version; exact metadata comparison does not guarantee compatibility."}]
    notes = [
        "Blender exporter inspects saved project datablocks, including potentially unused external references. It does not prove they are required.",
        "Packed datablocks, built-in fonts, sequence/UDIM enumeration, external caches and transitive dependencies are not fully audited.",
        "Add confirmed third-party add-on requirements manually; enabled add-ons alone do not prove a project depends on them."
    ]
    seen = set()
    collections = [(bpy.data.images,"image"),(bpy.data.sounds,"sound"),
                   (bpy.data.movieclips,"movie clip"),(bpy.data.fonts,"font"),
                   (bpy.data.libraries,"linked library")]
    for collection, category in collections:
        for block in collection:
            filepath = getattr(block,"filepath","")
            if not filepath or filepath.startswith("<"):
                continue
            if getattr(block,"packed_file",None) or len(getattr(block,"packed_files",())):
                continue
            if category == "image" and getattr(block,"source","") in ("GENERATED","VIEWER"):
                continue
            if category == "image" and getattr(block,"source","") in ("SEQUENCE","TILED"):
                record_notes(notes,f"Manual sequence/tile review: {block_label(block)}")
                continue
            if category == "linked library" and getattr(block,"packed_file",None):
                continue
            try:
                raw = bpy.path.abspath(filepath, library=getattr(block,"library",None))
                target = Path(raw).resolve()
                relative = target.relative_to(root).as_posix()
            except (ValueError, OSError, RuntimeError):
                record_notes(notes,f"External {category} outside project directory or unresolved: {block_label(block)}")
                continue
            if not portable(relative) or len(relative) > 600:
                record_notes(notes,f"Manual review of nonportable {category}: {block_label(block)}")
                continue
            if relative in seen:
                continue
            if len(requirements) >= MAX_ITEMS:
                record_notes(notes,"Requirement limit reached; manual review required.")
                break
            seen.add(relative)
            item = {"kind":"asset","name":relative,"version":"","rule":"any"}
            if not target.is_file():
                item["note"] = "Reference not found on the exporter machine; locate and verify it."
            requirements.append(item)
    return {"schemaVersion":1,"type":"project","title":clean(blend.stem,120) or "Blender project",
            "notes":notes,"requirements":requirements}

def make_inventory():
    version = ".".join(str(v) for v in bpy.app.version)
    items = [{"kind":"application","name":"Blender","version":version}]
    for module in sorted(bpy.context.preferences.addons.keys()):
        name = clean(module)
        if name and len(items) < MAX_ITEMS:
            items.append({"kind":"plugin","name":name,"version":"",
                          "note":"Enabled add-on module ID; installed version not inferred."})
    return {"schemaVersion":1,"type":"inventory","title":"Blender receiver inventory",
            "coverage":{"application":"partial","font":"partial","plugin":"partial","asset":"partial"},
            "notes":["Enabled add-on module IDs only; no claim of complete plugin detection. Type the same module ID in project requirements.",
                     "This report contains Blender runtime version and enabled add-on identifiers only."],
            "items":items}

def main():
    args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path)
    parser.add_argument("--inventory",action="store_true")
    opts = parser.parse_args(args)
    result = make_inventory() if opts.inventory else make_project()
    if opts.output:
        out = opts.output
    elif opts.inventory:
        raise RuntimeError("Specify --output for inventory export.")
    else:
        out = Path(bpy.data.filepath).with_suffix(".passport.json")
    data = (json.dumps(result,ensure_ascii=False,indent=2)+"\n").encode("utf-8")
    if len(data) > MAX_BYTES:
        raise RuntimeError("Passport exceeds 2 MiB; reduce the project or review manually.")
    with out.open("xb") as f:
        f.write(data)
    print("PROJECTPASSPORT EXPORTED:", out)

if __name__ == "__main__":
    main()
