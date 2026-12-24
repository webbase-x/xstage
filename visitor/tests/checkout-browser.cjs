/* Real Chromium rendering, real local jsQR decoder, synthetic canvas-fed MediaStream.
 * No camera, OAuth, notifications or production visitor records are accessed.
 * Run with Playwright and Chromium installed: node tests/checkout-browser.cjs
 */
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright"),fixtures=require("./checkout-qr-fixtures.json");
const org="00000000-0000-4000-8000-000000000001",base=path.resolve(__dirname,".."),prefix="/xstage/visitor/";
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://localhost"),file=path.resolve(base,u.pathname.slice(prefix.length)||"index.html");
 if(!u.pathname.startsWith(prefix)||!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 const mime={".js":"text/javascript",".html":"text/html",".css":"text/css",".svg":"image/svg+xml",".png":"image/png",".webmanifest":"application/manifest+json"}[path.extname(file)]||"application/octet-stream";
 res.writeHead(200,{"Content-Type":mime});fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:["--no-sandbox"]});
 try{
  const context=await browser.newContext({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:"block"});
  await context.route("https://**/*",r=>r.abort());
  await context.addInitScript(({org,fixtures})=>{
   localStorage.setItem("visitor-camera-settings-v1",JSON.stringify({cardId:"usb-card",qrId:"rear-qr",mode:"manual"}));window.__calls=[];window.__nextQR="url";window.__closed={};window.__streams=[];
   const user={id:"synthetic-user",email:"synthetic@example.invalid",user_metadata:{full_name:"เจ้าหน้าที่ทดสอบ"}};
   const receipt=pass=>({pass_no:pass,visitor_name:"นายสมชาย ตัวอย่าง",recipient_name:"ฝ่ายวิชาการ",department_name:"ฝ่ายวิชาการ",checked_in_at:"2026-12-24T07:10:00Z",checked_out_at:"2026-12-24T07:35:00Z",issued_by_name:"เจ้าหน้าที่ A",checked_out_by_name:"เจ้าหน้าที่ B"});
   window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user}}}),onAuthStateChange(){}},rpc:async(name,{p_action,p_org,p_data})=>{
    if(p_action==="bootstrap")return {data:{organizations:[{id:org,name:"หน่วยงานทดสอบ"}]}};
    if(p_action==="dashboard")return {data:{role:"guard",org:{id:org,name:"หน่วยงานทดสอบ"},members:[],stats:{today:0,active:0},visits:[],line:{configured:false},push_devices:0,line_linked:false,departments:[],contacts:[],followed_departments:[]}};
    if(p_action==="checkout"){
     if(p_org!==org)throw Error("cross-org checkout");
     const pass=p_data.pass_no;window.__calls.push(pass);
     if(pass==="0000000000")return {data:{status:"NOT_FOUND",ok:false,visit:null}};
     if(window.__closed[pass])return {data:{status:"ALREADY_CHECKED_OUT",ok:false,visit:receipt(pass)}};
     window.__closed[pass]=true;return {data:{status:"CHECKED_OUT",ok:true,visit:receipt(pass)}};
    }
    throw Error(p_action)
   }})};
   Object.defineProperty(navigator.mediaDevices,"getUserMedia",{configurable:true,value:async constraints=>{
    if(constraints.video.deviceId?.exact!=="rear-qr")throw Error("saved QR camera not selected");
    const matrix=fixtures[window.__nextQR],canvas=document.createElement("canvas");canvas.width=640;canvas.height=480;
    const ctx=canvas.getContext("2d"),stream=canvas.captureStream(12),track=stream.getVideoTracks()[0];window.__streams.push(track);Object.defineProperty(track,"getSettings",{value:()=>({deviceId:"rear-qr"})});Object.defineProperty(track,"label",{value:"Rear Camera"});
    const draw=()=>{const size=8,n=matrix.length,startX=Math.floor((canvas.width-n*size)/2),startY=Math.floor((canvas.height-n*size)/2);ctx.fillStyle="#fff";ctx.fillRect(0,0,640,480);ctx.fillStyle="#000";matrix.forEach((row,y)=>[...row].forEach((v,x)=>{if(v==="1")ctx.fillRect(startX+x*size,startY+y*size,size,size)}))};
    draw();const timer=setInterval(()=>{if(track.readyState==="ended")clearInterval(timer);else draw()},80);return stream
   }});
  },{org,fixtures});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  const url="http://127.0.0.1:"+server.address().port+prefix;
  await page.goto(url+"#checkout=ABCDEF1234&org="+org);
  await page.getByText("บันทึกออกเรียบร้อยแล้ว",{exact:true}).waitFor();
  await page.getByText("นายสมชาย ตัวอย่าง",{exact:true}).waitFor();
  await page.getByText("25 นาที",{exact:true}).waitFor();
  assert.equal(await page.locator("#checkout-form").count(),0);
  assert.equal(await page.locator(".checkout-receipt").getByText("เจ้าหน้าที่ A",{exact:true}).count(),1);
  assert.equal(await page.locator(".checkout-receipt").getByText("เจ้าหน้าที่ B",{exact:true}).count(),1);
  assert.deepEqual(await page.evaluate(()=>window.__calls),["ABCDEF1234"]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(process.env.CHECKOUT_SCREENSHOT)await page.screenshot({path:process.env.CHECKOUT_SCREENSHOT,fullPage:true});
  // Actual QR decoding using a canvas-backed media stream. Verify stopped track after each read.
  await page.getByRole("button",{name:"สแกน QR รายการถัดไป"}).click();
  await page.getByText("EEEEEE2222",{exact:true}).waitFor({timeout:15000});
  assert.deepEqual(await page.evaluate(()=>window.__calls),["ABCDEF1234","EEEEEE2222"]);
  assert.equal(await page.evaluate(()=>window.__streams.at(-1).readyState),"ended");
  // Legacy code in a QR must be decoded and detected as the same already-closed pass.
  await page.evaluate(()=>window.__nextQR="legacy");await page.getByRole("button",{name:"สแกน QR รายการถัดไป"}).click();
  await page.getByText("บันทึกออกแล้วก่อนหน้านี้",{exact:true}).waitFor({timeout:15000});
  assert.deepEqual(await page.evaluate(()=>window.__calls),["ABCDEF1234","EEEEEE2222","EEEEEE2222"]);
  assert.equal(await page.evaluate(()=>window.__streams.at(-1).readyState),"ended");
  // Wrong-tenant QR is rejected locally without invoking checkout.
  await page.evaluate(()=>window.__nextQR="foreign");await page.getByRole("button",{name:"สแกน QR รายการถัดไป"}).click();
  await page.getByText("QR นี้ไม่ใช่ใบผ่านของหน่วยงานนี้ กรุณาสแกนใบผ่านที่ถูกต้อง",{exact:true}).waitFor({timeout:15000});
  assert.equal(await page.evaluate(()=>window.__calls.length),3);
  await page.getByRole("button",{name:"ปิดกล้อง",exact:true}).click();
  assert.equal(await page.evaluate(()=>window.__streams.at(-1).readyState),"ended");
  await page.locator('input[name="pass_no"]').fill("0000000000");await page.locator("#checkout-form button").click();
  await page.getByText("ไม่พบใบผ่าน",{exact:true}).waitFor();
  assert.equal(await page.locator("#checkout-form").count(),0);
  assert.equal(await page.locator(".checkout-details").count(),0);
  await page.getByRole("button",{name:"กรอกเลขใบผ่าน",exact:true}).click();
  await page.locator("#checkout-form").waitFor();
  assert.deepEqual(errors,[]);
  console.log("PASS: mobile receipt, real QR decode (URL and legacy), duplicate, wrong tenant, stopped camera tracks, manual missing and reset");
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
