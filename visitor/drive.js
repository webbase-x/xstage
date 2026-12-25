// Decides what may leave the device for Google Drive. Pure functions, tested in Node.
const religion=/ศาสนา|religion|พุทธ(?!ศักราช)|อิสลาม|คริสต/i;
const address=/ที่อยู่|address/i;
export const digits=s=>(String(s||"").match(/[0-9๐-๙]/g)||[]).length;
export function redactText(raw){
 return String(raw||"").split("\n").filter(l=>!religion.test(l)&&!address.test(l)).join("\n").replace(/(?:[0-9๐-๙][\s.\-–—\/]*){4,}/g,"[ตัดเลข] ").slice(0,4000);
}
// Full-width horizontal bands to paint black. Returns null when no 13-digit
// number was located: then the picture must not be uploaded at all.
export function maskBands(lines,height){
 if(!(lines||[]).some(l=>l?.bbox&&digits(l.text)>=13))return null;
 const bands=[];
 for(const line of lines){
  const b=line?.bbox;if(!b)continue;
  if(digits(line.text)<4&&!religion.test(line.text)&&!address.test(line.text))continue;
  const h=b.y1-b.y0,y=Math.max(0,b.y0-h*.5),bottom=Math.min(height,b.y1+h*(address.test(line.text)?2:.5));
  bands.push({y,height:bottom-y});
 }
 return bands;
}
