// Local portrait-window analysis. No network, no face matching or identification.
// Analyse small pixel windows, rejecting text-bearing areas; coordinates are normalized.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const area=r=>Math.max(0,r.width)*Math.max(0,r.height);
export function intersection(a,b){
 return Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
}
export function textOverlap(rect,boxes=[]){
 let covered=0,maxWord=0;
 for(const b of boxes){
  const n=intersection(rect,b);covered+=n;maxWord=Math.max(maxWord,n/Math.max(1e-8,area(b)));
 }
 return {fraction:covered/Math.max(area(rect),1e-8),maxWord};
}
export function containsText(rect,boxes=[]){
 const overlap=textOverlap(rect,boxes);
 return overlap.fraction>.035||overlap.maxWord>.48;
}
function iou(a,b){const n=intersection(a,b);return n/Math.max(1e-8,area(a)+area(b)-n)}
// Tesseract v5 word boxes share coordinates with the rotated canvas. Retain
// geometry only; never retain recognized text or personal identifiers here.
export function wordGeometry(data,w,h){
 const words=Array.isArray(data?.words)?data.words:(data?.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>(p.lines||[]).flatMap(l=>l.words||[])));
 return words.filter(v=>Number(v.confidence??v.conf??0)>=42&&String(v.text||"").trim().length>=2)
 .map(v=>v.bbox||{}).filter(b=>[b.x0,b.y0,b.x1,b.y1].every(Number.isFinite)&&b.x1>b.x0&&b.y1>b.y0)
 .map(b=>({x:clamp(b.x0/w,0,1),y:clamp(b.y0/h,0,1),width:clamp((b.x1-b.x0)/w,0,1),height:clamp((b.y1-b.y0)/h,0,1)})).filter(b=>b.width<.9&&b.height<.24);
}
// Return the direction of the face's vertical axis without identifying anyone.
// MediaPipe emits eyes, nose and mouth; native FaceDetector uses typed landmarks.
export function faceDirection(detection,W,H){
 const p=point=>point&&Number.isFinite(point.x)&&Number.isFinite(point.y)?{x:point.x,y:point.y}:null;
 let eyes=[],nose=null,mouth=null,normalized=false;
 const points=detection?.keypoints||detection?.locationData?.relativeKeypoints;
 const legacy=detection?.landmarks;
 if(Array.isArray(points)&&points.length>=4){eyes=[p(points[0]),p(points[1])].filter(Boolean);nose=p(points[2]);mouth=p(points[3]);normalized=true}
 else if(Array.isArray(legacy)&&legacy.length>=4&&legacy.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y))){eyes=[p(legacy[0]),p(legacy[1])].filter(Boolean);nose=p(legacy[2]);mouth=p(legacy[3]);normalized=true}
 else if(Array.isArray(legacy)){
  for(const l of legacy){
   const type=String(l.type||"").toLowerCase(),values=(l.locations||[]).map(p).filter(Boolean);
   if(!values.length)continue;const pos=values.reduce((a,v)=>({x:a.x+v.x/values.length,y:a.y+v.y/values.length}),{x:0,y:0});
   if(type.includes("eye"))eyes.push(pos);else if(type.includes("nose"))nose=pos;else if(type.includes("mouth"))mouth=pos;
  }
 }
 if(eyes.length!==2||(!mouth&&!nose))return {direction:"unknown",confidence:0};
 if(normalized){eyes=eyes.map(v=>({x:v.x*W,y:v.y*H}));if(nose)nose={x:nose.x*W,y:nose.y*H};if(mouth)mouth={x:mouth.x*W,y:mouth.y*H}}
 const center={x:(eyes[0].x+eyes[1].x)/2,y:(eyes[0].y+eyes[1].y)/2},lower=mouth||nose;
 const dx=lower.x-center.x,dy=lower.y-center.y,eyeDistance=Math.hypot(eyes[1].x-eyes[0].x,eyes[1].y-eyes[0].y);
 if(eyeDistance<2||Math.hypot(dx,dy)<eyeDistance*.12)return {direction:"unknown",confidence:0};
 if(nose&&mouth){const ndx=nose.x-center.x,ndy=nose.y-center.y;if(ndx*dx+ndy*dy<0)return {direction:"unknown",confidence:0}}
 const confidence=Math.abs(dy)/Math.max(.001,Math.hypot(dx,dy));
 if(confidence<.70)return {direction:"sideways",confidence:1-confidence};
 return {direction:dy>0?"upright":"upside-down",confidence};
}
const integral=(src,W,H)=>{const stride=W+1,t=new Float64Array(stride*(H+1));for(let y=0;y<H;y++){let row=0;for(let x=0;x<W;x++){row+=src[y*W+x];t[(y+1)*stride+x+1]=t[y*stride+x+1]+row}}return t};
function stats(image){
 const {width:w,height:h,data}=image,cell=5,W=Math.floor(w/cell),H=Math.floor(h/cell);
 if(W<10||H<10)return null;
 const N=W*H,mean=new Float64Array(N),square=new Float64Array(N),texture=new Float64Array(N),midtones=new Float64Array(N),red=new Float64Array(N),green=new Float64Array(N),blue=new Float64Array(N);
 const lum=new Float64Array(w*h);
 for(let i=0,j=0;i<lum.length;i++,j+=4)lum[i]=.299*data[j]+.587*data[j+1]+.114*data[j+2];
 for(let gy=0;gy<H;gy++)for(let gx=0;gx<W;gx++){
  let sum=0,sq=0,soft=0,grad=0,r=0,g=0,b=0,n=0;
  for(let y=gy*cell;y<(gy+1)*cell;y++)for(let x=gx*cell;x<(gx+1)*cell;x++){
   const i=y*w+x,j=4*i,L=lum[i];sum+=L;sq+=L*L;r+=data[j];g+=data[j+1];b+=data[j+2];n++;
   if(L>22&&L<225)soft++;
   if(x>gx*cell&&y>gy*cell){const d=(Math.abs(L-lum[i-1])+Math.abs(L-lum[i-w]))*.5;if(d>=3&&d<=55)grad++}
  }
  const k=gy*W+gx,m=sum/n,sd=Math.sqrt(Math.max(0,sq/n-m*m));mean[k]=m;square[k]=m*m;red[k]=r/n;green[k]=g/n;blue[k]=b/n;
  // Mixed, gradual tones occur over a photo; ink on a blank card has sparse,
  // mostly abrupt transitions. Uniform colored backgrounds give no texture.
  texture[k]=clamp(sd/32,0,1)*.43+clamp(grad/(n*.34),0,1)*.57;
  midtones[k]=soft/n;
 }
 const table={};for(const [key,values] of Object.entries({mean,square,texture,midtones,red,green,blue}))table[key]=integral(values,W,H);
 function avg(key,x,y,ww,hh){
  const x0=clamp(Math.round(x),0,W),y0=clamp(Math.round(y),0,H),x1=clamp(Math.round(x+ww),0,W),y1=clamp(Math.round(y+hh),0,H),t=table[key],s=W+1,n=(x1-x0)*(y1-y0);
  return n>0?(t[y1*s+x1]-t[y0*s+x1]-t[y1*s+x0]+t[y0*s+x0])/n:0;
 }
 const color=(x,y,ww,hh)=>["red","green","blue"].map(k=>avg(k,x,y,ww,hh));
 const delta=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))/Math.sqrt(3);
 return {W,H,avg,color,delta};
}
export function findPortraitCandidates(image,boxes=[],limit=5){
 const s=stats(image);if(!s)return [];
 const {W,H,avg,color,delta}=s,short=Math.min(W,H),candidates=[];
 // Fit portrait aspect/proportions anywhere on the card, not a template-specific
 // left/right position. Never accept a crop taking up a large part of the card.
 for(let ww=Math.max(5,Math.round(short*.25));ww<=Math.round(short*.68);ww+=Math.max(1,Math.round(short*.065))){
  for(const ratio of [.60,.72,.84]){
   const hh=Math.round(ww/ratio);if(hh<7||hh>H*.90||ww>W*.79||ww*hh>W*H*.36)continue;
   for(let y=1;y+hh<=H-1;y+=1)for(let x=1;x+ww<=W-1;x+=1){
    const rect={x:x/W,y:y/H,width:ww/W,height:hh/H};
    const exposure=textOverlap(rect,boxes);
    if(exposure.fraction>.035||exposure.maxWord>.48)continue;
    const texture=avg("texture",x,y,ww,hh),midtone=avg("midtones",x,y,ww,hh);
    if(texture<.068||midtone<.22)continue;
    const center=avg("mean",x,y,ww,hh),varMean=Math.sqrt(Math.max(0,avg("square",x,y,ww,hh)-center*center));
    if(varMean<13)continue;
    // A half-body portrait usually has a distinguishable head toward the
    // upper center and a wider region (shoulders/clothes) below it.
    const head=color(x+ww*.25,y+hh*.15,ww*.50,hh*.34);
    const left=color(x,y+hh*.13,ww*.21,hh*.36),right=color(x+ww*.79,y+hh*.13,ww*.21,hh*.36);
    const shoulders=color(x+ww*.12,y+hh*.61,ww*.76,hh*.29);
    const headContrast=(delta(head,left)+delta(head,right))/2;
    const shoulderContrast=delta(head,shoulders);
    const bilateral=delta(left,right);
    // Upright portraits normally have a narrow upper head against two
    // background sides, and the broader shoulders across the lower sides.
    // This compares the silhouette geometry in both directions, including
    // grayscale portraits; it is only evidence, never a biometric match.
    const bottomLeft=color(x,y+hh*.63,ww*.21,hh*.30),bottomRight=color(x+ww*.79,y+hh*.63,ww*.21,hh*.30);
    const lowerCenter=color(x+ww*.25,y+hh*.63,ww*.50,hh*.30);
    const bottomContrast=(delta(lowerCenter,bottomLeft)+delta(lowerCenter,bottomRight))/2;
    const orientation=clamp((headContrast-bottomContrast)/Math.max(24,headContrast+bottomContrast),-1,1);
    const upper=avg("texture",x+ww*.18,y+hh*.12,ww*.64,hh*.46),lower=avg("texture",x+ww*.12,y+hh*.57,ww*.76,hh*.36);
    if(headContrast<9||shoulderContrast<12||upper<.065||lower<.04)continue;
    // Prefer window boundaries separating a continuous image from its surroundings.
    const edges=[delta(color(x,y+1,1,hh-2),color(x-1,y+1,1,hh-2)),delta(color(x+ww-1,y+1,1,hh-2),color(x+ww,y+1,1,hh-2)),delta(color(x+1,y,ww-2,1),color(x+1,y-1,ww-2,1)),delta(color(x+1,y+hh-1,ww-2,1),color(x+1,y+hh,ww-2,1))];
    const edge=edges.reduce((a,b)=>a+b,0)/4,boundary=edges.map(e=>clamp(e/30,0,1)).reduce((a,b)=>a+b,0)/4,boundaryMin=clamp(Math.min(...edges)/27,0,1);
    const score=.20*clamp(texture/.28,0,1)+.12*clamp(varMean/46,0,1)+.15*clamp(headContrast/47,0,1)+.12*clamp(shoulderContrast/65,0,1)+.11*clamp(edge/35,0,1)+.10*clamp((upper+lower)/.32,0,1)+.10*clamp(midtone/.75,0,1)+.10*(1-clamp(bilateral/65,0,1));
    // Rectangular texture is evidence, not proof of a person. Auto-select only
    // strong candidates; weaker crops can be used internally to magnify faces.
    candidates.push({...rect,score,orientation,boundary,boundaryMin,strong:score>=.69&&headContrast>=17&&shoulderContrast>=24&&edge>=9&&exposure.fraction<.018});
   }
  }
 }
 candidates.sort((a,b)=>(b.score+.025*b.orientation+.10*Math.sqrt(area(b))+.14*b.boundary+.11*b.boundaryMin)-(a.score+.025*a.orientation+.10*Math.sqrt(area(a))+.14*a.boundary+.11*a.boundaryMin));
 const result=[];
 for(const candidate of candidates){if(result.some(r=>iou(r,candidate)>.52))continue;result.push(candidate);if(result.length>=limit)break}
 return result;
}
export function textHorizontalEvidence(meta){
 const ratios=(meta.boxes||[]).map(b=>b.width*meta.width/(b.height*meta.height)).filter(Number.isFinite);
 if(ratios.length<4)return 0;
 return ratios.reduce((sum,r)=>sum+(r>1.22?1:r<.82?-1:0),0)/ratios.length;
}
export function portraitOrientationScore(meta,r,preferred){
 return r.score+.095*r.orientation+.12*Math.sqrt(area(r))+.16*(r.boundary||0)+.14*(r.boundaryMin||0)+.20*textHorizontalEvidence(meta)+(meta.angle===preferred ? .018 : 0);
}
export function chooseUprightPortrait(metadata,preferred,reliable=false){
 const rank=items=>items.flatMap(m=>m.candidates.filter(r=>r.strong&&r.orientation>-.35).map(r=>({m,r,quality:portraitOrientationScore(m,r,preferred)}))).sort((a,b)=>b.quality-a.quality)[0];
 // With no confirmed face landmarks, recognized text can resolve the 180°
 // ambiguity of a grayscale or low-detail printed photograph.
 return (reliable&&rank(metadata.filter(m=>m.angle===preferred)))||rank(metadata)||null;
}
export function portraitRectFromFace(face,W,H,candidates=[],boxes=[]){
 const f={x:face.x/W,y:face.y/H,width:face.width/W,height:face.height/H},cx=f.x+f.width/2,cy=f.y+f.height/2;
 const matching=candidates.filter(r=>intersection(r,f)>=area(f)*.96&&cx>r.x+r.width*.17&&cx<r.x+r.width*.83&&cy>r.y+r.height*.10&&cy<r.y+r.height*.60&&r.width>=1.55*f.width&&r.height>=1.65*f.height&&r.width<3.9*f.width&&r.height<4.8*f.height&&!containsText(r,boxes));
 if(matching.length)return matching[0];
 for(const [factor,vertical,top] of [[1.95,2.45,.26],[1.7,1.95,.20],[1.32,1.36,.23],[1.04,1.04,.02]]){
  const ww=Math.min(.76,Math.max(f.width*factor,f.height*vertical*H/W*.62)),hh=Math.min(.90,f.height*vertical);
  if(ww*hh>.36)continue;
  const r={x:clamp(cx-ww/2,0,1-ww),y:clamp(f.y-f.height*top,0,1-hh),width:ww,height:hh};
  if(intersection(r,f)>=area(f)*.94&&!containsText(r,boxes))return r;
 }
 return null;
}
