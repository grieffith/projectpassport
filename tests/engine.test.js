const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const P=require("../engine.js");
const project=(requirements=[],notes=[])=>({schemaVersion:1,type:"project",title:"Test project",requirements,notes});
const inventory=(items=[],coverage={})=>({schemaVersion:1,type:"inventory",title:"Test receiver",items,coverage});
const req=(name="Blender",version="",rule="any",kind="application",sha256)=>({kind,name,version,rule,...(sha256?{sha256}:{})});
const item=(name="Blender",version="",kind="application",sha256)=>({kind,name,version,...(sha256?{sha256}:{})});
const status=(r,i,c={})=>P.compare(project([r]),inventory(i,c)).rows[0].status;
const ex=n=>JSON.parse(fs.readFileSync(path.join(__dirname,"../examples",n+".json"),"utf8"));
test("demo expected 4 matched, 2 missing, 1 mismatch, 1 unknown",()=>{
  const r=P.compare(ex("project"),ex("receiver"));assert.deepEqual(r.counts,{matched:4,missing:2,mismatch:1,unknown:1});assert.equal(r.total,8);
});
test("blank valid passports",()=>{assert.equal(P.compare(P.empty("project","Empty"),P.empty("inventory","Empty")).total,0)});
test("font presence case insensitive",()=>assert.equal(status(req("Helvetica","","any","font"),[item("HELVETICA","","font")]),"matched"));
test("minimum version numeric not lexicographic",()=>assert.equal(status(req("Blender","4.9","minimum"),[item("Blender","4.10")]),"matched"));
test("minimum older version mismatch",()=>assert.equal(status(req("Blender","4.10","minimum"),[item("Blender","4.9")]),"mismatch"));
test("exact numeric trailing zero equal",()=>assert.equal(status(req("Blender","4.3","exact"),[item("Blender","4.3.0")]),"matched"));
test("exact textual version",()=>assert.equal(status(req("Plugin","2025-beta","exact","plugin"),[item("PLUGIN","2025-BETA","plugin")]),"matched"));
test("unknown nonnumeric minimum receiver version",()=>assert.equal(status(req("Blender","4.3","minimum"),[item("Blender","4.4-beta")]),"unknown"));
test("unknown when version missing",()=>assert.equal(status(req("Blender","4.3","exact"),[item("Blender","")]),"unknown"));
test("one matching version wins",()=>assert.equal(status(req("Blender","4.3","exact"),[item("Blender","4.2"),item("Blender","4.3")]),"matched"));
test("unknown candidate prevents unwarranted mismatch",()=>assert.equal(status(req("Blender","4.3","exact"),[item("Blender","4.2"),item("Blender","")]),"unknown"));
test("absent item partial is unknown",()=>assert.equal(status(req(),[]),"unknown"));
test("absent item complete is missing",()=>assert.equal(status(req(),[],{application:"complete"}),"missing"));
test("same name across categories not equivalent",()=>assert.equal(status(req("Blender"),[item("Blender","","plugin")],{application:"complete"}),"missing"));
test("asset paths normalize Windows separators",()=>assert.equal(status(req("textures\\logo.png","","any","asset"),[item("textures/logo.png","","asset")]),"matched"));
test("asset path case mismatch",()=>assert.equal(status(req("textures/Logo.png","","any","asset"),[item("textures/logo.png","","asset")]),"mismatch"));
test("asset matching hash",()=>assert.equal(status(req("a.png","","any","asset","a".repeat(64)),[item("a.png","","asset","A".repeat(64))]),"matched"));
test("asset missing hash",()=>assert.equal(status(req("a.png","","any","asset","a".repeat(64)),[item("a.png","","asset")]),"unknown"));
test("asset different hash",()=>assert.equal(status(req("a.png","","any","asset","a".repeat(64)),[item("a.png","","asset","b".repeat(64))]),"mismatch"));
for(const bad of ["../a.png","a/../b.png","C:\\Private\\a.png","/etc/a.png","//server/share","a//b","a/./b","a/CON.png","a/b.","a/b:stream","a/?.png",""]){
 test("reject unsafe asset "+JSON.stringify(bad),()=>assert.throws(()=>P.assetPath(bad)));
}
test("reject project duplicate",()=>assert.throws(()=>P.normalize(project([req(),req("BLENDER")]))));
test("deduplicate receiver identical item",()=>assert.equal(P.normalize(inventory([item(),item("BLENDER")])).items.length,1));
test("reject nonnumeric minimum requirement",()=>assert.throws(()=>P.normalize(project([req("Blender","v4.0","minimum")]))));
test("reject presence rule with version",()=>assert.throws(()=>P.normalize(project([req("Blender","4.0","any")]))));
test("reject versionless exact",()=>assert.throws(()=>P.normalize(project([req("Blender","","exact")]))));
test("reject incorrect role",()=>assert.throws(()=>P.normalize(project(),"inventory")));
test("reject wrong schema",()=>assert.throws(()=>P.normalize({...project(),schemaVersion:2})));
test("reject invalid category, rule, coverage and notes",()=>{
  assert.throws(()=>P.normalize(project([req("x","","any","bad")])));assert.throws(()=>P.normalize(project([req("x","","bad")])));
  assert.throws(()=>P.normalize(inventory([],{font:"maybe"})));assert.throws(()=>P.normalize({...project(),notes:"bad"}));
});
test("reject malformed JSON",()=>assert.throws(()=>P.parse("{broken")));
test("accept Windows BOM",()=>assert.equal(P.parse("\uFEFF"+JSON.stringify(project()),"project").type,"project"));
test("import size limit",()=>assert.throws(()=>P.parse("x".repeat(P.MAX_JSON+1))));
test("import entry limit",()=>assert.throws(()=>P.normalize(project(Array(P.MAX_ITEMS+1).fill(req())))));
test("unknown properties ignored, no paths imported from extras",()=>assert.equal(P.normalize({...project(),absolutePath:"secret"}).absolutePath,undefined));
test("text export includes every status and uncertainty",()=>{
  const report=P.compare(ex("project"),ex("receiver")),txt=P.asText(report);
  for(const row of report.rows)assert(txt.includes(row.name));
  assert(txt.includes("Metadata comparison only"));
});
test("demo script matches real examples",()=>{
  const vm=require("node:vm"),context={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../demo.js"),"utf8"),context);
  assert.equal(JSON.stringify(context.window.ProjectPassportDemo.project),JSON.stringify(ex("project")));
  assert.equal(JSON.stringify(context.window.ProjectPassportDemo.inventory),JSON.stringify(ex("receiver")));
});
test("strict validation never modifies caller object",()=>{const raw=project([req()]);const before=JSON.stringify(raw);P.normalize(raw);assert.equal(JSON.stringify(raw),before)});
test("merge combines and deduplicates only inventories, resets coverage",()=>{
 const a=inventory([item("Blender","4.3")],{application:"complete"}), b=inventory([item("Blender","4.3"),item("Helvetica","","font")],{font:"complete"});
 const merged=P.mergeInventory(a,b);assert.equal(merged.items.length,2);assert(Object.values(merged.coverage).every(v=>v==="partial"));assert(merged.notes.some(n=>n.includes("Merged")));
 assert.throws(()=>P.mergeInventory(a,project()));
});
test("reject misleading whitespace on asset path",()=>assert.throws(()=>P.assetPath(" folder/file.png ")));
