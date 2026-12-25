// The black bands must stay full width and horizontal on a rotated card (real browser canvas).
const assert=require("node:assert/strict"),fs=require("fs"),path=require("path"),http=require("http");
const {chromium}=require("playwright");
const root=path.join(__dirname,"..");
(async()=>{
 const server=http.createServer((q,r)=>{const name=q.url.split("?")[0].slice(1);if(name&&!name.endsWith(".js")){r.statusCode=404;return r.end()}if(!name){r.setHeader("content-type","text/html");return r.end("<!doctype html>")}r.setHeader("content-type","text/javascript");r.end(fs.readFileSync(path.join(root,path.basename(name))))});
 await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port+"/");
  const result=await page.evaluate(async()=>{
   const Card=await import("/card-ocr.js"),src=document.createElement("canvas");src.width=200;src.height=320;
   return [0,90,180,270].map(angle=>{
    src.getContext("2d").fillStyle="#fff";src.getContext("2d").fillRect(0,0,200,320);
    const out=Card.rotate(src,angle),c=out.getContext("2d");c.fillStyle="#000";c.fillRect(0,40,out.width,20);
    const px=(x,y)=>c.getImageData(x,y,1,1).data[0];
    return [angle,px(2,50),px(out.width-3,50),px(out.width/2,10),px(out.width/2,90)];
   });
  });
  for(const [angle,left,right,above,below] of result)assert.deepEqual([left,right,above,below],[0,0,255,255],"angle "+angle);
  console.log("PASS card mask stays horizontal after rotation");
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
