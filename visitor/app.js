import {CONFIG} from "./config.js";
import * as Card from "./card-ocr.js?v=12";
import * as Drive from "./drive.js?v=6";
import * as Camera from "./camera-capture.js?v=4";
import * as Reader from "./card-bridge.js?v=5";
const APP_VERSION="v2.6.0";
function deviceStorage(){try{return localStorage}catch{return null}}
const root=document.getElementById("app"),toastEl=document.getElementById("toast"),printEl=document.getElementById("print-pass");
const state={panel:null,session:null,orgs:[],org:null,data:null,tab:"home",working:false,invites:[],invite:null,lineCode:null,pushConfig:null,installPrompt:null,source:"MANUAL",face:"",cardCapture:null,cardAnalysis:null,draft:{},camera:null,cameraObserver:null,cardCameraSession:null,cameraDevices:[],cameraPreview:null,cameraPrefs:Camera.readSettings(deviceStorage()),ocrPreparation:null,portraitPreparation:null,entryMethod:null,focusVisit:null,dirty:false,pendingCard:null,reader:{abort:null,key:"",status:"connecting",settings:null},pendingJoin:null,pendingCheckout:null,checkoutResult:null,checkoutScanner:null,appReady:false};
let client,toastTimer,pollTimer,authEpoch=0;
const cameraQueue=Camera.createCameraQueue(navigator.mediaDevices);
const esc=(s)=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const V=esc;
const roleNames={owner:"เจ้าของหน่วยงาน",admin:"ผู้ดูแล",guard:"เจ้าหน้าที่รับผู้มาติดต่อ",member:"สมาชิก"};
const kindNames={SCHOOL:"สถานศึกษา",GOVERNMENT:"หน่วยงานราชการ",COMPANY:"บริษัท / ธุรกิจ",HOSPITAL:"สถานพยาบาล",OTHER:"หน่วยงานอื่น"};
const sourceNames={MANUAL:"กรอกเอง",OCR:"อ่านบัตรด้วย OCR",SMARTCARD:"อ่านชิปบัตร"};
const statusNames={PENDING:"รอส่ง",PARTIAL:"ส่งสำเร็จบางส่วน",SENT:"ส่งแล้ว",DISABLED:"ปิด",FAILED:"ส่งไม่สำเร็จ",NO_SUBSCRIPTION:"ยังไม่เปิดรับ",NO_LINK:"ยังไม่เชื่อม LINE",NOT_CONFIGURED:"ยังไม่ตั้งค่า",ALREADY_SENT_OR_CLOSED:"ส่งไปแล้วหรือปิดรายการ"};
const errors={drive_read_failed:"อ่านรูปจาก Google Drive ไม่สำเร็จ",google_required:"กรุณาเข้าสู่ระบบด้วย Google",invalid_invite:"ลิงก์เชิญไม่ถูกต้อง หมดอายุ หรือถูกยกเลิก",invite_full:"ลิงก์เชิญถูกใช้ครบจำนวนแล้ว",membership_disabled:"สมาชิกถูกระงับ กรุณาติดต่อผู้ดูแล",forbidden:"คุณไม่มีสิทธิ์ดำเนินการนี้",not_a_member:"คุณไม่ได้เป็นสมาชิกของหน่วยงานนี้",invalid_org:"กรอกข้อมูลหน่วยงานให้ถูกต้อง",invalid_department:"ไม่พบฝ่ายที่ใช้งานหรือชื่อฝ่ายไม่ถูกต้อง",invalid_contact:"ไม่พบรายชื่อผู้รับพบในฝ่ายนี้",invalid_visitor_text:"กรุณาระบุชื่อผู้มาติดต่อ และไม่ใส่เลขประจำตัวในข้อมูล",recipient_not_found:"ไม่พบผู้รับพบที่ยังใช้งาน",invalid_pass:"เลขใบผ่านไม่ถูกต้อง",line_not_configured:"ผู้ดูแลยังไม่ได้ตั้งค่า LINE OA",line_token_invalid:"Channel access token ไม่ถูกต้อง",line_already_used:"LINE OA นี้ถูกใช้กับหน่วยงานอื่นแล้ว",invalid_line_config:"ตรวจสอบ Channel access token และ Channel secret",rate_limited:"มีการดำเนินการถี่เกินไป กรุณารอสักครู่",device_in_use:"อุปกรณ์นี้เชื่อมกับบัญชีอื่น กรุณาลงชื่อออกจากบัญชีเดิม",device_limit:"จำนวนอุปกรณ์ถึงขีดจำกัด",database_error:"ไม่สามารถดำเนินการกับฐานข้อมูลได้",request_failed:"ดำเนินการไม่สำเร็จ",invalid_name:"กรุณาระบุชื่อ",invalid_role:"สิทธิ์ที่เลือกไม่ถูกต้อง",invalid_request:"ข้อมูลที่ส่งไม่ถูกต้อง กรุณาลองใหม่",invalid_visit:"ไม่พบรายการนี้ หรือเกินเวลาที่อัปโหลดได้",invalid_subscription:"อุปกรณ์นี้ส่งข้อมูลรับแจ้งเตือนไม่ถูกต้อง",invalid_line_bot:"ข้อมูล LINE OA ไม่ถูกต้อง",request_too_large:"ข้อมูลมีขนาดใหญ่เกินไป",push_unsupported:"อุปกรณ์นี้ยังไม่รองรับ Web Push",drive_not_configured:"ยังไม่ได้ใส่ OAuth Client บนเซิร์ฟเวอร์",drive_not_connected:"ยังไม่ได้เชื่อม Google Drive",drive_reconnect_required:"กรุณาเชื่อม Google Drive ใหม่",drive_upload_failed:"อัปโหลดไป Google Drive ไม่สำเร็จ",sign_in_required:"กรุณาเข้าสู่ระบบใหม่",invite_limit:"มีลิงก์เชิญที่ใช้งานได้เต็มจำนวน",org_limit:"จำนวนหน่วยงานที่สร้างถึงขีดจำกัด"};
function msg(e){const x=e?.message||e?.error||String(e||"");return errors[x]||"ดำเนินการไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตหรือสิทธิ์การใช้งาน"}
function toast(t){clearTimeout(toastTimer);toastEl.textContent=t;toastEl.classList.add("show");toastTimer=setTimeout(()=>toastEl.classList.remove("show"),5200)}
function fmt(d){return d?new Intl.DateTimeFormat("th-TH",{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Bangkok"}).format(new Date(d)):"—"}
function time(d){return d?new Intl.DateTimeFormat("th-TH",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Bangkok"}).format(new Date(d)):"—"}
const staff=()=>["owner","admin","guard"].includes(state.data?.role);
const admin=()=>["owner","admin"].includes(state.data?.role);
const autoPrint=()=>state.data?.org?.auto_print!==false;
const needRecipient=()=>state.data?.org?.require_recipient!==false;
const recordName=()=>state.data?.org?.record_name!==false;
const cropPortrait=()=>state.data?.org?.crop_portrait!==false;
const NO_NAME="ไม่ระบุชื่อ";
const displayName=()=>String(state.session?.user?.user_metadata?.full_name||state.session?.user?.user_metadata?.name||state.session?.user?.email?.split("@")[0]||"สมาชิก").slice(0,120);
const badge=(text,type="")=>`<span class="badge ${type}"><i class="dot"></i>${V(text)}</span>`;
const statusBadge=(s)=>badge(statusNames[s]||s,s==="SENT"?"good":s==="FAILED"?"bad":s==="PENDING"?"warn":"");
const brand=()=>`<div class="brand"><img src="./assets/visitor-mark-r130.svg" alt="X-Stage VISITOR"><div class="brand-text"><b>X-Stage</b><strong>VISITOR <small class="brand-version">${APP_VERSION}</small></strong></div></div>`;
const iconCheck='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="m5 12 4 4 10-11"/></svg>';
const googleIcon='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.5 13.2l7.9 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.2-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.3 5.7c4.3-4 7-9.9 7-17z"/><path fill="#FBBC05" d="M10.4 28.7a14.4 14.4 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6z"/><path fill="#34A853" d="M24 48c6.5 0 12-2.1 16-5.8l-7.3-5.7c-2 1.3-4.8 2.1-8.7 2.1-6.3 0-11.7-4-13.6-9.9l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
function button(action,label,cls="primary",value=""){return `<button type="button" class="${cls}" data-action="${action}" ${value!==""?`data-value="${V(value)}"`:""}>${V(label)}</button>`}
function storeGet(k){try{return sessionStorage.getItem(k)}catch{return null}}
function storeSet(k,v){try{if(v===null)sessionStorage.removeItem(k);else sessionStorage.setItem(k,v)}catch{}}
function localGet(k){try{return localStorage.getItem(k)}catch{return null}}
function localSet(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}}
function cameraOptions(kind){
 const saved=state.cameraPrefs[kind+"Id"]||"",last=state.cameraPrefs[kind+"LastId"]||"",devices=state.cameraDevices;
 const lastLabel=devices.find(d=>d.id===last)?.label;
 return `<option value="" ${!saved?"selected":""}>อัตโนมัติ${lastLabel?" (ล่าสุด: "+V(lastLabel)+")":" (กล้องด้านหลังถ้ามี)"}</option>`+
  (saved&&!devices.some(d=>d.id===saved)?`<option value="${V(saved)}" selected>กล้องที่เคยเลือก (ยังไม่พบ)</option>`:"")+
  devices.map(d=>`<option value="${V(d.id)}" ${d.id===saved?"selected":""}>${V(d.label)}</option>`).join("");
}
function captureModeOptions(){return `<option value="manual" ${state.cameraPrefs.mode==="manual"?"selected":""}>กดถ่ายเอง</option><option value="auto" ${state.cameraPrefs.mode==="auto"?"selected":""}>ถ่ายอัตโนมัติ</option>`}
function persistCameraPrefs(){if(!Camera.writeSettings(deviceStorage(),state.cameraPrefs))toast("เบราว์เซอร์ไม่อนุญาตให้จดจำการตั้งค่า")}
function saveCameraPreference(key,value){
 if(!["cardId","qrId","mode"].includes(key))return;
 if(key==="mode")value=value==="auto"?"auto":"manual";else value=String(value||"").slice(0,256);
 state.cameraPrefs={...state.cameraPrefs,[key]:value};
 if(key!=="mode"&&!value)state.cameraPrefs[key.replace("Id","LastId")]="";
 persistCameraPrefs();
}
function requestDeviceCamera(kind){
 const selected=state.cameraPrefs[kind+"Id"],last=state.cameraPrefs[kind+"LastId"];
 return cameraQueue.request(selected||last,kind,{allowFallback:!selected});
}
function rememberCamera(kind,result){
 if(result.actual.id){state.cameraPrefs[kind+"LastId"]=result.actual.id;persistCameraPrefs()}
}
function cameraStatus(result){
 return (result.fallback?"ใช้กล้องสำรอง · ":"")+"กำลังใช้: "+result.actual.label+(result.actual.id?"":" (เบราว์เซอร์ไม่แจ้งรหัสกล้อง)");
}
function cameraFailure(error){
 if(error?.name==="NotAllowedError"||error?.name==="SecurityError")return "กรุณาอนุญาตการใช้งานกล้องในเบราว์เซอร์";
 if(error?.name==="CameraMismatchError")return "กล้องไม่ตรงกับที่เลือก กรุณาเลือกตัวอื่นหรือเลือกอัตโนมัติ";
 return "เปิดกล้องที่เลือกไม่ได้ กรุณาเชื่อมต่อกล้องใหม่ เลือกตัวอื่น หรือเลือกอัตโนมัติ";
}
async function refreshCameras(){
 state.cameraDevices=await Camera.listCameras(navigator.mediaDevices);
 for(const [id,kind] of [["camera-settings-card","card"],["camera-settings-qr","qr"],["card-camera-choice","card"],["checkout-camera-choice","qr"]]){
  const el=document.getElementById(id);if(el)el.innerHTML=cameraOptions(kind)
 }
 const summary=document.getElementById("camera-device-count");if(summary)summary.textContent=state.cameraDevices.length?("พบกล้อง "+state.cameraDevices.length+" ตัว"):"ยังไม่พบรายการกล้อง กรุณาอนุญาตการใช้งานกล้อง";
}
function stopCameraPreview(){
 const preview=state.cameraPreview;if(!preview)return;
 state.cameraPreview=null;cameraQueue.stop();if(preview.video)preview.video.srcObject=null;
 document.getElementById("camera-test-slot")?.replaceChildren();
}
async function openCameraPreview(kind,discover=false){
 if(!staff()||state.tab!=="settings")return;
 stopCamera();const slot=document.getElementById("camera-test-slot");if(!slot)return;
 const session={kind,video:null};state.cameraPreview=session;
 slot.innerHTML=`<div class="camera-test"><strong>${discover?"ค้นหากล้อง":kind==="card"?"ทดสอบกล้องถ่ายบัตร":"ทดสอบกล้อง QR"}</strong><video id="camera-test-video" autoplay muted playsinline></video><p id="camera-test-status" class="small muted" role="status">กำลังเปิดกล้อง…</p>${button("camera-test-close","ปิดกล้องทดสอบ","subtle full")}</div>`;
 session.video=slot.querySelector("video");
 try{
  const r=await (discover?cameraQueue.request("","qr"):requestDeviceCamera(kind));
  if(state.cameraPreview!==session)return;
  session.video.srcObject=r.stream;await session.video.play();
  if(state.cameraPreview!==session)return;
  if(!discover)rememberCamera(kind,r);
  slot.querySelector("p").textContent=cameraStatus(r);await refreshCameras();
 }catch(e){if(state.cameraPreview===session){cameraQueue.stop();slot.querySelector("p").textContent=cameraFailure(e)}}
}
function cameraSettingsView(){
 return `<section class="card stack camera-settings"><h2>ตั้งค่ากล้อง</h2><div class="status-line"><strong id="camera-device-count">${state.cameraDevices.length?"พบกล้อง "+state.cameraDevices.length+" ตัว":"ยังไม่พบรายการกล้อง"}</strong>${button("camera-discover","ค้นหากล้อง","subtle")}</div><label>กล้องถ่ายบัตร<select id="camera-settings-card">${cameraOptions("card")}</select></label>${button("camera-test","ทดสอบกล้องถ่ายบัตร","subtle full","card")}<label>วิธีถ่ายบัตร<select id="camera-settings-mode">${captureModeOptions()}</select></label><p class="small muted">โหมดอัตโนมัติจะถ่ายเมื่อบัตรอยู่ในกรอบ ชัดและนิ่ง หากตรวจจับไม่ได้สามารถกดถ่ายเองได้</p><div class="hr"></div><label>กล้องสแกน QR บันทึกออก<select id="camera-settings-qr">${cameraOptions("qr")}</select></label>${button("camera-test","ทดสอบกล้อง QR","subtle full","qr")}<div id="camera-test-slot"></div><p class="small muted">เปลี่ยนกล้องแล้วจะแสดงภาพทดสอบทันที หากเปิดกล้องที่เลือกไม่ได้ ให้เลือกอัตโนมัติหรือกล้องตัวอื่น</p>${button("camera-reset","คืนค่าเริ่มต้น","secondary full")}</section>`;
}
// Card reader (X-Stage VISITOR Bridge)
// Desktop systems only. iPadOS reports itself as a Mac but has a touch screen.
const onDesktop=()=>/Windows|Macintosh|X11|Linux/.test(navigator.userAgent)&&!/Android|iPhone|iPad|iPod/.test(navigator.userAgent)&&!(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
function readerLink(){try{return JSON.parse(localGet("visitor-bridge")||"null")}catch{return null}}
function readerPref(name){return localGet("visitor-reader-"+name)!=="off"}
function sound(kind){if(readerPref("sound"))Reader.beep(kind)}
const activeLink=()=>{const l=readerLink();return l&&staff()&&l.org===state.org&&l.user===state.session?.user?.id?l:null};
function setReaderStatus(status){
 state.reader.status=status;const chip=document.getElementById("reader-chip");if(chip)chip.textContent=Reader.STATUS[status]||status;
}
function stopReader(){state.reader.abort?.abort();state.reader.abort=null;state.reader.key="";state.reader.settings=null;clearPendingCard()}
function syncReader(){
 const link=activeLink();
 if(!link){if(state.reader.abort)stopReader();return}
 if(state.reader.key===link.key)return;
 stopReader();state.reader.key=link.key;state.reader.abort=new AbortController();setReaderStatus("connecting");
 const signal=state.reader.abort.signal;
 Reader.listen({key:link.key,signal,onStatus:status=>{if(status==="error"&&state.reader.status!=="error")sound("error");setReaderStatus(status);if(status==="unpaired")localSet("visitor-bridge",null)},onEvent:e=>onCard(e,link,signal).catch(err=>{sound("error");toast(msg(err))})});
}
async function releaseReader(){
 const link=readerLink();stopReader();if(!link)return;localSet("visitor-bridge",null);
 if(state.session&&client)await client.rpc("visitor_bridge_manage",{p_action:"revoke",p_org:null,p_data:{id:link.device}}).catch(()=>{});
 await Reader.request("/unpair",{key:link.key,body:{},timeout:4000}).catch(()=>{});
}
const stillInside=name=>recordName()&&!!name&&(state.data?.visits||[]).some(v=>v.visitor_name===name&&!v.checked_out_at&&Date.now()-Date.parse(v.checked_in_at)<864e5);
function canInterrupt(){return !state.working&&!state.dirty&&!state.panel&&!state.cardCameraSession&&(state.tab!=="checkin"||!currentDraft().visitor_name&&!state.face)}
function clearPendingCard(){state.pendingCard=null;const b=document.getElementById("card-banner");if(b){b.hidden=true;b.innerHTML=""}}
function holdCard(e){
 state.pendingCard=e;const b=document.getElementById("card-banner");if(!b)return;
 b.innerHTML=`<span>มีบัตรรอดำเนินการ: ${V(e.name||"ไม่พบชื่อ")}</span>${button("card-open","ดำเนินการ","primary")}${button("card-drop","ข้าม","subtle")}`;b.hidden=false;
}
function openCard(e){
 clearPendingCard();stopCamera();clearCardCapture();state.dirty=false;
 state.draft={request_id:e.id,visitor_name:e.name,address:e.address||""};state.face=e.photo||"";state.source="SMARTCARD";state.entryMethod="smartcard";state.tab="checkin";render();
}
async function onCard(e,link,signal){
 if(e.type==="queue_rejected"){sound("error");toast("มีรายการที่พักไว้ส่งไม่สำเร็จ กรุณาตรวจประวัติ");return}
 if(e.queued){sound("error");toast("อินเทอร์เน็ตขัดข้อง — พักรายการไว้ รอส่งข้อมูล");return}
 const claim=await Reader.request("/claim",{key:link.key,body:{id:e.id}});
 if(!claim.ok||signal.aborted)return;
 sound("read");
 const org=state.org;await reloadData(false);if(signal.aborted||state.org!==org)return;
 const name=Card.normalizeVisitorName(e.name);e.name=Card.cardInputSafe(name)?name:"";
 if(e.saved){
  if(e.duplicate){sound("error");toast("บุคคลนี้ยังไม่ได้บันทึกออก ไม่บันทึกซ้ำ");return}
  sound("saved");toast("บันทึกแล้ว · ใบผ่าน "+e.pass_no);
  if(driveConfig().connected&&e.photo&&e.visit_id)sendToDrive(e.visit_id,{face:e.photo,org,config:driveConfig()});
  const v=state.data.visits.find(v=>v.id===e.visit_id);
  if(v&&autoPrint()&&!e.printed)printPass(v,e.photo);
 }else{
  if(stillInside(e.name)){sound("error");toast("บุคคลนี้ยังไม่ได้บันทึกออก ไม่บันทึกซ้ำ");return}
  if(!needRecipient()&&(e.name||!recordName()))await saveCard(e);
  else if(readerPref("open")&&canInterrupt())openCard(e);
  else{holdCard(e);toast("อ่านบัตรแล้ว กดดำเนินการเมื่อพร้อม")}
  return;
 }
 if(["home","overview","history"].includes(state.tab)&&!state.dirty&&!state.working)render();
}
// Saves without leaving the current page, so unsaved input elsewhere is kept.
async function saveCard(e){
 const org=state.org,r=await rpc("checkin",org,{visitor_name:e.name||NO_NAME,address:e.address||"",purpose:"ไม่ระบุ",source:"SMARTCARD",auto:!!e.name,request_id:e.id});
 if(r.duplicate||r.existing){toast("บุคคลนี้ยังไม่ได้บันทึกออก ไม่บันทึกซ้ำ");return}
 sound("saved");toast("บันทึกแล้ว · ใบผ่าน "+r.pass_no);if(driveConfig().connected&&e.photo)sendToDrive(r.id,{face:e.photo,org,config:driveConfig()});await reloadData(false);
 const v=state.data.visits.find(v=>v.id===r.id);if(v&&autoPrint())printPass(v,e.photo);
 if(["home","overview","history"].includes(state.tab)&&!state.dirty)render();
}
async function pairReader(code){
 const org=state.org,user=state.session.user.id;
 const {data,error}=await client.rpc("visitor_bridge_manage",{p_action:"pair",p_org:org,p_data:{label:"Desktop"}});if(error)throw error;
 try{
  const r=await Reader.request("/pair",{body:{code,token:data.token,device_id:data.id},timeout:15000});
  localSet("visitor-bridge",JSON.stringify({key:r.key,device:data.id,org,user}));
 }catch{await client.rpc("visitor_bridge_manage",{p_action:"revoke",p_org:null,p_data:{id:data.id}});toast("จับคู่ไม่สำเร็จ ตรวจว่าเปิด Bridge และรหัสถูกต้อง");return}
 toast("จับคู่เครื่องอ่านบัตรแล้ว");render();await loadReaderSettings();
}
async function loadReaderSettings(changes){
 const link=activeLink();if(!link)return;
 try{state.reader.settings=await Reader.request("/settings",{key:link.key,body:changes,timeout:8000})}catch{state.reader.settings=null;toast("ติดต่อ Bridge ไม่ได้")}
 if(state.tab==="settings")render();
}
function readerPanel(){
 const link=activeLink(),s=state.reader.settings;
 const toggle=(name,on,title,detail="")=>`<label class="switch-row"><span><strong>${title}</strong>${detail?`<small class="muted">${detail}</small>`:""}</span><input type="checkbox" role="switch" name="${name}" ${on?"checked":""}><em aria-hidden="true"></em></label>`;
 const local=toggle("open",readerPref("open"),"แสดงหน้าลงทะเบียนเมื่ออ่านบัตร","ใช้เมื่อต้องเลือกผู้รับพบ");
 let body;
 if(!onDesktop())body='<p class="notice warn">โทรศัพท์และแท็บเล็ต (Android, iOS) เชื่อมเครื่องอ่านบัตรผ่านเบราว์เซอร์ไม่ได้ ใช้ “ถ่ายรูปบัตร” หรือกรอกเอง หรือเสียบเครื่องอ่านที่คอมพิวเตอร์ซึ่งติดตั้ง Bridge</p>';
 else if(!link)body=`<p class="muted">เปิด X-Stage VISITOR Bridge แล้วคลิกไอคอนที่ System Tray เพื่อดูรหัสจับคู่</p><form class="form" id="bridge-pair"><label>รหัสจับคู่ 6 หลัก<input name="code" required pattern="[0-9]{6}" inputmode="numeric" autocomplete="off"></label><button class="primary full">จับคู่</button></form><a class="secondary" href="./downloads/X-Stage-VISITOR-Bridge.zip" download>ดาวน์โหลด Bridge (Windows / macOS / Linux)</a><p class="small muted">ใช้ Chrome หรือ Edge · Safari ไม่รองรับ</p>`;
 else body=`<form class="form" id="reader-settings">${s?toggle("auto_read",s.auto_read,"อ่านบัตรอัตโนมัติ")+toggle("background",s.background,"ทำงานเบื้องหลัง","Bridge บันทึกเองเมื่อไม่ต้องเลือกผู้รับพบ")+toggle("autostart",s.autostart,"เริ่มพร้อมเครื่อง")+`<label>เครื่องอ่านบัตร<select name="reader"><option value="">อัตโนมัติ (เครื่องแรก)</option>${s.readers.map(r=>`<option ${r===s.reader?"selected":""}>${V(r)}</option>`).join("")}</select></label><p class="small muted">เชื่อมต่อใหม่อัตโนมัติเมื่อเครื่องอ่านกลับมา${s.queued?" · รอส่ง "+s.queued+" รายการ":""}</p>`:'<p class="muted">ยังติดต่อ Bridge ไม่ได้</p>'}${local}</form>${button("reader-reload","โหลดการตั้งค่า Bridge","subtle full")}${button("reader-test","ทดสอบเครื่องอ่านบัตร","secondary full")}${button("reader-unpair","ยกเลิกการจับคู่","danger full")}`;
 return body;
}
function parseInvite(value){try{if(/^[a-f0-9]{64}$/.test(value.trim()))return value.trim();const u=new URL(value);if(u.origin!==new URL(CONFIG.appUrl).origin||u.pathname!==new URL(CONFIG.appUrl).pathname)return null;const t=new URLSearchParams(u.hash.substring(1)).get("join");return t&&/^[a-f0-9]{64}$/.test(t)?t:null}catch{return null}}
function readEntry(){
 const back=new URL(location.href),drive=back.searchParams.get("drive");
 if(drive){back.searchParams.delete("drive");history.replaceState(null,"",back.pathname+back.search+back.hash);setTimeout(()=>toast(drive==="ok"?"เชื่อม Google Drive แล้ว":"เชื่อม Google Drive ไม่สำเร็จ กรุณาลองใหม่"),800)}
 const u=new URL(location.href),hash=new URLSearchParams(u.hash.slice(1)),exit=hash.get("checkout"),exitOrg=hash.get("org");
 if(exit&&/^[A-F0-9]{10}$/.test(exit)&&exitOrg&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(exitOrg)){
  storeSet("visitor-pending-checkout",JSON.stringify({pass:exit,org:exitOrg}));storeSet("visitor-pending-org",exitOrg);u.hash="";history.replaceState(null,"",u.pathname+u.search);
 }
 try{state.pendingCheckout=JSON.parse(storeGet("visitor-pending-checkout")||"null")}catch{state.pendingCheckout=null}
 const token=new URLSearchParams(u.hash.slice(1)).get("join");
 if(token&&/^[a-f0-9]{64}$/.test(token)){storeSet("visitor-pending-invite",token);u.hash="";history.replaceState(null,"",u.pathname+u.search)}
 if(!state.pendingCheckout&&u.searchParams.has("org"))storeSet("visitor-pending-org",u.searchParams.get("org"));
 if(u.searchParams.has("visit"))storeSet("visitor-pending-visit",u.searchParams.get("visit"));
 state.pendingJoin=storeGet("visitor-pending-invite");state.focusVisit=storeGet("visitor-pending-visit");
}
readEntry();
async function rpc(action,org=state.org,data={}){const {data:r,error}=await client.rpc("visitor_action",{p_action:action,p_org:org,p_data:data});if(error)throw error;return r}
async function api(action,org=state.org,data={}){
 const {data:r,error}=await client.functions.invoke("visitor-api",{body:{action,org_id:org,...data}});
 if(error){let e;try{e=await error.context?.clone()?.json()}catch{}throw Error(e?.error||error.message||"request_failed")}
 if(r?.error)throw Error(r.error);return r
}
function setWorking(on){state.working=on;document.getElementById("busy-layer")?.classList.toggle("show",on);root.setAttribute("aria-busy",String(on))}
async function work(fn){if(state.working)return;setWorking(true);try{await fn()}catch(e){toast(msg(e))}finally{setWorking(false)}
 // A finished scan is saved after the busy guard is released.
 if(state.autoSave){state.autoSave=false;tryAutoSave()}
}
function tryAutoSave(){
 if(state.working||state.tab!=="checkin"||state.source==="MANUAL"||!staff())return;
 const form=document.getElementById("checkin-form");if(!form?.requestSubmit)return;
 const d=currentDraft(),name=Card.normalizeVisitorName(d.visitor_name);
 if(namesOn()&&(!name||!Card.cardInputSafe(name))||needRecipient()&&!d.recipient_id)return;
 form.requestSubmit();
}
// "บันทึกข้อความทั้งหมด": the text on the card gets its own box in the form, redacted before it is shown.
const fullText=()=>recordName()&&driveConfig().text_mode==="full"&&driveConfig().ocr_enabled!==false;
function cardTextField(d){
 const reading=state.cardRead?.card===state.cardCapture&&state.cardRead&&!state.cardRead.done;
 return `<label>ข้อความบนบัตร<textarea name="card_text" rows="6" maxlength="4000" placeholder="${reading?"กำลังอ่านข้อความบนบัตร…":"ข้อความที่อ่านจากบัตร หรือพิมพ์เอง"}">${V(d.card_text||"")}</textarea></label><p class="small muted">${driveConfig().connected?"เก็บเป็นไฟล์ใน Google Drive โดยตัดเลขบัตร ศาสนา และที่อยู่ เท่าที่อ่านพบ":"ยังไม่ได้เชื่อม Google Drive ข้อความนี้จะไม่ถูกเก็บ"}</p>`;
}
function readCardText(){
 const card=state.cardCapture;if(!card||!fullText())return;
 const read={card,done:false,promise:Card.recognizeCard(card,state.cardAnalysis?.angle||0).catch(()=>null)};state.cardRead=read;
 read.promise.then(result=>{
  read.done=true;if(state.cardCapture!==card)return;
  const text=Drive.redactText(result?.text||""),box=document.querySelector('#checkin-form [name="card_text"]');
  if(!box)return;
  if(text&&!box.value.trim()){box.value=text;state.draft.card_text=text}
  box.placeholder=text?"":"อ่านข้อความไม่ได้ พิมพ์เองได้";
 });
}
// Google Drive uploads. Failures never block registration.
const driveDefaults={connected:false,configured:false,ocr_enabled:true,card_mode:"none",text_mode:"name",store_face:true,retention_days:90};
const driveConfig=()=>state.drive?.org===state.org?state.drive:driveDefaults;
async function driveCall(action,data={},org=state.org){
 const {data:r,error}=await client.functions.invoke("visitor-drive",{body:{action,org_id:org,...data}});
 if(error){let e;try{e=await error.context?.clone()?.json()}catch{}throw Error(e?.error||"drive_error")}
 if(r?.error)throw Error(r.error);return r;
}
async function loadDrive(){
 const org=state.org;if(!org||!staff()||state.drive?.org===org)return;
 try{const r=await driveCall("status",{},org);state.drive={...driveDefaults,...r,org};state.driveError=null;if(state.org===org&&["settings","history"].includes(state.tab)&&!state.dirty)render()}catch{state.driveError=org;if(state.org===org&&state.tab==="settings"&&!state.dirty)render()}
}
// Takes its own copy of the card before the form clears it.
function keepForDrive(face){
 const d=driveConfig(),card=state.cardCapture;let copy=null;
 if(!d.connected)return null;
 if(card&&(d.card_mode==="masked"||d.text_mode==="full"&&d.ocr_enabled)){copy=document.createElement("canvas");copy.width=card.width;copy.height=card.height;copy.getContext("2d").drawImage(card,0,0)}
 const typed=fullText()?String(state.draft.card_text||"").trim():"",read=state.cardRead&&state.cardRead.card===card?state.cardRead.promise:null;
 return {typed,read,face:d.store_face||state.source==="SMARTCARD"?face:"",card:copy,angle:state.cardAnalysis?.angle||0,org:state.org,config:recordName()?d:{...d,text_mode:"name"}};
}
async function sendToDrive(visit,keep){
 if(!keep)return;
 let read=null;state.uploading=(state.uploading||0)+1;
 try{
  const data={visit_id:visit};if(keep.face)data.face=keep.face;
  if(keep.typed)data.text=Drive.redactText(keep.typed);
  if(keep.card){
   read=await keep.read||await Card.recognizeCard(keep.card,keep.angle);const failed=!read;
   // The picture is still uploaded when the text engine fails, with the number's usual place painted.
   if(failed)read={canvas:Card.rotate(keep.card,keep.angle),text:"",lines:[]};
   if(keep.config.text_mode==="full"&&!data.text&&read.text)data.text=Drive.redactText(read.text);
   if(keep.config.card_mode==="masked"){
    const height=read.canvas.height,width=read.canvas.width,bands=failed?[Drive.numberBand(height,width)]:Drive.maskBands(read.lines,height,width);
    const c=read.canvas.getContext("2d");c.fillStyle="#000";for(const b of bands)c.fillRect(b.x,b.y,b.width,b.height);data.card=read.canvas.toDataURL("image/jpeg",.8).split(",")[1];
   }
  }
  if(data.face||data.card||data.text)await driveCall("upload",data,keep.org);
 }catch(e){sound("error");toast("บันทึกแล้ว แต่อัปโหลดไป Google Drive ไม่สำเร็จ"+(errors[e?.message]&&e.message!=="drive_upload_failed"?" · "+errors[e.message]:""))}
 finally{state.uploading--;Card.release(keep.card);Card.release(read?.canvas)}
}
async function showPass(id){
 state.viewPass=id;state.viewFace="";render();window.scrollTo?.(0,0);
 if(!driveConfig().connected)return;
 try{const r=await driveCall("face",{visit_id:id});if(state.viewPass===id&&r.face){state.viewFace=r.face;render()}}catch{}
}
// A stored card picture opens in its own dialog, so a background repaint leaves it alone. Nothing is kept after closing.
async function showCard(id){
 const org=state.org,visit=state.data.visits.find(x=>x.id===id);if(!visit)return;
 const r=await driveCall("card",{visit_id:id},org);
 if(state.org!==org||!state.session)return;
 if(!r.card){toast("ไม่มีรูปบัตรที่เก็บไว้ของรายการนี้ หรือครบกำหนดลบแล้ว");return}
 document.getElementById("card-view")?.remove();
 const box=document.createElement("dialog");box.id="card-view";box.className="card-view";
 box.innerHTML=`<p><strong>${V(visit.visitor_name)}</strong> · ${fmt(visit.checked_in_at)}</p><img alt="รูปบัตรที่เก็บไว้" src="data:image/jpeg;base64,${V(r.card)}"><button type="button" class="primary full">ปิด</button>`;
 box.addEventListener("close",()=>box.remove());box.querySelector("button").addEventListener("click",()=>box.close());
 document.body.append(box);box.showModal();
}
async function reloadData(renderNow=true){
 if(!state.org)return;const target=state.org,epoch=authEpoch;
 const d=await rpc("dashboard",target);if(state.org!==target||epoch!==authEpoch)return;
 state.data=d;
 loadDrive();if(renderNow&&!state.panel)render();
}
async function bootstrap(session){
 clearCardCapture();const epoch=++authEpoch;if(state.session?.user?.id!==session?.user?.id){state.draft={};state.face="";state.entryMethod=null;state.source="MANUAL"}state.session=session;state.data=null;state.orgs=[];state.checkoutResult=null;stopCamera();state.invite=null;state.lineCode=null;
 if(!session){await releaseReader();state.org=null;state.appReady=true;render();return}
 try{
  if(state.pendingJoin){
   try{const j=await rpc("join",null,{token:state.pendingJoin,display_name:displayName()});if(epoch!==authEpoch)return;storeSet("visitor-pending-org",j.id);state.pendingJoin=null;storeSet("visitor-pending-invite",null);toast("เข้าร่วมหน่วยงานเรียบร้อยแล้ว")}
   catch(e){if(epoch!==authEpoch)return;toast(msg(e));state.pendingJoin=null;storeSet("visitor-pending-invite",null)}
  }
  const b=await rpc("bootstrap",null,{});if(epoch!==authEpoch)return;
  state.orgs=b.organizations||[];
  const preferred=storeGet("visitor-pending-org")||localGet("visitor-current-org");
  state.org=state.orgs.find(o=>o.id===preferred)?.id||state.orgs[0]?.id||null;
  storeSet("visitor-pending-org",null);
  state.tab=state.focusVisit?"history":"home";
  if(state.org)await reloadData(false);
  if(state.pendingCheckout){
   const exit=state.pendingCheckout;state.pendingCheckout=null;storeSet("visitor-pending-checkout",null);
   if(state.org!==exit.org||!staff()){toast("บัญชีนี้ไม่มีสิทธิ์บันทึกออกของหน่วยงานในใบผ่าน")}
   else{
    state.tab="checkout";state.focusVisit=null;
    await completeCheckout(exit.pass,exit.org,false);
   }
  }
  const pending=storeGet("visitor-service-method");
  if(state.data&&pending){storeSet("visitor-service-method",null);if(staff()&&state.tab!=="checkout"&&!state.focusVisit&&["smartcard","camera","manual"].includes(pending)){state.entryMethod=pending;state.tab="checkin"}}
  state.appReady=true;render();
 }catch(e){if(epoch!==authEpoch)return;state.appReady=true;state.org=null;state.data=null;render();toast(msg(e))}
}
async function selectOrg(id){if(!state.orgs.some(o=>o.id===id))return;if(id!==state.org)await releaseReader();stopCamera();clearCardCapture();state.org=id;localSet("visitor-current-org",id);state.data=null;state.tab="home";state.invite=null;state.lineCode=null;state.draft={};state.face="";state.entryMethod=null;state.source="MANUAL";state.focusVisit=null;state.checkoutResult=null;state.historyQuery="";storeSet("visitor-pending-visit",null);await reloadData()}
async function signIn(){
 if(!client){toast("โหลดระบบเข้าสู่ระบบไม่สำเร็จ กรุณารีเฟรช");return}
 const {error}=await client.auth.signInWithOAuth({provider:"google",options:{redirectTo:CONFIG.appUrl,queryParams:{prompt:"select_account"}}});if(error)throw error;
}
async function signOut(){
 await releaseReader();
 stopCamera();clearCardCapture();state.draft={};state.face="";state.entryMethod=null;state.source="MANUAL";
 try{const reg=await navigator.serviceWorker?.getRegistration(CONFIG.appUrl);const sub=await reg?.pushManager?.getSubscription();if(sub){await rpc("push_disable_device",null,{endpoint:sub.endpoint}).catch(()=>{});await sub.unsubscribe().catch(()=>{})}}catch{}
 localSet("visitor-push-owner",null);storeSet("visitor-service-method",null);storeSet("visitor-pending-checkout",null);state.pendingCheckout=null;state.checkoutResult=null;await client.auth.signOut({scope:"local"});state.org=null;state.data=null;state.session=null;state.appReady=true;render()
}
const serviceIcons={
 smartcard:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><rect x="5" y="8" width="6" height="5" rx="1"/><path d="M5 16h6m4-7h4m-4 4h4M8 8v5m-3-2.5h6"/></svg>',
 camera:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h4l2-3h4l2 3h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg>',
 exit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6m6-12 4 4-4 4m4-4H9"/></svg>'
};
const serviceChoices=()=>`<div class="choices"><button class="choice choice-main" data-action="service-start" data-value="smartcard">${serviceIcons.smartcard}<strong>เสียบบัตรประชาชน</strong><small>ใส่บัตรในเครื่องอ่านชิป</small></button><button class="choice choice-alt" data-action="service-start" data-value="camera">${serviceIcons.camera}<strong>ถ่ายรูปบัตร</strong><small>ใช้บัตรที่มีชื่อและรูปใบหน้า</small></button></div>`;
const routeSteps=(recipient,print)=>["อ่านบัตร",recipient?"เลือกผู้รับพบ":"","บันทึก",print?"รับใบผ่าน":""].filter(Boolean).map((label,i)=>`${i?"<i></i>":""}<b>${i+1}</b><span>${label}</span>`).join("");
function servicePage(publicView=false){
 return `<main class="shell service-shell"><div class="welcome"><h1>ลงทะเบียนผู้มาติดต่อ</h1><p class="muted">เลือกวิธียืนยันตัวตนเพื่อลงทะเบียน</p>${serviceChoices()}<div class="route" aria-label="ขั้นตอนลงทะเบียน">${publicView?routeSteps(true,true):routeSteps(needRecipient(),autoPrint())}</div>${publicView?'<p class="small muted">เจ้าหน้าที่ลงชื่อเข้าใช้ด้วย Google เพื่อเปิดจุดบริการ</p>':`<div class="service-actions">${button("service-start","กรอกข้อความเอง","subtle","manual")}${button("tab","บันทึกออก","secondary","checkout")}</div><div class="devices">${badge("เชื่อมต่อหน่วยงานแล้ว","good")}</div>`}</div></main>`;
}
function googleLogin(){
 if(state.pendingCheckout)return header()+`<main class="shell"><section class="card login-card stack"><h1>บันทึกออก</h1><p>เข้าสู่ระบบด้วย Google ของเจ้าหน้าที่หน่วยงานเพื่อบันทึกออกจาก QR โดยอัตโนมัติ</p><button class="google" data-action="login">${googleIcon} เข้าสู่ระบบด้วย Google</button></section></main>`;
 if(state.pendingJoin)return header()+`<main class="shell"><section class="card login-card stack"><img class="login-mark" src="./assets/visitor-mark-r130.svg" alt="X-Stage VISITOR"><h1>เข้าร่วมหน่วยงาน</h1><p>เข้าสู่ระบบด้วยบัญชี Google เพื่อเข้าร่วมหน่วยงานจากลิงก์เชิญ</p><button class="google" data-action="login">${googleIcon} เข้าสู่ระบบด้วย Google</button></section></main>`;
 return header()+servicePage(true);
}
const navigationPaths={
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 user:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 home:'<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 21v-7h6v7"/>',
 overview:'<rect x="3" y="12" width="4" height="9" rx="1"/><rect x="10" y="7" width="4" height="14" rx="1"/><rect x="17" y="3" width="4" height="18" rx="1"/>',
 camera:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M8 5l2-2h4l2 2"/><circle cx="12" cy="12" r="3.5"/>',
 checkout:'<path d="M10 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5m5 5 4 4-4 4m-6-4h10"/>',
 history:'<path d="M3 12a9 9 0 1 1 2.6 6.4M3 4v8h8m1-5v5l3 2"/>',
 notify:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>',
 members:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/><circle cx="9" cy="7" r="4"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="m10 2-.5 2.3-2 .9-2-.9-2.1 2.1.9 2-.9 2L2 11v3l2.4.5.9 2-.9 2 2.1 2.1 2-.9 2 .9.5 2.4h3l.5-2.4 2-.9 2 .9 2.1-2.1-.9-2 .9-2L22 14v-3l-2.4-.6-.9-2 .9-2-2.1-2.1-2 .9-2-.9L14 2z" transform="translate(.5 0) scale(.96)"/>',
 org:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 21v-5h6v5M8 7h1m6 0h1M8 11h1m6 0h1"/>',
 logout:'<path d="M10 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5m5 5 4 4-4 4m-6-4h10"/>',
 chevron:'<path d="m9 18 6-6-6-6"/>',plus:'<path d="M12 5v14M5 12h14"/>'
};
function navigationIcon(id){return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${navigationPaths[id]||navigationPaths.home}</svg>`}
function header(){
 if(!state.session)return `<header class="top"><div class="top-inner public-header">${brand()}<button class="header-action" data-action="login">${googleIcon} เข้าสู่ระบบด้วย Google</button></div></header>`;
 const orgName=state.data?.org?.name||state.orgs.find(o=>o.id===state.org)?.name||"ยังไม่ได้เลือกหน่วยงาน";
 return `<header class="top"><div class="top-inner compact-header"><button class="header-icon menu-trigger" id="menu-trigger" type="button" data-action="panel-toggle" data-value="menu" aria-label="เปิดเมนู" aria-controls="menu-panel" aria-expanded="false" aria-haspopup="dialog">${navigationIcon("menu")}</button>${brand()}<div class="header-title" title="${V(orgName)}"><button type="button" class="org-name" ${state.data?'data-action="my-orgs"':"disabled"} aria-label="หน่วยงานของฉัน"><strong>${V(orgName)}</strong>${state.orgs.length>1?'<span aria-hidden="true"> ▾</span>':""}</button>${activeLink()?`<small id="reader-chip" role="status">${V(Reader.STATUS[state.reader.status]||"")}</small>`:""}</div><button class="header-icon profile-trigger" id="profile-trigger" type="button" data-action="panel-toggle" data-value="profile" aria-label="บัญชีผู้ใช้" aria-controls="profile-panel" aria-expanded="false" aria-haspopup="dialog">${navigationIcon("user")}</button></div></header>${headerPanels()}`;
}
function nav(){
 const tabs=!state.data?[["onboarding","สร้างหรือเข้าร่วมหน่วยงาน","org"]]:staff()?[["home","หน้าบริการ"],["overview","ภาพรวม"],["checkout","บันทึกออก"],["history","ประวัติ"],["notify","แจ้งเตือน"],["settings","ตั้งค่า"],...(admin()?[["members","สมาชิก"],["departments","ฝ่ายและผู้รับพบ","org"]]:[])]:[["home","ผู้มาติดต่อของฉัน"],["history","ประวัติ"],["notify","แจ้งเตือน"]];
 if(state.data)tabs.push(["orgs","หน่วยงานของฉัน","org"]);
 return `<nav class="drawer-nav" aria-label="เมนูหลัก">${tabs.map(([id,label,icon])=>{const active=state.tab===id||id==="home"&&state.tab==="checkin";return `<button type="button" data-action="tab" data-value="${id}" class="drawer-link ${active?"active":""}" ${active?'aria-current="page"':""}>${navigationIcon(icon||id)}<span>${label}</span>${navigationIcon("chevron")}</button>`}).join("")}</nav>`;
}
function headerPanels(){
 const activeOrg=state.orgs.find(o=>o.id===state.org);
 const orgs=state.orgs.map(o=>`<option value="${V(o.id)}" ${state.org===o.id?"selected":""}>${V(o.name)}</option>`).join("");
 const role=state.data?roleNames[state.data.role]:"ลงชื่อเข้าใช้ด้วย Google";
 const orgPicker=state.orgs.length?`<div class="drawer-org"><label for="org-switch">หน่วยงาน</label><select id="org-switch" aria-label="เลือกหน่วยงาน">${orgs}<option value="new">+ สร้างหรือเข้าร่วมหน่วยงาน</option></select></div>`:"";
 return `<button type="button" id="panel-shade" class="panel-shade" data-action="panel-close" aria-label="ปิดเมนู" tabindex="-1" hidden></button>
 <section id="menu-panel" class="app-panel menu-panel" role="dialog" aria-modal="true" aria-labelledby="menu-title" hidden><div class="panel-head"><div class="drawer-brand">${brand()}</div><button type="button" class="panel-close" data-action="panel-close" aria-label="ปิดเมนู">${navigationIcon("close")}</button></div><h2 id="menu-title" class="sr-only">เมนูหลัก</h2>${orgPicker}${nav()}</section>
 <section id="profile-panel" class="app-panel profile-panel" role="dialog" aria-modal="true" aria-labelledby="profile-title" hidden><div class="profile-head"><div class="profile-symbol">${navigationIcon("user")}</div><div class="profile-name"><h2 id="profile-title">${V(displayName())}</h2><p>${V(role)}</p>${activeOrg?`<p class="profile-org">${V(activeOrg.name)}</p>`:""}</div><button type="button" class="panel-close" data-action="panel-close" aria-label="ปิดบัญชีผู้ใช้">${navigationIcon("close")}</button></div><div class="profile-links"><button type="button" class="drawer-link" data-action="tab" data-value="${state.data?"account":"onboarding"}">${navigationIcon(state.data?"user":"org")}<span>${state.data?"บัญชีของฉัน":"สร้างหรือเข้าร่วมหน่วยงาน"}</span>${navigationIcon("chevron")}</button><button type="button" class="drawer-link logout-link" data-action="logout">${navigationIcon("logout")}<span>ออกจากระบบ</span></button></div></section>`;
}
function setPanel(next,restoreFocus=true){
 const previous=state.panel;
 if(next&&!state.session)return;
 const panel=next&&document.getElementById(next+"-panel");
 if(next&&!panel)return;
 state.panel=next||null;
 for(const name of ["menu","profile"]){const p=document.getElementById(name+"-panel"),trigger=document.getElementById(name+"-trigger");if(p)p.hidden=name!==next;if(trigger)trigger.setAttribute("aria-expanded",String(name===next))}
 const shade=document.getElementById("panel-shade");if(shade)shade.hidden=!next;
 document.body?.classList.toggle("app-panel-open",!!next);
 // Only the modal panel and backdrop can receive interaction while open.
 for(const el of Array.from(root.children||[])){if(el.id==="panel-shade"||el.id==="menu-panel"||el.id==="profile-panel"||el.id==="busy-layer")continue;el.inert=!!next}
 if(panel){
  if(next==="profile"){const trigger=document.getElementById("profile-trigger");const rect=trigger?.getBoundingClientRect?.();if(rect)panel.style.top=Math.round(rect.bottom+10)+"px"}
  panel.querySelector?.(".panel-close")?.focus?.({preventScroll:true});
 }else if(previous&&restoreFocus){document.getElementById(previous+"-trigger")?.focus?.({preventScroll:true})}
}
function panelKeydown(e){
 if(!state.panel)return;
 if(e.key==="Escape"){e.preventDefault();setPanel(null);return}
 if(e.key!=="Tab")return;
 const panel=document.getElementById(state.panel+"-panel");const items=Array.from(panel?.querySelectorAll?.('button:not([disabled]),select:not([disabled]),a[href],input:not([disabled]),[tabindex="0"]')||[]).filter(el=>!el.hidden);
 if(!items.length){e.preventDefault();return}
 const first=items[0],last=items[items.length-1],active=document.activeElement;
 if(e.shiftKey&&(active===first||!panel.contains(active))){e.preventDefault();last.focus()}
 else if(!e.shiftKey&&(active===last||!panel.contains(active))){e.preventDefault();first.focus()}
}
function heading(title,sub="",right=""){return `<div class="title-row"><div><div class="eyebrow">${V(state.data?.org?.name||"X-Stage VISITOR")}</div><h1>${V(title)}</h1>${sub?`<p class="muted">${V(sub)}</p>`:""}</div>${right}</div>`}
// One account can run several organisations: see each one's role and today's numbers, then switch.
function orgsView(){
 const rows=state.orgs.map(o=>{const s=state.orgStats?.[o.id],current=o.id===state.org;
  return `<div class="visit ${current?"highlight":""}"><div class="visit-title"><strong>${V(o.name)}</strong>${current?'<span class="badge good">ใช้อยู่</span>':""}</div><div class="visit-meta">${V(roleNames[o.role]||"สมาชิก")} · ${s===undefined?"กำลังโหลดข้อมูล…":s?`อยู่ในพื้นที่ ${V(s.active)} · วันนี้ ${V(s.today)}`:"โหลดข้อมูลไม่สำเร็จ"}</div><div class="button-row"><button type="button" class="${current?"subtle":"primary"}" data-action="pick-org" data-value="${V(o.id)}">${current?"เปิดหน้าบริการ":"เข้าใช้งาน"}</button></div></div>`}).join("");
 return `<main class="shell"><div class="title-row"><div><h1>หน่วยงานของฉัน</h1><p class="muted">${state.orgs.length} หน่วยงาน</p></div></div><section class="card stack"><div class="list">${rows}</div>${button("new-org","+ สร้างหรือเข้าร่วมหน่วยงาน","secondary full")}</section></main>`;
}
async function loadOrgStats(){
 const stats=state.orgStats={};
 await Promise.all(state.orgs.map(async o=>{try{stats[o.id]=(await rpc("dashboard",o.id)).stats||null}catch{stats[o.id]=null}if(state.orgStats===stats&&state.tab==="orgs")render()}));
}
function onboarding(){
 return `<main class="shell"><div class="title-row"><div><div class="eyebrow">X-STAGE VISITOR</div><h1>สร้างหรือเข้าร่วมหน่วยงาน</h1><p class="muted">สวัสดี ${V(displayName())} · ลงทะเบียนด้วย Google แล้ว</p></div></div><div class="grid equal"><section class="card"><div class="card-head"><div><h2>สร้างหน่วยงานใหม่</h2><p class="muted small">คุณจะเป็นเจ้าของและผู้ดูแลหน่วยงานโดยอัตโนมัติ</p></div></div><form class="form" id="create-org"><label>ชื่อหน่วยงาน<input name="name" required minlength="2" maxlength="120" placeholder="เช่น บริษัท ตัวอย่าง จำกัด"></label><label>ประเภทหน่วยงาน<select name="kind">${Object.entries(kindNames).map(([v,l])=>`<option value="${v}">${l}</option>`).join("")}</select></label><label>ชื่อผู้ดูแล<input name="display_name" maxlength="120" required value="${V(displayName())}"></label><button class="primary full">ลงทะเบียนหน่วยงาน</button></form></section><section class="card"><div class="card-head"><div><h2>เข้าร่วมหน่วยงาน</h2><p class="muted small">ใช้ลิงก์หรือรหัสเชิญที่ผู้ดูแลส่งให้</p></div></div><form class="form" id="join-org"><label>ลิงก์เชิญ<input name="invite" required placeholder="วางลิงก์เชิญจากผู้ดูแล" autocomplete="off"></label><label>ชื่อที่ใช้รับการติดต่อ<input name="display_name" required maxlength="120" value="${V(displayName())}"></label><button class="secondary full">เข้าร่วมหน่วยงาน</button></form>${state.orgs.length?`<div class="hr"></div>${button("back-org","กลับหน่วยงานเดิม","subtle full")}`:""}</section></div></main>`
}
function visitCard(v){
 const highlight=state.focusVisit===v.id?" highlight":"",mine=v.can_acknowledge??(v.recipient_id===state.session?.user?.id);
 return `<article class="visit${highlight}"><div class="visit-title"><h3>${V(v.visitor_name)}</h3>${badge(v.checked_out_at?"ออกแล้ว":v.acknowledged_at?"รับทราบแล้ว":"รอรับทราบ",v.checked_out_at?"":v.acknowledged_at?"good":"warn")}</div><p>${V(v.purpose)}</p>${v.address?`<div class="visit-meta">ที่อยู่: ${V(v.address)}</div>`:""}<div class="visit-meta">ใบผ่าน ${V(v.pass_no)} · พบ ${V(v.recipient_name)}${v.department_name&&v.department_name!==v.recipient_name?" · "+V(v.department_name):""} · ${fmt(v.checked_in_at)}${v.checked_out_at?" · ออก "+fmt(v.checked_out_at):""}</div>${staff()?`<div class="operator-meta small muted">ออกใบผ่าน: ${V(v.issued_by_name||"ไม่พบชื่อเจ้าหน้าที่เดิม")}${v.issued_by_legacy&&v.issued_by_name?" (ชื่อปัจจุบัน)":""}${v.checked_out_at?`<br>บันทึกออก: ${V(v.checked_out_by_name||"ไม่มีข้อมูลเจ้าหน้าที่เดิม")}`:""}</div><div class="button-row"><span class="small muted">Web</span>${statusBadge(v.web_status)}<span class="small muted">LINE</span>${statusBadge(v.line_status)}</div>`:""}<div class="button-row">${mine&&!v.acknowledged_at&&!v.checked_out_at?button("ack","รับทราบ","primary",v.id):""}${staff()?button("pass-view","ดูใบผ่าน","subtle",v.id)+button("print","พิมพ์ใบผ่าน","subtle",v.id):""}${staff()&&!v.checked_out_at?(v.recipient_name!=="ไม่ระบุ"?button("resend","แจ้งเตือนอีกครั้ง","subtle",v.id):"")+button("checkout-one","บันทึกออก","secondary",v.pass_no):""}</div></article>`
}
function home(){return staff()?servicePage(false):memberHome()}
// Any pass in the loaded history can be reopened on screen without printing.
function passView(v,face=""){return `<main class="shell flow-shell"><section class="card stack"><div class="flowtop"><h2>ใบผ่าน</h2>${button("pass-close","กลับ","subtle")}</div>${v.checked_out_at?`<p class="notice">บันทึกออกแล้ว ${fmt(v.checked_out_at)}</p>`:""}<div class="pass-view">${passMarkup(v,face)}</div>${button("print","พิมพ์ใบผ่าน","primary full",v.id)}</section></main>`}
function memberHome(){
 const d=state.data,active=(d.visits||[]).filter(v=>!v.checked_out_at);
 return `<main class="shell member-shell"><section class="card stack"><h2>การแจ้งเตือน</h2><div class="devices member-status">${badge(d.push_devices?`Web App เปิดรับ ${d.push_devices} อุปกรณ์`:"Web App ยังไม่เปิดรับ",d.push_devices?"good":"warn")}${badge(d.line_linked?"LINE เชื่อมแล้ว":d.line.configured?"LINE ยังไม่เชื่อม":"LINE ยังไม่ได้ตั้งค่า",d.line_linked?"info":"warn")}</div>${button("tab","ตั้งค่าการแจ้งเตือน","primary full","notify")}</section><div class="card-head member-heading"><h2>รายการติดต่อของฉัน · ยังไม่บันทึกออก ${active.length}</h2>${button("refresh","รีเฟรช","subtle")}</div><section class="card list">${active.length?active.map(visitCard).join(""):'<div class="empty">ยังไม่มีผู้มาติดต่อ</div>'}</section></main>`;
}
function overview(){
 const d=state.data,own=d.visits||[],active=own.filter(v=>!v.checked_out_at);const unseen=active.filter(v=>!v.acknowledged_at).length;
 return `<main class="shell ${staff()?"":"member-shell"}">${heading(staff()?"ภาพรวมผู้มาติดต่อ":"รายการติดต่อของฉัน",roleNames[d.role],staff()?button("tab","ลงทะเบียนผู้มาติดต่อ","primary","home"):button("tab","ตั้งค่าการแจ้งเตือน","primary","notify"))}<div class="metrics"><div class="metric"><span>วันนี้</span><strong>${d.stats.today}</strong></div><div class="metric"><span>ยังอยู่ในหน่วยงาน</span><strong>${d.stats.active}</strong></div><div class="metric"><span>รอรับทราบ (ล่าสุด)</span><strong>${unseen}</strong></div></div><div class="grid"><section class="card"><div class="card-head"><h2>รายการที่กำลังติดต่อ</h2>${button("refresh","รีเฟรช","subtle")}</div><div class="list">${active.length?active.slice(0,8).map(visitCard).join(""):'<div class="empty">ยังไม่มีผู้มาติดต่อ</div>'}</div></section><section class="card stack"><h2>การแจ้งเตือน</h2><div class="status-line"><span>Web App</span>${badge(d.push_devices?`เปิดรับ ${d.push_devices} อุปกรณ์`:"ยังไม่เปิดรับ",d.push_devices?"good":"warn")}</div><div class="status-line"><span>LINE OA</span>${badge(d.line_linked?"เชื่อมต่อแล้ว":d.line.configured?"ยังไม่เชื่อมบัญชี":"ยังไม่ได้ตั้งค่า",d.line_linked?"good":"warn")}</div>${button("tab","จัดการการแจ้งเตือน","secondary full","notify")}${admin()?'<div class="hr"></div><h3>เชิญสมาชิกเข้าหน่วยงาน</h3><p class="muted small">สร้างลิงก์หรือ QR ให้สมาชิกลงทะเบียนผ่าน Google แล้วรับแจ้งเตือนได้</p>'+button("tab","เชิญสมาชิก / QR","primary full","members"):""}</section></div></main>`;
}
// A chip-card entry keeps name, address and photo even where camera entries do not record names.
const namesOn=()=>recordName()||state.source==="SMARTCARD";
function chipFields(d){
 return state.source==="SMARTCARD"?`<label>ที่อยู่<textarea name="address" rows="3" maxlength="300" placeholder="ที่อยู่ตามบัตรประชาชน">${V(d.address||"")}</textarea></label>`:"";
}
// A photo of the person taken from the form is kept when a card is read afterwards.
const personFace=()=>state.face&&state.face===state.personPhoto?state.face:"";
async function takePersonPhoto(input){
 const file=input.files?.[0];if(!file)return;
 const url=URL.createObjectURL(file),img=new Image(),c=document.createElement("canvas"),id=state.draft;
 try{
  await new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src=url});
  const w=img.naturalWidth,h=img.naturalHeight,cw=Math.min(w,h*3/4),ch=cw*4/3;
  c.width=360;c.height=480;c.getContext("2d").drawImage(img,(w-cw)/2,(h-ch)/2,cw,ch,0,0,360,480);
  if(state.draft!==id||state.tab!=="checkin")return;
  currentDraft();state.face=state.personPhoto=c.toDataURL("image/jpeg",.85).split(",")[1];render();toast("ถ่ายรูปบุคคลแล้ว");
 }catch{toast("เปิดรูปไม่สำเร็จ กรุณาถ่ายใหม่")}finally{URL.revokeObjectURL(url);c.width=c.height=0;input.value=""}
}
function portraitPanel(){
 const photo=state.face,original=!!state.cardCapture;
 const status=personFace()?"รูปถ่ายบุคคล · พร้อมใช้บนใบผ่าน":photo?(state.cardAnalysis?.method==="structure"?"ครอปตามโครงสร้างรูปจากบัตร":"พร้อมใช้บนใบผ่าน"):(original?"ยังไม่พบกรอบรูปจากภาพเดิม":"แตะไอคอนกล้องเพื่อถ่ายบุคคลที่เข้าพบ");
 return `<div id="face-slot" class="portrait-panel"><div class="portrait-frame">${photo?`<img class="card-portrait" src="data:image/jpeg;base64,${V(photo)}" alt="รูปบัตรหรือบุคคลที่เข้าพบ">`:'<button type="button" class="portrait-shoot" data-action="person-photo" aria-label="ถ่ายรูปบุคคล"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg></button>'}</div><input type="file" id="person-photo-input" accept="image/*" capture="environment" hidden><div class="portrait-info"><strong>รูปบัตร / บุคคล</strong><p class="small muted">${status}</p><div class="portrait-actions">${button("portrait-card","ถ่ายบัตร","subtle")+button("person-photo","ถ่ายบุคคล","subtle")}${original?button("portrait-recrop",photo?"ครอปอีกครั้ง":"ค้นหารูปจากภาพเดิม","subtle"):""}${photo?button("portrait-rotate","หมุน 180°","subtle")+button("portrait-rotate90","หมุน 90°","subtle")+button("portrait-remove","ลบรูป","subtle"):""}</div></div></div>`;
}
function destinationFields(d){
 const all=state.data.departments||[],departments=all.filter(x=>x.active),members=state.data.members.filter(x=>x.active),contacts=(state.data.contacts||[]).filter(x=>x.active&&x.department_id===d.department_id);
 const department=departments.some(x=>x.id===d.department_id)?d.department_id:"";
 const contactOptions=contacts.map(c=>`<option value="contact:${V(c.id)}" ${(d.destination||d.recipient_id)==="contact:"+c.id?"selected":""}>${V(c.name)}</option>`).join("");
 return (departments.length?`<label>ฝ่ายที่ติดต่อ<select name="department_id"><option value="">ไม่ระบุฝ่าย / ติดต่อบุคคล</option>${departments.map(x=>`<option value="${V(x.id)}" ${x.id===department?"selected":""}>${V(x.name)}</option>`).join("")}</select></label>`:"")+
 `<label>เลือกผู้รับพบ<select name="recipient_id" ${department?"":"required"}><option value="">${department?"ติดต่อฝ่ายโดยตรง":"เลือกผู้รับพบ"}</option>${contactOptions}${members.map(m=>`<option value="${V(m.user_id)}" ${(d.destination||d.recipient_id)===m.user_id?"selected":""}>${V(m.display_name)}</option>`).join("")}</select></label>`;
}
// Says what actually leaves this device, following the organization's Drive settings.
function driveNote(){
 const d=driveConfig(),kept=d.connected?[d.store_face?"รูปหน้า":"",d.card_mode==="masked"?"รูปบัตรแบบถมดำ":"",d.text_mode==="full"&&d.ocr_enabled?"ข้อความ OCR ที่ตัดข้อมูลแล้ว":""].filter(Boolean):[];
 return kept.length?"หน่วยงานเก็บ"+kept.join(" · ")+" ลง Google Drive"+(d.card_mode==="masked"?" ระบบถมดำเลขประจำตัวที่อ่านพบ ภาพที่ไม่ชัดอาจไม่ถูกถมดำ":" ไม่เก็บภาพต้นฉบับหรือเลขประจำตัว"):"ใช้ภาพบัตรชั่วคราวบนอุปกรณ์ ไม่บันทึกภาพต้นฉบับหรือเลขประจำตัว";
}
function checkin(){
 const d=state.draft,recipients=state.data.members.filter(m=>m.active),method=state.entryMethod;
 const title=method==="smartcard"?"เสียบบัตรประชาชน":method==="camera"?"ถ่ายรูปบัตร":"กรอกข้อมูลผู้มาติดต่อ";
 return `<main class="shell flow-shell"><section class="card flow"><div class="flowtop"><h2>${title}</h2>${button("service-cancel","ยกเลิก","subtle")}</div><form class="form" id="checkin-form"><div class="method-bar">${button("manual","กรอกเอง",method==="manual"?"primary":"subtle")}${button("smartcard",method==="smartcard"?"อ่านบัตรอีกครั้ง":"เสียบบัตรประชาชน",method==="smartcard"?"primary":"subtle")}${button("camera","ถ่ายรูปบัตร",method==="camera"?"primary":"subtle")}</div><div id="camera-slot"></div><p class="small muted" id="ocr-status" role="status">${state.cardCapture&&state.cardAnalysis?.ocrStatus?V(state.cardAnalysis.ocrStatus):method==="smartcard"&&!d.visitor_name?"เสียบบัตรที่เครื่องอ่าน แล้วกดอ่านบัตรอีกครั้ง":driveNote()}</p>${cropPortrait()||state.face?portraitPanel():""}${namesOn()?`<label>ชื่อ สกุล<input type="text" name="visitor_name" required maxlength="120" value="${V(d.visitor_name||"")}" placeholder="ระบุชื่อ สกุล" autocomplete="off" spellcheck="false" autocorrect="off"></label>`:'<p class="notice">หน่วยงานตั้งค่าไม่บันทึกชื่อผู้มาติดต่อ</p>'}${state.cardCapture&&recordName()&&driveConfig().ocr_enabled!==false?button("ocr-retry","อ่านชื่ออีกครั้งจากภาพเดิม","subtle full"):""}${chipFields(d)}${fullText()?cardTextField(d):""}<label>เรื่องที่ติดต่อ (ถ้ามี)<input name="purpose" maxlength="200" value="${V(d.purpose||"")}" placeholder="ระบุเรื่องที่ติดต่อ"></label><label>ทะเบียนรถ (ถ้ามี)<input name="vehicle_plate" maxlength="40" value="${V(d.vehicle_plate||"")}"></label>${needRecipient()?destinationFields(d):""}<button class="primary full submit-pass" ${needRecipient()&&!recipients.length&&!(state.data.departments||[]).some(x=>x.active)?"disabled":""}>${autoPrint()?"บันทึกและพิมพ์ใบผ่าน":"บันทึกข้อมูล"}</button></form></section></main>`;
}
function parsePass(value){
 const raw=String(value||"").trim();if(/^[a-f0-9]{10}$/i.test(raw))return {pass:raw.toUpperCase(),org:state.org};
 try{const u=new URL(raw),base=new URL(CONFIG.appUrl),p=new URLSearchParams(u.hash.slice(1)),pass=p.get("checkout"),org=p.get("org");if(u.origin===base.origin&&u.pathname===base.pathname&&/^[A-F0-9]{10}$/.test(pass||"")&&org===state.org)return {pass,org}}catch{}
 return null;
}
function checkoutUrl(pass){const u=new URL(CONFIG.appUrl);u.hash=new URLSearchParams({checkout:pass,org:state.org}).toString();return u.href}
const checkoutScanIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8V4a1 1 0 0 1 1-1h4m8 0h4a1 1 0 0 1 1 1v4m0 8v4a1 1 0 0 1-1 1h-4m-8 0H4a1 1 0 0 1-1-1v-4"/><rect x="7" y="7" width="3" height="3"/><rect x="14" y="7" width="3" height="3"/><rect x="7" y="14" width="3" height="3"/><path d="M14 14h3v3m-3 0v-1"/></svg>';
const checkoutClockIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></svg>';
function checkoutDuration(v){
 const start=Date.parse(v?.checked_in_at),end=Date.parse(v?.checked_out_at);if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return "—";
 const minutes=Math.floor((end-start)/60000);if(minutes<1)return "น้อยกว่า 1 นาที";
 const days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60),rest=minutes%60;
 return [days?days+" วัน":"",hours?hours+" ชั่วโมง":"",rest?rest+" นาที":""].filter(Boolean).join(" ");
}
function checkoutReceipt(result){
 const v=result.visit||{},done=result.status==="CHECKED_OUT",duplicate=result.status==="ALREADY_CHECKED_OUT",success=done||duplicate;
 const title=done?"บันทึกออกเรียบร้อยแล้ว":duplicate?"บันทึกออกแล้วก่อนหน้านี้":result.status==="NOT_FOUND"?"ไม่พบใบผ่าน":result.status==="UNCONFIRMED"?"ยังยืนยันผลไม่ได้":"บันทึกออกไม่สำเร็จ";
 const description=duplicate?"ไม่ได้บันทึกซ้ำ เวลาและเจ้าหน้าที่เดิมยังคงอยู่":result.status==="NOT_FOUND"?"ไม่พบเลขใบผ่านในหน่วยงานนี้":result.status==="UNCONFIRMED"?"ตรวจสอบอินเทอร์เน็ตแล้วสแกนอีกครั้ง ระบบจะไม่บันทึกซ้ำ":result.message||"";
 const issued=v.issued_by_name?V(v.issued_by_name)+(v.issued_by_legacy?' <small>(ชื่อปัจจุบัน)</small>':""):"ไม่มีข้อมูลเจ้าหน้าที่เดิม";
 const exited=V(v.checked_out_by_name||"ไม่มีข้อมูลเจ้าหน้าที่เดิม");
 const row=(label,value)=>`<div class="checkout-detail"><dt>${label}</dt><dd>${value}</dd></div>`;
 return `<section class="card checkout-card checkout-receipt stack"><div class="checkout-result ${done?"ok":duplicate?"already":"failed"}" role="status"><div class="checkout-result-mark">${done?iconCheck:duplicate?checkoutClockIcon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/></svg>'}</div><h2>${title}</h2><p>ใบผ่าน <strong>${V(result.pass)}</strong></p>${description?`<p class="small">${V(description)}</p>`:""}</div>${success?`<div class="checkout-visitor"><h2>${V(v.visitor_name||"ไม่พบชื่อผู้มาติดต่อ")}</h2>${v.recipient_name?`<p class="muted">พบ ${V(v.recipient_name)}${v.department_name&&v.department_name!==v.recipient_name?" · "+V(v.department_name):""}</p>`:""}</div><dl class="checkout-details">${row("เวลาเข้า",V(fmt(v.checked_in_at)))}${row("เวลาออก",V(fmt(v.checked_out_at)))}${row("ระยะเวลาที่ติดต่อ",V(checkoutDuration(v)))}${row("เจ้าหน้าที่ออกใบผ่าน",issued)}${row("เจ้าหน้าที่บันทึกออก",exited)}</dl>`:""}<button type="button" class="primary full checkout-scan-btn" data-action="checkout-scan">${checkoutScanIcon}<span>${success?"สแกน QR รายการถัดไป":"สแกน QR อีกครั้ง"}</span></button>${button("checkout-reset","กรอกเลขใบผ่าน","secondary full")}${button("tab","กลับหน้าบริการ","subtle full","home")}</section>`;
}
function checkout(){
 return `<main class="shell flow-shell checkout-shell"><div class="checkout-heading"><h1>บันทึกออกจากหน่วยงาน</h1>${state.checkoutResult?"":'<p class="muted">สแกน QR หรือกรอกเลขใบผ่าน</p>'}</div>${state.checkoutResult?checkoutReceipt(state.checkoutResult):`<section class="card checkout-card stack"><button type="button" class="primary full checkout-scan-btn" data-action="checkout-scan">${checkoutScanIcon}<span>เปิดกล้องสแกน QR</span></button><div id="checkout-scanner-slot"></div><form class="form" id="checkout-form"><label>เลขใบผ่านหรือ QR<input name="pass_no" required maxlength="300" placeholder="สแกน QR หรือกรอกเลขใบผ่าน" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button class="secondary full">บันทึกออก</button></form>${button("tab","กลับหน้าบริการ","subtle full","home")}</section>`}</main>`;
}
async function completeCheckout(pass,org=state.org,renderNow=true){
 if(!staff()||!org||org!==state.org)return;
 const epoch=authEpoch;
 stopCheckoutScanner();
 let rr,receipt;
 try{
  rr=await rpc("checkout",org,{pass_no:pass});
  const status=rr?.status|| (rr?.ok?"CHECKED_OUT":"NOT_FOUND");
  receipt={pass,status,visit:rr?.visit||(rr?.visitor_name?{visitor_name:rr.visitor_name}:null)};
 }catch(e){
  receipt={pass,status:e?.code==="42501"?"FORBIDDEN":"UNCONFIRMED",message:msg(e)};
 }
 if(epoch!==authEpoch||state.org!==org||!staff())return;
 state.tab="checkout";state.checkoutResult=receipt;state.focusVisit=null;
 // If the receipt RPC succeeded, dashboard refresh failure must not turn it into a failed checkout.
 if(renderNow){render();window.scrollTo?.(0,0)}
 if(rr?.ok||rr?.status==="ALREADY_CHECKED_OUT")reloadData(false).catch(()=>{});
 if(epoch!==authEpoch||state.org!==org)return;
}
let qrDecoderPromise;
function loadCheckoutDecoder(){
 if(typeof window.jsQR==="function")return Promise.resolve(window.jsQR);
 if(!qrDecoderPromise)qrDecoderPromise=import("./assets/qr/jsqr-1.4.0.js").then(()=>{if(typeof window.jsQR!=="function")throw Error("QR decoder unavailable");return window.jsQR}).catch(e=>{qrDecoderPromise=null;throw e});
 return qrDecoderPromise;
}
function stopCheckoutScanner(){
 const scan=state.checkoutScanner;state.checkoutScanner=null;
 if(scan){cameraQueue.stop();clearTimeout(scan.timer);scan.stream?.getTracks().forEach(t=>t.stop());if(scan.video)scan.video.srcObject=null;if(scan.canvas){scan.canvas.width=0;scan.canvas.height=0}}
 document.getElementById("checkout-scanner-slot")?.replaceChildren();
}
async function openCheckoutScanner(){
 if(!staff()||state.tab!=="checkout")return;
 stopCamera();state.checkoutResult=null;render();
 const slot=document.getElementById("checkout-scanner-slot");if(!slot)return;
 const scan={org:state.org,epoch:authEpoch,video:null,canvas:null,stream:null,timer:null};
 state.checkoutScanner=scan;
 slot.innerHTML=`<div class="checkout-camera"><div class="checkout-video-frame"><video id="checkout-video" autoplay muted playsinline></video><div class="checkout-target" aria-hidden="true"></div></div><p id="checkout-active-camera" class="small muted" role="status">กำลังเลือกกล้อง…</p><p id="checkout-camera-status" class="small muted" role="status">กำลังเปิดกล้อง กรุณาอนุญาตการใช้งานกล้อง</p>${button("checkout-camera-close","ปิดกล้อง","subtle full")}</div>`;
 scan.video=document.getElementById("checkout-video");scan.canvas=document.createElement("canvas");
 const status=()=>document.getElementById("checkout-camera-status");
 const active=()=>state.checkoutScanner===scan&&state.org===scan.org&&authEpoch===scan.epoch&&state.tab==="checkout"&&staff();
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error("camera unavailable");
  // Trigger the OS camera request from the user's button press; the decoder loads locally.
  const result=await requestDeviceCamera("qr"),{stream}=result;
  if(!active()){stream.getTracks().forEach(t=>t.stop());return}
  scan.stream=stream;scan.video.srcObject=stream;await scan.video.play();if(!active())return;rememberCamera("qr",result);document.getElementById("checkout-active-camera").textContent=cameraStatus(result);refreshCameras().catch(()=>{});
  const decode=await loadCheckoutDecoder();
  if(!active())return;
  const context=scan.canvas.getContext("2d",{willReadFrequently:true});
  if(!context)throw Error("canvas unavailable");
  if(status())status().textContent="วาง QR บนใบผ่านให้ชัดในกรอบ ระบบจะบันทึกออกอัตโนมัติ";
  let frames=0,errors=0;
  const tick=()=>{
   if(!active())return;
   try{
    const w=scan.video.videoWidth,h=scan.video.videoHeight;
    if(w&&h&&scan.video.readyState>=2){
     const limit=++frames%5===0?1280:960,scale=Math.min(1,limit/Math.max(w,h));
     const cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale));
     if(scan.canvas.width!==cw||scan.canvas.height!==ch){scan.canvas.width=cw;scan.canvas.height=ch}
     context.drawImage(scan.video,0,0,cw,ch);
     const frame=context.getImageData(0,0,cw,ch),code=decode(frame.data,cw,ch,{inversionAttempts:"dontInvert"});
     if(code?.data){
      const parsed=parsePass(code.data);
      if(parsed){stopCheckoutScanner();work(()=>completeCheckout(parsed.pass,parsed.org));return}
      if(status())status().textContent="QR นี้ไม่ใช่ใบผ่านของหน่วยงานนี้ กรุณาสแกนใบผ่านที่ถูกต้อง";
     }
     errors=0;
    }
   }catch{if(++errors>=4){stopCheckoutScanner();toast("อ่าน QR ไม่สำเร็จ กรุณาลองใหม่หรือกรอกเลขใบผ่าน");return}}
   scan.timer=setTimeout(tick,160);
  };
  scan.timer=setTimeout(tick,100);
 }catch(e){if(active()){cameraQueue.stop();clearTimeout(scan.timer);scan.video.srcObject=null;document.getElementById("checkout-active-camera").textContent=cameraFailure(e);if(status())status().textContent="เปลี่ยนกล้องได้ที่เมนูตั้งค่า หรือกรอกเลขใบผ่านได้"}}
}
function historyView(){return `<main class="shell">${heading(staff()?"ประวัติผู้มาติดต่อ":"ประวัติผู้มาติดต่อของฉัน","รายการล่าสุดสูงสุด 200 รายการ",button("refresh","รีเฟรช","subtle"))}<section class="card"><label>ค้นหาชื่อ ผู้รับพบ ฝ่าย เจ้าหน้าที่ เรื่องที่ติดต่อ หรือเลขใบผ่าน<input id="history-filter" placeholder="ค้นหารายการ" value="${V(state.historyQuery||"")}"></label><div id="history-list" class="list" style="margin-top:16px">${historyRows()}</div></section></main>`}
function historyRows(){
 const q=String(state.historyQuery||"").toLowerCase();
 const rows=state.data.visits.filter(v=>[v.visitor_name,v.purpose,v.pass_no,v.recipient_name,v.department_name,v.issued_by_name,v.checked_out_by_name].some(x=>String(x||"").toLowerCase().includes(q)));
 const cards=admin()&&driveState()?.connected;
 return rows.length?rows.map(v=>cards?`<div class="history-item">${visitCard(v)}${button("card-view","ดูรูปบัตร","subtle full",v.id)}</div>`:visitCard(v)).join(""):`<div class="empty">${q?"ไม่พบรายการ":"ยังไม่มีรายการ"}</div>`;
}
function inviteHtml(){
 if(!state.invite)return "";
 const link=CONFIG.appUrl+"#join="+state.invite.token;
 return `<div class="qr"><div><h3>QR เชิญ${state.invite.role==="guard"?"เจ้าหน้าที่":"สมาชิก"}</h3><p class="small muted">${state.invite.max_uses==null?"ไม่จำกัดจำนวนผู้เข้าร่วม":"ใช้ได้ "+state.invite.max_uses+" ครั้ง"} · ถึง ${fmt(state.invite.expires_at)}</p></div>${makeQR(link)}<div class="link">${V(link)}</div><div class="button-row">${button("copy-invite","คัดลอกลิงก์","primary")}${button("share-invite","แชร์ลิงก์","secondary")}${button("save-qr","บันทึก QR","subtle")}</div></div>`;
}
function membersView(){
 const my=state.session.user.id,d=state.data;
 return `<main class="shell">${heading("สมาชิกหน่วยงาน","สร้างลิงก์เชิญ กำหนดสิทธิ์ และจัดการสมาชิก")}<div class="grid"><section class="card stack"><h2>สร้างลิงก์เชิญสมาชิก</h2><form id="invite-form" class="form"><label>สิทธิ์ของผู้เข้าร่วม<select name="role"><option value="member">สมาชิก — รับแจ้งเตือนและรับทราบ</option><option value="guard">เจ้าหน้าที่ — ลงทะเบียนผู้มาติดต่อ</option></select></label><p class="notice">ไม่จำกัดจำนวนผู้เข้าร่วม · กำหนดวันหมดอายุและยกเลิกได้</p><label>อายุลิงก์ (วัน)<input name="days" type="number" min="1" max="30" value="7" required></label><button class="primary full">สร้างลิงก์และ QR</button></form>${inviteHtml()}<h3>ลิงก์ที่เคยสร้าง</h3><div class="list">${state.invites.length?state.invites.map(i=>`<div class="list-row"><div><strong>${V(roleNames[i.role])}</strong><p class="small muted">เข้าร่วม ${i.uses}${i.max_uses==null?" คน":"/"+i.max_uses+" ครั้ง"} · ถึง ${fmt(i.expires_at)}</p></div><div>${i.revoked?badge("ยกเลิกแล้ว"):(i.max_uses!=null&&i.uses>=i.max_uses)||new Date(i.expires_at)<=new Date()?badge("หมดอายุ"):button("revoke","ยกเลิกลิงก์","danger",i.id)}</div></div>`).join(""):'<p class="small muted">ยังไม่มีลิงก์เชิญ</p>'}</div></section><section class="card stack"><div class="card-head"><h2>สมาชิก (${d.members.length})</h2>${button("refresh","รีเฟรช","subtle")}</div>${d.members.map(m=>`<div class="list-row"><div class="profile-row"><span class="profile-avatar">${V(m.display_name.slice(0,1))}</span><div><strong>${V(m.display_name)}</strong><div class="small muted">${V(roleNames[m.role])} · ${m.active?"ใช้งาน":"ระงับ"}</div></div></div>${m.user_id!==my&&m.role!=="owner"&&(d.role==="owner"||m.role!=="admin")?`<form class="member-form" data-member="${V(m.user_id)}"><select name="role" aria-label="สิทธิ์ของ ${V(m.display_name)}">${(d.role==="owner"?["admin","guard","member"]:["guard","member"]).map(r=>`<option value="${r}" ${r===m.role?"selected":""}>${roleNames[r]}</option>`).join("")}</select><label class="small" style="display:flex;align-items:center;gap:4px"><input type="checkbox" name="active" ${m.active?"checked":""}>ใช้งาน</label><button class="subtle">บันทึก</button></form>`:badge(roleNames[m.role],m.role==="owner"?"info":"")}</div>`).join("")}</section></div></main>`
}
const webhook=()=>CONFIG.url+"/functions/v1/visitor-line-webhook?org="+state.org;
// "ฝ่ายบุคคล, ฝ่ายวิชาการ" adds both; blanks, repeats and existing names are skipped.
function departmentNames(text,existing=[]){
 const key=n=>n.trim().replace(/\s+/g," ").toLowerCase(),seen=new Set(existing.map(key));
 return String(text||"").split(/[,，]/).map(n=>n.trim().replace(/\s+/g," ")).filter(n=>n&&!seen.has(key(n))&&seen.add(key(n)));
}
async function addDepartments(text){
 const names=departmentNames(text,(state.data.departments||[]).map(x=>x.name));
 if(!names.length){toast("ไม่มีฝ่ายใหม่ให้เพิ่ม");return}
 if(names.some(n=>n.length>120)){toast("ชื่อแต่ละฝ่ายยาวได้ไม่เกิน 120 ตัวอักษร");return}
 let done=0;
 try{for(const name of names){await rpc("department_save",state.org,{id:null,name,active:true});done++}}
 catch(e){
  await reloadData();
  const input=root.querySelector('form[data-department=""] input[name="name"]');if(input)input.value=names.slice(done).join(", ");
  toast("เพิ่มแล้ว "+done+" ฝ่าย · "+msg(e));return;
 }
 await reloadData();toast("เพิ่มแล้ว "+done+" ฝ่าย");
}
function departmentsView(){
 const ds=state.data.departments||[],cs=state.data.contacts||[],ms=state.data.members.filter(m=>m.active);
 const memberOptions=(id)=>`<option value="">ไม่เชื่อมบัญชี (แจ้งเตือนผู้ติดตามฝ่าย)</option>${ms.map(m=>`<option value="${V(m.user_id)}" ${m.user_id===id?"selected":""}>${V(m.display_name)}</option>`).join("")}`;
 const deptOptions=(id)=>ds.map(d=>`<option value="${V(d.id)}" ${d.id===id?"selected":""}>${V(d.name)}${d.active?"":" (ปิด)"}</option>`).join("");
 const deptForm=(d={})=>`<form class="form" data-department="${V(d.id||"")}"><label>ชื่อฝ่าย<input name="name" required maxlength="${d.id?120:2000}" value="${V(d.name||"")}" placeholder="${d.id?"เช่น ฝ่ายบุคคล":"เช่น ฝ่ายบุคคล, ฝ่ายวิชาการ"}"></label>${d.id?"":'<p class="small muted">เพิ่มหลายฝ่ายพร้อมกันได้ คั่นด้วยเครื่องหมาย ,</p>'}${d.id?`<label class="small checkline"><input name="active" type="checkbox" ${d.active?"checked":""}>เปิดใช้งาน</label>`:""}<button class="${d.id?"subtle":"primary"} full">${d.id?"บันทึกฝ่าย":"เพิ่มฝ่าย"}</button>${d.id?`<button type="button" class="danger full" data-action="department-delete" data-value="${V(d.id)}">ลบฝ่าย</button>`:""}</form>`;
 const contactForm=(c={})=>`<form class="form" data-contact="${V(c.id||"")}"><label>ชื่อผู้รับพบ<input name="name" required maxlength="120" value="${V(c.name||"")}" placeholder="ชื่อ สกุล"></label><label>ฝ่าย<select name="department_id" required>${deptOptions(c.department_id)}</select></label><label>เชื่อมสมาชิก (ถ้ามี)<select name="user_id">${memberOptions(c.user_id)}</select></label>${c.id?`<label class="small checkline"><input name="active" type="checkbox" ${c.active?"checked":""}>เปิดใช้งาน</label>`:""}<button class="${c.id?"subtle":"primary"} full">${c.id?"บันทึกชื่อ":"เพิ่มชื่อผู้รับพบ"}</button></form>`;
 return `<main class="shell">${heading("ฝ่ายและผู้รับพบ","กำหนดจุดรับการติดต่อและรายชื่อบุคคลในหน่วยงาน")}<div class="grid equal"><section class="card stack"><h2>จัดการฝ่าย</h2>${deptForm()}${ds.map(d=>`<div class="hr"></div>${deptForm(d)}`).join("")}</section><section class="card stack"><h2>รายชื่อผู้รับพบ</h2>${ds.length?contactForm():"<p class='muted'>เพิ่มฝ่ายก่อนเพิ่มรายชื่อบุคคล</p>"}${cs.map(c=>`<div class="hr"></div>${contactForm(c)}`).join("")}</section></div></main>`;
}
function followPanel(){
 const ds=(state.data.departments||[]).filter(d=>d.active),selected=state.data.followed_departments||[];
 return `<section class="card stack"><h2>ฝ่ายที่ต้องการรับแจ้งเตือน</h2><p class="small muted">เลือกได้หลายฝ่าย รับแจ้งเตือนสำหรับรายการใหม่ของฝ่ายที่เลือก และรายการที่ระบุชื่อคุณโดยตรง</p>${ds.length?`<form class="form" id="follow-form">${ds.map(d=>`<label class="checkline"><input type="checkbox" name="departments" value="${V(d.id)}" ${selected.includes(d.id)?"checked":""}>${V(d.name)}</label>`).join("")}<button class="primary full">บันทึกฝ่ายที่ติดตาม</button></form>`:"<p class='muted'>ยังไม่มีฝ่ายที่เปิดใช้งาน</p>"}</section>`;
}
// One settings page. Organization choices share a single form and save button; device choices apply at once.
const switchRow=(name,on,title,detail="")=>`<label class="switch-row"><span><strong>${title}</strong>${detail?`<small class="muted">${detail}</small>`:""}</span><input type="checkbox" role="switch" name="${name}" ${on?"checked":""}><em aria-hidden="true"></em></label>`;
function settingsSection(id,title,body){
 const open=(state.openSections||(state.openSections={register:true}))[id];
 return `<details class="card settings-section" data-section="${id}" ${open?"open":""}><summary>${title}</summary><div class="stack">${body}</div></details>`;
}
const driveState=()=>state.drive?.org===state.org?state.drive:null;
const optionList=(current,list)=>list.map(([v,l,off])=>`<option value="${v}" ${String(v)===String(current)?"selected":""} ${off?"disabled":""}>${l}</option>`).join("");
function faceChoice(crop,store){return crop?store?"drive":"show":store?"chip":"off"}
function modeOf(record,face,card,ocr){
 if(!record&&face==="off"&&card==="masked")return "card";
 if(record&&ocr&&card==="none"&&(face==="drive"||face==="show"))return "normal";
 return "custom";
}
function registerFields(){
 const d=driveState(),face=faceChoice(cropPortrait(),!!d?.store_face),mode=d?modeOf(recordName(),face,d.card_mode,d.ocr_enabled):"custom";
 return `<label>รูปแบบ<select name="mode" ${d?"":"disabled"}>${optionList(mode,[["normal","ปกติ"],["card",d?.connected?"เก็บรูปบัตรอย่างเดียว":"เก็บรูปบัตรอย่างเดียว (ต้องเชื่อม Drive ก่อน)",!d?.connected&&mode!=="card"],["custom","กำหนดเอง"]])}</select></label><p class="small muted" data-show="card">ไม่บันทึกชื่อและไม่เก็บรูปหน้า เก็บเฉพาะรูปบัตรแบบถมดำ (ชื่อและใบหน้าบนบัตรยังเห็นได้) หาเลข 13 หลักไม่พบก็อัปโหลด (ภาพที่ไม่ชัดอาจไม่ถูกถมดำ) เว้นแต่อ่านเจอว่าเป็นบัตรประชาชน/ใบขับขี่ และต้องถ่ายด้วยกล้อง</p>${switchRow("record_name",recordName(),"บันทึกชื่อผู้มาติดต่อ")}${d?`<div data-show="name">${switchRow("ocr_enabled",d.ocr_enabled,"เปิด OCR","อ่านจากภาพบัตรอัตโนมัติ")}</div><div data-show="ocr"><label>เมื่อเปิด OCR<select name="text_mode">${optionList(d.text_mode,[["name","บันทึกชื่อ (แนะนำ)"],["full","บันทึกชื่อและข้อความทั้งหมด"]])}</select></label><p class="small muted">ข้อความทั้งหมดเก็บเป็นไฟล์ใน Google Drive โดยตัดเลขบัตร ศาสนา และที่อยู่ เท่าที่ OCR อ่านพบ${d.connected?"":" · มีผลเมื่อเชื่อม Drive แล้ว"}</p></div>`:""}${switchRow("require_recipient",needRecipient(),"เลือกผู้รับพบ","ระบุฝ่ายหรือบุคคลที่ต้องการติดต่อ")}${switchRow("auto_print",autoPrint(),"พิมพ์ใบผ่าน","พิมพ์อัตโนมัติหลังบันทึกสำเร็จ")}<p class="small muted">คอมพิวเตอร์: ถ้าไม่ต้องการหน้าต่างยืนยันการพิมพ์ ให้ปิด Chrome/Edge ของโปรแกรมนี้ แล้วเปิดด้วยไฟล์ <a href="./downloads/VISITOR-print-now.bat" download>เปิดโหมดพิมพ์ทันที (Windows)</a> ซึ่งพิมพ์ออกเครื่องพิมพ์หลักของเครื่อง · มือถือและแท็บเล็ตยังต้องกดยืนยัน</p><strong>ขั้นตอนบนหน้าหลัก</strong><div class="route" id="flow-preview" aria-live="polite">${routeSteps(needRecipient(),autoPrint())}</div>`;
}
function storageFields(){
 const d=driveState(),crop=cropPortrait();
 if(!d){const face=crop?"show":"off";return `<label>รูปหน้า<select name="face">${optionList(face,[["off","ไม่ใช้"],["show","แสดงตอนลงทะเบียน"]])}</select></label>${state.driveError===state.org?`<p class="notice warn">โหลดการตั้งค่า Google Drive ไม่ได้</p>${button("drive-reload","ลองอีกครั้ง","subtle full")}`:'<p class="small muted">กำลังโหลดการตั้งค่า Google Drive…</p>'}`}
 const face=faceChoice(crop,d.store_face);
 const link=d.connected?`<p class="notice">เชื่อม Google Drive แล้ว: ${V(d.email||"")}<br>โฟลเดอร์: X-Stage VISITOR</p>${button("drive-disconnect","ยกเลิกการเชื่อม","subtle full")}`:button("drive-connect","เชื่อม Google Drive","secondary full")+(d.configured?'<p class="small muted">ยังไม่เชื่อม จึงยังไม่มีการเก็บรูป</p>':`<p class="notice warn">ผู้ดูแลระบบยังไม่ได้ใส่ OAuth Client บนเซิร์ฟเวอร์ ปุ่มจะใช้ได้หลังใส่ XSTAGE_WEB_OAUTH_CLIENT_ID และ XSTAGE_WEB_OAUTH_CLIENT_SECRET</p><p class="small muted">Redirect URI: ${V(d.callback||"")}</p>`);
 return `${link}<label>รูปหน้า<select name="face">${optionList(face,[["off","ไม่ใช้"],["show","แสดงตอนลงทะเบียน"],["drive","แสดง และเก็บลง Drive"],...(face==="chip"?[["chip","เก็บเฉพาะรูปจากชิปบัตรลง Drive"]]:[])])}</select></label><label>รูปบัตร<select name="card_mode">${optionList(d.card_mode,[["none","ไม่เก็บ (แนะนำ)"],["masked","เก็บแบบถมดำลง Drive"]])}</select></label><p class="small muted">การถมดำปิดเลขบัตร ศาสนา และที่อยู่ เท่าที่ OCR อ่านพบ</p><details class="advanced"><summary>ตัวเลือกขั้นสูง</summary><div class="stack"><label>ลบไฟล์ใน Drive หลัง<select name="retention_days">${optionList(d.retention_days,[[30,"30 วัน"],[90,"90 วัน"],[365,"1 ปี"]])}</select></label></div></details>`;
}
function orgFields(){
 const o=state.data.org;
 return `<label>ชื่อหน่วยงาน<input name="name" required minlength="2" maxlength="120" value="${V(o.name)}"></label><label>ช่องทางแจ้งเตือน<select name="notify_mode">${optionList(o.notify_mode,[["BOTH","Web App และ LINE OA"],["WEB","Web App เท่านั้น"],["LINE","LINE OA เท่านั้น"],["FALLBACK","Web App ก่อน หากไม่สำเร็จใช้ LINE OA"]])}</select></label><p class="small muted">ข้อความแจ้งเตือนไม่แสดงชื่อหรือข้อมูลบัตร ผู้รับพบเปิดแอปเพื่อดูรายละเอียด</p>`;
}
function lineFields(){
 const d=state.data;
 return `${badge(d.line.configured?"ตั้งค่าแล้ว":"ยังไม่ได้ตั้งค่า",d.line.configured?"good":"warn")}${d.line.configured?`<p><strong>${V(d.line.bot_name)}</strong> · ${V(d.line.basic_id)}</p>`:""}<p class="small muted">ใช้ OA ของหน่วยงานคุณเอง เปิด Messaging API ใน LINE Developers แล้วนำ Channel access token กับ Channel secret มากรอก</p><form class="form" id="line-settings"><label>Channel access token<input type="password" name="token" autocomplete="off" required minlength="20" maxlength="3000"></label><label>Channel secret<input type="password" name="secret" autocomplete="off" required minlength="16" maxlength="300"></label><button class="secondary full">ตรวจสอบและบันทึก LINE OA</button></form><p class="small muted">นำ Webhook URL นี้ไปใส่ใน LINE Developers เปิด Use webhook แล้วกด Verify</p><div class="link-box">${V(webhook())}</div>${button("copy-webhook","คัดลอก Webhook URL","subtle full")}<a href="https://developers.line.biz/console/" target="_blank" rel="noopener noreferrer">เปิด LINE Developers ↗</a>`;
}
const deviceSection=()=>settingsSection("device","เครื่องนี้ · กล้องและเครื่องอ่านบัตร",`<p class="small muted">มีผลเฉพาะอุปกรณ์นี้ เปลี่ยนแล้วบันทึกทันที</p><label class="small checkline"><input type="checkbox" id="sound-enabled" ${readerPref("sound")?"checked":""}> ส่งเสียงเมื่อบันทึก</label>${cameraSettingsView()}<section class="stack"><h2>เครื่องอ่านบัตร</h2>${readerPanel()}</section>`);
function settingsView(){
 if(!admin()){(state.openSections||(state.openSections={register:true})).device??=true;return `<main class="shell flow-shell">${heading("ตั้งค่า","การตั้งค่าของอุปกรณ์นี้")}${deviceSection()}</main>`}
 return `<main class="shell flow-shell">${heading("ตั้งค่า","หน่วยงานและอุปกรณ์")}<form class="stack" id="unified-settings" data-org="${V(state.org)}">${settingsSection("register","การลงทะเบียน",registerFields())}${settingsSection("storage","รูปและการเก็บข้อมูล",storageFields())}${settingsSection("org","หน่วยงานและการแจ้งเตือน",orgFields())}<div class="save-bar"><button class="primary full">บันทึกการตั้งค่า</button></div></form>${settingsSection("line","LINE Official Account",lineFields())}${deviceSection()}</main>`;
}
// Keeps the preset, the hidden rows and the step preview in line with the fields.
function syncSettings(form,changed){
 const e=form.elements;
 if(changed==="mode"&&e.mode.value!=="custom"){
  const card=e.mode.value==="card";e.record_name.checked=!card;e.ocr_enabled.checked=!card;e.card_mode.value=card?"masked":"none";
  if(card){e.face.value="off";e.text_mode.value="name"}else if(e.face.value!=="drive")e.face.value="show";
 }else if(e.mode&&!e.mode.disabled&&e.ocr_enabled&&e.card_mode)e.mode.value=modeOf(e.record_name.checked,e.face.value,e.card_mode.value,e.ocr_enabled.checked);
 for(const n of form.querySelectorAll("[data-show]"))n.hidden=n.dataset.show==="card"?e.mode.value!=="card":n.dataset.show==="ocr"?!(e.record_name.checked&&e.ocr_enabled.checked):!e.record_name.checked;
 document.getElementById("flow-preview").innerHTML=routeSteps(e.require_recipient.checked,e.auto_print.checked);
}
// A repaint (camera, reader or background refresh) must not throw away unsaved choices.
function unsavedSettings(){
 const f=document.getElementById("unified-settings");if(!f?.dataset?.changed||f.dataset.org!==state.org)return null;
 return [...f.elements].filter(x=>x.name).map(x=>[x.name,x.type==="checkbox"?x.checked:x.value]);
}
function restoreSettings(values){
 const f=document.getElementById("unified-settings");if(!f?.elements)return;
 for(const [name,value] of values||[]){const x=f.elements[name];if(x)x.type==="checkbox"?x.checked=value:x.value=value}
 if(values)f.dataset.changed="1";
 syncSettings(f);
}
async function saveSettings(f){
 const e=f.elements,d=driveState(),face=e.face.value,on=n=>String(n.checked);
 await rpc("service_update",state.org,{auto_print:on(e.auto_print),require_recipient:on(e.require_recipient),record_name:on(e.record_name),crop_portrait:String(face==="show"||face==="drive")});
 if(d&&e.card_mode)await driveCall("save_settings",{ocr_enabled:e.ocr_enabled.checked,store_face:face==="drive"||face==="chip",card_mode:e.card_mode.value,text_mode:e.text_mode.value,retention_days:Number(e.retention_days.value)});
 if(e.name.value!==state.data.org.name||e.notify_mode.value!==state.data.org.notify_mode)await rpc("org_update",state.org,{name:e.name.value,notify_mode:e.notify_mode.value});
 delete f.dataset.changed;const now=document.getElementById("unified-settings");if(now?.dataset)delete now.dataset.changed;state.dirty=false;if(d){state.drive=null;await loadDrive()}await reloadData();toast("บันทึกการตั้งค่าแล้ว");
}
function notifications(){
 const d=state.data,ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1,standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
 return `<main class="shell ${staff()?"":"member-shell"}">${heading("รับการแจ้งเตือน","เลือกฝ่ายและช่องทางที่ต้องการใช้งาน")}${followPanel()}<div class="grid equal"><section class="card stack"><div class="card-head"><h2>Web App</h2>${badge(d.push_devices?`เปิดรับ ${d.push_devices} อุปกรณ์`:"ยังไม่เปิดรับ",d.push_devices?"good":"warn")}</div><p class="muted">รับการแจ้งเตือนเมื่อมีผู้มาติดต่อ แม้ไม่ได้เปิดหน้าจอแอป หากอุปกรณ์รองรับและอนุญาตแจ้งเตือน</p>${ios&&!standalone?'<div class="notice warn">iPhone / iPad: เปิดผ่าน Safari แตะปุ่มแชร์ แล้วเลือก “เพิ่มไปยังหน้าจอโฮม” จากนั้นเปิดแอปจากไอคอนเพื่อเปิดรับแจ้งเตือน</div>':""}${state.installPrompt?button("install","ติดตั้งเว็บแอป","secondary full"):""}${button("push-enable","เปิดรับแจ้งเตือนอุปกรณ์นี้","primary full")}${button("push-test","ทดสอบการแจ้งเตือน","subtle full")}${button("push-disable","ปิดรับแจ้งเตือนอุปกรณ์นี้","subtle full")}<p class="small muted">การอนุญาตแจ้งเตือนเป็นการตั้งค่าของเบราว์เซอร์หรือ iOS/Android จึงต้องอนุญาตบนอุปกรณ์ของคุณ</p></section><section class="card stack"><div class="card-head"><h2>LINE OA</h2>${badge(d.line_linked?"เชื่อมต่อแล้ว":d.line.configured?"ยังไม่เชื่อมบัญชี":"ยังไม่ได้ตั้งค่า",d.line_linked?"good":"warn")}</div>${d.line.configured?`<p>เพิ่มเพื่อน LINE OA ของหน่วยงาน <strong>${V(d.line.bot_name)}</strong> แล้วส่งรหัสเชื่อมบัญชี</p><a class="secondary" href="https://line.me/R/ti/p/${encodeURIComponent(d.line.basic_id)}" target="_blank" rel="noopener noreferrer">เปิด LINE OA ${V(d.line.basic_id)}</a>${button("line-code",d.line_linked?"สร้างรหัสเชื่อมใหม่":"สร้างรหัสเชื่อม LINE","primary full")}${state.lineCode?`<div class="notice"><div class="code">LINK ${V(state.lineCode.code)}</div><p class="small">ส่งข้อความนี้ในแชท LINE OA ภายใน 15 นาที</p>${button("copy-line","คัดลอกข้อความ","secondary full")}</div>`:""}${button("refresh","ตรวจสถานะการเชื่อมต่อ","subtle full")}${d.line_linked?button("line-unlink","ยกเลิกการเชื่อม LINE","danger full"):""}`:'<p class="notice warn">ผู้ดูแลหน่วยงานยังไม่ได้ตั้งค่า LINE OA โปรดใช้ Web App หรือแจ้งผู้ดูแล</p>'}</section></div></main>`
}
// The departments that list this member as a person visitors can ask for.
async function myDepartments(ids=null){
 const {data,error}=await client.rpc("visitor_my_departments",{p_org:state.org,p_ids:ids});if(error)throw error;return data.ids||[];
}
function myDepartmentsCard(){
 const key=state.org+":"+state.session.user.id;
 if(state.mine?.key!==key){const mine=state.mine={key,ids:null};myDepartments().then(ids=>{mine.ids=ids;if(state.mine===mine&&state.tab==="account")render()}).catch(e=>toast(msg(e)))}
 const list=(state.data.departments||[]).filter(x=>x.active),ids=state.mine.ids;
 return `<section class="card stack" style="max-width:620px;margin-top:16px"><h2>ฝ่ายของฉัน</h2><p class="small muted">ฝ่ายที่เลือกจะมีชื่อคุณเป็นผู้รับพบ</p>${ids===null?'<p class="small muted">กำลังโหลด…</p>':`<form class="form" id="my-departments">${list.map(x=>`<label class="small checkline"><input type="checkbox" name="mine" value="${V(x.id)}" ${ids.includes(x.id)?"checked":""}>${V(x.name)}</label>`).join("")||'<p class="small muted">ยังไม่มีฝ่ายในระบบ</p>'}${admin()?'<label>เพิ่มฝ่ายใหม่ (คั่นด้วย ,)<input name="new_departments" maxlength="2000" placeholder="เช่น ฝ่ายวิชาการ, ฝ่ายบุคคล"></label>':""}<button class="primary full">บันทึกฝ่ายของฉัน</button></form>`}</section>`;
}
async function saveMyDepartments(form){
 const data=new FormData(form),ids=new Set(data.getAll("mine"));
 // New names are created first (owner/admin only); a name that already exists is just selected.
 const typed=departmentNames(data.get("new_departments"));
 if(typed.some(n=>n.length>120)){toast("ชื่อแต่ละฝ่ายยาวได้ไม่เกิน 120 ตัวอักษร");return}
 for(const name of typed){
  const found=(state.data.departments||[]).find(x=>x.name.trim().toLowerCase()===name.toLowerCase());
  if(found&&!found.active){toast("ฝ่าย “"+found.name+"” ปิดใช้งานอยู่ เปิดใช้งานก่อน");return}
  ids.add(found?found.id:(await rpc("department_save",state.org,{id:null,name,active:true})).id);
 }
 const saved=await myDepartments([...ids]);await reloadData(false);state.mine={key:state.org+":"+state.session.user.id,ids:saved};render();toast("บันทึกฝ่ายของฉันแล้ว");
}
function account(){const me=state.data.members.find(m=>m.user_id===state.session.user.id);return `<main class="shell">${heading("บัญชีของฉัน",roleNames[state.data.role])}<section class="card stack" style="max-width:620px"><div class="profile-row"><span class="profile-avatar">${V(displayName().slice(0,1))}</span><div><strong>${V(displayName())}</strong><div class="small muted">${V(state.session.user.email||"")}</div></div></div><form class="form" id="profile-form"><label>ชื่อที่แสดงในหน่วยงาน<input name="display_name" required maxlength="120" value="${V(me?.display_name||displayName())}"></label><button class="primary full">บันทึกชื่อ</button></form>${button("new-org","สร้างหรือเข้าร่วมหน่วยงานอื่น","secondary full")}${button("logout","ออกจากระบบเฉพาะ VISITOR","subtle full")}</section>${myDepartmentsCard()}</main>`}
function render(){
 if(!state.appReady)return;
 syncReader();
 if(state.checkoutScanner)stopCheckoutScanner();
 if(state.cardCameraSession||state.cameraPreview)stopCamera();
 if(state.panel)setPanel(null,false);
 if(!state.session){root.innerHTML=googleLogin()+'<div id="busy-layer" class="busy"></div>';if(state.working)document.getElementById("busy-layer")?.classList.add("show");return}
 if(!state.org||state.tab==="onboarding"){root.innerHTML=header()+onboarding()+'<div id="busy-layer" class="busy"></div>';if(state.working)document.getElementById("busy-layer")?.classList.add("show");return}
 if(!state.data){root.innerHTML=header()+'<main class="loading"><p role="status">กำลังโหลดหน่วยงาน…</p></main>';return}
 let body;
 switch(state.tab){case"overview":body=staff()?overview():home();break;case"checkin":body=staff()?checkin():home();break;case"checkout":body=staff()?checkout():home();break;case"history":body=historyView();break;case"members":body=admin()?membersView():home();break;case"departments":body=admin()?departmentsView():home();break;case"settings":body=staff()?settingsView():home();break;case"notify":body=notifications();break;case"account":body=account();break;case"orgs":body=orgsView();break;default:body=home()}
 const viewing=state.viewPass&&staff()?(state.data.visits||[]).find(x=>x.id===state.viewPass):null;
 const unsaved=state.tab==="settings"?unsavedSettings():null;
 root.innerHTML=header()+(viewing?passView(viewing,state.viewFace):body)+'<div id="busy-layer" class="busy"></div>';
 if(state.tab==="settings"&&!viewing&&admin()){restoreSettings(unsaved);if(unsaved)state.dirty=true}
 if(state.working)document.getElementById("busy-layer")?.classList.add("show");
}
function makeQR(value){try{if(typeof window.qrcode!=="function")return '<p class="muted small">ไม่สามารถโหลดตัวสร้าง QR ได้ แต่ยังคัดลอกลิงก์หรือเลขใบผ่านได้</p>';const q=window.qrcode(0,"M");q.addData(value);q.make();return q.createSvgTag({cellSize:4,margin:4,scalable:true})}catch{return '<p class="muted small">ไม่สามารถสร้าง QR ได้</p>'}}
async function copy(text){if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(text);toast("คัดลอกแล้ว");return}catch{}}const t=document.createElement("textarea");t.value=text;t.style.position="fixed";t.style.opacity="0";document.body.append(t);t.select();let ok=false;try{ok=document.execCommand("copy")}catch{}t.remove();toast(ok?"คัดลอกแล้ว":"ไม่สามารถคัดลอกอัตโนมัติได้")}
function saveQr(){if(!window.qrcode||!state.invite){toast("ยังไม่มี QR");return}const q=window.qrcode(0,"M");q.addData(CONFIG.appUrl+"#join="+state.invite.token);q.make();const a=document.createElement("a");a.href=q.createDataURL(8,4);a.download="X-Stage-VISITOR-invite.gif";a.click()}
function currentDraft(){const f=document.getElementById("checkin-form");if(f)state.draft={...state.draft,...Object.fromEntries(new FormData(f))};return state.draft}
function setDraft(name,face,source){currentDraft();state.draft.visitor_name=name||"";state.face=face||"";state.source=source;render()}
function clearCardCapture(){Card.release(state.cardCapture);state.cardCapture=null;state.cardAnalysis=null;state.cardRead=null;delete state.draft.card_text}
function stopCardAuto(){
 const c=state.cardCameraSession;if(!c)return;
 clearTimeout(c.timer);c.timer=null;c.gate?.reset();if(c.canvas){c.canvas.width=0;c.canvas.height=0;c.canvas=null}
}
function stopCamera(){
 cameraQueue.stop();stopCameraPreview();stopCheckoutScanner();stopCardAuto();if(state.cardCameraSession?.video)state.cardCameraSession.video.srcObject=null;state.cardCameraSession=null;
 state.ocrPreparation?.dispose();state.portraitPreparation?.dispose();state.ocrPreparation=null;state.portraitPreparation=null;state.cameraObserver?.disconnect();state.cameraObserver=null;
 if(state.camera){state.camera.getTracks().forEach(t=>t.stop());state.camera=null}document.getElementById("camera-slot")?.replaceChildren()
}
function startCardAuto(session){
 stopCardAuto();if(state.cameraPrefs.mode!=="auto"||state.cardCameraSession!==session||!session.video)return;
 session.gate=Camera.createAutoGate({holdMs:150,softHoldMs:450,maxWaitMs:700,softMaxWaitMs:1100,graceMs:400,minFrames:2});session.canvas=document.createElement("canvas");const ctx=session.canvas.getContext("2d",{willReadFrequently:true});
 if(!ctx)return;
 const tick=()=>{
  if(state.cardCameraSession!==session||state.cameraPrefs.mode!=="auto"||!state.camera||state.tab!=="checkin")return;
  const v=session.video,status=document.getElementById("card-auto-status"),guide=session.guide;
  try{
   if(v.videoWidth&&v.videoHeight&&v.readyState>=2&&!state.working&&!state.panel&&!document.hidden){
    const scale=Math.min(1,320/Math.max(v.videoWidth,v.videoHeight)),w=Math.round(v.videoWidth*scale),h=Math.round(v.videoHeight*scale);
    if(session.canvas.width!==w||session.canvas.height!==h){session.canvas.width=w;session.canvas.height=h;session.gate.reset()}
    ctx.drawImage(v,0,0,w,h);const frame=ctx.getImageData(0,0,w,h),g=Card.guideSize(w,h),match=Camera.inspectCardFrame(frame.data,w,h,g);
    // After a save the same card is often still in view; arm again only once it has left the frame.
    if(session.waitClear){
     session.clearFrames=match.ready||match.soft||match.reason==="quality"?0:session.clearFrames+1;
     if(session.clearFrames>=4){session.waitClear=false;session.gate.reset()}
     if(status)status.textContent=session.waitClear?"นำบัตรเดิมออก แล้ววางบัตรคนถัดไป":"";
     session.timer=setTimeout(tick,90);return;
    }
    const result=session.gate.update(match,Date.now());
    if(guide)guide.classList.toggle("auto-ready",match.ready);
    if(status)status.textContent=result.capture?"กำลังถ่ายบัตร…":match.ready||match.soft?"พบบัตรแล้ว · กำลังจะถ่าย":(match.reason==="quality"?"ภาพไม่ชัด ลองถอยบัตรออกจากกล้องเล็กน้อยหรือเพิ่มแสง":"");
    if(result.capture){stopCardAuto();work(capture);return}
   }else session.gate.reset();
  }catch{session.gate.reset();if(status)status.textContent="สามารถกดถ่ายเองได้"}
  session.timer=setTimeout(tick,90);
 };
 session.timer=setTimeout(tick,90);
}
function updateCardCaptureMode(){
 const c=state.cardCameraSession,status=document.getElementById("card-auto-status");stopCardAuto();
 if(c?.guide)c.guide.classList.remove("auto-ready");
 if(!state.camera)return;
 if(status)status.textContent=state.cameraPrefs.mode==="auto"?"":"";
 if(c&&state.cameraPrefs.mode==="auto")startCardAuto(c)
}
async function openCamera({waitClear=false}={}){
 currentDraft();stopCamera();
 const s=document.getElementById("camera-slot");if(!s||!navigator.mediaDevices?.getUserMedia){toast("อุปกรณ์นี้ไม่รองรับกล้อง");return}
 const session={video:null,guide:null,canvas:null,gate:null,timer:null,waitClear,clearFrames:0};state.cardCameraSession=session;
 s.innerHTML=`<section class="camera" aria-label="กล้องถ่ายรูปบัตร"><div class="camera-top"><button type="button" class="camera-icon" data-action="camera-close" aria-label="ปิดกล้อง">×</button><h2>ถ่ายรูปบัตร</h2><button type="button" class="camera-icon torch" data-action="camera-torch" aria-label="ไฟฉาย" aria-pressed="false" hidden><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h10v4l-2 3v10a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V10L7 7z M7 7h10 M12 13v3"/></svg></button></div><p class="small" id="card-orientation-hint">วางบัตรให้เต็มกรอบ · หากถือมือถือแนวตั้ง ให้หันด้านบนของบัตรไปทางขวา →</p><div class="camera-preview"><video class="card-video" autoplay muted playsinline></video><div class="camera-guide"><svg viewBox="0 0 320 202" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M32 2H2v30 M288 2h30v30 M318 170v30h-30 M32 200H2v-30" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M150 101h20 M160 91v20" stroke="white" stroke-opacity=".45"/></svg></div></div><p id="card-active-camera" class="small" role="status">กำลังเลือกกล้อง…</p><p id="card-auto-status" class="small" role="status">กำลังเปิดกล้อง…</p><div class="camera-toolbar"><button type="button" class="shutter" data-action="capture" disabled aria-label="ถ่ายภาพ"><span></span></button></div></section>`;

 // Prepare the models while permission and framing are in progress.
 prepareCardModels();
 try{
  const result=await requestDeviceCamera("card"),{stream}=result;
  if(!s.isConnected||state.cardCameraSession!==session){stream.getTracks().forEach(t=>t.stop());return}
  state.camera=stream;const v=s.querySelector("video"),guide=s.querySelector(".camera-guide"),shot=s.querySelector('[data-action="capture"]'),track=stream.getVideoTracks()[0],torch=s.querySelector('[data-action="camera-torch"]');
  session.video=v;session.guide=guide;
  if(track?.getCapabilities?.().torch)torch.hidden=false;
  const sync=()=>{if(state.cardCameraSession!==session||!v.videoWidth||!v.videoHeight)return;const box=v.parentElement||v,bw=box.clientWidth,bh=box.clientHeight;if(!bw||!bh)return;const g=Card.guideSize(v.videoWidth,v.videoHeight),scale=Math.max(Math.min(bw/v.videoWidth,bh/v.videoHeight),Math.min(bw/g.width,bh/g.height)*.97);v.style.width=(v.videoWidth*scale)+"px";v.style.height=(v.videoHeight*scale)+"px";guide.style.width=(g.width*scale)+"px";guide.style.height=(g.height*scale)+"px";const hint=s.querySelector("#card-orientation-hint");if(hint)hint.textContent=g.portrait?"วางบัตรแนวตั้ง · หันด้านบนของบัตรไปทางขวา →":"วางบัตรแนวนอน · ให้ตัวอักษรตั้งตรง";shot.disabled=false};
  v.addEventListener("loadeddata",sync);v.addEventListener("resize",sync);v.srcObject=stream;sync();
  if(typeof ResizeObserver!=="undefined"){state.cameraObserver=new ResizeObserver(sync);state.cameraObserver.observe(v.parentElement||v)}
  rememberCamera("card",result);s.querySelector("#card-active-camera").dataset.camera=result.actual.label;s.querySelector("#card-active-camera").textContent=result.fallback?"ใช้กล้องสำรอง":"";s.querySelector("#card-active-camera").hidden=!result.fallback;refreshCameras().catch(()=>{});updateCardCaptureMode();
 }catch(e){if(state.cardCameraSession===session){cameraQueue.stop();state.camera=null;state.ocrPreparation?.dispose();state.portraitPreparation?.dispose();state.ocrPreparation=null;state.portraitPreparation=null;s.querySelector("#card-active-camera").textContent=cameraFailure(e);s.querySelector("#card-auto-status").textContent="เปลี่ยนกล้องได้ที่เมนูตั้งค่า หรือปิดเพื่อกรอกชื่อเอง"}}
}
// The next visitor starts with the same method as the one just saved.
async function nextVisitor(method,message,print){
 state.entryMethod=method;state.tab=method?"checkin":"home";render();toast(message);if(print)print();
 if(method==="camera")await openCamera({waitClear:true});
 else if(method==="manual")document.querySelector('#checkin-form [name="visitor_name"]')?.focus();
}
async function capture(){
 const video=document.querySelector("#camera-slot video");if(!video?.videoWidth)return;currentDraft();let card;
 // When nothing has to be chosen by hand, the card is saved without leaving the camera screen.
 const session=state.cardCameraSession,inPlace=!!session&&!needRecipient()&&(!recordName()||driveConfig().ocr_enabled!==false);
 const ocrPrepared=state.ocrPreparation,portraitPrepared=state.portraitPreparation;state.ocrPreparation=null;state.portraitPreparation=null;
 try{
  card=Card.captureVideo(video,true);sound("shutter");flash();
  if(inPlace){video.pause?.();stopCardAuto()}else stopCamera();
  clearCardCapture();state.cardCapture=card;
  // Original card pixels stay in RAM while this form is active; never in
  // markup, storage or network requests. Only a small portrait is displayed.
  state.face=personFace();const info=document.getElementById(inPlace?"card-auto-status":"ocr-status"),progress=t=>{if(info)info.textContent=t};
  let r={name:"",angle:undefined,boxes:[],status:"ระบบ OCR ประมวลผลไม่สำเร็จ",code:"ocr_error"},portrait={photo:"",method:"none"};
  if(!recordName())r.status="ถ่ายบัตรแล้ว · ไม่บันทึกชื่อ";else if(driveConfig().ocr_enabled===false)r.status="ปิดการอ่าน OCR ในตั้งค่า · กรุณากรอกชื่อ";else{progress("กำลังอ่านชื่อ–สกุลจากบัตร…");try{r=await Card.scanLocalText(card,progress,{preferredAngle:Card.angles(card)[0],prepared:ocrPrepared})}catch{}}
  if(state.cardCapture!==card)return;
  const reliable=!!r.name||r.confidence>=78&&(r.boxes||[]).length>=4;
  // Use the OCR angle only if it actually found a name or convincing text.
  // Otherwise start with the user's right-facing card orientation.
  const portraitStart=reliable&&Number.isFinite(r.angle)?r.angle:Card.angles(card)[0];
  const portraitLayout=Number.isFinite(r.angle)?Card.rotateBoxes(r.boxes||[],r.angle,portraitStart):[];
  if(cropPortrait())try{portrait=await Card.scanCardPortrait(card,portraitStart,progress,portraitLayout,false,reliable,portraitPrepared)}catch{}
  if(state.cardCapture!==card)return;
  state.cardAnalysis={angle:portraitStart,boxes:portraitLayout,method:portrait.method,reliable,portraitAngle:portrait.angle,portraitRect:portrait.rect,ocrStatus:r.status,ocrCode:r.code};
  // Do not restart a full OCR cycle automatically. The first cycle
  // already tried likely orientations and name rows within a time budget.
  // Keep the image and offer the existing one-tap reread only if needed.
  if(inPlace){
   if(state.cardCameraSession!==session)return;
   if(!recordName()||r.name&&Card.cardInputSafe(r.name)){await saveInPlace(session,r.name,personFace()||portrait.photo);return}
   stopCamera();
  }
  delete state.draft.card_text;setDraft(r.name,personFace()||portrait.photo,"OCR");state.autoSave=!!r.name||!recordName();readCardText();
  toast(!recordName()||!cropPortrait()?(r.name?"อ่านชื่อแล้ว":"ถ่ายบัตรแล้ว"):portrait.photo?(r.name?"อ่านชื่อและครอปรูปจากบัตรแล้ว":"ครอปรูปจากบัตรแล้ว · สามารถกรอกชื่อเองได้"):(r.name?"อ่านชื่อแล้ว · สามารถค้นหารูปจากภาพเดิมได้":"ไม่พบชื่อหรือรูปที่ชัดเจน สามารถกรอกชื่อเองได้"));
 }catch{stopCamera();if(state.cardCapture===card)clearCardCapture();else Card.release(card);toast("อ่านบัตรไม่สำเร็จ สามารถกรอกชื่อเองได้")}finally{ocrPrepared?.dispose();portraitPrepared?.dispose()}
}
function flash(){
 const f=document.createElement("div");f.className="camera-flash";f.setAttribute("aria-hidden","true");document.body.append(f);setTimeout(()=>f.remove(),450);
}
function prepareCardModels(){
 state.ocrPreparation=recordName()&&driveConfig().ocr_enabled!==false?Card.prepareLocalOcr():null;state.portraitPreparation=cropPortrait()?Card.preparePortrait():null;
}
async function saveInPlace(session,name,face){
 const d=currentDraft(),visitor=recordName()?Card.normalizeVisitorName(name):NO_NAME;
 const payload={visitor_name:visitor,purpose:String(d.purpose??"").trim()||"ไม่ระบุ",vehicle_plate:d.vehicle_plate||"",department_id:null,contact_id:null,recipient_id:null,request_id:crypto.randomUUID(),source:"OCR",auto:recordName()};
 const status=document.getElementById("card-auto-status");if(status)status.textContent="กำลังบันทึก…";
 let r;try{r=await rpc("checkin",state.org,payload)}catch(e){
  // Keep the same request id so saving again from the form cannot create a second visit.
  stopCamera();state.draft.request_id=payload.request_id;setDraft(recordName()?visitor:"",face,"OCR");sound("error");toast(msg(e));return
 }
 if(!r.duplicate&&!r.existing){sound("saved");sendToDrive(r.id,keepForDrive(face))}else sound("error");
 state.draft={};state.face="";state.source="MANUAL";clearCardCapture();
 const message=r.duplicate?"ยังไม่ได้บันทึกออก (ใบผ่าน "+r.pass_no+") ไม่บันทึกซ้ำ":"บันทึกแล้ว · ใบผ่าน "+r.pass_no;
 showResult(message,!!r.duplicate);
 const refresh=reloadData(false).catch(()=>{});
 if(!r.duplicate&&autoPrint()){await refresh;printPass(state.data.visits.find(v=>v.id===r.id)||{...payload,id:r.id,pass_no:r.pass_no,recipient_name:"ไม่ระบุ",checked_in_at:new Date().toISOString()},face)}
 if(state.cardCameraSession!==session)return;
 session.video.play?.()?.catch?.(()=>{});prepareCardModels();
 if(status)status.textContent="";
 // The same card is usually still in view; wait for it to leave before the next automatic shot.
 session.waitClear=true;session.clearFrames=0;startCardAuto(session);
}
function showResult(text,warning){
 const box=document.querySelector("#camera-slot .camera-preview");if(!box){toast(text);return}
 box.querySelector(".camera-result")?.remove();
 const el=document.createElement("p");el.className="camera-result"+(warning?" warning":"");el.setAttribute("role","status");el.textContent=(warning?"! ":"✓ ")+text;box.append(el);setTimeout(()=>el.remove(),4000);
}
async function recropPortrait(){
 const card=state.cardCapture;if(!card||!staff()||state.tab!=="checkin")return;
 currentDraft();const analysis=state.cardAnalysis||{},info=document.getElementById("ocr-status"),progress=t=>{if(info)info.textContent=t};
 const result=await Card.scanCardPortrait(card,analysis.angle,progress,analysis.boxes||[],true,analysis.reliable);
 if(state.cardCapture!==card)return;
 if(result.photo){state.face=result.photo;state.cardAnalysis={...analysis,method:result.method,portraitAngle:result.angle,portraitRect:result.rect};render();toast("ครอปรูปจากภาพเดิมแล้ว")}else{render();toast("ยังไม่พบกรอบรูปที่ชัดเจนจากภาพเดิม")}
}
async function retryOcr(){
 const card=state.cardCapture;if(!card||driveConfig().ocr_enabled===false||!staff()||state.tab!=="checkin")return;
 currentDraft();const analysis=state.cardAnalysis||{},progress=t=>{const el=document.getElementById("ocr-status");if(el)el.textContent=t};
 progress("กำลังอ่านชื่อจากภาพเดิม…");
 let result;try{result=await Card.scanLocalText(card,progress,{preferredAngle:analysis.portraitAngle??analysis.angle,portraitRect:analysis.portraitRect,retry:true,alternate:["engine_load_failed","model_load_failed"].includes(analysis.ocrCode)})}catch{}
 if(state.cardCapture!==card)return;
 state.cardAnalysis={...analysis,ocrStatus:result?.status||"ระบบ OCR ประมวลผลไม่สำเร็จ",ocrCode:result?.code||"ocr_error"};
 if(result?.name){state.draft.visitor_name=result.name;state.source="OCR"}
 render();toast(result?.name?"อ่านชื่อจากภาพเดิมแล้ว":state.cardAnalysis.ocrStatus)
}
async function smartcard(){
 currentDraft();stopCamera();clearCardCapture();
 try{const r=await fetch("http://127.0.0.1:8765/read-idcard",{headers:{"X-WCS":"1"},cache:"no-store",signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();const d=await r.json();const photo=await Card.normalizeCardPhoto(d.photo),name=Card.normalizeVisitorName(d.full_name);state.draft.address=String(d.address||"").slice(0,300);setDraft(Card.cardInputSafe(name)?name:"",personFace()||photo,"SMARTCARD");state.autoSave=!!name;toast(photo?"อ่านชื่อและรูปจากบัตรแล้ว":"อ่านบัตรแล้ว · ยังไม่พบรูปจากชิป")}catch{toast("ไม่พบโปรแกรมอ่านบัตรที่เครื่องนี้ สามารถกรอกเองหรือใช้กล้องได้")}
}
function passMarkup(v,face=""){
 const pass=v.pass_no,org=state.data.org.name;
 return `<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><img class="print-logo" src="./assets/visitor-mark-r130.svg" alt=""><div><h2>X-Stage VISITOR</h2><p>${V(org)}</p></div></div><hr><h1>ใบผ่านผู้มาติดต่อ</h1><p><strong>${V(pass)}</strong></p>${face?`<img class="face-preview" src="data:image/jpeg;base64,${V(face)}" alt="ใบหน้าผู้มาติดต่อ">`:""}<p>ชื่อ: ${V(v.visitor_name||"")}</p><p>พบ: ${V(v.recipient_name||"")}</p>${v.department_name&&v.department_name!==v.recipient_name?`<p>ฝ่าย: ${V(v.department_name)}</p>`:""}<p>เรื่อง: ${V(v.purpose||"")}</p><p>เวลาเข้า: ${fmt(v.checked_in_at||new Date().toISOString())}</p><p>ทะเบียนรถ: ${V(v.vehicle_plate||"—")}</p>${makeQR(checkoutUrl(pass))}<p style="text-align:center">เจ้าหน้าที่สแกน QR เพื่อบันทึกออก</p>`;
}
function printPass(v,face=""){
 printEl.innerHTML=passMarkup(v,face);
 window.print();setTimeout(()=>{printEl.innerHTML=""},60000)
}
async function getReg(){
 if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window))throw Error("push_unsupported");
 const r=await navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"});
 if(r.active)return r;
 return Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error("push_unsupported")),12000))])
}
function bytesFromBase64(s){const b=String(s).replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(b+"=".repeat((4-b.length%4)%4)),c=>c.charCodeAt(0))}
async function pushEnable(){
 if(!("Notification" in window)||!("PushManager" in window)){toast("อุปกรณ์นี้ยังไม่รองรับ Web Push");return}
 // Request permission only in response to the member's own button press.
 const permission=Notification.permission==="granted"?"granted":await Notification.requestPermission();
 if(permission!=="granted"){toast("ยังไม่ได้อนุญาตการแจ้งเตือนในเบราว์เซอร์");return}
 const config=await api("config");if(!config.push_ready){toast("ระบบ Web Push ยังไม่ได้ตั้งค่า VAPID");return}
 const reg=await getReg();let sub=await reg.pushManager.getSubscription();const owner=localGet("visitor-push-owner");
 if(sub&&owner&&owner!==state.session.user.id){await sub.unsubscribe();sub=null}
 if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytesFromBase64(config.vapid_public_key)});
 const json=sub.toJSON();
 await rpc("push_enable",state.org,{endpoint:sub.endpoint,p256dh:json.keys.p256dh,auth:json.keys.auth});
 localSet("visitor-push-owner",state.session.user.id);toast("เปิดรับแจ้งเตือนแล้ว");await reloadData()
}
async function pushDisable(){const reg=await getReg(),sub=await reg.pushManager.getSubscription();if(sub)await rpc("push_disable",state.org,{endpoint:sub.endpoint});toast("ปิดรับแจ้งเตือนหน่วยงานนี้แล้ว");await reloadData()}
async function pushTest(){const reg=await getReg(),sub=await reg.pushManager.getSubscription();if(!sub){toast("ยังไม่ได้เปิดรับการแจ้งเตือน");return}const result=await api("test_push",state.org,{endpoint:sub.endpoint});toast(result.sent?"ส่งทดสอบแล้ว":statusNames[result.status]||"ส่งทดสอบไม่สำเร็จ")}
async function switchTab(tab){if(!["home","overview","checkin","checkout","history","notify","members","departments","settings","service-settings","reader-settings","account","orgs","onboarding"].includes(tab))return;if(tab==="service-settings"||tab==="reader-settings")tab="settings";if(state.tab==="checkin"){currentDraft();if(tab!=="checkin")clearCardCapture()}stopCamera();state.checkoutResult=null;state.dirty=false;state.tab=tab;state.focusVisit=tab==="history"?state.focusVisit:null;if(tab==="members")state.invites=await rpc("invites");if(tab==="orgs")state.orgStats={};render();if(tab==="orgs")loadOrgStats();if(tab==="settings"&&staff()){await refreshCameras();await loadReaderSettings()}}
function filterHistory(s){const target=document.getElementById("history-list");if(!target)return;state.historyQuery=s;target.innerHTML=historyRows()}
root.addEventListener("change",e=>{
 const id=e.target.id,value=e.target.value;
 if(id==="person-photo-input"){takePersonPhoto(e.target);return}
 if(id==="sound-enabled"){localSet("visitor-reader-sound",e.target.checked?null:"off");state.dirty=false;sound("saved");return}
 if(["camera-settings-card","camera-settings-qr","camera-settings-mode","card-camera-choice","card-capture-mode","checkout-camera-choice"].includes(id)){
  const key=["camera-settings-card","card-camera-choice"].includes(id)?"cardId":["camera-settings-qr","checkout-camera-choice"].includes(id)?"qrId":"mode";
  state.dirty=false;saveCameraPreference(key,value);
  if(id==="card-camera-choice"&&state.cardCameraSession)openCamera().catch(e=>toast(msg(e)));
  else if(id==="checkout-camera-choice"&&state.checkoutScanner)openCheckoutScanner().catch(e=>toast(msg(e)));
  else if(id==="card-capture-mode")updateCardCaptureMode();
  else if(id==="camera-settings-card"||id==="camera-settings-qr")openCameraPreview(id.endsWith("card")?"card":"qr").catch(e=>toast(msg(e)));
  else toast("บันทึกการตั้งค่ากล้องแล้ว");
  return;
 }
if(e.target.form?.id==="reader-settings"){
  const n=e.target.name;state.dirty=false;
  if(n==="open"){localSet("visitor-reader-"+n,e.target.checked?null:"off");return}
  loadReaderSettings({[n]:n==="reader"?value:e.target.checked}).catch(err=>toast(msg(err)));return
 }
 if(e.target.form?.id==="unified-settings"){e.target.form.dataset.changed="1";syncSettings(e.target.form,e.target.name);return}
 if(e.target.name==="recipient_id"&&e.target.form?.id==="checkin-form"){tryAutoSave();return}
if(e.target.name==="department_id"&&e.target.closest?.("#checkin-form")){currentDraft();state.draft.recipient_id="";state.draft.destination="";const select=e.target.form.elements.recipient_id;const template=document.createElement("template");template.innerHTML=destinationFields(state.draft);const next=template.content.querySelector("[name=recipient_id]");select.replaceWith(next);return}if(e.target.id==="org-switch"){const id=e.target.value;setPanel(null,false);work(async()=>{if(id==="new")await switchTab("onboarding");else await selectOrg(id)})}});
root.addEventListener("toggle",e=>{const id=e.target.dataset?.section;if(id)(state.openSections||(state.openSections={}))[id]=e.target.open},true);
root.addEventListener("input",e=>{if(e.target.form&&e.target.form.id!=="bridge-pair")state.dirty=true;if(e.target.id==="history-filter")filterHistory(e.target.value)});
root.addEventListener("submit",e=>{
 const f=e.target;e.preventDefault();if(!(f instanceof HTMLFormElement))return;
 const d=Object.fromEntries(new FormData(f));
 state.dirty=false;
 work(async()=>{
 switch(f.id){
 case"bridge-pair":await pairReader(String(d.code||"").trim());break;
 case"create-org":{const o=await rpc("create_org",null,d);storeSet("visitor-pending-org",o.id);await bootstrap(state.session);toast("ลงทะเบียนหน่วยงานแล้ว");break}
 case"join-org":{const token=parseInvite(d.invite||"");if(!token){toast("ลิงก์เชิญไม่ถูกต้อง");return}const o=await rpc("join",null,{token,display_name:d.display_name});storeSet("visitor-pending-org",o.id);await bootstrap(state.session);toast("เข้าร่วมหน่วยงานแล้ว");break}
 case"checkin-form":{
 currentDraft();const name=namesOn()?Card.normalizeVisitorName(d.visitor_name):NO_NAME;if(namesOn()&&!Card.cardInputSafe(name)){toast("กรุณากรอกชื่อ สกุล โดยไม่ใส่เลขประจำตัวหรือข้อมูลอื่น");return}d.visitor_name=name;d.purpose=String(d.purpose??"").trim()||"ไม่ระบุ";if(!state.draft.request_id)state.draft.request_id=crypto.randomUUID();const requestID=state.draft.request_id,face=state.face;
 const dept=d.department_id||null,chosen=d.recipient_id||"";
 if(needRecipient()&&!dept&&!chosen){toast("กรุณาเลือกฝ่ายหรือผู้รับพบ");return}
 const contact=chosen.startsWith("contact:")?chosen.slice(8):null;
 const payload={visitor_name:d.visitor_name,purpose:d.purpose,vehicle_plate:d.vehicle_plate,department_id:dept,contact_id:contact,recipient_id:contact?null:chosen||null,request_id:requestID,source:state.source,auto:state.source!=="MANUAL"&&namesOn()};if(state.source==="SMARTCARD")payload.address=String(d.address||"").trim();
 const r=await rpc("checkin",state.org,payload);
 if(!r.duplicate&&!r.existing){sound("saved");sendToDrive(r.id,keepForDrive(face))}else sound("error");
 const method=state.entryMethod;
 state.draft={};state.face="";state.source="MANUAL";stopCamera();clearCardCapture();
 if(r.duplicate){await reloadData(false);await nextVisitor(method,"บุคคลนี้ยังไม่ได้บันทึกออก (ใบผ่าน "+r.pass_no+") ไม่บันทึกซ้ำ");break}
 const hasDestination=!!(dept||chosen),print=autoPrint();
 let sent;if(hasDestination)try{sent=await api("notify",state.org,{visit_id:r.id})}catch{toast("บันทึกแล้ว แต่ยังไม่ยืนยันการแจ้งเตือน สามารถส่งซ้ำจากประวัติได้")}
 await reloadData(false);const v=state.data.visits.find(v=>v.id===r.id)||{...d,id:r.id,pass_no:r.pass_no,recipient_name:(state.data.contacts||[]).find(c=>c.id===contact)?.name||state.data.members.find(m=>m.user_id===d.recipient_id)?.display_name||(state.data.departments||[]).find(x=>x.id===dept)?.name||"ไม่ระบุ",department_name:(state.data.departments||[]).find(x=>x.id===dept)?.name,checked_in_at:new Date().toISOString()};
 await nextVisitor(method,sent?"บันทึกแล้ว · ตรวจสถานะการแจ้งเตือนในรายการ":"บันทึกแล้ว · ใบผ่าน "+r.pass_no+" · พร้อมรับคนถัดไป",print?()=>printPass(v,face):null);break}
 case"checkout-form":{const parsed=parsePass(d.pass_no);if(!parsed){toast("เลขใบผ่านหรือ QR ไม่ถูกต้อง หรือเป็นของหน่วยงานอื่น");return}await completeCheckout(parsed.pass,parsed.org);break}
 case"invite-form":{state.invite=await rpc("create_invite",state.org,{role:d.role,days:Number(d.days)});state.invites=await rpc("invites");render();toast("สร้างลิงก์เชิญและ QR แล้ว");break}
 case"follow-form":await rpc("follow_departments",state.org,{department_ids:new FormData(f).getAll("departments")});await reloadData();toast("บันทึกฝ่ายที่รับแจ้งเตือนแล้ว");break;
 case"unified-settings":await saveSettings(f);break;
 case"line-settings":{const token=d.token,secret=d.secret;f.reset();await api("line_config",state.org,{channel_access_token:token,channel_secret:secret});await reloadData();toast("บันทึก LINE OA แล้ว กรุณาตั้ง Webhook ใน LINE Developers");break}
 case"my-departments":await saveMyDepartments(f);break;
 case"profile-form":await rpc("profile",state.org,d);await reloadData();toast("บันทึกชื่อแล้ว");break;
 default:if(f.dataset.department!==undefined){if(f.dataset.department){await rpc("department_save",state.org,{id:f.dataset.department,name:d.name,active:f.elements.active?.checked??true});await reloadData();toast("บันทึกฝ่ายแล้ว")}else await addDepartments(d.name)}else if(f.dataset.contact!==undefined){await rpc("contact_save",state.org,{id:f.dataset.contact||null,name:d.name,department_id:d.department_id,user_id:d.user_id||null,active:f.elements.active?.checked??true});await reloadData();toast("บันทึกผู้รับพบแล้ว")}else if(f.dataset.member){await rpc("member_update",state.org,{user_id:f.dataset.member,role:d.role,active:f.elements.active.checked});await reloadData();toast("ปรับสิทธิ์สมาชิกแล้ว")}
 }
 });
});
// iPhone counts the end of a tap, not its start, as permission to play sound.
 for(const type of ["pointerdown","touchend","click"])root.addEventListener(type,()=>{if(readerPref("sound"))Reader.wakeAudio()},true);
root.addEventListener("click",e=>{
 const b=e.target.closest("[data-action]");if(!b)return;const a=b.dataset.action,v=b.dataset.value;
 if(a==="panel-toggle"){if(!state.working&&["menu","profile"].includes(v))setPanel(state.panel===v?null:v);return}
 if(a==="panel-close"){setPanel(null);return}
 if(a==="camera-test-close"){stopCameraPreview();return}
 if(a==="camera-test"||a==="camera-discover"){if(!state.working)openCameraPreview(v==="qr"?"qr":"card",a==="camera-discover").catch(e=>toast(msg(e)));return}
 if(a==="checkout-camera-close"){stopCheckoutScanner();return}
 if(a==="camera-close"){stopCamera();return}
 if(a==="checkout-scan"){if(!state.working)openCheckoutScanner().catch(e=>toast(msg(e)));return}
 if(state.panel)setPanel(null,false);
 // Permission and install prompts must originate directly from the user's click.
 if(a==="push-enable"){if(!state.working)work(pushEnable);return}
 if(a==="install"){const p=state.installPrompt;if(p){state.installPrompt=null;p.prompt().then(()=>render()).catch(()=>{});}return}
 if(a==="share-invite"){
  if(!state.invite)return;const link=CONFIG.appUrl+"#join="+state.invite.token;
  if(navigator.share)navigator.share({title:"เข้าร่วม "+state.data.org.name,text:"ลงทะเบียนสมาชิก X-Stage VISITOR",url:link}).catch(()=>{});else copy(link);return
 }
 work(async()=>{
 switch(a){
 case"login":await signIn();break;
 case"reader-reload":await loadReaderSettings();break;
 case"reader-unpair":await releaseReader();render();toast("ยกเลิกการจับคู่แล้ว");break;
 case"reader-test":try{const r=await Reader.request("/read-idcard",{timeout:20000});sound("read");toast(r.full_name?"อ่านบัตรทดสอบสำเร็จ (ไม่บันทึก)":"อ่านชิปได้ แต่ไม่พบชื่อ")}catch{sound("error");toast("อ่านบัตรไม่ได้ กรุณาเสียบบัตรแล้วลองใหม่")}break;
 case"service-start":{
  if(!["smartcard","camera","manual"].includes(v))break;
  if(!state.session){storeSet("visitor-service-method",v);await signIn();break}
  if(!staff())break;
  stopCamera();clearCardCapture();state.draft={};state.face="";state.source="MANUAL";state.entryMethod=v;state.tab="checkin";render();
  if(v==="smartcard")await smartcard();else if(v==="camera")await openCamera();break}
 case"service-cancel":stopCamera();clearCardCapture();state.draft={};state.face="";state.source="MANUAL";state.entryMethod=null;state.tab="home";render();break;
 case"logout":await signOut();break;
 case"tab":state.viewPass=null;await switchTab(v);break;
 case"pass-view":await showPass(v);break;
 case"drive-connect":{
  let s;try{s=await driveCall("status")}catch{toast("ติดต่อระบบ Google Drive ไม่ได้ กรุณาลองใหม่");break}
  if(!s.configured){toast("ยังไม่ได้ใส่ OAuth Client บนเซิร์ฟเวอร์ Supabase จึงยังเชื่อมไม่ได้");break}
  const r=await driveCall("auth_url");location.assign(r.url);break}
 case"drive-reload":state.driveError=null;state.drive=null;render();await loadDrive();break;
 case"drive-disconnect":if(confirm("ยกเลิกการเชื่อม Google Drive? ไฟล์เดิมยังอยู่ใน Drive และจะไม่ถูกลบอัตโนมัติอีก")){await driveCall("disconnect");state.drive=null;await loadDrive();render()}break;
 case"department-delete":{
  const dept=(state.data.departments||[]).find(x=>x.id===v);if(!dept)break;
  const people=(state.data.contacts||[]).filter(x=>x.department_id===v).length;
  if(!confirm("ลบ “"+dept.name+"”?"+(people?"\nผู้รับพบในฝ่ายนี้ "+people+" รายชื่อจะถูกลบด้วย":"")+"\nประวัติผู้มาติดต่อเดิมยังอยู่ · ลบแล้วกู้คืนไม่ได้"))break;
  const {error}=await client.rpc("visitor_department_delete",{p_org:state.org,p_id:v});if(error)throw error;
  await reloadData();toast("ลบฝ่ายแล้ว");break}
 case"pass-close":state.viewPass=null;render();break;
 case"my-orgs":await switchTab("orgs");break;
  case"pick-org":await selectOrg(v);break;
  case"new-org":await switchTab("onboarding");break;
 case"back-org":await selectOrg(state.orgs[0].id);break;
 case"camera-reset":stopCamera();state.cameraPrefs=Camera.defaults();persistCameraPrefs();render();await refreshCameras();toast("คืนค่ากล้องแล้ว");break;
 case"refresh":await reloadData(false);if(state.tab==="members")state.invites=await rpc("invites");render();toast("อัปเดตข้อมูลแล้ว");break;
 case"manual":currentDraft();stopCamera();state.entryMethod="manual";state.source="MANUAL";render();break;
 case"smartcard":currentDraft();state.entryMethod="smartcard";render();await smartcard();break;
 case"portrait-card":case"camera":currentDraft();state.entryMethod="camera";render();await openCamera();break;
 case"person-photo":document.getElementById("person-photo-input")?.click();break;
 case"portrait-recrop":await recropPortrait();break;
 case"ocr-retry":await retryOcr();break;
 case"portrait-rotate90":
 case"portrait-rotate":{currentDraft();const angle=a==="portrait-rotate90"?90:180,photo=state.face,rotated=await Card.rotatePortraitPhoto(photo,angle);if(rotated&&state.face===photo&&state.tab==="checkin"){if(state.personPhoto===photo)state.personPhoto=rotated;state.face=rotated;render();toast("หมุนรูป "+angle+"° แล้ว")}break}
 case"portrait-remove":currentDraft();state.face="";render();break;
 case"camera-close":stopCamera();break;
 case"camera-torch":{const t=state.camera?.getVideoTracks()[0];if(t?.getCapabilities?.().torch){const on=!t.getSettings().torch;try{await t.applyConstraints({advanced:[{torch:on}]});b.setAttribute("aria-pressed",String(on))}catch{toast("เปิดไฟฉายไม่ได้")}}break}
 case"capture":await capture();break;
 case"copy-invite":if(state.invite)await copy(CONFIG.appUrl+"#join="+state.invite.token);break;
 case"save-qr":saveQr();break;
 case"revoke":await rpc("revoke_invite",state.org,{id:v});if(state.invite?.id===v)state.invite=null;state.invites=await rpc("invites");render();toast("ยกเลิกลิงก์เชิญแล้ว");break;
 case"copy-webhook":await copy(webhook());break;
 case"push-disable":await pushDisable();break;
 case"push-test":await pushTest();break;
 case"line-code":state.lineCode=await rpc("line_code");render();toast("สร้างรหัสเชื่อม LINE แล้ว");break;
 case"copy-line":if(state.lineCode)await copy("LINK "+state.lineCode.code);break;
 case"line-unlink":await rpc("line_unlink");state.lineCode=null;await reloadData();toast("ยกเลิกการเชื่อม LINE แล้ว");break;
 case"ack":await rpc("acknowledge",state.org,{id:v});await reloadData();toast("รับทราบแล้ว");break;
 case"resend":{const r=await api("notify",state.org,{visit_id:v});await reloadData();toast(r.status==="ALREADY_SENT_OR_CLOSED"?"รายการนี้เพิ่งแจ้งเตือนไปหรือปิดแล้ว":"ตรวจสถานะการส่งในรายการ");break}
 case"checkout-reset":stopCheckoutScanner();state.checkoutResult=null;render();break;
 case"checkout-one":{await completeCheckout(v);break}
 case"card-view":await showCard(v);break;
 case"print":{const item=state.data.visits.find(x=>x.id===v);if(item)printPass(item,state.viewPass===v?state.viewFace:"");break}
 }
 });
});
document.addEventListener?.("keydown",panelKeydown);
document.getElementById("card-banner")?.addEventListener("click",e=>{const a=e.target.closest("[data-action]")?.dataset.action;if(a==="card-open"&&state.pendingCard&&!state.working)openCard(state.pendingCard);else if(a==="card-drop")clearPendingCard()});
window.addEventListener("hashchange",()=>{if(!new URLSearchParams(location.hash?.slice(1)||"").has("checkout"))return;readEntry();if(state.pendingCheckout)bootstrap(state.session).catch(e=>toast(msg(e)))});
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();state.installPrompt=e;if(state.tab==="notify")render()});
navigator.mediaDevices?.addEventListener?.("devicechange",()=>{if(state.tab==="settings"||state.cardCameraSession||state.checkoutScanner)refreshCameras().catch(()=>{})});
window.addEventListener("pagehide",()=>{stopCamera();clearCardCapture();state.face="";});
document.addEventListener?.("visibilitychange",()=>{if(document.hidden){if(state.checkoutScanner)stopCheckoutScanner();if(state.cardCameraSession||state.cameraPreview)stopCamera()}});
window.addEventListener("afterprint",()=>{printEl.innerHTML=""});
// A new release is picked up on every open or return to the app, and applied as
// soon as nothing typed, scanned or uploading would be lost.
const safeToReload=()=>!state.working&&!state.dirty&&!state.panel&&!state.pendingCard&&!state.cardCapture&&!state.cardCameraSession&&!state.cameraPreview&&!state.checkoutScanner&&!state.uploading&&state.tab!=="checkin"&&!document.activeElement?.matches?.("input,textarea,select");
function keepUpdated(){
 const sw=navigator.serviceWorker;let controlled=!!sw.controller,waiting=false,done=false;
 const apply=()=>{if(waiting&&!done&&safeToReload()){done=true;location.reload()}};
 // The first install also fires controllerchange; only later ones are updates.
 sw.addEventListener("controllerchange",()=>{if(controlled){waiting=true;apply()}controlled=true});
 sw.register("./sw.js",{scope:"./",updateViaCache:"none"}).then(reg=>{
  const check=()=>reg.update().catch(()=>{});check();
  document.addEventListener("visibilitychange",()=>{if(!document.hidden){check();apply()}});
  window.addEventListener("online",check);
  setInterval(check,15*60000);setInterval(apply,5000);
 }).catch(()=>{});
}
async function init(){
 // Deferred UMD scripts normally load before module evaluation; tolerate brief network lag.
 for(let i=0;i<40&&!window.supabase?.createClient;i++)await new Promise(r=>setTimeout(r,100));
 if(!window.supabase?.createClient){state.appReady=true;render();toast("ไม่สามารถโหลดระบบเข้าสู่ระบบ กรุณาตรวจอินเทอร์เน็ต");return}
 client=window.supabase.createClient(CONFIG.url,CONFIG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:"xstage-visitor-auth-v1",flowType:"pkce"}});
 const {data,error}=await client.auth.getSession();if(error)toast("กรุณาเข้าสู่ระบบใหม่");await bootstrap(data?.session||null);
 client.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT"||event==="SIGNED_IN"&&session?.user?.id!==state.session?.user?.id)setTimeout(()=>bootstrap(session),0);else if(session)state.session=session});
 if("serviceWorker" in navigator)keepUpdated();
 pollTimer=setInterval(()=>{if(state.session&&state.org&&!state.working&&!state.panel&&!document.hidden&&["home","overview","history"].includes(state.tab)&&!document.activeElement?.matches("input,textarea,select"))reloadData().catch(e=>{if(e?.code==="42501"||["not_a_member","membership_disabled","forbidden"].includes(e?.message)){state.data=null;state.org=null;render();bootstrap(state.session).catch(()=>{})}})},25000);
}
init().catch(e=>{state.appReady=true;render();toast(msg(e))});
