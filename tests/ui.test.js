// Minimal DOM fixture for app-controller integration tests.
// This is not a real browser or visual-layout test.
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),crypto=require("node:crypto");
const P=require("../engine.js"),root=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(root,"app.js"),"utf8");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
class FakeElement {
  constructor(tag="div"){this.tagName=tag;this.children=[];this.events={};this.attributes={};this.value="";this.checked=false;this.hidden=false;this.disabled=false;this.files=[];this.className="";this.textContent="";this.open=false;this.classList={toggle:(cls,on)=>{let a=new Set(this.className.split(" ").filter(Boolean));on?a.add(cls):a.delete(cls);this.className=[...a].join(" ")},add:cls=>this.classList.toggle(cls,true),remove:cls=>this.classList.toggle(cls,false)};}
  addEventListener(name,handler){(this.events[name]??=[]).push(handler)}
  async emit(name,more={}){for(const cb of this.events[name]||[])await cb({preventDefault(){},...more})}
  click(){return this.emit("click")}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  remove(){}
  focus(){}
  querySelector(tag){return this.children.find(n=>n.tagName===tag)}
  setAttribute(k,v){this.attributes[k]=v}
  showModal(){this.open=true}
  close(){this.open=false}
}
function fixture(){
 const ids=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new FakeElement()]));
 const body=new FakeElement("body"),doc=new FakeElement();
 doc.createElement=tag=>{const e=new FakeElement(tag);if(tag==="a")e.click=()=>downloads.push({filename:e.download,url:e.href});return e};
 doc.createTextNode=s=>({textContent:s});
 doc.getElementById=id=>ids.get(id)||flatten(body).find(x=>x.id===id)||flatten(ids.get("coverage-controls")).find(x=>x.id===id);
 doc.body=body;
 const $=id=>doc.getElementById(id),downloads=[],blobs=[],confirmations=[];
 function flatten(node){return node?[node,...(node.children||[]).flatMap(flatten)]:[]}
 $("empty-state").append(new FakeElement("strong"),new FakeElement("p"));
 $("result-filter").value="all";$("item-kind").value="application";$("item-rule").value="any";
 const demo={project:JSON.parse(fs.readFileSync(path.join(root,"examples/project.json"),"utf8")),inventory:JSON.parse(fs.readFileSync(path.join(root,"examples/receiver.json"),"utf8"))};
 const ctx={document:doc,window:{Passport:P,ProjectPassportDemo:demo,confirm:s=>{confirmations.push(s);return true}},Blob:class{constructor(content,options){this.content=content;this.options=options;blobs.push(this)}},URL:{createObjectURL:()=> "blob:fixture",revokeObjectURL(){}},setTimeout:()=>0,clearTimeout:()=>{}};
 vm.runInNewContext(source,ctx);
 return {$,downloads,blobs,confirmations,demo};
}
test("initial workspace disables report exports",()=>{const {$}=fixture();assert.equal($("export-json").disabled,true);assert.equal($("project-pill").textContent,"Not loaded")});
test("demo loads correct report, filters and searches",async()=>{
 const {$}=fixture();await $("demo-button").click();assert.equal($("count-matched").textContent,4);assert.equal($("count-missing").textContent,2);assert.equal($("result-body").children.length,8);
 $("result-filter").value="mismatch";await $("result-filter").emit("change");assert.equal($("result-body").children.length,1);
 $("result-search").value="no result";await $("result-search").emit("input");assert.equal($("result-body").children.length,0);assert.equal($("empty-state").hidden,false);
});
test("demo exports complete report even with active filter",async()=>{
 const {$,downloads,blobs}=fixture();await $("demo-button").click();$("result-filter").value="unknown";await $("result-filter").emit("change");await $("export-json").click();
 assert.equal(downloads.length,1);const report=JSON.parse(blobs[0].content[0]);assert.equal(report.rows.length,8);assert.equal(report.counts.unknown,1);
 await $("export-text").click();assert(blobs[1].content[0].includes("COMPATIBILITY REPORT"));
});
test("invalid import keeps previous project",async()=>{
 const {$}=fixture();await $("demo-button").click();const before=$("project-title").textContent;
 await $("project-drop").emit("drop",{dataTransfer:{files:[{size:4,text:async()=>"{bad"}]}});
 // Drop handler starts the async import; allow its microtask to settle.
 await Promise.resolve();await Promise.resolve();
 assert.equal($("project-title").textContent,before);assert($("notice").textContent.includes("Invalid JSON"));
});
test("JSON file chooser imports valid project and inventory",async()=>{
 const {$,demo}=fixture();
 for(const type of ["project","inventory"]){const json=JSON.stringify(demo[type]);$(type+"-input").files=[{size:json.length,text:async()=>json}];await $(type+"-input").emit("change")}
 assert.equal($("count-matched").textContent,4);assert.equal($("inventory-pill").textContent,"Loaded");
});
test("manual builder adds, removes, validates, exports",async()=>{
 const {$,downloads,blobs}=fixture();await $("project-edit").click();assert.equal($("editor").open,true);
 $("item-name").value="Blender";$("item-rule").value="minimum";await $("item-rule").emit("change");$("item-version").value="4.3.2";await $("add-form").emit("submit");
 assert.equal($("entry-count").textContent,"1 entries");$("item-name").value="Blender";$("item-version").value="4.3.2";await $("add-form").emit("submit");assert($("editor-error").textContent.includes("Duplicate"));
 $("editor-title").value="Studio project";await $("editor-export").click();assert.equal($("editor").open,false);assert.equal($("project-title").textContent,"Studio project");
 assert.equal(downloads.length,1);assert.equal(JSON.parse(blobs[0].content[0]).requirements[0].version,"4.3.2");
 await $("project-edit").click();await $("entry-list").children[0].children[1].click();await $("editor-save").click();assert($("project-meta").textContent.startsWith("0 requirements"));
});
test("asset folder selection stores relative names only",async()=>{
 const {$}=fixture();await $("inventory-edit").click();$("folder-input").files=[{webkitRelativePath:"private root/textures/shot.png"},{webkitRelativePath:"private root/footage/clip.mov"}];await $("folder-input").emit("change");
 assert.equal($("entry-count").textContent,"2 entries");assert($("entry-list").children[0].children[0].children[0].textContent==="textures/shot.png");
 $("coverage-asset").checked=true;await $("editor-save").click();assert($("inventory-meta").textContent.startsWith("2 inventory entries"));
});
test("reset clears report and export buttons",async()=>{const {$,confirmations}=fixture();await $("demo-button").click();await $("reset-button").click();assert.equal(confirmations.length,1);assert.equal($("export-json").disabled,true);assert.equal($("count-matched").textContent,"—")});
test("standalone release contains exact CSP hashes and no external script or stylesheet",()=>{
 const bundle=fs.readFileSync(path.join(root,"ProjectPassport.html"),"utf8");
 assert(!/<script[^>]+src=/.test(bundle));assert(!/<link[^>]+rel="stylesheet"/.test(bundle));
 for(const m of bundle.matchAll(/<(script|style)>([\s\S]*?)<\/\1>/g)){const hash=crypto.createHash("sha256").update(m[2],"utf8").digest("base64");assert(bundle.includes("'sha256-"+hash+"'"))}
 assert(bundle.includes("connect-src 'none'"));
});
test("merge inventory adds entries and resets coverage",async()=>{
 const {$}=fixture();await $("demo-button").click();
 const j=JSON.stringify({schemaVersion:1,type:"inventory",title:"Second scan",items:[{kind:"font",name:"Helvetica",version:""}],coverage:{font:"complete"}});
 $("inventory-merge-input").files=[{size:j.length,text:async()=>j}];await $("inventory-merge-input").emit("change");
 assert.equal($("count-matched").textContent,5);assert.equal($("count-missing").textContent,0);assert.equal($("count-unknown").textContent,2);
});
test("reset ignores an unfinished import",async()=>{
 const {$,demo}=fixture();let finish;
 $("project-input").files=[{size:100,text:()=>new Promise(resolve=>finish=resolve)}];
 const pending=$("project-input").emit("change");await $("reset-button").click();finish(JSON.stringify(demo.project));await pending;
 assert.equal($("project-pill").textContent,"Not loaded");
});
