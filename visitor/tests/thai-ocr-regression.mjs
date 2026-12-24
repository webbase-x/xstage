/* Synthetic text and worker tests. No real ID card, camera, network or Thai OCR model. */
import assert from "node:assert/strict";
import {readVisitorName,detectNamePrefix,scanLocalText,enhanceTextImage} from "../card-ocr.js";
const cases=[
 ["ชื่อ-นามสกุล นายสมมติ ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["ชื่อ และ นามสกุล: นางสาว สมมติ ตัวอย่าง","นางสาว สมมติ ตัวอย่าง"],
 ["ชื่อ\nนาย สมมติ\nนามสกุล\nตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["ชื่อ: สมมติ นามสกุล: ตัวอย่าง","สมมติ ตัวอย่าง"],
 ["ชื่อ : นายสมมติ นามสกุล : ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["ชื่อ: นายสมมติ ตัวอย่าง\nนามสกุล: ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["นาย\nสมมติ\nตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["น า ย สมมติ ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["นาง สาว สมมติ ตัวอย่าง","นางสาว สมมติ ตัวอย่าง"],
 ["น.ส.สมมติ ตัวอย่าง","น.ส. สมมติ ตัวอย่าง"],
 ["น . ส . สมมติ ตัวอย่าง","น.ส. สมมติ ตัวอย่าง"],
 ["นส สมมติ ตัวอย่าง","น.ส. สมมติ ตัวอย่าง"],
 ["น. ส สมมติ ตัวอย่าง","น.ส. สมมติ ตัวอย่าง"],
 ["ดช สมมติ ตัวอย่าง","ด.ช. สมมติ ตัวอย่าง"],
 ["ด.ญ. สมมติ ตัวอย่าง","ด.ญ. สมมติ ตัวอย่าง"],
 ["ดร สมมติ ตัวอย่าง","ดร. สมมติ ตัวอย่าง"],
 ["ผศ. ดร. สมมติ ตัวอย่าง","ผศ. ดร. สมมติ ตัวอย่าง"],
 ["ผู้ช่วยศาสตราจารย์ ดร. สมมติ ตัวอย่าง","ผู้ช่วยศาสตราจารย์ ดร. สมมติ ตัวอย่าง"],
 ["พ . ต . อ . สมมติ ตัวอย่าง","พ.ต.อ. สมมติ ตัวอย่าง"],
 ["ว่าที่ ร.ต. สมมติ ตัวอย่าง","ว่าที่ ร.ต. สมมติ ตัวอย่าง"],
 ["นาวาอากาศเอก สมมติ ตัวอย่าง","นาวาอากาศเอก สมมติ ตัวอย่าง"],
 ["นพ. สมมติ ตัวอย่าง","นพ. สมมติ ตัวอย่าง"],
 ["พญ สมมติ ตัวอย่าง","พญ. สมมติ ตัวอย่าง"],
 ["นายแพทย์สมมติ ตัวอย่าง","นายแพทย์ สมมติ ตัวอย่าง"],
 ["คุณธรรม ใจดี","คุณธรรม ใจดี"],
 ["นาย ศิริพร ตัวอย่าง","นาย ศิริพร ตัวอย่าง"],
 ["ศิริพร ตัวอย่าง","ศิริพร ตัวอย่าง"],
 ["นาย อนงค์ ตัวอย่าง","นาย อนงค์ ตัวอย่าง"],
 ["นาย สมมติ ตัวอย่าง เลขประจำตัว 1234567890123","นาย สมมติ ตัวอย่าง"],
 ["นายทะเบียน จังห วัด สงขลา",""],
 ["นายทะเบยน สงขลา",""],
 ["นายทะเบียนจังหวัด สงขลา",""],
 ["นายทะเบียน\nราษฎร สงขลา",""],
 ["ชื่อ: ผู้รับรองบัตร สมมติ",""],
 ["โรงเรียน ตัวอย่าง\nตำแหน่ง พนักงาน\nที่อยู่ สงขลา",""],
 ["นาย สมมติ ตัวอย่าง\nนาย มานะ ใจดี",""],
 ["นาย มานะ ใจดี\nชื่อสกุล นายสมมติ ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["Mr. John Sample\nนาย สมมติ ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["ชื่อ: John\nLast name: Sample\nชื่อ: สมมติ\nนามสกุล: ตัวอย่าง","สมมติ ตัวอย่าง"],
 ["บัตรประชาชน\nชื่อ: นาย สมมติ\nที่อยู่ สงขลา\nนามสกุล: ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["ด็อกเตอร์ สมมติ ตัวอย่าง","ด็อกเตอร์ สมมติ ตัวอย่าง"],
 ["บัตรประชาชน\nวันหมดอายุ 2030\nราชอาณาจักรไทย",""]
];
for(const [raw,expected] of cases)assert.equal(readVisitorName(raw).name,expected,raw);
assert.deepEqual(detectNamePrefix("รศ . ดร.สมมติ ตัวอย่าง"),{prefix:"รศ. ดร.",rest:"สมมติ ตัวอย่าง",found:true});
assert.equal(detectNamePrefix("ศิริพร ตัวอย่าง").found,false);
assert.equal(detectNamePrefix("คุณธรรม ใจดี").found,false);
console.log("PASS",cases.length,"Thai prefix, labels, exact name spelling, bilingual, administrative noise and ambiguous examples");

// Mock the Tesseract worker API (not the recognition engine) to exercise flow,
// reuse of one capture, contrast refinement, angle selection, and disposal.
let made=[],calls=[],mode="11",terminated=0,pixelOutput;
globalThis.document={createElement(type){
 assert.equal(type,"canvas");
 const c={width:0,height:0,angle:0,enhanced:false,getContext(){return {
  drawImage(src){if(src.angle!==undefined&&c.angle===0)c.angle=src.angle},
  translate(){},rotate(r){c.angle=Math.round(r*180/Math.PI)},
  getImageData(){return {data:new Uint8ClampedArray([30,40,50,255,120,130,140,255,220,230,240,255])}},
  putImageData(d){c.enhanced=true;pixelOutput=d.data}
 }}};
 made.push(c);return c
}};
function result(name,confidence=90){
 return {data:{text:name,confidence,words:name.split(/\s+/).filter(Boolean).map((text,i)=>({text,confidence,bbox:{x0:10+i*50,y0:20,x1:45+i*50,y1:40}}))}};
}
function worker(response){
 globalThis.window={Tesseract:{async createWorker(langs,oem){
  assert.equal(langs,"tha+eng");assert.equal(oem,1);
  return {async setParameters(p){mode=p.tessedit_pageseg_mode;assert.equal(p.preserve_interword_spaces,"1")},async recognize(c){calls.push({mode,angle:c.angle,enhanced:c.enhanced});return response(c,mode)},async terminate(){terminated++}};
 }}};
}
const card={width:1000,height:630};
worker((c,m)=>result("นาย สมมติ ตัวอย่าง"));
let r=await scanLocalText(card);
assert.equal(r.name,"นาย สมมติ ตัวอย่าง");assert.deepEqual(calls.map(c=>c.mode),["11","6"]);assert.equal(calls[1].enhanced,true);
assert.equal(terminated,1);assert.ok(made.every(c=>c.width===0&&c.height===0));assert.equal(card.width,1000);
assert.ok(pixelOutput[0]===pixelOutput[1]&&pixelOutput[1]===pixelOutput[2]);assert.equal(pixelOutput[3],255);
calls=[];
worker((c,m)=>c.angle===180?result("น . ส . สมมติ ตัวอย่าง",91):result("นายทะเบียน สงขลา",55));
r=await scanLocalText(card);assert.equal(r.angle,180);assert.equal(r.name,"น.ส. สมมติ ตัวอย่าง");assert.equal(terminated,2);assert.ok(calls.some(c=>c.angle===180));
calls=[];
worker((c,m)=>result(m==="11"?"นาย สมมติ ตัวอย่าง":m==="6"?"นาย สมมดิ ตัวอย่าง":"นาย สมมติ ตัวอย่าง",90));
r=await scanLocalText(card);assert.equal(r.name,"นาย สมมติ ตัวอย่าง");assert.deepEqual(calls.map(c=>c.mode),["11","6","3"]);
calls=[];
worker((c,m)=>result(m==="11"?"นาย สมมติ ตัวอย่าง":m==="6"?"นาย สมมดิ ตัวอย่าง":"นาย สมมตี ตัวอย่าง",90));
r=await scanLocalText(card);assert.equal(r.name,"");assert.equal(r.evidence,"ambiguous");assert.equal(r.text,"");
calls=[];
worker(()=>result("นาย สมมติ ตัวอย่าง",40));
r=await scanLocalText(card);assert.equal(r.name,"");assert.equal(r.text,"");
assert.ok(made.every(c=>c.width===0&&c.height===0));
console.log("PASS original + grayscale passes, OCR modes, rotated card, consensus, disagreement, low confidence and canvas cleanup");
