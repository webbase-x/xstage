/* Synthetic raster tests of the actual pixel scoring; no real identity card. */
import assert from "node:assert/strict";
import {area,intersection,findPortraitCandidates,portraitRectFromFace,containsText,wordGeometry,faceDirection,chooseUprightPortrait} from "../portrait-crop.js";
function fixture({width=240,height=152,px=15,py=25,pw=70,ph=100,photo=true,gray=false}={}){
 const data=new Uint8ClampedArray(width*height*4),words=[];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  let c=[235,242,239];
  if(photo&&x>=px&&x<px+pw&&y>=py&&y<py+ph){
   const u=(x-px)/pw,v=(y-py)/ph,k=6*Math.sin(x*.77+y*.41)+5*Math.cos(x*.13-y*.43);
   c=[84+k,155+k,180+k];
   if(((u-.5)/.28)**2+((v-.33)/.27)**2<1)c=[51+k,39+k,38+k];
   if(((u-.5)/.20)**2+((v-.36)/.21)**2<1)c=[192+k,137+k,105+k];
   if(((u-.5)/.49)**2+((v-.90)/.29)**2<1)c=[45+k,61+k,79+k];
   if(u>.31&&u<.69&&Math.abs(v-.34)<.013)c=[57+k,54+k,46+k];
   if(gray){const m=.299*c[0]+.587*c[1]+.114*c[2];c=[m,m,m]}
  }
  data.set([...c,255],4*(y*width+x));
 }
 // Draw synthetic glyphs only outside the portrait. OCR layout contains geometry,
 // never actual ID numbers, names or card contents.
 for(let yy=13;yy<height-10;yy+=17)for(let x=10;x<width-12;x+=13){
  if(photo&&x+10>px-7&&x<px+pw+7&&yy+7>py-7&&yy<py+ph+7)continue;
  words.push({x:x/width,y:yy/height,width:10/width,height:7/height});
  for(let y=yy;y<yy+7;y++)for(let j=x;j<x+10;j++)if((j-x)%3===0||y===yy||y===yy+6)data.set([35,38,39,255],4*(y*width+j))
 }
 return {image:{width,height,data},words,expected:{x:px/width,y:py/height,width:pw/width,height:ph/height}};
}
for(const f of [
 {px:15,py:25,pw:70,ph:100},
 {px:149,py:25,pw:70,ph:100},
 {px:87,py:19,pw:65,ph:102},
 {px:145,py:25,pw:70,ph:100,gray:true},
 {width:152,height:240,px:36,py:19,pw:74,ph:105}
]){
 const {image,words,expected}=fixture(f),found=findPortraitCandidates(image,words),best=found[0];
 assert.ok(best?.strong,JSON.stringify({f,found}));
 assert.ok(intersection(best,expected)/area(best)>.83,JSON.stringify({f,best,expected}));
 assert.ok(intersection(best,expected)/area(expected)>.60);
 assert.ok(!containsText(best,words));
 assert.ok(area(best)<.36);
 console.log("PASS synthetic portrait",JSON.stringify(f),best.score.toFixed(2));
 const face={x:f.px+f.pw*.30,y:f.py+f.ph*.17,width:f.pw*.40,height:f.ph*.38};
 const crop=portraitRectFromFace(face,image.width,image.height,found,words);
 assert.ok(crop&&!containsText(crop,words));assert.ok(crop.height*image.height>face.height*1.65);
}
const text=fixture({photo:false});assert.equal(findPortraitCandidates(text.image,text.words).filter(x=>x.strong).length,0);assert.equal(findPortraitCandidates(text.image).filter(x=>x.strong).length,0);
const blank=fixture({photo:false});blank.image.data.fill(235);assert.equal(findPortraitCandidates(blank.image).length,0);
const word=wordGeometry({words:[{text:"not retained",confidence:90,bbox:{x0:20,y0:30,x1:60,y1:40}},{text:"x",confidence:90,bbox:{x0:0,y0:0,x1:3,y1:3}}]},100,100);
assert.deepEqual(word,[{x:.2,y:.3,width:.4,height:.1}]);assert.ok(!JSON.stringify(word).includes("not retained"));
console.log("PASS text-only/blank rejection, portrait rectangle, head-and-shoulders coverage, OCR geometry without text");

function rotatedFixture(image,words,angle){
 const swap=angle===90||angle===270,w=swap?image.height:image.width,h=swap?image.width:image.height,data=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
  const [xx,yy]=angle===90?[image.height-1-y,x]:angle===180?[image.width-1-x,image.height-1-y]:angle===270?[y,image.width-1-x]:[x,y];
  data.set(image.data.subarray((y*image.width+x)*4,(y*image.width+x)*4+4),(yy*w+xx)*4);
 }
 const boxes=words.map(b=>angle===90?{x:1-b.y-b.height,y:b.x,width:b.height,height:b.width}:angle===180?{x:1-b.x-b.width,y:1-b.y-b.height,width:b.width,height:b.height}:angle===270?{x:b.y,y:1-b.x-b.width,width:b.height,height:b.width}:b);
 return {image:{width:w,height:h,data},words:boxes};
}
for(const f of [{px:15},{px:149,gray:true},{width:152,height:240,px:36,py:19,pw:74,ph:105}]){
 const upright=fixture(f);
 for(const captureAngle of [0,90,180,270]){
  const capture=rotatedFixture(upright.image,upright.words,captureAngle);
  const meta=[0,90,180,270].map(angle=>{const rotated=rotatedFixture(capture.image,capture.words,angle);return {angle,width:rotated.image.width,height:rotated.image.height,boxes:rotated.words,candidates:findPortraitCandidates(rotated.image,rotated.words)}});
  const best=chooseUprightPortrait(meta,(360-captureAngle)%360,true);
  assert.ok(best,JSON.stringify({f,captureAngle}));
  assert.equal((captureAngle+best.m.angle)%360,0,JSON.stringify({f,captureAngle,selected:best.m.angle,quality:best.quality,orient:best.r.orientation}));
 }
}
const points=[{x:.40,y:.30},{x:.60,y:.30},{x:.50,y:.40},{x:.50,y:.55},{x:.33,y:.39},{x:.67,y:.39}];
assert.equal(faceDirection({keypoints:points},1000,650).direction,"upright");
assert.equal(faceDirection({keypoints:points.map(p=>({x:1-p.x,y:1-p.y}))},1000,650).direction,"upside-down");
assert.equal(faceDirection({keypoints:points.map(p=>({x:1-p.y,y:p.x}))},650,1000).direction,"sideways");
assert.equal(faceDirection({landmarks:[{type:"eye",locations:[{x:40,y:30}]},{type:"eye",locations:[{x:60,y:30}]},{type:"mouth",locations:[{x:50,y:55}]}]},100,100).direction,"upright");
console.log("PASS clockwise/anticlockwise landscape/portrait and upside-down synthetic cards, grayscale with reliable OCR direction, native and MediaPipe landmark direction");
