// Optional actual browser smoke test. Install dev dependencies and Chromium first.
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{pathToFileURL}=require("node:url");
const root=path.resolve(__dirname,"..");
(async()=>{
 const browser=await chromium.launch({headless:true});
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"pp-browser-"));
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
  const errors=[],network=[];
  page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
  page.on("request",r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
  await page.goto(pathToFileURL(path.join(root,"ProjectPassport.html")).href);
  assert(await page.locator("#export-json").isDisabled());
  await page.locator("#demo-button").click();
  assert.equal(await page.locator("#count-matched").textContent(),"4");
  assert.equal(await page.locator("#result-body tr").count(),8);
  await page.locator("#result-filter").selectOption("mismatch");
  assert.equal(await page.locator("#result-body tr").count(),1);
  const dl=page.waitForEvent("download");await page.locator("#export-json").click();const download=await dl;
  await download.saveAs(path.join(temp,"report.json"));assert.equal(JSON.parse(fs.readFileSync(path.join(temp,"report.json"),"utf8")).rows.length,8);
  await page.locator("#project-edit").click();assert(await page.locator("#editor").isVisible());
  await page.locator("#item-kind").selectOption("font");await page.locator("#item-name").fill("Test Font");await page.locator("#add-form button[type=submit]").click();
  assert((await page.locator("#entry-count").textContent()).includes("9 entries"));await page.locator("#editor-save").click();
  assert((await page.locator("#project-meta").textContent()).includes("9 requirements"));
  await page.locator("#project-input").setInputFiles(path.join(root,"examples/project.json"));
  await page.waitForFunction(()=>document.getElementById("project-meta").textContent.startsWith("8 requirements"));
  await page.locator("#inventory-input").setInputFiles(path.join(root,"examples/receiver.json"));
  await page.waitForFunction(()=>document.getElementById("count-matched").textContent==="4");
  // Dispatch a synthetic file drop to exercise the standard drop event path.
  const dt=await page.evaluateHandle(data=>{const d=new DataTransfer();d.items.add(new File([data],"project.json",{type:"application/json"}));return d;},fs.readFileSync(path.join(root,"examples/project.json"),"utf8"));
  await page.locator("#project-drop").dispatchEvent("drop",{dataTransfer:dt});await dt.dispose();
  await page.waitForFunction(()=>document.getElementById("notice").textContent.startsWith("Imported "));
  await page.locator("#result-filter").selectOption("all");
  await page.setViewportSize({width:390,height:844});assert(await page.locator("#project-edit").isVisible());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2));
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  console.log("Browser smoke passed: offline standalone launch, demo, builder, import, drop, export and mobile-width layout.");
 }finally{await browser.close();fs.rmSync(temp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
