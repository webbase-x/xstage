// Decides what may leave the device for Google Drive. Pure functions, tested in Node.
const religion=/ศาสนา|religion|พุทธ(?!ศักราช)|อิสลาม|คริสต/i;
const address=/ที่อยู่|address/i;
export const digits=s=>(String(s||"").match(/[0-9๐-๙]/g)||[]).length;
export function redactText(raw){
 return String(raw||"").split("\n").filter(l=>!religion.test(l)&&!address.test(l)).join("\n").replace(/(?:[0-9๐-๙][\s.\-–—\/]*){4,}/g,"[ตัดเลข] ").slice(0,4000);
}
// A Thai ID card or driving licence, matched without the spaces OCR puts between Thai letters.
const idCard=/ประชาชน|ใบอนุญาตขับ|ศาสนา|religion|nationalid|identification(?:number|card)|driv(?:ing|er'?s?)licen[cs]e/i;
const compact=s=>String(s||"").replace(/\s+/g,"").replace(/\u0e4d\u0e32/g,"\u0e33");
export function isIdCard(lines){return idCard.test(compact((lines||[]).map(l=>l?.text||"").join("")))}
// 13 Thai or Arabic digits in a row, with or without spaces, dashes or the dots of a printed form line.
const number13=/(?:[0-9๐-๙][\s.\-–—\/…·_:,|'"]*){13}/;
export const has13=s=>number13.test(String(s||""));
// Words of one printed row can come back as separate lines; join them left to right (one OCR pass at a time).
export function numberRows(lines){
 const rows=[];
 for(const l of (lines||[]).filter(l=>l?.bbox).sort((a,b)=>(a.pass||0)-(b.pass||0)||a.bbox.y0-b.bbox.y0)){
  const b=l.bbox,mid=(b.y0+b.y1)/2,row=rows.find(r=>r.pass===(l.pass||0)&&mid>r.y0&&mid<r.y1);
  if(row){row.items.push(l);row.y0=Math.min(row.y0,b.y0);row.y1=Math.max(row.y1,b.y1)}else rows.push({pass:l.pass||0,y0:b.y0,y1:b.y1,items:[l]});
 }
 return rows.filter(r=>has13(r.items.sort((a,b)=>(a.bbox.x0||0)-(b.bbox.x0||0)).map(l=>l.text).join(" ")));
}
// Where a Thai ID card prints its 13-digit number, as a share of the upright card's height.
export function numberBand(height,width=1000){return {x:width*.3,width:width*.65,y:height*.05,height:height*.2}}
// Left and right edges of the digits in some lines, so only that part of the row is painted.
// Words are used when OCR gives them, so a photo or a dotted rule on the same line stays visible.
function span(lines,width,padding){
 const boxes=lines.flatMap(l=>{const words=(l.words||[]).filter(w=>w?.bbox&&digits(w.text));return (words.length?words:[l]).map(w=>w.bbox)});
 if(!boxes.length||!boxes.every(b=>Number.isFinite(b.x0)&&Number.isFinite(b.x1)))return {x:0,width};
 const x=Math.max(0,Math.min(...boxes.map(b=>b.x0))-padding),right=Math.min(width,Math.max(...boxes.map(b=>b.x1))+padding);
 return {x,width:right-x};
}
// Black boxes to paint over the digits. Every picture is uploaded, by the organization's choice.
// When the text marks an ID card but the number row was not read, the usual place of the number is
// painted as an estimate. Reading at least 10 of the 13 digits counts as finding the row.
export function maskBands(lines,height,width=1000){
 // A photo or emblem read as "digits" gives a very tall box; printed text on a card never is that tall.
 lines=(lines||[]).filter(l=>!l?.bbox||l.bbox.y1-l.bbox.y0<=height*.15);
 const bands=[];
 const found=numberRows(lines);
 if(!found.length&&!(lines||[]).some(l=>l?.bbox&&digits(l.text)>=10)&&isIdCard(lines)){
  // The usual place is only guessed when the number's own label was not read either.
  if(!(lines||[]).some(l=>l?.bbox&&/เลขประจำตัว|identificationnumber/i.test(compact(l.text))))bands.push(numberBand(height,width));
  for(const l of lines||[]){const b=l?.bbox;if(b&&/ประจำตัว|identification/i.test(compact(l.text))){const h=b.y1-b.y0,y=Math.max(0,b.y0-h*.5);bands.push({...span([{bbox:b}],width,h*.3),y,height:Math.min(height,b.y1+h*2)-y})}}
 }
 for(const line of lines||[]){
  const b=line?.bbox;if(!b)continue;
  if(digits(line.text)<4&&!religion.test(line.text)&&!address.test(line.text))continue;
  const h=b.y1-b.y0,y=Math.max(0,b.y0-h*.5),bottom=Math.min(height,b.y1+h*(address.test(line.text)?2:.5));
  bands.push({...span([line],width,h*.3),y,height:bottom-y});
 }
 // A number split across several lines still gets its whole row painted.
 for(const r of found)if(!bands.some(b=>b.y<=r.y0&&b.y+b.height>=r.y1)){const h=r.y1-r.y0,y=Math.max(0,r.y0-h*.5);bands.push({...span(r.items,width,h*.3),y,height:Math.min(height,r.y1+h*.5)-y})}
 return bands;
}
