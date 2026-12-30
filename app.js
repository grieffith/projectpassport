/* ProjectPassport browser UI — no network requests, no persistence. */
(() => {
  "use strict";
  const P = window.Passport, $ = id => document.getElementById(id);
  const state = {project:null, inventory:null, report:null, editorType:null, draft:null};
  const labels = {application:"Application",font:"Font",plugin:"Plugin / add-on",asset:"Asset"};
  const statusLabels = {matched:"Matched",missing:"Missing",mismatch:"Mismatch",unknown:"Unknown"};
  let noticeTimer;
  const request = {project:0,inventory:0};
  function notify(message, error = false) {
    const el = $("notice"); el.textContent = message;
    el.className = "notice visible" + (error ? " error" : "");
    clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { el.className = "notice"; }, 6500);
  }
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function rowsFor(type, passport = state.draft) { return type === "project" ? passport.requirements : passport.items; }
  function updateCard(type) {
    const data = state[type], loaded = Boolean(data), count = loaded ? rowsFor(type,data).length : 0;
    $(type+"-title").textContent = loaded ? data.title : type === "project" ? "No project selected" : "No inventory selected";
    $(type+"-meta").textContent = loaded ? count + (type === "project" ? " requirements" : " inventory entries") + " · JSON passport" : type === "project" ? "Drop a project JSON here or build one manually." : "Drop a receiver JSON here or build one manually.";
    if(type==="inventory")$("inventory-merge").disabled=!loaded;
    const pill = $(type+"-pill"); pill.textContent = loaded ? "Loaded" : "Not loaded"; pill.classList.toggle("loaded",loaded);
  }
  function renderReport() {
    state.report = state.project && state.inventory ? P.compare(state.project,state.inventory) : null;
    const r = state.report;
    for (const status of P.STATES) $("count-"+status).textContent = r ? r.counts[status] : "—";
    $("export-text").disabled = $("export-json").disabled = !r || r.total === 0;
    const notes = $("notes-list"); notes.replaceChildren();
    $("report-notes").hidden = !r || !r.notes.length;
    if (r) for (const note of r.notes) notes.append(el("li",note));
    renderRows();
  }
  function renderRows() {
    const body = $("result-body"); body.replaceChildren();
    const report = state.report, filter = $("result-filter").value, q = $("result-search").value.trim().toLowerCase();
    const rows = report ? report.rows.filter(x => (filter === "all" || x.status === filter) && (!q || (x.name+" "+x.kind+" "+x.reason).toLowerCase().includes(q))) : [];
    $("row-count").textContent = report ? rows.length+" / "+report.total+" shown" : "";
    // Keep huge inventories responsive; report export always includes every row.
    const cap = 1000;
    for (const row of rows.slice(0,cap)) {
      const tr = el("tr"), name = el("td"), expected = el("td",row.expected), detected = el("td",row.detected.slice(0,12).join(", ") || "Not listed"), status = el("td");
      name.append(el("strong",row.name),el("small",labels[row.kind]));
      if(row.note)name.append(el("small",row.note));
      if(row.detected.length>12)detected.append(el("small","+"+(row.detected.length-12)+" more in export"));
      status.append(el("span",statusLabels[row.status],"row-state "+row.status),el("small",row.reason));
      tr.append(name,expected,detected,status); body.append(tr);
    }
    if (rows.length > cap) $("row-count").textContent = cap+" of "+rows.length+" matches · export for full report";
    const empty = $("empty-state"); empty.hidden = rows.length > 0;
    if (!rows.length) {
      empty.querySelector("strong").textContent = !report ? "Ready to compare" : report.total ? "No matching results" : "No requirements";
      empty.querySelector("p").textContent = !report ? "Load both passports to compare requirements." : report.total ? "Change the result filter or search." : "Open the project builder to add requirements.";
    }
  }
  function update() { updateCard("project"); updateCard("inventory"); renderReport(); }
  function setPassport(type,data) { state[type] = P.normalize(data,type); request[type]++; update(); }
  async function importFile(type,file,merge=false) {
    if(!file)return;
    const current=++request[type];
    try {
      if (file.size > P.MAX_JSON) throw new Error("Passport exceeds the 2 MiB import limit.");
      const data = P.parse(await file.text(),type);
      if(current!==request[type])return;
      const result=merge && state.inventory ? P.mergeInventory(state.inventory,data) : data;
      setPassport(type,result); notify(merge?"Inventory merged. Coverage reset to partial.":"Imported "+data.title+".");
    } catch (e) { if(current===request[type])notify(e.message || String(e),true); }
  }
  function configureImport(type) {
    const input = $(type+"-input"), drop = $(type+"-drop");
    $(type+"-import").addEventListener("click",() => input.click());
    input.addEventListener("change",async () => { await importFile(type,input.files[0]); input.value = ""; });
    drop.addEventListener("dragover",e => { e.preventDefault(); drop.classList.add("dragover"); });
    drop.addEventListener("dragleave",() => drop.classList.remove("dragover"));
    drop.addEventListener("drop",e => {
      e.preventDefault();drop.classList.remove("dragover");
      if (!e.dataTransfer || e.dataTransfer.files.length !== 1) return notify("Drop exactly one passport JSON file.",true);
      importFile(type,e.dataTransfer.files[0]);
    });
  }
  function download(name,content,mime) {
    const url=URL.createObjectURL(new Blob([content],{type:mime}));
    const a=el("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function filename(title,suffix) {
    const base=title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60) || "passport";
    return "projectpassport-"+base+"-"+suffix;
  }
  function exportReport(format) {
    if(!state.report || !state.report.total)return;
    const r=state.report;
    download(filename(r.project,"report."+format), format==="json"?JSON.stringify(r,null,2)+"\n":P.asText(r),"text/"+(format==="json"?"json":"plain")+";charset=utf-8");
    notify("Report exported. Review it before sharing.");
  }
  function editorError(message) { $("editor-error").textContent=message || ""; }
  function renderEntryList() {
    const list=$("entry-list");list.replaceChildren();const entries=rowsFor(state.editorType);
    $("entry-count").textContent=entries.length+" entries";
    // Limit rendered entries, not the saved data. Remove controls remain available
    // for all entries via the pages.
    const perPage=120, maxPage=Math.max(0,Math.ceil(entries.length/perPage)-1);
    state.editorPage=Math.min(state.editorPage || 0,maxPage);
    if(!entries.length){list.append(el("div","No entries yet.","entry-empty"));return;}
    const start=state.editorPage*perPage;
    entries.slice(start,start+perPage).forEach((item,offset)=>{
      const row=el("div",undefined,"entry"), text=el("div"), remove=el("button","Remove","button ghost");
      remove.type="button";
      text.append(el("strong",item.name),el("small",labels[item.kind]+(item.version?" · "+item.version:"")+(item.rule && item.rule!=="any"?" · "+item.rule:"")+(item.sha256?" · SHA-256 recorded":"")));
      remove.setAttribute("aria-label","Remove "+item.name);
      remove.addEventListener("click",()=>{entries.splice(start+offset,1);renderEntryList();editorError("");});
      row.append(text,remove);list.append(row);
    });
    if(maxPage){
      const controls=el("div",undefined,"entry"), stat=el("span","Page "+(state.editorPage+1)+" / "+(maxPage+1)), group=el("div");
      const prev=el("button","Previous","button ghost"), next=el("button","Next","button ghost");prev.type=next.type="button";
      prev.disabled=state.editorPage===0;next.disabled=state.editorPage===maxPage;
      prev.addEventListener("click",()=>{state.editorPage--;renderEntryList();});
      next.addEventListener("click",()=>{state.editorPage++;renderEntryList();});
      group.append(prev,next);controls.append(stat,group);list.append(controls);
    }
  }
  function updateItemForm() {
    const asset=$("item-kind").value==="asset", project=state.editorType==="project";
    $("item-name").placeholder=asset?"footage/shot01.mov":"e.g. Blender";
    $("rule-field").hidden=!project;
    $("item-rule").disabled=asset;
    if(asset)$("item-rule").value="any";
    const enabled=!asset && (!project || $("item-rule").value!=="any");
    $("item-version").disabled=!enabled;
    if(!enabled)$("item-version").value="";
  }
  function readEditor() {
    const type=state.editorType, base={...state.draft,title:$("editor-title").value,notes:$("editor-notes").value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)};
    if(type==="inventory") {
      base.coverage={};
      for(const kind of P.TYPES)base.coverage[kind]=$("coverage-"+kind).checked?"complete":"partial";
    }
    return P.normalize(base,type);
  }
  function openEditor(type) {
    request[type]++;state.editorType=type;state.editorPage=0;
    state.draft=state[type]?P.normalize(state[type],type):P.empty(type,type==="project"?"Untitled project":"Receiver inventory");
    $("editor-heading").textContent=type==="project"?"Build project passport":"Build receiver inventory";
    $("editor-title").value=state.draft.title;$("editor-notes").value=state.draft.notes.join("\n");
    const controls=$("coverage-controls");controls.replaceChildren();$("coverage-box").hidden=type!=="inventory";
    if(type==="inventory")for(const kind of P.TYPES){
      const label=el("label"), input=el("input");input.type="checkbox";input.id="coverage-"+kind;input.checked=state.draft.coverage[kind]==="complete";
      label.append(input,document.createTextNode(kind));controls.append(label);
    }
    $("item-kind").value="application";$("item-name").value="";$("item-rule").value="any";$("item-version").value="";
    updateItemForm();editorError("");renderEntryList();$("editor").showModal();
  }
  function addItem(e) {
    e.preventDefault();try{
      const type=state.editorType, kind=$("item-kind").value, raw={kind,name:$("item-name").value,version:$("item-version").value};
      if(type==="project")raw.rule=$("item-rule").value;
      const key=type==="project"?"requirements":"items";
      // Validate a copy; do not alter the list if any item is invalid.
      state.draft=P.normalize({...state.draft,[key]:[...rowsFor(type),raw]},type);
      state.editorPage=Math.floor((rowsFor(type).length-1)/120);
      $("item-name").value="";$("item-version").value="";editorError("");renderEntryList();$("item-name").focus();
    }catch(e){editorError(e.message || String(e));}
  }
  async function addFolder(files) {
    try{
      if(!files.length)return;
      if(files.length>P.MAX_ITEMS)throw new Error("Folder exceeds the 10,000-file limit; select a smaller folder.");
      const type=state.editorType,key=type==="project"?"requirements":"items", entries=rowsFor(type).slice(), names=new Set(entries.filter(x=>x.kind==="asset").map(x=>x.name));
      let added=0;
      for(const file of files){
        const parts=file.webkitRelativePath.split("/");
        if(parts.length<2)throw new Error("Choose a directory, not individual files.");
        const name=P.assetPath(parts.slice(1).join("/"));
        if(names.has(name))continue;
        names.add(name);const item={kind:"asset",name,version:""};if(type==="project")item.rule="any";entries.push(item);added++;
      }
      state.draft=P.normalize({...state.draft,[key]:entries},type);state.editorPage=Math.floor(Math.max(0,entries.length-1)/120);
      renderEntryList();editorError(added+" relative file paths added. File contents were not read or hashed.");
    }catch(e){editorError(e.message || String(e));}
  }
  function saveEditor(exportIt) {
    try{
      const data=readEditor(),type=state.editorType;setPassport(type,data);
      if(exportIt) download(filename(data.title,type+".json"),JSON.stringify(data,null,2)+"\n","application/json;charset=utf-8");
      $("editor").close();notify(exportIt?"Passport saved and exported.":"Passport saved in this workspace.");
    }catch(e){editorError(e.message || String(e));}
  }
  for(const type of ["project","inventory"]){
    configureImport(type);$(type+"-edit").addEventListener("click",()=>openEditor(type));$("nav-"+type).addEventListener("click",()=>openEditor(type));
  }
  $("inventory-merge").addEventListener("click",()=>{if(state.inventory&&window.confirm("Only merge inventories from the same receiver computer. Coverage will reset to partial. Continue?"))$("inventory-merge-input").click();});
  $("inventory-merge-input").addEventListener("change",async()=>{await importFile("inventory",$("inventory-merge-input").files[0],true);$("inventory-merge-input").value="";});
  $("nav-check").addEventListener("click",()=>$("workspace").focus());
  $("demo-button").addEventListener("click",()=>{if((state.project||state.inventory)&&!window.confirm("Replace current workspace with synthetic example data?"))return;request.project++;request.inventory++;state.project=P.normalize(window.ProjectPassportDemo.project,"project");state.inventory=P.normalize(window.ProjectPassportDemo.inventory,"inventory");$("result-filter").value="all";$("result-search").value="";update();notify("Synthetic example loaded.");});
  $("reset-button").addEventListener("click",()=>{if((state.project||state.inventory)&&!window.confirm("Clear both passports from this workspace? Export files first if needed."))return;request.project++;request.inventory++;state.project=state.inventory=null;$("result-filter").value="all";$("result-search").value="";update();notify("Workspace cleared.");});
  $("result-filter").addEventListener("change",renderRows);$("result-search").addEventListener("input",renderRows);
  $("export-text").addEventListener("click",()=>exportReport("txt"));$("export-json").addEventListener("click",()=>exportReport("json"));
  $("editor-close").addEventListener("click",()=>$("editor").close());$("item-kind").addEventListener("change",updateItemForm);$("item-rule").addEventListener("change",updateItemForm);
  $("add-form").addEventListener("submit",addItem);$("folder-button").addEventListener("click",()=>$("folder-input").click());$("folder-input").addEventListener("change",async()=>{await addFolder(Array.from($("folder-input").files));$("folder-input").value="";});
  $("editor-save").addEventListener("click",()=>saveEditor(false));$("editor-export").addEventListener("click",()=>saveEditor(true));
  // Block browser navigation on an accidental file drop outside the zones.
  document.addEventListener("dragover",e=>e.preventDefault());document.addEventListener("drop",e=>e.preventDefault());
  update();
})();
