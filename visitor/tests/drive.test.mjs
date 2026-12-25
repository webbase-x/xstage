import assert from "node:assert/strict";
import {redactText,maskBands,has13,numberRows} from "../drive.js";
const t=redactText("ชื่อ นายสมชาย ตัวอย่าง\n1 2345 67890 12 3\n๑-๒๓๔๕-๖๗๘๙๐-๑๒-๓\nศาสนา พุทธ\nเกิด 23 ม.ค. 2519");
assert.ok(t.includes("สมชาย"));assert.ok(!/[0-9๐-๙]{4}|67890|พุทธ/.test(t),t);
const line=(text,y)=>({text,bbox:{x0:0,x1:100,y0:y,y1:y+20}});
assert.deepEqual(maskBands([line("ชื่อ สมชาย",10),line("12345",40)],400).map(b=>b.y),[30]);
const bands=maskBands([line("ชื่อ สมชาย",10),line("1 2345 67890 12 3",40),line("ศาสนา",100),line("ที่อยู่ บ้าน",200)],400);
assert.deepEqual(bands.map(b=>b.y),[30,90,190]);assert.equal(bands[2].height,70);
assert.equal(redactText("ชื่อ สมชาย\nที่อยู่ 1 หมู่ 2 บ้านตัวอย่าง\nAddress 9 Sample Road"),"ชื่อ สมชาย");
// Other cards without a 13-digit number are kept, with any numbers still painted over.
const other=[line("บริษัท ตัวอย่าง จำกัด บัตรพนักงาน",10),line("นายสมชาย ตัวอย่าง",40),line("รหัส 004521",100)];
assert.deepEqual(maskBands(other,400).map(b=>b.y),[90]);
for(const mark of ["บัตร ประจำ ตัว ประชา ชน","Thai National ID Card","ใบอนุญาตขับรถ","Driving Licence","Religion"])
 assert.deepEqual(maskBands([...other,line(mark,160)],400).map(b=>b.y).filter(y=>y===20||y===90),[20,90],mark);
assert.deepEqual(maskBands([line("ab 12",10)],400),[],"unreadable picture is uploaded");
assert.deepEqual(maskBands([],400),[]);
// Sara am as OCR writes it, and the labelled number row below it is painted.
const labelled=maskBands([line("เลขประจ\u0e4d\u0e32ตัวประชาชน",100)],400).map(b=>[b.y,b.y+b.height]);
assert.ok(labelled.some(([top,bottom])=>top<=100&&bottom>=160),JSON.stringify(labelled));
// 13 digits in Thai or Arabic numerals, spaced, dotted, joined or split into words.
for(const n of ["1234567890123","1 2345 67890 12 3","๓ ๘๐๐๑ ๐๑๒๓๔ ๐๙ ๓","๓..๘๐๐๑....๐๑๒๓๔...๐๙..๓","1-2345-67890-12-3","๓8001 ๐๑234 ๐93"])assert.ok(has13(n),n);
assert.ok(!has13("123456789012"));assert.ok(!has13("โทร 081 ชื่อ 234"));
const split=[{text:"๓ ๘๐๐๑",bbox:{x0:0,x1:40,y0:100,y1:120}},{text:"๐๑๒๓๔ ๐๙ ๓",bbox:{x0:50,x1:100,y0:102,y1:122}}];
assert.equal(numberRows(split).length,1);assert.ok(maskBands(split,400).some(b=>b.y<=100&&b.y+b.height>=122));
assert.equal(numberRows([{...split[0],pass:1},{...split[0],text:"๐๑๒๓๔ ๐๙",pass:2}]).length,0,"different passes are not added together");
// Only the digits are painted, not the whole width of the card.
const wide=[{text:"รูป 1 2345 67890 12 3",bbox:{x0:0,x1:900,y0:100,y1:120},words:[{text:"รูป",bbox:{x0:0,x1:200}},{text:"1 2345 67890 12 3",bbox:{x0:400,x1:800}}]}];
for(const b of maskBands(wide,400,1000))assert.ok(b.x>=390&&b.x+b.width<=810,JSON.stringify(b));
assert.deepEqual(maskBands([{text:"1111111",bbox:{x0:0,x1:900,y0:0,y1:600}}],630,1000),[],"a picture read as digits paints nothing");
console.log("PASS drive redaction and card masking, ID cards without a located number get an estimated band");
