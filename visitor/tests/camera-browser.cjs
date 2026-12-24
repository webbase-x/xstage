/* Browser integration: synthetic MediaStreams and stub OCR result only.
 * No real visitor, camera, OAuth or database is used. Run with Playwright.
 */
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright"),org="00000000-0000-4000-8000-000000000001",base=path.resolve(__dirname,".."),prefix="/xstage/visitor/";
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://localhost"),file=path.resolve(base,u.pathname.slice(prefix.length)||"index.html");
 if(!u.pathname.startsWith(prefix)||!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 const mime={".js":"text/javascript",".html":"text/html",".css":"text/css",".svg":"image/svg+xml",".png":"image/png",".webmanifest":"application/manifest+json"}[path.extname(file)]||"application/octet-stream";
 res.writeHead(200,{"Content-Type":mime});fs.createReadStream(file).pipe(res)
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:["--no-sandbox"]});
 try{
  const context=await browser.newContext({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:"block"});
  await context.route("https://**/*",r=>r.abort());
  await context.route("**/card-ocr.js?v=7",r=>r.fulfill({contentType:"text/javascript",body:`
   export * from "./card-ocr.js?test=1";
   export function prepareLocalOcr(){return {dispose(){}}}
   export function preparePortrait(){return {dispose(){}}}
   export async function scanLocalText(card){if(!card.width||!card.height)throw Error("missing card");window.__captures++;return {name:"นายสมชาย ตัวอย่าง",angle:0,boxes:[],status:"อ่านชื่อจากบัตรแล้ว",code:"ok"}}
   export async function scanCardPortrait(){return {photo:"",method:"none"}}
  `}));
  await context.addInitScript(({org})=>{
   window.__calls=[];window.__streams=[];window.__captures=0;window.__blank=false;window.__wrongCamera=false;window.__missingCamera=false;
   const user={id:"synthetic-user",email:"synthetic@example.invalid",user_metadata:{full_name:"เจ้าหน้าที่ทดสอบ"}};
   window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user}}}),onAuthStateChange(){}},rpc:async(name,{p_action})=>{
    if(p_action==="bootstrap")return {data:{organizations:[{id:org,name:"หน่วยงานทดสอบ"}]}};
    if(p_action==="dashboard")return {data:{role:"guard",org:{id:org,name:"หน่วยงานทดสอบ"},members:[],stats:{today:0,active:0},visits:[],line:{configured:false},push_devices:0,line_linked:false,departments:[],contacts:[],followed_departments:[]}};
    throw Error(p_action)
   }})};
   Object.defineProperty(navigator.mediaDevices,"enumerateDevices",{configurable:true,value:async()=>[{kind:"videoinput",deviceId:"usb-card",label:"USB Camera"},{kind:"videoinput",deviceId:"rear-qr",label:"Rear Camera"}]});
   Object.defineProperty(navigator.mediaDevices,"getUserMedia",{configurable:true,value:async constraints=>{
    window.__calls.push(constraints);const wanted=constraints.video.deviceId?.exact;
    if(window.__missingCamera&&wanted)throw Object.assign(Error("missing"),{name:"NotFoundError"});
    const actual=window.__wrongCamera?"usb-card":wanted||"rear-qr";const canvas=document.createElement("canvas");canvas.width=640;canvas.height=360;
    const ctx=canvas.getContext("2d"),stream=canvas.captureStream(12),track=stream.getVideoTracks()[0];window.__streams.push(track);
    Object.defineProperty(track,"getSettings",{value:()=>({deviceId:actual})});Object.defineProperty(track,"label",{value:actual==="usb-card"?"USB Camera":"Rear Camera"});
    const draw=()=>{ctx.fillStyle=actual==="usb-card"?"#353535":"#233853";ctx.fillRect(0,0,640,360);if(window.__blank)return;
     // Centered 90% of the real 85.6:54 guide; dark printed structure.
     const gh=360*.92,gw=gh*85.6/54,l=Math.round(320-gw*.45),r=Math.round(320+gw*.45),t=Math.round(180-gh*.45),b=Math.round(180+gh*.45);
     ctx.fillStyle="#dedede";ctx.fillRect(l,t,r-l,b-t);ctx.fillStyle="#373737";
     for(let y=t+30;y<b-25;y+=26)for(let x=l+26;x<r-26;x+=22)ctx.fillRect(x,y,16,6);
     ctx.fillRect(l+(r-l)*.7,t+32,(r-l)*.20,(b-t)*.35)
    };
    draw();const timer=setInterval(()=>{if(track.readyState==="ended")clearInterval(timer);else draw()},65);return stream
   }});
  },{org});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:"+server.address().port+prefix);
  await page.locator('[data-action="service-start"][data-value="camera"]').waitFor();
  const settings=async()=>{await page.locator("#menu-trigger").click();await page.locator('[data-action="tab"][data-value="camera-settings"]').click();await page.locator("#camera-settings-card option[value=usb-card]").waitFor({state:"attached"})};
  await settings();await page.locator("#camera-settings-card").selectOption("usb-card");
  await page.locator("#camera-test-status").filter({hasText:"USB Camera"}).waitFor();assert.equal(await page.evaluate(()=>document.querySelector("#camera-test-video").srcObject.getVideoTracks()[0].getSettings().deviceId),"usb-card");
  await page.locator("#camera-settings-qr").selectOption("rear-qr");await page.locator("#camera-test-status").filter({hasText:"Rear Camera"}).waitFor();assert.equal(await page.evaluate(()=>document.querySelector("#camera-test-video").srcObject.getVideoTracks()[0].getSettings().deviceId),"rear-qr");assert.equal(await page.evaluate(()=>window.__streams.at(-2).readyState),"ended");
  await page.locator("#camera-settings-mode").selectOption("auto");
  assert.equal(await page.locator("#camera-device-count").textContent(),"พบกล้อง 2 ตัว");
  await page.reload();await page.locator('[data-action="service-start"][data-value="camera"]').waitFor();await settings();
  assert.equal(await page.locator("#camera-settings-card").inputValue(),"usb-card");assert.equal(await page.locator("#camera-settings-qr").inputValue(),"rear-qr");assert.equal(await page.locator("#camera-settings-mode").inputValue(),"auto");
  if(process.env.CAMERA_SCREENSHOT)await page.screenshot({path:process.env.CAMERA_SCREENSHOT,fullPage:true});
  await page.getByRole("button",{name:"กลับหน้าบริการ",exact:true}).click();
  await page.locator('[data-action="service-start"][data-value="camera"]').click();
  await page.waitForFunction(()=>window.__captures===1,{timeout:15000});
  await page.locator('input[name="visitor_name"]').waitFor();
  await page.waitForFunction(()=>document.querySelector('input[name="visitor_name"]')?.value==="นายสมชาย ตัวอย่าง");
  assert.equal(await page.evaluate(()=>window.__calls.at(-1).video.deviceId.exact),"usb-card");
  assert.equal(await page.evaluate(()=>window.__streams.at(-1).readyState),"ended");
  await page.evaluate(()=>window.__blank=true);
  await page.locator('[data-action="camera"]').click();await page.locator("#card-auto-status").waitFor();await page.waitForTimeout(1300);
  assert.equal(await page.evaluate(()=>window.__captures),1);
  await page.locator("#card-capture-mode").selectOption("manual");
  await page.evaluate(()=>window.__wrongCamera=true);
  await page.locator("#card-camera-choice").selectOption("rear-qr");
  await page.locator("#card-active-camera").filter({hasText:"กล้องไม่ตรงกับที่เลือก"}).waitFor();assert.equal(await page.locator('[data-action="capture"]').isDisabled(),true);assert.equal(await page.evaluate(()=>window.__streams.at(-1).readyState),"ended");
  await page.evaluate(()=>window.__wrongCamera=false);
  await page.locator("#card-camera-choice").selectOption("usb-card");await page.locator("#card-active-camera").filter({hasText:"USB Camera"}).waitFor();
  await page.locator("#card-camera-choice").selectOption("rear-qr");await page.locator("#card-active-camera").filter({hasText:"Rear Camera"}).waitFor();
  assert.equal(await page.evaluate(()=>document.querySelector("#camera-slot video").srcObject.getVideoTracks()[0].getSettings().deviceId),"rear-qr");
  await page.waitForFunction(()=>window.__calls.at(-1).video.deviceId.exact==="rear-qr");
  await page.waitForFunction(()=>document.querySelector('[data-action="capture"]')?.disabled===false);
  assert.equal(await page.evaluate(()=>window.__streams.at(-2).readyState),"ended");
  await page.evaluate(()=>window.__blank=false);
  await page.locator('[data-action="capture"]').click();
  await page.waitForFunction(()=>window.__captures===2);
  assert.equal(await page.evaluate(()=>window.__streams.at(-1).readyState),"ended");
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem("visitor-camera-settings-v1"))),{cardId:"rear-qr",qrId:"rear-qr",mode:"manual",cardLastId:"rear-qr",qrLastId:"rear-qr"});
  // The last live selection and shutter mode must reopen without another choice.
  await page.reload();await page.locator('[data-action="service-start"][data-value="camera"]').waitFor();
  await page.evaluate(()=>window.__blank=true);await page.locator('[data-action="service-start"][data-value="camera"]').click();
  await page.locator("#card-active-camera").filter({hasText:"Rear Camera"}).waitFor();
  assert.equal(await page.locator("#card-camera-choice").inputValue(),"rear-qr");assert.equal(await page.locator("#card-capture-mode").inputValue(),"manual");
  assert.equal(await page.evaluate(()=>document.querySelector("#camera-slot video").srcObject.getVideoTracks()[0].getSettings().deviceId),"rear-qr");
  // Automatic chooses the last actual camera on the next open, with no silent fallback for explicit selection.
  await page.locator("#card-camera-choice").selectOption("");await page.locator("#card-active-camera").filter({hasText:"Rear Camera"}).waitFor();
  await page.locator('[data-action="camera-close"]').click();await page.locator('[data-action="camera"]').click();await page.locator("#card-active-camera").filter({hasText:"Rear Camera"}).waitFor();
  assert.equal(await page.evaluate(()=>window.__calls.at(-1).video.deviceId.exact),"rear-qr");
  await page.locator('[data-action="camera-close"]').click();assert.ok(await page.evaluate(()=>window.__streams.every(t=>t.readyState==="ended")));
  assert.deepEqual(errors,[]);
  console.log("PASS: staff settings, two cameras, preference persistence, real frame stability and auto capture, blank rejection, camera switch, manual capture and track cleanup");
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
