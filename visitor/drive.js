// Decides what may leave the device for Google Drive. Pure functions, tested in Node.
const religion=/ศาสนา|religion|พุทธ(?!ศักราช)|อิสลาม|คริสต/i;
const address=/ที่อยู่|address/i;
export const digits=s=>(String(s||"").match(/[0-9๐-๙]/g)||[]).length;
export function redactText(raw){
 return String(raw||"").split("\n").filter(l=>!religion.test(l)&&!address.test(l)).join("\n").replace(/(?:[0-9๐-๙][\s.\-–—\/]*){4,}/g,"[ตัดเลข] ").slice(0,4000);
}
// A Thai ID card or driving licence, matched without the spaces OCR puts between Thai letters.
const idCard=/ประชาชน|ใบอนุญาตขับ|ศาสนา|religion|nationalid|identification(?:number|card)|driv(?:ing|er'?s?)licen[cs]e/i;
export function isIdCard(lines){return idCard.test((lines||[]).map(l=>l?.text||"").join("").replace(/\s+/g,""))}
// Where a Thai ID card prints its 13-digit number, as a share of the upright card's height.
export function numberBand(height){return {y:height*.05,height:height*.2}}
// Full-width horizontal bands to paint black. Every picture is uploaded, by the organization's choice.
// When the text marks an ID card but the number row was not read, the usual place of the number is
// painted as an estimate. Reading at least 10 of the 13 digits counts as finding the row.
export function maskBands(lines,height){
 const bands=[];
 if(!(lines||[]).some(l=>l?.bbox&&digits(l.text)>=10)&&isIdCard(lines))bands.push(numberBand(height));
 for(const line of lines||[]){
  const b=line?.bbox;if(!b)continue;
  if(digits(line.text)<4&&!religion.test(line.text)&&!address.test(line.text))continue;
  const h=b.y1-b.y0,y=Math.max(0,b.y0-h*.5),bottom=Math.min(height,b.y1+h*(address.test(line.text)?2:.5));
  bands.push({y,height:bottom-y});
 }
 return bands;
}
