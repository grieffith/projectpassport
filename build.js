// Rebuild the standalone application from the editable sources. Node.js only needed for development.
const fs=require("node:fs"), crypto=require("node:crypto"), path=require("node:path");
const root=__dirname, read=name=>fs.readFileSync(path.join(root,name),"utf8");
const digest=text=>"'sha256-"+crypto.createHash("sha256").update(text,"utf8").digest("base64")+"'";
let html=read("index.html");
const style=read("style.css");
const scripts=["engine.js","demo.js","app.js"].map(read);
const csp="default-src 'none'; script-src "+scripts.map(digest).join(" ")+"; style-src "+digest(style)+"; img-src data:; connect-src 'none'; font-src 'none'; base-uri 'none'; form-action 'none'";
html=html.replace(/content="default-src[^"]*"/, "content=\""+csp+"\"").replace('<link rel="stylesheet" href="style.css">',()=>"<style>"+style+"</style>");
["engine.js","demo.js","app.js"].forEach((name,i)=>{if(/<\/script/i.test(scripts[i]))throw new Error("Unescaped script closing tag");html=html.replace('<script defer src="'+name+'"></script>',"");});
// Execute bundled scripts at the bottom, after all DOM nodes exist.
html=html.replace("</body>",()=>scripts.map(x=>"<script>"+x+"</script>").join("\n")+"\n</body>");
fs.writeFileSync(path.join(root,"ProjectPassport.html"),html);
console.log("Built standalone ProjectPassport.html ("+Buffer.byteLength(html)+" bytes).");
