/* Real OCR on completely synthetic printed text. Requires Tesseract CLI,
 * Python/Pillow and Noto Thai fonts. Uses exactly the shipped traineddata. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {readVisitorName} from "../card-ocr.js";
const dir=mkdtempSync(join(tmpdir(),"visitor-ocr-test-"));
try{
 for(const lang of ["tha","eng"])writeFileSync(join(dir,lang+".traineddata"),gunzipSync(readFileSync(new URL("../assets/ocr-v1/"+lang+".traineddata.gz",import.meta.url))));
 const fixtures=[
 ["full","ชื่อ นามสกุล นายสมมติ ตัวอย่าง","นาย สมมติ ตัวอย่าง",0],
 ["split","ชื่อ นายกิตติศักดิ์\nนามสกุล แสงสว่าง","นาย กิตติศักดิ์ แสงสว่าง",1],
 ["bare","นางสาวปาริชาติ แก้วมณี","นางสาว ปาริชาติ แก้วมณี",0],
 ["abbrev","น.ส. กาญจนา สุขสมบูรณ์","น.ส. กาญจนา สุขสมบูรณ์",1],
 ["mixed","นายสมมติ ตัวอย่าง Mr. Sommut Example","นาย สมมติ ตัวอย่าง",1]
 ];
 execFileSync("python",["-c",String.raw`
import json,sys
from PIL import Image,ImageFont,ImageDraw,ImageFilter
from pathlib import Path
d=Path(sys.argv[1])
for key,name,expected,looped in json.loads(sys.argv[2]):
 fp="/usr/share/fonts/truetype/noto/NotoLoopedThai-Regular.ttf" if looped else "/usr/share/fonts/truetype/noto/NotoSansThai-Regular.ttf"
 im=Image.new("RGB",(1450,900),(233,240,245));dr=ImageDraw.Draw(im)
 dr.rounded_rectangle((15,15,1435,885),25,fill=(237,245,249),outline=(39,80,135),width=4)
 dr.text((50,48),"บัตรตัวอย่างสำหรับทดสอบ OCR",font=ImageFont.truetype(fp,54),fill=(10,45,75))
 dr.rectangle((55,205,350,590),fill=(75,130,190))
 dr.ellipse((137,240,260,370),fill=(230,198,160));dr.ellipse((75,390,330,650),fill=(50,65,80))
 dr.multiline_text((400,235),name,font=ImageFont.truetype(fp,41 if key=="mixed" else 49),fill=(13,19,25),spacing=18)
 dr.text((400,440),"วันหมดอายุ  31 ธันวาคม 2570",font=ImageFont.truetype(fp,37),fill=(30,65,70))
 dr.text((400,515),"ตำแหน่ง พนักงาน",font=ImageFont.truetype(fp,39),fill=(30,65,70))
 dr.text((65,775),"นายทะเบียนจังหวัด สงขลา",font=ImageFont.truetype(fp,32),fill=(40,50,60))
 im.filter(ImageFilter.GaussianBlur(1 if key=="abbrev" else .45)).save(d/(key+".jpg"),quality=82)
 if key=="full":
  rotated=Image.open(d/(key+".jpg")).transpose(Image.Transpose.ROTATE_270)
  rotated.save(d/"right-facing.jpg",quality=88)
  rotated.transpose(Image.Transpose.ROTATE_90).save(d/"normalized-right.jpg",quality=88)
 `,dir,JSON.stringify(fixtures)]);
 for(const [key,,expected] of fixtures){
  const text=execFileSync("tesseract",[join(dir,key+".jpg"),"stdout","--tessdata-dir",dir,"-l","tha+eng","--psm","11"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]});
  assert.equal(readVisitorName(text).name,expected,key);
 }
 const normalized=execFileSync("tesseract",[join(dir,"normalized-right.jpg"),"stdout","--tessdata-dir",dir,"-l","tha+eng","--psm","11"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]});
 assert.equal(readVisitorName(normalized).name,"นาย สมมติ ตัวอย่าง");
 console.log("PASS: actual shipped Thai/English models + name parser on",fixtures.length,"synthetic printed cards, plus physically right-facing card normalized first");
}finally{rmSync(dir,{recursive:true,force:true})}
