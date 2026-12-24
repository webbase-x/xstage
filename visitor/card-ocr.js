// VISITOR — local card capture, privacy-conscious text extraction and OCR.
import {findPortraitCandidates,wordGeometry,portraitRectFromFace,containsText,area,faceDirection,intersection,portraitOrientationScore,chooseUprightPortrait} from "./portrait-crop.js?v=2";
const thai="[\\p{L}\\p{M}]";
const TITLE_LIST=[
 "นางสาว","เด็กชาย","เด็กหญิง","นาย","นาง","น.ส.","นส","ด.ช.","ด.ญ.","ดช","ดญ",
 "ศาสตราจารย์","รองศาสตราจารย์","ผู้ช่วยศาสตราจารย์","ดอกเตอร์","ดร.","ศ.","รศ.","ผศ.",
 "พระมหา","พระครู","พระ","หม่อมราชวงศ์","หม่อมหลวง","ม.ร.ว.","ม.ล.",
 "พลตำรวจเอก","พลตำรวจโท","พลตำรวจตรี","พันตำรวจเอก","พันตำรวจโท","พันตำรวจตรี","ร้อยตำรวจเอก","ร้อยตำรวจโท","ร้อยตำรวจตรี","ดาบตำรวจ","จ่าสิบตำรวจ","สิบตำรวจเอก","สิบตำรวจโท","สิบตำรวจตรี",
 "พล.ต.อ.","พล.ต.ท.","พล.ต.ต.","พ.ต.อ.","พ.ต.ท.","พ.ต.ต.","ร.ต.อ.","ร.ต.ท.","ร.ต.ต.","ด.ต.","จ.ส.ต.","ส.ต.อ.","ส.ต.ท.","ส.ต.ต.",
 "พลเอก","พลโท","พลตรี","พันเอก","พันโท","พันตรี","ร้อยเอก","ร้อยโท","ร้อยตรี","จ่าสิบเอก","จ่าสิบโท","จ่าสิบตรี","สิบเอก","สิบโท","สิบตรี",
 "พล.อ.","พล.ท.","พล.ต.","พ.อ.","พ.ท.","พ.ต.","ร.อ.","ร.ท.","ร.ต.","จ.ส.อ.","จ.ส.ท.","จ.ส.ต.","ส.อ.","ส.ท.","ส.ต.",
 "พลเรือเอก","พลเรือโท","พลเรือตรี","นาวาเอก","นาวาโท","นาวาตรี","เรือเอก","เรือโท","เรือตรี","พล.ร.อ.","พล.ร.ท.","พล.ร.ต.","น.อ.","น.ท.","น.ต.",
 "พลอากาศเอก","พลอากาศโท","พลอากาศตรี","นาวาอากาศเอก","นาวาอากาศโท","นาวาอากาศตรี","เรืออากาศเอก","เรืออากาศโท","เรืออากาศตรี","พล.อ.อ.","พล.อ.ท.","พล.อ.ต.","น.อ.","น.ท.","น.ต.","ร.อ.อ.","ร.อ.ท.","ร.อ.ต.",
 "แพทย์หญิง","นายแพทย์","ทันตแพทย์หญิง","ทันตแพทย์","เภสัชกรหญิง","เภสัชกร","พญ.","นพ.","ทพญ.","ทพ.","ภญ.","ภก.",
 "Mr.","Mrs.","Miss","Ms.","Dr.","Prof."
];
const titlePattern=TITLE_LIST.sort((a,b)=>b.length-a.length).map(x=>{
 if(/[A-Za-z]/.test(x))return x.replace(/\./g,"\\.?")+"(?=\\s|$)";
 return x.replace(/\./g,"\\s*\\.?\\s*");
}).join("|");
const titleRE=new RegExp("(^|[\\s:：])("+titlePattern+")\\s*","iu");
const leadingTitle=new RegExp("^(?:"+titlePattern+")\\s*","iu");
const wordRE=new RegExp("^"+thai+"+(?:[-'’]"+thai+"+)*$","u");
const privateRE=/(?:เลข(?:ที่|ประจำตัว|บัตร|ประชาชน|พนักงาน|นักเรียน|สมาชิก)|เลขประจำ|รหัส(?:ประจำตัว|นักเรียน|พนักงาน|สมาชิก|ไปรษณีย์)|วัน(?:เดือนปีเกิด|เกิด|ออกบัตร|หมดอายุ)|เกิดวันที่|ที่อยู่|บ้านเลขที่|หมู่ที่|ตำบล|อำเภอ|จังหวัด|ซอย|ถนน|โทรศัพท์|เบอร์โทร|อีเมล|address|date of birth|birth date|dob|expiry|expires|issued|id\s*(?:no|number|card)|card\s*(?:no|number)|identification|passport|nationality|blood\s*(?:type|group)|phone|e-?mail)/iu;
const headerRE=/(?:บัตร(?:ประจำตัว|ประชาชน|นักเรียน|นักศึกษา|พนักงาน|สมาชิก)|กรม|กระทรวง|โรงเรียน|มหาวิทยาลัย|วิทยาลัย|สถาบัน|บริษัท|หน่วยงาน|ตำแหน่ง|สังกัด|สัญชาติ|ศาสนา|เพศ|ลายเซ็น|signature|school|university|company|department|student\s+card|employee\s+card|position|gender)/iu;
// Administrative legends often begin with "นาย" but are not a person.
const officeRE=/(?:นาย\s*ทะ\s*เบ[ีิ][ยี]น|ทะเบียน(?:ราษฎร|จังห|ท้องถิ่น)|จัง\s*ห[วพ][ัา][ดสตศช]|ปลัด(?:อำเภอ|จังหวัด)|เจ้าพนักงาน|ผู้(?:ออก|อนุญาต|รับรอง)บัตร|ผู้รับรอง|ลงชื่อ|ลายมือชื่อ|registrar|registration\s+offic|issuing\s+authorit|provincial\s+registr|government\s+officer|authori[sz]ed\s+signature)/iu;
const stopRE=/(?:\s+(?:เลข(?:ที่|ประจำตัว|บัตร|ประชาชน|พนักงาน)|วัน(?:เกิด|ออกบัตร|หมดอายุ)|ที่อยู่|ตำแหน่ง|สังกัด|โรงเรียน|บริษัท|Name|Surname|Last\s*Name|Date\s*of\s*Birth|Address|ID\s*(?:No|Number)|Position)|[0-9๐-๙]|[|;])/iu;
const fullLabel=/^(?:ชื่อ\s*(?:[-–—/]\s*)?(?:และ\s*)?(?:นาม\s*)?สกุล|(?:full\s*name|name\s*(?:and|[-–/])\s*surname))\s*[:：]?\s*/iu;
const firstLabel=/^(?:ชื่อ(?:จริง|ตัว)?|first\s*name|given\s*name|name)\s*[:：]?\s*/iu;
const lastLabel=/^(?:นาม\s*สกุล|สกุล|last\s*name|surname|family\s*name)\s*[:：]?\s*/iu;
const clean=s=>String(s??"").normalize("NFC").replace(/<[^>]*>/g," ").replace(/[\u200B-\u200D\uFEFF]/g,"").replace(/[\u0000-\u0009\u000B-\u001F]/g," ").replace(/[*#_]+/g," ").replace(/\r\n?/g,"\n").trim();
const spaces=s=>s.replace(/[\s\u00a0]+/g," ").trim();
export function hasIdentifier(s){return /(?:[0-9๐-๙][\s.\-–—]*){13,}/u.test(String(s??""))}
function trimName(s){return spaces(s.split(stopRE)[0].replace(/^[\s:：-]+|[\s:：,.;-]+$/g,""))}
function validName(s){
 if(officeRE.test(s))return "";
 let value=trimName(s);if(!value||privateRE.test(value)||headerRE.test(value)||officeRE.test(value)||hasIdentifier(value)||value.length>120)return "";
 const title=leadingTitle.exec(value)?.[0]||"",rest=value.slice(title.length).trim();let parts=rest.split(/\s+/);
 // Bilingual cards may place the Thai and transliterated names on one line.
 // Use only the initial same-script name, not a concatenated place/legend.
 const script=part=>/[ก-๙]/u.test(part)?(/\p{Script=Latin}/u.test(part)?"mixed":"thai"):/\p{Script=Latin}/u.test(part)?"latin":"other";
 const firstScript=script(parts[0]||"");
 if(firstScript==="mixed")return "";
 const mismatch=parts.findIndex(part=>script(part)!==firstScript);
 if(mismatch>=0){if(mismatch<2||parts.length-mismatch<2)return "";parts=parts.slice(0,mismatch);value=title+parts.join(" ")}
 return parts.length>=2&&parts.length<=6&&parts.every(w=>wordRE.test(w)&&w.length>=2)?value:"";
}
function titleName(s){const m=titleRE.exec(s);return m?validName(s.slice(m.index+m[1].length)):""}
function rankText(raw,preferThai=false){
 const lines=clean(raw).split("\n").map(spaces).filter(Boolean);
 const candidates=[];const add=(value,score)=>{const name=validName(value);if(name)candidates.push({name,score:score+(/[ก-๙]/u.test(name)?4:0)})};
 const first={},last={};const lang=s=>/[ก-๙]/u.test(s)?"th":"other";
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(officeRE.test(line))continue;
  if(fullLabel.test(line)){const rest=line.replace(fullLabel,"");add(rest,100);if(!validName(rest)&&lines[i+1]&&!privateRE.test(lines[i+1])&&!headerRE.test(lines[i+1]))add(rest+" "+lines[i+1],96);continue}
  if(lastLabel.test(line)){let val=trimName(line.replace(lastLabel,""));if(!val&&lines[i+1]&&!privateRE.test(lines[i+1]))val=trimName(lines[i+1]);if(val)last[lang(val)]=val;continue}
  if(firstLabel.test(line)){const rest=line.replace(firstLabel,"");const split=rest.match(/^(.*?)\s+(?:นาม\s*สกุล|สกุล|surname|last\s*name)\s*[:：]?\s*(.*)$/iu);if(split){add(split[1]+" "+split[2],109)}else{let val=trimName(rest);if(!val&&lines[i+1]&&!privateRE.test(lines[i+1]))val=trimName(lines[i+1]);if(val)first[lang(val)]=val;add(val,95)}continue}
  if(privateRE.test(line)&&!titleRE.test(line))continue;
  const titled=titleName(line);if(titled)add(titled,90);else if(titleRE.test(line)&&lines[i+1]&&!privateRE.test(lines[i+1])&&!headerRE.test(lines[i+1]))add(titleName(line+" "+lines[i+1]),87);
 }
 for(const key of Object.keys(first))if(last[key])add(first[key]+" "+last[key],110);
 candidates.sort((a,b)=>(preferThai?Number(/[ก-๙]/u.test(b.name))-Number(/[ก-๙]/u.test(a.name)):0)||b.score-a.score);
 return candidates[0]||{name:"",score:0};
}
export function safeCardText(raw){
 const lines=clean(raw).split("\n").map(spaces).filter(s=>s&&!privateRE.test(s)&&!headerRE.test(s)&&!/[0-9๐-๙@]/u.test(s)&&/[\p{L}\p{M}]{2}/u.test(s));
 return lines.join(" ").replace(/[|;]+/g," ").replace(/\s+/g," ").slice(0,120).trim();
}
export function readCardText(raw){const hit=rankText(raw);return {...hit,text:hit.name||safeCardText(raw)}}
// VISITOR accepts an identified name only. A single unlabelled, plausible name line
// is allowed; unrelated OCR lines are never concatenated into the name field.
export function readVisitorName(raw){
 const hit=rankText(raw,true);if(hit.name)return {...hit,text:hit.name};
 const lines=clean(raw).split("\n").map(spaces).filter(Boolean);
 const name=lines.length===1?validName(lines[0]):"";
 return {name,text:name,score:name?50:0};
}
export const normalizeVisitorName=raw=>spaces(clean(raw));
export function cardInputSafe(s){const text=spaces(clean(s));return !!text&&text.length<=120&&!hasIdentifier(text)&&!privateRE.test(text)&&!officeRE.test(text)&&!/[0-9๐-๙@]/u.test(text)}
export function guideSize(w,h,portraitOnly=false){const portrait=portraitOnly||h>w,ratio=portraitOnly?3/4:portrait?54/85.6:85.6/54;const width=portraitOnly?Math.min(w*.70,h*.78*ratio):Math.min(w*.92,h*.92*ratio),height=width/ratio;return {portrait,width,height}}
const canvas=(w,h)=>{const c=document.createElement("canvas");c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
export function release(c){if(c)c.width=c.height=0}
export function captureVideo(video,card=true){
 const w=video?.videoWidth,h=video?.videoHeight;if(!w||!h)throw new Error("camera-not-ready");
 const box=card?guideSize(w,h):{width:w,height:h},bw=Math.min(w,box.width*1.04),bh=Math.min(h,box.height*1.04),scale=Math.min(1,1600/Math.max(bw,bh)),c=canvas(bw*scale,bh*scale);
 const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(video,(w-bw)/2,(h-bh)/2,bw,bh,0,0,c.width,c.height);
 if(card){const d=ctx.getImageData(0,0,c.width,c.height),x=d.data;let sum=0,n=0;for(let i=0;i<x.length;i+=64){sum+=.2126*x[i]+.7152*x[i+1]+.0722*x[i+2];n++}if(n&&sum/n<90){const gain=Math.min(1.6,105/Math.max(1,sum/n));for(let i=0;i<x.length;i+=4)for(let j=0;j<3;j++)x[i+j]*=gain;ctx.putImageData(d,0,0)}}
 return c;
}
export const toPhoto=c=>c.toDataURL("image/jpeg",.9).split(",")[1];
export async function normalizeCardPhoto(raw){
 // The chip bridge may return a raw base64 portrait or an image data URL.
 const value=typeof raw==="string"?raw.trim():"";
 const m=value.match(/^(?:data:image\/(?:jpeg|jpg|png);base64,)?([A-Za-z0-9+/]+={0,2})$/i);
 if(!m||m[1].length>3000000)return "";
 const type=m[1].startsWith("iVBOR")?"png":m[1].startsWith("/9j/")?"jpeg":"";
 if(!type)return "";
 let img,out;
 try{
  img=new Image();await timeout(new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src="data:image/"+type+";base64,"+m[1]}),4000);
  const w=img.naturalWidth,h=img.naturalHeight;if(!w||!h||w>4000||h>4000)return "";
  // Portrait supplied by the reader, never a full card.
  const scale=Math.min(1,480/Math.max(w,h));out=canvas(w*scale,h*scale);out.getContext("2d").drawImage(img,0,0,out.width,out.height);return toPhoto(out)
 }catch{return ""}finally{if(img){img.onload=img.onerror=null;img.removeAttribute("src")}release(out)}
}
export async function rotatePortraitPhoto(raw,angle=180){
 if(typeof raw!=="string"||!/^[/]9j[/][A-Za-z0-9+/=]+$/.test(raw)||![90,180,270].includes(angle))return "";
 let img,base,out;
 try{
  img=new Image();await timeout(new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src="data:image/jpeg;base64,"+raw}),4000);
  const w=img.naturalWidth,h=img.naturalHeight;if(!w||!h||Math.max(w,h)>480)return "";
  base=canvas(w,h);base.getContext("2d").drawImage(img,0,0,w,h);out=rotate(base,angle);return toPhoto(out);
 }catch{return ""}finally{if(img){img.onload=img.onerror=null;img.removeAttribute("src")}release(base);release(out)}
}
export function rotate(c,angle){const swap=angle%180!==0,r=canvas(swap?c.height:c.width,swap?c.width:c.height),ctx=r.getContext("2d");ctx.translate(r.width/2,r.height/2);ctx.rotate(angle*Math.PI/180);ctx.drawImage(c,-c.width/2,-c.height/2);return r}
export const angles=c=>c.height>c.width?[90,270,0,180]:[0,180,90,270];
function timeout(p,ms){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("timeout")),ms)})]).finally(()=>clearTimeout(timer))}
const loads=new Map();
function loadScript(url,ready){if(ready())return Promise.resolve();if(!loads.has(url)){const p=new Promise((ok,no)=>{const sc=document.createElement("script");sc.src=url;sc.crossOrigin="anonymous";sc.onload=()=>ready()?ok():no(new Error("missing-library"));sc.onerror=()=>no(new Error("script-error"));document.head.append(sc)});loads.set(url,timeout(p,12000).catch(e=>{loads.delete(url);throw e}))}return loads.get(url)}
const TESS="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
async function localOcr(card,progress,parse=readCardText){
 let worker,expired=false,best={name:"",text:"",score:0,confidence:0,angle:angles(card)[0],boxes:[]};try{
  await loadScript(TESS,()=>!!window.Tesseract);
  const startup=window.Tesseract.createWorker("tha+eng",1).then(w=>{if(expired){w.terminate().catch(()=>{});throw Error("timeout")}return w});
  try{worker=await timeout(startup,25000)}catch(e){expired=true;throw e}
  for(const angle of angles(card)){progress("OCR สำรอง • "+angle+"°");const c=rotate(card,angle);try{
   const out=await timeout(worker.recognize(c),15000),data=out.data||{},result=parse(data.text),confidence=Number(data.confidence)||0;
   const quality=(result.name?1000:result.text?100:0)+result.score+confidence;
   if(quality>(best.name?1000:best.text?100:0)+best.score+best.confidence)best={...result,confidence,angle,boxes:wordGeometry(data,c.width,c.height)};
   if(result.name&&confidence>=82)break;
  }finally{release(c)}}
 }catch{}finally{if(worker)await timeout(worker.terminate(),3000).catch(()=>{})}
 return best;
}
export async function gatewayStatus(data,error){
 const status=Number(error?.context?.status||data?.status||0);
 let detail=data;
 try{if(error?.context?.clone)detail=await error.context.clone().json()}catch{}
 const code=detail?.error,provider=Number(detail?.provider_status||0);
 if(code==="ocr_not_configured")return "ยังไม่ได้ตั้งค่า Typhoon API";
 if(status===401||status===403)return "สิทธิ์ OCR ไม่พร้อม";
 if(status===429||provider===429)return "เกินโควตา OCR";
 if(provider===401||provider===403)return "Typhoon API ไม่อนุญาต";
 if(status===413||code==="image_too_large")return "ภาพมีขนาดเกินกำหนด";
 if(code==="invalid_image")return "รูปแบบภาพไม่ถูกต้อง";
 if(status===422||code==="no_text")return "ไม่พบข้อความ";
 if(provider>=400)return "Typhoon ตอบกลับผิดพลาด ("+provider+")";
 if(status>=500)return "เซิร์ฟเวอร์ OCR ขัดข้อง";
 if(error||code)return "เชื่อมต่อ OCR ไม่สำเร็จ";
 return "ไม่พบข้อความ";
}
export async function scanText(card,invoke,progress=()=>{}){
 let cloud={name:"",text:"",score:0},status="",first=rotate(card,angles(card)[0]),controller=new AbortController();
 try{
  progress("กำลังอ่านบัตร • Typhoon OCR");
  const r=await timeout(invoke(first.toDataURL("image/jpeg",.89),controller.signal),48000);
  const raw=typeof r?.data?.text==="string"?r.data.text:"";
  if(!r?.error&&raw){cloud=readCardText(raw);status=cloud.name?"Typhoon • พบชื่อ–สกุล":cloud.text?"Typhoon • ไม่พบชื่อชัดเจน":"Typhoon • ไม่พบข้อความที่ใช้ได้"}
  else status="Typhoon • "+await gatewayStatus(r?.data,r?.error);
 }catch(e){controller.abort();status=e?.message==="timeout"?"Typhoon • หมดเวลารอ":"Typhoon • เชื่อมต่อไม่ได้"}finally{release(first)}
 if(cloud.name)return {...cloud,status,angle:angles(card)[0]};
 progress(status+" • ใช้ OCR สำรอง");
 const local=await localOcr(card,progress);
 if(local.name)return {...local,status:status+" • OCR สำรองพบชื่อ–สกุล"};
 return {...cloud,text:cloud.text||local.text,status:status+(cloud.text||local.text?" • แก้ไขข้อความได้":" • ไม่พบข้อความ กรุณากรอกข้อความหรือถ่ายใหม่"),angle:local.angle};
}
const MP="https://cdn.jsdelivr.net/npm/@mediapipe/face_detection@0.4.1646425229/";
// Normalize the detector coordinates (MediaPipe relative center/size or
// native pixel rectangles). Reject out-of-range or implausible rectangles.
function faceBox(c,b,relative=false){
 if(!b)return null;
 let w=Number(b.width),h=Number(b.height),x,y;
 if(Number.isFinite(b.xCenter)&&Number.isFinite(b.yCenter)){x=b.xCenter-w/2;y=b.yCenter-h/2}
 else{x=Number(b.originX??b.x??b.xMin??b.xmin??b.left);y=Number(b.originY??b.y??b.yMin??b.ymin??b.top)}
 if(relative&&w<=1.1&&h<=1.1){x*=c.width;y*=c.height;w*=c.width;h*=c.height}
 if(![x,y,w,h].every(Number.isFinite)||w<15||h<15||w>c.width*.65||h>c.height*.90||w/h<.42||w/h>1.65)return null;
 if(x<-.12*w||y<-.12*h||x+w>c.width+.12*w||y+h>c.height+.12*h)return null;
 return {x,y,width:w,height:h};
}
function pickFace(c,found,relative){
 const boxes=Array.from(found||[]).map(f=>{const b=faceBox(c,f.boundingBox||f.locationData?.relativeBoundingBox,relative);if(!b)return null;return {...b,orientation:faceDirection(f,c.width,c.height)}}).filter(Boolean).sort((a,b)=>b.width*b.height-a.width*a.height);
 // Some IDs print a tiny duplicate portrait. Use the clearly larger main
 // portrait, but never guess between two similarly sized people.
 if(boxes.length>1&&boxes[0].width*boxes[0].height<1.65*boxes[1].width*boxes[1].height)return null;
 const main=boxes[0];return main&&["upright","unknown"].includes(main.orientation.direction)?main:null;
}
const TASKS="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21";
const MODEL="https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";
function rectPhoto(c,r){
 if(!r||area(r)>.36)return "";
 const x=r.x*c.width,y=r.y*c.height,w=r.width*c.width,h=r.height*c.height,scale=Math.min(1,480/Math.max(w,h)),out=canvas(w*scale,h*scale);
 try{out.getContext("2d").drawImage(c,x,y,w,h,0,0,out.width,out.height);return toPhoto(out)}finally{release(out)}
}
function rotateBoxes(boxes,from,to){
 const turn=((to-from)%360+360)%360;
 return boxes.map(b=>turn===90?{x:1-b.y-b.height,y:b.x,width:b.height,height:b.width}:turn===180?{x:1-b.x-b.width,y:1-b.y-b.height,width:b.width,height:b.height}:turn===270?{x:b.y,y:1-b.x-b.width,width:b.height,height:b.width}:b);
}
function analyse(c,boxes){
 const scale=Math.min(1,240/Math.max(c.width,c.height)),small=canvas(c.width*scale,c.height*scale);
 try{const ctx=small.getContext("2d",{willReadFrequently:true});ctx.drawImage(c,0,0,small.width,small.height);const d=ctx.getImageData(0,0,small.width,small.height);return findPortraitCandidates(d,boxes)}
 catch{return []}finally{release(small)}
}
function structureRect(r,boxes){
 // Keep the top of the head and shoulders; tiny expansion only if it keeps
 // recognized card text outside. Never show the entire original card.
 const x=Math.max(0,r.x-r.width*.025),y=Math.max(0,r.y-r.height*.105);
 const expanded={x,y,width:Math.min(1-x,r.x+r.width+r.width*.025-x),height:Math.min(1-y,r.y+r.height+r.height*.015-y)};
 return area(expanded)<=.36&&!containsText(expanded,boxes)?expanded:r;
}
function candidateViews(c,candidates){
 // The printed portrait may occupy only a few hundred pixels of the card.
 // Magnify the strongest structural windows for the face model as well.
 const views=[];
 for(const r of candidates.slice(0,3)){
  const x=Math.max(0,r.x-r.width*.12),y=Math.max(0,r.y-r.height*.12),width=Math.min(1-x,r.width*1.24),height=Math.min(1-y,r.height*1.24);
  if(width*height>.50)continue;
  views.push({x,y,width,height})
 }
 return views;
}
function faceCropResult(c,meta,face){
 const rect=portraitRectFromFace(face,c.width,c.height,meta.candidates,meta.boxes);if(!rect)return null;
 const f={x:face.x/c.width,y:face.y/c.height,width:face.width/c.width,height:face.height/c.height};
 const structural=meta.candidates.find(r=>intersection(r,f)>=area(f)*.8);
 const orient=face.orientation?.direction==="upright"?1:structural?.orientation??0;
 if(orient<-.28)return null;
 return {rect,orient,confirmed:face.orientation?.direction==="upright"};
}
async function detectViews(c,meta,detect,relative,allowTiles=true){
 let found;
 try{found=pickFace(c,await detect(c),relative)}catch{return null}
 if(found){const result=faceCropResult(c,meta,found);if(result)return result}
 if(!allowTiles)return null;
 for(const r of candidateViews(c,meta.candidates)){
  const sw=r.width*c.width,sh=r.height*c.height,scale=Math.min(2,540/Math.max(sw,sh)),tile=canvas(sw*scale,sh*scale);
  try{
   tile.getContext("2d").drawImage(c,r.x*c.width,r.y*c.height,sw,sh,0,0,tile.width,tile.height);
   const face=pickFace(tile,await detect(tile),relative);
   if(face){const mapped={x:r.x*c.width+face.x/tile.width*sw,y:r.y*c.height+face.y/tile.height*sh,width:face.width/tile.width*sw,height:face.height/tile.height*sh,orientation:face.orientation};const result=faceCropResult(c,meta,mapped);if(result)return result}
  }catch{}finally{release(tile)}
 }
 return null;
}
export async function scanCardPortrait(card,preferred,progress=()=>{},layout=[],retry=false,reliable=false){
 const order=[preferred,...angles(card)].filter((x,i,a)=>Number.isFinite(x)&&a.indexOf(x)===i);
 const metadata=[];
 for(const angle of order){
  const c=rotate(card,angle);try{const boxes=rotateBoxes(layout,Number.isFinite(preferred)?preferred:angle,angle);metadata.push({angle,boxes,width:c.width,height:c.height,candidates:analyse(c,boxes)})}finally{release(c)}
 }
 // OCR gives a useful starting direction, but a portrait can itself be
 // inverted and OCR can misread. Compare face/silhouette orientation independently.
 const orientScore=(m,r)=>portraitOrientationScore(m,r,preferred);
 const metaScore=m=>m.candidates.length?Math.max(...m.candidates.map(r=>orientScore(m,r))):0;
 const bestMeta=metadata.find(m=>m.angle===preferred);
 const ordered=[bestMeta,...metadata.filter(m=>m!==bestMeta).sort((a,b)=>metaScore(b)-metaScore(a))].filter(Boolean);
 let uncertain=null;
 async function search(detect,relative,budget=10000){
  const deadline=Date.now()+budget;const bounded=c=>Date.now()>=deadline?Promise.reject(Error("timeout")):timeout(Promise.resolve().then(()=>detect(c)),Math.max(50,deadline-Date.now()));
  for(let i=0;i<ordered.length&&Date.now()<deadline;i++){
   const m=ordered[i],c=rotate(card,m.angle);try{
    const found=await detectViews(c,m,bounded,relative,i<2||retry);
    if(!found)continue;
    if(found.confirmed)return {photo:rectPhoto(c,found.rect),method:"face",angle:m.angle,rect:found.rect};
    const quality=found.orient+(m.angle===preferred ? (reliable?.6:.065) : 0);
    if(!uncertain||quality>uncertain.quality)uncertain={quality,angle:m.angle,rect:found.rect};
   }finally{release(c)}
  }
  return null;
 }
 const uncertainFace=()=>{if(!uncertain)return null;const c=rotate(card,uncertain.angle);try{return {photo:rectPhoto(c,uncertain.rect),method:"face",angle:uncertain.angle,rect:uncertain.rect}}finally{release(c)}};
 progress("กำลังตรวจทิศทางศีรษะและค้นหารูปจากภาพบัตรเดิม…");
 if("FaceDetector" in window){try{const d=new window.FaceDetector({maxDetectedFaces:4});const hit=await search(c=>timeout(d.detect(c),2200),false,6500);if(hit?.photo)return hit}catch{}}
 // Modern CPU-backed vision tasks are an additional on-device path for
 // browsers without the native API. Model and WASM are downloaded, not photos.
 if(typeof window.WebAssembly!=="undefined"){
  let detector,expired=false;
  try{
   const start=(async()=>{const {FaceDetector,FilesetResolver}=await import(TASKS+"/vision_bundle.mjs");const vision=await FilesetResolver.forVisionTasks(TASKS+"/wasm");const d=await FaceDetector.createFromOptions(vision,{baseOptions:{modelAssetPath:MODEL,delegate:"CPU"},runningMode:"IMAGE",minDetectionConfidence:.45});if(expired){d.close();throw Error("timeout")}return d})();
   try{detector=await timeout(start,13000)}catch(e){expired=true;throw e}
   const hit=await search(c=>Promise.resolve(detector.detect(c).detections),false);if(hit?.photo)return hit
  }catch{}finally{if(detector)try{detector.close()}catch{}}
 }
 // With a strong structural candidate we can safely finish even when a
 // phone cannot load the detector. No second camera request is issued.
 const structural=()=>{
  const best=chooseUprightPortrait(metadata,preferred,reliable);if(!best)return null;
  const c=rotate(card,best.m.angle);try{const rect=structureRect(best.r,best.m.boxes);return {photo:rectPhoto(c,rect),method:"structure",angle:best.m.angle,rect}}finally{release(c)}
 };
 // Legacy solution retained for devices without a supported modern runtime.
 // Prefer a full image and one magnified candidate, never retain SDK canvases.
 let legacy;try{
  await loadScript(MP+"face_detection.js",()=>!!window.FaceDetection);
  legacy=new window.FaceDetection({locateFile:file=>MP+file});
  for(const model of [1,0]){
   legacy.setOptions({model:model?"full":"short",modelSelection:model,minDetectionConfidence:.50});
   const hit=await search(async c=>{let resolve;const received=new Promise(ok=>resolve=ok);legacy.onResults(resolve);const [,result]=await timeout(Promise.all([legacy.send({image:c}),received]),7000);return result?.detections||[]},true,5500);
   if(hit?.photo)return hit;
  }
 }catch{}finally{if(legacy)await timeout(Promise.resolve().then(()=>legacy.close()),2000).catch(()=>{})}
 return (reliable&&uncertain?.angle===preferred&&uncertainFace())||structural()||uncertainFace()||{photo:"",method:"none",angle:preferred??order[0],rect:null};
}
// Compatibility wrapper for existing callers and regression tests.
export async function scanFace(card,preferred,progress=()=>{},layout=[]){return (await scanCardPortrait(card,preferred,progress,layout)).photo}
// Optional explicit fallback: display only a movable small crop, never the entire card.
export function manualCrop(card,{x=.25,y=.5,size=.25,angle=0}={}){
 const c=rotate(card,angle),w=Math.min(c.width,c.height)*Math.max(.12,Math.min(.5,size)),h=Math.min(c.height,w*1.3),left=Math.max(0,Math.min(c.width-w,x*c.width-w/2)),top=Math.max(0,Math.min(c.height-h,y*c.height-h/2)),out=canvas(w,h);
 try{out.getContext("2d").drawImage(c,left,top,w,h,0,0,out.width,out.height);return toPhoto(out)}finally{release(out);release(c)}
}
// VISITOR uses on-device OCR. No identity-card image is sent to an external OCR service.
export async function scanLocalText(card,progress=()=>{}) {
 const result=await localOcr(card,progress,readVisitorName);
 return {...result,status:result.name?"อ่านชื่อ–สกุลจากบัตรแล้ว":"ไม่พบชื่อ–สกุล สามารถกรอกเองได้"};
}
