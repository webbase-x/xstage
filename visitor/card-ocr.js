// VISITOR — local card capture, privacy-conscious text extraction and OCR.
import {findPortraitCandidates,wordGeometry,portraitRectFromFace,containsText,area,faceDirection,intersection,portraitOrientationScore,chooseUprightPortrait} from "./portrait-crop.js?v=2";
const thai="[\\p{L}\\p{M}]";
const TITLE_LIST=[
 "นางสาว","เด็กชาย","เด็กหญิง","นาย","นาง","น.ส.","ด.ช.","ด.ญ.","คุณ","ครู","อาจารย์","อ.",
 "ศาสตราจารย์","รองศาสตราจารย์","ผู้ช่วยศาสตราจารย์","ดอกเตอร์","ด็อกเตอร์","ดร.","ศ.","รศ.","ผศ.",
 "พระมหา","พระครู","พระ","สามเณร","หม่อมราชวงศ์","หม่อมหลวง","หม่อมเจ้า","ม.ร.ว.","ม.ล.","ม.จ.",
 "พลตำรวจเอก","พลตำรวจโท","พลตำรวจตรี","พันตำรวจเอก","พันตำรวจโท","พันตำรวจตรี","ร้อยตำรวจเอก","ร้อยตำรวจโท","ร้อยตำรวจตรี","ดาบตำรวจ","จ่าสิบตำรวจ","สิบตำรวจเอก","สิบตำรวจโท","สิบตำรวจตรี",
 "พล.ต.อ.","พล.ต.ท.","พล.ต.ต.","พ.ต.อ.","พ.ต.ท.","พ.ต.ต.","ร.ต.อ.","ร.ต.ท.","ร.ต.ต.","ด.ต.","จ.ส.ต.","ส.ต.อ.","ส.ต.ท.","ส.ต.ต.",
 "ว่าที่ร้อยตรี","ว่าที่ร้อยโท","ว่าที่ร้อยเอก","ว่าที่ ร.ต.","ว่าที่ ร.ท.","ว่าที่ ร.อ.","พลเอก","พลโท","พลตรี","พันเอก","พันโท","พันตรี","ร้อยเอก","ร้อยโท","ร้อยตรี","จ่าสิบเอก","จ่าสิบโท","จ่าสิบตรี","สิบเอก","สิบโท","สิบตรี",
 "พล.อ.","พล.ท.","พล.ต.","พ.อ.","พ.ท.","พ.ต.","ร.อ.","ร.ท.","ร.ต.","จ.ส.อ.","จ.ส.ท.","จ.ส.ต.","ส.อ.","ส.ท.","ส.ต.",
 "พลเรือเอก","พลเรือโท","พลเรือตรี","นาวาเอก","นาวาโท","นาวาตรี","เรือเอก","เรือโท","เรือตรี","พันจ่าเอก","พันจ่าโท","พันจ่าตรี","จ่าเอก","จ่าโท","จ่าตรี","พ.จ.อ.","พ.จ.ท.","พ.จ.ต.","จ.อ.","จ.ท.","จ.ต.","พล.ร.อ.","พล.ร.ท.","พล.ร.ต.","น.อ.","น.ท.","น.ต.",
 "พลอากาศเอก","พลอากาศโท","พลอากาศตรี","นาวาอากาศเอก","นาวาอากาศโท","นาวาอากาศตรี","เรืออากาศเอก","เรืออากาศโท","เรืออากาศตรี","พันจ่าอากาศเอก","พันจ่าอากาศโท","พันจ่าอากาศตรี","จ่าอากาศเอก","จ่าอากาศโท","จ่าอากาศตรี","พ.อ.อ.","พ.อ.ท.","พ.อ.ต.","จ.อ.","จ.ท.","จ.ต.","พล.อ.อ.","พล.อ.ท.","พล.อ.ต.","น.อ.","น.ท.","น.ต.","ร.อ.อ.","ร.อ.ท.","ร.อ.ต.",
 "แพทย์หญิง","นายแพทย์","ทันตแพทย์หญิง","ทันตแพทย์","เภสัชกรหญิง","เภสัชกร","พญ.","นพ.","ทพญ.","ทพ.","ภญ.","ภก.",
 "Mr.","Mrs.","Miss","Ms.","Dr.","Prof.","Master"
];
// Match exact known prefixes, allowing OCR to insert spaces around dots.
 // A bare single-letter abbreviation (ศ, อ, etc.) is never treated as a
 // title: that would delete the first character of ordinary Thai names.
const titleMatchers=[...new Set(TITLE_LIST)].sort((a,b)=>b.length-a.length).map(title=>{
 const esc=x=>x.replace(/[.*+?^$${}()|[\]\\]/g,"\\$&");
 const literal=title.split(".").map(x=>esc(x).replace(/ /g,"\\s*")).join("\\s*\\.\\s*");
 const isLatin=/[A-Za-z]/.test(title),dotted=title.includes(".");
 const base=title.replace(/[. ]/g,"");
 const aliases=title==="นางสาว"?["นาง\\s+สาว(?=\\s|$)"]:title==="เด็กชาย"?["เด็ก\\s+ชาย(?=\\s|$)"]:title==="เด็กหญิง"?["เด็ก\\s+หญิง(?=\\s|$)"]:title==="นาย"?["น\\s+า\\s*ย","น\\s*า\\s+ย"]:[];
 if(dotted&&/[ก-๙]/u.test(title)&&base.length>1){
  // At least one dot, whitespace, or explicit boundary is necessary
  // for abbreviated Thai titles with missing punctuation.
  const body=title.replace(/\.$/,"").split(".").map(x=>esc(x).replace(/ /g,"\\s*"));
  aliases.push(body.join("\\s*\\.?\\s*")+"\\s*\\.");
  aliases.push(body.join("\\s*\\.?\\s*")+"(?=\\s|$)");
 }
 if(isLatin&&dotted)aliases.push(esc(title.slice(0,-1))+"(?=\\s|$)");
 const pattern=[literal,...aliases].join("|"),needsBoundary=isLatin||["คุณ","ครู","อาจารย์","พระ","สามเณร"].includes(title);
 return {title,re:new RegExp("^(?:"+pattern+")"+(needsBoundary?"(?=\\s|$)":"")+"\\s*","iu")};
});
function consumeTitles(value){
 let rest=value.trim(),titles=[];
 for(let i=0;i<4;i++){
  const match=titleMatchers.map(t=>({title:t.title,m:t.re.exec(rest)})).filter(t=>t.m).sort((a,b)=>b.m[0].length-a.m[0].length)[0];
  if(!match)break;
  // The actual name may start with an ordinary full-title substring.
  // Never repeatedly consume full titles after another title.
  if(i>0&&!match.title.includes(".")&&!/^ดอกเตอร์|^ว่าที่|^ศาสตราจารย์|^รองศาสตราจารย์|^ผู้ช่วยศาสตราจารย์/u.test(match.title))break;
  titles.push(match.title);rest=rest.slice(match.m[0].length).trim();
 }
 return {titles,rest};
}
export function detectNamePrefix(value){
 const {titles,rest}=consumeTitles(String(value??"").normalize("NFC").trim());
 return {prefix:titles.join(" "),rest,found:titles.length>0};
}
const wordRE=new RegExp("^"+thai+"+(?:[-'’]"+thai+"+)*$","u");
const privateRE=/(?:เลข(?:ที่|ประจำตัว|บัตร|ประชาชน|พนักงาน|นักเรียน|สมาชิก)|เลขประจำ|รหัส(?:ประจำตัว|นักเรียน|พนักงาน|สมาชิก|ไปรษณีย์)|วัน(?:เดือนปีเกิด|เกิด|ออกบัตร|หมดอายุ)|เกิดวันที่|ที่อยู่|บ้านเลขที่|หมู่ที่|ตำบล|อำเภอ|จังหวัด|ซอย|ถนน|โทรศัพท์|เบอร์โทร|อีเมล|address|date of birth|birth date|dob|expiry|expires|issued|id\s*(?:no|number|card)|card\s*(?:no|number)|identification|passport|nationality|blood\s*(?:type|group)|phone|e-?mail)/iu;
const headerRE=/(?:บัตร(?:ประจำตัว|ประชาชน|นักเรียน|นักศึกษา|พนักงาน|สมาชิก)|กรม|กระทรวง|โรงเรียน|มหาวิทยาลัย|วิทยาลัย|สถาบัน|บริษัท|หน่วยงาน|ตำแหน่ง|สังกัด|สัญชาติ|ศาสนา|เพศ|ลายเซ็น|signature|school|university|company|department|student\s+card|employee\s+card|position|gender)/iu;
// Administrative legends often begin with "นาย" but are not a person.
const officeRE=/(?:นาย\s*ทะ\s*เบ\s*[ีิ]?\s*[ยี]\s*น|ทะเบียน(?:ราษฎร|จังห|ท้องถิ่น)|จัง\s*ห[วพ][ัา][ดสตศช]|ปลัด(?:อำเภอ|จังหวัด)|เจ้าพนักงาน|ผู้(?:ออก|อนุญาต|รับรอง|ลงนาม)บัตร|ผู้รับรอง|ผู้ลงนาม|ออกให้โดย|ลงชื่อ|ลายมือชื่อ|registrar|registration\s+offic|issuing\s+authorit|provincial\s+registr|government\s+officer|authori[sz]ed\s+signature)/iu;
const noiseRE=/(?:^|\s)(?:บัตร|ชื่อ|สกุล|นามสกุล|ชื่อจริง|วันเดือนปีเกิด|วันหมดอายุ|วันออกบัตร|ประเทศไทย|ราชอาณาจักรไทย|สำนักงาน|เจ้าหน้าที่|เลขที่|ลายเซ็น|ผู้ถือบัตร|ตัวอย่างบัตร|national|thai|thailand|cardholder|valid|signature)(?=\s|$)/iu;
const stopRE=/(?:\s+(?:เลข(?:ที่|ประจำตัว|บัตร|ประชาชน|พนักงาน)|วัน(?:เกิด|ออกบัตร|หมดอายุ)|ที่อยู่|ตำแหน่ง|สังกัด|โรงเรียน|บริษัท|Name|Surname|Last\s*Name|Date\s*of\s*Birth|Address|ID\s*(?:No|Number)|Position)|[0-9๐-๙]|[|;])/iu;
const fullLabel=/^(?:(?:ช[ืึ]\s*[่้]?\s*อ\s*(?:ตัว|จริง)?\s*)?และ\s*(?:ช[ืึ]\s*[่้]?\s*อ\s*)?(?:นาม\s*)?สกุล|ช[ืึ]\s*[่้]?\s*อ\s*(?:[-–—/]\s*)?(?:และ\s*)?(?:นาม\s*)?สกุล|(?:full\s*name|name\s*(?:and|[-–/])\s*surname))\s*[:：]?\s*/iu;
const firstLabel=/^(?:ช[ืึ]\s*[่้]?\s*อ(?:จริง|ตัว)?|first\s*name|given\s*name|name)\s*[:：]?\s*/iu;
const lastLabel=/^(?:นาม\s*สกุล|สกุล|last\s*name|surname|family\s*name)\s*[:：]?\s*/iu;
const clean=s=>String(s??"").normalize("NFC").replace(/<[^>]*>/g," ").replace(/[\u200B-\u200D\uFEFF]/g,"").replace(/[\u0000-\u0009\u000B-\u001F]/g," ").replace(/[*#_]+/g," ").replace(/\r\n?/g,"\n").trim();
const spaces=s=>s.replace(/[\s\u00a0]+/g," ").trim();
export function hasIdentifier(s){return /(?:[0-9๐-๙][\s.\-–—]*){13,}/u.test(String(s??""))}
function trimName(s){return spaces(s.split(stopRE)[0].replace(/^[\s:：-]+|[\s:：,.;-]+$/g,""))}
const positionRE=/ช[ัํ]?\s*[าำ]?นาญการ|พ[ิี]?เศษ|เชี่ยวชาญ|เทศมนตรี|ผู้อำนวยการ|ตำแหน/u;
// "ชื่อ" as OCR misreads it over a dotted form line, only when a title follows. Anything before
// it on the line is noise from the photo or seal.
const misreadLabel=/(?:^|[\s|;.…])(?:ชื่อ|ชื้อ|ชือ|ซื่อ|ซื้อ|ซือ|ข้อ|ชอ)[\s.…:_-]*(?=(?:นาย|นาง|น\s*\.\s*ส|เด็ก|ด\s*\.\s*[ชญ]))/u;
// Title, first name and surname; stray marks OCR adds after them are dropped.
function labelledName(line){
 const rest=line.slice(line.search(misreadLabel)).replace(misreadLabel,"").split(/[^ก-๙\s.]/u)[0];
 const {titles,rest:body}=consumeTitles(spaces(rest));
 return [...titles,...body.split(/\s+/).slice(0,2)].join(" ");
}
function validName(s){
 if(officeRE.test(s)||positionRE.test(s)||/[()]/.test(s))return "";
 let value=trimName(s);if(!value||privateRE.test(value)||headerRE.test(value)||officeRE.test(value)||hasIdentifier(value)||value.length>120)return "";
 const {titles,rest}=consumeTitles(value);
 let parts=rest.split(/\s+/);
 // Thai and English are ranked independently, never concatenated.
 const script=part=>/[ก-๙]/u.test(part)?(/\p{Script=Latin}/u.test(part)?"mixed":"thai"):/\p{Script=Latin}/u.test(part)?"latin":"other";
 const firstScript=script(parts[0]||"");if(firstScript==="mixed"||firstScript==="other")return "";
 const mismatch=parts.findIndex(part=>script(part)!==firstScript);
 if(mismatch>=0){if(mismatch<2||parts.length-mismatch<2)return "";parts=parts.slice(0,mismatch)}
 const body=parts.join(" ");
 if(noiseRE.test(body)||officeRE.test(body))return "";
 // Do not repair, guess, or invent any letters in a person's name.
 if(parts.length<2||parts.length>6||parts.some(w=>!wordRE.test(w)||w.length<2||/^\p{M}/u.test(w)||!/[\p{L}]/u.test(w)))return "";
 return [...titles,...parts].join(" ");
}
const isThai=s=>/[ก-๙]/u.test(s);
const safeLine=s=>s&&!privateRE.test(s)&&!headerRE.test(s)&&!officeRE.test(s)&&!noiseRE.test(s)&&!/[0-9๐-๙@]/u.test(s);
const oneWord=s=>safeLine(s)&&wordRE.test(s)&&s.length>=2;
function rankText(raw,preferThai=false){
 // Dotted form lines are not part of a name.
 const lines=clean(raw).split("\n").map(l=>spaces(l.replace(/[.…·_]{2,}/g," "))).filter(Boolean);
 const candidates=[];
 const add=(value,score,evidence)=>{const name=validName(value);if(name)candidates.push({name,score:score+(isThai(name)?4:0),evidence,prefix:detectNamePrefix(name).prefix})};
 const first=[],last=[];
 for(let i=0;i<lines.length;i++){
  const line=lines[i];if(officeRE.test(line))continue;
  if(misreadLabel.test(line)&&!fullLabel.test(line)&&validName(labelledName(line))){add(labelledName(line),101,"name-label");continue}
  if(fullLabel.test(line)){
   const rest=line.replace(fullLabel,"");add(rest,110,"full-label");
   if(!validName(rest)&&safeLine(lines[i+1])){add(rest+" "+lines[i+1],104,"full-label");if(!validName(rest+" "+lines[i+1])&&oneWord(lines[i+2]||""))add(rest+" "+lines[i+1]+" "+lines[i+2],100,"full-label")}
   continue;
  }
  if(lastLabel.test(line)){
   let val=trimName(line.replace(lastLabel,""));if(!val&&safeLine(lines[i+1]))val=trimName(lines[i+1]);if(safeLine(val))last.push({val,i});continue;
  }
  if(firstLabel.test(line)){
   const rest=line.replace(firstLabel,""),split=rest.match(/^(.*?)\s+(?:นาม\s*สกุล|สกุล|surname|last\s*name)\s*[:：]?\s*(.*)$/iu);
   if(split){add(split[1]+" "+split[2],115,"paired-label");continue}
   let val=trimName(rest);if(!val&&safeLine(lines[i+1]))val=trimName(lines[i+1]);if(safeLine(val)){first.push({val,i});add(val,101,"name-label")}continue;
  }
  const namePart=trimName(line);if(privateRE.test(namePart)||headerRE.test(namePart)||noiseRE.test(namePart))continue;
  const {found,rest}=detectNamePrefix(namePart);if(!found)continue;
  add(namePart,92,"prefix");
  // Join a broken name line only if the next line is a single word,
  // or if the current line contains only a canonical title.
  if(!validName(line)&&safeLine(lines[i+1])&&(!rest||oneWord(lines[i+1]))){
   add(line+" "+lines[i+1],89,"prefix");
   if(!rest&&oneWord(lines[i+1])&&oneWord(lines[i+2]))add(line+" "+lines[i+1]+" "+lines[i+2],86,"prefix")
  }
 }
 for(const f of first){
  const l=last.filter(l=>isThai(f.val)===isThai(l.val)&&l.i>=f.i&&l.i-f.i<=4).sort((a,b)=>a.i-b.i)[0];
  if(l){const fName=validName(f.val),suffix=" "+l.val;add(fName&&fName.endsWith(suffix)?fName:f.val+" "+l.val,116,"paired-label")}
 }
 const byName=new Map();for(const c of candidates){const key=c.name.replace(/\s+/g,"");const prior=byName.get(key);if(!prior||prior.score<c.score)byName.set(key,c)}
 const sorted=[...byName.values()].sort((a,b)=>(preferThai?Number(isThai(b.name))-Number(isThai(a.name)):0)||b.score-a.score);
 const top=sorted[0],next=sorted[1];
 // Two equally plausible printed names (e.g. holder and signatory) are
 // ambiguous. Only clear labels or stronger evidence may break a tie.
 if(top&&next&&isThai(top.name)===isThai(next.name)&&top.score-next.score<5&&top.name!==next.name)return {name:"",score:0,evidence:"ambiguous",prefix:""};
 return top||{name:"",score:0,evidence:"none",prefix:""};
}
export function safeCardText(raw){
 const lines=clean(raw).split("\n").map(spaces).filter(s=>s&&!privateRE.test(s)&&!headerRE.test(s)&&!/[0-9๐-๙@]/u.test(s)&&/[\p{L}\p{M}]{2}/u.test(s));
 return lines.join(" ").replace(/[|;]+/g," ").replace(/\s+/g," ").slice(0,120).trim();
}
export function readCardText(raw){const hit=rankText(raw);return {...hit,text:hit.name||safeCardText(raw)}}
// VISITOR accepts an identified name only. A single unlabelled, plausible name line
// is allowed; unrelated OCR lines are never concatenated into the name field.
export function readVisitorName(raw){
 const hit=rankText(raw,true);if(hit.name||hit.evidence==="ambiguous")return {...hit,text:hit.name};
 const lines=clean(raw).split("\n").map(spaces).filter(Boolean);
 let name=lines.length===1?validName(lines[0]):"";
 if(!name&&lines.length>1&&lines.some(line=>headerRE.test(line)||/บัตร|cardholder|card number/i.test(line))){
  const possible=[...new Set(lines.filter(safeLine).map(validName).filter(v=>v&&isThai(v)&&v.split(/\s+/).length===2&&v.split(/\s+/).every(w=>w.length>=3)))];
  if(possible.length===1)name=possible[0];
 }
 // On a card with a signatory, a name without a title is too easily the signatory or OCR noise.
 if(name&&!detectNamePrefix(name).found&&/ผู้ออกบัตร|เทศมนตรี|ลายมือชื/u.test(raw))name="";
 return {name,text:name,score:name?50:0,evidence:name?"unlabelled":"none",prefix:name?detectNamePrefix(name).prefix:""};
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
export function rotate(c,angle){const swap=angle%180!==0,r=canvas(swap?c.height:c.width,swap?c.width:c.height),ctx=r.getContext("2d");ctx.translate(r.width/2,r.height/2);ctx.rotate(angle*Math.PI/180);ctx.drawImage(c,-c.width/2,-c.height/2);
 // Later drawing on the result (card masking) must use its own upright coordinates.
 ctx.setTransform?.(1,0,0,1,0,0);return r}
// In a portrait camera frame, the expected card is rotated clockwise:
// its printed top edge points right. Rotate 270° (counterclockwise 90°).
// A landscape capture normally has an upright card, so try zero first.
export const angles=c=>c.height>c.width?[270,90,0,180]:[0,180,270,90];
function timeout(p,ms){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("timeout")),ms)})]).finally(()=>clearTimeout(timer))}
const loads=new Map();
function loadScript(url,ready){if(ready())return Promise.resolve();if(!loads.has(url)){const p=new Promise((ok,no)=>{const sc=document.createElement("script");sc.src=url;sc.crossOrigin="anonymous";sc.onload=()=>ready()?ok():no(new Error("missing-library"));sc.onerror=()=>no(new Error("script-error"));document.head.append(sc)});loads.set(url,timeout(p,12000).catch(e=>{loads.delete(url);throw e}))}return loads.get(url)}
const OCR_MODELS=new URL("./assets/ocr-v1/",import.meta.url).href.replace(/\/$/,"");
const OCR_RUNTIMES=[
 {script:"https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js",worker:"https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js",core:"https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1"},
 {script:"https://unpkg.com/tesseract.js@5.1.1/dist/tesseract.min.js",worker:"https://unpkg.com/tesseract.js@5.1.1/dist/worker.min.js",core:"https://unpkg.com/tesseract.js-core@5.1.1"}
];
async function startOcrWorker(progress,alternate=false){
 let code="engine_load_failed";
 const order=alternate?[OCR_RUNTIMES[1],OCR_RUNTIMES[0]]:OCR_RUNTIMES;
 for(const runtime of order){
  let expired=false,booting=true,stage="engine_load_failed",worker;
  try{
   progress("กำลังโหลดระบบ OCR…");await loadScript(runtime.script,()=>!!window.Tesseract?.createWorker);
   stage="model_load_failed";progress("กำลังโหลดโมเดลภาษาไทย…");
   // v5.1.1 may not settle createWorker when loadLanguage fails: signal
   // immediately via its documented errorHandler, then try the next runtime.
   let rejectBoot;const failed=new Promise((_,reject)=>{rejectBoot=reject});
   const startup=Promise.resolve(window.Tesseract.createWorker("tha+eng",1,{
     langPath:OCR_MODELS,gzip:true,cacheMethod:"none",workerPath:runtime.worker,corePath:runtime.core,
     errorHandler:()=>{if(booting)rejectBoot(Error("ocr_initialization_failed"))},
     logger:m=>{if(booting&&typeof m?.status==="string"&&m.status.includes("language"))progress("กำลังโหลดโมเดลภาษาไทย…")}
   })).then(w=>{if(expired){Promise.resolve(w.terminate()).catch(()=>{});throw Error("timeout")}return w});
   worker=await timeout(Promise.race([startup,failed]),45000);
   booting=false;return {worker,code:"ok"};
  }catch{expired=true;booting=false;code=stage;if(worker)await timeout(Promise.resolve(worker.terminate()),2500).catch(()=>{})}
 }
 return {worker:null,code};
}
function prepareResource(start,close){
 let taken=false,disposed=false;
 const promise=Promise.resolve().then(start).catch(()=>null);
 return {
  async take(){if(disposed||taken)return null;taken=true;return promise},
  dispose(){if(disposed||taken)return;disposed=true;promise.then(value=>{if(value)return Promise.resolve(close(value)).catch(()=>{})}).catch(()=>{})}
 };
}
// Download/initialize during framing, not after the shutter. No image is
// passed to the worker until capture; terminate after the scan or on cancel.
export function prepareLocalOcr(){
 return prepareResource(()=>startOcrWorker(()=>{}),r=>r.worker?.terminate());
}
// The red channel drops red seals printed across a name. The card is scaled to `size` wide and only
// the text side is kept, so the photo does not disturb the page layout.
export function redTextImage(c,{size,region,blur=0}){
 const scale=size/c.width,sx=region.x*c.width,sy=region.y*c.height,sw=region.width*c.width,sh=region.height*c.height;
 const out=canvas(sw*scale,sh*scale);
 try{
  const ctx=out.getContext("2d");ctx.imageSmoothingQuality="high";if(blur)ctx.filter="blur("+blur+"px)";
  ctx.drawImage(c,sx,sy,sw,sh,0,0,out.width,out.height);ctx.filter="none";
  const data=ctx.getImageData(0,0,out.width,out.height),p=data.data;
  for(let i=0;i<p.length;i+=4)p[i+1]=p[i+2]=p[i];
  ctx.putImageData(data,0,0);return out;
 }catch{release(out);return null}
}
const redPasses=[{mode:11,size:1300,blur:.6,region:{x:.27,y:0,width:.73,height:.7}},{mode:6,size:1100,region:{x:.3,y:.1,width:.7,height:.55}}];
export function enhanceTextImage(c){
 const out=canvas(c.width,c.height);
 try{
  const ctx=out.getContext("2d",{willReadFrequently:true});ctx.drawImage(c,0,0);
  const data=ctx.getImageData(0,0,out.width,out.height),pixels=data.data,hist=new Uint32Array(256);
  for(let i=0;i<pixels.length;i+=4){const y=Math.round(.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2]);hist[y]++}
  const total=pixels.length/4,quantile=q=>{let sum=0;for(let i=0;i<256;i++){sum+=hist[i];if(sum>=total*q)return i}return 255};
  const low=quantile(.04),high=quantile(.96),span=high-low;
  for(let i=0;i<pixels.length;i+=4){
   const y=Math.round(.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2]);
   // Avoid harsh thresholding that deletes Thai vowel/tone marks.
   const v=span>=35?Math.round(y*.30+.70*Math.max(0,Math.min(255,(y-low)*255/span))):y;
   pixels[i]=pixels[i+1]=pixels[i+2]=v;
  }
  ctx.putImageData(data,0,0);return out;
 }catch{release(out);return null}
}
const acceptable=r=>r.name&&(r.nameConfidence>=(r.evidence==="unlabelled"?78:54)||r.confirmedRepeat===true&&isThai(r.name)&&r.evidence!=="unlabelled"&&r.nameConfidence>=45);
const nameKey=s=>String(s||"").normalize("NFC").replace(/[\s.]+/g,"").toLowerCase();
function ocrNameConfidence(data,name){
 // Only use confidence from OCR words that contribute to the selected
 // name, if the engine exposes an exact matching word sequence.
 const words=ocrWords(data).filter(w=>typeof w.text==="string"&&Number.isFinite(Number(w.confidence)));
 const target=nameKey(name);if(!target||!words.length)return Number(data?.confidence)||0;
 let best=null;
 for(let i=0;i<words.length;i++){
  let joined="",scores=[];
  for(let j=i;j<Math.min(words.length,i+12);j++){
   joined+=nameKey(words[j].text);scores.push(Number(words[j].confidence));
   if(joined.includes(target)){const conf=scores.reduce((a,b)=>a+b,0)/scores.length;best=best===null?conf:Math.max(best,conf);break}
   if(joined.length>target.length+16)break;
  }
 }
 return best??(Number(data?.confidence)||0)
}
function ocrLines(data){
 return Array.isArray(data?.lines)?data.lines:(Array.isArray(data?.blocks)?data.blocks:[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>p.lines||[]));
}
function ocrWords(data){return Array.isArray(data?.words)?data.words:ocrLines(data).flatMap(l=>l.words||[])}
export function nameRegions(data,w,h){
 const regions=[];
 for(const line of ocrLines(data)){
  const text=spaces(clean(line.text)),b=line.bbox;
  if(!text||!b||officeRE.test(text)||headerRE.test(text))continue;
  if(!fullLabel.test(text)&&!firstLabel.test(text)&&!detectNamePrefix(text).found)continue;
  if(![b.x0,b.y0,b.x1,b.y1].every(Number.isFinite)||b.x1<=b.x0||b.y1<=b.y0)continue;
  const hh=(b.y1-b.y0)/h,yy=Math.max(0,b.y0/h-hh*.65);
  if(hh<.008||hh>.17)continue;
  // Include the name toward the right of a truncated line; exclude other
  // card rows wherever possible. Coordinates only leave the worker pass.
  const x=Math.max(0,b.x0/w-.035),right=Math.min(1,Math.max(b.x1/w+.08,x+.40));
  regions.push({x,y:yy,width:right-x,height:Math.min(1-yy,hh*2.3)});
 }
 return regions.slice(0,3)
}
export function textSideRegions(r){
 if(!r||![r.x,r.y,r.width,r.height].every(Number.isFinite))return [];
 const left=Math.max(0,r.x-.012),right=Math.min(1,r.x+r.width+.012),top=Math.max(0,r.y-.014),bottom=Math.min(1,r.y+r.height+.014);
 const regions=[{x:0,y:0,width:left,height:1},{x:right,y:0,width:1-right,height:1},{x:0,y:0,width:1,height:top},{x:0,y:bottom,width:1,height:1-bottom}];
 return regions.filter(b=>b.width>=.30&&b.height>=.17).sort((a,b)=>area(b)-area(a)).slice(0,2);
}
function cropText(c,r){
 const sw=r.width*c.width,sh=r.height*c.height,scale=Math.min(2,1800/Math.max(sw,sh));
 if(sw<12||sh<12)return null;
 const out=canvas(sw*scale,sh*scale);
 try{out.getContext("2d").drawImage(c,r.x*c.width,r.y*c.height,sw,sh,0,0,out.width,out.height);return out}catch{release(out);return null}
}
const fullRegion={x:0,y:0,width:1,height:1};
function mapTextBox(b,r){return {x:r.x+b.x*r.width,y:r.y+b.y*r.height,width:b.width*r.width,height:b.height*r.height}}
async function localOcr(card,progress,parse=readCardText,options={}){
 const rotations=[options.preferredAngle,...angles(card)].filter((a,i,x)=>[0,90,180,270].includes(a)&&x.indexOf(a)===i),empty={name:"",text:"",score:0,confidence:0,nameConfidence:0,angle:rotations[0],boxes:[],evidence:"none"};
 let worker,best=empty,bestOrientation=null,deadline=0,failCode="",dead=false,seenText=false;
 const passes=[],quality=r=>(r.name?1000:0)+(r.name&&isThai(r.name)?125:0)+(r.name?r.score+r.nameConfidence*.85:0)+r.confidence*.45;
 const boot=(await options.prepared?.take())||await startOcrWorker(progress,!!options.alternate);worker=boot.worker;
 if(!worker)return {...empty,code:boot.code};
 try{
  deadline=Date.now()+(options.retry?24000:22000);
  const parameters=async mode=>{if(worker.setParameters)await timeout(worker.setParameters({tessedit_pageseg_mode:String(mode),preserve_interword_spaces:"1"}),5000)};
  async function pass(angle,mode,enhanced=false,region=null){
   if(dead||Date.now()>=deadline)return null;
   let c,crop,processed;try{
    await parameters(mode);c=rotate(card,angle);
    if(region)crop=cropText(c,region);
    if(region&&!crop)return null;
    const src=crop||c;if(enhanced)processed=typeof enhanced==="object"?redTextImage(src,enhanced):enhanceTextImage(src);
    const input=processed||src;
    progress("กำลังอ่านชื่อภาษาไทย • "+angle+"°"+(region?" • ขยายส่วนข้อความ":enhanced?" • ปรับภาพ":""));
    const out=await timeout(worker.recognize(input),Math.max(100,Math.min(12000,deadline-Date.now()))),data=out?.data||{};
    const raw=typeof data.text==="string"?data.text:"";seenText=seenText||!!raw.trim();
    const result=parse(raw),confidence=Number(data.confidence)||0;
    const rr=region||fullRegion;
    const red=typeof enhanced==="object",boxes=red?[]:wordGeometry(data,input.width,input.height).map(b=>mapTextBox(b,rr));
    // A cropped read may have lost the start of a line: only a labelled or titled name counts.
    if(red&&result.evidence==="unlabelled")result.name="";
    const candidate={...result,confidence,nameConfidence:ocrNameConfidence(data,result.name),angle,boxes,mode,enhanced,region:!!region||red,red};
    passes.push(candidate);if(quality(candidate)>quality(best))best=candidate;
    const orientationQuality=confidence+(candidate.name?35:0)+Math.min(15,boxes.length);
    if(!region&&!red&&(!bestOrientation||orientationQuality>bestOrientation.quality)){
     bestOrientation={angle,quality:orientationQuality,regions:nameRegions(data,input.width,input.height)}
    }
    return candidate;
   }catch(e){failCode=e?.message==="timeout"?"ocr_timeout":"ocr_error";if(failCode==="ocr_timeout")dead=true;return null}
   finally{release(processed);release(crop);release(c)}
  }
  // The parser has already screened prefixes, labels, offices, identifiers,
  // ambiguous lines and confidence. Once a valid name is accepted we do not
  // require a second OCR pass just to confirm it. Lower confidence may earn
  // acceptance only through a second independent matching read.
  let accepted=null;
  function match(r){
   if(!r||!r.name)return false;
   if(acceptable(r)){accepted=r;return true}
   if(isThai(r.name)&&r.evidence!=="unlabelled"&&r.nameConfidence>=45){
    const key=nameKey(r.name),others=passes.filter(p=>p!==r&&p.red===r.red&&p.nameConfidence>=45&&nameKey(p.name)===key&&(p.mode!==r.mode||p.enhanced!==r.enhanced||p.region!==r.region));
    if(others.length){const repeated={...r,confirmedRepeat:true};if(acceptable(repeated)){accepted=repeated;return true}}
   }
   return false
  }
  // On an explicit retry, use the previously identified portrait angle and
  // the largest text zones outside it. Stop on the first accepted name.
  if(options.retry&&Number.isFinite(options.preferredAngle)){
   for(const region of textSideRegions(options.portraitRect)){if(match(await pass(options.preferredAngle,6,true,region))||dead)break}
  }
  // Default orientation is first. Refinement is only for an unsuccessful
  // read: try a promising name row, then an alternate segmentation once,
  // before spending time on other rotations.
  if(!accepted&&!dead){
   const limit=options.retry?Math.min(2,rotations.length):rotations.length;
   for(let i=0;i<limit&&!accepted;i++){
    const angle=rotations[i],r=await pass(angle,11);
    if(match(r)||dead)break;
    if(i===0){
     // Page layout on the red channel reads names that a red seal or dotted rule hides.
     if(!options.retry&&parse===readVisitorName){
      for(const r of redPasses){if(match(await pass(angle,r.mode,r))||dead)break}
      if(accepted||dead)break;
     }
     if(bestOrientation?.regions?.length){
      const hit=await pass(angle,7,true,bestOrientation.regions[0]);
      if(match(hit)||dead)break;
     }
     // If some plausible name/label was located but is not reliable, one
     // grayscale retry in this same orientation is cheaper than rotating.
     if(r?.name||bestOrientation?.regions?.length){
      if(match(await pass(angle,6,true))||dead)break;
     }
    }
    if(Date.now()>=deadline)break
   }
  }
  // Only run a last contrast pass when no valid name has been found.
  if(!accepted&&bestOrientation&&!dead&&!passes.some(p=>p.enhanced&&!p.region&&p.angle===bestOrientation.angle)){
   match(await pass(bestOrientation.angle,6,true))
  }
  if(accepted)best=accepted;
  else if(acceptable(best))best={...best,name:"",text:"",score:0,evidence:"ambiguous",prefix:""};
 }finally{await timeout(Promise.resolve().then(()=>worker.terminate()),3000).catch(()=>{})}
 // Keep non-cropped word geometry for portrait extraction if available.
 if(best.region){const same=passes.filter(p=>!p.region&&p.angle===best.angle).sort((a,b)=>b.boxes.length-a.boxes.length)[0];if(same)best={...best,boxes:same.boxes}}
 const code=acceptable(best)?"ok":best.evidence==="ambiguous"?"ambiguous":best.name?"low_confidence":failCode||(!seenText?"no_text":"no_name");
 return {...best,code};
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
async function startModernFace(){
 let expired=false;
 const start=(async()=>{const {FaceDetector,FilesetResolver}=await import(TASKS+"/vision_bundle.mjs");const vision=await FilesetResolver.forVisionTasks(TASKS+"/wasm");const d=await FaceDetector.createFromOptions(vision,{baseOptions:{modelAssetPath:MODEL,delegate:"CPU"},runningMode:"IMAGE",minDetectionConfidence:.45});if(expired){d.close();throw Error("timeout")}return d})();
 try{return await timeout(start,13000)}catch{expired=true;return null}
}
export function preparePortrait(){
 if("FaceDetector" in window||typeof window.WebAssembly==="undefined")return null;
 return prepareResource(startModernFace,d=>d.close())
}
function rectPhoto(c,r){
 if(!r||area(r)>.36)return "";
 const x=r.x*c.width,y=r.y*c.height,w=r.width*c.width,h=r.height*c.height,scale=Math.min(1,480/Math.max(w,h)),out=canvas(w*scale,h*scale);
 try{out.getContext("2d").drawImage(c,x,y,w,h,0,0,out.width,out.height);return toPhoto(out)}finally{release(out)}
}
export function rotateBoxes(boxes,from,to){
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
export async function scanCardPortrait(card,preferred,progress=()=>{},layout=[],retry=false,reliable=false,prepared=null){
 const order=[preferred,...angles(card)].filter((x,i,a)=>[0,90,180,270].includes(x)&&a.indexOf(x)===i);
 const metadata=new Map(),first=order[0],reference=Number.isFinite(preferred)?preferred:first;
 function getMeta(angle,c){
  if(metadata.has(angle))return metadata.get(angle);
  const boxes=rotateBoxes(layout,reference,angle),m={angle,boxes,width:c.width,height:c.height,candidates:analyse(c,boxes)};
  metadata.set(angle,m);return m
 }
 let uncertain=null;
 async function search(detect,relative,budget=10000){
  const deadline=Date.now()+budget;const bounded=c=>Date.now()>=deadline?Promise.reject(Error("timeout")):timeout(Promise.resolve().then(()=>detect(c)),Math.max(50,deadline-Date.now()));
  for(let i=0;i<order.length&&Date.now()<deadline;i++){
   const angle=order[i],c=rotate(card,angle);try{
    const m=getMeta(angle,c),found=await detectViews(c,m,bounded,relative,i<2||retry);
    if(!found)continue;
    // Stop immediately at the first face with upright landmark geometry.
    // A side-facing or inverted face never satisfies pickFace().
    if(found.confirmed){const photo=rectPhoto(c,found.rect);if(photo)return {photo,method:"face",angle,rect:found.rect}}
    if(angle===first&&reliable&&found.orient>=.18){const photo=rectPhoto(c,found.rect);if(photo)return {photo,method:"face",angle,rect:found.rect}}
    const quality=found.orient+(angle===reference ? (reliable?.6:.065) : 0);
    if(!uncertain||quality>uncertain.quality)uncertain={quality,angle,rect:found.rect};
   }finally{release(c)}
  }
  return null;
 }
 const uncertainFace=()=>{if(!uncertain)return null;const c=rotate(card,uncertain.angle);try{return {photo:rectPhoto(c,uncertain.rect),method:"face",angle:uncertain.angle,rect:uncertain.rect}}finally{release(c)}};
 // For a reliable OCR orientation, a strong positively oriented structural
 // portrait is an efficient fallback after a real detector could not find it.
 const structural=(preferredOnly=false)=>{
  if(preferredOnly){
   const c=rotate(card,first);try{
    const m=getMeta(first,c),r=m.candidates.find(r=>r.strong&&r.orientation>=.20);
    if(r){const rect=structureRect(r,m.boxes),photo=rectPhoto(c,rect);if(photo)return {photo,method:"structure",angle:first,rect}}
   }finally{release(c)}
   return null
  }
  for(const angle of order)if(!metadata.has(angle)){const c=rotate(card,angle);try{getMeta(angle,c)}finally{release(c)}}
  const best=chooseUprightPortrait([...metadata.values()],reference,reliable);if(!best)return null;
  const c=rotate(card,best.m.angle);try{const rect=structureRect(best.r,best.m.boxes);return {photo:rectPhoto(c,rect),method:"structure",angle:best.m.angle,rect}}finally{release(c)}
 };
 progress("กำลังตรวจทิศทางศีรษะและค้นหารูปจากภาพบัตรเดิม…");
 if("FaceDetector" in window){try{const d=new window.FaceDetector({maxDetectedFaces:4});const hit=await search(c=>timeout(d.detect(c),2200),false,4800);if(hit?.photo)return hit}catch{}}
 if(typeof window.WebAssembly!=="undefined"){
  let detector;
  try{
   detector=prepared?await prepared.take():await startModernFace();
   if(detector){const hit=await search(c=>Promise.resolve(detector.detect(c).detections),false,6500);if(hit?.photo)return hit}
  }catch{}finally{if(detector)try{detector.close()}catch{}}
 }
 if(reliable&&!retry){const hit=uncertain?.angle===reference&&uncertain.quality>=.7?uncertainFace():structural(true);if(hit?.photo)return hit}
 let legacy;try{
  await loadScript(MP+"face_detection.js",()=>!!window.FaceDetection);
  legacy=new window.FaceDetection({locateFile:file=>MP+file});
  for(const model of [1,0]){
   legacy.setOptions({model:model?"full":"short",modelSelection:model,minDetectionConfidence:.50});
   const hit=await search(async c=>{let resolve;const received=new Promise(ok=>resolve=ok);legacy.onResults(resolve);const [,result]=await timeout(Promise.all([legacy.send({image:c}),received]),5000);return result?.detections||[]},true,4500);
   if(hit?.photo)return hit;
  }
 }catch{}finally{if(legacy)await timeout(Promise.resolve().then(()=>legacy.close()),2000).catch(()=>{})}
 return (reliable&&uncertain?.angle===reference&&uncertainFace())||structural()||uncertainFace()||{photo:"",method:"none",angle:first,rect:null};
}
// Compatibility wrapper for existing callers and regression tests.
export async function scanFace(card,preferred,progress=()=>{},layout=[]){return (await scanCardPortrait(card,preferred,progress,layout)).photo}
// Optional explicit fallback: display only a movable small crop, never the entire card.
export function manualCrop(card,{x=.25,y=.5,size=.25,angle=0}={}){
 const c=rotate(card,angle),w=Math.min(c.width,c.height)*Math.max(.12,Math.min(.5,size)),h=Math.min(c.height,w*1.3),left=Math.max(0,Math.min(c.width-w,x*c.width-w/2)),top=Math.max(0,Math.min(c.height-h,y*c.height-h/2)),out=canvas(w,h);
 try{out.getContext("2d").drawImage(c,left,top,w,h,0,0,out.width,out.height);return toPhoto(out)}finally{release(out);release(c)}
}
// VISITOR uses on-device OCR. No identity-card image is sent to an external OCR service.
const OCR_STATUS={ok:"อ่านชื่อ–สกุลจากบัตรแล้ว",engine_load_failed:"โหลดระบบ OCR ไม่สำเร็จ",model_load_failed:"โหลดโมเดลภาษาไทยไม่สำเร็จ",ocr_timeout:"อ่านบัตรเกินเวลาที่กำหนด",ocr_error:"ระบบ OCR ประมวลผลไม่สำเร็จ",no_text:"ไม่พบข้อความจากภาพบัตร",no_name:"พบข้อความ แต่ยังไม่พบชื่อ–สกุลชัดเจน",low_confidence:"พบชื่อ แต่ความมั่นใจต่ำ",ambiguous:"ผลอ่านชื่อไม่ตรงกัน"};
export async function scanLocalText(card,progress=()=>{},options={}) {
 const result=await localOcr(card,progress,readVisitorName,options);
 const accepted=acceptable(result),name=accepted?result.name:"";
 const code=accepted?"ok":result.code||"no_name";
 return {...result,name,text:name,prefix:accepted?result.prefix:"",code,status:OCR_STATUS[code]||OCR_STATUS.no_name};
}
// Whole-card read used only when the admin chose to keep a masked card picture
// or redacted full text. The result never leaves memory unredacted.
export async function recognizeCard(card,angle=0){
 const upright=rotate(card,angle),{worker}=await startOcrWorker(()=>{});
 if(!worker){release(upright);return null}
 try{
  if(worker.setParameters)await timeout(worker.setParameters({tessedit_pageseg_mode:"3",preserve_interword_spaces:"1"}),5000);
  const data=(await timeout(worker.recognize(upright),30000))?.data||{};
  const lines=ocrLines(data);
  // Two more sparse-text passes only add places to paint: one for labels and text that page
  // layout misses over stamps, one that reads nothing but Thai and Arabic digits.
  for(const [pass,whitelist] of [[1,""],[2,"0123456789๐๑๒๓๔๕๖๗๘๙"]]){
   try{
    if(!worker.setParameters)break;
    await timeout(worker.setParameters({tessedit_pageseg_mode:"11",tessedit_char_whitelist:whitelist}),5000);
    lines.push(...ocrLines((await timeout(worker.recognize(upright),20000))?.data||{}).map(l=>({text:l.text,bbox:l.bbox,words:l.words,pass})));
   }catch{break}
  }
  return {canvas:upright,text:typeof data.text==="string"?data.text:"",lines};
 }catch{release(upright);return null}
 finally{await timeout(Promise.resolve(worker.terminate()),2500).catch(()=>{})}
}
