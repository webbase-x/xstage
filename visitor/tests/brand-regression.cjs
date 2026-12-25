/* Verify the released icon references, dimensions and simulated notification payload; no live devices or services. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const base = path.resolve(__dirname, "..");
const read = p => fs.readFileSync(path.join(base,p),"utf8");
const html = read("index.html"), app = read("app.js"), sw = read("sw.js"), manifest = JSON.parse(read("manifest.webmanifest"));
const mark = "assets/visitor-mark-r130.svg";
assert.equal(manifest.name,"X-Stage VISITOR");
for(const key of ["id","scope","start_url"])assert.equal(manifest[key],"/xstage/visitor/");
assert.equal(manifest.display,"standalone");
assert.ok(html.includes(mark));
assert.equal(app.split(mark).length-1,3);
assert.ok(sw.includes(mark));
assert.match(html,/manifest\.webmanifest\?v=130/);
assert.match(html,/app\.js\?v=47/);
assert.match(sw,/visitor-v2\.5\.5/);
assert.match(app,/const APP_VERSION="v2\.5\.5"/);
assert.match(html,/<title>X-Stage VISITOR v2\.5\.5<\/title>/);
assert.match(html,/class="loading-version">v2\.5\.5/);
assert.match(html,/style\.css\?v=19/);
assert.match(sw,/style\.css\?v=19/);
assert.match(app,/card-ocr\.js\?v=11/);
assert.match(sw,/card-ocr\.js\?v=11/);
assert.match(sw,/portrait-crop\.js\?v=2/);
assert.ok(sw.includes("camera-capture.js?v=4"));assert.ok(app.includes("camera-capture.js?v=4"));assert.ok(sw.includes("assets/qr/jsqr-1.4.0.js"));assert.ok(fs.existsSync(path.join(base,"assets/qr/LICENSE-jsqr.txt")));
const icons = [
  ["visitor-favicon-32-r130.png",32],
  ["visitor-favicon-64-r130.png",64],
  ["visitor-apple-180-r130.png",180],
  ["visitor-icon-192-r130.png",192],
  ["visitor-icon-512-r130.png",512],
  ["visitor-mask-512-r130.png",512],
  ["visitor-badge-96-r130.png",96],
];
for(const [name,size] of icons){
  const data = fs.readFileSync(path.join(base,"assets",name));
  assert.equal(data.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
  assert.equal(data.readUInt32BE(16),size);
  assert.equal(data.readUInt32BE(20),size);
  assert.ok(sw.includes("assets/"+name));
  if(name.includes("favicon")||name.includes("apple"))assert.ok(html.includes("assets/"+name));
}
for(const item of manifest.icons){
  const icon = icons.find(x=>"assets/"+x[0]===item.src);
  assert.ok(icon);assert.equal(item.sizes,icon[1]+"x"+icon[1]);assert.equal(item.type,"image/png");
}
assert.equal(manifest.icons.filter(i=>i.purpose==="maskable").length,1);
assert.ok(manifest.icons.some(i=>i.purpose==="maskable"&&i.src==="assets/visitor-mask-512-r130.png"));
const listeners={},scope="https://webbase-x.github.io/xstage/visitor/";
let result;
const context=vm.createContext({URL,location:new URL(scope),self:{registration:{scope,showNotification:async(title,options)=>{result={title,options}}},addEventListener:(name,fn)=>listeners[name]=fn}});
vm.runInContext(sw,context);
(async()=>{
 let pending;
 listeners.push({data:{json:()=>({title:"ผู้มาติดต่อ",body:"ทดสอบ",url:"https://example.invalid/"})},waitUntil:p=>pending=p});
 await pending;
 assert.equal(result.title,"ผู้มาติดต่อ");
 assert.equal(result.options.icon,scope+"assets/visitor-icon-192-r130.png");
 assert.equal(result.options.badge,scope+"assets/visitor-badge-96-r130.png");
 assert.equal(result.options.data.url,scope);
 console.log("PASS: app logo, favicons, print, manifest identity, iOS/Android, maskable, notification icon/badge, cache revision and notification scope");
})().catch(e=>{console.error(e);process.exitCode=1});
