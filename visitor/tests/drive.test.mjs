import assert from "node:assert/strict";
import {redactText,maskBands} from "../drive.js";
const t=redactText("ชื่อ นายสมชาย ตัวอย่าง\n1 2345 67890 12 3\n๑-๒๓๔๕-๖๗๘๙๐-๑๒-๓\nศาสนา พุทธ\nเกิด 23 ม.ค. 2519");
assert.ok(t.includes("สมชาย"));assert.ok(!/[0-9๐-๙]{4}|67890|พุทธ/.test(t),t);
const line=(text,y)=>({text,bbox:{x0:0,x1:100,y0:y,y1:y+20}});
assert.equal(maskBands([line("ชื่อ สมชาย",10),line("12345",40)],400),null);
const bands=maskBands([line("ชื่อ สมชาย",10),line("1 2345 67890 12 3",40),line("ศาสนา",100),line("ที่อยู่ บ้าน",200)],400);
assert.deepEqual(bands.map(b=>b.y),[30,90,190]);assert.equal(bands[2].height,70);
console.log("PASS drive redaction and fail-closed card masking");
