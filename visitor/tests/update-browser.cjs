/* A second release must be picked up by simply reopening/returning to the app. Run with Playwright. */
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright"),base=path.resolve(__dirname,".."),prefix="/xstage/visitor/";
let release="";
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://localhost"),name=u.pathname.slice(prefix.length)||"index.html",file=path.resolve(base,name);
 if(!u.pathname.startsWith(prefix)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 res.writeHead(200,{"Content-Type":{".js":"text/javascript",".html":"text/html",".css":"text/css"}[path.extname(file)]||"application/octet-stream","Cache-Control":"max-age=600"});
 let body=fs.readFileSync(file);
 if(release&&name==="sw.js")body=String(body).replace(/const VERSION="[^"]+"/,'const VERSION="visitor-test-'+release+'"');
 if(release&&name==="app.js")body=String(body).replace(/const APP_VERSION="[^"]+"/,'const APP_VERSION="'+release+'"');
 res.end(body);
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:["--no-sandbox"]});
 try{
  const context=await browser.newContext();
  await context.route(/supabase-js/,r=>r.fulfill({contentType:"text/javascript",body:'window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}}})}'}));
  await context.route(/fonts\.|cdnjs|unpkg|qrcode/,r=>r.fulfill({contentType:"text/javascript",body:""}));
  const page=await context.newPage();await page.goto("http://127.0.0.1:"+server.address().port+prefix);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);await page.waitForTimeout(500);
  release="v9.9.9";
  await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
  await page.locator("text=v9.9.9").first().waitFor({timeout:30000});
  console.log("PASS: a new release loads by itself after returning to the app");
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
