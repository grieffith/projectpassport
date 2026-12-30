"""Integration fixture: run with Python 3.10+ and Blender on PATH."""
import json, os, shutil, subprocess, tempfile
from pathlib import Path

BLENDER = shutil.which("blender")
if not BLENDER:
    raise SystemExit("Blender is required for this integration test.")
EXPORT = Path(__file__).resolve().parents[1] / "exporters" / "blender_export.py"

CREATE = '''
import bpy, os
from pathlib import Path
base=Path(os.environ["PP_FIXTURE"])
root=base/"project"
(root/"textures").mkdir(parents=True)
def make_image(path):
    im=bpy.data.images.new("Temporary",2,2)
    im.filepath_raw=str(path); im.file_format="PNG"; im.save()
    bpy.data.images.remove(im)
def load_image(path, name, relative=None, packed=False):
    im=bpy.data.images.load(str(path),check_existing=False); im.name=name; im.use_fake_user=True
    if packed: im.pack()
    if relative: im.filepath=relative
    return im
make_image(root/"textures"/"test.png")
load_image(root/"textures"/"test.png","Fixture texture","//textures/test.png")
make_image(root/"textures"/"packed.png")
load_image(root/"textures"/"packed.png","Packed fixture","//textures/packed.png",True)
make_image(base/"outside.png")
load_image(base/"outside.png","Outside fixture","//../outside.png")
missing=bpy.data.images.new("Missing fixture",2,2); missing.source="FILE"
missing.filepath="//textures/missing.png";missing.use_fake_user=True
bpy.ops.wm.save_as_mainfile(filepath=str(root/"fixture.blend"))
'''
with tempfile.TemporaryDirectory(prefix="projectpassport-test-") as tmp:
    root=Path(tmp)
    create=root/"create.py";create.write_text(CREATE,encoding="utf-8")
    env={**os.environ,"PP_FIXTURE":tmp}
    common=[BLENDER,"--background","-t","2","--factory-startup"]
    subprocess.run([*common,"--python-exit-code","1","--python",str(create)],env=env,check=True)
    out=root/"project.json";inv=root/"receiver.json"
    command=[*common,"--disable-autoexec",str(root/"project"/"fixture.blend"),"--python-exit-code","1","--python",str(EXPORT),"--","--output",str(out)]
    subprocess.run(command,check=True)
    subprocess.run([*common,"--python-exit-code","1","--python",str(EXPORT),"--","--inventory","--output",str(inv)],check=True)
    p=json.loads(out.read_text(encoding="utf-8")); i=json.loads(inv.read_text(encoding="utf-8"))
    reqs={x["name"]:x for x in p["requirements"]}
    assert p["type"]=="project" and i["type"]=="inventory"
    assert reqs["Blender"]["version"]==i["items"][0]["version"]
    assert "textures/test.png" in reqs
    assert "textures/missing.png" in reqs and reqs["textures/missing.png"]["note"]
    assert "textures/packed.png" not in reqs
    assert any("Outside fixture" in n for n in p["notes"])
    assert tmp not in json.dumps(p) and tmp not in json.dumps(i)
    original=out.read_bytes()
    duplicate=subprocess.run(command,capture_output=True)
    assert duplicate.returncode!=0 and out.read_bytes()==original
print("Blender integration: PASS — assets, missing references, packed assets, outside paths, inventory export and overwrite refusal.")
