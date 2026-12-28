import { supabase, clearLaoAuthSession } from "./supabase.js?v=20261226-1";
import { APP_VERSION, APP_VERSION_LABEL } from "./version.js?v=0.21.64";

const state={session:null,user:null,profile:null,memberships:[],currentMembership:null,organizations:[],schools:[],adminSchools:[],adminSchool:null,orgSchools:[],notifications:[],pendingInvitation:null,schoolSetup:null,lecPreview:null,lecImporting:false,studentDirectory:null,studentFilters:{search:"",year_be:null,term_no:null,grade_level:"",classroom:"",presence:""},personnelDirectory:null,personnelFilters:{search:"",personnel_type:"",status:"active"},personnelWork:{can_review:false,can_manage_intake:false,can_assign_authority:false,pending_join_requests:0},academicData:null,academicYearId:null,academicFilters:{grade_label:"",program_id:""},academicPreset:null,academicPresetGrade:"",academicTermId:null,academicWork:{can_manage:false,pending_teaching_workloads:0,my_returned_workloads:0,attention_count:0},teachingWorkloadData:null,teachingWorkloadPersonnelId:null,teachingWorkloadStatus:"",timetableData:null,timetableTermId:null,timetableVersionId:null,timetableViewMode:"overview",timetableAxisMode:"day-columns",timetableSidebarTab:"activities",timetableClassId:null,timetablePersonnelId:null,timetableGradeCodes:[],timetableGradeCode:null,timetableDayNo:1,timetableDraft:null,timetableBlockedSlots:[],timetableDirty:false,timetableEditRevision:0,timetableAutosaveInFlight:false,timetableAutosaveQueued:false,installPrompt:null,pwaInstalled:false,classProgramEditMode:false,classStageFilter:"",subjectEditMode:false,subjectCopyYearId:"",subjectCatalogScope:"core",subjectProgramId:"",subjectSetupTab:"target",subjectWorkspaceView:"selected",subjectMainView:"manage",subjectBoardExpanded:true,curriculumMatrixRows:[],curriculumMatrixCells:[],curriculumMatrixError:"",subjectBoardLoadingKey:"",subjectBoardLoadFailedKey:"",subjectParallelSelectionMode:false,subjectPendingTimeOpenId:null,subjectWorkspaceData:null,subjectWorkspaceCache:new Map(),subjectPresetCache:new Map(),centralTimeTemplatesCache:new Map(),subjectContextLoadId:0,curriculumReadiness:null,subjectReadiness:null,academicTimeline:null,assessmentData:null,assessmentYearId:null,assessmentTermId:null,courseCurriculumData:null,courseCurriculumYearId:null,subjectGroupData:null,subjectGroupYearId:null,homeroomAssignmentYearId:null,homeroomStageFilter:"",workAuthorityAccess:{can_view:false,can_delegate_any:false,is_school_admin:false},routeRenderId:0,isPlatformAdmin:false,viewMode:"user",reauthenticating:false};

const routeMeta={
  overview:["หน้าหลัก","งานของฉันและแอปที่บัญชีนี้มีสิทธิ์ใช้งาน"],
  membership:["สิทธิ์การเข้าใช้งาน","ดูสถานศึกษาและบทบาทที่ผู้ดูแลกำหนดให้"],
  activate:["ตั้งค่าบัญชี","ยืนยันโปรไฟล์และกำหนดรหัสผ่านสำหรับบัญชีที่ผู้ดูแลเชิญ"],
  profile:["โปรไฟล์ของฉัน","ข้อมูลส่วนตัว บทบาท งานที่ได้รับมอบหมาย และความปลอดภัย"],
  "teacher-work":["งานของฉัน","งานตามบทบาทของผู้ใช้ เช่น ครูผู้สอน ครูประจำชั้น และงานกลุ่มสาระ"],
  notifications:["การแจ้งเตือน","คำขอ การอนุมัติ และการเปลี่ยนแปลงที่เกี่ยวข้องกับบัญชีของคุณ"],
  setup:["ตั้งค่าสถานศึกษา","ตรวจความพร้อมหลังนำเข้า LEC เชื่อม Google Drive และตั้งค่าการใช้งาน"],
  organization:["อปท. และสถานศึกษา","โครงสร้างองค์กรและโรงเรียนในแพลตฟอร์ม"],
  users:["ผู้ใช้และสิทธิ์","คำขอเข้าใช้งาน บทบาท และขอบเขตสิทธิ์"],
  "work-authorities":["ผู้รับผิดชอบและการมอบหมายงาน","กำหนดหัวหน้าฝ่าย หัวหน้างาน และผู้ได้รับมอบหมายตามขอบเขตงาน"],
  lec:["นำเข้าข้อมูล LEC","นำเข้า XLS/XLSX โดยระบบเลือกชีตที่มีข้อมูลสถานศึกษาครบและรักษาประวัติทุกปีการศึกษา"],
  personnel:["กลุ่มบริหารงานบุคคล","ศูนย์รวมงานบุคคล 5 กลุ่มงาน ทะเบียน การรับเข้า การพัฒนา การประเมิน และสวัสดิการ"],
  attendance:["เช็กชื่อ","เช็กชื่อนักเรียนรายวัน"],
  students:["นักเรียน","ค้นหาและดูข้อมูลนักเรียนจาก LEC ตามปีการศึกษา ชั้น และห้อง"],
  "academic-group":["กลุ่มบริหารงานวิชาการ","รวมแอป งาน และสมาชิกของกลุ่มบริหารงานวิชาการ"],
  academics:["โครงสร้างและตั้งค่าวิชาการ","ปีการศึกษา ชั้นเรียน รายวิชา โครงสร้างเวลาเรียน และภาระงานสอน"],
  assessment:["การวัดผลรายวิชา","9 ขั้นตั้งแต่รายวิชาที่ฉันสอน โครงสร้างคะแนน บันทึกคะแนน จนถึงส่งและอนุมัติผล"],
  documents:["เอกสารและไฟล์","Google Drive แยกตามสถานศึกษา พร้อม metadata กลาง"],
  website:["เว็บไซต์สถานศึกษา","เว็บไซต์แต่ละโรงเรียนจากข้อมูลชุดเดียวกัน"],
  forms:["แบบฟอร์มและงาน","แบบประเมิน แบบสอบถาม แบบทดสอบ และ Workflow"],
  reports:["รายงานและ Dashboard","รายงานระดับโรงเรียนและระดับ อปท."]
};
const roleLabels={
  platform_admin:"ผู้ดูแลแพลตฟอร์ม",organization_admin:"ผู้ดูแล อปท.",organization_viewer:"ผู้ดูข้อมูลระดับ อปท.",
  school_admin:"ผู้ดูแลสถานศึกษา",school_executive:"ผู้บริหารสถานศึกษา",registrar:"งานทะเบียน",
  academic_officer:"งานวิชาการ",teacher:"ครู",staff:"บุคลากร",student:"นักเรียน",guardian:"ผู้ปกครอง"
};
const modules=[
  ["🏛","Core Organization","อปท. โรงเรียน ปีการศึกษา ภาคเรียน","Phase 1"],
  ["🛡️","Auth & Permission","ลงทะเบียน อนุมัติ บทบาท และขอบเขตสิทธิ์","Phase 1"],
  ["🪪","Personnel","บุคลากร ตำแหน่ง วิทยฐานะ และหน้าที่ในฝ่าย","Phase 2"],
  ["🎓","Student Registry","นักเรียน ผู้ปกครอง ห้องเรียน ประวัติการศึกษา","Phase 2"],
  ["📚","Academic","หลักสูตร รายวิชา ภาระงานสอน และตารางเรียน","Phase 3"],
  ["📝","Assessment","คะแนน ผลการเรียน GPA/GPAX และการตัดสินผล","Phase 4"],
  ["📄","ปพ. & Records","เอกสารทางการศึกษาและรายงานผล","Phase 4"],
  ["🌐","School Website","ข่าว กิจกรรม บุคลากร สถิติ และข้อมูลสาธารณะ","Phase 5"],
  ["☑","Forms & Tasks","แบบสอบถาม แบบประเมิน แบบทดสอบ และ Workflow","Phase 5"],
  ["🤝","Student Care","ระบบดูแลช่วยเหลือ เยี่ยมบ้าน และการส่งต่อ","Phase 6"],
  ["✅","QA / SAR","ประกันคุณภาพและหลักฐานจากข้อมูลจริง","Phase 6"],
  ["📊","Executive Dashboard","วิเคราะห์ระดับโรงเรียนและ อปท.","Phase 7"],
  ["🔎","Smart Search / AI","ค้นและสรุปข้อมูลตามสิทธิ์ของผู้ใช้","Phase 8"]
];

const q=(s,r=document)=>r.querySelector(s);
const qa=(s,r=document)=>Array.from(r.querySelectorAll(s));
const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
let bootStartedAt=Date.now();
let bootHeartbeatTimer=null;
let bootDetailBase="ระบบกำลังทำงาน โปรดรอสักครู่";
function setBootStatus(message,progress=null,detail=null){
  const boot=q("#boot-screen");
  if(!boot||boot.classList.contains("hidden"))return;
  const status=q("[data-boot-status]",boot);
  const detailEl=q("[data-boot-detail]",boot);
  if(status&&message)status.textContent=message;
  if(typeof progress==="number"){
    boot.style.setProperty("--boot-progress",Math.max(0,Math.min(100,progress))+"%");
    boot.dataset.progress=String(Math.round(progress));
  }
  if(detail!==null){
    bootDetailBase=String(detail||"");
    if(detailEl)detailEl.textContent=bootDetailBase;
  }
}
function startBootHeartbeat(){
  if(bootHeartbeatTimer)return;
  bootStartedAt=Date.now();
  bootHeartbeatTimer=window.setInterval(()=>{
    const boot=q("#boot-screen");
    if(!boot||boot.classList.contains("hidden")||boot.classList.contains("is-leaving")){
      window.clearInterval(bootHeartbeatTimer);
      bootHeartbeatTimer=null;
      return;
    }
    const elapsed=Math.max(0,Math.floor((Date.now()-bootStartedAt)/1000));
    if(elapsed<4)return;
    const detail=q("[data-boot-detail]",boot);
    if(detail)detail.textContent=(bootDetailBase?bootDetailBase+" · ":"")+"ระบบยังทำงานอยู่ "+elapsed+" วินาที";
  },1000);
}
function stopBootHeartbeat(){
  if(bootHeartbeatTimer){
    window.clearInterval(bootHeartbeatTimer);
    bootHeartbeatTimer=null;
  }
}
function renderAppVersion(){
  qa("[data-app-version]").forEach(el=>{
    el.textContent=APP_VERSION_LABEL;
    el.title="SMIS รุ่น "+APP_VERSION;
  });
}
function academicTransientLoadError(error){
  const message=String(error&&error.message||error||"");
  return /load failed|failed to fetch|fetcherror|networkerror|network request failed/i.test(message);
}
function academicReadDelay(ms){
  return new Promise(resolve=>setTimeout(resolve,ms));
}
async function academicReadWithRetry(task){
  let lastResult=null,lastError=null;
  for(let attempt=0;attempt<2;attempt++){
    try{
      const result=await task();
      lastResult=result;
      if(!result||!result.error||!academicTransientLoadError(result.error))return result;
      lastError=result.error;
    }catch(error){
      lastError=error;
      if(!academicTransientLoadError(error))throw error;
    }
    if(attempt===0)await academicReadDelay(320);
  }
  if(lastResult)return lastResult;
  throw lastError||new Error("Load failed");
}

async function checkLatestVersion(){
  try{
    const res=await fetch("./VERSION?t="+Date.now(),{
      cache:"no-store",
      headers:{"cache-control":"no-cache","pragma":"no-cache"}
    });
    if(!res.ok)return false;
    const latest=(await res.text()).trim();
    if(!/^\d+\.\d+\.\d+$/.test(latest))return false;
    const attemptKey="lao_version_refresh_target";
    if(latest===APP_VERSION){
      sessionStorage.removeItem(attemptKey);
      qa("[data-app-version]").forEach(el=>{
        el.classList.remove("is-outdated");
        el.title="รุ่นปัจจุบัน "+APP_VERSION_LABEL;
      });
      return false;
    }
    qa("[data-app-version]").forEach(el=>{
      el.classList.add("is-outdated");
      el.title="กำลังใช้ "+APP_VERSION_LABEL+" · รุ่นล่าสุด v"+latest;
    });
    setBootStatus("พบรุ่นใหม่ กำลังอัปเดตระบบ...",14,"กำลังเตรียมไฟล์รุ่น v"+latest);

    if(sessionStorage.getItem(attemptKey)!==latest){
      sessionStorage.setItem(attemptKey,latest);
      await forceRefreshCurrentPage();
      return true;
    }

    if(!q("#version-update-notice")){
      const notice=document.createElement("button");
      notice.id="version-update-notice";
      notice.type="button";
      notice.className="version-update-notice";
      notice.innerHTML='<strong>มีรุ่นใหม่ v'+esc(latest)+'</strong><span>กำลังใช้ '+esc(APP_VERSION_LABEL)+' · กดเพื่อบังคับโหลดไฟล์ล่าสุด</span>';
      notice.addEventListener("click",async()=>{
        sessionStorage.removeItem(attemptKey);
        await forceRefreshCurrentPage();
      });
      document.body.appendChild(notice);
    }
    return false;
  }catch(_){
    return false;
  }
}

function ensurePullRefreshIndicator(){
  let indicator=q("#pull-refresh-indicator");
  if(indicator)return indicator;
  indicator=document.createElement("div");
  indicator.id="pull-refresh-indicator";
  indicator.className="pull-refresh-indicator";
  indicator.setAttribute("aria-live","polite");
  indicator.innerHTML='<span class="pull-refresh-icon" aria-hidden="true">↻</span><span class="pull-refresh-label">ดึงลงเพื่อรีเฟรช</span>';
  document.body.appendChild(indicator);
  return indicator;
}
function setPullRefreshState(stateName,distance){
  const indicator=ensurePullRefreshIndicator();
  const label=q(".pull-refresh-label",indicator);
  indicator.dataset.state=stateName;
  if(typeof distance==="number"){
    indicator.style.setProperty("--pull-distance",Math.max(0,Math.min(distance,112))+"px");
  }
  if(stateName==="ready")label.textContent="ปล่อยเพื่อรีเฟรช";
  else if(stateName==="refreshing")label.textContent="กำลังโหลดรุ่นล่าสุด...";
  else label.textContent="ดึงลงเพื่อรีเฟรช";
}
async function clearAppRuntimeCache(){
  if(!("caches" in window))return;
  try{
    const keys=await caches.keys();
    const own=keys.filter(name=>name.startsWith("smis-shell-"));
    await Promise.all(own.map(name=>caches.delete(name)));
  }catch(_){}
}
// แจ้งเตือนบนมือถือ (Web Push)
function pushSupported(){return "serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;}
function pushEnabled(){return pushSupported()&&Notification.permission==="granted"&&localStorage.getItem("lao_push")==="1";}
function syncPushBell(){q(".topbar-bell")?.classList.toggle("push-on",pushEnabled());}
function pushCardHtml(manage){
  syncPushBell();
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent),installed=navigator.standalone||matchMedia("(display-mode: standalone)").matches;
  const blocked=ios&&!installed?"แตะปุ่มแชร์ของ Safari แล้วเลือก เพิ่มไปยังหน้าจอโฮม จากนั้นเปิดแอปจากไอคอนนั้น":
    !pushSupported()?"อุปกรณ์นี้ไม่รองรับการแจ้งเตือน":
    Notification.permission==="denied"?"การแจ้งเตือนถูกปิดไว้ เปิดได้ที่การตั้งค่าของเครื่อง เลือก การแจ้งเตือน แล้วเลือก SMIS":"";
  const on=!blocked&&pushEnabled();
  if(!manage&&(on||(blocked&&!pushSupported()&&!(ios&&!installed))))return "";
  const icon=d=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
  return '<section class="panel att-push'+(on?" push-on":"")+'">'+icon("M18 9a6 6 0 0 0-12 0c0 7-2.5 8-2.5 8h17S18 16 18 9M10 20.5a2.2 2.2 0 0 0 4 0")+'<span class="att-push-space"></span>'+
    (on?'<button type="button" class="icon-btn" data-push-test aria-label="ส่งแจ้งเตือนทดสอบ" title="ทดสอบ">'+icon("M21 3 10 14M21 3l-7 18-4-7-7-4 18-7z")+'</button>':'')+
    (blocked?'<button type="button" class="att-switch blocked" data-push-help="'+esc(blocked)+'" role="switch" aria-checked="false" aria-label="แจ้งเตือนบนมือถือ (ใช้ไม่ได้ แตะเพื่อดูวิธีแก้)"><i>!</i></button>'
      :'<button type="button" class="att-switch" '+(on?"data-push-off":"data-push-on")+' role="switch" aria-checked="'+on+'" aria-label="แจ้งเตือนบนมือถือ"><i></i></button>')+
  '</section>';
}
async function pushInvoke(body){
  const res=await supabase.functions.invoke("lao-push",{body});
  if(res.error)throw res.error;
  return res.data||{};
}
async function savePushSubscription(){
  const reg=await navigator.serviceWorker.ready;
  let subscription=await reg.pushManager.getSubscription();
  if(!subscription){
    const {public_key}=await pushInvoke({action:"key"});
    const raw=atob(public_key.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-public_key.length%4)%4));
    subscription=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(raw,c=>c.charCodeAt(0))});
  }
  const data=subscription.toJSON();
  const res=await supabase.rpc("lao_push_subscribe",{p_endpoint:data.endpoint,p_p256dh:data.keys.p256dh,p_auth:data.keys.auth});
  if(res.error)throw res.error;
}
async function disablePush(){
  localStorage.removeItem("lao_push");
  if(!pushSupported())return;
  const reg=await navigator.serviceWorker.getRegistration("./");
  const subscription=await reg?.pushManager.getSubscription();
  if(!subscription)return;
  await supabase.rpc("lao_push_unsubscribe",{p_endpoint:subscription.endpoint});
  await subscription.unsubscribe();
}
function bindPush(){
  q("[data-push-on]")?.addEventListener("click",async e=>{
    const btn=e.currentTarget;
    // iOS ต้องขออนุญาตทันทีจากการแตะ
    const permission=await Notification.requestPermission();
    if(permission!=="granted"){toast("ยังไม่ได้อนุญาตการแจ้งเตือน","error");await renderRoute();return;}
    btn.disabled=true;btn.setAttribute("aria-checked","true");
    try{
      await savePushSubscription();
      localStorage.setItem("lao_push","1");
      await pushInvoke({action:"test"});
      toast("เปิดแจ้งเตือนแล้ว","success");
      await renderRoute();
    }catch(err){btn.disabled=false;btn.setAttribute("aria-checked","false");toast("เปิดแจ้งเตือนไม่สำเร็จ: "+(err.message||err),"error");}
  });
  q("[data-push-test]")?.addEventListener("click",async e=>{
    const btn=e.currentTarget;btn.disabled=true;
    try{
      await savePushSubscription();
      const res=await pushInvoke({action:"test"});
      toast(res.sent?"ส่งแจ้งเตือนทดสอบแล้ว":"ส่งไม่สำเร็จ ลองปิดแล้วเปิดใหม่",res.sent?"success":"error");
    }catch(err){toast(err.message||String(err),"error");}
    btn.disabled=false;
  });
  q("[data-push-help]")?.addEventListener("click",e=>toast(e.currentTarget.dataset.pushHelp,"error"));
  q("[data-push-off]")?.addEventListener("click",async()=>{
    await disablePush().catch(()=>{});
    await renderRoute();
  });
}
async function sendDelegationPush(id){
  try{
    const res=await pushInvoke({action:"delegation",delegation_id:id});
    toast(res.sent?"แจ้งเตือนถึงมือถือครูแล้ว":"แจ้งในแอปแล้ว (ครูยังไม่เปิดแจ้งเตือนบนมือถือ)","success");
  }catch(_){toast("แจ้งในแอปแล้ว แต่ส่งแจ้งเตือนบนมือถือไม่สำเร็จ","error");}
}
async function signOutHere(){
  // ไม่ให้เครื่องนี้รับแจ้งเตือนของบัญชีที่ออกจากระบบแล้ว
  await Promise.race([disablePush().catch(()=>{}),new Promise(done=>setTimeout(done,3000))]);
  localStorage.setItem("lao_legacy_session_rejected","1");
  clearLaoAuthSession();
  location.reload();
}
async function unregisterLaoServiceWorkers(){
  if(!("serviceWorker" in navigator))return;
  try{
    const regs=await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.filter(reg=>{
      try{
        const scope=new URL(reg.scope);
        return scope.href===new URL("./",location.href).href;
      }catch(_){return false;}
    }).map(async reg=>{
      try{await reg.update();}catch(_){}
      try{if(!(await reg.pushManager?.getSubscription()))await reg.unregister();}catch(_){}
    }));
  }catch(_){}
}
async function forceRefreshCurrentPage(){
  if(!allowContextChange()){
    setPullRefreshState("idle",0);
    return false;
  }
  setPullRefreshState("refreshing",92);
  await unregisterLaoServiceWorkers();
  await clearAppRuntimeCache();
  const stamp=Date.now();
  try{
    await fetch("./VERSION?hard_refresh="+stamp,{cache:"no-store",headers:{"cache-control":"no-cache"}});
    await fetch("./index.html?hard_refresh="+stamp,{cache:"no-store",headers:{"cache-control":"no-cache"}});
  }catch(_){}
  const url=new URL("./index.html",location.href);
  const join=personnelJoinToken();
  if(join)url.searchParams.set("personnel_join",join);
  url.searchParams.set("hard_refresh",String(stamp));
  url.hash=location.hash.startsWith("#/")?location.hash:"#/overview";
  location.replace(url.toString());
}
function bindPullToRefresh(){
  if(!applyInputDeviceUi())return;
  const indicator=ensurePullRefreshIndicator();
  let startY=0,startX=0,pulling=false,armed=false;
  const threshold=82;
  const reset=()=>{
    if(indicator.dataset.state==="refreshing")return;
    pulling=false;armed=false;
    indicator.classList.remove("is-visible");
    setPullRefreshState("idle",0);
  };
  document.addEventListener("touchstart",event=>{
    if(state.lecImporting)return;
    if(event.touches.length!==1)return;
    if(window.scrollY>0||document.documentElement.scrollTop>0)return;
    const target=event.target;
    if(target&&target.closest&&target.closest("input,textarea,select,button,a,[contenteditable='true'],.table-wrap,.modal"))return;
    startY=event.touches[0].clientY;
    startX=event.touches[0].clientX;
    pulling=true;armed=false;
  },{passive:true});
  document.addEventListener("touchmove",event=>{
    if(!pulling||event.touches.length!==1)return;
    const dy=event.touches[0].clientY-startY;
    const dx=Math.abs(event.touches[0].clientX-startX);
    if(dy<=0||dx>dy){reset();return;}
    if(window.scrollY>0||document.documentElement.scrollTop>0){reset();return;}
    if(dy<8)return;
    event.preventDefault();
    const resisted=Math.min(112,dy*.58);
    armed=resisted>=threshold;
    indicator.classList.add("is-visible");
    setPullRefreshState(armed?"ready":"pulling",resisted);
  },{passive:false});
  document.addEventListener("touchend",()=>{
    if(!pulling)return;
    const shouldRefresh=armed;
    pulling=false;armed=false;
    if(shouldRefresh){void forceRefreshCurrentPage();}
    else reset();
  },{passive:true});
  document.addEventListener("touchcancel",reset,{passive:true});
}


// กล่องยืนยันตามธีมแอป (ย่อหน้าแรกเป็นหัวข้อ)
function uiConfirm(message,{ok="ตกลง",danger=false}={}){
  return new Promise(resolve=>{
    const parts=String(message).split("\n\n"),first=parts.shift();
    const title=first.length<=60?first:"ยืนยันการทำรายการ",body=(first.length<=60?parts:[first,...parts]).join("\n\n");
    const d=document.createElement("dialog");
    d.className="ui-confirm"+(danger?" danger":"");
    d.innerHTML='<div class="ui-confirm-icon" aria-hidden="true">'+(danger?"!":"✓")+'</div><h3>'+esc(title)+'</h3>'+(body?'<p>'+esc(body)+'</p>':'')+
      '<div class="ui-confirm-actions"><button type="button" class="secondary-btn" data-no>ยกเลิก</button><button type="button" class="primary-btn" data-yes>'+esc(ok)+'</button></div>';
    let answer=false;
    d.querySelector("[data-yes]").addEventListener("click",()=>{answer=true;d.close();});
    d.querySelector("[data-no]").addEventListener("click",()=>d.close());
    d.addEventListener("close",()=>{d.remove();resolve(answer);},{once:true});
    document.body.appendChild(d);
    d.showModal();
    d.querySelector("[data-no]").focus();
  });
}
function toast(message,type){
  const box=document.createElement("div");
  box.className="toast "+(type||"");
  box.textContent=message;
  q("#toast-region").appendChild(box);
  setTimeout(()=>box.remove(),4200);
}
function setBusy(button,busy,label){
  if(!button)return;
  if(busy){button.dataset.oldLabel=button.textContent;button.disabled=true;button.innerHTML='<span class="spinner"></span>'+(label||"กำลังดำเนินการ...");}
  else{button.disabled=false;button.textContent=button.dataset.oldLabel||button.textContent;}
}
function routeName(){return (location.hash.replace(/^#\//,"").split("/")[0]||"overview").toLowerCase();}
function routeBackContext(route){
  const hash=location.hash||("#/"+route);
  if(route==="students"&&/^#\/students\/[0-9a-f-]{36}$/i.test(hash))return {href:"#/students",label:"รายชื่อนักเรียน"};
  if(route==="academics"&&/^#\/academics\/my-courses\/[0-9a-f-]{36}\/?$/i.test(hash))return {href:"#/academics/my-courses",label:"รายวิชาและโครงสร้างคะแนนของฉัน"};
  if(route==="teacher-work"&&/^#\/teacher-work\/subject-group/i.test(hash))return {href:"#/teacher-work",label:"งานของฉัน"};
  if(route==="academics"&&/^#\/academics\/my-courses\/?$/i.test(hash)&&hasTeacherWorkspace())return {href:"#/teacher-work",label:"งานของฉัน"};
  if(route==="assessment"&&hasTeacherWorkspace())return {href:"#/teacher-work",label:"งานของฉัน"};
  if(route==="academics"||route==="assessment")return {href:"#/academic-group",label:"กลุ่มบริหารงานวิชาการ"};
  if(route==="academic-group"&&/^#\/academic-group\//i.test(hash))return {href:"#/academic-group",label:"กลุ่มบริหารงานวิชาการ"};
  if(route==="attendance"&&!/^#\/attendance\/?$/i.test(hash))return {href:"#/attendance",label:"เช็กชื่อ"};
  if(route==="personnel"&&!/^#\/personnel\/?$/i.test(hash))return {href:"#/personnel",label:"กลุ่มบริหารงานบุคคล"};
  return {href:"#/overview",label:"หน้าหลัก"};
}
function routeBackNavigationHtml(route){
  if(route==="overview"||route==="activate")return "";
  const back=routeBackContext(route);
  const home=back.href==="#/overview"?"":'<a class="route-home-link" href="#/overview" aria-label="กลับหน้าหลัก">⌂ หน้าหลัก</a>';
  return '<nav class="route-back-nav" aria-label="เส้นทางนำทาง"><a class="route-back-link" href="'+esc(back.href)+'" aria-label="กลับ '+esc(back.label)+'">← <span>กลับ '+esc(back.label)+'</span></a>'+home+'</nav>';
}
function schoolAdminApplyToken(){
  const m=location.hash.match(/^#\/apply-school-admin\/([A-Za-z0-9_-]{20,})$/);
  return m?m[1]:null;
}
function personnelJoinToken(){
  const token=new URLSearchParams(location.search).get("personnel_join");
  return token&&/^[A-Za-z0-9_-]{30,}$/.test(token)?token:null;
}
function clearPersonnelJoinQuery(){
  const url=new URL(location.href);
  url.searchParams.delete("personnel_join");
  history.replaceState(null,"",url.pathname+(url.searchParams.toString()?"?"+url.searchParams.toString():"")+url.hash);
}
function roleCodes(m){
  const x=m||state.currentMembership;
  return (x&&x.lao_membership_roles||[]).map(v=>v.lao_roles&&v.lao_roles.code).filter(Boolean);
}
function roleNames(m){
  const list=roleCodes(m).map(c=>roleLabels[c]||c);
  if(state.isPlatformAdmin&&!list.includes(roleLabels.platform_admin))list.unshift(roleLabels.platform_admin);
  return list.length?list.join(" · "):"ยังไม่มีบทบาท";
}
function hasRole(){
  const wanted=Array.from(arguments),codes=roleCodes();
  if(state.isPlatformAdmin&&wanted.includes("platform_admin"))return true;
  return codes.some(c=>wanted.includes(c));
}
function isPlatformAdminMode(){return state.isPlatformAdmin&&state.viewMode==="admin";}
function isSchoolAdminContext(){
  return state.viewMode==="user"&&hasRole("school_admin")&&Boolean(state.currentMembership&&state.currentMembership.status==="active");
}
function schoolSetupReady(){return Boolean(state.schoolSetup&&state.schoolSetup.can_invite_users);}
function displayName(){
  const p=state.profile||{};
  return p.display_name||[p.prefix,p.first_name_th,p.last_name_th].filter(Boolean).join(" ")||(state.user&&state.user.email)||"ผู้ใช้งาน";
}
function initials(name){
  const clean=String(name||"ผู้").trim().replace(/^(นางสาว|น\.ส\.|นาง|นาย|ว่าที่\s*ร\.ต\.(หญิง)?|ดร\.)\s*/,"");
  const parts=clean.split(/\s+/).filter(Boolean);
  const first=w=>String(w||"").replace(/^[เแโใไ]+/,"").charAt(0);
  return (first(parts[0])||"ผู้")+first(parts[1]);
}
function loginAvatarUrl(){
  const u=state.user||{};
  const meta=u.user_metadata||{};
  const identity=(Array.isArray(u.identities)?u.identities:[]).find(x=>x&&x.provider==="google");
  const identityData=identity&&identity.identity_data||{};
  const candidates=[
    meta.avatar_url,
    meta.picture,
    identityData.avatar_url,
    identityData.picture
  ].filter(Boolean);
  for(const value of candidates){
    try{
      const url=new URL(String(value));
      if(url.protocol==="https:")return url.href;
    }catch(_){}
  }
  return "";
}
function avatarHtml(name,extraClass=""){
  const fallback=esc(initials(name).slice(0,2));
  const url=loginAvatarUrl();
  const cls=extraClass?(" "+extraClass):"";
  if(!url)return '<span class="avatar-fallback'+cls+'">'+fallback+'</span>';
  return '<img class="login-avatar-img'+cls+'" src="'+esc(url)+'" alt="รูปโปรไฟล์ '+esc(name)+'" referrerpolicy="no-referrer" data-login-avatar-img><span class="avatar-fallback hidden'+cls+'" data-avatar-fallback>'+fallback+'</span>';
}
function bindAvatarFallback(root=document){
  qa("[data-login-avatar-img]",root).forEach(img=>{
    if(img.dataset.bound==="1")return;
    img.dataset.bound="1";
    img.addEventListener("error",()=>{
      img.classList.add("hidden");
      const fallback=img.nextElementSibling;
      if(fallback)fallback.classList.remove("hidden");
    },{once:true});
  });
}
function currentSchool(){
  if(state.isPlatformAdmin&&state.viewMode==="admin")return state.adminSchool||null;
  return state.currentMembership&&state.currentMembership.lao_schools||null;
}
function currentOrg(){
  if(state.isPlatformAdmin&&state.viewMode==="admin")return state.adminSchool&&state.adminSchool.lao_organizations||null;
  return state.currentMembership&&state.currentMembership.lao_organizations||null;
}
async function loadWorkAuthorityAccess(){
  const school=currentSchool();
  if(!school||state.viewMode!=="user"){
    state.workAuthorityAccess={can_view:false,can_delegate_any:false,is_school_admin:false};
    return state.workAuthorityAccess;
  }
  const res=await supabase.rpc("lao_my_work_authority_access",{p_school_id:school.id});
  state.workAuthorityAccess=res.error
    ?{can_view:isSchoolAdminContext(),can_delegate_any:isSchoolAdminContext(),is_school_admin:isSchoolAdminContext()}
    :(res.data||{can_view:false,can_delegate_any:false,is_school_admin:false});
  return state.workAuthorityAccess;
}
function canViewStudentDirectory(){
  if(state.isPlatformAdmin&&state.viewMode==="admin")return Boolean(currentSchool());
  const allowed=["organization_admin","organization_viewer","school_admin","school_executive","registrar","academic_officer","teacher","staff"];
  return Boolean(currentSchool())&&roleCodes().some(code=>allowed.includes(code));
}
function canViewPersonnel(){
  if(state.isPlatformAdmin&&state.viewMode==="admin")return Boolean(currentSchool());
  const allowed=["organization_admin","organization_viewer","school_admin","school_executive","registrar","academic_officer","teacher","staff"];
  return Boolean(currentSchool())&&roleCodes().some(code=>allowed.includes(code));
}
function canViewAcademic(){
  if(state.isPlatformAdmin&&state.viewMode==="admin")return Boolean(currentSchool());
  const allowed=["organization_admin","organization_viewer","school_admin","school_executive","registrar","academic_officer","teacher","staff"];
  return Boolean(currentSchool())&&roleCodes().some(code=>allowed.includes(code));
}
function hasTeacherWorkspace(){
  return Boolean(currentSchool())&&state.viewMode==="user"&&roleCodes().includes("teacher");
}
function hasMyWorkWorkspace(){
  return Boolean(currentSchool())&&state.viewMode==="user"&&(
    roleCodes().includes("teacher")||
    Boolean(state.workAuthorityAccess&&state.workAuthorityAccess.can_view)
  );
}
function hasAcademicGroupResponsibility(){
  if(isPlatformAdminMode()||isSchoolAdminContext())return Boolean(currentSchool());
  const roles=roleCodes();
  return Boolean(currentSchool())&&(
    roles.includes("school_executive")||
    roles.includes("academic_officer")||
    roles.includes("registrar")||
    Boolean(state.academicWork&&state.academicWork.can_manage)
  );
}
function hasPersonnelGroupResponsibility(){
  if(isPlatformAdminMode()||isSchoolAdminContext())return Boolean(currentSchool());
  const roles=roleCodes();
  const work=state.personnelWork||{};
  return Boolean(currentSchool())&&(
    roles.includes("school_executive")||
    Boolean(work.can_review)||
    Boolean(work.can_manage_intake)||
    Boolean(work.can_assign_authority)
  );
}
function personnelTypeLabel(value){
  return ({
    executive:"ผู้บริหาร",
    teacher:"ครูผู้สอน",
    educational_staff:"บุคลากรทางการศึกษา",
    support_staff:"บุคลากรสนับสนุน",
    contract_employee:"พนักงานจ้างเหมาบริการ",
    general_employee:"พนักงานจ้างทั่วไป",
    other:"อื่น ๆ"
  })[value]||value||"-";
}
function employmentStatusLabel(value){
  return ({
    active:"ปฏิบัติงาน",
    leave:"ลา/พักปฏิบัติงาน",
    transferred:"ย้าย",
    retired:"เกษียณ",
    resigned:"ลาออก",
    ended:"สิ้นสุดการจ้าง",
    other:"อื่น ๆ"
  })[value]||value||"-";
}
function personnelSourceLabel(value){
  return value==="account"?"จากบัญชีผู้ใช้":value==="import"?"นำเข้า":"เพิ่มในระบบ";
}
function personnelRouteState(){
  const hash=location.hash||"#/personnel";
  if(/^#\/personnel\/registry\/?$/i.test(hash))return {mode:"registry",id:null};
  if(/^#\/personnel\/requests\/?$/i.test(hash))return {mode:"requests",id:null};
  if(/^#\/personnel\/intake\/?$/i.test(hash))return {mode:"intake",id:null};
  if(/^#\/personnel\/homeroom\/?$/i.test(hash))return {mode:"homeroom",id:null};
  if(/^#\/personnel\/authorities\/?$/i.test(hash))return {mode:"authorities",id:null};
  if(/^#\/personnel\/new\/?$/i.test(hash))return {mode:"new",id:null};
  const edit=hash.match(/^#\/personnel\/([0-9a-f-]{36})\/edit\/?$/i);
  if(edit)return {mode:"edit",id:edit[1]};
  const detail=hash.match(/^#\/personnel\/([0-9a-f-]{36})\/?$/i);
  if(detail)return {mode:"detail",id:detail[1]};
  return {mode:"dashboard",id:null};
}
function personnelAvatarHtml(item,extraClass=""){
  const name=item&&item.full_name||[item&&item.prefix,item&&item.first_name_th,item&&item.last_name_th].filter(Boolean).join(" ")||"บุคลากร";
  const fallback=esc(initials(name).slice(0,2));
  const cls=extraClass?(" "+extraClass):"";
  const raw=item&&item.avatar_url;
  if(!raw)return '<span class="avatar-fallback'+cls+'">'+fallback+'</span>';
  try{
    const url=new URL(String(raw));
    if(url.protocol!=="https:")throw new Error("invalid");
    return '<img class="login-avatar-img'+cls+'" src="'+esc(url.href)+'" alt="รูป '+esc(name)+'" referrerpolicy="no-referrer" data-login-avatar-img><span class="avatar-fallback hidden'+cls+'" data-avatar-fallback>'+fallback+'</span>';
  }catch(_){
    return '<span class="avatar-fallback'+cls+'">'+fallback+'</span>';
  }
}
function shortGrade(value){
  const v=String(value||"");
  const m=v.match(/ประถมศึกษาปีที่\s*(\d+)/);if(m)return "ป."+m[1];
  const k=v.match(/อนุบาล\s*(\d+)/);if(k)return "อ."+k[1];
  const s=v.match(/มัธยมศึกษาปีที่\s*(\d+)/);if(s)return "ม."+s[1];
  return v||"-";
}
function studentPresenceLabel(value){
  return value==="present"?"กำลังเรียน":value==="not_in_latest_lec"?"ไม่พบใน LEC ล่าสุด":value||"-";
}
function registryLabel(value){
  return ({enrolled:"กำลังศึกษา",transferred_out:"ย้ายออก",graduated:"จบการศึกษา",withdrawn:"ลาออก",deceased:"เสียชีวิต",other:"อื่น ๆ"})[value]||value||"-";
}
function thaiDate(value){
  if(!value)return "-";
  const d=new Date(String(value).includes("T")?value:(value+"T00:00:00"));
  return Number.isNaN(d.getTime())?String(value):new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{day:"numeric",month:"short",year:"numeric"}).format(d);
}
function thaiDateTime(value){
  if(!value)return "-";
  const d=new Date(value);
  return Number.isNaN(d.getTime())?String(value):new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{dateStyle:"medium",timeStyle:"short"}).format(d);
}
const THAI_MONTHS=["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
function buddhistDateParts(value){
  const m=String(value||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!m)return null;
  return {day:Number(m[3]),month:Number(m[2]),yearBe:Number(m[1])+543};
}
function buddhistDateControlHtml(name,value){
  const iso=String(value||"");
  const parts=buddhistDateParts(iso);
  const dayOptions=Array.from({length:31},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join("");
  const monthOptions=THAI_MONTHS.map((m,i)=>'<option value="'+(i+1)+'">'+m+'</option>').join("");
  return '<div class="be-date-control" data-be-date-control>'+
    '<input type="hidden" name="'+esc(name)+'" value="'+esc(iso)+'" data-be-date-value>'+
    '<button type="button" class="be-date-trigger" data-be-date-trigger aria-expanded="false"><span data-be-date-label>'+(parts?esc(thaiDate(iso)):'เลือกวันที่ (พ.ศ.)')+'</span><span class="be-date-chevron" aria-hidden="true">⌄</span></button>'+
    '<div class="be-date-picker hidden" data-be-date-picker>'+
      '<div class="be-date-picker-head"><strong>เลือกวันที่</strong><span>พุทธศักราช (พ.ศ.)</span></div>'+
      '<div class="be-date-grid">'+
        '<label>วัน<select data-be-day><option value="">วัน</option>'+dayOptions+'</select></label>'+
        '<label>เดือน<select data-be-month><option value="">เดือน</option>'+monthOptions+'</select></label>'+
        '<label>ปี พ.ศ.<input type="number" min="2400" max="2800" inputmode="numeric" data-be-year placeholder="เช่น 2569"></label>'+
      '</div>'+
      '<div class="be-date-picker-actions"><button type="button" class="secondary-btn compact-btn" data-be-clear>ล้าง</button><button type="button" class="primary-btn compact-btn" data-be-apply>ตกลง</button></div>'+
    '</div>'+
  '</div>';
}
function setBuddhistDateControlValue(control,value,emit){
  if(!control)return;
  const hidden=q("[data-be-date-value]",control),label=q("[data-be-date-label]",control);
  const iso=String(value||"");
  if(hidden)hidden.value=iso;
  if(label)label.textContent=iso?thaiDate(iso):"เลือกวันที่ (พ.ศ.)";
  const parts=buddhistDateParts(iso);
  const day=q("[data-be-day]",control),month=q("[data-be-month]",control),year=q("[data-be-year]",control);
  if(day)day.value=parts?String(parts.day):"";
  if(month)month.value=parts?String(parts.month):"";
  if(year)year.value=parts?String(parts.yearBe):"";
  if(emit&&hidden)hidden.dispatchEvent(new Event("change",{bubbles:true}));
}
function refreshBuddhistDatePickers(root=document){
  qa("[data-be-date-control]",root).forEach(control=>{
    const hidden=q("[data-be-date-value]",control);
    setBuddhistDateControlValue(control,hidden&&hidden.value||"",false);
  });
}
function bindBuddhistDatePickers(root=document){
  qa("[data-be-date-control]",root).forEach(control=>{
    if(control.dataset.beBound==="1")return;
    control.dataset.beBound="1";
    const hidden=q("[data-be-date-value]",control);
    const trigger=q("[data-be-date-trigger]",control);
    const picker=q("[data-be-date-picker]",control);
    const day=q("[data-be-day]",control),month=q("[data-be-month]",control),year=q("[data-be-year]",control);
    const apply=q("[data-be-apply]",control),clear=q("[data-be-clear]",control);
    const close=()=>{if(picker)picker.classList.add("hidden");if(trigger)trigger.setAttribute("aria-expanded","false");};
    const open=()=>{
      if(!picker)return;
      const hasValue=Boolean(hidden&&hidden.value);
      if(!hasValue){
        const now=new Date();
        if(day)day.value=String(now.getDate());
        if(month)month.value=String(now.getMonth()+1);
        if(year)year.value=String(now.getFullYear()+543);
      }else setBuddhistDateControlValue(control,hidden.value,false);
      picker.classList.remove("hidden");
      if(trigger)trigger.setAttribute("aria-expanded","true");
    };
    if(trigger)trigger.addEventListener("click",()=>picker&&picker.classList.contains("hidden")?open():close());
    if(clear)clear.addEventListener("click",()=>{setBuddhistDateControlValue(control,"",true);close();});
    if(apply)apply.addEventListener("click",()=>{
      const d=Number(day&&day.value),m=Number(month&&month.value),be=Number(year&&year.value);
      if(!d||!m||!be){toast("กรุณาเลือกวัน เดือน และปี พ.ศ. ให้ครบ","error");return;}
      if(be<2400||be>2800){toast("ปี พ.ศ. ต้องอยู่ระหว่าง 2400–2800","error");return;}
      const ce=be-543;
      const test=new Date(ce,m-1,d,12,0,0);
      if(test.getFullYear()!==ce||test.getMonth()!==m-1||test.getDate()!==d){toast("วันที่ที่เลือกไม่ถูกต้อง","error");return;}
      const iso=String(ce).padStart(4,"0")+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0");
      setBuddhistDateControlValue(control,iso,true);
      close();
    });
    setBuddhistDateControlValue(control,hidden&&hidden.value||"",false);
  });
}
function money(value){
  if(value==null||value==="")return "-";
  const n=Number(value);
  return Number.isFinite(n)?n.toLocaleString("th-TH",{maximumFractionDigits:2})+" บาท":String(value);
}
function relationLabel(value){
  return ({father:"บิดา",mother:"มารดา",guardian:"ผู้ปกครอง"})[value]||value||"-";
}
function addressLabel(value){
  return value==="registered"?"ที่อยู่ตามทะเบียนบ้าน":value==="current"?"ที่อยู่ปัจจุบัน":value||"ที่อยู่";
}
function formatAddress(a){
  if(!a)return "-";
  return [
    a.house_no?"เลขที่ "+a.house_no:"",
    a.moo?"หมู่ "+a.moo:"",
    a.road?"ถนน "+a.road:"",
    a.subdistrict?"ตำบล/แขวง "+a.subdistrict:"",
    a.district?"อำเภอ/เขต "+a.district:"",
    a.province?"จังหวัด "+a.province:"",
    a.postal_code||""
  ].filter(Boolean).join(" ")||"-";
}
function hasDisplayValue(value){
  if(value==null)return false;
  if(typeof value==="string")return value.trim()!=="";
  return true;
}
function isGoogleAuthUser(){
  const u=state.user||{};
  const providers=(u.app_metadata&&u.app_metadata.providers)||[];
  if(Array.isArray(providers)&&providers.includes("google"))return true;
  return Array.isArray(u.identities)&&u.identities.some(x=>x&&x.provider==="google");
}
function isStandalonePwa(){
  return Boolean(
    (window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)
    || window.navigator.standalone===true
  );
}
async function detectPwaInstalled(){
  if(isStandalonePwa()){
    localStorage.setItem("lao_pwa_installed","1");
    state.pwaInstalled=true;
    return true;
  }
  try{
    if(typeof navigator.getInstalledRelatedApps==="function"){
      const apps=await navigator.getInstalledRelatedApps();
      if(Array.isArray(apps)&&apps.length){
        localStorage.setItem("lao_pwa_installed","1");
        state.pwaInstalled=true;
        return true;
      }
    }
  }catch(_){}
  state.pwaInstalled=localStorage.getItem("lao_pwa_installed")==="1";
  return state.pwaInstalled;
}
function installCardHtml(){
  if(state.pwaInstalled||isStandalonePwa())return "";
  if(localStorage.getItem("lao-ems:install-dismissed")==="1")return "";
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent||"");
  return '<section class="pwa-install-card dash-install" data-pwa-install-card><div class="pwa-install-icon"><img src="./assets/icon.svg?v=smis214" alt="" width="100%" height="100%"></div><h2>ติดตั้งแอป SMIS</h2><button class="primary-btn compact-btn" type="button" data-pwa-install>'+(ios?'วิธีติดตั้ง':'ติดตั้ง')+'</button><button class="dash-install-close" type="button" data-pwa-install-dismiss aria-label="ปิดแถบติดตั้ง">×</button></section>';
}
function bindPwaInstallCard(){
  const close=q("[data-pwa-install-dismiss]");
  if(close)close.addEventListener("click",()=>{
    localStorage.setItem("lao-ems:install-dismissed","1");
    const card=close.closest("[data-pwa-install-card]");if(card)card.remove();
  });
  const btn=q("[data-pwa-install]");if(!btn)return;
  btn.addEventListener("click",async()=>{
    if(state.installPrompt){
      const promptEvent=state.installPrompt;
      state.installPrompt=null;
      await promptEvent.prompt();
      const choice=await promptEvent.userChoice.catch(()=>null);
      if(choice&&choice.outcome==="accepted"){
        localStorage.setItem("lao_pwa_installed","1");
        state.pwaInstalled=true;
        toast("กำลังติดตั้ง SMIS บนอุปกรณ์นี้","success");
        renderRoute();
      }
      return;
    }
    const ios=/iphone|ipad|ipod/i.test(navigator.userAgent||"");
    if(ios)toast("บน iPhone/iPad: แตะปุ่มแชร์ แล้วเลือก “เพิ่มไปยังหน้าจอโฮม”","success");
    else toast("เปิดเมนูของเบราว์เซอร์ แล้วเลือก “ติดตั้งแอป” หรือ “Add to Home screen”","success");
  });
}
function bindPwaRuntime(){
  if("serviceWorker" in navigator){
    const register=()=>navigator.serviceWorker.register("./sw.js?v="+encodeURIComponent(APP_VERSION),{scope:"./",updateViaCache:"none"}).catch(err=>console.error("PWA service worker",err));
    if(document.readyState==="complete")register();
    else window.addEventListener("load",register,{once:true});
  }
  window.addEventListener("beforeinstallprompt",event=>{
    event.preventDefault();
    state.installPrompt=event;
    state.pwaInstalled=false;
    localStorage.removeItem("lao_pwa_installed");
    if(state.user&&routeName()==="overview")renderRoute();
  });
  window.addEventListener("appinstalled",()=>{
    localStorage.setItem("lao_pwa_installed","1");
    state.pwaInstalled=true;
    state.installPrompt=null;
    if(state.user&&routeName()==="overview")renderRoute();
  });
}
async function signInWithGoogle(){
  const btn=q("[data-google-signin]");if(!btn)return;
  const remember=q('#signin-form input[name="remember_login"]');
  if(remember&&remember.checked)localStorage.setItem("lao_remember_login","1");
  else localStorage.removeItem("lao_remember_login");
  setBusy(btn,true,"กำลังเปิด Google...");
  const redirectPath=location.pathname.endsWith("/")?location.pathname:location.pathname.replace(/\/[^/]*$/,"/");
  const res=await supabase.auth.signInWithOAuth({
    provider:"google",
    options:{
      redirectTo:new URL(redirectPath,location.origin).href,
      queryParams:{prompt:"select_account"}
    }
  });
  if(res.error){
    setBusy(btn,false);
    toast("เข้าสู่ระบบด้วย Google ไม่สำเร็จ: "+res.error.message,"error");
  }
}

function isTouchDevice(){
  const hasTouch=("ontouchstart" in window)||Number(navigator.maxTouchPoints||0)>0;
  const coarse=Boolean(window.matchMedia&&window.matchMedia("(any-pointer: coarse)").matches);
  const fine=Boolean(window.matchMedia&&window.matchMedia("(any-pointer: fine)").matches);
  const compactViewport=Math.min(window.innerWidth||9999,window.innerHeight||9999)<=900;
  return Boolean(hasTouch&&coarse&&!fine&&compactViewport);
}
function applyInputDeviceUi(){
  const touchOnly=isTouchDevice();
  document.documentElement.classList.toggle("is-touch-device",touchOnly);
  qa("[data-manual-refresh]").forEach(btn=>{
    btn.hidden=touchOnly;
    btn.setAttribute("aria-hidden",touchOnly?"true":"false");
    if(touchOnly)btn.tabIndex=-1;
    else btn.removeAttribute("tabindex");
  });
  return touchOnly;
}
function bindManualRefresh(){
  if(applyInputDeviceUi())return;
  qa("[data-manual-refresh]").forEach(btn=>{
    if(btn.dataset.bound==="1")return;
    btn.dataset.bound="1";
    btn.addEventListener("click",async()=>{
      if(state.lecImporting){toast("กำลังนำเข้า LEC กรุณารอจนกว่าระบบจะแจ้งว่าเสร็จ","error");return;}
      setBusy(btn,true,"");
      btn.classList.add("is-refreshing");
      btn.setAttribute("aria-label","กำลังรีเฟรช");
      if(await forceRefreshCurrentPage()===false){
        setBusy(btn,false);
        btn.classList.remove("is-refreshing");
        btn.setAttribute("aria-label","รีเฟรชข้อมูลและโหลดระบบล่าสุด");
      }
    });
  });
}

// Recreate the per-school caches, filters and pending requests together. loadContext
// reads the saved selection only after rechecking the user's active memberships.
function reopenSchool(){
  const main=q("#main");
  if(main){main.inert=true;main.textContent="กำลังโหลดข้อมูลสถานศึกษา...";}
  const route=["students","attendance","assessment","personnel","academics","teacher-work"].includes(routeName())?routeName():"overview";
  history.replaceState(null,"",location.pathname+"#/"+route);
  location.reload();
}
function allowContextChange(){
  const form=q("#assessment-book-form");
  if(state.lecImporting||state.timetableAutosaveInFlight||state.timetableSaving||form?.dataset.saving){
    toast("กำลังบันทึกข้อมูล โปรดรอให้เสร็จก่อนเปลี่ยนหน้า","error");
    return false;
  }
  if(state.timetableDirty&&!confirm("มีการแก้ไขตารางสอนที่ยังไม่ได้บันทึก ต้องการทิ้งร่างและเปลี่ยนหน้าหรือไม่?"))return false;
  if(form?.dataset.unsaved&&!confirm("มีคะแนนหรือผลประเมินที่ยังไม่ได้บันทึก ต้องการทิ้งการแก้ไขหรือไม่?"))return false;
  if(form?.dataset.unsaved){delete form.dataset.unsaved;form.dataset.discarded="1";}
  state.timetableDirty=false;
  return true;
}
function bindStaticUI(){
  q("#signin-form").addEventListener("submit",signIn);
  const googleBtn=q("[data-google-signin]");
  if(googleBtn)googleBtn.addEventListener("click",signInWithGoogle);
  bindPasswordToggles();
  /* password toggles are bound once by bindPasswordToggles */
  qa("[data-password-toggle]").filter(button=>button.dataset.bound!=="1").forEach(button=>button.addEventListener("click",()=>{
    const field=button.closest(".input-with-action, .password-field");
    const input=field&&field.querySelector("[data-password-input]");
    if(!input)return;
    const show=input.type==="password";
    input.type=show?"text":"password";
    button.classList.toggle("is-visible",show);
    button.setAttribute("aria-pressed",String(show));
    button.setAttribute("aria-label",show?"ซ่อนรหัสผ่าน":"แสดงรหัสผ่าน");
  }));
  qa("[data-view-mode]").forEach(button=>button.addEventListener("click",()=>{
    if(!state.isPlatformAdmin||state.viewMode===button.dataset.viewMode)return;
    state.viewMode=button.dataset.viewMode==="admin"?"admin":"user";
    localStorage.setItem("lao_view_mode",state.viewMode);
    reopenSchool();
  }));
  const sidebar=q("#sidebar"),scrim=q("[data-scrim]");
  q("[data-sidebar-open]").addEventListener("click",()=>{sidebar.classList.add("open");scrim.classList.add("show");});
  const close=()=>{sidebar.classList.remove("open");scrim.classList.remove("show");};
  q("[data-sidebar-close]").addEventListener("click",close);
  scrim.addEventListener("click",close);
  window.addEventListener("hashchange",()=>{if(!location.hash.startsWith("#/academics/classes")){state.classProgramEditMode=false;state.classStageFilter="";}if(!location.hash.startsWith("#/academics/subjects")){state.subjectEditMode=false;state.subjectCopyYearId="";}if(state.user)renderRoute();else showAuth();close();});
  q("[data-signout]")?.addEventListener("click",()=>{
    void signOutHere();
  });
  const profileButton=q(".profile-btn");
  if(profileButton)profileButton.addEventListener("click",()=>{location.hash="#/profile";});
  q("#tenant-select").addEventListener("change",async e=>{
    const value=e.target.value;
    if(!allowContextChange()){
      renderTenants();
      return;
    }
    if(state.isPlatformAdmin&&state.viewMode==="admin"){
      const id=value.startsWith("admin:")?value.slice(6):"";
      if(id&&!state.adminSchools.some(s=>s.id===id)){renderTenants();return;}
      if(id)localStorage.setItem("lao_admin_school",id);
      else localStorage.removeItem("lao_admin_school");
    }else{
      const m=state.memberships.find(x=>x.id===value&&x.status==="active");
      if(!m){renderTenants();return;}
      localStorage.setItem("lao_current_membership",m.id);
    }
    reopenSchool();
  });
}


function joinPositionOptions(selected){
  const rows=[
    ["director","ผู้อำนวยการสถานศึกษา"],
    ["deputy","รองผู้อำนวยการสถานศึกษา"],
    ["teacher","ครู"],
    ["educational_staff","บุคลากรทางการศึกษา"],
    ["support_staff","เจ้าหน้าที่ / บุคลากรสนับสนุน"],
    ["employee","พนักงานจ้าง"],
    ["__custom__","ระบุเอง"]
  ];
  return rows.map(([v,l])=>'<option value="'+v+'" '+(selected===v?"selected":"")+'>'+l+'</option>').join("");
}
function joinAcademicStandingOptions(selected){
  const rows=[
    ["","ไม่มี / ไม่ระบุ"],
    ["ครูผู้ช่วย","ครูผู้ช่วย"],
    ["ครู","ครู"],
    ["ครูชำนาญการ","ครูชำนาญการ"],
    ["ครูชำนาญการพิเศษ","ครูชำนาญการพิเศษ"],
    ["ครูเชี่ยวชาญ","ครูเชี่ยวชาญ"],
    ["ครูเชี่ยวชาญพิเศษ","ครูเชี่ยวชาญพิเศษ"],
    ["__custom__","ระบุเอง"]
  ];
  return rows.map(([v,l])=>'<option value="'+v+'" '+(selected===v?"selected":"")+'>'+l+'</option>').join("");
}
function joinPositionData(choice,custom){
  const map={
    director:{personnel_type:"executive",position_title:"ผู้อำนวยการสถานศึกษา"},
    deputy:{personnel_type:"executive",position_title:"รองผู้อำนวยการสถานศึกษา"},
    teacher:{personnel_type:"teacher",position_title:"ครู"},
    educational_staff:{personnel_type:"educational_staff",position_title:"บุคลากรทางการศึกษา"},
    support_staff:{personnel_type:"support_staff",position_title:"เจ้าหน้าที่ / บุคลากรสนับสนุน"},
    employee:{personnel_type:"contract_employee",position_title:"พนักงานจ้าง"}
  };
  if(choice==="__custom__")return {personnel_type:"other",position_title:String(custom||"").trim()};
  return map[choice]||{personnel_type:"other",position_title:String(custom||"").trim()};
}
function publicJoinStatusHtml(request,schoolName){
  if(!request)return "";
  if(request.status==="pending_review"){
    return '<div class="join-status-card waiting"><div class="join-status-icon">⏳</div><h2>ส่งคำขอแล้ว</h2><p>ยืนยันอีเมลเรียบร้อย และส่งคำขอเข้าร่วม <strong>'+esc(schoolName||"สถานศึกษา")+'</strong> แล้ว</p><div class="join-step-list"><span class="done">✓ ยืนยันอีเมลแล้ว</span><span class="done">✓ ส่งข้อมูลแล้ว</span><span class="current">3 รอฝ่ายบุคลากร / School Admin ตรวจสอบ</span></div><div class="notice">ไม่ต้องสมัครซ้ำ เมื่อผู้เกี่ยวข้องอนุมัติแล้วจึงสามารถเข้าใช้ SMIS ของโรงเรียนได้</div></div>';
  }
  if(request.status==="approved"){
    return '<div class="join-status-card approved"><div class="join-status-icon">✓</div><h2>อนุมัติแล้ว</h2><p>บัญชีของคุณได้รับอนุมัติและเชื่อมกับทะเบียนบุคลากรของ <strong>'+esc(schoolName||"สถานศึกษา")+'</strong> แล้ว</p><button class="primary-btn wide" type="button" data-join-enter-app>เข้าสู่ระบบ SMIS</button></div>';
  }
  if(request.status==="rejected"){
    return '<div class="join-status-card rejected"><div class="join-status-icon">!</div><h2>คำขอยังไม่ได้รับอนุมัติ</h2><p>'+esc(request.rejection_reason||"กรุณาติดต่อฝ่ายบุคลากรของโรงเรียนเพื่อตรวจสอบข้อมูล")+'</p><button class="secondary-btn wide" type="button" data-join-reapply>ตรวจข้อมูลและยื่นใหม่</button></div>';
  }
  return '<div class="join-status-card"><h2>สถานะคำขอ</h2><p>'+esc(request.status||"-")+'</p></div>';
}
async function renderPublicPersonnelJoin(token,session=null,forceForm=false){
  const box=q("#personnel-join-screen"); if(!box)return;
  box.classList.remove("hidden");
  box.innerHTML='<div class="loading-inline"><span class="spinner"></span>กำลังตรวจสอบลิงก์...</div>';

  const infoRes=await supabase.rpc("lao_public_personnel_join_link",{p_token:token});
  if(infoRes.error){
    box.innerHTML='<div class="form-heading"><h2>เปิดลิงก์ไม่สำเร็จ</h2><p>'+esc(infoRes.error.message)+'</p></div>';
    return;
  }
  const info=infoRes.data||{};

  if(session&&session.user){
    const myRes=await supabase.rpc("lao_my_personnel_join_request",{p_token:token});
    if(!myRes.error&&myRes.data&&!forceForm){
      const statusHtml=publicJoinStatusHtml(myRes.data,info.school_name);
      box.innerHTML=statusHtml;
      const enter=q("[data-join-enter-app]",box);
      if(enter)enter.addEventListener("click",async()=>{
        clearPersonnelJoinQuery();
        await showApp(session);
      });
      const reapply=q("[data-join-reapply]",box);
      if(reapply)reapply.addEventListener("click",()=>renderPublicPersonnelJoin(token,session,true));
      return;
    }
  }

  if(!info.valid){
    const msg=info.reason==="closed"?"ขณะนี้โรงเรียนปิดรับคำขอเข้าร่วมผ่านลิงก์นี้ กรุณาติดต่อฝ่ายบุคลากร":info.reason==="expired"?"ลิงก์เชิญนี้หมดอายุแล้ว กรุณาขอลิงก์ใหม่จากโรงเรียน":info.reason==="school_inactive"?"สถานศึกษานี้ยังไม่พร้อมใช้งาน":"ไม่พบลิงก์รับสมัครนี้";
    box.innerHTML='<div class="join-status-card rejected"><div class="join-status-icon">!</div><h2>ยังไม่เปิดรับสมัคร</h2><p>'+esc(msg)+'</p></div>';
    return;
  }

  if(!session||!session.user){
    box.innerHTML='<div class="form-heading"><p class="eyebrow">PERSONNEL JOIN</p><h2>เข้าร่วม '+esc(info.school_name||"สถานศึกษา")+'</h2><p>กรอกอีเมลของคุณ ระบบจะส่งลิงก์ยืนยันไปยังอีเมลก่อนให้กรอกข้อมูลบุคลากร</p></div>'+
      '<div class="join-flow-steps"><span class="current">1 ยืนยันอีเมล</span><span>2 กรอกข้อมูล</span><span>3 รออนุมัติ</span></div>'+
      '<button type="button" class="google-signin-btn wide" data-join-google>สมัครด้วย Google (แนะนำ)</button>'+
      '<p class="google-login-note">หรือรับลิงก์ยืนยันทางอีเมล</p>'+
      '<form id="personnel-join-email-form" class="auth-form"><label class="form-field"><span>อีเมล <span class="required-mark">*</span></span><input name="email" type="email" autocomplete="email" required placeholder="name@example.com"></label><button class="primary-btn wide" type="submit">ส่งลิงก์ยืนยันอีเมล</button></form>'+
      '<p class="google-login-note">ใช้ลิงก์ที่ได้รับทางอีเมลเพื่อยืนยันว่าอีเมลนี้เป็นของคุณจริง จากนั้นระบบจะพากลับมากรอกข้อมูลต่อ</p>';
    q("[data-join-google]",box)?.addEventListener("click",async e=>{
      const btn=e.currentTarget;setBusy(btn,true,"กำลังเปิด Google...");
      const redirect=new URL(location.pathname,location.origin);
      redirect.searchParams.set("personnel_join",token);
      const res=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:redirect.href,queryParams:{prompt:"select_account"}}});
      if(res.error){setBusy(btn,false);toast("เข้าด้วย Google ไม่สำเร็จ: "+res.error.message,"error");}
    });
    const form=q("#personnel-join-email-form",box);
    form.addEventListener("submit",async e=>{
      e.preventDefault();
      const fd=new FormData(form),btn=form.querySelector("button[type=submit]");
      const email=String(fd.get("email")||"").trim().toLowerCase();
      const redirect=new URL(location.pathname,location.origin);
      redirect.searchParams.set("personnel_join",token);
      setBusy(btn,true,"กำลังส่ง...");
      const res=await supabase.auth.signInWithOtp({
        email,
        options:{emailRedirectTo:redirect.href,shouldCreateUser:true}
      });
      setBusy(btn,false);
      if(res.error){toast(authMessage(res.error.message),"error");return;}
      box.innerHTML='<div class="join-status-card waiting"><div class="join-status-icon">✉</div><h2>ส่งลิงก์ยืนยันแล้ว</h2><p>กรุณาเปิดอีเมล <strong>'+esc(email)+'</strong> แล้วกดลิงก์ยืนยัน จากนั้นจะกลับมาที่ SMIS เพื่อกรอกข้อมูลต่อ</p><div class="notice">หากไม่พบอีเมล ให้ตรวจโฟลเดอร์ Spam/Junk และรอสักครู่ก่อนส่งซ้ำ</div></div>';
    });
    return;
  }

  const email=session.user.email||"";
  const meta=session.user.user_metadata||{};
  const providers=(session.user.app_metadata&&session.user.app_metadata.providers)||[];
  const hasGoogle=Array.isArray(providers)&&providers.includes("google");
  const needsPassword=!hasGoogle&&meta.lao_personnel_join_password_set!==true;
  // อีเมลตรงกับทะเบียน = เข้าร่วมได้เลย ไม่ต้องรออนุมัติ
  const claim=await supabase.rpc("lao_claim_personnel_by_email",{p_token:token,p_dry_run:true});
  const matched=!claim.error&&claim.data&&claim.data.matched?claim.data:null;
  const joinByEmail=async()=>{
    const done=await supabase.rpc("lao_claim_personnel_by_email",{p_token:token,p_dry_run:false});
    if(done.error||!done.data||!done.data.joined){toast(done.error?done.error.message:"เชื่อมบัญชีไม่สำเร็จ กรุณาโหลดหน้าใหม่","error");return false;}
    toast("เข้าร่วมแล้ว ยินดีต้อนรับ "+done.data.name,"success");
    clearPersonnelJoinQuery();
    await showApp(session);
    return true;
  };
  if(matched&&!needsPassword&&await joinByEmail())return;
  const customPrefix=meta.prefix&&!["นาย","นาง","นางสาว"].includes(meta.prefix)?String(meta.prefix):"";
  box.innerHTML='<div class="form-heading"><p class="eyebrow">PERSONNEL JOIN</p><h2>ข้อมูลผู้สมัคร</h2><p>อีเมลได้รับการยืนยันแล้ว กรุณากรอกข้อมูลตามจริง ฝ่ายบุคลากรหรือ School Admin จะตรวจสอบและสามารถแก้ไขก่อนอนุมัติ</p></div>'+
    '<div class="join-flow-steps"><span class="done">✓ ยืนยันอีเมล</span><span class="current">2 กรอกข้อมูล</span><span>3 รออนุมัติ</span></div>'+
    '<div class="join-verified-email"><div><small>อีเมลที่ยืนยันแล้ว</small><strong>'+esc(email)+'</strong></div><button type="button" class="text-btn" data-join-use-other>ใช้อีเมลอื่น</button></div>'+
    '<form id="personnel-join-profile-form" class="auth-form public-application-form">'+
      '<div class="responsive-form-grid">'+
        '<label class="form-field compact-field">คำนำหน้า<select name="prefix" data-join-prefix><option value="">ไม่ระบุ</option>'+["นาย","นาง","นางสาว"].map(x=>'<option '+(meta.prefix===x?"selected":"")+'>'+x+'</option>').join("")+'<option value="__custom__" '+(customPrefix?"selected":"")+'>อื่น ๆ (ระบุเอง)</option></select></label>'+
        '<label class="form-field'+(customPrefix?"":" hidden")+'" data-join-prefix-wrap><span>ระบุคำนำหน้า</span><input name="prefix_custom" maxlength="40" placeholder="เช่น ว่าที่ร้อยตรี ดร." value="'+esc(customPrefix)+'"></label>'+
        '<label class="form-field"><span>ชื่อ <span class="required-mark">*</span></span><input name="first_name_th" required autocomplete="given-name" value="'+esc(meta.first_name_th||meta.given_name||"")+'"></label>'+
        '<label class="form-field"><span>นามสกุล <span class="required-mark">*</span></span><input name="last_name_th" required autocomplete="family-name" value="'+esc(meta.last_name_th||meta.family_name||"")+'"></label>'+
        (needsPassword?'<div class="span-all join-password-section"><strong>ตั้งรหัสผ่านสำหรับเข้าใช้ครั้งถัดไป</strong><p>อย่างน้อย 8 ตัวอักษร หลังได้รับอนุมัติสามารถใช้ร่วมกับอีเมลนี้เพื่อเข้าสู่ระบบได้</p><div class="responsive-form-grid"><label class="form-field"><span>รหัสผ่าน <span class="required-mark">*</span></span><div class="input-with-action"><input name="join_password" type="password" minlength="8" required autocomplete="new-password" data-password-input><button class="password-toggle" type="button" data-password-toggle aria-label="แสดงรหัสผ่าน" aria-pressed="false"><svg class="eye-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.7"/></svg><svg class="eye-closed" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 6.2A10 10 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.8M6.1 6.1C3.8 7.8 2.5 12 2.5 12s3.4 6 9.5 6c1.7 0 3.2-.5 4.5-1.2"/><path d="M9.9 9.9A3 3 0 0 0 14.1 14.1"/></svg></button></div></label><label class="form-field"><span>ยืนยันรหัสผ่าน <span class="required-mark">*</span></span><div class="input-with-action"><input name="join_password_confirm" type="password" minlength="8" required autocomplete="new-password" data-password-input><button class="password-toggle" type="button" data-password-toggle aria-label="แสดงรหัสผ่าน" aria-pressed="false"><svg class="eye-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.7"/></svg><svg class="eye-closed" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 6.2A10 10 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.8M6.1 6.1C3.8 7.8 2.5 12 2.5 12s3.4 6 9.5 6c1.7 0 3.2-.5 4.5-1.2"/><path d="M9.9 9.9A3 3 0 0 0 14.1 14.1"/></svg></button></div></label></div></div>':'')+
      '</div>'+
      '<button class="primary-btn wide" type="submit">'+(matched?"ยืนยันเข้าร่วม":"ส่งคำขอเข้าร่วมโรงเรียน")+'</button>'+
    '</form>';
  if(matched){
    q(".form-heading p:last-child",box).textContent="พบชื่อของคุณในทะเบียน: "+matched.name+" ตั้งรหัสผ่านแล้วเข้าใช้ได้ทันที";
    qa(".responsive-form-grid > label",box).forEach(el=>{if(!el.closest(".join-password-section")){el.classList.add("hidden");qa("input,select",el).forEach(x=>x.required=false);}});
  }

  const useOther=q("[data-join-use-other]",box);
  if(useOther)useOther.addEventListener("click",async()=>{
    try{await supabase.auth.signOut({scope:"local"});}catch(_){}
    clearLaoAuthSession();
    state.session=state.user=null;
    await renderPublicPersonnelJoin(token,null);
  });

  const form=q("#personnel-join-profile-form",box);
  bindPasswordToggles(form);
  const prefixSel=q("[data-join-prefix]",form),prefixWrap=q("[data-join-prefix-wrap]",form);
  prefixSel.addEventListener("change",()=>{
    const custom=prefixSel.value==="__custom__";
    prefixWrap.classList.toggle("hidden",!custom);
    if(custom)q("input",prefixWrap).focus();
  });
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(form),btn=form.querySelector("button[type=submit]");
    const joinPassword=String(fd.get("join_password")||"");
    const joinPasswordConfirm=String(fd.get("join_password_confirm")||"");
    if(needsPassword&&joinPassword.length<8){toast("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร","error");return;}
    if(needsPassword&&joinPassword!==joinPasswordConfirm){toast("รหัสผ่านทั้งสองช่องไม่ตรงกัน","error");return;}
    setBusy(btn,true,"กำลังส่งคำขอ...");
    if(needsPassword){
      const passRes=await supabase.auth.updateUser({password:joinPassword,data:{lao_personnel_join_password_set:true}});
      if(passRes.error){setBusy(btn,false);toast(authMessage(passRes.error.message),"error");return;}
    }
    if(matched){if(!await joinByEmail())setBusy(btn,false);return;}
    const res=await supabase.rpc("lao_submit_personnel_join_request",{
      p_token:token,
      p_prefix:String(fd.get(fd.get("prefix")==="__custom__"?"prefix_custom":"prefix")||"").trim()||null,
      p_first_name_th:String(fd.get("first_name_th")||"").trim(),
      p_last_name_th:String(fd.get("last_name_th")||"").trim()
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("ส่งคำขอแล้ว รอฝ่ายบุคลากรตรวจสอบ","success");
    await renderPublicPersonnelJoin(token,session);
  });
}
async function showPersonnelJoin(session){
  const token=personnelJoinToken();
  if(!token)return;
  setBootStatus("กำลังตรวจสอบคำเชิญ...",62,"ตรวจสอบข้อมูลสำหรับเข้าร่วมสถานศึกษา");
  state.session=session||null;
  state.user=session&&session.user||null;
  q("#app-shell").classList.add("hidden");
  q("#auth-screen").classList.remove("hidden");
  const signin=q("#signin-form"),adminApp=q("#school-admin-application"),joinBox=q("#personnel-join-screen");
  if(signin)signin.classList.add("hidden");
  if(adminApp)adminApp.classList.add("hidden");
  if(joinBox)joinBox.classList.remove("hidden");
  await renderPublicPersonnelJoin(token,session||null);
  setBootStatus("พร้อมใช้งาน",100,"เปิดหน้าคำเชิญเรียบร้อยแล้ว");
  window.setTimeout(dismissBootScreen,90);
}

async function renderPublicSchoolAdminApplication(token){
  const box=q("#school-admin-application"); if(!box)return;
  box.classList.remove("hidden");
  box.innerHTML='<div class="loading-inline"><span class="spinner"></span>กำลังตรวจสอบลิงก์...</div>';
  const res=await supabase.rpc("lao_public_school_admin_link_status",{p_token:token});
  if(res.error){box.innerHTML='<div class="form-heading"><h2>ไม่สามารถเปิดคำเชิญได้</h2><p>'+esc(res.error.message)+'</p></div>';return;}
  const info=res.data||{};
  if(!info.valid){
    const msg=info.reason==="closed"?"ผู้ดูแลแพลตฟอร์มปิดรับคำขอผ่านลิงก์นี้แล้ว":info.reason==="expired"?"ลิงก์คำเชิญนี้หมดอายุแล้ว":"ไม่พบลิงก์คำเชิญ";
    box.innerHTML='<div class="form-heading"><h2>ลิงก์ไม่พร้อมใช้งาน</h2><p>'+esc(msg)+'</p></div><a class="secondary-btn wide" href="#/overview">กลับหน้าเข้าสู่ระบบ</a>';return;
  }
  box.innerHTML='<div class="form-heading"><p class="eyebrow">School Admin application</p><h2>ยื่นคำขอเป็น School Admin</h2><p>กรอกข้อมูลตามจริงและแนบเอกสารยืนยัน Platform Admin จะตรวจเอกสารก่อนส่งคำเชิญบัญชี SMIS</p></div><div class="notice warning"><strong>ต้องมีเอกสารยืนยัน</strong><br>รองรับ PDF, JPG, PNG ขนาดไม่เกิน 10 MB เช่น หนังสือมอบหมาย คำสั่ง หรือหลักฐานสิทธิ์ดูแลระบบสถานศึกษา</div><form id="school-admin-application-form" class="auth-form public-application-form"><input type="hidden" name="token" value="'+esc(token)+'"><div class="responsive-form-grid"><label class="form-field">อีเมล <span class="required-mark">*</span><input name="email" type="email" required autocomplete="email"></label><label class="form-field">เบอร์โทรศัพท์<input name="phone" type="tel" autocomplete="tel" inputmode="tel"></label><label class="form-field compact-field">คำนำหน้า<select name="prefix"><option value="">ไม่ระบุ</option><option>นาย</option><option>นาง</option><option>นางสาว</option></select></label><label class="form-field">ชื่อ <span class="required-mark">*</span><input name="first_name_th" required autocomplete="given-name"></label><label class="form-field">นามสกุล <span class="required-mark">*</span><input name="last_name_th" required autocomplete="family-name"></label><label class="form-field">อปท. ตามเอกสาร <span class="required-mark">*</span><input name="claimed_organization_name" required></label><label class="form-field span-all">สถานศึกษาตามเอกสาร <span class="required-mark">*</span><input name="claimed_school_name" required></label><label class="form-field span-all">หมายเหตุ<textarea name="applicant_note" rows="3"></textarea></label><label class="form-field span-all verification-upload">เอกสารยืนยัน <span class="required-mark">*</span><input name="document" type="file" required accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"><small>ต้องแนบเอกสารก่อนส่งคำขอ</small></label></div><button class="primary-btn wide" type="submit">ส่งคำขอให้ Platform Admin ตรวจสอบ</button></form>';
  const form=q("#school-admin-application-form");
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const btn=form.querySelector("button[type=submit]"),fd=new FormData(form);
    setBusy(btn,true,"กำลังส่งคำขอ...");
    const submit=await supabase.functions.invoke("lao-school-admin-apply",{body:fd});
    setBusy(btn,false);
    if(submit.error){toast(await readFunctionError(submit.error),"error");return;}
    box.innerHTML='<div class="application-success"><div class="success-mark">✓</div><h2>ส่งคำขอแล้ว</h2><p>Platform Admin จะตรวจเอกสารก่อน หากอนุมัติ ระบบจะส่งคำเชิญ SMIS ไปยังอีเมลที่ระบุ</p><a class="secondary-btn wide" href="#/overview">กลับหน้าเข้าสู่ระบบ</a></div>';
  });
}
function bindOverview(){
  bindAvatarFallback(q(".workspace-home")||document);
  const btn=q("[data-platform-self-school]"); if(!btn)return;
  btn.addEventListener("click",async()=>{
    setBusy(btn,true,"กำลังเตรียม...");
    const res=await supabase.rpc("lao_platform_begin_school_onboarding");
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    localStorage.setItem("lao_view_mode","user");state.viewMode="user";
    await loadContext();location.hash="#/lec";
  });
}

async function signIn(event){
  event.preventDefault();
  const form=event.currentTarget,btn=form.querySelector("button[type=submit]"),fd=new FormData(form);
  const email=String(fd.get("email")).trim();
  const remember=fd.get("remember_login")==="on";
  if(remember){
    localStorage.setItem("lao_remember_login","1");
    localStorage.setItem("lao_saved_email",email);
  }else{
    localStorage.removeItem("lao_remember_login");
    localStorage.removeItem("lao_saved_email");
  }
  setBusy(btn,true,"กำลังเข้าสู่ระบบ...");
  const res=await supabase.auth.signInWithPassword({email:email,password:String(fd.get("password"))});
  setBusy(btn,false);
  if(res.error){toast(authMessage(res.error.message),"error");return;}
  toast("เข้าสู่ระบบสำเร็จ","success");
}
function authMessage(m){
  if(/invalid login credentials/i.test(m))return "อีเมลหรือรหัสผ่านไม่ถูกต้อง";
  if(/already registered/i.test(m))return "อีเมลนี้มีบัญชีอยู่แล้ว";
  return m||"ไม่สามารถดำเนินการได้";
}

async function ensureProfile(){
  const m=(state.user&&state.user.user_metadata)||{};
  const res=await supabase.rpc("lao_ensure_profile",{
    p_prefix:m.prefix||null,p_first_name_th:m.first_name_th||null,p_last_name_th:m.last_name_th||null,
    p_display_name:m.display_name||null,p_phone:m.phone||null
  });
  if(res.error)throw res.error;
}
async function loadOrganizations(){
  const res=await supabase.from("lao_organizations").select("id,name_th,name_en").eq("is_active",true).order("name_th");
  if(res.error)throw res.error;
  state.organizations=res.data||[];
}
async function loadSchools(orgId){
  if(!orgId){state.schools=[];return [];}
  const res=await supabase.from("lao_schools").select("id,organization_id,name_th,name_en,slug").eq("organization_id",orgId).eq("is_active",true).order("name_th");
  if(res.error)throw res.error;
  state.schools=res.data||[];
  return state.schools;
}
async function loadAdminSchools(){
  if(!state.isPlatformAdmin){state.adminSchools=[];state.adminSchool=null;return;}
  const res=await supabase.from("lao_schools")
    .select("id,organization_id,code,name_th,name_en,short_name,slug,phone,email,website_url,address_text,is_active,source_system,lec_synced_at,lec_source_file_name,lao_organizations(id,name_th,name_en)")
    .order("name_th");
  if(res.error)throw res.error;
  state.adminSchools=res.data||[];
  const saved=localStorage.getItem("lao_admin_school");
  state.adminSchool=state.adminSchools.find(s=>s.id===saved)||null;
}
function attendanceNoticeRoute(n){
  if(n?.entity_type!=="attendance_room")return "";
  const [grade,room]=String(n.entity_id||"").split("|");
  return room?"#/attendance/"+encodeURIComponent(grade)+"/"+encodeURIComponent(room):"";
}
// แถบแจ้งเตือนบนหน้าจอเมื่อมีคนฝากเช็กชื่อ
function showAttendanceBanner(){
  const note=(state.notifications||[]).find(n=>!n.read_at&&attendanceNoticeRoute(n));
  let banner=q("[data-att-banner]");
  if(!note){banner?.remove();return;}
  if(!banner){banner=document.createElement("div");banner.className="att-banner";banner.dataset.attBanner="";banner.setAttribute("role","alert");document.body.appendChild(banner);}
  if(banner.dataset.note===String(note.id)+note.created_at)return;
  banner.dataset.note=String(note.id)+note.created_at;
  banner.innerHTML='<div><strong>🔔 '+esc(note.title)+'</strong><small>'+esc(note.body||"")+'</small></div><button type="button" class="primary-btn" data-att-go>เช็กชื่อ</button><button type="button" class="secondary-btn" data-att-dismiss>ปิด</button>';
  const read=async()=>{
    banner.remove();
    note.read_at=new Date().toISOString();refreshHeader();
    await supabase.from("lao_notifications").update({read_at:note.read_at}).eq("id",note.id).eq("user_id",state.user.id);
  };
  q("[data-att-dismiss]",banner).addEventListener("click",()=>{void read().then(showAttendanceBanner);});
  q("[data-att-go]",banner).addEventListener("click",async()=>{
    const route=attendanceNoticeRoute(note);
    await read();
    if(location.hash===route)await renderRoute();else location.hash=route;
  });
}
async function loadNotifications(){
  if(!state.user){state.notifications=[];showAttendanceBanner();return;}
  const res=await supabase.from("lao_notifications")
    .select("id,organization_id,school_id,notification_type,title,body,entity_type,entity_id,created_at,read_at")
    .eq("user_id",state.user.id).order("created_at",{ascending:false}).limit(100);
  if(res.error)throw res.error;
  state.notifications=res.data||[];
  showAttendanceBanner();
  if(!state.pushSynced&&pushEnabled()){state.pushSynced=true;savePushSubscription().catch(()=>{state.pushSynced=false;});}
}
async function loadPersonnelWorkCounts(){
  const school=currentSchool();
  if(!school){
    state.personnelWork={can_review:false,can_manage_intake:false,can_assign_authority:false,pending_join_requests:0};
    return state.personnelWork;
  }
  const res=await supabase.rpc("lao_personnel_work_counts",{p_school_id:school.id});
  if(res.error){
    state.personnelWork={can_review:false,can_manage_intake:false,can_assign_authority:false,pending_join_requests:0};
    return state.personnelWork;
  }
  state.personnelWork=res.data||{can_review:false,can_manage_intake:false,can_assign_authority:false,pending_join_requests:0};
  return state.personnelWork;
}
async function loadAcademicWorkCounts(){
  const school=currentSchool();
  const empty={can_manage:false,pending_teaching_workloads:0,my_returned_workloads:0,attention_count:0};
  if(!school||!canViewAcademic()){
    state.academicWork=empty;
    return state.academicWork;
  }
  const res=await supabase.rpc("lao_academic_work_counts",{p_school_id:school.id});
  if(res.error){
    state.academicWork=empty;
    return state.academicWork;
  }
  state.academicWork=res.data||empty;
  return state.academicWork;
}
// กลับเข้าแอปแล้ว focus, visibility และตัวจับเวลายิงพร้อมกันได้: โหลดรอบเดียว
let attentionLoadedAt=0;
async function refreshAttentionState(){
  if(!state.user||personnelJoinToken()||Date.now()-attentionLoadedAt<5000)return;
  attentionLoadedAt=Date.now();
  try{
    await Promise.all([loadNotifications(),loadPersonnelWorkCounts(),loadAcademicWorkCounts(),loadWorkAuthorityAccess()]);
    refreshHeader();
  }catch(_){}
}
function bindAttentionRefresh(){
  window.addEventListener("focus",()=>{void refreshAttentionState();});
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden)void refreshAttentionState();
  });
  window.setInterval(()=>{void refreshAttentionState();},60000);
  navigator.serviceWorker?.addEventListener("message",event=>{
    if(event.data?.type!=="smis-open"||!String(event.data.hash).startsWith("#/"))return;
    location.hash=event.data.hash;
    void refreshAttentionState();
  });
  window.setInterval(()=>{
    if(state.user&&!document.hidden&&!personnelJoinToken())loadNotifications().then(refreshHeader).catch(()=>{});
  },20000);
}

async function loadSchoolSetupStatus(){
  const m=state.currentMembership;
  if(!m||m.status!=="active"||!roleCodes(m).includes("school_admin")||!m.school_id){state.schoolSetup=null;return null;}
  const res=await supabase.rpc("lao_school_setup_status",{p_school_id:m.school_id});
  if(res.error)throw res.error;
  state.schoolSetup=res.data||null;
  return state.schoolSetup;
}
async function loadContext(){
  setBootStatus("กำลังตรวจสอบสิทธิ์บัญชี...",50,"ตรวจสอบอีเมลและสิทธิ์เข้าใช้งาน");
  const [emailGate,adminRes,accessRes]=await Promise.all([
    supabase.rpc("lao_email_is_authorized"),
    supabase.rpc("lao_is_platform_admin"),
    supabase.rpc("lao_has_lao_access")
  ]);
  if(emailGate.error)throw emailGate.error;
  if(emailGate.data!==true)throw new Error("LAO_EMAIL_NOT_AUTHORIZED");

  setBootStatus("กำลังตรวจสอบบทบาทผู้ใช้...",58,"ตรวจสอบขอบเขตการบริหารและสิทธิ์ของบัญชี");
  if(adminRes.error)throw adminRes.error;
  state.isPlatformAdmin=adminRes.data===true;
  if(accessRes.error)throw accessRes.error;
  if(accessRes.data!==true)throw new Error("LAO_ACCESS_REQUIRED");
  localStorage.removeItem("lao_legacy_session_rejected");

  setBootStatus("กำลังโหลดข้อมูลผู้ใช้...",68,"เตรียมโปรไฟล์และข้อมูลบัญชี");
  await ensureProfile();
  const [profileRes,invitationRes,memRes]=await Promise.all([
    supabase.from("lao_profiles").select("*").eq("user_id",state.user.id).maybeSingle(),
    supabase.rpc("lao_my_pending_invitation"),
    supabase.from("lao_memberships").select("id,user_id,organization_id,school_id,requested_role_code,request_note,status,requested_at,reviewed_at,lao_organizations(id,name_th,name_en),lao_schools(id,name_th,name_en,slug),lao_membership_roles(lao_roles(code,name_th))").eq("user_id",state.user.id).order("requested_at",{ascending:false})
  ]);
  if(profileRes.error)throw profileRes.error;
  state.profile=profileRes.data;

  setBootStatus("กำลังโหลดสิทธิ์และสถานศึกษา...",76,"ตรวจสอบคำเชิญ บทบาท และสถานศึกษาที่เข้าถึงได้");
  if(invitationRes.error)throw invitationRes.error;
  state.pendingInvitation=invitationRes.data||null;
  if(memRes.error)throw memRes.error;
  state.memberships=memRes.data||[];
  const active=state.memberships.filter(m=>m.status==="active"),saved=localStorage.getItem("lao_current_membership");
  state.currentMembership=active.find(m=>m.id===saved)||active[0]||null;

  setBootStatus("กำลังเตรียมข้อมูลสถานศึกษา...",84,"โหลดหน่วยงาน โรงเรียน และการแจ้งเตือน");
  await Promise.all([loadOrganizations(),loadAdminSchools(),loadNotifications()]);
  if(state.isPlatformAdmin){
    const savedView=localStorage.getItem("lao_view_mode");
    state.viewMode=savedView==="user"?"user":"admin";
    ensureAdminNavigation();
  }else{
    state.viewMode="user";
  }

  setBootStatus("กำลังเตรียมพื้นที่ทำงาน...",92,"ตรวจสอบการตั้งค่าและงานที่ต้องดำเนินการ");
  await Promise.all([loadSchoolSetupStatus(),loadPersonnelWorkCounts(),loadAcademicWorkCounts(),loadWorkAuthorityAccess()]);
  refreshHeader();
  renderTenants();
}
function refreshHeader(){
  syncPushBell();
  const name=displayName();
  q("[data-profile-name]").textContent=name;
  const topAvatar=q("[data-avatar]");
  if(topAvatar){
    topAvatar.innerHTML=avatarHtml(name,"topbar-avatar-media");
    bindAvatarFallback(topAvatar);
  }
  const schoolMode=isSchoolAdminContext();
  const schoolRoleText=roleCodes(state.currentMembership).map(code=>roleLabels[code]||code).join(" · ");
  q("[data-profile-role]").textContent=isPlatformAdminMode()
    ?"ผู้ดูแลแพลตฟอร์ม"
    :schoolMode
      ?(schoolRoleText||"ผู้ดูแลสถานศึกษา")
      :state.currentMembership?roleNames():state.pendingInvitation&&state.pendingInvitation.status==="onboarding"?"รอนำเข้า LEC":state.pendingInvitation?"รอยืนยันบัญชี":"ยังไม่มีสิทธิ์";

  const switcher=q("[data-view-switch]");
  if(switcher)switcher.classList.toggle("hidden",!state.isPlatformAdmin);
  qa("[data-view-mode]").forEach(button=>{
    button.classList.toggle("active",button.dataset.viewMode===state.viewMode);
    if(button.dataset.viewMode==="user"){
      button.textContent=state.isPlatformAdmin?"School":((roleCodes(state.currentMembership).includes("school_admin")||(state.pendingInvitation&&state.pendingInvitation.role_code==="school_admin"))?"School":"User");
      button.setAttribute("aria-label",button.textContent);
    }else{
      button.textContent="Platform";
      button.setAttribute("aria-label","Platform Admin");
    }
  });

  const adminMode=isPlatformAdminMode();
  qa("[data-admin-menu]").forEach(item=>{
    item.classList.toggle("hidden",!(adminMode||schoolMode));
  });

  qa("[data-lec-menu]").forEach(item=>{
    const approvedFirstSchoolAdmin=Boolean(
      state.viewMode==="user" &&
      state.pendingInvitation &&
      state.pendingInvitation.status==="onboarding" &&
      state.pendingInvitation.invitation_mode==="platform_first_admin" &&
      state.pendingInvitation.role_code==="school_admin"
    );
    item.classList.toggle("hidden",!(approvedFirstSchoolAdmin||schoolMode));
  });

  qa("[data-platform-menu]").forEach(item=>item.classList.toggle("hidden",!adminMode));

  const usersLink=q('[data-route="users"]');
  if(usersLink)usersLink.classList.toggle("hidden",!(adminMode||(schoolMode&&schoolSetupReady())));

  const personnelGroupVisible=hasPersonnelGroupResponsibility();
  const personnelLinks=qa("[data-personnel-menu]");
  personnelLinks.forEach(item=>item.classList.toggle("hidden",!personnelGroupVisible));
  const personnelLink=q('[data-route="personnel"][data-personnel-menu]');
  if(personnelLink){
    const personnelBadge=q("[data-personnel-badge]",personnelLink);
    const pending=Number(state.personnelWork&&state.personnelWork.pending_join_requests||0);
    if(personnelBadge){
      personnelBadge.textContent=String(pending);
      personnelBadge.classList.toggle("hidden",!(personnelGroupVisible&&state.personnelWork&&state.personnelWork.can_review&&pending>0));
    }
  }

  q('[data-attendance-menu]')?.classList.toggle("hidden",!canTakeAttendance());

  const studentLink=q('[data-route="students"][data-student-menu]');
  if(studentLink)studentLink.classList.toggle("hidden",!canViewStudentDirectory());

  const workAuthorityLink=q('[data-route="work-authorities"][data-work-authority-menu]');
  if(workAuthorityLink){
    // หน้าบุคคลมีลิงก์นี้อยู่แล้ว เมนูข้างแสดงเฉพาะผู้ที่เข้าหน้าบุคคลไม่ได้
    workAuthorityLink.classList.toggle("hidden",!(state.workAuthorityAccess&&state.workAuthorityAccess.can_view)||personnelGroupVisible);
  }

  const academicGroupVisible=hasAcademicGroupResponsibility();
  const academicGroup=q("[data-academic-group]");
  if(academicGroup){
    academicGroup.classList.toggle("hidden",!academicGroupVisible);
    const badge=q("[data-academic-badge]",academicGroup);
    const attention=Number(state.academicWork&&state.academicWork.attention_count||0);
    if(badge){
      badge.textContent=String(attention);
      badge.classList.toggle("hidden",!(academicGroupVisible&&attention>0));
    }
  }

  const teacherWorkLink=q('[data-route="teacher-work"][data-teacher-work-menu]');
  if(teacherWorkLink)teacherWorkLink.classList.toggle("hidden",!hasMyWorkWorkspace());

  const setupLink=q('[data-route="setup"]');
  if(setupLink)setupLink.innerHTML="<span>"+dashIcon("sliders")+"</span>"+(adminMode?"ตั้งค่าระบบ":"ตั้งค่าสถานศึกษา");

  const unreadTotal=state.notifications.filter(n=>!n.read_at).length;
  qa("[data-notification-count]").forEach(notif=>{
    notif.textContent=unreadTotal>99?"99+":String(unreadTotal);
    notif.classList.toggle("hidden",unreadTotal===0);
  });

  const nav=q(".nav-list");
  if(nav&&state.isPlatformAdmin){
    nav.querySelectorAll("[data-full-admin]").forEach(item=>item.classList.toggle("hidden",!adminMode));
  }
  qa("[data-nav-section]").forEach(head=>{
    let visible=false;
    for(let el=head.nextElementSibling;el&&!el.hasAttribute("data-nav-section");el=el.nextElementSibling){
      if(!el.classList.contains("hidden"))visible=true;
    }
    head.classList.toggle("hidden",!visible);
  });
}

function ensureAdminNavigation(){
  const nav=q(".nav-list");
  if(!nav||nav.querySelector("[data-full-admin]"))return;
  const items=[
    ["documents","📄","เอกสารและไฟล์"],
    ["website","🌐","เว็บไซต์สถานศึกษา"],["forms","☑","แบบฟอร์มและงาน"],["reports","📊","รายงานและ Dashboard"]
  ];
  items.forEach(item=>{
    const link=document.createElement("a");
    link.href="#/"+item[0];link.dataset.route=item[0];link.dataset.fullAdmin="";
    link.innerHTML="<span>"+item[1]+"</span>"+item[2];
    nav.appendChild(link);
  });
}

function renderTenants(){
  const select=q("#tenant-select");
  if(state.isPlatformAdmin&&state.viewMode==="admin"){
    if(!state.adminSchools.length){
      select.innerHTML='<option value="">ยังไม่มีสถานศึกษาในระบบ</option>';return;
    }
    select.innerHTML='<option value="">ทุกสถานศึกษา · เลือกโรงเรียนเมื่อต้องการจัดการ</option>'+
      state.adminSchools.map(s=>'<option value="admin:'+esc(s.id)+'">'+esc((s.lao_organizations&&s.lao_organizations.name_th? s.lao_organizations.name_th+" · ":"")+s.name_th)+'</option>').join("");
    select.value=state.adminSchool?"admin:"+state.adminSchool.id:"";
    return;
  }
  const active=state.memberships.filter(m=>m.status==="active");
  if(!active.length){select.innerHTML=state.pendingInvitation&&state.pendingInvitation.status==="onboarding"?'<option value="">รอนำเข้า LEC เพื่อสร้างสถานศึกษา</option>':'<option value="">ยังไม่มีสิทธิ์สถานศึกษา</option>';return;}
  select.innerHTML=active.map(m=>{
    const name=m.lao_schools&&m.lao_schools.name_th||m.lao_organizations&&m.lao_organizations.name_th||"สิทธิ์ระดับองค์กร";
    return '<option value="'+esc(m.id)+'">'+esc(name)+'</option>';
  }).join("");
  if(state.currentMembership)select.value=state.currentMembership.id;
}

function adminOverviewHtml(){
  const tenant=(currentSchool()&&currentSchool().name_th)||(currentOrg()&&currentOrg().name_th)||"ยังไม่เลือกสถานศึกษา";
  const active=state.memberships.filter(m=>m.status==="active").length;
  const pending=state.memberships.filter(m=>m.status==="pending").length;
  return '<section class="system-banner"><div><span class="badge">Admin Console</span><h2>ศูนย์ควบคุม SMIS</h2><p>มุมมองนี้แสดงสถานะระบบ โครงสร้างข้อมูล และเครื่องมือสำหรับผู้ดูแลแพลตฟอร์มหลัก</p></div></section>'+
  '<section class="stats-grid">'+
  '<article class="stat-card"><span class="stat-icon">🏫</span><div><small>บริบทปัจจุบัน</small><strong>'+esc(tenant)+'</strong><p>เลือกสถานศึกษาเพื่อบริหารข้อมูลเฉพาะแห่ง</p></div></article>'+
  '<article class="stat-card"><span class="stat-icon">👥</span><div><small>Membership ที่ใช้งาน</small><strong>'+active+'</strong><p>สิทธิ์ที่อนุมัติแล้ว</p></div></article>'+
  '<article class="stat-card"><span class="stat-icon">⏳</span><div><small>คำขอรออนุมัติ</small><strong>'+pending+'</strong><p>ตรวจสอบจากเมนูผู้ใช้และสิทธิ์</p></div></article>'+
  '</section>'+
  '<section class="content-grid"><article class="panel"><div class="panel-head"><div><p class="eyebrow">System setup</p><h2>งานของผู้ดูแลหลัก</h2></div></div><ol class="setup-list">'+
  '<li><span>1</span><div><strong>School Admin คนแรก</strong><small>เชิญด้วยอีเมล โดยยังไม่กรอกข้อมูล อปท. หรือสถานศึกษา</small></div><em>เชิญผู้ดูแล</em></li>'+
  '<li><span>2</span><div><strong>นำเข้า LEC ครั้งแรก</strong><small>School Admin ยืนยันบัญชีแล้วนำเข้า LEC เพื่อสร้าง อปท. และสถานศึกษา</small></div><em>อัตโนมัติ</em></li>'+
  '<li><span>3</span><div><strong>ข้อมูลนักเรียน</strong><small>ทุกปี/ภาคเรียนอัปเดตจาก XLS/XLSX ของ LEC โดยรักษาประวัติเดิม</small></div><em>Source of Truth</em></li>'+
  '<li><span>4</span><div><strong>Google Drive</strong><small>เชื่อมบัญชีแยกตามโรงเรียน</small></div><em>พร้อมใช้งาน</em></li></ol></article>'+
  '<article class="panel"><div class="panel-head"><div><p class="eyebrow">System status</p><h2>สถานะทางเทคนิค</h2></div></div><ul class="status-list">'+
  '<li><span>✓</span><div><strong>Supabase ISSQL</strong><small>ใช้ namespace lao_ แยกจากระบบเดิม</small></div><span class="pill success">พร้อม</span></li>'+
  '<li><span>✓</span><div><strong>RLS / Role + Scope</strong><small>แยกสิทธิ์ตาม อปท. และสถานศึกษา</small></div><span class="pill success">พร้อม</span></li>'+
  '<li><span>✓</span><div><strong>Audit Log</strong><small>รองรับการตรวจสอบเหตุการณ์สำคัญ</small></div><span class="pill success">พร้อม</span></li>'+
  '<li><span>✓</span><div><strong>Google OAuth</strong><small>ใช้สำหรับเชื่อม Drive ของแต่ละโรงเรียน</small></div><span class="pill success">พร้อม</span></li></ul></article></section>';
}

function workspaceRecentStorageKey(){
  const school=currentSchool();
  return "lao_recent_workspace_"+(school&&school.id||"global");
}
function workspaceRecentRouteInfo(hash){
  const h=String(hash||"");
  const rules=[
    ["#/teacher-work/subject-group","งานกลุ่มสาระ","🧩"],
    ["#/teacher-work","งานของฉัน","👩‍🏫"],
    ["#/academic-group","กลุ่มบริหารงานวิชาการ","📚"],
    ["#/academics/my-courses","หลักสูตรรายวิชาที่ฉันสอน","📘"],
    ["#/academics/timetable","จัดตารางสอน","🗓"],
    ["#/academics/workload","ภาระงานสอน","📚"],
    ["#/academics/subjects","โครงสร้างหลักสูตรและเวลาเรียน","📘"],
    ["#/academics/classes","ระดับชั้นและห้อง","🏫"],
    ["#/academics/time-frames","กรอบเวลาเรียน","⏱"],
    ["#/academics/programs","โปรแกรมที่ใช้ในปีนี้","⭐"],
    ["#/academics/periods","ปีการศึกษา / ภาคเรียน","🗓"],
    ["#/academics","โครงสร้างและตั้งค่าวิชาการ","📚"],
    ["#/assessment","การวัดผลรายวิชา","📝"],
    ["#/personnel/homeroom","แต่งตั้งครูประจำชั้น/ครูที่ปรึกษา","🏫"],
    ["#/personnel/requests","คำขอบุคลากร","👥"],
    ["#/personnel/registry","ทะเบียนบุคลากร","👥"],
    ["#/personnel","กลุ่มบริหารงานบุคคล","👥"],
    ["#/students","นักเรียน","🎓"],
    ["#/attendance","เช็กชื่อ","✅"],
    ["#/work-authorities","ผู้รับผิดชอบและการมอบหมายงาน","🛡"],
    ["#/users","ผู้ใช้และสิทธิ์","🔐"],
    ["#/setup","ตั้งค่าสถานศึกษา","⚙"],
    ["#/lec","นำเข้าข้อมูล LEC","⬆"]
  ];
  const found=rules.find(([prefix])=>h.startsWith(prefix));
  return found?{label:found[1],icon:found[2]}:{label:"งานล่าสุด",icon:"↗"};
}
function rememberRecentWorkspaceRoute(route){
  if(!state.user||state.viewMode!=="user")return;
  if(["overview","profile","notifications","membership","activate"].includes(route))return;
  const hash=location.hash||("#/"+route);
  if(!hash.startsWith("#/"))return;
  const info=workspaceRecentRouteInfo(hash);
  try{
    localStorage.setItem(workspaceRecentStorageKey(),JSON.stringify({hash,label:info.label,icon:info.icon,at:Date.now()}));
  }catch(_){}
}
const DASH_ICONS={
  home:'<path d="M3 11l9-8 9 8M5 10v11h14V10"/>',
  book:'<path d="M4 19.5V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14"/>',
  cap:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5M22 9v5"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5c2.1.8 3.5 2.8 3.5 5.5"/>',
  school:'<path d="M3 21h18M5 21V10M19 21V10M2 10l10-7 10 7M9 21v-6h6v6"/>',
  shield:'<path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  sliders:'<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  upload:'<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>',
  bell:'<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8M10 21h4"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  calendar:'<path d="M4 6h16v15H4zM4 10h16M8 3v5M16 3v5"/>',
  check:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>'
};
const DASH_APP_ICONS={"academic-group":"book",students:"cap",attendance:"check",personnel:"users",organization:"school",users:"shield",setup:"sliders",lec:"upload",notifications:"bell",profile:"user",membership:"key","teacher-work":"edit"};
function dashIcon(name){
  return '<svg class="dash-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(DASH_ICONS[name]||DASH_ICONS.edit)+'</svg>';
}
function dashTaskIcon(route){
  const h=String(route||"");
  const rules=[["#/setup","sliders"],["#/personnel","users"],["#/academics","book"],["#/notifications","bell"],["#/students","cap"],["#/attendance","check"]];
  const found=rules.find(([prefix])=>h.startsWith(prefix));
  return dashIcon(found?found[1]:"edit");
}
// ไอคอนเมนูข้างใช้ชุดเดียวกับการ์ดหน้าหลักและเมนูกลุ่มงาน
const NAV_ICONS={"#/overview":"home","#/notifications":"bell","#/teacher-work":"edit","#/organization":"school","#/users":"shield","#/lec":"upload","#/personnel":"users","#/personnel/registry":"user","#/work-authorities":"key","#/students":"cap","#/attendance":"check","#/academic-group":"book","#/academics":"sliders","#/setup":"sliders"};
function decorateSidebarIcons(){
  qa(".nav-list a[href]").forEach(a=>{
    const slot=a.querySelector("span"),name=NAV_ICONS[a.getAttribute("href")];
    if(slot&&name)slot.innerHTML=dashIcon(name);
  });
}
function workspaceAppItems(unreadCount,pendingJoin,pendingTeaching,assessmentAttention=0){
  const school=currentSchool();
  const schoolAdmin=isSchoolAdminContext();
  const items=[
    {icon:"👤",title:"โปรไฟล์ของฉัน",desc:"ข้อมูลส่วนตัวและภาระงานสอนของฉัน",route:"#/profile",key:"profile"}
  ];
  if(hasMyWorkWorkspace())items.push({
    icon:"👩‍🏫",
    title:"งานของฉัน",
    desc:"งานครูผู้สอน · ครูประจำชั้น · งานกลุ่มสาระตามบทบาทที่ได้รับ",
    route:"#/teacher-work",
    routes:["#/teacher-work","#/academics/my-courses","#/assessment"],
    key:"teacher-work"
  });
  if(canTakeAttendance())items.push({icon:"✅",title:"เช็กชื่อ",desc:"เช็กชื่อนักเรียนรายวัน",route:"#/attendance",key:"attendance"});
  if(canViewStudentDirectory())items.push({icon:"🎓",title:"นักเรียน",desc:"ค้นหาและดูข้อมูลนักเรียนตามสิทธิ์",route:"#/students",key:"students"});
  if(hasAcademicGroupResponsibility())items.push({
    icon:"📚",
    title:"กลุ่มบริหารงานวิชาการ",
    desc:"ข้อมูลกลาง กรอบงาน การตรวจสอบ และการอนุมัติของฝ่ายวิชาการ",
    route:"#/academic-group",
    routes:["#/academic-group","#/academics"],
    key:"academic-group",
    badge:Number(pendingTeaching||0)+Number(assessmentAttention||0)
  });
  if(hasPersonnelGroupResponsibility())items.push({icon:"👥",title:"กลุ่มบริหารงานบุคคล",desc:"ข้อมูลกลางบุคลากร กรอบอัตรากำลัง การรับเข้า และงานอนุมัติ",route:"#/personnel",routes:["#/personnel"],key:"personnel",badge:Number(pendingJoin||0)});
  if(schoolAdmin)items.push({icon:"⬆",title:"นำเข้าข้อมูล LEC",desc:"อัปเดตข้อมูลต้นทางของสถานศึกษา",route:"#/lec",key:"lec"});
  if(schoolAdmin)items.push({icon:"⚙",title:"ตั้งค่าสถานศึกษา",desc:"ข้อมูลกลางและการเชื่อมบริการของโรงเรียน",route:"#/setup",key:"setup"});
  if(schoolAdmin&&schoolSetupReady())items.push({icon:"🔐",title:"ผู้ใช้และสิทธิ์",desc:"จัดการบัญชีและสิทธิ์ภายในโรงเรียน",route:"#/users",key:"users"});
  items.push({icon:"🔔",title:"การแจ้งเตือน",desc:"รายการที่เกี่ยวข้องกับบัญชีของฉัน",route:"#/notifications",key:"notifications",badge:Number(unreadCount||0)});
  items.push({icon:"🔑",title:"สิทธิ์ของฉัน",desc:"ดูสถานศึกษาและบทบาทที่ได้รับ",route:"#/membership",key:"membership"});
  return items.filter(item=>school||["profile","notifications","membership"].includes(item.key));
}
function workspaceRecentItem(apps){
  let recent=null;
  try{recent=JSON.parse(localStorage.getItem(workspaceRecentStorageKey())||"null");}catch(_){}
  if(!recent||!recent.hash)return null;
  const allowed=(apps||[]).some(app=>{
    const routes=[app.route].concat(app.routes||[]);
    return routes.some(route=>recent.hash===route||recent.hash.startsWith(route+"/"));
  });
  if(!allowed)return null;
  return {...workspaceRecentRouteInfo(recent.hash),...recent};
}



function teacherWorkRouteState(){
  const hash=location.hash||"#/teacher-work";
  if(/^#\/teacher-work\/subject-group/i.test(hash)){
    const raw=hash.includes("?")?hash.slice(hash.indexOf("?")+1):"";
    const params=new URLSearchParams(raw);
    return {mode:"subject-group",learningArea:params.get("area")||null};
  }
  return {mode:"dashboard",learningArea:null};
}
function teacherWorkDutyCard(icon,title,desc,route,status){
  if(route){
    return '<a class="teacher-duty-card active" href="'+esc(route)+'"><span class="teacher-duty-icon">'+icon+'</span><div><strong>'+esc(title)+'</strong><p>'+esc(desc)+'</p></div><em>เปิด →</em></a>';
  }
  return '<article class="teacher-duty-card planned"><span class="teacher-duty-icon">'+icon+'</span><div><strong>'+esc(title)+'</strong><p>'+esc(desc)+'</p></div><em>'+esc(status||"เตรียมเชื่อม")+'</em></article>';
}
function subjectGroupRoleLabel(group){
  return group&&group.is_head?"หัวหน้ากลุ่มสาระ":"สมาชิกกลุ่มสาระ";
}
function subjectGroupTaskStatusLabel(status){
  return ({
    assigned:"มอบหมายแล้ว",
    in_progress:"กำลังดำเนินการ",
    submitted:"รอตรวจยืนยัน",
    returned:"ส่งกลับแก้ไข",
    confirmed:"ยืนยันแล้ว",
    cancelled:"ยกเลิก"
  })[status]||status||"-";
}
function subjectGroupTaskStatusClass(status){
  return status==="confirmed"?"success":status==="submitted"?"warning":status==="returned"?"danger":status==="in_progress"?"primary":"neutral";
}
async function loadSubjectGroupWorkspace(learningArea=null,yearIdOverride=undefined){
  const school=currentSchool();
  if(!school)return null;
  const yearId=yearIdOverride!==undefined?yearIdOverride:(state.subjectGroupYearId||state.academicYearId||null);
  const res=await academicReadWithRetry(()=>supabase.rpc("lao_my_subject_group_workspace",{
    p_school_id:school.id,
    p_academic_year_id:yearId,
    p_learning_area:learningArea||null
  }));
  if(res.error)throw res.error;
  state.subjectGroupData=res.data||{};
  state.subjectGroupYearId=state.subjectGroupData.selected_year_id||yearId||null;
  return state.subjectGroupData;
}
function subjectGroupDashboardCardsHtml(data){
  const groups=data&&data.groups||[];
  if(!groups.length)return "";
  return '<section class="teacher-duty-section subject-group-dashboard-section">'+
    '<div class="workspace-section-head"><div><p class="eyebrow">SUBJECT GROUP</p><h2>งานกลุ่มสาระ</h2><p>สมาชิกมาจากภาระงานสอนที่อนุมัติแล้ว หัวหน้ากลุ่มสาระมีเครื่องมือตรวจยืนยันและมอบหมายงานเพิ่มตามสิทธิ์</p></div></div>'+
    '<div class="subject-group-rows">'+groups.map(group=>{
      const qarea=encodeURIComponent(group.learning_area||"");
      const attention=Number(group.pending_confirmations||0);
      const mine=Number(group.my_open_tasks||0);
      const notes=[subjectGroupRoleLabel(group)];
      if(mine)notes.push("งานของฉัน "+mine.toLocaleString("th-TH"));
      if(attention)notes.push("รอตรวจ "+attention.toLocaleString("th-TH"));
      return '<a class="subject-group-row '+(group.is_head?"head":"member")+'" href="#/teacher-work/subject-group?area='+qarea+'">'+
        '<span class="subject-group-row-icon">'+dashIcon("users")+'</span>'+
        '<span class="subject-group-row-copy"><strong>'+esc(group.learning_area)+'</strong><small>'+esc(notes.join(" · "))+'</small></span>'+
        '<em aria-hidden="true">→</em>'+
      '</a>';
    }).join("")+'</div>'+
  '</section>';
}
function subjectGroupYearSelectHtml(data){
  const years=data&&data.years||[];
  if(!years.length)return "";
  return '<label class="subject-group-year-select"><span>ปีการศึกษา</span><select data-subject-group-year>'+
    years.map(y=>'<option value="'+esc(y.id)+'" '+(y.id===data.selected_year_id?"selected":"")+'>'+esc(y.year_be)+(y.is_current?" · ปัจจุบัน":"")+'</option>').join("")+
  '</select></label>';
}
function subjectGroupTaskCardHtml(task,detail){
  const mine=Boolean(task.is_mine),head=Boolean(detail&&detail.can_confirm);
  const due=task.due_on?thaiDate(task.due_on):"ไม่กำหนดวันส่ง";
  let actions="";
  if(mine&&["assigned","returned"].includes(task.status)){
    actions+='<button type="button" class="secondary-btn compact-btn" data-subject-task-action="start" data-task-id="'+esc(task.id)+'">เริ่มทำ</button>';
    actions+='<button type="button" class="primary-btn compact-btn" data-subject-task-action="submit" data-task-id="'+esc(task.id)+'">ส่งให้หัวหน้าตรวจ</button>';
  }else if(mine&&task.status==="in_progress"){
    actions+='<button type="button" class="primary-btn compact-btn" data-subject-task-action="submit" data-task-id="'+esc(task.id)+'">ส่งให้หัวหน้าตรวจ</button>';
  }
  if(head&&task.status==="submitted"){
    actions+='<button type="button" class="secondary-btn compact-btn danger-text" data-subject-task-action="return" data-task-id="'+esc(task.id)+'">ส่งกลับแก้ไข</button>';
    actions+='<button type="button" class="primary-btn compact-btn" data-subject-task-action="confirm" data-task-id="'+esc(task.id)+'">ยืนยันงาน</button>';
  }
  if(detail&&detail.can_delegate&&!["confirmed","cancelled"].includes(task.status)){
    actions+='<button type="button" class="text-btn danger-text" data-subject-task-action="cancel" data-task-id="'+esc(task.id)+'">ยกเลิกงาน</button>';
  }
  return '<article class="subject-group-task-card '+esc(task.status||"")+'">'+
    '<div class="subject-group-task-head"><div><strong>'+esc(task.title)+'</strong><small>'+esc(task.assigned_name||"")+' · '+esc(due)+'</small></div><span class="pill '+subjectGroupTaskStatusClass(task.status)+'">'+esc(subjectGroupTaskStatusLabel(task.status))+'</span></div>'+
    (task.details?'<p>'+esc(task.details)+'</p>':'')+
    (task.submission_note?'<div class="subject-task-note submitted"><strong>ข้อความจากสมาชิก</strong><span>'+esc(task.submission_note)+'</span></div>':'')+
    (task.review_note?'<div class="subject-task-note returned"><strong>ผลการตรวจ</strong><span>'+esc(task.review_note)+'</span></div>':'')+
    (actions?'<div class="subject-group-task-actions">'+actions+'</div>':'')+
  '</article>';
}
function subjectGroupWorkspaceHtml(data){
  const d=data&&data.detail;
  if(!d)return '<section class="panel"><div class="empty-state compact-empty"><div class="empty-icon">🧩</div><h3>ยังไม่มีงานกลุ่มสาระในปีการศึกษานี้</h3><p>ระบบจะแสดงเมื่อมีภาระงานสอนที่อนุมัติแล้ว หรือได้รับแต่งตั้งเป็นหัวหน้ากลุ่มสาระ</p></div></section>';
  const groups=data.groups||[],tasks=d.tasks||[],members=d.members||[],stats=d.stats||{};
  const groupTabs=groups.map(g=>'<a class="'+(g.learning_area===d.learning_area?"active":"")+'" href="#/teacher-work/subject-group?area='+encodeURIComponent(g.learning_area||"")+'">'+esc(g.learning_area)+(g.is_head?' <b>หัวหน้า</b>':'')+'</a>').join("");
  const memberOptions=members.map(m=>'<option value="'+esc(m.personnel_id)+'">'+esc(m.full_name)+(m.position_title?' · '+esc(m.position_title):'')+'</option>').join("");
  return '<section class="teacher-work-page subject-group-workspace">'+
    '<section class="teacher-work-hero panel"><div><p class="eyebrow">MY SUBJECT GROUP WORK</p><h2>'+esc(d.learning_area)+'</h2><p>งานกลุ่มสาระเป็นพื้นที่ทำงานของสมาชิก ไม่ใช่หน้าตั้งค่ากลางของฝ่ายวิชาการ หัวหน้ากลุ่มสาระใช้มอบหมาย ติดตาม และยืนยันงานของสมาชิก</p></div><div class="subject-group-hero-side"><span class="pill '+(d.is_head?"success":"neutral")+'">'+esc(d.is_head?"หัวหน้ากลุ่มสาระ":"สมาชิกกลุ่มสาระ")+'</span>'+subjectGroupYearSelectHtml(data)+'</div></section>'+
    '<nav class="subject-group-tabs" aria-label="กลุ่มสาระของฉัน">'+groupTabs+'</nav>'+
    '<section class="subject-group-kpis">'+
      '<article><small>สมาชิก</small><strong>'+Number(stats.member_count||0).toLocaleString("th-TH")+'</strong><span>คน</span></article>'+
      '<article><small>งานของฉันที่ต้องทำ</small><strong>'+Number(stats.my_open_count||0).toLocaleString("th-TH")+'</strong><span>งาน</span></article>'+
      '<article class="'+(Number(stats.submitted_count||0)>0&&d.can_confirm?"needs-action":"")+'"><small>รอตรวจยืนยัน</small><strong>'+Number(stats.submitted_count||0).toLocaleString("th-TH")+'</strong><span>งาน</span></article>'+
      '<article><small>ยืนยันแล้ว</small><strong>'+Number(stats.confirmed_count||0).toLocaleString("th-TH")+'</strong><span>งาน</span></article>'+
    '</section>'+
    (d.can_delegate?'<details class="panel subject-group-assign-panel"><summary><div><strong>＋ มอบหมายงานสมาชิก</strong><small>เลือกได้เฉพาะสมาชิกที่มีภาระสอนในกลุ่มสาระนี้</small></div><span>เปิดแบบฟอร์ม</span></summary><form class="subject-group-task-form" data-subject-group-task-form>'+
      '<label><span>สมาชิก <i>*</i></span><select name="assigned_to" required><option value="">เลือกสมาชิก</option>'+memberOptions+'</select></label>'+
      '<label class="subject-task-title"><span>ชื่องาน <i>*</i></span><input name="title" maxlength="180" required placeholder="เช่น จัดทำข้อสอบกลางภาค"></label>'+
      '<label><span>กำหนดส่ง</span>'+buddhistDateControlHtml("due_on","")+'</label>'+
      '<label class="subject-task-details"><span>รายละเอียด</span><textarea name="details" rows="3" maxlength="1200" placeholder="ระบุสิ่งที่ต้องดำเนินการหรือหลักฐานที่ต้องส่ง"></textarea></label>'+
      '<div class="subject-task-form-actions"><button type="submit" class="primary-btn">มอบหมายงาน</button></div>'+
    '</form></details>':'')+
    '<section class="panel subject-group-task-section"><div class="panel-head"><div><h2>'+(d.can_confirm?"งานของสมาชิก":"งานที่ได้รับมอบหมาย")+'</h2><p class="panel-sub">'+(d.can_confirm?"งานที่สมาชิกส่งตรวจจะถูกดันขึ้นด้านบนอัตโนมัติ":"แสดงเฉพาะงานของคุณในกลุ่มสาระนี้")+'</p></div><span class="pill neutral">'+tasks.length.toLocaleString("th-TH")+' งาน</span></div>'+
      (tasks.length?'<div class="subject-group-task-list">'+tasks.map(t=>subjectGroupTaskCardHtml(t,d)).join("")+'</div>':'<div class="empty-state compact-empty"><div class="empty-icon">✓</div><h3>ยังไม่มีงานค้าง</h3><p>เมื่อหัวหน้ากลุ่มสาระมอบหมายงาน รายการจะปรากฏที่นี่</p></div>')+
    '</section>'+
    (d.can_delegate?'<section class="panel subject-group-member-section"><div class="panel-head"><div><h2>สมาชิกกลุ่มสาระ</h2><p class="panel-sub">รายชื่อมาจากภาระงานสอนที่อนุมัติแล้ว ไม่ต้องเพิ่มสมาชิกซ้ำ</p></div><span>'+members.length.toLocaleString("th-TH")+' คน</span></div><div class="subject-group-member-grid">'+members.map(m=>
      '<article><div><strong>'+esc(m.full_name)+'</strong><small>'+esc(m.position_title||"ครู")+'</small></div><div><span>'+Number(m.subject_count||0).toLocaleString("th-TH")+' วิชา</span><span>'+Number(m.class_count||0).toLocaleString("th-TH")+' ห้อง</span><span class="'+(Number(m.submitted_task_count||0)>0?"attention":"")+'">'+Number(m.submitted_task_count||0).toLocaleString("th-TH")+' รอตรวจ</span></div></article>'
    ).join("")+'</div></section>':'')+
  '</section>';
}
function teacherWorkAssignmentContextHtml(items,type){
  const rows=Array.isArray(items)?items:[];
  if(!rows.length)return "";
  if(type==="homeroom"){
    return '<div class="profile-assignment-chips">'+rows.map(x=>
      '<span class="important">'+
        esc(profileAssignmentRoleLabel(x.assignment_role))+' · '+esc(x.class_short)+
        (x.program_code?' · '+esc(x.program_code):'')+
        (x.is_primary?' · หลัก':'')+
      '</span>'
    ).join("")+'</div>';
  }
  const merged=new Map();
  rows.forEach(x=>{
    const key=[x.subject_code||"",x.subject_name,x.class_short].join("|");
    if(!merged.has(key))merged.set(key,{...x,terms:new Set()});
    merged.get(key).terms.add(x.term_no);
  });
  return '<ul class="teaching-list">'+[...merged.values()].map(x=>
    '<li><span><strong>'+esc(x.subject_name)+' · '+esc(x.class_short)+'</strong><small>'+esc(x.subject_code||"")+'</small></span><em>ภาค '+esc([...x.terms].sort().join(", "))+'</em></li>'
  ).join("")+'</ul>';
}
async function teacherWorkHtml(){
  if(!hasMyWorkWorkspace()){
    return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>ยังไม่มีงานส่วนบุคคลในบริบทนี้</h3><p>ระบบจะแสดงงานตามบทบาทและขอบเขตที่ได้รับมอบหมาย</p></div></section>';
  }
  const school=currentSchool(),route=teacherWorkRouteState();
  let subjectData=null;
  try{subjectData=await loadSubjectGroupWorkspace(route.learningArea);}catch(e){console.warn("subject group workspace",e);}
  if(route.mode==="subject-group")return subjectGroupWorkspaceHtml(subjectData||{});

  let assignmentData={};
  try{
    const res=await supabase.rpc("lao_my_profile_assignments",{p_school_id:school.id});
    if(res.error)throw res.error;
    assignmentData=res.data||{};
  }catch(e){
    console.warn("my work assignments",e);
  }

  const homerooms=Array.isArray(assignmentData.homerooms)?assignmentData.homerooms:[];
  const teaching=Array.isArray(assignmentData.teaching)?assignmentData.teaching:[];
  const groups=subjectData&&Array.isArray(subjectData.groups)?subjectData.groups:[];
  const hasHomeroom=homerooms.length>0;
  const hasTeaching=teaching.length>0;
  const hasSubjectGroups=groups.length>0;
  const hasAnyWork=hasHomeroom||hasTeaching||hasSubjectGroups;

  return '<section class="teacher-work-page">'+
    (hasHomeroom?'<section class="teacher-duty-section"><div class="workspace-section-head"><div><p class="eyebrow">HOMEROOM</p><h2>งานครูประจำชั้น / ครูที่ปรึกษา</h2><p>มาจากการแต่งตั้งของกลุ่มบริหารงานบุคคล</p></div></div>'+
      teacherWorkAssignmentContextHtml(homerooms,"homeroom")+
      '</section>':'')+
    (hasTeaching?'<section class="teacher-duty-section"><div class="workspace-section-head"><div><p class="eyebrow">TEACHER</p><h2>งานครูผู้สอน</h2><p>มาจากภาระงานสอนที่ฝ่ายวิชาการอนุมัติแล้ว</p></div></div>'+
      teacherWorkAssignmentContextHtml(teaching,"teaching")+
      '<div class="teacher-duty-grid">'+
        teacherWorkDutyCard(dashIcon("book"),"รายวิชาและโครงสร้างคะแนนของฉัน","จัดทำหลักสูตรรายวิชา หน่วยการเรียนรู้ ตัวชี้วัด และโครงสร้างคะแนน แล้วส่งตรวจ","#/academics/my-courses")+
        teacherWorkDutyCard(dashIcon("edit"),"บันทึกคะแนนและผลการเรียน","ดำเนินการวัดผลตั้งแต่กิจกรรม/เครื่องมือ บันทึกคะแนน ตรวจคะแนนขาด จนส่งฝ่ายวิชาการ","#/assessment")+
      '</div></section>':'')+
    subjectGroupDashboardCardsHtml(subjectData||{})+
    (!hasAnyWork?'<section class="panel"><div class="empty-state compact-empty"><div class="empty-icon">✓</div><h3>ยังไม่มีงานที่ได้รับมอบหมาย</h3><p>เมื่อฝ่ายบุคคลแต่งตั้งครูประจำชั้น ฝ่ายวิชาการอนุมัติภาระงานสอน หรือมีงานกลุ่มสาระ ระบบจะแสดงที่หน้านี้อัตโนมัติ</p></div></section>':'')+
  '</section>';
}
function bindTeacherWork(){
  const year=q("[data-subject-group-year]");
  if(year)year.addEventListener("change",()=>{
    state.subjectGroupYearId=year.value||null;
    state.subjectGroupData=null;
    renderRoute();
  });
  const form=q("[data-subject-group-task-form]");
  if(form)form.addEventListener("submit",async event=>{
    event.preventDefault();
    const data=state.subjectGroupData||{},detail=data.detail||{},fd=new FormData(form);
    const btn=form.querySelector('button[type="submit"]');
    const school=currentSchool();
    setBusy(btn,true,"กำลังมอบหมาย...");
    const res=await supabase.rpc("lao_save_subject_group_task",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_learning_area:detail.learning_area,
      p_assigned_to:String(fd.get("assigned_to")||""),
      p_title:String(fd.get("title")||"").trim(),
      p_details:String(fd.get("details")||"").trim()||null,
      p_due_on:String(fd.get("due_on")||"")||null,
      p_task_id:null
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("มอบหมายงานแล้ว","success");
    state.subjectGroupData=null;
    renderRoute();
  });
  qa("[data-subject-task-action]").forEach(btn=>btn.addEventListener("click",async()=>{
    const action=btn.dataset.subjectTaskAction,taskId=btn.dataset.taskId;
    let note=null;
    if(action==="submit"){
      note=prompt("ข้อความถึงหัวหน้ากลุ่มสาระ (ถ้ามี)")||null;
    }else if(action==="return"){
      note=prompt("ระบุสิ่งที่สมาชิกต้องแก้ไข")||"";
      if(!note.trim())return;
    }else if(action==="confirm"){
      if(!confirm("ยืนยันงานนี้ว่าดำเนินการเรียบร้อยแล้ว?"))return;
      note=prompt("หมายเหตุการยืนยัน (ถ้ามี)")||null;
    }else if(action==="cancel"){
      if(!confirm("ยกเลิกงานที่มอบหมายนี้?"))return;
      note=prompt("เหตุผลที่ยกเลิก (ถ้ามี)")||null;
    }
    setBusy(btn,true,action==="confirm"?"กำลังยืนยัน...":action==="return"?"กำลังส่งกลับ...":action==="submit"?"กำลังส่ง...":"กำลังบันทึก...");
    const res=await supabase.rpc("lao_subject_group_task_action",{
      p_task_id:taskId,p_action:action,p_note:note
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast(action==="confirm"?"ยืนยันงานแล้ว":action==="return"?"ส่งกลับให้แก้ไขแล้ว":action==="submit"?"ส่งให้หัวหน้าตรวจแล้ว":action==="cancel"?"ยกเลิกงานแล้ว":"อัปเดตสถานะแล้ว","success");
    state.subjectGroupData=null;
    renderRoute();
  }));
}

async function overviewHtml(){
  const school=currentSchool();
  const tenant=(school&&school.name_th)||(currentOrg()&&currentOrg().name_th)||"ยังไม่ได้ผูกสถานศึกษา";
  const name=displayName();
  const schoolAdmin=isSchoolAdminContext();
  const accessText=schoolAdmin?"ผู้ดูแลสถานศึกษา":state.currentMembership?roleNames():"ยังไม่มีสิทธิ์ใช้งาน";
  const personnelWork=state.personnelWork||{};
  const academicWork=state.academicWork||{};
  const unread=(state.notifications||[]).filter(n=>!n.read_at&&(!school||!n.school_id||n.school_id===school.id));
  const pendingJoin=Number(personnelWork.pending_join_requests||0);
  const pendingTeaching=Number(academicWork.pending_teaching_workloads||0);
  let assessmentOverview=null;
  if(school&&canViewAcademic()){
    try{
      const res=await supabase.rpc("lao_assessment_page",{
        p_school_id:school.id,
        p_academic_year_id:null,
        p_term_id:null,
        p_book_id:null
      });
      if(!res.error)assessmentOverview=res.data||null;
    }catch(e){console.warn("overview assessment",e);}
  }
  const assessmentStats=assessmentOverview&&assessmentOverview.stats||{};
  const assessmentAttention=Number(assessmentStats.submitted||0)+Number(assessmentStats.returned||0);
  const apps=workspaceAppItems(unread.length,pendingJoin,Number(academicWork.attention_count||pendingTeaching||0),assessmentAttention);
  const timelines=[];
  const tasks=[];
  const waiting=[];

  const personnelResponsible=Boolean(school)&&(schoolAdmin||personnelWork.can_review||personnelWork.can_manage_intake||personnelWork.can_assign_authority);
  const academicResponsible=Boolean(school)&&(schoolAdmin||academicWork.can_manage);

  if(personnelResponsible){
    try{
      const timeline=await loadDepartmentSetupTimeline("personnel");
      if(timeline)timelines.push(timeline);
    }catch(e){console.warn("overview personnel timeline",e);}
  }
  if(academicResponsible){
    try{
      const timeline=state.academicTimeline||await loadDepartmentSetupTimeline("academics",state.academicYearId||null);
      if(timeline)timelines.push(timeline);
    }catch(e){console.warn("overview academics timeline",e);}
  }

  if(schoolAdmin&&!schoolSetupReady()){
    tasks.push({icon:"⚙",title:"ตั้งค่าสถานศึกษาให้ครบ",desc:"ดำเนินการข้อมูลตั้งต้นและการเชื่อมบริการที่จำเป็น",route:"#/setup",label:"ทำต่อ",tone:"warning"});
  }
  timelines.forEach(t=>{
    if(t.next_step)tasks.push({
      icon:t.department_code==="personnel"?"👥":"📚",
      title:String(t.department_name||"งาน").replace(/^(กลุ่มบริหาร)?งาน(?=.)/,"")+" · "+String(t.next_step.title||"").replace("โครงสร้างหลักสูตรและเวลาเรียน","โครงสร้างหลักสูตร"),
      desc:(function(){const left=Number(t.timeline_scope==="academic_year"?t.applicable_count:t.total_count||0)-Number(t.timeline_scope==="academic_year"?t.completed_count:t.resolved_count||0);return left>0?"เหลือ "+left+" ขั้นตอน":"";})(),
      route:t.next_step.route,label:"ทำต่อ",tone:"primary"
    });
  });
  if(pendingJoin>0&&personnelWork.can_review){
    tasks.push({icon:"👥",title:"คำขอบุคลากรรอตรวจ "+pendingJoin+" รายการ",desc:"ตรวจข้อมูลและอนุมัติคำขอเข้าร่วมสถานศึกษา",route:"#/personnel/requests",label:"ตรวจสอบ",tone:"warning"});
  }
  if(pendingTeaching>0&&academicWork.can_manage){
    tasks.push({icon:"📚",title:"ภาระงานสอนรออนุมัติ "+pendingTeaching+" รายการ",desc:"ครูส่งภาระงานสอนเข้ามาและรอฝ่ายวิชาการตรวจสอบ",route:"#/academics/workload",label:"ตรวจสอบ",tone:"warning"});
  }
  const pendingCourseCurricula=Number(academicWork.pending_course_curricula||0);
  const returnedCourseCurricula=Number(academicWork.my_returned_course_curricula||0);
  if(pendingCourseCurricula>0){
    tasks.push({icon:"📘",title:"หลักสูตรรายวิชารอตรวจ "+pendingCourseCurricula+" รายการ",desc:"ครูผู้สอนส่งหลักสูตรรายวิชา โครงสร้างหน่วย และโครงสร้างคะแนนให้ตรวจสอบ",route:"#/academics/my-courses",label:"ตรวจสอบ",tone:"warning"});
  }
  if(returnedCourseCurricula>0){
    tasks.unshift({icon:"↩",title:"หลักสูตรรายวิชาถูกส่งกลับ "+returnedCourseCurricula+" รายการ",desc:"เปิดดูหมายเหตุ แก้ไข แล้วส่งฝ่ายวิชาการตรวจใหม่",route:"#/academics/my-courses",label:"แก้ไข",tone:"danger"});
  }

  if(assessmentOverview){
    const submitted=Number(assessmentStats.submitted||0);
    const returned=Number(assessmentStats.returned||0);
    const assessmentItems=assessmentOverview.items||[];
    if(returned>0){
      tasks.unshift({icon:"↩",title:"ผลการเรียนถูกส่งกลับ "+returned+" รายการ",desc:"ตรวจคะแนนหรือข้อมูล ปพ.5 ที่ฝ่ายวิชาการส่งกลับ แล้วส่งใหม่",route:"#/assessment",label:"แก้ไข",tone:"danger"});
    }
    if(assessmentOverview.can_approve&&submitted>0){
      tasks.push({icon:"📝",title:"ผลการเรียนรอตรวจสอบ "+submitted+" รายการ",desc:"ครูส่งคะแนนและ ปพ.5 มาให้ฝ่ายวิชาการตรวจสอบ",route:"#/assessment",label:"ตรวจสอบ",tone:"warning"});
    }
    if(roleCodes().includes("teacher")){
      const ownPending=assessmentItems.filter(item=>item.personnel_id===assessmentOverview.own_personnel_id&&["not_started","draft"].includes(item.status)).length;
      const ownSubmitted=assessmentItems.filter(item=>item.personnel_id===assessmentOverview.own_personnel_id&&item.status==="submitted").length;
      if(ownPending>0){
        tasks.push({icon:"📝",title:"วัดผลยังไม่เสร็จ "+ownPending+" รายวิชา/ห้อง",desc:"ดำเนินการตาม 9 ขั้นในเมนูการวัดผลรายวิชาให้ครบแล้วส่งฝ่ายวิชาการ",route:"#/assessment",label:"ทำต่อ",tone:"primary"});
      }
      if(ownSubmitted>0){
        waiting.push({tone:"waiting",icon:"⏳",title:"ผลการเรียนรอฝ่ายวิชาการ "+ownSubmitted+" รายการ",desc:"ส่งแล้วและถูกล็อกไว้จนกว่าจะอนุมัติหรือส่งกลับ"});
      }
    }
  }

  if(school&&roleCodes().includes("teacher")){
    try{
      const page=await loadTeachingWorkloadPage();
      const own=page&&page.own_personnel||null;
      const workload=own?(page.workloads||[]).find(w=>w.personnel_id===own.id):null;
      if(!own){
        waiting.push({tone:"warning",icon:"!",title:"ยังไม่เชื่อมบัญชีกับทะเบียนบุคลากร",desc:"ต้องเชื่อมข้อมูลบุคลากรก่อนจึงจะเสนอภาระงานสอนได้"});
      }else if(!workload||workload.status==="cancelled"){
        tasks.unshift({icon:"📝",title:"ระบุภาระงานสอนของฉัน",desc:"เลือกวิชา ห้อง และคาบสอน แล้วส่งฝ่ายวิชาการอนุมัติ",route:"#/profile",label:"เริ่มระบุ",tone:"primary"});
      }else if(workload.status==="draft"){
        tasks.unshift({icon:"📝",title:"ภาระงานสอนยังเป็นฉบับร่าง",desc:"กรอกข้อมูลให้ครบแล้วส่งฝ่ายวิชาการตรวจสอบ",route:"#/profile",label:"ทำต่อ",tone:"primary"});
      }else if(workload.status==="returned"){
        tasks.unshift({icon:"↩",title:"ภาระงานสอนถูกส่งกลับให้แก้ไข",desc:workload.review_note||"ตรวจรายการ แก้ไข แล้วส่งใหม่",route:"#/profile",label:"แก้ไข",tone:"danger"});
      }else if(workload.status==="submitted"){
        waiting.push({tone:"waiting",icon:"⏳",title:"ภาระงานสอนส่งแล้ว",desc:"กำลังรอฝ่ายวิชาการตรวจสอบและอนุมัติ"});
      }else if(workload.status==="approved"){
        waiting.push({tone:"success",icon:"✓",title:"ภาระงานสอนได้รับการอนุมัติแล้ว",desc:"รายการภาระงานสอนปัจจุบันผ่านการอนุมัติ"});
      }
    }catch(e){console.warn("overview own teaching workload",e);}
  }

  const seen=new Set();
  const uniqueTasks=tasks.filter(item=>{
    const key=item.route+"|"+item.title;
    if(seen.has(key))return false;
    seen.add(key);
    return true;
  });

  const taskHtml=uniqueTasks.length
    ?uniqueTasks.slice(0,6).map(item=>'<a class="workspace-task '+esc(item.tone||"")+'" href="'+esc(item.route)+'"><span class="workspace-task-icon">'+dashTaskIcon(item.route)+'</span><span class="workspace-task-copy"><strong>'+esc(item.title)+'</strong><small>'+esc(item.desc)+'</small></span><em>'+esc(item.label)+'</em></a>').join("")
    :'<div class="workspace-clear"><span>✓</span><div><strong>ไม่มีงานที่ต้องดำเนินการตอนนี้</strong><small>เมื่อมีงานส่งกลับ งานรออนุมัติ หรือขั้นตอนที่ต้องทำ ระบบจะแสดงตรงนี้</small></div></div>';

  const waitingHtml=waiting.length
    ?'<div class="workspace-status-strip">'+waiting.map(item=>'<div class="'+esc(item.tone||"")+'"><span>'+item.icon+'</span><div><strong>'+esc(item.title)+'</strong><small>'+esc(item.desc)+'</small></div></div>').join("")+'</div>'
    :"";

  // การ์ดที่ซ้ำกับส่วนอื่นของหน้า: โปรไฟล์ (รูปมุมบน), งานของฉัน (หัวข้องานด้านบน), สิทธิ์ของฉัน (ในหน้าโปรไฟล์)
  const appsHtml=apps.filter(app=>!school||!["profile","teacher-work","membership","notifications"].includes(app.key)).map(app=>
    '<a class="workspace-app-card" href="'+esc(app.route)+'" data-workspace-app="'+esc(app.key)+'">'+
      '<span class="workspace-app-icon">'+dashIcon(DASH_APP_ICONS[app.key])+'</span>'+
      '<span class="workspace-app-copy"><strong>'+esc(app.title)+'</strong><small>'+esc(app.desc)+'</small></span>'+
      (Number(app.badge||0)>0?'<b class="workspace-app-badge">'+Number(app.badge).toLocaleString("th-TH")+'</b>':'')+
    '</a>'
  ).join("");


  let onboardingNotice="";
  if(!school){
    onboardingNotice='<div class="notice"><strong>ยังไม่ได้เลือกหรือผูกสถานศึกษา</strong><br>เมื่อได้รับสิทธิ์แล้ว แอปและงานที่เกี่ยวข้องจะปรากฏบนหน้าหลักโดยอัตโนมัติ</div>';
  }

  return '<section class="workspace-home">'+
    '<section class="workspace-hero"><div class="workspace-hero-avatar">'+avatarHtml(name,"workspace-avatar-media")+'</div><div class="workspace-hero-copy"><p class="eyebrow">MY WORKSPACE</p><h2>สวัสดี '+esc(String(name).replace(/^(นางสาว|นาง|นาย)\s+/,"$1"))+'</h2><p>'+esc(tenant)+' · '+esc(accessText)+'</p></div></section>'+
    onboardingNotice+
    '<section class="workspace-section workspace-task-section"><div class="workspace-section-head"><div><p class="eyebrow">TO DO</p><h2>งานของฉัน</h2><p>แสดงเฉพาะงานที่บัญชีนี้ต้องดำเนินการหรือติดตาม</p></div>'+(hasMyWorkWorkspace()?'<a class="dash-work-link" href="#/teacher-work">หน้างานของฉัน →</a>':(uniqueTasks.length?'<span class="counter">'+uniqueTasks.length.toLocaleString("th-TH")+' งาน</span>':''))+'</div><div class="workspace-task-list">'+taskHtml+'</div>'+waitingHtml+'</section>'+
    '<section class="workspace-section workspace-app-section"><div class="workspace-section-head"><div><p class="eyebrow">MY APPS</p><h2>แอปของฉัน</h2><p>แสดงเฉพาะโมดูลที่บัญชีนี้มีสิทธิ์เข้าถึง</p></div></div><div class="workspace-app-grid">'+appsHtml+'</div></section>'+
  '</section>';
}
function membershipHtml(){
  const statusMap={pending:["รออนุมัติ","warning"],active:["ใช้งานได้","success"],rejected:["ไม่อนุมัติ","danger"],suspended:["ระงับ","danger"],ended:["สิ้นสุด","neutral"]};
  const rows=state.memberships.map(m=>{
    const s=statusMap[m.status]||[m.status,"neutral"];
    return '<tr><td>'+esc(m.lao_organizations&&m.lao_organizations.name_th||"-")+'</td><td>'+esc(m.lao_schools&&m.lao_schools.name_th||"-")+'</td><td>'+esc(roleLabels[m.requested_role_code]||m.requested_role_code||"-")+'</td><td><span class="pill '+s[1]+'">'+s[0]+'</span></td><td>'+thaiDate(m.requested_at)+'</td></tr>';
  }).join("");
  const history=rows?'<div class="table-wrap"><table><thead><tr><th>อปท.</th><th>สถานศึกษา</th><th>บทบาท</th><th>สถานะ</th><th>เริ่มต้น</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty-state"><div class="empty-icon">🔐</div><h3>ยังไม่มีสิทธิ์สถานศึกษา</h3><p>บัญชี SMIS สร้างและกำหนดสิทธิ์โดยผู้ดูแลเท่านั้น</p></div>';
  return '<section class="content-grid"><article class="panel"><div class="panel-head"><div><p class="eyebrow">My access</p><h2>สิทธิ์การเข้าใช้งานของฉัน</h2><p class="panel-sub">ผู้ใช้ไม่ต้องสมัครเข้าร่วมโรงเรียนเอง ผู้ดูแลสถานศึกษาจะเป็นผู้เชิญและกำหนดบทบาทให้</p></div></div>'+history+'</article></section>';
}

function profileNeedsSetup(){
  const p=state.profile||{};
  return !String(p.first_name_th||"").trim()||!String(p.last_name_th||"").trim();
}
function profileFieldsHtml(context){
  const p=state.profile||{};
  const rawPrefix=String(p.prefix||"").trim();
  const standardPrefixes=["","นาย","นาง","นางสาว"];
  const customPrefix=Boolean(rawPrefix&&!standardPrefixes.includes(rawPrefix));
  const first=esc(p.first_name_th||""),last=esc(p.last_name_th||""),phone=esc(p.phone||"");
  const email=esc(state.user&&state.user.email||"");
  const prefixOptions=[
    ["","ไม่ระบุ"],
    ["นาย","นาย"],
    ["นาง","นาง"],
    ["นางสาว","นางสาว"],
    ["__custom__","ระบุเอง"]
  ].map(([value,label])=>'<option value="'+value+'" '+((customPrefix&&value==="__custom__")||(!customPrefix&&rawPrefix===value)?"selected":"")+'>'+label+'</option>').join("");

  return '<div class="profile-fields">'+
    (context==="profile"?
      '<div class="field profile-email">'+
        '<span class="field-label-line">อีเมลบัญชี</span>'+
        '<div class="profile-email-input-wrap">'+
          '<input name="new_email" type="email" value="'+email+'" data-original-email="'+email+'" data-email-input autocomplete="email" required readonly aria-readonly="true">'+
          '<label class="profile-edit-toggle profile-edit-toggle-inline" title="แก้ไข" aria-label="แก้ไขอีเมล" data-tooltip="แก้ไข"><input type="checkbox" data-email-edit-toggle><span class="profile-toggle-track"><span></span></span></label>'+
        '</div>'+
        '<small data-email-help>ล็อกไว้เพื่อป้องกันการแก้ไขโดยไม่ตั้งใจ เปิดสวิตช์ในช่องอีเมลเมื่อต้องการแก้ไข</small>'+
      '</div>'
    :'')+
    '<div class="profile-name-grid">'+
      '<label class="field profile-prefix"><span class="field-label-line">คำนำหน้า</span><select name="prefix_mode" data-prefix-select>'+prefixOptions+'</select><input class="profile-prefix-custom '+(customPrefix?"":"hidden")+'" name="prefix_custom" value="'+esc(customPrefix?rawPrefix:"")+'" data-prefix-custom placeholder="ระบุคำนำหน้า" maxlength="40" '+(customPrefix?"required":"")+'></label>'+
      '<label class="field"><span class="field-label-line">ชื่อ <span class="required-mark">*</span></span><input name="first_name" value="'+first+'" required autocomplete="given-name" placeholder="ชื่อ"></label>'+
      '<label class="field"><span class="field-label-line">นามสกุล <span class="required-mark">*</span></span><input name="last_name" value="'+last+'" required autocomplete="family-name" placeholder="นามสกุล"></label>'+
    '</div>'+
    '<label class="field profile-phone"><span class="field-label-line">เบอร์โทรศัพท์</span><input name="phone" type="tel" value="'+phone+'" autocomplete="tel" inputmode="tel" placeholder="เช่น 0812345678"><small>ใช้สำหรับข้อมูลติดต่อภายในระบบ ไม่แสดงต่อสาธารณะโดยอัตโนมัติ</small></label>'+
  '</div>';
}

function bindProfileFields(root=document){
  const prefixSelect=q("[data-prefix-select]",root);
  const prefixCustom=q("[data-prefix-custom]",root);
  if(prefixSelect&&prefixCustom){
    const syncPrefix=()=>{
      const custom=prefixSelect.value==="__custom__";
      prefixCustom.classList.toggle("hidden",!custom);
      prefixCustom.required=custom;
      if(!custom)prefixCustom.value="";
    };
    prefixSelect.addEventListener("change",()=>{
      syncPrefix();
      if(prefixSelect.value==="__custom__")prefixCustom.focus();
    });
    syncPrefix();
  }

  const emailToggle=q("[data-email-edit-toggle]",root);
  const emailInput=q("[data-email-input]",root);
  if(emailToggle&&emailInput){
    emailToggle.addEventListener("change",()=>{
      const editing=emailToggle.checked;
      emailInput.readOnly=!editing;
      emailInput.setAttribute("aria-readonly",String(!editing));
      emailInput.classList.toggle("is-editing",editing);
      if(editing){
        const securityDetails=q("[data-profile-security-details]",root);
        if(securityDetails)securityDetails.open=true;
        emailInput.focus();
        emailInput.select();
      }else{
        emailInput.value=emailInput.dataset.originalEmail||"";
      }
    });
  }
}

function profilePrefixValue(form){
  const select=q("[data-prefix-select]",form);
  const custom=q("[data-prefix-custom]",form);
  if(!select)return "";
  if(select.value!=="__custom__")return String(select.value||"").trim();
  return String(custom&&custom.value||"").trim();
}

function passwordFieldsHtml(required){
  return '<div class="form-row span-2 password-grid"><div class="form-field"><label for="account-password">รหัสผ่านใหม่</label><div class="input-with-action"><input id="account-password" name="password" type="password" autocomplete="new-password" minlength="8" '+(required?'required':'')+' data-password-input><button class="password-toggle" type="button" data-password-toggle aria-label="แสดงรหัสผ่าน" aria-pressed="false"><svg class="eye-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.7"/></svg><svg class="eye-closed" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 6.2A10 10 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.8M6.1 6.1C3.8 7.8 2.5 12 2.5 12s3.4 6 9.5 6c1.7 0 3.2-.5 4.5-1.2"/><path d="M9.9 9.9A3 3 0 0 0 14.1 14.1"/></svg></button></div></div><div class="form-field"><label for="account-password-confirm">ยืนยันรหัสผ่านใหม่</label><div class="input-with-action"><input id="account-password-confirm" name="confirm_password" type="password" autocomplete="new-password" minlength="8" '+(required?'required':'')+' data-password-input><button class="password-toggle" type="button" data-password-toggle aria-label="แสดงรหัสผ่าน" aria-pressed="false"><svg class="eye-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.7"/></svg><svg class="eye-closed" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 6.2A10 10 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.8M6.1 6.1C3.8 7.8 2.5 12 2.5 12s3.4 6 9.5 6c1.7 0 3.2-.5 4.5-1.2"/><path d="M9.9 9.9A3 3 0 0 0 14.1 14.1"/></svg></button></div></div></div>';
}
function bindPasswordToggles(root=document){
  qa("[data-password-toggle]",root).forEach(button=>{
    if(button.dataset.bound==="1")return;
    button.dataset.bound="1";
    button.addEventListener("click",()=>{
      const field=button.closest(".input-with-action, .password-field");
      const input=field&&field.querySelector("[data-password-input]");
      if(!input)return;
      const show=input.type==="password";
      input.type=show?"text":"password";
      button.classList.toggle("is-visible",show);
      button.setAttribute("aria-pressed",String(show));
      button.setAttribute("aria-label",show?"ซ่อนรหัสผ่าน":"แสดงรหัสผ่าน");
    });
  });
}
function activationHtml(){
  const inv=state.pendingInvitation;
  if(!inv)return '<section class="panel"><div class="empty-state"><div class="empty-icon">✓</div><h3>บัญชีพร้อมใช้งานแล้ว</h3><p>ไม่มีคำเชิญที่รอดำเนินการ</p><a class="primary-btn" href="#/overview">ไปหน้าหลัก</a></div></section>';
  const hasActive=state.memberships.some(m=>m.status==="active"),requirePassword=!hasActive&&!isGoogleAuthUser();
  const unbound=inv.invitation_mode==="platform_first_admin"&&!inv.school_id;
  const schoolLabel=unbound?"จะสร้างจากไฟล์ LEC หลังยืนยันบัญชี":(inv.school_name||"-");
  return '<section class="onboarding-shell"><article class="panel onboarding-card"><div class="panel-head"><div><p class="eyebrow">Account activation</p><h2>ตั้งค่าบัญชี SMIS</h2><p class="panel-sub">กรอกโปรไฟล์และ'+(requirePassword?'กำหนดรหัสผ่านใหม่':'ตรวจสอบข้อมูลก่อนรับสิทธิ์ใหม่')+'</p></div></div><div class="invite-summary"><div><small>อีเมล</small><strong>'+esc(state.user.email||inv.email||"-")+'</strong></div><div><small>สถานศึกษา</small><strong>'+esc(schoolLabel)+'</strong></div><div><small>บทบาท</small><strong>'+esc(roleLabels[inv.role_code]||inv.role_code)+'</strong></div></div>'+(unbound?'<div class="notice success">หลังบันทึกบัญชี ระบบจะพาไปหน้า “นำเข้า LEC” เพื่อสร้างข้อมูล อปท. และสถานศึกษาจากไฟล์ต้นทางโดยอัตโนมัติ</div>':'')+'<form id="activation-form" class="form-grid">'+profileFieldsHtml("activation")+passwordFieldsHtml(requirePassword)+'<div class="span-2 notice">'+(requirePassword?'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร และจะใช้เข้าสู่ระบบครั้งถัดไป':'หากต้องการเปลี่ยนรหัสผ่านในครั้งนี้ สามารถกรอกช่องรหัสผ่านใหม่ได้')+'</div><div class="span-2"><button class="primary-btn" type="submit">'+(unbound?'บันทึกโปรไฟล์และไปนำเข้า LEC':'บันทึกโปรไฟล์และเปิดใช้งานบัญชี')+'</button></div></form></article></section>';
}

async function profileTeachingWorkloadHtml(){
  const school=currentSchool();
  if(!school||state.viewMode!=="user"||!canViewAcademic())return "";
  let page=null;
  try{
    page=await loadTeachingWorkloadPage();
  }catch(error){
    console.warn("profile teaching workload",error);
    return "";
  }

  const own=page&&page.own_personnel||null;
  const isTeacher=Boolean(own&&own.personnel_type==="teacher")||roleCodes().includes("teacher");
  if(!isTeacher)return "";

  if(!own){
    return '<section class="panel profile-workload-shell"><div class="profile-workload-head"><div><p class="eyebrow">MY TEACHING LOAD</p><h2>ภาระงานสอนของฉัน</h2><p>ครูสามารถระบุรายวิชา ห้อง และคาบสอนจากโปรไฟล์ แล้วส่งให้ฝ่ายวิชาการอนุมัติ</p></div></div><div class="notice warning"><strong>ยังไม่เชื่อมบัญชีกับทะเบียนบุคลากร</strong><br>กรุณาให้ฝ่ายบุคลากรเชื่อมบัญชีกับข้อมูลครูก่อน จึงจะเสนอภาระงานสอนได้</div></section>';
  }

  let academicData=state.academicData;
  if(!academicData||academicData.selected_year_id!==page.selected_year_id){
    try{
      academicData=await loadAcademicStructure();
    }catch(error){
      console.warn("profile academic structure",error);
    }
  }
  page._programs=((academicData&&academicData.year_programs)||(academicData&&academicData.programs)||[]).filter(p=>p&&p.is_active!==false);

  const selfPage={...page,can_manage:false,can_approve:false};
  const workload=(page.workloads||[]).find(w=>w.personnel_id===own.id)||null;
  const year=workloadSelectedYear(page),term=workloadSelectedTerm(page);
  const termOptions=year&&year.terms||[];
  const status=workload&&workload.status||"draft";
  const statusHtml=workload
    ?'<span class="pill '+teachingWorkloadStatusClass(status)+'">'+esc(teachingWorkloadStatusLabel(status))+'</span>'
    :'<span class="pill neutral">ยังไม่ส่ง</span>';

  return '<section class="profile-workload-shell">'+
    '<section class="panel profile-workload-intro"><div class="profile-workload-head"><div><p class="eyebrow">MY TEACHING LOAD</p><h2>ภาระงานสอนของฉัน</h2><p>ระบุรายวิชา ห้อง และจำนวนคาบที่สอนตามจริง แล้วส่งให้ฝ่ายวิชาการตรวจสอบและอนุมัติ</p></div>'+statusHtml+'</div>'+
      '<div class="profile-workload-context"><div><small>ปีการศึกษา</small><strong>'+(year?esc(year.year_be):"—")+'</strong></div>'+
      (termOptions.length?'<label class="teaching-term-switch profile-workload-term">ภาคเรียน<select data-workload-term>'+termOptions.map(t=>'<option value="'+esc(t.id)+'" '+(page.selected_term_id===t.id?"selected":"")+'>'+esc(t.name||("ภาคเรียนที่ "+t.term_no))+(t.is_current?' · ปัจจุบัน':'')+'</option>').join("")+'</select></label>':'<div><small>ภาคเรียน</small><strong>ยังไม่ได้กำหนด</strong></div>')+
      '</div>'+
      '<div class="profile-workload-flow"><span>1 ระบุภาระงาน</span><span>2 ส่งฝ่ายวิชาการ</span><span>3 รออนุมัติ</span></div>'+
    '</section>'+
    (term?workloadEditorHtml(selfPage,workload,own):'<section class="panel"><div class="notice warning">ปีการศึกษานี้ยังไม่มีภาคเรียนที่พร้อมสำหรับระบุภาระงานสอน</div></section>')+
  '</section>';
}


function profileAssignmentRoleLabel(value){
  return value==="advisor"?"ครูที่ปรึกษา":"ครูประจำชั้น";
}
async function profileAssignmentSummaryHtml(){
  const school=currentSchool();
  if(!school||state.viewMode!=="user")return "";
  try{
    const res=await supabase.rpc("lao_my_profile_assignments",{p_school_id:school.id});
    if(res.error)throw res.error;
    const d=res.data||{},homerooms=d.homerooms||[],teaching=d.teaching||[],groups=d.subject_groups||[];
    const groupShown=groups.slice(0,6);
    return '<section class="profile-assignment-card">'+
      '<div class="profile-assignment-head"><div><p class="eyebrow">MY ASSIGNMENTS</p><h3>บทบาทและงานที่ได้รับมอบหมาย</h3><p>ดึงจากงานบุคคล ภาระงานสอน และกลุ่มสาระโดยอัตโนมัติ ไม่ต้องกรอกซ้ำในโปรไฟล์</p></div><span>ปีการศึกษา '+esc(d.year_be||"—")+'</span></div>'+
      '<div class="profile-assignment-grid">'+
        '<article><div class="profile-assignment-title"><span>'+dashIcon("school")+'</span><strong>ครูประจำชั้น / ครูที่ปรึกษา</strong></div>'+
          (homerooms.length?teacherWorkAssignmentContextHtml(homerooms,"homeroom"):'<small>ยังไม่มีการมอบหมายในปีการศึกษานี้</small>')+
        '</article>'+
        '<article><div class="profile-assignment-title"><span>'+dashIcon("book")+'</span><strong>รายวิชาที่สอน</strong></div>'+
          (teaching.length?teacherWorkAssignmentContextHtml(teaching,"teaching"):'<small>ยังไม่มีภาระงานสอนที่อนุมัติ</small>')+
        '</article>'+
        '<article><div class="profile-assignment-title"><span>'+dashIcon("users")+'</span><strong>กลุ่มสาระและงานกลุ่มสาระ</strong></div>'+
          (groups.length?'<div class="profile-assignment-chips">'+groupShown.map(x=>'<span class="'+(x.is_head?"head":"")+'">'+(x.is_head?'หัวหน้า · ':'')+esc(x.learning_area)+(Number(x.my_open_tasks||0)?' · งาน '+Number(x.my_open_tasks).toLocaleString("th-TH"):'')+(Number(x.pending_confirmations||0)&&x.is_head?' · รอตรวจ '+Number(x.pending_confirmations).toLocaleString("th-TH"):'')+'</span>').join("")+(groups.length>groupShown.length?'<span class="more">+'+(groups.length-groupShown.length).toLocaleString("th-TH")+' กลุ่ม</span>':'')+'</div>':'<small>ยังไม่พบกลุ่มสาระจากภาระงานสอน</small>')+
        '</article>'+
      '</div>'+
      '<div class="profile-assignment-actions"><a class="secondary-btn compact-btn" href="#/teacher-work">เปิดงานของฉัน →</a></div>'+
    '</section>';
  }catch(e){
    console.warn("profile assignments",e);
    return "";
  }
}

async function profileHtml(){
  const name=displayName(),school=currentSchool();
  const email=state.user&&state.user.email||"-";
  const roles=state.currentMembership?roleNames():(state.isPlatformAdmin?"ผู้ดูแลแพลตฟอร์ม":"ยังไม่มีสิทธิ์");
  const authMethod=isGoogleAuthUser()?"Google":"อีเมลและรหัสผ่าน";
  const [teachingWorkloadHtml,assignmentSummaryHtml]=await Promise.all([
    profileTeachingWorkloadHtml(),
    profileAssignmentSummaryHtml()
  ]);

  return '<section class="profile-page profile-clean-page">'+
    '<section class="profile-clean-hero">'+
      '<div class="profile-clean-avatar">'+avatarHtml(name,"profile-avatar-media")+'</div>'+
      '<div class="profile-clean-identity"><p class="eyebrow">MY PROFILE</p><h2>'+esc(name)+'</h2>'+
        '<div class="profile-clean-chips">'+
          '<span>'+esc(school&&school.name_th||"ยังไม่เลือกสถานศึกษา")+'</span>'+
          '<span>'+esc(roles)+'</span>'+
        '</div>'+
      '</div>'+
      '<div class="profile-clean-actions"><button class="profile-signout-btn" type="button" data-signout>ออกจากระบบ</button></div>'+
    '</section>'+
    assignmentSummaryHtml+
    '<form id="profile-form" class="profile-clean-form">'+
      '<section class="profile-clean-card">'+
        '<div class="profile-clean-card-head"><span class="profile-clean-card-icon">'+dashIcon("user")+'</span><div><h3>ข้อมูลส่วนตัว</h3><p>ชื่อและข้อมูลติดต่อที่ใช้ภายใน SMIS</p></div></div>'+
        profileFieldsHtml("profile-personal")+
      '</section>'+
      '<section class="profile-clean-card">'+
        '<div class="profile-clean-card-head"><span class="profile-clean-card-icon">'+dashIcon("shield")+'</span><div><h3>บัญชีและความปลอดภัย</h3><p>จัดการอีเมลและรหัสผ่านเมื่อจำเป็น</p></div><span class="profile-auth-badge">'+esc(authMethod)+'</span></div>'+
        '<div class="field profile-email">'+
          '<span class="field-label-line">อีเมลบัญชี</span>'+
          '<div class="profile-email-input-wrap">'+
            '<input name="new_email" type="email" value="'+esc(email)+'" data-original-email="'+esc(email)+'" data-email-input autocomplete="email" required readonly aria-readonly="true">'+
            '<label class="profile-edit-toggle profile-edit-toggle-inline" title="แก้ไข" aria-label="แก้ไขอีเมล" data-tooltip="แก้ไข"><input type="checkbox" data-email-edit-toggle><span class="profile-toggle-track"><span></span></span></label>'+
          '</div>'+
          '<small data-email-help>เปิดสวิตช์เมื่อต้องการเปลี่ยนอีเมล</small>'+
        '</div>'+
        '<details class="profile-security-details" data-profile-security-details>'+
          '<summary><span>เปลี่ยนรหัสผ่าน / ยืนยันตัวตน</span><small>เปิดเฉพาะเมื่อต้องการแก้ข้อมูลความปลอดภัย</small></summary>'+
          '<div class="profile-security-details-body">'+
            '<div class="form-field current-password-field"><label for="current-password">รหัสผ่านปัจจุบัน</label><div class="input-with-action"><input id="current-password" name="current_password" type="password" autocomplete="current-password" data-password-input placeholder="ใช้ยืนยันเมื่อเปลี่ยนอีเมลหรือรหัสผ่าน"><button class="password-toggle" type="button" data-password-toggle aria-label="แสดงรหัสผ่าน" aria-pressed="false"><svg class="eye-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.7"/></svg><svg class="eye-closed" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 6.2A10 10 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.8M6.1 6.1C3.8 7.8 2.5 12 2.5 12s3.4 6 9.5 6c1.7 0 3.2-.5 4.5-1.2"/><path d="M9.9 9.9A3 3 0 0 0 14.1 14.1"/></svg></button></div></div>'+
            passwordFieldsHtml(false)+
          '</div>'+
        '</details>'+
      '</section>'+
      '<div class="profile-clean-save"><span>บันทึกเฉพาะข้อมูลที่มีการเปลี่ยนแปลง</span><button class="primary-btn profile-save-btn" type="submit">บันทึกการเปลี่ยนแปลง</button></div>'+
    '</form>'+
    teachingWorkloadHtml+
    '<p style="text-align:center;margin:16px 0 0"><a class="secondary-btn compact-btn" href="#/membership">สิทธิ์ของฉัน →</a></p>'+
    '<footer class="profile-credit" style="text-align:center;padding:20px 12px 8px;font-size:12px;line-height:1.7;opacity:.7">'+
      '<strong>X-Stage SMIS '+APP_VERSION_LABEL+'</strong><br>ระบบสารสนเทศเพื่อการบริหารสถานศึกษา<br><span lang="en">School Management Information System</span><br>พัฒนาโดย นายไพรัช อินควรชุม · X-Stage<br>© 2026'+
    '</footer>'+
  '</section>';
}

function schoolProgramLibraryPanelHtml(library){
  const d=library||{},items=d.items||[],canManage=Boolean(d.can_manage);
  const rows=items.map(p=>
    '<article class="school-program-master-row '+(!p.is_active?"muted-row":"")+'">'+
      '<div class="school-program-master-code">'+esc(p.code||"—")+'</div>'+
      '<div class="school-program-master-copy"><strong>'+esc(p.name_th)+'</strong><small>'+esc(p.name_en||"")+'</small></div>'+
      '<div class="school-program-master-use"><span class="pill '+(p.is_active?"success":"warning")+'">'+(p.is_active?"เปิดใช้":"ปิดใช้")+'</span><small>ถูกเลือกใช้ '+Number(p.annual_use_count||0).toLocaleString("th-TH")+' ปี</small></div>'+
      (canManage?'<button type="button" class="secondary-btn compact-btn" data-edit-school-program="'+esc(p.id)+'">แก้ไข</button>':'')+
    '</article>'
  ).join("");
  return '<section class="panel school-program-master-panel"><div class="panel-head"><div><p class="eyebrow">SCHOOL MASTER DATA</p><h2>คลังโปรแกรม / หลักสูตรพิเศษของโรงเรียน</h2><p class="panel-sub">กำหนดอักษรย่อ ชื่อภาษาไทย และชื่อภาษาอังกฤษเพียงครั้งเดียว แล้วงานวิชาการแต่ละปีเลือกว่าจะใช้รายการใด ไม่สร้างชื่อซ้ำทุกปี</p></div>'+(canManage?'<button type="button" class="secondary-btn" data-new-school-program>＋ เพิ่มโปรแกรม</button>':'')+'</div>'+
    '<div class="school-program-master-rule"><span>ข้อมูลแม่แบบของโรงเรียน</span><b>≠</b><span>การเลือกใช้รายปี</span><p>การเปิดใช้โปรแกรมในคลังไม่ได้หมายความว่าทุกปีต้องใช้ โปรแกรมที่ใช้จริงเลือกใน “โครงสร้างและตั้งค่าวิชาการ → โปรแกรมปีนี้”</p></div>'+
    (rows?'<div class="school-program-master-list">'+rows+'</div>':'<div class="empty-state compact-empty"><div class="empty-icon">⭐</div><h3>ยังไม่มีโปรแกรมพิเศษ</h3><p>หากโรงเรียนมีเฉพาะห้องปกติ ไม่ต้องเพิ่มรายการ</p></div>')+
    (canManage?'<form class="academic-form academic-form-3 hidden" data-school-program-master-form data-id=""><label>อักษรย่อ<input name="code" maxlength="30" placeholder="เช่น MEP"></label><label>ชื่อภาษาไทย <span class="required-mark">*</span><input name="name_th" required></label><label>ชื่อภาษาอังกฤษ<input name="name_en" placeholder="เช่น Mini English Program"></label><label class="check-row span-all"><input name="is_active" type="checkbox" checked><span>เปิดใช้งานในคลังโรงเรียน</span></label><div class="academic-form-actions span-all"><button type="button" class="secondary-btn" data-cancel-school-program>ยกเลิก</button><button type="submit" class="primary-btn">บันทึกโปรแกรม</button></div></form>':'')+
  '</section>';
}

// The system was renamed: folders still carrying the old default name follow the app name.
const APP_DRIVE_FOLDER="X-Stage SMIS";
// Names are built from parts so the retired brand does not appear in the app.
const OLD_DRIVE_FOLDERS=["LAO-EMS","X-Stage "+"Edu"+"Space"];
function appFolderName(name){return !name||OLD_DRIVE_FOLDERS.includes(name)?APP_DRIVE_FOLDER:name;}
async function syncDriveFolderName(){
  const school=currentSchool(),s=state.schoolSetup||{};
  if(!school||!s.drive_connected||!OLD_DRIVE_FOLDERS.includes(s.drive_root_folder_name)||state.driveFolderSyncTried===school.id)return;
  state.driveFolderSyncTried=school.id;
  const res=await supabase.functions.invoke("lao-drive-oauth",{body:{school_id:school.id,action:"rename",name:APP_DRIVE_FOLDER}});
  if(res.error){toast((await readFunctionError(res.error))||"เปลี่ยนชื่อโฟลเดอร์ Google Drive ไม่สำเร็จ","error");return;}
  await loadSchoolSetupStatus();
  toast("เปลี่ยนชื่อโฟลเดอร์ Google Drive เป็น "+APP_DRIVE_FOLDER+" แล้ว","success");
  if(routeName()==="setup")renderRoute();
}

// ข้อมูลต้นสังกัดจาก LEC (อ่านอย่างเดียว) แทนเมนู "อปท. และสถานศึกษา" ของผู้ดูแลโรงเรียน
function schoolSourcePanelHtml(row){
  if(!row)return "";
  const org=row.lao_organizations&&row.lao_organizations.name_th||row.lec_organization_name_th||"-";
  const area=[row.lec_district_name_th,row.lec_province_name_th].filter(Boolean).join(" · ")||"-";
  const last=row.lec_synced_at?thaiDateTime(row.lec_synced_at):"ยังไม่เคยนำเข้า";
  const item=(label,value)=>'<div><dt>'+label+'</dt><dd>'+esc(value)+'</dd></div>';
  return '<section class="panel"><details class="setup-fold"><summary>ข้อมูลต้นสังกัด (จาก LEC)</summary><dl class="school-source">'+
    item("อปท.",org)+item("สถานศึกษา",row.name_th||"-")+item("รหัส",row.code||"-")+item("พื้นที่",area)+item("นำเข้าล่าสุด",last)+
  '</dl></details></section>';
}
async function setupHtml(){
  const school=currentSchool();
  if(isPlatformAdminMode()){
    return '<section class="content-grid"><article class="panel"><div class="panel-head"><div><p class="eyebrow">Platform settings</p><h2>การตั้งค่าระดับแพลตฟอร์ม</h2><p class="panel-sub">การตั้งค่า Google Drive ของแต่ละโรงเรียนดำเนินการโดย School Admin ในมุมมองโรงเรียน</p></div></div><div class="notice">หากบัญชีนี้เป็น School Admin ด้วย ให้สลับมุมมองด้านบนเป็น <strong>School Admin</strong> แล้วเลือกเมนู “ตั้งค่าสถานศึกษา”</div></article></section>';
  }
  if(!school||!isSchoolAdminContext()){
    return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>สำหรับ School Admin เท่านั้น</h3><p>ต้องมีสิทธิ์ผู้ดูแลสถานศึกษาและนำเข้า LEC สำเร็จก่อนตั้งค่าโรงเรียน</p></div></section>';
  }

  const [setupRes,programRes,sourceRes]=await Promise.all([
    supabase.rpc("lao_ensure_school_settings",{p_school_id:school.id}),
    supabase.rpc("lao_school_program_library",{p_school_id:school.id}),
    supabase.from("lao_schools").select("name_th,code,lec_synced_at,lec_province_name_th,lec_district_name_th,lec_organization_name_th,lao_organizations(name_th)").eq("id",school.id).maybeSingle()
  ]);
  if(setupRes.error)throw setupRes.error;
  if(programRes.error)throw programRes.error;
  state.schoolSetup=setupRes.data||{};
  const programLibrary=programRes.data||{items:[],can_manage:false};
  const s=state.schoolSetup;
  const status=(ok)=>'<span class="pill '+(ok?"success":"warning")+'">'+(ok?"เสร็จแล้ว":"ต้องดำเนินการ")+'</span>';
  const driveLabel=s.drive_connected?"เชื่อมแล้ว":"ยังไม่เชื่อม";
  const folderName=appFolderName(s.drive_root_folder_name);
  const root="/"+esc(folderName)+"/";

  return '<section class="setup-hero panel"><div><p class="eyebrow">School onboarding</p><h2>เตรียม '+esc(school.name_th)+' ให้พร้อมใช้งาน</h2><p>ดำเนินการตามลำดับให้ครบก่อนเชิญผู้ใช้ในโรงเรียน</p></div><span class="pill '+(s.can_invite_users?"success":"warning")+'">'+(s.can_invite_users?"พร้อมใช้งาน":"กำลังตั้งค่า")+'</span></section>'+
  '<section class="setup-progress">'+
    '<article class="setup-step '+(s.lec_ready?"done":"")+'"><span>1</span><div><strong>นำเข้า LEC</strong><small>สร้างและยืนยันข้อมูลสถานศึกษาจากแหล่งต้นทาง</small></div>'+status(s.lec_ready)+'</article>'+
    '<article class="setup-step '+(s.settings_ready?"done":"")+'"><span>2</span><div><strong>ตั้งค่าการใช้งาน</strong><small>กำหนดภาษา เขตเวลา และค่าเริ่มต้นของไฟล์</small></div>'+status(s.settings_ready)+'</article>'+
    '<article class="setup-step '+(s.drive_connected?"done":"")+'"><span>3</span><div><strong>Google Drive</strong><small>เชื่อมบัญชีและสร้างโฟลเดอร์หลัก '+root+'</small></div>'+status(s.drive_connected)+'</article>'+
    '<article class="setup-step '+(s.can_invite_users?"done":"")+'"><span>4</span><div><strong>เชิญผู้ใช้</strong><small>ปลดล็อกเมื่อขั้นตอนก่อนหน้าครบ</small></div>'+status(s.can_invite_users)+'</article>'+
  '</section>'+
  schoolSourcePanelHtml(sourceRes&&sourceRes.data)+
  '<section class="content-grid"><article class="panel"><details class="setup-fold" '+(s.settings_ready?"":"open")+'><summary>ตั้งค่าพื้นฐาน (ภาษา เขตเวลา การมองเห็นไฟล์)</summary><div class="panel-head"><div><p class="eyebrow">ค่าการใช้งาน</p><h2>ตั้งค่าพื้นฐานของโรงเรียน</h2><p class="panel-sub">ข้อมูลชื่อโรงเรียน ที่อยู่ และข้อมูลทางราชการไม่แก้ที่หน้านี้ เพราะมาจาก LEC</p></div></div><form id="school-settings-form" class="form-grid compact-settings"><label class="field">เขตเวลา<select name="timezone"><option value="Asia/Bangkok" selected>ประเทศไทย (Asia/Bangkok)</option></select></label><label class="field">ภาษาหลัก<select name="locale"><option value="th-TH" '+(s.locale!=="en-US"?"selected":"")+'>ไทย</option><option value="en-US" '+(s.locale==="en-US"?"selected":"")+'>English</option></select></label><label class="field span-2">การมองเห็นไฟล์เริ่มต้น<select name="default_file_visibility"><option value="internal" '+(s.default_file_visibility==="internal"?"selected":"")+'>ภายในโรงเรียน</option><option value="private" '+(s.default_file_visibility==="private"?"selected":"")+'>เฉพาะผู้เกี่ยวข้อง</option><option value="public" '+(s.default_file_visibility==="public"?"selected":"")+'>สาธารณะ (เฉพาะไฟล์ที่อนุญาต)</option></select><small>สามารถกำหนดเป็นรายไฟล์ได้ภายหลัง</small></label><div class="span-2"><button class="primary-btn" type="submit">บันทึกการตั้งค่า</button></div></form></details></article>'+
  '<article class="panel drive-setup-card"><div class="panel-head"><div><p class="eyebrow">Google Drive</p><h2>พื้นที่จัดเก็บของสถานศึกษา</h2><p class="panel-sub">หนึ่งโรงเรียนเชื่อม Google Drive หนึ่งบัญชี/Shared Drive เพื่อเก็บไฟล์จริง ส่วน SMIS เก็บ metadata และสิทธิ์การเข้าถึง</p></div>'+status(s.drive_connected)+'</div><div class="drive-root-preview"><span class="drive-icon">▣</span><div><small>โฟลเดอร์หลักของระบบ</small><strong>'+root+'</strong><p>เมื่อเชื่อมสำเร็จ ระบบจะใช้โฟลเดอร์นี้เป็นราก และจะสร้างโฟลเดอร์ย่อยตามโมดูลเมื่อเปิดใช้งานในระยะต่อไป</p></div></div>'+(s.drive_connected?'<div class="drive-connected"><strong>'+esc(s.drive_account_email||"Google Drive")+'</strong><small>เชื่อมเมื่อ '+(s.drive_connected_at?thaiDateTime(s.drive_connected_at):"-")+'</small></div>':'<div class="notice warning"><strong>ยังไม่ได้เชื่อม Google Drive</strong><br>กด “เชื่อม Google Drive” เพื่อเลือกบัญชี Google ของสถานศึกษา ระบบจะขอสิทธิ์เฉพาะไฟล์ที่ SMIS สร้าง และสร้าง '+root+' อัตโนมัติ</div>')+(s.drive_connected?'<form class="drive-rename-form hidden" data-drive-rename-form><label class="field">ชื่อโฟลเดอร์ใหม่<input name="name" maxlength="100" required value="'+esc(folderName)+'"></label><div class="action-row"><button type="submit" class="primary-btn">บันทึกชื่อ</button><button type="button" class="secondary-btn" data-drive-rename-cancel>ยกเลิก</button></div></form>':'')+'<div class="action-row">'+(s.drive_connected?'<button class="secondary-btn" type="button" data-drive-refresh>ตรวจสอบสถานะอีกครั้ง</button><button class="secondary-btn" type="button" data-drive-connect data-reconnect>เชื่อมต่อใหม่</button><button class="secondary-btn" type="button" data-drive-rename>เปลี่ยนชื่อโฟลเดอร์</button>':'<button class="primary-btn" type="button" data-drive-connect>เชื่อม Google Drive</button>')+'</div></article></section>'+
  schoolProgramLibraryPanelHtml(programLibrary)+
  (s.can_invite_users?'<section class="panel"><div class="notice success"><strong>ตั้งค่าครบแล้ว</strong><br>โรงเรียนพร้อมเชิญผู้ใช้และกำหนดสิทธิ์</div><div class="action-row"><a class="primary-btn" href="#/users">ไปที่ผู้ใช้และสิทธิ์</a></div></section>':'');
}


async function organizationHtml(){
  const res=await supabase.from("lao_schools")
    .select("id,name_th,code,organization_id,is_active,source_system,lec_synced_at,lec_source_file_name,lec_province_name_th,lec_district_name_th,lec_organization_name_th,lao_organizations(id,name_th)")
    .order("name_th");
  if(res.error)throw res.error;
  const schools=res.data||[];
  state.orgSchools=schools;

  const rows=schools.map(s=>{
    const synced=s.source_system==="LEC"&&s.lec_synced_at;
    const source=synced?'<span class="pill success">LEC</span>':'<span class="pill warning">รอ LEC</span>';
    const area=[s.lec_district_name_th,s.lec_province_name_th].filter(Boolean).join(" · ")||"-";
    const last=s.lec_synced_at?thaiDateTime(s.lec_synced_at):"ยังไม่เคยนำเข้า";
    return '<tr><td>'+esc(s.lao_organizations&&s.lao_organizations.name_th||s.lec_organization_name_th||"-")+'</td><td><strong>'+esc(s.name_th)+'</strong><br><small>'+esc(s.code||"")+'</small></td><td>'+esc(area)+'</td><td>'+source+'<br><small>'+esc(last)+'</small></td><td><span class="pill success">อ่านจาก LEC</span></td></tr>';
  }).join("");

  const flow='<article class="panel source-only-panel"><div class="panel-head"><div><p class="eyebrow">LEC SOURCE ONLY</p><h2>ไม่กรอก อปท. หรือสถานศึกษาเอง</h2><p class="panel-sub">ข้อมูลทางราชการของ อปท. และสถานศึกษาจะถูกสร้างจากไฟล์ LEC เท่านั้น เพื่อให้ตรงกับระบบกลาง</p></div><span class="source-lock">🔒 LEC เท่านั้น</span></div><div class="onboarding-flow"><div><span>1</span><strong>เชิญ School Admin คนแรก</strong><small>Platform Admin ระบุเฉพาะอีเมลผู้ดูแลคนแรก</small></div><div><span>2</span><strong>ผู้รับยืนยันบัญชี</strong><small>ตั้งค่าโปรไฟล์และรหัสผ่านของตนเอง</small></div><div><span>3</span><strong>นำเข้าไฟล์ LEC</strong><small>ระบบสร้าง อปท. และสถานศึกษาอัตโนมัติจากข้อมูลในไฟล์</small></div></div>'+(state.isPlatformAdmin?'<div class="action-row"><a class="primary-btn" href="#/users">เชิญ School Admin คนแรก</a></div>':'')+'</article>';

  const list=schools.length
    ? '<article class="panel"><div class="panel-head"><div><p class="eyebrow">LEC master data</p><h2>อปท. และสถานศึกษาในระบบ</h2><p class="panel-sub">หน้านี้เป็นแบบอ่านอย่างเดียว หากข้อมูลเปลี่ยนให้แก้ที่ LEC แล้วนำเข้าไฟล์รอบใหม่</p></div></div><div class="table-wrap"><table><thead><tr><th>อปท.</th><th>สถานศึกษา</th><th>พื้นที่</th><th>ข้อมูลต้นทาง</th><th>สถานะ</th></tr></thead><tbody>'+rows+'</tbody></table></div></article>'
    : '<article class="panel"><div class="empty-state"><div class="empty-icon">🏫</div><h3>ยังไม่มีสถานศึกษาจาก LEC</h3><p>ไม่ต้องสร้าง อปท. หรือโรงเรียนด้วยมือ ให้เชิญ School Admin คนแรก แล้วผู้ดูแลโรงเรียนนำเข้าไฟล์ LEC เพื่อสร้างข้อมูลอัตโนมัติ</p>'+(state.isPlatformAdmin?'<a class="primary-btn" href="#/users">เชิญ School Admin คนแรก</a>':'')+'</div></article>';
  return '<section class="content-grid">'+flow+list+'</section>';
}

async function usersHtml(){
  if(!hasRole("platform_admin","school_admin"))return '<section class="panel"><div class="empty-state"><div class="empty-icon">🛡️</div><h3>เมนูนี้สำหรับผู้ดูแล</h3><p>บัญชีผู้ใช้ SMIS เริ่มต้นโดยผู้ดูแลเท่านั้น</p></div></section>';

  const school=currentSchool();

  if(state.isPlatformAdmin&&!school){
    const [linkRes,appRes]=await Promise.all([
      supabase.from("lao_school_admin_invite_links").select("id,token,label,is_active,expires_at,created_at").order("created_at",{ascending:false}).limit(50),
      supabase.from("lao_school_admin_applications").select("id,email,prefix,first_name_th,last_name_th,phone,claimed_organization_name,claimed_school_name,applicant_note,document_object_path,document_file_name,document_mime_type,document_size,status,created_at,reviewed_at,review_note").order("created_at",{ascending:false}).limit(100)
    ]);
    if(linkRes.error)throw linkRes.error;if(appRes.error)throw appRes.error;
    const base=location.origin+location.pathname;
    const links=(linkRes.data||[]).map(x=>{
      const url=base+"#/apply-school-admin/"+x.token;
      const open=x.is_active&&(!x.expires_at||new Date(x.expires_at)>new Date());
      return '<tr><td><strong>'+esc(x.label)+'</strong><br><small>'+thaiDateTime(x.created_at)+'</small></td><td><span class="pill '+(open?"success":"neutral")+'">'+(open?"เปิดรับ":"ปิด")+'</span></td><td><code class="link-code">'+esc(url)+'</code></td><td><div class="row-actions"><button class="secondary-btn compact-btn" type="button" data-copy-admin-link="'+esc(url)+'">คัดลอกลิงก์</button><button class="'+(x.is_active?"danger-btn":"secondary-btn")+' compact-btn" type="button" data-toggle-admin-link="'+x.id+'" data-next-active="'+(!x.is_active)+'">'+(x.is_active?"ปิดรับ":"เปิดรับ")+'</button></div></td></tr>';
    }).join("");
    const apps=(appRes.data||[]).map(x=>{
      const status={pending:["รอตรวจเอกสาร","warning"],approved:["อนุมัติแล้ว","success"],rejected:["ไม่อนุมัติ","danger"]}[x.status]||[x.status,"neutral"];
      const name=[x.prefix,x.first_name_th,x.last_name_th].filter(Boolean).join(" ");
      const actions=x.status==="pending"?'<div class="row-actions"><button class="secondary-btn compact-btn" type="button" data-view-verification="'+x.document_object_path+'">ดูเอกสาร</button><button class="primary-btn compact-btn" type="button" data-approve-admin-app="'+x.id+'">อนุมัติและส่งคำเชิญ</button><button class="danger-btn compact-btn" type="button" data-reject-admin-app="'+x.id+'">ไม่อนุมัติ</button></div>':'<button class="secondary-btn compact-btn" type="button" data-view-verification="'+x.document_object_path+'">ดูเอกสาร</button>';
      return '<tr><td><strong>'+esc(name)+'</strong><br><small>'+esc(x.email)+' · '+esc(x.phone||"-")+'</small></td><td>'+esc(x.claimed_organization_name||"-")+'<br><small>'+esc(x.claimed_school_name||"-")+'</small></td><td>'+esc(x.document_file_name)+'<br><small>'+Math.ceil((x.document_size||0)/1024)+' KB</small></td><td><span class="pill '+status[1]+'">'+status[0]+'</span></td><td>'+actions+'</td></tr>';
    }).join("");
    return '<section class="content-grid">'+
      (!state.currentMembership?'<article class="panel self-school-card"><div class="panel-head"><div><p class="eyebrow">My school</p><h2>ตั้งค่าสถานศึกษาของ Platform Admin</h2><p class="panel-sub">บัญชี Platform Admin สามารถเป็น School Admin ของโรงเรียนตนเองได้ โดยเริ่มจาก LEC เพื่อสร้าง school_id และสิทธิ์โรงเรียน</p></div></div><button class="primary-btn" type="button" data-platform-self-school>เริ่มจาก LEC ของโรงเรียนฉัน</button></article>':'')+
      '<article class="panel"><div class="panel-head"><div><p class="eyebrow">School Admin invitation link</p><h2>ลิงก์รับคำขอ School Admin</h2><p class="panel-sub">คัดลอกลิงก์ส่งให้ผู้ที่จะเป็น School Admin ผู้สมัครต้องแนบเอกสารยืนยันทุกครั้ง และลิงก์สามารถเปิด/ปิดรับคำขอได้</p></div></div><form id="admin-link-form" class="responsive-form-grid admin-link-form"><label class="field">ชื่อ/หมายเหตุของลิงก์<input name="label" value="รับคำขอ School Admin" required></label><label class="field">อายุลิงก์<select name="expires_days"><option value="30">30 วัน</option><option value="7">7 วัน</option><option value="90">90 วัน</option><option value="">ไม่กำหนดวันหมดอายุ</option></select></label><div class="span-all"><button class="primary-btn" type="submit">สร้างลิงก์ใหม่</button></div></form>'+(links?'<div class="table-wrap"><table><thead><tr><th>ลิงก์</th><th>สถานะ</th><th>URL</th><th>จัดการ</th></tr></thead><tbody>'+links+'</tbody></table></div>':'<div class="empty-state compact-empty"><div class="empty-icon">🔗</div><h3>ยังไม่มีลิงก์รับคำขอ</h3></div>')+'</article>'+
      '<article class="panel"><div class="panel-head"><div><p class="eyebrow">Verification queue</p><h2>คำขอ School Admin และเอกสารยืนยัน</h2><p class="panel-sub">ตรวจเอกสารก่อนอนุมัติ เมื่ออนุมัติแล้วระบบจึงส่งคำเชิญบัญชี SMIS ไปยังอีเมลผู้สมัคร</p></div></div>'+(apps?'<div class="table-wrap"><table><thead><tr><th>ผู้สมัคร</th><th>อปท./สถานศึกษา</th><th>เอกสาร</th><th>สถานะ</th><th>ดำเนินการ</th></tr></thead><tbody>'+apps+'</tbody></table></div>':'<div class="empty-state compact-empty"><div class="empty-icon">📎</div><h3>ยังไม่มีคำขอรอตรวจสอบ</h3></div>')+'</article>'+
    '</section>';
  }
  if(!school)return '<section class="panel"><div class="empty-state"><div class="empty-icon">🏫</div><h3>ยังไม่มีสถานศึกษา</h3><p>สถานศึกษาจะถูกสร้างจาก LEC หลัง School Admin คนแรกยืนยันบัญชี</p></div></section>';

  const isLocalAdmin=isSchoolAdminContext();
  if(isLocalAdmin){
    const setupRes=await supabase.rpc("lao_school_setup_status",{p_school_id:school.id});
    if(setupRes.error)throw setupRes.error;
    state.schoolSetup=setupRes.data||null;
    if(!schoolSetupReady()){
      return '<section class="content-grid"><article class="panel"><div class="empty-state"><div class="empty-icon">⚙</div><h3>ตั้งค่าสถานศึกษาให้ครบก่อน</h3><p>ต้องนำเข้า LEC บันทึกค่าพื้นฐาน และเชื่อม Google Drive ก่อนจึงจะเชิญผู้ใช้หรือแต่งตั้งผู้ดูแลร่วมได้</p><a class="primary-btn" href="#/setup">ไปตั้งค่าสถานศึกษา</a></div></article></section>';
    }
  }

  const hasAdminRes=await supabase.rpc("lao_school_has_admin",{p_school_id:school.id});
  if(hasAdminRes.error)throw hasAdminRes.error;
  const schoolHasAdmin=hasAdminRes.data===true;
  const platformMayInvite=false;

  const invRes=await supabase.from("lao_user_invitations")
    .select("id,email,role_code,invitation_mode,status,sent_at,accepted_at")
    .eq("school_id",school.id).order("sent_at",{ascending:false}).limit(100);
  if(invRes.error)throw invRes.error;

  const roleOptions=isLocalAdmin
    ? [["school_admin","ผู้ดูแลสถานศึกษาร่วม"],["school_executive","ผู้บริหารสถานศึกษา"],["registrar","งานทะเบียน"],["academic_officer","งานวิชาการ"],["teacher","ครู"],["staff","บุคลากร"]]
    : [["school_admin","ผู้ดูแลสถานศึกษาคนแรก"]];
  const canInvite=isLocalAdmin||platformMayInvite;
  const inviteForm=canInvite
    ? '<article class="panel form-card"><div class="panel-head"><div><p class="eyebrow">PERSONNEL ACCOUNT</p><h2>เชิญบุคลากรเข้า SMIS</h2><p class="panel-sub">'+(state.isPlatformAdmin?'Platform Admin เชิญเฉพาะ School Admin คนแรกของสถานศึกษาที่มีอยู่แล้ว':'ใช้หน้านี้สำหรับผู้บริหาร ครู และบุคลากรของสถานศึกษาเท่านั้น นักเรียนและผู้ปกครองเข้าใช้งานผ่านเว็บไซต์ของโรงเรียน')+'</p></div></div><form id="invite-user-form" class="form-grid" style="margin-top:18px"><label class="field">อีเมลบุคลากร<input name="email" type="email" autocomplete="off" required placeholder="name@example.com"></label><label class="field">บทบาท<select name="role_code" required>'+roleOptions.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join("")+'</select></label><div class="span-2 notice">ผู้รับยืนยันอีเมล ตั้งค่าโปรไฟล์ และกำหนดรหัสผ่านของตนเองก่อนใช้งาน SMIS สำหรับบุคลากร</div><div class="span-2"><button class="primary-btn" type="submit">ส่งคำเชิญทางอีเมล</button></div></form></article>'
    : '<article class="panel"><div class="notice"><strong>'+((state.isPlatformAdmin&&!schoolHasAdmin)?"การแต่งตั้ง School Admin ต้องผ่านลิงก์และเอกสารยืนยัน":"โรงเรียนมี School Admin แล้ว")+'</strong><br>'+((state.isPlatformAdmin&&!schoolHasAdmin)?"กลับไปมุมมองทุกสถานศึกษา แล้วใช้ “ลิงก์รับคำขอ School Admin” เพื่อให้ผู้สมัครแนบเอกสารก่อนอนุมัติ":"การสร้างผู้ใช้และผู้ดูแลร่วมเป็นหน้าที่ของ School Admin โรงเรียนนี้ Platform Admin ตรวจสอบได้แต่ไม่สร้างผู้ใช้แทน")+'</div></article>';

  const rows=(invRes.data||[]).map(x=>{
    const status={pending:["รอยืนยัน","warning"],onboarding:["รอนำเข้า LEC","warning"],accepted:["เปิดใช้งานแล้ว","success"],revoked:["ยกเลิก","neutral"],failed:["ส่งไม่สำเร็จ","danger"]}[x.status]||[x.status,"neutral"];
    return '<tr><td><strong>'+esc(x.email)+'</strong><br><small>'+thaiDateTime(x.sent_at)+'</small></td><td>'+esc(roleLabels[x.role_code]||x.role_code)+'</td><td><span class="pill '+status[1]+'">'+status[0]+'</span></td><td>'+esc(x.invitation_mode==="platform_first_admin"?"Platform Admin · คนแรก":"School Admin")+'</td></tr>';
  }).join("");
  const history='<article class="panel"><div class="panel-head"><div><p class="eyebrow">Invitation history</p><h2>บัญชีและคำเชิญ · '+esc(school.name_th)+'</h2></div></div>'+(rows?'<div class="table-wrap"><table><thead><tr><th>อีเมล</th><th>บทบาท</th><th>สถานะ</th><th>ผู้รับผิดชอบ</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty-state"><div class="empty-icon">✉️</div><h3>ยังไม่มีคำเชิญ</h3></div>')+'</article>';
  return '<section class="content-grid">'+inviteForm+history+'</section>';
}

function noticeRoute(n){
  const t=String(n?.notification_type||""),e=n?.entity_type;
  if(e==="attendance_room")return attendanceNoticeRoute(n);
  if(e==="attendance_delegation")return "#/attendance";
  if(e==="personnel_join_request")return /request/.test(t)?"#/personnel/requests":/approved/.test(t)?"#/profile":"";
  if(e==="personnel")return /authority/.test(t)?"#/personnel":"#/personnel/"+encodeURIComponent(n.entity_id||"registry");
  if(e==="teaching_workload")return /submitted/.test(t)?"#/academics/workload":"#/teacher-work";
  if(e==="subject_group_task")return "#/teacher-work/subject-group";
  if(e==="course_curriculum")return "#/academics/subjects";
  if(e==="assessment_book")return "#/academic-group";
  if(e==="homeroom_assignment")return "#/attendance";
  if(e==="membership")return /request/.test(t)?"#/users":"#/membership";
  return "";
}
function notificationsHtml(){
  const rows=state.notifications.map(n=>{
    const unread=!n.read_at,route=noticeRoute(n);
    return '<article class="notification-card '+(unread?"unread":"")+(route||unread?" tappable":"")+'"'+(route||unread?' role="button" tabindex="0" data-notice="'+esc(n.id)+'"':'')+'><div class="notification-icon">🔔</div><div class="notification-copy"><div class="notification-title"><strong>'+esc(n.title)+'</strong>'+(unread?'<span class="notice-dot" aria-label="ยังไม่อ่าน"></span>':'')+'</div><p>'+esc(n.body||"")+'</p><small>'+thaiDateTime(n.created_at)+'</small></div><span class="notice-go" aria-hidden="true">'+(route?"›":"")+'</span></article>';
  }).join("");
  return '<div class="notice-page">'+pushCardHtml(true)+'<section class="panel">'+(rows?'<div class="notification-list">'+rows+'</div>':'<div class="empty-state"><div class="empty-icon">🔔</div><h3>ยังไม่มีการแจ้งเตือน</h3></div>')+'</section></div>';
}

function lecHeaderText(v){return String(v==null?"":v).replace(/\u00a0/g," ").replace(/\s+/g," ").trim();}
function lecHeaderNorm(v){return lecHeaderText(v).replace(/[\s\/\\:;,.()\[\]{}\-_–—]/g,"").toLowerCase();}
function lecCellText(cell){
  if(cell==null)return "";
  if(typeof cell==="string")return cell.trim();
  if(typeof cell==="number")return String(cell);
  if(cell instanceof Date){
    const d=String(cell.getDate()).padStart(2,"0"),m=String(cell.getMonth()+1).padStart(2,"0");
    const y=cell.getFullYear()+543;
    return d+"/"+m+"/"+y;
  }
  return String(cell).trim();
}
function lecWorksheetMatrix(ws){
  if(!ws)return [];
  // Validate the complete used range before allocating. Never pass a partial roster.
  const checkRange=(rows,cols)=>{
    if(rows>50000||cols>512||rows*cols>3000000){
      throw new Error("ชีตมีขนาดใหญ่เกินไป ("+rows+" แถว × "+cols+" คอลัมน์) กรุณาลบแถวและคอลัมน์ว่างท้ายชีต แล้วเลือกไฟล์ที่มีนักเรียนครบทุกคน");
    }
  };
  let range=null;
  if(ws["!ref"]){
    range=XLSX.utils.decode_range(ws["!ref"]);
    checkRange(range.e.r+1,range.e.c+1);
  }
  let rows;
  try{
    rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:"",blankrows:true,range:0});
  }catch(error){
    if(!range)throw error;
  }
  if(!rows?.length&&range){
    rows=Array.from({length:range.e.r+1},(_,r)=>Array.from({length:range.e.c+1},(_,c)=>{
      const cell=ws[XLSX.utils.encode_cell({r,c})];
      return cell?.v??cell?.w??"";
    }));
  }
  if(!rows?.length)return [];
  const width=rows.reduce((n,row)=>Math.max(n,row?.length||0),1);
  checkRange(rows.length,width);
  const matrix=rows.map(row=>Array.from({length:width},(_,c)=>lecCellText(row?.[c])));

  (ws["!merges"]||[]).forEach(m=>{
    if(m.s.r>=matrix.length||m.s.c>=width)return;
    const value=matrix[m.s.r]&&matrix[m.s.r][m.s.c]||"";
    if(!value)return;
    for(let r=m.s.r;r<=Math.min(m.e.r,matrix.length-1);r++){
      for(let col=m.s.c;col<=Math.min(m.e.c,width-1);col++){
        if(!matrix[r][col])matrix[r][col]=value;
      }
    }
  });
  return matrix;
}

function lecFindHeaderStart(matrix){
  const limit=Math.min(matrix.length,60);
  for(let r=0;r<limit;r++){
    const n=matrix[r].map(lecHeaderNorm);
    const hasStudentNo=n.some(x=>x.includes("เลขประจำตัวนักเรียน"));
    const hasName=n.some(x=>x==="ชื่อ"||x.includes("คำนำหน้า")||x.includes("นามสกุล"));
    if(hasStudentNo&&(n.some(x=>x.includes("ลำดับที่"))||hasName))return r;
  }
  return -1;
}
function lecFlattenHeaders(matrix,start){
  let studentNoCol=-1;
  for(let r=start;r<Math.min(matrix.length,start+5);r++){
    const c=matrix[r].findIndex(v=>lecHeaderNorm(v).includes("เลขประจำตัวนักเรียน"));
    if(c>=0){studentNoCol=c;break;}
  }
  if(studentNoCol<0)throw new Error("ไม่พบคอลัมน์เลขประจำตัวนักเรียน");
  let dataStart=-1;
  for(let r=start+1;r<Math.min(matrix.length,start+12);r++){
    const sid=lecHeaderText(matrix[r][studentNoCol]);
    const first=lecHeaderText(matrix[r][0]);
    if(sid&&(!lecHeaderNorm(sid).includes("เลขประจำตัวนักเรียน"))&&(/^\d+$/.test(first)||/^\d+$/.test(sid))){
      dataStart=r;break;
    }
  }
  if(dataStart<0)dataStart=start+2;
  const colCount=Math.max(...matrix.slice(start,Math.min(dataStart+1,matrix.length)).map(row=>row.length),0);
  const headers=[];
  for(let col=0;col<colCount;col++){
    const parts=[];
    for(let r=start;r<dataStart;r++){
      const v=lecHeaderText(matrix[r][col]);
      if(v&&!parts.includes(v))parts.push(v);
    }
    headers.push(parts.join(" / ")||("คอลัมน์ "+(col+1)));
  }
  return {headers,dataStart,studentNoCol};
}
function lecFindCol(headers,{include=[],exclude=[]}){
  const inc=include.map(lecHeaderNorm),exc=exclude.map(lecHeaderNorm);
  let best=-1,rank=0;
  headers.forEach((header,col)=>{
    const name=lecHeaderNorm(header);
    if(!inc.every(x=>name.includes(x))||exc.some(x=>name.includes(x)))return;
    const leaf=lecHeaderNorm(String(header).split("/").pop());
    const score=name===inc.join("")?3:leaf===inc[inc.length-1]?2:1;
    if(score>rank){best=col;rank=score;}
  });
  return best;
}
function lecBuildMap(headers){
  const map={};
  const topExclude=["บิดา","มารดา","ผู้ปกครอง","ที่อยู่ตามทะเบียนบ้าน","ที่อยู่ปัจจุบัน"];
  const put=(key,include,exclude=[])=>{const x=lecFindCol(headers,{include,exclude});if(x>=0)map[key]=x;};

  // Official school identity columns from the LEC report.
  put("school_province",["จังหวัด"],topExclude);
  put("school_district",["อำเภอ"],topExclude);
  put("organization_name_th",["อปท"],["รหัส"]);
  put("school_name_th",["สถานศึกษา"],["รหัส","ประเภท","ที่อยู่","โทรศัพท์","อีเมล"]);
  if(map.school_name_th==null)put("school_name_th",["ชื่อโรงเรียน"],["รหัส"]);
  put("academic_year_be",["ปีการศึกษา"]);
  put("term_no",["ภาคเรียน"]);

  put("student_no",["เลขประจำตัวนักเรียน"]);
  put("prefix",["คำนำหน้า"],topExclude);
  const names=headers.map(h=>{
    const full=lecHeaderNorm(h);
    const leaf=lecHeaderNorm(String(h).split("/").pop());
    if([...topExclude,"สถานศึกษา","โรงเรียน","อปท","องค์กร","คำนำหน้า","ชื่อเรื่อง","อังกฤษ"].some(x=>full.includes(x)))return "";
    return /^(?:ชื่อ|ชื่อตัว|ชื่อจริง|ชื่อนักเรียน|ชื่อผู้เรียน|ชื่อเด็ก)(?:ภาษาไทย|ไทย)?$/.test(leaf)?leaf:"";
  });
  const first=names.indexOf("ชื่อ")>=0?names.indexOf("ชื่อ"):names.findIndex(Boolean);
  if(first>=0)map.first_name_th=first;
  const surname=headers.findIndex(h=>{
    const full=lecHeaderNorm(h),leaf=lecHeaderNorm(String(h).split("/").pop());
    return ![...topExclude,"อังกฤษ","สถานศึกษา","โรงเรียน"].some(x=>full.includes(x))
      &&/^(?:นามสกุล|ชื่อสกุล|สกุล)(?:นักเรียน|ผู้เรียน)?(?:ภาษาไทย|ไทย)?$/.test(leaf);
  });
  if(surname>=0)map.last_name_th=surname;
  if(map.first_name_th===map.last_name_th)delete map.last_name_th;
  put("birth_date",["วันเดือนปี","เกิด"]);
  put("race",["เชื้อชาติ"]);
  put("nationality",["สัญชาติ"]);
  put("religion",["ศาสนา"],["บิดา","มารดา","ผู้ปกครอง"]);
  put("citizen_id",["เลขประจำตัวประช"]);
  put("admission_date",["วันเดือนปี","เข้าศึกษา"]);
  put("height_cm",["ส่วนสูง"]);
  put("weight_kg",["น้ำหนัก"]);
  put("student_condition",["สภาพนักเรียน"]);
  put("family_status",["สถานภาพ"]);
  put("tuition_reimbursement",["สิทธิการเบิกค่าเล่าเรียน"]);
  put("medical_reimbursement",["สิทธิการเบิกค่ารักษาพยาบาล"]);
  let x=lecFindCol(headers,{include:["ระดับชั้น"]}); if(x<0)x=lecFindCol(headers,{include:["ชั้น"],exclude:["คำนำหน้า"]}); if(x>=0)map.grade_level=x;
  x=lecFindCol(headers,{include:["ห้องเรียน"]}); if(x<0)x=lecFindCol(headers,{include:["ห้อง"]}); if(x>=0)map.classroom=x;

  for(const [group,key] of [["บิดา","father"],["มารดา","mother"],["ผู้ปกครอง","guardian"]]){
    for(const [field,labels] of [["prefix",["คำนำหน้า"]],["first_name",["ชื่อ"]],["last_name",["นามสกุล"]],["religion",["ศาสนา"]],["occupation",["อาชีพ"]],["monthly_income",["รายได้"]],["phone",["เบอร์โทร"]],["relationship",["ความเกี่ยวข้อง"]]]){
      const col=lecFindCol(headers,{include:[group,...labels]}); if(col>=0)map[key+"."+field]=col;
    }
  }
  for(const [group,key] of [["ที่อยู่ตามทะเบียนบ้าน","registered_address"],["ที่อยู่ปัจจุบัน","current_address"]]){
    for(const [field,labels] of [["house_no",["เลขที่"]],["moo",["หมู่ที่"]],["road",["ถนน"]],["subdistrict",["ตำบล"]],["district",["อำเภอ"]],["province",["จังหวัด"]],["postal_code",["รหัสไปรษณีย์"]]]){
      const col=lecFindCol(headers,{include:[group,...labels]}); if(col>=0)map[key+"."+field]=col;
    }
  }
  return map;
}
function lecRowObject(headers,row){
  const out={},used={};
  headers.forEach((h,idx)=>{
    let k=h||("คอลัมน์ "+(idx+1)); used[k]=(used[k]||0)+1;
    if(used[k]>1)k=k+" ["+used[k]+"]";
    out[k]=lecCellText(row[idx]);
  });
  return out;
}
function lecMappedValue(row,map,key){
  const col=map[key]; return col==null?undefined:lecCellText(row[col]);
}
function lecBuildCanonical(row,map){
  const c={};
  const set=(key)=>{const v=lecMappedValue(row,map,key);if(v!==undefined)c[key]=v;};
  ["school_province","school_district","organization_name_th","school_name_th","academic_year_be","term_no","student_no","prefix","first_name_th","last_name_th","birth_date","race","nationality","religion","citizen_id","admission_date","height_cm","weight_kg","student_condition","family_status","tuition_reimbursement","medical_reimbursement","grade_level","classroom"].forEach(set);
  for(const group of ["father","mother","guardian"]){
    const o={};
    for(const field of ["prefix","first_name","last_name","religion","occupation","monthly_income","phone","relationship"]){
      const v=lecMappedValue(row,map,group+"."+field); if(v!==undefined)o[field]=v;
    }
    if(Object.values(o).some(v=>v))c[group]=o;
  }
  for(const group of ["registered_address","current_address"]){
    const o={};
    for(const field of ["house_no","moo","road","subdistrict","district","province","postal_code"]){
      const v=lecMappedValue(row,map,group+"."+field); if(v!==undefined)o[field]=v;
    }
    if(Object.values(o).some(v=>v))c[group]=o;
  }
  return c;
}
function lecHeaderMapForServer(headers,map){
  return Object.fromEntries(Object.entries(map).map(([key,col])=>[key,headers[col]||("คอลัมน์ "+(col+1))]));
}
async function lecSha256(buffer){
  if(!crypto||!crypto.subtle)return null;
  const digest=await crypto.subtle.digest("SHA-256",buffer);
  return Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,"0")).join("");
}
function lecMetaFind(matrix,headerStart,labels){
  const rows=matrix.slice(0,Math.max(headerStart,0)),normLabels=labels.map(lecHeaderNorm);
  for(const row of rows){
    for(let col=0;col<row.length;col++){
      const raw=lecHeaderText(row[col]); if(!raw)continue;
      const norm=lecHeaderNorm(raw);
      for(let j=0;j<normLabels.length;j++){
        const label=labels[j],nLabel=normLabels[j];
        if(!norm.includes(nLabel))continue;
        const parts=raw.split(/[:：]/);
        if(parts.length>1){
          const tail=parts.slice(1).join(":").trim();
          if(tail)return tail;
        }
        const idx=raw.indexOf(label);
        if(idx>=0){
          const tail=raw.slice(idx+label.length).replace(/^\s*[-–—:]?\s*/,"").trim();
          if(tail)return tail;
        }
        for(let k=col+1;k<Math.min(row.length,col+5);k++){
          const next=lecHeaderText(row[k]); if(next)return next;
        }
      }
    }
  }
  return null;
}
function lecUniqueMappedValues(matrix,dataStart,map,key){
  const values=[],seen=new Set();
  for(let r=dataStart;r<matrix.length;r++){
    const studentNo=lecMappedValue(matrix[r],map,"student_no");
    if(!studentNo)continue;
    const value=lecMappedValue(matrix[r],map,key);
    if(!value)continue;
    const norm=lecHeaderNorm(value);
    if(seen.has(norm))continue;
    seen.add(norm);values.push(value);
    if(values.length>=10)break;
  }
  return values;
}
function lecArabicDigits(value){
  const th="๐๑๒๓๔๕๖๗๘๙";
  return String(value==null?"":value).replace(/[๐-๙]/g,d=>String(th.indexOf(d)));
}
function lecParseAcademicYear(value){
  const text=lecArabicDigits(value);
  const years=(text.match(/(?:24|25|26|27)\d{2}/g)||[]).map(Number);
  return years.find(y=>y>=2400&&y<=2800)||null;
}
function lecParseTerm(value){
  const text=lecArabicDigits(value).trim();
  if(/^[1-4]$/.test(text))return Number(text);
  const m=text.match(/ภาคเรียน(?:ที่)?\s*([1-4])(?:\D|$)/i);
  return m?Number(m[1]):null;
}
function lecPeriodFromFileName(fileName){
  const stem=String(fileName||"").replace(/\.(?:xls|xlsx)$/i,"").trim();
  const m=stem.match(/(?:^|[\s_-])((?:25)?\d{2})[._-]([1-4])$/);
  if(!m)return {academic_year_be:null,term_no:null,source:null};
  let year=Number(m[1]),term=Number(m[2]);
  if(year>=0&&year<=99)year+=2500;
  if(year<2400||year>2800)return {academic_year_be:null,term_no:null,source:null};
  return {academic_year_be:year,term_no:term,source:"filename"};
}
function lecPeriodFromSheet(matrix,headerStart,map,dataStart){
  const yearValues=lecUniqueMappedValues(matrix,dataStart,map,"academic_year_be");
  const termValues=lecUniqueMappedValues(matrix,dataStart,map,"term_no");
  const yearFromRows=yearValues.map(lecParseAcademicYear).filter(Boolean);
  const termFromRows=termValues.map(lecParseTerm).filter(Boolean);
  const topText=matrix.slice(0,Math.max(headerStart,0)).flat().map(lecHeaderText).filter(Boolean).join(" ");
  const headerYear=lecParseAcademicYear(lecMetaFind(matrix,headerStart,["ปีการศึกษา"]));
  const academicYearBe=yearFromRows[0]||headerYear||lecParseAcademicYear(topText);
  const headerTerm=lecParseTerm(lecMetaFind(matrix,headerStart,["ภาคเรียนที่","ภาคเรียน"]))||lecParseTerm(topText);
  const termNo=termFromRows[0]||headerTerm;
  if(headerYear)yearFromRows.push(headerYear);
  if(headerTerm)termFromRows.push(headerTerm);
  return {
    academic_year_be:academicYearBe,
    term_no:termNo,
    period_conflicts:[
      ...(new Set(yearFromRows).size>1?["ปีการศึกษา"]:[]),
      ...(new Set(termFromRows).size>1?["ภาคเรียน"]:[])
    ]
  };
}
function lecDetectMetadata(matrix,headerStart,map,dataStart){
  const topRows=matrix.slice(0,Math.max(headerStart,0));
  const period=lecPeriodFromSheet(matrix,headerStart,map,dataStart);
  const texts=topRows.flat().map(lecHeaderText).filter(Boolean);
  const schoolValues=lecUniqueMappedValues(matrix,dataStart,map,"school_name_th");
  const orgValues=lecUniqueMappedValues(matrix,dataStart,map,"organization_name_th");
  const provinceValues=lecUniqueMappedValues(matrix,dataStart,map,"school_province");
  const districtValues=lecUniqueMappedValues(matrix,dataStart,map,"school_district");

  const topSchool=lecMetaFind(matrix,headerStart,["ชื่อสถานศึกษา","ชื่อโรงเรียน","สถานศึกษา"]);
  const topOrg=lecMetaFind(matrix,headerStart,["ชื่อ อปท.","ชื่ออปท.","อปท.","อปท"]);
  const topProvince=lecMetaFind(matrix,headerStart,["จังหวัด"]);
  const topDistrict=lecMetaFind(matrix,headerStart,["อำเภอ/เขต","อำเภอ","เขต"]);

  let schoolName=schoolValues[0]||topSchool;
  if(!schoolName)schoolName=texts.find(x=>/^โรงเรียน/.test(x)&&!x.includes("รายงาน")&&!x.includes("ข้อมูลนักเรียน"))||null;

  const conflicts=[];
  if(schoolValues.length>1)conflicts.push("สถานศึกษา");
  if(orgValues.length>1)conflicts.push("อปท.");
  if(provinceValues.length>1)conflicts.push("จังหวัด");
  if(districtValues.length>1)conflicts.push("อำเภอ");

  return {
    school_code:lecMetaFind(matrix,headerStart,["รหัสสถานศึกษา","รหัสโรงเรียน","รหัสสถานศึกษา LEC"]),
    school_name_th:schoolName,
    organization_name_th:orgValues[0]||topOrg||null,
    province_name_th:provinceValues[0]||topProvince||null,
    district_name_th:districtValues[0]||topDistrict||null,
    academic_year_be:period.academic_year_be,
    term_no:period.term_no,
    school_phone:lecMetaFind(matrix,headerStart,["โทรศัพท์สถานศึกษา","โทรศัพท์โรงเรียน","โทรศัพท์","เบอร์โทรศัพท์"]),
    school_email:lecMetaFind(matrix,headerStart,["อีเมลสถานศึกษา","อีเมลโรงเรียน","E-mail","Email"]),
    school_website_url:lecMetaFind(matrix,headerStart,["เว็บไซต์สถานศึกษา","เว็บไซต์โรงเรียน","เว็บไซต์","Website"]),
    school_address_text:lecMetaFind(matrix,headerStart,["ที่อยู่สถานศึกษา","ที่อยู่โรงเรียน"]),
    report_heading:texts.find(x=>x.includes("รายงานรายละเอียดข้อมูลนักเรียน"))||null,
    school_metadata_conflicts:conflicts,
    period_conflicts:period.period_conflicts,
    metadata_sources:{
      school:schoolValues[0]?"column":(topSchool?"report_header":null),
      organization:orgValues[0]?"column":(topOrg?"report_header":null),
      province:provinceValues[0]?"column":(topProvince?"report_header":null),
      district:districtValues[0]?"column":(topDistrict?"report_header":null)
    }
  };
}

function lecSheetProfile(wb,sheetName){
  const ws=wb.Sheets[sheetName];
  if(!ws)return null;
  const matrix=lecWorksheetMatrix(ws);
  const headerStart=lecFindHeaderStart(matrix);
  if(headerStart<0)return {sheetName,valid:false,rowCount:0,missing:["หัวตาราง LEC"],score:0};
  let flat;
  try{flat=lecFlattenHeaders(matrix,headerStart);}catch(e){
    return {sheetName,valid:false,rowCount:0,missing:["เลขประจำตัวนักเรียน"],score:0};
  }

  const headers=flat.headers,map=lecBuildMap(headers);
  const metadata=lecDetectMetadata(matrix,headerStart,map,flat.dataStart);
  const missing=[];

  if(!metadata.province_name_th)missing.push("จังหวัด");
  if(!metadata.district_name_th)missing.push("อำเภอ");
  if(!metadata.organization_name_th)missing.push("อปท.");
  if(!metadata.school_name_th)missing.push("สถานศึกษา");
  if(map.student_no==null)missing.push("เลขประจำตัวนักเรียน");
  if(map.first_name_th==null)missing.push("ชื่อ");
  if(map.last_name_th==null)missing.push("นามสกุล");
  if(metadata.period_conflicts&&metadata.period_conflicts.length)missing.push(...metadata.period_conflicts.map(x=>x+"ไม่สอดคล้อง"));

  let rowCount=0;
  for(let r=flat.dataStart;r<matrix.length;r++)if(lecMappedValue(matrix[r],map,"student_no"))rowCount++;

  const corePresent=7-missing.filter(x=>!x.endsWith("ไม่สอดคล้อง")).length;
  const score=corePresent*100000+Math.min(rowCount,99999);
  return {sheetName,valid:missing.length===0&&rowCount>0,rowCount,missing,score,matrix,headerStart,flat,headers,map,metadata};
}
function lecStandardSheet1PositionalMap(){
  return {
    school_province:1,school_district:2,organization_name_th:3,school_name_th:4,
    student_no:5,prefix:7,first_name_th:8,last_name_th:9,birth_date:10,
    nationality:11,race:12,religion:13,citizen_id:14,admission_date:15,
    grade_level:16,classroom:17,height_cm:20,weight_kg:21,student_condition:22,
    "father.prefix":37,"father.first_name":38,"father.last_name":39,"father.religion":40,
    "father.occupation":41,"father.monthly_income":42,"father.phone":43,
    "mother.prefix":44,"mother.first_name":45,"mother.last_name":46,"mother.religion":47,
    "mother.occupation":48,"mother.monthly_income":49,"mother.phone":50,
    family_status:51,
    "guardian.prefix":52,"guardian.first_name":53,"guardian.last_name":54,"guardian.religion":55,
    "guardian.occupation":56,"guardian.monthly_income":57,"guardian.relationship":58,"guardian.phone":59,
    tuition_reimbursement:60,medical_reimbursement:61,
    "registered_address.house_no":62,"registered_address.moo":63,"registered_address.road":64,
    "registered_address.subdistrict":65,"registered_address.district":66,"registered_address.province":67,
    "current_address.house_no":68,"current_address.moo":69,"current_address.road":70,
    "current_address.subdistrict":71,"current_address.district":72,"current_address.province":73,
    "current_address.postal_code":74
  };
}
function lecStandardSheet1PositionalProfile(wb,sheetName){
  if(String(sheetName||"").trim().toLowerCase()!=="sheet1")return null;
  const ws=wb.Sheets[sheetName];
  if(!ws)return null;
  const matrix=lecWorksheetMatrix(ws);
  const map=lecStandardSheet1PositionalMap(),dataStart=3,studentNoCol=5;
  const width=Math.max(...matrix.slice(0,Math.min(matrix.length,8)).map(row=>row.length),0);

  const headers=Array.from({length:Math.max(width,75)},(_,i)=>"LEC คอลัมน์ "+(i+1));
  const labels={
    0:"ลำดับที่",1:"จังหวัด",2:"อำเภอ",3:"อปท.",4:"สถานศึกษา",5:"เลขประจำตัวนักเรียน",
    7:"คำนำหน้า",8:"ชื่อ",9:"นามสกุล",10:"วัน/เดือน/ปี เกิด",11:"สัญชาติ",12:"เชื้อชาติ",
    13:"ศาสนา",14:"เลขประจำตัวประชาชน",15:"วัน/เดือน/ปี ที่เข้าศึกษา",16:"ชั้นปี",17:"ห้องเรียน",
    20:"ส่วนสูง",21:"น้ำหนัก",22:"สภาพนักเรียน",37:"บิดา / คำนำหน้า",38:"บิดา / ชื่อ",
    39:"บิดา / นามสกุล",40:"บิดา / ศาสนา",41:"บิดา / อาชีพ",42:"บิดา / รายได้/เดือน",
    43:"บิดา / เบอร์โทร",44:"มารดา / คำนำหน้า",45:"มารดา / ชื่อ",46:"มารดา / นามสกุล",
    47:"มารดา / ศาสนา",48:"มารดา / อาชีพ",49:"มารดา / รายได้/เดือน",50:"มารดา / เบอร์โทร",
    51:"สถานภาพ",52:"ผู้ปกครอง / คำนำหน้า",53:"ผู้ปกครอง / ชื่อ",54:"ผู้ปกครอง / นามสกุล",
    55:"ผู้ปกครอง / ศาสนา",56:"ผู้ปกครอง / อาชีพ",57:"ผู้ปกครอง / รายได้/เดือน",
    58:"ผู้ปกครอง / ความเกี่ยวข้อง",59:"ผู้ปกครอง / เบอร์โทร",60:"สิทธิการเบิกค่าเล่าเรียน",
    61:"สิทธิการเบิกค่ารักษาพยาบาล",62:"ที่อยู่ตามทะเบียนบ้าน / เลขที่",63:"ที่อยู่ตามทะเบียนบ้าน / หมู่ที่",
    64:"ที่อยู่ตามทะเบียนบ้าน / ถนน/ตรอก/ซอย",65:"ที่อยู่ตามทะเบียนบ้าน / ตำบล",
    66:"ที่อยู่ตามทะเบียนบ้าน / อำเภอ/เขต",67:"ที่อยู่ตามทะเบียนบ้าน / จังหวัด",
    68:"ที่อยู่ปัจจุบัน / เลขที่",69:"ที่อยู่ปัจจุบัน / หมู่ที่",70:"ที่อยู่ปัจจุบัน / ถนน/ตรอก/ซอย",
    71:"ที่อยู่ปัจจุบัน / ตำบล",72:"ที่อยู่ปัจจุบัน / อำเภอ/เขต",73:"ที่อยู่ปัจจุบัน / จังหวัด",
    74:"ที่อยู่ปัจจุบัน / รหัสไปรษณีย์"
  };
  Object.entries(labels).forEach(([col,label])=>{headers[Number(col)]=label;});

  let rowCount=0,firstDataRow=null;
  const schoolValues=new Set(),districtValues=new Set(),orgValues=new Set(),provinceValues=new Set();
  for(let r=dataStart;r<matrix.length;r++){
    const row=matrix[r]||[];
    const sid=lecCellText(row[5]);
    if(!sid)continue;
    rowCount++;
    if(!firstDataRow)firstDataRow=row;
    const province=lecCellText(row[1]),district=lecCellText(row[2]),org=lecCellText(row[3]),school=lecCellText(row[4]);
    if(province)provinceValues.add(province);
    if(district)districtValues.add(district);
    if(org)orgValues.add(org);
    if(school)schoolValues.add(school);
  }

  const diagnostics={matrix_rows:matrix.length,width,rowCount,expected_data_start_row:4,student_no_column:"F"};
  if(matrix.length<4){
    return {sheetName,valid:false,rowCount:0,missing:["ข้อมูลใน Sheet1 ไม่ถึงแถว 4"],score:0,matrix,headerStart:1,flat:{headers,dataStart,studentNoCol},headers,map,metadata:{},positionalFallback:true,diagnostics};
  }
  if(!rowCount){
    return {sheetName,valid:false,rowCount:0,missing:["ไม่พบเลขประจำตัวนักเรียนในคอลัมน์ F ตั้งแต่แถว 4"],score:0,matrix,headerStart:1,flat:{headers,dataStart,studentNoCol},headers,map,metadata:{},positionalFallback:true,diagnostics};
  }

  // Standard legacy Sheet1 may have extra period columns even without a student ID header.
  const labelsFound=lecBuildMap(headers.map((_,column)=>matrix.slice(1,dataStart).map(row=>row[column]||"").join(" / ")));
  for(const key of ["academic_year_be","term_no"]){
    if(labelsFound[key]!=null)map[key]=labelsFound[key];
  }
  const detected=lecDetectMetadata(matrix,1,map,dataStart)||{};
  const metadata={
    ...detected,
    province_name_th:[...provinceValues][0]||detected.province_name_th||null,
    district_name_th:[...districtValues][0]||detected.district_name_th||null,
    organization_name_th:[...orgValues][0]||detected.organization_name_th||null,
    school_name_th:[...schoolValues][0]||detected.school_name_th||null,
    school_metadata_conflicts:[
      ...(provinceValues.size>1?["จังหวัด"]:[]),
      ...(districtValues.size>1?["อำเภอ"]:[]),
      ...(orgValues.size>1?["อปท."]:[]),
      ...(schoolValues.size>1?["สถานศึกษา"]:[])
    ],
    positional_diagnostics:diagnostics
  };

  const missing=[];
  if(!metadata.province_name_th)missing.push("จังหวัด (คอลัมน์ B)");
  if(!metadata.district_name_th)missing.push("อำเภอ (คอลัมน์ C)");
  if(!metadata.organization_name_th)missing.push("อปท. (คอลัมน์ D)");
  if(!metadata.school_name_th)missing.push("สถานศึกษา (คอลัมน์ E)");
  if(width<10||matrix.slice(dataStart).some(r=>r[5]&&!r[8]&&!r[9]))missing.push("ชื่อและนามสกุล (คอลัมน์ I และ J)");
  if(metadata.period_conflicts?.length)missing.push(...metadata.period_conflicts.map(x=>x+"ไม่สอดคล้อง"));
  const corrupt=[metadata.province_name_th,metadata.district_name_th,metadata.organization_name_th,metadata.school_name_th]
    .filter(Boolean).some(v=>String(v).includes("�"));
  if(corrupt)missing.push("ข้อความภาษาไทยอ่านไม่สมบูรณ์");

  const corePresent=9-missing.length;
  return {
    sheetName,valid:missing.length===0,rowCount,missing,
    score:corePresent*100000+Math.min(rowCount,99999)+60000,
    matrix,headerStart:1,flat:{headers,dataStart,studentNoCol},headers,map,metadata,
    positionalFallback:true,diagnostics
  };
}


// The Excel reader is large and only the LEC import needs it, so it loads on first use.
let xlsxLoading=null;
function loadXlsx(){
  if(window.XLSX)return Promise.resolve();
  xlsxLoading=xlsxLoading||new Promise(resolve=>{
    const script=document.createElement("script");
    script.src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
    script.onload=resolve;
    script.onerror=()=>{xlsxLoading=null;script.remove();resolve();};
    document.head.appendChild(script);
  });
  return xlsxLoading;
}

async function parseLecFile(file,chosenSheet=""){
  if(!window.XLSX)await loadXlsx();
  if(!window.XLSX)throw new Error("ไม่สามารถโหลดตัวอ่านไฟล์ Excel ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่");
  const buffer=await file.arrayBuffer();
  const filePeriod=lecPeriodFromFileName(file.name);
  const isLegacyXls=/\.xls$/i.test(file.name)&&!/\.xlsx$/i.test(file.name);

  const applyPeriod=p=>{
    if(!p)return null;
    if(p.metadata){
      if(!p.metadata.academic_year_be&&filePeriod.academic_year_be)p.metadata.academic_year_be=filePeriod.academic_year_be;
      if(!p.metadata.term_no&&filePeriod.term_no)p.metadata.term_no=filePeriod.term_no;
      if(filePeriod.source){
        if(filePeriod.academic_year_be!==p.metadata.academic_year_be||filePeriod.term_no!==p.metadata.term_no)
          p.missing.push("ปีหรือภาคเรียนในชื่อไฟล์ไม่ตรงกับข้อมูล");
        else p.metadata.period_source=filePeriod.source;
      }
      if(p.metadata.school_metadata_conflicts?.length)p.missing.push("พบหลายค่าในช่อง "+p.metadata.school_metadata_conflicts.join(", "));
      p.missing=(p.missing||[]).filter(x=>x!=="ปีการศึกษา"&&x!=="ภาคเรียน");
      p.periodMissingFromSource={
        academic_year_be:!p.metadata.academic_year_be,
        term_no:!p.metadata.term_no
      };
      if(p.rowCount>10000)p.missing.push("พบนักเรียน "+p.rowCount.toLocaleString("th-TH")+" คน เกินขีดจำกัดฐานข้อมูล 10,000 คนต่อรอบ กรุณาติดต่อผู้ดูแล อย่าแบ่งไฟล์เพราะจะทำให้ทะเบียนรอบล่าสุดไม่ครบ");
      if(!p.missing.length&&p.rowCount>0){
        const numbers=new Set();
        for(let r=p.flat.dataStart;r<p.matrix.length;r++){
          const studentNo=lecMappedValue(p.matrix[r],p.map,"student_no");
          const first=lecMappedValue(p.matrix[r],p.map,"first_name_th");
          const last=lecMappedValue(p.matrix[r],p.map,"last_name_th");
          if(!studentNo&&!first&&!last)continue;
          const problem=!studentNo?"ไม่มีเลขประจำตัวนักเรียน":!first&&!last?"ไม่มีชื่อนักเรียน":"";
          // เลขซ้ำไม่บล็อกไฟล์ ฐานข้อมูลจะกักไว้ให้แก้ในหน้านักเรียน
          if(numbers.has(studentNo))(p.duplicateRows=p.duplicateRows||[]).push({row:r+1,student_no:studentNo});
          if(problem){p.missing.push("แถว "+(r+1)+" "+problem);break;}
          numbers.add(studentNo);
        }
      }
      p.valid=p.missing.length===0&&p.rowCount>0;
      const corePresent=7-p.missing.filter(x=>!x.endsWith("ไม่สอดคล้อง")).length;
      p.score=(p.score&&p.positionalFallback?p.score:corePresent*100000+Math.min(p.rowCount,99999));
    }
    return p;
  };

  const scanWorkbook=book=>book.SheetNames.map(name=>{
    const isSheet1=String(name).trim().toLowerCase()==="sheet1";
    let p=lecSheetProfile(book,name);
    // Do not let positional fallback bypass a header-based validation error.
    if(isSheet1&&p?.missing?.includes("หัวตาราง LEC")){
      const positional=lecStandardSheet1PositionalProfile(book,name);
      if(positional&&(!p||positional.valid||positional.score>p.score))p=positional;
    }
    return applyPeriod(p);
  }).filter(Boolean);

  let wb=XLSX.read(buffer,{type:"array",cellDates:true,...(isLegacyXls?{codepage:874}:{})});
  if(!wb.SheetNames.length)throw new Error("ไฟล์ไม่มีแผ่นงาน");
  let allProfiles=scanWorkbook(wb);

  const hasCandidate=profiles=>profiles.some(x=>x.valid);
  if(isLegacyXls&&!hasCandidate(allProfiles)){
    try{
      const fallbackWb=XLSX.read(buffer,{type:"array",cellDates:true});
      const fallbackProfiles=scanWorkbook(fallbackWb);
      if(hasCandidate(fallbackProfiles)){
        wb=fallbackWb;
        allProfiles=fallbackProfiles;
      }
    }catch(_){}
  }

  const candidates=allProfiles.filter(x=>x.valid).sort((a,b)=>{
    const aSheet1=String(a.sheetName).trim().toLowerCase()==="sheet1"?1:0;
    const bSheet1=String(b.sheetName).trim().toLowerCase()==="sheet1"?1:0;
    return Number(!!a.positionalFallback)-Number(!!b.positionalFallback)
      || (b.score+bSheet1*50000)-(a.score+aSheet1*50000);
  });
  if(!candidates.length){
    const details=allProfiles.map(x=>{
      const base=x.sheetName+": "+((x.missing&&x.missing.length)?("กรุณาตรวจสอบ "+x.missing.join(", ")):"ไม่พบข้อมูลนักเรียน");
      if(x.positionalFallback&&x.diagnostics){
        return base+" [Sheet1 ตรงตำแหน่ง: แถว="+x.diagnostics.matrix_rows+", คอลัมน์="+x.diagnostics.width+", นักเรียน="+x.diagnostics.rowCount+"]";
      }
      return base;
    }).join(" | ");
    const hint=" · ตัวอ่าน v0.2.6 เลือกหัวตาราง RPT318 ตามข้อมูลจริง และรองรับไฟล์ที่ไม่มีปีการศึกษา/ภาคเรียน";
    throw new Error("ยังไม่พบชีต LEC ที่พร้อมนำเข้า"+(details?" — "+details:"")+hint);
  }
  const selected=chosenSheet?candidates.find(c=>c.sheetName===chosenSheet):candidates[0];
  if(!selected)throw new Error("ไม่พบชีตที่เลือก กรุณาตรวจสอบไฟล์อีกครั้ง");
  const standardSheet1=String(selected.sheetName).trim().toLowerCase()==="sheet1";

  const matrix=selected.matrix,headers=selected.headers,map=selected.map,flat=selected.flat;
  const metadata={...(selected.metadata||lecDetectMetadata(matrix,selected.headerStart,map,flat.dataStart))};

  if(!metadata.academic_year_be&&filePeriod.academic_year_be){metadata.academic_year_be=filePeriod.academic_year_be;metadata.period_source="filename";}
  if(!metadata.term_no&&filePeriod.term_no){metadata.term_no=filePeriod.term_no;metadata.period_source="filename";}

  const missing=[];
  if(!metadata.province_name_th)missing.push("จังหวัด");
  if(!metadata.district_name_th)missing.push("อำเภอ");
  if(!metadata.organization_name_th)missing.push("อปท.");
  if(!metadata.school_name_th)missing.push("สถานศึกษา");
  if(map.student_no==null)missing.push("เลขประจำตัวนักเรียน");
  if(map.first_name_th==null)missing.push("ชื่อ");
  if(map.last_name_th==null)missing.push("นามสกุล");
  if(missing.length)throw new Error("ชีต "+selected.sheetName+" ยังขาดข้อมูล: "+missing.join(", "));

  const periodMissingFromSource={
    academic_year_be:!metadata.academic_year_be,
    term_no:!metadata.term_no
  };

  const rows=[];
  let incompleteNames=0;
  for(let r=flat.dataStart;r<matrix.length;r++){
    const canonical=lecBuildCanonical(matrix[r],map);
    if(!canonical.student_no)continue;
    if(!canonical.first_name_th||!canonical.last_name_th)incompleteNames++;
    rows.push({source_row_no:r+1,raw:lecRowObject(headers,matrix[r]),canonical});
  }
  if(!rows.length)throw new Error("ไม่พบข้อมูลนักเรียนในชีต "+selected.sheetName);

  if(metadata.school_metadata_conflicts&&metadata.school_metadata_conflicts.length){
    throw new Error("ชีต "+selected.sheetName+" มีข้อมูลมากกว่าหนึ่งค่าในช่อง "+metadata.school_metadata_conflicts.join(", ")+" จึงไม่สามารถผูกกับสถานศึกษาเดียวได้");
  }
  if(metadata.period_conflicts&&metadata.period_conflicts.length){
    throw new Error("ชีต "+selected.sheetName+" มี "+metadata.period_conflicts.join(" และ ")+" มากกว่าหนึ่งค่า กรุณาดาวน์โหลดข้อมูล LEC ของรอบที่ถูกต้องใหม่");
  }

  metadata.selected_sheet_name=selected.sheetName;
  metadata.header_main_row=selected.headerStart+1;
  metadata.header_sub_row=selected.headerStart+2;
  metadata.data_start_row=flat.dataStart+1;
  metadata.sheet_selection_rule=selected.positionalFallback?"lec_sheet1_positional_fallback":(standardSheet1?"lec_sheet1_two_row_merged_header":"content_detected_lec_sheet");
  metadata.template_status=standardSheet1?"lec_standard_format":"detected_from_content";
  metadata.xls_codepage=isLegacyXls?"thai_874_retry_enabled":null;
  metadata.parser_version="0.2.6";
  if(!metadata.period_source&&(metadata.academic_year_be||metadata.term_no))metadata.period_source="lec_file";

  return {
    fileName:file.name,fileSize:file.size,sha256:await lecSha256(buffer),
    sheetName:selected.sheetName,
    sheetChoices:candidates.map(c=>({name:c.sheetName,count:c.rowCount,legacy:!!c.positionalFallback})),
    sheetConfirmed:!!chosenSheet||candidates.length===1,
    ignoredSheetCount:Math.max(0,wb.SheetNames.length-1),
    ignoredSheets:wb.SheetNames.filter(name=>name!==selected.sheetName),
    sheetScan:allProfiles.map(x=>({sheetName:x.sheetName,valid:x.valid,rowCount:x.rowCount,missing:x.missing,positionalFallback:Boolean(x.positionalFallback)})),
    headers,map,headerMap:lecHeaderMapForServer(headers,map),
    missingRequired:[],periodMissingFromSource,rows,metadata,incompleteNames,duplicateRows:selected.duplicateRows||[]
  };
}

// สรุปก่อนนำเข้า: เทียบไฟล์กับข้อมูลในระบบ (อ่านอย่างเดียว)
function lecDiffHtml(d){
  const c=d.counts||{},items=d.items||{};
  const kinds=[["new","เด็กใหม่"],["missing","ไม่อยู่ในไฟล์นี้"],["room","ย้ายห้อง"],["name","เปลี่ยนชื่อ-สกุล"],["number","เลขประจำตัวต่างจากเดิม"],["duplicate","เลขประจำตัวซ้ำในไฟล์"]];
  const rows=kinds.map(([k,label])=>{
    const n=Number(c[k]||0);
    if(!n)return '<li><span>'+label+'</span><strong>0</strong></li>';
    return '<li><details><summary><span>'+label+'</span><strong>'+n+'</strong></summary>'+(items[k]||[]).map(x=>'<small>'+esc(x.name)+' · '+esc(x.detail)+'</small>').join("")+(n>30?'<small>และอีก '+(n-30)+' รายการ</small>':"")+'</details></li>';
  }).join("");
  const warning=d.old_term?'<div class="notice warning">ภาคเรียนนี้เก่ากว่าข้อมูลล่าสุด จะเก็บเป็นประวัติ ไม่แก้ข้อมูลปัจจุบัน</div>'
    :d.same_term?'<div class="notice warning">ภาคเรียนนี้เคยนำเข้าแล้ว จะอัปเดตทับด้วยไฟล์นี้</div>':"";
  return '<h3>สรุปก่อนนำเข้า</h3>'+warning+'<ul>'+rows+'</ul>';
}
async function showLecDiff(preview,box){
  const school=currentSchool(),period=lecPeriodSelectionState(preview);
  if(!school||!period.ready||!preview.rows||!box.insertAdjacentHTML||preview.schoolCheck?.can_import===false)return;
  box.insertAdjacentHTML("beforeend",'<section class="panel lec-diff" data-lec-diff><p>กำลังสรุปผลก่อนนำเข้า...</p></section>');
  const host=box.querySelector("[data-lec-diff]");
  const key=school.id+"/"+period.year+"/"+period.term;
  if(preview.diffKey!==key){
    const rows=preview.rows.map(r=>{const c=r.canonical||{};return {n:c.student_no,c:c.citizen_id,f:c.first_name_th,l:c.last_name_th,g:c.grade_level,r:c.classroom};});
    const res=await supabase.rpc("lao_lec_import_preview",{p_school_id:school.id,p_year_be:period.year,p_term_no:period.term,p_rows:rows});
    if(res.error||!res.data?.counts){if(host)host.innerHTML='<p>สรุปผลไม่สำเร็จ ยังนำเข้าได้ตามปกติ</p>';return;}
    preview.diff=res.data;preview.diffKey=key;
  }
  if(host)host.innerHTML=lecDiffHtml(preview.diff);
}
function lecMaskId(v){
  const s=String(v||"").replace(/\s/g,"");
  if(s.length<8)return s||"-";
  return s.slice(0,4)+"•••••"+s.slice(-4);
}
async function lecHtml(){
  const school=currentSchool();
  const onboarding=Boolean(
    state.viewMode==="user" &&
    state.pendingInvitation &&
    state.pendingInvitation.status==="onboarding" &&
    state.pendingInvitation.invitation_mode==="platform_first_admin" &&
    state.pendingInvitation.role_code==="school_admin" &&
    !state.pendingInvitation.school_id
  );
  const activeSchoolAdmin=Boolean(school&&isSchoolAdminContext());

  if(!onboarding&&!activeSchoolAdmin){
    return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>หน้านี้สำหรับ School Admin เท่านั้น</h3><p>ผู้ดูแลสถานศึกษาที่ได้รับการอนุมัติจาก Platform Admin จึงจะสามารถนำเข้าข้อมูล LEC ได้</p><a class="secondary-btn" href="#/overview">กลับหน้าหลัก</a></div></section>';
  }

  let historyRows="";
  if(school){
    const history=await supabase.from("lao_lec_import_batches")
      .select("id,academic_year_be,term_no,source_file_name,source_sheet_name,source_row_count,imported_row_count,new_student_count,updated_student_count,missing_from_latest_count,issue_count,status,imported_at")
      .eq("school_id",school.id).order("imported_at",{ascending:false}).limit(30);
    if(history.error)throw history.error;
    // แถวที่นำเข้าไม่สำเร็จ บอกแถวและสาเหตุให้ตามแก้ได้
    const failed={},badIds=(history.data||[]).filter(b=>b.issue_count>0).map(b=>b.id);
    if(badIds.length){
      const rows=await supabase.from("lao_lec_import_rows").select("batch_id,source_row_no,issue_message")
        .in("batch_id",badIds).eq("outcome","error").order("source_row_no").limit(100);
      (rows.data||[]).forEach(r=>(failed[r.batch_id]=failed[r.batch_id]||[]).push(r));
    }
    const failedHtml=b=>failed[b.id]?'<tr class="lec-failed-rows"><td colspan="7"><strong>นำเข้าไม่สำเร็จ '+b.issue_count+' แถว</strong>'+failed[b.id].map(r=>'<br><small>แถว '+esc(r.source_row_no)+': '+esc(r.issue_message||"-")+'</small>').join("")+'</td></tr>':"";
    historyRows=(history.data||[]).map(b=>'<tr><td><strong>'+b.academic_year_be+' / '+b.term_no+'</strong><br><small>'+thaiDateTime(b.imported_at)+'</small></td><td>'+esc(b.source_file_name)+'<br><small>'+esc(b.source_sheet_name||"ชีตข้อมูล LEC")+'</small></td><td>'+b.imported_row_count+' / '+b.source_row_count+'</td><td>'+b.new_student_count+'</td><td>'+b.updated_student_count+'</td><td>'+b.missing_from_latest_count+'</td><td>'+(b.issue_count?'<span class="pill danger">'+b.issue_count+'</span>':'<span class="pill success">0</span>')+'</td></tr>'+failedHtml(b)).join("");
  }

  const title=onboarding?"นำเข้า LEC ครั้งแรก":"นำเข้าข้อมูล LEC";
  const sub=onboarding
    ?"บัญชี School Admin ของคุณได้รับการอนุมัติแล้ว สามารถเลือกไฟล์ LEC และนำเข้าได้ทันที"
    :"เลือกไฟล์จาก LEC ระบบจะตรวจสอบและอัปเดตข้อมูลตามแหล่งต้นทางโดยอัตโนมัติ";

  const sourceInfo='<article class="panel lec-source-info"><div class="panel-head"><div><p class="eyebrow">แหล่งที่มาของข้อมูล</p><h2>ระบบสารสนเทศทางการศึกษาท้องถิ่น (LEC)</h2><p class="panel-sub">SMIS ใช้ไฟล์ XLS/XLSX ที่ดาวน์โหลดจากระบบ LEC เป็นแหล่งข้อมูลต้นทางสำหรับข้อมูล อปท. สถานศึกษา ชั้น ห้อง และข้อมูลนักเรียน โดยรายงาน RPT318 บางรุ่นไม่ได้ส่งปีการศึกษาและภาคเรียนมาในไฟล์ ระบบจึงให้ระบุรอบนำเข้าก่อนบันทึกเมื่อจำเป็น</p></div><span class="source-lock">🔒 LEC เท่านั้น</span></div><div class="lec-source-actions"><a class="primary-btn" href="https://lec.dla.go.th/index.jsp" target="_blank" rel="noopener noreferrer">เปิดระบบ LEC ↗</a><small>เว็บไซต์: lec.dla.go.th · ดาวน์โหลดไฟล์ข้อมูลจาก LEC แล้วกลับมานำเข้าที่หน้านี้</small></div></article>';

  const importBox='<article class="panel"><div class="panel-head"><div><p class="eyebrow">LEC → SMIS</p><h2>'+title+'</h2><p class="panel-sub">'+sub+'</p></div><span class="pill success">School Admin</span></div><form id="lec-import-form" class="form-grid" style="margin-top:18px"><div class="span-2 auto-source-note"><div class="auto-source-icon">✓</div><div><strong>ไม่ต้องกรอกข้อมูลซ้ำ</strong><p>ระบบอ่านสถานศึกษา จังหวัด อำเภอ อปท. ชั้น ห้อง และข้อมูลนักเรียนจากไฟล์ LEC โดยอัตโนมัติ หากไฟล์ไม่ระบุปีการศึกษา/ภาคเรียน ระบบจะให้เลือกเฉพาะรอบนำเข้าก่อนยืนยัน</p></div></div><label class="lec-drop span-2"><input id="lec-file" name="file" type="file" accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required><span class="lec-drop-icon">⇧</span><strong>เลือกไฟล์ XLS / XLSX จาก LEC</strong><small>ระบบจะเลือกชีตข้อมูลที่ครบและแสดงข้อมูลให้ตรวจสอบก่อนบันทึก</small></label><div id="lec-preview" class="span-2"></div><div class="span-2"><button class="primary-btn" type="submit" disabled data-lec-import>ยืนยันนำเข้าจาก LEC</button></div></form></article>';

  const hist=school?'<article class="panel"><div class="panel-head"><div><p class="eyebrow">Import history</p><h2>ประวัติการนำเข้า LEC · '+esc(school.name_th)+'</h2><p class="panel-sub">ข้อมูลเดิมไม่ถูกลบ เมื่อเด็กหายจากไฟล์รอบใหม่จะบันทึกว่า “ไม่พบใน LEC รอบล่าสุด” เท่านั้น</p></div></div>'+(historyRows?'<div class="table-wrap"><table><thead><tr><th>ปี / ภาค</th><th>ไฟล์</th><th>นำเข้า / ทั้งหมด</th><th>นักเรียนใหม่</th><th>อัปเดต</th><th>ไม่พบในไฟล์ (ณ วันนำเข้า)</th><th>ปัญหา</th></tr></thead><tbody>'+historyRows+'</tbody></table></div>':'<div class="empty-state"><div class="empty-icon">⇧</div><h3>ยังไม่เคยนำเข้า LEC</h3></div>')+'</article>':'';

  return '<section class="source-banner"><div><span class="badge">School Admin · Approved</span><h2>นำเข้าข้อมูลจาก LEC</h2><p>บัญชี School Admin ที่ได้รับการอนุมัติจาก Platform Admin สามารถนำเข้าไฟล์ LEC ได้โดยตรง</p></div><div class="banner-status"><span class="status-pill success">XLS/XLSX</span><span class="status-pill success">กำหนดรอบเมื่อจำเป็น</span><span class="status-pill success">เลือกชีตอัตโนมัติ</span></div></section><section class="lec-page-stack">'+sourceInfo+importBox+hist+'</section>';
}

function lecSchoolFieldLabel(key){
  return {school_code:"รหัสสถานศึกษา",school_name_th:"ชื่อสถานศึกษา",organization_name_th:"อปท.",province_name_th:"จังหวัด",district_name_th:"อำเภอ",school_phone:"โทรศัพท์",school_email:"อีเมล",school_website_url:"เว็บไซต์",school_address_text:"ที่อยู่"}[key]||key;
}
function lecSchoolInfoHtml(preview){
  const check=preview.schoolCheck||{},incoming=check.incoming||preview.metadata||{},diff=check.diff||{};
  const fields=["school_code","school_name_th","organization_name_th","province_name_th","district_name_th","school_phone","school_email","school_website_url","school_address_text"];
  const incomingRows=fields.filter(k=>incoming[k]).map(k=>'<tr><th>'+esc(lecSchoolFieldLabel(k))+'</th><td>'+esc(incoming[k])+'</td></tr>').join("");
  const diffRows=Object.entries(diff).map(([k,v])=>'<tr><th>'+esc(lecSchoolFieldLabel(k))+'</th><td>'+esc(v&&v.current||"-")+'</td><td>'+esc(v&&v.incoming||"-")+'</td></tr>').join("");
  if(check.status==="missing_school_identity"){
    return '<div class="school-verify danger"><strong>ไม่พบชีตข้อมูลสถานศึกษาที่ครบถ้วน</strong><p>ชีตที่นำเข้าต้องมี จังหวัด อำเภอ อปท. สถานศึกษา และข้อมูลนักเรียนครบตามโครงสร้าง LEC</p></div>';
  }
  if(check.status==="school_code_mismatch"||check.status==="school_identity_mismatch"){
    return '<div class="school-verify danger"><strong>ไฟล์นี้อาจเป็นของคนละโรงเรียน</strong><p>ข้อมูลระบุสถานศึกษาใน LEC ไม่ตรงกับโรงเรียนที่ผูกไว้ ระบบจึงหยุดนำเข้าเพื่อป้องกันข้อมูลนักเรียนข้ามโรงเรียน</p>'+(diffRows?'<div class="table-wrap"><table><thead><tr><th>ข้อมูล</th><th>ปัจจุบัน</th><th>จาก LEC</th></tr></thead><tbody>'+diffRows+'</tbody></table></div>':'')+'<small>กรุณาเลือกไฟล์ของโรงเรียนนี้ หรือให้ Platform Admin ตรวจสอบกรณีมีการเปลี่ยนรหัสสถานศึกษาอย่างเป็นทางการ</small></div>';
  }
  if(check.requires_confirmation){
    const accepted=preview.schoolResolution==="accept_new_lec";
    return '<div class="school-verify '+(accepted?"success":"warning")+'"><div class="school-verify-head"><div><strong>'+(check.is_first_import?"ยืนยันการผูกข้อมูลสถานศึกษาครั้งแรก":"พบข้อมูลสถานศึกษาเปลี่ยนจากรอบก่อน")+'</strong><p>'+(accepted?"ยืนยันแล้วว่าจะใช้ข้อมูลจาก LEC รอบใหม่นี้":"ระบบจะไม่ผสมข้อมูลสถานศึกษาเก่ากับข้อมูลนักเรียนจากไฟล์ใหม่")+'</p></div><span class="pill '+(accepted?"success":"warning")+'">'+(accepted?"ยืนยันแล้ว":"ต้องยืนยัน")+'</span></div>'+(diffRows?'<div class="table-wrap"><table><thead><tr><th>ข้อมูล</th><th>ข้อมูลเดิม</th><th>ข้อมูลจาก LEC</th></tr></thead><tbody>'+diffRows+'</tbody></table></div>':'')+(accepted?'<button type="button" class="secondary-btn" data-lec-change-choice>เปลี่ยนการตัดสินใจ</button>':'<div class="choice-grid"><button type="button" class="primary-btn" data-lec-use-new>ใช้ข้อมูลจาก LEC ใหม่และนำเข้าต่อ</button><button type="button" class="secondary-btn" data-lec-keep-old>คงข้อมูลเดิมและยกเลิกการนำเข้ารอบนี้</button></div>')+'</div>';
  }
  const title=check.is_first_import?"ข้อมูลสถานศึกษาที่จะนำเข้าจาก LEC":"ข้อมูลสถานศึกษาตรงกับรอบที่ผูกไว้";
  return '<div class="school-verify success"><strong>'+title+'</strong>'+(incomingRows?'<div class="table-wrap compact-table"><table><tbody>'+incomingRows+'</tbody></table></div>':'')+'</div>';
}
function lecPeriodSelectionState(preview){
  const metadata=preview&&preview.metadata||{};
  const sourceMissing=preview&&preview.periodMissingFromSource||{};
  const year=Number(metadata.academic_year_be);
  const term=Number(metadata.term_no);
  const yearValid=Number.isInteger(year)&&year>=2400&&year<=2800;
  const termValid=Number.isInteger(term)&&term>=1&&term<=4;
  return {
    year,term,yearValid,termValid,
    ready:yearValid&&termValid,
    yearNeedsInput:Boolean(sourceMissing.academic_year_be),
    termNeedsInput:Boolean(sourceMissing.term_no),
    needsInput:Boolean(sourceMissing.academic_year_be||sourceMissing.term_no)
  };
}
function lecPeriodContextHtml(preview){
  const s=lecPeriodSelectionState(preview);
  if(!s.needsInput)return "";
  const yearControl=s.yearNeedsInput
    ?'<label><span>ปีการศึกษา (พ.ศ.)</span><input type="number" min="2400" max="2800" inputmode="numeric" data-lec-period-year placeholder="เช่น 2569" value="'+(s.yearValid?esc(s.year):"")+'"></label>'
    :"";
  const termControl=s.termNeedsInput
    ?'<label><span>ภาคเรียน</span><select data-lec-period-term><option value="">เลือกภาคเรียน</option>'+[1,2,3,4].map(n=>'<option value="'+n+'" '+(s.termValid&&s.term===n?"selected":"")+'>ภาคเรียนที่ '+n+'</option>').join("")+'</select></label>'
    :"";
  return '<div class="lec-period-context '+(s.ready?"success":"warning")+'"><div class="lec-period-context-copy"><strong>'+(s.ready?"กำหนดรอบนำเข้าแล้ว":"ไฟล์ RPT318 นี้ไม่มีข้อมูลรอบการศึกษา")+'</strong><p>'+(s.ready?"ระบบจะใช้ปีการศึกษาและภาคเรียนที่ระบุด้านล่างเป็นบริบทของการนำเข้ารอบนี้ โดยไม่แก้ข้อมูลนักเรียนจาก LEC":"กรุณาระบุเฉพาะปีการศึกษาและภาคเรียนของไฟล์นี้ก่อนนำเข้า ข้อมูลโรงเรียน ชั้น ห้อง และนักเรียนยังอ่านจาก LEC ตามเดิม")+'</p></div><div class="lec-period-input-grid">'+yearControl+termControl+'</div></div>';
}
function renderLecPreview(preview){
  const box=q("#lec-preview"),btn=q("[data-lec-import]"); if(!box||!btn)return;
  const missing=preview.missingRequired||[],check=preview.schoolCheck||{};
  const period=lecPeriodSelectionState(preview);
  const sample=preview.rows.slice(0,5).map(r=>'<tr><td>'+esc(r.canonical.student_no||"-")+'</td><td>'+esc([r.canonical.prefix,r.canonical.first_name_th,r.canonical.last_name_th].filter(Boolean).join(" "))+'</td><td>'+esc(lecMaskId(r.canonical.citizen_id))+'</td><td>'+esc(r.canonical.grade_level||"-")+'</td><td>'+esc(r.canonical.classroom||"-")+'</td></tr>').join("");
  const ignored=preview.ignoredSheets.length?preview.ignoredSheets.map(esc).join(", "):"ไม่มี";
  const sourceOk=check.can_import!==false;
  const picker=preview.sheetChoices?.length>1
    ?'<label class="smis-sheet-choice"><strong>พบหลายชีต กรุณายืนยันชีตที่จะนำเข้า</strong><select data-lec-sheet><option value="">เลือกชีตข้อมูล</option>'+
      preview.sheetChoices.map((sheet,i)=>'<option value="'+i+'" '+(preview.sheetConfirmed&&sheet.name===preview.sheetName?"selected":"")+'>'+esc(sheet.name)+' · '+sheet.count+' คน'+(sheet.legacy?" · อ่านตามตำแหน่ง":"")+'</option>').join("")+'</select></label>'
    :"";
  const confirmOk=!check.requires_confirmation||preview.schoolResolution==="accept_new_lec";
  const ready=missing.length===0&&period.ready&&sourceOk&&confirmOk&&preview.sheetConfirmed;
  const status=missing.length||!sourceOk
    ?'<span class="pill danger">ยังนำเข้าไม่ได้</span>'
    :!preview.sheetConfirmed?'<span class="pill warning">รอเลือกชีต</span>'
    :!period.ready
      ?'<span class="pill warning">เลือกรอบนำเข้า</span>'
      :confirmOk
        ?'<span class="pill success">พร้อมนำเข้า</span>'
        :'<span class="pill warning">รอยืนยัน</span>';
  const periodNotice=missing.length
    ?'<div class="notice danger">ไม่พบคอลัมน์จำเป็น: '+missing.map(esc).join(", ")+' กรุณาดาวน์โหลดรายงาน LEC รูปแบบ RPT318 ที่ถูกต้องอีกครั้ง</div>'
    :period.needsInput
      ?(period.ready
        ?'<div class="notice success">ข้อมูลโรงเรียน ชั้น ห้อง และนักเรียนอ่านจาก LEC โดยตรง · รอบนำเข้า '+esc(period.year)+' / '+esc(period.term)+' ระบุโดยผู้ใช้ เพราะไฟล์รุ่นนี้ไม่มีสองค่านี้</div>'
        :'<div class="notice warning"><strong>ต้องระบุรอบนำเข้าก่อน</strong><br>รายงาน RPT318 รุ่นนี้ไม่มีปีการศึกษาและ/หรือภาคเรียนอยู่ในไฟล์ จึงไม่ถือว่าไฟล์เสีย</div>')
      :'<div class="notice success">ตรวจพบข้อมูลโรงเรียน รอบการศึกษา ชั้น ห้อง และนักเรียนจากไฟล์/ชื่อไฟล์ LEC พร้อมนำเข้า</div>';

  const namesWarning=preview.incompleteNames?'<div class="notice warning">พบข้อมูลที่มีเฉพาะชื่อหรือเฉพาะนามสกุล '+preview.incompleteNames+' คน กรุณาตรวจสอบก่อนยืนยัน</div>':"";
  const duplicateWarning=preview.duplicateRows&&preview.duplicateRows.length
    ?'<div class="notice warning"><strong>เลขประจำตัวซ้ำ '+preview.duplicateRows.length+' รายการ</strong><br>'+preview.duplicateRows.slice(0,5).map(x=>'แถว '+x.row+' เลข '+esc(x.student_no)).join(" · ")+'<br>นำเข้าได้ตามปกติ คนที่เลขชนจะอยู่ใน "รอแก้ไข" ที่หน้านักเรียน</div>'
    :'';
  box.innerHTML=picker+namesWarning+duplicateWarning+'<div class="lec-preview-card"><div class="lec-preview-head"><div><strong>'+esc(preview.fileName)+'</strong><small>แท็บที่ใช้: '+esc(preview.sheetName)+' · '+preview.rows.length+' รายการ</small></div>'+status+'</div>'+lecPeriodContextHtml(preview)+'<div class="lec-period-summary"><div><small>ปีการศึกษา</small><strong>'+(period.yearValid?esc(period.year):"รอเลือก")+'</strong></div><div><small>ภาคเรียน</small><strong>'+(period.termValid?("ภาคเรียนที่ "+esc(period.term)):"รอเลือก")+'</strong></div><div><small>นักเรียน</small><strong>'+preview.rows.length+' คน</strong></div></div><div class="lec-facts"><span>ชีตข้อมูล: '+esc(preview.sheetName)+'</span><span>'+(preview.metadata.template_status==="lec_standard_format"?"รูปแบบ LEC มาตรฐาน · ":"")+'หัวตาราง: แถว '+esc(preview.metadata.header_main_row||"-")+'–'+esc(preview.metadata.header_sub_row||"-")+' · ข้อมูลเริ่มแถว '+esc(preview.metadata.data_start_row||"-")+'</span><span>อ่านคอลัมน์ '+preview.headers.length+' ช่อง</span><span>ตัวอ่าน: '+esc(preview.metadata.parser_version||"-")+'</span><span>ข้ามชีต: '+ignored+'</span><span>SHA-256: '+esc((preview.sha256||"").slice(0,12))+'…</span></div>'+lecSchoolInfoHtml(preview)+periodNotice+'<div class="table-wrap"><table><thead><tr><th>รหัสนักเรียน</th><th>ชื่อ-สกุล</th><th>เลขประชาชน</th><th>ชั้น</th><th>ห้อง</th></tr></thead><tbody>'+sample+'</tbody></table></div></div>';
  showLecDiff(preview,box).catch(()=>{});
  btn.disabled=!ready;

  q("[data-lec-sheet]",box)?.addEventListener("change",event=>{
    const choice=event.target.value;
    if(choice===""){
      preview.sheetConfirmed=false;
      renderLecPreview(preview);
    }else preview.selectSheet(preview.sheetChoices[Number(choice)].name);
  });
  const periodYear=q("[data-lec-period-year]",box);
  if(periodYear)periodYear.addEventListener("change",()=>{
    const value=Number(periodYear.value);
    preview.metadata.academic_year_be=Number.isInteger(value)&&value>=2400&&value<=2800?value:null;
    preview.metadata.period_source="user_selected_import_context";
    renderLecPreview(preview);
  });
  const periodTerm=q("[data-lec-period-term]",box);
  if(periodTerm)periodTerm.addEventListener("change",()=>{
    const value=Number(periodTerm.value);
    preview.metadata.term_no=Number.isInteger(value)&&value>=1&&value<=4?value:null;
    preview.metadata.period_source="user_selected_import_context";
    renderLecPreview(preview);
  });

  const useNew=q("[data-lec-use-new]",box);
  if(useNew)useNew.addEventListener("click",()=>{preview.schoolResolution="accept_new_lec";renderLecPreview(preview);});
  const changeChoice=q("[data-lec-change-choice]",box);
  if(changeChoice)changeChoice.addEventListener("click",()=>{preview.schoolResolution=null;renderLecPreview(preview);});
  const keepOld=q("[data-lec-keep-old]",box);
  if(keepOld)keepOld.addEventListener("click",()=>{
    state.lecPreview=null;
    const input=q("#lec-file"); if(input)input.value="";
    box.innerHTML='<div class="notice">คงข้อมูลสถานศึกษาเดิมไว้และยกเลิกไฟล์รอบนี้แล้ว หากต้องการนำเข้า ให้ดาวน์โหลดไฟล์ LEC ที่ถูกต้องหรือเลือกไฟล์ใหม่</div>';
    btn.disabled=true;
  });
}

function ensureLecImportProgress(){
  let overlay=q("#lec-import-progress");
  if(overlay)return overlay;
  overlay=document.createElement("div");
  overlay.id="lec-import-progress";
  overlay.className="lec-import-progress hidden";
  overlay.setAttribute("role","dialog");
  overlay.setAttribute("aria-modal","true");
  overlay.setAttribute("aria-labelledby","lec-import-progress-title");
  overlay.innerHTML='<div class="lec-import-progress-card"><div class="lec-import-progress-icon"><span class="spinner"></span></div><p class="eyebrow">LEC → SMIS</p><h2 id="lec-import-progress-title">กำลังนำเข้าข้อมูล</h2><p class="lec-import-progress-warning"><strong>กรุณาอย่าออกจากหน้านี้</strong><br>อย่าปิดแท็บ รีเฟรช หรือเปลี่ยนหน้า จนกว่าระบบจะแจ้งว่านำเข้าเสร็จ</p><div class="lec-import-progress-row"><strong data-lec-progress-label>กำลังเตรียมข้อมูล...</strong><span data-lec-progress-percent>0%</span></div><div class="lec-import-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span data-lec-progress-bar></span></div><small data-lec-progress-detail>ระบบกำลังตรวจสอบไฟล์และเตรียมส่งข้อมูลไปยังฐานข้อมูล</small></div>';
  document.body.appendChild(overlay);
  return overlay;
}
function updateLecImportProgress(percent,label,detail){
  const overlay=ensureLecImportProgress();
  const value=Math.max(0,Math.min(100,Math.round(percent)));
  const bar=q("[data-lec-progress-bar]",overlay),pct=q("[data-lec-progress-percent]",overlay),text=q("[data-lec-progress-label]",overlay),sub=q("[data-lec-progress-detail]",overlay),track=q(".lec-import-progress-track",overlay);
  if(bar)bar.style.width=value+"%";
  if(pct)pct.textContent=value+"%";
  if(text&&label)text.textContent=label;
  if(sub&&detail)sub.textContent=detail;
  if(track)track.setAttribute("aria-valuenow",String(value));
}
function startLecImportProgress(){
  const overlay=ensureLecImportProgress();
  overlay.classList.remove("hidden");
  document.body.classList.add("is-lec-importing");
  state.lecImporting=true;
  updateLecImportProgress(8,"กำลังเตรียมข้อมูล...","ตรวจสอบข้อมูลที่ยืนยันแล้วก่อนส่งนำเข้า");
}
function finishLecImportProgress(success,message){
  const overlay=ensureLecImportProgress();
  updateLecImportProgress(success?100:0,success?"นำเข้าสำเร็จ":"นำเข้าไม่สำเร็จ",message||"");
  if(success){
    overlay.classList.add("is-success");
    setTimeout(()=>{
      overlay.classList.add("hidden");
      overlay.classList.remove("is-success");
      document.body.classList.remove("is-lec-importing");
      state.lecImporting=false;
    },700);
  }else{
    overlay.classList.add("hidden");
    document.body.classList.remove("is-lec-importing");
    state.lecImporting=false;
  }
}
// กันหน้าจอดับระหว่างนำเข้า (เฉพาะเครื่องที่รองรับ)
async function holdScreenAwake(){
  try{return await navigator.wakeLock.request("screen");}catch(_){return null;}
}
// การเชื่อมต่อหลุด: ถามฐานข้อมูลว่าไฟล์นี้บันทึกแล้วหรือยัง คืน null เมื่อยังตรวจไม่ได้
async function lecImportSaved(schoolId,sha256){
  let answer=null;
  for(let i=0;i<5;i++){
    await new Promise(done=>setTimeout(done,3000));
    try{
      const res=await supabase.from("lao_lec_import_batches").select("id")
        .eq("school_id",schoolId).eq("source_file_sha256",sha256).eq("status","completed").limit(1);
      if(!res.error){
        if(res.data?.length)return true;
        answer=false;
      }
    }catch(_){}
  }
  return answer;
}
function beginLecEstimatedProgress(){
  let value=18;
  updateLecImportProgress(value,"กำลังส่งข้อมูล...","อย่าเพิ่งสลับหรือปิดแอป จนกว่าจะเสร็จ");
  return setInterval(()=>{
    if(!state.lecImporting)return;
    if(value<62)value+=Math.max(1,Math.round((62-value)*0.12));
    else if(value<88)value+=1;
    value=Math.min(value,88);
    updateLecImportProgress(value,value<62?"กำลังนำเข้าข้อมูล...":"กำลังบันทึกและตรวจสอบความสัมพันธ์...","ความคืบหน้าเป็นค่าประมาณระหว่างรอฐานข้อมูลตอบกลับ ระบบจะแสดง 100% เมื่อบันทึกสำเร็จ");
  },900);
}
function bindLec(){
  const form=q("#lec-import-form"),input=q("#lec-file"); if(!form||!input)return;
  let revision=0,acceptedFile=null;
  input.addEventListener("change",()=>readSelection());
  async function readSelection(sheetName=""){
    if(state.lecImporting)return;
    const id=++revision;
    acceptedFile=null;
    state.lecPreview=null; const btn=q("[data-lec-import]"); if(btn)btn.disabled=true;
    const box=q("#lec-preview"); if(box)box.innerHTML='<div class="loading-inline"><span class="spinner"></span>กำลังตรวจโครงสร้างไฟล์ LEC...</div>';
    const file=input.files&&input.files[0]; if(!file){if(box)box.innerHTML="";return;}
    const school=currentSchool(),invitation=state.pendingInvitation?.id;
    const current=()=>id===revision&&input.files?.[0]===file&&input.isConnected
      &&school?.id===currentSchool()?.id&&invitation===state.pendingInvitation?.id;
    try{
      if(!/\.xlsx?$/i.test(file.name)){throw new Error("รองรับเฉพาะไฟล์ .xls หรือ .xlsx จาก LEC");}
      const preview=await parseLecFile(file,sheetName);
      if(!current())return;
      const onboarding=Boolean(state.pendingInvitation&&state.pendingInvitation.status==="onboarding"&&state.pendingInvitation.invitation_mode==="platform_first_admin"&&!state.pendingInvitation.school_id);
      if(school){
        const schoolCheck=await supabase.rpc("lao_lec_school_check",{p_school_id:school.id,p_metadata:preview.metadata});
        if(!current())return;
        if(schoolCheck.error)throw schoolCheck.error;
        if(!schoolCheck.data)throw new Error("ยังยืนยันสถานศึกษาไม่ได้ กรุณาลองอีกครั้ง");
        preview.schoolCheck=schoolCheck.data;
      }else if(onboarding){
        const incoming=preview.metadata||{},diff={};
        ["school_name_th","organization_name_th","province_name_th","district_name_th","school_code"].forEach(k=>{if(incoming[k])diff[k]={current:null,incoming:incoming[k]};});
        preview.schoolCheck={status:"first_import_confirmation",can_import:true,requires_confirmation:true,hard_block:false,is_first_import:true,incoming,diff};
      }else{
        throw new Error("ยังไม่มีสิทธิ์นำเข้า LEC");
      }
      preview.schoolResolution=null;
      preview.selectSheet=readSelection;
      preview.targetSchool=school?.id;
      preview.invitation=invitation;
      renderLecPreview(preview);
      acceptedFile=file;
      state.lecPreview=preview;
    }catch(e){if(!current())return;if(box)box.innerHTML='<div class="notice danger"><strong>อ่านไฟล์ไม่สำเร็จ</strong><br>'+esc(e.message||e)+'</div>';toast(e.message||String(e),"error");}
  }
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const p=state.lecPreview,school=currentSchool();
    const onboarding=Boolean(state.pendingInvitation&&state.pendingInvitation.status==="onboarding"&&state.pendingInvitation.invitation_mode==="platform_first_admin"&&!state.pendingInvitation.school_id);
    if(state.lecImporting||!p||(!school&&!onboarding))return;
    if(!p.sheetConfirmed||acceptedFile!==input.files?.[0]||p.targetSchool!==school?.id||p.invitation!==state.pendingInvitation?.id){
      toast("กรุณาตรวจสอบไฟล์ ชีต และโรงเรียนอีกครั้ง","error");return;
    }
    if(p.missingRequired.length){toast("โครงสร้างไฟล์ LEC ไม่ครบ","error");return;}
    const period=lecPeriodSelectionState(p);
    if(!period.ready){toast("กรุณาระบุปีการศึกษาและภาคเรียนของไฟล์นี้ก่อนนำเข้า","error");return;}
    if(p.schoolCheck&&p.schoolCheck.can_import===false){toast("ข้อมูลสถานศึกษาในไฟล์ไม่ตรงกับโรงเรียนนี้","error");return;}
    if(p.schoolCheck&&p.schoolCheck.requires_confirmation&&p.schoolResolution!=="accept_new_lec"){toast("กรุณายืนยันว่าจะใช้ข้อมูลสถานศึกษาจาก LEC ใหม่ก่อน","error");return;}
    const alertNames=p.incompleteNames?"พบชื่อหรือนามสกุลไม่ครบ "+p.incompleteNames+" คน กรุณาตรวจสอบก่อนยืนยัน\n":"";
    if(!confirm(alertNames+"ยืนยันนำเข้า "+p.fileName+" • "+p.sheetName+"\n"+p.metadata.school_name_th+"\nปีการศึกษา "+p.metadata.academic_year_be+" ภาคเรียนที่ "+p.metadata.term_no+" จำนวน "+p.rows.length+" คน? ระบบจะรักษาประวัติเดิมไว้"))return;
    const btn=q("[data-lec-import]");
    setBusy(btn,true,"กำลังนำเข้า LEC...");
    input.disabled=true;
    startLecImportProgress();
    const progressTimer=beginLecEstimatedProgress();
    const rpcName=onboarding?"lao_onboard_school_from_lec":"lao_import_lec_students_auto";
    const rpcArgs=onboarding?{
      p_invitation_id:state.pendingInvitation.id,
      p_file_name:p.fileName,p_file_size:p.fileSize,p_file_sha256:p.sha256,
      p_sheet_name:p.sheetName,p_ignored_sheet_count:p.ignoredSheetCount,
      p_header_map:p.headerMap,p_metadata:{...p.metadata,...(p.schoolResolution?{school_resolution:p.schoolResolution}:{})},p_rows:p.rows
    }:{
      p_school_id:school.id,
      p_file_name:p.fileName,p_file_size:p.fileSize,p_file_sha256:p.sha256,
      p_sheet_name:p.sheetName,p_ignored_sheet_count:p.ignoredSheetCount,
      p_header_map:p.headerMap,p_metadata:{...p.metadata,...(p.schoolResolution?{school_resolution:p.schoolResolution}:{})},p_rows:p.rows
    };
    let committed=false;
    const screenLock=await holdScreenAwake();
    try{
      updateLecImportProgress(20,"กำลังนำเข้าข้อมูล...","โปรดรอการตอบกลับจากฐานข้อมูล");
      const res=await supabase.rpc(rpcName,rpcArgs);
      if(res.error)throw res.error;
      committed=true;
      clearInterval(progressTimer);
      state.lecPreview=null;
      acceptedFile=null;
      input.value="";
      updateLecImportProgress(96,"กำลังตรวจสอบผลลัพธ์...","บันทึกแล้ว กำลังโหลดข้อมูลโรงเรียน");
      await loadContext();
      const imported=Number(res.data?.imported_rows??0);
      if(imported!==p.rows.length||Number(res.data?.issues)>0){
        toast("บันทึก "+imported+" จาก "+p.rows.length+" รายการ กรุณาตรวจประวัติการนำเข้าและรายการผิดปกติ","error");
      }else toast("นำเข้า "+imported+" รายการเรียบร้อย","success");
      if(onboarding)location.hash="#/setup";
      else await renderRoute();
    }catch(error){
      if(!committed){
        // มีรหัสข้อผิดพลาด = ฐานข้อมูลปฏิเสธ · ไม่มีรหัส = การเชื่อมต่อหลุด ต้องตรวจผล
        let saved=false;
        if(!error.code&&!onboarding){
          updateLecImportProgress(90,"การเชื่อมต่อขาด กำลังตรวจผล...","อย่าเพิ่งส่งไฟล์ซ้ำ");
          saved=await lecImportSaved(school.id,p.sha256);
        }
        if(saved){
          committed=true;
          state.lecPreview=null;acceptedFile=null;input.value="";
          toast("ฐานข้อมูลบันทึกไฟล์นี้แล้ว ไม่ต้องส่งซ้ำ","success");
          try{await loadContext();await renderRoute();}catch(_){}
        }else if(saved===null){
          toast("ยังตรวจผลไม่ได้ เมื่อเน็ตกลับมาให้ดูประวัติการนำเข้าก่อนส่งซ้ำ","error");
        }else if(!error.code&&!onboarding){
          toast("ยังไม่ได้บันทึก กดยืนยันนำเข้าอีกครั้งได้","error");
        }else toast(error.message||String(error),"error");
      }else{
        const box=q("#lec-preview");
        if(box){
          box.innerHTML='<div class="notice warning" role="alert"><strong>บันทึกแล้ว แต่โหลดผลไม่สำเร็จ</strong><p>ไม่ต้องนำเข้าไฟล์ซ้ำ ให้โหลดข้อมูลล่าสุดเพื่อตรวจสอบประวัติ</p><button class="secondary-btn" type="button" data-lec-reload>โหลดผลอีกครั้ง</button></div>';
          q("[data-lec-reload]",box)?.addEventListener("click",()=>location.reload());
        }
        toast("บันทึกแล้ว แต่โหลดผลไม่สำเร็จ กรุณาโหลดหน้าใหม่โดยไม่ส่งไฟล์ซ้ำ","error");
      }
    }finally{
      screenLock?.release?.().catch(()=>{});
      clearInterval(progressTimer);
      finishLecImportProgress(committed,committed?"ฐานข้อมูลบันทึกเรียบร้อยแล้ว":"ยังไม่ยืนยันการบันทึก");
      setBusy(btn,false);
      if(btn)btn.disabled=committed||!state.lecPreview;
      input.disabled=committed;
    }
  });
}

function studentDetailId(){
  const m=location.hash.match(/^#\/students\/([0-9a-f-]{36})$/i);
  return m?m[1]:null;
}
function genderLabel(value){
  return value==="ชาย"?"ชาย":value==="หญิง"?"หญิง":value||"ไม่ระบุ";
}
function genderClass(value){
  return value==="ชาย"?"male":value==="หญิง"?"female":"neutral";
}
// เบอร์โทรจาก LEC: หนึ่งช่องอาจมีหลายเบอร์ และอาจเป็นค่าว่างอย่าง "-" หรือ "0"
function phoneNumbers(value){
  return String(value||"").split(/[,;\/]|หรือ/).map(text=>{
    let digits=text.replace(/\D/g,"");
    if(digits.length===11&&digits.startsWith("66"))digits="0"+digits.slice(2);
    return {text:text.trim(),digits};
  }).filter(n=>n.digits.length>=9&&n.digits.length<=10&&!/^0+$/.test(n.digits));
}
function phoneLinkHtml(n){return '<a class="phone-link" href="tel:'+n.digits+'">'+esc(n.text)+'</a>';}
// เบอร์ซ้ำรวมเป็นบรรทัดเดียว และบอกว่าเป็นของใครบ้าง
function studentContactsHtml(family){
  const order={father:1,mother:2,guardian:3},seen=new Map();
  (family||[]).slice().sort((a,b)=>(order[a.relation_type]||9)-(order[b.relation_type]||9)).forEach(f=>{
    phoneNumbers(f.phone).forEach(n=>{
      if(!seen.has(n.digits))seen.set(n.digits,{...n,who:[]});
      const who=seen.get(n.digits).who,label=relationLabel(f.relation_type);
      if(!who.includes(label))who.push(label);
    });
  });
  const rows=[...seen.values()].map(n=>'<li><span>'+esc(n.who.join(" · "))+'</span>'+phoneLinkHtml(n)+'</li>').join("");
  return rows?'<ul class="student-contacts">'+rows+'</ul>':'<p class="student-contacts-empty">ไม่มีเบอร์ติดต่อ</p>';
}
async function studentDetailPageHtml(studentId){
  const school=currentSchool();
  if(!school)return '<section class="panel"><div class="empty-state"><div class="empty-icon">🏫</div><h3>เลือกสถานศึกษาก่อน</h3></div></section>';
  if(!canViewStudentDirectory())return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>ไม่มีสิทธิ์ดูข้อมูลนักเรียน</h3></div></section>';
  q("[data-page-title]").textContent="ข้อมูลนักเรียน";
  const res=await supabase.rpc("lao_student_detail",{p_school_id:school.id,p_student_id:studentId});
  if(res.error)throw res.error;
  const x=res.data||{};
  const latest=(x.enrollments||[])[0]||{};
  const history=(x.enrollments||[]).map(e=>'<tr><td>'+esc(e.year_be||"-")+'</td><td>'+esc(e.term_no||"-")+'</td><td>'+esc(shortGrade(e.grade_level))+'</td><td>'+esc(e.classroom||"-")+'</td><td>'+esc(studentPresenceLabel(e.presence_status))+'</td><td>'+esc(e.source_row_no||"-")+'</td></tr>').join("");
  const family=(x.family||[]).map(f=>'<article class="lec-person-card"><div class="lec-card-title"><span>'+esc(relationLabel(f.relation_type))+'</span><strong>'+esc(f.full_name||"-")+'</strong></div><dl><div><dt>ศาสนา</dt><dd>'+esc(f.religion||"-")+'</dd></div><div><dt>อาชีพ</dt><dd>'+esc(f.occupation||"-")+'</dd></div><div><dt>รายได้/เดือน</dt><dd>'+esc(money(f.monthly_income))+'</dd></div><div><dt>โทรศัพท์</dt><dd>'+(phoneNumbers(f.phone).map(phoneLinkHtml).join(", ")||esc(f.phone||"-"))+'</dd></div>'+(f.relation_type==="guardian"?'<div><dt>ความเกี่ยวข้อง</dt><dd>'+esc(f.relationship_text||"-")+'</dd></div>':'')+'</dl></article>').join("");
  const addresses=(x.addresses||[]).map(a=>'<article class="lec-address-card"><strong>'+esc(addressLabel(a.address_type))+'</strong><p>'+esc(formatAddress(a))+'</p><div class="lec-mini-grid"><span><small>เลขที่</small>'+esc(a.house_no||"-")+'</span><span><small>หมู่</small>'+esc(a.moo||"-")+'</span><span><small>ถนน/ซอย</small>'+esc(a.road||"-")+'</span><span><small>ตำบล/แขวง</small>'+esc(a.subdistrict||"-")+'</span><span><small>อำเภอ/เขต</small>'+esc(a.district||"-")+'</span><span><small>จังหวัด</small>'+esc(a.province||"-")+'</span><span><small>รหัสไปรษณีย์</small>'+esc(a.postal_code||"-")+'</span></div></article>').join("");
  const measurement=x.measurement||{},benefits=x.benefits||{},source=x.source_import||{};
  const raw=Object.entries(x.source_fields||{}).filter(([key,value])=>hasDisplayValue(value)).sort((a,b)=>a[0].localeCompare(b[0],"th"));
  const rawFields=raw.map(([key,value])=>'<div class="lec-source-field"><dt>'+esc(key)+'</dt><dd>'+esc(typeof value==="object"?JSON.stringify(value):value)+'</dd></div>').join("");

  return '<section class="student-detail-page">'+
    '<section class="student-detail-page-hero"><div class="student-detail-avatar">'+esc((x.first_name_th||"น")[0]||"น")+'</div><div class="student-detail-page-title"><p class="eyebrow">Student record</p><h2>'+esc(x.full_name||"-")+'</h2><p>เลขประจำตัวนักเรียน '+esc(x.student_no||"-")+(latest.grade_level?' · '+esc(shortGrade(latest.grade_level))+(latest.classroom?' / ห้อง '+esc(latest.classroom):''):'')+(latest.class_no?' · เลขที่ '+esc(latest.class_no):'')+(latest.year_be?' · ปีการศึกษา '+esc(latest.year_be)+(latest.term_no?' ภาคเรียน '+esc(latest.term_no):''):'')+'</p><div class="student-detail-badges"><span class="pill '+(x.presence_status==="present"?"success":"warning")+'">'+esc(studentPresenceLabel(x.presence_status))+'</span>'+(x.presence_status==="present"&&x.registry_status==="enrolled"?'':'<span class="pill neutral">'+esc(registryLabel(x.registry_status))+'</span>')+'<span class="pill neutral">ข้อมูลจาก LEC</span></div></div>'+studentContactsHtml(x.family)+'</section>'+
    '<section class="lec-detail-section"><div class="lec-section-head"><div><span>01</span><div><h3>ข้อมูลนักเรียน</h3><p>ข้อมูลประจำตัวและสถานะทะเบียน</p></div></div></div><div class="student-detail-grid">'+
      '<div><small>เลขประชาชน</small><strong>'+esc(x.citizen_id_masked||"-")+'</strong></div>'+
      '<div><small>วันเกิด</small><strong>'+esc(thaiDate(x.birth_date))+'</strong></div>'+
      '<div><small>เชื้อชาติ</small><strong>'+esc(x.race||"-")+'</strong></div>'+
      '<div><small>สัญชาติ</small><strong>'+esc(x.nationality||"-")+'</strong></div>'+
      '<div><small>ศาสนา</small><strong>'+esc(x.religion||"-")+'</strong></div>'+
      '<div><small>วันที่เข้าเรียน</small><strong>'+esc(thaiDate(x.admission_date))+'</strong></div>'+
      '<div><small>สภาพนักเรียน</small><strong>'+esc(x.student_condition||"-")+'</strong></div>'+
    '</div></section>'+
    '<section class="lec-detail-section"><div class="lec-section-head"><div><span>02</span><div><h3>บิดา มารดา และผู้ปกครอง</h3><p>ข้อมูลบุคคล อาชีพ รายได้ และการติดต่อจาก LEC</p></div></div></div><div class="lec-person-grid">'+(family||'<p class="muted">ไม่มีข้อมูลครอบครัวใน LEC</p>')+'</div></section>'+
    '<section class="lec-detail-section"><div class="lec-section-head"><div><span>03</span><div><h3>ที่อยู่</h3><p>ที่อยู่ตามทะเบียนบ้านและที่อยู่ปัจจุบัน</p></div></div></div><div class="lec-address-grid">'+(addresses||'<p class="muted">ไม่มีข้อมูลที่อยู่ใน LEC</p>')+'</div></section>'+
    '<section class="lec-detail-section"><div class="lec-section-head"><div><span>04</span><div><h3>สุขภาพและสวัสดิการ</h3><p>ค่าร่างกาย สถานภาพครอบครัว และสิทธิการเบิก</p></div></div></div><div class="lec-health-grid">'+
      '<article><small>ส่วนสูง</small><strong>'+esc(measurement.height_cm!=null?measurement.height_cm+" ซม.":"-")+'</strong></article>'+
      '<article><small>น้ำหนัก</small><strong>'+esc(measurement.weight_kg!=null?measurement.weight_kg+" กก.":"-")+'</strong></article>'+
      '<article><small>สถานภาพครอบครัว</small><strong>'+esc(benefits.family_status||"-")+'</strong></article>'+
      '<article><small>สิทธิเบิกค่าเล่าเรียน</small><strong>'+esc(benefits.tuition_reimbursement||"-")+'</strong></article>'+
      '<article><small>สิทธิเบิกค่ารักษาพยาบาล</small><strong>'+esc(benefits.medical_reimbursement||"-")+'</strong></article>'+
    '</div></section>'+
    '<section class="lec-detail-section"><div class="lec-section-head"><div><span>05</span><div><h3>ประวัติการเรียนที่นำเข้า</h3><p>ปีการศึกษา ภาคเรียน ชั้น ห้อง และแถวต้นฉบับ</p></div></div></div>'+(history?'<div class="table-wrap lec-history-table"><table><thead><tr><th>ปี</th><th>ภาคเรียน</th><th>ชั้น</th><th>ห้อง</th><th>สถานะ</th><th>แถว LEC</th></tr></thead><tbody>'+history+'</tbody></table></div>':'<p class="muted">ยังไม่มีประวัติชั้นเรียน</p>')+'</section>'+
    '<details class="lec-detail-section"><summary class="lec-section-head"><div><span>06</span><div><h3>แหล่งข้อมูล LEC</h3><p>ตรวจสอบย้อนกลับว่าแต่ละข้อมูลมาจากไฟล์ใด</p></div></div></summary><div class="lec-import-grid">'+
      '<div><small>รายงาน</small><strong>'+esc(source.source_report_code||"-")+'</strong></div>'+
      '<div><small>ไฟล์ต้นฉบับ</small><strong>'+esc(source.source_file_name||"-")+'</strong></div>'+
      '<div><small>ชีต</small><strong>'+esc(source.source_sheet_name||"-")+'</strong></div>'+
      '<div><small>แถวในไฟล์</small><strong>'+esc(source.source_row_no||"-")+'</strong></div>'+
      '<div><small>ปี/ภาคเรียน</small><strong>'+esc(source.academic_year_be||"-")+' / '+esc(source.term_no||"-")+'</strong></div>'+
      '<div><small>นำเข้าเมื่อ</small><strong>'+esc(thaiDateTime(source.imported_at))+'</strong></div>'+
      '<div><small>ผลนำเข้า</small><strong>'+esc(source.outcome||"-")+'</strong></div>'+
      '<div><small>หมายเหตุ</small><strong>'+esc(source.issue_message||"-")+'</strong></div>'+
    '</div></details>'+
    '<details class="lec-detail-section lec-source-section"><summary class="lec-section-head"><div><span>07</span><div><h3>ข้อมูลต้นฉบับจาก LEC</h3><p>'+raw.length+' ช่องที่มีข้อมูล · เลขประชาชนถูกปิดบัง</p></div></div></summary><div class="lec-source-fields">'+(rawFields||'<p class="muted">ไม่มีข้อมูลต้นฉบับ</p>')+'</div></details>'+
  '</section>';
}

// รายชื่อแยกห้องเป็นไฟล์ Excel (ไม่มีเลขประชาชน)
async function exportStudentRoster(schoolId,year,term){
  const items=[];
  for(let offset=0;;offset+=1000){
    const res=await supabase.rpc("lao_student_directory",{p_school_id:schoolId,p_search:null,p_year_be:year,p_term_no:term,p_grade_level:null,p_classroom:null,p_presence:null,p_limit:1000,p_offset:offset});
    if(res.error)throw res.error;
    const page=res.data?.items||[];
    items.push(...page);
    if(!page.length||items.length>=Number(res.data?.total||0))break;
  }
  if(!items.length)return 0;
  if(!window.XLSX)await loadXlsx();
  const rooms=new Map();
  items.forEach(x=>{
    const name=(shortGrade(x.grade_level)+"-"+(x.classroom||"")).replace(/[\\/?*\[\]:]/g," ").slice(0,31);
    if(!rooms.has(name))rooms.set(name,[["เลขที่","เลขประจำตัว","ชื่อ","นามสกุล","เพศ","สถานะ"]]);
    rooms.get(name).push([x.class_no||"",String(x.student_no||""),(x.prefix||"")+(x.first_name_th||""),x.last_name_th||"",x.gender||"",x.lec_presence_status==="present"?"":"ย้ายออก/ไม่พบใน LEC"]);
  });
  const wb=XLSX.utils.book_new();
  rooms.forEach((rows,name)=>{
    const ws=XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"]=[{wch:7},{wch:14},{wch:24},{wch:24},{wch:8},{wch:22}];
    XLSX.utils.book_append_sheet(wb,ws,name);
  });
  XLSX.writeFile(wb,"รายชื่อนักเรียน_"+year+"_เทอม"+term+".xlsx");
  return items.length;
}
// ---------- เช็กชื่อรายวัน ----------
const ATTENDANCE_LABELS={absent:"ขาด",leave:"ลา",sick:"ป่วย",late:"สาย"};
const ATTENDANCE_SYMBOLS={present:"/",absent:"ข",leave:"ล",sick:"ป",late:"ส"};
function canTakeAttendance(){
  return state.viewMode==="user"&&Boolean(currentSchool())&&(isSchoolAdminContext()||roleCodes().includes("teacher"));
}
function attendanceToday(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Bangkok"}).format(new Date());}
function attendanceDateLabel(date){
  return new Intl.DateTimeFormat("th-TH",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));
}
function attendanceRoomName(grade,room){return shortGrade(grade)+"/"+room;}
function attendanceRoomTarget(){
  const m=(location.hash||"").match(/^#\/attendance\/([^/]+)\/([^/]+)$/);
  return m?{grade:decodeURIComponent(m[1]),room:decodeURIComponent(m[2])}:null;
}
async function attendanceRpc(name,params){
  const res=await supabase.rpc(name,{p_school_id:currentSchool().id,...params});
  if(res.error)throw res.error;
  return res.data;
}
async function attendanceHtml(){
  if(!canTakeAttendance())return '<section class="panel"><p>ไม่มีสิทธิ์เช็กชื่อ</p></section>';
  if(location.hash==="#/attendance/summary")return attendanceSummaryPageHtml();
  if(location.hash==="#/attendance/calendar")return schoolCalendarHtml();
  const date=state.attendanceDate||attendanceToday(),target=attendanceRoomTarget();
  if(target){
    const data=await attendanceRpc("lao_attendance_room",{p_date:date,p_grade_level:target.grade,p_classroom:target.room});
    const delegation=await attendanceRpc("lao_attendance_delegation",{p_grade_level:target.grade,p_classroom:target.room}).catch(()=>null);
    state.attendanceDelegation={target,info:delegation};
    return attendanceRoomHtml(date,target,data?.students||[],data||{},delegation);
  }
  const data=await attendanceRpc("lao_attendance_overview",{p_date:date});
  state.attendanceSnapshot=JSON.stringify(data);
  return attendanceOverviewHtml(date,data?.rooms||[],Boolean(data?.is_admin),data||{})+pushCardHtml(false);
}
function attendanceTotals(rooms){
  const t={rooms:rooms.length,done:0,total:0,marked:0,absent:0,leave:0,sick:0,late:0};
  rooms.forEach(r=>{
    t.total+=r.total;t.marked+=r.marked;if(r.marked)t.done++;
    t.absent+=r.absent;t.leave+=r.on_leave;t.sick+=r.sick;t.late+=r.late;
  });
  t.away=t.absent+t.leave+t.sick;t.present=t.marked-t.away;
  t.percent=t.marked?Math.floor(t.present*1000/t.marked)/10:null;
  return t;
}
function attendanceOverviewHtml(date,rooms,isAdmin,info={}){
  const off=info.school_day===false;
  const all=attendanceTotals(rooms),grades=new Map();
  const mine=rooms.filter(r=>r.scope==="own"),sameGrade=rooms.filter(r=>r.scope==="grade"),assigned=rooms.filter(r=>r.scope==="delegated");
  // ครูเห็นการ์ดเฉพาะห้องที่มีสิทธิ์ ผู้ดูแลเห็นทุกห้อง
  const others=isAdmin?rooms.filter(r=>r.scope!=="own"&&r.scope!=="grade"):[];
  others.forEach(r=>{const g=shortGrade(r.grade_level);if(!grades.has(g))grades.set(g,[]);grades.get(g).push(r);});
  const link=r=>'#/attendance/'+encodeURIComponent(r.grade_level)+'/'+encodeURIComponent(r.classroom);
  const percent=t=>t.percent===null?"–":t.percent+"%";
  const tile=(label,value,sub,cls)=>'<div class="att-tile '+(cls||"")+'"><small>'+label+'</small><strong>'+value+'</strong><span>'+sub+'</span></div>';
  const tiles='<div class="att-tiles">'+
    tile("มาเรียน",percent(all),all.present+" จาก "+all.marked+" คนที่เช็กแล้ว","is-good")+
    tile("ไม่มา",all.away,"ขาด "+all.absent+" · ลา "+all.leave+" · ป่วย "+all.sick,all.away?"is-bad":"")+
    tile("มาสาย",all.late,"นับรวมในมาเรียน",all.late?"is-warn":"")+
    '<button type="button" class="att-tile" data-att-pending aria-expanded="false"'+(all.rooms>all.done?"":" disabled")+'><small>เช็กแล้ว</small><strong>'+all.done+"/"+all.rooms+'</strong><span>'+(all.rooms>all.done?"เหลือ "+(all.rooms-all.done)+" ห้อง · แตะดู":"ครบแล้ว")+'</span></button>'+
  '</div>'+
  '<progress class="att-progress" max="'+(all.rooms||1)+'" value="'+all.done+'" aria-label="ห้องที่เช็กแล้ว"></progress>';
  const names=rooms.flatMap(r=>(r.not_present||[]).map(x=>'<li><span>'+esc(attendanceRoomName(r.grade_level,r.classroom))+'</span><span>'+esc(x.full_name)+'</span><strong>'+esc(ATTENDANCE_LABELS[x.status]||"")+'</strong></li>'));
  const counts=r=>{
    const c=attendanceTotals([r]);
    const count=(label,n,cls)=>'<span class="'+(n?cls:"")+'">'+label+' <b>'+n+'</b></span>';
    return off?'<em>วันหยุด</em>':!r.marked?'<em class="att-todo">ยังไม่เช็ก</em>':'<span class="att-counts">'+count("มา",c.present,"att-done")+count("ขาด",c.absent,"att-bad")+count("ลา",c.leave,"att-info")+count("ป่วย",c.sick,"att-info")+count("สาย",c.late,"att-todo")+'</span>'+(r.marked<r.total?'<em class="att-todo">ค้าง '+(r.total-r.marked)+' คน</em>':"");
  };
  const by=r=>r.recorded_by?'<small class="att-by">บันทึกโดย '+esc(r.recorded_by)+'</small>':"";
  const card=r=>'<a class="att-room'+(r.marked?" is-done":"")+'" href="'+link(r)+'"><strong>'+esc(attendanceRoomName(r.grade_level,r.classroom))+'</strong><small>รวม '+r.total+' คน</small>'+counts(r)+by(r)+'</a>';
  const section=(title,sub,list)=>'<section class="att-grade"><h3>'+esc(title)+'<span>'+sub+'</span></h3><div class="att-rooms">'+list.map(card).join("")+'</div></section>';
  const own=mine.map(r=>'<a class="att-mine'+(r.marked?" is-done":"")+'" href="'+link(r)+'"><span class="att-mine-title"><small>ห้องของฉัน</small><strong>'+esc(attendanceRoomName(r.grade_level,r.classroom))+'</strong><small>รวม '+r.total+' คน</small></span>'+counts(r)+by(r)+'<span class="att-mine-action">'+(off?"ดูรายชื่อ":r.marked?"ดู / แก้ไข":"เช็กชื่อ")+'</span></a>').join("");
  const gradeHtml=sameGrade.length?section("สายชั้นเดียวกัน","เช็กแทนได้เฉพาะวันนี้",sameGrade):"";
  const sections=Array.from(grades,([grade,list])=>{
    const t=attendanceTotals(list);
    return section(grade,(t.done?"มา "+percent(t)+" · ":"")+'เช็ก '+t.done+'/'+t.rooms+' ห้อง',list);
  }).join("");
  const assignedHtml=assigned.length?section("ได้รับมอบหมาย","เช็กแทนตามช่วงที่กำหนด",assigned):"";
  // ห้องที่ยังไม่เช็ก: กดเข้าได้เฉพาะห้องที่มีสิทธิ์
  const pending=rooms.filter(r=>!r.marked).map(r=>{
    const name=esc(attendanceRoomName(r.grade_level,r.classroom));
    return isAdmin||["own","grade","delegated"].includes(r.scope)?'<a href="'+link(r)+'">'+name+'</a>':'<span>'+name+'</span>';
  });
  const pendingHtml=pending.length?'<div class="att-pending" data-att-pending-list hidden><strong>ยังไม่เช็ก '+pending.length+' ห้อง</strong><div>'+pending.join("")+'</div></div>':"";
  return '<div data-att-page><section class="panel att-head">'+attendanceCalendarHtml(date,attendanceToday())+(off?'<p class="att-holiday"><strong>วันหยุด'+(info.holiday?" · "+esc(info.holiday):"")+'</strong>ไม่ต้องเช็กชื่อ'+(isAdmin?' (เปิดเป็นวันเรียนได้ที่ “วันหยุด”)':'')+'</p>':'<strong>ทั้งโรงเรียน</strong>'+tiles+pendingHtml)+
    '<div class="att-tools"><a class="secondary-btn" href="#/attendance/summary">สรุปเวลาเรียน</a>'+(isAdmin?'<a class="secondary-btn" href="#/attendance/calendar">วันหยุด</a>':'')+'</div></section>'+
    (names.length?'<section class="panel att-names"><details><summary>รายชื่อไม่มา/สาย ('+names.length+')</summary><ul>'+names.join("")+'</ul></details></section>':'')+
    own+gradeHtml+assignedHtml+
    (rooms.length?sections:'<section class="panel"><p>ยังไม่มีข้อมูลห้องเรียน</p></section>')+
    (rooms.length?attendanceExportHtml(rooms,mine):'')+'</div>';
}
// ปฏิทินรายเดือน ปี พ.ศ. (วันล่วงหน้ากดไม่ได้)
function attendanceCalendarGrid(month,selected,today){
  const [y,m]=month.split("-").map(Number);
  const first=new Date(Date.UTC(y,m-1,1)).getUTCDay(),last=new Date(Date.UTC(y,m,0)).getUTCDate();
  const shift=n=>new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);
  const name=new Intl.DateTimeFormat("th-TH",{month:"long",timeZone:"UTC"}).format(new Date(Date.UTC(y,m-1,1)));
  const days=Array.from({length:last},(_,i)=>{
    const iso=month+"-"+String(i+1).padStart(2,"0");
    return '<button type="button" data-att-day="'+iso+'" class="'+(iso===today?"is-today":"")+'" aria-pressed="'+(iso===selected)+'"'+(iso>today?" disabled":"")+'>'+(i+1)+'</button>';
  }).join("");
  return '<div class="att-cal-nav"><button type="button" data-att-month="'+shift(-1)+'" aria-label="เดือนก่อน">‹</button><strong>'+name+" "+(y+543)+'</strong><button type="button" data-att-month="'+shift(1)+'" aria-label="เดือนถัดไป"'+(shift(1)>today.slice(0,7)?" disabled":"")+'>›</button></div>'+
    '<div class="att-cal-grid">'+["อา","จ","อ","พ","พฤ","ศ","ส"].map(d=>"<span>"+d+"</span>").join("")+"<i></i>".repeat(first)+days+'</div>'+
    (selected===today?"":'<button type="button" class="secondary-btn" data-att-day="'+today+'">กลับมาวันนี้</button>');
}
function attendanceCalendarHtml(date,today){
  return '<details class="att-cal"><summary>'+esc(attendanceDateLabel(date))+'</summary><div data-att-cal>'+attendanceCalendarGrid(date.slice(0,7),date,today)+'</div></details>';
}
function attendanceShortDate(iso){
  return new Intl.DateTimeFormat("th-TH",{day:"numeric",month:"short",year:"2-digit",timeZone:"UTC"}).format(new Date(iso+"T00:00:00Z"));
}
function attendancePeriodLabel(from,to){
  return from===to?attendanceShortDate(from):attendanceShortDate(from)+" – "+attendanceShortDate(to);
}
const ATTENDANCE_SHARE_ICON='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>';
function attendanceDelegationHtml(info,open){
  if(!info)return "";
  const items=(info.items||[]).map(x=>'<li><span><strong>'+esc(x.name)+'</strong><small>'+esc(attendancePeriodLabel(x.starts_on,x.ends_on))+'</small></span><span class="att-item-actions"><button type="button" class="secondary-btn" data-att-link aria-expanded="false">ส่งลิงก์</button>'+(x.can_revoke?'<button type="button" class="secondary-btn" data-att-revoke="'+esc(x.id)+'">ยกเลิก</button>':"")+'</span>'+
    '<span class="att-send" hidden>'+(x.can_revoke?'<button type="button" class="primary-btn" data-att-notify="'+esc(x.id)+'">แจ้งเตือนในแอป</button>':"")+'<button type="button" class="secondary-btn" data-att-external>LINE / แอปอื่น</button></span></li>').join("");
  if(!info.can_grant&&!items)return "";
  const teachers=info.teachers||[];
  const mode=(value,label,checked)=>'<label><input type="radio" name="att_mode" value="'+value+'"'+(checked?" checked":"")+'> '+label+'</label>';
  const form=!info.can_grant?"":!teachers.length?'<p>ยังไม่มีครูคนอื่นที่สมัครและอนุมัติแล้ว</p>':
    '<form data-att-delegate><label>ค้นชื่อครู<input type="search" data-att-search placeholder="พิมพ์ชื่อหรือนามสกุล" autocomplete="off"></label>'+
    '<div class="att-people">'+teachers.map(t=>'<label><input type="radio" name="personnel" value="'+esc(t.personnel_id)+'"> <span>'+esc(t.name)+'</span></label>').join("")+'<p data-att-none hidden>ไม่พบชื่อ</p></div>'+
    (info.can_grant==="range"?'<div class="att-modes">'+mode("today","เฉพาะวันนี้",true)+mode("range","ช่วงวันที่")+(info.term_end?mode("term","ตลอดเทอม (ถึง "+esc(attendanceShortDate(info.term_end))+")"):"")+'</div>'+
      '<div class="att-range" data-att-range hidden><label>ตั้งแต่'+buddhistDateControlHtml("att_from",info.today)+'</label><label>ถึง'+buddhistDateControlHtml("att_to",info.today)+'</label></div>'
      :'<p>ครูในสายชั้นมอบหมายได้เฉพาะวันนี้</p>')+
    '<button type="submit" class="primary-btn">มอบหมาย</button></form>';
  return '<section class="panel att-delegate" data-att-share-panel'+(open?"":" hidden")+'><strong>มอบหมายเช็กแทน</strong>'+(items?'<ul>'+items+'</ul>':"")+form+'</section>';
}
async function shareAttendanceLink(name){
  const url=location.href,text="ฝากเช็กชื่อห้อง "+name+" (เปิดแล้วเข้าระบบด้วยบัญชีของคุณ)";
  try{
    if(navigator.share)await navigator.share({title:"เช็กชื่อห้อง "+name,text,url});
    else{await navigator.clipboard.writeText(text+"\n"+url);toast("คัดลอกลิงก์แล้ว","success");}
  }catch(err){if(err?.name!=="AbortError")toast("ส่งลิงก์ไม่สำเร็จ","error");}
}
// สรุปเวลาเรียน (มาสายนับเป็นมา) เกณฑ์เตือน: ต่ำกว่า 80%
function attendanceRate(x){
  return x.recorded?Math.floor((x.recorded-x.absent-x.on_leave-x.sick)*1000/x.recorded)/10:null;
}
function attendanceLow(x){const rate=attendanceRate(x);return rate!==null&&rate<80;}
function attendanceSummaryGroups(items,scope){
  const groups=new Map();
  items.forEach(x=>{
    const key="r|"+x.grade_level+"|"+x.classroom;
    if(scope==="low"?!attendanceLow(x):scope!==key)return;
    if(!groups.has(key))groups.set(key,{name:attendanceRoomName(x.grade_level,x.classroom),students:[]});
    groups.get(key).students.push(x);
  });
  return Array.from(groups.values());
}
function attendanceMonths(start,today){
  const months=[];
  if(!start)return months;
  for(let d=new Date(start.slice(0,7)+"-01T00:00:00Z");d.toISOString().slice(0,7)<=today.slice(0,7);d.setUTCMonth(d.getUTCMonth()+1))months.push(d.toISOString().slice(0,7));
  return months;
}
function attendanceMonthName(month){
  return new Intl.DateTimeFormat("th-TH",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(month+"-01T00:00:00Z"));
}
async function attendanceSummaryPageHtml(){
  const period=state.attendancePeriod||"term";
  let from=null,to=null;
  if(period!=="term"){
    const [y,m]=period.split("-").map(Number);
    from=period+"-01";to=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
  }
  const data=await attendanceRpc("lao_attendance_summary",{p_from:from,p_to:to});
  const items=data?.items||[],rooms=new Map(),mine=items.find(x=>x.scope==="own");
  items.forEach(x=>rooms.set("r|"+x.grade_level+"|"+x.classroom,attendanceRoomName(x.grade_level,x.classroom)));
  let scope=state.attendanceSummaryScope;
  if(scope!=="low"&&!rooms.has(scope))scope=mine?"r|"+mine.grade_level+"|"+mine.classroom:"low";
  state.attendanceReport={data,scope,period};
  const option=(value,label,selected)=>'<option value="'+esc(value)+'"'+(selected?" selected":"")+'>'+esc(label)+'</option>';
  const periodLabel=period==="term"?"ภาคเรียนปัจจุบัน":attendanceMonthName(period);
  const range=data?.from&&data?.to&&data.from<=data.to?attendancePeriodLabel(data.from,data.to):"";
  const groups=attendanceSummaryGroups(items,scope);
  const lowCount=items.filter(x=>attendanceLow(x)&&(scope==="low"||"r|"+x.grade_level+"|"+x.classroom===scope)).length;
  const table=g=>{
    const checked=g.students.reduce((max,x)=>Math.max(max,x.recorded),0);
    return '<section class="panel att-sheet"><h3>ห้อง '+esc(g.name)+'</h3><p>'+esc(currentSchool().name_th||"")+' · '+esc(periodLabel)+(range?" ("+esc(range)+")":"")+'</p>'+
      (scope==="low"?"":'<p>วันเรียน '+(data.school_days||0)+' วัน · เช็กแล้ว '+checked+' วัน</p>')+
      '<table><thead><tr><th>เลขที่</th><th>ชื่อ–สกุล</th><th>มา</th><th>ขาด</th><th>ลา</th><th>ป่วย</th><th>สาย</th><th>%</th></tr></thead><tbody>'+
      g.students.map(x=>'<tr'+(attendanceLow(x)?' class="is-low"':'')+'><td>'+esc(x.class_no||"-")+'</td><td>'+esc(x.full_name)+'</td><td>'+(x.recorded-x.absent-x.on_leave-x.sick)+'</td><td>'+x.absent+'</td><td>'+x.on_leave+'</td><td>'+x.sick+'</td><td>'+x.late+'</td><td>'+(attendanceRate(x)??"–")+'</td></tr>').join("")+
      '</tbody></table><p class="att-sign">ลงชื่อ ........................................ ครูประจำชั้น</p></section>';
  };
  return '<section class="panel att-head att-report-controls"><h2>สรุปเวลาเรียน</h2>'+
    '<label>ช่วงเวลา<select data-att-period>'+option("term","ภาคเรียนปัจจุบัน",period==="term")+attendanceMonths(data?.term_start,attendanceToday()).map(m=>option(m,attendanceMonthName(m),m===period)).join("")+'</select></label>'+
    '<label>แสดง<select data-att-report-scope>'+option("low","เฉพาะต่ำกว่า 80% (ทั้งโรงเรียน)",scope==="low")+Array.from(rooms,([value,label])=>option(value,"ห้อง "+label,value===scope)).join("")+'</select></label>'+
    '<p class="'+(lowCount?"att-bad":"att-done")+'">ต่ำกว่า 80%: '+lowCount+' คน</p>'+
    '<p class="att-note">ร้อยละคิดจากวันที่เช็กชื่อในแอปแล้ว · มาสายนับเป็นมา</p>'+
    (groups.length?'<div class="att-tools"><button type="button" class="secondary-btn" data-att-print>พิมพ์</button><button type="button" class="primary-btn" data-att-report-excel>ดาวน์โหลด Excel</button></div>':'')+'</section>'+
    (groups.length?groups.map(table).join(""):'<section class="panel"><p>'+(scope==="low"?"ไม่มีนักเรียนต่ำกว่า 80% ในช่วงนี้":"ไม่มีข้อมูล")+'</p></section>');
}
async function exportAttendanceReport(){
  const {data,scope,period}=state.attendanceReport;
  if(!window.XLSX)await loadXlsx();
  const wb=XLSX.utils.book_new();
  attendanceSummaryGroups(data.items||[],scope).forEach(g=>{
    const rows=[["เลขที่","เลขประจำตัว","ชื่อ–สกุล","วันที่เช็ก","มา","ขาด","ลา","ป่วย","สาย","ร้อยละ"]]
      .concat(g.students.map(x=>[x.class_no||"",String(x.student_no||""),x.full_name,x.recorded,x.recorded-x.absent-x.on_leave-x.sick,x.absent,x.on_leave,x.sick,x.late,attendanceRate(x)??""]));
    const ws=XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"]=[{wch:6},{wch:12},{wch:30},{wch:9},...Array(6).fill({wch:6})];
    XLSX.utils.book_append_sheet(wb,ws,g.name.replace(/[\\/?*\[\]:]/g,"-").slice(0,31));
  });
  XLSX.writeFile(wb,"สรุปเวลาเรียน_"+(period==="term"?"ภาคเรียน":period)+".xlsx");
}
async function schoolCalendarHtml(){
  const list=await attendanceRpc("lao_calendar_list",{});
  const today=attendanceToday();
  const rows=(list||[]).map(x=>'<li><span><strong>'+esc(attendanceDateLabel(x.day))+'</strong><small>'+(x.kind==="holiday"?"วันหยุด":"เปิดเรียน")+(x.title?" · "+esc(x.title):"")+'</small></span><button type="button" class="secondary-btn" data-cal-clear="'+esc(x.day)+'">ลบ</button></li>').join("");
  return '<section class="panel att-head att-delegate"><h2>วันหยุดและวันเปิดเรียน</h2><p>จันทร์–ศุกร์เป็นวันเรียน เสาร์–อาทิตย์หยุด เพิ่มเฉพาะวันที่ต่างจากนี้</p>'+
    '<form data-cal-form><div class="att-range"><label>ตั้งแต่'+buddhistDateControlHtml("cal_from",today)+'</label><label>ถึง'+buddhistDateControlHtml("cal_to",today)+'</label></div>'+
    '<label>ประเภท<select name="kind"><option value="holiday">วันหยุด</option><option value="open">เปิดเรียน (ชดเชย)</option></select></label>'+
    '<label>ชื่อวัน<input name="title" maxlength="120" placeholder="เช่น วันขึ้นปีใหม่"></label>'+
    '<button type="submit" class="primary-btn">บันทึก</button></form></section>'+
    '<section class="panel att-delegate">'+(rows?'<ul>'+rows+'</ul>':'<p>ยังไม่มีรายการ</p>')+'</section>';
}
function bindAttendanceReport(){
  q("[data-att-period]")?.addEventListener("change",async e=>{state.attendancePeriod=e.target.value;await renderRoute();});
  q("[data-att-report-scope]")?.addEventListener("change",async e=>{state.attendanceSummaryScope=e.target.value;await renderRoute();});
  q("[data-att-print]")?.addEventListener("click",()=>window.print());
  q("[data-att-report-excel]")?.addEventListener("click",async e=>{
    const btn=e.currentTarget;setBusy(btn,true,"กำลังสร้างไฟล์...");
    try{await exportAttendanceReport();}catch(err){toast(err.message||String(err),"error");}
    setBusy(btn,false);
  });
  const form=q("[data-cal-form]");
  form?.addEventListener("submit",async e=>{
    e.preventDefault();
    const values=new FormData(form),from=values.get("cal_from"),to=values.get("cal_to");
    if(!from||!to||to<from){toast("ช่วงวันที่ไม่ถูกต้อง","error");return;}
    const btn=q('button[type="submit"]',form);setBusy(btn,true,"กำลังบันทึก...");
    try{
      await attendanceRpc("lao_calendar_set",{p_from:from,p_to:to,p_kind:values.get("kind"),p_title:values.get("title")});
      toast("บันทึกปฏิทินแล้ว","success");await renderRoute();
    }catch(err){setBusy(btn,false);toast(err.message||String(err),"error");}
  });
  qa("[data-cal-clear]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!confirm("ลบรายการนี้?"))return;
    setBusy(btn,true,"กำลังลบ...");
    try{await attendanceRpc("lao_calendar_clear",{p_day:btn.dataset.calClear});await renderRoute();}
    catch(err){setBusy(btn,false);toast(err.message||String(err),"error");}
  }));
}
function attendanceExportHtml(rooms,mine){
  const option=(value,label,selected)=>'<option value="'+esc(value)+'"'+(selected?" selected":"")+'>'+esc(label)+'</option>';
  const levels=Array.from(new Set(rooms.map(r=>r.grade_level)));
  return '<section class="panel att-export"><label>ดาวน์โหลดสรุปเดือนนี้<select data-att-export-scope>'+
    option("all","ทั้งโรงเรียน",!mine.length)+
    '<optgroup label="สายชั้น">'+levels.map(g=>option("g|"+g,shortGrade(g))).join("")+'</optgroup>'+
    '<optgroup label="ห้อง">'+rooms.map(r=>option("r|"+r.grade_level+"|"+r.classroom,attendanceRoomName(r.grade_level,r.classroom),r===mine[0])).join("")+'</optgroup>'+
    '</select></label><button type="button" class="secondary-btn" data-att-export>ดาวน์โหลด Excel</button></section>';
}
function attendanceRoomHtml(date,target,students,info={},delegation=null){
  const share=attendanceDelegationHtml(delegation,state.attendanceShareOpen===target.grade+"|"+target.room);
  const locked=info.can_edit===false;
  const key=[currentSchool().id,date,target.grade,target.room].join("|");
  const saved={};
  students.forEach(x=>{if(x.status&&x.status!=="present")saved[x.student_id]=x.status;});
  const drafts=state.attendanceDrafts||(state.attendanceDrafts={});
  const marks=locked?saved:(drafts[key]||saved);
  state.attendanceView={key,date,target,marks:{...marks},total:students.length};
  const recorded=students.some(x=>x.status);
  const rows=students.map(x=>'<li class="att-row"><span class="att-no">'+esc(x.class_no||"-")+'</span><span class="att-name">'+esc(x.full_name)+'</span><span class="att-marks">'+
    Object.entries(ATTENDANCE_LABELS).map(([code,label])=>'<button type="button" data-att-mark="'+code+'" data-student="'+esc(x.student_id)+'" aria-pressed="'+(marks[x.student_id]===code)+'"'+(locked?" disabled":"")+'>'+label+'</button>').join("")+
    '</span></li>').join("");
  return '<section class="panel att-head"><div class="att-room-title"><h2>ห้อง '+esc(attendanceRoomName(target.grade,target.room))+'</h2>'+(share?'<button type="button" class="att-share" data-att-share aria-label="มอบหมายเช็กแทน" aria-expanded="'+(state.attendanceShareOpen===target.grade+"|"+target.room)+'">'+ATTENDANCE_SHARE_ICON+'</button>':"")+'</div><p>'+esc(attendanceDateLabel(date))+'</p><p class="'+(recorded?"att-done":"att-todo")+'">'+(info.school_day===false?"วันหยุด ไม่ต้องเช็กชื่อ":locked?"ดูได้อย่างเดียว · ต้องได้รับมอบหมายจากครูประจำชั้น ครูสายชั้น หรือผู้ดูแล":recorded?"บันทึกแล้ว แก้ไขได้":"ยังไม่เช็ก · ทุกคนเป็น “มา” แตะเฉพาะคนที่ไม่มาหรือมาสาย")+'</p>'+(info.recorded_by?'<p class="att-by">บันทึกโดย '+esc(info.recorded_by)+'</p>':'')+'</section>'+share+
    (students.length?'<ul class="att-list">'+rows+'</ul><div class="att-save"><span data-att-summary>'+attendanceSummary(marks,students.length)+'</span>'+(locked?'':'<button type="button" class="primary-btn" data-att-save>บันทึก</button>')+'</div>':'<section class="panel"><p>ไม่มีนักเรียนในห้องนี้ หรือคุณไม่ได้รับผิดชอบห้องนี้</p></section>');
}
function attendanceSummary(marks,total){
  const values=Object.values(marks),late=values.filter(v=>v==="late").length,out=values.length-late;
  return "มา "+(total-out)+" · ไม่มา "+out+(late?" · สาย "+late:"");
}
// แดชบอร์ดอัปเดตเอง: ถามข้อมูลใหม่ทุก 10 วินาที และทันทีที่กลับมาที่แอป
async function refreshAttendance(){
  const page=q("[data-att-page]");
  if(!page){clearInterval(state.attendanceTimer);state.attendanceTimer=null;return;}
  if(document.hidden||state.attendanceRefreshing||routeName()!=="attendance")return;
  if(q(".att-cal[open]",page)||page.contains(document.activeElement)&&document.activeElement.matches("select"))return;
  state.attendanceRefreshing=true;
  try{
    const date=state.attendanceDate||attendanceToday();
    const data=await attendanceRpc("lao_attendance_overview",{p_date:date});
    const snapshot=JSON.stringify(data);
    if(snapshot!==state.attendanceSnapshot&&page.isConnected&&date===(state.attendanceDate||attendanceToday())){
      state.attendanceSnapshot=snapshot;
      const namesOpen=q(".att-names details",page)?.open,pendingOpen=q("[data-att-pending-list]",page)?.hidden===false;
      const scope=q("[data-att-export-scope]",page)?.value;
      const box=document.createElement("div");
      box.innerHTML=attendanceOverviewHtml(date,data?.rooms||[],Boolean(data?.is_admin),data||{});
      const next=box.firstElementChild;
      page.replaceWith(next);
      bindAttendance.fromRefresh=true;bindAttendance();bindAttendance.fromRefresh=false;
      if(namesOpen&&q(".att-names details",next))q(".att-names details",next).open=true;
      if(pendingOpen)q("[data-att-pending]",next)?.click();
      if(scope&&q("[data-att-export-scope]",next))q("[data-att-export-scope]",next).value=scope;
    }
  }catch(err){}
  state.attendanceRefreshing=false;
}
function bindAttendance(){
  bindAttendanceReport();
  if(!bindAttendance.fromRefresh)bindPush();
  if(q("[data-att-page]")&&!state.attendanceTimer){
    state.attendanceTimer=setInterval(refreshAttendance,10000);
    if(!state.attendanceVisible){state.attendanceVisible=true;document.addEventListener("visibilitychange",refreshAttendance);}
  }
  q("[data-att-pending]")?.addEventListener("click",e=>{
    const list=q("[data-att-pending-list]");if(!list)return;
    list.hidden=!list.hidden;
    e.currentTarget.setAttribute("aria-expanded",String(!list.hidden));
  });
  q("[data-att-cal]")?.addEventListener("click",async e=>{
    const day=e.target.closest("[data-att-day]"),month=e.target.closest("[data-att-month]");
    if(month){e.currentTarget.innerHTML=attendanceCalendarGrid(month.dataset.attMonth,state.attendanceDate||attendanceToday(),attendanceToday());return;}
    if(!day)return;
    state.attendanceDate=day.dataset.attDay<attendanceToday()?day.dataset.attDay:null;
    await renderRoute();
  });
  const delegateForm=q("[data-att-delegate]");
  q("[data-att-share]")?.addEventListener("click",e=>{
    const panel=q("[data-att-share-panel]"),{target}=state.attendanceDelegation;
    panel.hidden=!panel.hidden;
    state.attendanceShareOpen=panel.hidden?null:target.grade+"|"+target.room;
    e.currentTarget.setAttribute("aria-expanded",String(!panel.hidden));
  });
  qa("[data-att-link]").forEach(btn=>btn.addEventListener("click",()=>{
    const menu=q(".att-send",btn.closest("li"));
    menu.hidden=!menu.hidden;
    btn.setAttribute("aria-expanded",String(!menu.hidden));
  }));
  qa("[data-att-notify]").forEach(btn=>btn.addEventListener("click",async()=>{
    setBusy(btn,true,"กำลังส่ง...");
    await sendDelegationPush(btn.dataset.attNotify);
    setBusy(btn,false);
  }));
  qa("[data-att-external]").forEach(btn=>btn.addEventListener("click",()=>{
    const {target}=state.attendanceDelegation;
    shareAttendanceLink(attendanceRoomName(target.grade,target.room));
  }));
  q("[data-att-search]")?.addEventListener("input",e=>{
    const term=e.target.value.trim().toLowerCase();
    let found=0;
    qa(".att-people label").forEach(label=>{label.hidden=!label.textContent.toLowerCase().includes(term);if(!label.hidden)found++;});
    q("[data-att-none]").hidden=found>0;
  });
  delegateForm?.addEventListener("change",e=>{
    if(e.target.name==="att_mode")q("[data-att-range]").hidden=e.target.value!=="range";
  });
  delegateForm?.addEventListener("submit",async e=>{
    e.preventDefault();
    const {target,info}=state.attendanceDelegation,form=new FormData(delegateForm),mode=form.get("att_mode")||"today";
    if(!form.get("personnel")){toast("เลือกครูก่อน","error");return;}
    const from=mode==="range"?form.get("att_from"):info.today;
    const to=mode==="range"?form.get("att_to"):mode==="term"?info.term_end:info.today;
    if(!from||!to||to<from||from<info.today){toast("ช่วงวันที่ไม่ถูกต้อง เริ่มได้ตั้งแต่วันนี้","error");return;}
    const btn=q('button[type="submit"]',delegateForm);setBusy(btn,true,"กำลังบันทึก...");
    try{
      const id=await attendanceRpc("lao_attendance_delegate",{p_grade_level:target.grade,p_classroom:target.room,p_personnel_id:form.get("personnel"),p_starts:from,p_ends:to});
      await sendDelegationPush(id);
      await renderRoute();
    }catch(err){setBusy(btn,false);toast(err.message||String(err),"error");}
  });
  qa("[data-att-revoke]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!confirm("ยกเลิกการมอบหมายนี้?"))return;
    setBusy(btn,true,"กำลังยกเลิก...");
    try{
      const res=await supabase.rpc("lao_attendance_revoke",{p_id:btn.dataset.attRevoke});
      if(res.error)throw res.error;
      toast("ยกเลิกแล้ว","success");
      await renderRoute();
    }catch(err){setBusy(btn,false);toast(err.message||String(err),"error");}
  }));
  q("[data-att-export]")?.addEventListener("click",async e=>{
    const btn=e.currentTarget;setBusy(btn,true,"กำลังสร้างไฟล์...");
    try{await exportAttendanceMonth(state.attendanceDate||attendanceToday(),q("[data-att-export-scope]")?.value||"all");}
    catch(err){toast(err.message||String(err),"error");}
    setBusy(btn,false);
  });
  const view=state.attendanceView;
  qa("[data-att-mark]").forEach(btn=>btn.addEventListener("click",()=>{
    const id=btn.dataset.student,code=btn.dataset.attMark;
    if(view.marks[id]===code)delete view.marks[id];else view.marks[id]=code;
    qa('[data-att-mark][data-student="'+id+'"]').forEach(b=>b.setAttribute("aria-pressed",String(view.marks[id]===b.dataset.attMark)));
    state.attendanceDrafts[view.key]={...view.marks};
    q("[data-att-summary]").textContent=attendanceSummary(view.marks,view.total);
  }));
  q("[data-att-save]")?.addEventListener("click",async e=>{
    const btn=e.currentTarget;setBusy(btn,true,"กำลังบันทึก...");
    try{
      await attendanceRpc("lao_attendance_save",{p_date:view.date,p_grade_level:view.target.grade,p_classroom:view.target.room,p_marks:view.marks});
      delete state.attendanceDrafts[view.key];
      toast("บันทึกการเช็กชื่อแล้ว","success");
      location.hash="#/attendance";
    }catch(err){setBusy(btn,false);toast("ยังไม่ได้บันทึก: "+(err.message||err),"error");}
  });
}
async function exportAttendanceMonth(date,scope="all"){
  const data=await attendanceRpc("lao_attendance_month",{p_month:date});
  const [kind,grade,room]=scope.split("|");
  const items=(data?.items||[]).filter(x=>kind==="all"||(x.grade_level===grade&&(kind==="g"||x.classroom===room)));
  if(!items.some(x=>Object.keys(x.days||{}).length))throw new Error("เดือนนี้ยังไม่มีการเช็กชื่อ");
  if(!window.XLSX)await loadXlsx();
  const [y,m]=date.split("-").map(Number),last=new Date(Date.UTC(y,m,0)).getUTCDate();
  const days=Array.from({length:last},(_,i)=>i+1),rooms=new Map();
  items.forEach(x=>{
    const name=(shortGrade(x.grade_level)+"-"+x.classroom).replace(/[\\/?*\[\]:]/g," ").slice(0,31);
    if(!rooms.has(name))rooms.set(name,[["เลขที่","เลขประจำตัว","ชื่อ–สกุล",...days,"มา","ขาด","ลา","ป่วย","สาย"]]);
    const marks=Object.values(x.days||{});
    rooms.get(name).push([x.class_no||"",String(x.student_no||""),x.full_name,...days.map(d=>ATTENDANCE_SYMBOLS[x.days?.[d]]||""),
      marks.filter(v=>v==="present"||v==="late").length,...["absent","leave","sick","late"].map(code=>marks.filter(v=>v===code).length)]);
  });
  const wb=XLSX.utils.book_new();
  rooms.forEach((rows,name)=>{
    const ws=XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"]=[{wch:6},{wch:12},{wch:30},...days.map(()=>({wch:3})),...Array(5).fill({wch:5})];
    XLSX.utils.book_append_sheet(wb,ws,name);
  });
  XLSX.writeFile(wb,"เช็กชื่อ_"+date.slice(0,7)+".xlsx");
}
// รายชื่อแบบพับ: ระดับ → ชั้น → ห้อง เปิดเฉพาะที่ผู้ใช้กด
function studentTreeHtml(items,openAll){
  const opened=state.studentOpen||(state.studentOpen=new Set());
  const levels=new Map();
  items.forEach(x=>{
    const grade=x.grade_level||"-",room=x.classroom||"-";
    const level=grade.startsWith("อนุบาล")?"อนุบาล":grade.startsWith("ประถม")?"ประถมศึกษา":grade.startsWith("มัธยม")?"มัธยมศึกษา":"อื่นๆ";
    if(!levels.has(level))levels.set(level,new Map());
    const grades=levels.get(level);
    if(!grades.has(grade))grades.set(grade,new Map());
    const rooms=grades.get(grade);
    if(!rooms.has(room))rooms.set(room,[]);
    rooms.get(room).push(x);
  });
  const present=list=>list.filter(x=>x.lec_presence_status==="present");
  const count=list=>{
    const active=present(list).length,moved=list.length-active;
    return '<span class="tree-count"><strong>'+active.toLocaleString("th-TH")+' คน</strong>'+(moved?'<small>ย้ายออก '+moved+'</small>':"")+'</span>';
  };
  const node=(cls,key,title,list,body)=>'<details class="'+cls+'" data-tree="'+esc(key)+'"'+(openAll||opened.has(key)?" open":"")+'><summary><span class="tree-title">'+esc(title)+'</span>'+count(list)+'</summary>'+body+'</details>';
  return Array.from(levels,([level,grades])=>{
    const levelList=[];
    const gradeHtml=Array.from(grades,([grade,rooms])=>{
      const gradeList=[],short=shortGrade(grade),primary=level!=="อนุบาล";
      const roomHtml=Array.from(rooms,([room,list])=>{
        gradeList.push(...list);
        const active=present(list);
        const rows=list.map(x=>'<div class="student-roster-row'+(x.lec_presence_status==="present"?'':' is-moved')+'">'+
          '<span class="roster-index">'+esc(x.class_no||"-")+'</span>'+
          '<span class="roster-number">'+esc(x.student_no||"-")+'</span>'+
          '<span class="roster-name"><strong>'+esc(x.full_name||[x.prefix,x.first_name_th,x.last_name_th].filter(Boolean).join(" "))+'</strong>'+(x.lec_presence_status==="present"?'':'<small class="roster-moved">ย้ายออก/ไม่พบใน LEC</small>')+'</span>'+
          '<span class="gender-badge '+genderClass(x.gender)+'">'+esc(genderLabel(x.gender))+'</span>'+
          '<span class="roster-status '+(x.lec_presence_status==="present"?"is-present":"is-warning")+'">'+esc(studentPresenceLabel(x.lec_presence_status))+'</span>'+
          '<a class="secondary-btn compact-btn roster-open" data-student-open="'+esc(x.student_id)+'" href="#/students/'+esc(x.student_id)+'">ดูข้อมูลทั้งหมด</a>'+
        '</div>').join("");
        const body='<p class="tree-gender">ชาย '+active.filter(x=>x.gender==="ชาย").length+' · หญิง '+active.filter(x=>x.gender==="หญิง").length+'</p>'+
          '<div class="student-roster-list"><div class="student-roster-head"><span>เลขที่</span><span>เลขประจำตัว</span><span>ชื่อ–สกุล</span><span>เพศ</span><span>สถานะ</span><span></span></div>'+rows+'</div>';
        return node("student-room-group tree-room",grade+"|"+room,primary?short+"/"+room:"ห้อง "+room,list,body);
      }).join("");
      levelList.push(...gradeList);
      return node("tree-grade",grade,level==="อนุบาล"?grade:short,gradeList,roomHtml);
    }).join("");
    return node("tree-level",level,level,levelList,gradeHtml);
  }).join("");
}
function bindStudentTree(){
  qa("details[data-tree]").forEach(el=>el.addEventListener("toggle",()=>{
    const opened=state.studentOpen||(state.studentOpen=new Set());
    if(el.open)opened.add(el.dataset.tree);else opened.delete(el.dataset.tree);
  }));
  qa("[data-student-open]").forEach(a=>a.addEventListener("click",()=>{state.studentLastViewed=a.dataset.studentOpen;}));
  // กลับจากหน้าข้อมูลนักเรียน เลื่อนมาที่คนเดิม
  if(state.studentLastViewed){
    q('[data-student-open="'+state.studentLastViewed+'"]')?.scrollIntoView({block:"center"});
    state.studentLastViewed=null;
  }
}
// รายการเลขประจำตัวที่ต้องแก้ ข้อมูลมาจากการนำเข้า LEC
function studentHoldsHtml(holds){
  if(!holds.length)return "";
  const button=(h,action,label,primary)=>'<button type="button" class="'+(primary?"primary-btn":"secondary-btn")+' compact-btn" data-hold="'+esc(h.id)+'" data-hold-action="'+action+'" data-hold-no="'+esc(h.file_student_no||"")+'">'+label+'</button>';
  const items=holds.map(h=>{
    let note,actions;
    if(h.kind==="citizen_changed"){
      note=(h.status==="fixed_app"?"แก้ในแอปแล้ว แต่ LEC ยังไม่ตรง กรุณาแก้ใน LEC":"เลขประชาชนใน LEC เปลี่ยน แต่ชื่อและวันเกิดตรงกัน")+
        "\nในแอป: "+(h.app_citizen_id||"-")+"\nใน LEC: "+(h.file_citizen_id||"-");
      actions=button(h,"set_citizen","ใส่เลขที่ถูกต้อง",h.status!=="fixed_app");
    }else if(h.kind==="mismatch"){
      note="ในแอปเป็นเลข "+h.student_no+" แต่ไฟล์ใหม่เป็น "+h.file_student_no;
      actions=button(h,"keep_app","ใช้เลขในแอป",false)+button(h,"use_file","ใช้เลขจากไฟล์",true);
    }else if(h.status==="fixed_app"){
      note="แก้ในแอปเป็น "+h.student_no+" แล้ว แต่ LEC ยังเป็น "+h.file_student_no+" กรุณาแก้ใน LEC";
      actions=button(h,"set_no","แก้เลขอีกครั้ง",false);
    }else{
      note="เลข "+h.file_student_no+" ซ้ำกับ"+(h.other_name?" "+h.other_name:"นักเรียนคนอื่น");
      actions=button(h,"set_no","ใส่เลขที่ถูกต้อง",true);
    }
    return '<li><a href="#/students/'+esc(h.student_id)+'"><strong>'+esc(h.full_name)+'</strong></a><small>'+esc(h.room||"")+(h.row_no?" · แถว "+esc(h.row_no+1)+" ในไฟล์":"")+'</small><p class="hold-note">'+esc(note)+'</p><div class="hold-actions">'+actions+'</div></li>';
  }).join("");
  const open=holds.filter(h=>h.status==="open").length;
  return '<section class="panel student-holds"><details'+(open?" open":"")+'><summary>รอแก้ไขเลขประจำตัว <span class="pill warning">'+holds.length+'</span></summary><ul>'+items+'</ul></details></section>';
}
function bindStudentHolds(){
  qa("[data-hold-action]").forEach(btn=>btn.addEventListener("click",async()=>{
    const action=btn.dataset.holdAction;
    let number=null;
    if(action==="set_no"||action==="set_citizen"){
      number=(prompt(action==="set_citizen"?"เลขประชาชนที่ถูกต้อง (13 หลัก)":"เลขประจำตัวที่ถูกต้อง")||"").trim();
      if(!number)return;
    }else{
      const text=action==="use_file"?"เปลี่ยนเป็นเลข "+btn.dataset.holdNo+" ตามไฟล์?":"ใช้เลขในแอปต่อไป?";
      if(!confirm(text))return;
    }
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_student_hold_resolve",{p_school_id:currentSchool().id,p_hold_id:btn.dataset.hold,p_action:action,p_student_no:number});
    if(res.error){setBusy(btn,false);toast(res.error.message,"error");return;}
    toast("บันทึกแล้ว","success");
    await renderRoute();
  }));
}
async function studentsHtml(){
  const detailId=studentDetailId();
  if(detailId)return await studentDetailPageHtml(detailId);
  q("[data-page-title]").textContent="นักเรียน";
  const school=currentSchool();
  if(!school)return '<section class="panel"><div class="empty-state"><div class="empty-icon">🏫</div><h3>เลือกสถานศึกษาก่อน</h3><p>เลือกโรงเรียนจากช่องบริบทด้านซ้ายเพื่อดูข้อมูลนักเรียนจาก LEC</p></div></section>';
  if(!canViewStudentDirectory())return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>ไม่มีสิทธิ์ดูทะเบียนนักเรียน</h3><p>เมนูนี้เปิดให้ผู้ดูแล ผู้บริหาร งานทะเบียน วิชาการ ครู และบุคลากรที่ได้รับสิทธิ์เท่านั้น</p></div></section>';

  const f=state.studentFilters;
  let d={},items=[];
  for(let offset=0;;offset+=1000){
    const res=await supabase.rpc("lao_student_directory",{
      p_school_id:school.id,
      p_search:f.search||null,
      p_year_be:f.year_be?Number(f.year_be):null,
      p_term_no:f.term_no?Number(f.term_no):null,
      p_grade_level:f.grade_level||null,
      p_classroom:f.classroom||null,
      p_presence:f.presence||null,
      p_limit:1000,
      p_offset:offset
    });
    if(res.error)throw res.error;
    if(f!==state.studentFilters||school.id!==currentSchool()?.id)return "";
    d=res.data||{};
    const page=d.items||[];
    items=items.concat(page);
    if(!page.length||items.length>=Number(d.total||0))break;
  }
  const stats=d.stats||{},filters=d.filters||{};
  state.studentDirectory=d;
  if(!f.year_be&&d.selected_year)f.year_be=d.selected_year;
  if(!f.term_no&&d.selected_term)f.term_no=d.selected_term;

  const option=(value,label,current)=>'<option value="'+esc(value)+'" '+(String(current??"")===String(value)?"selected":"")+'>'+esc(label)+'</option>';
  const yearOptions=(filters.years||[]).map(y=>option(y,"ปีการศึกษา "+y,d.selected_year)).join("");
  const termOptions=(filters.terms||[]).map(t=>option(t,"ภาคเรียนที่ "+t,d.selected_term)).join("");
  const gradeOptions=(filters.grades||[]).map(g=>option(g,shortGrade(g)+" · "+g,f.grade_level)).join("");
  const roomOptions=(filters.classrooms||[]).map(c=>option(c,"ห้อง "+c,f.classroom)).join("");

  const total=Number(d.total||0);
  const roster=studentTreeHtml(items,Boolean(f.search||f.grade_level||f.classroom));
  let holds=[];
  if(isSchoolAdminContext()){
    const held=await supabase.rpc("lao_student_holds_list",{p_school_id:school.id});
    if(!held.error&&Array.isArray(held.data))holds=held.data;
  }
  const canResetYear=isSchoolAdminContext()&&Boolean(d.selected_year);
  const resetToolsHtml=canResetYear
    ?'<section class="panel student-year-reset-card"><div class="student-year-reset-head"><div><p class="eyebrow">DATA SAFETY</p><h2>จัดการข้อมูลนักเรียนรายปี</h2><p class="panel-sub">สำหรับข้อมูลทดลองหรือนำเข้าผิด ระบบจะลบเฉพาะข้อมูลนักเรียนและประวัติ LEC ของปีที่เลือก โดยคงปีการศึกษา ภาคเรียน หลักสูตร รายวิชา โปรแกรม เวลาเรียน และภาระงานสอนไว้</p></div><button type="button" class="secondary-btn" data-open-student-year-reset data-year="'+esc(d.selected_year)+'">ตรวจสอบก่อนล้าง</button></div><div class="student-year-reset-panel hidden" data-student-year-reset-panel><div class="student-reset-preview-loading hidden" data-student-reset-preview-loading><span class="spinner"></span>กำลังตรวจสอบข้อมูล...</div><div data-student-reset-preview></div></div></section>'
    :'';
  return '<section class="student-directory">'+
    studentHoldsHtml(holds)+
    '<section class="student-summary-grid">'+
      '<article><small>นักเรียนในทะเบียน</small><strong>'+Number(stats.school_total||0).toLocaleString("th-TH")+'</strong><span>คน</span></article>'+
      '<article><small>ปี/ภาคเรียนนี้</small><strong>'+Number(stats.period_total||0).toLocaleString("th-TH")+'</strong><span>คน</span></article>'+
      '<article><small>กำลังเรียน</small><strong>'+Number(stats.present||0).toLocaleString("th-TH")+'</strong><span>คน</span></article>'+
      '<article><small>ไม่พบใน LEC ล่าสุด</small><strong>'+Number(stats.not_in_latest||0).toLocaleString("th-TH")+'</strong><span>คน</span></article>'+
    '</section>'+
    '<section class="panel student-filter-panel"><div class="panel-head"><div><p class="eyebrow">LEC STUDENT REGISTRY</p><h2>ค้นหาและเลือกรายชื่อนักเรียน</h2><p class="panel-sub">แยกตามห้อง เรียงตามเลขที่ซึ่งคงที่ตลอดปีการศึกษา คนเข้าใหม่ต่อท้าย คนย้ายออกยังอยู่ในรายชื่อ</p></div><span class="source-badge">ข้อมูลจาก LEC</span></div>'+
      '<form id="student-filter-form" class="student-filter-grid">'+
        '<label class="student-search-field"><span>ค้นหา</span><input name="search" value="'+esc(f.search||"")+'" placeholder="ชื่อ นามสกุล เลขประจำตัว หรือเลขประชาชน" autocomplete="off"></label>'+
        filterFoldHtml(Boolean(f.year_be||f.term_no||f.grade_level||f.classroom||f.presence),"",
        '<label><span>ปีการศึกษา</span><select name="year_be"><option value="">ล่าสุด</option>'+yearOptions+'</select></label>'+
        '<label><span>ภาคเรียน</span><select name="term_no"><option value="">ล่าสุด</option>'+termOptions+'</select></label>'+
        '<label><span>ระดับชั้น</span><select name="grade_level"><option value="">ทุกชั้น</option>'+gradeOptions+'</select></label>'+
        '<label><span>ห้อง</span><select name="classroom"><option value="">ทุกห้อง</option>'+roomOptions+'</select></label>'+
        '<label><span>สถานะ</span><select name="presence"><option value="">ทุกสถานะ</option>'+option("present","กำลังเรียน",f.presence)+option("not_in_latest_lec","ไม่พบใน LEC ล่าสุด",f.presence)+'</select></label>')+
        '<div class="student-filter-actions"><button class="primary-btn" type="submit">ค้นหา</button><button class="secondary-btn" type="button" data-student-reset>ล้างตัวกรอง</button></div>'+
      '</form>'+
    '</section>'+
    resetToolsHtml+
    '<section class="student-roster-stack"><div class="student-list-head"><div><h2>รายชื่อนักเรียนแยกตามห้อง</h2><p>'+esc(school.name_th||"")+' · ปีการศึกษา '+esc(d.selected_year||"-")+' · ภาคเรียนที่ '+esc(d.selected_term||"-")+'</p>'+(isSchoolAdminContext()&&d.selected_year?'<button type="button" class="secondary-btn compact-btn" data-export-roster="'+esc(d.selected_year)+'" data-export-term="'+esc(d.selected_term)+'">ดาวน์โหลด Excel</button>':"")+'</div><strong>'+total.toLocaleString("th-TH")+' คน</strong></div>'+
      (items.length?roster:'<section class="panel"><div class="empty-state compact-empty"><div class="empty-icon">🔎</div><h3>ไม่พบนักเรียนตามเงื่อนไข</h3><p>ลองเปลี่ยนคำค้นหาหรือตัวกรอง</p></div></section>')+
    '</section>'+
  '</section>';
}

function bindStudents(){
  if(studentDetailId())return;
  bindStudentHolds();
  qa("[data-export-roster]").forEach(btn=>btn.addEventListener("click",async()=>{
    setBusy(btn,true,"กำลังสร้างไฟล์...");
    try{
      const n=await exportStudentRoster(currentSchool().id,Number(btn.dataset.exportRoster),Number(btn.dataset.exportTerm));
      toast(n?"ดาวน์โหลดรายชื่อ "+n+" คน":"ไม่มีรายชื่อให้ดาวน์โหลด",n?"success":"error");
    }catch(err){toast(err.message||"สร้างไฟล์ไม่สำเร็จ","error");}
    setBusy(btn,false);
  }));
  bindStudentTree();
  const form=q("#student-filter-form");
  if(form){
    form.addEventListener("submit",e=>{
      e.preventDefault();
      const fd=new FormData(form);
      state.studentFilters={
        ...state.studentFilters,
        search:String(fd.get("search")||"").trim(),
        year_be:String(fd.get("year_be")||"")||null,
        term_no:String(fd.get("term_no")||"")||null,
        grade_level:String(fd.get("grade_level")||""),
        classroom:String(fd.get("classroom")||""),
        presence:String(fd.get("presence")||""),
      };
      renderRoute();
    });
    qa("select",form).forEach(select=>select.addEventListener("change",()=>{if(select.name==="year_be"){form.elements.term_no.value="";form.elements.grade_level.value="";form.elements.classroom.value="";}else if(select.name==="term_no"){form.elements.grade_level.value="";form.elements.classroom.value="";}form.requestSubmit();}));
  }
  const reset=q("[data-student-reset]");
  if(reset)reset.addEventListener("click",()=>{
    state.studentFilters={search:"",year_be:null,term_no:null,grade_level:"",classroom:"",presence:""};
    renderRoute();
  });

  const openReset=q("[data-open-student-year-reset]");
  const resetPanel=q("[data-student-year-reset-panel]");
  const previewHost=q("[data-student-reset-preview]");
  const previewLoading=q("[data-student-reset-preview-loading]");
  if(openReset&&resetPanel&&previewHost){
    openReset.addEventListener("click",async()=>{
      const school=currentSchool();
      const year=Number(openReset.dataset.year||0);
      if(!school||!year)return;
      resetPanel.classList.remove("hidden");
      previewHost.innerHTML="";
      if(previewLoading)previewLoading.classList.remove("hidden");
      setBusy(openReset,true,"กำลังตรวจสอบ...");
      try{
        const res=await supabase.rpc("lao_student_year_reset_preview",{p_school_id:school.id,p_year_be:year});
        if(res.error)throw res.error;
        const p=res.data||{};
        const phrase=String(p.confirmation_text||("ลบข้อมูลนักเรียนปี "+year));
        const num=v=>Number(v||0).toLocaleString("th-TH");
        previewHost.innerHTML=
          '<div class="student-reset-warning '+(p.is_current?"is-current":"")+'"><strong>'+(p.is_current?"ปีการศึกษาปัจจุบัน — ตรวจสอบให้แน่ใจก่อนล้าง":"ข้อมูลของปีการศึกษา "+esc(year))+'</strong><p>การดำเนินการนี้ใช้สำหรับข้อมูลทดลองหรือนำเข้าผิด และไม่ลบโครงสร้างวิชาการของปีนี้</p></div>'+
          '<div class="student-reset-preview-grid">'+
            '<article><small>นักเรียน</small><strong>'+num(p.student_count)+'</strong><span>คน</span></article>'+
            '<article><small>รายการลงทะเบียน</small><strong>'+num(p.enrollment_count)+'</strong><span>รายการ</span></article>'+
            '<article><small>ชุดนำเข้า LEC</small><strong>'+num(p.lec_batch_count)+'</strong><span>ชุด</span></article>'+
            '<article><small>แถวต้นฉบับ LEC</small><strong>'+num(p.lec_row_count)+'</strong><span>แถว</span></article>'+
            '<article><small>ห้องจาก LEC</small><strong>'+num(p.lec_class_count)+'</strong><span>ห้อง</span></article>'+
            '<article><small>กิจกรรมรายนักเรียน</small><strong>'+num(p.activity_enrollment_count)+'</strong><span>รายการ</span></article>'+
          '</div>'+
          '<div class="student-reset-preserve"><strong>ข้อมูลที่จะเก็บไว้</strong><span>ปีการศึกษา · ภาคเรียน · หลักสูตร · รายวิชา · โปรแกรม · เวลาเรียน · ภาระงานสอน</span>'+
            (Number(p.protected_lec_class_count||0)>0?'<small>มี '+num(p.protected_lec_class_count)+' ห้องที่ถูกใช้อ้างอิงในภาระงานสอน ระบบจะเก็บห้องเหล่านี้ไว้เพื่อไม่ให้ข้อมูลเดิมเสียหาย</small>':'')+
          '</div>'+
          '<div class="student-reset-backup"><p>ล้างแล้วกู้คืนในแอปไม่ได้ ดาวน์โหลดรายชื่อเก็บไว้ก่อน (ไฟล์นี้เก็บเฉพาะรายชื่อ ไม่ใช่ข้อมูลทั้งหมด ให้เก็บไฟล์ LEC ต้นฉบับไว้ด้วย)</p><button type="button" class="secondary-btn" data-student-reset-backup>ดาวน์โหลดรายชื่อสำรอง</button></div>'+
          '<div class="student-reset-confirm"><label class="student-reset-ack"><input type="checkbox" data-student-reset-ack><span>ฉันตรวจสอบแล้วว่าเป็นข้อมูลทดลอง/นำเข้าผิด และต้องการล้างข้อมูลนักเรียนของปีนี้</span></label><label>พิมพ์ข้อความยืนยันให้ตรงกัน<input type="text" autocomplete="off" data-student-reset-confirm-input placeholder="'+esc(phrase)+'"></label><div class="student-reset-phrase">พิมพ์: <strong>'+esc(phrase)+'</strong></div><div class="student-reset-actions"><button type="button" class="secondary-btn" data-close-student-year-reset>ยกเลิก</button><button type="button" class="danger-btn" data-confirm-student-year-reset disabled>ล้างข้อมูลนักเรียนปี '+esc(year)+'</button></div></div>';
        resetPanel.dataset.confirmation=phrase;
        resetPanel.dataset.year=String(year);

        const ack=q("[data-student-reset-ack]",resetPanel);
        const input=q("[data-student-reset-confirm-input]",resetPanel);
        const confirmBtn=q("[data-confirm-student-year-reset]",resetPanel);
        const closeBtn=q("[data-close-student-year-reset]",resetPanel);
        let backedUp=false;
        const syncGuard=()=>{
          if(!confirmBtn)return;
          confirmBtn.disabled=!(backedUp&&ack&&ack.checked&&input&&input.value.trim()===phrase);
        };
        const backupBtn=q("[data-student-reset-backup]",resetPanel);
        if(backupBtn)backupBtn.addEventListener("click",async()=>{
          setBusy(backupBtn,true,"กำลังสร้างไฟล์...");
          try{
            // ดาวน์โหลดทุกภาคเรียนของปีที่จะล้าง
            const first=await supabase.rpc("lao_student_directory",{p_school_id:school.id,p_year_be:year,p_limit:1});
            if(first.error)throw first.error;
            for(const term of first.data?.filters?.terms||[])await exportStudentRoster(school.id,year,Number(term));
            backedUp=true;syncGuard();
            toast("ดาวน์โหลดรายชื่อสำรองแล้ว","success");
          }catch(err){toast(err.message||"สร้างไฟล์ไม่สำเร็จ","error");}
          setBusy(backupBtn,false);
        });
        if(ack)ack.addEventListener("change",syncGuard);
        if(input)input.addEventListener("input",syncGuard);
        if(closeBtn)closeBtn.addEventListener("click",()=>{resetPanel.classList.add("hidden");previewHost.innerHTML="";});
        if(confirmBtn)confirmBtn.addEventListener("click",async()=>{
          if(confirmBtn.disabled)return;
          if(!window.confirm("ยืนยันล้างข้อมูลนักเรียนปี "+year+" ใช่หรือไม่?\n\nโครงสร้างปีการศึกษาและหลักสูตรจะยังคงอยู่"))return;
          setBusy(confirmBtn,true,"กำลังล้างข้อมูล...");
          try{
            const run=await supabase.rpc("lao_reset_student_year_data",{
              p_school_id:school.id,
              p_year_be:year,
              p_confirmation:input.value.trim()
            });
            if(run.error)throw run.error;
            const out=run.data||{};
            state.studentDirectory=null;
            state.academicData=null;
            state.academicPreset=null;
            state.subjectWorkspaceData=null;
            state.curriculumReadiness=null;
            toast("ล้างข้อมูลนักเรียนปี "+year+" แล้ว · ลบรายการลงทะเบียน "+num(out.student_enrollments_removed)+" รายการ","success");
            renderRoute();
          }catch(err){
            toast(err.message||"ล้างข้อมูลไม่สำเร็จ","error");
            setBusy(confirmBtn,false);
          }
        });
      }catch(err){
        previewHost.innerHTML='<div class="notice danger"><strong>ตรวจสอบข้อมูลไม่ได้</strong><br>'+esc(err.message||"เกิดข้อผิดพลาด")+'</div>';
        toast(err.message||"ตรวจสอบข้อมูลไม่สำเร็จ","error");
      }finally{
        if(previewLoading)previewLoading.classList.add("hidden");
        setBusy(openReset,false);
      }
    });
  }
}


function workAuthorityRoleLabel(value){
  return ({department_head:"หัวหน้าฝ่าย",work_head:"หัวหน้างาน",delegate:"ผู้ได้รับมอบหมาย"})[value]||value||"-";
}
async function workAuthoritiesHtml(){
  const school=currentSchool();
  if(!school)return '<section class="panel"><div class="empty-state"><h3>เลือกสถานศึกษาก่อน</h3></div></section>';
  const res=await supabase.rpc("lao_work_authority_matrix",{p_school_id:school.id});
  if(res.error){
    return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>ไม่มีสิทธิ์จัดการการมอบหมายงาน</h3><p>หน้านี้สำหรับ School Admin หัวหน้าฝ่าย หัวหน้างาน หรือผู้ที่ได้รับสิทธิ์มอบหมายต่อ</p></div></section>';
  }
  const d=res.data||{},scopes=d.scopes||[],authorities=(d.authorities||[]).filter(x=>x.is_active!==false),personnel=d.personnel||[];
  const scopeMap=new Map(scopes.map(x=>[x.scope_code,x]));
  const delegateScopes=scopes.filter(x=>x.can_delegate);
  const byDepartment=new Map();
  authorities.forEach(a=>{
    const key=a.department_code||"other";
    if(!byDepartment.has(key))byDepartment.set(key,[]);
    byDepartment.get(key).push(a);
  });
  const departmentLabels={academics:"ฝ่ายวิชาการ",personnel:"งานบุคลากร"};
  const authoritySections=Array.from(byDepartment.entries()).map(([department,items])=>{
    return '<section class="work-authority-group"><div class="work-authority-group-head"><div><strong>'+esc(departmentLabels[department]||department)+'</strong><span>'+items.length.toLocaleString("th-TH")+' ผู้รับผิดชอบ/การมอบหมาย</span></div></div>'+
      '<div class="work-authority-list">'+items.map(a=>{
        const scope=scopeMap.get(a.scope_code)||{};
        const canRevoke=Boolean(d.is_school_admin||scope.can_delegate);
        const permissions=[
          a.can_view?"ดู":null,
          a.can_edit?"แก้ไข":null,
          a.can_approve?"อนุมัติ":null,
          a.can_delegate?"มอบหมายต่อ":null
        ].filter(Boolean);
        const period=(a.starts_on||a.ends_on)?'<small>ช่วงสิทธิ์ '+(a.starts_on?esc(thaiDate(a.starts_on)):"ไม่กำหนด")+' – '+(a.ends_on?esc(thaiDate(a.ends_on)):"จนกว่าจะยกเลิก")+'</small>':'<small>มีผลจนกว่าจะยกเลิก</small>';
        return '<article class="work-authority-row"><div class="work-authority-person"><strong>'+esc(a.full_name||"-")+'</strong><span>'+esc(a.position_title||"")+'</span>'+period+'</div>'+
          '<div class="work-authority-scope"><strong>'+esc(a.scope_title||a.scope_code)+'</strong><span>'+esc(a.scope_code&&a.scope_code.startsWith("academics.subject_groups.")&&a.authority_role==="work_head"?"หัวหน้ากลุ่มสาระ":workAuthorityRoleLabel(a.authority_role))+'</span></div>'+
          '<div class="work-authority-permissions">'+permissions.map(x=>'<span>'+esc(x)+'</span>').join("")+'</div>'+
          (canRevoke?'<button type="button" class="text-btn danger-text" data-deactivate-work-authority="'+esc(a.id)+'">ยกเลิก</button>':'')+
        '</article>';
      }).join("")+'</div></section>';
  }).join("");

  const scopeOptions=delegateScopes.map(s=>'<option value="'+esc(s.scope_code)+'" data-parent-scope="'+esc(s.parent_scope_code||"")+'">'+esc(s.title||s.scope_code)+'</option>').join("");
  const personnelOptions=personnel.map(p=>'<option value="'+esc(p.personnel_id)+'">'+esc(p.full_name||"-")+(p.position_title?' · '+esc(p.position_title):'')+'</option>').join("");
  const roleOptions=(d.is_school_admin?'<option value="department_head">หัวหน้าฝ่าย</option>':'')+
    '<option value="work_head">หัวหน้างาน</option><option value="delegate" selected>ผู้ได้รับมอบหมาย</option>';

  return '<section class="work-authority-page">'+
    '<section class="panel work-authority-hero"><div><p class="eyebrow">SCOPED WORK AUTHORITY</p><h2>ผู้รับผิดชอบและการมอบหมายงาน</h2><p>กำหนดสิทธิ์ตาม “ฝ่าย → งาน → ส่วนงาน” ผู้มอบหมายให้สิทธิ์ได้ไม่เกินสิทธิ์ของตนเอง และทุกการเปลี่ยนแปลงถูกบันทึกใน Audit Log</p></div><span class="pill '+(d.is_school_admin?"success":"")+'">'+(d.is_school_admin?"School Admin":"สิทธิ์ตามงานที่รับผิดชอบ")+'</span></section>'+
    (d.can_manage_any&&delegateScopes.length&&personnel.length?'<section class="panel"><div class="panel-head"><div><h2>มอบหมายผู้รับผิดชอบ</h2><p class="panel-sub">เลือกเฉพาะส่วนงานที่คุณมีสิทธิ์มอบหมายต่อ ระบบจะป้องกันการให้สิทธิ์เกินขอบเขตของผู้มอบหมาย</p></div></div>'+
      '<form class="work-authority-form" data-work-authority-form>'+
        '<label><span>บุคลากร <span class="required-mark">*</span></span><select name="personnel_id" required><option value="">เลือกบุคลากรที่เชื่อมบัญชีแล้ว</option>'+personnelOptions+'</select></label>'+
        '<label><span>ฝ่าย / งาน / ส่วนงาน <span class="required-mark">*</span></span><select name="scope_code" required><option value="">เลือกส่วนงาน</option>'+scopeOptions+'</select></label>'+
        '<label>ฐานะผู้รับผิดชอบ<select name="authority_role">'+roleOptions+'</select></label>'+
        '<div class="wa-date"><span>เริ่มมีสิทธิ์ <small>(เว้นว่าง = ไม่กำหนด)</small></span>'+buddhistDateControlHtml("starts_on","")+'</div>'+
        '<div class="wa-date"><span>สิ้นสุด <small>(เว้นว่าง = ไม่กำหนด)</small></span>'+buddhistDateControlHtml("ends_on","")+'</div>'+
        '<div class="work-authority-checks span-all">'+
          '<label><input type="checkbox" checked disabled><span>ดูข้อมูล</span></label>'+
          '<label><input name="can_edit" type="checkbox" checked><span>เพิ่ม/แก้ไข</span></label>'+
          '<label><input name="can_approve" type="checkbox"><span>อนุมัติ</span></label>'+
          '<label><input name="can_delegate" type="checkbox"><span>มอบหมายต่อ</span></label>'+
        '</div>'+
        '<div class="academic-form-actions span-all"><button class="primary-btn" type="submit">บันทึกการมอบหมาย</button></div>'+
      '</form>'+
    '</section>':'')+
    '<section class="panel"><div class="panel-head"><div><h2>สิทธิ์ที่กำหนดไว้</h2><p class="panel-sub">สิทธิ์ทำงานจำกัดตามขอบเขต ไม่ขยายเป็นสิทธิ์ทั้งโรงเรียนโดยอัตโนมัติ</p></div></div>'+
      (authoritySections||'<div class="empty-state compact-empty"><div class="empty-icon">👥</div><h3>ยังไม่มีการมอบหมายสิทธิ์เฉพาะงาน</h3><p>School Admin ยังคงจัดการข้อมูลส่วนกลางของโรงเรียนได้ตามปกติ</p></div>')+
    '</section>'+
  '</section>';
}
function bindWorkAuthorities(){
  const form=q("[data-work-authority-form]");
  if(form){
    bindBuddhistDatePickers(form);
    const role=form.elements.authority_role;
    const scope=form.elements.scope_code;
    const edit=form.elements.can_edit;
    const delegate=form.elements.can_delegate;
    const approve=form.elements.can_approve;
    const syncRole=()=>{
      const value=String(role&&role.value||"delegate");
      const isHead=value==="department_head"||value==="work_head";
      const subjectGroup=Boolean(scope&&String(scope.value||"").startsWith("academics.subject_groups."));
      const workHeadOption=role&&role.querySelector('option[value="work_head"]');
      if(workHeadOption)workHeadOption.textContent=subjectGroup?"หัวหน้ากลุ่มสาระ":"หัวหน้างาน";
      if(edit){edit.checked=isHead||edit.checked;edit.disabled=isHead;}
      if(delegate){delegate.checked=isHead||delegate.checked;delegate.disabled=isHead;}
      if(approve&&subjectGroup&&value==="work_head")approve.checked=true;
      if(scope){
        Array.from(scope.options).forEach(opt=>{
          if(!opt.value)return;
          const parent=String(opt.dataset.parentScope||"");
          opt.hidden=value==="department_head"?Boolean(parent):value==="work_head"?!parent:false;
        });
        const current=scope.options[scope.selectedIndex];
        if(current&&current.hidden)scope.value="";
      }
    };
    if(role)role.addEventListener("change",syncRole);
    if(scope)scope.addEventListener("change",syncRole);
    syncRole();
    form.addEventListener("submit",async e=>{
    e.preventDefault();
    const school=currentSchool(),fd=new FormData(form),btn=form.querySelector('button[type="submit"]');
    const authorityRole=String(fd.get("authority_role")||"delegate");
    const isHead=authorityRole==="department_head"||authorityRole==="work_head";
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_save_work_authority",{
      p_school_id:school.id,
      p_personnel_id:String(fd.get("personnel_id")||""),
      p_scope_code:String(fd.get("scope_code")||""),
      p_authority_role:authorityRole,
      p_can_view:true,
      p_can_edit:isHead||fd.get("can_edit")==="on",
      p_can_approve:fd.get("can_approve")==="on",
      p_can_delegate:isHead||fd.get("can_delegate")==="on",
      p_starts_on:String(fd.get("starts_on")||"")||null,
      p_ends_on:String(fd.get("ends_on")||"")||null
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("บันทึกการมอบหมายแล้ว","success");
    await loadWorkAuthorityAccess();
    refreshHeader();
    renderRoute();
  });
  }
  qa("[data-deactivate-work-authority]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!confirm("ยกเลิกการมอบหมายสิทธิ์นี้?\n\nผู้ใช้จะไม่สามารถปฏิบัติงานด้วยสิทธิ์นี้หลังยืนยัน"))return;
    setBusy(btn,true,"กำลังยกเลิก...");
    const res=await supabase.rpc("lao_deactivate_work_authority",{
      p_school_id:currentSchool().id,
      p_authority_id:btn.dataset.deactivateWorkAuthority
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("ยกเลิกการมอบหมายแล้ว","success");
    renderRoute();
  }));
}

function personnelTypeOptions(selected){
  const rows=[
    ["executive","ผู้บริหาร"],
    ["teacher","ครูผู้สอน"],
    ["educational_staff","บุคลากรทางการศึกษา"],
    ["support_staff","บุคลากรสนับสนุน"],
    ["contract_employee","พนักงานจ้างเหมาบริการ"],
    ["general_employee","พนักงานจ้างทั่วไป"],
    ["other","อื่น ๆ"]
  ];
  return rows.map(([v,l])=>'<option value="'+v+'" '+(selected===v?"selected":"")+'>'+l+'</option>').join("");
}
function personnelStatusOptions(selected){
  const rows=[
    ["active","ปฏิบัติงาน"],
    ["leave","ลา/พักปฏิบัติงาน"],
    ["transferred","ย้าย"],
    ["retired","เกษียณ"],
    ["resigned","ลาออก"],
    ["ended","สิ้นสุดการจ้าง"],
    ["other","อื่น ๆ"]
  ];
  return rows.map(([v,l])=>'<option value="'+v+'" '+(selected===v?"selected":"")+'>'+l+'</option>').join("");
}
function personnelPrefixControls(prefix){
  const raw=String(prefix||"").trim();
  const standard=["","นาย","นาง","นางสาว"];
  const custom=Boolean(raw&&!standard.includes(raw));
  const options=[
    ["","ไม่ระบุ"],["นาย","นาย"],["นาง","นาง"],["นางสาว","นางสาว"],["__custom__","ระบุเอง"]
  ].map(([v,l])=>'<option value="'+v+'" '+((custom&&v==="__custom__")||(!custom&&v===raw)?"selected":"")+'>'+l+'</option>').join("");
  return '<select name="prefix_mode" data-personnel-prefix-select>'+options+'</select>'+
    '<input class="personnel-prefix-custom '+(custom?"":"hidden")+'" name="prefix_custom" data-personnel-prefix-custom value="'+esc(custom?raw:"")+'" placeholder="ระบุคำนำหน้า" maxlength="40" '+(custom?"required":"")+'>';
}

async function loadDepartmentSetupTimeline(departmentCode,academicYearId=null){
  const school=currentSchool();
  if(!school)return null;
  const res=departmentCode==="academics"
    ?await academicReadWithRetry(()=>supabase.rpc("lao_academic_year_setup_timeline",{
      p_school_id:school.id,
      p_academic_year_id:academicYearId||state.academicYearId||null
    }))
    :await academicReadWithRetry(()=>supabase.rpc("lao_department_setup_timeline",{
      p_school_id:school.id,
      p_department_code:departmentCode
    }));
  if(res.error)throw res.error;
  return res.data||null;
}
function departmentSetupStatusLabel(status){
  return ({
    completed:"เสร็จแล้ว",
    reused:"ใช้ข้อมูลเดิม · ตรวจสอบแล้ว",
    skipped:"ข้ามปีนี้",
    not_applicable:"ไม่เกี่ยวข้อง",
    current:"กำลังดำเนินการ",
    queued:"รอดำเนินการ"
  })[status]||status||"-";
}
function academicTimelineChangeSummaryHtml(timeline){
  const x=timeline&&timeline.change_summary||{};
  if(!x.has_previous){
    return timeline&&timeline.academic_year_id
      ?'<div class="academic-year-change-summary first-year"><strong>เทียบปีก่อน</strong><span>ยังไม่มีปีการศึกษาก่อนหน้าในระบบสำหรับเปรียบเทียบ</span></div>'
      :"";
  }
  const delta=(v,unit)=>{
    const n=Number(v||0);
    return (n>0?"+":"")+n.toLocaleString("th-TH")+(unit?" "+unit:"");
  };
  return '<div class="academic-year-change-summary"><div><strong>เปลี่ยนจากปี '+esc(x.previous_year_be)+'</strong><span>สรุปเฉพาะโครงสร้างที่มีผลต่อการตั้งค่าปีใหม่</span></div><div class="academic-year-change-chips">'+
    '<span>ห้อง '+delta(x.rooms_delta,"ห้อง")+'</span>'+
    '<span>โปรแกรมที่ผูกห้อง '+Number(x.programs_current||0).toLocaleString("th-TH")+' ('+delta(Number(x.programs_current||0)-Number(x.programs_previous||0),"") +')</span>'+
    '<span>รายวิชาเพิ่ม +'+Number(x.subjects_added||0).toLocaleString("th-TH")+'</span>'+
    '<span>รายวิชานำออก '+Number(x.subjects_removed||0).toLocaleString("th-TH")+'</span>'+
    '<span>เวลาเรียนเปลี่ยน '+Number(x.time_changed||0).toLocaleString("th-TH")+'</span>'+
  '</div></div>';
}
function departmentSetupTimelineHtml(timeline){
  if(!timeline||!Array.isArray(timeline.steps)||!timeline.steps.length)return "";
  const annual=timeline.timeline_scope==="academic_year";
  const total=Number(annual?timeline.applicable_count:(timeline.total_count||timeline.steps.length)||0);
  const resolved=Number(annual?timeline.completed_count:timeline.resolved_count||0);
  const pct=annual
    ?Number(timeline.progress_percent||0)
    :(total?Math.max(0,Math.min(100,Math.round(resolved*100/total))):100);
  const next=timeline.next_step||null;
  const complete=Boolean(timeline.is_complete);
  const summary=complete
    ?'<strong>'+(annual?'พร้อมใช้งานแล้ว':'ตั้งค่าตามไทม์ไลน์ครบแล้ว')+'</strong><span>'+(annual?'ทุกขั้นตอนที่เกี่ยวข้องกับปีการศึกษานี้เสร็จครบแล้ว':'หากข้อมูลจริงเปลี่ยน ระบบจะเปิดขั้นตอนที่เกี่ยวข้องให้ดำเนินการอีกครั้งอัตโนมัติ')+'</span>'
    :'<strong>ขั้นถัดไป: '+esc(next&&next.title||"ขั้นตอนถัดไป")+'</strong><span>'+(annual?'ระบบบันทึกความคืบหน้าแยกตามปีการศึกษา ไม่ต้องสร้างข้อมูลระดับโรงเรียนซ้ำ':'ระบบจดจำขั้นตอนที่เสร็จและขั้นตอนที่ข้ามไว้ให้ ไม่ต้องเริ่มใหม่')+'</span>';

  const rows=timeline.steps.map(step=>{
    const status=step.status||"queued";
    const icon=status==="completed"?"✓":status==="reused"?"↻":status==="skipped"?"↷":status==="not_applicable"?"–":status==="current"?"●":"○";
    const rawStepPct=step.step_progress_percent;
    const hasStepProgress=annual&&["current","queued"].includes(status)&&rawStepPct!==null&&rawStepPct!==undefined;
    const stepPct=hasStepProgress?Math.max(0,Math.min(99,Number(rawStepPct)||0)):null;
    const stepProgressLabel=String(step.step_progress_label||"").trim();
    const canManageStep=annual?Boolean(step.can_manage_step):Boolean(timeline.can_manage);
    let action="";
    if(status==="completed"||status==="reused"){
      action='<a class="department-step-link" href="'+esc(step.route)+'">เปิดดู</a>';
    }else if(status==="not_applicable"){
      action='<span class="department-step-muted">ไม่ต้องดำเนินการ</span>';
    }else if(status==="skipped"&&annual){
      action=canManageStep
        ?'<button type="button" class="department-step-link department-step-link-button" data-academic-year-setup-action="resume" data-step-code="'+esc(step.step_code)+'" data-academic-year-id="'+esc(timeline.academic_year_id||"")+'" data-step-route="'+esc(step.route)+'">กลับมาทำ</button>'
        :'<span class="department-step-muted">ข้ามไว้</span>';
    }else if(status==="skipped"){
      action=timeline.can_manage
        ?'<button type="button" class="department-step-link department-step-link-button" data-department-setup-action="resume" data-department-code="'+esc(timeline.department_code)+'" data-step-code="'+esc(step.step_code)+'" data-step-route="'+esc(step.route)+'">กลับมาทำ</button>'
        :'<span class="department-step-muted">ข้ามไว้</span>';
    }else if(status==="current"){
      action='<div class="department-step-actions"><a class="department-step-link primary" href="'+esc(step.route)+'">ทำขั้นตอนนี้</a>'+
        (annual&&canManageStep&&step.is_skippable?'<button type="button" class="department-step-link department-step-link-button" data-academic-year-setup-action="skip" data-step-code="'+esc(step.step_code)+'" data-academic-year-id="'+esc(timeline.academic_year_id||"")+'">ข้ามปีนี้</button>':
        (!annual&&timeline.can_manage&&step.is_skippable?'<button type="button" class="department-step-link department-step-link-button" data-department-setup-action="skip" data-department-code="'+esc(timeline.department_code)+'" data-step-code="'+esc(step.step_code)+'">ข้ามขั้นนี้</button>':''))+
      '</div>';
    }else{
      action='<span class="department-step-muted">รอขั้นก่อนหน้า</span>';
    }
    const kind=status==="not_applicable"
      ?'<span class="department-step-kind optional">ไม่นับร้อยละ</span>'
      :(status==="skipped"
        ?'<span class="department-step-kind optional">ข้ามได้ · ไม่นับร้อยละ</span>'
        :'<span class="department-step-kind '+(step.is_required?"required":"optional")+'">'+(step.is_required?"จำเป็น":"ข้ามได้")+'</span>');
    const statusHtml=hasStepProgress
      ?'<div class="department-step-progress-state '+esc(status)+'"><span class="department-step-mini-ring" style="--step-progress:'+stepPct+'%" aria-label="'+esc(step.title)+' '+stepPct+' เปอร์เซ็นต์"><b>'+stepPct+'%</b></span><div><span class="department-step-status '+esc(status)+'">'+esc(departmentSetupStatusLabel(status))+'</span>'+(stepProgressLabel?'<small>'+esc(stepProgressLabel)+'</small>':'')+'</div></div>'
      :'<span class="department-step-status '+esc(status)+'">'+esc(departmentSetupStatusLabel(status))+'</span>';
    return '<article class="department-setup-step '+esc(status)+'">'+
      '<div class="department-step-marker"><span>'+icon+'</span><i></i></div>'+
      '<div class="department-step-copy"><div class="department-step-title"><b>'+esc(step.sequence_no)+'</b><strong>'+esc(step.title)+'</strong>'+kind+'</div><p>'+esc(step.description||"")+'</p></div>'+
      statusHtml+
      '<div class="department-step-control">'+action+'</div>'+
    '</article>';
  }).join("");

  const progress=annual
    ?'<div class="academic-progress-ring-wrap"><div class="academic-progress-ring '+(complete?"complete":"")+'" style="--progress:'+Math.max(0,Math.min(100,pct))+'%" role="img" aria-label="ความพร้อม '+pct+' เปอร์เซ็นต์"><div>'+(complete?'<strong>✓</strong><small>100%</small>':'<strong>'+pct+'%</strong><small>ความพร้อม</small>')+'</div></div><span>'+(complete?'ครบทุกขั้นที่เกี่ยวข้อง':'เสร็จแล้ว '+resolved+' จาก '+total+' ขั้น')+'</span></div>'
    :'<div class="department-timeline-progress"><strong>'+resolved+'/'+total+'</strong><span>ดำเนินการแล้ว</span></div>';

  return '<section class="department-setup-timeline panel '+(annual?"academic-year-timeline":"")+'" data-department-timeline="'+esc(timeline.department_code)+'">'+
    '<div class="department-timeline-head"><div><p class="eyebrow">'+(annual?'ANNUAL ACADEMIC TIMELINE':'SETUP TIMELINE')+'</p><h2>'+(annual?'ความพร้อมปีการศึกษา '+esc(timeline.year_be||"—"):'ไทม์ไลน์ตั้งค่า'+esc(timeline.department_name||""))+'</h2><p>'+(annual?'ติดตามเฉพาะงานของปีที่เลือก · ข้อมูลระดับโรงเรียนใช้ต่อได้ แต่ต้องตรวจสอบเมื่อขึ้นปีใหม่':'ทำตามลำดับทีละขั้น · ขั้นที่ไม่กระทบงานส่วนอื่นสามารถข้ามและกลับมาทำภายหลังได้')+'</p></div>'+progress+'</div>'+
    (annual?'':'<div class="department-progress-track"><span style="width:'+pct+'%"></span></div>')+
    '<div class="department-resume-card '+(complete?"complete":"")+'"><span>'+(complete?"✓":"▶")+'</span><div>'+summary+'</div>'+(next?'<a class="primary-btn compact-btn" href="'+esc(next.route)+'">ทำต่อ</a>':'')+'</div>'+
    (annual?academicTimelineChangeSummaryHtml(timeline):'')+
    '<details class="department-steps-fold"><summary>ดูทุกขั้นตอน ('+timeline.steps.length.toLocaleString("th-TH")+')</summary><div class="department-setup-steps">'+rows+'</div></details>'+
  '</section>';
}
function bindDepartmentSetupTimeline(){
  qa("[data-academic-year-setup-action]").forEach(btn=>btn.addEventListener("click",async()=>{
    const action=btn.dataset.academicYearSetupAction;
    const step=btn.dataset.stepCode;
    const yearId=btn.dataset.academicYearId||state.academicYearId;
    const route=btn.dataset.stepRoute||"";
    if(action==="skip"&&!confirm("ข้ามขั้นตอนนี้สำหรับปีการศึกษานี้?\n\nขั้นนี้จะไม่นำมาคิดในร้อยละความพร้อม และสามารถกลับมาทำภายหลังได้"))return;
    setBusy(btn,true,action==="skip"?"กำลังข้าม...":"กำลังเปิด...");
    const res=await supabase.rpc("lao_update_academic_year_setup_step",{
      p_school_id:currentSchool().id,
      p_academic_year_id:yearId,
      p_step_code:step,
      p_action:action
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    state.academicTimeline=res.data||null;
    if(action==="resume"&&route){location.hash=route.slice(1);return;}
    toast(action==="skip"?"ข้ามขั้นนี้สำหรับปีที่เลือกแล้ว":"เปิดขั้นตอนกลับมาดำเนินการแล้ว","success");
    renderRoute();
  }));
  qa("[data-department-setup-action]").forEach(btn=>btn.addEventListener("click",async()=>{
    const action=btn.dataset.departmentSetupAction;
    const department=btn.dataset.departmentCode;
    const step=btn.dataset.stepCode;
    const route=btn.dataset.stepRoute||"";
    if(action==="skip"&&!confirm("ข้ามขั้นตอนนี้ไว้ก่อน?\n\nระบบจะจดจำว่าเป็นขั้นตอนที่ข้ามได้ และคุณสามารถกลับมาทำภายหลังโดยข้อมูลส่วนอื่นไม่ถูกลบ"))return;
    setBusy(btn,true,action==="skip"?"กำลังข้าม...":"กำลังเปิด...");
    const res=await supabase.rpc("lao_update_department_setup_step",{
      p_school_id:currentSchool().id,
      p_department_code:department,
      p_step_code:step,
      p_action:action
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    if(action==="skip"){
      toast("ข้ามขั้นตอนนี้ไว้แล้ว ระบบจะพาไปขั้นตอนถัดไป","success");
      renderRoute();
    }else{
      toast("เปิดขั้นตอนนี้กลับมาดำเนินการแล้ว","success");
      if(route)location.hash=route;else renderRoute();
    }
  }));
}

function personnelNavHtml(active){
  const work=state.personnelWork||{};
  const pending=Number(work.pending_join_requests||0);
  return '<nav class="personnel-subnav" aria-label="กลุ่มบริหารงานบุคคล">'+
    '<a href="#/personnel" class="'+(active==="dashboard"?"active":"")+'">หน้ากลุ่ม</a>'+
    '<a href="#/personnel/registry" class="'+(active==="registry"?"active":"")+'">ทะเบียนบุคลากร</a>'+
    (work.can_review?'<a href="#/personnel/requests" class="'+(active==="requests"?"active":"")+'">คำขอเข้าร่วม'+(pending>0?'<span class="subnav-badge">'+pending+'</span>':'')+'</a>':'')+
    (work.can_manage_intake?'<a href="#/personnel/intake" class="'+(active==="intake"?"active":"")+'">รับบุคลากรเข้าระบบ</a>':'')+
    (hasPersonnelGroupResponsibility()?'<a href="#/personnel/homeroom" class="'+(active==="homeroom"?"active":"")+'">ครูประจำชั้น/ครูที่ปรึกษา</a>':'')+
    (hasPersonnelGroupResponsibility()?'<a href="#/personnel/authorities" class="'+(active==="authorities"?"active":"")+'">ผู้รับผิดชอบงานบุคคล</a>':'')+
    (state.workAuthorityAccess&&state.workAuthorityAccess.can_delegate_any?'<a href="#/work-authorities">ผู้รับผิดชอบ/มอบหมายงาน</a>':'')+
  '</nav>';
}
function personnelGroupWorkstreams(work,pending,stats){
  const canManageRegistry=Boolean(work&&work.can_manage_intake)||Boolean(work&&work.can_review)||isSchoolAdminContext();
  return [
    {
      no:1,icon:"🪪",title:"งานวางแผนอัตรากำลังและทะเบียนประวัติ",
      responsibilities:["วางแผนอัตรากำลังและกรอบตำแหน่ง","ทะเบียนประวัติบุคลากร","ข้อมูลตำแหน่งและวิทยฐานะ","ข้อมูลการปฏิบัติงานและสถานะการจ้าง","ตรวจสอบความครบถ้วนของข้อมูลบุคลากร"],
      visible:true,
      apps:[
        {title:"ทะเบียนบุคลากร",route:"#/personnel/registry",icon:"🪪",badge:0,visible:true},
        {title:"แต่งตั้งครูประจำชั้น/ครูที่ปรึกษา",route:"#/personnel/homeroom",icon:"🏫",badge:0,visible:true},
        {title:"ผู้รับผิดชอบงานบุคคล",route:"#/personnel/authorities",icon:"🛡",badge:0,visible:true}
      ]
    },
    {
      no:2,icon:"🤝",title:"งานสรรหา บรรจุ แต่งตั้ง และรับบุคลากร",
      responsibilities:["รับบุคลากรเข้าระบบ","ตรวจและอนุมัติคำขอเข้าร่วมสถานศึกษา","เชื่อมบัญชีกับทะเบียนบุคลากร","การบรรจุ แต่งตั้ง ย้าย และเปลี่ยนตำแหน่ง","ป้องกันข้อมูลบุคลากรซ้ำ"],
      visible:Boolean(work&&work.can_manage_intake)||Boolean(work&&work.can_review)||isSchoolAdminContext(),
      apps:[
        {title:"คำขอเข้าร่วม",route:"#/personnel/requests",icon:"✅",badge:Number(pending||0),visible:Boolean(work&&work.can_review)},
        {title:"รับบุคลากรเข้าระบบ",route:"#/personnel/intake",icon:"🔗",badge:0,visible:Boolean(work&&work.can_manage_intake)}
      ]
    },
    {
      no:3,icon:"🌱",title:"งานพัฒนาและส่งเสริมบุคลากร",
      responsibilities:["แผนพัฒนารายบุคคล (IDP)","อบรมและพัฒนาวิชาชีพ","ชุมชนการเรียนรู้ทางวิชาชีพที่เกี่ยวข้องกับการพัฒนาบุคลากร","ส่งเสริมวิทยฐานะและความก้าวหน้า","คลังหลักฐานการพัฒนาตนเอง"],
      visible:true,apps:[]
    },
    {
      no:4,icon:"📈",title:"งานประเมินผลและความก้าวหน้า",
      responsibilities:["ประเมินผลการปฏิบัติงาน","ข้อตกลงในการพัฒนางาน (PA)","เลื่อนเงินเดือน / ค่าตอบแทน","ยกย่องเชิดชูเกียรติและผลงาน","สรุปผลเพื่อวางแผนพัฒนาบุคลากร"],
      visible:true,apps:[]
    },
    {
      no:5,icon:"🛡",title:"งานวินัย การลา สวัสดิการ และการพ้นจากงาน",
      responsibilities:["การลาและเวลาปฏิบัติงาน","วินัยและการรักษาวินัย","สวัสดิการและสิทธิประโยชน์","การย้าย ลาออก เกษียณ หรือสิ้นสุดการจ้าง","สรุปข้อมูลกำลังคนเพื่อใช้ต่อในปีถัดไป"],
      visible:true,
      apps:[]
    }
  ].map(group=>({...group,planned:!(group.apps||[]).length,apps:(group.apps||[]).filter(app=>app.visible)})).filter(group=>group.visible);
}
async function personnelDashboardHtml(){
  const school=currentSchool();
  if(!school)return '<section class="panel"><div class="empty-state"><div class="empty-icon">🏫</div><h3>เลือกสถานศึกษาก่อน</h3></div></section>';
  if(!hasPersonnelGroupResponsibility())return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>เมนูนี้สำหรับผู้รับผิดชอบกลุ่มบริหารงานบุคคล</h3><p>ข้อมูลส่วนบุคคลและงานของตนเองให้ดำเนินการจากโปรไฟล์/งานของฉัน ไม่ต้องเข้าพื้นที่ข้อมูลกลางของฝ่าย</p><a class="primary-btn" href="#/overview">กลับงานของฉัน</a></div></section>';

  await loadPersonnelWorkCounts();
  const dir=await supabase.rpc("lao_personnel_directory",{p_school_id:school.id,p_search:null,p_personnel_type:null,p_status:null});
  if(dir.error)throw dir.error;
  const stats=dir.data&&dir.data.stats||{};
  const work=state.personnelWork||{};
  const pending=Number(work.pending_join_requests||0);
  const timeline=await loadDepartmentSetupTimeline("personnel");
  const workstreams=personnelGroupWorkstreams(work,pending,stats);
  const totalAttention=work.can_review?pending:0;

  return '<section class="personnel-page personnel-group-page academic-group-page">'+
    '<section class="personnel-summary-grid">'+
      '<article><small>บุคลากรทั้งหมด</small><strong>'+Number(stats.total||0).toLocaleString("th-TH")+'</strong><span>คน</span></article>'+
      '<article><small>ปฏิบัติงาน</small><strong>'+Number(stats.active||0).toLocaleString("th-TH")+'</strong><span>คน</span></article>'+
      '<article><small>เชื่อมบัญชี</small><strong>'+Number(stats.linked_accounts||0).toLocaleString("th-TH")+'</strong><span>บัญชี</span></article>'+
      '<article class="'+(pending>0&&work.can_review?"needs-action":"")+'"><small>คำขอค้าง</small><strong>'+pending.toLocaleString("th-TH")+'</strong><span>รายการ</span></article>'+
    '</section>'+
    departmentSetupTimelineHtml(timeline)+
    workMenuHtml(workstreams,(state.workAuthorityAccess&&state.workAuthorityAccess.can_view)?workMenuRowHtml("#/work-authorities","สมาชิกกลุ่มและสิทธิ์",0):"")+
  '</section>';
}
async function personnelIntakeHtml(){
  const school=currentSchool();
  if(!school)return '<section class="panel"><div class="empty-state"><h3>เลือกสถานศึกษาก่อน</h3></div></section>';
  const res=await supabase.rpc("lao_personnel_join_settings",{p_school_id:school.id});
  if(res.error)return '<section class="personnel-page">'+personnelNavHtml("intake")+'<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>ไม่มีสิทธิ์จัดการลิงก์รับสมัคร</h3></div></section></section>';
  const d=res.data||{};
  const link=d.token?(location.origin+location.pathname+"?personnel_join="+encodeURIComponent(d.token)):"";
  return '<section class="personnel-page">'+personnelNavHtml("intake")+
    '<section class="panel personnel-intake-card"><div class="panel-head"><div><p class="eyebrow">PERSONNEL INTAKE</p><h2>รับบุคลากรเข้าระบบ</h2><p class="panel-sub">ใช้ลิงก์กลางของโรงเรียน 1 ลิงก์ เปิด–ปิดได้ โดยผู้สมัครยืนยันอีเมลก่อนส่งคำขอ</p></div><span class="pill '+(d.is_active?"success":"warning")+'">'+(d.is_active?"เปิดรับสมัคร":"ปิดรับสมัคร")+'</span></div>'+
      '<div class="intake-switch-card"><div><strong>'+ (d.is_active?"ระบบกำลังเปิดรับคำขอ":"ระบบยังไม่รับคำขอใหม่") +'</strong><p>'+(d.is_active?"ส่งลิงก์ให้บุคลากรผ่าน LINE หรือช่องทางภายในโรงเรียนได้ทันที":"เปิดระบบเมื่อต้องการรับบุคลากรใหม่ คำขอเดิมที่รอตรวจจะไม่ถูกลบ")+'</p></div><button type="button" class="'+(d.is_active?"danger-outline-btn":"primary-btn")+'" data-personnel-intake-toggle data-next="'+(!d.is_active)+'">'+(d.is_active?"ปิดรับสมัคร":"เปิดรับสมัคร")+'</button></div>'+
      '<div class="intake-life"><label>อายุลิงก์ <select data-join-days><option value="1">1 วัน</option><option value="7" selected>7 วัน</option><option value="30">30 วัน</option></select></label>'+
        (d.is_active&&d.expires_at?'<small>หมดอายุ '+esc(thaiDateTime(d.expires_at))+'</small>':d.expired?'<small>ลิงก์หมดอายุแล้ว กดเปิดรับอีกครั้งเพื่อต่ออายุ</small>':'')+
        (d.token?'<button class="secondary-btn" type="button" data-join-new-link>สร้างลิงก์ใหม่ (ลิงก์เก่าใช้ไม่ได้)</button>':'')+'</div>'+
      (d.token?'<div class="intake-link-box"><label>ลิงก์รับบุคลากรเข้าระบบ</label><div><input type="text" readonly value="'+esc(link)+'" data-personnel-join-link><button class="secondary-btn" type="button" data-copy-personnel-link>คัดลอกลิงก์</button></div><small>'+(d.is_active?"ลิงก์นี้พร้อมใช้งาน":"ลิงก์เดิมยังเก็บไว้ แต่ผู้เปิดลิงก์จะสมัครไม่ได้จนกว่าจะเปิดระบบอีกครั้ง")+'</small></div>':'<div class="notice">ยังไม่มีลิงก์ ระบบจะสร้างลิงก์ของโรงเรียนให้อัตโนมัติเมื่อกด “เปิดรับสมัคร” ครั้งแรก</div>')+
      '<div class="intake-pending-row"><span>คำขอที่ยังรอตรวจสอบ</span><strong>'+Number(d.pending_count||0).toLocaleString("th-TH")+' รายการ</strong>'+(Number(d.pending_count||0)>0?'<a href="#/personnel/requests">ไปตรวจคำขอ →</a>':'')+'</div>'+
    '</section>'+
    '<section class="panel"><div class="personnel-section-head"><span>?</span><div><h3>ขั้นตอนสำหรับผู้สมัคร</h3><p>ออกแบบให้ทำตามทีละขั้น เพื่อลดความสับสนของผู้ใช้</p></div></div><div class="intake-howto"><div><b>1</b><strong>เปิดลิงก์และกรอกอีเมล</strong><small>ระบบส่งลิงก์ยืนยันไปที่อีเมล</small></div><div><b>2</b><strong>ยืนยันอีเมล</strong><small>กลับมากรอกชื่อ ตำแหน่ง และวิทยฐานะ</small></div><div><b>3</b><strong>ส่งคำขอ</strong><small>ระบบแจ้งชัดเจนว่าไม่ต้องสมัครซ้ำ</small></div><div><b>4</b><strong>ผู้เกี่ยวข้องตรวจสอบ</strong><small>ฝ่ายบุคลากร / School Admin แก้ข้อมูลก่อนอนุมัติได้</small></div></div></section>'+
  '</section>';
}
// จับคู่ผู้สมัครกับทะเบียนเดิมด้วยชื่อ–สกุล โดยไม่สนช่องว่าง
function matchRegistryPerson(request,registry){
  const key=x=>String((x.first_name_th||"")+(x.last_name_th||"")).replace(/\s+/g,"");
  const found=registry.filter(x=>key(x)===key(request));
  return found.length===1?found[0]:null;
}
async function personnelRequestsHtml(){
  const school=currentSchool();
  if(!school)return '<section class="panel"><div class="empty-state"><h3>เลือกสถานศึกษาก่อน</h3></div></section>';
  const res=await supabase.rpc("lao_personnel_join_requests",{p_school_id:school.id,p_status:"pending_review"});
  if(res.error)return '<section class="personnel-page">'+personnelNavHtml("requests")+'<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>ไม่มีสิทธิ์ตรวจคำขอ</h3></div></section></section>';
  const d=res.data||{},items=d.items||[];
  const registry=Array.isArray(d.registry)?d.registry:[];
  const cards=items.map(r=>{
    const match=matchRegistryPerson(r,registry);
    const matchOptions='<option value="">— สร้างบุคลากรใหม่ (ไม่มีห้องประจำชั้น) —</option>'+registry.map(m=>'<option value="'+esc(m.id)+'"'+(match&&match.id===m.id?" selected":"")+
      ' data-prefix="'+esc(m.prefix||"")+'" data-first="'+esc(m.first_name_th||"")+'" data-last="'+esc(m.last_name_th||"")+'" data-position="'+esc(m.position_title||"")+'" data-standing="'+esc(m.academic_standing||"")+'">'+
      esc([m.first_name_th,m.last_name_th].join(" "))+(m.rooms?" · ประจำชั้น "+esc(String(m.rooms).split(", ").map(r=>shortGrade(r)+(r.includes("/")?"/"+r.split("/")[1]:"")).join(", ")):"")+'</option>').join("");
    const value=key=>(match&&match[key])||r[key]||"";
    return '<article class="personnel-request-card" data-request-card="'+esc(r.id)+'">'+
      '<div class="personnel-request-head"><div><span class="request-waiting-dot"></span><div><strong>'+esc(r.full_name||"-")+'</strong><small>'+esc(r.email||"-")+' · ส่งเมื่อ '+esc(thaiDateTime(r.submitted_at))+'</small></div></div><span class="pill warning">รอตรวจสอบ</span></div>'+
      '<div class="request-compare-grid"><section><h4>ข้อมูลที่ผู้สมัครระบุ</h4><dl><div><dt>ประเภท</dt><dd>'+esc(personnelTypeLabel(r.personnel_type))+'</dd></div><div><dt>ตำแหน่ง</dt><dd>'+esc(r.position_title||"-")+'</dd></div><div><dt>วิทยฐานะ</dt><dd>'+esc(r.academic_standing||"-")+'</dd></div><div><dt>โทรศัพท์</dt><dd>'+esc(r.phone||"-")+'</dd></div>'+(r.applicant_note?'<div class="wide"><dt>หมายเหตุ</dt><dd>'+esc(r.applicant_note)+'</dd></div>':'')+'</dl></section>'+
      '<form class="request-review-form" autocomplete="off" data-request-review="'+esc(r.id)+'"><h4>ข้อมูลที่จะบันทึกจริง</h4>'+
        '<label class="field request-existing-match"><span>เชื่อมกับบุคลากรในทะเบียน</span><select name="existing_personnel_id">'+matchOptions+'</select><small>'+(match?"พบชื่อตรงกันในทะเบียน ตรวจอีกครั้งก่อนอนุมัติ":"ไม่พบชื่อที่ตรงกัน กรุณาเลือกชื่อจากรายการ")+'</small></label>'+
        '<div class="request-edit-grid">'+
          '<label class="field"><span>คำนำหน้า</span><input name="prefix" value="'+esc(value("prefix"))+'"></label>'+
          '<label class="field"><span>ชื่อ *</span><input name="first_name_th" value="'+esc(value("first_name_th"))+'" required></label>'+
          '<label class="field"><span>นามสกุล *</span><input name="last_name_th" value="'+esc(value("last_name_th"))+'" required></label>'+
          '<label class="field"><span>ประเภท</span><select name="personnel_type">'+personnelTypeOptions(r.personnel_type&&r.personnel_type!=="other"?r.personnel_type:"teacher")+'</select></label>'+
          '<label class="field"><span>ตำแหน่ง</span><input name="position_title" value="'+esc(value("position_title"))+'"></label>'+
          '<label class="field"><span>วิทยฐานะ</span><input name="academic_standing" value="'+esc(value("academic_standing"))+'"></label>'+
          '<label class="field"><span>เลขประจำตัวบุคลากร</span><input name="employee_no" placeholder="เว้นว่างได้" autocomplete="off" readonly data-no-autofill></label>'+
          '<label class="field"><span>โทรศัพท์</span><input name="phone" type="tel" value="'+esc(r.phone||"")+'" autocomplete="off" readonly data-no-autofill></label>'+
        '</div>'+
        '<div class="request-approve-row"><button class="primary-btn" type="submit">อนุมัติและเชื่อมบัญชี</button></div>'+
      '</form></div>'+
      '<div class="request-reject-box"><label><span>หากไม่อนุมัติ กรุณาระบุเหตุผล</span><textarea rows="2" data-reject-reason placeholder="เช่น ข้อมูลไม่ตรงกับทะเบียนบุคลากร กรุณาติดต่อฝ่ายบุคลากร"></textarea></label><button class="danger-outline-btn" type="button" data-reject-personnel-request="'+esc(r.id)+'">ไม่อนุมัติ</button></div>'+
    '</article>';
  }).join("");
  return '<section class="personnel-page">'+personnelNavHtml("requests")+
    '<section class="panel"><div class="panel-head"><div><p class="eyebrow">JOIN REQUESTS</p><h2>คำขอเข้าร่วมโรงเรียน</h2><p class="panel-sub">แสดงเฉพาะผู้ที่มีสิทธิ์ตรวจ/อนุมัติ ผู้ใช้อื่นในโรงเรียนไม่เห็นรายการนี้</p></div><span class="pill '+(Number(d.pending_count||0)>0?"warning":"success")+'">'+Number(d.pending_count||0)+' รอตรวจ</span></div>'+
      (items.length?'<div class="personnel-request-stack">'+cards+'</div>':'<div class="empty-state compact-empty"><div class="empty-icon">✓</div><h3>ไม่มีคำขอที่รอตรวจสอบ</h3><p>เมื่อมีผู้ยืนยันอีเมลและส่งคำขอ ระบบจะแจ้งเตือนผู้เกี่ยวข้องอัตโนมัติ</p></div>')+
    '</section>'+
  '</section>';
}



const homeroomStageDefinitions=[
  {key:"K",label:"อนุบาล",match:code=>/^K[1-3]$/.test(code)},
  {key:"P",label:"ประถม",match:code=>/^P[1-6]$/.test(code)},
  {key:"MLOW",label:"ม.ต้น",match:code=>/^M[1-3]$/.test(code)},
  {key:"MUP",label:"ม.ปลาย",match:code=>/^M[4-6]$/.test(code)}
];
function homeroomStageKey(item){
  const code=String(item&&item.grade_code||academicGradeCode(item&&item.grade_label)||"").trim().toUpperCase();
  const stage=homeroomStageDefinitions.find(x=>x.match(code));
  return stage?stage.key:"";
}
function homeroomDefaultRole(gradeLabel){
  return /^มัธยม/.test(String(gradeLabel||""))?"advisor":"homeroom";
}
function homeroomAssignmentPanelHtml(data){
  const d=data||{},years=d.years||[],classes=d.classes||[],people=d.personnel||[],canManage=Boolean(d.can_manage);
  const yearOptions=years.map(y=>'<option value="'+esc(y.id)+'" '+(y.id===d.selected_year_id?"selected":"")+'>'+esc(y.year_be)+(y.is_current?" · ปัจจุบัน":"")+'</option>').join("");

  const stageStats={};
  classes.forEach(cls=>{
    const key=homeroomStageKey(cls);
    if(!key)return;
    if(!stageStats[key])stageStats[key]={total:0,assigned:0};
    stageStats[key].total++;
    if((cls.assignments||[]).length)stageStats[key].assigned++;
  });
  const availableStages=homeroomStageDefinitions.filter(stage=>stageStats[stage.key]&&stageStats[stage.key].total>0);
  if(!state.homeroomStageFilter||!stageStats[state.homeroomStageFilter]){
    state.homeroomStageFilter=availableStages[0]&&availableStages[0].key||"";
  }
  const activeStage=availableStages.find(stage=>stage.key===state.homeroomStageFilter)||availableStages[0]||null;
  const visibleClasses=activeStage?classes.filter(cls=>homeroomStageKey(cls)===activeStage.key):classes;
  const assignedRoomCount=classes.filter(cls=>(cls.assignments||[]).length>0).length;
  const activeStats=activeStage&&stageStats[activeStage.key]||{total:visibleClasses.length,assigned:visibleClasses.filter(cls=>(cls.assignments||[]).length>0).length};

  const tabs=availableStages.length?'<nav class="homeroom-stage-tabs" aria-label="เลือกช่วงชั้น">'+
    availableStages.map(stage=>{
      const stats=stageStats[stage.key]||{total:0,assigned:0};
      return '<button type="button" class="'+(activeStage&&activeStage.key===stage.key?"active":"")+'" data-homeroom-stage="'+esc(stage.key)+'">'+
        '<span>'+esc(stage.label)+'</span><b>'+stats.total.toLocaleString("th-TH")+'</b>'+
      '</button>';
    }).join("")+
  '</nav>':"";

  const rows=visibleClasses.map(cls=>{
    const assignments=cls.assignments||[],role=homeroomDefaultRole(cls.grade_label);
    const roleLabel=role==="advisor"?"ครูที่ปรึกษา":"ครูประจำชั้น";
    const assignedIds=new Set(assignments.map(a=>a.personnel_id));
    const availablePeople=people.filter(p=>!assignedIds.has(p.id));
    const personOptions=availablePeople.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.full_name)+(p.position_title?' · '+esc(p.position_title):'')+'</option>').join("");
    const hasAssignment=assignments.length>0;
    const addLabel=hasAssignment?("+ เพิ่ม"+roleLabel):("+ แต่งตั้ง"+roleLabel);
    const assignmentHtml=hasAssignment
      ?assignments.map(a=>
        '<span class="homeroom-person-chip '+(a.is_primary?"primary":"")+'">'+
          '<b>'+esc(profileAssignmentRoleLabel(a.assignment_role))+(a.is_primary?' · หลัก':'')+'</b>'+
          '<strong>'+esc(a.full_name)+'</strong>'+
          (canManage?'<button type="button" data-homeroom-remove="'+esc(a.id)+'" data-class="'+esc(cls.class_section_id)+'" data-personnel="'+esc(a.personnel_id)+'" data-role="'+esc(a.assignment_role)+'" data-primary="'+String(Boolean(a.is_primary))+'" aria-label="ยกเลิกการมอบหมาย '+esc(a.full_name)+'">×</button>':'')+
        '</span>'
      ).join("")
      :'<span class="homeroom-unassigned">ยังไม่ได้แต่งตั้ง</span>';

    const addControl=canManage
      ?(availablePeople.length
        ?'<button type="button" class="homeroom-add-button" data-homeroom-add-toggle="'+esc(cls.class_section_id)+'" aria-expanded="false" aria-controls="homeroom-add-'+esc(cls.class_section_id)+'">'+esc(addLabel)+'</button>'
        :'<span class="homeroom-all-assigned">ไม่มีครูที่เพิ่มได้</span>')
      :"";

    const form=canManage&&availablePeople.length
      ?'<form id="homeroom-add-'+esc(cls.class_section_id)+'" class="homeroom-assign-form homeroom-inline-add hidden" data-homeroom-form data-class="'+esc(cls.class_section_id)+'">'+
        '<input type="hidden" name="assignment_role" value="'+esc(role)+'">'+
        '<label class="homeroom-person-select"><span>เลือก'+esc(roleLabel)+'</span><select name="personnel_id" required><option value="">เลือกครู</option>'+personOptions+'</select></label>'+
        '<label class="homeroom-primary-check"><input type="checkbox" name="is_primary" '+(!hasAssignment?"checked":"")+'><span>กำหนดเป็นครูหลัก</span></label>'+
        '<div class="homeroom-form-actions"><button type="button" class="secondary-btn compact-btn" data-homeroom-cancel-add="'+esc(cls.class_section_id)+'">ยกเลิก</button><button class="primary-btn compact-btn" type="submit">บันทึก</button></div>'+
      '</form>'
      :"";

    return '<article class="homeroom-class-row '+(hasAssignment?"assigned":"unassigned")+'" data-homeroom-class="'+esc(cls.class_section_id)+'">'+
      '<div class="homeroom-class-name"><strong>'+esc(shortGrade(cls.grade_label))+'/'+esc(cls.section_label)+(cls.program_code?' · '+esc(cls.program_code):'')+'</strong><small>'+esc(cls.room_name||cls.grade_label)+'</small></div>'+
      '<div class="homeroom-assigned">'+assignmentHtml+'</div>'+
      '<div class="homeroom-row-action">'+addControl+'</div>'+
      form+
    '</article>';
  }).join("");

  return '<details class="panel homeroom-assignment-panel" open>'+
    '<summary><div><p class="eyebrow">HOMEROOM / ADVISOR</p><h2>แต่งตั้งครูประจำชั้น / ครูที่ปรึกษา</h2><p>แสดงเฉพาะช่วงชั้นที่โรงเรียนเปิดสอน ห้องที่แต่งตั้งแล้วจะแสดงชื่อครูแทนช่องเลือก และกด + เมื่อต้องการเพิ่มครูร่วม</p></div><span>'+assignedRoomCount.toLocaleString("th-TH")+'/'+classes.length.toLocaleString("th-TH")+' ห้อง</span></summary>'+
    '<div class="homeroom-assignment-body">'+
      '<div class="homeroom-assignment-controls"><label class="homeroom-year-select"><span>ปีการศึกษา</span><select data-homeroom-year>'+yearOptions+'</select></label>'+tabs+'</div>'+
      (activeStage?'<div class="homeroom-stage-summary"><strong>'+esc(activeStage.label)+'</strong><span>แต่งตั้งแล้ว '+activeStats.assigned.toLocaleString("th-TH")+'/'+activeStats.total.toLocaleString("th-TH")+' ห้อง</span></div>':'')+
      (visibleClasses.length?'<div class="homeroom-class-list">'+rows+'</div>':'<div class="empty-state compact-empty"><div class="empty-icon">🏫</div><h3>ยังไม่มีห้องเรียนในช่วงชั้นนี้</h3></div>')+
    '</div>'+
  '</details>';
}
async function personnelHomeroomHtml(){
  const school=currentSchool();
  if(!school)return '<section class="panel"><div class="empty-state"><h3>เลือกสถานศึกษาก่อน</h3></div></section>';
  if(!hasPersonnelGroupResponsibility())return '<section class="personnel-page">'+personnelNavHtml("homeroom")+'<section class="panel"><div class="empty-state compact-empty"><div class="empty-icon">🔒</div><h3>ไม่มีสิทธิ์แต่งตั้งครูประจำชั้น</h3><p>รายการนี้สำหรับผู้รับผิดชอบกลุ่มบริหารงานบุคคลหรือ School Admin</p></div></section></section>';
  const res=await supabase.rpc("lao_homeroom_assignment_settings",{
    p_school_id:school.id,
    p_academic_year_id:state.homeroomAssignmentYearId||null
  });
  if(res.error)throw res.error;
  const homeroom=res.data||{};
  state.homeroomAssignmentYearId=homeroom.selected_year_id||state.homeroomAssignmentYearId||null;
  return '<section class="personnel-page personnel-homeroom-page">'+
    personnelNavHtml("homeroom")+
    '<section class="academic-group-hero panel homeroom-direct-hero"><div><p class="eyebrow">HOMEROOM ASSIGNMENT</p><h2>แต่งตั้งครูประจำชั้น / ครูที่ปรึกษา</h2><p>เลือกห้องเรียนที่ฝ่ายวิชาการจัดไว้ แล้วมอบหมายครูประจำชั้นหรือครูที่ปรึกษา ข้อมูลจะส่งต่อไปยัง “งานของฉัน” ของครูโดยอัตโนมัติ</p></div><a class="secondary-btn compact-btn" href="#/academics/classes">ดูห้องเรียน</a></section>'+
    homeroomAssignmentPanelHtml(homeroom)+
  '</section>';
}
async function personnelAuthoritiesHtml(){
  const school=currentSchool();
  if(!school)return '<section class="panel"><div class="empty-state"><h3>เลือกสถานศึกษาก่อน</h3></div></section>';
  const authorityRes=await supabase.rpc("lao_personnel_authority_settings",{p_school_id:school.id});
  const items=authorityRes.error?[]:(authorityRes.data&&authorityRes.data.items||[]);
  const rows=items.map(p=>{
    const code=p.is_active?p.authority_code||"none":"none";
    return '<form class="personnel-authority-row" data-authority-personnel="'+esc(p.personnel_id)+'">'+
      '<div class="personnel-authority-person"><div class="personnel-avatar">'+personnelAvatarHtml(p,"personnel-avatar-media")+'</div><div><strong>'+esc(p.full_name||"-")+'</strong><small>'+esc(p.position_title||"-")+(p.academic_standing?' · '+esc(p.academic_standing):'')+' · '+esc(p.email||"-")+'</small></div></div>'+
      '<label><span>หน้าที่ในงานบุคลากร</span><select name="authority_code" data-authority-code><option value="none" '+(code==="none"?"selected":"")+'>ไม่ได้รับมอบหมาย</option><option value="personnel_head" '+(code==="personnel_head"?"selected":"")+'>หัวหน้างานบุคลากร</option><option value="personnel_officer" '+(code==="personnel_officer"?"selected":"")+'>เจ้าหน้าที่งานบุคลากร</option></select></label>'+
      '<label class="authority-check"><input type="checkbox" name="can_edit_personnel" '+(p.can_edit_personnel?"checked":"")+' data-authority-edit><span>แก้ทะเบียน</span></label>'+
      '<label class="authority-check"><input type="checkbox" name="can_review_join" '+(p.can_review_join?"checked":"")+' data-authority-review><span>ตรวจ/อนุมัติคำขอ</span></label>'+
      '<button class="secondary-btn compact-btn" type="submit">บันทึก</button>'+
    '</form>';
  }).join("");
  const authorityPanel=authorityRes.error
    ?'<section class="panel"><div class="notice"><strong>การแต่งตั้งหัวหน้า/เจ้าหน้าที่งานบุคคล</strong><br>ส่วนนี้แก้ไขได้เฉพาะ School Admin ส่วนการมอบหมายครูประจำชั้นด้านล่างใช้สิทธิ์งานบุคคลตามที่ได้รับมอบหมาย</div></section>'
    :'<section class="panel"><div class="panel-head"><div><p class="eyebrow">PERSONNEL RESPONSIBILITY</p><h2>ผู้รับผิดชอบงานบุคลากร</h2><p class="panel-sub">หน้าที่นี้แยกจากตำแหน่งราชการ บุคลากรหนึ่งคนสามารถรับผิดชอบหลายฝ่ายได้</p></div></div>'+
      '<div class="notice"><strong>หลักการสิทธิ์</strong><br>School Admin กำหนดหัวหน้างานหรือเจ้าหน้าที่จากบุคลากรที่เชื่อมบัญชีแล้ว</div>'+
      (items.length?'<div class="personnel-authority-list">'+rows+'</div>':'<div class="empty-state compact-empty"><div class="empty-icon">👥</div><h3>ยังไม่มีบุคลากรที่เชื่อมบัญชี</h3></div>')+
    '</section>';
  return '<section class="personnel-page">'+personnelNavHtml("authorities")+authorityPanel+'</section>';
}

// ---------- นำเข้าบุคลากรจาก Excel/CSV ----------
const PERSONNEL_IMPORT_HEADS={
  prefix:["คำนำหน้า","คำนำหน้าชื่อ"],first_name_th:["ชื่อ"],last_name_th:["นามสกุล","สกุล","ชื่อสกุล"],
  full:["ชื่อ-สกุล","ชื่อ-นามสกุล","ชื่อสกุลเต็ม","ชื่อและนามสกุล"],position_title:["ตำแหน่ง"],academic_standing:["วิทยฐานะ"],
  employee_no:["เลขประจำตัวบุคลากร","เลขประจำตัวครู","เลขตำแหน่ง"],email:["อีเมล","email","e-mail"],
  phone:["โทรศัพท์","เบอร์โทร","เบอร์โทรศัพท์","โทร"],personnel_type:["ประเภท","ประเภทบุคลากร"]
};
function personnelImportType(type,position){
  const t=String(type||"")+" "+String(position||"");
  if(/ผู้อำนวยการ|ผู้บริหาร/.test(t))return "executive";
  if(/จ้าง/.test(t))return "contract_employee";
  if(/ครู/.test(t))return "teacher";
  if(/ธุรการ|เจ้าหน้าที่|สนับสนุน/.test(t))return "support_staff";
  return "other";
}
function personnelImportRows(table){
  const norm=v=>String(v||"").replace(/\s+/g,"").replace(/[–—\/]/g,"-").toLowerCase();
  let head=-1,map={};
  for(let i=0;i<Math.min(table.length,15)&&head<0;i++){
    const found={};
    (table[i]||[]).forEach((cell,c)=>{
      Object.keys(PERSONNEL_IMPORT_HEADS).forEach(k=>{
        if(found[k]===undefined&&PERSONNEL_IMPORT_HEADS[k].some(h=>norm(h)===norm(cell)))found[k]=c;
      });
    });
    if(found.full!==undefined||found.first_name_th!==undefined){head=i;map=found;}
  }
  if(head<0)throw new Error("ไม่พบหัวคอลัมน์ “ชื่อ” หรือ “ชื่อ-สกุล” ในไฟล์");
  const out=[];
  table.slice(head+1).forEach(line=>{
    const get=k=>map[k]===undefined?"":String(line[map[k]]??"").trim();
    let prefix=get("prefix"),first=get("first_name_th"),last=get("last_name_th");
    if(!first&&get("full")){const p=get("full").split(/\s+/);first=p.shift()||"";last=last||p.join(" ");}
    const m=first.match(/^(นางสาว|น\.ส\.|นาง|นาย)\s*(.*)$/);
    if(m){prefix=prefix||m[1];first=m[2];if(!first&&last){const p=last.split(/\s+/);first=p.shift()||"";last=p.join(" ");}}
    if(!first&&!last)return;
    let phone=get("phone").replace(/[^0-9]/g,"");
    if(phone.length===9&&phone[0]!=="0")phone="0"+phone; // Excel ตัดเลข 0 ตัวหน้า
    out.push({prefix,first_name_th:first,last_name_th:last,position_title:get("position_title"),academic_standing:get("academic_standing"),
      employee_no:get("employee_no"),email:get("email"),phone,personnel_type:map.personnel_type===undefined&&map.position_title===undefined?"teacher":personnelImportType(get("personnel_type"),get("position_title"))});
  });
  if(!out.length)throw new Error("ไม่พบรายชื่อในไฟล์");
  return out;
}
function personnelImportHtml(){
  return '<section class="panel personnel-import hidden" data-personnel-import><div class="panel-head"><div><h2>นำเข้าจาก Excel</h2><p>คนที่มีอยู่แล้วจะเติมเฉพาะช่องที่ว่าง ไม่เขียนทับของเดิม</p></div></div>'+
    '<h3>ขั้นที่ 1 · โหลดแบบฟอร์ม</h3><p>เปิดใน Excel แล้วกรอกคนละ 1 แถว: คำนำหน้าชื่อ ชื่อ สกุล อีเมล (ไม่บังคับ ถ้าใส่ไว้ ครูล็อกอินด้วยอีเมลนี้แล้วเข้าได้เลย) ห้ามเปลี่ยนชื่อหัวคอลัมน์</p>'+
    '<div class="personnel-import-actions"><button class="primary-btn" type="button" data-personnel-import-template>ดาวน์โหลดแบบฟอร์ม</button></div>'+
    '<h3>ขั้นที่ 2 · เลือกไฟล์ที่กรอกแล้ว</h3><p>ระบบแสดงตัวอย่างให้ตรวจก่อน ยังไม่บันทึกจนกว่าจะกดยืนยัน</p>'+
    '<div class="personnel-import-actions"><label class="secondary-btn">เลือกไฟล์ Excel / CSV<input type="file" accept=".xlsx,.xls,.csv" hidden data-personnel-import-file></label></div>'+
    '<div data-personnel-import-result aria-live="polite"></div></section>';
}
function personnelImportPreviewHtml(d){
  const label={new:"เพิ่มใหม่",fill:"เติมข้อมูล",same:"มีครบแล้ว",skip:"ข้าม"};
  const order={skip:0,new:1,fill:2,same:3};
  const n=Number(d.new||0)+Number(d.fill||0);
  return '<p class="personnel-import-sum">เพิ่มใหม่ <b>'+d.new+'</b> · เติมข้อมูล <b>'+d.fill+'</b> · มีครบแล้ว <b>'+d.same+'</b> · ข้าม <b>'+d.skip+'</b></p>'+
    (n?'<button class="primary-btn" type="button" data-personnel-import-confirm>ยืนยันนำเข้า '+n+' คน</button>':'<p>ไม่มีรายการที่ต้องบันทึก</p>')+
    '<ul class="personnel-import-list">'+[...(d.rows||[])].sort((a,b)=>order[a.status]-order[b.status]).map(x=>
      '<li class="is-'+esc(x.status)+'"><strong>'+esc(x.name||"-")+'</strong><small>'+label[x.status]+(x.reason?' · '+esc(x.reason):'')+((x.fill||[]).length?' · '+esc(x.fill.join(", ")):'')+'</small></li>').join("")+'</ul>';
}
function bindPersonnelImport(){
  const box=q("[data-personnel-import]");
  if(!box)return;
  const open=q("[data-personnel-import-open]");
  if(open)open.addEventListener("click",()=>{box.classList.toggle("hidden");if(!box.classList.contains("hidden"))box.scrollIntoView({behavior:"smooth",block:"start"});});
  const result=q("[data-personnel-import-result]",box);
  q("[data-personnel-import-template]",box).addEventListener("click",async()=>{
    await loadXlsx();
    if(!window.XLSX){toast("โหลดตัวสร้างไฟล์ Excel ไม่สำเร็จ","error");return;}
    const ws=XLSX.utils.aoa_to_sheet([["คำนำหน้าชื่อ","ชื่อ","สกุล","อีเมล"]]);
    ws["!cols"]=[14,22,22,30].map(w=>({wch:w}));
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"บุคลากร");
    XLSX.writeFile(wb,"แบบฟอร์มนำเข้าบุคลากร.xlsx");
  });
  q("[data-personnel-import-file]",box).addEventListener("change",async e=>{
    const file=e.target.files&&e.target.files[0];
    e.target.value="";
    if(!file)return;
    result.innerHTML="<p>กำลังอ่านไฟล์...</p>";
    try{
      await loadXlsx();
      if(!window.XLSX)throw new Error("โหลดตัวอ่าน Excel ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่");
      const wb=/\.csv$/i.test(file.name)?XLSX.read(await file.text(),{type:"string",raw:true}):XLSX.read(await file.arrayBuffer(),{type:"array",codepage:874});
      const rows=personnelImportRows(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:""}));
      const school=currentSchool().id;
      const res=await supabase.rpc("lao_personnel_import",{p_school_id:school,p_rows:rows,p_dry_run:true});
      if(res.error)throw res.error;
      result.innerHTML=personnelImportPreviewHtml(res.data);
      const confirmBtn=q("[data-personnel-import-confirm]",result);
      if(confirmBtn)confirmBtn.addEventListener("click",async()=>{
        setBusy(confirmBtn,true,"กำลังนำเข้า...");
        const done=await supabase.rpc("lao_personnel_import",{p_school_id:school,p_rows:rows,p_dry_run:false});
        setBusy(confirmBtn,false);
        if(done.error){toast(done.error.message,"error");return;}
        toast("นำเข้าแล้ว เพิ่ม "+done.data.new+" · เติมข้อมูล "+done.data.fill,"success");
        await renderRoute();
      });
    }catch(err){result.innerHTML='<p class="personnel-import-error">'+esc(err.message||String(err))+'</p>';}
  });
}
async function personnelListHtml(){
  const school=currentSchool();
  if(!school)return '<section class="panel"><div class="empty-state"><div class="empty-icon">🏫</div><h3>เลือกสถานศึกษาก่อน</h3><p>เลือกโรงเรียนจากบริบทด้านซ้ายเพื่อเปิดทะเบียนบุคลากร</p></div></section>';
  if(!canViewPersonnel())return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>ไม่มีสิทธิ์ดูทะเบียนบุคลากร</h3></div></section>';

  const f=state.personnelFilters||{};
  const res=await supabase.rpc("lao_personnel_directory",{
    p_school_id:school.id,
    p_search:f.search||null,
    p_personnel_type:f.personnel_type||null,
    p_status:f.status||null
  });
  if(res.error)throw res.error;
  const d=res.data||{},items=d.items||[],stats=d.stats||{};
  state.personnelDirectory=d;
  const canManage=Boolean(d.can_manage);

  const rows=items.map((p,i)=>'<div class="personnel-row personnel-row-clickable" role="link" tabindex="0" data-personnel-row-href="#/personnel/'+esc(p.id)+'" aria-label="เปิดข้อมูล '+esc(p.full_name||"บุคลากร")+'">'+
    '<span class="personnel-row-index">'+(i+1)+'</span>'+
    '<div class="personnel-row-person"><div class="personnel-avatar">'+personnelAvatarHtml(p,"personnel-avatar-media")+'</div><div><strong>'+esc(p.full_name||"-")+'</strong><small>'+esc(p.position_title||personnelTypeLabel(p.personnel_type))+(p.academic_standing?' · '+esc(p.academic_standing):'')+'</small></div></div>'+
    '<span class="personnel-type-pill">'+esc(personnelTypeLabel(p.personnel_type))+'</span>'+
    '<div class="personnel-contact"><span>'+esc(p.email||"-")+'</span><small>'+esc(p.phone||"-")+'</small></div>'+
    '<span class="personnel-account '+(p.account_linked?"linked":"")+'">'+(p.account_linked?"✓ เชื่อมบัญชี":"ยังไม่เชื่อม")+'</span>'+
    '<span class="personnel-status '+(p.employment_status==="active"?"active":"")+'">'+esc(employmentStatusLabel(p.employment_status))+'</span>'+
    '<span class="personnel-row-chevron" aria-hidden="true">›</span>'+
  '</div>').join("");

  return '<section class="personnel-page">'+personnelNavHtml("registry")+
    '<section class="personnel-summary-grid">'+
      '<article><small>บุคลากรทั้งหมด</small><strong>'+Number(stats.total||0).toLocaleString("th-TH")+'</strong><span>คน</span></article>'+
      '<article><small>ปฏิบัติงาน</small><strong>'+Number(stats.active||0).toLocaleString("th-TH")+'</strong><span>คน</span></article>'+
      '<article><small>ครูผู้สอน</small><strong>'+Number(stats.teachers||0).toLocaleString("th-TH")+'</strong><span>คน</span></article>'+
      '<article><small>เชื่อมบัญชี SMIS</small><strong>'+Number(stats.linked_accounts||0).toLocaleString("th-TH")+'</strong><span>บัญชี</span></article>'+
    '</section>'+
    '<section class="panel personnel-filter-panel"><div class="panel-head"><div><p class="eyebrow">PERSONNEL REGISTRY</p><h2>ทะเบียนบุคลากร</h2><p class="panel-sub">'+esc(school.name_th||"")+' · ข้อมูลหลักสำหรับเชื่อมต่อระบบวิชาการและภาระงานในขั้นต่อไป</p></div>'+(canManage?'<div class="personnel-head-actions"><a class="primary-btn" href="#/personnel/new">＋ เพิ่มบุคลากร</a><button class="secondary-btn" type="button" data-personnel-import-open>นำเข้าจาก Excel</button></div>':'')+'</div>'+
      '<form id="personnel-filter-form" class="personnel-filter-grid">'+
        '<label class="personnel-search-field"><span>ค้นหา</span><input name="search" value="'+esc(f.search||"")+'" placeholder="ชื่อ นามสกุล ตำแหน่ง อีเมล หรือเลขประจำตัวบุคลากร"></label>'+
        filterFoldHtml(Boolean(f.personnel_type),f.status==="active"?"เฉพาะปฏิบัติงาน":"",
        '<label><span>ประเภทบุคลากร</span><select name="personnel_type"><option value="">ทุกประเภท</option>'+personnelTypeOptions(f.personnel_type||"")+'</select></label>'+
        '<label><span>สถานะ</span><select name="status"><option value="">ทุกสถานะ</option>'+personnelStatusOptions(f.status||"")+'</select></label>')+
        '<div class="personnel-filter-actions"><button class="primary-btn" type="submit">ค้นหา</button><button class="secondary-btn" type="button" data-personnel-reset>ล้างตัวกรอง</button></div>'+
      '</form>'+
    '</section>'+
    (canManage?personnelImportHtml():'')+
    '<section class="panel personnel-list-panel"><div class="student-list-head"><div><h2>รายชื่อบุคลากร</h2><p>เรียงเป็นแถวแนวนอน · กดที่แถวเพื่อเปิดดูข้อมูล</p></div><strong>'+Number(d.total||0).toLocaleString("th-TH")+' คน</strong></div>'+
      (items.length?'<div class="personnel-list-hint">แตะหรือคลิกแถวที่ต้องการเพื่อดูข้อมูลบุคลากร</div><div class="personnel-list-scroll" role="region" aria-label="รายชื่อบุคลากร" tabindex="0"><div class="personnel-list"><div class="personnel-list-head"><span>ลำดับ</span><span>ชื่อ–สกุล / ตำแหน่ง</span><span>ประเภท</span><span>ติดต่อ</span><span>บัญชี</span><span>สถานะ</span><span aria-hidden="true"></span></div>'+rows+'</div></div>':'<div class="empty-state compact-empty"><div class="empty-icon">🪪</div><h3>ยังไม่พบบุคลากร</h3><p>'+(canManage?'กด “เพิ่มบุคลากร” เพื่อเริ่มทะเบียน':'ยังไม่มีข้อมูลบุคลากรในสถานศึกษานี้')+'</p></div>')+
    '</section>'+
  '</section>';
}
async function personnelDetailHtml(id){
  const school=currentSchool();
  if(!school||!canViewPersonnel())return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>ไม่สามารถเปิดข้อมูลบุคลากรได้</h3></div></section>';
  const res=await supabase.rpc("lao_personnel_detail",{p_school_id:school.id,p_personnel_id:id});
  if(res.error)throw res.error;
  const p=res.data||{};
  return '<section class="personnel-detail-page">'+
    '<div class="personnel-detail-toolbar"><a class="secondary-btn" href="#/personnel/registry">← กลับทะเบียนบุคลากร</a>'+(p.can_manage?'<a class="primary-btn" href="#/personnel/'+esc(p.id)+'/edit">แก้ไขข้อมูล</a>':'')+'</div>'+
    '<section class="personnel-detail-hero"><div class="personnel-detail-avatar">'+personnelAvatarHtml(p,"personnel-detail-avatar-media")+'</div><div><p class="eyebrow">PERSONNEL RECORD</p><h2>'+esc(p.full_name||"-")+'</h2><p>'+esc(p.position_title||personnelTypeLabel(p.personnel_type))+(p.academic_standing?' · '+esc(p.academic_standing):'')+'</p><div class="personnel-detail-badges"><span class="pill '+(p.employment_status==="active"?"success":"warning")+'">'+esc(employmentStatusLabel(p.employment_status))+'</span><span class="pill">'+esc(personnelTypeLabel(p.personnel_type))+'</span>'+(p.account_linked?'<span class="pill success">เชื่อมบัญชี SMIS</span>':'')+'</div></div></section>'+
    '<section class="personnel-detail-section"><div class="personnel-section-head"><span>01</span><div><h3>ข้อมูลบุคลากร</h3><p>ข้อมูลประจำตัวและประเภทบุคลากร</p></div></div><div class="personnel-detail-grid">'+
      '<div><small>คำนำหน้า</small><strong>'+esc(p.prefix||"-")+'</strong></div>'+
      '<div><small>ชื่อ</small><strong>'+esc(p.first_name_th||"-")+'</strong></div>'+
      '<div><small>นามสกุล</small><strong>'+esc(p.last_name_th||"-")+'</strong></div>'+
      '<div><small>เลขประจำตัวบุคลากร</small><strong>'+esc(p.employee_no||"-")+'</strong></div>'+
      '<div><small>ประเภท</small><strong>'+esc(personnelTypeLabel(p.personnel_type))+'</strong></div>'+
      '<div><small>แหล่งข้อมูล</small><strong>'+esc(personnelSourceLabel(p.source_type))+'</strong></div>'+
    '</div></section>'+
    '<section class="personnel-detail-section"><div class="personnel-section-head"><span>02</span><div><h3>ตำแหน่งและสถานะการปฏิบัติงาน</h3><p>ข้อมูลตำแหน่งทางราชการ/การจ้าง ไม่ใช่ Role การใช้งานระบบ</p></div></div><div class="personnel-detail-grid">'+
      '<div><small>ตำแหน่ง</small><strong>'+esc(p.position_title||"-")+'</strong></div>'+
      '<div><small>วิทยฐานะ</small><strong>'+esc(p.academic_standing||"-")+'</strong></div>'+
      '<div><small>สถานะ</small><strong>'+esc(employmentStatusLabel(p.employment_status))+'</strong></div>'+
      '<div><small>เริ่มปฏิบัติงาน</small><strong>'+esc(thaiDate(p.employment_start_date))+'</strong></div>'+
      '<div><small>สิ้นสุด</small><strong>'+esc(thaiDate(p.employment_end_date))+'</strong></div>'+
      '<div><small>ลำดับแสดงผล</small><strong>'+esc(p.sort_order??"-")+'</strong></div>'+
    '</div></section>'+
    '<section class="personnel-detail-section"><div class="personnel-section-head"><span>03</span><div><h3>ข้อมูลติดต่อและบัญชี</h3><p>ใช้เชื่อมทะเบียนบุคลากรกับบัญชี SMIS เมื่ออีเมลตรงกัน</p></div></div><div class="personnel-detail-grid">'+
      '<div><small>อีเมล</small><strong>'+esc(p.email||"-")+'</strong></div>'+
      '<div><small>โทรศัพท์</small><strong>'+esc(p.phone||"-")+'</strong></div>'+
      '<div><small>บัญชี SMIS</small><strong>'+(p.account_linked?"เชื่อมแล้ว":"ยังไม่เชื่อม")+'</strong></div>'+
      '<div><small>อีเมลบัญชีที่เชื่อม</small><strong>'+esc(p.linked_account_email||"-")+'</strong></div>'+
    '</div></section>'+
    '<section class="personnel-detail-section"><div class="personnel-section-head"><span>04</span><div><h3>หมายเหตุ</h3><p>ข้อมูลเพิ่มเติมภายในทะเบียนบุคลากร</p></div></div><div class="personnel-notes">'+esc(p.notes||"ยังไม่มีหมายเหตุ")+'</div></section>'+
    (p.account_linked&&p.can_manage?'<section class="personnel-detail-section" data-account-box="'+esc(p.id)+'" data-name="'+esc(p.full_name||"")+'" data-email="'+esc(p.email||"")+'"><div class="personnel-section-head"><span>05</span><div><h3>บัญชีเข้าใช้งาน</h3><p>ใช้เมื่ออนุมัติผิดคน หรือผู้ใช้บัญชีไม่ใช่บุคลากร</p></div></div>'+
      '<div class="account-revoke-actions"><button class="secondary-btn" type="button" data-account-revoke="relink">ยกเลิกการเชื่อมบัญชี (ผิดคน)</button><button class="danger-outline-btn" type="button" data-account-revoke="remove">ถอนสิทธิ์ (ไม่ใช่บุคลากร)</button></div></section>':'')+
    '<section class="personnel-next-module"><div><strong>ภาระงานสอนและงานที่ได้รับมอบหมาย</strong><p>ส่วนนี้จะเชื่อมจากโครงสร้างหลักสูตรรายปีและโมดูลภาระงานในขั้นถัดไป โดยไม่ต้องกรอกวิชาซ้ำในทะเบียนบุคลากร</p></div><span>ขั้นถัดไป</span></section>'+
  '</section>';
}
async function personnelFormHtml(id){
  const school=currentSchool();
  if(!school)return '<section class="panel"><div class="empty-state"><h3>เลือกสถานศึกษาก่อน</h3></div></section>';
  const manageRes=await supabase.rpc("lao_can_manage_personnel",{p_school_id:school.id});
  if(manageRes.error)throw manageRes.error;
  if(manageRes.data!==true)return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>ไม่มีสิทธิ์แก้ไขทะเบียนบุคลากร</h3></div></section>';

  let p={personnel_type:"teacher",employment_status:"active"};
  if(id){
    const res=await supabase.rpc("lao_personnel_detail",{p_school_id:school.id,p_personnel_id:id});
    if(res.error)throw res.error;
    p=res.data||p;
  }
  const title=id?"แก้ไขข้อมูลบุคลากร":"เพิ่มบุคลากร";
  return '<section class="personnel-form-page">'+
    '<div class="personnel-detail-toolbar"><a class="secondary-btn" href="'+(id?'#/personnel/'+esc(id):'#/personnel/registry')+'">← ย้อนกลับ</a></div>'+
    '<section class="panel personnel-form-card"><div class="panel-head"><div><p class="eyebrow">PERSONNEL MASTER DATA</p><h2>'+title+'</h2><p class="panel-sub">บันทึกเฉพาะข้อมูลหลักของบุคลากร ส่วนรายวิชา ห้องเรียน และภาระงานจะจัดการในโมดูลวิชาการภายหลัง</p></div></div>'+
      '<form id="personnel-form" class="personnel-form-grid" data-personnel-id="'+esc(id||"")+'">'+
        '<label class="field personnel-prefix-field"><span class="field-label-line">คำนำหน้า</span>'+personnelPrefixControls(p.prefix)+'</label>'+
        '<label class="field"><span class="field-label-line">ชื่อ <span class="required-mark">*</span></span><input name="first_name_th" value="'+esc(p.first_name_th||"")+'" required></label>'+
        '<label class="field"><span class="field-label-line">นามสกุล <span class="required-mark">*</span></span><input name="last_name_th" value="'+esc(p.last_name_th||"")+'" required></label>'+
        '<label class="field"><span class="field-label-line">ประเภทบุคลากร</span><select name="personnel_type">'+personnelTypeOptions(p.personnel_type||"other")+'</select></label>'+
        '<label class="field"><span class="field-label-line">ตำแหน่ง</span><input name="position_title" value="'+esc(p.position_title||"")+'" placeholder="เช่น ครู / รองผู้อำนวยการสถานศึกษา / พนักงานจ้าง"></label>'+
        '<label class="field"><span class="field-label-line">วิทยฐานะ</span><input name="academic_standing" value="'+esc(p.academic_standing||"")+'" placeholder="เช่น ครูชำนาญการพิเศษ"></label>'+
        '<label class="field"><span class="field-label-line">เลขประจำตัวบุคลากร</span><input name="employee_no" value="'+esc(p.employee_no||"")+'"></label>'+
        '<label class="field"><span class="field-label-line">อีเมล</span><input name="email" type="email" value="'+esc(p.email||"")+'" autocomplete="email"><small>ถ้าตรงกับบัญชี SMIS ที่มีสิทธิ์ในโรงเรียน ระบบจะเชื่อมบัญชีให้อัตโนมัติ</small></label>'+
        '<label class="field"><span class="field-label-line">โทรศัพท์</span><input name="phone" type="tel" value="'+esc(p.phone||"")+'" inputmode="tel"></label>'+
        '<label class="field"><span class="field-label-line">สถานะ</span><select name="employment_status">'+personnelStatusOptions(p.employment_status||"active")+'</select></label>'+
        '<label class="field"><span class="field-label-line">วันที่เริ่มปฏิบัติงาน (พ.ศ.)</span>'+buddhistDateControlHtml("employment_start_date",p.employment_start_date||"")+'</label>'+
        '<label class="field"><span class="field-label-line">วันที่สิ้นสุด (พ.ศ.)</span>'+buddhistDateControlHtml("employment_end_date",p.employment_end_date||"")+'</label>'+
        '<label class="field"><span class="field-label-line">ลำดับแสดงผล</span><input name="sort_order" type="number" step="1" value="'+esc(p.sort_order??"")+'" placeholder="เว้นว่างได้"></label>'+
        '<label class="field personnel-form-notes"><span class="field-label-line">หมายเหตุ</span><textarea name="notes" rows="4" placeholder="ข้อมูลเพิ่มเติมภายในทะเบียน">'+esc(p.notes||"")+'</textarea></label>'+
        '<div class="personnel-form-actions"><a class="secondary-btn" href="'+(id?'#/personnel/'+esc(id):'#/personnel/registry')+'">ยกเลิก</a><button class="primary-btn" type="submit">บันทึกข้อมูลบุคลากร</button></div>'+
      '</form>'+
    '</section>'+
  '</section>';
}
async function personnelHtml(){
  const stateRoute=personnelRouteState();
  if(stateRoute.mode==="new")return await personnelFormHtml(null);
  if(stateRoute.mode==="edit")return await personnelFormHtml(stateRoute.id);
  if(stateRoute.mode==="detail")return await personnelDetailHtml(stateRoute.id);
  if(stateRoute.mode==="registry")return await personnelListHtml();
  if(stateRoute.mode==="requests")return await personnelRequestsHtml();
  if(stateRoute.mode==="intake")return await personnelIntakeHtml();
  if(stateRoute.mode==="homeroom")return await personnelHomeroomHtml();
  if(stateRoute.mode==="authorities")return await personnelAuthoritiesHtml();
  return await personnelDashboardHtml();
}
function bindPersonnel(){
  if(state.focusRequestId){
    const card=qa("[data-request-card]").find(c=>c.dataset.requestCard===state.focusRequestId);
    state.focusRequestId=null;
    if(card)requestAnimationFrame(()=>card.scrollIntoView({block:"start",behavior:"smooth"}));
  }
  bindDepartmentSetupTimeline();
  const root=q("#main");
  bindAvatarFallback(root||document);
  bindPersonnelImport();
  qa("[data-account-revoke]").forEach(btn=>btn.addEventListener("click",async()=>{
    const box=btn.closest("[data-account-box]"),mode=btn.dataset.accountRevoke;
    const who=box.dataset.name+(box.dataset.email?" ("+box.dataset.email+")":"");
    if(!await uiConfirm((mode==="relink"?"ยกเลิกการเชื่อมบัญชีของ ":"ถอนสิทธิ์บัญชีของ ")+who+"?\n\nบัญชีนี้จะเข้าข้อมูลโรงเรียนไม่ได้ทันที "+
      (mode==="relink"?"และคำขอจะกลับไปรออนุมัติใหม่":"และคำขอจะถูกปฏิเสธ")+"\nงานที่บัญชีนี้บันทึกไว้แล้วจะไม่ถูกลบ",{ok:mode==="relink"?"ยกเลิกการเชื่อม":"ถอนสิทธิ์",danger:true}))return;
    setBusy(btn,true,"กำลังดำเนินการ...");
    const res=await supabase.rpc("lao_revoke_personnel_account",{p_personnel_id:box.dataset.accountBox,p_mode:mode});
    if(res.error){setBusy(btn,false);toast(res.error.message,"error");return;}
    const d=res.data||{};
    await Promise.all([loadPersonnelWorkCounts(),loadNotifications()]);
    refreshHeader();
    toast(d.returned_to_pending?"ยกเลิกแล้ว คำขอกลับมารออนุมัติ":mode==="relink"?"ยกเลิกการเชื่อมบัญชีแล้ว ให้ผู้ใช้สมัครผ่านลิงก์เชิญใหม่":"ถอนสิทธิ์แล้ว","success");
    if(d.deleted)location.hash="#/personnel/registry";else await renderRoute();
  }));
  q("[data-join-new-link]")?.addEventListener("click",async e=>{
    const linkBtn=e.currentTarget;
    if(!await uiConfirm("สร้างลิงก์ใหม่? ลิงก์เดิมที่ส่งไปแล้วจะใช้ไม่ได้",{ok:"สร้างลิงก์ใหม่"}))return;
    setBusy(linkBtn,true,"กำลังสร้าง...");
    const res=await supabase.rpc("lao_set_personnel_join_open",{p_school_id:currentSchool().id,p_is_active:true,p_days:Number(q("[data-join-days]")?.value||7),p_new_link:true});
    if(res.error){toast(res.error.message,"error");return;}
    toast("สร้างลิงก์ใหม่แล้ว","success");
    await renderRoute();
  });

  const filter=q("#personnel-filter-form");
  if(filter){
    filter.addEventListener("submit",e=>{
      e.preventDefault();
      const fd=new FormData(filter);
      state.personnelFilters={
        search:String(fd.get("search")||"").trim(),
        personnel_type:String(fd.get("personnel_type")||""),
        status:String(fd.get("status")||"")
      };
      renderRoute();
    });
    qa("select",filter).forEach(select=>select.addEventListener("change",()=>filter.requestSubmit()));
  }
  const reset=q("[data-personnel-reset]");
  if(reset)reset.addEventListener("click",()=>{
    state.personnelFilters={search:"",personnel_type:"",status:"active"};
    renderRoute();
  });

  qa("[data-personnel-row-href]").forEach(row=>{
    const openRow=()=>{
      const href=row.dataset.personnelRowHref;
      if(href)location.hash=href;
    };
    row.addEventListener("click",e=>{
      if(e.target.closest("a,button,input,select,textarea"))return;
      openRow();
    });
    row.addEventListener("keydown",e=>{
      if(e.key==="Enter"||e.key===" "){
        e.preventDefault();
        openRow();
      }
    });
  });

  const intakeToggle=q("[data-personnel-intake-toggle]");
  if(intakeToggle)intakeToggle.addEventListener("click",async()=>{
    const next=intakeToggle.dataset.next==="true";
    if(!next&&!await uiConfirm("ปิดรับสมัครชั่วคราว? ลิงก์เดิมจะยังอยู่และคำขอที่รอตรวจสอบจะไม่ถูกลบ",{ok:"ปิดรับสมัคร"}))return;
    setBusy(intakeToggle,true,next?"กำลังเปิด...":"กำลังปิด...");
    const res=await supabase.rpc("lao_set_personnel_join_open",{p_school_id:currentSchool().id,p_is_active:next,p_days:Number(q("[data-join-days]")?.value||7)});
    setBusy(intakeToggle,false);
    if(res.error){toast(res.error.message,"error");return;}
    await loadPersonnelWorkCounts();
    refreshHeader();
    toast(next?"เปิดรับสมัครแล้ว สามารถคัดลอกลิงก์ส่งให้บุคลากรได้":"ปิดรับสมัครแล้ว คำขอเดิมยังคงอยู่","success");
    renderRoute();
  });

  const copyJoin=q("[data-copy-personnel-link]");
  if(copyJoin)copyJoin.addEventListener("click",async()=>{
    const input=q("[data-personnel-join-link]");
    if(!input)return;
    try{
      await navigator.clipboard.writeText(input.value);
      toast("คัดลอกลิงก์รับสมัครแล้ว","success");
    }catch(_){
      input.select();
      toast("เลือกข้อความลิงก์แล้ว กรุณาคัดลอกด้วยตนเอง","success");
    }
  });

  qa('[data-request-review] select[name="existing_personnel_id"]').forEach(select=>select.addEventListener("change",()=>{
    const option=select.selectedOptions[0],form=select.closest("form");
    if(!select.value)return;
    [["prefix","prefix"],["first_name_th","first"],["last_name_th","last"],["position_title","position"],["academic_standing","standing"]].forEach(([name,key])=>{
      if(option.dataset[key])form.elements[name].value=option.dataset[key];
    });
  }));
  qa("[data-no-autofill]").forEach(input=>["pointerdown","focus"].forEach(type=>input.addEventListener(type,()=>{input.readOnly=false;})));
  qa("[data-request-review]").forEach(reviewForm=>reviewForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(reviewForm),btn=reviewForm.querySelector("button[type=submit]");
    const card=reviewForm.closest("[data-request-card]"),pick=reviewForm.elements.existing_personnel_id;
    const email=(card.querySelector(".personnel-request-head small")?.textContent||"").split(" · ")[0];
    if(!await uiConfirm("ตรวจอีกครั้งก่อนอนุมัติ\n\nอีเมลผู้สมัคร: "+email+"\n"+(fd.get("existing_personnel_id")
      ?"เชื่อมกับ: "+pick.options[pick.selectedIndex].text
      :"ไม่ได้เลือกชื่อจากทะเบียน จะสร้างบุคลากรใหม่: "+fd.get("first_name_th")+" "+fd.get("last_name_th")),{ok:"อนุมัติ"}))return;
    setBusy(btn,true,"กำลังอนุมัติ...");
    const res=await supabase.rpc("lao_review_personnel_join_request",{
      p_request_id:reviewForm.dataset.requestReview,
      p_decision:"approved",
      p_existing_personnel_id:String(fd.get("existing_personnel_id")||"")||null,
      p_prefix:String(fd.get("prefix")||"").trim()||null,
      p_first_name_th:String(fd.get("first_name_th")||"").trim(),
      p_last_name_th:String(fd.get("last_name_th")||"").trim(),
      p_phone:String(fd.get("phone")||"").trim()||null,
      p_personnel_type:String(fd.get("personnel_type")||"other"),
      p_position_title:String(fd.get("position_title")||"").trim()||null,
      p_academic_standing:String(fd.get("academic_standing")||"").trim()||null,
      p_employee_no:String(fd.get("employee_no")||"").trim()||null,
      p_rejection_reason:null
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    await Promise.all([loadPersonnelWorkCounts(),loadNotifications()]);
    refreshHeader();
    toast("อนุมัติและเชื่อมบัญชีเรียบร้อย","success");
    renderRoute();
  }));

  qa("[data-reject-personnel-request]").forEach(btn=>btn.addEventListener("click",async()=>{
    const card=btn.closest("[data-request-card]");
    const reason=String(q("[data-reject-reason]",card)&&q("[data-reject-reason]",card).value||"").trim();
    if(!reason){toast("กรุณาระบุเหตุผลก่อนกดไม่อนุมัติ","error");return;}
    if(!await uiConfirm("ยืนยันไม่อนุมัติคำขอนี้?",{ok:"ไม่อนุมัติ",danger:true}))return;
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_review_personnel_join_request",{
      p_request_id:btn.dataset.rejectPersonnelRequest,
      p_decision:"rejected",
      p_existing_personnel_id:null,
      p_prefix:null,p_first_name_th:null,p_last_name_th:null,p_phone:null,
      p_personnel_type:"other",p_position_title:null,p_academic_standing:null,p_employee_no:null,
      p_rejection_reason:reason
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    await Promise.all([loadPersonnelWorkCounts(),loadNotifications()]);
    refreshHeader();
    toast("บันทึกผลไม่อนุมัติแล้ว","success");
    renderRoute();
  }));

  qa("[data-authority-personnel]").forEach(authorityForm=>{
    const codeSelect=q("[data-authority-code]",authorityForm);
    const edit=q("[data-authority-edit]",authorityForm);
    const review=q("[data-authority-review]",authorityForm);
    const syncAuthority=()=>{
      const code=codeSelect.value;
      if(code==="none"){
        edit.checked=false;review.checked=false;edit.disabled=true;review.disabled=true;
      }else if(code==="personnel_head"){
        edit.checked=true;review.checked=true;edit.disabled=true;review.disabled=true;
      }else{
        edit.disabled=false;review.disabled=false;
        if(authorityForm.dataset.officerInitialized!=="1"){
          if(!edit.checked&&!review.checked)edit.checked=true;
          authorityForm.dataset.officerInitialized="1";
        }
      }
    };
    codeSelect.addEventListener("change",()=>{
      authorityForm.dataset.officerInitialized="0";
      syncAuthority();
    });
    syncAuthority();
    authorityForm.addEventListener("submit",async e=>{
      e.preventDefault();
      const btn=authorityForm.querySelector("button[type=submit]");
      const code=codeSelect.value;
      if(code==="personnel_head"&&!await uiConfirm("ยืนยันมอบหมายเป็นหัวหน้างานบุคลากร? ผู้ใช้นี้จะจัดการทะเบียน เปิด/ปิดรับสมัคร และตรวจคำขอได้",{ok:"มอบหมาย"}))return;
      setBusy(btn,true,"กำลังบันทึก...");
      const res=await supabase.rpc("lao_save_personnel_authority",{
        p_school_id:currentSchool().id,
        p_personnel_id:authorityForm.dataset.authorityPersonnel,
        p_authority_code:code==="none"?null:code,
        p_can_edit_personnel:code==="personnel_head"?true:edit.checked,
        p_can_review_join:code==="personnel_head"?true:review.checked
      });
      setBusy(btn,false);
      if(res.error){toast(res.error.message,"error");return;}
      await Promise.all([loadPersonnelWorkCounts(),loadNotifications()]);
      refreshHeader();
      toast(code==="none"?"ยกเลิกหน้าที่งานบุคลากรแล้ว":"บันทึกผู้รับผิดชอบงานบุคลากรแล้ว","success");
      renderRoute();
    });
  });


  const homeroomYear=q("[data-homeroom-year]");
  if(homeroomYear)homeroomYear.addEventListener("change",()=>{
    state.homeroomAssignmentYearId=homeroomYear.value||null;
    state.homeroomStageFilter="";
    renderRoute();
  });
  qa("[data-homeroom-stage]").forEach(btn=>btn.addEventListener("click",()=>{
    state.homeroomStageFilter=btn.dataset.homeroomStage||"";
    renderRoute();
  }));
  qa("[data-homeroom-add-toggle]").forEach(btn=>btn.addEventListener("click",()=>{
    const classId=btn.dataset.homeroomAddToggle;
    const form=q("#homeroom-add-"+CSS.escape(classId));
    if(!form)return;
    const opening=form.classList.contains("hidden");
    qa(".homeroom-inline-add").forEach(x=>x.classList.add("hidden"));
    qa("[data-homeroom-add-toggle]").forEach(x=>x.setAttribute("aria-expanded","false"));
    if(opening){
      form.classList.remove("hidden");
      btn.setAttribute("aria-expanded","true");
      q('select[name="personnel_id"]',form)?.focus();
    }
  }));
  qa("[data-homeroom-cancel-add]").forEach(btn=>btn.addEventListener("click",()=>{
    const classId=btn.dataset.homeroomCancelAdd;
    q("#homeroom-add-"+CSS.escape(classId))?.classList.add("hidden");
    q('[data-homeroom-add-toggle="'+CSS.escape(classId)+'"]')?.setAttribute("aria-expanded","false");
  }));
  qa("[data-homeroom-form]").forEach(assignForm=>assignForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(assignForm),btn=assignForm.querySelector('button[type="submit"]');
    const school=currentSchool();
    setBusy(btn,true,"กำลังมอบหมาย...");
    const res=await supabase.rpc("lao_save_homeroom_assignment",{
      p_school_id:school.id,
      p_academic_year_id:state.homeroomAssignmentYearId,
      p_class_section_id:assignForm.dataset.class,
      p_personnel_id:String(fd.get("personnel_id")||""),
      p_assignment_role:String(fd.get("assignment_role")||"homeroom"),
      p_is_primary:fd.get("is_primary")==="on",
      p_starts_on:null,p_ends_on:null,p_assignment_id:null,p_is_active:true
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("มอบหมายครูประจำชั้น/ครูที่ปรึกษาแล้ว","success");
    renderRoute();
  }));
  qa("[data-homeroom-remove]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!await uiConfirm("ยืนยันยกเลิกการมอบหมายรายการนี้?",{ok:"ยกเลิกการมอบหมาย",danger:true}))return;
    setBusy(btn,true,"...");
    const res=await supabase.rpc("lao_save_homeroom_assignment",{
      p_school_id:currentSchool().id,
      p_academic_year_id:state.homeroomAssignmentYearId,
      p_class_section_id:btn.dataset.class,
      p_personnel_id:btn.dataset.personnel,
      p_assignment_role:btn.dataset.role||"homeroom",
      p_is_primary:btn.dataset.primary==="true",
      p_starts_on:null,p_ends_on:null,p_assignment_id:btn.dataset.homeroomRemove,p_is_active:false
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("ยกเลิกการมอบหมายแล้ว","success");
    renderRoute();
  }));

  const form=q("#personnel-form");
  if(form){
    const prefixSelect=q("[data-personnel-prefix-select]",form);
    const prefixCustom=q("[data-personnel-prefix-custom]",form);
    const syncPrefix=()=>{
      if(!prefixSelect||!prefixCustom)return;
      const custom=prefixSelect.value==="__custom__";
      prefixCustom.classList.toggle("hidden",!custom);
      prefixCustom.required=custom;
      if(!custom)prefixCustom.value="";
    };
    if(prefixSelect){
      prefixSelect.addEventListener("change",()=>{
        syncPrefix();
        if(prefixSelect.value==="__custom__"&&prefixCustom)prefixCustom.focus();
      });
      syncPrefix();
    }

    form.addEventListener("submit",async e=>{
      e.preventDefault();
      const fd=new FormData(form);
      const btn=form.querySelector("button[type=submit]");
      const prefix=prefixSelect&&prefixSelect.value==="__custom__"?String(fd.get("prefix_custom")||"").trim():String(prefixSelect&&prefixSelect.value||"").trim();
      const sortRaw=String(fd.get("sort_order")||"").trim();
      setBusy(btn,true,"กำลังบันทึก...");
      const res=await supabase.rpc("lao_save_personnel",{
        p_school_id:currentSchool().id,
        p_personnel_id:form.dataset.personnelId||null,
        p_prefix:prefix||null,
        p_first_name_th:String(fd.get("first_name_th")||"").trim(),
        p_last_name_th:String(fd.get("last_name_th")||"").trim(),
        p_personnel_type:String(fd.get("personnel_type")||"other"),
        p_position_title:String(fd.get("position_title")||"").trim()||null,
        p_academic_standing:String(fd.get("academic_standing")||"").trim()||null,
        p_employee_no:String(fd.get("employee_no")||"").trim()||null,
        p_email:String(fd.get("email")||"").trim()||null,
        p_phone:String(fd.get("phone")||"").trim()||null,
        p_employment_status:String(fd.get("employment_status")||"active"),
        p_employment_start_date:String(fd.get("employment_start_date")||"")||null,
        p_employment_end_date:String(fd.get("employment_end_date")||"")||null,
        p_notes:String(fd.get("notes")||"").trim()||null,
        p_sort_order:sortRaw===""?null:Number(sortRaw)
      });
      setBusy(btn,false);
      if(res.error){toast(res.error.message,"error");return;}
      const saved=res.data||{};
      toast("บันทึกข้อมูลบุคลากรแล้ว","success");
      location.hash="#/personnel/"+saved.id;
    });
  }
}



function courseCurriculumStatusLabel(value){
  return ({
    not_started:"ยังไม่เริ่ม",
    draft:"ฉบับร่าง",
    submitted:"รอตรวจ",
    returned:"ส่งกลับแก้ไข",
    approved:"อนุมัติแล้ว",
    cancelled:"ยกเลิก"
  })[value]||value||"ยังไม่เริ่ม";
}
function courseCurriculumStatusClass(value){
  return value==="approved"?"success":value==="submitted"?"warning":value==="returned"?"danger":value==="draft"?"neutral":"neutral";
}
async function loadCourseCurriculumPage(courseId=null,yearIdOverride=undefined){
  const school=currentSchool();
  if(!school)throw new Error("กรุณาเลือกสถานศึกษา");
  const yearId=yearIdOverride!==undefined?yearIdOverride:(state.courseCurriculumYearId||state.academicYearId||null);
  const res=await academicReadWithRetry(()=>supabase.rpc("lao_course_curriculum_page",{
    p_school_id:school.id,
    p_academic_year_id:yearId,
    p_course_id:courseId||null
  }));
  if(res.error)throw res.error;
  state.courseCurriculumData=res.data||{};
  state.courseCurriculumYearId=state.courseCurriculumData.selected_year_id||yearId||null;
  return state.courseCurriculumData;
}
function courseCurriculumYearSelectHtml(data){
  const years=data&&data.years||[];
  if(!years.length)return "";
  return '<label class="course-curriculum-year"><span>ปีการศึกษา</span><select data-course-curriculum-year>'+
    years.map(y=>'<option value="'+esc(y.id)+'" '+(y.id===data.selected_year_id?"selected":"")+'>'+esc(y.year_be)+(y.is_current?" · ปัจจุบัน":"")+'</option>').join("")+
  '</select></label>';
}
function courseCurriculumTermSummary(validation){
  const terms=validation&&validation.terms||[];
  if(!terms.length)return '<span class="course-ready-chip neutral">ยังไม่มีข้อมูลภาคเรียน</span>';
  return terms.map(t=>{
    const ok=Boolean(t.score_ok)&&Boolean(t.hours_ok);
    const hourText=t.target_hours==null
      ?Number(t.unit_hours||0).toLocaleString("th-TH",{maximumFractionDigits:2})+" ชม."
      :Number(t.unit_hours||0).toLocaleString("th-TH",{maximumFractionDigits:2})+"/"+Number(t.target_hours||0).toLocaleString("th-TH",{maximumFractionDigits:2})+" ชม.";
    return '<span class="course-ready-chip '+(ok?"ok":"attention")+'">ภาค '+esc(t.term_no)+' · '+hourText+' · '+Number(t.score_total||0).toLocaleString("th-TH",{maximumFractionDigits:2})+'/100 คะแนน</span>';
  }).join("");
}
function courseCurriculumListHtml(data){
  const school=currentSchool();
  const statusPriority={returned:0,submitted:1,draft:2,not_started:3,approved:4,cancelled:5};
  const rows=(data&&data.courses||[]).filter(row=>row.subject_type!=="activity").sort((a,b)=>
    (statusPriority[a.curriculum_status||"not_started"]??9)-(statusPriority[b.curriculum_status||"not_started"]??9)||
    String(a.subject_name||"").localeCompare(String(b.subject_name||""),"th")
  );
  const counts={not_started:0,draft:0,submitted:0,returned:0,approved:0};
  rows.forEach(row=>{const s=row.curriculum_status||"not_started";counts[s]=(counts[s]||0)+1;});
  const cards=rows.map(row=>{
    const validation=row.validation||{};
    const status=row.curriculum_status||"not_started";
    const classes=(row.classes||[]).filter(Boolean);
    const teachers=(row.teachers||[]).filter(Boolean);
    const action=status==="not_started"?"เริ่มจัดทำ":status==="approved"?"ดูหลักสูตร":status==="submitted"?"เปิดตรวจ/ดู":"ทำต่อ";
    return '<article class="course-curriculum-card '+esc(status)+'">'+
      '<div class="course-curriculum-card-head"><div class="course-curriculum-card-title"><span>📘</span><div><strong>'+esc((row.subject_code?row.subject_code+" · ":"")+row.subject_name)+'</strong><small>'+esc(shortGrade(row.grade_label))+(row.program_code?' · '+esc(row.program_code):'')+(row.learning_area?' · '+esc(row.learning_area):'')+'</small></div></div><span class="pill '+courseCurriculumStatusClass(status)+'">'+esc(courseCurriculumStatusLabel(status))+'</span></div>'+
      '<div class="course-curriculum-meta">'+
        '<span><b>'+Number(validation.outcome_count||0).toLocaleString("th-TH")+'</b><small>ตัวชี้วัด/ผลลัพธ์</small></span>'+
        '<span><b>'+Number(validation.unit_count||0).toLocaleString("th-TH")+'</b><small>หน่วยเรียน</small></span>'+
        '<span><b>'+Number(validation.unit_hours_total||0).toLocaleString("th-TH",{maximumFractionDigits:2})+'</b><small>ชม.ในหน่วย</small></span>'+
        '<span><b>'+Number(validation.assessment_count||0).toLocaleString("th-TH")+'</b><small>รายการประเมิน</small></span>'+
      '</div>'+
      '<div class="course-curriculum-context">'+
        (classes.length?'<span>ห้อง '+classes.map(esc).join(", ")+'</span>':'')+
        (teachers.length?'<span>ครู '+teachers.map(esc).join(", ")+'</span>':'')+
      '</div>'+
      (row.review_note?'<div class="course-curriculum-return">↩ '+esc(row.review_note)+'</div>':'')+
      '<div class="course-curriculum-readiness">'+courseCurriculumTermSummary(validation)+'</div>'+
      '<div class="course-curriculum-card-actions"><a class="primary-btn compact-btn" href="#/academics/my-courses/'+esc(row.course_id)+'">'+esc(action)+' →</a></div>'+
    '</article>';
  }).join("");
  return '<section class="course-curriculum-page">'+
    '<section class="course-curriculum-hero panel"><div><p class="eyebrow">TEACHER COURSE CURRICULUM</p><h2>หลักสูตรรายวิชาที่ฉันสอน</h2><p>'+esc(school&&school.name_th||"")+' · ครูผู้สอนเป็นผู้จัดทำร่วมกันตามรายวิชาที่ได้รับมอบหมาย ฝ่ายวิชาการตรวจและอนุมัติก่อนนำโครงสร้างคะแนนไปใช้</p></div>'+courseCurriculumYearSelectHtml(data)+'</section>'+
    '<section class="course-curriculum-kpis">'+
      '<article><small>รายวิชาที่แสดง</small><strong>'+rows.length.toLocaleString("th-TH")+'</strong></article>'+
      '<article><small>กำลังจัดทำ/ส่งกลับ</small><strong>'+Number((counts.draft||0)+(counts.returned||0)+(counts.not_started||0)).toLocaleString("th-TH")+'</strong></article>'+
      '<article><small>รอตรวจ</small><strong>'+Number(counts.submitted||0).toLocaleString("th-TH")+'</strong></article>'+
      '<article><small>อนุมัติแล้ว</small><strong>'+Number(counts.approved||0).toLocaleString("th-TH")+'</strong></article>'+
    '</section>'+
    (rows.length
      ?'<section class="course-curriculum-grid">'+cards+'</section>'
      :'<section class="panel"><div class="empty-state compact-empty"><div class="empty-icon">📘</div><h3>ยังไม่มีรายวิชาที่ได้รับมอบหมาย</h3><p>รายวิชาจะปรากฏเมื่อภาระงานสอนได้รับการอนุมัติแล้ว ครูไม่ต้องสร้างรายวิชาหรือห้องเรียนซ้ำ</p><a class="secondary-btn" href="#/academics/workload">ดูภาระงานสอน</a></div></section>')+
  '</section>';
}
function courseOutcomeRowHtml(item,index,editable){
  const lock=editable?"":" disabled";
  return '<div class="course-editor-row course-outcome-row" data-course-outcome-row>'+
    '<label><span>ประเภท</span><select data-field="type"'+lock+'>'+
      '<option value="indicator" '+((item&&item.type)==="indicator"?"selected":"")+'>ตัวชี้วัด</option>'+
      '<option value="standard" '+((item&&item.type)==="standard"?"selected":"")+'>มาตรฐาน</option>'+
      '<option value="learning_outcome" '+((item&&item.type)==="learning_outcome"?"selected":"")+'>ผลการเรียนรู้</option>'+
    '</select></label>'+
    '<label><span>รหัส</span><input data-field="code" value="'+esc(item&&item.code||"")+'" placeholder="เช่น ท 1.1 ป.2/1" '+(editable?"":"readonly")+'></label>'+
    '<label class="course-grow"><span>รายละเอียด</span><input data-field="description" value="'+esc(item&&item.description||"")+'" placeholder="ระบุสิ่งที่ผู้เรียนต้องรู้หรือทำได้" '+(editable?"":"readonly")+'></label>'+
    (editable?'<button type="button" class="course-remove-row" data-remove-course-row aria-label="ลบรายการ">×</button>':'')+
  '</div>';
}
function courseOutcomePickerHtml(selected,outcomes,editable){
  const chosen=new Set((selected||[]).map(x=>String(x)));
  const codes=(outcomes||[]).map(o=>String(o&&o.code||"").trim()).filter(Boolean);
  if(!codes.length)return '<small class="course-empty-picks">เพิ่มรหัสตัวชี้วัด/ผลการเรียนรู้ในขั้นที่ 2 ก่อน</small>';
  return codes.map(code=>'<label class="course-outcome-pick"><input type="checkbox" value="'+esc(code)+'" '+(chosen.has(code)?"checked":"")+' '+(editable?"":"disabled")+'><span>'+esc(code)+'</span></label>').join("");
}
function courseUnitRowHtml(item,index,terms,outcomes,editable){
  const lock=editable?"":" disabled";
  const termOptions=(terms||[]).map(t=>'<option value="'+esc(t.term_no)+'" '+(Number(item&&item.term_no||1)===Number(t.term_no)?"selected":"")+'>'+esc(t.name||("ภาคเรียนที่ "+t.term_no))+'</option>').join("");
  return '<article class="course-unit-card" data-course-unit-row>'+
    '<div class="course-unit-head"><strong>หน่วยการเรียนรู้</strong>'+(editable?'<button type="button" class="course-remove-row" data-remove-course-row aria-label="ลบหน่วย">×</button>':'')+'</div>'+
    '<div class="course-unit-fields">'+
      '<label><span>ลำดับ</span><input type="number" min="1" step="1" data-field="unit_no" value="'+esc(item&&item.unit_no||index+1)+'" '+(editable?"":"readonly")+'></label>'+
      '<label><span>ภาคเรียน</span><select data-field="term_no"'+lock+'>'+termOptions+'</select></label>'+
      '<label class="course-grow"><span>ชื่อหน่วย</span><input data-field="title" value="'+esc(item&&item.title||"")+'" placeholder="ชื่อหน่วยการเรียนรู้" '+(editable?"":"readonly")+'></label>'+
      '<label><span>ชั่วโมง</span><input type="number" min="0.5" step="0.5" data-field="hours" value="'+esc(item&&item.hours||"")+'" placeholder="0" '+(editable?"":"readonly")+'></label>'+
    '</div>'+
    '<label class="course-block-field"><span>สาระสำคัญ/แนวคิดของหน่วย</span><textarea rows="2" data-field="key_concept" '+(editable?"":"readonly")+' placeholder="สรุปสาระสำคัญของหน่วย">'+esc(item&&item.key_concept||"")+'</textarea></label>'+
    '<div class="course-unit-outcomes"><span>ตัวชี้วัด/ผลการเรียนรู้ที่หน่วยนี้ครอบคลุม</span><div data-course-outcome-picks>'+courseOutcomePickerHtml(item&&item.outcome_codes||[],outcomes,editable)+'</div></div>'+
  '</article>';
}
function courseOutcomeTypeShort(type){
  return ({standard:"มฐ.",indicator:"ตชว.",learning_outcome:"ผล"})[type]||"ผล";
}
function courseAssessmentOutcomePickerHtml(selected,outcomes,editable){
  const chosen=new Set((selected||[]).map(x=>String(x)));
  const rows=(outcomes||[]).map(o=>({
    code:String(o&&o.code||"").trim(),
    type:String(o&&o.type||""),
    description:String(o&&o.description||"").trim()
  })).filter(o=>o.code);
  if(!rows.length)return '<small class="course-empty-picks">เพิ่มมาตรฐาน/ตัวชี้วัด/ผลการเรียนรู้ในขั้นที่ 2 ก่อน</small>';
  return rows.map(o=>
    '<label class="course-outcome-pick course-assessment-outcome-pick" title="'+esc(o.description)+'">'+
      '<input type="checkbox" value="'+esc(o.code)+'" '+(chosen.has(o.code)?"checked":"")+' '+(editable?"":"disabled")+'>'+
      '<span><b>'+esc(courseOutcomeTypeShort(o.type))+'</b>'+esc(o.code)+'</span>'+
    '</label>'
  ).join("");
}
function courseAssessmentRowHtml(item,index,terms,outcomes,editable){
  const lock=editable?"":" disabled";
  const termOptions=(terms||[]).map(t=>'<option value="'+esc(t.term_no)+'" '+(Number(item&&item.term_no||1)===Number(t.term_no)?"selected":"")+'>'+esc(t.name||("ภาคเรียนที่ "+t.term_no))+'</option>').join("");
  const category=item&&item.category||"coursework";
  const selectedOutcomes=item&&item.outcome_codes||[];
  return '<div class="course-editor-row course-assessment-row" data-course-assessment-row>'+
    '<label><span>ภาคเรียน</span><select data-field="term_no"'+lock+'>'+termOptions+'</select></label>'+
    '<label><span>ประเภท</span><select data-field="category"'+lock+'>'+
      '<option value="coursework" '+(category==="coursework"?"selected":"")+'>ระหว่างเรียน</option>'+
      '<option value="midterm" '+(category==="midterm"?"selected":"")+'>กลางภาค</option>'+
      '<option value="final" '+(category==="final"?"selected":"")+'>ปลายภาค</option>'+
      '<option value="performance" '+(category==="performance"?"selected":"")+'>ภาระงาน/ปฏิบัติ</option>'+
      '<option value="activity" '+(category==="activity"?"selected":"")+'>กิจกรรม</option>'+
      '<option value="other" '+(category==="other"?"selected":"")+'>อื่น ๆ</option>'+
    '</select></label>'+
    '<label class="course-grow"><span>รายการประเมิน</span><input data-field="label" value="'+esc(item&&item.label||"")+'" placeholder="เช่น งานระหว่างเรียน" '+(editable?"":"readonly")+'></label>'+
    '<label><span>คะแนนเต็ม</span><input type="number" min="0.5" max="100" step="0.5" data-field="max_score" value="'+esc(item&&item.max_score||"")+'" '+(editable?"":"readonly")+'></label>'+
    '<label><span>หน่วยที่</span><input type="number" min="1" step="1" data-field="unit_no" value="'+esc(item&&item.unit_no||"")+'" placeholder="ถ้ามี" '+(editable?"":"readonly")+'></label>'+
    '<label><span>วิธีวัด</span><input data-field="method" value="'+esc(item&&item.method||"")+'" placeholder="เช่น แบบทดสอบ" '+(editable?"":"readonly")+'></label>'+
    '<label class="course-grow"><span>หลักฐาน/ชิ้นงาน</span><input data-field="evidence" value="'+esc(item&&item.evidence||"")+'" placeholder="เช่น ใบงาน ชิ้นงาน แบบทดสอบ" '+(editable?"":"readonly")+'></label>'+
    '<input type="hidden" data-field="code" value="'+esc(item&&item.code||("item_"+(index+1)))+'">'+
    (editable?'<button type="button" class="course-remove-row" data-remove-course-row aria-label="ลบรายการ">×</button>':'')+
    '<details class="course-assessment-outcomes" '+(!selectedOutcomes.length?"open":"")+'>'+
      '<summary><span>ตัวชี้วัด/มาตรฐานที่วัด</span><strong data-assessment-outcome-count>'+selectedOutcomes.length.toLocaleString("th-TH")+' รายการ</strong></summary>'+
      '<div class="course-assessment-outcome-body">'+
        (editable?'<button type="button" class="course-use-unit-outcomes" data-use-unit-outcomes>ใช้ตัวชี้วัดจากหน่วยนี้</button>':'')+
        '<div data-assessment-outcome-picks>'+courseAssessmentOutcomePickerHtml(selectedOutcomes,outcomes,editable)+'</div>'+
      '</div>'+
    '</details>'+
  '</div>';
}
function courseCurriculumFlowStrip(cur,validation){
  const hasBasic=Boolean(cur&&String(cur.course_description||"").trim());
  const hasStructure=Number(validation&&validation.outcome_count||0)>0&&Number(validation&&validation.unit_count||0)>0;
  const hasAssessment=Number(validation&&validation.assessment_count||0)>0;
  const done=[hasBasic,hasStructure,hasAssessment,Boolean(validation&&validation.ready)||Boolean(cur&&cur.status==="approved")];
  const labels=["หลักสูตรรายวิชา","โครงสร้างหน่วย","แผนวัดผล","ตรวจและส่ง"];
  return '<nav class="course-flow" aria-label="ขั้นตอนจัดทำหลักสูตรรายวิชา">'+labels.map((label,i)=>
    '<span class="'+(done[i]?"done":(!done.slice(0,i).includes(false)?"current":""))+'"><b>'+(done[i]?"✓":i+1)+'</b><small>'+esc(label)+'</small></span>'
  ).join("")+'</nav>';
}
function courseCurriculumValidationHtml(validation){
  const v=validation||{},issues=v.issues||[];
  const ready=Boolean(v.ready);
  const required=Number(v.required_outcome_count||0),assessed=Number(v.assessed_outcome_count||0);
  return '<section class="course-validation '+(ready?"ready":"attention")+'" data-course-validation>'+
    '<div class="course-validation-head"><span>'+(ready?"✓":"!")+'</span><div><strong>'+(ready?"พร้อมส่งตรวจ":"ยังมีข้อมูลที่ต้องตรวจ")+'</strong><small>'+(ready?"ชั่วโมง หน่วยการเรียน คะแนน และตัวชี้วัดสอดคล้องครบแล้ว":"บันทึกร่างได้ตลอด ระบบจะตรวจอีกครั้งก่อนส่ง")+'</small></div></div>'+
    '<div class="course-validation-terms">'+courseCurriculumTermSummary(v)+(required?'<span class="course-ready-chip '+(assessed===required?"ok":"attention")+'">ตัวชี้วัดที่ประเมิน '+assessed.toLocaleString("th-TH")+'/'+required.toLocaleString("th-TH")+'</span>':'')+'</div>'+
    (issues.length?'<details '+(issues.length<=3?"open":"")+'><summary>รายการที่ต้องแก้ '+issues.length+' จุด</summary><ul>'+issues.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul></details>':'')+
  '</section>';
}
// โครงสร้างรายปีแบบสั้น: หน่วย → ตัวชี้วัด → ชั่วโมง → คะแนน (บันทึกลงโครงสร้างเดียวกับแบบละเอียด)
function courseSimpleFits(cur){
  const units=cur?.units||[],seen=new Set();
  if(new Set(units.map(u=>Number(u.unit_no))).size!==units.length)return false;
  return (cur?.assessment_plan||[]).every(a=>{
    const key=a.term_no+"|"+(a.unit_no||a.category);
    if(seen.has(key))return false;
    seen.add(key);
    return a.unit_no?units.some(u=>Number(u.unit_no)===Number(a.unit_no)&&Number(u.term_no)===Number(a.term_no)):a.category==="final";
  });
}
function courseSimpleRowHtml(unit,score,editable){
  const lock=editable?"":" readonly";
  return '<article class="course-simple-row" data-simple-unit data-unit-no="'+esc(unit.unit_no||"")+'">'+
    '<div><input data-simple="title" value="'+esc(unit.title||"")+'" placeholder="ชื่อหน่วย" aria-label="ชื่อหน่วย"'+lock+'>'+(editable?'<button type="button" class="course-remove-row" data-simple-remove aria-label="ลบหน่วย">×</button>':'')+'</div>'+
    '<textarea data-simple="codes" rows="2" placeholder="ตัวชี้วัด คั่นด้วยจุลภาค เช่น ท 1.1 ป.1/1, ท 1.1 ป.1/2" aria-label="ตัวชี้วัด"'+lock+'>'+esc((unit.outcome_codes||[]).join(", "))+'</textarea>'+
    '<div><label>ชั่วโมง<input data-simple="hours" type="number" inputmode="decimal" min="0" step="0.5" value="'+esc(unit.hours||"")+'"'+lock+'></label>'+
    '<label>คะแนน<input data-simple="score" type="number" inputmode="decimal" min="0" max="100" step="0.5" value="'+esc(score||"")+'"'+lock+'></label></div></article>';
}
function courseSimpleFormHtml(cur,terms,editable){
  const units=cur?.units||[],plan=cur?.assessment_plan||[];
  return (terms.length?terms:[{term_no:1}]).map(t=>{
    const no=Number(t.term_no);
    const rows=units.filter(u=>Number(u.term_no)===no);
    const scoreOf=u=>plan.find(a=>Number(a.term_no)===no&&Number(a.unit_no)===Number(u.unit_no))?.max_score;
    const final=plan.find(a=>Number(a.term_no)===no&&!a.unit_no)?.max_score;
    return '<section class="panel course-simple-term" data-simple-term="'+no+'"><h3>'+esc(t.name||"ภาคเรียนที่ "+no)+'</h3>'+
      '<div data-simple-units>'+(rows.length?rows:editable?[{}]:[]).map(u=>courseSimpleRowHtml(u,u.unit_no?scoreOf(u):"",editable)).join("")+'</div>'+
      (editable?'<button type="button" class="secondary-btn compact-btn" data-simple-add>+ เพิ่มหน่วย</button>':'')+
      '<label class="course-simple-final">คะแนนสอบปลายภาค<input data-simple="final" type="number" inputmode="decimal" min="0" max="100" step="0.5" value="'+esc(final||"")+'"'+(editable?"":" readonly")+'></label>'+
      '<p data-simple-total role="status"></p></section>';
  }).join("");
}
function courseSimplePayload(terms,cur){
  const oldUnits=new Map((cur?.units||[]).map(u=>[Number(u.unit_no),u]));
  const oldOutcomes=new Map((cur?.outcomes||[]).map(o=>[String(o.code).toLowerCase(),o]));
  const units=[],plan=[],outcomes=new Map();
  let next=Math.max(0,...oldUnits.keys(),...terms.flatMap(t=>t.units.map(u=>Number(u.unit_no)||0)))+1;
  terms.forEach(t=>{
    t.units.forEach(row=>{
      const title=String(row.title||"").trim(),hours=String(row.hours||"").trim(),score=String(row.score||"").trim();
      const codes=Array.from(new Set(String(row.codes||"").split(/[,;\n]+/).map(x=>x.trim().replace(/\s+/g," ")).filter(Boolean)));
      if(!title&&!hours&&!score&&!codes.length)return;
      const no=Number(row.unit_no)||next++;
      codes.forEach(code=>{const key=code.toLowerCase();if(!outcomes.has(key))outcomes.set(key,oldOutcomes.get(key)||{type:"indicator",code,description:""});});
      const used=codes.map(code=>outcomes.get(code.toLowerCase()).code);
      units.push({...(oldUnits.get(no)||{}),unit_no:no,term_no:t.term_no,title,hours,outcome_codes:used});
      if(score&&Number(score)!==0)plan.push({code:"u"+no,term_no:t.term_no,category:"coursework",label:title||"หน่วยที่ "+no,max_score:score,method:"",evidence:"",unit_no:String(no),outcome_codes:used});
    });
    const final=String(t.final||"").trim();
    if(final&&Number(final)!==0)plan.push({code:"final_t"+t.term_no,term_no:t.term_no,category:"final",label:"สอบปลายภาค",max_score:final,method:"",evidence:"",unit_no:"",
      // สอบปลายภาควัดตัวชี้วัดของทุกหน่วยในภาคนั้น (ระบบบังคับให้ระบุ)
      outcome_codes:Array.from(new Set(units.filter(u=>u.term_no===t.term_no).flatMap(u=>u.outcome_codes)))});
  });
  return {course_description:cur?.course_description||"",key_concepts:cur?.key_concepts||"",competencies:cur?.competencies||"",
    desirable_characteristics:cur?.desirable_characteristics||"",outcomes:Array.from(outcomes.values()),units,assessment_plan:plan};
}
function courseSimpleCollect(form){
  const terms=qa("[data-simple-term]",form).map(section=>({
    term_no:Number(section.dataset.simpleTerm),
    final:q('[data-simple="final"]',section)?.value,
    units:qa("[data-simple-unit]",section).map(row=>({unit_no:row.dataset.unitNo,
      title:q('[data-simple="title"]',row).value,codes:q('[data-simple="codes"]',row).value,
      hours:q('[data-simple="hours"]',row).value,score:q('[data-simple="score"]',row).value}))
  }));
  return courseSimplePayload(terms,state.courseCurriculumData?.detail?.curriculum);
}
function courseSimpleTotals(form){
  const annual=Number(state.courseCurriculumData?.detail?.course?.annual_hours||0);
  const sum=(root,selector)=>qa(selector,root).reduce((total,x)=>total+(Number(x.value)||0),0);
  const all=sum(form,'[data-simple="hours"]');
  qa("[data-simple-term]",form).forEach(section=>{
    const score=sum(section,'[data-simple="score"],[data-simple="final"]');
    const box=q("[data-simple-total]",section);
    box.textContent="คะแนนภาคนี้ "+score+"/100 · ชั่วโมงภาคนี้ "+sum(section,'[data-simple="hours"]')+(annual?" · ทั้งปี "+all+"/"+annual:"");
    box.className=Math.abs(score-100)<0.01&&(!annual||Math.abs(all-annual)<0.01)?"att-done":"att-bad";
  });
}
function bindCourseSimple(form){
  q("[data-course-mode]")?.addEventListener("click",async e=>{
    if(form.dataset.unsaved&&!confirm("ข้อมูลที่ยังไม่บันทึกจะหาย เปลี่ยนแบบกรอกต่อหรือไม่"))return;
    state.courseDetailFull=e.currentTarget.dataset.courseMode==="full";
    await renderRoute();
  });
  form.addEventListener("input",()=>{form.dataset.unsaved="1";if(form.dataset.simple)courseSimpleTotals(form);});
  if(!form.dataset.simple)return;
  form.addEventListener("click",e=>{
    const add=e.target.closest("[data-simple-add]"),remove=e.target.closest("[data-simple-remove]");
    if(add)q("[data-simple-units]",add.closest("[data-simple-term]")).insertAdjacentHTML("beforeend",courseSimpleRowHtml({},"",true));
    else if(remove){remove.closest("[data-simple-unit]").remove();form.dataset.unsaved="1";}
    else return;
    courseSimpleTotals(form);
  });
  courseSimpleTotals(form);
}
function courseCurriculumDetailHtml(data){
  const d=data&&data.detail;
  if(!d)return '<section class="panel"><div class="notice danger">ไม่พบข้อมูลรายวิชา</div></section>';
  const course=d.course||{},cur=d.curriculum||null,validation=d.validation||{},terms=d.terms||[],assignments=d.assignments||[];
  if(course.subject_type==="activity"){
    return '<section class="panel"><div class="empty-state compact-empty"><div class="empty-icon">🎯</div><h3>กิจกรรมพัฒนาผู้เรียนไม่ต้องจัดทำหลักสูตรรายวิชาในเมนูนี้</h3><p>ระบบคงการประเมินกิจกรรมแบบ ผ/มผ ไว้ในงานวัดผลตามเดิม เพื่อไม่เพิ่มงานซ้ำให้ครู</p><a class="primary-btn" href="#/assessment">ไปวัดผลกิจกรรม →</a></div></section>';
  }
  const editable=Boolean(d.can_edit),reviewable=Boolean(d.can_review),status=cur&&cur.status||"not_started";
  const outcomes=cur&&cur.outcomes||[],units=cur&&cur.units||[],plan=cur&&cur.assessment_plan||[];
  const defaultOutcomes=outcomes.length?outcomes:[{type:"indicator",code:"",description:""}];
  const defaultUnits=units.length?units:[{unit_no:1,term_no:terms[0]&&terms[0].term_no||1,title:"",hours:"",key_concept:"",outcome_codes:[]}];
  const planTerms=terms.length?terms:[{term_no:1}];
  const defaultPlan=plan.length?plan:planTerms.flatMap(t=>course.subject_type==="activity"
    ?[{code:"activity_t"+t.term_no,term_no:t.term_no,category:"activity",label:"ผลการประเมินกิจกรรม",max_score:100,method:"การเข้าร่วม/ปฏิบัติกิจกรรม",evidence:"หลักฐานการเข้าร่วมกิจกรรม",unit_no:""}]
    :[
      {code:"coursework_t"+t.term_no,term_no:t.term_no,category:"coursework",label:"ระหว่างเรียน",max_score:70,method:"",evidence:"",unit_no:"",outcome_codes:[]},
      {code:"final_t"+t.term_no,term_no:t.term_no,category:"final",label:"ปลายภาค",max_score:30,method:"",evidence:"",unit_no:"",outcome_codes:[]}
    ]);
  const assignmentText=assignments.length
    ?Array.from(new Set(assignments.map(a=>a.personnel_name+" · "+a.class_short+" · ภาค "+a.term_no))).join(" | ")
    :"ยังไม่พบห้องเรียนที่อนุมัติ";
  const firstIncomplete=!String(cur&&cur.course_description||"").trim()?"basic":!outcomes.length?"outcomes":!units.length?"units":!plan.length?"assessment":"review";
  const lockNote=status==="submitted"
    ?'<div class="notice warning"><strong>ส่งตรวจแล้ว</strong><br>เอกสารถูกล็อกชั่วคราวจนกว่าฝ่ายวิชาการจะอนุมัติหรือส่งกลับ</div>'
    :status==="approved"
      ?'<div class="notice success"><strong>อนุมัติแล้ว</strong><br>โครงสร้างคะแนนรุ่น '+Number(cur&&cur.revision_no||1).toLocaleString("th-TH")+' พร้อมส่งต่อไปยังการวัดผลรายวิชา</div>'
      :status==="returned"
        ?'<div class="notice danger"><strong>ส่งกลับให้แก้ไข</strong><br>'+esc(cur&&cur.review_note||"กรุณาตรวจรายการที่ฝ่ายวิชาการแจ้ง")+'</div>'
        :"";
  const fits=courseSimpleFits(cur),simple=fits&&!state.courseDetailFull;
  const modeButton=fits?'<button type="button" class="secondary-btn compact-btn" data-course-mode="'+(simple?"full":"simple")+'">'+(simple?"กรอกแบบละเอียด":"กรอกแบบตารางสั้น")+'</button>':'';
  const actions=editable?'<div class="course-sticky-actions"><span>ครูผู้สอนเป็นผู้จัดทำ · ระบบเก็บฉบับและผู้แก้ไข</span><div><button type="button" class="secondary-btn" data-course-save="draft">บันทึกร่าง</button><button type="button" class="primary-btn" data-course-save="submit">ส่งฝ่ายวิชาการตรวจ</button></div></div>':'';
  const formOpen='<form id="course-curriculum-form" data-course-id="'+esc(course.course_id)+'" data-curriculum-id="'+esc(cur&&cur.id||"")+'" data-updated-at="'+esc(cur&&cur.updated_at||"")+'" data-editable="'+String(editable)+'"'+(simple?' data-simple="1"':'')+'>';
  const reviewHtml=reviewable?'<section class="panel course-review-actions"><div><strong>รายการนี้รอการตรวจสอบ</strong><p>ตรวจความสอดคล้องของหลักสูตร หน่วย เวลาเรียน และโครงสร้างคะแนนก่อนอนุมัติ</p></div><div><button type="button" class="secondary-btn danger-text" data-course-review="returned">ส่งกลับแก้ไข</button><button type="button" class="primary-btn" data-course-review="approved">อนุมัติหลักสูตรรายวิชา</button></div></section>':'';
  if(simple)return '<section class="course-curriculum-page course-curriculum-detail">'+
    '<section class="course-detail-head panel"><div><h2>'+esc((course.subject_code?course.subject_code+" · ":"")+course.subject_name)+'</h2><p>'+esc(shortGrade(course.grade_label))+(course.program_code?' · '+esc(course.program_code):'')+' · '+Number(course.annual_hours||0)+' ชม./ปี · ใช้ร่วมกันทุกห้องของรายวิชานี้</p><span class="pill '+courseCurriculumStatusClass(status)+'">'+esc(courseCurriculumStatusLabel(status))+'</span></div>'+modeButton+'</section>'+
    lockNote+formOpen+courseSimpleFormHtml(cur,terms,editable)+(cur?courseCurriculumValidationHtml(validation):'')+actions+'</form>'+reviewHtml+'</section>';
  return '<section class="course-curriculum-page course-curriculum-detail">'+modeButton+
    '<section class="course-detail-head panel"><div><p class="eyebrow">COURSE CURRICULUM</p><h2>'+esc((course.subject_code?course.subject_code+" · ":"")+course.subject_name)+'</h2><p>'+esc(shortGrade(course.grade_label))+(course.program_code?' · '+esc(course.program_code):'')+' · '+Number(course.annual_hours||0).toLocaleString("th-TH",{maximumFractionDigits:2})+' ชม./ปี'+(course.credits!=null?' · '+Number(course.credits).toLocaleString("th-TH",{maximumFractionDigits:2})+' หน่วยกิต':'')+'</p><small>'+esc(assignmentText)+'</small></div><div class="course-detail-status"><span class="pill '+courseCurriculumStatusClass(status)+'">'+esc(courseCurriculumStatusLabel(status))+'</span>'+(cur?'<small>ฉบับที่ '+Number(cur.revision_no||1).toLocaleString("th-TH")+'</small>':'')+'</div></section>'+
    courseCurriculumFlowStrip(cur,validation)+lockNote+
    formOpen+
      '<details class="panel course-section" '+(firstIncomplete==="basic"?"open":"")+'><summary><div><b>1</b><span><strong>หลักสูตรรายวิชา</strong><small>คำอธิบาย สาระสำคัญ สมรรถนะ และคุณลักษณะ</small></span></div><em>เปิด/ปิด</em></summary><div class="course-section-body">'+
        '<label class="course-block-field"><span>คำอธิบายรายวิชา <i>*</i></span><textarea name="course_description" rows="5" '+(editable?"":"readonly")+' placeholder="เขียนคำอธิบายรายวิชาตามหลักสูตรของสถานศึกษา">'+esc(cur&&cur.course_description||"")+'</textarea></label>'+
        '<div class="course-two-col"><label class="course-block-field"><span>สาระสำคัญ / แนวคิดหลัก</span><textarea name="key_concepts" rows="3" '+(editable?"":"readonly")+'>'+esc(cur&&cur.key_concepts||"")+'</textarea></label><label class="course-block-field"><span>สมรรถนะที่เน้น</span><textarea name="competencies" rows="3" '+(editable?"":"readonly")+'>'+esc(cur&&cur.competencies||"")+'</textarea></label></div>'+
        '<label class="course-block-field"><span>คุณลักษณะอันพึงประสงค์ที่เกี่ยวข้อง</span><textarea name="desirable_characteristics" rows="3" '+(editable?"":"readonly")+'>'+esc(cur&&cur.desirable_characteristics||"")+'</textarea></label>'+
      '</div></details>'+
      '<details class="panel course-section" '+(firstIncomplete==="outcomes"?"open":"")+'><summary><div><b>2</b><span><strong>มาตรฐาน / ตัวชี้วัด / ผลการเรียนรู้</strong><small>กำหนดสิ่งที่ผู้เรียนต้องบรรลุ แล้วนำไปผูกกับหน่วยเรียน</small></span></div><em>เปิด/ปิด</em></summary><div class="course-section-body"><div class="course-editor-list" data-course-outcomes>'+defaultOutcomes.map((o,i)=>courseOutcomeRowHtml(o,i,editable)).join("")+'</div>'+(editable?'<button type="button" class="secondary-btn compact-btn" data-course-add-outcome>+ เพิ่มตัวชี้วัด/ผลการเรียนรู้</button>':'')+'</div></details>'+
      '<details class="panel course-section" '+(firstIncomplete==="units"?"open":"")+'><summary><div><b>3</b><span><strong>โครงสร้างรายวิชา / หน่วยการเรียนรู้</strong><small>เวลาเรียนรวมต้องสอดคล้องกับชั่วโมงรายวิชา</small></span></div><em>เปิด/ปิด</em></summary><div class="course-section-body"><div class="course-unit-list" data-course-units>'+defaultUnits.map((u,i)=>courseUnitRowHtml(u,i,terms,defaultOutcomes,editable)).join("")+'</div>'+(editable?'<button type="button" class="secondary-btn compact-btn" data-course-add-unit>+ เพิ่มหน่วยการเรียนรู้</button>':'')+'</div></details>'+
      '<details class="panel course-section" '+(firstIncomplete==="assessment"?"open":"")+'><summary><div><b>4</b><span><strong>แผนการวัดและโครงสร้างคะแนน</strong><small>คะแนนทุกส่วนต้องระบุตัวชี้วัด/มาตรฐานที่วัด และแต่ละภาคเรียนรวม 100 คะแนน</small></span></div><em>เปิด/ปิด</em></summary><div class="course-section-body"><div class="course-editor-list" data-course-assessments>'+defaultPlan.map((a,i)=>courseAssessmentRowHtml(a,i,terms,defaultOutcomes,editable)).join("")+'</div>'+(editable?'<button type="button" class="secondary-btn compact-btn" data-course-add-assessment>+ เพิ่มรายการประเมิน</button>':'')+'<div class="course-live-totals" data-course-live-totals></div></div></details>'+
      '<details class="panel course-section course-review-section" '+(firstIncomplete==="review"?"open":"")+'><summary><div><b>5</b><span><strong>ตรวจความพร้อมและส่ง</strong><small>ระบบตรวจชั่วโมง ตัวชี้วัด และคะแนนก่อนส่งฝ่ายวิชาการ</small></span></div><em>เปิด/ปิด</em></summary><div class="course-section-body">'+courseCurriculumValidationHtml(validation)+
        (editable?'<div class="course-submit-help"><span>💡</span><p><strong>บันทึกร่างได้แม้ยังไม่ครบ</strong><br>เมื่อข้อมูลครบและคะแนนแต่ละภาครวม 100 จึงกด “ส่งตรวจ”</p></div>':'')+
      '</div></details>'+
      actions+
    '</form>'+
    reviewHtml+
    (status==="approved"?'<section class="course-next-step panel"><div><span>✓</span><div><strong>พร้อมเข้าสู่งานวัดผล</strong><p>เมื่อครูเปิดสมุดวัดผล ระบบจะสร้างหัวข้อคะแนนจากโครงสร้างที่อนุมัตินี้โดยอัตโนมัติ</p></div></div><a class="primary-btn" href="#/assessment">ไปการวัดผลรายวิชา →</a></section>':'')+
  '</section>';
}
function courseCurriculumReadOutcomeRows(root){
  return qa("[data-course-outcome-row]",root).map(row=>({
    type:q('[data-field="type"]',row)?.value||"indicator",
    code:String(q('[data-field="code"]',row)?.value||"").trim(),
    description:String(q('[data-field="description"]',row)?.value||"").trim()
  })).filter(x=>x.code||x.description);
}
function courseCurriculumRefreshAssessmentOutcomeCounts(root=document){
  qa("[data-course-assessment-row]",root).forEach(row=>{
    const count=qa('[data-assessment-outcome-picks] input[type="checkbox"]:checked',row).length;
    const label=q("[data-assessment-outcome-count]",row);
    if(label)label.textContent=count.toLocaleString("th-TH")+" รายการ";
  });
}
function courseCurriculumRefreshOutcomePicks(){
  const form=q("#course-curriculum-form");if(!form)return;
  const editable=form.dataset.editable==="true";
  const outcomes=courseCurriculumReadOutcomeRows(form);
  qa("[data-course-unit-row]",form).forEach(row=>{
    const box=q("[data-course-outcome-picks]",row);if(!box)return;
    const selected=qa('input[type="checkbox"]:checked',box).map(x=>x.value);
    box.innerHTML=courseOutcomePickerHtml(selected,outcomes,editable);
  });
  qa("[data-course-assessment-row]",form).forEach(row=>{
    const box=q("[data-assessment-outcome-picks]",row);if(!box)return;
    const selected=qa('input[type="checkbox"]:checked',box).map(x=>x.value);
    box.innerHTML=courseAssessmentOutcomePickerHtml(selected,outcomes,editable);
  });
  courseCurriculumRefreshAssessmentOutcomeCounts(form);
}
function courseCurriculumCollectPayload(form){
  const fd=new FormData(form);
  const outcomes=courseCurriculumReadOutcomeRows(form);
  const units=qa("[data-course-unit-row]",form).map(row=>({
    unit_no:Number(q('[data-field="unit_no"]',row)?.value||0),
    term_no:Number(q('[data-field="term_no"]',row)?.value||0),
    title:String(q('[data-field="title"]',row)?.value||"").trim(),
    hours:String(q('[data-field="hours"]',row)?.value||"").trim(),
    key_concept:String(q('[data-field="key_concept"]',row)?.value||"").trim(),
    outcome_codes:qa('[data-course-outcome-picks] input[type="checkbox"]:checked',row).map(x=>x.value)
  })).filter(x=>x.title||x.hours||x.outcome_codes.length);
  const assessment_plan=qa("[data-course-assessment-row]",form).map((row,index)=>({
    code:String(q('[data-field="code"]',row)?.value||("item_"+(index+1))).trim(),
    term_no:Number(q('[data-field="term_no"]',row)?.value||0),
    category:String(q('[data-field="category"]',row)?.value||"coursework"),
    label:String(q('[data-field="label"]',row)?.value||"").trim(),
    max_score:String(q('[data-field="max_score"]',row)?.value||"").trim(),
    method:String(q('[data-field="method"]',row)?.value||"").trim(),
    evidence:String(q('[data-field="evidence"]',row)?.value||"").trim(),
    unit_no:String(q('[data-field="unit_no"]',row)?.value||"").trim(),
    outcome_codes:qa('[data-assessment-outcome-picks] input[type="checkbox"]:checked',row).map(x=>x.value)
  })).filter(x=>x.label||x.max_score);
  return {
    course_description:String(fd.get("course_description")||"").trim(),
    key_concepts:String(fd.get("key_concepts")||"").trim(),
    competencies:String(fd.get("competencies")||"").trim(),
    desirable_characteristics:String(fd.get("desirable_characteristics")||"").trim(),
    outcomes,units,assessment_plan
  };
}
function courseCurriculumRefreshLiveTotals(){
  const form=q("#course-curriculum-form"),box=q("[data-course-live-totals]");if(!form||!box)return;
  const data=state.courseCurriculumData&&state.courseCurriculumData.detail||{};
  const terms=data.terms||[];
  const units=qa("[data-course-unit-row]",form);
  const assessments=qa("[data-course-assessment-row]",form);
  box.innerHTML=terms.map(t=>{
    const termNo=Number(t.term_no);
    const hours=units.filter(r=>Number(q('[data-field="term_no"]',r)?.value||0)===termNo)
      .reduce((sum,r)=>sum+(Number(q('[data-field="hours"]',r)?.value)||0),0);
    const score=assessments.filter(r=>Number(q('[data-field="term_no"]',r)?.value||0)===termNo)
      .reduce((sum,r)=>sum+(Number(q('[data-field="max_score"]',r)?.value)||0),0);
    const target=t.target_hours;
    const scoreOk=Math.abs(score-100)<0.01;
    const hourOk=target==null||Number(target)<=0||Math.abs(hours-Number(target))<0.01;
    return '<div class="'+(scoreOk&&hourOk?"ok":"attention")+'"><strong>ภาคเรียนที่ '+esc(termNo)+'</strong><span>เวลา '+hours.toLocaleString("th-TH",{maximumFractionDigits:2})+(target!=null?'/'+Number(target).toLocaleString("th-TH",{maximumFractionDigits:2}):'')+' ชม.</span><span>คะแนน '+score.toLocaleString("th-TH",{maximumFractionDigits:2})+'/100</span></div>';
  }).join("");
}
function bindCourseCurriculumControls(){
  const year=q("[data-course-curriculum-year]");
  if(year)year.addEventListener("change",()=>{
    state.courseCurriculumYearId=year.value||null;
    state.courseCurriculumData=null;
    location.hash="#/academics/my-courses";
    renderRoute();
  });
  const form=q("#course-curriculum-form");
  if(!form)return;
  bindCourseSimple(form);
  const detail=state.courseCurriculumData&&state.courseCurriculumData.detail||{};
  const terms=detail.terms||[];
  const editable=form.dataset.editable==="true";
  const outcomeContainer=q("[data-course-outcomes]",form);
  const unitContainer=q("[data-course-units]",form);
  const assessmentContainer=q("[data-course-assessments]",form);
  q("[data-course-add-outcome]",form)?.addEventListener("click",()=>{
    outcomeContainer.insertAdjacentHTML("beforeend",courseOutcomeRowHtml({type:"indicator",code:"",description:""},qa("[data-course-outcome-row]",form).length,true));
  });
  q("[data-course-add-unit]",form)?.addEventListener("click",()=>{
    const outcomes=courseCurriculumReadOutcomeRows(form);
    unitContainer.insertAdjacentHTML("beforeend",courseUnitRowHtml({unit_no:qa("[data-course-unit-row]",form).length+1,term_no:terms[0]&&terms[0].term_no||1,title:"",hours:"",key_concept:"",outcome_codes:[]},qa("[data-course-unit-row]",form).length,terms,outcomes,true));
    courseCurriculumRefreshLiveTotals();
  });
  q("[data-course-add-assessment]",form)?.addEventListener("click",()=>{
    const outcomes=courseCurriculumReadOutcomeRows(form);
    assessmentContainer.insertAdjacentHTML("beforeend",courseAssessmentRowHtml({code:"item_"+(qa("[data-course-assessment-row]",form).length+1),term_no:terms[0]&&terms[0].term_no||1,category:"coursework",label:"",max_score:"",method:"",evidence:"",unit_no:"",outcome_codes:[]},qa("[data-course-assessment-row]",form).length,terms,outcomes,true));
    courseCurriculumRefreshLiveTotals();
    courseCurriculumRefreshAssessmentOutcomeCounts(form);
  });
  form.addEventListener("click",event=>{
    const unitOutcomeBtn=event.target.closest("[data-use-unit-outcomes]");
    if(unitOutcomeBtn){
      const assessmentRow=unitOutcomeBtn.closest("[data-course-assessment-row]");
      const unitNo=Number(q('[data-field="unit_no"]',assessmentRow)?.value||0);
      if(!unitNo){toast("กรุณาระบุหน่วยที่ก่อน","error");return;}
      const unitRow=qa("[data-course-unit-row]",form).find(row=>Number(q('[data-field="unit_no"]',row)?.value||0)===unitNo);
      if(!unitRow){toast("ไม่พบหน่วยการเรียนรู้หมายเลข "+unitNo,"error");return;}
      const unitCodes=new Set(qa('[data-course-outcome-picks] input[type="checkbox"]:checked',unitRow).map(x=>x.value));
      if(!unitCodes.size){toast("หน่วยนี้ยังไม่ได้ระบุตัวชี้วัด/ผลการเรียนรู้","error");return;}
      qa('[data-assessment-outcome-picks] input[type="checkbox"]',assessmentRow).forEach(input=>{input.checked=unitCodes.has(input.value);});
      courseCurriculumRefreshAssessmentOutcomeCounts(form);
      return;
    }
    const btn=event.target.closest("[data-remove-course-row]");
    if(!btn)return;
    const row=btn.closest("[data-course-outcome-row],[data-course-unit-row],[data-course-assessment-row]");
    if(!row)return;
    row.remove();
    courseCurriculumRefreshOutcomePicks();
    courseCurriculumRefreshLiveTotals();
  });
  form.addEventListener("input",event=>{
    if(event.target.matches('[data-course-outcome-row] [data-field="code"]'))courseCurriculumRefreshOutcomePicks();
    if(event.target.closest("[data-course-unit-row],[data-course-assessment-row]"))courseCurriculumRefreshLiveTotals();
  });
  form.addEventListener("change",event=>{
    if(event.target.closest("[data-course-unit-row],[data-course-assessment-row]"))courseCurriculumRefreshLiveTotals();
    if(event.target.matches('[data-assessment-outcome-picks] input[type="checkbox"]'))courseCurriculumRefreshAssessmentOutcomeCounts(form);
  });
  qa("[data-course-save]",form).forEach(btn=>btn.addEventListener("click",async()=>{
    const action=btn.dataset.courseSave;
    if(action==="submit"&&!confirm("ยืนยันส่งหลักสูตรรายวิชาให้ฝ่ายวิชาการตรวจสอบ? หลังส่งแล้วเอกสารจะถูกล็อกจนกว่าจะอนุมัติหรือส่งกลับ"))return;
    const school=currentSchool();if(!school)return;
    setBusy(btn,true,action==="submit"?"กำลังตรวจและส่ง...":"กำลังบันทึก...");
    const res=await supabase.rpc("lao_save_course_curriculum",{
      p_school_id:school.id,
      p_course_id:form.dataset.courseId,
      p_payload:form.dataset.simple?courseSimpleCollect(form):courseCurriculumCollectPayload(form),
      p_action:action,
      p_expected_updated_at:form.dataset.updatedAt||null
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast(action==="submit"?"ส่งหลักสูตรรายวิชาให้ฝ่ายวิชาการแล้ว":"บันทึกร่างแล้ว","success");
    state.courseCurriculumData=null;
    renderRoute();
  }));
  courseCurriculumRefreshLiveTotals();
  if(editable)courseCurriculumRefreshOutcomePicks();

  qa("[data-course-review]").forEach(btn=>btn.addEventListener("click",async()=>{
    const decision=btn.dataset.courseReview;
    let note=null;
    if(decision==="returned"){
      note=prompt("ระบุสิ่งที่ครูต้องแก้ไข")||"";
      if(!note.trim())return;
    }else if(!confirm("ยืนยันอนุมัติหลักสูตรรายวิชาและโครงสร้างคะแนนนี้? เมื่ออนุมัติแล้วครูจะนำไปเปิดสมุดวัดผลได้"))return;
    setBusy(btn,true,decision==="approved"?"กำลังอนุมัติ...":"กำลังส่งกลับ...");
    const res=await supabase.rpc("lao_review_course_curriculum",{
      p_curriculum_id:form.dataset.curriculumId,
      p_decision:decision,
      p_review_note:note
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast(decision==="approved"?"อนุมัติหลักสูตรรายวิชาแล้ว":"ส่งกลับให้ครูแก้ไขแล้ว","success");
    state.courseCurriculumData=null;
    renderRoute();
  }));
}
async function courseCurriculumHtml(courseId=null){
  const data=await loadCourseCurriculumPage(courseId);
  return courseId?courseCurriculumDetailHtml(data):courseCurriculumListHtml(data);
}

function academicRouteState(){
  const hash=location.hash||"#/academics";
  const courseCurriculum=hash.match(/^#\/academics\/my-courses\/([0-9a-f-]{36})\/?$/i);
  if(courseCurriculum)return {mode:"course-curriculum",courseId:courseCurriculum[1]};
  if(/^#\/academics\/my-courses\/?$/i.test(hash))return {mode:"my-courses",courseId:null};
  if(/^#\/academics\/periods\/?$/i.test(hash))return {mode:"periods"};
  if(/^#\/academics\/programs\/?$/i.test(hash))return {mode:"programs"};
  if(/^#\/academics\/time-frames\/?$/i.test(hash))return {mode:"time-frames"};
  if(/^#\/academics\/classes\/?$/i.test(hash))return {mode:"classes"};
  if(/^#\/academics\/subjects\/?$/i.test(hash))return {mode:"subjects"};
  if(/^#\/academics\/curriculum\/?$/i.test(hash))return {mode:"subjects",legacy_curriculum:true};
  if(/^#\/academics\/workload\/?$/i.test(hash))return {mode:"workload"};
  if(/^#\/academics\/timetable\/?$/i.test(hash))return {mode:"timetable"};
  return {mode:"dashboard"};
}
function academicGradeCode(label){
  const v=String(label||"").trim();
  let m=v.match(/^อนุบาล\s*(\d+)$/);if(m)return "K"+m[1];
  m=v.match(/^ประถมศึกษาปีที่\s*(\d+)$/);if(m)return "P"+m[1];
  m=v.match(/^มัธยมศึกษาปีที่\s*(\d+)$/);if(m)return "M"+m[1];
  return "";
}
function academicGradeOrder(label){
  const code=academicGradeCode(label);
  const m=code.match(/^([KPM])(\d+)$/);
  if(!m)return 900;
  const base=m[1]==="K"?0:m[1]==="P"?30:90;
  return base+Number(m[2])*10;
}
const academicPresetGradeCodes=["P1","P2","P3","P4","P5","P6","M1","M2","M3","M4","M5","M6"];
function academicSubjectTypeLabel(value){
  return ({basic:"รายวิชาพื้นฐาน",additional:"รายวิชาเพิ่มเติม",activity:"กิจกรรมพัฒนาผู้เรียน",other:"อื่น ๆ"})[value]||value||"-";
}
function academicSubjectTypeOptions(selected){
  return [["basic","รายวิชาพื้นฐาน"],["additional","รายวิชาเพิ่มเติม"],["activity","กิจกรรมพัฒนาผู้เรียน"],["other","อื่น ๆ"]]
    .map(([v,l])=>'<option value="'+v+'" '+(selected===v?"selected":"")+'>'+l+'</option>').join("");
}
function academicSubjectSubtypeOptions(type,selected=""){
  const options={
    additional:[
      ["elective_free","เลือกเสรี"],["career","อาชีพ"],["language","ภาษา"],
      ["program_specific","เฉพาะโปรแกรม"],["local","ท้องถิ่น"],
      ["special_focus","จุดเน้นพิเศษ"],["other_additional","เพิ่มเติมอื่น ๆ"]
    ],
    activity:[
      ["guidance","แนะแนว"],["student_activity","กิจกรรมนักเรียน"],
      ["scout","ลูกเสือ"],["guide","เนตรนารี"],["red_cross_youth","ยุวกาชาด"],
      ["club","ชุมนุม"],["social_public_benefit","กิจกรรมเพื่อสังคมและสาธารณประโยชน์"],
      ["school_additional_activity","กิจกรรมเพิ่มเติมของสถานศึกษา"],
      ["other_activity","กิจกรรมอื่น ๆ"]
    ]
  };
  return '<option value="">ไม่ระบุ</option>'+((options[type]||[]).map(([v,l])=>'<option value="'+v+'" '+(selected===v?"selected":"")+'>'+l+'</option>').join(""));
}
function academicSubjectSubtypeLabel(value){
  return ({
    elective_free:"เลือกเสรี",career:"อาชีพ",language:"ภาษา",
    program_specific:"เฉพาะโปรแกรม",local:"ท้องถิ่น",
    special_focus:"จุดเน้นพิเศษ",other_additional:"เพิ่มเติมอื่น ๆ",
    guidance:"แนะแนว",student_activity:"กิจกรรมนักเรียน",
    scout:"ลูกเสือ",guide:"เนตรนารี",red_cross_youth:"ยุวกาชาด",
    club:"ชุมนุม",social_public_benefit:"กิจกรรมเพื่อสังคมและสาธารณประโยชน์",
    school_additional_activity:"กิจกรรมเพิ่มเติมของสถานศึกษา",
    other_activity:"กิจกรรมอื่น ๆ"
  })[value]||"";
}
function academicNumberText(value){
  if(value==null||value==="")return "";
  return Number(value).toLocaleString("th-TH",{maximumFractionDigits:2});
}
function academicTimeTemplateDiffers(info){
  const a=info&&info.standard_current,b=info&&info.standard_snapshot;
  if(!a||!b)return false;
  return ["period_scope","annual_hours","term_hours","weekly_periods","credits","basis_weeks","time_mode","is_flexible","term_no","standard_kind","band_requirement_code","band_requirement_hours","band_requirement_scope","note"]
    .some(k=>String(a[k]??"")!==String(b[k]??""));
}
function academicStandardTimeSummary(t){
  if(!t)return "";
  if(t.band_requirement_hours!=null){
    return "กรอบรวม "+academicNumberText(t.band_requirement_hours)+" ชม./"+(t.band_requirement_scope||"ช่วงชั้น")+" · โรงเรียนกำหนดการกระจาย";
  }
  const parts=[];
  if(t.period_scope==="term"){
    if(t.term_hours!=null)parts.push(academicNumberText(t.term_hours)+" ชม./ภาค");
    if(t.credits!=null)parts.push(academicNumberText(t.credits)+" นก.");
  }else if(t.annual_hours!=null){
    parts.push(academicNumberText(t.annual_hours)+" ชม./ปี");
  }
  if(t.time_mode==="integrated")parts.push("บูรณาการ · ไม่นับ ชม.ลงตาราง");
  else if(t.weekly_periods!=null)parts.push(academicNumberText(t.weekly_periods)+" คาบ/สัปดาห์");
  return parts.join(" · ");
}
function academicCurriculumTimeFrameworkHtml(group,gradeLabel){
  if(!group||!group.time_framework)return "";
  const f=group.time_framework;
  const n=v=>Number(v||0).toLocaleString("th-TH",{maximumFractionDigits:2});
  const annual=f.grade_scope==="annual";
  const statusClass=s=>s==="match"?"ok":(s==="below"||s==="above"?"attention":"neutral");
  const recordedScheduled=Number(group.scheduled_hours_total||0);
  const weeklyScheduled=Number(group.weekly_periods_total||0);
  const minutesPerPeriod=Number(group.minutes_per_period||0);
  const weeksPerYear=Number(group.instructional_weeks_per_year||0);
  const scheduled=weeklyScheduled>=0&&minutesPerPeriod>0&&weeksPerYear>0
    ?weeklyScheduled*(minutesPerPeriod/60)*weeksPerYear
    :recordedScheduled;
  const integrated=Number(group.integrated_activity_hours||0);
  const basic=Number(group.basic_hours_total||0);
  const activity=Number(group.learner_activity_hours_total||0);
  const history=Number(group.history_hours_total||0);
  const cards=annual
    ?'<div class="curriculum-framework-card '+statusClass(f.basic_status)+'"><small>รายวิชาพื้นฐาน</small><strong>'+n(basic)+' / '+n(f.basic_hours)+' ชม./ปี</strong><span>'+(f.basic_status==="match"?"ตรงกรอบ":f.basic_status==="below"?"ต่ำกว่ากรอบ":"สูงกว่ากรอบ")+'</span></div>'+
      '<div class="curriculum-framework-card '+statusClass(f.activity_status)+'"><small>กิจกรรมพัฒนาผู้เรียน</small><strong>'+n(activity)+' / '+n(f.learner_activity_hours)+' ชม./ปี</strong><span>รวมกิจกรรมบูรณาการด้วย</span></div>'+
      '<div class="curriculum-framework-card"><small>ชั่วโมงที่นับลงตาราง</small><strong>'+n(scheduled)+' ชม./ปี</strong><span>ไม่รวมกิจกรรมบูรณาการ '+n(integrated)+' ชม.</span></div>'+
      '<div class="curriculum-framework-card '+statusClass(f.history_status)+'"><small>ประวัติศาสตร์</small><strong>'+n(history)+' / '+n(f.history_hours)+' ชม./ปี</strong><span>ตรวจตามกรอบระดับชั้น</span></div>'
    :'<div class="curriculum-framework-card neutral"><small>พื้นฐาน ม.4–ม.6</small><strong>'+n(f.basic_hours)+' ชม./3 ปี</strong><span>ตรวจรวมทั้งช่วง ม.ปลาย</span></div>'+
      '<div class="curriculum-framework-card neutral"><small>กิจกรรมพัฒนาผู้เรียน</small><strong>'+n(f.learner_activity_hours)+' ชม./3 ปี</strong><span>ตรวจรวมทั้งช่วง ม.ปลาย</span></div>'+
      '<div class="curriculum-framework-card neutral"><small>ประวัติศาสตร์</small><strong>'+n(f.history_hours)+' ชม./3 ปี</strong><span>โรงเรียนกระจายตามแผนการเรียน</span></div>'+
      '<div class="curriculum-framework-card"><small>ชั่วโมงที่นับลงตาราง · '+esc(shortGrade(gradeLabel||f.grade_code))+'</small><strong>'+n(scheduled)+' ชม.</strong><span>บูรณาการ '+n(integrated)+' ชม. แยกไม่นับรวม</span></div>';
  return '<section class="curriculum-framework-panel">'+
    '<div class="curriculum-framework-head"><div><strong>กรอบตรวจสอบเวลาเรียน</strong><span>'+esc(f.source_label||"กรอบหลักสูตร")+(annual?' · รายปี':' · ตรวจรวม 3 ปี')+'</span></div><span class="curriculum-framework-rule">รวมเวลาเรียนทั้งหมด: สถานศึกษากำหนด</span></div>'+
    '<div class="curriculum-framework-grid">'+cards+'</div>'+
    '<div class="curriculum-framework-foot"><span>ไม่มีการตั้งเพดานรวมแบบตายตัวในกรอบนี้ ระบบจึงเตือนตามองค์ประกอบที่หลักสูตรกำหนด และใช้ความจุตารางเรียนของโรงเรียนเป็นตัวตรวจอีกชั้นหนึ่ง</span>'+
      (f.source_url?'<a href="'+esc(f.source_url)+'" target="_blank" rel="noopener">อ้างอิง '+esc(f.source_label||"เอกสารหลักสูตร")+' ↗</a>':'')+
    '</div>'+
  '</section>';
}
function academicSchoolTimeSummary(course,standard){
  if(!course)return "ยังไม่กำหนด";
  const parts=[];
  if(standard&&standard.period_scope==="term"){
    const plan=(course.term_plans||[]).find(x=>Number(x.term_no)===Number(standard.term_no))||{};
    if(plan.term_hours!=null)parts.push(academicNumberText(plan.term_hours)+" ชม./ภาค");
    if(course.credits!=null)parts.push(academicNumberText(course.credits)+" นก.");
    if(plan.weekly_periods!=null)parts.push(academicNumberText(plan.weekly_periods)+" คาบ/สัปดาห์");
    else if(standard.time_mode==="integrated")parts.push("บูรณาการ");
  }else{
    const weekly=(course.term_plans||[]).find(x=>x.weekly_periods!=null);
    if(course.annual_hours!=null)parts.push(academicNumberText(course.annual_hours)+" ชม./ปี");
    if(weekly&&weekly.weekly_periods!=null)parts.push(academicNumberText(weekly.weekly_periods)+" คาบ/สัปดาห์");
    else if(standard&&standard.time_mode==="integrated")parts.push("บูรณาการ · ไม่นับ ชม.ลงตาราง");
  }
  return parts.join(" · ")||"ยังไม่กำหนด";
}
function academicTimeEditorHtml(course,info,frame){
  const safeInfo=info||{};
  const safeFrame=frame||{};
  const frameWeeks=Number(safeFrame.instructional_weeks_per_year||0);
  const frameMinutes=Number(safeFrame.minutes_per_period||0);
  const standard=safeInfo.standard_current||safeInfo.standard_snapshot||null;
  const plan=standard&&standard.period_scope==="term"
    ?(course.term_plans||[]).find(x=>Number(x.term_no)===Number(standard.term_no))||{}
    :(course.term_plans||[]).find(x=>x.weekly_periods!=null)||(course.term_plans||[])[0]||{};
  const standardText=academicStandardTimeSummary(standard);
  const schoolText=academicSchoolTimeSummary(course,standard);
  const flexible=standard&&standard.is_flexible?'<span class="subject-time-flex-note">ปรับตามบริบท/แผนการเรียนได้</span>':'';
  const isAnnual=!(standard&&standard.period_scope==="term");
  const isIntegrated=Boolean(standard&&standard.time_mode==="integrated");
  const fields=!isAnnual
    ?'<label>ชั่วโมง/ภาค<input name="term_hours" type="number" min="0" step="0.5" value="'+esc(plan.term_hours??"")+'" placeholder="'+esc(standard.term_hours??"")+'"></label>'+
      '<label>หน่วยกิต<input name="credits" type="number" min="0" step="0.5" value="'+esc(course.credits??"")+'" placeholder="'+esc(standard.credits??"")+'"></label>'+
      '<label>คาบ/สัปดาห์<input name="weekly_periods" type="number" min="0" step="0.25" value="'+esc(plan.weekly_periods??"")+'" placeholder="'+(standard.time_mode==="integrated"?"บูรณาการ":esc(standard.weekly_periods??""))+'"></label>'
    :'<label>ชั่วโมง/ปี<input name="annual_hours" type="number" min="0" step="0.5" value="'+esc(course.annual_hours??"")+'" placeholder="เช่น 40"></label>'+
      (isIntegrated
        ?'<label>คาบ/สัปดาห์<input name="weekly_periods" type="number" value="" placeholder="บูรณาการ · ไม่มีคาบแยก" disabled></label>'
        :'<label>คาบ/สัปดาห์<input name="weekly_periods" type="number" min="0" step="0.25" value="'+esc(plan.weekly_periods??"")+'" placeholder="เช่น 1"></label>');
  const annualValidationAttrs=isAnnual&&!isIntegrated&&frameWeeks>0&&frameMinutes>0
    ?' data-time-weeks="'+esc(frameWeeks)+'" data-time-minutes="'+esc(frameMinutes)+'"'
    :'';
  return '<form class="subject-time-editor hidden" data-subject-time-form="'+esc(course.id)+'"'+annualValidationAttrs+(isIntegrated?' data-time-integrated="1"':'')+'>'+
    '<div class="subject-time-editor-head"><div><strong>'+(standard?"แก้":"กำหนด")+'เวลาเรียนของโรงเรียน</strong><small>'+(standard?"แก้เฉพาะโครงสร้างของโรงเรียน ไม่แก้ฐานมาตรฐานกลาง":"กำหนดชั่วโมงและคาบที่โรงเรียนใช้จริงสำหรับรายวิชานี้")+'</small></div>'+flexible+'</div>'+
    (standard?'<div class="subject-time-compare compact"><div><small>มาตรฐานกลางขั้นต่ำ</small><strong>'+esc(standardText||"ไม่กำหนด")+'</strong></div><div><small>โรงเรียนใช้</small><strong>'+esc(schoolText)+'</strong></div></div>':'<div class="subject-time-no-standard">ไม่มีมาตรฐานเวลากลางสำหรับรายวิชานี้ · โรงเรียนกำหนดเวลาเรียนได้เอง</div>')+
    '<div class="subject-time-fields">'+fields+'<label class="subject-time-note">หมายเหตุ<input name="note" value="'+esc(safeInfo.time_override_note||"")+'" placeholder="เหตุผล/บริบทของโรงเรียน (ถ้ามี)"></label></div>'+
    (isAnnual&&!isIntegrated?'<div class="subject-time-consistency" data-subject-time-consistency aria-live="polite"></div>':'')+
    '<div class="subject-time-editor-actions"><button type="button" class="secondary-btn compact-btn" data-close-subject-time="'+esc(course.id)+'">ปิด</button>'+(standard&&standard.standard_kind!=="three_year_band_allocation"?'<button type="button" class="secondary-btn compact-btn" data-reset-subject-time-standard="'+esc(course.id)+'">คืนค่ามาตรฐานกลาง</button>':'')+'<button type="submit" class="primary-btn compact-btn">บันทึกเวลาเรียน</button></div>'+
  '</form>';
}
function academicProgramOptions(data,selected,includeAll=false){
  const rows=(data&&data.programs||[]).filter(p=>p.is_active||p.id===selected);
  return (includeAll?'<option value="">ทุกโปรแกรม</option>':'<option value="">ห้องทั่วไป / ไม่ระบุโปรแกรม</option>')+
    rows.map(p=>'<option value="'+esc(p.id)+'" '+(selected===p.id?"selected":"")+'>'+esc(p.name_th)+(p.code?' · '+esc(p.code):'')+'</option>').join("");
}
function academicSchoolGradeRows(data){
  const rows=new Map();
  (data&&data.classes||[])
    .filter(x=>x&&x.source_type==="lec"&&x.is_active!==false)
    .forEach(x=>{
      const gradeCode=String(x.grade_code||academicGradeCode(x.grade_label)||"").trim().toUpperCase();
      if(!gradeCode)return;
      const gradeLabel=String(x.grade_label||academicGradeLabelFromCode(gradeCode)||gradeCode).trim();
      if(!rows.has(gradeCode))rows.set(gradeCode,{grade_code:gradeCode,grade_label:gradeLabel});
    });
  return Array.from(rows.values()).sort((a,b)=>
    academicGradeOrder(a.grade_label)-academicGradeOrder(b.grade_label)||
    String(a.grade_label).localeCompare(String(b.grade_label),"th")
  );
}
function academicSchoolGradeCodes(data){
  return academicSchoolGradeRows(data).map(x=>x.grade_code);
}
function academicCurriculumGradeRows(data){
  return academicSchoolGradeRows(data).filter(x=>academicPresetGradeCodes.includes(x.grade_code));
}
function academicCurriculumGradeCodes(data){
  return academicCurriculumGradeRows(data).map(x=>x.grade_code);
}
function academicGradeValues(data){
  return academicCurriculumGradeRows(data).map(x=>x.grade_label);
}
function academicSchoolGradeSummary(data){
  const rows=academicSchoolGradeRows(data);
  if(!rows.length)return "ยังไม่มีระดับชั้นจาก LEC";
  const labels=rows.map(x=>shortGrade(x.grade_label));
  if(labels.length<=9)return labels.join(", ");
  return labels.slice(0,5).join(", ")+" … "+labels.slice(-2).join(", ");
}
function academicGradeOptionsHtml(data,selected="",includeAll=false){
  const rows=academicCurriculumGradeRows(data);
  return (includeAll?'<option value="">ทุกระดับชั้นที่โรงเรียนเปิดสอน</option>':'<option value="">เลือกระดับชั้น</option>')+
    rows.map(x=>'<option value="'+esc(x.grade_label)+'" '+(selected===x.grade_label?"selected":"")+'>'+esc(x.grade_label)+'</option>').join("");
}
function academicGradeDatalistHtml(id,data){
  return '<datalist id="'+id+'">'+academicGradeValues(data).map(v=>'<option value="'+esc(v)+'"></option>').join("")+'</datalist>';
}
function academicSelectedYear(data){
  return (data&&data.years||[]).find(y=>y.id===data.selected_year_id)||null;
}
function academicGradeLabelFromCode(code){
  const m=String(code||"").match(/^([KPM])(\d+)$/);
  if(!m)return "";
  const n=m[2];
  if(m[1]==="K")return "อนุบาล "+n;
  if(m[1]==="P")return "ประถมศึกษาปีที่ "+n;
  return "มัธยมศึกษาปีที่ "+n;
}
function academicSubjectGradeCodeFromCourseCode(value){
  const code=String(value||"").trim().replace(/\s+/g,"");
  const m=code.match(/^[^0-9]*([123])([1-6])\d{3}$/);
  if(!m)return "";
  const stage=m[1],level=Number(m[2]);
  if(stage==="1"&&level>=1&&level<=6)return "P"+level;
  if(stage==="2"&&level>=1&&level<=3)return "M"+level;
  if(stage==="3"&&level>=1&&level<=3)return "M"+(level+3);
  return "";
}
function academicSubjectGradeCodes(subject,data){
  const grades=new Set();
  if(!subject)return grades;
  const add=v=>{
    const code=String(v||"").trim().toUpperCase();
    if(/^([PM])[1-6]$/.test(code))grades.add(code);
  };
  add(subject.grade_code);
  (Array.isArray(subject.grade_codes)?subject.grade_codes:[]).forEach(add);
  const inferred=academicSubjectGradeCodeFromCourseCode(subject.subject_code);
  if(inferred)grades.add(inferred);
  (data&&data.courses||[]).forEach(c=>{
    if(c.subject_id===subject.id)add(c.grade_code||academicGradeCode(c.grade_label));
  });
  const subjectCode=String(subject.subject_code||"").trim().toLowerCase();
  const subjectName=String(subject.name_th||subject.subject_name||"").trim().toLowerCase();
  ((state.academicPreset&&state.academicPreset.items)||[]).forEach(item=>{
    const sameId=item.subject_id&&item.subject_id===subject.id;
    const itemCode=String(item.subject_code||"").trim().toLowerCase();
    const itemName=String(item.subject_name||item.name_th||"").trim().toLowerCase();
    if(sameId||(subjectCode&&itemCode===subjectCode)||(!subjectCode&&subjectName&&itemName===subjectName))add(item.grade_code);
  });
  return grades;
}
function academicCourseSubjectOptionsHtml(data,gradeLabel,selectedId=""){
  const gradeCode=academicGradeCode(gradeLabel);
  if(!gradeCode)return '<option value="">เลือกระดับชั้นก่อน</option>';
  const rows=(data&&data.subjects||[])
    .filter(subject=>subject&&(subject.is_active!==false||subject.id===selectedId))
    .filter(subject=>academicSubjectGradeCodes(subject,data).has(gradeCode)||subject.id===selectedId)
    .sort((a,b)=>String(a.subject_code||"").localeCompare(String(b.subject_code||""),"th",{numeric:true})||String(a.name_th||a.subject_name||"").localeCompare(String(b.name_th||b.subject_name||""),"th"));
  const placeholder=rows.length?"เลือกรายวิชา":"ไม่มีรายวิชาของระดับชั้นนี้ในทะเบียน";
  return '<option value="">'+placeholder+'</option>'+rows.map(subject=>{
    const label=subject.subject_code?subject.subject_code+" · "+(subject.name_th||subject.subject_name||""):(subject.name_th||subject.subject_name||"-");
    return '<option value="'+esc(subject.id)+'" '+(subject.id===selectedId?"selected":"")+'>'+esc(label)+'</option>';
  }).join("");
}
function academicSubjectContextCacheKey(data,programId,gradeCode=""){
  const school=currentSchool(),year=academicSelectedYear(data);
  return [school&&school.id||"",year&&year.id||data&&data.selected_year_id||"",programId||"",gradeCode||""].join("|");
}
function trimAcademicSubjectCache(cache,maxEntries=24){
  if(!cache||typeof cache.size!=="number")return;
  while(cache.size>maxEntries){
    const first=cache.keys().next();
    if(first.done)break;
    cache.delete(first.value);
  }
}
async function fetchSubjectWorkspaceCached(data,gradeCode,programId,force=false){
  const school=currentSchool(),year=academicSelectedYear(data);
  if(!school||!year||!gradeCode)return {data:null,error:null,cached:false};
  const key=academicSubjectContextCacheKey(data,programId,gradeCode);
  if(!force&&state.subjectWorkspaceCache.has(key)){
    return {data:state.subjectWorkspaceCache.get(key),error:null,cached:true};
  }
  const res=await academicReadWithRetry(()=>supabase.rpc("lao_subject_workspace",{
    p_school_id:school.id,
    p_academic_year_id:year.id,
    p_program_id:programId||null,
    p_grade_code:gradeCode
  }));
  if(!res.error){
    state.subjectWorkspaceCache.set(key,res.data||null);
    trimAcademicSubjectCache(state.subjectWorkspaceCache);
  }
  return {data:res.error?null:(res.data||null),error:res.error||null,cached:false};
}
async function loadAcademicCurriculumPreset(data,programIdOverride,force=false){
  const school=currentSchool(),year=academicSelectedYear(data);
  if(!school||!year){
    state.academicPreset=null;
    return null;
  }
  const programId=programIdOverride!==undefined?(programIdOverride||null):(state.academicFilters&&state.academicFilters.program_id||null);
  const presetKey=academicSubjectContextCacheKey(data,programId,"__preset__");
  if(!force&&state.subjectPresetCache.has(presetKey)){
    state.academicPreset=state.subjectPresetCache.get(presetKey);
    const cachedGrades=state.academicPreset&&state.academicPreset.supported_grades||[];
    if(!cachedGrades.some(g=>g.grade_code===state.academicPresetGrade)){
      state.academicPresetGrade=cachedGrades[0]&&cachedGrades[0].grade_code||"";
    }
    return state.academicPreset;
  }
  const templatePromise=!force&&state.centralTimeTemplatesCache.has(school.id)
    ?Promise.resolve({data:state.centralTimeTemplatesCache.get(school.id),error:null})
    :academicReadWithRetry(()=>supabase.rpc("lao_central_time_templates",{p_school_id:school.id,p_grade_code:null}));
  const [res,timeRes]=await Promise.all([
    academicReadWithRetry(()=>supabase.rpc("lao_curriculum_preset",{
      p_school_id:school.id,
      p_academic_year_id:year.id,
      p_program_id:programId
    })),
    templatePromise
  ]);
  if(res.error){
    state.academicPreset=null;
    return null;
  }
  if(!timeRes.error){
    state.centralTimeTemplatesCache.set(school.id,timeRes.data||{items:[]});
    trimAcademicSubjectCache(state.centralTimeTemplatesCache,8);
  }
  const schoolGradeSet=new Set(academicCurriculumGradeCodes(data));
  const preset=res.data||null;
  const timeMap=new Map(((timeRes.error?[]:timeRes.data?.items)||[]).map(x=>[x.preset_item_id,x]));
  if(preset){
    preset.items=(preset.items||[]).map(x=>({...x,standard_time:timeMap.get(x.id)||null}));
  }
  if(preset&&schoolGradeSet.size){
    preset.supported_grades=(preset.supported_grades||[]).filter(g=>schoolGradeSet.has(g.grade_code));
    preset.items=(preset.items||[]).filter(g=>schoolGradeSet.has(g.grade_code));
    preset.school_grade_codes=Array.from(schoolGradeSet);
  }
  state.academicPreset=preset;
  state.subjectPresetCache.set(presetKey,preset);
  trimAcademicSubjectCache(state.subjectPresetCache,12);
  const grades=state.academicPreset&&state.academicPreset.supported_grades||[];
  if(!grades.some(g=>g.grade_code===state.academicPresetGrade)){
    state.academicPresetGrade=grades[0]&&grades[0].grade_code||"";
  }
  return state.academicPreset;
}
async function loadAcademicCourseTimeOverview(data){
  const school=currentSchool(),year=academicSelectedYear(data);
  if(!school||!year){
    if(data)data.course_time_overview={items:[]};
    return null;
  }
  const res=await academicReadWithRetry(()=>supabase.rpc("lao_course_time_overview",{p_school_id:school.id,p_academic_year_id:year.id}));
  data.course_time_overview=res.error?{items:[]}:(res.data||{items:[]});
  return data.course_time_overview;
}
function academicYearSelectorHtml(data){
  const years=data&&data.years||[];
  if(!years.length)return '<span class="academic-year-empty">ยังไม่มีปีการศึกษา</span>';
  return '<label class="academic-year-switch"><span>ปีการศึกษา</span><select data-academic-year-select>'+
    years.map(y=>'<option value="'+esc(y.id)+'" '+(data.selected_year_id===y.id?"selected":"")+'>'+esc(y.year_be)+(y.is_current?' · ปัจจุบัน':'')+'</option>').join("")+
    '</select></label>';
}
function academicNavHtml(active,data){
  const steps=[
    {key:"periods",href:"#/academics/periods",label:"ตั้งค่าพื้นฐาน",stepCode:"periods"},
    {key:"programs",href:"#/academics/programs",label:"โปรแกรมปีนี้",stepCode:"programs"},
    {key:"time-frames",href:"#/academics/time-frames",label:"กรอบเวลา",stepCode:"time_frames"},
    {key:"classes",href:"#/academics/classes",label:"ชั้น/ห้อง",stepCode:"classes"},
    {key:"subjects",href:"#/academics/subjects",label:"หลักสูตร/เวลาเรียน",stepCode:"subjects"},
    {key:"workload",href:"#/academics/workload",label:"ภาระงานสอน",stepCode:"workload"}
  ];
  const timeline=state.academicTimeline||null;
  const stepInfoByCode=new Map(((timeline&&timeline.steps)||[]).map(x=>[x.step_code,x]));
  const attention=Number(state.academicWork&&state.academicWork.attention_count||0);
  const pct=Number(timeline&&timeline.progress_percent||0);
  const complete=Boolean(timeline&&timeline.is_complete);
  return '<div class="academic-toolbar academic-step-toolbar">'+
    '<a href="#/academics" class="academic-overview-link '+(active==="dashboard"?"active":"")+'"><span class="academic-overview-mini-ring '+(complete?"complete":"")+'" style="--progress:'+Math.max(0,Math.min(100,pct))+'%">'+(complete?"✓":pct+"%")+'</span><span>ภาพรวม</span></a>'+
    '<nav class="academic-subnav academic-step-nav" aria-label="ลำดับขั้นตอนงานวิชาการรายปี">'+
      steps.map((step,index)=>{
        const info=stepInfoByCode.get(step.stepCode)||{};
        const status=info.status||"queued";
        const rawPct=info.step_progress_percent;
        const hasPct=["current","queued"].includes(status)&&rawPct!==null&&rawPct!==undefined;
        const stepPct=hasPct?Math.max(0,Math.min(99,Number(rawPct)||0)):null;
        const node=status==="completed"?"✓":status==="reused"?"↻":status==="not_applicable"?"–":status==="skipped"?"↷":hasPct?stepPct+"%":String(index+1);
        return '<a href="'+step.href+'" class="academic-step-link '+(active===step.key?"active ":"")+'status-'+esc(status)+'" '+(active===step.key?'aria-current="page"':'')+'>'+
          '<span class="academic-step-node '+(hasPct?"has-progress":"")+'" '+(hasPct?'style="--step-progress:'+stepPct+'%" title="'+esc(info.step_progress_label||step.label)+'"':'')+'>'+node+'</span>'+
          '<span class="academic-step-title">'+esc(step.label)+(step.key==="workload"&&attention>0?'<span class="subnav-badge">'+attention+'</span>':'')+'</span>'+
        '</a>';
      }).join("")+
    '</nav>'+
    '<a href="#/academics/timetable" class="academic-timetable-link '+(active==="timetable"?"active":"")+'"><span>🗓</span><span>ตารางสอน</span></a>'+
    academicYearSelectorHtml(data)+
  '</div>';
}
function focusActiveAcademicTimeline(){
  const nav=q(".academic-step-nav");
  const active=nav&&nav.querySelector(".academic-step-link.active");
  if(!nav||!active)return;
  window.requestAnimationFrame(()=>{
    if(!nav.isConnected||!active.isConnected)return;
    const maxScroll=Math.max(0,nav.scrollWidth-nav.clientWidth);
    const centered=active.offsetLeft-((nav.clientWidth-active.offsetWidth)/2);
    const left=Math.max(0,Math.min(maxScroll,centered));
    const reduceMotion=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    nav.scrollTo({left,behavior:reduceMotion?"auto":"smooth"});
  });
}
async function loadAcademicStructure(){
  const school=currentSchool();
  if(!school)throw new Error("กรุณาเลือกสถานศึกษา");
  if(!canViewAcademic())throw new Error("ไม่มีสิทธิ์ดูข้อมูลงานวิชาการ");
  state.subjectWorkspaceCache.clear();
  state.subjectPresetCache.clear();
  const res=await academicReadWithRetry(()=>supabase.rpc("lao_academic_structure",{
    p_school_id:school.id,
    p_academic_year_id:state.academicYearId||null
  }));
  if(res.error)throw res.error;
  state.academicData=res.data||{};
  state.academicData.classes=(state.academicData.classes||[]).filter(x=>x&&x.source_type==="lec"&&x.is_active!==false);
  const schoolGradeSet=new Set(academicSchoolGradeCodes(state.academicData));
  if(schoolGradeSet.size){
    state.academicData.courses=(state.academicData.courses||[]).filter(c=>schoolGradeSet.has(c.grade_code||academicGradeCode(c.grade_label)));
  }
  state.academicData.grade_context={
    source:schoolGradeSet.size?"lec":"pending_lec",
    grade_codes:Array.from(schoolGradeSet),
    grade_labels:academicSchoolGradeRows(state.academicData).map(x=>x.grade_label)
  };
  const nextYear=state.academicData.selected_year_id||null;
  if(state.academicYearId!==nextYear)state.academicTermId=null;
  state.academicYearId=nextYear;
  state.curriculumMatrixRows=[];
  state.curriculumMatrixCells=[];
  state.curriculumMatrixError="";
  if(nextYear){
    const matrixRows=await supabase.from("lao_curriculum_matrix_rows")
      .select("id,school_id,academic_year_id,program_id,subject_type,name_th,sort_order,row_kind")
      .eq("school_id",school.id).eq("academic_year_id",nextYear);
    if(matrixRows.error){
      state.curriculumMatrixError=matrixRows.error.message||"โหลดรายการในตารางไม่สำเร็จ";
    }else{
      state.curriculumMatrixRows=matrixRows.data||[];
      const rowIds=state.curriculumMatrixRows.map(x=>x.id);
      if(rowIds.length){
        const matrixCells=await supabase.from("lao_curriculum_matrix_cells")
          .select("id,row_id,grade_code,course_id").in("row_id",rowIds);
        if(matrixCells.error)state.curriculumMatrixError=matrixCells.error.message||"โหลดรหัสรายวิชาไม่สำเร็จ";
        else state.curriculumMatrixCells=matrixCells.data||[];
      }
    }
  }
  return state.academicData;
}
async function academicDashboardHtml(data){
  const school=currentSchool(),stats=data.stats||{},year=academicSelectedYear(data),canManage=Boolean(data.can_manage_any_academic||data.can_manage);
  const noYear=!(data.years&&data.years.length);
  const timeline=state.academicTimeline||await loadDepartmentSetupTimeline("academics",data.selected_year_id||null);
  return '<section class="academic-page">'+academicNavHtml("dashboard",data)+
    '<section class="academic-hero"><div><p class="eyebrow">ACADEMIC STRUCTURE</p><h2>โครงสร้างและตั้งค่าวิชาการ</h2><p>'+esc(school&&school.name_th||"")+' · วางข้อมูลต้นทางรายปีเพื่อให้ภาระงานสอน ตารางเรียน และงานวัดผลใช้ข้อมูลชุดเดียวกัน</p></div>'+(canManage?'<a class="primary-btn" href="#/academics/periods">'+(noYear?"เริ่มตั้งค่าพื้นฐาน":"เปิดการตั้งค่าประจำปี")+'</a>':'')+'</section>'+
    departmentSetupTimelineHtml(timeline)+
    '<section class="academic-stats-grid">'+
      '<article><small>ปีการศึกษา</small><strong>'+(year?esc(year.year_be):"-")+'</strong><span>'+(year&&year.is_current?"ปีปัจจุบัน":"ปีที่เลือก")+'</span></article>'+
      '<article><small>ภาคเรียน</small><strong>'+Number(year&&year.terms&&year.terms.length||0).toLocaleString("th-TH")+'</strong><span>ภาคเรียน</span></article>'+
      '<article><small>ชั้น/ห้อง</small><strong>'+Number(stats.classes||0).toLocaleString("th-TH")+'</strong><span>ห้อง</span></article>'+
      '<article><small>รายวิชา</small><strong>'+Number(stats.subjects||0).toLocaleString("th-TH")+'</strong><span>รายวิชา</span></article>'+
      '<article><small>โครงสร้างรายวิชา</small><strong>'+Number(stats.courses||0).toLocaleString("th-TH")+'</strong><span>รายการ</span></article>'+
    '</section>'+
    (noYear?'<section class="notice warning"><strong>ยังไม่มีโครงสร้างปีการศึกษาที่พร้อมใช้งาน</strong><br>เริ่มจากเพิ่มปีการศึกษา ระบบจะสร้างภาคเรียนที่ 1 และ 2 ให้เป็นค่าเริ่มต้น จากนั้นจึงกำหนดชั้น/ห้องและรายวิชา</section>':'')+
  '</section>';
}
function academicDateAfterWeekdays(startIso,totalDays){
  if(!startIso)return "";
  const d=new Date(startIso+"T12:00:00");
  if(Number.isNaN(d.getTime()))return "";
  const target=Math.max(1,Number(totalDays)||1);
  let count=0;
  while(count<target){
    const day=d.getDay();
    if(day!==0&&day!==6)count++;
    if(count<target)d.setDate(d.getDate()+1);
  }
  const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");
  return y+"-"+m+"-"+day;
}
function academicEndDateAfter200Weekdays(startIso){
  return academicDateAfterWeekdays(startIso,200);
}
function academicEndDateAfter100Weekdays(startIso){
  return academicDateAfterWeekdays(startIso,100);
}
function academicPeriodsHtml(data){
  const years=data.years||[];
  const canManage=Boolean(data.can_manage_basic_settings);
  const canDelete=isSchoolAdminContext();
  const selectedYear=(data.years||[]).find(y=>y.id===data.selected_year_id)||null;

  const yearCards=years.map(y=>{
    const terms=(y.terms||[]).map(t=>'<div class="academic-term-row"><div><strong>'+esc(t.name||("ภาคเรียนที่ "+t.term_no))+'</strong><small>'+(t.starts_on||t.ends_on?esc(thaiDate(t.starts_on))+' – '+esc(thaiDate(t.ends_on)):'ยังไม่กำหนดช่วงวันที่')+'</small></div>'+(t.is_current?'<span class="pill success">ภาคเรียนปัจจุบัน</span>':'')+(canManage?'<div class="academic-period-row-actions"><button type="button" class="text-btn" data-edit-term="'+esc(t.id)+'" data-year-id="'+esc(y.id)+'">แก้ไข</button>'+(canDelete?'<button type="button" class="text-btn danger-text" data-safe-delete-term="'+esc(t.id)+'" data-year-id="'+esc(y.id)+'">ลบ</button>':'')+'</div>':'')+'</div>').join("");
    return '<article class="academic-year-card '+(y.id===data.selected_year_id?"selected":"")+'"><div class="academic-year-head"><div><small>ปีการศึกษา</small><strong>'+esc(y.year_be)+'</strong></div><div class="academic-year-tags">'+(y.is_current?'<span class="pill success">ปีปัจจุบัน</span>':'')+(canManage?'<button type="button" class="secondary-btn compact-btn" data-add-term="'+esc(y.id)+'">＋ เพิ่มภาคเรียน</button><button type="button" class="secondary-btn compact-btn" data-edit-year="'+esc(y.id)+'">แก้ไขปี</button>':'')+(canDelete?'<button type="button" class="danger-btn compact-btn" data-safe-delete-year="'+esc(y.id)+'">ลบปี</button>':'')+'</div></div><div class="academic-year-dates">'+(y.starts_on||y.ends_on?'<span>'+esc(thaiDate(y.starts_on))+' – '+esc(thaiDate(y.ends_on))+'</span>':'<span>ยังไม่กำหนดวันเปิด–ปิดปีการศึกษา</span>')+'</div><div class="academic-term-list">'+(terms||'<div class="academic-empty-line">ยังไม่มีภาคเรียน</div>')+'</div></article>';
  }).join("");

  const nextAction=selectedYear
    ?'<div class="academic-next-step-card"><div><span>ขั้นถัดไป</span><strong>เลือกโปรแกรมที่ใช้ในปี '+esc(selectedYear.year_be)+'</strong><p>เมื่อปี/ภาคเรียนพร้อมแล้ว ให้เลือก MEP, MLP หรือโปรแกรมพิเศษที่ใช้จริงในปีนี้ก่อนกำหนดกรอบเวลา</p></div><a class="primary-btn" href="#/academics/programs">ไปโปรแกรมปีนี้ →</a></div>'
    :'';

  return '<section class="academic-page">'+academicNavHtml("periods",data)+
    '<section class="panel academic-basic-settings-head"><div class="panel-head"><div><p class="eyebrow">STEP 1 · ANNUAL ACADEMIC SETTINGS</p><h2>ปีการศึกษา / ภาคเรียน / ช่วงปฏิทิน</h2><p class="panel-sub">กำหนดข้อมูลเวลาระดับปีให้เสร็จก่อน จากนั้นระบบจะพาไปเลือกโปรแกรมที่ใช้ในปีนี้และกำหนดกรอบเวลาโดยไม่ต้องย้อนกลับ</p></div>'+(canManage?'<button type="button" class="secondary-btn" data-new-year-form>＋ เพิ่มปีใหม่</button>':'')+'</div>'+
      '<div class="academic-shared-settings-owner"><span>🔐</span><div><strong>ผู้กำหนดข้อมูลส่วนกลาง</strong><p>School Admin และผู้ได้รับมอบหมายสิทธิ์ “ตั้งค่าพื้นฐานงานวิชาการประจำปี” เท่านั้น · การแก้ไขทุกครั้งมี Audit Log</p></div>'+(data.can_delegate_basic_settings?'<a class="secondary-btn compact-btn" href="#/work-authorities">จัดการผู้รับผิดชอบ</a>':'')+'</div>'+
      '<div class="academic-settings-section-title"><strong>ปีการศึกษา / ภาคเรียน / ช่วงปฏิทิน</strong><span>กำหนดวันเปิด–ปิดของปีและแต่ละภาคเรียน</span></div>'+
      '<div class="academic-year-list">'+(yearCards||'<div class="empty-state compact-empty"><div class="empty-icon">📅</div><h3>ยังไม่มีปีการศึกษา</h3></div>')+'</div>'+
      (canDelete?'<div class="academic-delete-policy"><strong>การลบแบบปลอดภัย</strong><span>ระบบจะตรวจข้อมูลเชื่อมโยงก่อนทุกครั้ง หากมีนักเรียน LEC ห้องเรียน รายวิชา เวลาเรียน หรือภาระงานสอน ระบบจะบล็อกการลบโดยอัตโนมัติ</span></div><div class="academic-safe-delete-panel hidden" data-academic-safe-delete-panel></div>':'')+
      nextAction+
    '</section>'+
    (canManage?'<section class="academic-edit-grid">'+
      '<article class="panel hidden" data-year-form-panel><div class="panel-head"><div><h2 data-year-form-title>เพิ่มปีการศึกษา</h2><p class="panel-sub">สร้างได้ก่อน LEC เปิดปีใหม่ · ระบบสร้างภาคเรียนที่ 1 และ 2 ให้อัตโนมัติ ภาคเรียนละ 100 วันเรียน · วันที่ทุกช่องใช้ พ.ศ.</p></div></div><form id="academic-year-form" class="academic-form" data-id=""><label>ปีการศึกษา (พ.ศ.) <span class="required-mark">*</span><input name="year_be" type="number" min="2400" max="2800" required placeholder="เช่น 2570"></label><label>วันเริ่มปีการศึกษา (พ.ศ.)'+buddhistDateControlHtml("starts_on","")+'</label><label>วันสิ้นสุดปีการศึกษา (พ.ศ.)'+buddhistDateControlHtml("ends_on","")+'</label><div class="academic-year-auto-note span-all"><strong>ตั้งต้นอัตโนมัติ:</strong> ภาคเรียนที่ 1 = 100 วันเรียน และภาคเรียนที่ 2 = 100 วันเรียน โดยนับวันจันทร์–ศุกร์เบื้องต้น ไม่หักวันหยุดราชการ ช่วงวันที่ของแต่ละภาคเรียนแก้ไขได้ภายหลัง</div><label class="check-row"><input name="is_current" type="checkbox"><span>กำหนดเป็นปีการศึกษาปัจจุบัน</span></label><div class="academic-form-actions"><button type="button" class="secondary-btn" data-reset-year-form>ล้าง</button><button type="submit" class="primary-btn">บันทึกปีการศึกษา</button></div></form></article>'+
      '<article class="panel hidden" data-term-form-panel><div class="panel-head"><div><h2 data-term-form-title>เพิ่ม/แก้ไขภาคเรียน</h2><p class="panel-sub">รองรับภาคเรียนที่ 1–4 สำหรับสถานศึกษาที่มีรูปแบบแตกต่างกัน · เมื่อกำหนดวันเริ่ม ระบบเติมวันสิ้นสุดที่ 100 วันเรียนให้อัตโนมัติ และแก้ไขภายหลังได้ · วันที่ทุกช่องใช้ พ.ศ.</p></div></div><form id="academic-term-form" class="academic-form" data-id=""><label>ปีการศึกษา (พ.ศ.) <span class="required-mark">*</span><select name="academic_year_id" required>'+years.map(y=>'<option value="'+esc(y.id)+'" '+(y.id===data.selected_year_id?"selected":"")+'>'+esc(y.year_be)+'</option>').join("")+'</select></label><label>ภาคเรียนที่ <span class="required-mark">*</span><select name="term_no" required><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></label><label>ชื่อภาคเรียน<input name="name" placeholder="เช่น ภาคเรียนที่ 1"></label><label>วันเริ่ม (พ.ศ.)'+buddhistDateControlHtml("starts_on","")+'</label><label>วันสิ้นสุด (พ.ศ.)'+buddhistDateControlHtml("ends_on","")+'</label><label class="check-row"><input name="is_current" type="checkbox"><span>กำหนดเป็นภาคเรียนปัจจุบัน</span></label><div class="academic-form-actions"><button type="button" class="secondary-btn" data-reset-term-form>ล้าง</button><button type="submit" class="primary-btn" '+(years.length?"":"disabled")+'>บันทึกภาคเรียน</button></div></form></article>'+
    '</section>':'')+
  '</section>';
}

function academicTimeFramesHtml(data){
  const canManage=Boolean(data.can_manage_basic_settings);
  const selectedYear=(data.years||[]).find(y=>y.id===data.selected_year_id)||null;
  const timeFrames=(data.time_frames||[]).filter(x=>x&&x.is_active!==false);
  const programs=(data.year_programs||[]).filter(x=>x&&x.is_active!==false);
  const defaultFrame=timeFrames.find(x=>x.is_default)||null;
  const specialFrames=timeFrames.filter(x=>!x.is_default);
  const assignedPrograms=new Set(specialFrames.map(x=>x.program_id).filter(Boolean));
  const availablePrograms=programs.filter(p=>!assignedPrograms.has(p.id));
  const frameNumber=v=>Number(v||0).toLocaleString("th-TH",{maximumFractionDigits:2});
  const frameCapacity=f=>Number(f&&f.capacity_hours_per_year||Number(f&&f.school_days_per_week||0)*Number(f&&f.periods_per_day||0)*Number(f&&f.minutes_per_period||0)/60*Number(f&&f.instructional_weeks_per_year||0));
  const frameWeekly=f=>Number(f&&f.periods_per_week||Number(f&&f.school_days_per_week||0)*Number(f&&f.periods_per_day||0));

  // Never offer a program that already has another active special frame.
  // While editing, keep only the frame's current program visible alongside unused programs.
  const programOptions=selected=>programs
    .filter(p=>!assignedPrograms.has(p.id)||p.id===selected)
    .map(p=>'<option value="'+esc(p.id)+'" '+(p.id===selected?"selected":"")+'>'+esc(p.name_th)+(p.code?' · '+esc(p.code):'')+'</option>')
    .join("");

  const timeFrameForm=(frame,isNew=false,isDefaultNew=false)=>{
    const f=frame||{};
    const isDefault=Boolean(f.is_default||isDefaultNew);
    const nameValue=f.name_th||(isDefault?"ห้องเรียนปกติ":"");
    const codeValue=f.code||(isDefault?"NORMAL":"");
    const days=f.school_days_per_week||5;
    const periods=f.periods_per_day||(isDefault?6:"");
    const minutes=f.minutes_per_period||60;
    const weeks=f.instructional_weeks_per_year||40;
    return '<form class="academic-time-frame-form academic-time-frame-edit-form" data-time-frame-form data-id="'+esc(f.id||"")+'" data-default="'+(isDefault?"1":"0")+'">'+
      (isDefault
        ?'<label>ชื่อกรอบเวลาเรียน<input name="name_th" required maxlength="120" value="'+esc(nameValue)+'" placeholder="เช่น ห้องเรียนปกติ"></label>'+
          '<label>รหัส/อักษรย่อ<input name="code" required maxlength="30" value="'+esc(codeValue)+'" placeholder="NORMAL"></label>'+
          '<label><span>ใช้กับ</span><div class="academic-frame-fixed-target">ห้องปกติ + โปรแกรมปีนี้ที่ไม่มีกำหนดกรอบเฉพาะ</div><input name="program_id" type="hidden" value=""></label>'
        :'<label class="span-all">โปรแกรมที่ใช้ในปีนี้ <select name="program_id" required><option value="">เลือกโปรแกรม</option>'+programOptions(f.program_id||"")+'</select><small>ชื่อกรอบและอักษรย่อใช้ข้อมูลจากโปรแกรมที่เลือกโดยอัตโนมัติ</small></label>')+
      '<label>วันเรียน/สัปดาห์<input name="school_days_per_week" type="number" min="1" max="7" step="1" required value="'+esc(days)+'"></label>'+
      '<label>คาบ/วัน<input name="periods_per_day" type="number" min="0.25" max="20" step="0.25" required value="'+esc(periods)+'" placeholder="เช่น 6"></label>'+
      '<label>นาที/คาบ<input name="minutes_per_period" type="number" min="20" max="120" step="1" required value="'+esc(minutes)+'"></label>'+
      '<label>สัปดาห์เรียน/ปี<input name="instructional_weeks_per_year" type="number" min="1" max="60" step="0.5" required value="'+esc(weeks)+'"></label>'+
      '<input name="is_default" type="hidden" value="'+(isDefault?"1":"0")+'">'+
      '<div class="academic-time-frame-preview span-all" data-time-frame-preview>กรอกข้อมูลครบเพื่อดูความจุเวลาเรียน</div>'+
      '<div class="academic-time-frame-note span-all"><strong>หลักการ:</strong> ทุกโปรแกรมใช้กรอบปกติเป็นค่าเริ่มต้นโดยอัตโนมัติ สร้างกรอบเฉพาะเฉพาะเมื่อจำนวนคาบ/วัน นาที/คาบ หรือจำนวนสัปดาห์ต่างจากปกติ</div>'+
      '<div class="academic-form-actions span-all">'+
        (!isDefault&&!isNew?'<button type="button" class="danger-outline-btn" data-disable-time-frame="'+esc(f.id)+'">ปิดใช้กรอบนี้</button>':'')+
        '<button type="submit" class="primary-btn">'+(isNew?"เพิ่มกรอบเวลาเรียน":"บันทึกการแก้ไข")+'</button>'+
      '</div>'+
    '</form>';
  };

  const frameCards=timeFrames.map(f=>{
    const programName=f.program_name||programs.find(p=>p.id===f.program_id)?.name_th||"";
    const target=f.is_default
      ?'ค่าเริ่มต้นของปี · ใช้กับห้องปกติและโปรแกรมที่ไม่มีกรอบเฉพาะ'
      :'ใช้กับ '+(programName||"โปรแกรมพิเศษ");
    return '<article class="academic-time-frame-card '+(f.is_default?"default-frame":"special-frame")+'">'+
      '<div class="academic-time-frame-card-head"><div><div class="academic-frame-title-line"><strong>'+esc(f.name_th)+'</strong>'+(f.is_default?'<span class="pill success">ค่าเริ่มต้น</span>':'<span class="pill">กรอบเฉพาะ</span>')+(f.code?'<span class="academic-frame-code">'+esc(f.code)+'</span>':'')+'</div><p>'+esc(target)+' · '+Number(f.room_count||0).toLocaleString("th-TH")+' ห้อง</p></div></div>'+
      '<div class="academic-time-frame-summary">'+
        '<article><small>วันเรียน</small><strong>'+frameNumber(f.school_days_per_week)+'</strong><span>วัน/สัปดาห์</span></article>'+
        '<article><small>คาบต่อวัน</small><strong>'+frameNumber(f.periods_per_day)+'</strong><span>คาบ/วัน</span></article>'+
        '<article><small>ความจุรายสัปดาห์</small><strong>'+frameNumber(frameWeekly(f))+'</strong><span>คาบ/สัปดาห์</span></article>'+
        '<article><small>เวลาต่อคาบ</small><strong>'+frameNumber(f.minutes_per_period)+'</strong><span>นาที/คาบ</span></article>'+
        '<article><small>สัปดาห์เรียน</small><strong>'+frameNumber(f.instructional_weeks_per_year)+'</strong><span>สัปดาห์/ปี</span></article>'+
        '<article><small>รองรับได้สูงสุด</small><strong>'+frameNumber(frameCapacity(f))+'</strong><span>ชั่วโมง/ปี</span></article>'+
      '</div>'+
      (canManage?'<details class="academic-frame-edit"><summary>แก้ไขกรอบเวลาเรียน</summary>'+timeFrameForm(f,false,false)+'</details>':'')+
    '</article>';
  }).join("");

  const annualProgramSummary=programs.length
    ?'<div class="annual-frame-program-summary"><strong>โปรแกรมที่เลือกใช้ในปี '+esc(selectedYear&&selectedYear.year_be||"—")+'</strong><div>'+programs.map(p=>'<span>'+esc(p.code||p.name_th)+'</span>').join("")+'</div><p>โปรแกรมที่ไม่มีกรอบเฉพาะจะใช้กรอบปกติด้านล่างโดยอัตโนมัติ</p></div>'
    :'<div class="annual-frame-program-summary empty"><strong>ปีนี้ไม่มีโปรแกรมพิเศษ</strong><p>กำหนดเฉพาะกรอบห้องปกติ แล้วไปขั้นชั้น/ห้องได้ทันที</p></div>';

  return '<section class="academic-page">'+academicNavHtml("time-frames",data)+
    '<section class="panel academic-time-frame-panel '+(defaultFrame?"is-configured":"needs-setup")+'">'+
      '<div class="panel-head"><div><p class="eyebrow">STEP 3 · LEARNING TIME FRAMES</p><h2>กรอบเวลาเรียนของปีการศึกษา '+esc(selectedYear&&selectedYear.year_be||"—")+'</h2><p class="panel-sub">ขั้นนี้อยู่ต่อจาก “โปรแกรมปีนี้” โดยตรง จึงเห็นเฉพาะโปรแกรมที่เลือกใช้ในปีนี้ ไม่ต้องย้อนกลับไปตั้งชื่อหรือเลือกโปรแกรมใหม่</p></div><span class="pill '+(defaultFrame?"success":"warning")+'">'+(defaultFrame?"✓ มีกรอบเริ่มต้น":"รอกำหนดกรอบเริ่มต้น")+'</span></div>'+
      annualProgramSummary+
      (!defaultFrame?'<div class="academic-time-frame-warning"><strong>ยังคำนวณรายวิชา 100% จริงไม่ได้</strong><span>ต้องมีกรอบเวลาเรียนเริ่มต้นอย่างน้อย 1 กรอบก่อน ระบบจึงจะตรวจคาบ/สัปดาห์และชั่วโมง/ปีได้</span></div>':'')+
      '<div class="academic-time-frame-list">'+(frameCards||'<div class="empty-state compact-empty"><div class="empty-icon">⏱</div><h3>ยังไม่มีกรอบเวลาเรียน</h3></div>')+'</div>'+
      (canManage&&!defaultFrame?'<div class="academic-new-frame-box"><h3>สร้างกรอบเวลาเริ่มต้น</h3><p>กรอบนี้เป็นค่าหลักสำหรับห้องปกติ และเป็น fallback ของทุกโปรแกรมในปีนี้</p>'+timeFrameForm(null,true,true)+'</div>':'')+
      (canManage&&defaultFrame&&availablePrograms.length?'<details class="academic-new-frame-box"><summary>＋ เพิ่มกรอบเฉพาะโปรแกรม</summary><p>เลือกเฉพาะโปรแกรมที่เวลาเรียนต่างจากกรอบปกติ</p>'+timeFrameForm(null,true,false)+'</details>':'')+
      (canManage&&defaultFrame&&!availablePrograms.length&&programs.length?'<div class="academic-time-frame-note"><strong>✓ กำหนดกรอบเฉพาะโปรแกรมครบแล้ว</strong><span>โปรแกรมที่เลือกใช้ในปีนี้มีกรอบเฉพาะครบทุกโปรแกรม จึงไม่มีรายการให้เลือกเพิ่ม</span></div>':'')+
      (!canManage?'<div class="academic-shared-settings-lock"><strong>ข้อมูลส่วนกลางของปีการศึกษา</strong><span>ดูได้ตามสิทธิ์ แต่แก้ไขได้เฉพาะ School Admin หรือผู้ได้รับมอบหมายส่วนตั้งค่าพื้นฐานงานวิชาการ</span></div>':'')+
      (defaultFrame?'<div class="academic-next-step-card"><div><span>ขั้นถัดไป</span><strong>ผูกโปรแกรมกับชั้น/ห้อง</strong><p>เมื่อกรอบปกติพร้อมแล้ว ไปกำหนดว่าห้องใดใช้โปรแกรมใด ระบบจะเลือกกรอบเวลาที่ถูกต้องให้อัตโนมัติ</p></div><a class="primary-btn" href="#/academics/classes">ไปชั้น/ห้อง →</a></div>':'')+
    '</section>'+
  '</section>';
}
function academicProgramsHtml(data,timeline){
  const items=(data.programs||[]).filter(p=>p.is_active);
  const selectedItems=(data.year_programs||[]).filter(p=>p.is_active);
  const selectedIds=new Set(selectedItems.map(p=>p.id));
  const canManage=Boolean(data.can_manage_programs);
  const selectedYear=(data.years||[]).find(y=>y.id===data.selected_year_id)||null;
  const programStep=(timeline&&timeline.steps||[]).find(x=>x.step_code==="programs")||null;
  const confirmed=Boolean(data.annual_programs_confirmed||["completed","reused"].includes(programStep&&programStep.status));
  const rows=items.map(p=>{
    const on=selectedIds.has(p.id);
    return '<article class="annual-program-row '+(on?"selected":"")+'">'+
      '<div class="annual-program-identity"><span class="annual-program-mark">'+(p.code?esc(p.code):"★")+'</span><div><strong>'+esc(p.name_th)+'</strong><small>'+(p.name_en?esc(p.name_en):"")+(p.code&&p.name_en?' · ':'')+(p.code?'อักษรย่อ '+esc(p.code):'')+'</small></div></div>'+
      '<div class="annual-program-state"><span class="pill '+(on?"success":"neutral")+'">'+(on?"ใช้ในปีนี้":"ไม่ใช้ปีนี้")+'</span>'+
      (canManage?'<label class="academic-edit-switch compact"><input type="checkbox" data-year-program-toggle="'+esc(p.id)+'" '+(on?"checked":"")+'><span class="switch-track"><i></i></span></label>':'')+
      '</div>'+
    '</article>';
  }).join("");

  const stateHtml=items.length===0
    ?'<div class="academic-program-state success"><span>–</span><div><strong>โรงเรียนยังไม่มีโปรแกรมพิเศษในคลัง</strong><p>หากโรงเรียนมีเฉพาะห้องปกติ สามารถไปกำหนดกรอบเวลาได้เลย ขั้นนี้ไม่นับเป็นงานค้าง</p></div></div>'
    :confirmed
      ?'<div class="academic-program-state success"><span>✓</span><div><strong>ยืนยันโปรแกรมปี '+esc(selectedYear&&selectedYear.year_be||"—")+' แล้ว</strong><p>'+(selectedItems.length?'เลือกใช้ '+selectedItems.length+' โปรแกรม':'ยืนยันแล้วว่าไม่ใช้โปรแกรมพิเศษในปีนี้')+' · หากเปลี่ยนสวิตช์ ระบบจะยกเลิกการยืนยันและให้ตรวจใหม่</p></div><a class="primary-btn compact-btn" href="#/academics/time-frames">ไปกำหนดกรอบเวลา →</a></div>'
      :'<div class="academic-program-state warning"><span>2</span><div><strong>เลือกโปรแกรมที่ใช้จริงในปี '+esc(selectedYear&&selectedYear.year_be||"—")+'</strong><p>ชื่อโปรแกรมมาจากคลังของโรงเรียน ไม่สร้างซ้ำทุกปี เลือกแล้วกดยืนยันเพื่อไปกำหนดกรอบเวลา</p></div>'+(canManage?'<button type="button" class="primary-btn compact-btn" data-confirm-year-programs>ยืนยันรายการปีนี้</button>':'')+'</div>';

  return '<section class="academic-page">'+academicNavHtml("programs",data)+
    '<section class="panel annual-program-panel"><div class="panel-head"><div><p class="eyebrow">STEP 2 · PROGRAMS FOR THIS YEAR</p><h2>โปรแกรมที่ใช้ในปีการศึกษา '+esc(selectedYear&&selectedYear.year_be||"—")+'</h2><p class="panel-sub">เลือกจากคลังโปรแกรมของโรงเรียนก่อนกำหนดกรอบเวลา ชื่อโปรแกรมเป็นข้อมูลแม่แบบของโรงเรียนและไม่สร้างซ้ำรายปี</p></div>'+(canManage?'<button type="button" class="secondary-btn" data-new-program-form>＋ เพิ่มโปรแกรมของโรงเรียน</button>':'')+'</div>'+
      stateHtml+
      '<div class="annual-program-flow-note"><span>คลังโรงเรียน</span><b>→</b><span class="active">เลือกใช้ปีนี้</span><b>→</b><span>กรอบเวลา</span><b>→</b><span>ชั้น/ห้อง</span></div>'+
      (rows?'<div class="annual-program-list">'+rows+'</div>':'<div class="empty-state compact-empty"><div class="empty-icon">⭐</div><h3>ไม่มีโปรแกรมพิเศษในคลังโรงเรียน</h3><p>ห้องปกติไม่ต้องสร้างเป็นโปรแกรม หากต้องการ MEP / MLP หรือโปรแกรมอื่น ให้เพิ่มจากปุ่มด้านบน</p></div>')+
      '<div class="annual-program-master-note"><div><strong>ชื่อโปรแกรมเก็บที่ไหน?</strong><p>อักษรย่อ ชื่อไทย และชื่ออังกฤษเป็นข้อมูลแม่แบบของโรงเรียน จัดการหลักได้ที่ “ตั้งค่าระบบ → คลังโปรแกรม/หลักสูตรพิเศษ” ส่วนหน้านี้มีปุ่มเพิ่มแบบด่วนเพื่อไม่ให้ต้องออกจาก Workflow</p></div>'+(isSchoolAdminContext()?'<a class="secondary-btn compact-btn" href="#/setup">เปิดตั้งค่าระบบ</a>':'')+'</div>'+
    '</section>'+
    (canManage?'<section class="panel academic-form-panel hidden" data-program-form-panel><div class="panel-head"><div><h2 data-program-form-title>เพิ่มโปรแกรมของโรงเรียน</h2><p class="panel-sub">สร้างข้อมูลแม่แบบครั้งเดียว แล้วระบบจะเลือกใช้กับปี '+esc(selectedYear&&selectedYear.year_be||"—")+' ให้อัตโนมัติหลังบันทึก</p></div></div><form id="academic-program-form" class="academic-form academic-form-3" data-id=""><label>อักษรย่อ<input name="code" maxlength="30" placeholder="เช่น MEP"></label><label>ชื่อภาษาไทย <span class="required-mark">*</span><input name="name_th" required placeholder="เช่น โครงการจัดการเรียนการสอนโดยใช้ภาษาอังกฤษเป็นสื่อ"></label><label>ชื่อภาษาอังกฤษ<input name="name_en" placeholder="เช่น Mini English Program"></label><div class="academic-form-actions span-all"><button type="button" class="secondary-btn" data-reset-program-form>ล้าง</button><button type="submit" class="primary-btn">บันทึกและเลือกใช้ปีนี้</button></div></form></section>':'')+
  '</section>';
}
function academicClassesHtml(data){
  const allItems=data.classes||[],canManage=Boolean(data.can_manage_classes),year=academicSelectedYear(data);
  const items=allItems.filter(x=>x.source_type==="lec"&&x.is_active!==false);
  const classStageDefinitions=[
    {key:"K",label:"อนุบาล",match:code=>/^K[1-3]$/.test(code)},
    {key:"PLOW",label:"ประถมต้น",match:code=>/^P[1-3]$/.test(code)},
    {key:"PUP",label:"ประถมปลาย",match:code=>/^P[4-6]$/.test(code)},
    {key:"MLOW",label:"ม.ต้น",match:code=>/^M[1-3]$/.test(code)},
    {key:"MUP",label:"ม.ปลาย",match:code=>/^M[4-6]$/.test(code)}
  ];
  const classStageKey=item=>{
    const code=academicGradeCode(item&&item.grade_label);
    const stage=classStageDefinitions.find(x=>x.match(code));
    return stage?stage.key:"";
  };
  const stageCounts={};
  items.forEach(x=>{
    const key=classStageKey(x);
    if(key)stageCounts[key]=(stageCounts[key]||0)+1;
  });
  const availableStages=classStageDefinitions.filter(x=>stageCounts[x.key]>0);
  if(!state.classStageFilter||!stageCounts[state.classStageFilter]){
    state.classStageFilter=availableStages[0]&&availableStages[0].key||"";
  }
  const currentStage=availableStages.find(x=>x.key===state.classStageFilter)||null;
  const totalNormal=items.filter(x=>!x.program_id);
  const totalSpecial=items.filter(x=>Boolean(x.program_id));
  const totalProgramIds=new Set(totalSpecial.map(x=>x.program_id).filter(Boolean));
  const visibleItems=currentStage?items.filter(x=>classStageKey(x)===currentStage.key):items;
  const normal=visibleItems.filter(x=>!x.program_id);
  const special=visibleItems.filter(x=>Boolean(x.program_id));
  const activePrograms=(data.year_programs||[]).filter(p=>p.is_active);
  const programOptions=(selected)=>'<option value="">ห้องปกติ / ไม่ระบุโปรแกรม</option>'+activePrograms.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===selected?"selected":"")+'>'+esc(p.name_th)+(p.code?' ('+esc(p.code)+')':'')+'</option>').join("");
  const roomCard=(c,specialRoom)=>'<article class="academic-room-card '+(specialRoom?"special":"normal")+'" data-class-card="'+esc(c.id)+'">'+
    '<div class="academic-room-icon">'+(specialRoom?"⭐":"🏫")+'</div>'+
    '<div class="academic-room-copy"><strong>'+esc(shortGrade(c.grade_label))+'/'+esc(c.section_label)+'</strong><small>'+esc(c.grade_label)+' · ข้อมูลจาก LEC</small>'+(specialRoom?'<span class="academic-room-program">'+esc(c.program_name||"โปรแกรมพิเศษ")+'</span>':'<span class="academic-room-program muted">ห้องปกติ</span>')+'</div>'+
    (canManage&&activePrograms.length?'<div class="academic-room-program-editor"><select data-class-program-select="'+esc(c.id)+'" disabled aria-label="กำหนดโปรแกรม '+esc(shortGrade(c.grade_label))+'/'+esc(c.section_label)+'">'+programOptions(c.program_id||"")+'</select><small data-class-save-status="'+esc(c.id)+'"></small></div>':'')+
  '</article>';

  const normalGrouped={};
  normal.forEach(x=>{(normalGrouped[x.grade_label]||(normalGrouped[x.grade_label]=[])).push(x);});
  const normalGroups=Object.keys(normalGrouped).sort((x,y)=>academicGradeOrder(x)-academicGradeOrder(y)||x.localeCompare(y,"th")).map(grade=>
    '<section class="academic-room-grade"><div class="academic-room-grade-head"><strong>'+esc(grade)+'</strong><span>'+normalGrouped[grade].length+' ห้อง</span></div><div class="academic-room-grid">'+normalGrouped[grade].map(c=>roomCard(c,false)).join("")+'</div></section>'
  ).join("");

  const byProgram={};
  special.forEach(x=>{
    const key=x.program_id||"";
    if(!byProgram[key])byProgram[key]={name:x.program_name||"โปรแกรมพิเศษ",rooms:[]};
    byProgram[key].rooms.push(x);
  });
  const specialGroups=Object.values(byProgram).sort((x,y)=>String(x.name).localeCompare(String(y.name),"th")).map(group=>
    '<section class="academic-program-room-group"><div class="academic-program-room-head"><div><span>⭐</span><div><strong>'+esc(group.name)+'</strong><small>'+group.rooms.length+' ห้องที่กำหนดโปรแกรมนี้</small></div></div></div><div class="academic-room-grid">'+group.rooms.sort((x,y)=>academicGradeOrder(x.grade_label)-academicGradeOrder(y.grade_label)||String(x.section_label).localeCompare(String(y.section_label),"th")).map(c=>roomCard(c,true)).join("")+'</div></section>'
  ).join("");

  const gradeTabsHtml=availableStages.length?'<nav class="academic-grade-tabs academic-stage-tabs" aria-label="เลือกช่วงชั้น">'+availableStages.map(stage=>'<button type="button" class="'+(state.classStageFilter===stage.key?"active":"")+'" data-class-stage-tab="'+esc(stage.key)+'">'+esc(stage.label)+' <span>'+stageCounts[stage.key]+'</span></button>').join("")+'</nav>':'';

  const sourceNotice='<div class="academic-class-source-note"><span>🔗</span><div><strong>ชั้น/ห้องมาจากระบบนักเรียน LEC เท่านั้น</strong><p>หน้านี้ไม่สามารถสร้างห้องใหม่เองได้ หากต้องการเพิ่มห้อง ให้ปรับข้อมูลนักเรียน/ห้องใน LEC แล้วนำเข้าระบบนักเรียน จากนั้นห้องจะปรากฏที่นี่อัตโนมัติ</p></div></div>';

  const editSwitch=canManage&&activePrograms.length?'<section class="academic-program-edit-guard"><div><strong>โหมดกำหนดโปรแกรม</strong><p>ปิดไว้เป็นค่าเริ่มต้นเพื่อป้องกันการเปลี่ยนห้องผิด เปิดเมื่อต้องการแก้ไข แล้วเลือกโปรแกรมจากแต่ละห้อง ระบบจะบันทึกทันที</p></div><label class="academic-edit-switch"><input type="checkbox" data-class-program-edit-switch '+(state.classProgramEditMode?"checked":"")+'><span class="switch-track"><i></i></span><b data-class-program-edit-label>'+(state.classProgramEditMode?"เปิด":"ปิด")+'</b></label></section><div class="academic-program-edit-warning hidden" data-class-program-edit-warning><strong>กำลังอยู่ในโหมดแก้ไขการจัดโปรแกรมห้องเรียน</strong><span>ทุกการเปลี่ยนโปรแกรมจะบันทึกทันที และโหมดนี้จะปิดอัตโนมัติเมื่อออกจากหน้า/โหลดใหม่</span></div>':'';

  return '<section class="academic-page">'+academicNavHtml("classes",data)+
    '<section class="panel academic-class-overview"><div class="panel-head"><div><p class="eyebrow">CLASS SECTIONS · LEC SOURCE</p><h2>ชั้น/ห้องจากระบบนักเรียน</h2><p class="panel-sub">'+(year?'ปีการศึกษา '+esc(year.year_be):'ยังไม่ได้เลือกปีการศึกษา')+' · ใช้ข้อมูลห้องที่พบจากนักเรียนใน LEC เป็นข้อมูลต้นทาง</p></div><span class="pill success">'+items.length+' ห้องจาก LEC</span></div>'+
      '<div class="academic-class-control-grid">'+sourceNotice+editSwitch+'</div>'+
      '<div class="academic-class-stat-grid"><article><small>ห้องทั้งหมด</small><strong>'+items.length+'</strong><span>ห้อง</span></article><article><small>ห้องปกติ</small><strong>'+totalNormal.length+'</strong><span>ห้อง</span></article><article><small>โปรแกรมพิเศษ</small><strong>'+totalSpecial.length+'</strong><span>ห้อง</span></article><article><small>โปรแกรมที่ใช้</small><strong>'+totalProgramIds.size+'</strong><span>โปรแกรม</span></article></div>'+
    '</section>'+
    gradeTabsHtml+
    '<section class="academic-class-filter-summary">'+(currentStage?'<strong>'+esc(currentStage.label)+'</strong><span>'+visibleItems.length+' ห้องจาก LEC ในช่วงชั้นนี้</span>':'<strong>ยังไม่มีข้อมูลช่วงชั้น</strong><span>0 ห้องจาก LEC</span>')+'</section>'+
    '<section class="academic-class-layout">'+
      '<section class="panel academic-class-section normal"><div class="panel-head"><div><p class="eyebrow">GENERAL ROOMS</p><h2>ห้องปกติ</h2><p class="panel-sub">ห้องจาก LEC ที่ยังไม่ได้กำหนดหลักสูตร/โครงการ/โปรแกรมพิเศษ</p></div><span class="pill">'+normal.length+' ห้อง</span></div>'+
        (normalGroups||'<div class="empty-state compact-empty"><div class="empty-icon">✓</div><h3>ไม่มีห้องปกติที่รอกำหนด</h3></div>')+
      '</section>'+
      '<section class="panel academic-class-section special"><div class="panel-head"><div><p class="eyebrow">SPECIAL PROGRAM ROOMS</p><h2>หลักสูตร / โครงการ / โปรแกรมพิเศษ</h2><p class="panel-sub">เมื่อกำหนดโปรแกรมให้ห้อง ห้องนั้นจะแยกมาแสดงในส่วนนี้อัตโนมัติ</p></div><span class="pill">'+special.length+' ห้อง</span></div>'+
        (specialGroups||'<div class="empty-state compact-empty"><div class="empty-icon">⭐</div><h3>ยังไม่มีห้องโปรแกรมพิเศษ</h3><p>'+(activePrograms.length?'เปิด “โหมดกำหนดโปรแกรม” แล้วเลือกโปรแกรมจากห้องปกติ':'ไปขั้น “โปรแกรมปีนี้” เลือกโปรแกรมก่อน แล้วจึงกำหนดว่าห้องใดอยู่ในโปรแกรมนั้น')+'</p></div>')+
      '</section>'+
    '</section>'+
    (!activePrograms.length&&canManage?'<section class="notice"><strong>ยังไม่มีโปรแกรมพิเศษที่ใช้งาน</strong><br>ปีนี้ยังไม่ได้เลือกโปรแกรมพิเศษ หากมี MEP / MLP / ห้องพิเศษ ให้ย้อนหนึ่งขั้นไป “โปรแกรมปีนี้” แล้วเลือกก่อนกำหนดห้อง</section>':'')+
    (!items.length?'<section class="notice warning"><strong>ยังไม่พบชั้น/ห้องจาก LEC ในปีการศึกษานี้</strong><br>ให้นำเข้าข้อมูลนักเรียนจาก LEC ก่อน ระบบจะสร้างรายการห้องจากข้อมูลนักเรียนโดยอัตโนมัติ</section>':'')+
    (items.length?'<div class="academic-next-step-card"><div><span>ขั้นถัดไป</span><strong>จัดรายวิชาและเวลาเรียน</strong><p>เมื่อชั้น/ห้องพร้อมแล้ว ไปกำหนดรายวิชา ชั่วโมง/ปี และคาบ/สัปดาห์ของแต่ละระดับชั้น/โปรแกรมให้ครบตามกรอบเวลาเรียน</p></div><a class="primary-btn" href="#/academics/subjects">ไปหลักสูตร/เวลาเรียน →</a></div>':'')+
  '</section>';
}
function academicSubjectsHtml(data,timeline){
  const canManage=Boolean(data.can_manage_subjects),canApprove=Boolean(data.can_approve_subjects),canEdit=canManage&&Boolean(state.subjectEditMode),year=academicSelectedYear(data),preset=state.academicPreset||{};
  const readiness=state.curriculumReadiness||{groups:[],exclusions:[],total_groups:0,confirmed_groups:0,groups_with_courses:0};
  const classes=(data.classes||[]).filter(x=>x.source_type==="lec"&&x.is_active!==false);
  const allCourses=data.courses||[];
  const activeCourses=allCourses.filter(c=>c.is_active!==false);
  const programs=(data.year_programs||[]).filter(p=>p.is_active);
  const actualPrograms=programs.filter(p=>classes.some(c=>c.program_id===p.id));
  if(state.subjectProgramId&&!actualPrograms.some(p=>p.id===state.subjectProgramId))state.subjectProgramId="";
  const selectedProgram=actualPrograms.find(p=>p.id===state.subjectProgramId)||null;
  const programShortName=p=>String(p&&p.code||p&&p.name_th||"โปรแกรมพิเศษ");
  const targetLabel=selectedProgram?programShortName(selectedProgram):"ห้องปกติ";
  const targetClasses=classes.filter(c=>selectedProgram?c.program_id===selectedProgram.id:!c.program_id);
  const supportedGradeSet=new Set((preset.supported_grades||[]).map(g=>g.grade_code));
  const targetGrades=(targetClasses.length
    ?Array.from(new Set(targetClasses.map(c=>c.grade_label).filter(Boolean)))
    :(preset.supported_grades||[]).map(g=>g.grade_label).filter(Boolean))
    .filter(g=>supportedGradeSet.has(academicGradeCode(g)))
    .sort((x,y)=>academicGradeOrder(x)-academicGradeOrder(y)||x.localeCompare(y,"th"));
  const targetGradeCodes=targetGrades.map(g=>academicGradeCode(g)).filter(Boolean);
  if(!targetGradeCodes.includes(state.academicPresetGrade))state.academicPresetGrade=targetGradeCodes[0]||"";
  const gradeCode=state.academicPresetGrade||"";
  const gradeLabel=gradeCode?academicGradeLabelFromCode(gradeCode):"";
  const scope=["core","additional","activity"].includes(state.subjectCatalogScope)?state.subjectCatalogScope:"core";
  state.subjectCatalogScope=scope;
  const scopeLabel=({core:"รายวิชาพื้นฐาน",additional:"รายวิชาเพิ่มเติม",activity:"กิจกรรมพัฒนาผู้เรียน"})[scope]||"รายวิชาพื้นฐาน";
  const workspaceView=["selected","library"].includes(state.subjectWorkspaceView)?state.subjectWorkspaceView:"selected";
  state.subjectWorkspaceView=workspaceView;
  const setupTab=["target","grade","type"].includes(state.subjectSetupTab)?state.subjectSetupTab:"target";
  state.subjectSetupTab=setupTab;
  const mainView=["manage","overview"].includes(state.subjectMainView)?state.subjectMainView:"manage";
  state.subjectMainView=mainView;
  const targetRooms=targetClasses.filter(c=>c.grade_label===gradeLabel)
    .sort((a,b)=>String(a.section_label||"").localeCompare(String(b.section_label||""),"th",{numeric:true}));
  const copyYears=(data.years||[]).filter(y=>year&&y.id!==year.id&&Number(y.year_be)<Number(year.year_be))
    .sort((a,b)=>Number(b.year_be)-Number(a.year_be));
  if(state.subjectCopyYearId&&!copyYears.some(y=>y.id===state.subjectCopyYearId))state.subjectCopyYearId="";
  if(!state.subjectCopyYearId&&copyYears.length)state.subjectCopyYearId=copyYears[0].id;
  const typeLabel={basic:"รายวิชาพื้นฐาน",additional:"รายวิชาเพิ่มเติม",activity:"กิจกรรมพัฒนาผู้เรียน",other:"อื่น ๆ"};
  const subtypeLabel={
    elective_free:"เลือกเสรี",
    career:"อาชีพ",
    language:"ภาษา",
    program_specific:"เฉพาะโปรแกรม",
    local:"ท้องถิ่น",
    special_focus:"จุดเน้นพิเศษ",
    other_additional:"เพิ่มเติมอื่น ๆ",
    guidance:"แนะแนว",
    student_activity:"กิจกรรมนักเรียน",
    scout:"ลูกเสือ",
    guide:"เนตรนารี",
    red_cross_youth:"ยุวกาชาด",
    club:"ชุมนุม",
    social_public_benefit:"กิจกรรมเพื่อสังคมและสาธารณประโยชน์",
    school_additional_activity:"กิจกรรมเพิ่มเติมของสถานศึกษา",
    other_activity:"กิจกรรมอื่น ๆ"
  };
  const logicalKey=x=>{
    const code=String(x.subject_code||"").trim().toLowerCase(),name=String(x.subject_name||x.name_th||"").trim().toLowerCase(),type=x.subject_type||"";
    if(type==="activity"&&code)return "activity|"+code+"|"+name;
    if(code)return "code|"+code;
    return "name|"+type+"|"+name;
  };

  const excludedIds=new Set((readiness.exclusions||[])
    .filter(x=>selectedProgram&&x.program_id===selectedProgram.id&&x.grade_code===gradeCode)
    .map(x=>x.subject_id));
  const baseInherited=selectedProgram
    ?activeCourses.filter(c=>c.grade_code===gradeCode&&!c.program_id&&(c.subject_type==="basic"||c.subject_type==="activity")&&!excludedIds.has(c.subject_id))
    :[];
  const baseProgramSourceBySubjectId=new Map(
    activeCourses
      .filter(c=>c.grade_code===gradeCode&&!c.program_id&&(c.subject_type==="basic"||c.subject_type==="activity"))
      .map(c=>[c.subject_id,c])
  );
  const directCourses=activeCourses.filter(c=>c.grade_code===gradeCode&&c.program_id===(selectedProgram?selectedProgram.id:null));
  const merged=new Map();
  baseInherited.forEach(c=>merged.set(logicalKey(c),{...c,_origin:"inherited"}));
  directCourses.forEach(c=>merged.set(logicalKey(c),{...c,_origin:"direct"}));
  const selectedCourses=Array.from(merged.values()).sort((x,y)=>Number(x.sort_order||0)-Number(y.sort_order||0)||String(x.subject_name||"").localeCompare(String(y.subject_name||""),"th"));
  // ฐานรายวิชาโรงเรียนแสดงทุกรายวิชาของระดับชั้น ไม่ใช้ตัวกรองประเภทจากคลัง
  const shownCourses=selectedCourses;
  const subjectWorkspace=state.subjectWorkspaceData||{parallel_groups:[],status:null,subject_sources:[]};
  const parallelGroups=subjectWorkspace.parallel_groups||[];
  const sourceBySubjectId=new Map((subjectWorkspace.subject_sources||[]).map(x=>[x.subject_id,x]));
  const courseTimeById=new Map(((data.course_time_overview&&data.course_time_overview.items)||[]).map(x=>[x.course_id,x]));
  const parallelByCourseId=new Map();
  parallelGroups.forEach(g=>(g.members||[]).forEach(m=>parallelByCourseId.set(m.course_id,g)));
  const groupEligibleCourses=shownCourses.filter(c=>c._origin==="direct"&&!parallelByCourseId.has(c.id));
  const selectedKeys=new Set(selectedCourses.map(logicalKey));

  const allCatalog=(preset.items||[]).filter(x=>x.grade_code===gradeCode);
  // คลังกลางแสดงเฉพาะรายการส่วนกลางที่ยังไม่ได้อยู่ในหลักสูตรบริบทนี้
  // เมื่อเพิ่มแล้วให้ซ่อนทันที เพื่อลดรายการซ้ำระหว่าง “หลักสูตรของโรงเรียน” กับ “คลังกลาง”
  const catalogMatches=x=>
    scope==="core"
      ?x.subject_type==="basic"&&x.is_national_core===true
      :x.subject_type===scope;
  const centralCatalog=allCatalog
    .filter(catalogMatches)
    .filter(x=>!selectedKeys.has(logicalKey(x)));
  const centralItemKeys=new Set(
    allCatalog
      .filter(x=>(x.subject_type==="basic"&&x.is_national_core===true)||x.subject_type==="activity")
      .map(logicalKey)
  );
  const centralActivityCodeCounts=new Map();
  allCatalog.filter(x=>x.subject_type==="activity"&&x.subject_code).forEach(x=>{
    const key=String(x.subject_code).trim().toLowerCase();
    centralActivityCodeCounts.set(key,(centralActivityCodeCounts.get(key)||0)+1);
  });
  const activityCodeCounts=new Map();
  selectedCourses.filter(c=>c.subject_type==="activity"&&c.subject_code).forEach(c=>{
    const key=String(c.subject_code).trim().toLowerCase();
    activityCodeCounts.set(key,(activityCodeCounts.get(key)||0)+1);
  });

  const selectedCardHtml=c=>{
    const inherited=c._origin==="inherited";
    const baseProgramSource=selectedProgram&&c._origin==="direct"
      ?baseProgramSourceBySubjectId.get(c.subject_id)||null
      :null;
    const isProgramTimeOverride=Boolean(baseProgramSource);
    const pg=parallelByCourseId.get(c.id)||null;
    const canGroup=canEdit&&!inherited&&!pg;
    const isCentralItem=centralItemKeys.has(logicalKey(c));
    const sourceInfo=sourceBySubjectId.get(c.subject_id)||{};
    const sourceKind=sourceInfo.source_kind||(isCentralItem?"official_central":"school_local");
    const subtypeText=subtypeLabel[sourceInfo.subject_subtype]||"";
    const timeInfo=courseTimeById.get(c.id)||null;
    const standard=timeInfo&&(timeInfo.standard_current||timeInfo.standard_snapshot)||null;
    const standardText=academicStandardTimeSummary(standard);
    const schoolText=academicSchoolTimeSummary(c,standard);
    const schoolTimeMissing=schoolText==="ยังไม่กำหนด";
    const schoolTimeLink=canEdit&&!inherited&&schoolTimeMissing?'<button type="button" class="subject-time-inline-link" data-edit-subject-time="'+esc(c.id)+'">กำหนดเวลาเรียน →</button>':'';
    return '<article data-subject-course-card="'+esc(c.id)+'" class="subject-selected-card '+(pg?"in-parallel-group":"")+' '+(timeInfo&&timeInfo.time_customized?"time-customized":"")+'">'+
      (canGroup&&state.subjectParallelSelectionMode?'<label class="subject-group-check" title="เลือกเพื่อรวมเป็นกลุ่มเวลาเดียวกัน"><input type="checkbox" data-parallel-course="'+esc(c.id)+'"><span></span></label>':'')+
      '<div class="subject-card-main"><div class="subject-code-box">'+esc(c.subject_code||"—")+'</div><div class="subject-card-copy"><strong>'+esc(c.subject_name)+'</strong><small>'+(c.learning_area?esc(c.learning_area):esc(typeLabel[c.subject_type]||"อื่น ๆ"))+(subtypeText?' · '+esc(subtypeText):'')+'</small></div></div>'+
      (standard?'<div class="subject-time-compare"><div><small>มาตรฐานกลางขั้นต่ำ</small><strong>'+esc(standardText||"ไม่กำหนด")+'</strong></div><div><small>โรงเรียนใช้</small><strong>'+esc(schoolText)+'</strong>'+schoolTimeLink+'</div></div>':'<div class="subject-time-compare single"><div><small>เวลาเรียนของโรงเรียน</small><strong>'+esc(schoolText)+'</strong>'+schoolTimeLink+'</div></div>')+
      '<div class="subject-card-action">'+
        (sourceKind==="official_central"?'<span class="subject-origin central-core">คลังกลาง</span>':'')+
        (academicTimeTemplateDiffers(timeInfo)?'<span class="subject-origin time-revision">มาตรฐานกลางมีการปรับ</span>':'')+
        (timeInfo&&timeInfo.time_customized?'<span class="subject-origin time-override">ปรับจากมาตรฐาน</span>':standard?'<span class="subject-origin time-standard">เวลาเรียนตามมาตรฐาน</span>':'')+
        (sourceKind==="shared_catalog"?'<span class="subject-origin shared-catalog">คลังร่วม'+(sourceInfo.shared_source_school?' · '+esc(sourceInfo.shared_source_school):'')+(Number(sourceInfo.shared_usage_count||0)>0?' · '+Number(sourceInfo.shared_usage_count).toLocaleString("th-TH")+' รร.':'')+'</span>':'')+
        (sourceKind==="school_local"?'<span class="subject-origin school-local">โรงเรียนสร้างเอง'+(sourceInfo.source_shared_subject_id?' · เผยแพร่คลังร่วม':'')+'</span>':'')+
        (pg?'<span class="subject-origin grouped">กลุ่ม '+esc(pg.name)+' · นับ '+Number(pg.weekly_periods||0).toLocaleString("th-TH")+' คาบ</span>':'')+
        (pg&&canEdit&&!inherited?'<button type="button" class="text-btn compact-btn parallel-leave-btn" data-remove-parallel-course="'+esc(c.id)+'" data-parallel-group-id="'+esc(pg.id)+'" data-parallel-group-name="'+esc(pg.name)+'" data-parallel-member-count="'+Number((pg.members||[]).length)+'">ออกจากกลุ่ม</button>':'')+
        (!pg&&c.subject_type==="activity"&&c.subject_code&&(activityCodeCounts.get(String(c.subject_code).trim().toLowerCase())||0)>1?'<span class="subject-origin grouped">รหัสเดียวกัน · นับรวม 1 ช่องเวลา</span>':'')+
        (inherited?'<span class="subject-origin inherited">ใช้เวลาห้องปกติเป็นค่าเริ่มต้น</span>':'')+
        (inherited&&canEdit&&selectedProgram?'<button type="button" class="secondary-btn compact-btn subject-time-btn" data-create-program-time-override="'+esc(c.id)+'">ปรับเวลาเฉพาะ '+esc(programShortName(selectedProgram))+'</button>':'')+
        (isProgramTimeOverride?'<span class="subject-origin time-override">เวลาเฉพาะ '+esc(programShortName(selectedProgram))+'</span>':'')+
        (canEdit&&!inherited&&!schoolTimeMissing?'<button type="button" class="secondary-btn compact-btn subject-time-btn" data-edit-subject-time="'+esc(c.id)+'">แก้เวลาเรียน</button>':'')+
        (isProgramTimeOverride&&canEdit?'<button type="button" class="text-btn compact-btn" data-restore-program-time="'+esc(c.id)+'">กลับไปใช้เวลาห้องปกติ</button>':'')+
        (canEdit&&c.subject_type!=="basic"?'<button type="button" class="secondary-btn compact-btn" data-edit-school-library-subject="'+esc(c.subject_id)+'" data-school-subject-code="'+esc(c.subject_code||"")+'" data-school-subject-name="'+esc(c.subject_name||"")+'" data-school-subject-area="'+esc(c.learning_area||"")+'" data-school-subject-type="'+esc(c.subject_type||"")+'" data-school-subject-subtype="'+esc(sourceInfo.subject_subtype||"")+'">แก้ไขในคลัง รร.</button>':'')+
        (canEdit&&!isProgramTimeOverride?'<button type="button" class="subject-remove-btn" data-remove-curriculum-subject="'+esc(c.id)+'">'+(inherited?"นำออกจากโปรแกรม":"นำออก")+'</button>':'')+
      '</div>'+
      (!inherited?'<div class="subject-time-editor-slot" data-subject-time-slot="'+esc(c.id)+'"></div>':'')+
    '</article>';
  };
  const selectedByType={
    basic:shownCourses.filter(c=>c.subject_type==="basic"),
    additional:shownCourses.filter(c=>c.subject_type==="additional"),
    activity:shownCourses.filter(c=>c.subject_type==="activity"),
    other:shownCourses.filter(c=>c.subject_type==="other")
  };
  const selectedGroupHtml=(type,title,note)=>'<section class="subject-type-section"><div class="subject-type-head"><div><h3>'+title+'</h3><p>'+note+'</p></div><span>'+selectedByType[type].length+' รายการ</span></div>'+
    (selectedByType[type].length?'<div class="subject-selected-list">'+selectedByType[type].map(selectedCardHtml).join("")+'</div>':'<div class="subject-type-empty">ยังไม่มีรายการในหมวดนี้</div>')+
  '</section>';

  const centralRows=workspaceView==="library"?centralCatalog.map(x=>{
    const isSelected=false;
    const activityCode=String(x.subject_code||"").trim().toLowerCase();
    const isMultiActivity=x.subject_type==="activity"&&activityCode&&(centralActivityCodeCounts.get(activityCode)||0)>1;
    const centralTime=academicStandardTimeSummary(x.standard_time);
    return '<article class="subject-library-card '+(isSelected?"is-selected":"")+'" data-subject-library-item data-search-text="'+esc(((x.subject_code||"")+" "+x.subject_name+" "+(x.learning_area||"")+" "+centralTime+" คลังกลาง").toLowerCase())+'">'+
      '<div class="subject-library-source central">คลังกลาง</div>'+
      '<div class="subject-card-main"><div class="subject-code-box">'+esc(x.subject_code||"—")+'</div><div class="subject-card-copy"><strong>'+esc(x.subject_name)+'</strong><small>'+esc(typeLabel[x.subject_type]||"อื่น ๆ")+(x.learning_area?' · '+esc(x.learning_area):'')+(x.term_no?' · ภาคเรียนที่ '+esc(x.term_no):' · รายปี')+'</small>'+(centralTime?'<span class="subject-central-time"><b>มาตรฐานเวลา</b> '+esc(centralTime)+(x.standard_time&&x.standard_time.basis_weeks?' · ฐาน '+esc(x.standard_time.basis_weeks)+' สัปดาห์/'+(x.standard_time.period_scope==="term"?"ภาค":"ปี"):'')+(x.standard_time&&x.standard_time.is_flexible?' · ปรับได้ตามบริบท':'')+'</span>':'')+(isMultiActivity?'<span class="subject-library-multi">รหัสเดียวกัน · เลือกได้หลายรายการ</span>':'')+'</div></div>'+
      (isSelected
        ?'<span class="subject-library-used">✓ อยู่ในหลักสูตรแล้ว</span>'
        :canEdit?'<button type="button" class="subject-add-btn" data-add-central-subject="'+esc(x.id||'')+'">＋ เพิ่ม</button>':'')+
    '</article>';
  }).join(""):"";

  const subjectReadiness=state.subjectReadiness||{groups:[],total_groups:0,completed_groups:0,progress_percent:0,coverage_percent:0};
  const readinessGroups=subjectReadiness.groups||[];
  const confirmationGroups=readiness.groups||[];
  const groupFor=(code,programId)=>readinessGroups.find(g=>g.grade_code===code&&(g.program_id||"")===(programId||""))||null;
  const confirmationGroupFor=(code,programId)=>confirmationGroups.find(g=>g.grade_code===code&&(g.program_id||"")===(programId||""))||null;
  const confirmationStateFor=(code,programId)=>{
    const status=confirmationGroupFor(code,programId)?.status||"";
    return status==="confirmed"?"confirmed":status==="ready_to_confirm"?"ready":"";
  };
  const targetConfirmationState=programId=>{
    const groups=confirmationGroups.filter(g=>(g.program_id||"")===(programId||""));
    if(!groups.length)return "";
    if(groups.every(g=>g.status==="confirmed"))return "confirmed";
    if(groups.every(g=>g.status==="confirmed"||g.status==="ready_to_confirm")&&groups.some(g=>g.status==="ready_to_confirm"))return "ready";
    return "";
  };
  const groupHours=g=>{
    const recorded=Math.max(0,Number(g&&g.scheduled_hours_total||0));
    const integrated=Math.max(0,Number(g&&g.integrated_activity_hours||0));
    const weeklyUsed=Math.max(0,Number(g&&g.weekly_periods_total||0));
    const weeklyCapacity=Math.max(0,Number(g&&g.periods_per_week_capacity||0));
    const minutesPerPeriod=Math.max(0,Number(g&&g.minutes_per_period||0));
    const weeksPerYear=Math.max(0,Number(g&&g.instructional_weeks_per_year||0));
    const hasScheduleBasis=weeklyCapacity>0&&minutesPerPeriod>0&&weeksPerYear>0;
    const derivedCapacity=hasScheduleBasis
      ?weeklyCapacity*(minutesPerPeriod/60)*weeksPerYear
      :0;
    const total=Math.max(0,Number(g&&(g.schedule_capacity_hours??derivedCapacity)||0));
    const arranged=hasScheduleBasis
      ?weeklyUsed*(minutesPerPeriod/60)*weeksPerYear
      :recorded;
    const gap=total-arranged;
    const progress=total>0?Math.max(0,Math.min(100,arranged*100/total)):0;
    const weeklyGap=weeklyCapacity-weeklyUsed;
    return {
      arranged,total,gap,progress,recorded,integrated,weeklyUsed,weeklyCapacity,weeklyGap,
      minutesPerPeriod,weeksPerYear,recordedMismatch:Math.abs(recorded-arranged)>.001,over:gap<-.001
    };
  };
  const targetProgress=programId=>{
    const groups=readinessGroups.filter(g=>(g.program_id||"")===(programId||""));
    const sums=groups.reduce((a,g)=>{
      const h=groupHours(g);
      a.arranged+=h.arranged;
      a.total+=h.total;
      return a;
    },{arranged:0,total:0});
    const raw=sums.total>0?sums.arranged*100/sums.total:0;
    return {progress:Math.max(0,Math.min(100,raw)),over:sums.total>0&&sums.arranged>sums.total+.001};
  };
  const progressChoice=(attrs,label,pct,active,metaHtml="",over=false,confirmation="",showStatus=false)=>{
    const progress=Math.max(0,Math.min(100,Number(pct)||0));
    const confirmed=confirmation==="confirmed"&&!over;
    const ready=confirmation==="ready"&&!over;
    const visualProgress=over||confirmed||ready?100:progress;
    const stateClass=over?"is-over":confirmed?"is-confirmed":ready?"is-pending":progress<=0?"is-empty":"is-working";
    const stateText=over
      ?"เกินกรอบ"
      :confirmed
        ?(showStatus?"✓ ยืนยันแล้ว":"ยืนยันแล้ว")
        :ready
          ?(showStatus?"! รอยืนยัน":"รอยืนยัน")
          :progress<=0
            ?"ยังไม่เริ่ม"
            :"กำลังจัด "+Math.round(progress)+"%";
    const accessible=label+" · "+stateText;
    return '<button type="button" class="curriculum-status-tile '+(showStatus?"is-grade ":"is-target ")+(metaHtml?"has-meta ":"")+(active?"is-selected ":"")+stateClass+'" style="--tile-progress:'+visualProgress+'%" '+attrs+' aria-label="'+esc(accessible)+'" title="'+esc(accessible)+'">'+
      '<span class="curriculum-status-tile__body"><strong class="curriculum-status-tile__label">'+esc(label)+'</strong><small class="curriculum-status-tile__state">'+esc(stateText)+'</small></span>'+
      '<span class="curriculum-status-tile__track" aria-hidden="true"><i></i></span>'+
      metaHtml+
    '</button>';
  };
  const formatGradeHours=v=>Number(v||0).toLocaleString("th-TH",{maximumFractionDigits:1});
  const formatGradePeriods=v=>Number(v||0).toLocaleString("th-TH",{maximumFractionDigits:2});
  const currentGradeHours=groupHours(groupFor(gradeCode,selectedProgram?selectedProgram.id:""));
  const currentGradeConsistencyIssues=shownCourses.map(c=>{
    if(c.annual_hours==null||currentGradeHours.minutesPerPeriod<=0||currentGradeHours.weeksPerYear<=0)return null;
    const timeInfo=courseTimeById.get(c.id)||null;
    const standard=timeInfo&&(timeInfo.standard_current||timeInfo.standard_snapshot)||null;
    if(standard&&(standard.time_mode==="integrated"||standard.period_scope==="term"))return null;
    const weeklyValues=(c.term_plans||[])
      .map(x=>x.weekly_periods==null?null:Number(x.weekly_periods))
      .filter(x=>Number.isFinite(x));
    if(!weeklyValues.length)return null;
    const uniqueWeekly=[...new Set(weeklyValues.map(x=>Number(x.toFixed(4))))];
    if(uniqueWeekly.length!==1)return null;
    const weekly=uniqueWeekly[0];
    const annual=Number(c.annual_hours);
    const expected=weekly*(currentGradeHours.minutesPerPeriod/60)*currentGradeHours.weeksPerYear;
    if(!Number.isFinite(annual)||Math.abs(annual-expected)<.01)return null;
    return {name:c.subject_name||c.name_th||c.subject_code||"รายวิชา",annual,weekly,expected};
  }).filter(Boolean);
  const currentGradeHourNote='คาบจริง '+formatGradePeriods(currentGradeHours.weeklyUsed)+' / '+formatGradePeriods(currentGradeHours.weeklyCapacity)+' คาบ/สัปดาห์ · คิดเป็น '+formatGradeHours(currentGradeHours.arranged)+' ชม./ปี'+
    (currentGradeHours.recordedMismatch?' · ชั่วโมงรายวิชาที่บันทึกไว้รวม '+formatGradeHours(currentGradeHours.recorded)+' ชม./ปี':'')+
    (currentGradeHours.integrated>0?' · กิจกรรมเพื่อสังคมฯ '+formatGradeHours(currentGradeHours.integrated)+' ชม. เป็นชั่วโมงบูรณาการและไม่สร้างคาบแยก':'');
  const currentGradePeriodNote="";
  const currentGradeConsistencyHtml=currentGradeConsistencyIssues.length
    ?'<div class="subject-school-hour-consistency-warning"><strong>พบเวลาเรียนรายวิชาไม่สัมพันธ์กับคาบจริง</strong><span>'+
      currentGradeConsistencyIssues.slice(0,3).map(x=>esc(x.name)+' '+formatGradeHours(x.annual)+' ชม./ปี แต่ '+formatGradePeriods(x.weekly)+' คาบ/สัปดาห์ คิดเป็น '+formatGradeHours(x.expected)+' ชม./ปี').join(' · ')+
      (currentGradeConsistencyIssues.length>3?' · และอีก '+(currentGradeConsistencyIssues.length-3)+' รายการ':'')+
      '</span></div>'
    :'';
  const schoolGradeHoursHtml=currentGradeHours.total>0
    ?'<section class="subject-school-hour-summary '+(currentGradeHours.gap>0.001?"has-gap":currentGradeHours.gap<-.001?"has-over":"complete")+'">'+
      '<div class="subject-school-hour-summary-head"><div><strong>เวลาเรียน '+esc(shortGrade(gradeLabel))+'</strong><small>'+esc(targetLabel)+' · เทียบกรอบเวลาเรียนของระดับชั้นนี้</small></div></div>'+
      '<div class="subject-school-hour-summary-grid">'+
        '<div><small>ความจุตามกรอบเวลา</small><strong>'+formatGradeHours(currentGradeHours.total)+' ชม.</strong></div>'+
        '<div><small>จัดลงตารางแล้ว</small><strong>'+formatGradeHours(currentGradeHours.arranged)+' ชม.</strong></div>'+
        '<div class="'+(currentGradeHours.gap>0.001?"gap":currentGradeHours.gap<-.001?"over":"done")+'"><small>'+(currentGradeHours.gap>0.001?"ยังขาด":currentGradeHours.gap<-.001?"เกิน":"สถานะ")+'</small><strong>'+(currentGradeHours.gap>0.001?formatGradeHours(currentGradeHours.gap)+' ชม.':currentGradeHours.gap<-.001?formatGradeHours(Math.abs(currentGradeHours.gap))+' ชม.':'ครบแล้ว')+'</strong></div>'+
      '</div>'+
      '<div class="subject-school-hour-summary-note">'+esc(currentGradeHourNote+currentGradePeriodNote)+'</div>'+
      currentGradeConsistencyHtml+
    '</section>'
    :'<section class="subject-school-hour-summary no-frame"><div class="subject-school-hour-summary-head"><div><strong>เวลาเรียน '+esc(shortGrade(gradeLabel))+'</strong><small>'+esc(targetLabel)+'</small></div><span>ยังไม่กำหนดกรอบเวลาเรียน</span></div></section>';
  const gradeTabs=targetGrades.map(g=>{
    const code=academicGradeCode(g)||"";
    const programId=selectedProgram?selectedProgram.id:"";
    const h=groupHours(groupFor(code,programId));
    return progressChoice('data-subject-context-grade="'+esc(code)+'"',shortGrade(g),h.progress,code===gradeCode,"",h.over,confirmationStateFor(code,programId),true);
  }).join("");
  const normalTargetProgress=targetProgress("");
  const targetTabs=progressChoice('data-subject-target=""',"ห้องปกติ",normalTargetProgress.progress,!selectedProgram,"",normalTargetProgress.over,targetConfirmationState(""))+
    actualPrograms.map(p=>{
      const pProgress=targetProgress(p.id);
      return progressChoice('data-subject-target="'+esc(p.id)+'"',programShortName(p),pProgress.progress,Boolean(selectedProgram&&p.id===selectedProgram.id),"",pProgress.over,targetConfirmationState(p.id));
    }).join("");
  const scopeTabs=[["core","รายวิชาพื้นฐาน"],["additional","รายวิชาเพิ่มเติม"],["activity","กิจกรรมพัฒนาผู้เรียน"]]
    .map(([v,l])=>'<button type="button" class="'+(scope===v?"active":"")+'" data-subject-catalog-scope="'+v+'">'+l+'</button>').join("");

  const currentGroup=(readiness.groups||[]).find(g=>g.grade_code===gradeCode&&(g.program_id||"")===(selectedProgram?selectedProgram.id:""))||null;
  const weeklyTotal=currentGroup?Number(currentGroup.weekly_periods_total||0):0;
  const weeklyCapacity=currentGroup&&currentGroup.periods_per_week_capacity!=null?Number(currentGroup.periods_per_week_capacity):null;
  const currentStatus=currentGroup&&currentGroup.status||"empty";
  const currentStatusLabel={
    confirmed:"ยืนยันครบแล้ว",
    ready_to_confirm:"คาบครบ · พร้อมยืนยัน",
    needs_schedule_settings:"รอกำหนดกรอบเวลาเรียนในขั้นที่ 1",
    needs_time:"ยังมีรายวิชาที่ไม่กำหนดคาบ",
    parallel_time_mismatch:"วิชาทางเลือกกำหนดคาบไม่เท่ากัน",
    needs_periods:"คาบต่อสัปดาห์ยังไม่ครบ",
    over_periods:"คาบต่อสัปดาห์เกิน",
    empty:"ยังไม่มีรายวิชา"
  }[currentStatus]||"รอตรวจ";
  const periodGap=weeklyCapacity==null?null:weeklyCapacity-weeklyTotal;
  const currentStatusDetail=currentStatus==="needs_periods"&&weeklyCapacity!=null
    ?currentStatusLabel+' · '+formatGradePeriods(weeklyTotal)+' / '+formatGradePeriods(weeklyCapacity)+' คาบ/สัปดาห์ · ขาด '+formatGradePeriods(Math.max(0,periodGap))+' คาบ'
    :currentStatus==="over_periods"&&weeklyCapacity!=null
      ?currentStatusLabel+' · '+formatGradePeriods(weeklyTotal)+' / '+formatGradePeriods(weeklyCapacity)+' คาบ/สัปดาห์ · เกิน '+formatGradePeriods(Math.max(0,-periodGap))+' คาบ'
      :currentStatus==="needs_time"&&Number(currentGroup&&currentGroup.missing_time_count||0)>0
        ?currentStatusLabel+' · '+Number(currentGroup.missing_time_count||0)+' รายวิชา'
        :currentStatus==="parallel_time_mismatch"&&Number(currentGroup&&currentGroup.parallel_mismatch_count||0)>0
          ?currentStatusLabel+' · '+Number(currentGroup.parallel_mismatch_count||0)+' กลุ่ม'
          :currentStatusLabel;
  const currentStatusClass=currentStatus==="confirmed"?"success":currentStatus==="ready_to_confirm"?"info":"warning";
  const parallelJoinOptions='<option value="">เลือกวิชาเพิ่มเข้ากลุ่ม…</option>'+groupEligibleCourses.map(c=>
    '<option value="'+esc(c.id)+'">'+esc((c.subject_code?c.subject_code+' · ':'')+c.subject_name)+'</option>'
  ).join("");
  const parallelGroupCards=parallelGroups.map(g=>{
    const members=g.members||[];
    const memberRows=members.map(m=>
      '<span class="parallel-member-chip"><b>'+esc((m.subject_code?m.subject_code+' · ':'')+m.subject_name)+'</b>'+
        (canEdit?'<button type="button" class="parallel-member-remove" data-remove-parallel-course="'+esc(m.course_id)+'" data-parallel-group-id="'+esc(g.id)+'" data-parallel-group-name="'+esc(g.name)+'" data-parallel-member-count="'+members.length+'" aria-label="นำ '+esc(m.subject_name)+' ออกจากกลุ่ม">×</button>':'')+
      '</span>'
    ).join("");
    const addForm=canEdit&&groupEligibleCourses.length
      ?'<form class="parallel-group-add-form" data-parallel-group-add-form="'+esc(g.id)+'"><label><span>เข้าร่วมกลุ่มเพิ่มเติม</span><select name="course_id" required>'+parallelJoinOptions+'</select></label><button type="submit" class="secondary-btn compact-btn">＋ เพิ่มเข้ากลุ่ม</button></form>'
      :'';
    return '<article class="parallel-group-card parallel-group-card--manage">'+
      '<div class="parallel-group-card-head"><div><strong>'+esc(g.name)+'</strong><small>'+(members.length)+' วิชา · นับเวลาเพียงครั้งเดียว</small></div><span>'+Number(g.weekly_periods||0).toLocaleString("th-TH")+' คาบ/สัปดาห์</span></div>'+
      '<div class="parallel-group-members">'+memberRows+'</div>'+
      (canEdit?'<div class="parallel-group-manage-actions">'+addForm+'<button type="button" class="text-btn danger" data-delete-parallel-group="'+esc(g.id)+'" data-parallel-group-name="'+esc(g.name)+'">ยกเลิกจับกลุ่ม</button></div>':'')+
    '</article>';
  }).join("");
  const parallelTools=canEdit&&shownCourses.length>1
    ?'<section class="subject-parallel-tools '+(state.subjectParallelSelectionMode?"is-selecting":"")+'"><div class="subject-parallel-head"><div><strong>กลุ่มรายวิชาทางเลือก / เรียนเวลาเดียวกัน</strong><small>'+(state.subjectParallelSelectionMode?"เลือกอย่างน้อย 2 รายวิชาที่เรียนในช่วงเวลาเดียวกัน แล้วกดรวมเป็นกลุ่ม":"สร้างกลุ่มใหม่ หรือเพิ่ม/นำรายวิชาออกจากกลุ่มเดิมได้ โดยระบบนับเวลาเพียงครั้งเดียวต่อกลุ่ม")+'</small></div>'+
      (groupEligibleCourses.length>1
        ?(state.subjectParallelSelectionMode
          ?'<div class="parallel-selection-actions"><button type="button" class="secondary-btn compact-btn" data-cancel-parallel-selection>ยกเลิกจับกลุ่ม</button><button type="button" class="secondary-btn compact-btn" data-open-subject-finder>＋ นำเข้าเพิ่มเติม</button><button type="button" class="primary-btn compact-btn" data-open-parallel-group disabled>รวมวิชาที่เลือก <span data-parallel-selected-count>0</span></button></div>'
          :'<button type="button" class="secondary-btn compact-btn" data-start-parallel-selection>เลือกวิชาเพื่อรวมกลุ่ม</button>')
        :'')+
      '</div>'+
      (state.subjectParallelSelectionMode?'<div class="parallel-selection-banner"><strong>โหมดจับกลุ่ม</strong><span>เลือกวิชาที่เรียนเวลาเดียวกันได้หลายรายการ · หากยังไม่มีวิชาที่ต้องการ ให้กด “นำเข้าเพิ่มเติม” · ยกเลิกได้ทุกเมื่อโดยไม่กระทบข้อมูลเดิม</span></div>':'')+
      (parallelGroupCards?'<div class="parallel-group-list">'+parallelGroupCards+'</div>':'')+
      '<form class="parallel-group-form hidden" data-parallel-group-form><div class="parallel-group-form-grid"><label>ชื่อกลุ่ม<input name="name" required placeholder="เช่น เลือกเสรี ป.6 กลุ่ม 1"></label><label>คาบ/สัปดาห์<input name="weekly_periods" type="number" min="0.25" max="20" step="0.25" required placeholder="เช่น 2"></label></div><div class="parallel-group-picked" data-parallel-picked-text></div><div class="parallel-group-actions"><button type="button" class="text-btn" data-close-parallel-group>ยกเลิก</button><button type="submit" class="primary-btn">บันทึกกลุ่มเวลาเดียวกัน</button></div></form>'+
    '</section>'
    :(parallelGroupCards?'<section class="subject-parallel-tools"><div class="subject-parallel-head"><div><strong>กลุ่มรายวิชาทางเลือก / เรียนเวลาเดียวกัน</strong><small>ระบบนับเวลาของแต่ละกลุ่มเพียงครั้งเดียว</small></div></div><div class="parallel-group-list">'+parallelGroupCards+'</div></section>':'');

  const centralOnlyCount=centralCatalog.length;
  const centralRowsOnly=centralRows;
  state.academicFilters={...(state.academicFilters||{}),grade_label:gradeLabel,program_id:selectedProgram?selectedProgram.id:""};
  const curriculumFrameworkHtml=academicCurriculumTimeFrameworkHtml(currentGroup,gradeLabel);
  const canConfirmCurrent=currentStatus==="ready_to_confirm"&&canApprove;
  const confirmDisabledReason=!canApprove
    ?"บัญชีนี้ไม่มีสิทธิ์ยืนยันโครงสร้าง"
    :currentStatus!=="ready_to_confirm"
      ?currentStatusDetail
      :"";
  const confirmationButton=currentStatus!=="confirmed"
    ?'<button type="button" class="primary-btn compact-btn subject-confirm-btn" '+(canConfirmCurrent?'data-confirm-curriculum-structure':'disabled aria-disabled="true"')+(confirmDisabledReason?' title="'+esc(confirmDisabledReason)+'"':'')+'>ยืนยันโครงสร้างนี้</button>'
    :'';
  const confirmationHtml=currentGroup
    ?currentStatus==="confirmed"
      ?'<section class="subject-combined-confirmation confirmed"><div><strong>✓ ยืนยันโครงสร้างแล้ว</strong><span>'+esc(shortGrade(gradeLabel))+' · '+esc(targetLabel)+' ผ่านการตรวจและยืนยันรายวิชา/เวลาเรียนแล้ว</span></div></section>'
      :currentStatus==="ready_to_confirm"
        ?'<section class="subject-combined-confirmation ready"><div><strong>ข้อมูลพร้อมยืนยัน</strong><span>รายวิชา คาบ/สัปดาห์ และเวลาเรียนของ '+esc(shortGrade(gradeLabel))+' · '+esc(targetLabel)+' ผ่านเงื่อนไขแล้ว'+(canApprove?'':' · รอผู้มีสิทธิ์ยืนยัน')+'</span></div>'+confirmationButton+'</section>'
        :'<section class="subject-combined-confirmation pending"><div><strong>ยังยืนยันไม่ได้</strong><span>'+esc(shortGrade(gradeLabel))+' · '+esc(targetLabel)+' · '+esc(currentStatusDetail)+'</span></div>'+confirmationButton+'</section>'
    :'';
  const schoolGroups=workspaceView==="selected"
    ?selectedGroupHtml("basic","รายวิชาพื้นฐาน","รายวิชาที่ใช้ตามโครงสร้างหลักสูตรของระดับชั้นนี้")+
      selectedGroupHtml("additional","รายวิชาเพิ่มเติม","รายวิชาที่สถานศึกษากำหนดเพิ่มเติมตามหลักสูตรสถานศึกษา")+
      selectedGroupHtml("activity","กิจกรรมพัฒนาผู้เรียน","แนะแนว กิจกรรมนักเรียน ชุมนุม และกิจกรรมเพื่อสังคมฯ")+
      (selectedByType.other.length?selectedGroupHtml("other","อื่น ๆ","รายการเฉพาะที่โรงเรียนกำหนด"):"")
    :"";


  const overviewStageMeta={
    kindergarten:{label:"อนุบาล",short:"อนุบาล"},
    primary:{label:"ประถม",short:"ประถม"},
    lower_secondary:{label:"ม.ต้น",short:"ม.ต้น"},
    upper_secondary:{label:"ม.ปลาย",short:"ม.ปลาย"}
  };
  const overviewStageForGrade=code=>{
    const x=String(code||"").toUpperCase();
    if(/^K[1-3]$/.test(x))return "kindergarten";
    if(/^P[1-6]$/.test(x))return "primary";
    if(/^M[1-3]$/.test(x))return "lower_secondary";
    if(/^M[4-6]$/.test(x))return "upper_secondary";
    return "";
  };
  const overviewStageOrder=["kindergarten","primary","lower_secondary","upper_secondary"];
  const overviewGradeCodes=Array.from(new Set(classes.map(c=>c.grade_code||academicGradeCode(c.grade_label)).filter(Boolean)))
    .sort((a,b)=>academicGradeOrder(academicGradeLabelFromCode(a))-academicGradeOrder(academicGradeLabelFromCode(b)));
  const overviewTargets=[
    ...(classes.some(c=>!c.program_id)?[{id:"",label:"ห้องปกติ",name:"ห้องปกติ"}]:[]),
    ...actualPrograms.map(p=>({id:p.id,label:programShortName(p),name:p.name_th||programShortName(p)}))
  ];
  const overviewEffectiveCourses=(programId,code)=>{
    const direct=activeCourses.filter(c=>(c.grade_code||academicGradeCode(c.grade_label))===code&&(c.program_id||"")===(programId||""));
    if(!programId)return direct
      .slice()
      .sort((a,b)=>Number(a.sort_order||0)-Number(b.sort_order||0)||String(a.subject_code||"").localeCompare(String(b.subject_code||""),"th",{numeric:true})||String(a.subject_name||"").localeCompare(String(b.subject_name||""),"th"));
    const excluded=new Set((readiness.exclusions||[])
      .filter(x=>x.program_id===programId&&x.grade_code===code)
      .map(x=>x.subject_id));
    const inherited=activeCourses.filter(c=>(c.grade_code||academicGradeCode(c.grade_label))===code&&!c.program_id&&(c.subject_type==="basic"||c.subject_type==="activity")&&!excluded.has(c.subject_id));
    const mergedMap=new Map();
    inherited.forEach(c=>mergedMap.set(logicalKey(c),{...c,_overviewOrigin:"inherited"}));
    direct.forEach(c=>mergedMap.set(logicalKey(c),{...c,_overviewOrigin:"direct"}));
    return Array.from(mergedMap.values())
      .sort((a,b)=>Number(a.sort_order||0)-Number(b.sort_order||0)||String(a.subject_code||"").localeCompare(String(b.subject_code||""),"th",{numeric:true})||String(a.subject_name||"").localeCompare(String(b.subject_name||""),"th"));
  };
  const overviewWeekly=c=>{
    const vals=(c.term_plans||[])
      .map(t=>t.weekly_periods==null?null:Number(t.weekly_periods))
      .filter(v=>Number.isFinite(v));
    return vals.length?Math.max(...vals):null;
  };
  const overviewStatusLabel=g=>{
    if(!g)return "ยังไม่มีข้อมูล";
    return ({
      confirmed:"ยืนยันแล้ว",
      ready_to_confirm:"พร้อมยืนยัน",
      needs_schedule_settings:"ยังไม่กำหนดกรอบเวลา",
      needs_time:"ยังขาดเวลาเรียน",
      parallel_time_mismatch:"กลุ่มเวลาไม่ตรงกัน",
      needs_periods:"คาบยังไม่ครบ",
      over_periods:"คาบเกิน",
      empty:"ยังไม่มีรายวิชา"
    })[g.status]||"รอตรวจ";
  };
  const overviewStatusClass=g=>{
    const status=g&&g.status||"empty";
    if(status==="confirmed")return "success";
    if(status==="ready_to_confirm")return "ready";
    if(status==="empty")return "neutral";
    return "warning";
  };
  const overviewPrintLabel={
    kindergarten:"ระดับอนุบาล",
    primary:"ระดับประถมศึกษา",
    lower_secondary:"ระดับมัธยมศึกษาตอนต้น",
    upper_secondary:"ระดับมัธยมศึกษาตอนปลาย"
  };
  const overviewNormalizedCourseName=value=>{
    const original=String(value||"").trim();
    if(!original)return "";
    const cleaned=original.replace(/\s*(?:[-–—./]\s*)?(?:\(\s*[0-9๐-๙]+\s*\)|[0-9๐-๙]+)\s*$/u,"").replace(/\s{2,}/g," ").trim();
    return cleaned||original;
  };
  const overviewWorkspaceFor=(programId,code)=>{
    const key=academicSubjectContextCacheKey(data,programId||null,code);
    const cached=state.subjectWorkspaceCache.get(key)||null;
    if(cached)return cached;
    const isCurrent=(state.academicPresetGrade||"")===code&&(state.subjectProgramId||"")===(programId||"");
    return isCurrent?(state.subjectWorkspaceData||null):null;
  };
  const overviewGroupAnnualHours=(group,status,memberCourses)=>{
    const weekly=Number(group&&group.weekly_periods||0);
    const weeks=Number(status&&(status.instructional_weeks_per_year??status.time_frame?.instructional_weeks_per_year)||0);
    const minutes=Number(status&&(status.minutes_per_period??status.time_frame?.minutes_per_period)||0);
    if(weekly>0&&weeks>0&&minutes>0)return weekly*weeks*(minutes/60);
    const memberHours=memberCourses
      .filter(c=>c.annual_hours!=null)
      .map(c=>Number(c.annual_hours||0))
      .filter(Number.isFinite);
    return memberHours.length?Math.max(...memberHours):0;
  };
  const overviewEffectiveSummaryItems=(programId,code)=>{
    const courses=overviewEffectiveCourses(programId,code);
    const workspace=overviewWorkspaceFor(programId,code)||{};
    const groups=workspace.parallel_groups||[];
    const groupByCourseId=new Map();
    groups.forEach(g=>(g.members||[]).forEach(m=>groupByCourseId.set(m.course_id,g)));
    const usedGroups=new Set();
    const status=groupFor(code,programId);
    const out=[];
    courses.forEach(c=>{
      const pg=groupByCourseId.get(c.id)||null;
      if(!pg){
        out.push({
          ...c,
          _overviewDisplayName:overviewNormalizedCourseName(c.subject_name||c.name_th||c.learning_area||"ไม่ระบุชื่อ"),
          _overviewHours:c.annual_hours==null?0:Number(c.annual_hours||0),
          _overviewWeekly:overviewWeekly(c),
          _overviewIsGroup:false
        });
        return;
      }
      if(usedGroups.has(pg.id))return;
      usedGroups.add(pg.id);
      const memberIds=new Set((pg.members||[]).map(m=>m.course_id));
      const members=courses.filter(x=>memberIds.has(x.id));
      const types=Array.from(new Set(members.map(x=>x.subject_type||"other")));
      let type=types.length===1?types[0]:"other";
      if(types.length>1){
        if(types.includes("additional"))type="additional";
        else if(types.includes("activity"))type="activity";
        else if(types.includes("basic"))type="basic";
      }
      const areas=Array.from(new Set(members.map(x=>String(x.learning_area||"").trim()).filter(Boolean)));
      out.push({
        id:"parallel:"+pg.id,
        subject_type:type,
        subject_name:String(pg.name||"กลุ่มรายวิชา").trim(),
        learning_area:areas.length===1?areas[0]:String(pg.name||"กลุ่มรายวิชา").trim(),
        sort_order:Math.min(...members.map(x=>Number(x.sort_order||0)),0),
        _overviewDisplayName:String(pg.name||"กลุ่มรายวิชา").trim(),
        _overviewHours:overviewGroupAnnualHours(pg,status,members),
        _overviewWeekly:Number(pg.weekly_periods||0),
        _overviewIsGroup:true,
        _overviewMemberCount:members.length
      });
    });
    return out;
  };
  const overviewAreaKey=c=>c._overviewIsGroup
    ?String(c._overviewDisplayName||c.subject_name||"กลุ่มรายวิชา").trim()
    :String(c.learning_area||c._overviewDisplayName||c.subject_name||"ไม่ระบุกลุ่มสาระ").trim();
  const overviewDisplayName=c=>c._overviewIsGroup
    ?String(c._overviewDisplayName||c.subject_name||"กลุ่มรายวิชา").trim()
    :overviewNormalizedCourseName(c._overviewDisplayName||c.subject_name||c.name_th||c.learning_area||"ไม่ระบุชื่อ");
  const overviewSumHours=(rows,predicate)=>rows
    .filter(predicate)
    .reduce((sum,c)=>sum+Number(c._overviewHours!=null?c._overviewHours:(c.annual_hours||0)),0);

  // Editable curriculum matrix: row titles belong to the left column, while
  // each grade column owns only its code selection and annual-hour value.
  const curriculumMatrixEditHtml=(target,codes)=>{
    const targetRows=(state.curriculumMatrixRows||[]).filter(r=>
      r.academic_year_id===(year&&year.id)&&
      (r.program_id||"")===(target.id||""));
    const customRows=targetRows.filter(r=>r.row_kind==="custom");
    const hiddenRows=targetRows.filter(r=>r.row_kind==="hidden");
    const norm=v=>overviewNormalizedCourseName(v).toLocaleLowerCase("th");
    const hiddenKeys=new Set(hiddenRows.map(r=>r.subject_type+"|"+norm(r.name_th)));
    const effectiveByGrade=new Map(codes.map(code=>[code,overviewEffectiveCourses(target.id,code)]));
    const summaryByGrade=new Map(codes.map(code=>[code,overviewEffectiveSummaryItems(target.id,code)]));
    const courseIndex=new Map();
    codes.forEach(code=>(effectiveByGrade.get(code)||[]).forEach(c=>courseIndex.set(c.id,c)));
    const customCells=(state.curriculumMatrixCells||[]).filter(cell=>
      customRows.some(r=>r.id===cell.row_id));
    const cellsByRowGrade=new Map(customCells.map(x=>[x.row_id+"|"+x.grade_code,x]));
    const customAssigned=new Set(customCells.map(x=>x.course_id));
    const categories=[
      {type:"basic",name:"รายวิชาพื้นฐาน",className:""},
      {type:"additional",name:"รายวิชาเพิ่มเติม",className:"is-additional"},
      {type:"activity",name:"กิจกรรมพัฒนาผู้เรียน",className:"is-activity"},
      {type:"other",name:"รายการอื่น ๆ",className:"is-other"}
    ];
    const num=v=>Number(v||0).toLocaleString("th-TH",{maximumFractionDigits:2});
    const integrated=c=>c.subject_type==="activity"&&/สังคมและสาธารณประโยชน์/.test(c.subject_name||c.name_th||"");
    const allocated=(code,type="")=>(summaryByGrade.get(code)||[])
      .filter(c=>(!type||c.subject_type===type)&&!integrated(c))
      .reduce((sum,c)=>sum+Number(c._overviewHours||0),0);
    const autoRowMap=new Map();
    codes.forEach((code,gradeIndex)=>{
      (summaryByGrade.get(code)||[]).forEach(c=>{
        if(customAssigned.has(c.id))return;
        const type=c.subject_type||"other";
        const name=overviewDisplayName(c);
        const key=type+"|"+norm(name);
        if(hiddenKeys.has(key))return;
        const rank=(code===gradeCode?0:100000+gradeIndex*10000)+Number(c.sort_order||0);
        if(!autoRowMap.has(key))autoRowMap.set(key,{key,name,type,rank,custom:false});
        else autoRowMap.get(key).rank=Math.min(autoRowMap.get(key).rank,rank);
      });
    });
    const rowDefinitions=Array.from(autoRowMap.values());
    customRows.forEach(r=>{
      const mapped=cellsByRowGrade.get(r.id+"|"+gradeCode);
      const linked=mapped&&courseIndex.get(mapped.course_id);
      rowDefinitions.push({
        key:"custom|"+r.id,id:r.id,name:r.name_th,type:r.subject_type,
        rank:linked?Number(linked.sort_order||0):900000+Number(r.sort_order||1000),
        custom:true
      });
    });
    const gradeName=c=>shortGrade(academicGradeLabelFromCode(c));
    const catalog=(data.subjects||[]).filter(x=>x&&x.id&&x.is_active!==false&&x.name_th);
    const gradeMatches=(subject,code)=>{
      const gradeNum=String(code).match(/^P([1-6])$/);
      if(!gradeNum)return true;
      const subjectCode=String(subject.subject_code||"").trim();
      const found=subjectCode.match(/^[^\d]*1([1-6])/);
      return found?found[1]===gradeNum[1]:false;
    };
    const rowCourses=(row,code)=>{
      const effective=effectiveByGrade.get(code)||[];
      if(row.custom){
        const link=cellsByRowGrade.get(row.id+"|"+code);
        return link?effective.filter(c=>c.id===link.course_id):[];
      }
      return effective.filter(c=>
        c.subject_type===row.type&&!customAssigned.has(c.id)&&norm(c.subject_name||c.name_th)===norm(row.name));
    };
    const rowCell=(row,code)=>{
      const found=rowCourses(row,code);
      const current=found[0]||null;
      const many=found.length>1;
      const group=(summaryByGrade.get(code)||[]).find(c=>
        c._overviewIsGroup&&c.subject_type===row.type&&norm(c._overviewDisplayName)===norm(row.name));
      const present=Boolean(current||group);
      const hours=group?Number(group._overviewHours||0):
        found.reduce((sum,c)=>sum+Number(c.annual_hours||0),0);
      const readOnlyHtml='<div class="curriculum-matrix-cell-read">'+
        '<strong>'+(!present?"—":current?esc(current.subject_code||"ไม่ระบุรหัส"):"กลุ่มกิจกรรม")+'</strong>'+
        '<small>'+ (present?num(hours)+" ชม./ปี":"ยังไม่จัด") +'</small>'+
        (many?'<small>หลายรหัส ('+found.length+')</small>':'')+
        '</div>';
      if(!canEdit||group)return '<td class="curriculum-matrix-cell">'+readOnlyHtml+'</td>';
      const candidates=catalog.filter(subject=>{
        if(subject.subject_type!==row.type)return false;
        if(!gradeMatches(subject,code)){
          const sameName=norm(subject.name_th)===norm(row.name);
          if(subject.subject_code||!sameName){
            if(!current||current.subject_id!==subject.id)return false;
          }
        }
        if(!row.custom&&norm(subject.name_th)!==norm(row.name))return false;
        const already=(effectiveByGrade.get(code)||[]).find(c=>c.subject_id===subject.id);
        if(already&&!row.custom&&(!current||current.subject_id!==subject.id))return false;
        return true;
      }).sort((a,b)=>String(a.subject_code||"").localeCompare(String(b.subject_code||""),"th",{numeric:true})||
        String(a.name_th||"").localeCompare(String(b.name_th||""),"th")).slice(0,160);
      if(current&&!candidates.some(x=>x.id===current.subject_id)){
        const curr=catalog.find(x=>x.id===current.subject_id);
        if(curr)candidates.unshift(curr);
      }
      const select='<select class="curriculum-matrix-code" data-subject-matrix-code="'+esc(code)+'" data-matrix-row-id="'+esc(row.id||"")+
        '" data-matrix-row-name="'+esc(row.name)+'" data-matrix-row-type="'+esc(row.type)+'" data-matrix-prev-course="'+esc(current&&current.id||"")+'" aria-label="รหัสวิชา '+esc(row.name)+' '+esc(gradeName(code))+'">'+
        '<option value="">— เลือกรหัสวิชา —</option>'+
        candidates.map(x=>'<option value="'+esc(x.id)+'" '+(current&&current.subject_id===x.id?'selected':'')+'>'+
          esc((x.subject_code||"ไม่มีรหัส")+' · '+x.name_th)+'</option>').join("")+'</select>';
      const isDirect=Boolean(current&&(current.program_id||"")===(target.id||""));
      const inherited=Boolean(current&&target.id&&!current.program_id);
      const annual=current&&isDirect&&
        !(current.standard_time_snapshot&&current.standard_time_snapshot.period_scope==="term")&&
        !(row.type==="activity"&&/สังคมและสาธารณประโยชน์/.test(row.name));
      const hoursHtml=annual?
        '<form class="curriculum-matrix-hours" data-subject-board-hours-form="'+esc(current.id)+'" data-board-hours-grade="'+esc(code)+'">'+
          '<input aria-label="ชั่วโมงต่อปี '+esc(row.name)+' '+esc(gradeName(code))+'" type="number" name="annual_hours" min="0" max="4000" step="0.5" required value="'+esc(current.annual_hours??"")+'" placeholder="ชม./ปี">'+
          '<span>ชม.</span><button type="submit" title="บันทึกชั่วโมงเรียน">✓</button></form>':
          inherited?'<button type="button" class="curriculum-matrix-override" data-subject-board-override="'+esc(current.id)+'" data-board-override-grade="'+esc(code)+'" data-matrix-override-row="'+esc(row.custom?row.id:"")+'">แยกเวลา '+esc(target.label)+'</button>':
          '<span class="curriculum-matrix-hours-placeholder">'+(current?num(current.annual_hours)+" ชม.":"— ชม.")+'</span>';
      const detail=current?'<button type="button" class="curriculum-matrix-detail" data-subject-board-grade="'+esc(code)+'" data-subject-board-course="'+esc(current.id)+'" title="รายละเอียดรายวิชา">···</button>':'';
      return '<td class="curriculum-matrix-cell"><div class="curriculum-matrix-inputs">'+select+hoursHtml+
        (many?'<small class="curriculum-matrix-multi">มี '+found.length+' รหัสในชั้นนี้</small>':'')+detail+'</div></td>';
    };
    const leftLabel=row=>{
      if(!canEdit)return '<th scope="row"><span>'+esc(row.name)+'</span></th>';
      const gradeCourse=rowCourses(row,gradeCode).find(c=>(c.program_id||"")===(target.id||""))||null;
      const label=row.custom
        ?'<input class="curriculum-matrix-row-name" data-subject-matrix-rename="'+esc(row.id)+'" value="'+esc(row.name)+'" maxlength="160" aria-label="ชื่อแถวรายวิชา">'
        :'<strong>'+esc(row.name)+'</strong>';
      const move=gradeCourse?'<span class="curriculum-matrix-row-order">'+
        '<button type="button" data-subject-board-move="'+esc(gradeCourse.id)+'" data-board-move-direction="up" data-board-move-grade="'+esc(gradeCode)+'" aria-label="เลื่อน '+esc(row.name)+' ขึ้น" title="เลื่อนลำดับขึ้น">↑</button>'+
        '<button type="button" data-subject-board-move="'+esc(gradeCourse.id)+'" data-board-move-direction="down" data-board-move-grade="'+esc(gradeCode)+'" aria-label="เลื่อน '+esc(row.name)+' ลง" title="เลื่อนลำดับลง">↓</button></span>':'';
      return '<th scope="row"><div class="curriculum-matrix-row-label"><div>'+label+'</div><div class="curriculum-matrix-row-tools">'+
        move+'<button type="button" class="curriculum-matrix-row-delete" data-subject-matrix-delete="'+esc(row.id||"")+'" data-matrix-delete-name="'+esc(row.name)+'" data-matrix-delete-type="'+esc(row.type)+'" data-matrix-delete-kind="'+(row.custom?"custom":"hidden")+'" title="'+(row.custom?"ลบแถวรายการ":"ซ่อนชื่อรายการโดยไม่ลบวิชา")+'">×</button></div></div></th>';
    };
    let body="";
    categories.forEach(cat=>{
      const rows=rowDefinitions.filter(r=>r.type===cat.type)
        .sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name,"th"));
      const tools=canEdit?'<button type="button" class="curriculum-matrix-add-row" data-subject-matrix-add="'+cat.type+'">＋ เพิ่มชื่อวิชา</button>':"";
      body+='<tr class="curriculum-matrix-group '+cat.className+'"><th colspan="'+(codes.length+1)+'"><div class="curriculum-matrix-group-title"><span>'+esc(cat.name)+'</span>'+tools+'</div></th></tr>';
      if(canEdit)body+='<tr class="curriculum-matrix-create hidden" data-matrix-create-row="'+cat.type+'"><th colspan="'+(codes.length+1)+'">'+
        '<form data-subject-matrix-create="'+cat.type+'"><label>ชื่อวิชาหรือชื่อรายการใหม่ <input type="text" name="name_th" required maxlength="160" placeholder="พิมพ์ชื่อรายการที่ต้องการเพิ่ม"></label>'+
        '<button type="submit">เพิ่มแถว</button><button type="button" data-subject-matrix-cancel="'+cat.type+'">ยกเลิก</button></form></th></tr>';
      rows.forEach(row=>{
        body+='<tr class="curriculum-matrix-item" data-matrix-search="'+esc((row.name||"").toLocaleLowerCase("th"))+'">'+leftLabel(row);
        codes.forEach(code=>body+=rowCell(row,code));
        body+='</tr>';
      });
      if(!rows.length)body+='<tr class="curriculum-matrix-blank"><th colspan="'+(codes.length+1)+'">ยังไม่มีรายการในหมวดนี้</th></tr>';
      body+='<tr class="curriculum-matrix-subtotal '+cat.className+'"><th>รวม'+esc(cat.name)+'</th>';
      codes.forEach(code=>body+='<td><strong>'+num(allocated(code,cat.type))+'</strong></td>');
      body+='</tr>';
    });
    body+='<tr class="curriculum-matrix-total"><th>รวมเวลาเรียนทั้งหมด</th>';
    codes.forEach(code=>body+='<td><strong>'+num(allocated(code))+'</strong><small>'+num(Number(groupFor(code,target.id)?.weekly_periods_total||0))+' คาบ/สัปดาห์</small></td>');
    body+='</tr><tr class="curriculum-matrix-frame"><th>กรอบเวลาเรียนของโรงเรียน</th>';
    codes.forEach(code=>body+='<td><strong>'+num(groupHours(groupFor(code,target.id)).total)+'</strong></td>');
    body+='</tr><tr class="curriculum-matrix-status"><th>สถานะ</th>';
    codes.forEach(code=>{
      const frame=groupHours(groupFor(code,target.id)).total,total=allocated(code),diff=total-frame;
      const status=frame>0&&Math.abs(diff)>.01?(diff>0?"เกิน "+num(diff)+" ชม.":"ขาด "+num(-diff)+" ชม."):overviewStatusLabel(groupFor(code,target.id));
      body+='<td><span class="curriculum-overview-status '+(frame>0&&Math.abs(diff)>.01?"warning":overviewStatusClass(groupFor(code,target.id)))+'">'+esc(status)+'</span></td>';
    });
    body+='</tr>';
    const head='<thead><tr><th scope="col">หมวดหมู่ / รายการ</th>'+
      codes.map(code=>'<th scope="col" class="'+(code===gradeCode?"is-current":"")+'">'+esc(gradeName(code))+'</th>').join("")+'</tr></thead>';
    const hidden=hiddenRows.length?'<details class="curriculum-matrix-hidden"><summary>ซ่อนชื่อรายการ '+hiddenRows.length+' รายการ (วิชายังนับชั่วโมงตามเดิม)</summary>'+
      hiddenRows.map(r=>'<button type="button" data-subject-matrix-restore="'+esc(r.id)+'">↶ แสดง '+esc(r.name_th)+' · '+esc(typeLabel[r.subject_type]||r.subject_type)+'</button>').join("")+'</details>':"";
    return '<article class="curriculum-overview-program curriculum-board-program curriculum-matrix-editor">'+
      '<div class="curriculum-matrix-scroll"><table class="curriculum-matrix">'+head+'<tbody>'+body+'</tbody></table></div>'+
      (hidden||"")+'</article>';
  };

  const overviewProgramMatrixHtml=(target,codes,interactive=false)=>{
    if(interactive)return curriculumMatrixEditHtml(target,codes);
    const boardNormalizedName=value=>overviewNormalizedCourseName(value).toLocaleLowerCase("th");
    const boardEffectiveCache=new Map(codes.map(code=>[code,overviewEffectiveCourses(target.id,code)]));
    const boardCatalog=(data.subjects||[]).filter(x=>x&&x.is_active!==false&&x.id&&x.name_th);
    const boardCandidates=(code,name="",type="",all=false)=>{
      const gradeMatch=String(code).match(/^P([1-6])$/);
      const present=boardEffectiveCache.get(code)||[];
      return boardCatalog
        .filter(subject=>{
          if(!subject||subject.is_active===false||!subject.id||!subject.name_th)return false;
          if(!["basic","additional","activity"].includes(subject.subject_type))return false;
          if(type&&subject.subject_type!==type)return false;
          if(!all&&boardNormalizedName(subject.name_th)!==boardNormalizedName(name))return false;
          if(present.some(c=>c.subject_id===subject.id))return false;
          const codeText=String(subject.subject_code||"").trim();
          const codeGrade=codeText.match(/^[^\d]*1([1-6])/);
          if(gradeMatch&&codeGrade&&codeGrade[1]!==gradeMatch[1])return false;
          // A subject without a verifiable grade code is not offered as a new
          // assignment. The regular school-library finder can resolve it.
          if(gradeMatch&&!codeGrade)return false;
          if(!gradeMatch&&all)return false;
          return true;
        })
        .sort((a,b)=>String(a.subject_code||"").localeCompare(String(b.subject_code||""),"th",{numeric:true})||
          String(a.name_th).localeCompare(String(b.name_th),"th"))
        .slice(0,100);
    };
    const boardSelect=(code,rows,caption,searchName="",header=false)=>{
      if(!canEdit)return "";
      if(!rows.length)return header?"":'<button type="button" class="curriculum-board-find" data-subject-board-find-grade="'+esc(code)+'" data-subject-board-find-name="'+esc(searchName)+'">＋ ค้นจากคลัง</button>';
      return '<select class="'+(header?"curriculum-board-header-select":"curriculum-board-code-select")+'" data-subject-board-add-code="'+esc(code)+'" aria-label="'+esc(caption)+'" title="'+esc(caption)+'">'+
        '<option value="">＋ เลือกรหัสวิชา…</option>'+
        rows.map(x=>'<option value="'+esc(x.id)+'">'+esc((x.subject_code||"ไม่ระบุรหัส")+' · '+x.name_th)+'</option>').join("")+
        '</select>';
    };
    const matrixCell=(code,hours,courseId="",rowName="",type="")=>{
      if(!interactive)return '<td>'+formatGradeHours(hours)+'</td>';
      const source=(data.courses||[]).find(c=>c.id===courseId)||null;
      const direct=Boolean(source&&(source.program_id||"")===(target.id||"")&&source.grade_code===code);
      const codeLabel=source?(source.subject_code||"ยังไม่ระบุรหัส"):"—";
      const available=boardCandidates(code,rowName,type,false);
      const selector=source&&!available.length?"":boardSelect(code,available,
        "เลือกรหัสวิชา "+rowName+" "+shortGrade(academicGradeLabelFromCode(code)),rowName);
      const fullCategory=(boardEffectiveCache.get(code)||[])
        .filter(c=>c.subject_type===type&&(c.program_id||"")===(target.id||""))
        .sort((a,b)=>Number(a.sort_order||0)-Number(b.sort_order||0)||
          String(a.created_at||"").localeCompare(String(b.created_at||""))||
          String(a.id||"").localeCompare(String(b.id||"")));
      const position=source?fullCategory.findIndex(c=>c.id===source.id):-1;
      const reorder=canEdit&&direct&&position>=0&&fullCategory.length>1&&source.subject_type!=="other"
        ?'<div class="curriculum-board-order-controls" role="group" aria-label="จัดลำดับ '+esc(rowName)+'">'+
            '<button type="button" data-subject-board-move="'+esc(courseId)+'" data-board-move-direction="up" data-board-move-grade="'+esc(code)+'" '+(position===0?'disabled':'')+' title="ย้ายขึ้นหนึ่งลำดับ" aria-label="ย้าย '+esc(rowName)+' ขึ้น">↑</button>'+
            '<button type="button" data-subject-board-move="'+esc(courseId)+'" data-board-move-direction="down" data-board-move-grade="'+esc(code)+'" '+(position===fullCategory.length-1?'disabled':'')+' title="ย้ายลงหนึ่งลำดับ" aria-label="ย้าย '+esc(rowName)+' ลง">↓</button>'+
          '</div>':"";
      const simpleAnnual=direct&&source&&source.annual_hours!=null&&
        !(source.standard_time_snapshot&&source.standard_time_snapshot.period_scope==="term")&&
        !(source.subject_type==="activity"&&/สังคมและสาธารณประโยชน์/.test(rowName));
      const inherited=Boolean(source&&target.id&&!source.program_id&&(type==="basic"||type==="activity"));
      const programOverride=canEdit&&inherited&&!/สังคมและสาธารณประโยชน์/.test(rowName)
        ?'<button type="button" class="curriculum-board-program-override" data-subject-board-override="'+esc(courseId)+'" data-board-override-grade="'+esc(code)+'" title="แยกเวลาเรียนเฉพาะโปรแกรมนี้โดยไม่เปลี่ยนห้องปกติ">แยกเวลาเฉพาะ '+esc(target.label)+'</button>'
        :"";
      const inlineTime=canEdit&&simpleAnnual?
        '<form class="curriculum-board-hours-form" data-subject-board-hours-form="'+esc(courseId)+'" data-board-hours-grade="'+esc(code)+'">'+
          '<label><span>ชม./ปี</span><input type="number" name="annual_hours" min="0" max="4000" step="0.5" required value="'+esc(source.annual_hours)+'" aria-label="ชั่วโมงต่อปี '+esc(rowName)+' '+esc(code)+'"></label>'+
          '<button type="submit" title="บันทึกชั่วโมง/ปี" aria-label="บันทึกชั่วโมง/ปี '+esc(rowName)+'">บันทึก</button>'+
        '</form>':"";
      return '<td class="curriculum-board-cell '+(code===gradeCode?"is-current":"")+'">'+
        '<button type="button" class="curriculum-board-cell-action" data-subject-board-grade="'+esc(code)+'" data-subject-board-course="'+esc(courseId)+'" title="เปิดรายละเอียดรายวิชา '+esc(shortGrade(academicGradeLabelFromCode(code)))+'">'+
          '<b>'+formatGradeHours(hours)+'</b>'+(source?'<small class="curriculum-board-current-code">'+esc(codeLabel)+'</small>':'<small>ยังไม่ได้จัด</small>')+
          '<small>'+(canEdit?"รายละเอียด ↗":"ดูรายละเอียด ↗")+'</small></button>'+
        (canEdit?'<div class="curriculum-board-cell-editor">'+
          (inlineTime||"")+reorder+programOverride+selector+
          (direct&&source.subject_type!=="basic"?
            '<button type="button" class="curriculum-board-code-edit" data-subject-board-edit-code="'+esc(source.subject_id)+'" data-subject-board-edit-grade="'+esc(code)+'" data-subject-board-edit-course="'+esc(courseId)+'" title="แก้ไขรหัสและข้อมูลรายวิชาในคลังโรงเรียน">แก้รหัส</button>':'')+
          '</div>':'')+
        '</td>';
    };
    const isIntegratedActivity=c=>c.subject_type==="activity"&&/สังคมและสาธารณประโยชน์/.test(c.subject_name||c._overviewDisplayName||"");
    const sumAllocated=(rows,predicate)=>overviewSumHours(rows,c=>predicate(c)&&!isIntegratedActivity(c));
    const coursesByGrade=new Map(codes.map(code=>[code,overviewEffectiveSummaryItems(target.id,code)]));
    const categoryName=c=>overviewDisplayName(c);
    // In edit mode show each core subject separately (e.g. History vs Social Studies);
    // keep the existing learning-area grouping in the printed overview.
    const boardBasicLabel=c=>interactive?overviewDisplayName(c):overviewAreaKey(c);
    const categoryRows=(type,title,totalTitle,groupClass)=>{
      const rowMap=new Map();
      (interactive?[gradeCode,...codes.filter(x=>x!==gradeCode)]:codes).forEach((code,gradePriority)=>(coursesByGrade.get(code)||[])
        .filter(c=>(c.subject_type||"other")===type)
        .forEach(c=>{
          const name=categoryName(c);
          if(!name)return;
          const key=name.toLocaleLowerCase("th");
          const current=rowMap.get(key);
          if(!current){
            rowMap.set(key,{
              name,
              isGroup:Boolean(c._overviewIsGroup),
              memberCount:Number(c._overviewMemberCount||0),
              displayRank:gradePriority*100000+Number(c.sort_order||0)
            });
          }else if(c._overviewIsGroup){
            current.displayRank=Math.min(current.displayRank,gradePriority*100000+Number(c.sort_order||0));
            current.isGroup=true;
            current.memberCount=Math.max(current.memberCount,Number(c._overviewMemberCount||0));
          }
        }));
      const rows=Array.from(rowMap.values()).sort((a,b)=>
        (interactive?a.displayRank-b.displayRank:0)||a.name.localeCompare(b.name,"th"));
      if(!rows.length)return "";
      let html='<tr class="curriculum-matrix-group '+groupClass+'"><th colspan="'+(codes.length+1)+'">'+esc(title)+'</th></tr>';
      rows.forEach(row=>{
        html+='<tr class="curriculum-matrix-item"><th><span>'+esc(row.name)+'</span>'+(row.isGroup?'<small class="curriculum-matrix-group-note">กลุ่มเวลาเดียวกัน'+(row.memberCount>1?' · '+row.memberCount+' รายวิชา':'')+'</small>':'')+'</th>';
        codes.forEach(code=>{
          const hours=overviewSumHours(
            coursesByGrade.get(code)||[],
            c=>(c.subject_type||"other")===type&&categoryName(c).toLocaleLowerCase("th")===row.name.toLocaleLowerCase("th")
          );
          const match=(coursesByGrade.get(code)||[]).find(c=>(c.subject_type||"other")===type&&categoryName(c).toLocaleLowerCase("th")===row.name.toLocaleLowerCase("th"));
           html+=matrixCell(code,hours,match&&!match._overviewIsGroup?match.id:"",row.name,type);
        });
        html+='</tr>';
      });
      html+='<tr class="curriculum-matrix-subtotal '+groupClass+'"><th>'+esc(totalTitle)+'</th>';
      codes.forEach(code=>{
        const total=overviewSumHours(coursesByGrade.get(code)||[],c=>(c.subject_type||"other")===type);
        html+='<td><strong>'+formatGradeHours(type==="activity"?sumAllocated(coursesByGrade.get(code)||[],c=>(c.subject_type||"other")===type):total)+'</strong></td>';
      });
      html+='</tr>';
      return html;
    };
    const areaMap=new Map();
    (interactive?[gradeCode,...codes.filter(x=>x!==gradeCode)]:codes).forEach((code,gradePriority)=>(coursesByGrade.get(code)||[]).filter(c=>c.subject_type==="basic").forEach(c=>{
      const area=boardBasicLabel(c);
      if(!area)return;
      const key=area.toLocaleLowerCase("th");
      const current=areaMap.get(key);
      if(!current)areaMap.set(key,{name:area,isGroup:Boolean(c._overviewIsGroup),memberCount:Number(c._overviewMemberCount||0),displayRank:gradePriority*100000+Number(c.sort_order||0)});
      else if(c._overviewIsGroup){
        current.displayRank=Math.min(current.displayRank,gradePriority*100000+Number(c.sort_order||0));
        current.isGroup=true;
        current.memberCount=Math.max(current.memberCount,Number(c._overviewMemberCount||0));
      }
    }));
    const areas=Array.from(areaMap.values()).sort((a,b)=>(interactive?a.displayRank-b.displayRank:0)||a.name.localeCompare(b.name,"th"));
    let body='<tr class="curriculum-matrix-group"><th colspan="'+(codes.length+1)+'">รายวิชาพื้นฐาน</th></tr>';
    areas.forEach(area=>{
      body+='<tr class="curriculum-matrix-item"><th><span>'+esc(area.name)+'</span>'+(area.isGroup?'<small class="curriculum-matrix-group-note">กลุ่มเวลาเดียวกัน'+(area.memberCount>1?' · '+area.memberCount+' รายวิชา':'')+'</small>':'')+'</th>';
      codes.forEach(code=>{
        const hours=overviewSumHours(
          coursesByGrade.get(code)||[],
          c=>c.subject_type==="basic"&&boardBasicLabel(c).toLocaleLowerCase("th")===area.name.toLocaleLowerCase("th")
        );
        const match=(coursesByGrade.get(code)||[]).find(c=>c.subject_type==="basic"&&boardBasicLabel(c).toLocaleLowerCase("th")===area.name.toLocaleLowerCase("th"));
         body+=matrixCell(code,hours,match&&!match._overviewIsGroup?match.id:"",area.name,"basic");
      });
      body+='</tr>';
    });
    body+='<tr class="curriculum-matrix-subtotal"><th>รวมรายวิชาพื้นฐาน</th>';
    codes.forEach(code=>{
      const total=overviewSumHours(coursesByGrade.get(code)||[],c=>c.subject_type==="basic");
      body+='<td><strong>'+formatGradeHours(total)+'</strong></td>';
    });
    body+='</tr>';
    body+=categoryRows("additional","วิชาเพิ่มเติม","รวมวิชาเพิ่มเติม","is-additional");
    body+=categoryRows("activity","กิจกรรมพัฒนาผู้เรียน","รวมกิจกรรมพัฒนาผู้เรียน","is-activity");
    const hasOther=codes.some(code=>(coursesByGrade.get(code)||[]).some(c=>!["basic","additional","activity"].includes(c.subject_type||"other")));
    if(hasOther)body+=categoryRows("other","อื่น ๆ","รวมรายการอื่น ๆ","is-other");
    body+='<tr class="curriculum-matrix-total"><th>รวมเวลาเรียนทั้งหมด</th>';
    codes.forEach(code=>{
      const g=groupFor(code,target.id);
      const calculated=sumAllocated(coursesByGrade.get(code)||[],()=>true);
      const total=calculated;
      body+='<td><strong>'+formatGradeHours(total)+'</strong><small>'+formatGradePeriods(Number(g&&g.weekly_periods_total||0))+' คาบ/สัปดาห์</small></td>';
    });
    body+='</tr><tr class="curriculum-matrix-frame"><th>กรอบเวลาเรียนของโรงเรียน</th>';
    codes.forEach(code=>{
      const g=groupFor(code,target.id);
      body+='<td><strong>'+formatGradeHours(groupHours(g).total)+'</strong><small>'+formatGradePeriods(Number(g&&g.periods_per_week_capacity||0))+' คาบ/สัปดาห์</small></td>';
    });
    body+='</tr><tr class="curriculum-matrix-status"><th>สถานะ</th>';
    codes.forEach(code=>{
      const g=groupFor(code,target.id);
      const annualCapacity=groupHours(g).total;
      const annualHours=sumAllocated(coursesByGrade.get(code)||[],()=>true);
      const annualDiff=annualHours-annualCapacity;
      const annualOff=annualCapacity>0&&Math.abs(annualDiff)>.01;
      const annualStatus=annualOff?(annualDiff>0?'เกิน '+formatGradeHours(annualDiff)+' ชม.':'ขาด '+formatGradeHours(-annualDiff)+' ชม.'):overviewStatusLabel(g);
      body+='<td><span class="curriculum-overview-status '+(annualOff?'warning':overviewStatusClass(g))+'">'+esc(annualStatus)+'</span></td>';
    });
    body+='</tr>';
    const head='<thead><tr><th>หมวดหมู่ / รายการ</th>'+codes.map(code=>'<th class="'+(interactive&&code===gradeCode?"is-current":"")+'">'+(interactive?'<button type="button" class="curriculum-board-grade-action" data-subject-board-grade="'+esc(code)+'" data-subject-board-course="">'+esc(shortGrade(academicGradeLabelFromCode(code)))+' <small>จัด →</small></button>'+boardSelect(code,boardCandidates(code,"","",true),"เพิ่มรายวิชาใน "+shortGrade(academicGradeLabelFromCode(code)),"",true):esc(shortGrade(academicGradeLabelFromCode(code))))+'</th>').join("")+'</tr></thead>';
    return '<article class="curriculum-overview-program '+(interactive?'curriculum-board-program':'')+'"><div class="curriculum-overview-program-head"><div><strong>'+esc(target.label)+'</strong><small>'+esc(target.name)+(year?' · ปีการศึกษา '+esc(year.year_be):'')+'</small></div></div><div class="curriculum-matrix-scroll"><table class="curriculum-matrix">'+head+'<tbody>'+body+'</tbody></table></div></article>';
  };
  const overviewStagesHtml=overviewStageOrder.map(stageKey=>{
    const codes=overviewGradeCodes.filter(code=>overviewStageForGrade(code)===stageKey);
    if(!codes.length)return "";
    let targetsHtml="";
    overviewTargets.forEach(target=>{
      const targetCodes=codes.filter(code=>classes.some(c=>(c.grade_code||academicGradeCode(c.grade_label))===code&&(c.program_id||"")===(target.id||"")));
      if(targetCodes.length)targetsHtml+=overviewProgramMatrixHtml(target,targetCodes);
    });
    if(!targetsHtml)return "";
    const meta=overviewStageMeta[stageKey];
    const printLabel=overviewPrintLabel[stageKey]||meta.label;
    return '<section class="curriculum-overview-stage" data-curriculum-stage-printable data-curriculum-stage-label="'+esc(printLabel)+'"><div class="curriculum-overview-stage-head"><div><p class="eyebrow">CURRICULUM STRUCTURE</p><h3>โครงสร้างเวลาเรียน · '+esc(meta.label)+'</h3><p>ตารางสรุปตามระดับชั้นและโปรแกรมที่โรงเรียนเปิดสอนจริง</p></div><button type="button" class="curriculum-pdf-btn curriculum-pdf-stage" data-print-curriculum-stage data-stage-label="'+esc(printLabel)+'" title="ส่งออก '+esc(printLabel)+' เป็น PDF"><span class="curriculum-pdf-icon" aria-hidden="true">PDF</span><span>'+esc(meta.label)+'</span></button></div><div class="curriculum-overview-program-list">'+targetsHtml+'</div></section>';
  }).join("");
  const curriculumOverviewHtml='<section class="curriculum-overview-shell"><div class="curriculum-overview-toolbar"><div><strong>ภาพรวมโครงสร้างหลักสูตร</strong><span>รูปแบบตารางโครงสร้างเวลาเรียน · แยก PDF ตามช่วงการศึกษาที่โรงเรียนเปิดสอนจริง</span></div></div><div class="curriculum-overview-body">'+overviewStagesHtml+'</div></section>';


  const boardId=selectedProgram?selectedProgram.id:"";
  const boardCodes=targetGradeCodes;
  const boardReady=boardCodes.every(code=>state.subjectWorkspaceCache.has(academicSubjectContextCacheKey(data,boardId||null,code))||
    (code===gradeCode&&Boolean(state.subjectWorkspaceData)));
  const boardHtml='<section class="panel curriculum-live-board" aria-label="ตารางโครงสร้างหลักสูตรทุกระดับชั้น">'+
    '<div class="curriculum-live-board-header"><div><p class="eyebrow">CURRICULUM WORKSPACE</p><h3>ตารางจัดโครงสร้างทั้งหมด · '+esc(targetLabel)+'</h3>'+
    '<p>เปิดสวิตช์เพื่อจัดรายวิชาและชั่วโมงเรียนในตารางได้ทันที ใช้ลูกศร ↑ ↓ เลื่อนลำดับเฉพาะหมวดและชั้นที่เลือก โดยบันทึกทุกครั้งที่ย้าย</p></div>'+
    (state.subjectBoardExpanded&&boardReady?'<label class="curriculum-board-filter">ค้นหาวิชา<input type="search" data-subject-board-filter placeholder="ชื่อหรือรหัสวิชา…" autocomplete="off"></label>':"")+
    (canManage?'<label class="curriculum-board-edit-switch" title="เปิดหรือปิดการแก้ไขโครงสร้างหลักสูตร"><span>แก้ไขรายวิชา</span><input type="checkbox" data-subject-board-edit-toggle '+(canEdit?"checked":"")+'><i aria-hidden="true"></i><strong>'+(canEdit?"เปิด":"ปิด")+'</strong></label>':'<span class="curriculum-board-readonly">ดูข้อมูลตามสิทธิ์</span>')+
    '<button type="button" class="secondary-btn compact-btn" data-subject-board-toggle aria-expanded="'+(state.subjectBoardExpanded?"true":"false")+'">'+(state.subjectBoardExpanded?"ซ่อนตาราง":"แสดงตาราง")+'</button></div>'+
    (state.subjectBoardExpanded?
      (!boardCodes.length?'<p class="curriculum-live-board-loading">ยังไม่มีระดับชั้นในโปรแกรมนี้</p>':
       boardReady?overviewProgramMatrixHtml({id:boardId,label:targetLabel,name:selectedProgram?selectedProgram.name_th:"ห้องปกติ"},boardCodes,true):
       '<div class="curriculum-live-board-loading">กำลังรวบรวมรายวิชาและกลุ่มกิจกรรมทุกชั้นให้ยอดรวมไม่ซ้ำซ้อน… '+
         (state.subjectBoardLoadFailedKey===String(year&&year.id||"")+":"+boardId?'<button type="button" class="secondary-btn compact-btn" data-subject-board-retry>ลองอีกครั้ง</button>':'')+'</div>')+
      '<p class="curriculum-live-board-note">กิจกรรมเพื่อสังคมและสาธารณประโยชน์แสดง 10 ชม. แบบบูรณาการ แต่ไม่บวกซ้ำในยอดกิจกรรมและยอดรวมทั้งหมด</p>':
      '')+
    '</section>';

  const editGuardHtml=canManage&&!state.subjectBoardExpanded?'<section class="subject-edit-toolbar"><div><strong>แก้ไขรายวิชา</strong><small>'+(canEdit?"กำลังเปิดแก้ไข":"ข้อมูลถูกป้องกันการแก้ไข")+'</small></div><label class="academic-edit-switch subject-edit-switch compact"><input type="checkbox" data-subject-edit-switch '+(canEdit?"checked":"")+'><span class="switch-track"><i></i></span></label></section>':'';

  const copyYearHtml=canManage&&year&&gradeCode&&copyYears.length?'<details class="subject-copy-year subject-copy-year-compact"><summary>คัดลอกจากปีการศึกษาก่อน</summary><div class="subject-copy-year-compact-body"><label>ปีต้นทาง<select data-subject-copy-year>'+copyYears.map(y=>'<option value="'+esc(y.id)+'" '+(state.subjectCopyYearId===y.id?"selected":"")+'>'+esc(y.year_be)+'</option>').join("")+'</select></label><button type="button" class="secondary-btn compact-btn" data-copy-subject-year '+(canEdit?"":"disabled")+'>คัดลอกมาใช้</button></div></details>':'';

  return '<section class="academic-page subjects-workspace subjects-workspace-v2">'+academicNavHtml("subjects",data)+
    '<section class="panel subjects-v2-head combined-curriculum-head"><div><h2>โครงสร้างหลักสูตรและเวลาเรียน</h2><p class="panel-sub">เลือกห้อง/โปรแกรมและระดับชั้น แล้วจัดรายวิชาให้ครบตามกรอบเวลา</p></div><div class="subjects-context-chips">'+
      (year?'<span>ปี '+esc(year.year_be)+'</span>':'')+'<span>'+classes.length+' ห้อง</span>'+
    '</div></section>'+
    '<nav class="panel subject-main-tabs" aria-label="มุมมองโครงสร้างหลักสูตร">'+
      '<button type="button" class="'+(mainView==="manage"?"active":"")+'" data-subject-main-view="manage">จัดโครงสร้าง</button>'+
      '<button type="button" class="'+(mainView==="overview"?"active":"")+'" data-subject-main-view="overview">รายงานภาพรวม / PDF</button>'+
    '</nav>'+
    '<div class="subject-main-manage '+(mainView==="manage"?"":"hidden")+'">'+
    '<section class="panel subjects-v2-context subject-progress-context">'+
      '<div class="subjects-v2-context-row"><div><strong>ห้อง / โปรแกรม</strong></div><div class="subject-target-tabs subject-progress-tabs">'+targetTabs+'</div></div>'+
      '<div class="subjects-v2-context-row"><div><strong>ระดับชั้น</strong></div><div class="subject-grade-tabs subject-progress-tabs">'+(gradeTabs||'<span class="muted">ยังไม่มีระดับชั้น</span>')+'</div></div>'+

    '</section>'+
    boardHtml+
    '<div id="subject-grade-editor-anchor" class="curriculum-grade-editor-anchor"><strong>จัดรายละเอียด '+esc(shortGrade(gradeLabel))+' · '+esc(targetLabel)+'</strong><span>เลือกช่องจากตารางด้านบนเพื่อเปลี่ยนชั้น</span></div>'+
    editGuardHtml+
    copyYearHtml+
    curriculumFrameworkHtml+
    confirmationHtml+
    '<section class="panel subject-workspace-panel subjects-v2-panel">'+
      '<nav class="subject-workspace-tabs subjects-v2-tabs">'+
        '<button type="button" class="'+(workspaceView==="selected"?"active":"")+'" data-subject-workspace-view="selected">หลักสูตรของโรงเรียน <span>'+selectedCourses.length+'</span></button>'+
        '<button type="button" class="'+(workspaceView==="library"?"active":"")+'" data-subject-workspace-view="library">คลังกลาง <span>'+centralOnlyCount+'</span></button>'+
      '</nav>'+
      (workspaceView==="selected"
        ?'<div class="subject-workspace-content subjects-v2-content">'+
          '<div class="subject-workspace-head"><div><h2>'+esc(shortGrade(gradeLabel))+' · '+esc(targetLabel)+'</h2><p>ค้นหาจากทุกคลังก่อนเพิ่ม หากไม่พบจึงสร้างใหม่และเก็บที่มาของรายวิชาอัตโนมัติ</p></div><div class="subject-workspace-head-actions"><button type="button" class="primary-btn compact-btn" data-open-subject-finder '+(canEdit?"":"disabled")+'>＋ เพิ่มรายวิชา</button><button type="button" class="secondary-btn compact-btn" data-open-subject-library>คลังมาตรฐานกลาง</button><button type="button" class="secondary-btn compact-btn" data-export-subjects>ส่งออก CSV</button></div></div>'+
          schoolGradeHoursHtml+
          parallelTools+
          schoolGroups+
          (canEdit&&gradeCode?'<section id="subject-finder-panel" class="subject-finder-panel hidden"><div class="subject-custom-form-head"><div><strong>ค้นหาก่อนเพิ่มรายวิชา</strong><small>ค้นพร้อมกันจากคลังมาตรฐานกลาง · คลังรายวิชาร่วม · คลังของโรงเรียน</small></div><button type="button" class="text-btn" data-close-subject-finder>ปิด</button></div><form id="subject-finder-form" class="subject-finder-form"><label class="wide">รหัสหรือชื่อรายวิชา <span class="required-mark">*</span><input name="query" required autocomplete="off" placeholder="เช่น อ31205 หรือ ภาษาอังกฤษเพื่อการสื่อสาร"></label><label>องค์ประกอบหลักสูตร<select name="subject_type"><option value="">ทุกองค์ประกอบ</option><option value="basic">รายวิชาพื้นฐาน</option><option value="additional">รายวิชาเพิ่มเติม</option><option value="activity">กิจกรรมพัฒนาผู้เรียน</option></select></label><button type="submit" class="primary-btn compact-btn">ค้นหา</button></form><div class="subject-finder-hint">ระบบตรวจทั้งรหัสตรง ชื่อตรง ชื่อใกล้เคียง กลุ่มสาระ และชื่อเรียกอื่น เพื่อช่วยลดรายการซ้ำ</div><div class="subject-finder-results" data-subject-finder-results><div class="subject-finder-empty">พิมพ์รหัสหรือชื่อวิชาแล้วกดค้นหา</div></div><div class="subject-finder-create hidden" data-subject-finder-create><span>ไม่พบรายการที่ต้องการ?</span><button type="button" class="secondary-btn compact-btn" data-show-create-subject>สร้างรายวิชาใหม่</button></div></section><form id="subject-library-custom-form" class="subject-custom-form hidden"><div class="subject-custom-form-head"><div><strong>สร้างรายการใหม่ของโรงเรียน</strong><small>ใช้เมื่อค้นจากทุกคลังแล้วไม่พบรายการที่ต้องการ · ผูกกับ '+esc(shortGrade(gradeLabel))+' · '+esc(targetLabel)+'</small></div><button type="button" class="text-btn" data-close-custom-subject>ปิด</button></div><div class="subject-custom-grid"><label>องค์ประกอบหลักสูตร <select name="subject_type" required><option value="additional">รายวิชาเพิ่มเติม</option><option value="activity">กิจกรรมพัฒนาผู้เรียน</option></select></label><label>ประเภทย่อย<select name="subject_subtype" data-custom-subject-subtype>'+academicSubjectSubtypeOptions("additional","")+'</select></label><label>รหัสวิชา<input name="subject_code" placeholder="เช่น อ31205"></label><label class="wide">ชื่อรายวิชา <span class="required-mark">*</span><input name="subject_name" required></label><label class="wide">กลุ่มสาระ / หมวด<input name="learning_area" placeholder="เช่น ภาษาต่างประเทศ"></label><label class="wide">ชื่อเรียกอื่น / คำค้น<input name="aliases" placeholder="คั่นด้วยเครื่องหมายจุลภาค เช่น อังกฤษสื่อสาร, English Communication"></label><label>กรอบ/รุ่นหลักสูตร<input name="curriculum_version" placeholder="เช่น หลักสูตรสถานศึกษา 2569"></label><label class="subject-share-check"><input type="checkbox" name="share_to_catalog" checked><span>เผยแพร่เข้าคลังรายวิชาร่วม ให้โรงเรียนอื่นค้นหาและเลือกใช้ได้</span></label></div><div class="subject-custom-note">รายวิชาพื้นฐานไม่สร้างใหม่จากหน้านี้ ให้เลือกจากคลังมาตรฐานกลาง ส่วนรายการใหม่จะบันทึกในคลังโรงเรียนและเก็บแหล่งที่มาเพื่อใช้อ้างอิงย้อนหลัง</div><div class="subject-custom-actions"><button type="button" class="text-btn" data-back-to-subject-search>กลับไปค้นหา</button><button type="submit" class="primary-btn">สร้างและเพิ่มในชั้นนี้</button></div></form>':'')+
          (canManage?'<form id="school-subject-library-edit-form" class="subject-custom-form hidden"><input type="hidden" name="subject_id"><div class="subject-custom-form-head"><div><strong>แก้ไขรายการในคลังโรงเรียน</strong><small>เปลี่ยนประเภทที่โรงเรียนใช้ โดยไม่แก้ข้อมูลคลังกลาง</small></div><button type="button" class="text-btn" data-close-school-subject-edit>ปิด</button></div><div class="subject-custom-grid"><label>องค์ประกอบหลักสูตร <select name="subject_type" required><option value="additional">รายวิชาเพิ่มเติม</option><option value="activity">กิจกรรมพัฒนาผู้เรียน</option><option value="other">อื่น ๆ</option></select></label><label>ประเภทย่อย<select name="subject_subtype" data-school-subject-subtype></select></label><label>รหัสวิชา/กิจกรรม<input name="subject_code"></label><label class="wide">ชื่อรายการ <span class="required-mark">*</span><input name="subject_name" required></label><label class="wide">กลุ่มสาระ / หมวด<input name="learning_area"></label></div><div class="subject-custom-note"><strong>การแก้ไขในคลังโรงเรียน</strong><br>ถ้ายังไม่เคยนำรายการนี้ไปใช้ ระบบจะแก้รายการเดิมทันที หากเคยใช้ในปีการศึกษาใดแล้ว ระบบจะเก็บข้อมูลปีเดิมไว้และสร้างรุ่นปัจจุบันสำหรับการนำไปใช้ครั้งถัดไป</div><div class="subject-custom-actions"><button type="button" class="text-btn" data-close-school-subject-edit>ยกเลิก</button><button type="submit" class="primary-btn">บันทึกการแก้ไข</button></div></form>':'')+
        '</div>'
        :'<div class="subject-workspace-content subjects-v2-content subject-library-content">'+
          '<div class="subject-ministry-note"><div><strong>คลังกลาง · '+esc(scopeLabel)+'</strong><p>'+(scope==="activity"?'กิจกรรมนักเรียนที่ใช้รหัสเดียวกันถูกแยกเป็นคนละตัวเลือก โรงเรียนเพิ่มได้หลายรายการตามที่เปิดสอนจริง ระบบนับเวลาเป็นช่องเดียวเมื่อใช้รหัสเดียวกัน และ ปพ.1 จะใช้ชื่อกิจกรรมที่ลงทะเบียนให้ผู้เรียนรายคนนั้น':'รวบรวมรหัส ชื่อรายวิชา และเวลาเรียนมาตรฐานกลางขั้นต่ำตามแม่แบบหลักสูตรแกนกลาง 2551/ฉบับปรับปรุง 2560 เมื่อโรงเรียนเพิ่มรายวิชา ระบบจะคัดลอกเวลาเรียนเป็นค่าเริ่มต้นของโรงเรียน และโรงเรียนสามารถปรับเฉพาะค่าของตนเองได้ภายหลัง')+'</p><a href="https://www.academic.obec.go.th/web/mission/view/34" target="_blank" rel="noopener">อ้างอิงหลักสูตรแกนกลางและเอกสาร สพฐ. ↗</a></div><span>คลังกลาง</span></div>'+
          '<div class="subject-library-toolbar"><div class="subject-scope-tabs">'+scopeTabs+'</div>'+(centralOnlyCount>4?'<label class="subject-library-search"><input type="search" data-subject-library-search placeholder="ค้นหารหัส ชื่อวิชา หรือกลุ่มสาระ"></label>':'')+'</div>'+
          (scope==="additional"
            ?'<div class="subject-guidance-box"><strong>รายวิชาเพิ่มเติม</strong><p>ไม่มีรายการบังคับชุดเดียวสำหรับทุกโรงเรียน ให้สร้างในแท็บ “หลักสูตรของโรงเรียน” ตามหลักสูตรสถานศึกษา</p>'+(canManage?'<button type="button" class="primary-btn compact-btn" data-subject-workspace-view="selected">ไปสร้างวิชาเพิ่มเติม</button>':'')+'</div>'
            :'<div class="subject-library-list" data-subject-library-list>'+centralRowsOnly+
              (!centralOnlyCount?'<div class="empty-state compact-empty"><div class="empty-icon">✓</div><h3>ไม่มีรายการที่ยังเพิ่มได้</h3><p>รายการของ '+esc(shortGrade(gradeLabel))+' ในหมวดนี้ถูกนำมาใช้ในหลักสูตรโรงเรียนแล้ว</p></div>':'')+
            '</div><div class="subject-library-no-results hidden" data-subject-library-no-results>ไม่พบรายวิชาที่ค้นหา</div>')+
        '</div>')+
    '</section>'+
    '</div>'+
    (mainView==="overview"?curriculumOverviewHtml:"")+
  '</section>';
}
function renderAcademicSubjectsCached(preservePosition=false){
  const main=q("#main");
  if(!main||!state.academicData)return renderRoute();
  const scrollTop=preservePosition?window.scrollY:null;
  const renderId=++state.routeRenderId;
  main.innerHTML=routeBackNavigationHtml("academics")+academicSubjectsHtml(state.academicData,state.academicTimeline);
  bindBuddhistDatePickers(main);
  bindAcademics();
  focusActiveAcademicTimeline();
  main.classList.remove("route-pending");
  main.removeAttribute("aria-busy");
  if(scrollTop!=null){
    window.requestAnimationFrame(()=>{
      if(renderId===state.routeRenderId)window.scrollTo({top:scrollTop,behavior:"auto"});
    });
  }
  return Promise.resolve();
}


function academicCurriculumHtml(data,embedded=false){
  const courseTimeById=new Map(((data.course_time_overview&&data.course_time_overview.items)||[]).map(x=>[x.course_id,x]));
  const readiness=state.curriculumReadiness||{groups:[]};
  const schoolGradeSet=new Set(academicCurriculumGradeCodes(data));
  const items=(data.courses||[]).filter(c=>schoolGradeSet.has(c.grade_code||academicGradeCode(c.grade_label)));
  const subjects=(data.subjects||[]).filter(s=>s.is_active),year=academicSelectedYear(data),canManage=Boolean(data.can_manage_subjects);
  const f=state.academicFilters||{};
  if(f.grade_label&&!academicGradeValues(data).includes(f.grade_label))state.academicFilters={...f,grade_label:""};
  const currentFilters=state.academicFilters||{};
  const filtered=items
    .filter(x=>(!currentFilters.grade_label||x.grade_label===currentFilters.grade_label)&&(!currentFilters.program_id||x.program_id===currentFilters.program_id))
    .sort((a,b)=>academicGradeOrder(a.grade_label)-academicGradeOrder(b.grade_label)||(Number(a.sort_order||0)-Number(b.sort_order||0))||String(a.subject_code||"").localeCompare(String(b.subject_code||""),"th",{numeric:true})||String(a.subject_name||"").localeCompare(String(b.subject_name||""),"th"));
  const gradeOptions=academicGradeValues(data);
  const terms=year&&year.terms||[];
  const schoolGrades=academicCurriculumGradeRows(data);
  const filterGradeCode=academicGradeCode(currentFilters.grade_label);
  if(!schoolGrades.some(g=>g.grade_code===state.academicPresetGrade)){
    state.academicPresetGrade=(filterGradeCode&&schoolGrades.some(g=>g.grade_code===filterGradeCode)?filterGradeCode:(schoolGrades[0]&&schoolGrades[0].grade_code))||"";
  }
  const activeSchoolGrade=schoolGrades.find(g=>g.grade_code===state.academicPresetGrade)||schoolGrades[0]||null;
  const selectedProgram=(data.programs||[]).find(p=>p.id===currentFilters.program_id)||null;
  const selectedProgramLabel=selectedProgram?selectedProgram.name_th:"ห้องปกติ";
  const selectedFrameworkGroup=activeSchoolGrade
    ?(readiness.groups||[]).find(g=>g.grade_code===activeSchoolGrade.grade_code&&(g.program_id||"")===(selectedProgram?selectedProgram.id:""))||null
    :null;
  const curriculumFrameworkHtml=academicCurriculumTimeFrameworkHtml(selectedFrameworkGroup,activeSchoolGrade&&activeSchoolGrade.grade_label);
  const courseInContext=(c,gradeCode)=>c.is_active!==false&&c.grade_code===gradeCode&&(
    selectedProgram
      ?(c.program_id===selectedProgram.id||(!c.program_id&&(c.subject_type==="basic"||c.subject_type==="activity")))
      :!c.program_id
  );
  const schoolBaseCourses=activeSchoolGrade
    ?items.filter(c=>courseInContext(c,activeSchoolGrade.grade_code))
      .sort((a,b)=>Number(a.sort_order||0)-Number(b.sort_order||0)||String(a.subject_code||"").localeCompare(String(b.subject_code||""),"th",{numeric:true})||String(a.subject_name||"").localeCompare(String(b.subject_name||""),"th"))
    :[];
  const schoolBaseRows=schoolBaseCourses.map((c,index)=>{
    const ti=courseTimeById.get(c.id)||null,standard=ti&&(ti.standard_current||ti.standard_snapshot)||null;
    const standardText=academicStandardTimeSummary(standard),schoolText=academicSchoolTimeSummary(c,standard);
    return '<div class="curriculum-preset-row is-present '+(ti&&ti.time_customized?"time-customized":"")+'">'+
      '<span class="preset-order">'+(index+1)+'</span>'+
      '<span class="preset-code">'+esc(c.subject_code||"—")+'</span>'+
      '<div class="preset-subject"><strong>'+esc(c.subject_name)+'</strong><div class="academic-course-classification"><span class="subject-type-chip '+esc(c.subject_type||"other")+'">'+esc(academicSubjectTypeLabel(c.subject_type))+'</span>'+(c.subject_subtype?'<span class="subject-subtype-chip">'+esc(academicSubjectSubtypeLabel(c.subject_subtype))+'</span>':'')+'</div><small>'+esc(c.learning_area||"ไม่ระบุกลุ่มสาระ")+(c.program_name?' · '+esc(c.program_name):'')+'</small>'+(standard?'<em>มาตรฐาน: '+esc(standardText)+(academicTimeTemplateDiffers(ti)?' · มีมาตรฐานฉบับใหม่':'')+'</em>':'')+'</div>'+
      '<span class="preset-weekly">'+esc(schoolText)+'</span>'+
      '<span class="preset-annual">'+(standard?(ti&&ti.time_customized?'ปรับจากมาตรฐาน':'ตามมาตรฐาน'):'กำหนดโดยโรงเรียน')+'</span>'+
      '<span class="pill '+(ti&&ti.time_customized?"warning":"success")+'">'+(ti&&ti.time_customized?"โรงเรียนปรับแล้ว":"อยู่ในฐานโรงเรียน")+'</span>'+
    '</div>';
  }).join("");

  const rows=filtered.map((c,index)=>{
    const ti=courseTimeById.get(c.id)||null,standard=ti&&(ti.standard_current||ti.standard_snapshot)||null;
    const termText=(c.term_plans||[]).map(t=>'ภาค '+t.term_no+': '+(t.term_hours!=null?Number(t.term_hours).toLocaleString("th-TH")+' ชม. · ':'')+(t.weekly_periods!=null?Number(t.weekly_periods).toLocaleString("th-TH")+' คาบ/สัปดาห์':'บูรณาการ')).join(' · ');
    const schoolText=academicSchoolTimeSummary(c,standard),standardText=academicStandardTimeSummary(standard);
    return '<div class="academic-course-row '+(!c.is_active?"muted-row":"")+' '+(ti&&ti.time_customized?"time-customized":"")+'">'+
      '<div class="academic-course-grade"><strong>'+esc(shortGrade(c.grade_label))+'</strong><small>ลำดับ '+(index+1)+' · '+esc(c.program_name||"ทั่วไป")+'</small></div>'+
      '<div class="academic-course-subject"><strong>'+esc(c.subject_code?c.subject_code+" "+c.subject_name:c.subject_name)+'</strong><div class="academic-course-classification"><span class="subject-type-chip '+esc(c.subject_type||"other")+'">'+esc(academicSubjectTypeLabel(c.subject_type))+'</span>'+(c.subject_subtype?'<span class="subject-subtype-chip">'+esc(academicSubjectSubtypeLabel(c.subject_subtype))+'</span>':'')+'<span class="subject-area-text">'+esc(c.learning_area||"ไม่ระบุกลุ่มสาระ")+'</span></div>'+(standard?'<em>มาตรฐานกลาง: '+esc(standardText)+(academicTimeTemplateDiffers(ti)?' · มีมาตรฐานฉบับใหม่':'')+'</em>':'')+'</div>'+
      '<div class="academic-course-hours"><strong>'+esc(schoolText)+'</strong><small>'+(ti&&ti.time_customized?'โรงเรียนปรับจากมาตรฐาน':standard?'โรงเรียนใช้ค่ามาตรฐาน':'เวลาเรียนของโรงเรียน')+'</small></div>'+
      '<div class="academic-course-term"><span>'+esc(termText||"ยังไม่กำหนดคาบรายภาค")+'</span></div>'+
      (canManage?'<div class="academic-course-actions"><button type="button" class="secondary-btn compact-btn" data-edit-course="'+esc(c.id)+'">แก้ไข</button>'+(standard&&standard.standard_kind!=="three_year_band_allocation"?'<button type="button" class="secondary-btn compact-btn" data-reset-course-time-standard="'+esc(c.id)+'">คืนมาตรฐาน</button>':'')+'</div>':'')+
    '</div>';
  }).join("");

  const termInputs=terms.map(t=>'<div class="academic-term-plan-box"><strong>'+esc(t.name||("ภาคเรียนที่ "+t.term_no))+'</strong><label>คาบ/สัปดาห์<input name="weekly_'+esc(t.id)+'" type="number" min="0" step="0.25" placeholder="เช่น 5"></label><label>ชั่วโมง/ภาค<input name="hours_'+esc(t.id)+'" type="number" min="0" step="0.5" placeholder="เว้นว่างได้"></label></div>').join("");
  const schoolGradeButtons=schoolGrades.map(g=>{
    const count=items.filter(c=>courseInContext(c,g.grade_code)).length;
    return '<button type="button" class="curriculum-grade-choice '+(activeSchoolGrade&&activeSchoolGrade.grade_code===g.grade_code?"active":"")+'" data-preset-grade="'+esc(g.grade_code)+'"><strong>'+esc(shortGrade(g.grade_label))+'</strong><small>'+count+' รายวิชาในฐานโรงเรียน</small><em>'+count+'</em></button>';
  }).join("");

  return (embedded?'<section class="combined-curriculum-time" id="combined-curriculum-time">':'<section class="academic-page">'+academicNavHtml("subjects",data))+
    (year?'<section class="panel curriculum-preset-panel"><div class="panel-head"><div><p class="eyebrow">SCHOOL SUBJECT BASE</p><h2>ฐานรายวิชาตามระดับชั้นของโรงเรียน</h2><p class="panel-sub">แสดงเฉพาะรายวิชาที่เพิ่มเข้าฐานข้อมูลของโรงเรียนแล้วเท่านั้น รายการที่ยังอยู่เฉพาะคลังกลางจะไม่แสดงในส่วนนี้</p></div><span class="pill neutral">'+esc(selectedProgramLabel)+'</span></div>'+
      '<div class="curriculum-grade-choices">'+schoolGradeButtons+'</div>'+
      (activeSchoolGrade?'<div class="curriculum-preset-summary"><div><small>ระดับชั้น</small><strong>'+esc(activeSchoolGrade.grade_label)+'</strong></div><div><small>รายวิชาในฐานโรงเรียน</small><strong>'+Number(schoolBaseCourses.length).toLocaleString("th-TH")+'</strong></div><div><small>บริบท</small><strong>'+esc(selectedProgramLabel)+'</strong></div></div>':'')+
      (schoolBaseRows?'<div class="curriculum-preset-list">'+schoolBaseRows+'</div>':'<div class="empty-state compact-empty"><div class="empty-icon">📚</div><h3>ยังไม่มีรายวิชาในฐานของระดับชั้นนี้</h3><p>เพิ่มรายวิชาจากคลังกลางหรือสร้างรายวิชาของโรงเรียนก่อน</p></div>')+
      '<div class="curriculum-preset-actions"><div class="notice"><strong>ฐานกลางแยกจากฐานโรงเรียน</strong><br>ระบบจะไม่นำรายวิชาจากคลังกลางเข้ามาปะปนหรือเพิ่มอัตโนมัติ เมื่อเลือกเพิ่มแล้วจึงจะปรากฏในฐานรายวิชาของโรงเรียน</div>'+(canManage?'<a class="primary-btn" href="#/academics/subjects">＋ เพิ่มจากคลังรายวิชากลาง</a>':'')+'</div>'+
    '</section>':'')+
    curriculumFrameworkHtml+
    '<section class="panel"><div class="panel-head"><div><p class="eyebrow">CURRICULUM STRUCTURE</p><h2>โครงสร้างเวลาเรียน</h2><p class="panel-sub">'+(year?'ปีการศึกษา '+esc(year.year_be):'ยังไม่ได้เลือกปี')+' · แสดงประเภทของแต่ละรายการและแก้ไขได้ · ระบบเรียงลำดับอัตโนมัติตามมาตรฐาน: พื้นฐาน → เพิ่มเติม → กิจกรรมพัฒนาผู้เรียน → อื่น ๆ และเรียงตามกลุ่มสาระ/รหัสมาตรฐาน</p></div><span class="pill">'+items.length+' รายการ</span></div>'+
      '<form id="academic-course-filter" class="academic-course-filter"><label>ระดับชั้น<select name="grade_label">'+academicGradeOptionsHtml(data,currentFilters.grade_label||"",true)+'</select></label><label>โปรแกรม<select name="program_id">'+academicProgramOptions(data,currentFilters.program_id||"",true)+'</select></label><button class="secondary-btn" type="button" data-reset-course-filter>ล้างตัวกรอง</button></form>'+
      (rows?'<div class="academic-course-list">'+rows+'</div>':'<div class="empty-state compact-empty"><div class="empty-icon">📚</div><h3>'+(items.length?'ไม่พบรายการตามระดับชั้น/โปรแกรมที่เลือก':'ยังไม่มีโครงสร้างเวลาเรียน')+'</h3><p>ใช้ชุดวิชาหลักด้านบน หรือเพิ่มรายวิชาเองด้านล่าง</p></div>')+
    '</section>'+
    (canManage&&year?'<section class="panel curriculum-quick-add-panel"><div class="panel-head"><div><p class="eyebrow">ADD MISSING SUBJECT</p><h2>เพิ่มรายวิชาที่ขาดเอง</h2><p class="panel-sub">กรอกรหัสและชื่อวิชาได้ทันที ถ้ารหัสมีอยู่ในทะเบียนรายวิชา ระบบจะนำรายการเดิมมาใช้โดยไม่สร้างซ้ำ</p></div><a class="secondary-btn compact-btn" href="#/academics/subjects">เปิดทะเบียนรายวิชา</a></div>'+
      '<form id="academic-quick-course-form" class="academic-form academic-form-3">'+
        '<label>โปรแกรม<select name="program_id">'+academicProgramOptions(data,currentFilters.program_id||"",false)+'</select></label>'+
        '<label>ระดับชั้น <span class="required-mark">*</span><select name="grade_label" required>'+academicGradeOptionsHtml(data,currentFilters.grade_label||activeSchoolGrade&&activeSchoolGrade.grade_label||gradeOptions[0]||"",false)+'</select></label>'+
        
        '<label>รหัสวิชา<input name="subject_code" placeholder="เช่น ท15101"></label>'+
        '<label>ชื่อรายวิชา <span class="required-mark">*</span><input name="subject_name" required placeholder="ชื่อรายวิชา"></label>'+
        '<label>ประเภท<select name="subject_type">'+academicSubjectTypeOptions("basic")+'</select></label>'+
        '<label>กลุ่มสาระ / หมวด<input name="learning_area" placeholder="เว้นว่างได้"></label>'+
        '<label>คาบ/สัปดาห์<input name="weekly_periods" type="number" min="0.25" step="0.25" placeholder="เช่น 5"></label>'+
        '<label>เวลาเรียน (ชม./ปี)<input name="annual_hours" type="number" min="0.5" step="0.5" placeholder="เช่น 200"></label>'+
        '<div class="academic-form-actions span-all"><button type="reset" class="secondary-btn">ล้าง</button><button type="submit" class="primary-btn">＋ เพิ่มรายวิชาในระดับชั้นนี้</button></div>'+
      '</form>'+
    '</section>':'')+
    (canManage&&year?'<section class="panel academic-form-panel curriculum-existing-subject-panel"><div class="panel-head"><div><h2 data-course-form-title>เลือกจากทะเบียนรายวิชา</h2><p class="panel-sub">สำหรับรายวิชาที่มีในทะเบียนอยู่แล้ว สามารถเลือกมาเพิ่มในระดับชั้นได้โดยไม่ต้องพิมพ์รหัสและชื่อใหม่</p></div></div>'+
      (subjects.length?'<form id="academic-course-form" class="academic-form academic-course-form" data-id=""><input type="hidden" name="academic_year_id" value="'+esc(year.id)+'"><label>โปรแกรม<select name="program_id">'+academicProgramOptions(data,currentFilters.program_id||"",false)+'</select></label><label>ระดับชั้น <span class="required-mark">*</span><select name="grade_label" required>'+academicGradeOptionsHtml(data,currentFilters.grade_label||activeSchoolGrade&&activeSchoolGrade.grade_label||gradeOptions[0]||"",false)+'</select></label><label>รายวิชา <span class="required-mark">*</span><select name="subject_id" required>'+academicCourseSubjectOptionsHtml(data,currentFilters.grade_label||activeSchoolGrade&&activeSchoolGrade.grade_label||gradeOptions[0]||"")+'</select></label><label>ประเภท/องค์ประกอบหลักสูตร <span class="required-mark">*</span><select name="subject_type" data-course-subject-type required>'+academicSubjectTypeOptions("basic")+'</select></label><label>ประเภทย่อย<select name="subject_subtype" data-course-subject-subtype>'+academicSubjectSubtypeOptions("basic","")+'</select></label><label>ชั่วโมง/ปี<input name="annual_hours" type="number" min="0" step="0.5" placeholder="เช่น 200"></label><label>หน่วยกิต<input name="credits" type="number" min="0" step="0.5" placeholder="ใช้เมื่อหลักสูตรกำหนด"></label><div class="academic-auto-order-note"><strong>ลำดับอัตโนมัติ</strong><span>ระบบจัดตามประเภท กลุ่มสาระ และรหัสมาตรฐาน ไม่ต้องเลื่อนขึ้น–ลงเอง</span></div><label class="check-row"><input name="is_active" type="checkbox" checked><span>ใช้งาน</span></label><label class="span-all">หมายเหตุ<textarea name="notes" rows="2"></textarea></label><div class="span-all"><div class="academic-term-plan-title">คาบ/ชั่วโมงแยกตามภาคเรียน</div><div class="academic-term-plan-grid">'+(termInputs||'<div class="notice warning">ปีการศึกษานี้ยังไม่มีภาคเรียน กรุณาเพิ่มภาคเรียนก่อน</div>')+'</div></div><div class="academic-form-actions span-all"><button type="button" class="secondary-btn" data-reset-course-form>ล้าง</button><button type="submit" class="primary-btn">บันทึกโครงสร้างรายวิชา</button></div></form>':'<div class="notice warning"><strong>ยังไม่มีทะเบียนรายวิชา</strong><br>เพิ่มวิชาใหม่จากแบบฟอร์มด้านบนได้ทันที</div>')+
    '</section>':'')+
  '</section>';
}

function teachingWorkloadStatusLabel(value){
  return ({draft:"ฉบับร่าง",submitted:"รอตรวจสอบ",approved:"อนุมัติแล้ว",returned:"ส่งกลับแก้ไข",cancelled:"ยกเลิก"})[value]||value||"-";
}
function teachingWorkloadStatusClass(value){
  return value==="approved"?"success":value==="submitted"?"warning":value==="returned"?"danger":"";
}
function teachingRoleLabel(value){
  return ({main:"ครูผู้สอนหลัก",co_teacher:"ครูผู้สอนร่วม",support:"ผู้ช่วย/สนับสนุนการสอน"})[value]||value||"-";
}
function teachingRoleOptions(selected){
  return [["main","ครูผู้สอนหลัก"],["co_teacher","ครูผู้สอนร่วม"],["support","ผู้ช่วย/สนับสนุนการสอน"]]
    .map(([v,l])=>'<option value="'+v+'" '+(selected===v?"selected":"")+'>'+l+'</option>').join("");
}
function workloadSelectedYear(page){
  return (page.years||[]).find(y=>y.id===page.selected_year_id)||null;
}
function workloadSelectedTerm(page){
  const y=workloadSelectedYear(page);
  return y&&(y.terms||[]).find(t=>t.id===page.selected_term_id)||null;
}
async function loadTeachingWorkloadPage(){
  const school=currentSchool();
  if(!school)throw new Error("กรุณาเลือกสถานศึกษา");
  const res=await supabase.rpc("lao_teaching_workload_page",{
    p_school_id:school.id,
    p_academic_year_id:state.academicYearId||null,
    p_term_id:state.academicTermId||null,
    p_status:null,
    p_personnel_id:null
  });
  if(res.error)throw res.error;
  state.teachingWorkloadData=res.data||{};
  state.academicTermId=state.teachingWorkloadData.selected_term_id||null;
  return state.teachingWorkloadData;
}
function teachingProgramAbbreviation(page,row){
  if(!row||!row.program_name&&!row.program_id)return "";
  const programs=page&&page._programs||[];
  const matched=programs.find(p=>
    (row.program_id&&p.id===row.program_id)
    ||(row.program_name&&String(p.name_th||"").trim()===String(row.program_name||"").trim())
  );
  return String(matched&&matched.code||row.program_code||row.program_name||"").trim();
}
function teachingOfferingOptions(page,selectedKey){
  const rows=page.offerings||[];
  return '<option value="">เลือกรายวิชาและห้อง</option>'+rows.map(o=>{
    const subject=(o.subject_code?o.subject_code+" · ":"")+o.subject_name;
    const programLabel=teachingProgramAbbreviation(page,o);
    const tail=(programLabel?" · "+programLabel:"")+(o.suggested_weekly_periods!=null?" · โครงสร้าง "+Number(o.suggested_weekly_periods).toLocaleString("th-TH")+" คาบ/สัปดาห์":"");
    return '<option value="'+esc(o.key)+'" data-periods="'+esc(o.suggested_weekly_periods==null?"":o.suggested_weekly_periods)+'" '+(o.key===selectedKey?"selected":"")+'>'+esc(subject+" · "+o.class_short+tail)+'</option>';
  }).join("");
}
function teachingWorkloadRowHtml(page,item,index){
  const key=item?(item.course_id+"|"+item.class_section_id):"";
  return '<div class="teaching-editor-row" data-teaching-row>'+
    '<span class="teaching-row-no" data-teaching-row-no>'+(index+1)+'</span>'+
    '<label class="teaching-offering-field"><span>รายวิชา / ชั้นเรียน</span><select data-teaching-offering required>'+teachingOfferingOptions(page,key)+'</select></label>'+
    '<label><span>คาบ/สัปดาห์</span><input data-teaching-periods type="number" min="0.5" step="0.5" required value="'+esc(item&&item.weekly_periods!=null?item.weekly_periods:"")+'" placeholder="เช่น 5"></label>'+
    '<label><span>หน้าที่</span><select data-teaching-role>'+teachingRoleOptions(item&&item.teaching_role||"main")+'</select></label>'+
    '<label class="teaching-note-field"><span>หมายเหตุ</span><input data-teaching-note value="'+esc(item&&item.notes||"")+'" placeholder="เว้นว่างได้"></label>'+
    '<button type="button" class="icon-btn teaching-remove-btn" data-remove-teaching-row aria-label="ลบรายการ" title="ลบรายการ">×</button>'+
  '</div>';
}
function workloadItemListHtml(items,page){
  if(!items||!items.length)return '<div class="academic-empty-line">ยังไม่มีรายการสอน</div>';
  return '<div class="teaching-item-list">'+items.map(i=>{
    const programLabel=teachingProgramAbbreviation(page,i);
    return '<div class="teaching-item"><div><strong>'+esc((i.subject_code?i.subject_code+" · ":"")+i.subject_name)+'</strong><small>'+esc(i.class_short)+(programLabel?' · '+esc(programLabel):'')+' · '+esc(teachingRoleLabel(i.teaching_role))+'</small></div><span>'+Number(i.weekly_periods||0).toLocaleString("th-TH")+' คาบ/สัปดาห์</span></div>';
  }).join("")+'</div>';
}
function workloadEditorHtml(page,workload,personnel){
  const canManage=Boolean(page.can_manage),canApprove=Boolean(page.can_approve);
  if(!personnel)return canManage
    ?'<section class="panel teaching-editor-panel"><div class="empty-state compact-empty"><div class="empty-icon">👤</div><h3>เลือกบุคลากรเพื่อจัดภาระงานสอน</h3><p>เลือกจากรายชื่อด้านบน ระบบจะแสดงรายการเดิมของภาคเรียนนี้ถ้ามี</p></div></section>'
    :'<section class="panel teaching-editor-panel"><div class="empty-state compact-empty"><div class="empty-icon">🔗</div><h3>ยังไม่เชื่อมบัญชีกับทะเบียนบุคลากร</h3><p>กรุณาติดต่อฝ่ายบุคลากรเพื่อเชื่อมบัญชีก่อนเสนอภาระงานสอน</p></div></section>';

  const status=workload&&workload.status||"draft";
  const locked=!canManage&&["submitted","approved"].includes(status);
  if(locked){
    return '<section class="panel teaching-editor-panel"><div class="panel-head"><div><p class="eyebrow">MY TEACHING LOAD</p><h2>'+esc(personnel.full_name||workload.personnel_name||"ภาระงานสอน")+'</h2><p class="panel-sub">สถานะ: '+esc(teachingWorkloadStatusLabel(status))+'</p></div><span class="pill '+teachingWorkloadStatusClass(status)+'">'+esc(teachingWorkloadStatusLabel(status))+'</span></div>'+
      workloadItemListHtml(workload.items||[],page)+
      '<div class="teaching-total-bar"><span>รวมภาระงานสอน</span><strong>'+Number(workload.total_weekly_periods||0).toLocaleString("th-TH")+' คาบ/สัปดาห์</strong></div>'+
      (status==="submitted"?'<div class="notice warning">ส่งให้ฝ่ายวิชาการตรวจสอบแล้ว ระหว่างนี้ไม่สามารถแก้ไขได้</div>':'<div class="notice success">รายการนี้ได้รับการอนุมัติแล้ว หากต้องแก้ไขให้ติดต่อฝ่ายวิชาการ</div>')+
    '</section>';
  }

  const offerings=page.offerings||[];
  const items=workload&&workload.items&&workload.items.length?workload.items:[null];
  return '<section class="panel teaching-editor-panel" id="teaching-workload-editor"><div class="panel-head"><div><p class="eyebrow">'+(canManage?"ACADEMIC ASSIGNMENT":"MY TEACHING LOAD")+'</p><h2>'+(canManage?"จัดภาระงานสอนให้ "+esc(personnel.full_name):"ภาระงานสอนของฉัน")+'</h2><p class="panel-sub">'+(canManage?"บันทึกโดยฝ่ายวิชาการจะอนุมัติทันที":"บันทึกฉบับร่างได้ก่อน แล้วจึงส่งให้ฝ่ายวิชาการตรวจสอบ")+'</p></div>'+(workload?'<span class="pill '+teachingWorkloadStatusClass(status)+'">'+esc(teachingWorkloadStatusLabel(status))+'</span>':'')+'</div>'+
    (status==="returned"&&workload&&workload.review_note?'<div class="notice danger"><strong>ฝ่ายวิชาการส่งกลับให้แก้ไข</strong><br>'+esc(workload.review_note)+'</div>':'')+
    (!offerings.length?'<div class="notice warning"><strong>ยังไม่มีรายวิชาที่พร้อมจัดภาระงาน</strong><br>ฝ่ายวิชาการต้องกำหนด “โครงสร้างเวลาเรียน” ของปีการศึกษานี้ก่อน จึงจะเลือกรายวิชาและห้องได้</div>':
    '<form id="teaching-workload-form" data-workload-id="'+esc(workload&&workload.id||"")+'" data-personnel-id="'+esc(personnel.id)+'">'+
      '<div class="teaching-editor-head"><div><strong>รายการสอน</strong><small>เลือกได้เฉพาะรายวิชาและห้องที่อยู่ในโครงสร้างวิชาการ</small></div><button type="button" class="secondary-btn compact-btn" data-add-teaching-row>＋ เพิ่มรายการ</button></div>'+
      '<div class="teaching-editor-rows" data-teaching-rows>'+items.map((it,i)=>teachingWorkloadRowHtml(page,it,i)).join("")+'</div>'+
      '<label class="form-field teaching-workload-note"><span>หมายเหตุภาพรวม</span><textarea name="note" rows="2" placeholder="เว้นว่างได้">'+esc(workload&&workload.note||"")+'</textarea></label>'+
      '<div class="teaching-editor-actions">'+
        (canManage
          ?(canApprove?'<button type="submit" class="primary-btn" data-workload-action="approve">บันทึกและอนุมัติ</button>':'<button type="submit" class="primary-btn" data-workload-action="submit">บันทึกและส่งผู้อนุมัติ</button>')
          :'<button type="submit" class="secondary-btn" data-workload-action="draft">บันทึกฉบับร่าง</button><button type="submit" class="primary-btn" data-workload-action="submit">ส่งให้ฝ่ายวิชาการตรวจสอบ</button>')+
      '</div>'+
    '</form>')+
  '</section>';
}
function teachingWorkloadCardsHtml(page){
  const workloads=page.workloads||[],canViewAll=Boolean(page.can_view_all),filter=state.teachingWorkloadStatus||"";
  const visible=workloads.filter(w=>!filter||w.status===filter);
  if(!canViewAll)return "";
  const cards=visible.map(w=>
    '<article class="teaching-workload-card '+(w.status==="submitted"?"needs-review":"")+'" data-workload-card="'+esc(w.id)+'">'+
      '<div class="teaching-workload-card-head"><div><strong>'+esc(w.personnel_name||"-")+'</strong><small>'+esc(w.position_title||"")+(w.academic_standing?' · '+esc(w.academic_standing):'')+'</small></div><span class="pill '+teachingWorkloadStatusClass(w.status)+'">'+esc(teachingWorkloadStatusLabel(w.status))+'</span></div>'+
      workloadItemListHtml(w.items||[],page)+
      '<div class="teaching-card-footer"><div><small>รวม</small><strong>'+Number(w.total_weekly_periods||0).toLocaleString("th-TH")+' คาบ/สัปดาห์</strong></div><div class="teaching-card-actions">'+
        ((page.can_manage||page.can_approve)&&w.status==="submitted"?((page.can_manage?'<button type="button" class="secondary-btn compact-btn" data-edit-workload-personnel="'+esc(w.personnel_id)+'">ตรวจ/แก้ไข</button>':'')+(page.can_approve?'<button type="button" class="danger-outline-btn compact-btn" data-return-workload="'+esc(w.id)+'">ส่งกลับแก้ไข</button><button type="button" class="primary-btn compact-btn" data-approve-workload="'+esc(w.id)+'">อนุมัติ</button>':'')):'')+
        (page.can_manage&&w.status!=="submitted"?'<button type="button" class="secondary-btn compact-btn" data-edit-workload-personnel="'+esc(w.personnel_id)+'">เปิดรายการ</button>':'')+
      '</div></div>'+
      (w.review_note?'<div class="teaching-review-note"><strong>หมายเหตุการตรวจ:</strong> '+esc(w.review_note)+'</div>':'')+
    '</article>'
  ).join("");
  return '<section class="panel teaching-workload-list-panel"><div class="panel-head"><div><p class="eyebrow">TEACHING WORKLOADS</p><h2>ภาระงานสอนของบุคลากร</h2><p class="panel-sub">รายการรอตรวจจะแจ้งเตือนเฉพาะ School Admin และงานวิชาการ</p></div><label class="teaching-status-filter">สถานะ<select data-workload-status-filter><option value="">ทั้งหมด</option>'+["submitted","approved","returned","draft"].map(v=>'<option value="'+v+'" '+(filter===v?"selected":"")+'>'+teachingWorkloadStatusLabel(v)+'</option>').join("")+'</select></label></div>'+
    (cards?'<div class="teaching-workload-stack">'+cards+'</div>':'<div class="empty-state compact-empty"><div class="empty-icon">✓</div><h3>ไม่มีรายการตามสถานะที่เลือก</h3></div>')+
  '</section>';
}
async function academicWorkloadHtml(data){
  const page=await loadTeachingWorkloadPage();
  page._programs=(data&&data.year_programs||data&&data.programs||[]).filter(p=>p&&p.is_active!==false);
  const year=workloadSelectedYear(page),term=workloadSelectedTerm(page);
  const personnel=page.can_manage
    ?(page.personnel||[]).find(p=>p.id===state.teachingWorkloadPersonnelId)||null
    :page.own_personnel;
  const workload=personnel?(page.workloads||[]).find(w=>w.personnel_id===personnel.id)||null:null;
  const pending=Number(page.stats&&page.stats.submitted||0);
  const approved=Number(page.stats&&page.stats.approved||0);
  const termOptions=year&&year.terms||[];

  return '<section class="academic-page teaching-workload-page">'+academicNavHtml("workload",data)+
    '<section class="panel teaching-workload-overview"><div class="panel-head"><div><p class="eyebrow">TEACHING WORKLOAD</p><h2>ภาระงานสอน</h2><p class="panel-sub">'+(year?'ปีการศึกษา '+esc(year.year_be):'ยังไม่มีปีการศึกษา')+' · เลือกภาคเรียนเพื่อจัดหรือเสนอภาระงานสอน</p></div>'+
      (termOptions.length?'<label class="teaching-term-switch">ภาคเรียน<select data-workload-term>'+termOptions.map(t=>'<option value="'+esc(t.id)+'" '+(page.selected_term_id===t.id?"selected":"")+'>'+esc(t.name||("ภาคเรียนที่ "+t.term_no))+(t.is_current?' · ปัจจุบัน':'')+'</option>').join("")+'</select></label>':'')+
    '</div>'+
      (page.can_view_all?'<div class="teaching-workload-stats"><article><small>รอตรวจสอบ</small><strong>'+pending.toLocaleString("th-TH")+'</strong><span>รายการ</span></article><article><small>อนุมัติแล้ว</small><strong>'+approved.toLocaleString("th-TH")+'</strong><span>รายการ</span></article><article><small>มีภาระงานแล้ว</small><strong>'+Number(page.stats&&page.stats.personnel_with_workload||0).toLocaleString("th-TH")+'</strong><span>คน</span></article></div>':'')+
      (!term?'<div class="notice warning">ปีการศึกษานี้ยังไม่มีภาคเรียน กรุณากำหนดภาคเรียนก่อน</div>':'')+
    '</section>'+
    (page.can_manage&&term?'<section class="panel teaching-personnel-picker"><div><strong>จัดภาระงานโดยฝ่ายวิชาการ</strong><small>เลือกบุคลากรได้แม้ยังไม่ได้เชื่อมบัญชี SMIS</small></div><label>บุคลากร<select data-workload-personnel><option value="">เลือกบุคลากร</option>'+(page.personnel||[]).map(p=>'<option value="'+esc(p.id)+'" '+(personnel&&personnel.id===p.id?"selected":"")+'>'+esc(p.full_name)+(p.position_title?' · '+esc(p.position_title):'')+(p.account_linked?'':' · ยังไม่เชื่อมบัญชี')+'</option>').join("")+'</select></label></section>':'')+
    (term?workloadEditorHtml(page,workload,personnel):'')+
    (term?teachingWorkloadCardsHtml(page):'')+
  '</section>';
}
function bindTeachingWorkloadControls(){
  const page=state.teachingWorkloadData||{};
  const school=currentSchool();

  const termSelect=q("[data-workload-term]");
  if(termSelect)termSelect.addEventListener("change",()=>{
    state.academicTermId=termSelect.value||null;
    state.teachingWorkloadPersonnelId=null;
    state.teachingWorkloadData=null;
    renderRoute();
  });

  const personnelSelect=q("[data-workload-personnel]");
  if(personnelSelect)personnelSelect.addEventListener("change",()=>{
    state.teachingWorkloadPersonnelId=personnelSelect.value||null;
    renderRoute();
  });

  const statusFilter=q("[data-workload-status-filter]");
  if(statusFilter)statusFilter.addEventListener("change",()=>{
    state.teachingWorkloadStatus=statusFilter.value||"";
    renderRoute();
  });

  const rowsBox=q("[data-teaching-rows]");
  function renumberRows(){
    if(!rowsBox)return;
    qa("[data-teaching-row]",rowsBox).forEach((row,i)=>{
      const no=q("[data-teaching-row-no]",row);if(no)no.textContent=String(i+1);
      const remove=q("[data-remove-teaching-row]",row);if(remove)remove.disabled=qa("[data-teaching-row]",rowsBox).length<=1;
    });
  }
  function bindRow(row){
    if(!row||row.dataset.bound==="1")return;
    row.dataset.bound="1";
    const offering=q("[data-teaching-offering]",row),periods=q("[data-teaching-periods]",row),remove=q("[data-remove-teaching-row]",row);
    if(offering)offering.addEventListener("change",()=>{
      const opt=offering.options[offering.selectedIndex];
      if(periods&&!periods.value&&opt&&opt.dataset.periods)periods.value=opt.dataset.periods;
    });
    if(remove)remove.addEventListener("click",()=>{row.remove();renumberRows();});
  }
  if(rowsBox)qa("[data-teaching-row]",rowsBox).forEach(bindRow);
  renumberRows();

  const addRow=q("[data-add-teaching-row]");
  if(addRow&&rowsBox)addRow.addEventListener("click",()=>{
    const wrap=document.createElement("div");
    wrap.innerHTML=teachingWorkloadRowHtml(page,null,qa("[data-teaching-row]",rowsBox).length);
    const row=wrap.firstElementChild;
    rowsBox.appendChild(row);bindRow(row);renumberRows();
    const sel=q("[data-teaching-offering]",row);if(sel)sel.focus();
  });

  const form=q("#teaching-workload-form");
  if(form){
    form.addEventListener("submit",async e=>{
      e.preventDefault();
      const action=e.submitter&&e.submitter.dataset.workloadAction||"draft";
      const rowEls=qa("[data-teaching-row]",form);
      const items=[];
      const seen=new Set();
      for(const row of rowEls){
        const key=String(q("[data-teaching-offering]",row).value||"");
        if(!key){toast("กรุณาเลือกรายวิชาและชั้นเรียนให้ครบ","error");return;}
        if(seen.has(key)){toast("มีรายวิชาและชั้นเรียนซ้ำ กรุณาตรวจรายการ","error");return;}
        seen.add(key);
        const parts=key.split("|");
        const periods=Number(q("[data-teaching-periods]",row).value||0);
        if(!Number.isFinite(periods)||periods<=0){toast("คาบต่อสัปดาห์ต้องมากกว่า 0","error");return;}
        items.push({
          course_id:parts[0],class_section_id:parts[1],weekly_periods:periods,
          teaching_role:q("[data-teaching-role]",row).value||"main",
          notes:String(q("[data-teaching-note]",row).value||"").trim()
        });
      }
      const confirmText=action==="submit"?"ส่งภาระงานสอนให้ฝ่ายวิชาการตรวจสอบ?":action==="approve"?"บันทึกและอนุมัติภาระงานสอนของบุคลากรรายนี้?":null;
      if(confirmText&&!confirm(confirmText))return;
      const btn=e.submitter;setBusy(btn,true,action==="approve"?"กำลังอนุมัติ...":action==="submit"?"กำลังส่ง...":"กำลังบันทึก...");
      const fd=new FormData(form);
      const res=await supabase.rpc("lao_save_teaching_workload",{
        p_school_id:school.id,
        p_workload_id:form.dataset.workloadId||null,
        p_personnel_id:form.dataset.personnelId||null,
        p_term_id:page.selected_term_id||null,
        p_note:String(fd.get("note")||"").trim()||null,
        p_items:items,
        p_action:action
      });
      setBusy(btn,false);
      if(res.error){toast(res.error.message,"error");return;}
      await Promise.all([loadAcademicWorkCounts(),loadNotifications()]);
      refreshHeader();
      toast(action==="approve"?"บันทึกและอนุมัติภาระงานสอนแล้ว":action==="submit"?"ส่งภาระงานสอนให้ฝ่ายวิชาการแล้ว":"บันทึกฉบับร่างแล้ว","success");
      renderRoute();
    });
  }

  qa("[data-edit-workload-personnel]").forEach(btn=>btn.addEventListener("click",()=>{
    state.teachingWorkloadPersonnelId=btn.dataset.editWorkloadPersonnel||null;
    renderRoute();
    setTimeout(()=>{const editor=q("#teaching-workload-editor");if(editor)editor.scrollIntoView({behavior:"smooth",block:"start"});},120);
  }));

  qa("[data-approve-workload]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!confirm("ยืนยันอนุมัติภาระงานสอนรายการนี้?"))return;
    setBusy(btn,true,"กำลังอนุมัติ...");
    const res=await supabase.rpc("lao_review_teaching_workload",{p_workload_id:btn.dataset.approveWorkload,p_decision:"approved",p_review_note:null});
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    await Promise.all([loadAcademicWorkCounts(),loadNotifications()]);refreshHeader();
    toast("อนุมัติภาระงานสอนแล้ว","success");renderRoute();
  }));

  qa("[data-return-workload]").forEach(btn=>btn.addEventListener("click",async()=>{
    const note=prompt("ระบุสิ่งที่ต้องแก้ไขก่อนส่งกลับ");
    if(note===null)return;
    if(!String(note).trim()){toast("กรุณาระบุสิ่งที่ต้องแก้ไข","error");return;}
    setBusy(btn,true,"กำลังส่งกลับ...");
    const res=await supabase.rpc("lao_review_teaching_workload",{p_workload_id:btn.dataset.returnWorkload,p_decision:"returned",p_review_note:String(note).trim()});
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    await Promise.all([loadAcademicWorkCounts(),loadNotifications()]);refreshHeader();
    toast("ส่งกลับให้แก้ไขแล้ว","success");renderRoute();
  }));
}


const timetableDayLabels=["","จันทร์","อังคาร","พุธ","พฤหัสบดี","ศุกร์","เสาร์","อาทิตย์"];
function timetableTodayIso(){
  const d=new Date(),y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");
  return y+"-"+m+"-"+day;
}
function timetableClassLabel(cls){
  if(!cls)return "-";
  return shortGrade(cls.grade_label)+"/"+String(cls.section_label||"").trim()+(cls.program_code?" · "+cls.program_code:"");
}
function timetableVersionLabel(v){
  if(!v)return "-";
  return (v.version_date?thaiDate(v.version_date):"-")+" · v"+Number(v.version_no||1).toLocaleString("th-TH")+(v.status==="active"?" · ใช้งาน":"");
}
function timetableGradeStage(code){
  const v=String(code||"").toUpperCase();
  if(v.startsWith("K"))return "K";
  if(v.startsWith("P"))return "P";
  const m=v.match(/^M(\d+)$/);
  if(m)return Number(m[1])<=3?"MLOW":"MHIGH";
  return "OTHER";
}
function timetableScopeData(){
  return state.timetableData&&state.timetableData.scope||{grades:[],source_summary:{},selected_grade_codes:[]};
}
function timetableReadyGradeCodes(scope=timetableScopeData()){
  return (scope.grades||[]).filter(g=>g.ready).map(g=>g.grade_code);
}
function timetableEffectiveGradeCodes(){
  const current=(state.timetableGradeCodes||[]).filter(Boolean);
  if(current.length)return current;
  const scope=timetableScopeData();
  const persisted=(scope.selected_grade_codes||[]).filter(Boolean);
  return persisted.length?persisted:timetableReadyGradeCodes(scope);
}
function timetableGradeSelected(code){
  return timetableEffectiveGradeCodes().includes(code);
}
function timetableScopedClasses(data=state.timetableData||{}){
  const codes=new Set(timetableEffectiveGradeCodes());
  const rows=data.classes||[];
  return codes.size?rows.filter(c=>codes.has(c.grade_code)):rows;
}
function timetableScopedOfferings(data=state.timetableData||{}){
  const codes=new Set(timetableEffectiveGradeCodes());
  const rows=data.offerings||[];
  return codes.size?rows.filter(o=>codes.has(o.grade_code)):rows;
}
function timetableScopedDraft(){
  const data=state.timetableData||{},codes=new Set(timetableEffectiveGradeCodes());
  if(!codes.size)return state.timetableDraft||[];
  const classMap=new Map((data.classes||[]).map(c=>[c.id,c]));
  return (state.timetableDraft||[]).filter(e=>{
    const cls=classMap.get(e.class_section_id);
    return cls&&codes.has(cls.grade_code);
  });
}
function timetableSelectedVersion(){
  const d=state.timetableData||{};
  return (d.versions||[]).find(v=>v.id===d.selected_version_id)||null;
}
function timetableSelectedClass(){
  return timetableScopedClasses().find(x=>x.id===state.timetableClassId)||null;
}
function timetableEntryOffering(entry){
  const d=state.timetableData||{};
  return (d.offerings||[]).find(o=>
    o.class_section_id===entry.class_section_id&&o.course_id===entry.course_id&&o.personnel_id===entry.personnel_id
  )||null;
}
function timetableSetDirty(value=true){
  const dirty=Boolean(value);
  if(dirty)state.timetableEditRevision=Number(state.timetableEditRevision||0)+1;
  state.timetableDirty=dirty;
  const badge=q("[data-timetable-dirty]");
  if(badge)badge.classList.toggle("hidden",!state.timetableDirty);
}
function timetableNormalizeSelections(){
  const data=state.timetableData||{},classes=timetableScopedClasses(data),offerings=timetableScopedOfferings(data);
  const offeredClassIds=new Set(offerings.map(x=>x.class_section_id));
  if(!classes.some(x=>x.id===state.timetableClassId)){
    state.timetableClassId=(classes.find(x=>offeredClassIds.has(x.id))||classes[0]||{}).id||null;
  }
  const teacherIds=Array.from(new Set(offerings.map(x=>x.personnel_id).filter(Boolean)));
  if(!teacherIds.includes(state.timetablePersonnelId))state.timetablePersonnelId=teacherIds[0]||null;
  const gradeCodes=timetableEffectiveGradeCodes();
  if(!gradeCodes.includes(state.timetableGradeCode))state.timetableGradeCode=gradeCodes[0]||null;
  const maxDays=Math.max(1,...classes.map(c=>Number(c.school_days_per_week||5)));
  if(Number(state.timetableDayNo||1)>maxDays)state.timetableDayNo=1;
}
async function loadTimetablePage(){
  const school=currentSchool();
  if(!school)throw new Error("กรุณาเลือกสถานศึกษา");
  const res=await academicReadWithRetry(()=>supabase.rpc("lao_timetable_page_v3",{
    p_school_id:school.id,
    p_academic_year_id:state.academicYearId||null,
    p_term_id:state.timetableTermId||state.academicTermId||null,
    p_version_id:state.timetableVersionId||null
  }));
  if(res.error)throw res.error;
  const page=res.data||{};
  const scopeRes=await academicReadWithRetry(()=>supabase.rpc("lao_timetable_scope",{
    p_school_id:school.id,
    p_academic_year_id:page.selected_year_id||state.academicYearId||null,
    p_term_id:page.selected_term_id||null,
    p_version_id:page.selected_version_id||null
  }));
  if(scopeRes.error)throw scopeRes.error;
  state.timetableData={...page,scope:scopeRes.data||{}};
  state.academicYearId=page.selected_year_id||state.academicYearId||null;
  state.timetableTermId=page.selected_term_id||null;
  state.timetableVersionId=page.selected_version_id||null;
  const persisted=(state.timetableData.scope.selected_grade_codes||[]).filter(Boolean);
  state.timetableGradeCodes=persisted.length?persisted:timetableReadyGradeCodes(state.timetableData.scope);
  state.timetableDraft=JSON.parse(JSON.stringify(page.entries||[]));
  state.timetableBlockedSlots=JSON.parse(JSON.stringify(page.blocked_slots||[]));
  timetableNormalizeSelections();
  timetableSetDirty(false);
  return state.timetableData;
}
function timetableVersionOptionsHtml(data){
  const rows=data&&data.versions||[];
  if(!rows.length)return '<option value="">ยังไม่มีเวอร์ชัน</option>';
  return rows.map(v=>
    '<option value="'+esc(v.id)+'" '+(v.id===data.selected_version_id?"selected":"")+'>'+esc(timetableVersionLabel(v))+'</option>'
  ).join("");
}
function timetableTermOptionsHtml(data){
  return (data&&data.terms||[]).map(t=>
    '<option value="'+esc(t.id)+'" '+(t.id===data.selected_term_id?"selected":"")+'>'+esc(t.name||("ภาคเรียนที่ "+t.term_no))+(t.is_current?" · ปัจจุบัน":"")+'</option>'
  ).join("");
}
function timetableClassOptionsHtml(data){
  return timetableScopedClasses(data).map(cls=>
    '<option value="'+esc(cls.id)+'" '+(cls.id===state.timetableClassId?"selected":"")+'>'+esc(timetableClassLabel(cls))+'</option>'
  ).join("");
}
function timetableTeacherOptionsHtml(data){
  const map=new Map();
  timetableScopedOfferings(data).forEach(o=>{
    if(!map.has(o.personnel_id))map.set(o.personnel_id,{id:o.personnel_id,name:o.teacher_name,position:o.position_title});
  });
  return Array.from(map.values()).sort((a,b)=>String(a.name).localeCompare(String(b.name),"th")).map(p=>
    '<option value="'+esc(p.id)+'" '+(p.id===state.timetablePersonnelId?"selected":"")+'>'+esc(p.name)+(p.position?" · "+esc(p.position):"")+'</option>'
  ).join("");
}
function timetableGradeOptionsHtml(){
  const scope=timetableScopeData(),codes=new Set(timetableEffectiveGradeCodes());
  return (scope.grades||[]).filter(g=>codes.has(g.grade_code)).map(g=>
    '<option value="'+esc(g.grade_code)+'" '+(g.grade_code===state.timetableGradeCode?"selected":"")+'>'+esc(shortGrade(g.grade_label))+'</option>'
  ).join("");
}
function timetableGradeScopeHtml(scope,selected,editable=true,context="meta"){
  const chosen=new Set(selected||[]);
  const grades=scope&&scope.grades||[];
  if(!grades.length)return '<div class="timetable-scope-empty">ยังไม่มีระดับชั้นจากข้อมูล LEC ในปีการศึกษานี้</div>';
  const stageButtons=[
    ["all","ทั้งหมด",grades.length>0],
    ["K","อนุบาล",grades.some(g=>timetableGradeStage(g.grade_code)==="K")],
    ["P","ประถม",grades.some(g=>timetableGradeStage(g.grade_code)==="P")],
    ["MLOW","ม.ต้น",grades.some(g=>timetableGradeStage(g.grade_code)==="MLOW")],
    ["MHIGH","ม.ปลาย",grades.some(g=>timetableGradeStage(g.grade_code)==="MHIGH")]
  ].filter(x=>x[2]);
  return '<div class="timetable-grade-scope" data-timetable-grade-scope="'+esc(context)+'">'+
    '<div class="timetable-scope-head"><div><strong>เลือกระดับชั้นที่จะจัดตาราง</strong><small>ใช้เฉพาะข้อมูลครู · โครงสร้างหลักสูตร · ห้องเรียน · ภาระงานที่อนุมัติของระดับที่เลือก</small></div>'+
      (editable?'<div class="timetable-stage-actions">'+stageButtons.map(x=>'<button type="button" class="text-btn" data-timetable-stage="'+esc(x[0])+'">'+esc(x[1])+'</button>').join("")+'</div>':'')+
    '</div><div class="timetable-grade-picks">'+grades.map(g=>{
      const checked=chosen.has(g.grade_code);
      const disabled=!editable||(!g.ready&&!checked);
      return '<label class="timetable-grade-pick '+(g.ready?"ready":"not-ready")+' '+(checked?"selected":"")+'">'+
        '<input type="checkbox" name="grade_codes" value="'+esc(g.grade_code)+'" '+(checked?"checked ":"")+(disabled?"disabled":"")+'>'+
        '<span><b>'+esc(shortGrade(g.grade_label))+'</b><small>'+Number(g.class_count||0).toLocaleString("th-TH")+' ห้อง · '+Number(g.teacher_count||0).toLocaleString("th-TH")+' ครู · '+Number(g.target_periods||0).toLocaleString("th-TH",{maximumFractionDigits:2})+' คาบ</small></span>'+
        '<em>'+esc(g.ready?"พร้อม":"ข้อมูลยังไม่ครบ")+'</em>'+
      '</label>';
    }).join("")+'</div></div>';
}
function timetableSourceReadinessHtml(){
  const scope=timetableScopeData(),s=scope.source_summary||{},selected=new Set(timetableEffectiveGradeCodes());
  const grades=(scope.grades||[]).filter(g=>selected.has(g.grade_code));
  const ready=grades.filter(g=>g.ready).length;
  return '<section class="panel timetable-source-panel"><div class="panel-head"><div><p class="eyebrow">CONNECTED DATA</p><h2>ข้อมูลต้นทางที่เชื่อมใช้ร่วมกัน</h2><p class="panel-sub">ตารางสอนไม่สร้างข้อมูลครู รายวิชา หรือห้องซ้ำ แต่ดึงจากฐานกลางของโรงเรียน</p></div><span class="pill '+(ready===grades.length&&grades.length?"success":"warning")+'">'+ready+'/'+grades.length+' ระดับพร้อม</span></div>'+
    '<div class="timetable-source-grid">'+
      '<article><span>👩‍🏫</span><small>บุคลากรที่ปฏิบัติงาน</small><strong>'+Number(s.personnel_count||0).toLocaleString("th-TH")+'</strong><em>ทะเบียนบุคลากร</em></article>'+
      '<article><span>🏫</span><small>ชั้น/ห้องจาก LEC</small><strong>'+Number(s.class_count||0).toLocaleString("th-TH")+'</strong><em>โครงสร้างชั้นเรียน</em></article>'+
      '<article><span>📘</span><small>โครงสร้างรายวิชา</small><strong>'+Number(s.curriculum_course_count||0).toLocaleString("th-TH")+'</strong><em>หลักสูตรสถานศึกษา</em></article>'+
      '<article><span>✅</span><small>รายการสอนที่อนุมัติ</small><strong>'+Number(s.approved_offering_count||0).toLocaleString("th-TH")+'</strong><em>ภาระงานสอน</em></article>'+
    '</div>'+
    '<div class="timetable-grade-readiness">'+(scope.grades||[]).map(g=>
      '<span class="'+(g.ready?"ready":"pending")+'"><b>'+esc(shortGrade(g.grade_label))+'</b> '+(g.ready?"พร้อมจัด":"รอหลักสูตร/ภาระงาน")+'</span>'
    ).join("")+'</div></section>';
}
function timetableOfferingCount(o,draft=state.timetableDraft||[]){
  return draft.filter(e=>e.class_section_id===o.class_section_id&&e.course_id===o.course_id&&e.personnel_id===o.personnel_id).length;
}
function timetableSlotConstraint(kind,id,day,period){
  const rows=state.timetableBlockedSlots||[];
  return rows.find(x=>
    Number(x.day_no)===Number(day)&&Number(x.period_no)===Number(period)&&
    (kind==="teacher"?x.personnel_id===id:x.class_section_id===id)
  )||null;
}
function timetableIsClassBlocked(classId,day,period){
  return Boolean(classId&&timetableSlotConstraint("class",classId,day,period));
}
function timetableIsTeacherBlocked(personnelId,day,period){
  return Boolean(personnelId&&timetableSlotConstraint("teacher",personnelId,day,period));
}
function timetableToggleEntryLock(classId,day,period){
  const entry=(state.timetableDraft||[]).find(e=>
    e.class_section_id===classId&&Number(e.day_no)===Number(day)&&Number(e.period_no)===Number(period)
  );
  if(!entry)return;
  entry.is_locked=!Boolean(entry.is_locked);
  state.timetablePickedDrag=null;
  timetableClearDropHighlights();
  timetableSetDirty(true);
  timetableRenderLive();
  toast(entry.is_locked?"ล็อกคาบแล้ว · ห้ามเคลื่อนย้าย":"ปลดล็อกคาบแล้ว","success");
}
function timetableToggleBlockedSlot(kind,id,day,period){
  if(!id)return;
  const rows=state.timetableBlockedSlots||[];
  const existing=timetableSlotConstraint(kind,id,day,period);
  if(existing){
    state.timetableBlockedSlots=rows.filter(x=>x!==existing);
    timetableSetDirty(true);
    timetableRenderLive();
    toast("เปิดช่องให้วางกิจกรรมได้แล้ว","success");
    return;
  }
  if(kind==="class"){
    const occupied=(state.timetableDraft||[]).some(e=>
      e.class_section_id===id&&Number(e.day_no)===Number(day)&&Number(e.period_no)===Number(period)
    );
    if(occupied){toast("ช่องนี้มีคาบเรียนอยู่แล้ว กรุณานำคาบออกก่อนกำหนดห้ามวาง","error");return;}
  }else{
    const occupied=(state.timetableDraft||[]).some(e=>
      e.personnel_id===id&&Number(e.day_no)===Number(day)&&Number(e.period_no)===Number(period)
    );
    if(occupied){toast("ครูมีคาบอยู่ในช่วงเวลานี้ กรุณาย้ายคาบก่อนกำหนดห้ามวาง","error");return;}
  }
  state.timetableBlockedSlots=rows.concat([{
    id:null,version_id:(state.timetableData||{}).selected_version_id||null,
    class_section_id:kind==="class"?id:null,
    personnel_id:kind==="teacher"?id:null,
    day_no:Number(day),period_no:Number(period),constraint_type:"no_place",note:null
  }]);
  state.timetablePickedDrag=null;
  timetableClearDropHighlights();
  timetableSetDirty(true);
  timetableRenderLive();
  toast(kind==="teacher"?"กำหนดช่วงเวลาครูเป็นห้ามวางแล้ว":"กำหนดช่องเป็นห้ามวางแล้ว","success");
}
function timetableCandidateSlotsForOffering(o,draft=state.timetableDraft||[]){
  const data=state.timetableData||{},cls=(data.classes||[]).find(c=>c.id===o.class_section_id);
  if(!cls)return [];
  const target=Math.max(0,Math.round(Number(o.weekly_periods||0)));
  if(timetableOfferingCount(o,draft)>=target)return [];
  const days=Math.max(1,Math.min(7,Number(cls.school_days_per_week||data.settings&&data.settings.school_days_per_week||5)));
  const periods=Math.max(1,Math.min(30,Number(cls.periods_per_day||data.settings&&data.settings.periods_per_day||8)));
  const out=[];
  for(let day=1;day<=days;day++){
    for(let period=1;period<=periods;period++){
      if(timetableIsClassBlocked(o.class_section_id,day,period))continue;
      if(timetableIsTeacherBlocked(o.personnel_id,day,period))continue;
      if(draft.some(e=>e.class_section_id===o.class_section_id&&Number(e.day_no)===day&&Number(e.period_no)===period))continue;
      if(draft.some(e=>e.personnel_id===o.personnel_id&&Number(e.day_no)===day&&Number(e.period_no)===period))continue;
      const sameDay=draft.filter(e=>e.class_section_id===o.class_section_id&&e.course_id===o.course_id&&e.personnel_id===o.personnel_id&&Number(e.day_no)===day).length;
      const teacherDay=draft.filter(e=>e.personnel_id===o.personnel_id&&Number(e.day_no)===day).length;
      const classDay=draft.filter(e=>e.class_section_id===o.class_section_id&&Number(e.day_no)===day).length;
      const adjacent=draft.some(e=>e.class_section_id===o.class_section_id&&e.course_id===o.course_id&&Number(e.day_no)===day&&Math.abs(Number(e.period_no)-period)===1)?1:0;
      const score=sameDay*100+adjacent*25+teacherDay*4+classDay*2+period*0.05;
      out.push({day,period,score});
    }
  }
  return out.sort((a,b)=>a.score-b.score||a.day-b.day||a.period-b.period);
}
function timetableCriticality(o,draft=state.timetableDraft||[]){
  const target=Math.max(0,Math.round(Number(o.weekly_periods||0))),scheduled=timetableOfferingCount(o,draft),remaining=Math.max(0,target-scheduled);
  if(!remaining)return {remaining:0,slots:0,label:"ครบแล้ว",level:"ok"};
  const slots=timetableCandidateSlotsForOffering(o,draft).length;
  if(slots===0)return {remaining,slots,label:"ไม่มีช่อง",level:"danger"};
  if(slots<=remaining+2)return {remaining,slots,label:"วิกฤติ",level:"danger"};
  if(slots<=remaining+7)return {remaining,slots,label:"จำกัด",level:"warning"};
  return {remaining,slots,label:"ยืดหยุ่น",level:"neutral"};
}
function timetableProgressRows(){
  const data=state.timetableData||{},draft=state.timetableDraft||[];
  let rows=timetableScopedOfferings(data);
  if(state.timetableViewMode==="teacher")rows=rows.filter(o=>o.personnel_id===state.timetablePersonnelId);
  else if(state.timetableViewMode==="class")rows=rows.filter(o=>o.class_section_id===state.timetableClassId);
  else if(state.timetableViewMode==="grade")rows=rows.filter(o=>o.grade_code===state.timetableGradeCode);
  return rows.map(o=>{
    const scheduled=timetableOfferingCount(o,draft);
    const target=Number(o.weekly_periods||0);
    return {...o,scheduled,target,diff:target-scheduled,criticality:timetableCriticality(o,draft)};
  });
}
function timetableProgressHtml(){
  const data=state.timetableData||{},rows=timetableProgressRows();
  if(!rows.length)return '<div class="timetable-progress-empty">ยังไม่มีภาระงานสอนที่อนุมัติสำหรับบริบทนี้</div>';

  const scheduled=rows.reduce((sum,x)=>sum+Math.min(Number(x.scheduled||0),Number(x.target||0)),0);
  const target=rows.reduce((sum,x)=>sum+Number(x.target||0),0);
  const pending=rows.filter(x=>x.diff>0);
  const remaining=pending.reduce((sum,x)=>sum+Math.max(0,Number(x.diff||0)),0);
  const conflicts=timetableCurrentConflicts();
  const critical=pending.filter(x=>x.criticality.level==="danger").length;

  let context="ภาพรวม";
  if(state.timetableViewMode==="teacher"){
    const o=timetableScopedOfferings(data).find(x=>x.personnel_id===state.timetablePersonnelId);
    context=o&&o.teacher_name?o.teacher_name:"รายครู";
  }else if(state.timetableViewMode==="class"){
    const cls=(data.classes||[]).find(c=>c.id===state.timetableClassId);
    context=cls?timetableClassLabel(cls):"รายห้อง";
  }else if(state.timetableViewMode==="grade"){
    const g=(timetableScopeData().grades||[]).find(x=>x.grade_code===state.timetableGradeCode);
    context="ระดับชั้น "+shortGrade(g&&g.grade_label||state.timetableGradeCode||"");
  }else if(state.timetableViewMode==="day"){
    context=timetableDayLabels[Number(state.timetableDayNo||1)]||"รายวัน";
  }else if(state.timetableViewMode==="week"){
    context="รายสัปดาห์";
  }

  return '<div class="timetable-compact-summary">'+
    '<strong class="timetable-summary-context">'+esc(context)+'</strong>'+
    '<span><b>'+Number(scheduled).toLocaleString("th-TH",{maximumFractionDigits:2})+'/'+Number(target).toLocaleString("th-TH",{maximumFractionDigits:2})+'</b><small>คาบที่จัดแล้ว</small></span>'+
    '<span><b>'+pending.length.toLocaleString("th-TH")+'</b><small>กิจกรรมที่เหลือ</small></span>'+
    '<span><b>'+Number(remaining).toLocaleString("th-TH",{maximumFractionDigits:2})+'</b><small>คาบคงเหลือ</small></span>'+
    '<span class="'+(conflicts.length?"danger":"ok")+'"><b>'+conflicts.length.toLocaleString("th-TH")+'</b><small>ตรวจชน</small></span>'+
    (critical?'<span class="danger"><b>'+critical.toLocaleString("th-TH")+'</b><small>จัดยาก/ไม่มีช่อง</small></span>':'')+
  '</div>';
}

function timetableLockIconHtml(){
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V8a5 5 0 0 1 10 0v2h1.2A1.8 1.8 0 0 1 20 11.8v7.4a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 19.2v-7.4A1.8 1.8 0 0 1 5.8 10H7Zm2 0h6V8a3 3 0 0 0-6 0v2Zm3 3.2a1.6 1.6 0 0 0-1 2.84V18h2v-1.96a1.6 1.6 0 0 0-1-2.84Z" fill="currentColor"/></svg>';
}
function timetableNoPlaceIconHtml(){
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2a7.96 7.96 0 0 1 5.07 1.82L5.82 17.07A8 8 0 0 1 12 4Zm0 16a7.96 7.96 0 0 1-5.07-1.82L18.18 6.93A8 8 0 0 1 12 20Z" fill="currentColor"/></svg>';
}
function timetableSlotLegendHtml(){
  return '<div class="timetable-slot-legend" aria-label="คำอธิบายสัญลักษณ์ในตาราง">'+
    '<span><i class="legend-icon lock">'+timetableLockIconHtml()+'</i><b>ล็อกคาบ</b><em>= ห้ามเคลื่อนย้าย/ลบ</em></span>'+
    '<span><i class="legend-icon no-place">'+timetableNoPlaceIconHtml()+'</i><b>ห้ามวาง</b><em>= ช่องนี้ไม่รับกิจกรรม</em></span>'+
  '</div>';
}
function timetableScheduledCardHtml(entry,{showClass=false,compact=false}={}){
  const o=timetableEntryOffering(entry)||{},cls=(state.timetableData&&state.timetableData.classes||[]).find(c=>c.id===entry.class_section_id);
  const code=o.subject_code||entry.subject_code||"—";
  const name=o.subject_name||entry.subject_name||"-";
  const teacher=o.teacher_name||entry.teacher_name||"-";
  const classText=showClass&&cls?timetableClassLabel(cls):"";
  const locked=Boolean(entry.is_locked);
  const dragAttrs=locked?"":' draggable="true" data-timetable-drag="entry" data-offering-id="'+esc(o.workload_item_id||"")+'" data-source-class="'+esc(entry.class_section_id)+'" data-source-day="'+Number(entry.day_no)+'" data-source-period="'+Number(entry.period_no)+'" tabindex="0" role="button"';
  return '<article class="timetable-scheduled-card '+(compact?"compact ":"")+(locked?"locked":"")+'"'+dragAttrs+'>'+
    '<div class="timetable-card-copy"><b class="timetable-card-code">'+esc(code)+'</b><strong class="timetable-card-subject">'+esc(name)+'</strong><small class="timetable-card-teacher">'+esc(teacher)+(classText?' · '+esc(classText):'')+'</small></div>'+
    '<button type="button" class="timetable-lock-entry '+(locked?"active":"")+'" data-timetable-toggle-lock data-class-id="'+esc(entry.class_section_id)+'" data-day="'+Number(entry.day_no)+'" data-period="'+Number(entry.period_no)+'" aria-pressed="'+(locked?"true":"false")+'" title="'+(locked?"ปลดล็อกคาบ":"ล็อกคาบ ห้ามเคลื่อนย้าย")+'" aria-label="'+(locked?"ปลดล็อกคาบ":"ล็อกคาบ ห้ามเคลื่อนย้าย")+'">'+timetableLockIconHtml()+'</button>'+
    '<button type="button" class="timetable-remove-entry" data-timetable-remove-entry data-class-id="'+esc(entry.class_section_id)+'" data-day="'+Number(entry.day_no)+'" data-period="'+Number(entry.period_no)+'" aria-label="นำคาบนี้ออก" '+(locked?'disabled title="คาบนี้ถูกล็อก"':"")+'>×</button>'+
  '</article>';
}
function timetableEmptySlotHtml(kind,id,day,period,{compact=false,label="ลากมาวาง"}={}){
  const blocked=timetableSlotConstraint(kind,id,day,period);
  return '<div class="timetable-empty-slot '+(compact?"compact ":"")+(blocked?"no-place":"")+'">'+
    '<span>'+(blocked?"ห้ามวาง":(compact?"ว่าง":"คาบ "+period))+'</span>'+
    '<em>'+(blocked?"ช่องนี้ถูกปิดการวาง":(compact?"":esc(label)))+'</em>'+
    '<button type="button" class="timetable-no-place-toggle '+(blocked?"active":"")+'" data-timetable-toggle-block data-resource-kind="'+esc(kind)+'" data-resource-id="'+esc(id)+'" data-day="'+Number(day)+'" data-period="'+Number(period)+'" aria-pressed="'+(blocked?"true":"false")+'" title="'+(blocked?"ยกเลิกห้ามวาง":"กำหนดห้ามวาง")+'" aria-label="'+(blocked?"ยกเลิกห้ามวาง":"กำหนดห้ามวาง")+'">'+timetableNoPlaceIconHtml()+'</button>'+
  '</div>';
}
function timetableClassDropHtml(cls,draft,day,period,{compact=false,showClass=false}={}){
  const entry=draft.find(e=>e.class_section_id===cls.id&&Number(e.day_no)===day&&Number(e.period_no)===period)||null;
  const blocked=timetableIsClassBlocked(cls.id,day,period);
  const content=entry
    ?timetableScheduledCardHtml(entry,{showClass,compact})
    :timetableEmptySlotHtml("class",cls.id,day,period,{compact,label:"ลากมาวาง"});
  return '<div class="timetable-drop-zone '+(entry?"filled":"empty")+' '+(blocked&&!entry?"no-place ":"")+(compact?"compact":"")+'" data-timetable-drop data-class-id="'+esc(cls.id)+'" data-day="'+day+'" data-period="'+period+'" aria-label="'+esc((timetableDayLabels[day]||("วัน "+day))+" คาบ "+period+" "+timetableClassLabel(cls))+'">'+content+'</div>';
}
function timetableTeacherDropHtml(pid,draft,classMap,day,period,{compact=false}={}){
  const entry=draft.find(e=>e.personnel_id===pid&&Number(e.day_no)===day&&Number(e.period_no)===period)||null;
  const targetClass=entry?entry.class_section_id:"auto";
  const blocked=timetableIsTeacherBlocked(pid,day,period);
  const content=entry
    ?timetableScheduledCardHtml(entry,{showClass:true,compact})
    :timetableEmptySlotHtml("teacher",pid,day,period,{compact,label:"ลากกิจกรรมของครูมาวาง"});
  return '<div class="timetable-drop-zone teacher-target '+(entry?"filled":"empty")+' '+(blocked&&!entry?"no-place ":"")+(compact?"compact":"")+'" data-timetable-drop data-class-id="'+esc(targetClass)+'" data-day="'+day+'" data-period="'+period+'">'+content+'</div>';
}
function timetableClassAxisGridHtml(cls,draft,days,periods){
  const axis=state.timetableAxisMode==="period-columns"?"period-columns":"day-columns";
  let head="",body="";
  if(axis==="day-columns"){
    head='<th class="axis-corner">คาบ \\ วัน</th>';
    for(let day=1;day<=days;day++)head+='<th>'+esc(timetableDayLabels[day]||("วัน "+day))+'</th>';
    for(let period=1;period<=periods;period++){
      let row='<th>คาบ '+period+'</th>';
      for(let day=1;day<=days;day++)row+='<td>'+timetableClassDropHtml(cls,draft,day,period)+'</td>';
      body+='<tr>'+row+'</tr>';
    }
  }else{
    head='<th class="axis-corner">วัน \\ คาบ</th>';
    for(let period=1;period<=periods;period++)head+='<th>คาบ '+period+'</th>';
    for(let day=1;day<=days;day++){
      let row='<th>'+esc(timetableDayLabels[day]||("วัน "+day))+'</th>';
      for(let period=1;period<=periods;period++)row+='<td>'+timetableClassDropHtml(cls,draft,day,period)+'</td>';
      body+='<tr>'+row+'</tr>';
    }
  }
  return '<div class="timetable-axis-wrap '+axis+'"><table class="timetable-axis-table"><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
function timetableTeacherAxisGridHtml(pid,draft,days,periods){
  const data=state.timetableData||{},classMap=new Map((data.classes||[]).map(c=>[c.id,c]));
  const axis=state.timetableAxisMode==="period-columns"?"period-columns":"day-columns";
  let head="",body="";
  if(axis==="day-columns"){
    head='<th class="axis-corner">คาบ \\ วัน</th>';
    for(let day=1;day<=days;day++)head+='<th>'+esc(timetableDayLabels[day]||("วัน "+day))+'</th>';
    for(let period=1;period<=periods;period++){
      let row='<th>คาบ '+period+'</th>';
      for(let day=1;day<=days;day++)row+='<td>'+timetableTeacherDropHtml(pid,draft,classMap,day,period)+'</td>';
      body+='<tr>'+row+'</tr>';
    }
  }else{
    head='<th class="axis-corner">วัน \\ คาบ</th>';
    for(let period=1;period<=periods;period++)head+='<th>คาบ '+period+'</th>';
    for(let day=1;day<=days;day++){
      let row='<th>'+esc(timetableDayLabels[day]||("วัน "+day))+'</th>';
      for(let period=1;period<=periods;period++)row+='<td>'+timetableTeacherDropHtml(pid,draft,classMap,day,period)+'</td>';
      body+='<tr>'+row+'</tr>';
    }
  }
  return '<div class="timetable-axis-wrap teacher '+axis+'"><table class="timetable-axis-table"><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
function timetableViewOfferings(){
  const rows=timetableScopedOfferings(),mode=state.timetableViewMode;
  if(mode==="class")return rows.filter(o=>o.class_section_id===state.timetableClassId);
  if(mode==="teacher")return rows.filter(o=>o.personnel_id===state.timetablePersonnelId);
  if(mode==="grade")return rows.filter(o=>o.grade_code===state.timetableGradeCode);
  if(mode==="overview")return rows;
  return rows;
}
function timetableCurrentConflicts(){
  const data=state.timetableData||{},draft=timetableScopedDraft(),classMap=new Map((data.classes||[]).map(c=>[c.id,c]));
  const teacherSlots=new Map(),classSlots=new Map(),out=[];
  draft.forEach(e=>{
    const tk=e.personnel_id+"|"+e.day_no+"|"+e.period_no,ck=e.class_section_id+"|"+e.day_no+"|"+e.period_no;
    if(!teacherSlots.has(tk))teacherSlots.set(tk,[]);teacherSlots.get(tk).push(e);
    if(!classSlots.has(ck))classSlots.set(ck,[]);classSlots.get(ck).push(e);
  });
  teacherSlots.forEach((rows,key)=>{
    if(rows.length<2)return;
    const o=timetableEntryOffering(rows[0])||{};
    out.push({type:"teacher",label:"ครู "+(o.teacher_name||"-")+" ซ้ำ "+(timetableDayLabels[Number(rows[0].day_no)]||"")+" คาบ "+rows[0].period_no,detail:rows.map(e=>timetableClassLabel(classMap.get(e.class_section_id))).join(", ")});
  });
  classSlots.forEach(rows=>{
    if(rows.length<2)return;
    const cls=classMap.get(rows[0].class_section_id);
    out.push({type:"class",label:timetableClassLabel(cls)+" มีมากกว่า 1 กิจกรรม",detail:(timetableDayLabels[Number(rows[0].day_no)]||"")+" คาบ "+rows[0].period_no});
  });
  return out;
}
function timetableActivitiesPaneHtml(){
  const rows=timetableViewOfferings(),draft=state.timetableDraft||[],tab=state.timetableSidebarTab==="conflicts"?"conflicts":"activities";
  const pending=rows.map(o=>{
    const scheduled=timetableOfferingCount(o,draft),target=Math.max(0,Math.round(Number(o.weekly_periods||0)));
    return {...o,scheduled,target,remaining:Math.max(0,target-scheduled),criticality:timetableCriticality(o,draft)};
  }).filter(o=>o.remaining>0).sort((a,b)=>{
    const rank={danger:0,warning:1,neutral:2,ok:3};
    return (rank[a.criticality.level]??9)-(rank[b.criticality.level]??9)||a.criticality.slots-b.criticality.slots||String(a.subject_name).localeCompare(String(b.subject_name),"th");
  });
  const conflicts=timetableCurrentConflicts();
  const tabs='<div class="timetable-lantiv-tabs"><button type="button" data-timetable-side-tab="activities" class="'+(tab==="activities"?"active":"")+'">กิจกรรม <b>'+pending.length.toLocaleString("th-TH")+'</b></button><button type="button" data-timetable-side-tab="conflicts" class="'+(tab==="conflicts"?"active":"")+'">ตรวจชน <b>'+conflicts.length.toLocaleString("th-TH")+'</b></button></div>';
  if(tab==="conflicts"){
    return '<aside class="timetable-drag-source timetable-lantiv-pane">'+tabs+
      '<div class="timetable-drag-source-head"><div><strong>ความขัดแย้งของตาราง</strong><small>ตรวจครูซ้ำและห้องซ้ำในวัน–คาบเดียวกัน</small></div><span class="'+(conflicts.length?"danger":"ok")+'">'+conflicts.length+'</span></div>'+
      '<div class="timetable-conflict-list">'+(conflicts.length?conflicts.map(c=>'<article><strong>'+esc(c.label)+'</strong><small>'+esc(c.detail)+'</small></article>').join(""):'<div class="timetable-drag-complete"><span>✓</span><strong>ไม่พบรายการชน</strong><small>ระบบยังคงตรวจซ้ำทุกครั้งก่อนวางกิจกรรม</small></div>')+'</div>'+
      '<div class="timetable-conflict-legend"><span class="good">เขียว = วางได้</span><span class="bad">ลายแดง = ชน/วางไม่ได้</span></div></aside>';
  }
  return '<aside class="timetable-drag-source timetable-lantiv-pane">'+tabs+
    '<div class="timetable-drag-source-head"><div><strong>กิจกรรมที่ยังจัดไม่ครบ</strong><small>แบบ Lantiv: ลากจากรายการด้านขวาไปยังช่องตาราง ช่องที่วางได้จะถูกไฮไลต์</small></div><span>'+pending.length.toLocaleString("th-TH")+'</span></div>'+
    '<div class="timetable-drag-list">'+(pending.length?pending.map(o=>
      '<article class="timetable-drag-card '+esc(o.criticality.level)+'" draggable="true" data-timetable-drag="offering" data-offering-id="'+esc(o.workload_item_id)+'" tabindex="0" role="button">'+
        '<div class="timetable-drag-card-copy"><b class="timetable-card-code">'+esc(o.subject_code||"—")+'</b><strong>'+esc(o.subject_name||"-")+'</strong><small>'+esc(o.teacher_name||"-")+' · '+esc(o.grade_label||"")+'/'+esc(o.section_label||"")+'</small></div>'+
        '<span><b>เหลือ '+o.remaining.toLocaleString("th-TH")+'</b><small>จาก '+o.target.toLocaleString("th-TH")+' คาบ</small></span>'+
        '<em>'+esc(o.criticality.label)+(o.criticality.slots?' · '+o.criticality.slots+' ช่อง':'')+'</em>'+
      '</article>'
    ).join(""):'<div class="timetable-drag-complete"><span>✓</span><strong>จัดครบแล้ว</strong><small>ไม่มีรายการคงเหลือในมุมมองนี้</small></div>')+'</div>'+
    '<div class="timetable-drag-help"><span>🖱️ ลากเพื่อวาง/ย้ายคาบ</span><span>👆 จอสัมผัส: แตะกิจกรรม แล้วแตะช่องสีเขียว</span><span>▧ ช่องลายแดง = มีข้อขัดแย้งหรือผิดห้อง</span></div></aside>';
}
function timetableClassGridHtml(){
  const data=state.timetableData||{},draft=state.timetableDraft||[],cls=timetableSelectedClass();
  if(!cls)return '<div class="empty-state compact-empty"><div class="empty-icon">🏫</div><h3>ยังไม่มีห้องเรียนในขอบเขตที่เลือก</h3></div>';
  const days=Math.max(1,Math.min(7,Number(cls.school_days_per_week||data.settings&&data.settings.school_days_per_week||5)));
  const periods=Math.max(1,Math.min(30,Number(cls.periods_per_day||data.settings&&data.settings.periods_per_day||8)));
  return '<div class="timetable-grid-heading"><div><strong>'+esc(timetableClassLabel(cls))+'</strong><span>ตารางรายสัปดาห์ของห้อง · ลากกิจกรรมหรือคาบเดิมไปยังช่องใหม่ได้</span></div><span>'+days+' วัน · '+periods+' คาบ/วัน</span></div>'+timetableClassAxisGridHtml(cls,draft,days,periods);
}
function timetableTeacherGridHtml(){
  const data=state.timetableData||{},draft=state.timetableDraft||[],pid=state.timetablePersonnelId;
  const offerings=timetableScopedOfferings(data).filter(o=>o.personnel_id===pid);
  if(!pid||!offerings.length)return '<div class="empty-state compact-empty"><div class="empty-icon">👩‍🏫</div><h3>ยังไม่มีครูจากภาระงานสอนที่อนุมัติ</h3></div>';
  const teacher=offerings[0].teacher_name,classMap=new Map((data.classes||[]).map(c=>[c.id,c]));
  const relevantClasses=offerings.map(o=>classMap.get(o.class_section_id)).filter(Boolean);
  const days=Math.max(1,...relevantClasses.map(c=>Number(c.school_days_per_week||5)));
  const periods=Math.max(1,...relevantClasses.map(c=>Number(c.periods_per_day||8)));
  return '<div class="timetable-grid-heading"><div><strong>'+esc(teacher)+'</strong><span>ตารางรายสัปดาห์ของครู · ช่องว่างรับกิจกรรมของครูคนนี้ได้โดยอัตโนมัติ</span></div></div>'+
    timetableTeacherAxisGridHtml(pid,draft,days,periods);
}
function timetableDailyUnifiedBoard(classes,day,{title="ตารางรายวัน",subtitle=""}={}){
  const data=state.timetableData||{},draft=state.timetableDraft||[];
  if(!classes.length)return '<div class="timetable-progress-empty">ยังไม่มีห้องในขอบเขตที่เลือก</div>';
  const maxPeriods=Math.max(1,...classes.map(c=>Number(c.periods_per_day||data.settings&&data.settings.periods_per_day||8)));
  let head='<th class="resource-col">ชั้น/ห้อง</th>';for(let p=1;p<=maxPeriods;p++)head+='<th>คาบ '+p+'</th>';
  const body=classes.map(cls=>{
    let cells='<th class="resource-col"><button type="button" class="text-btn" data-timetable-open-class="'+esc(cls.id)+'">'+esc(timetableClassLabel(cls))+'</button></th>';
    for(let p=1;p<=maxPeriods;p++){
      if(p>Number(cls.periods_per_day||maxPeriods)){cells+='<td class="blocked">—</td>';continue;}
      cells+='<td>'+timetableClassDropHtml(cls,draft,day,p,{compact:true})+'</td>';
    }
    return '<tr>'+cells+'</tr>';
  }).join("");
  return '<div class="timetable-grid-heading"><div><strong>'+esc(title)+'</strong><span>'+esc(subtitle||((timetableDayLabels[day]||("วัน "+day))+" · หลายห้องในตารางเดียวแบบ Lantiv"))+'</span></div><span>'+classes.length+' ห้อง</span></div>'+
    '<div class="timetable-matrix-wrap lantiv-daily"><table class="timetable-matrix timetable-interactive-matrix"><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
function timetableWeeklyUnifiedBoard(classes,{title="ตารางรายสัปดาห์",subtitle=""}={}){
  const data=state.timetableData||{},draft=state.timetableDraft||[];
  if(!classes.length)return '<div class="timetable-progress-empty">ยังไม่มีห้องในขอบเขตที่เลือก</div>';
  const days=Math.max(1,...classes.map(c=>Number(c.school_days_per_week||data.settings&&data.settings.school_days_per_week||5)));
  const periods=Math.max(1,...classes.map(c=>Number(c.periods_per_day||data.settings&&data.settings.periods_per_day||8)));
  let dayHead='<th class="resource-col" rowspan="2">ชั้น/ห้อง</th>',periodHead="";
  for(let d=1;d<=days;d++){
    dayHead+='<th colspan="'+periods+'">'+esc(timetableDayLabels[d]||("วัน "+d))+'</th>';
    for(let p=1;p<=periods;p++)periodHead+='<th>ค'+p+'</th>';
  }
  const body=classes.map(cls=>{
    let cells='<th class="resource-col"><button type="button" class="text-btn" data-timetable-open-class="'+esc(cls.id)+'">'+esc(timetableClassLabel(cls))+'</button></th>';
    for(let d=1;d<=days;d++)for(let p=1;p<=periods;p++){
      if(d>Number(cls.school_days_per_week||days)||p>Number(cls.periods_per_day||periods)){cells+='<td class="blocked">—</td>';continue;}
      cells+='<td>'+timetableClassDropHtml(cls,draft,d,p,{compact:true})+'</td>';
    }
    return '<tr>'+cells+'</tr>';
  }).join("");
  return '<div class="timetable-grid-heading"><div><strong>'+esc(title)+'</strong><span>'+esc(subtitle||"ทรัพยากรเป็นแถว · วันและคาบเป็นคอลัมน์ ตามแนว Lantiv")+'</span></div><span>'+classes.length+' ห้อง</span></div>'+
    '<div class="timetable-matrix-wrap lantiv-week"><table class="timetable-matrix timetable-interactive-matrix week-unified"><thead><tr>'+dayHead+'</tr><tr>'+periodHead+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
function timetableOverviewHtml(){
  const data=state.timetableData||{},draft=state.timetableDraft||[],cls=timetableSelectedClass(),pid=state.timetablePersonnelId,offerings=timetableScopedOfferings(data).filter(o=>o.personnel_id===pid);
  const classMap=new Map((data.classes||[]).map(c=>[c.id,c]));
  let classPane='<div class="timetable-progress-empty">ยังไม่ได้เลือกห้อง</div>';
  if(cls){
    const days=Math.max(1,Number(cls.school_days_per_week||5)),periods=Math.max(1,Number(cls.periods_per_day||8));
    classPane='<div class="timetable-mini-pane-head"><strong>'+esc(timetableClassLabel(cls))+'</strong><span>ห้องเรียน</span></div>'+timetableClassAxisGridHtml(cls,draft,days,periods);
  }
  let teacherPane='<div class="timetable-progress-empty">ยังไม่ได้เลือกครู</div>';
  if(pid&&offerings.length){
    const teacher=offerings[0].teacher_name,relevant=offerings.map(o=>classMap.get(o.class_section_id)).filter(Boolean);
    const days=Math.max(1,...relevant.map(c=>Number(c.school_days_per_week||5))),periods=Math.max(1,...relevant.map(c=>Number(c.periods_per_day||8)));
    teacherPane='<div class="timetable-mini-pane-head"><strong>'+esc(teacher)+'</strong><span>ครูผู้สอน</span></div>'+timetableTeacherAxisGridHtml(pid,draft,days,periods);
  }
  const day=Number(state.timetableDayNo||1),daily=timetableDailyUnifiedBoard(timetableScopedClasses(data),day,{title:(timetableDayLabels[day]||("วัน "+day))+" · ภาพรวมทุกห้อง",subtitle:"ลากวางได้จากภาพรวมเช่นเดียวกับมุมมองอื่น"});
  return '<div class="timetable-grid-heading"><div><strong>ภาพรวมแบบหลายหน้าต่าง</strong><span>แนวคิดเดียวกับ Lantiv: เปิดตารางห้องและครูพร้อมกัน แล้วดูภาพรวมรายวันด้านล่าง</span></div><span>ลากวางได้ทุกบาน</span></div>'+
    '<div class="timetable-overview-split"><section>'+classPane+'</section><section>'+teacherPane+'</section><section class="wide">'+daily+'</section></div>';
}
function timetableGradeGridHtml(){
  const data=state.timetableData||{},classes=timetableScopedClasses(data).filter(c=>c.grade_code===state.timetableGradeCode);
  const label=shortGrade((timetableScopeData().grades||[]).find(g=>g.grade_code===state.timetableGradeCode)?.grade_label||state.timetableGradeCode);
  return timetableWeeklyUnifiedBoard(classes,{title:"ระดับชั้น "+label,subtitle:"ทุกห้องในระดับเดียวกัน · ลากวางรายคาบได้ในตารางรวม"});
}
function timetableDayGridHtml(){
  const day=Number(state.timetableDayNo||1);
  return timetableDailyUnifiedBoard(timetableScopedClasses(),day,{title:timetableDayLabels[day]||("วัน "+day),subtitle:"หลายห้องในวันเดียว · ลากย้ายหรือเพิ่มกิจกรรมได้โดยตรง"});
}
function timetableWeekGridHtml(){
  return timetableWeeklyUnifiedBoard(timetableScopedClasses(),{title:"ภาพรวมรายสัปดาห์",subtitle:"ทุกห้องในขอบเขต · วัน+คาบตามแนวนอน · ลากวางได้ทุกช่อง"});
}
function timetableWorkspaceHtml(){
  let main="";
  if(state.timetableViewMode==="overview")main=timetableOverviewHtml();
  else if(state.timetableViewMode==="grade")main=timetableGradeGridHtml();
  else if(state.timetableViewMode==="teacher")main=timetableTeacherGridHtml();
  else if(state.timetableViewMode==="day")main=timetableDayGridHtml();
  else if(state.timetableViewMode==="week")main=timetableWeekGridHtml();
  else main=timetableClassGridHtml();
  return '<div class="timetable-dnd-layout timetable-lantiv-layout"><div class="timetable-dnd-board">'+main+'</div>'+timetableActivitiesPaneHtml()+'</div>';
}
function timetableStatsHtml(data){
  const draft=timetableScopedDraft(),classes=timetableScopedClasses(data),offerings=timetableScopedOfferings(data);
  const rooms=new Set(draft.map(e=>e.class_section_id));
  const teachers=new Set(draft.map(e=>e.personnel_id));
  const targets=offerings.reduce((sum,o)=>sum+Number(o.weekly_periods||0),0);
  const remaining=Math.max(0,targets-draft.length);
  return '<section class="timetable-stat-grid"><article><small>คาบที่จัดแล้ว</small><strong>'+draft.length.toLocaleString("th-TH")+'</strong><span>คาบ/สัปดาห์</span></article><article><small>คงเหลือ</small><strong>'+remaining.toLocaleString("th-TH",{maximumFractionDigits:2})+'</strong><span>จากเป้าหมาย '+targets.toLocaleString("th-TH",{maximumFractionDigits:2})+'</span></article><article><small>ห้องในขอบเขต</small><strong>'+classes.length.toLocaleString("th-TH")+'</strong><span>จัดแล้ว '+rooms.size.toLocaleString("th-TH")+' ห้อง</span></article><article><small>ครูในตาราง</small><strong>'+teachers.size.toLocaleString("th-TH")+'</strong><span>จากภาระงานที่อนุมัติ</span></article></section>';
}
function timetableExportRows(){
  const data=state.timetableData||{},classMap=new Map((data.classes||[]).map(c=>[c.id,c]));
  return timetableScopedDraft().slice().sort((a,b)=>Number(a.day_no)-Number(b.day_no)||Number(a.period_no)-Number(b.period_no)||String(a.class_section_id).localeCompare(String(b.class_section_id))).map(e=>{
    const o=timetableEntryOffering(e)||{},cls=classMap.get(e.class_section_id)||{};
    return {
      "วัน":timetableDayLabels[Number(e.day_no)]||e.day_no,
      "คาบ":Number(e.period_no),
      "ชั้น/ห้อง":timetableClassLabel(cls),
      "ระดับชั้น":cls.grade_label||o.grade_label||"",
      "โปรแกรม":cls.program_code||cls.program_name||"",
      "รหัสวิชา":o.subject_code||"",
      "รายวิชา":o.subject_name||"",
      "ครูผู้สอน":o.teacher_name||"",
      "กลุ่มสาระ":o.learning_area||"",
      "ห้องเรียน/สถานที่":e.room_label||cls.room_name||"",
      "หมายเหตุ":e.note||""
    };
  });
}
function timetableExportSummaryRows(){
  const data=state.timetableData||{};
  return timetableScopedOfferings(data).map(o=>{
    const scheduled=timetableOfferingCount(o,state.timetableDraft||[]);
    const cls=(data.classes||[]).find(c=>c.id===o.class_section_id);
    return {
      "ครูผู้สอน":o.teacher_name,
      "ชั้น/ห้อง":timetableClassLabel(cls),
      "รหัสวิชา":o.subject_code||"",
      "รายวิชา":o.subject_name,
      "เป้าหมายคาบ/สัปดาห์":Number(o.weekly_periods||0),
      "จัดแล้ว":scheduled,
      "คงเหลือ":Number(o.weekly_periods||0)-scheduled
    };
  });
}
function timetableDownloadBlob(text,type,filename){
  const blob=new Blob([text],{type});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),500);
}
function timetableCsvText(rows){
  const headers=rows.length?Object.keys(rows[0]):["วัน","คาบ","ชั้น/ห้อง","รายวิชา","ครูผู้สอน"];
  const quote=v=>'"'+String(v==null?"":v).replace(/"/g,'""')+'"';
  return "\uFEFF"+headers.map(quote).join(",")+"\r\n"+rows.map(r=>headers.map(h=>quote(r[h])).join(",")).join("\r\n");
}
function timetableFileBase(){
  const data=state.timetableData||{},version=timetableSelectedVersion();
  const year=(data.years||[]).find(y=>y.id===data.selected_year_id);
  const term=(data.terms||[]).find(t=>t.id===data.selected_term_id);
  return "ตารางสอน_"+(year&&year.year_be||"ปี")+"_"+(term&&term.term_no||"ภาค")+"_"+(version&&version.version_date||timetableTodayIso())+"_v"+(version&&version.version_no||1);
}
function timetableRenderLive(){
  timetableNormalizeSelections();
  const workspace=q("[data-timetable-workspace]");if(workspace)workspace.innerHTML=timetableWorkspaceHtml();
  const progress=q("[data-timetable-progress]");if(progress)progress.innerHTML=timetableProgressHtml();
  const stats=q("[data-timetable-stats]");if(stats)stats.innerHTML=timetableStatsHtml(state.timetableData||{});
  timetableSetDirty(state.timetableDirty);
  bindTimetableSlotControls();
  bindTimetableWorkspaceLinks();
}
let timetableFullscreenEventsBound=false;
function timetableApplyAxisMode(mode){
  state.timetableAxisMode=mode==="period-columns"?"period-columns":"day-columns";
  qa("[data-timetable-axis]").forEach(btn=>btn.classList.toggle("active",btn.dataset.timetableAxis===state.timetableAxisMode));
  timetableRenderLive();
}
function timetableUpdateFullscreenButton(shell){
  const btn=shell&&q("[data-timetable-fullscreen]",shell);
  if(!btn)return;
  const active=shell.classList.contains("timetable-fullscreen-active");
  btn.classList.toggle("active",active);
  btn.innerHTML=active?"✕ ออกจากเต็มจอ":"⛶ เต็มจอ";
  btn.setAttribute("aria-pressed",active?"true":"false");
}
async function timetableToggleFullscreen(){
  const shell=q(".timetable-workspace-shell");
  if(!shell)return;
  const active=shell.classList.contains("timetable-fullscreen-active");
  if(active){
    shell.classList.remove("timetable-fullscreen-active");
    timetableUpdateFullscreenButton(shell);
    if(document.fullscreenElement===shell&&document.exitFullscreen){
      try{await document.exitFullscreen();}catch(_){}
    }
    return;
  }
  shell.classList.add("timetable-fullscreen-active");
  timetableUpdateFullscreenButton(shell);
  if(shell.requestFullscreen){
    try{await shell.requestFullscreen({navigationUI:"hide"});}catch(_){}
  }
}
function timetableEnsureFullscreenEvents(){
  if(timetableFullscreenEventsBound)return;
  timetableFullscreenEventsBound=true;
  document.addEventListener("fullscreenchange",()=>{
    const shell=q(".timetable-workspace-shell");
    if(!shell)return;
    if(!document.fullscreenElement)shell.classList.remove("timetable-fullscreen-active");
    timetableUpdateFullscreenButton(shell);
  });
  document.addEventListener("keydown",event=>{
    if(event.key!=="Escape"||document.fullscreenElement)return;
    const shell=q(".timetable-workspace-shell.timetable-fullscreen-active");
    if(!shell)return;
    shell.classList.remove("timetable-fullscreen-active");
    timetableUpdateFullscreenButton(shell);
  });
}
function timetableApplyViewMode(mode){
  state.timetableViewMode=mode||"overview";
  qa("[data-timetable-view]").forEach(btn=>btn.classList.toggle("active",btn.dataset.timetableView===state.timetableViewMode));
  q("[data-timetable-grade-filter]")?.classList.toggle("hidden",state.timetableViewMode!=="grade");
  q("[data-timetable-class-filter]")?.classList.toggle("hidden",!["class","overview"].includes(state.timetableViewMode));
  q("[data-timetable-teacher-filter]")?.classList.toggle("hidden",!["teacher","overview"].includes(state.timetableViewMode));
  q("[data-timetable-day-filter]")?.classList.toggle("hidden",!["day","overview"].includes(state.timetableViewMode));
  q("[data-timetable-axis-controls]")?.classList.toggle("hidden",!["class","teacher","overview"].includes(state.timetableViewMode));
  const grade=q("[data-timetable-grade]"),cls=q("[data-timetable-class]"),teacher=q("[data-timetable-teacher]"),day=q("[data-timetable-day]");
  if(grade&&state.timetableGradeCode)grade.value=state.timetableGradeCode;
  if(cls&&state.timetableClassId)cls.value=state.timetableClassId;
  if(teacher&&state.timetablePersonnelId)teacher.value=state.timetablePersonnelId;
  if(day)day.value=String(state.timetableDayNo||1);
  timetableRenderLive();
}
function bindTimetableWorkspaceLinks(){
  qa("[data-timetable-open-grade]").forEach(btn=>btn.addEventListener("click",()=>{
    state.timetableGradeCode=btn.dataset.timetableOpenGrade||null;
    timetableApplyViewMode("grade");
  }));
  qa("[data-timetable-open-class]").forEach(btn=>btn.addEventListener("click",()=>{
    state.timetableClassId=btn.dataset.timetableOpenClass||null;
    timetableApplyViewMode("class");
  }));
  qa("[data-timetable-side-tab]").forEach(btn=>btn.addEventListener("click",()=>{
    state.timetableSidebarTab=btn.dataset.timetableSideTab==="conflicts"?"conflicts":"activities";
    timetableRenderLive();
  }));
}
let timetablePointerDrag=null;
let timetablePointerEventsBound=false;
function timetableDragPayloadFromElement(el){
  if(!el)return null;
  const kind=el.dataset.timetableDrag,offeringId=el.dataset.offeringId||null;
  if(!kind||!offeringId)return null;
  if(kind==="entry"){
    return {
      kind,offeringId,
      sourceClassId:el.dataset.sourceClass||null,
      sourceDay:Number(el.dataset.sourceDay||0),
      sourcePeriod:Number(el.dataset.sourcePeriod||0)
    };
  }
  return {kind:"offering",offeringId};
}
function timetableDragOffering(payload){
  return payload&&timetableScopedOfferings().find(o=>o.workload_item_id===payload.offeringId)||null;
}
function timetableDraftWithoutDragSource(payload){
  const draft=state.timetableDraft||[];
  if(!payload||payload.kind!=="entry")return draft.slice();
  return draft.filter(e=>!(
    e.class_section_id===payload.sourceClassId&&
    Number(e.day_no)===Number(payload.sourceDay)&&
    Number(e.period_no)===Number(payload.sourcePeriod)
  ));
}

function timetableValidateDrop(payload,classId,day,period){
  const data=state.timetableData||{},o=timetableDragOffering(payload);
  if(!o)return {ok:false,reason:"ไม่พบรายการสอน"};
  if(payload&&payload.kind==="entry"){
    const source=(state.timetableDraft||[]).find(e=>
      e.class_section_id===payload.sourceClassId&&Number(e.day_no)===Number(payload.sourceDay)&&Number(e.period_no)===Number(payload.sourcePeriod)
    );
    if(source&&source.is_locked)return {ok:false,reason:"คาบนี้ถูกล็อก ห้ามเคลื่อนย้าย"};
  }
  const targetClassId=!classId||classId==="auto"?o.class_section_id:classId;
  if(o.class_section_id!==targetClassId)return {ok:false,reason:"กิจกรรมนี้เป็นของห้องอื่น"};
  const cls=(data.classes||[]).find(c=>c.id===targetClassId);
  if(!cls)return {ok:false,reason:"ไม่พบห้องเรียนปลายทาง"};
  if(Number(day)>Number(cls.school_days_per_week||7)||Number(period)>Number(cls.periods_per_day||30))return {ok:false,reason:"อยู่นอกวัน/คาบของห้องนี้"};
  if(timetableIsClassBlocked(targetClassId,day,period))return {ok:false,reason:"ช่องนี้กำหนดห้ามวาง"};
  if(timetableIsTeacherBlocked(o.personnel_id,day,period))return {ok:false,reason:"ช่วงเวลานี้ของครูถูกกำหนดห้ามวาง"};
  const base=timetableDraftWithoutDragSource(payload);
  const occupied=base.find(e=>e.class_section_id===targetClassId&&Number(e.day_no)===Number(day)&&Number(e.period_no)===Number(period));
  if(occupied)return {ok:false,reason:"คาบนี้มีรายวิชาแล้ว"};
  const conflict=base.find(e=>e.personnel_id===o.personnel_id&&Number(e.day_no)===Number(day)&&Number(e.period_no)===Number(period));
  if(conflict){
    const otherClass=(data.classes||[]).find(c=>c.id===conflict.class_section_id);
    return {ok:false,reason:"ครู "+o.teacher_name+" มีคาบ "+timetableClassLabel(otherClass)+" อยู่แล้ว"};
  }
  const target=Math.max(0,Math.round(Number(o.weekly_periods||0)));
  if(timetableOfferingCount(o,base)>=target)return {ok:false,reason:"รายวิชานี้จัดครบจำนวนคาบแล้ว"};
  return {ok:true,reason:"วางได้",offering:o,base,targetClassId};
}
function timetableClearDropHighlights(){
  qa("[data-timetable-drop]").forEach(el=>el.classList.remove("drop-valid","drop-invalid","drop-hover"));
  qa("[data-timetable-drag]").forEach(el=>el.classList.remove("drag-picked","dragging"));
}
function timetableMarkDropTargets(payload){
  timetableClearDropHighlights();
  qa("[data-timetable-drop]").forEach(el=>{
    const r=timetableValidateDrop(payload,el.dataset.classId,Number(el.dataset.day),Number(el.dataset.period));
    el.classList.add(r.ok?"drop-valid":"drop-invalid");
    el.title=r.reason||"";
  });
}

async function timetableAutosavePlacement(){
  if(state.timetableSaving)return;
  if(state.timetableAutosaveInFlight){
    state.timetableAutosaveQueued=true;
    return;
  }
  const page=state.timetableData||{},version=timetableSelectedVersion(),school=currentSchool(),form=q("[data-timetable-meta-form]");
  if(!version||!form||!school)return;
  const gradeCodes=timetableGradeCodesFromForm(form);
  if(!gradeCodes.length||timetableScopeHasOrphanEntries(gradeCodes))return;

  state.timetableAutosaveInFlight=true;
  const revision=Number(state.timetableEditRevision||0);
  const fd=new FormData(form);
  const entries=JSON.parse(JSON.stringify(state.timetableDraft||[]));
  const blockedSlots=JSON.parse(JSON.stringify(state.timetableBlockedSlots||[]));
  const badge=q("[data-timetable-dirty]");
  if(badge){
    badge.classList.remove("hidden");
    badge.textContent="กำลังบันทึก...";
  }

  let res;
  try{res=await supabase.rpc("lao_save_timetable_version_v3",{
    p_school_id:school.id,
    p_term_id:page.selected_term_id,
    p_version_id:version.id,
    p_version_date:String(fd.get("version_date")||version.version_date),
    p_title:String(fd.get("title")||"").trim()||null,
    p_note:String(fd.get("note")||"").trim()||null,
    p_entries:entries,
    p_activate:false,
    p_grade_codes:gradeCodes,
    p_blocked_slots:blockedSlots
  });}catch(error){res={error};}
  finally{state.timetableAutosaveInFlight=false;}
  if(page!==state.timetableData){state.timetableAutosaveQueued=false;return;}
  if(res.error){
    if(badge){
      badge.textContent="บันทึกอัตโนมัติไม่สำเร็จ";
      badge.classList.remove("hidden");
    }
    toast("บันทึกคาบอัตโนมัติไม่สำเร็จ · "+res.error.message,"error");
  }else{
    state.timetableVersionId=res.data&&res.data.id||version.id;
    if(Number(state.timetableEditRevision||0)===revision){
      timetableSetDirty(false);
      if(badge)badge.textContent="มีการแก้ไขยังไม่บันทึก";
    }
  }

  if(state.timetableAutosaveQueued){
    state.timetableAutosaveQueued=false;
    void timetableAutosavePlacement();
  }
}
function timetableApplyDrop(payload,classId,day,period){
  const check=timetableValidateDrop(payload,classId,day,period);
  if(!check.ok){toast(check.reason||"วางคาบนี้ไม่ได้","error");return false;}
  const o=check.offering,base=check.base,targetClassId=check.targetClassId;
  let oldEntry=null;
  if(payload.kind==="entry"){
    oldEntry=(state.timetableDraft||[]).find(e=>
      e.class_section_id===payload.sourceClassId&&Number(e.day_no)===Number(payload.sourceDay)&&Number(e.period_no)===Number(payload.sourcePeriod)
    )||null;
  }
  state.timetableDraft=base.concat([{
    id:oldEntry&&oldEntry.id||null,
    version_id:(state.timetableData||{}).selected_version_id,
    day_no:Number(day),period_no:Number(period),class_section_id:targetClassId,
    course_id:o.course_id,personnel_id:o.personnel_id,
    room_label:oldEntry&&oldEntry.room_label||null,note:oldEntry&&oldEntry.note||null,
    is_locked:oldEntry&&Boolean(oldEntry.is_locked)||false
  }]);
  state.timetablePickedDrag=null;
  timetableSetDirty(true);
  timetableClearDropHighlights();
  timetableRenderLive();
  void timetableAutosavePlacement();
  return true;
}
function timetableRemoveEntry(classId,day,period){
  const draft=state.timetableDraft||[];
  const current=draft.find(e=>e.class_section_id===classId&&Number(e.day_no)===Number(day)&&Number(e.period_no)===Number(period));
  if(current&&current.is_locked){toast("คาบนี้ถูกล็อก กรุณาปลดล็อกก่อนนำออก","error");return;}
  const next=draft.filter(e=>!(
    e.class_section_id===classId&&Number(e.day_no)===Number(day)&&Number(e.period_no)===Number(period)
  ));
  if(next.length===draft.length)return;
  state.timetableDraft=next;
  state.timetablePickedDrag=null;
  timetableSetDirty(true);
  timetableClearDropHighlights();
  timetableRenderLive();
}
function timetableBeginPointerDrag(source,event){
  const payload=timetableDragPayloadFromElement(source);
  if(!payload)return;
  timetablePointerDrag={
    pointerId:event.pointerId,
    source,payload,
    startX:event.clientX,startY:event.clientY,
    dragging:false,ghost:null,hover:null
  };
}
function timetableStartPointerGhost(drag,x,y){
  if(drag.dragging)return;
  drag.dragging=true;
  drag.source.classList.add("dragging");
  const ghost=drag.source.cloneNode(true);
  ghost.classList.add("timetable-drag-ghost");
  ghost.removeAttribute("draggable");
  ghost.querySelectorAll("button").forEach(b=>b.remove());
  document.body.appendChild(ghost);
  drag.ghost=ghost;
  timetableMarkDropTargets(drag.payload);
  timetableMovePointerGhost(drag,x,y);
}
function timetableMovePointerGhost(drag,x,y){
  if(drag.ghost){
    drag.ghost.style.transform="translate3d("+(x+14)+"px,"+(y+14)+"px,0)";
  }
  if(drag.hover)drag.hover.classList.remove("drop-hover");
  const under=document.elementFromPoint(x,y),drop=under&&under.closest&&under.closest("[data-timetable-drop]");
  drag.hover=drop||null;
  if(drop&&drop.classList.contains("drop-valid"))drop.classList.add("drop-hover");
}
function timetableFinishPointerDrag(event,cancelled=false){
  const drag=timetablePointerDrag;
  if(!drag||drag.pointerId!==event.pointerId)return;
  if(drag.dragging&&!cancelled){
    const under=document.elementFromPoint(event.clientX,event.clientY),drop=under&&under.closest&&under.closest("[data-timetable-drop]");
    if(drop){
      timetableApplyDrop(drag.payload,drop.dataset.classId,Number(drop.dataset.day),Number(drop.dataset.period));
    }else{
      timetableClearDropHighlights();
    }
  }else if(!drag.dragging&&!cancelled){
    const same=state.timetablePickedDrag&&JSON.stringify(state.timetablePickedDrag)===JSON.stringify(drag.payload);
    state.timetablePickedDrag=same?null:drag.payload;
    timetableClearDropHighlights();
    if(state.timetablePickedDrag){
      timetableMarkDropTargets(state.timetablePickedDrag);
      drag.source.classList.add("drag-picked");
      toast("เลือกกิจกรรมแล้ว · แตะช่องสีเขียวเพื่อวาง","success");
    }
  }
  if(drag.ghost)drag.ghost.remove();
  drag.source&&drag.source.classList.remove("dragging");
  timetablePointerDrag=null;
}
function timetableEnsurePointerEvents(){
  if(timetablePointerEventsBound)return;
  timetablePointerEventsBound=true;
  document.addEventListener("pointermove",event=>{
    const drag=timetablePointerDrag;
    if(!drag||drag.pointerId!==event.pointerId)return;
    const distance=Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY);
    if(distance>8&&!drag.dragging)timetableStartPointerGhost(drag,event.clientX,event.clientY);
    if(drag.dragging){
      event.preventDefault();
      timetableMovePointerGhost(drag,event.clientX,event.clientY);
    }
  },{passive:false});
  document.addEventListener("pointerup",event=>timetableFinishPointerDrag(event,false));
  document.addEventListener("pointercancel",event=>timetableFinishPointerDrag(event,true));
}
function bindTimetableSlotControls(){
  timetableEnsurePointerEvents();

  qa("[data-timetable-drag]").forEach(el=>{
    el.addEventListener("dragstart",event=>{
      const payload=timetableDragPayloadFromElement(el);
      if(!payload){event.preventDefault();return;}
      state.timetableNativeDragPayload=payload;
      event.dataTransfer.effectAllowed=payload.kind==="entry"?"move":"copy";
      event.dataTransfer.setData("text/plain",JSON.stringify(payload));
      timetableMarkDropTargets(payload);
      el.classList.add("dragging");
    });
    el.addEventListener("dragend",()=>{state.timetableNativeDragPayload=null;timetableClearDropHighlights();});
    el.addEventListener("pointerdown",event=>{
      if(event.pointerType==="mouse"||event.target.closest("[data-timetable-remove-entry],[data-timetable-toggle-lock],[data-timetable-toggle-block]"))return;
      timetableBeginPointerDrag(el,event);
    });
    el.addEventListener("keydown",event=>{
      if(event.key!=="Enter"&&event.key!==" ")return;
      event.preventDefault();
      const payload=timetableDragPayloadFromElement(el);
      if(!payload)return;
      state.timetablePickedDrag=payload;
      timetableMarkDropTargets(payload);
      el.classList.add("drag-picked");
      toast("เลือกกิจกรรมแล้ว · เลือกช่องที่ต้องการวาง","success");
    });
  });

  qa("[data-timetable-drop]").forEach(drop=>{
    drop.addEventListener("dragover",event=>{
      let payload=state.timetableNativeDragPayload||null;
      if(!payload){try{payload=JSON.parse(event.dataTransfer.getData("text/plain")||"null");}catch(_){}}
      if(!payload)return;
      event.preventDefault();
      const r=timetableValidateDrop(payload,drop.dataset.classId,Number(drop.dataset.day),Number(drop.dataset.period));
      event.dataTransfer.dropEffect=r.ok?(payload.kind==="entry"?"move":"copy"):"none";
      drop.classList.toggle("drop-hover",r.ok);
    });
    drop.addEventListener("dragleave",()=>drop.classList.remove("drop-hover"));
    drop.addEventListener("drop",event=>{
      event.preventDefault();
      let payload=state.timetableNativeDragPayload||null;
      if(!payload){try{payload=JSON.parse(event.dataTransfer.getData("text/plain")||"null");}catch(_){}}
      state.timetableNativeDragPayload=null;
      drop.classList.remove("drop-hover");
      if(payload)timetableApplyDrop(payload,drop.dataset.classId,Number(drop.dataset.day),Number(drop.dataset.period));
    });
    drop.addEventListener("click",event=>{
      if(event.target.closest("[data-timetable-drag],[data-timetable-remove-entry],[data-timetable-toggle-lock],[data-timetable-toggle-block]"))return;
      const payload=state.timetablePickedDrag;
      if(!payload)return;
      timetableApplyDrop(payload,drop.dataset.classId,Number(drop.dataset.day),Number(drop.dataset.period));
    });
  });

  qa("[data-timetable-remove-entry]").forEach(btn=>btn.addEventListener("click",event=>{
    event.stopPropagation();
    timetableRemoveEntry(btn.dataset.classId,Number(btn.dataset.day),Number(btn.dataset.period));
  }));
  qa("[data-timetable-toggle-lock]").forEach(btn=>btn.addEventListener("click",event=>{
    event.stopPropagation();
    timetableToggleEntryLock(btn.dataset.classId,Number(btn.dataset.day),Number(btn.dataset.period));
  }));
  qa("[data-timetable-toggle-block]").forEach(btn=>btn.addEventListener("click",event=>{
    event.stopPropagation();
    timetableToggleBlockedSlot(btn.dataset.resourceKind,btn.dataset.resourceId,Number(btn.dataset.day),Number(btn.dataset.period));
  }));
}
function timetableAutoFillRemaining(){
  const data=state.timetableData||{},offerings=timetableScopedOfferings(data),classMap=new Map((data.classes||[]).map(c=>[c.id,c]));
  const draft=JSON.parse(JSON.stringify(state.timetableDraft||[]));
  const classSlots=new Set(),teacherSlots=new Set(),offerCounts=new Map(),offerDayCounts=new Map(),teacherDayCounts=new Map(),classDayCounts=new Map(),classCourseSlots=new Set();
  const offerKey=o=>o.class_section_id+"|"+o.course_id+"|"+o.personnel_id;
  const inc=(map,key,n=1)=>map.set(key,(map.get(key)||0)+n);
  draft.forEach(e=>{
    classSlots.add(e.class_section_id+"|"+e.day_no+"|"+e.period_no);
    teacherSlots.add(e.personnel_id+"|"+e.day_no+"|"+e.period_no);
    const k=e.class_section_id+"|"+e.course_id+"|"+e.personnel_id;
    inc(offerCounts,k);inc(offerDayCounts,k+"|"+e.day_no);inc(teacherDayCounts,e.personnel_id+"|"+e.day_no);inc(classDayCounts,e.class_section_id+"|"+e.day_no);
    classCourseSlots.add(e.class_section_id+"|"+e.course_id+"|"+e.day_no+"|"+e.period_no);
  });
  const slotsFor=o=>{
    const cls=classMap.get(o.class_section_id);if(!cls)return [];
    const days=Math.max(1,Math.min(7,Number(cls.school_days_per_week||data.settings&&data.settings.school_days_per_week||5)));
    const periods=Math.max(1,Math.min(30,Number(cls.periods_per_day||data.settings&&data.settings.periods_per_day||8)));
    const k=offerKey(o),out=[];
    for(let day=1;day<=days;day++)for(let period=1;period<=periods;period++){
      if(classSlots.has(o.class_section_id+"|"+day+"|"+period)||teacherSlots.has(o.personnel_id+"|"+day+"|"+period))continue;
      const adjacent=classCourseSlots.has(o.class_section_id+"|"+o.course_id+"|"+day+"|"+(period-1))||classCourseSlots.has(o.class_section_id+"|"+o.course_id+"|"+day+"|"+(period+1));
      const score=(offerDayCounts.get(k+"|"+day)||0)*100+(adjacent?25:0)+(teacherDayCounts.get(o.personnel_id+"|"+day)||0)*4+(classDayCounts.get(o.class_section_id+"|"+day)||0)*2+period*0.05;
      out.push({day,period,score});
    }
    return out.sort((a,b)=>a.score-b.score||a.day-b.day||a.period-b.period);
  };
  const pending=offerings.map(o=>{
    const target=Math.max(0,Math.round(Number(o.weekly_periods||0))),remaining=Math.max(0,target-(offerCounts.get(offerKey(o))||0));
    return {o,remaining,initialSlots:slotsFor(o).length};
  }).filter(x=>x.remaining>0).sort((a,b)=>a.initialSlots-b.initialSlots||b.remaining-a.remaining||String(a.o.subject_name).localeCompare(String(b.o.subject_name),"th"));
  let added=0;
  pending.forEach(item=>{
    const o=item.o,k=offerKey(o);
    for(let i=0;i<item.remaining;i++){
      const candidates=slotsFor(o);if(!candidates.length)break;
      const slot=candidates[0];
      draft.push({id:null,version_id:data.selected_version_id,day_no:slot.day,period_no:slot.period,class_section_id:o.class_section_id,course_id:o.course_id,personnel_id:o.personnel_id,room_label:null,note:null});
      classSlots.add(o.class_section_id+"|"+slot.day+"|"+slot.period);
      teacherSlots.add(o.personnel_id+"|"+slot.day+"|"+slot.period);
      inc(offerCounts,k);inc(offerDayCounts,k+"|"+slot.day);inc(teacherDayCounts,o.personnel_id+"|"+slot.day);inc(classDayCounts,o.class_section_id+"|"+slot.day);
      classCourseSlots.add(o.class_section_id+"|"+o.course_id+"|"+slot.day+"|"+slot.period);
      added++;
    }
  });
  const unresolved=offerings.reduce((sum,o)=>sum+Math.max(0,Math.round(Number(o.weekly_periods||0))-(offerCounts.get(offerKey(o))||0)),0);
  state.timetableDraft=draft;
  if(added)timetableSetDirty(true);
  timetableRenderLive();
  if(!added&&unresolved)toast("ยังไม่สามารถจัดคาบเพิ่มได้จากช่องว่างที่เหลือ กรุณาตรวจภาระงานและเงื่อนไข","error");
  else if(unresolved)toast("จัดเพิ่ม "+added.toLocaleString("th-TH")+" คาบ · ยังเหลือ "+unresolved.toLocaleString("th-TH")+" คาบที่ต้องจัดด้วยตนเอง","success");
  else toast("จัดคาบที่เหลืออัตโนมัติครบแล้ว "+added.toLocaleString("th-TH")+" คาบ","success");
}
function timetableGradeCodesFromForm(form){
  return qa('input[name="grade_codes"]:checked',form).map(x=>x.value).filter(Boolean);
}
function timetableScopeHasOrphanEntries(codes){
  const data=state.timetableData||{},set=new Set(codes),classMap=new Map((data.classes||[]).map(c=>[c.id,c]));
  const orphanEntry=(state.timetableDraft||[]).some(e=>{const cls=classMap.get(e.class_section_id);return cls&&!set.has(cls.grade_code);});
  const orphanBlocked=(state.timetableBlockedSlots||[]).some(x=>{
    if(!x.class_section_id)return false;
    const cls=classMap.get(x.class_section_id);
    return cls&&!set.has(cls.grade_code);
  });
  return orphanEntry||orphanBlocked;
}
function timetableBindGradeScope(scopeEl,{live=false}={}){
  if(!scopeEl)return;
  const syncLabels=()=>qa(".timetable-grade-pick",scopeEl).forEach(label=>{
    const input=q('input[name="grade_codes"]',label);label.classList.toggle("selected",Boolean(input&&input.checked));
  });
  qa("[data-timetable-stage]",scopeEl).forEach(btn=>btn.addEventListener("click",()=>{
    const before=timetableGradeCodesFromForm(scopeEl),stage=btn.dataset.timetableStage;
    qa('input[name="grade_codes"]',scopeEl).forEach(input=>{
      if(input.disabled)return;
      input.checked=stage==="all"||timetableGradeStage(input.value)===stage;
    });
    syncLabels();
    if(live){
      const codes=timetableGradeCodesFromForm(scopeEl);
      if(!codes.length||timetableScopeHasOrphanEntries(codes)){
        const old=new Set(before);
        qa('input[name="grade_codes"]',scopeEl).forEach(input=>{if(!input.disabled)input.checked=old.has(input.value);});
        syncLabels();
        toast(!codes.length?"ต้องเลือกอย่างน้อย 1 ระดับชั้น":"ยังมีคาบของระดับชั้นที่ถูกนำออก กรุณาลบคาบของระดับนั้นก่อน","error");
        return;
      }
      state.timetableGradeCodes=codes;timetableSetDirty(true);timetableRenderLive();
    }
  }));
  qa('input[name="grade_codes"]',scopeEl).forEach(input=>input.addEventListener("change",()=>{
    syncLabels();
    if(!live)return;
    const codes=timetableGradeCodesFromForm(scopeEl);
    if(!codes.length){input.checked=true;syncLabels();toast("ต้องเลือกอย่างน้อย 1 ระดับชั้น","error");return;}
    if(timetableScopeHasOrphanEntries(codes)){input.checked=true;syncLabels();toast("ระดับนี้ยังมีคาบอยู่ในตาราง กรุณาลบคาบก่อนนำระดับชั้นออก","error");return;}
    state.timetableGradeCodes=codes;timetableSetDirty(true);timetableRenderLive();
  }));
  syncLabels();
}
async function academicTimetableHtml(data){
  const page=await loadTimetablePage(),version=timetableSelectedVersion(),school=currentSchool(),scope=timetableScopeData();
  const hasTerm=Boolean(page.selected_term_id),hasOfferings=(page.offerings||[]).length>0,canEdit=Boolean(page.can_edit);
  const selected=timetableEffectiveGradeCodes();
  const readyCount=(scope.grades||[]).filter(g=>g.ready).length;
  return '<section class="academic-page timetable-page">'+academicNavHtml("timetable",data)+
    '<section class="panel timetable-hero"><div><p class="eyebrow">SMART TIMETABLE</p><h2>จัดตารางสอน</h2><p>'+esc(school&&school.name_th||"")+' · เชื่อมครู โครงสร้างหลักสูตร ชั้น/ห้อง และภาระงานสอนที่อนุมัติเป็นข้อมูลชุดเดียว</p></div><div class="timetable-hero-status"><span class="pill '+(version&&version.status==="active"?"success":"neutral")+'">'+(version&&version.status==="active"?"เวอร์ชันใช้งาน":"ฉบับร่าง")+'</span><span class="pill warning hidden" data-timetable-dirty>มีการแก้ไขยังไม่บันทึก</span></div></section>'+
    timetableSourceReadinessHtml()+
    '<section class="panel timetable-context"><div class="timetable-context-controls">'+
      '<label>ภาคเรียน<select data-timetable-term '+(!hasTerm?"disabled":"")+'>'+timetableTermOptionsHtml(page)+'</select></label>'+
      '<label>เวอร์ชัน<select data-timetable-version>'+timetableVersionOptionsHtml(page)+'</select></label>'+
      (canEdit&&hasTerm&&readyCount?'<button type="button" class="secondary-btn" data-timetable-new-version>＋ เวอร์ชันใหม่</button>':'')+
    '</div>'+
    (canEdit&&hasTerm&&readyCount?'<form class="timetable-version-create hidden" data-timetable-new-form><label>วันที่เวอร์ชัน<input name="version_date" type="date" required value="'+esc(timetableTodayIso())+'"></label><label>ชื่อเวอร์ชัน<input name="title" maxlength="120" placeholder="เช่น ตารางสอนปรับครั้งที่ 1"></label><label class="wide">หมายเหตุ<input name="note" maxlength="500" placeholder="เว้นว่างได้"></label><div class="wide">'+timetableGradeScopeHtml(scope,timetableReadyGradeCodes(scope),true,"new")+'</div><label class="check-row"><input name="clone_current" type="checkbox" '+(version?"checked":"")+'><span>คัดลอกตารางจากเวอร์ชันที่กำลังเปิด</span></label><div class="timetable-new-actions"><button type="button" class="secondary-btn" data-timetable-cancel-new>ยกเลิก</button><button type="submit" class="primary-btn">สร้างเวอร์ชัน</button></div></form>':'')+
    (!hasTerm?'<div class="notice warning">ยังไม่มีภาคเรียนในปีการศึกษานี้ กรุณากำหนดภาคเรียนก่อน</div>':'')+
    (!hasOfferings&&hasTerm?'<div class="notice warning"><strong>ยังไม่มีภาระงานสอนที่อนุมัติในภาคเรียนนี้</strong><br>ไปที่ “ภาระงานสอน” เพื่อจัดครู/รายวิชา/ห้องและอนุมัติก่อน แล้วข้อมูลจะมาให้เลือกที่นี่อัตโนมัติ</div>':'')+
    '</section>'+
    (version?'<form class="panel timetable-version-meta" data-timetable-meta-form><div class="panel-head"><div><p class="eyebrow">VERSION & SCOPE</p><h2>'+esc(timetableVersionLabel(version))+'</h2><p class="panel-sub">กำหนดระดับชั้นที่ต้องการจัดในเวอร์ชันนี้ แล้วระบบจะดึงเฉพาะครู รายวิชา และห้องของระดับที่เลือก</p></div><span>'+Number(version.entry_count||0).toLocaleString("th-TH")+' คาบที่บันทึก</span></div><div class="timetable-meta-fields"><label>วันที่เวอร์ชัน<input type="date" name="version_date" required value="'+esc(version.version_date||timetableTodayIso())+'" '+(!canEdit?"disabled":"")+'></label><label>ชื่อเวอร์ชัน<input name="title" maxlength="120" value="'+esc(version.title||"")+'" '+(!canEdit?"disabled":"")+'></label><label class="wide">หมายเหตุ<input name="note" maxlength="500" value="'+esc(version.note||"")+'" '+(!canEdit?"disabled":"")+'></label></div>'+timetableGradeScopeHtml(scope,selected,canEdit,"meta")+'<div class="timetable-actions">'+
      (canEdit?'<button type="submit" class="primary-btn">บันทึกการแก้ไข</button><button type="button" class="secondary-btn smart" data-timetable-auto-fill>✨ จัดคาบที่เหลืออัตโนมัติ</button><button type="button" class="secondary-btn" data-timetable-reset-draft>↶ คืนค่าที่บันทึกล่าสุด</button>':'')+
      (page.can_activate&&version.status!=="active"?'<button type="button" class="secondary-btn" data-timetable-activate>✓ ใช้เวอร์ชันนี้</button>':'')+
      (canEdit?'<button type="button" class="danger-outline-btn" data-timetable-delete>ลบเวอร์ชัน</button>':'')+
      '<span class="timetable-action-spacer"></span><button type="button" class="secondary-btn" data-timetable-export-xlsx>Excel</button><button type="button" class="secondary-btn" data-timetable-export-csv>CSV</button><button type="button" class="secondary-btn" data-timetable-print>พิมพ์ / PDF</button>'+
    '</div></form>':'')+
    (version?'<section data-timetable-stats>'+timetableStatsHtml(page)+'</section>':'')+
    (version?'<section class="panel timetable-workspace-shell"><div class="timetable-workspace-toolbar"><div class="timetable-view-switch"><button type="button" data-timetable-view="overview" class="'+(state.timetableViewMode==="overview"?"active":"")+'">ภาพรวม</button><button type="button" data-timetable-view="grade" class="'+(state.timetableViewMode==="grade"?"active":"")+'">ระดับชั้น</button><button type="button" data-timetable-view="class" class="'+(state.timetableViewMode==="class"?"active":"")+'">รายห้อง</button><button type="button" data-timetable-view="teacher" class="'+(state.timetableViewMode==="teacher"?"active":"")+'">รายครู</button><button type="button" data-timetable-view="day" class="'+(state.timetableViewMode==="day"?"active":"")+'">รายวัน</button><button type="button" data-timetable-view="week" class="'+(state.timetableViewMode==="week"?"active":"")+'">รายสัปดาห์</button></div><div class="timetable-display-switch"><span class="timetable-axis-controls '+(["class","teacher","overview"].includes(state.timetableViewMode)?"":"hidden")+'" data-timetable-axis-controls><button type="button" data-timetable-axis="day-columns" class="'+(state.timetableAxisMode!=="period-columns"?"active":"")+'" title="วันเป็นคอลัมน์ คาบเป็นแถว">วันแนวนอน</button><button type="button" data-timetable-axis="period-columns" class="'+(state.timetableAxisMode==="period-columns"?"active":"")+'" title="คาบเป็นคอลัมน์ วันเป็นแถว">คาบแนวนอน</button></span><button type="button" data-timetable-fullscreen aria-pressed="false">⛶ เต็มจอ</button></div>'+
      '<label class="'+(state.timetableViewMode==="grade"?"":"hidden")+'" data-timetable-grade-filter>ระดับชั้น<select data-timetable-grade>'+timetableGradeOptionsHtml()+'</select></label>'+
      '<label class="'+(["class","overview"].includes(state.timetableViewMode)?"":"hidden")+'" data-timetable-class-filter>ห้อง<select data-timetable-class>'+timetableClassOptionsHtml(page)+'</select></label>'+
      '<label class="'+(["teacher","overview"].includes(state.timetableViewMode)?"":"hidden")+'" data-timetable-teacher-filter>ครู<select data-timetable-teacher>'+timetableTeacherOptionsHtml(page)+'</select></label>'+
      '<label class="'+(["day","overview"].includes(state.timetableViewMode)?"":"hidden")+'" data-timetable-day-filter>วัน<select data-timetable-day>'+Array.from({length:Math.max(1,...timetableScopedClasses(page).map(c=>Number(c.school_days_per_week||5)))},(_,i)=>'<option value="'+(i+1)+'" '+(Number(state.timetableDayNo||1)===i+1?"selected":"")+'>'+esc(timetableDayLabels[i+1]||("วัน "+(i+1)))+'</option>').join("")+'</select></label>'+
    '</div><div data-timetable-progress>'+timetableProgressHtml()+'</div><div class="timetable-print-header"><strong>ตารางสอน</strong><span>'+esc(school&&school.name_th||"")+' · '+esc(timetableVersionLabel(version))+'</span></div><div class="timetable-workspace" data-timetable-workspace>'+timetableWorkspaceHtml()+'</div></section>':'<section class="panel"><div class="empty-state compact-empty"><div class="empty-icon">🗓</div><h3>ยังไม่มีเวอร์ชันตารางสอน</h3><p>สร้างเวอร์ชันใหม่ เลือกระดับชั้นที่จะจัด แล้วระบบจะดึงข้อมูลต้นทางที่เกี่ยวข้องมาให้โดยอัตโนมัติ</p></div></section>')+
  '</section>';
}
async function timetableSaveCurrent(activate=false){
  if(state.timetableSaving||state.timetableAutosaveInFlight){
    toast("โปรดรอให้การบันทึกตารางสอนเสร็จก่อน","error");
    return false;
  }
  const page=state.timetableData||{},version=timetableSelectedVersion(),school=currentSchool();
  const form=q("[data-timetable-meta-form]");
  if(!version||!form||!school)return false;
  const fd=new FormData(form),gradeCodes=timetableGradeCodesFromForm(form);
  if(!gradeCodes.length){toast("กรุณาเลือกระดับชั้นอย่างน้อย 1 ระดับ","error");return false;}
  if(timetableScopeHasOrphanEntries(gradeCodes)){toast("ยังมีคาบของระดับชั้นที่ถูกนำออก กรุณาลบคาบของระดับนั้นก่อน","error");return false;}
  const button=activate?q("[data-timetable-activate]"):form.querySelector('button[type="submit"]');
  setBusy(button,true,activate?"กำลังบันทึกและเปิดใช้...":"กำลังบันทึก...");
  let res;
  state.timetableSaving=true;
  const sentRevision=state.timetableEditRevision;
  try{res=await supabase.rpc("lao_save_timetable_version_v3",{
    p_school_id:school.id,p_term_id:page.selected_term_id,p_version_id:version.id,
    p_version_date:String(fd.get("version_date")||version.version_date),
    p_title:String(fd.get("title")||"").trim()||null,
    p_note:String(fd.get("note")||"").trim()||null,
    p_entries:state.timetableDraft||[],p_activate:Boolean(activate),p_grade_codes:gradeCodes,
    p_blocked_slots:state.timetableBlockedSlots||[]
  });}catch(error){res={error};}
  finally{setBusy(button,false);state.timetableSaving=false;}
  if(page!==state.timetableData)return false;
  if(state.timetableEditRevision!==sentRevision){toast("มีการแก้ไขเพิ่มเติม กรุณาบันทึกอีกครั้ง","error");return false;}
  if(res.error){toast(res.error.message,"error");return false;}
  state.timetableVersionId=res.data&&res.data.id||version.id;
  state.timetableData=null;state.timetableBlockedSlots=[];timetableSetDirty(false);
  const dirtyBadge=q("[data-timetable-dirty]");if(dirtyBadge)dirtyBadge.textContent="มีการแก้ไขยังไม่บันทึก";
  toast(activate?"บันทึกและกำหนดเป็นเวอร์ชันใช้งานแล้ว":"บันทึกตารางสอนแล้ว","success");
  await renderRoute();
  return true;
}
function bindTimetableControls(){
  const page=state.timetableData;
  if(!page)return;
  const school=currentSchool();
  const term=q("[data-timetable-term]");
  if(term)term.addEventListener("change",()=>{
    if(state.timetableDirty&&!confirm("มีการแก้ไขที่ยังไม่ได้บันทึก ต้องการเปลี่ยนภาคเรียนหรือไม่?")){term.value=page.selected_term_id||"";return;}
    state.timetableTermId=term.value||null;state.timetableVersionId=null;state.timetableData=null;state.timetableDraft=null;state.timetableBlockedSlots=[];state.timetableGradeCodes=[];timetableSetDirty(false);renderRoute();
  });
  const version=q("[data-timetable-version]");
  if(version)version.addEventListener("change",()=>{
    if(state.timetableDirty&&!confirm("มีการแก้ไขที่ยังไม่ได้บันทึก ต้องการเปลี่ยนเวอร์ชันหรือไม่?")){version.value=page.selected_version_id||"";return;}
    state.timetableVersionId=version.value||null;state.timetableData=null;state.timetableDraft=null;state.timetableBlockedSlots=[];state.timetableGradeCodes=[];timetableSetDirty(false);renderRoute();
  });
  const newBtn=q("[data-timetable-new-version]"),newForm=q("[data-timetable-new-form]");
  if(newBtn&&newForm)newBtn.addEventListener("click",()=>{newForm.classList.remove("hidden");newForm.querySelector('input[name="version_date"]')?.focus();});
  q("[data-timetable-cancel-new]")?.addEventListener("click",()=>newForm?.classList.add("hidden"));
  if(newForm){
    timetableBindGradeScope(q('[data-timetable-grade-scope="new"]',newForm),{live:false});
    newForm.addEventListener("submit",async e=>{
      e.preventDefault();
      const fd=new FormData(newForm),btn=newForm.querySelector('button[type="submit"]'),gradeCodes=timetableGradeCodesFromForm(newForm);
      if(!gradeCodes.length){toast("กรุณาเลือกระดับชั้นอย่างน้อย 1 ระดับ","error");return;}
      const cloning=fd.get("clone_current")==="on";
      let entries=cloning?(state.timetableDraft||[]):[];
      let blockedSlots=cloning?(state.timetableBlockedSlots||[]):[];
      const classMap=new Map((page.classes||[]).map(c=>[c.id,c])),set=new Set(gradeCodes);
      const allowedPersonnel=new Set((page.offerings||[]).filter(o=>set.has(o.grade_code)).map(o=>o.personnel_id));
      entries=entries.filter(e=>set.has((classMap.get(e.class_section_id)||{}).grade_code));
      blockedSlots=blockedSlots.filter(x=>
        x.class_section_id?set.has((classMap.get(x.class_section_id)||{}).grade_code):
        x.personnel_id?allowedPersonnel.has(x.personnel_id):false
      );
      setBusy(btn,true,"กำลังสร้าง...");
      const res=await supabase.rpc("lao_save_timetable_version_v3",{
        p_school_id:school.id,p_term_id:page.selected_term_id,p_version_id:null,
        p_version_date:String(fd.get("version_date")||timetableTodayIso()),
        p_title:String(fd.get("title")||"").trim()||null,p_note:String(fd.get("note")||"").trim()||null,
        p_entries:entries,p_activate:false,p_grade_codes:gradeCodes,p_blocked_slots:blockedSlots
      });
      setBusy(btn,false);
      if(res.error){toast(res.error.message,"error");return;}
      state.timetableVersionId=res.data&&res.data.id||null;state.timetableData=null;state.timetableDraft=null;state.timetableBlockedSlots=[];state.timetableGradeCodes=gradeCodes;timetableSetDirty(false);
      toast("สร้างเวอร์ชันตารางสอนแล้ว","success");renderRoute();
    });
  }
  const meta=q("[data-timetable-meta-form]");
  if(meta){
    timetableBindGradeScope(q('[data-timetable-grade-scope="meta"]',meta),{live:true});
    meta.addEventListener("input",event=>{
      if(event.target&&event.target.name==="grade_codes")return;
      timetableSetDirty(true);
    });
    meta.addEventListener("submit",async e=>{e.preventDefault();await timetableSaveCurrent(false);});
  }
  q("[data-timetable-auto-fill]")?.addEventListener("click",()=>{
    if(!confirm("ให้ระบบจัดคาบที่ยังเหลือโดยอัตโนมัติ?\n\nระบบจะไม่ย้ายคาบที่จัดไว้แล้ว และจะหลีกเลี่ยงครู/ห้องชนพร้อมกระจายคาบให้เหมาะสม"))return;
    timetableAutoFillRemaining();
  });
  q("[data-timetable-reset-draft]")?.addEventListener("click",()=>{
    if(!state.timetableDirty||confirm("คืนค่าตารางเป็นฉบับที่บันทึกล่าสุด และยกเลิกการแก้ไขที่ยังไม่บันทึก?")){
      state.timetableDraft=JSON.parse(JSON.stringify(page.entries||[]));
      state.timetableBlockedSlots=JSON.parse(JSON.stringify(page.blocked_slots||[]));
      const persisted=(timetableScopeData().selected_grade_codes||[]).filter(Boolean);
      state.timetableGradeCodes=persisted.length?persisted:timetableReadyGradeCodes();
      timetableSetDirty(false);renderRoute();
    }
  });
  q("[data-timetable-activate]")?.addEventListener("click",async()=>{
    if(!confirm("กำหนดเวอร์ชันนี้เป็นตารางสอนที่ใช้งานปัจจุบัน?"))return;
    await timetableSaveCurrent(true);
  });
  q("[data-timetable-delete]")?.addEventListener("click",async()=>{
    const v=timetableSelectedVersion();if(!v)return;
    if(!confirm("ลบ "+timetableVersionLabel(v)+" ?\n\nคาบทั้งหมดในเวอร์ชันนี้จะถูกลบด้วย"))return;
    const btn=q("[data-timetable-delete]");setBusy(btn,true,"กำลังลบ...");
    const res=await supabase.rpc("lao_delete_timetable_version",{p_school_id:school.id,p_version_id:v.id});
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    state.timetableVersionId=null;state.timetableData=null;state.timetableDraft=null;state.timetableBlockedSlots=[];state.timetableGradeCodes=[];timetableSetDirty(false);
    toast("ลบเวอร์ชันตารางสอนแล้ว","success");renderRoute();
  });
  qa("[data-timetable-view]").forEach(btn=>btn.addEventListener("click",()=>{
    timetableApplyViewMode(btn.dataset.timetableView||"overview");
  }));
  qa("[data-timetable-axis]").forEach(btn=>btn.addEventListener("click",()=>{
    timetableApplyAxisMode(btn.dataset.timetableAxis||"day-columns");
  }));
  q("[data-timetable-fullscreen]")?.addEventListener("click",()=>timetableToggleFullscreen());
  timetableEnsureFullscreenEvents();
  q("[data-timetable-grade]")?.addEventListener("change",e=>{state.timetableGradeCode=e.target.value||null;timetableRenderLive();});
  q("[data-timetable-class]")?.addEventListener("change",e=>{state.timetableClassId=e.target.value||null;timetableRenderLive();});
  q("[data-timetable-teacher]")?.addEventListener("change",e=>{state.timetablePersonnelId=e.target.value||null;timetableRenderLive();});
  q("[data-timetable-day]")?.addEventListener("change",e=>{state.timetableDayNo=Number(e.target.value||1);timetableRenderLive();});
  bindTimetableSlotControls();
  bindTimetableWorkspaceLinks();
  q("[data-timetable-export-xlsx]")?.addEventListener("click",()=>{
    if(!window.XLSX){toast("ไม่พบเครื่องมือส่งออก Excel","error");return;}
    const rows=timetableExportRows(),summary=timetableExportSummaryRows();
    const wb=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),"ตารางรวม");
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(summary),"สรุปภาระงาน");
    XLSX.writeFile(wb,timetableFileBase()+".xlsx");
  });
  q("[data-timetable-export-csv]")?.addEventListener("click",()=>{
    timetableDownloadBlob(timetableCsvText(timetableExportRows()),"text/csv;charset=utf-8",timetableFileBase()+".csv");
  });
  q("[data-timetable-print]")?.addEventListener("click",()=>window.print());
}

async function academicsHtml(){
  const school=currentSchool();
  if(!school)return '<section class="panel"><div class="empty-state"><div class="empty-icon">🏫</div><h3>เลือกสถานศึกษาก่อน</h3><p>เลือกโรงเรียนเพื่อเปิดงานวิชาการ</p></div></section>';
  if(!canViewAcademic())return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>ไม่มีสิทธิ์ดูงานวิชาการ</h3></div></section>';
  let data=await loadAcademicStructure();
  const routeState=academicRouteState();
  const mode=routeState.mode;
  if(mode==="my-courses")return await courseCurriculumHtml(null);
  if(mode==="course-curriculum")return await courseCurriculumHtml(routeState.courseId);
  if(mode==="subjects"){
    const classes=(data.classes||[]).filter(x=>x.source_type==="lec"&&x.is_active!==false);
    const usablePrograms=(data.year_programs||[]).filter(p=>p.is_active&&classes.some(c=>c.program_id===p.id));
    if(state.subjectProgramId&&!usablePrograms.some(p=>p.id===state.subjectProgramId))state.subjectProgramId="";
    const targetProgram=state.subjectProgramId||null;
    const targetClasses=classes.filter(c=>targetProgram?c.program_id===targetProgram:!c.program_id);
    const allowedGrades=new Set(academicCurriculumGradeCodes(data));
    const gradeCodes=Array.from(new Set(
      targetClasses
        .map(c=>c.grade_code||academicGradeCode(c.grade_label))
        .filter(code=>allowedGrades.has(code))
    )).sort((a,b)=>academicGradeOrder(academicGradeLabelFromCode(a))-academicGradeOrder(academicGradeLabelFromCode(b)));
    if(!gradeCodes.includes(state.academicPresetGrade))state.academicPresetGrade=gradeCodes[0]||"";

    const timelinePromise=loadDepartmentSetupTimeline("academics",data.selected_year_id||null)
      .catch(e=>{console.warn("academic yearly timeline",e);return null;});
    const readinessPromise=academicReadWithRetry(()=>supabase.rpc("lao_curriculum_readiness",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id
    }));
    const workspacePromise=state.academicPresetGrade
      ?fetchSubjectWorkspaceCached(data,state.academicPresetGrade,targetProgram)
      :Promise.resolve({data:null,error:null,cached:false});

    const [timelineResult,_presetResult,_timeResult,readyRes,wsRes]=await Promise.all([
      timelinePromise,
      loadAcademicCurriculumPreset(data,targetProgram),
      loadAcademicCourseTimeOverview(data),
      readinessPromise,
      workspacePromise
    ]);
    state.academicTimeline=timelineResult;
    state.curriculumReadiness=readyRes.error?null:(readyRes.data||null);
    state.subjectReadiness=state.academicTimeline&&state.academicTimeline.subject_readiness||null;
    state.subjectWorkspaceData=wsRes&&wsRes.error?null:(wsRes&&wsRes.data||null);
    return academicSubjectsHtml(data,state.academicTimeline);
  }
  if(mode==="timetable")return await academicTimetableHtml(data);
  try{
    state.academicTimeline=await loadDepartmentSetupTimeline("academics",data.selected_year_id||null);
  }catch(e){
    console.warn("academic yearly timeline",e);
    state.academicTimeline=null;
  }
  if(mode==="periods")return academicPeriodsHtml(data);
  if(mode==="programs"){
    return academicProgramsHtml(data,state.academicTimeline);
  }
  if(mode==="time-frames")return academicTimeFramesHtml(data);
  if(mode==="classes")return academicClassesHtml(data);
  if(mode==="curriculum"){
    const [timeOverview,readyRes]=await Promise.all([
      loadAcademicCourseTimeOverview(data),
      academicReadWithRetry(()=>supabase.rpc("lao_curriculum_readiness",{p_school_id:school.id,p_academic_year_id:data.selected_year_id}))
    ]);
    state.curriculumReadiness=readyRes.error?null:(readyRes.data||null);
    return academicCurriculumHtml(data);
  }
  if(mode==="workload")return await academicWorkloadHtml(data);
  return await academicDashboardHtml(data);
}
function academicSetFormValue(form,name,value){
  const el=form&&form.elements&&form.elements[name];
  if(!el)return;
  if(el.type==="checkbox")el.checked=Boolean(value);
  else if(el.matches&&el.matches("[data-be-date-value]"))setBuddhistDateControlValue(el.closest("[data-be-date-control]"),value==null?"":String(value),false);
  else el.value=value==null?"":String(value);
}
function academicResetForm(form,titleSelector,title){
  if(!form)return;
  form.reset();
  refreshBuddhistDatePickers(form);
  form.dataset.id="";
  const h=q(titleSelector);
  if(h)h.textContent=title;
}
function academicScrollToForm(form){
  if(!form)return;
  form.scrollIntoView({behavior:"smooth",block:"center"});
}
function bindAcademics(){
  const academicMode=academicRouteState().mode;
  bindDepartmentSetupTimeline();
  if(academicMode==="my-courses"||academicMode==="course-curriculum")bindCourseCurriculumControls();
  const data=state.academicData||{};
  const school=currentSchool();
  if(academicMode==="workload")bindTeachingWorkloadControls();
  if(academicMode==="timetable")bindTimetableControls();
  const yearSelect=q("[data-academic-year-select]");
  if(yearSelect)yearSelect.addEventListener("change",()=>{
    const previous=state.academicYearId||state.timetableData?.selected_year_id||data.selected_year_id||"";
    if(yearSelect.value===previous)return;
    if(state.timetableAutosaveInFlight||state.timetableSaving){
      yearSelect.value=previous;
      toast("กำลังบันทึกตารางสอน กรุณารอแล้วเลือกปีอีกครั้ง","error");
      return;
    }
    if(state.timetableDirty&&!confirm("มีร่างตารางสอนที่ยังไม่ได้บันทึก ต้องการทิ้งร่างและเปลี่ยนปีการศึกษาหรือไม่?")){
      yearSelect.value=previous;
      return;
    }
    state.timetableBlockedSlots=[];
    state.timetableGradeCodes=[];
    state.timetableClassId=null;
    state.timetablePersonnelId=null;
    state.academicYearId=yearSelect.value||null;
    state.academicTermId=null;
    state.teachingWorkloadData=null;
    state.teachingWorkloadPersonnelId=null;
    state.timetableData=null;state.timetableTermId=null;state.timetableVersionId=null;state.timetableDraft=null;state.timetableDirty=false;
    state.academicFilters={grade_label:"",program_id:""};
    state.subjectEditMode=false;
    state.subjectCopyYearId="";
    renderRoute();
  });

  const yearForm=q("#academic-year-form");
  const yearPanel=q("[data-year-form-panel]");
  const termPanel=q("[data-term-form-panel]");
  const showAcademicPeriodPanel=(panel)=>{
    if(yearPanel)yearPanel.classList.toggle("hidden",panel!=="year");
    if(termPanel)termPanel.classList.toggle("hidden",panel!=="term");
  };
  const prepareNewYear=()=>{
    academicResetForm(yearForm,"[data-year-form-title]","เพิ่มปีการศึกษา");
    if(yearForm){
      const maxYear=Math.max(0,...(data.years||[]).map(y=>Number(y.year_be)||0));
      const currentBe=new Date().getFullYear()+543;
      academicSetFormValue(yearForm,"year_be",Math.max(maxYear?maxYear+1:0,currentBe));
      academicSetFormValue(yearForm,"is_current",false);
      yearForm.dataset.autoEnd="true";
      academicScrollToForm(yearForm);
    }
  };
  if(yearForm){
    const startInput=yearForm.elements.namedItem("starts_on");
    const endInput=yearForm.elements.namedItem("ends_on");
    if(startInput&&endInput){
      startInput.addEventListener("change",()=>{
        if(yearForm.dataset.id)return;
        if(yearForm.dataset.autoEnd!=="false")setBuddhistDateControlValue(endInput.closest("[data-be-date-control]"),academicEndDateAfter200Weekdays(startInput.value),false);
      });
      endInput.addEventListener("change",()=>{
        if(!yearForm.dataset.id)yearForm.dataset.autoEnd="false";
      });
    }
  }
  qa("[data-new-year-form]").forEach(btn=>btn.addEventListener("click",()=>{
    prepareNewYear();
    showAcademicPeriodPanel("year");
  }));
  qa("[data-reset-year-form]").forEach(btn=>btn.addEventListener("click",()=>{
    prepareNewYear();
    showAcademicPeriodPanel("year");
  }));
  qa("[data-edit-year]").forEach(btn=>btn.addEventListener("click",()=>{
    const y=(data.years||[]).find(x=>x.id===btn.dataset.editYear);if(!y||!yearForm)return;
    showAcademicPeriodPanel("year");
    yearForm.dataset.id=y.id;
    yearForm.dataset.autoEnd="false";
    academicSetFormValue(yearForm,"year_be",y.year_be);
    academicSetFormValue(yearForm,"starts_on",y.starts_on);
    academicSetFormValue(yearForm,"ends_on",y.ends_on);
    academicSetFormValue(yearForm,"is_current",y.is_current);
    const h=q("[data-year-form-title]");if(h)h.textContent="แก้ไขปีการศึกษา "+y.year_be;
    academicScrollToForm(yearForm);
  }));
  if(yearForm)yearForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(yearForm),btn=yearForm.querySelector('button[type="submit"]');
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_save_academic_year",{
      p_school_id:school.id,
      p_academic_year_id:yearForm.dataset.id||null,
      p_year_be:Number(fd.get("year_be")),
      p_starts_on:String(fd.get("starts_on")||"")||null,
      p_ends_on:String(fd.get("ends_on")||"")||null,
      p_is_current:fd.get("is_current")==="on"
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    if(!yearForm.dataset.id)state.academicYearId=res.data&&res.data.id||state.academicYearId;
    toast(yearForm.dataset.id?"บันทึกปีการศึกษาแล้ว · เติมช่วงภาคเรียนที่ยังว่างเป็น 100 วันเรียน":"บันทึกปีการศึกษาแล้ว · สร้างภาคเรียนที่ 1–2 ภาคเรียนละ 100 วันเรียน","success");renderRoute();
  });

  const termForm=q("#academic-term-form");
  const resetTerm=()=>{
    academicResetForm(termForm,"[data-term-form-title]","เพิ่ม/แก้ไขภาคเรียน");
    if(termForm){
      termForm.dataset.autoEnd="true";
      if(data.selected_year_id)academicSetFormValue(termForm,"academic_year_id",data.selected_year_id);
    }
  };
  if(termForm){
    const termStart=termForm.elements.namedItem("starts_on");
    const termEnd=termForm.elements.namedItem("ends_on");
    if(termStart&&termEnd){
      termStart.addEventListener("change",()=>{
        if(termForm.dataset.autoEnd!=="false"&&termStart.value){
          setBuddhistDateControlValue(termEnd.closest("[data-be-date-control]"),academicEndDateAfter100Weekdays(termStart.value),false);
        }
      });
      termEnd.addEventListener("change",()=>{termForm.dataset.autoEnd="false";});
    }
  }
  qa("[data-reset-term-form]").forEach(btn=>btn.addEventListener("click",()=>{resetTerm();showAcademicPeriodPanel("term");academicScrollToForm(termForm);}));
  qa("[data-add-term]").forEach(btn=>btn.addEventListener("click",()=>{
    const y=(data.years||[]).find(x=>x.id===btn.dataset.addTerm);if(!y||!termForm)return;
    resetTerm();
    const used=new Set((y.terms||[]).map(t=>Number(t.term_no)));
    const next=[1,2,3,4].find(n=>!used.has(n))||1;
    showAcademicPeriodPanel("term");
    academicSetFormValue(termForm,"academic_year_id",y.id);
    academicSetFormValue(termForm,"term_no",next);
    academicSetFormValue(termForm,"name","ภาคเรียนที่ "+next);
    academicSetFormValue(termForm,"is_current",false);
    const h=q("[data-term-form-title]");if(h)h.textContent="เพิ่มภาคเรียน ปีการศึกษา "+y.year_be;
    academicScrollToForm(termForm);
  }));
  qa("[data-edit-term]").forEach(btn=>btn.addEventListener("click",()=>{
    const y=(data.years||[]).find(x=>x.id===btn.dataset.yearId);
    const t=y&&(y.terms||[]).find(x=>x.id===btn.dataset.editTerm);if(!t||!termForm)return;
    showAcademicPeriodPanel("term");
    termForm.dataset.id=t.id;
    termForm.dataset.autoEnd=t.ends_on?"false":"true";
    academicSetFormValue(termForm,"academic_year_id",y.id);
    academicSetFormValue(termForm,"term_no",t.term_no);
    academicSetFormValue(termForm,"name",t.name);
    academicSetFormValue(termForm,"starts_on",t.starts_on);
    academicSetFormValue(termForm,"ends_on",t.ends_on);
    if(t.starts_on&&!t.ends_on){
      const termEnd=termForm.elements.namedItem("ends_on");
      if(termEnd)setBuddhistDateControlValue(termEnd.closest("[data-be-date-control]"),academicEndDateAfter100Weekdays(t.starts_on),false);
    }
    academicSetFormValue(termForm,"is_current",t.is_current);
    const h=q("[data-term-form-title]");if(h)h.textContent="แก้ไข "+(t.name||("ภาคเรียนที่ "+t.term_no));
    academicScrollToForm(termForm);
  }));
  if(termForm)termForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(termForm),btn=termForm.querySelector('button[type="submit"]');
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_save_term",{
      p_school_id:school.id,p_term_id:termForm.dataset.id||null,
      p_academic_year_id:String(fd.get("academic_year_id")||"")||null,
      p_term_no:Number(fd.get("term_no")),
      p_name:String(fd.get("name")||"").trim()||null,
      p_starts_on:String(fd.get("starts_on")||"")||null,
      p_ends_on:String(fd.get("ends_on")||"")||null,
      p_is_current:fd.get("is_current")==="on"
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("บันทึกภาคเรียนแล้ว","success");renderRoute();
  });

  const safeDeletePanel=q("[data-academic-safe-delete-panel]");
  const academicDeleteBlockerLabels={
    student_enrollments:"ข้อมูลนักเรียน/การลงทะเบียน",
    lec_batches:"ชุดนำเข้า LEC",
    student_activities:"กิจกรรมรายนักเรียน",
    class_sections:"ชั้น/ห้อง",
    curriculum_courses:"โครงสร้างรายวิชา",
    teaching_workloads:"ภาระงานสอน",
    schedule_settings:"การตั้งค่าเวลาเรียน",
    timetable_versions:"เวอร์ชันตารางสอน",
    default_initializations:"ข้อมูลตั้งต้นหลักสูตร",
    grade_initializations:"ข้อมูลตั้งต้นระดับชั้น",
    program_exclusions:"ข้อยกเว้นรายวิชา",
    structure_confirmations:"การยืนยันโครงสร้าง",
    parallel_groups:"กลุ่มรายวิชาทางเลือก",
    course_term_plans:"แผนเวลาเรียนรายภาค"
  };
  const academicInlineCleanupKeys=new Set([
    "schedule_settings",
    "default_initializations",
    "grade_initializations",
    "program_exclusions",
    "structure_confirmations",
    "parallel_groups"
  ]);
  const academicDeletePreviewHtml=(p,kind)=>{
    const blockers=Object.entries(p.blockers||{}).filter(([,count])=>Number(count||0)>0);
    const title=kind==="year"?"ลบปีการศึกษา "+p.year_be:"ลบ "+(p.name||("ภาคเรียนที่ "+p.term_no))+" · ปีการศึกษา "+p.year_be;
    if(!p.can_delete){
      const cleanable=kind==="year"?blockers.filter(([key])=>academicInlineCleanupKeys.has(key)):[];
      const protectedBlockers=blockers.filter(([key])=>!academicInlineCleanupKeys.has(key));
      const cleanupPhrase=kind==="year"?"ลบข้อมูลเชื่อมโยงปี "+p.year_be:"";
      const cleanupHtml=cleanable.length
        ?'<div class="academic-linked-cleanup"><div class="academic-linked-cleanup-head"><strong>ต้องการลบส่วนที่เชื่อมโยงด้วยหรือไม่?</strong><span>เลือกได้เฉพาะข้อมูลตั้งค่าที่ระบบอนุญาตให้ลบจากหน้านี้</span></div><div class="academic-linked-cleanup-options">'+cleanable.map(([key,count])=>'<label><input type="checkbox" value="'+esc(key)+'" data-linked-cleanup-category checked><span>'+esc(academicDeleteBlockerLabels[key]||key)+' <b>'+Number(count).toLocaleString("th-TH")+' รายการ</b></span></label>').join("")+'</div><div class="academic-linked-cleanup-safe-note">ข้อมูลนักเรียน, LEC, ชั้น/ห้อง, โครงสร้างรายวิชา และภาระงานสอนจะไม่ถูกลบจากขั้นตอนนี้</div><label class="academic-delete-confirm-label">พิมพ์ข้อความยืนยัน<input type="text" autocomplete="off" data-linked-cleanup-confirm placeholder="'+esc(cleanupPhrase)+'"></label><div class="academic-delete-phrase">พิมพ์: <strong>'+esc(cleanupPhrase)+'</strong></div><button type="button" class="danger-btn" data-run-linked-cleanup disabled>ลบข้อมูลเชื่อมโยงที่เลือก</button></div>'
        :'';
      const protectedHtml=protectedBlockers.length?'<div class="academic-linked-protected"><strong>ข้อมูลที่ต้องจัดการจากโมดูลต้นทาง</strong><span>'+protectedBlockers.map(([key,count])=>esc(academicDeleteBlockerLabels[key]||key)+' '+Number(count).toLocaleString("th-TH")+' รายการ').join(" · ")+'</span></div>':'';
      return '<div class="academic-delete-preview is-blocked"><div class="academic-delete-preview-head"><div><strong>ยังไม่อนุญาตให้ลบปี/ภาคเรียน</strong><h3>'+esc(title)+'</h3></div><span class="pill danger">ป้องกันข้อมูล</span></div><p>พบข้อมูลที่เชื่อมโยงกับรายการนี้ ระบบจะไม่ลบปีหรือภาคเรียนจนกว่าจะจัดการข้อมูลที่เชื่อมโยงก่อน</p><div class="academic-delete-blockers">'+blockers.map(([key,count])=>'<span><b>'+Number(count).toLocaleString("th-TH")+'</b> '+esc(academicDeleteBlockerLabels[key]||key)+'</span>').join("")+'</div>'+(kind==="year"&&Number((p.blockers||{}).student_enrollments||0)>0?'<div class="notice warning"><strong>หากเป็นข้อมูลนักเรียนทดลอง</strong><br>ไปที่หน้า “นักเรียน” แล้วใช้ “จัดการข้อมูลนักเรียนรายปี” ล้างข้อมูลของปีนี้ก่อน จากนั้นกลับมาตรวจสอบการลบปีอีกครั้ง</div>':'')+protectedHtml+cleanupHtml+'<div class="academic-delete-actions"><button type="button" class="secondary-btn" data-close-academic-delete>ปิด</button></div></div>';
    }
    const extra=kind==="year"&&Number(p.term_count||0)>0?'<p class="academic-delete-note">ภาคเรียนที่ว่างอยู่ '+Number(p.term_count).toLocaleString("th-TH")+' รายการจะถูกลบพร้อมปีการศึกษา</p>':'';
    return '<div class="academic-delete-preview is-safe"><div class="academic-delete-preview-head"><div><strong>ตรวจสอบแล้ว ลบได้</strong><h3>'+esc(title)+'</h3></div><span class="pill success">ไม่มีข้อมูลเชื่อมโยง</span></div><p>ระบบตรวจแล้วว่าไม่มีข้อมูลสำคัญเชื่อมโยงกับรายการนี้</p>'+extra+'<label class="academic-delete-ack"><input type="checkbox" data-academic-delete-ack><span>ฉันตรวจสอบแล้วและต้องการลบรายการนี้</span></label><label class="academic-delete-confirm-label">พิมพ์ข้อความยืนยัน<input type="text" autocomplete="off" data-academic-delete-confirm placeholder="'+esc(p.confirmation_text||"")+'"></label><div class="academic-delete-phrase">พิมพ์: <strong>'+esc(p.confirmation_text||"")+'</strong></div><div class="academic-delete-actions"><button type="button" class="secondary-btn" data-close-academic-delete>ยกเลิก</button><button type="button" class="danger-btn" data-run-academic-delete disabled>ลบอย่างถาวร</button></div></div>';
  };
  const bindAcademicDeletePanel=(p,kind,id)=>{
    if(!safeDeletePanel)return;
    const close=q("[data-close-academic-delete]",safeDeletePanel);
    if(close)close.addEventListener("click",()=>{safeDeletePanel.classList.add("hidden");safeDeletePanel.innerHTML="";});

    const cleanupChecks=qa("[data-linked-cleanup-category]",safeDeletePanel);
    const cleanupInput=q("[data-linked-cleanup-confirm]",safeDeletePanel);
    const cleanupRun=q("[data-run-linked-cleanup]",safeDeletePanel);
    if(cleanupRun&&cleanupInput&&kind==="year"){
      const cleanupPhrase="ลบข้อมูลเชื่อมโยงปี "+p.year_be;
      const syncCleanup=()=>{
        const selected=cleanupChecks.some(x=>x.checked);
        cleanupRun.disabled=!(selected&&cleanupInput.value.trim()===cleanupPhrase);
      };
      cleanupChecks.forEach(x=>x.addEventListener("change",syncCleanup));
      cleanupInput.addEventListener("input",syncCleanup);
      cleanupRun.addEventListener("click",async()=>{
        if(cleanupRun.disabled)return;
        const categories=cleanupChecks.filter(x=>x.checked).map(x=>x.value);
        setBusy(cleanupRun,true,"กำลังลบข้อมูลเชื่อมโยง...");
        try{
          const res=await supabase.rpc("lao_clear_academic_year_linked_settings_safe",{
            p_school_id:school.id,
            p_academic_year_id:id,
            p_categories:categories,
            p_confirmation:cleanupInput.value.trim()
          });
          if(res.error)throw res.error;
          const out=res.data||{};
          const next=out.preview||{};
          safeDeletePanel.innerHTML=academicDeletePreviewHtml(next,"year");
          bindAcademicDeletePanel(next,"year",id);
          toast("ลบข้อมูลเชื่อมโยงที่เลือกแล้ว ระบบตรวจสอบสถานะใหม่เรียบร้อย","success");
        }catch(err){
          toast(err.message||"ลบข้อมูลเชื่อมโยงไม่สำเร็จ","error");
          setBusy(cleanupRun,false);
        }
      });
      syncCleanup();
    }

    if(!p.can_delete)return;
    const ack=q("[data-academic-delete-ack]",safeDeletePanel);
    const input=q("[data-academic-delete-confirm]",safeDeletePanel);
    const run=q("[data-run-academic-delete]",safeDeletePanel);
    const phrase=String(p.confirmation_text||"");
    const sync=()=>{if(run)run.disabled=!(ack&&ack.checked&&input&&input.value.trim()===phrase);};
    if(ack)ack.addEventListener("change",sync);
    if(input)input.addEventListener("input",sync);
    if(run)run.addEventListener("click",async()=>{
      if(run.disabled)return;
      setBusy(run,true,"กำลังลบ...");
      try{
        const rpc=kind==="year"?"lao_delete_academic_year_safe":"lao_delete_term_safe";
        const params=kind==="year"
          ?{p_school_id:school.id,p_academic_year_id:id,p_confirmation:input.value.trim()}
          :{p_school_id:school.id,p_term_id:id,p_confirmation:input.value.trim()};
        const res=await supabase.rpc(rpc,params);
        if(res.error)throw res.error;
        state.academicData=null;
        state.academicYearId=null;
        state.academicTermId=null;
        state.teachingWorkloadData=null;
        state.subjectWorkspaceData=null;
        state.curriculumReadiness=null;
        toast(kind==="year"?"ลบปีการศึกษาแล้ว":"ลบภาคเรียนแล้ว","success");
        renderRoute();
      }catch(err){
        toast(err.message||"ลบข้อมูลไม่สำเร็จ","error");
        setBusy(run,false);
      }
    });
  };
  const openAcademicDeletePreview=async(kind,id,button)=>{
    if(!safeDeletePanel||!school||!id)return;
    safeDeletePanel.classList.remove("hidden");
    safeDeletePanel.innerHTML='<div class="academic-delete-loading"><span class="spinner"></span>กำลังตรวจสอบข้อมูลเชื่อมโยง...</div>';
    safeDeletePanel.scrollIntoView({behavior:"smooth",block:"center"});
    setBusy(button,true,"กำลังตรวจ...");
    try{
      const rpc=kind==="year"?"lao_academic_year_delete_preview":"lao_term_delete_preview";
      const params=kind==="year"
        ?{p_school_id:school.id,p_academic_year_id:id}
        :{p_school_id:school.id,p_term_id:id};
      const res=await supabase.rpc(rpc,params);
      if(res.error)throw res.error;
      const p=res.data||{};
      safeDeletePanel.innerHTML=academicDeletePreviewHtml(p,kind);
      bindAcademicDeletePanel(p,kind,id);
    }catch(err){
      safeDeletePanel.innerHTML='<div class="notice danger"><strong>ตรวจสอบการลบไม่ได้</strong><br>'+esc(err.message||"เกิดข้อผิดพลาด")+'</div><div class="academic-delete-actions"><button type="button" class="secondary-btn" data-close-academic-delete>ปิด</button></div>';
      const close=q("[data-close-academic-delete]",safeDeletePanel);
      if(close)close.addEventListener("click",()=>{safeDeletePanel.classList.add("hidden");safeDeletePanel.innerHTML="";});
      toast(err.message||"ตรวจสอบการลบไม่สำเร็จ","error");
    }finally{
      setBusy(button,false);
    }
  };
  qa("[data-safe-delete-year]").forEach(btn=>btn.addEventListener("click",()=>openAcademicDeletePreview("year",btn.dataset.safeDeleteYear,btn)));
  qa("[data-safe-delete-term]").forEach(btn=>btn.addEventListener("click",()=>openAcademicDeletePreview("term",btn.dataset.safeDeleteTerm,btn)));

  const programForm=q("#academic-program-form");
  const programPanel=q("[data-program-form-panel]");
  const resetProgram=()=>academicResetForm(programForm,"[data-program-form-title]","เพิ่มโปรแกรมของโรงเรียน");
  const showProgramForm=()=>{
    if(programPanel)programPanel.classList.remove("hidden");
    academicScrollToForm(programForm);
  };
  qa("[data-new-program-form]").forEach(btn=>btn.addEventListener("click",()=>{
    resetProgram();
    showProgramForm();
  }));

  qa("[data-year-program-toggle]").forEach(toggle=>toggle.addEventListener("change",async()=>{
    const programId=toggle.dataset.yearProgramToggle;
    const enabled=toggle.checked;
    toggle.disabled=true;
    const res=await supabase.rpc("lao_set_academic_year_program",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:programId,
      p_enabled:enabled
    });
    if(res.error){
      toggle.checked=!enabled;
      toggle.disabled=false;
      toast(res.error.message,"error");
      return;
    }
    state.academicData=null;
    state.academicTimeline=null;
    state.classProgramEditMode=false;
    state.subjectProgramId="";
    toast(enabled?"เลือกโปรแกรมใช้ในปีนี้แล้ว":"ยกเลิกโปรแกรมจากปีนี้แล้ว","success");
    renderRoute();
  }));

  qa("[data-confirm-year-programs]").forEach(btn=>btn.addEventListener("click",async()=>{
    const yearId=data.selected_year_id||state.academicYearId;
    if(!yearId)return;
    setBusy(btn,true,"กำลังยืนยัน...");
    const res=await supabase.rpc("lao_confirm_academic_year_programs",{
      p_school_id:school.id,
      p_academic_year_id:yearId
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    state.academicData=null;
    state.academicTimeline=null;
    toast("ยืนยันโปรแกรมที่ใช้ในปีนี้แล้ว","success");
    renderRoute();
  }));

  qa("[data-reset-program-form]").forEach(btn=>btn.addEventListener("click",()=>{resetProgram();showProgramForm();}));
  if(programForm)programForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(programForm),btn=programForm.querySelector('button[type="submit"]');
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_save_academic_program",{
      p_school_id:school.id,
      p_program_id:null,
      p_code:String(fd.get("code")||"").trim()||null,
      p_name_th:String(fd.get("name_th")||"").trim(),
      p_name_en:String(fd.get("name_en")||"").trim()||null,
      p_description:null,
      p_is_active:true,
      p_sort_order:0
    });
    if(res.error){
      setBusy(btn,false);
      toast(res.error.message,"error");
      return;
    }
    const programId=res.data&&res.data.id;
    if(programId&&data.selected_year_id){
      const selectRes=await supabase.rpc("lao_set_academic_year_program",{
        p_school_id:school.id,
        p_academic_year_id:data.selected_year_id,
        p_program_id:programId,
        p_enabled:true
      });
      if(selectRes.error){
        setBusy(btn,false);
        toast("สร้างโปรแกรมแล้ว แต่เลือกใช้ปีนี้ไม่สำเร็จ: "+selectRes.error.message,"error");
        state.academicData=null;
        renderRoute();
        return;
      }
    }
    setBusy(btn,false);
    state.academicData=null;
    state.academicTimeline=null;
    toast("สร้างโปรแกรมของโรงเรียนและเลือกใช้ในปีนี้แล้ว","success");
    renderRoute();
  });

  qa("[data-class-stage-tab]").forEach(btn=>btn.addEventListener("click",()=>{
    state.classStageFilter=btn.dataset.classStageTab||"";
    renderRoute();
  }));

  const classProgramSwitch=q("[data-class-program-edit-switch]");
  const classProgramWarning=q("[data-class-program-edit-warning]");
  const classProgramLabel=q("[data-class-program-edit-label]");
  const classProgramSelects=qa("[data-class-program-select]");
  const setClassProgramEditMode=enabled=>{
    classProgramSelects.forEach(sel=>{sel.disabled=!enabled;});
    if(classProgramWarning)classProgramWarning.classList.toggle("hidden",!enabled);
    if(classProgramLabel)classProgramLabel.textContent=enabled?"เปิด":"ปิด";
    q(".academic-page")?.classList.toggle("class-program-editing",enabled);
  };
  if(classProgramSwitch){
    classProgramSwitch.checked=Boolean(state.classProgramEditMode);
    setClassProgramEditMode(Boolean(state.classProgramEditMode));
    classProgramSwitch.addEventListener("change",()=>{
      state.classProgramEditMode=classProgramSwitch.checked;
      setClassProgramEditMode(state.classProgramEditMode);
    });
  }
  classProgramSelects.forEach(sel=>sel.addEventListener("change",async()=>{
    if(!classProgramSwitch||!classProgramSwitch.checked){
      sel.value=sel.dataset.lastValue||sel.value;
      return;
    }
    const classId=sel.dataset.classProgramSelect;
    const c=(data.classes||[]).find(x=>x.id===classId&&x.source_type==="lec");
    if(!c)return;
    const oldValue=c.program_id||"";
    const newValue=String(sel.value||"");
    if(newValue===oldValue)return;
    sel.disabled=true;
    const status=q('[data-class-save-status="'+CSS.escape(classId)+'"]');
    if(status){status.textContent="กำลังบันทึก...";status.className="saving";}
    const res=await supabase.rpc("lao_assign_class_program",{
      p_school_id:school.id,
      p_class_section_id:classId,
      p_program_id:newValue||null
    });
    if(res.error){
      sel.value=oldValue;
      sel.disabled=false;
      if(status){status.textContent="บันทึกไม่สำเร็จ";status.className="error";}
      toast(res.error.message,"error");
      return;
    }
    const program=(data.year_programs||[]).find(p=>p.id===newValue);
    c.program_id=newValue||null;
    c.program_name=program?program.name_th:null;
    if(status){status.textContent="บันทึกแล้ว"+(program?" · "+program.name_th:" · ห้องปกติ");status.className="saved";}
    toast("บันทึกแล้ว · "+shortGrade(c.grade_label)+"/"+c.section_label+" → "+(program?program.name_th:"ห้องปกติ"),"success");
    setTimeout(()=>renderRoute(),450);
  }));

  const loadSubjectWorkspaceFast=async(gradeCode,programId,force=false)=>{
    if(!gradeCode){state.subjectWorkspaceData=null;return null;}
    const res=await fetchSubjectWorkspaceCached(data,gradeCode,programId,force);
    state.subjectWorkspaceData=res.error?null:(res.data||null);
    return state.subjectWorkspaceData;
  };
  const targetGradeCodesForProgram=programId=>{
    const allowed=new Set(academicCurriculumGradeCodes(data));
    return Array.from(new Set(
      (data.classes||[])
        .filter(x=>x.source_type==="lec"&&x.is_active!==false&&(programId?x.program_id===programId:!x.program_id))
        .map(x=>x.grade_code||academicGradeCode(x.grade_label))
        .filter(code=>allowed.has(code))
    )).sort((a,b)=>academicGradeOrder(academicGradeLabelFromCode(a))-academicGradeOrder(academicGradeLabelFromCode(b)));
  };

  const preloadCurriculumOverviewWorkspaces=async()=>{
    const activeClasses=(data.classes||[]).filter(x=>x.source_type==="lec"&&x.is_active!==false);
    const activePrograms=(data.year_programs||[]).filter(p=>p.is_active&&activeClasses.some(c=>c.program_id===p.id));
    const programIds=["",...activePrograms.map(p=>p.id)];
    const tasks=[];
    programIds.forEach(programId=>{
      targetGradeCodesForProgram(programId).forEach(code=>{
        tasks.push(fetchSubjectWorkspaceCached(data,code,programId||null,false));
      });
    });
    await Promise.all(tasks);
  };

  const subjectBoardYear=academicSelectedYear(data);
  const boardContextKey=String(subjectBoardYear&&subjectBoardYear.id||"")+":"+(state.subjectProgramId||"");
  qa("[data-subject-board-toggle]").forEach(btn=>btn.addEventListener("click",()=>{
    state.subjectBoardExpanded=!state.subjectBoardExpanded;
    renderAcademicSubjectsCached(true);
  }));
  qa("[data-subject-board-retry]").forEach(btn=>btn.addEventListener("click",()=>{
    state.subjectBoardLoadFailedKey="";
    renderAcademicSubjectsCached(true);
  }));
  qa("[data-subject-board-filter]").forEach(input=>input.addEventListener("input",()=>{
    const search=String(input.value||"").trim().toLocaleLowerCase("th");
    qa(".curriculum-live-board .curriculum-matrix-item").forEach(row=>{
      const left=row.querySelector("th");
      const name=String((left?.querySelector("input")?.value||left?.textContent||"")+" "+(row.dataset.matrixSearch||"")).toLocaleLowerCase("th");
      const selectedCodes=Array.from(row.querySelectorAll(".curriculum-matrix-code"))
        .map(select=>select.options[select.selectedIndex]?.textContent||"").join(" ").toLocaleLowerCase("th");
      row.classList.toggle("hidden",Boolean(search)&&!name.includes(search)&&!selectedCodes.includes(search));
    });
  }));
  qa("[data-subject-board-edit-toggle]").forEach(input=>input.addEventListener("change",()=>{
    if(!data.can_manage_subjects){input.checked=false;return;}
    state.subjectEditMode=input.checked;
    if(!state.subjectEditMode)state.subjectParallelSelectionMode=false;
    renderAcademicSubjectsCached(true);
  }));

  const matrixCanEdit=()=>Boolean(data.can_manage_subjects&&state.subjectEditMode&&school&&data.selected_year_id);
  const matrixRowContext=()=>({
    school_id:school.id,
    academic_year_id:data.selected_year_id,
    program_id:state.subjectProgramId||null
  });
  qa("[data-subject-matrix-add]").forEach(button=>button.addEventListener("click",()=>{
    if(!matrixCanEdit()){toast("กรุณาเปิดแก้ไขก่อน","error");return;}
    const category=button.dataset.subjectMatrixAdd||"";
    const row=q('[data-matrix-create-row="'+category+'"]');
    if(!row)return;
    row.classList.toggle("hidden");
    if(!row.classList.contains("hidden"))row.querySelector('input[name="name_th"]')?.focus();
  }));
  qa("[data-subject-matrix-cancel]").forEach(button=>button.addEventListener("click",()=>{
    const row=q('[data-matrix-create-row="'+button.dataset.subjectMatrixCancel+'"]');
    row?.classList.add("hidden");
  }));
  qa("[data-subject-matrix-create]").forEach(form=>form.addEventListener("submit",async event=>{
    event.preventDefault();
    if(!matrixCanEdit())return;
    const name=String(form.elements.namedItem("name_th")?.value||"").trim().replace(/\s+/g," ");
    const type=form.dataset.subjectMatrixCreate||"";
    if(!name||!["basic","additional","activity","other"].includes(type))return;
    const duplicate=(state.curriculumMatrixRows||[]).some(r=>(r.program_id||"")===(state.subjectProgramId||"")&&
      r.subject_type===type&&r.name_th.trim().toLocaleLowerCase("th")===name.toLocaleLowerCase("th")&&r.row_kind==="custom");
    if(duplicate){toast("มีชื่อรายการนี้ในตารางแล้ว","error");return;}
    const submit=form.querySelector('button[type="submit"]');
    setBusy(submit,true,"กำลังเพิ่ม...");
    const res=await supabase.from("lao_curriculum_matrix_rows").insert({
      ...matrixRowContext(),subject_type:type,name_th:name,row_kind:"custom",sort_order:1000
    });
    setBusy(submit,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("เพิ่มแถว "+name+" แล้ว · เลือกรหัสวิชาได้ในแต่ละระดับชั้น","success");
    refreshSubjects(true);
  }));
  qa("[data-subject-matrix-rename]").forEach(input=>input.addEventListener("change",async()=>{
    if(!matrixCanEdit())return;
    const rowId=input.dataset.subjectMatrixRename||"";
    const original=(state.curriculumMatrixRows||[]).find(r=>r.id===rowId&&r.row_kind==="custom");
    if(!original)return;
    const name=String(input.value||"").trim().replace(/\s+/g," ");
    if(!name){input.value=original.name_th;toast("ชื่อรายการต้องไม่ว่าง","error");return;}
    if(name===original.name_th)return;
    input.disabled=true;
    const res=await supabase.from("lao_curriculum_matrix_rows").update({name_th:name,updated_at:new Date().toISOString()}).eq("id",rowId);
    input.disabled=false;
    if(res.error){input.value=original.name_th;toast(res.error.message,"error");return;}
    toast("เปลี่ยนชื่อแถวแล้ว โดยไม่แก้ชื่อวิชาในคลังโรงเรียน","success");
    refreshSubjects(true);
  }));
  qa("[data-subject-matrix-delete]").forEach(button=>button.addEventListener("click",async()=>{
    if(!matrixCanEdit())return;
    const rowId=button.dataset.subjectMatrixDelete||"";
    const name=button.dataset.matrixDeleteName||"";
    const type=button.dataset.matrixDeleteType||"";
    const kind=button.dataset.matrixDeleteKind||"";
    if(kind==="custom"){
      if(!confirm('ลบแถว “'+name+'” ออกจากตาราง?\n\nจะไม่ลบรายวิชาที่จัดไว้ในแต่ละชั้น และรายวิชาที่มีอยู่จะกลับไปแสดงตามชื่อเดิม'))return;
      setBusy(button,true,"กำลังลบ...");
      const res=await supabase.from("lao_curriculum_matrix_rows").delete().eq("id",rowId);
      setBusy(button,false);
      if(res.error){toast(res.error.message,"error");return;}
      toast("ลบแถวแล้ว · ข้อมูลรายวิชายังคงอยู่","success");
    }else{
      if(!confirm('ซ่อนชื่อรายการ “'+name+'” จากตารางนี้?\n\nรายวิชาและชั่วโมงในทุกชั้นจะไม่ถูกลบ และสามารถกู้คืนชื่อรายการที่ซ่อนได้'))return;
      setBusy(button,true,"กำลังซ่อน...");
      const res=await supabase.from("lao_curriculum_matrix_rows").insert({
        ...matrixRowContext(),subject_type:type,name_th:name,row_kind:"hidden",sort_order:1000
      });
      setBusy(button,false);
      if(res.error){toast(res.error.message,"error");return;}
      toast("ซ่อนชื่อรายการแล้ว · ยังนับชั่วโมงตามเดิม","success");
    }
    refreshSubjects(true);
  }));
  qa("[data-subject-matrix-restore]").forEach(button=>button.addEventListener("click",async()=>{
    if(!matrixCanEdit())return;
    const rowId=button.dataset.subjectMatrixRestore||"";
    setBusy(button,true,"กำลังกู้คืน...");
    const res=await supabase.from("lao_curriculum_matrix_rows").delete().eq("id",rowId).eq("row_kind","hidden");
    setBusy(button,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("แสดงชื่อรายการที่ซ่อนกลับมาแล้ว","success");
    refreshSubjects(true);
  }));
  qa("[data-subject-matrix-code]").forEach(select=>select.addEventListener("change",async()=>{
    if(!matrixCanEdit()){toast("กรุณาเปิดแก้ไขก่อน","error");return;}
    const subjectId=select.value||"";
    const grade=select.dataset.subjectMatrixCode||"";
    const rowId=select.dataset.matrixRowId||null;
    const previous=select.dataset.matrixPrevCourse||null;
    if(!subjectId){
      select.value=(data.courses||[]).find(c=>c.id===previous)?.subject_id||"";
      return;
    }
    const rowType=select.dataset.matrixRowType||"";
    const subject=(data.subjects||[]).find(x=>x.id===subjectId&&x.is_active!==false);
    if(!subject||subject.subject_type!==rowType){toast("รหัสวิชาไม่อยู่ในหมวดที่เลือก","error");select.value="";return;}
    const existing=(data.courses||[]).find(x=>x.id===previous);
    if(existing&&existing.subject_id===subjectId)return;
    if(previous&&!confirm('เปลี่ยนรหัสรายวิชาใน '+shortGrade(academicGradeLabelFromCode(grade))+' จาก '+
      (existing?.subject_code||"รายการเดิม")+' เป็น '+(subject.subject_code||"ไม่ระบุรหัส")+'?\n\n'+
      'หากรายวิชาเดิมมีภาระงานสอนผูกอยู่ ระบบจะไม่อนุญาตให้เปลี่ยนรหัส')){select.value=existing?.subject_id||"";return;}
    select.disabled=true;
    const res=await supabase.rpc("lao_curriculum_matrix_assign_code",{
      p_school_id:school.id,p_academic_year_id:data.selected_year_id,
      p_program_id:state.subjectProgramId||null,p_grade_code:grade,
      p_subject_id:subjectId,p_replace_course_id:previous,p_row_id:rowId
    });
    select.disabled=false;
    if(res.error){
      select.value=existing?.subject_id||"";
      toast(res.error.message,"error");
      return;
    }
    toast((previous?"เปลี่ยน":"เพิ่ม")+"รหัส "+(subject.subject_code||"ไม่ระบุรหัส")+
      " ของ "+shortGrade(academicGradeLabelFromCode(grade))+" แล้ว","success");
    refreshSubjects(true);
  }));

  qa("[data-subject-board-add-code]").forEach(select=>select.addEventListener("change",async()=>{
    const grade=select.dataset.subjectBoardAddCode||"";
    const subjectId=select.value||"";
    if(!subjectId)return;
    if(!data.can_manage_subjects||!state.subjectEditMode){
      toast("กรุณาเปิดสวิตช์แก้ไขก่อน","error");select.value="";return;
    }
    const subject=(data.subjects||[]).find(x=>x.id===subjectId&&x.is_active!==false);
    if(!subject||!grade){toast("ไม่พบรายวิชาที่เลือกในคลังของโรงเรียน","error");select.value="";return;}
    select.disabled=true;
    const res=await supabase.rpc("lao_add_curriculum_library_item",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:state.subjectProgramId||null,
      p_grade_code:grade,
      p_source_kind:"school",
      p_source_id:subject.id
    });
    select.disabled=false;
    if(res.error){toast(res.error.message,"error");select.value="";return;}
    toast("เพิ่มรายวิชา "+(subject.subject_code||"ไม่มีรหัส")+" · "+subject.name_th+" ใน "+shortGrade(academicGradeLabelFromCode(grade))+" แล้ว","success");
    // Existing courses are intentionally not replaced or deleted when choosing another code.
    refreshSubjects(true);
  }));

  qa("[data-subject-board-override]").forEach(button=>button.addEventListener("click",async()=>{
    if(!data.can_manage_subjects||!state.subjectEditMode)return;
    const sourceId=button.dataset.subjectBoardOverride||"";
    const grade=button.dataset.boardOverrideGrade||"";
    const program=(data.year_programs||[]).find(p=>p.id===state.subjectProgramId)||null;
    const source=(data.courses||[]).find(c=>c.id===sourceId);
    if(!program||!source||source.program_id||source.grade_code!==grade){toast("ไม่พบรายวิชาอ้างอิงของโปรแกรมนี้","error");return;}
    setBusy(button,true,"กำลังแยกเวลา...");
    const res=await supabase.rpc("lao_create_program_course_override",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:program.id,
      p_grade_code:grade,
      p_source_course_id:sourceId
    });
    setBusy(button,false);
    if(res.error){toast(res.error.message,"error");return;}
    const linkedRow=button.dataset.matrixOverrideRow||"";
    const newCourseId=res.data&&res.data.course_id||"";
    if(linkedRow&&newCourseId){
      const linked=await supabase.rpc("lao_curriculum_matrix_link_cell",{
        p_school_id:school.id,p_row_id:linkedRow,p_grade_code:grade,p_course_id:newCourseId
      });
      if(linked.error)toast("สร้างเวลาเฉพาะโปรแกรมสำเร็จ แต่ผูกกับชื่อแถวไม่สำเร็จ: "+linked.error.message,"error");
    }
    state.academicPresetGrade=grade;
    state.academicFilters={grade_label:academicGradeLabelFromCode(grade),program_id:program.id};
    toast("แยกเวลาเฉพาะ "+(program.code||program.name_th)+" แล้ว · แก้ชั่วโมงจากช่องตารางได้โดยไม่กระทบห้องปกติ","success");
    refreshSubjects(true);
  }));

  qa("[data-subject-board-move]").forEach(button=>button.addEventListener("click",async()=>{
    const courseId=button.dataset.subjectBoardMove||"";
    const direction=button.dataset.boardMoveDirection||"";
    const grade=button.dataset.boardMoveGrade||"";
    const course=(data.courses||[]).find(c=>c.id===courseId);
    if(!data.can_manage_subjects||!state.subjectEditMode||!course||!["up","down"].includes(direction))return;
    if((course.program_id||"")!==(state.subjectProgramId||"")||course.grade_code!==grade){
      toast("ไม่สามารถจัดลำดับรายวิชานอกระดับชั้นหรือโปรแกรมนี้","error");return;
    }
    setBusy(button,true,"กำลังย้าย...");
    const res=await supabase.rpc("lao_reorder_curriculum_course_within_type",{
      p_school_id:school.id,p_course_id:courseId,p_direction:direction
    });
    setBusy(button,false);
    if(res.error){toast(res.error.message,"error");return;}
    if(res.data?.moved===false){toast("อยู่สุดลำดับในหมวดนี้แล้ว","info");return;}
    state.academicPresetGrade=grade;
    state.academicFilters={grade_label:academicGradeLabelFromCode(grade),program_id:state.subjectProgramId||""};
    toast("บันทึกลำดับรายวิชาแล้ว","success");
    refreshSubjects(true);
  }));
  qa("[data-subject-board-hours-form]").forEach(form=>form.addEventListener("submit",async event=>{
    event.preventDefault();
    if(!data.can_manage_subjects||!state.subjectEditMode){toast("กรุณาเปิดโหมดแก้ไขก่อน","error");return;}
    const courseId=form.dataset.subjectBoardHoursForm||"";
    const grade=form.dataset.boardHoursGrade||"";
    const course=(data.courses||[]).find(c=>c.id===courseId);
    const input=form.elements.namedItem("annual_hours");
    if(!course||!input||!input.checkValidity())return;
    if((course.program_id||"")!==(state.subjectProgramId||"")||course.grade_code!==grade){
      toast("โปรแกรมหรือระดับชั้นไม่ตรงกับรายการ","error");return;
    }
    const hours=Number(input.value);
    if(!Number.isFinite(hours)||hours<0||hours>4000){toast("กรุณาระบุชั่วโมงที่ถูกต้อง","error");return;}
    if(Math.abs(Number(course.annual_hours||0)-hours)<.0001){toast("ชั่วโมงเรียนยังไม่เปลี่ยน","info");return;}
    const button=form.querySelector('button[type="submit"]');
    setBusy(button,true,"บันทึก...");
    const res=await supabase.rpc("lao_update_course_time_override",{
      p_school_id:school.id,p_course_id:courseId,p_annual_hours:hours,
      p_term_hours:null,p_weekly_periods:null,
      p_credits:course.credits==null?null:Number(course.credits),
      p_note:String(course.time_override_note||"").trim()||"กำหนดเวลาจากตารางโครงสร้างหลักสูตร"
    });
    setBusy(button,false);
    if(res.error){toast(res.error.message,"error");return;}
    state.academicPresetGrade=grade;
    state.academicFilters={grade_label:academicGradeLabelFromCode(grade),program_id:state.subjectProgramId||""};
    toast("บันทึก "+hours.toLocaleString("th-TH")+" ชั่วโมง/ปีแล้ว · ระบบคำนวณคาบเรียนตามกรอบเวลาให้","success");
    refreshSubjects(true);
  }));

  const navigateBoardGrade=async(code,courseId="",action="",searchName="",subjectId="",trigger=null)=>{
    if(!code)return;
    const programId=state.subjectProgramId||"";
    const requestId=++state.subjectContextLoadId;
    if(code!==state.academicPresetGrade){
      state.academicPresetGrade=code;
      state.academicFilters={grade_label:academicGradeLabelFromCode(code),program_id:programId};
      state.subjectWorkspaceData=null;
      state.subjectParallelSelectionMode=false;
      if(trigger&&trigger.tagName==="BUTTON")setBusy(trigger,true,"กำลังเปิด...");
      await loadSubjectWorkspaceFast(code,programId||null);
      if(requestId!==state.subjectContextLoadId)return;
    }
    state.subjectWorkspaceView="selected";
    const targetCourse=(data.courses||[]).find(c=>c.id===courseId);
    state.subjectPendingTimeOpenId=action===""&&data.can_manage_subjects&&state.subjectEditMode&&targetCourse&&
      (targetCourse.program_id||"")===(programId||"")?courseId:null;
    await renderAcademicSubjectsCached();
    window.requestAnimationFrame(()=>{
      if(action==="find"){
        const finderButton=q("[data-open-subject-finder]");
        if(finderButton&&!finderButton.disabled){
          finderButton.click();
          const searchInput=q('#subject-finder-form input[name="query"]');
          if(searchInput&&searchName){searchInput.value=searchName;const form=q("#subject-finder-form");if(form&&form.requestSubmit)form.requestSubmit();}
        }else toast("กรุณาเปิดสวิตช์แก้ไขก่อน","error");
        return;
      }
      if(action==="code"&&subjectId){
        const editButton=Array.from(qa("[data-edit-school-library-subject]")).find(x=>x.dataset.editSchoolLibrarySubject===subjectId);
        if(editButton){editButton.click();return;}
        toast("รายวิชานี้แก้รหัสจากช่องตารางไม่ได้ กรุณาตรวจสิทธิ์หรือแหล่งที่มาของรายวิชา","error");
      }
      const card=courseId?q('[data-subject-course-card="'+courseId+'"]'):null;
      const destination=card||q("#subject-grade-editor-anchor");
      if(destination)destination.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
    });
  };
  qa("[data-subject-board-grade]").forEach(btn=>btn.addEventListener("click",()=>navigateBoardGrade(
    btn.dataset.subjectBoardGrade||"",btn.dataset.subjectBoardCourse||"","","","",btn
  )));
  qa("[data-subject-board-find-grade]").forEach(btn=>btn.addEventListener("click",()=>navigateBoardGrade(
    btn.dataset.subjectBoardFindGrade||"","","find",btn.dataset.subjectBoardFindName||"","",btn
  )));
  qa("[data-subject-board-edit-code]").forEach(btn=>btn.addEventListener("click",()=>{
    if(!data.can_manage_subjects||!state.subjectEditMode){toast("กรุณาเปิดสวิตช์แก้ไขก่อน","error");return;}
    navigateBoardGrade(btn.dataset.subjectBoardEditGrade||"",btn.dataset.subjectBoardEditCourse||"",
      "code","",btn.dataset.subjectBoardEditCode||"",btn);
  }));
  if(academicMode==="subjects"&&state.subjectMainView==="manage"&&state.subjectBoardExpanded){
    const missing=targetGradeCodesForProgram(state.subjectProgramId||"")
      .filter(code=>!state.subjectWorkspaceCache.has(academicSubjectContextCacheKey(data,state.subjectProgramId||null,code)));
    if(missing.length&&state.subjectBoardLoadingKey!==boardContextKey&&state.subjectBoardLoadFailedKey!==boardContextKey){
      state.subjectBoardLoadingKey=boardContextKey;
      Promise.all(missing.map(code=>fetchSubjectWorkspaceCached(data,code,state.subjectProgramId||null,false)))
        .then(results=>{
          if(results.some(x=>x.error))state.subjectBoardLoadFailedKey=boardContextKey;
          if(state.academicData===data&&state.subjectMainView==="manage"&&state.subjectBoardExpanded&&
             boardContextKey===String(subjectBoardYear&&subjectBoardYear.id||"")+":"+(state.subjectProgramId||""))renderAcademicSubjectsCached(true);
        })
        .catch(()=>{state.subjectBoardLoadFailedKey=boardContextKey;})
        .finally(()=>{if(state.subjectBoardLoadingKey===boardContextKey)state.subjectBoardLoadingKey="";});
    }
  }

  qa("[data-subject-main-view]").forEach(btn=>btn.addEventListener("click",async()=>{
    const next=btn.dataset.subjectMainView||"manage";
    if(next===state.subjectMainView)return;
    state.subjectParallelSelectionMode=false;
    if(next==="overview"){
      setBusy(btn,true,"กำลังโหลด...");
      try{await preloadCurriculumOverviewWorkspaces();}
      finally{setBusy(btn,false);}
    }
    state.subjectMainView=next;
    renderAcademicSubjectsCached(true);
  }));
  const printCurriculumStage=(node,stageLabel)=>{
    if(!node)return;
    const popup=window.open("","_blank","width=1180,height=840");
    if(!popup){toast("เบราว์เซอร์บล็อกหน้าต่าง PDF กรุณาอนุญาตป๊อปอัปแล้วลองใหม่","error");return;}
    const clone=node.cloneNode(true);
    qa("button",clone).forEach(x=>x.remove());
    const schoolName=String(school&&school.name_th||"สถานศึกษา");
    const currentAcademicYear=academicSelectedYear(data);
    const yearText=currentAcademicYear?String(currentAcademicYear.year_be):"";
    const label=String(stageLabel||node.dataset.curriculumStageLabel||"ระดับการศึกษา");
    const printTitle="โครงสร้างเวลาเรียน"+label;
    const fileTitle=("โครงสร้างเวลาเรียน_"+label.replace(/^ระดับ/,"")+(yearText?"_ปี"+yearText:"")+"_"+schoolName).replace(/[\\/:*?"<>|]+/g,"_");
    const printCss='body{font-family:Tahoma,Arial,sans-serif;color:#1d2939;margin:0;font-size:10.5px}h1,h2,h3,h4,p{margin:0}.print-head{text-align:center;margin-bottom:12px}.print-head h1{font-size:18px}.print-head p{margin-top:4px;color:#475467;font-size:11px}.curriculum-overview-stage{padding:0}.curriculum-overview-stage-head{display:none}.curriculum-overview-program{margin:0 0 14px;break-inside:avoid-page}.curriculum-overview-program-head{margin:0 0 6px;padding:7px 9px;border:1px solid #475467;border-bottom:0;background:#f8fafc}.curriculum-overview-program-head strong{font-size:12px}.curriculum-overview-program-head small{display:block;margin-top:2px;color:#475467}.curriculum-matrix-scroll{overflow:visible}.curriculum-matrix{width:100%;border-collapse:collapse;table-layout:fixed}.curriculum-matrix th,.curriculum-matrix td{border:1px solid #475467;padding:5px 6px;vertical-align:middle;text-align:center}.curriculum-matrix thead th{background:#f2f4f7;font-weight:800}.curriculum-matrix thead th:first-child,.curriculum-matrix tbody th{text-align:left}.curriculum-matrix thead th:first-child{width:30%}.curriculum-matrix th strong,.curriculum-matrix td strong{display:block}.curriculum-matrix th small,.curriculum-matrix td small{display:block;margin-top:1px;color:#475467;font-size:8.5px;font-weight:400}.curriculum-matrix-group th{background:#fce7df;font-weight:800}.curriculum-matrix-group.is-additional th{background:#eeecff;color:#5925dc}.curriculum-matrix-group.is-activity th{background:#fef0c7;color:#93370d}.curriculum-matrix-group.is-other th{background:#f2f4f7;color:#475467}.curriculum-matrix-subtotal th,.curriculum-matrix-subtotal td{background:#fff4e5;font-weight:800}.curriculum-matrix-subtotal.is-additional th,.curriculum-matrix-subtotal.is-additional td{background:#f4f3ff}.curriculum-matrix-subtotal.is-activity th,.curriculum-matrix-subtotal.is-activity td{background:#fffaeb}.curriculum-matrix-subtotal.is-other th,.curriculum-matrix-subtotal.is-other td{background:#f8fafc}.curriculum-matrix-total th,.curriculum-matrix-total td{background:#fde2e2;font-weight:800}.curriculum-matrix-frame th,.curriculum-matrix-frame td{background:#eff8ff;font-weight:800}.curriculum-matrix-status th,.curriculum-matrix-status td{background:#f8fafc}.curriculum-overview-status{display:inline-block;font-weight:800}.curriculum-overview-status.success{color:#067647}.curriculum-overview-status.ready{color:#175cd3}.curriculum-overview-status.warning{color:#b54708}.curriculum-overview-status.neutral{color:#475467}@page{size:A4 landscape;margin:10mm}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}.curriculum-overview-program{break-inside:avoid-page}}';
    popup.document.open();
    popup.document.write('<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(fileTitle)+'</title><style>'+printCss+'</style></head><body><header class="print-head"><h1>'+esc(printTitle)+'</h1><p>'+esc(schoolName)+(yearText?' · ปีการศึกษา '+esc(yearText):'')+'</p></header>'+clone.outerHTML+'</body></html>');
    popup.document.close();
    popup.focus();
    window.setTimeout(()=>popup.print(),350);
  };
  qa("[data-print-curriculum-stage]").forEach(btn=>btn.addEventListener("click",e=>{
    e.stopPropagation();
    const node=btn.closest("[data-curriculum-stage-printable]");
    printCurriculumStage(node,btn.dataset.stageLabel||node?.dataset.curriculumStageLabel||"");
  }));

  qa("[data-subject-setup-tab]").forEach(btn=>btn.addEventListener("click",()=>{
    state.subjectSetupTab=btn.dataset.subjectSetupTab||"target";
    renderAcademicSubjectsCached(true);
  }));
  qa("[data-subject-context-grade]").forEach(btn=>btn.addEventListener("click",async()=>{
    const gradeCode=btn.dataset.subjectContextGrade||"";
    if(!gradeCode||gradeCode===state.academicPresetGrade)return;
    const requestId=++state.subjectContextLoadId;
    state.academicPresetGrade=gradeCode;
    state.academicFilters={
      grade_label:academicGradeLabelFromCode(gradeCode),
      program_id:state.subjectProgramId||""
    };
    state.subjectWorkspaceData=null;
    state.subjectEditMode=false;
    state.subjectParallelSelectionMode=false;
    setBusy(btn,true,"กำลังโหลด...");
    await loadSubjectWorkspaceFast(gradeCode,state.subjectProgramId||null);
    setBusy(btn,false);
    if(requestId!==state.subjectContextLoadId)return;
    renderAcademicSubjectsCached();
  }));
  qa("[data-subject-target]").forEach(btn=>btn.addEventListener("click",async()=>{
    const programId=btn.dataset.subjectTarget||"";
    if(programId===state.subjectProgramId)return;
    const requestId=++state.subjectContextLoadId;
    state.subjectProgramId=programId;
    const gradeCodes=targetGradeCodesForProgram(programId);
    state.academicPresetGrade=gradeCodes[0]||"";
    state.academicFilters={
      grade_label:academicGradeLabelFromCode(state.academicPresetGrade),
      program_id:programId
    };
    state.subjectWorkspaceData=null;
    state.academicPreset=null;
    state.subjectEditMode=false;
    state.subjectParallelSelectionMode=false;
    setBusy(btn,true,"กำลังโหลด...");
    const tasks=[loadAcademicCurriculumPreset(data,programId||null)];
    if(state.academicPresetGrade)tasks.push(loadSubjectWorkspaceFast(state.academicPresetGrade,programId||null));
    await Promise.all(tasks);
    setBusy(btn,false);
    if(requestId!==state.subjectContextLoadId)return;
    renderAcademicSubjectsCached();
  }));
  qa("[data-subject-catalog-scope]").forEach(btn=>btn.addEventListener("click",()=>{
    state.subjectCatalogScope=btn.dataset.subjectCatalogScope||"core";
    state.subjectSetupTab="type";
    state.subjectWorkspaceView="library";
    state.subjectParallelSelectionMode=false;
    renderAcademicSubjectsCached(true);
  }));
  qa("[data-subject-workspace-view]").forEach(btn=>btn.addEventListener("click",()=>{
    state.subjectWorkspaceView=btn.dataset.subjectWorkspaceView||"selected";
    state.subjectParallelSelectionMode=false;
    renderAcademicSubjectsCached(true);
  }));
  qa("[data-open-subject-library]").forEach(btn=>btn.addEventListener("click",()=>{
    state.subjectWorkspaceView="library";
    state.subjectParallelSelectionMode=false;
    renderAcademicSubjectsCached(true);
  }));
  const subjectFinder=q("#subject-finder-panel");
  const customSubjectForm=q("#subject-library-custom-form");
  const syncCustomSubjectSubtype=()=>{
    if(!customSubjectForm)return;
    const type=customSubjectForm.querySelector('select[name="subject_type"]')?.value||"additional";
    const select=customSubjectForm.querySelector("[data-custom-subject-subtype]");
    if(select){
      const current=select.value||"";
      select.innerHTML=academicSubjectSubtypeOptions(type,current);
      if(!Array.from(select.options).some(o=>o.value===current))select.value="";
    }
  };
  customSubjectForm?.querySelector('select[name="subject_type"]')?.addEventListener("change",syncCustomSubjectSubtype);
  syncCustomSubjectSubtype();
  const openSubjectFinder=()=>{
    if(!subjectFinder)return;
    subjectFinder.classList.remove("hidden");
    customSubjectForm?.classList.add("hidden");
    window.requestAnimationFrame(()=>{
      subjectFinder.scrollIntoView({behavior:"smooth",block:"center"});
      subjectFinder.querySelector('input[name="query"]')?.focus({preventScroll:true});
    });
  };
  qa("[data-open-subject-finder]").forEach(btn=>btn.addEventListener("click",openSubjectFinder));
  qa("[data-close-subject-finder]").forEach(btn=>btn.addEventListener("click",()=>subjectFinder?.classList.add("hidden")));
  qa("[data-show-create-subject]").forEach(btn=>btn.addEventListener("click",()=>{
    subjectFinder?.classList.add("hidden");
    customSubjectForm?.classList.remove("hidden");
    customSubjectForm?.querySelector('input[name="subject_name"]')?.focus();
  }));
  qa("[data-back-to-subject-search]").forEach(btn=>btn.addEventListener("click",openSubjectFinder));

  qa("[data-subject-completeness-grade]").forEach(btn=>btn.addEventListener("click",async()=>{
    const programId=btn.dataset.subjectCompletenessProgram||"";
    const gradeCode=btn.dataset.subjectCompletenessGrade||"";
    const programChanged=programId!==state.subjectProgramId;
    const requestId=++state.subjectContextLoadId;
    state.subjectProgramId=programId;
    state.academicPresetGrade=gradeCode;
    state.academicFilters={grade_label:academicGradeLabelFromCode(gradeCode),program_id:programId};
    state.subjectSetupTab="target";
    state.subjectWorkspaceView="selected";
    state.subjectParallelSelectionMode=false;
    state.subjectEditMode=false;
    if(programChanged)state.academicPreset=null;
    setBusy(btn,true,"กำลังโหลด...");
    const tasks=[];
    if(programChanged)tasks.push(loadAcademicCurriculumPreset(data,programId||null));
    if(gradeCode)tasks.push(loadSubjectWorkspaceFast(gradeCode,programId||null));
    await Promise.all(tasks);
    setBusy(btn,false);
    if(requestId!==state.subjectContextLoadId)return;
    renderAcademicSubjectsCached();
  }));
  qa("[data-open-required-library]").forEach(btn=>btn.addEventListener("click",()=>{
    state.subjectCatalogScope=btn.dataset.openRequiredLibrary||"core";
    state.subjectSetupTab="type";
    state.subjectWorkspaceView="library";
    state.subjectParallelSelectionMode=false;
    renderAcademicSubjectsCached(true);
  }));
  qa("[data-save-subject-replacement]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const key=btn.dataset.saveSubjectReplacement;
    const sel=q('[data-subject-replacement-select="'+CSS.escape(key)+'"]');
    const replacement=sel&&sel.value||"";
    if(!replacement){toast("กรุณาเลือกวิชาที่ใช้แทน","error");return;}
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_set_subject_requirement_decision",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:state.subjectProgramId||null,
      p_grade_code:state.academicPresetGrade||"",
      p_requirement_key:key,
      p_decision:"replaced",
      p_replacement_subject_id:replacement,
      p_note:null
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("บันทึกวิชาที่ใช้แทนแล้ว","success");
    refreshSubjects(true);
  }));
  qa("[data-mark-subject-not-used]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const note=prompt("ระบุเหตุผลที่ไม่นำรายการนี้มาใช้\n\nหมายเหตุ: การระบุว่าไม่นำมาใช้จะช่วยให้มีหลักฐาน แต่รายการบังคับที่ยังไม่มีวิชาแทนจะยังไม่ถือว่าครบ 100%");
    if(note===null)return;
    if(!String(note).trim()){toast("กรุณาระบุเหตุผล","error");return;}
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_set_subject_requirement_decision",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:state.subjectProgramId||null,
      p_grade_code:state.academicPresetGrade||"",
      p_requirement_key:btn.dataset.markSubjectNotUsed,
      p_decision:"not_used",
      p_replacement_subject_id:null,
      p_note:String(note).trim()
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("บันทึกเหตุผลแล้ว · รายการยังไม่ถือว่าครบจนกว่าจะมีวิชาแทน/รายการที่กำหนด","success");
    refreshSubjects(true);
  }));
  qa("[data-clear-subject-requirement]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    setBusy(btn,true,"กำลังล้าง...");
    const res=await supabase.rpc("lao_set_subject_requirement_decision",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:state.subjectProgramId||null,
      p_grade_code:state.academicPresetGrade||"",
      p_requirement_key:btn.dataset.clearSubjectRequirement,
      p_decision:"clear",
      p_replacement_subject_id:null,
      p_note:null
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("ล้างสถานะแล้ว","success");
    refreshSubjects(true);
  }));

  const subjectEditSwitch=q("[data-subject-edit-switch]");
  if(subjectEditSwitch)subjectEditSwitch.addEventListener("change",()=>{
    state.subjectEditMode=subjectEditSwitch.checked;
    if(!state.subjectEditMode)state.subjectParallelSelectionMode=false;
    renderAcademicSubjectsCached(true);
  });

  const subjectCopyYear=q("[data-subject-copy-year]");
  if(subjectCopyYear)subjectCopyYear.addEventListener("change",()=>{
    state.subjectCopyYearId=subjectCopyYear.value||"";
  });

  const copySubjectYear=q("[data-copy-subject-year]");
  if(copySubjectYear)copySubjectYear.addEventListener("click",async()=>{
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const sourceYear=(data.years||[]).find(y=>y.id===state.subjectCopyYearId);
    const targetYear=(data.years||[]).find(y=>y.id===data.selected_year_id);
    if(!sourceYear||!targetYear){toast("กรุณาเลือกปีการศึกษาต้นทาง","error");return;}
    const gradeLabel=academicGradeLabelFromCode(state.academicPresetGrade||"");
    const targetProgram=(data.year_programs||[]).find(p=>p.id===state.subjectProgramId)||null;
    const contextLabel=shortGrade(gradeLabel)+" · "+(targetProgram?targetProgram.name_th:"ห้องปกติ");
    if(!confirm("คัดลอกรายวิชา "+contextLabel+" จากปีการศึกษา "+sourceYear.year_be+" มาใช้ในปี "+targetYear.year_be+" ?\n\nระบบจะผสานกับรายการเดิม ไม่ลบวิชาที่มีอยู่"))return;
    setBusy(copySubjectYear,true,"กำลังคัดลอก...");
    const res=await supabase.rpc("lao_copy_curriculum_group_from_year",{
      p_school_id:school.id,
      p_source_academic_year_id:sourceYear.id,
      p_target_academic_year_id:targetYear.id,
      p_program_id:state.subjectProgramId||null,
      p_grade_code:state.academicPresetGrade||""
    });
    setBusy(copySubjectYear,false);
    if(res.error){toast(res.error.message,"error");return;}
    const x=res.data||{};
    toast("คัดลอกจากปี "+sourceYear.year_be+" แล้ว · เพิ่ม "+Number(x.inserted_courses||0)+" · อัปเดต "+Number(x.updated_courses||0)+" รายการ","success");
    refreshSubjects();
  });

  const updateTimeFramePreview=form=>{
    if(!form)return;
    const fd=new FormData(form);
    const days=Number(fd.get("school_days_per_week")||0);
    const periods=Number(fd.get("periods_per_day")||0);
    const minutes=Number(fd.get("minutes_per_period")||0);
    const weeks=Number(fd.get("instructional_weeks_per_year")||0);
    const preview=q("[data-time-frame-preview]",form);
    if(!preview)return;
    if(days>0&&periods>0&&minutes>0&&weeks>0){
      const weekly=days*periods;
      const hours=weekly*minutes/60*weeks;
      preview.innerHTML='<strong>'+weekly.toLocaleString("th-TH",{maximumFractionDigits:2})+' คาบ/สัปดาห์</strong><span>รองรับได้สูงสุด '+hours.toLocaleString("th-TH",{maximumFractionDigits:2})+' ชั่วโมง/ปี</span>';
    }else{
      preview.textContent="กรอกข้อมูลครบเพื่อดูความจุเวลาเรียน";
    }
  };
  qa("[data-time-frame-form]").forEach(form=>{
    form.addEventListener("input",()=>updateTimeFramePreview(form));
    updateTimeFramePreview(form);
    form.addEventListener("submit",async e=>{
      e.preventDefault();
      const fd=new FormData(form),btn=form.querySelector('button[type="submit"]');
      const isDefault=String(fd.get("is_default")||"0")==="1";
      const programId=String(fd.get("program_id")||"").trim()||null;
      const selectedProgram=!isDefault&&programId
        ?(data.year_programs||[]).find(p=>p.id===programId)
        :null;
      const frameName=isDefault
        ?String(fd.get("name_th")||"").trim()
        :String(selectedProgram&&selectedProgram.name_th||"").trim();
      const frameCode=isDefault
        ?String(fd.get("code")||"").trim()
        :String(selectedProgram&&selectedProgram.code||("PROGRAM_"+String(programId||"").slice(0,8))).trim();
      if(!isDefault&&!selectedProgram){
        toast("กรุณาเลือกโปรแกรมที่ใช้ในปีนี้","error");
        return;
      }
      setBusy(btn,true,"กำลังบันทึก...");
      const res=await supabase.rpc("lao_save_academic_time_frame",{
        p_school_id:school.id,
        p_academic_year_id:data.selected_year_id,
        p_time_frame_id:form.dataset.id||null,
        p_name_th:frameName,
        p_code:frameCode,
        p_program_id:programId,
        p_is_default:isDefault,
        p_school_days_per_week:Number(fd.get("school_days_per_week")),
        p_periods_per_day:Number(fd.get("periods_per_day")),
        p_minutes_per_period:Number(fd.get("minutes_per_period")),
        p_instructional_weeks_per_year:Number(fd.get("instructional_weeks_per_year"))
      });
      setBusy(btn,false);
      if(res.error){toast(res.error.message,"error");return;}
      state.curriculumReadiness=null;
      state.subjectReadiness=null;
      state.academicData=null;
      toast(form.dataset.id?"บันทึกการแก้ไขกรอบเวลาเรียนแล้ว":"เพิ่มกรอบเวลาเรียนแล้ว","success");
      renderRoute();
    });
  });
  qa("[data-disable-time-frame]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!confirm("ปิดใช้กรอบเวลาเรียนนี้?\n\nห้องในโปรแกรมนี้จะกลับไปใช้กรอบเวลาเริ่มต้นของโรงเรียนโดยอัตโนมัติ"))return;
    setBusy(btn,true,"กำลังปิด...");
    const res=await supabase.rpc("lao_set_academic_time_frame_active",{
      p_school_id:school.id,
      p_time_frame_id:btn.dataset.disableTimeFrame,
      p_is_active:false
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    state.curriculumReadiness=null;
    state.subjectReadiness=null;
    state.academicData=null;
    toast("ปิดกรอบเวลาเรียนแล้ว · โปรแกรมนี้กลับไปใช้กรอบเริ่มต้น","success");
    renderRoute();
  }));

  const librarySearch=q("[data-subject-library-search]");
  if(librarySearch)librarySearch.addEventListener("input",()=>{
    const needle=String(librarySearch.value||"").trim().toLowerCase();
    let visible=0;
    qa("[data-subject-library-item]").forEach(card=>{
      const show=!needle||String(card.dataset.searchText||"").includes(needle);
      card.classList.toggle("hidden",!show);
      if(show)visible++;
    });
    const noResults=q("[data-subject-library-no-results]");
    if(noResults)noResults.classList.toggle("hidden",visible>0||!needle);
  });

  const refreshSubjects=(preservePosition=false)=>{
    const keepView=state.subjectWorkspaceView;
    const scrollTop=window.scrollY;
    state.academicData=null;
    state.academicPreset=null;
    state.curriculumReadiness=null;
    state.subjectReadiness=null;
    state.subjectWorkspaceData=null;
    state.subjectWorkspaceCache.clear();
    state.subjectPresetCache.clear();
    state.subjectWorkspaceView=keepView;
    const rendered=renderRoute();
    if(preservePosition&&rendered&&typeof rendered.then==="function"){
      rendered.then(()=>window.requestAnimationFrame(()=>{
        window.scrollTo({top:scrollTop,behavior:"auto"});
      }));
    }
    return rendered;
  };

  const courseTimeInfoById=new Map(((data.course_time_overview&&data.course_time_overview.items)||[]).map(x=>[x.course_id,x]));
  const bindLazySubjectTimeForm=form=>{
    if(!form||form.dataset.bound==="1")return;
    form.dataset.bound="1";
    const syncSubjectTimeConsistency=()=>{
      const annual=form.elements.namedItem("annual_hours");
      const weekly=form.elements.namedItem("weekly_periods");
      const status=q("[data-subject-time-consistency]",form);
      const submit=form.querySelector('button[type="submit"]');
      if(!annual||!weekly||weekly.disabled||form.dataset.timeIntegrated==="1"){
        if(submit)submit.disabled=false;
        return true;
      }
      const weeks=Number(form.dataset.timeWeeks||0);
      const minutes=Number(form.dataset.timeMinutes||0);
      const annualText=String(annual.value||"").trim();
      const weeklyText=String(weekly.value||"").trim();
      annual.setCustomValidity("");
      weekly.setCustomValidity("");
      if(!(weeks>0&&minutes>0)||annualText===""){
        if(status){status.className="subject-time-consistency";status.textContent="";}
        if(submit)submit.disabled=false;
        return true;
      }
      const annualHours=Number(annualText);
      if(!Number.isFinite(annualHours)){
        if(submit)submit.disabled=false;
        return true;
      }
      const expected=annualHours/(weeks*(minutes/60));
      const expectedText=expected.toLocaleString("th-TH",{maximumFractionDigits:4});
      if(weeklyText===""){
        if(status){
          status.className="subject-time-consistency info";
          status.innerHTML='<strong>คาบ/สัปดาห์ยังว่าง</strong><span>จาก '+annualHours.toLocaleString("th-TH",{maximumFractionDigits:2})+' ชม./ปี · '+weeks.toLocaleString("th-TH",{maximumFractionDigits:2})+' สัปดาห์ · คาบละ '+minutes.toLocaleString("th-TH",{maximumFractionDigits:2})+' นาที ระบบจะคำนวณเป็น '+expectedText+' คาบ/สัปดาห์เมื่อบันทึก</span>';
        }
        if(submit)submit.disabled=false;
        return true;
      }
      const weeklyPeriods=Number(weeklyText);
      const conflict=!Number.isFinite(weeklyPeriods)||Math.abs(weeklyPeriods-expected)>.001;
      if(conflict){
        const message='ชั่วโมง/ปีกับคาบ/สัปดาห์ไม่สัมพันธ์กัน · ควรเป็น '+expectedText+' คาบ/สัปดาห์';
        weekly.setCustomValidity(message);
        if(status){
          status.className="subject-time-consistency error";
          status.innerHTML='<strong>บันทึกไม่ได้</strong><span>'+esc(message)+' จากกรอบ '+weeks.toLocaleString("th-TH",{maximumFractionDigits:2})+' สัปดาห์ · คาบละ '+minutes.toLocaleString("th-TH",{maximumFractionDigits:2})+' นาที</span>';
        }
        if(submit)submit.disabled=true;
        return false;
      }
      if(status){
        status.className="subject-time-consistency success";
        status.innerHTML='<strong>ข้อมูลสัมพันธ์กัน</strong><span>'+annualHours.toLocaleString("th-TH",{maximumFractionDigits:2})+' ชม./ปี = '+weeklyPeriods.toLocaleString("th-TH",{maximumFractionDigits:4})+' คาบ/สัปดาห์</span>';
      }
      if(submit)submit.disabled=false;
      return true;
    };
    form.addEventListener("input",syncSubjectTimeConsistency);
    syncSubjectTimeConsistency();
    form.addEventListener("submit",async e=>{
      e.preventDefault();
      if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
      if(!syncSubjectTimeConsistency()){
        toast("ชั่วโมง/ปีกับคาบ/สัปดาห์ขัดแย้งกัน กรุณาแก้ให้สัมพันธ์ก่อนบันทึก","error");
        form.elements.namedItem("weekly_periods")?.reportValidity();
        return;
      }
      const fd=new FormData(form),btn=form.querySelector('button[type="submit"]');
      const numOrNull=v=>String(v??"").trim()===""?null:Number(v);
      setBusy(btn,true,"กำลังบันทึก...");
      const res=await supabase.rpc("lao_update_course_time_override",{
        p_school_id:school.id,
        p_course_id:form.dataset.subjectTimeForm,
        p_annual_hours:numOrNull(fd.get("annual_hours")),
        p_term_hours:numOrNull(fd.get("term_hours")),
        p_weekly_periods:numOrNull(fd.get("weekly_periods")),
        p_credits:numOrNull(fd.get("credits")),
        p_note:String(fd.get("note")||"").trim()||null
      });
      setBusy(btn,false);
      if(res.error){toast(res.error.message,"error");return;}
      toast("บันทึกเวลาเรียนของโรงเรียนแล้ว · ฐานมาตรฐานกลางไม่เปลี่ยน","success");
      refreshSubjects(true);
    });
    const closeBtn=form.querySelector("[data-close-subject-time]");
    if(closeBtn)closeBtn.addEventListener("click",()=>form.classList.add("hidden"));
    const resetBtn=form.querySelector("[data-reset-subject-time-standard]");
    if(resetBtn)resetBtn.addEventListener("click",async()=>{
      if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
      if(!confirm("คืนเวลาเรียนของรายวิชานี้เป็นค่ามาตรฐานกลางปัจจุบัน?\n\nค่าที่โรงเรียนปรับไว้จะถูกแทนที่เฉพาะรายวิชานี้"))return;
      setBusy(resetBtn,true,"กำลังคืนค่า...");
      const res=await supabase.rpc("lao_reset_course_time_to_standard",{p_school_id:school.id,p_course_id:resetBtn.dataset.resetSubjectTimeStandard});
      setBusy(resetBtn,false);
      if(res.error){toast(res.error.message,"error");return;}
      toast("คืนค่าเวลาเรียนตามมาตรฐานกลางแล้ว","success");
      refreshSubjects(true);
    });
  };
  const ensureSubjectTimeForm=courseId=>{
    let form=q('[data-subject-time-form="'+courseId+'"]');
    if(form)return {form,created:false};
    const slot=q('[data-subject-time-slot="'+courseId+'"]');
    const course=(data.courses||[]).find(x=>x.id===courseId);
    if(!slot||!course)return {form:null,created:false};
    const currentTimeGroup=(state.subjectReadiness&&state.subjectReadiness.groups||[]).find(g=>
      g.grade_code===(state.academicPresetGrade||"")&&
      (g.program_id||"")===(state.subjectProgramId||"")
    )||null;
    slot.innerHTML=academicTimeEditorHtml(course,courseTimeInfoById.get(courseId)||null,currentTimeGroup);
    form=q('[data-subject-time-form="'+courseId+'"]');
    bindLazySubjectTimeForm(form);
    return {form,created:true};
  };
  qa("[data-edit-subject-time]").forEach(btn=>btn.addEventListener("click",()=>{
    const {form,created}=ensureSubjectTimeForm(btn.dataset.editSubjectTime);
    if(!form)return;
    if(created)form.classList.remove("hidden");
    else form.classList.toggle("hidden");
  }));

  if(state.subjectPendingTimeOpenId){
    const pendingCourseId=state.subjectPendingTimeOpenId;
    const {form}=ensureSubjectTimeForm(pendingCourseId);
    if(form){
      state.subjectPendingTimeOpenId=null;
      form.classList.remove("hidden");
      window.requestAnimationFrame(()=>form.scrollIntoView({behavior:"smooth",block:"center"}));
    }
  }

  qa("[data-create-program-time-override]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const program=(data.year_programs||[]).find(p=>p.id===state.subjectProgramId)||null;
    if(!program){toast("กรุณาเลือกโปรแกรมพิเศษก่อน","error");return;}
    const label=program.code||program.name_th||"โปรแกรมพิเศษ";
    setBusy(btn,true,"กำลังแยกเวลา...");
    const res=await supabase.rpc("lao_create_program_course_override",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:program.id,
      p_grade_code:state.academicPresetGrade||"",
      p_source_course_id:btn.dataset.createProgramTimeOverride
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    state.subjectPendingTimeOpenId=res.data&&res.data.course_id||null;
    toast("สร้างเวลาเรียนเฉพาะ "+label+" แล้ว · ห้องปกติไม่เปลี่ยน","success");
    refreshSubjects(true);
  }));

  qa("[data-restore-program-time]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const program=(data.year_programs||[]).find(p=>p.id===state.subjectProgramId)||null;
    const label=program&&(program.code||program.name_th)||"โปรแกรมพิเศษ";
    if(!confirm("กลับไปใช้เวลาเรียนของห้องปกติสำหรับ "+label+" ?\n\nเวลาเรียนที่ปรับเฉพาะโปรแกรมของรายวิชานี้จะถูกยกเลิก แต่ข้อมูลห้องปกติจะไม่เปลี่ยน"))return;
    setBusy(btn,true,"กำลังคืนค่า...");
    const res=await supabase.rpc("lao_remove_curriculum_item",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:state.subjectProgramId||null,
      p_grade_code:state.academicPresetGrade||"",
      p_course_id:btn.dataset.restoreProgramTime
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("กลับไปใช้เวลาเรียนของห้องปกติแล้ว","success");
    refreshSubjects(true);
  }));

  qa("[data-add-central-subject]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const item=(state.academicPreset?.items||[]).find(x=>x.id===btn.dataset.addCentralSubject);
    if(!item)return;
    setBusy(btn,true,"กำลังเพิ่ม...");
    const res=await supabase.rpc("lao_adopt_subject_catalog_item",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:state.subjectProgramId||null,
      p_grade_code:state.academicPresetGrade||"",
      p_source_kind:"official_central",
      p_source_id:item.id
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("เพิ่ม “"+item.subject_name+"” แล้ว · อยู่ในแท็บเดิม","success");
    refreshSubjects(true);
  }));

  qa("[data-add-school-subject]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const subject=(data.subjects||[]).find(x=>x.id===btn.dataset.addSchoolSubject);
    if(!subject)return;
    setBusy(btn,true,"กำลังเพิ่ม...");
    const res=await supabase.rpc("lao_add_curriculum_library_item",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:state.subjectProgramId||null,
      p_grade_code:state.academicPresetGrade||"",
      p_source_kind:"school",
      p_source_id:subject.id
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("เพิ่ม “"+subject.name_th+"” แล้ว · อยู่ในแท็บเดิม","success");
    refreshSubjects(true);
  }));

  qa("[data-remove-curriculum-subject]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    if(!confirm("นำรายการนี้ออกจาก "+academicGradeLabelFromCode(state.academicPresetGrade||"")+" · "+((data.year_programs||[]).find(p=>p.id===state.subjectProgramId)?.name_th||"ห้องปกติ")+" ?\n\nรายการจะยังอยู่ในคลังและเพิ่มกลับได้ภายหลัง"))return;
    setBusy(btn,true,"กำลังนำออก...");
    const res=await supabase.rpc("lao_remove_curriculum_item",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:state.subjectProgramId||null,
      p_grade_code:state.academicPresetGrade||"",
      p_course_id:btn.dataset.removeCurriculumSubject
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("นำออกแล้ว · รายการยังอยู่ในคลังและหน้าปัจจุบันไม่เปลี่ยน","success");
    refreshSubjects(true);
  }));

  const schoolSubjectEditForm=q("#school-subject-library-edit-form");
  const syncSchoolSubjectSubtype=(selected="")=>{
    if(!schoolSubjectEditForm)return;
    const type=schoolSubjectEditForm.querySelector('select[name="subject_type"]')?.value||"additional";
    const select=schoolSubjectEditForm.querySelector("[data-school-subject-subtype]");
    if(!select)return;
    select.innerHTML=academicSubjectSubtypeOptions(type,selected);
    if(selected&&Array.from(select.options).some(o=>o.value===selected))select.value=selected;
  };
  const openSchoolSubjectEdit=btn=>{
    if(!schoolSubjectEditForm)return;
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const set=(name,value)=>{const el=schoolSubjectEditForm.elements.namedItem(name);if(el)el.value=value||"";};
    set("subject_id",btn.dataset.editSchoolLibrarySubject);
    set("subject_code",btn.dataset.schoolSubjectCode);
    set("subject_name",btn.dataset.schoolSubjectName);
    set("learning_area",btn.dataset.schoolSubjectArea);
    set("subject_type",btn.dataset.schoolSubjectType||"additional");
    syncSchoolSubjectSubtype(btn.dataset.schoolSubjectSubtype||"");
    subjectFinder?.classList.add("hidden");
    customSubjectForm?.classList.add("hidden");
    schoolSubjectEditForm.classList.remove("hidden");
    schoolSubjectEditForm.scrollIntoView({behavior:"smooth",block:"center"});
    schoolSubjectEditForm.querySelector('select[name="subject_type"]')?.focus();
  };
  const bindSchoolLibraryEditButtons=(root=document)=>{
    qa("[data-edit-school-library-subject]",root).forEach(btn=>{
      if(btn.dataset.schoolEditBound==="1")return;
      btn.dataset.schoolEditBound="1";
      btn.addEventListener("click",()=>openSchoolSubjectEdit(btn));
    });
  };
  bindSchoolLibraryEditButtons();
  schoolSubjectEditForm?.querySelector('select[name="subject_type"]')?.addEventListener("change",()=>syncSchoolSubjectSubtype(""));
  qa("[data-close-school-subject-edit]").forEach(btn=>btn.addEventListener("click",()=>schoolSubjectEditForm?.classList.add("hidden")));
  if(schoolSubjectEditForm)schoolSubjectEditForm.addEventListener("submit",async e=>{
    e.preventDefault();
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const fd=new FormData(schoolSubjectEditForm),btn=schoolSubjectEditForm.querySelector('button[type="submit"]');
    const type=String(fd.get("subject_type")||"");
    const subtype=String(fd.get("subject_subtype")||"");
    if(type==="activity"&&!subtype){toast("กรุณาเลือกประเภทกิจกรรม เช่น ชุมนุม","error");return;}
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_update_school_subject_library",{
      p_school_id:school.id,
      p_subject_id:String(fd.get("subject_id")||""),
      p_subject_code:String(fd.get("subject_code")||"").trim()||null,
      p_name_th:String(fd.get("subject_name")||"").trim(),
      p_learning_area:String(fd.get("learning_area")||"").trim()||null,
      p_subject_type:type,
      p_subject_subtype:subtype||null
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    schoolSubjectEditForm.classList.add("hidden");
    if(res.data&&res.data.versioned){
      toast("บันทึกเป็นรุ่นปัจจุบันของคลังโรงเรียนแล้ว · ข้อมูลปีเดิมไม่เปลี่ยน","success");
    }else{
      toast("แก้ไขรายการในคลังโรงเรียนแล้ว","success");
    }
    refreshSubjects(true);
  });

  const finderForm=q("#subject-finder-form");
  const finderResults=q("[data-subject-finder-results]");
  const finderCreate=q("[data-subject-finder-create]");
  const sourceLabel={official_central:"คลังกลาง",shared_catalog:"คลังรายวิชาร่วม",school_library:"คลังของโรงเรียน"};
  const finderTypeLabel={basic:"รายวิชาพื้นฐาน",additional:"รายวิชาเพิ่มเติม",activity:"กิจกรรมพัฒนาผู้เรียน",other:"อื่น ๆ"};
  const finderSubtypeLabel={elective_free:"เลือกเสรี",career:"อาชีพ",language:"ภาษา",program_specific:"เฉพาะโปรแกรม",local:"ท้องถิ่น",special_focus:"จุดเน้นพิเศษ",other_additional:"เพิ่มเติมอื่น ๆ",guidance:"แนะแนว",student_activity:"กิจกรรมนักเรียน",scout:"ลูกเสือ",guide:"เนตรนารี",red_cross_youth:"ยุวกาชาด",club:"ชุมนุม",social_public_benefit:"กิจกรรมเพื่อสังคมและสาธารณประโยชน์",school_additional_activity:"กิจกรรมเพิ่มเติมของสถานศึกษา",other_activity:"กิจกรรมอื่น ๆ"};
  const renderFinderResults=(rows,query)=>{
    if(!finderResults)return;
    if(!rows.length){
      finderResults.innerHTML='<div class="subject-finder-empty">ไม่พบรายการที่ตรงหรือใกล้เคียงกับ “'+esc(query)+'”</div>';
      finderCreate?.classList.remove("hidden");
      return;
    }
    finderResults.innerHTML=rows.map(x=>
      '<article class="subject-finder-card '+(x.already_in_curriculum?"is-used":"")+'">'+
        '<div class="subject-finder-card-source"><span class="subject-origin '+(x.source_kind==="official_central"?"central-core":x.source_kind==="shared_catalog"?"shared-catalog":"school-local")+'">'+esc(sourceLabel[x.source_kind]||x.source_kind)+'</span>'+(x.source_school_name&&x.source_kind==="shared_catalog"?'<small>'+esc(x.source_school_name)+'</small>':'')+'</div>'+
        '<div class="subject-card-main"><div class="subject-code-box">'+esc(x.subject_code||"—")+'</div><div class="subject-card-copy"><strong>'+esc(x.name_th)+'</strong><small>'+esc(finderTypeLabel[x.subject_type]||x.subject_type)+(x.learning_area?' · '+esc(x.learning_area):'')+(x.subject_subtype&&finderSubtypeLabel[x.subject_subtype]?' · '+esc(finderSubtypeLabel[x.subject_subtype]):'')+'</small></div></div>'+
        '<div class="subject-finder-meta">'+(x.usage_count?'<span>ใช้ร่วม '+Number(x.usage_count).toLocaleString("th-TH")+' รร.</span>':'')+(x.exact_match?'<span class="exact">ตรงกับคำค้น</span>':'')+'</div>'+
        '<div class="subject-finder-actions">'+
          (x.source_kind==="school_library"&&x.subject_type!=="basic"?'<button type="button" class="secondary-btn compact-btn" data-edit-school-library-subject="'+esc(x.source_id)+'" data-school-subject-code="'+esc(x.subject_code||"")+'" data-school-subject-name="'+esc(x.name_th||"")+'" data-school-subject-area="'+esc(x.learning_area||"")+'" data-school-subject-type="'+esc(x.subject_type||"")+'" data-school-subject-subtype="'+esc(x.subject_subtype||"")+'">แก้ไขคลัง รร.</button>':'')+
          (x.already_in_curriculum?'<span class="subject-library-used">✓ อยู่ในหลักสูตรแล้ว</span>':'<button type="button" class="subject-add-btn" data-adopt-subject-source-kind="'+esc(x.source_kind)+'" data-adopt-subject-source-id="'+esc(x.source_id)+'">＋ ใช้รายการนี้</button>')+
        '</div>'+
      '</article>'
    ).join("");
    finderCreate?.classList.remove("hidden");
    bindSchoolLibraryEditButtons(finderResults);
    qa("[data-adopt-subject-source-id]",finderResults).forEach(btn=>btn.addEventListener("click",async()=>{
      if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
      setBusy(btn,true,"กำลังเพิ่ม...");
      const res=await supabase.rpc("lao_adopt_subject_catalog_item",{
        p_school_id:school.id,
        p_academic_year_id:data.selected_year_id,
        p_program_id:state.subjectProgramId||null,
        p_grade_code:state.academicPresetGrade||"",
        p_source_kind:btn.dataset.adoptSubjectSourceKind,
        p_source_id:btn.dataset.adoptSubjectSourceId
      });
      setBusy(btn,false);
      if(res.error){toast(res.error.message,"error");return;}
      toast("เพิ่มรายวิชาเข้าหลักสูตรโรงเรียนแล้ว · อยู่ในแท็บเดิม","success");
      refreshSubjects(true);
    }));
  };
  if(finderForm)finderForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(finderForm),btn=finderForm.querySelector('button[type="submit"]');
    const query=String(fd.get("query")||"").trim();
    if(!query){toast("กรุณาระบุรหัสหรือชื่อรายวิชา","error");return;}
    setBusy(btn,true,"กำลังค้นหา...");
    if(finderResults)finderResults.innerHTML='<div class="subject-finder-empty">กำลังค้นหาจาก 3 แหล่ง...</div>';
    finderCreate?.classList.add("hidden");
    const res=await supabase.rpc("lao_search_subject_catalog",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:state.subjectProgramId||null,
      p_grade_code:state.academicPresetGrade||"",
      p_query:query,
      p_subject_type:String(fd.get("subject_type")||"")||null,
      p_subject_subtype:null,
      p_limit:40
    });
    setBusy(btn,false);
    if(res.error){if(finderResults)finderResults.innerHTML='<div class="subject-finder-empty error">'+esc(res.error.message)+'</div>';toast(res.error.message,"error");return;}
    renderFinderResults(res.data?.results||[],query);
  });

  qa("[data-close-custom-subject]").forEach(btn=>btn.addEventListener("click",()=>customSubjectForm?.classList.add("hidden")));
  if(customSubjectForm)customSubjectForm.addEventListener("submit",async e=>{
    e.preventDefault();
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const fd=new FormData(customSubjectForm),btn=customSubjectForm.querySelector('button[type="submit"]');
    const name=String(fd.get("subject_name")||"").trim();
    const gradeCode=state.academicPresetGrade||"";
    const gradeLabel=academicGradeLabelFromCode(gradeCode);
    if(!name){toast("กรุณาระบุชื่อรายวิชา/กิจกรรม","error");return;}
    if(!gradeCode||!gradeLabel){toast("กรุณาเลือกระดับชั้นก่อนสร้างรายวิชา","error");return;}
    const aliases=String(fd.get("aliases")||"").split(",").map(x=>x.trim()).filter(Boolean);
    setBusy(btn,true,"กำลังตรวจซ้ำและบันทึก...");
    const res=await supabase.rpc("lao_create_school_subject_and_add",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:state.subjectProgramId||null,
      p_grade_code:gradeCode,
      p_subject_code:String(fd.get("subject_code")||"").trim()||null,
      p_subject_name:name,
      p_learning_area:String(fd.get("learning_area")||"").trim()||null,
      p_subject_type:String(fd.get("subject_type")||"additional"),
      p_subject_subtype:String(fd.get("subject_subtype")||"").trim()||null,
      p_aliases:aliases,
      p_share_to_catalog:fd.get("share_to_catalog")==="on",
      p_curriculum_version:String(fd.get("curriculum_version")||"").trim()||null
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("สร้างรายวิชาและเพิ่มให้ "+shortGrade(gradeLabel)+(res.data?.shared_catalog_id?" · เผยแพร่คลังร่วมแล้ว":"")+" · อยู่ในแท็บเดิม","success");
    refreshSubjects(true);
  });

  qa("[data-scroll-combined-time]").forEach(btn=>btn.addEventListener("click",()=>{
    q("#combined-curriculum-time")?.scrollIntoView({behavior:"smooth",block:"start"});
  }));

  const confirmStructure=q("[data-confirm-curriculum-structure]");
  if(confirmStructure)confirmStructure.addEventListener("click",async()=>{
    const gradeCode=state.academicPresetGrade||"";
    const programId=state.subjectProgramId||null;
    const contextLabel=shortGrade(academicGradeLabelFromCode(gradeCode))+" · "+((data.year_programs||[]).find(p=>p.id===state.subjectProgramId)?.code||(data.year_programs||[]).find(p=>p.id===state.subjectProgramId)?.name_th||"ห้องปกติ");
    if(!confirm("ยืนยันโครงสร้างรายวิชาและเวลาเรียนของ "+contextLabel+" ?\n\nหลังยืนยัน หากมีการแก้รายวิชา คาบ หรือเวลาเรียน ระบบจะให้ยืนยันใหม่เฉพาะบริบทนี้"))return;
    setBusy(confirmStructure,true,"กำลังยืนยัน...");
    const res=await supabase.rpc("lao_confirm_curriculum_group",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:programId,
      p_grade_code:gradeCode
    });
    setBusy(confirmStructure,false);
    if(res.error){toast(res.error.message,"error");return;}
    if(res.data&&res.data.status!=="confirmed"){
      toast("ระบบยังไม่บันทึกการยืนยัน กรุณาลองใหม่หรือตรวจเงื่อนไขอีกครั้ง","error");
      refreshSubjects();
      return;
    }
    toast("ยืนยันโครงสร้าง "+contextLabel+" เรียบร้อยแล้ว","success");
    refreshSubjects();
  });

  qa("[data-start-parallel-selection]").forEach(btn=>btn.addEventListener("click",()=>{
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    state.subjectParallelSelectionMode=true;
    renderAcademicSubjectsCached(true);
  }));
  qa("[data-cancel-parallel-selection]").forEach(btn=>btn.addEventListener("click",()=>{
    state.subjectParallelSelectionMode=false;
    renderAcademicSubjectsCached(true);
  }));

  const parallelChecks=qa("[data-parallel-course]");
  const parallelOpen=q("[data-open-parallel-group]");
  const parallelForm=q("[data-parallel-group-form]");
  const parallelPicked=q("[data-parallel-picked-text]");
  const updateParallelSelection=()=>{
    const checked=parallelChecks.filter(x=>x.checked);
    const count=q("[data-parallel-selected-count]");
    if(count)count.textContent=String(checked.length);
    if(parallelOpen)parallelOpen.disabled=checked.length<2;
    if(parallelPicked){
      const names=checked.map(ch=>ch.closest(".subject-selected-card")?.querySelector(".subject-card-copy strong")?.textContent||"").filter(Boolean);
      parallelPicked.textContent=names.length?"เลือกแล้ว: "+names.join(" · "):"";
    }
  };
  parallelChecks.forEach(ch=>ch.addEventListener("change",updateParallelSelection));
  if(parallelOpen)parallelOpen.addEventListener("click",()=>{
    if(parallelChecks.filter(x=>x.checked).length<2)return;
    parallelForm?.classList.remove("hidden");
    updateParallelSelection();
    parallelForm?.querySelector('input[name="name"]')?.focus();
  });
  qa("[data-close-parallel-group]").forEach(btn=>btn.addEventListener("click",()=>parallelForm?.classList.add("hidden")));
  if(parallelForm)parallelForm.addEventListener("submit",async e=>{
    e.preventDefault();
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const ids=parallelChecks.filter(x=>x.checked).map(x=>x.dataset.parallelCourse);
    if(ids.length<2){toast("กรุณาเลือกอย่างน้อย 2 รายวิชา","error");return;}
    const fd=new FormData(parallelForm),btn=parallelForm.querySelector('button[type="submit"]');
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_create_curriculum_parallel_group",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:state.subjectProgramId||null,
      p_grade_code:state.academicPresetGrade||"",
      p_name:String(fd.get("name")||"").trim(),
      p_weekly_periods:Number(fd.get("weekly_periods")),
      p_course_ids:ids
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    state.subjectParallelSelectionMode=false;
    toast("สร้างกลุ่มเวลาเดียวกันแล้ว · ระบบนับคาบเพียงครั้งเดียว","success");
    refreshSubjects(true);
  });
  qa("[data-parallel-group-add-form]").forEach(form=>form.addEventListener("submit",async e=>{
    e.preventDefault();
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const fd=new FormData(form);
    const courseId=String(fd.get("course_id")||"");
    if(!courseId){toast("กรุณาเลือกรายวิชาที่ต้องการเพิ่มเข้ากลุ่ม","error");return;}
    const btn=form.querySelector('button[type="submit"]');
    setBusy(btn,true,"กำลังเพิ่ม...");
    const res=await supabase.rpc("lao_add_curriculum_parallel_group_course",{
      p_school_id:school.id,
      p_group_id:form.dataset.parallelGroupAddForm,
      p_course_id:courseId
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("เพิ่มรายวิชาเข้ากลุ่มเวลาเดียวกันแล้ว","success");
    refreshSubjects(true);
  }));
  qa("[data-remove-parallel-course]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    const count=Number(btn.dataset.parallelMemberCount||0);
    const groupName=btn.dataset.parallelGroupName||"กลุ่มนี้";
    const message=count<=2
      ?"นำรายวิชานี้ออกจาก “"+groupName+"” ?\n\nกลุ่มเหลือไม่ถึง 2 วิชา ระบบจะยกเลิกกลุ่มนี้อัตโนมัติ แต่รายวิชายังคงอยู่ในหลักสูตร"
      :"นำรายวิชานี้ออกจาก “"+groupName+"” ?\n\nรายวิชายังคงอยู่ในหลักสูตร และวิชาอื่นในกลุ่มไม่เปลี่ยน";
    if(!confirm(message))return;
    setBusy(btn,true,"กำลังนำออก...");
    const res=await supabase.rpc("lao_remove_curriculum_parallel_group_course",{
      p_school_id:school.id,
      p_group_id:btn.dataset.parallelGroupId,
      p_course_id:btn.dataset.removeParallelCourse
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast(res.data?.group_deleted?"นำออกแล้ว · ยกเลิกกลุ่มอัตโนมัติเพราะเหลือน้อยกว่า 2 วิชา":"นำรายวิชาออกจากกลุ่มแล้ว","success");
    refreshSubjects(true);
  }));

    qa("[data-delete-parallel-group]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!state.subjectEditMode){toast("กรุณาเปิดสวิตช์การแก้ไขก่อน","error");return;}
    if(!confirm("ยกเลิกจับกลุ่ม “"+(btn.dataset.parallelGroupName||"กลุ่มนี้")+"” ?\n\nรายวิชาทุกวิชายังคงอยู่ในหลักสูตร แต่จะกลับมานับเวลาแยกกัน"))return;
    setBusy(btn,true,"กำลังยกเลิก...");
    const res=await supabase.rpc("lao_delete_curriculum_parallel_group",{p_school_id:school.id,p_group_id:btn.dataset.deleteParallelGroup});
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("ยกเลิกกลุ่มเวลาเดียวกันแล้ว","success");
    refreshSubjects();
  }));

  const exportSubjects=q("[data-export-subjects]");
  if(exportSubjects)exportSubjects.addEventListener("click",()=>{
    const gradeLabel=academicGradeLabelFromCode(state.academicPresetGrade||"");
    const selectedProgram=(data.programs||[]).find(p=>p.id===state.subjectProgramId)||null;
    const raw=(data.courses||[]).filter(c=>c.is_active!==false&&c.grade_label===gradeLabel);
    const map=new Map();
    if(selectedProgram){
      raw.filter(c=>!c.program_id&&(c.subject_type==="basic"||c.subject_type==="activity")).forEach(c=>map.set(c.subject_id||c.subject_code||c.subject_name,c));
      raw.filter(c=>c.program_id===selectedProgram.id).forEach(c=>map.set(c.subject_id||c.subject_code||c.subject_name,c));
    }else{
      raw.filter(c=>!c.program_id).forEach(c=>map.set(c.subject_id||c.subject_code||c.subject_name,c));
    }
    const rows=Array.from(map.values());
    const csvRows=[["รหัสวิชา","ชื่อรายวิชา","ประเภท","กลุ่มสาระ","ชั่วโมง/ปี","คาบ/สัปดาห์"]];
    rows.forEach(c=>{
      const weekly=(c.term_plans||[]).find(t=>t.weekly_periods!=null);
      csvRows.push([c.subject_code||"",c.subject_name||"",academicSubjectTypeLabel(c.subject_type),c.learning_area||"",c.annual_hours??"",weekly?weekly.weekly_periods:""]);
    });
    const csv="\uFEFF"+csvRows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="รายวิชา_"+shortGrade(gradeLabel)+"_"+(selectedProgram?selectedProgram.code||selectedProgram.name_th:"ห้องปกติ")+".csv";
    document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
  });

  const subjectForm=q("#academic-subject-form");
  const subjectPanel=q("[data-subject-form-panel]");
  const showSubjectForm=()=>{if(subjectPanel)subjectPanel.classList.remove("hidden");academicScrollToForm(subjectForm);};
  const resetSubject=()=>{
    academicResetForm(subjectForm,"[data-subject-form-title]","เพิ่มรายวิชา");
    if(subjectForm){academicSetFormValue(subjectForm,"subject_type","basic");academicSetFormValue(subjectForm,"sort_order",0);academicSetFormValue(subjectForm,"is_active",true);}
  };
  qa("[data-new-subject-form]").forEach(btn=>btn.addEventListener("click",()=>{resetSubject();showSubjectForm();}));
  qa("[data-reset-subject-form]").forEach(btn=>btn.addEventListener("click",()=>{resetSubject();showSubjectForm();}));
  qa("[data-edit-subject]").forEach(btn=>btn.addEventListener("click",()=>{
    const x=(data.subjects||[]).find(v=>v.id===btn.dataset.editSubject);if(!x||!subjectForm)return;
    subjectForm.dataset.id=x.id;
    ["subject_code","name_th","name_en","learning_area","subject_type","sort_order"].forEach(k=>academicSetFormValue(subjectForm,k,x[k]));
    academicSetFormValue(subjectForm,"is_active",x.is_active);
    const h=q("[data-subject-form-title]");if(h)h.textContent="แก้ไข "+x.name_th;
    showSubjectForm();
  }));
  if(subjectForm)subjectForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(subjectForm),btn=subjectForm.querySelector('button[type="submit"]');
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_save_subject",{
      p_school_id:school.id,p_subject_id:subjectForm.dataset.id||null,
      p_subject_code:String(fd.get("subject_code")||"").trim()||null,
      p_name_th:String(fd.get("name_th")||"").trim(),
      p_name_en:String(fd.get("name_en")||"").trim()||null,
      p_learning_area:String(fd.get("learning_area")||"").trim()||null,
      p_subject_type:String(fd.get("subject_type")||"basic"),
      p_is_active:fd.get("is_active")==="on",p_sort_order:Number(fd.get("sort_order")||0)
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("บันทึกรายวิชาแล้ว","success");renderRoute();
  });

  const courseFilter=q("#academic-course-filter");
  if(courseFilter){
    qa("select",courseFilter).forEach(el=>el.addEventListener("change",()=>{
      const fd=new FormData(courseFilter);
      const gradeLabel=String(fd.get("grade_label")||"");
      state.academicFilters={grade_label:gradeLabel,program_id:String(fd.get("program_id")||"")};
      const gradeCode=academicGradeCode(gradeLabel);
      if(academicCurriculumGradeCodes(data).includes(gradeCode))state.academicPresetGrade=gradeCode;
      state.academicPreset=null;
      renderRoute();
    }));
  }
  const resetCourseFilter=q("[data-reset-course-filter]");
  if(resetCourseFilter)resetCourseFilter.addEventListener("click",()=>{
    state.academicFilters={grade_label:"",program_id:""};
    state.academicPreset=null;
    renderRoute();
  });

  qa("[data-preset-grade]").forEach(btn=>btn.addEventListener("click",()=>{
    state.academicPresetGrade=btn.dataset.presetGrade||"";
    state.academicFilters={
      grade_label:academicGradeLabelFromCode(state.academicPresetGrade),
      program_id:state.academicFilters&&state.academicFilters.program_id||""
    };
    renderRoute();
  }));

  const quickCourseForm=q("#academic-quick-course-form");
  if(quickCourseForm)quickCourseForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(quickCourseForm),btn=quickCourseForm.querySelector('button[type="submit"]');
    const grade=String(fd.get("grade_label")||"").trim();
    const code=String(fd.get("subject_code")||"").trim();
    const name=String(fd.get("subject_name")||"").trim();
    if(!grade||!name){toast("กรุณาระบุระดับชั้นและชื่อรายวิชา","error");return;}
    const numOrNull=v=>String(v||"").trim()===""?null:Number(v);
    setBusy(btn,true,"กำลังเพิ่มรายวิชา...");
    const res=await supabase.rpc("lao_quick_add_curriculum_subject",{
      p_school_id:school.id,
      p_academic_year_id:data.selected_year_id,
      p_program_id:String(fd.get("program_id")||"")||null,
      p_grade_label:grade,
      p_subject_code:code||null,
      p_subject_name:name,
      p_learning_area:String(fd.get("learning_area")||"").trim()||null,
      p_subject_type:String(fd.get("subject_type")||"basic"),
      p_weekly_periods:numOrNull(fd.get("weekly_periods")),
      p_annual_hours:numOrNull(fd.get("annual_hours")),
      p_sort_order:null
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    state.academicFilters={grade_label:grade,program_id:String(fd.get("program_id")||"")};
    const gradeCode=academicGradeCode(grade);
    if(academicCurriculumGradeCodes(data).includes(gradeCode))state.academicPresetGrade=gradeCode;
    state.academicPreset=null;
    toast((res.data&&res.data.subject_created?"สร้างทะเบียนรายวิชาและเพิ่มในโครงสร้างแล้ว":"เพิ่มรายวิชาในโครงสร้างแล้ว"),"success");
    renderRoute();
  });

  const courseForm=q("#academic-course-form");
  const selectedYear=academicSelectedYear(data);
  const refreshCourseClassification=(subjectId="",typeOverride=null,subtypeOverride=null)=>{
    if(!courseForm)return;
    const subject=(data.subjects||[]).find(x=>x.id===subjectId)||null;
    const typeSelect=courseForm.querySelector("[data-course-subject-type]");
    const subtypeSelect=courseForm.querySelector("[data-course-subject-subtype]");
    if(!typeSelect||!subtypeSelect)return;
    const type=typeOverride??subject?.subject_type??"basic";
    const subtype=subtypeOverride??subject?.subject_subtype??"";
    typeSelect.value=type;
    subtypeSelect.innerHTML=academicSubjectSubtypeOptions(type,subtype);
    subtypeSelect.value=Array.from(subtypeSelect.options).some(o=>o.value===subtype)?subtype:"";
    subtypeSelect.disabled=!["additional","activity"].includes(type);
  };
  const refreshCourseSubjectOptions=(selectedId="")=>{
    if(!courseForm)return;
    const gradeSelect=courseForm.querySelector('[name="grade_label"]');
    const subjectSelect=courseForm.querySelector('[name="subject_id"]');
    if(!gradeSelect||!subjectSelect)return;
    subjectSelect.innerHTML=academicCourseSubjectOptionsHtml(data,gradeSelect.value,selectedId);
    subjectSelect.value=selectedId||"";
    refreshCourseClassification(subjectSelect.value||"");
  };
  const resetCourse=()=>{
    academicResetForm(courseForm,"[data-course-form-title]","เพิ่มรายวิชาในโครงสร้าง");
    if(courseForm){
      academicSetFormValue(courseForm,"academic_year_id",data.selected_year_id);
      academicSetFormValue(courseForm,"is_active",true);
      refreshCourseSubjectOptions();
    }
  };
  if(courseForm){
    const gradeSelect=courseForm.querySelector('[name="grade_label"]');
    const subjectSelect=courseForm.querySelector('[name="subject_id"]');
    const typeSelect=courseForm.querySelector("[data-course-subject-type]");
    if(gradeSelect)gradeSelect.addEventListener("change",()=>refreshCourseSubjectOptions());
    if(subjectSelect)subjectSelect.addEventListener("change",()=>refreshCourseClassification(subjectSelect.value||""));
    if(typeSelect)typeSelect.addEventListener("change",()=>refreshCourseClassification(subjectSelect?.value||"",typeSelect.value,""));
  }
  qa("[data-reset-course-form]").forEach(btn=>btn.addEventListener("click",()=>{resetCourse();academicScrollToForm(courseForm);}));
  qa("[data-reset-course-time-standard]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!confirm("คืนเวลาเรียนของรายวิชานี้เป็นมาตรฐานกลางปัจจุบัน?\n\nค่าที่โรงเรียนเคยปรับจะถูกแทนที่เฉพาะรายวิชานี้"))return;
    setBusy(btn,true,"กำลังคืนค่า...");
    const res=await supabase.rpc("lao_reset_course_time_to_standard",{p_school_id:school.id,p_course_id:btn.dataset.resetCourseTimeStandard});
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("คืนค่าเวลาเรียนตามมาตรฐานกลางแล้ว","success");
    renderRoute();
  }));
  qa("[data-edit-course]").forEach(btn=>btn.addEventListener("click",()=>{
    const c=(data.courses||[]).find(x=>x.id===btn.dataset.editCourse);if(!c||!courseForm)return;
    courseForm.dataset.id=c.id;
    ["academic_year_id","program_id","grade_label","annual_hours","credits","notes"].forEach(k=>academicSetFormValue(courseForm,k,c[k]));
    refreshCourseSubjectOptions(c.subject_id||"");
    refreshCourseClassification(c.subject_id||"",c.subject_type||"basic",c.subject_subtype||"");
    academicSetFormValue(courseForm,"is_active",c.is_active);
    (selectedYear&&selectedYear.terms||[]).forEach(t=>{
      const plan=(c.term_plans||[]).find(p=>p.term_id===t.id)||{};
      academicSetFormValue(courseForm,"weekly_"+t.id,plan.weekly_periods);
      academicSetFormValue(courseForm,"hours_"+t.id,plan.term_hours);
    });
    const h=q("[data-course-form-title]");if(h)h.textContent="แก้ไข "+(c.subject_code?c.subject_code+" ":"")+c.subject_name+" · "+shortGrade(c.grade_label);
    academicScrollToForm(courseForm);
  }));
  if(courseForm)courseForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(courseForm),btn=courseForm.querySelector('button[type="submit"]'),grade=String(fd.get("grade_label")||"").trim();
    const termPlans=(selectedYear&&selectedYear.terms||[]).map(t=>({
      term_id:t.id,
      weekly_periods:String(fd.get("weekly_"+t.id)||"").trim(),
      term_hours:String(fd.get("hours_"+t.id)||"").trim()
    }));
    const numOrNull=v=>String(v||"").trim()===""?null:Number(v);
    let subjectId=String(fd.get("subject_id")||"")||null;
    const subject=(data.subjects||[]).find(x=>x.id===subjectId)||null;
    const requestedType=String(fd.get("subject_type")||subject?.subject_type||"basic");
    const requestedSubtype=String(fd.get("subject_subtype")||"")||null;
    const currentSubtype=subject?.subject_subtype||null;
    const classificationChanged=Boolean(subject)&&(
      requestedType!==String(subject.subject_type||"basic")
      || requestedSubtype!==currentSubtype
    );
    if(classificationChanged&&requestedType==="activity"&&!requestedSubtype){
      toast("กรุณาเลือกประเภทย่อยของกิจกรรม เช่น แนะแนว ลูกเสือ หรือชุมนุม","error");
      return;
    }
    if(classificationChanged&&subject?.subject_type==="basic"&&requestedType!=="basic"){
      const ok=confirm("เปลี่ยนจากรายวิชาพื้นฐานเป็น “"+academicSubjectTypeLabel(requestedType)+"” ?\n\nระบบจะเปลี่ยนเฉพาะรายการของโรงเรียน ไม่แก้คลังกลาง และการตรวจความครบตามหลักสูตรอาจแจ้งว่ารายวิชาพื้นฐานขาด");
      if(!ok)return;
    }
    setBusy(btn,true,"กำลังบันทึก...");
    if(classificationChanged){
      const classRes=await supabase.rpc("lao_update_school_subject_library",{
        p_school_id:school.id,
        p_subject_id:subjectId,
        p_subject_code:subject?.subject_code||null,
        p_name_th:subject?.name_th||subject?.subject_name||"",
        p_learning_area:subject?.learning_area||null,
        p_subject_type:requestedType,
        p_subject_subtype:requestedSubtype
      });
      if(classRes.error){
        setBusy(btn,false);
        toast(classRes.error.message,"error");
        return;
      }
      subjectId=classRes.data?.subject_id||subjectId;
    }
    const res=await supabase.rpc("lao_save_curriculum_course",{
      p_school_id:school.id,p_course_id:courseForm.dataset.id||null,
      p_academic_year_id:String(fd.get("academic_year_id")||"")||null,
      p_program_id:String(fd.get("program_id")||"")||null,
      p_grade_code:academicGradeCode(grade)||null,p_grade_label:grade,
      p_subject_id:subjectId,
      p_annual_hours:numOrNull(fd.get("annual_hours")),
      p_credits:numOrNull(fd.get("credits")),
      p_notes:String(fd.get("notes")||"").trim()||null,
      p_is_active:fd.get("is_active")==="on",p_sort_order:0,
      p_term_plans:termPlans
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    state.academicFilters={grade_label:grade,program_id:String(fd.get("program_id")||"")};
    const gradeCode=academicGradeCode(grade);
    if(academicCurriculumGradeCodes(data).includes(gradeCode))state.academicPresetGrade=gradeCode;
    state.academicPreset=null;
    toast(classificationChanged?"บันทึกประเภทและโครงสร้างเวลาเรียนแล้ว · จัดลำดับอัตโนมัติ":"บันทึกโครงสร้างเวลาเรียนแล้ว · จัดลำดับอัตโนมัติ","success");renderRoute();
  });
}


function assessmentBookIdFromHash(){
  const m=(location.hash||"").match(/^#\/assessment\/([0-9a-f-]{36})/i);
  return m?m[1]:null;
}
function assessmentStatusLabel(status){
  return ({
    not_started:"ยังไม่เริ่ม",
    draft:"ฉบับร่าง",
    submitted:"รอตรวจสอบ",
    approved:"อนุมัติแล้ว",
    returned:"ส่งกลับแก้ไข",
    cancelled:"ยกเลิก"
  })[status]||status||"ยังไม่เริ่ม";
}
function assessmentStatusClass(status){
  return status==="approved"?"success":status==="submitted"?"warning":status==="returned"?"danger":status==="draft"?"neutral":"neutral";
}
function assessmentSelectedYear(data){
  return (data&&data.years||[]).find(y=>y.id===data.selected_year_id)||null;
}
function assessmentSelectedTerm(data){
  const y=assessmentSelectedYear(data);
  return y&&(y.terms||[]).find(t=>t.id===data.selected_term_id)||null;
}
async function loadAssessmentPage(bookId=null){
  const school=currentSchool();
  if(!school)throw new Error("กรุณาเลือกสถานศึกษา");
  const res=await supabase.rpc("lao_assessment_page",{
    p_school_id:school.id,
    p_academic_year_id:state.assessmentYearId||null,
    p_term_id:state.assessmentTermId||null,
    p_book_id:bookId||null
  });
  if(res.error)throw res.error;
  state.assessmentData=res.data||{};
  if(!bookId){
    const curriculumRes=await supabase.rpc("lao_course_curriculum_page",{
      p_school_id:school.id,
      p_academic_year_id:state.assessmentData.selected_year_id||state.assessmentYearId||null,
      p_course_id:null
    });
    state.assessmentData.course_curricula=curriculumRes.error?[]:(curriculumRes.data&&curriculumRes.data.courses||[]);
  }
  if(bookId&&state.assessmentData.book){
    const [outcomeRes,componentOutcomeRes]=await Promise.all([
      supabase.rpc("lao_assessment_outcomes_page",{p_book_id:bookId}),
      supabase.rpc("lao_assessment_component_outcomes",{p_book_id:bookId})
    ]);
    // A failed read must never look like an empty outcome form on the next save.
    if(outcomeRes.error)throw outcomeRes.error;
    const outcomeMap=new Map((outcomeRes.data&&outcomeRes.data.items||[]).map(x=>[x.student_id,x]));
    state.assessmentData.book.students=(state.assessmentData.book.students||[]).map(student=>({
      ...student,
      outcome:outcomeMap.get(student.student_id)||null
    }));
    if(!componentOutcomeRes.error){
      const componentMap=new Map((componentOutcomeRes.data&&componentOutcomeRes.data.items||[]).map(x=>[x.component_id,x]));
      state.assessmentData.book.components=(state.assessmentData.book.components||[]).map(component=>({
        ...component,
        ...(componentMap.get(component.id)||{})
      }));
    }
  }
  state.assessmentYearId=state.assessmentData.selected_year_id||null;
  state.assessmentTermId=state.assessmentData.selected_term_id||null;
  return state.assessmentData;
}
function scoreHundredths(value){
  return Math.round(Number(value)*100);
}
function assessmentResult(total,complete,gradingType){
  if(!complete)return "—";
  if(gradingType==="pass_fail")return total>=50?"ผ":"มผ";
  if(total>=80)return "4";
  if(total>=75)return "3.5";
  if(total>=70)return "3";
  if(total>=65)return "2.5";
  if(total>=60)return "2";
  if(total>=55)return "1.5";
  if(total>=50)return "1";
  return "0";
}
function assessmentScoreValue(student,componentId){
  const row=(student.scores||[]).find(x=>x.component_id===componentId);
  return row&&row.score!=null?Number(row.score):null;
}
function assessmentOutcomeLabel(value){
  return ({excellent:"ดีเยี่ยม",good:"ดี",pass:"ผ่าน",fail:"ไม่ผ่าน"})[value]||"—";
}
function assessmentOutcomeOptions(value){
  return [
    ["","— ยังไม่ระบุ —"],
    ["excellent","ดีเยี่ยม"],
    ["good","ดี"],
    ["pass","ผ่าน"],
    ["fail","ไม่ผ่าน"]
  ].map(([v,label])=>'<option value="'+v+'" '+(v===(value||"")?"selected":"")+'>'+label+'</option>').join("");
}

function assessmentWorkflowStepsHtml(activeStep=1,options={}){
  const steps=[
    [1,"รายวิชาที่ฉันสอน"],
    [2,"โครงสร้างคะแนน"],
    [3,"กิจกรรม/เครื่องมือ"],
    [4,"บันทึกคะแนน"],
    [5,"ตรวจคะแนนขาด"],
    [6,"แก้ตัว/ประเมินซ้ำ"],
    [7,"สรุปผล"],
    [8,"ส่งฝ่ายวิชาการ"],
    [9,"อนุมัติ"]
  ];
  const done=new Set(options.done||[]);
  const attention=new Set(options.attention||[]);
  const locked=new Set(options.locked||[]);
  return '<nav class="assessment-workflow" aria-label="ขั้นตอนการวัดผลและประเมินผล">'+
    steps.map(([no,label])=>{
      const cls=[
        no===activeStep?"current":"",
        done.has(no)?"done":"",
        attention.has(no)?"attention":"",
        locked.has(no)?"locked":""
      ].filter(Boolean).join(" ");
      if(options.listMode&&no===1){
        return '<span class="assessment-workflow-step '+cls+'"><b>'+no+'</b><small>'+esc(label)+'</small></span>';
      }
      if(options.listMode){
        return '<span class="assessment-workflow-step locked"><b>'+no+'</b><small>'+esc(label)+'</small></span>';
      }
      return '<button type="button" class="assessment-workflow-step '+cls+'" data-assessment-go-step="'+no+'"><b>'+(done.has(no)&&no!==activeStep?"✓":no)+'</b><small>'+esc(label)+'</small></button>';
    }).join("")+
  '</nav>';
}
function assessmentComponentCategoryLabel(value){
  return ({
    coursework:"ระหว่างเรียน",
    midterm:"กลางภาค",
    final:"ปลายภาค",
    performance:"ภาระงาน/ปฏิบัติ",
    activity:"กิจกรรม",
    other:"อื่น ๆ"
  })[value]||"รายการประเมิน";
}
function assessmentBookMetrics(book){
  const comps=book&&book.components||[],students=book&&book.students||[];
  const missing=[];
  const results={};
  let filledCells=0,totalCells=students.length*comps.length,completedStudents=0,totalOfCompletedUnits=0;
  students.forEach(student=>{
    let units=0,complete=true;
    const missingLabels=[];
    comps.forEach(comp=>{
      const value=assessmentScoreValue(student,comp.id);
      if(value==null){
        complete=false;
        missingLabels.push(comp.label);
      }else{
        filledCells++;
        units+=scoreHundredths(value);
      }
    });
    if(complete){
      completedStudents++;
      totalOfCompletedUnits+=units;
      const result=assessmentResult(units/100,true,book.grading_type);
      results[result]=(results[result]||0)+1;
    }else{
      missing.push({
        student_id:student.student_id,
        student_no:student.student_no,
        full_name:student.full_name,
        missing_labels:missingLabels
      });
    }
  });
  return {
    totalStudents:students.length,
    completedStudents,
    missingStudents:missing.length,
    missing,
    filledCells,totalCells,
    scorePercent:totalCells?Math.round(filledCells*100/totalCells):0,
    average:completedStudents?totalOfCompletedUnits/(100*completedStudents):null,
    results,
    ready:students.length>0&&missing.length===0
  };
}
function assessmentStructurePanelHtml(comps,subjectType){
  const total=comps.reduce((sum,c)=>sum+Number(c.max_score||0),0);
  return '<details class="panel assessment-workflow-panel" id="assessment-step-2">'+
    '<summary><div><b>2</b><span><strong>โครงสร้างคะแนน</strong><small>ดูโครงสร้างที่อนุมัติแล้วก่อนเริ่มเก็บคะแนน</small></span></div><em>'+Number(total).toLocaleString("th-TH",{maximumFractionDigits:2})+' คะแนน</em></summary>'+
    '<div class="assessment-workflow-panel-body">'+
      '<div class="assessment-structure-grid">'+comps.map(c=>{
        const codes=(c.outcome_codes||[]).filter(Boolean);
        return '<article><div><strong>'+esc(c.label)+'</strong><span>'+Number(c.max_score||0).toLocaleString("th-TH",{maximumFractionDigits:2})+' คะแนน</span></div>'+
          '<small>'+esc(assessmentComponentCategoryLabel(c.component_category))+(c.unit_no?' · หน่วย '+esc(c.unit_no):'')+'</small>'+
          (codes.length?'<p>ตชว./ผล '+codes.map(esc).join(" · ")+'</p>':'')+
        '</article>';
      }).join("")+'</div>'+
      '<div class="assessment-structure-total"><span>รวม</span><strong>'+Number(total).toLocaleString("th-TH",{maximumFractionDigits:2})+' คะแนน</strong><small>'+(subjectType==="activity"?"กิจกรรมพัฒนาผู้เรียน":"มาจากหลักสูตรรายวิชาที่ผ่านการอนุมัติ")+'</small></div>'+
    '</div>'+
  '</details>';
}
function assessmentActivityPanelHtml(comps){
  return '<details class="panel assessment-workflow-panel" id="assessment-step-3">'+
    '<summary><div><b>3</b><span><strong>กิจกรรม / เครื่องมือ</strong><small>แต่ละคะแนนมาจากกิจกรรมหรือเครื่องมือใด และวัดตัวชี้วัดอะไร</small></span></div><em>'+comps.length.toLocaleString("th-TH")+' รายการ</em></summary>'+
    '<div class="assessment-workflow-panel-body"><div class="assessment-tool-list">'+
      comps.map((c,index)=>{
        const codes=(c.outcome_codes||[]).filter(Boolean);
        return '<article><span class="assessment-tool-no">'+(index+1).toLocaleString("th-TH")+'</span><div><strong>'+esc(c.label)+'</strong>'+
          '<small>'+esc(c.assessment_method||assessmentComponentCategoryLabel(c.component_category))+(c.evidence?' · หลักฐาน: '+esc(c.evidence):'')+'</small>'+
          (codes.length?'<div class="assessment-tool-outcomes">'+codes.map(code=>'<span>'+esc(code)+'</span>').join("")+'</div>':'')+
        '</div><b>'+Number(c.max_score||0).toLocaleString("th-TH",{maximumFractionDigits:2})+'</b></article>';
      }).join("")+
    '</div></div>'+
  '</details>';
}
function assessmentMissingPanelHtml(metrics){
  const missing=Array.isArray(metrics&&metrics.missing)?metrics.missing:[];
  const missingStudents=Number(metrics&&metrics.missingStudents||missing.length||0);
  return '<details class="panel assessment-workflow-panel '+(missingStudents?"attention":"ready")+'" id="assessment-step-5" '+(missingStudents?"open":"")+'>'+
    '<summary><div><b>5</b><span><strong>ตรวจคะแนนขาด</strong><small>'+(missingStudents?"ยังมีนักเรียนที่คะแนนไม่ครบ":"คะแนนครบทุกคนแล้ว")+'</small></span></div><em>'+missingStudents.toLocaleString("th-TH")+' คน</em></summary>'+
    '<div class="assessment-workflow-panel-body">'+
      (missingStudents
        ?'<div class="assessment-missing-list">'+missing.map(row=>{
          const labels=Array.isArray(row&&row.missing_labels)?row.missing_labels:[];
          return '<article><span>'+esc(row&&row.student_no||"—")+'</span><div><strong>'+esc(row&&row.full_name||"—")+'</strong><small>ขาด '+labels.length.toLocaleString("th-TH")+' รายการ</small><p>'+labels.map(x=>'<em>'+esc(x)+'</em>').join("")+'</p></div></article>';
        }).join("")+'</div>'
        :'<div class="assessment-workflow-ok"><span>✓</span><div><strong>คะแนนครบแล้ว</strong><p>สามารถตรวจสรุปผลและเตรียมส่งฝ่ายวิชาการได้</p></div></div>')+
    '</div>'+
  '</details>';
}
function assessmentReassessmentPanelHtml(metrics){
  return '<details class="panel assessment-workflow-panel" id="assessment-step-6">'+
    '<summary><div><b>6</b><span><strong>แก้ตัว / ประเมินซ้ำ</strong><small>ใช้เมื่อมีผู้เรียนต้องได้รับการประเมินเพิ่มเติมหลังตรวจคะแนนครบ</small></span></div><em>ตามกรณี</em></summary>'+
    '<div class="assessment-workflow-panel-body">'+
      '<div class="assessment-reassessment-empty"><span>↻</span><div><strong>ยังไม่มีรายการแก้ตัวหรือประเมินซ้ำ</strong><p>ขั้นนี้ไม่บังคับสำหรับทุกคน และจะใช้เฉพาะกรณีที่ครูต้องประเมินผู้เรียนเพิ่มเติม โดยไม่ถือว่าคะแนนว่างคือคะแนนศูนย์</p></div></div>'+
      (metrics.missingStudents?'<div class="notice warning">กรุณาจัดการ “คะแนนขาด” ในขั้นที่ 5 ให้ครบก่อนพิจารณาแก้ตัว/ประเมินซ้ำ</div>':'')+
    '</div>'+
  '</details>';
}
function assessmentSummaryPanelHtml(book,metrics){
  const resultEntries=Object.entries(metrics.results);
  return '<details class="panel assessment-workflow-panel '+(metrics.ready?"ready":"")+'" id="assessment-step-7" '+(metrics.ready?"open":"")+'>'+
    '<summary><div><b>7</b><span><strong>สรุปผล</strong><small>ตรวจภาพรวมก่อนส่งฝ่ายวิชาการ</small></span></div><em>'+metrics.completedStudents.toLocaleString("th-TH")+'/'+metrics.totalStudents.toLocaleString("th-TH")+' คน</em></summary>'+
    '<div class="assessment-workflow-panel-body">'+
      '<div class="assessment-summary-kpis">'+
        '<article><small>คะแนนครบ</small><strong>'+metrics.completedStudents.toLocaleString("th-TH")+'/'+metrics.totalStudents.toLocaleString("th-TH")+'</strong></article>'+
        '<article><small>ความครบถ้วนช่องคะแนน</small><strong>'+metrics.scorePercent.toLocaleString("th-TH")+'%</strong></article>'+
        '<article><small>คะแนนเฉลี่ย*</small><strong>'+(metrics.average==null?"—":metrics.average.toLocaleString("th-TH",{maximumFractionDigits:2}))+'</strong></article>'+
        '<article><small>พร้อมส่ง</small><strong>'+(metrics.ready?"พร้อม":"ยัง")+'</strong></article>'+
      '</div>'+
      (resultEntries.length?'<div class="assessment-result-summary">'+resultEntries.map(([label,count])=>'<span><b>'+esc(label)+'</b>'+Number(count).toLocaleString("th-TH")+' คน</span>').join("")+'</div>':'')+
      '<small class="assessment-summary-footnote">* คำนวณจากนักเรียนที่มีคะแนนครบทุกองค์ประกอบแล้ว</small>'+
    '</div>'+
  '</details>';
}
function assessmentSubmitPanelHtml(book,metrics,editable){
  const sent=book.status==="submitted"||book.status==="approved";
  return '<details class="panel assessment-workflow-panel '+(sent?"ready":"")+'" id="assessment-step-8" '+(book.status==="submitted"?"open":"")+'>'+
    '<summary><div><b>8</b><span><strong>ส่งฝ่ายวิชาการ</strong><small>ยืนยันผลหลังตรวจความครบถ้วนแล้ว</small></span></div><em>'+(sent?"ส่งแล้ว":metrics.ready?"พร้อมส่ง":"ยังไม่พร้อม")+'</em></summary>'+
    '<div class="assessment-workflow-panel-body">'+
      (sent
        ?'<div class="assessment-workflow-ok"><span>✓</span><div><strong>ส่งฝ่ายวิชาการแล้ว</strong><p>ข้อมูลถูกล็อกเพื่อรอการตรวจสอบ</p></div></div>'
        :metrics.ready&&editable
          ?'<div class="assessment-submit-card"><div><strong>ตรวจครบแล้ว พร้อมส่งผล</strong><p>หลังส่ง ครูจะไม่สามารถแก้คะแนนจนกว่าฝ่ายวิชาการจะส่งกลับ</p></div><button type="button" class="primary-btn" data-assessment-save="submit">ส่งฝ่ายวิชาการ</button></div>'
          :'<div class="notice warning">ยังส่งไม่ได้ กรุณาตรวจคะแนนขาดในขั้นที่ 5 ให้ครบก่อน</div>')+
    '</div>'+
  '</details>';
}
function assessmentApprovalPanelHtml(book,reviewable){
  return '<details class="panel assessment-workflow-panel '+(book.status==="approved"?"ready":"")+'" id="assessment-step-9" '+((reviewable||book.status==="approved")?"open":"")+'>'+
    '<summary><div><b>9</b><span><strong>อนุมัติ</strong><small>ฝ่ายวิชาการตรวจและอนุมัติผลการเรียน</small></span></div><em>'+esc(assessmentStatusLabel(book.status))+'</em></summary>'+
    '<div class="assessment-workflow-panel-body">'+
      (book.status==="approved"
        ?'<div class="assessment-workflow-ok"><span>✓</span><div><strong>อนุมัติผลการเรียนแล้ว</strong><p>ผลการเรียนพร้อมนำไปใช้ในเอกสารและรายงานที่เกี่ยวข้อง</p></div></div>'
        :reviewable
          ?'<div class="assessment-approval-card"><div><strong>รอการตัดสินใจของฝ่ายวิชาการ</strong><p>ตรวจคะแนน ผลรวม และข้อมูลประกอบก่อนอนุมัติหรือส่งกลับ</p></div><div><button type="button" class="secondary-btn danger-text" data-assessment-review="returned">ส่งกลับแก้ไข</button><button type="button" class="primary-btn" data-assessment-review="approved">อนุมัติผลการเรียน</button></div></div>'
          :'<div class="assessment-reassessment-empty"><span>🔒</span><div><strong>ยังไม่ถึงขั้นอนุมัติ</strong><p>ต้องส่งฝ่ายวิชาการในขั้นที่ 8 ก่อน</p></div></div>')+
    '</div>'+
  '</details>';
}
function assessmentListHtml(data){
  const year=assessmentSelectedYear(data),term=assessmentSelectedTerm(data);
  const years=data.years||[],items=data.items||[],stats=data.stats||{};
  const curriculumByCourse=new Map((data.course_curricula||[]).map(x=>[x.course_id,x]));
  const yearOptions=years.map(y=>'<option value="'+esc(y.id)+'" '+(y.id===data.selected_year_id?"selected":"")+'>'+esc(y.year_be)+(y.is_current?" · ปัจจุบัน":"")+'</option>').join("");
  const termOptions=(year&&year.terms||[]).map(t=>'<option value="'+esc(t.id)+'" '+(t.id===data.selected_term_id?"selected":"")+'>'+esc(t.name||("ภาคเรียนที่ "+t.term_no))+(t.is_current?" · ปัจจุบัน":"")+'</option>').join("");
  const cards=items.map(item=>{
    const total=Number(item.student_count||0),done=Number(item.completed_student_count||0);
    const pct=total?Math.min(100,Math.round(done*100/total)):0;
    const status=item.status||"not_started";
    const program=item.program_code||"";
    return '<article class="assessment-course-card '+esc(status)+'">'+
      '<div class="assessment-course-main"><div class="assessment-course-title"><span class="assessment-course-icon">📘</span><div><strong>'+esc((item.subject_code?item.subject_code+" · ":"")+item.subject_name)+'</strong><small>'+esc(item.class_short)+(program?' · '+esc(program):'')+' · '+esc(item.personnel_name||"")+'</small></div></div>'+
      '<span class="pill '+assessmentStatusClass(status)+'">'+esc(assessmentStatusLabel(status))+'</span></div>'+
      '<div class="assessment-progress"><div><span>ความพร้อมของคะแนน</span><strong>'+done+'/'+total+' คน</strong></div><div><i style="width:'+pct+'%"></i></div></div>'+
      (item.review_note?'<div class="assessment-return-note">↩ '+esc(item.review_note)+'</div>':'')+
      (()=>{
        const curriculum=curriculumByCourse.get(item.course_id)||null;
        const curriculumStatus=curriculum&&curriculum.curriculum_status||"not_started";
        if(item.book_id)return '<div class="assessment-course-actions"><a class="primary-btn compact-btn" href="#/assessment/'+esc(item.book_id)+'">'+(status==="approved"?"ดูผลที่อนุมัติ":"เปิดขั้นตอนการวัดผล")+' →</a></div>';
        if(item.subject_type==="activity")return '<div class="assessment-course-source"><span>✓ กิจกรรมพัฒนาผู้เรียนใช้เกณฑ์กิจกรรม (ผ/มผ)</span></div><div class="assessment-course-actions"><button type="button" class="primary-btn compact-btn" data-assessment-start="'+esc(item.workload_item_id)+'">เริ่มขั้นตอนการประเมิน →</button></div>';
        if(curriculumStatus==="approved")return '<div class="assessment-course-source"><span>✓ โครงสร้างคะแนนผ่านการอนุมัติแล้ว</span></div><div class="assessment-course-actions"><button type="button" class="primary-btn compact-btn" data-assessment-start="'+esc(item.workload_item_id)+'">เริ่มขั้นตอนการวัดผล →</button></div>';
        const label=curriculumStatus==="submitted"?"โครงสร้างรายวิชารอตรวจ":curriculumStatus==="returned"?"โครงสร้างรายวิชาถูกส่งกลับ":curriculumStatus==="draft"?"โครงสร้างรายวิชายังเป็นร่าง":"ยังไม่ได้จัดทำโครงสร้างรายวิชา";
        const actionLabel=curriculumStatus==="submitted"?"เปิดดู":curriculumStatus==="returned"?"แก้ไข":"จัดทำ";
        return '<div class="assessment-course-source attention"><span>! '+esc(label)+'</span><small>ต้องอนุมัติโครงสร้างคะแนนก่อนเข้าสู่ขั้นตอนบันทึกคะแนน</small></div><div class="assessment-course-actions"><a class="secondary-btn compact-btn" href="#/academics/my-courses/'+esc(item.course_id)+'">'+esc(actionLabel)+'โครงสร้าง →</a></div>';
      })()+
    '</article>';
  }).join("");
  return '<section class="assessment-page assessment-workflow-page">'+
    '<section class="assessment-hero panel"><div><p class="eyebrow">TEACHER ASSESSMENT WORKFLOW</p><h2>การวัดผลรายวิชา</h2><p>ทำตามลำดับจากรายวิชาที่สอนจนถึงอนุมัติผล ระบบจะพาไปทีละขั้นและตรวจความครบถ้วนให้</p></div><div class="assessment-period-controls"><label>ปีการศึกษา<select data-assessment-year>'+yearOptions+'</select></label><label>ภาคเรียน<select data-assessment-term>'+termOptions+'</select></label></div></section>'+
    assessmentWorkflowStepsHtml(1,{listMode:true})+
    '<section class="assessment-kpis">'+
      '<article><small>รายวิชา/ห้อง</small><strong>'+items.length.toLocaleString("th-TH")+'</strong></article>'+
      '<article><small>รอฝ่ายวิชาการ</small><strong>'+Number(stats.submitted||0).toLocaleString("th-TH")+'</strong></article>'+
      '<article><small>ส่งกลับแก้ไข</small><strong>'+Number(stats.returned||0).toLocaleString("th-TH")+'</strong></article>'+
      '<article><small>อนุมัติแล้ว</small><strong>'+Number(stats.approved||0).toLocaleString("th-TH")+'</strong></article>'+
    '</section>'+
    '<section class="assessment-list-heading"><div><strong>① รายวิชาที่ฉันสอน</strong><small>เลือกรายวิชาหรือห้องที่ต้องการดำเนินการ</small></div></section>'+
    (items.length
      ?'<section class="assessment-course-grid">'+cards+'</section>'
      :'<section class="panel"><div class="empty-state compact-empty"><div class="empty-icon">📘</div><h3>ยังไม่มีรายวิชาที่พร้อมดำเนินการ</h3><p>รายการจะปรากฏเมื่อภาระงานสอนของภาคเรียนนี้ได้รับการอนุมัติแล้ว</p><a class="secondary-btn" href="#/academics/workload">ดูภาระงานสอน</a></div></section>')+
  '</section>';
}
function assessmentBookHtml(data){
  const b=data.book;
  if(!b)return '<section class="panel"><div class="notice danger">ไม่พบสมุดวัดผล</div></section>';
  const comps=b.components||[],students=b.students||[];
  const year=assessmentSelectedYear(data),term=assessmentSelectedTerm(data),school=currentSchool();
  const editable=(b.status==="draft"||b.status==="returned")&&(b.personnel_id===data.own_personnel_id||data.can_manage);
  const reviewable=b.status==="submitted"&&data.can_approve;
  const metrics=assessmentBookMetrics(b);
  const activeStep=reviewable?9:b.status==="approved"?9:b.status==="submitted"?8:4;
  const doneSteps=[1];
  if(comps.length)doneSteps.push(2,3);
  if(metrics.filledCells>0)doneSteps.push(4);
  if(metrics.ready)doneSteps.push(5,7);
  if(b.status==="submitted"||b.status==="approved")doneSteps.push(8);
  if(b.status==="approved")doneSteps.push(9);
  const attentionSteps=[];
  if(metrics.missingStudents)attentionSteps.push(5);
  if(b.status==="returned")attentionSteps.push(8);
  const compHeads=comps.map(c=>{
    const codes=(c.outcome_codes||[]).filter(Boolean);
    const shown=codes.slice(0,3);
    const extra=Math.max(0,codes.length-shown.length);
    const detail=(c.outcomes||[]).map(o=>(o.code||"")+(o.description?": "+o.description:"")).join("\n");
    return '<th><span>'+esc(c.label)+'</span><small>เต็ม '+Number(c.max_score).toLocaleString("th-TH")+'</small>'+
      (codes.length?'<em class="assessment-component-outcomes" title="'+esc(detail)+'">ตชว. '+shown.map(esc).join(" · ")+(extra?" +"+extra:"")+'</em>':'')+
    '</th>';
  }).join("");
  const studentRows=students.map((s,idx)=>{
    let units=0,complete=true;
    const cells=comps.map(c=>{
      const value=assessmentScoreValue(s,c.id);
      if(value==null)complete=false; else units+=scoreHundredths(value);
      return '<td class="assessment-score-cell">'+
        (editable
          ?'<input type="number" min="0" max="'+esc(c.max_score)+'" step="0.01" value="'+(value==null?"":esc(value))+'" data-assessment-score data-student="'+esc(s.student_id)+'" data-component="'+esc(c.id)+'" data-max="'+esc(c.max_score)+'" aria-label="'+esc(c.label+" "+s.full_name)+'">'
          :'<strong>'+(value==null?"—":Number(value).toLocaleString("th-TH",{maximumFractionDigits:2}))+'</strong>')+
      '</td>';
    }).join("");
    const result=assessmentResult(units/100,complete,b.grading_type);
    return {no:Number(s.class_no||idx+1),html:'<tr data-assessment-student-row="'+esc(s.student_id)+'"><td class="assessment-no">'+esc(s.class_no||idx+1)+'</td><td class="assessment-student-name">'+esc(s.full_name)+'</td>'+cells+'<td class="assessment-total" data-assessment-total>'+ (complete?(units/100).toLocaleString("th-TH",{maximumFractionDigits:2}):"—") +'</td><td class="assessment-result" data-assessment-result>'+esc(result)+'</td></tr>'};
  });
  // คนย้ายออกแสดงตามเลขที่เดิม แต่ไม่มีช่องคะแนนและไม่นับในการตรวจความครบ
  const movedRows=(b.moved_students||[]).map(m=>({no:Number(m.class_no),html:'<tr class="assessment-moved-row"><td class="assessment-no">'+esc(m.class_no)+'</td><td class="assessment-student-name">'+esc(m.full_name)+'</td><td colspan="'+(comps.length+2)+'">ย้ายออก/ไม่พบใน LEC</td></tr>'}));
  const rows=studentRows.concat(movedRows).sort((x,y)=>x.no-y.no).map(r=>r.html).join("");
  const statusInfo=b.status==="returned"&&b.review_note?'<div class="notice danger"><strong>ฝ่ายวิชาการส่งกลับให้แก้ไข</strong><br>'+esc(b.review_note)+'</div>':"";
  const program=b.program_code?'<span>'+esc(b.program_code)+'</span>':"";
  const outcomeRows=b.subject_type==="activity"?"":students.map((s,idx)=>{
    const outcome=s.outcome||{};
    return '<tr><td class="assessment-no">'+esc(s.class_no||idx+1)+'</td><td class="assessment-student-name">'+esc(s.full_name)+'</td>'+
      '<td>'+(editable?'<select data-assessment-reading data-student="'+esc(s.student_id)+'">'+assessmentOutcomeOptions(outcome.reading_level)+'</select>':'<strong>'+assessmentOutcomeLabel(outcome.reading_level)+'</strong>')+'</td>'+
      '<td>'+(editable?'<select data-assessment-attribute data-student="'+esc(s.student_id)+'">'+assessmentOutcomeOptions(outcome.attribute_level)+'</select>':'<strong>'+assessmentOutcomeLabel(outcome.attribute_level)+'</strong>')+'</td>'+
      '<td>'+(editable?'<input type="text" maxlength="500" value="'+esc(outcome.teacher_comment||"")+'" data-assessment-comment data-student="'+esc(s.student_id)+'" placeholder="ถ้ามี">':'<span>'+esc(outcome.teacher_comment||"—")+'</span>')+'</td></tr>';
  }).join("");
  const outcomesHtml=b.subject_type==="activity"?"":'<details class="panel assessment-outcomes"><summary><div><strong>ข้อมูลประกอบผลการเรียน</strong><small>อ่าน คิดวิเคราะห์ และเขียน · คุณลักษณะอันพึงประสงค์</small></div><span>เปิดรายการ</span></summary><div class="assessment-outcomes-wrap"><table><thead><tr><th>เลขที่</th><th>ชื่อ–สกุล</th><th>อ่าน คิดวิเคราะห์ และเขียน</th><th>คุณลักษณะอันพึงประสงค์</th><th>ความเห็นครู</th></tr></thead><tbody>'+outcomeRows+'</tbody></table></div></details>';
  const printHeading='<header class="assessment-print-heading"><h1>แบบบันทึกผลการเรียนประจำรายวิชา (ปพ.5)</h1><p>'+esc(school&&school.name_th||"")+'</p><div><span>ปีการศึกษา '+esc(year&&year.year_be||"—")+'</span><span>'+esc(term&&term.name||"")+'</span><span>'+esc(b.class_short)+'</span></div><strong>'+esc((b.subject_code?b.subject_code+" · ":"")+b.subject_name)+'</strong><small>ครูผู้สอน '+esc(b.personnel_name||"")+'</small></header>';
  return '<section class="assessment-page assessment-book-page assessment-workflow-page">'+
    printHeading+
    '<section class="assessment-book-head panel"><div class="assessment-book-title"><a class="assessment-back" href="#/assessment">←</a><div><p class="eyebrow">ASSESSMENT WORKSPACE</p><h2>'+esc((b.subject_code?b.subject_code+" · ":"")+b.subject_name)+'</h2><p>'+esc(b.class_short)+(program?' · '+program:'')+' · ครูผู้สอน '+esc(b.personnel_name||"")+'</p></div></div><div class="assessment-book-head-actions"><span class="pill '+assessmentStatusClass(b.status)+'">'+esc(assessmentStatusLabel(b.status))+'</span><button type="button" class="secondary-btn compact-btn" data-assessment-print>พิมพ์ ปพ.5</button></div></section>'+
    assessmentWorkflowStepsHtml(activeStep,{done:doneSteps,attention:attentionSteps})+
    statusInfo+
    '<form id="assessment-book-form" class="assessment-book-form" data-book-id="'+esc(b.id)+'" data-grading-type="'+esc(b.grading_type)+'">'+
      assessmentStructurePanelHtml(comps,b.subject_type)+
      assessmentActivityPanelHtml(comps)+
      '<details class="panel assessment-workflow-panel assessment-score-workspace" id="assessment-step-4" open><summary><div><b>4</b><span><strong>บันทึกคะแนน</strong><small>กรอกคะแนนตามกิจกรรม/เครื่องมือที่กำหนดไว้</small></span></div><em>'+metrics.scorePercent.toLocaleString("th-TH")+'%</em></summary><div class="assessment-workflow-panel-body">'+
        '<div class="assessment-table-head"><div><h3>คะแนนนักเรียน</h3><p>'+(b.grading_type==="pass_fail"?"กิจกรรมพัฒนาผู้เรียน · ผ่านเมื่อคะแนนรวมตั้งแต่ 50":"คะแนนตามโครงสร้างที่อนุมัติแล้ว · ช่องว่างหมายถึงยังไม่มีคะแนน ไม่ใช่ศูนย์")+'</p></div><span>'+students.length.toLocaleString("th-TH")+' คน</span></div>'+
        '<div class="assessment-table-wrap"><table class="assessment-score-table"><thead><tr><th>เลขที่</th><th>ชื่อ–สกุล</th>'+compHeads+'<th>รวม</th><th>ผล</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
        (editable?'<div class="assessment-draft-action"><span><label><input type="checkbox" data-auto-grade-draft> บันทึกร่างอัตโนมัติ</label><small data-grade-status role="status"> บันทึกร่างก่อนออกจากสมุดวัดผล</small></span><button type="button" class="secondary-btn" data-assessment-save="draft">บันทึกร่าง</button></div>':'')+
      '</div></details>'+
      assessmentMissingPanelHtml(metrics)+
      assessmentReassessmentPanelHtml(metrics)+
      assessmentSummaryPanelHtml(b,metrics)+
      outcomesHtml+
      '<details class="panel assessment-workflow-panel assessment-note-workflow"><summary><div><span class="assessment-note-icon">✎</span><span><strong>หมายเหตุประกอบ</strong><small>ข้อมูลเพิ่มเติมสำหรับฝ่ายวิชาการ (ถ้ามี)</small></span></div><em>ไม่บังคับ</em></summary><div class="assessment-workflow-panel-body"><label class="assessment-note-field">หมายเหตุ<textarea name="note" rows="2" '+(editable?"":"readonly")+' placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)">'+esc(b.note||"")+'</textarea></label></div></details>'+
      assessmentSubmitPanelHtml(b,metrics,editable)+
      assessmentApprovalPanelHtml(b,reviewable)+
    '</form>'+
  '</section>';
}
async function assessmentHtml(){
  if(!canViewAcademic())return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>ไม่มีสิทธิ์เข้าถึงงานวัดผล</h3></div></section>';
  const bookId=assessmentBookIdFromHash();
  const data=await loadAssessmentPage(bookId);
  return bookId?assessmentBookHtml(data):assessmentListHtml(data);
}
function assessmentRefreshRow(row){
  const form=q("#assessment-book-form");if(!row||!form)return;
  const grading=form.dataset.gradingType||"grade8";
  const inputs=qa("[data-assessment-score]",row);
  let units=0,complete=true;
  inputs.forEach(input=>{
    if(input.value===""){complete=false;return;}
    const n=Number(input.value);
    if(input.validity?.valid===false||!Number.isFinite(n)){complete=false;return;}
    units+=scoreHundredths(n);
  });
  const totalEl=q("[data-assessment-total]",row),resultEl=q("[data-assessment-result]",row);
  if(totalEl)totalEl.textContent=complete?(units/100).toLocaleString("th-TH",{maximumFractionDigits:2}):"—";
  if(resultEl)resultEl.textContent=assessmentResult(units/100,complete,grading);
}
function bindGradeDraft(form){
  const auto=q("[data-auto-grade-draft]",form),status=q("[data-grade-status]",form);
  const stillOpen=()=>form.isConnected&&!form.dataset.discarded&&form===q("#assessment-book-form");
  const report=message=>{if(status)status.textContent=" "+message;};
  let timer,revision=0,saving=false;
  function schedule(){
    clearTimeout(timer);
    if(!auto?.checked||!form.dataset.unsaved||saving)return;
    timer=setTimeout(()=>{if(stillOpen())void save("draft");},2200);
  }
  form.addEventListener("input",e=>{
    if(e.target===auto)return;
    revision++;
    form.dataset.unsaved="1";
    report("มีการแก้ไขที่ยังไม่บันทึก");
    schedule();
  });
  auto?.addEventListener("change",schedule);
  form.addEventListener("submit",e=>e.preventDefault());
  form.addEventListener("click",e=>{
    const button=e.target.closest("[data-assessment-save]");
    if(button)void save(button.dataset.assessmentSave,button);
  });
  async function save(action,btn=null){
    if(saving||!stillOpen())return;
    const submit=action==="submit";
    if(!form.checkValidity()){
      report("ตรวจคะแนนให้อยู่ในช่วงที่กำหนดและมีทศนิยมไม่เกิน 2 ตำแหน่ง");
      if(btn)form.reportValidity();
      return;
    }
    if(submit&&!confirm("ยืนยันส่งผลการเรียนให้ฝ่ายวิชาการตรวจสอบ? หลังส่งแล้วจะล็อกการแก้ไขจนกว่าจะถูกส่งกลับ"))return;
    clearTimeout(timer);
    const scores=qa("[data-assessment-score]",form).map(input=>({
      student_id:input.dataset.student,
      component_id:input.dataset.component,
      score:input.value===""?null:Number(input.value)
    }));
    const outcomesByStudent=new Map();
    qa("[data-assessment-reading],[data-assessment-attribute],[data-assessment-comment]",form).forEach(input=>{
      const studentId=input.dataset.student;
      if(!studentId)return;
      if(!outcomesByStudent.has(studentId))outcomesByStudent.set(studentId,{student_id:studentId,reading_level:null,attribute_level:null,teacher_comment:null});
      const row=outcomesByStudent.get(studentId);
      if(input.hasAttribute("data-assessment-reading"))row.reading_level=input.value||null;
      else if(input.hasAttribute("data-assessment-attribute"))row.attribute_level=input.value||null;
      else if(input.hasAttribute("data-assessment-comment"))row.teacher_comment=String(input.value||"").trim()||null;
    });
    const fd=new FormData(form);
    const sentRevision=revision;
    const controls=qa("[data-assessment-save]:not(:disabled)",form);
    saving=true;
    form.dataset.saving="1";
    controls.forEach(b=>b.disabled=true);
    if(submit)form.inert=true;
    if(btn)setBusy(btn,true,submit?"กำลังส่ง...":"กำลังบันทึก...");
    report("กำลังบันทึก...");
    let saved=false;
    try{
      const res=await supabase.rpc("lao_save_assessment_bundle",{
        p_book_id:form.dataset.bookId,
        p_scores:scores,
        p_outcomes:Array.from(outcomesByStudent.values()),
        p_note:String(fd.get("note")||"").trim()||null,
        p_action:action
      });
      if(res.error)throw res.error;
      saved=true;
      if(!stillOpen()||sentRevision!==revision)return;
      delete form.dataset.unsaved;
      report("บันทึกแล้ว "+new Date().toLocaleTimeString("th-TH"));
      if(btn){
        toast(submit?"ส่งฝ่ายวิชาการแล้ว":"บันทึกร่างแล้ว","success");
        form.inert=true;
        await renderRoute();
      }else{
        // Refresh summaries and submit availability without replacing teachers' inputs.
        const book=state.assessmentData?.book;
        if(!book||book.id!==form.dataset.bookId)return;
        const rows=new Map();
        for(const item of scores){
          if(!rows.has(item.student_id))rows.set(item.student_id,[]);
          rows.get(item.student_id).push(item);
        }
        const snapshot={...book,students:book.students.map(st=>({...st,scores:rows.get(st.student_id)||[]}))};
        const metrics=assessmentBookMetrics(snapshot);
        for(const [step,html] of [[5,assessmentMissingPanelHtml(metrics)],[6,assessmentReassessmentPanelHtml(metrics)],[7,assessmentSummaryPanelHtml(snapshot,metrics)],[8,assessmentSubmitPanelHtml(snapshot,metrics,true)]]){
          const panel=q("#assessment-step-"+step,form);
          if(!panel)continue;
          const open=panel.open;
          panel.outerHTML=html;
          const updated=q("#assessment-step-"+step,form);
          if(updated)updated.open=open;
        }
      }
    }catch(error){
      if(!stillOpen())return;
      if(saved){report("บันทึกแล้ว กรุณาโหลดใหม่เพื่อตรวจผลสรุป");return;}
      report("ยังไม่ยืนยันการบันทึก กรุณาตรวจสอบแล้วลองอีกครั้ง");
      toast(error.message||"ไม่สามารถบันทึกคะแนนได้","error");
    }finally{
      saving=false;
      delete form.dataset.saving;
      form.inert=false;
      if(btn)setBusy(btn,false);
      controls.forEach(b=>b.disabled=false);
      if(stillOpen()&&revision!==sentRevision)schedule();
    }
  }
}
function bindAssessment(){
  qa("[data-assessment-go-step]").forEach(btn=>btn.addEventListener("click",()=>{
    const step=Number(btn.dataset.assessmentGoStep||0);
    if(step===1){location.hash="#/assessment";return;}
    const target=q("#assessment-step-"+step);
    if(!target)return;
    if(target.tagName==="DETAILS")target.open=true;
    target.scrollIntoView({behavior:"smooth",block:"start"});
    qa("[data-assessment-go-step]").forEach(x=>x.classList.toggle("current",x===btn));
  }));
  q("[data-assessment-year]")?.addEventListener("change",e=>{
    state.assessmentYearId=e.currentTarget.value||null;
    state.assessmentTermId=null;
    location.hash="#/assessment";
    renderRoute();
  });
  q("[data-assessment-term]")?.addEventListener("change",e=>{
    state.assessmentTermId=e.currentTarget.value||null;
    location.hash="#/assessment";
    renderRoute();
  });
  qa("[data-assessment-start]").forEach(btn=>btn.addEventListener("click",async()=>{
    const school=currentSchool();if(!school)return;
    setBusy(btn,true,"กำลังเตรียม...");
    const res=await supabase.rpc("lao_ensure_assessment_book",{
      p_school_id:school.id,
      p_workload_item_id:btn.dataset.assessmentStart
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    location.hash="#/assessment/"+res.data.id;
  }));
  qa("[data-assessment-score]").forEach(input=>{
    input.addEventListener("input",()=>{
      const max=Number(input.dataset.max||0),value=Number(input.value);
      if(input.value!==""&&Number.isFinite(value)){
        if(value<0)input.value="0";
        if(max&&value>max)input.value=String(max);
      }
      assessmentRefreshRow(input.closest("tr"));
    });
  });
  const bookForm=q("#assessment-book-form");
  if(bookForm&&q("[data-assessment-save]",bookForm))bindGradeDraft(bookForm);
  qa("[data-assessment-review]").forEach(btn=>btn.addEventListener("click",async()=>{
    const decision=btn.dataset.assessmentReview;
    let note=null;
    if(decision==="returned"){
      note=prompt("ระบุสิ่งที่ต้องแก้ไขก่อนส่งกลับ")||"";
      if(!note.trim())return;
    }else if(!confirm("ยืนยันอนุมัติผลการเรียนและ ปพ.5 รายการนี้?"))return;
    setBusy(btn,true,decision==="approved"?"กำลังอนุมัติ...":"กำลังส่งกลับ...");
    const res=await supabase.rpc("lao_review_assessment_book",{
      p_book_id:q("#assessment-book-form").dataset.bookId,
      p_decision:decision,
      p_review_note:note
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast(decision==="approved"?"อนุมัติผลการเรียนแล้ว":"ส่งกลับให้ครูแก้ไขแล้ว","success");
    renderRoute();
  }));
  bindPp5Print();
}
// ปพ.5: สร้างจากสมุดวัดผลที่บันทึกแล้ว เวลาเรียนมาจากการเช็กชื่อ (เฉพาะภาคเรียนปัจจุบัน)
function pp5Html(data,attendance){
  const b=data.book,school=currentSchool(),year=assessmentSelectedYear(data),term=assessmentSelectedTerm(data);
  const comps=b.components||[],students=b.students||[],activity=b.subject_type==="activity";
  const metrics=assessmentBookMetrics(b);
  const n=v=>Number(v).toLocaleString("th-TH",{maximumFractionDigits:2});
  const table=(head,rows)=>'<table'+(head[1]==="ชื่อ–สกุล"?' class="pp5-names"':'')+'><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join("")+'</tr></thead><tbody>'+
    rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join("")+'</tr>').join("")+'</tbody></table>';
  const head='<header><h1>แบบบันทึกผลการพัฒนาคุณภาพผู้เรียน (ปพ.5)</h1><p>'+esc(school&&school.name_th||"")+'</p>'+
    '<p>ปีการศึกษา '+esc(year&&year.year_be||"—")+' · '+esc(term&&term.name||"")+' · ชั้น '+esc(b.class_short)+'</p>'+
    '<p>รายวิชา '+esc((b.subject_code?b.subject_code+" ":"")+b.subject_name)+' · ครูผู้สอน '+esc(b.personnel_name||"")+'</p></header>';
  const grades=activity?["ผ","มผ"]:["4","3.5","3","2.5","2","1.5","1","0"];
  const summary='<h2>สรุปผลการเรียน</h2><p>นักเรียน '+students.length+' คน · คะแนนครบ '+metrics.completedStudents+' คน · ยังไม่ครบ '+metrics.missingStudents+' คน</p>'+
    table(grades.map(g=>activity?g:"ระดับ "+g),[grades.map(g=>metrics.results[g]||0)]);
  const levels=[["excellent","ดีเยี่ยม"],["good","ดี"],["pass","ผ่าน"],["fail","ไม่ผ่าน"]];
  const count=(key,level)=>students.filter(x=>x.outcome?.[key]===level).length;
  const quality=activity?"":table(["การประเมิน",...levels.map(l=>l[1])],[
    ["อ่าน คิดวิเคราะห์ และเขียน",...levels.map(l=>count("reading_level",l[0]))],
    ["คุณลักษณะอันพึงประสงค์",...levels.map(l=>count("attribute_level",l[0]))]]);
  const signs=["ครูผู้สอน","หัวหน้ากลุ่มสาระการเรียนรู้","หัวหน้างานวัดและประเมินผล"].map(t=>'<p class="pp5-sign">ลงชื่อ ................................................<br>'+t+'</p>').join("")+
    '<p class="pp5-sign">( ) อนุมัติ &nbsp; ( ) ไม่อนุมัติ<br><br>ลงชื่อ ................................................<br>ผู้อำนวยการสถานศึกษา</p>';
  const byNo=new Map((attendance?.items||[]).map(x=>[String(x.student_no),x]));
  const time=attendance?'<section><h2>เวลาเรียน (จากการเช็กชื่อประจำวัน)</h2><p>วันเรียน '+(attendance.school_days||0)+' วัน · มาสายนับเป็นมา</p>'+
    table(["เลขที่","ชื่อ–สกุล","เช็กแล้ว","มา","ขาด","ลา","ป่วย","ร้อยละ"],students.map(x=>{
      const t=byNo.get(String(x.student_no));
      return [esc(x.class_no||""),esc(x.full_name),...(t?[t.recorded,t.recorded-t.absent-t.on_leave-t.sick,t.absent,t.on_leave,t.sick,attendanceRate(t)??"–"]:["–","–","–","–","–","–"])];
    }))+'</section>':"";
  const scores='<section><h2>คะแนนและผลการเรียน</h2>'+
    table(["เลขที่","ชื่อ–สกุล",...comps.map(c=>esc(c.label)+"<br>("+n(c.max_score)+")"),"รวม","ผล"],students.map(x=>{
      const values=comps.map(c=>assessmentScoreValue(x,c.id));
      const complete=comps.length>0&&values.every(v=>v!=null);
      const total=values.reduce((sum,v)=>sum+(v==null?0:scoreHundredths(v)),0)/100;
      return [esc(x.class_no||""),esc(x.full_name),...values.map(v=>v==null?"":n(v)),complete?n(total):"",complete?assessmentResult(total,true,b.grading_type):""];
    }))+'</section>';
  const qualities=activity?"":'<section><h2>อ่าน คิดวิเคราะห์ เขียน และคุณลักษณะอันพึงประสงค์</h2>'+
    table(["เลขที่","ชื่อ–สกุล","อ่าน คิดวิเคราะห์ เขียน","คุณลักษณะ","ความเห็นครู"],students.map(x=>[esc(x.class_no||""),esc(x.full_name),
      assessmentOutcomeLabel(x.outcome?.reading_level),assessmentOutcomeLabel(x.outcome?.attribute_level),esc(x.outcome?.teacher_comment||"")]))+'</section>';
  return '<section>'+head+summary+quality+signs+'</section>'+time+scores+qualities;
}
function bindPp5Print(){
  const button=q("[data-assessment-print]");
  if(!button)return;
  let data=null,attendance=null;
  const bookId=assessmentBookIdFromHash();
  button.disabled=true;
  // โหลดไว้ก่อน เพื่อให้สั่งพิมพ์ได้ทันทีตอนแตะปุ่ม (ข้อจำกัดของมือถือ)
  (async()=>{
    try{
      data=await loadAssessmentPage(bookId);
      if(assessmentSelectedTerm(data)?.is_current)attendance=await attendanceRpc("lao_attendance_summary",{p_from:null,p_to:null}).catch(()=>null);
    }catch(e){toast(e.message||String(e),"error");}
    button.disabled=false;
  })();
  button.addEventListener("click",()=>{
    if(q("#assessment-book-form")?.dataset.unsaved){toast("กด “บันทึกร่าง” ก่อนพิมพ์ ปพ.5","error");return;}
    if(!data?.book)return;
    document.querySelector(".pp5")?.remove();
    const sheet=document.createElement("div");
    sheet.className="pp5";sheet.innerHTML=pp5Html(data,attendance);
    document.body.appendChild(sheet);
    window.addEventListener("hashchange",()=>sheet.remove(),{once:true});
    window.addEventListener("afterprint",()=>sheet.remove(),{once:true});
    window.print();
  });
}
function academicGroupMode(){
  return /^#\/academic-group\/members\/?$/i.test(location.hash||"")?"members":"dashboard";
}
async function loadAcademicGroupMembers(){
  const school=currentSchool();
  if(!school)throw new Error("กรุณาเลือกสถานศึกษา");
  const res=await supabase.rpc("lao_academic_group_members",{p_school_id:school.id});
  if(res.error)throw res.error;
  return res.data||{members:[],can_manage_members:false};
}
async function loadAcademicGroupAccess(){
  const school=currentSchool();
  if(!school)throw new Error("กรุณาเลือกสถานศึกษา");
  const res=await supabase.rpc("lao_academic_group_access",{p_school_id:school.id});
  if(res.error)throw res.error;
  return res.data||{scopes:[],can_use_own_workload:false,can_use_own_course_curriculum:false,can_use_own_assessment:false};
}
function academicPermissionLabels(scope){
  const labels=[];
  if(scope&&scope.can_view)labels.push("ดู");
  if(scope&&scope.can_edit)labels.push("แก้ไข");
  if(scope&&scope.can_approve)labels.push("อนุมัติ");
  if(scope&&scope.can_delegate)labels.push("มอบหมายต่อ");
  return labels;
}
function academicGroupMemberCard(member){
  const scopes=(member.scopes||[]).filter(s=>s&&s.title);
  const fallback=esc(initials(member.full_name||"สมาชิก").slice(0,2));
  return '<article class="academic-group-member-card">'+
    '<span class="academic-group-member-avatar">'+fallback+'</span>'+
    '<div class="academic-group-member-copy"><strong>'+esc(member.full_name||"สมาชิก")+'</strong>'+
      '<small>'+esc(member.position_title||member.role_label||"สมาชิกกลุ่ม")+'</small>'+
      '<span>'+esc(member.role_label||"สมาชิกกลุ่ม")+'</span>'+
      (scopes.length?'<ul class="academic-group-member-scopes">'+scopes.map(scope=>{
        const permissions=academicPermissionLabels(scope);
        return '<li><b>'+esc(scope.title)+'</b>'+(permissions.length?'<small>'+esc(permissions.join(" · "))+'</small>':'')+'</li>';
      }).join("")+'</ul>':'<p>ยังไม่ระบุขอบเขตงานย่อย</p>')+
    '</div>'+
  '</article>';
}
function academicGroupWorkstreams(access,pendingTeaching,assessmentAttention,pendingCurriculum=0){
  const scopes=access&&access.scopes||[];
  const scopeCodes=new Set(scopes.map(s=>String(s.scope_code||"")));
  const hasAny=(codes)=>codes.some(code=>scopeCodes.has(code));
  const hasPrefix=(prefix)=>Array.from(scopeCodes).some(code=>code===prefix||code.startsWith(prefix+"."));
  const hasPermission=(prefix,permission)=>scopes.some(s=>{
    const code=String(s.scope_code||"");
    return (code===prefix||code.startsWith(prefix+"."))&&Boolean(s["can_"+permission]);
  });
  const groups=[
    {
      no:1,icon:"📘",scope:"academics.curriculum",
      title:"งานบริหารและพัฒนาหลักสูตรสถานศึกษา",
      responsibilities:[
        "กำหนดและปรับปรุงหลักสูตรสถานศึกษา",
        "กำหนดกรอบเวลาเรียนและโครงสร้างหลักสูตรกลางของโรงเรียน",
        "ดูแลคลังรายวิชา โปรแกรม และกิจกรรมพัฒนาผู้เรียน",
        "กำหนดหลักเกณฑ์กลางที่ครูต้องใช้ร่วมกัน",
        "ติดตามและประเมินการใช้หลักสูตร"
      ],
      visible:hasAny(["academics.curriculum","academics.basic_settings","academics.programs","academics.classes","academics.subjects","academics.curriculum.review"]),
      apps:[
        {title:"ข้อมูลกลางและโครงสร้างวิชาการ",route:"#/academics",icon:"⚙",badge:0,
          visible:hasAny(["academics.curriculum","academics.basic_settings","academics.programs","academics.classes","academics.subjects"])}
      ]
    },
    {
      no:2,icon:"🧭",scope:"academics.learning",
      title:"งานจัดการเรียนรู้และการนิเทศ",
      responsibilities:[
        "กำหนดปฏิทินวิชาการและกรอบการจัดการเรียนรู้",
        "จัดและอนุมัติภาระงานสอน / ผู้สอน / ห้องเรียน",
        "กำหนดแนวทางแผนการจัดการเรียนรู้และการนิเทศ",
        "ตรวจหลักสูตรรายวิชาและโครงสร้างคะแนนที่ครูส่ง",
        "ติดตาม Active Learning / PLC / การนิเทศภายใน"
      ],
      visible:hasPrefix("academics.learning")||hasAny(["academics.workload","academics.course_curriculum","academics.timetable"]),
      apps:[
        {title:"ภาระงานสอนและการมอบหมาย",route:"#/academics/workload",icon:"📚",badge:Number(pendingTeaching||0),
          visible:hasPermission("academics.workload","edit")||hasPermission("academics.workload","approve")||hasPermission("academics.learning","edit")||hasPermission("academics.learning","approve")},
        {title:"จัดตารางสอน",route:"#/academics/timetable",icon:"🗓",badge:0,
          visible:hasPermission("academics.timetable","view")||hasPermission("academics.timetable","edit")||hasPermission("academics.timetable","approve")},
        {title:"ตรวจหลักสูตรรายวิชา / โครงสร้างคะแนน",route:"#/academics/my-courses",icon:"📘",badge:Number(pendingCurriculum||0),
          visible:hasPermission("academics.course_curriculum","approve")||hasPermission("academics.learning","approve")}
      ]
    },
    {
      no:3,icon:"💡",scope:"academics.media",
      title:"งานสื่อ นวัตกรรม และเทคโนโลยีทางการศึกษา",
      responsibilities:["กำหนดระบบ/คลังสื่อของโรงเรียน","ดูแลนวัตกรรมและเทคโนโลยีทางการศึกษา","กำหนดและติดตามการประเมินคุณภาพสื่อ","ดูแลหนังสือเรียน ห้องสมุด และห้องปฏิบัติการ","จัดการข้อมูลแหล่งเรียนรู้และภูมิปัญญาท้องถิ่น"],
      visible:hasPrefix("academics.media"),
      apps:[]
    },
    {
      no:4,icon:"📝",scope:"academics.assessment",
      title:"งานวัดผล ประเมินผล และงานทะเบียน",
      responsibilities:[
        "กำหนดระเบียบและเกณฑ์วัดผลกลางของโรงเรียน",
        "กำหนดรอบสอบและหลักเกณฑ์การตัดสินผล",
        "ตรวจความครบถ้วนและอนุมัติผลการเรียนที่ครูส่ง",
        "ดูแล ปพ.1–ปพ.9 ระเบียนผลการเรียน และการเทียบโอน",
        "ติดตามการเลื่อนชั้นและจบการศึกษา"
      ],
      visible:hasPrefix("academics.assessment"),
      apps:[
        {title:"ตรวจ/อนุมัติผลการเรียน",route:"#/assessment",icon:"📝",badge:Number(assessmentAttention||0),
          visible:hasPermission("academics.assessment","approve")}
      ]
    },
    {
      no:5,icon:"📊",scope:"academics.research",
      title:"งานวิจัยและประเมินคุณภาพการศึกษา",
      responsibilities:["กำหนดกรอบและรวบรวมข้อมูลวิจัยในชั้นเรียน","รวบรวมนวัตกรรมเพื่อแก้ปัญหาผู้เรียน","วิเคราะห์ RT / NT / O-NET","วิเคราะห์สถิติผลสัมฤทธิ์","สรุปข้อมูลเพื่อวางแผนพัฒนาปีถัดไป"],
      visible:hasPrefix("academics.research"),
      apps:[]
    }
  ];
  return groups.filter(group=>group.visible).map(group=>({...group,planned:!group.apps.length,apps:group.apps.filter(app=>app.visible)}));
}
const WORK_MENU_ICONS={"#/academics":"sliders","#/academics/workload":"book","#/academics/timetable":"calendar","#/academics/my-courses":"edit","#/assessment":"check",
  "#/personnel/registry":"user","#/personnel/homeroom":"school","#/personnel/authorities":"shield","#/personnel/requests":"check","#/personnel/intake":"link",
  "#/work-authorities":"users","#/academic-group/members":"users"};
// ตัวกรองแบบพับได้ ใช้ร่วมหน้ารายชื่อนักเรียนและบุคลากร (ช่องที่พับอยู่ยังถูกส่งไปกับฟอร์ม)
function filterFoldHtml(open,note,fields){
  return '<details class="filter-fold" '+(open?"open":"")+'><summary>ตัวกรอง'+(note?' · '+esc(note):'')+'</summary><div class="filter-fold-grid">'+fields+'</div></details>';
}
function workMenuRowHtml(route,title,badge){
  return '<a class="work-menu-row" href="'+esc(route)+'">'+dashIcon(WORK_MENU_ICONS[route]||"edit")+'<strong>'+esc(title)+'</strong>'+
    (Number(badge||0)>0?'<b>'+Number(badge).toLocaleString("th-TH")+'</b>':'')+'<em aria-hidden="true">→</em></a>';
}
function workMenuHtml(groups,extraRows=""){
  // กลุ่มงานที่ยังไม่มีเมนูจะไม่แสดง จนกว่าจะทำเสร็จ
  const open=groups.filter(g=>(g.apps||[]).length);
  return '<section class="work-menu">'+
    open.map(g=>'<div class="work-menu-group"><h3>'+esc(g.title)+'</h3><div class="work-menu-list">'+g.apps.map(a=>workMenuRowHtml(a.route,a.title,a.badge)).join("")+'</div></div>').join("")+
    (extraRows?'<div class="work-menu-list">'+extraRows+'</div>':'')+
  '</section>';
}

async function academicGroupHtml(){
  if(!hasAcademicGroupResponsibility())return '<section class="panel"><div class="empty-state"><div class="empty-icon">🔒</div><h3>เมนูนี้สำหรับผู้รับผิดชอบกลุ่มบริหารงานวิชาการ</h3><p>ครูผู้สอนและครูประจำชั้นให้ทำงานจาก “งานครูผู้สอน / ครูประจำชั้น” เพื่อไม่ปะปนกับข้อมูลกลางของฝ่าย</p>'+(hasTeacherWorkspace()?'<a class="primary-btn" href="#/teacher-work">ไปงานของครู</a>':'')+'</div></section>';
  const school=currentSchool();
  const mode=academicGroupMode();
  const [membersData,access]=await Promise.all([loadAcademicGroupMembers(),loadAcademicGroupAccess()]);
  const members=membersData.members||[];
  if(mode==="members"){
    return '<section class="academic-group-page">'+
      '<section class="academic-group-hero panel"><div class="academic-group-title"><a class="assessment-back" href="#/academic-group">←</a><div><p class="eyebrow">ACADEMIC GROUP</p><h2>สมาชิกกลุ่มบริหารงานวิชาการ</h2><p>'+esc(school&&school.name_th||"")+' · ใช้รายชื่อและขอบเขตสิทธิ์จากระบบมอบหมายงานเดิมโดยตรง</p></div></div>'+
      (membersData.can_manage_members?'<a class="secondary-btn compact-btn" href="#/work-authorities">จัดการสมาชิก/สิทธิ์</a>':'')+
      '</section>'+
      (members.length
        ?'<section class="academic-group-members-grid">'+members.map(academicGroupMemberCard).join("")+'</section>'
        :'<section class="panel"><div class="empty-state compact-empty"><div class="empty-icon">👥</div><h3>ยังไม่มีสมาชิกที่ได้รับมอบหมาย</h3><p>สมาชิกกลุ่มจะแสดงจากการแต่งตั้งหัวหน้ากลุ่ม หัวหน้างาน หรือผู้ได้รับมอบหมายในขอบเขตงานวิชาการ</p>'+(membersData.can_manage_members?'<a class="primary-btn" href="#/work-authorities">เพิ่มสมาชิกกลุ่ม</a>':'')+'</div></section>')+
    '</section>';
  }

  let assessmentAttention=0;
  try{
    const res=await supabase.rpc("lao_assessment_page",{
      p_school_id:school.id,
      p_academic_year_id:null,
      p_term_id:null,
      p_book_id:null
    });
    if(!res.error){
      const stats=res.data&&res.data.stats||{};
      assessmentAttention=Number(stats.submitted||0)+Number(stats.returned||0);
    }
  }catch(_){}

  const academicAttention=Number(state.academicWork&&state.academicWork.attention_count||0);
  const pendingTeaching=Number(state.academicWork&&state.academicWork.pending_teaching_workloads||0)+Number(state.academicWork&&state.academicWork.my_returned_workloads||0);
  const pendingCurriculum=Number(state.academicWork&&state.academicWork.pending_course_curricula||0)+Number(state.academicWork&&state.academicWork.my_returned_course_curricula||0);
  const workstreams=academicGroupWorkstreams(access,pendingTeaching,assessmentAttention,pendingCurriculum);
  const totalAttention=academicAttention+assessmentAttention;
  return '<section class="academic-group-page">'+
    (totalAttention>0?'<p class="work-menu-attention">'+totalAttention.toLocaleString("th-TH")+' งานต้องตรวจ/แก้ไข</p>':'')+
    (workstreams.length
      ?workMenuHtml(workstreams,workMenuRowHtml("#/academic-group/members","สมาชิกกลุ่ม · "+members.length.toLocaleString("th-TH")+" คน",0))
      :'<section class="panel"><div class="empty-state compact-empty"><div class="empty-icon">🔐</div><h3>ยังไม่มีขอบเขตงานวิชาการที่เปิดให้บัญชีนี้</h3><p>ระบบจะแสดงกลุ่มงานเมื่อได้รับสิทธิ์จาก School Admin หัวหน้ากลุ่ม หรือหัวหน้างานตามขอบเขตที่มอบหมาย</p></div></section>')+
  '</section>';
}
function bindAcademicGroup(){
  bindAvatarFallback(q(".academic-group-page")||document);
}

function placeholderHtml(route){
  const meta=routeMeta[route]||routeMeta.overview;
  const phase={personnel:"Phase 2",students:"Phase 2",academics:"Phase 3",assessment:"Phase 4",documents:"Phase 1–5",website:"Phase 5",forms:"Phase 5",reports:"Phase 7"}[route]||"Roadmap";
  return '<section class="placeholder-page"><span class="placeholder-icon">◫</span><p class="eyebrow">'+phase+'</p><h2>'+esc(meta[0])+'</h2><p>'+esc(meta[1])+'<br>โมดูลนี้จะเริ่มหลังข้อมูลต้นทางที่จำเป็นก่อนหน้าพร้อม เพื่อไม่สร้างข้อมูลซ้ำหรือความสัมพันธ์ที่ต้องรื้อภายหลัง</p><a class="primary-btn" href="#/overview">กลับหน้าภาพรวม</a></section>';
}

function bindOrganizationForms(){}

function readFunctionError(error){
  if(error&&error.context&&typeof error.context.json==="function"){
    return error.context.json().then(x=>x&&x.error?x.error:error.message).catch(()=>error.message);
  }
  return Promise.resolve(error&&error.message||"ไม่สามารถดำเนินการได้");
}
function bindPlatformAdminApplications(){
  const selfBtn=q("[data-platform-self-school]");
  if(selfBtn)selfBtn.addEventListener("click",async()=>{
    setBusy(selfBtn,true,"กำลังเตรียม...");
    const res=await supabase.rpc("lao_platform_begin_school_onboarding");
    setBusy(selfBtn,false);
    if(res.error){toast(res.error.message,"error");return;}
    localStorage.setItem("lao_view_mode","user");state.viewMode="user";
    await loadContext();location.hash="#/lec";
  });
  const form=q("#admin-link-form");
  if(form)form.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(form),btn=form.querySelector("button[type=submit]"),days=Number(fd.get("expires_days")||0);
    const expires=days?new Date(Date.now()+days*86400000).toISOString():null;
    setBusy(btn,true,"กำลังสร้าง...");
    const res=await supabase.rpc("lao_create_school_admin_invite_link",{p_label:String(fd.get("label")||"").trim(),p_expires_at:expires});
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    const url=location.origin+location.pathname+"#/apply-school-admin/"+res.data.token;
    try{await navigator.clipboard.writeText(url);toast("สร้างและคัดลอกลิงก์แล้ว","success");}catch{toast("สร้างลิงก์แล้ว","success");}
    renderRoute();
  });
  qa("[data-copy-admin-link]").forEach(btn=>btn.addEventListener("click",async()=>{
    try{await navigator.clipboard.writeText(btn.dataset.copyAdminLink);toast("คัดลอกลิงก์แล้ว","success");}catch{toast("อุปกรณ์นี้ไม่อนุญาตให้คัดลอกอัตโนมัติ","error");}
  }));
  qa("[data-toggle-admin-link]").forEach(btn=>btn.addEventListener("click",async()=>{
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_set_school_admin_invite_link_active",{p_link_id:btn.dataset.toggleAdminLink,p_is_active:btn.dataset.nextActive==="true"});
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast(res.data.is_active?"เปิดรับคำขอแล้ว":"ปิดรับคำขอแล้ว","success");renderRoute();
  }));
  qa("[data-view-verification]").forEach(btn=>btn.addEventListener("click",async()=>{
    setBusy(btn,true,"กำลังเปิด...");
    const res=await supabase.storage.from("lao-ems-admin-verification").createSignedUrl(btn.dataset.viewVerification,300);
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    window.open(res.data.signedUrl,"_blank","noopener,noreferrer");
  }));
  qa("[data-approve-admin-app]").forEach(btn=>btn.addEventListener("click",async()=>{
    if(!confirm("ยืนยันว่าตรวจเอกสารแล้ว และส่งคำเชิญ School Admin ไปยังอีเมลผู้สมัคร?"))return;
    setBusy(btn,true,"กำลังอนุมัติ...");
    const res=await supabase.functions.invoke("lao-invite-user",{body:{application_id:btn.dataset.approveAdminApp}});
    setBusy(btn,false);
    if(res.error){toast(await readFunctionError(res.error),"error");return;}
    toast("อนุมัติและส่งคำเชิญแล้ว","success");renderRoute();
  }));
  qa("[data-reject-admin-app]").forEach(btn=>btn.addEventListener("click",async()=>{
    const note=prompt("เหตุผล/หมายเหตุการไม่อนุมัติ (ไม่บังคับ)")||"";
    if(!confirm("ยืนยันไม่อนุมัติคำขอนี้?"))return;
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_reject_school_admin_application",{p_application_id:btn.dataset.rejectAdminApp,p_note:note});
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("บันทึกผลไม่อนุมัติแล้ว","success");renderRoute();
  }));
}
function bindInvites(){
  const form=q("#invite-user-form"); if(!form)return;
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const school=currentSchool(),fd=new FormData(form),btn=form.querySelector("button[type=submit]");
    if(!school&&!state.isPlatformAdmin)return;
    setBusy(btn,true,"กำลังส่งอีเมล...");
    const res=await supabase.functions.invoke("lao-invite-user",{body:{
      email:String(fd.get("email")||"").trim(),
      school_id:school?school.id:null,
      role_code:String(fd.get("role_code")||"school_admin")
    }});
    setBusy(btn,false);
    if(res.error){toast(await readFunctionError(res.error),"error");return;}
    toast("ส่งคำเชิญไปที่ "+String(fd.get("email"))+" แล้ว","success");
    form.reset();renderRoute();
  });
}
function bindActivation(){
  const form=q("#activation-form"); if(!form)return;
  bindPasswordToggles(form);
  bindProfileFields(form);
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(form),btn=form.querySelector("button[type=submit]");
    const password=String(fd.get("password")||""),confirmPassword=String(fd.get("confirm_password")||"");
    const mustSet=!state.memberships.some(m=>m.status==="active")&&!isGoogleAuthUser();
    if(mustSet&&!password){toast("กรุณากำหนดรหัสผ่านใหม่","error");return;}
    if(password&&password.length<8){toast("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร","error");return;}
    if(password!==confirmPassword){toast("รหัสผ่านทั้งสองช่องไม่ตรงกัน","error");return;}
    setBusy(btn,true,"กำลังเปิดใช้งานบัญชี...");
    const prefix=profilePrefixValue(form),first=String(fd.get("first_name")||"").trim(),last=String(fd.get("last_name")||"").trim(),phone=String(fd.get("phone")||"").trim();
    if(password){
      const authRes=await supabase.auth.updateUser({password,data:{prefix,first_name_th:first,last_name_th:last,display_name:[prefix,first,last].filter(Boolean).join(" "),phone}});
      if(authRes.error){setBusy(btn,false);toast(authMessage(authRes.error.message),"error");return;}
    }
    const complete=await supabase.rpc("lao_complete_invitation",{p_prefix:prefix||null,p_first_name_th:first,p_last_name_th:last,p_phone:phone||null});
    if(complete.error){setBusy(btn,false);toast(complete.error.message,"error");return;}
    const needsLec=Boolean(complete.data&&complete.data.needs_lec);
    toast(needsLec?"ยืนยันบัญชีแล้ว กรุณานำเข้าไฟล์ LEC":"เปิดใช้งานบัญชีเรียบร้อย","success");
    await loadContext();location.hash=needsLec?"#/lec":"#/overview";renderRoute();
  });
}
function bindProfile(){
  const form=q("#profile-form"); if(!form)return;
  bindPasswordToggles(form);
  bindProfileFields(form);
  bindAvatarFallback(q(".profile-page")||document);
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const fd=new FormData(form),btn=form.querySelector("button[type=submit]");
    const currentPassword=String(fd.get("current_password")||"");
    const password=String(fd.get("password")||""),confirmPassword=String(fd.get("confirm_password")||"");
    const oldEmail=String(state.user&&state.user.email||"").trim().toLowerCase();
    const emailEditing=Boolean(q("[data-email-edit-toggle]",form)&&q("[data-email-edit-toggle]",form).checked);
    const newEmail=emailEditing?String(fd.get("new_email")||oldEmail).trim().toLowerCase():oldEmail;
    const emailChanged=emailEditing&&newEmail!==oldEmail,passwordChanged=Boolean(password);
    if(passwordChanged&&password.length<8){toast("รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร","error");return;}
    if(password!==confirmPassword){toast("รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน","error");return;}
    if((emailChanged||passwordChanged)&&!currentPassword){toast("กรุณากรอกรหัสผ่านปัจจุบันก่อนเปลี่ยนอีเมลหรือรหัสผ่าน","error");return;}
    const prefix=profilePrefixValue(form),first=String(fd.get("first_name")||"").trim(),last=String(fd.get("last_name")||"").trim(),phone=String(fd.get("phone")||"").trim();
    setBusy(btn,true,"กำลังบันทึก...");
    if(emailChanged||passwordChanged){
      state.reauthenticating=true;
      const verify=await supabase.auth.signInWithPassword({email:oldEmail,password:currentPassword});
      state.reauthenticating=false;
      if(verify.error){setBusy(btn,false);toast("รหัสผ่านปัจจุบันไม่ถูกต้อง","error");return;}
    }
    const pr=await supabase.rpc("lao_ensure_profile",{p_prefix:prefix||null,p_first_name_th:first,p_last_name_th:last,p_display_name:[prefix,first,last].filter(Boolean).join(" "),p_phone:phone||null});
    if(pr.error){setBusy(btn,false);toast(pr.error.message,"error");return;}
    const update={data:{prefix,first_name_th:first,last_name_th:last,display_name:[prefix,first,last].filter(Boolean).join(" "),phone}};
    if(emailChanged)update.email=newEmail;
    if(passwordChanged)update.password=password;
    const au=await supabase.auth.updateUser(update);
    setBusy(btn,false);
    if(au.error){toast(authMessage(au.error.message),"error");return;}
    await loadContext();
    toast(emailChanged?"บันทึกแล้ว กรุณาตรวจอีเมลเพื่อยืนยันอีเมลใหม่หากระบบร้องขอ":"บันทึกโปรไฟล์แล้ว","success");
    renderRoute();
  });
  q("[data-signout]",q(".profile-page")||document)?.addEventListener("click",()=>{
    void signOutHere();
  });
  bindTeachingWorkloadControls();
}

function bindSetup(){
  const form=q("#school-settings-form");
  if(form)form.addEventListener("submit",async e=>{
    e.preventDefault();
    const school=currentSchool();if(!school)return;
    const fd=new FormData(form),btn=form.querySelector("button[type=submit]");
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_save_school_settings",{
      p_school_id:school.id,
      p_timezone:String(fd.get("timezone")||"Asia/Bangkok"),
      p_locale:String(fd.get("locale")||"th-TH"),
      p_default_file_visibility:String(fd.get("default_file_visibility")||"internal")
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    state.schoolSetup=res.data||null;
    toast("บันทึกการตั้งค่าสถานศึกษาแล้ว","success");
    refreshHeader();renderRoute();
  });

  const connect=q("[data-drive-connect]");
  if(connect)connect.addEventListener("click",async()=>{
    const school=currentSchool();if(!school)return;
    if(connect.hasAttribute("data-reconnect")&&!confirm("เชื่อมต่อ Google Drive ใหม่?\nหากเลือกบัญชีอื่น ไฟล์เดิมจะยังอยู่ในบัญชีเก่า"))return;
    setBusy(connect,true,"กำลังเริ่มการเชื่อม...");
    const res=await supabase.functions.invoke("lao-drive-oauth",{body:{school_id:school.id}});
    setBusy(connect,false);
    if(res.error){
      const msg=await readFunctionError(res.error);
      toast(msg||"Google Drive OAuth ยังไม่ได้เปิดใช้งาน","error");
      return;
    }
    const url=res.data&&res.data.authorization_url;
    if(url)location.href=url;
    else toast("ไม่พบลิงก์เชื่อม Google Drive","error");
  });

  const renameForm=q("[data-drive-rename-form]");
  if(renameForm)syncDriveFolderName();
  q("[data-drive-rename]")?.addEventListener("click",()=>{
    renameForm?.classList.remove("hidden");
    renameForm?.querySelector("input")?.select();
  });
  q("[data-drive-rename-cancel]")?.addEventListener("click",()=>renameForm?.classList.add("hidden"));
  renameForm?.addEventListener("submit",async e=>{
    e.preventDefault();
    const school=currentSchool();if(!school)return;
    const name=renameForm.querySelector("input").value.trim();if(!name)return;
    const btn=renameForm.querySelector('[type="submit"]');
    setBusy(btn,true,"กำลังเปลี่ยนชื่อ...");
    try{
      const res=await supabase.functions.invoke("lao-drive-oauth",{body:{school_id:school.id,action:"rename",name}});
      if(res.error)throw new Error(await readFunctionError(res.error));
      await loadSchoolSetupStatus();
      toast("เปลี่ยนชื่อโฟลเดอร์แล้ว","success");
      renderRoute();
    }catch(err){toast(err.message||String(err),"error");}
    finally{setBusy(btn,false);}
  });

  const refresh=q("[data-drive-refresh]");
  if(refresh)refresh.addEventListener("click",async()=>{
    const school=currentSchool();if(!school)return;
    setBusy(refresh,true,"กำลังทดสอบ Google Drive...");
    try{
      const res=await supabase.functions.invoke("lao-drive-oauth",{body:{school_id:school.id,action:"test"}});
      if(res.error)throw new Error(await readFunctionError(res.error));
      await loadSchoolSetupStatus();
      toast((res.data&&res.data.message)||"Google Drive ใช้งานได้","success");
      renderRoute();
    }catch(e){toast(e.message||String(e),"error");}
    finally{setBusy(refresh,false);}
  });


  const programForm=q("[data-school-program-master-form]");
  const openProgramForm=(item=null)=>{
    if(!programForm)return;
    programForm.classList.remove("hidden");
    programForm.dataset.id=item&&item.id||"";
    academicSetFormValue(programForm,"code",item&&item.code||"");
    academicSetFormValue(programForm,"name_th",item&&item.name_th||"");
    academicSetFormValue(programForm,"name_en",item&&item.name_en||"");
    academicSetFormValue(programForm,"is_active",item?item.is_active:true);
    programForm.scrollIntoView({behavior:"smooth",block:"center"});
  };
  q("[data-new-school-program]")?.addEventListener("click",()=>openProgramForm(null));
  qa("[data-edit-school-program]").forEach(btn=>btn.addEventListener("click",async()=>{
    const lib=await supabase.rpc("lao_school_program_library",{p_school_id:currentSchool().id});
    if(lib.error){toast(lib.error.message,"error");return;}
    const item=(lib.data&&lib.data.items||[]).find(x=>x.id===btn.dataset.editSchoolProgram);
    if(item)openProgramForm(item);
  }));
  q("[data-cancel-school-program]")?.addEventListener("click",()=>{
    programForm?.classList.add("hidden");
  });
  if(programForm)programForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const school=currentSchool();if(!school)return;
    const fd=new FormData(programForm),btn=programForm.querySelector('button[type="submit"]');
    const lib=await supabase.rpc("lao_school_program_library",{p_school_id:school.id});
    const current=(lib.data&&lib.data.items||[]).find(x=>x.id===programForm.dataset.id)||null;
    setBusy(btn,true,"กำลังบันทึก...");
    const res=await supabase.rpc("lao_save_academic_program",{
      p_school_id:school.id,
      p_program_id:programForm.dataset.id||null,
      p_code:String(fd.get("code")||"").trim()||null,
      p_name_th:String(fd.get("name_th")||"").trim(),
      p_name_en:String(fd.get("name_en")||"").trim()||null,
      p_description:current&&current.description||null,
      p_is_active:fd.get("is_active")==="on",
      p_sort_order:current?Number(current.sort_order||0):0
    });
    setBusy(btn,false);
    if(res.error){toast(res.error.message,"error");return;}
    toast("บันทึกคลังโปรแกรมของโรงเรียนแล้ว","success");
    renderRoute();
  });
}

function bindNotifications(){
  bindPush();
  qa("[data-notice]").forEach(card=>{
    const open=async()=>{
      const note=state.notifications.find(n=>String(n.id)===card.dataset.notice);
      if(!note||card.dataset.busy)return;
      card.dataset.busy="1";
      const route=noticeRoute(note);
      if(!note.read_at){
        const res=await supabase.from("lao_notifications").update({read_at:new Date().toISOString()}).eq("id",note.id).eq("user_id",state.user.id);
        if(res.error){delete card.dataset.busy;toast(res.error.message,"error");return;}
        await loadNotifications();refreshHeader();
      }
      if(!route){await renderRoute();return;}
      state.focusRequestId=note.entity_type==="personnel_join_request"?note.entity_id:null;
      location.hash=route;
    };
    card.addEventListener("click",open);
    card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open();}});
  });
}

function dismissBootScreen(){
  const boot=q("#boot-screen");
  if(!boot||boot.classList.contains("hidden")||boot.classList.contains("is-leaving"))return;
  stopBootHeartbeat();
  window.clearTimeout(window.smisSlowBootTimer);
  boot.setAttribute("aria-busy","false");
  boot.classList.add("is-leaving");
  window.setTimeout(()=>boot.classList.add("hidden"),220);
}

async function renderRoute(){
  if(!state.user)return;
  const renderId=++state.routeRenderId;
  let route=routeName();
  const invitationStatus=state.pendingInvitation&&state.pendingInvitation.status;
  const invitationRouteApplies=!state.isPlatformAdmin||state.viewMode==="user";
  if(invitationRouteApplies&&invitationStatus==="pending"&&route!=="activate"){location.hash="#/activate";route="activate";}
  if(invitationRouteApplies&&invitationStatus==="onboarding"&&route!=="lec"){location.hash="#/lec";route="lec";}
  if(route==="lec"){
    const approvedFirstSchoolAdmin=Boolean(
      state.viewMode==="user" &&
      state.pendingInvitation &&
      state.pendingInvitation.status==="onboarding" &&
      state.pendingInvitation.invitation_mode==="platform_first_admin" &&
      state.pendingInvitation.role_code==="school_admin"
    );
    const activeSchoolAdmin=isSchoolAdminContext();
    if(!approvedFirstSchoolAdmin&&!activeSchoolAdmin){
      location.hash="#/overview";
      route="overview";
      toast("หน้านำเข้า LEC สำหรับ School Admin ที่ได้รับอนุมัติเท่านั้น","error");
    }
  }
  if(route==="users"&&isSchoolAdminContext()&&!schoolSetupReady()){
    location.hash="#/setup";
    route="setup";
    toast("กรุณาตั้งค่าสถานศึกษาและ Google Drive ให้ครบก่อนเชิญผู้ใช้","error");
  }

  let meta=routeMeta[route]||routeMeta.overview;
  if(route==="academics"&&(location.hash||"").startsWith("#/academics/my-courses")){
    meta=["หลักสูตรรายวิชาที่ฉันสอน","ครูผู้สอนจัดทำโครงสร้างรายวิชาและคะแนนก่อนส่งฝ่ายวิชาการตรวจ"];
  }
  if(route==="academics"&&(location.hash||"").startsWith("#/academics/timetable")){
    meta=["จัดตารางสอน","จัดคาบเรียนจากภาระงานสอนที่อนุมัติ เก็บเวอร์ชันตามวันที่ และส่งออก"];
  }
  if(route==="personnel"&&(location.hash||"").startsWith("#/personnel/homeroom")){
    meta=["แต่งตั้งครูประจำชั้น/ครูที่ปรึกษา","มอบหมายครูตามห้องเรียนและปีการศึกษา"];
  }
  const main=q("#main");
  q("[data-page-title]").textContent=meta[0];
  qa("[data-route]").forEach(a=>a.classList.toggle("active",a.dataset.route===route));
  const courseCurriculumRoute=route==="academics"&&(location.hash||"").startsWith("#/academics/my-courses");
  const teacherOperationalRoute=hasMyWorkWorkspace()&&(courseCurriculumRoute||route==="assessment"||route==="teacher-work");
  // เมนูวิชาการครอบคลุมหน้าย่อย ส่วนบุคลากรกับบุคคลแยกตามที่อยู่หน้า
  if(route==="academics"&&!teacherOperationalRoute)q("[data-academic-group]")?.classList.add("active");
  if(route==="personnel"){
    const registry=(location.hash||"").startsWith("#/personnel/registry");
    q('.nav-list a[href="#/personnel/registry"]')?.classList.toggle("active",registry);
    q('.nav-list a[href="#/personnel"]')?.classList.toggle("active",!registry);
  }
  const teacherWorkNav=q('[data-route="teacher-work"]');
  if(teacherWorkNav&&teacherOperationalRoute)teacherWorkNav.classList.add("active");
  main.classList.add("route-pending");
  main.setAttribute("aria-busy","true");

  let html="",bind=null;
  try{
    if(route==="overview"){
      html=installCardHtml()+((state.isPlatformAdmin&&state.viewMode==="admin")?adminOverviewHtml():await overviewHtml());
      bind=()=>{bindOverview();bindDepartmentSetupTimeline();bindPwaInstallCard();};
    }
    else if(route==="membership"){html=membershipHtml();}
    else if(route==="activate"){html=activationHtml();bind=bindActivation;}
    else if(route==="profile"){html=await profileHtml();bind=bindProfile;}
    else if(route==="teacher-work"){html=await teacherWorkHtml();bind=bindTeacherWork;}
    else if(route==="notifications"){html=notificationsHtml();bind=bindNotifications;}
    else if(route==="setup"){html=await setupHtml();bind=bindSetup;}
    else if(route==="organization"){html=await organizationHtml();bind=bindOrganizationForms;}
    else if(route==="lec"){html=await lecHtml();bind=bindLec;}
    else if(route==="users"){html=await usersHtml();bind=()=>{bindInvites();bindPlatformAdminApplications();};}
    else if(route==="work-authorities"){html=await workAuthoritiesHtml();bind=bindWorkAuthorities;}
    else if(route==="personnel"){html=await personnelHtml();bind=bindPersonnel;}
    else if(route==="students"){html=await studentsHtml();bind=bindStudents;}
    else if(route==="attendance"){html=await attendanceHtml();bind=bindAttendance;}
    else if(route==="academic-group"){html=await academicGroupHtml();bind=bindAcademicGroup;}
    else if(route==="academics"){html=await academicsHtml();bind=bindAcademics;}
    else if(route==="assessment"){html=await assessmentHtml();bind=bindAssessment;}
    else html=placeholderHtml(route);

    if(renderId!==state.routeRenderId)return;
    main.innerHTML=routeBackNavigationHtml(route)+html;
    bindBuddhistDatePickers(main);
    if(bind)bind();
    main.querySelectorAll("h2").forEach(h=>{if(h.textContent.trim()===meta[0])h.hidden=true;});
    if(route==="academics")focusActiveAcademicTimeline();
    rememberRecentWorkspaceRoute(route);
  }catch(e){
    console.error(e);
    if(renderId!==state.routeRenderId)return;
    main.innerHTML=routeBackNavigationHtml(route)+'<section class="panel"><div class="notice danger"><strong>โหลดข้อมูลไม่สำเร็จ</strong><br>'+esc(e.message||e)+'</div></section>';
  }finally{
    if(renderId===state.routeRenderId){
      main.classList.remove("route-pending");
      main.removeAttribute("aria-busy");
    }
  }
}
async function showApp(session){
  state.session=session;state.user=session.user;
  try{
    setBootStatus("กำลังเตรียมแอป...",42,"ตรวจสอบความพร้อมของอุปกรณ์");
    await detectPwaInstalled();
    await loadContext();
    const activeRoleCodes=roleCodes(state.currentMembership);
    if(state.viewMode==="user"&&activeRoleCodes.length&&activeRoleCodes.every(code=>code==="student"||code==="guardian")){
      throw new Error("LAO_PERSONNEL_PORTAL_ONLY");
    }
    if(!location.hash)location.hash=state.pendingInvitation?"#/activate":"#/overview";
    setBootStatus("กำลังเปิดพื้นที่ทำงาน...",97,"จัดเตรียมหน้าจอและข้อมูลล่าสุด");
    await renderRoute();
    q("#auth-screen").classList.add("hidden");
    q("#app-shell").classList.remove("hidden");
    setBootStatus("พร้อมใช้งาน",100,"กำลังเข้าสู่ SMIS");
    window.setTimeout(dismissBootScreen,90);
    const driveNotice=sessionStorage.getItem("lao_drive_notice");
    if(driveNotice){
      sessionStorage.removeItem("lao_drive_notice");
      const msg=sessionStorage.getItem("lao_drive_message");sessionStorage.removeItem("lao_drive_message");
      toast(driveNotice==="connected"?"เชื่อม Google Drive และเตรียมโฟลเดอร์แล้ว":(msg||"เชื่อม Google Drive ไม่สำเร็จ"),driveNotice==="connected"?"success":"error");
    }
  }
  catch(e){
    console.error(e);
    if(e&&(e.message==="LAO_ACCESS_REQUIRED"||e.message==="LAO_EMAIL_NOT_AUTHORIZED"||e.message==="LAO_PERSONNEL_PORTAL_ONLY")){
      localStorage.setItem("lao_legacy_session_rejected","1");
      sessionStorage.setItem(
        e.message==="LAO_EMAIL_NOT_AUTHORIZED"
          ?"lao_email_denied_notice"
          :e.message==="LAO_PERSONNEL_PORTAL_ONLY"
            ?"lao_personnel_portal_only_notice"
            :"lao_access_denied_notice",
        "1"
      );
      try{await supabase.auth.signOut({scope:"local"});}catch(_){}
      clearLaoAuthSession();
      location.reload();
      return;
    }
    const main=q("#main");
    if(main&&!main.innerHTML.trim())main.innerHTML='<section class="panel"><div class="notice danger"><strong>โหลดข้อมูลไม่สำเร็จ</strong><br>'+esc(e.message||e)+'</div></section>';
    q("#auth-screen").classList.add("hidden");
    q("#app-shell").classList.remove("hidden");
    dismissBootScreen();
    toast("โหลดข้อมูลผู้ใช้ไม่สำเร็จ: "+e.message,"error");
  }
}
function showAuth(){
  q("#recover-password")?.classList.add("hidden");
  q("#new-password")?.classList.add("hidden");
  q("#app-shell").classList.add("hidden");q("#auth-screen").classList.remove("hidden");
  setBootStatus("พร้อมเข้าสู่ระบบ",100,"เปิดหน้าเข้าสู่ระบบแล้ว");
  window.setTimeout(dismissBootScreen,70);
  const joinToken=personnelJoinToken(),token=schoolAdminApplyToken(),signin=q("#signin-form"),application=q("#school-admin-application"),joinBox=q("#personnel-join-screen");
  if(joinToken){
    if(signin)signin.classList.add("hidden");
    if(application)application.classList.add("hidden");
    if(joinBox){joinBox.classList.remove("hidden");renderPublicPersonnelJoin(joinToken,null);}
  }else if(token){
    if(signin)signin.classList.add("hidden");
    if(joinBox)joinBox.classList.add("hidden");
    if(application){application.classList.remove("hidden");renderPublicSchoolAdminApplication(token);}
  }else{
    if(signin)signin.classList.remove("hidden");
    if(application)application.classList.add("hidden");
    if(joinBox)joinBox.classList.add("hidden");
  }
}

window.addEventListener("beforeunload",event=>{
  if(!state.lecImporting&&!state.timetableDirty&&!state.timetableSaving&&!state.timetableAutosaveInFlight&&!q("#assessment-book-form[data-unsaved],#assessment-book-form[data-saving]"))return;
  event.preventDefault();
  event.returnValue="";
});
document.addEventListener("click",event=>{
  const target=event.target&&event.target.closest?event.target.closest("a[href^='#/'],[data-view-mode],[data-signout]"):null;
  if(!target)return;
  if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||target.target==="_blank")return;
  if(target.getAttribute("href")===location.hash||target.dataset.viewMode===state.viewMode)return;
  if(!allowContextChange()){event.preventDefault();event.stopPropagation();}
},true);

function bindPasswordRecovery(){
  const signin=q("#signin-form"),request=q("#recover-password"),reset=q("#new-password");
  q("[data-forgot-password]").addEventListener("click",()=>{
    signin.classList.add("hidden");
    request.classList.remove("hidden");
    request.elements.email.value=signin.elements.email.value;
    request.elements.email.focus();
  });
  q("[data-back-signin]").addEventListener("click",()=>{
    request.classList.add("hidden");
    signin.classList.remove("hidden");
    signin.elements.email.focus();
  });
  request.addEventListener("submit",async event=>{
    event.preventDefault();
    const btn=q("button[type=submit]",request),message=q("[role=status]",request);
    if(btn.disabled)return;
    message.textContent="";
    setBusy(btn,true,"กำลังส่ง...");
    try{
      const res=await supabase.auth.resetPasswordForEmail(request.elements.email.value.trim(),{
        redirectTo:new URL("./",location.href).href
      });
      if(res.error)throw res.error;
      message.textContent="หากอีเมลนี้มีบัญชีอยู่ ระบบจะส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ กรุณาตรวจกล่องจดหมายและจดหมายขยะ";
    }catch(error){
      message.textContent=error.status===429?"กรุณารอสักครู่ก่อนขอลิงก์อีกครั้ง":"ส่งคำขอไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
    }finally{setBusy(btn,false);}
  });
  let recoveryUser=null;
  function endRecovery(){
    recoveryUser=null;
    reset.reset();
    signin.elements.password.value="";
    clearLaoAuthSession();
    localStorage.setItem("lao_legacy_session_rejected","1");
    history.replaceState(null,"",location.pathname);
    showAuth();
  }
  q("[data-cancel-recovery]").addEventListener("click",endRecovery);
  reset.addEventListener("submit",async event=>{
    event.preventDefault();
    const btn=q("button[type=submit]",reset),message=q("[role=status]",reset);
    const password=reset.elements.password.value;
    if(!recoveryUser||btn.disabled)return;
    if(password!==reset.elements.confirm_password.value){
      message.textContent="รหัสผ่านทั้งสองช่องไม่ตรงกัน";return;
    }
    setBusy(btn,true,"กำลังบันทึก...");
    q("[data-cancel-recovery]").disabled=true;
    try{
      const active=await supabase.auth.getSession();
      if(!recoveryUser||active.data.session?.user?.id!==recoveryUser){
        message.textContent="ลิงก์หมดอายุ กรุณาขอลิงก์ใหม่";return;
      }
      const res=await supabase.auth.updateUser({password});
      if(res.error){message.textContent=authMessage(res.error.message);return;}
      await supabase.auth.signOut({scope:"local"}).catch(()=>{});
      endRecovery();
      toast("ตั้งรหัสผ่านแล้ว กรุณาเข้าสู่ระบบอีกครั้ง","success");
    }catch(error){message.textContent="บันทึกไม่สำเร็จ กรุณาตรวจการเชื่อมต่อแล้วลองอีกครั้ง";}
    finally{setBusy(btn,false);q("[data-cancel-recovery]").disabled=false;}
  });
  // Only an Auth recovery event can enable password changes.
  supabase.auth.onAuthStateChange((event,session)=>{
    if(event==="SIGNED_OUT"&&recoveryUser){recoveryUser=null;reset.reset();showAuth();}
    if(event!=="PASSWORD_RECOVERY"||!session?.user?.id)return;
    recoveryUser=session.user.id;
    q("#app-shell").classList.add("hidden");
    q("#auth-screen").classList.remove("hidden");
    [signin,request,q("#school-admin-application"),q("#personnel-join-screen")].forEach(el=>el.classList.add("hidden"));
    reset.classList.remove("hidden");
    q("[data-recovery-account]",reset).textContent=session.user.email||"";
    dismissBootScreen();
    reset.elements.password.focus();
  });
  return ()=>Boolean(recoveryUser);
}
async function init(){
  decorateSidebarIcons();
  const callback=new URLSearchParams(location.hash.slice(1));
  const recovering=bindPasswordRecovery();
  const recoveryLink=callback.get("type")==="recovery";
  renderAppVersion();
  startBootHeartbeat();
  setBootStatus("กำลังตรวจสอบรุ่นระบบ...",10,"ตรวจสอบว่าเป็นรุ่นล่าสุด");
  // Runs beside start-up so a slow network does not hold the first screen.
  if(!recoveryLink&&!recovering())void checkLatestVersion();
  setBootStatus("กำลังเตรียมระบบ...",22,"เตรียมส่วนติดต่อและบริการพื้นฐาน");
  applyInputDeviceUi();
  bindStaticUI();
  bindManualRefresh();
  bindPullToRefresh();
  bindPwaRuntime();
  bindAttentionRefresh();
  const savedEmail=localStorage.getItem("lao_saved_email");
  const remember=localStorage.getItem("lao_remember_login")==="1";
  const signInForm=q("#signin-form");
  if(signInForm){
    signInForm.elements.email.value=savedEmail||"";
    signInForm.elements.remember_login.checked=remember;
  }
  setBootStatus("กำลังตรวจสอบการเข้าสู่ระบบ...",34,"ตรวจสอบเซสชันอย่างปลอดภัย");
  const res=await supabase.auth.getSession();
  const query=new URLSearchParams(location.search);
  const refreshToken=query.get("lao_refresh");
  if(refreshToken){
    query.delete("lao_refresh");
    const rest=query.toString();
    history.replaceState(null,"",location.pathname+(rest?"?"+rest:"")+location.hash);
  }
  const driveResult=query.get("drive");
  if(driveResult){
    const clean=new URL(location.href);
    clean.searchParams.delete("drive");
    clean.searchParams.delete("message");
    history.replaceState(null,"",clean.pathname+clean.search+clean.hash);
    sessionStorage.setItem("lao_drive_notice",driveResult==="connected"?"connected":"error");
    if(query.get("message"))sessionStorage.setItem("lao_drive_message",query.get("message"));
  }
  if(recoveryLink&&!recovering())await academicReadDelay(150);
  if(recovering()){
    dismissBootScreen();
  }else if(recoveryLink||callback.get("error_code")==="otp_expired"){
    showAuth();
    toast("ลิงก์ไม่ถูกต้องหรือหมดอายุ กรุณาขอลิงก์ใหม่","error");
  }
  else if(personnelJoinToken())await showPersonnelJoin(res.data.session||null);
  else if(schoolAdminApplyToken())showAuth();
  else if(res.data.session)await showApp(res.data.session);else{
    showAuth();
    if(sessionStorage.getItem("lao_email_denied_notice")==="1"){
      sessionStorage.removeItem("lao_email_denied_notice");
      toast("อีเมล Google นี้ยังไม่มีสิทธิ์ใน SMIS กรุณาใช้อีเมลที่ผู้ดูแลบันทึกไว้ในระบบ","error");
    }else if(sessionStorage.getItem("lao_personnel_portal_only_notice")==="1"){
      sessionStorage.removeItem("lao_personnel_portal_only_notice");
      toast("หน้าเข้าสู่ระบบนี้สำหรับบุคลากรเท่านั้น นักเรียนและผู้ปกครองให้เข้าสู่ระบบจากเว็บไซต์ของโรงเรียน","error");
    }else if(sessionStorage.getItem("lao_access_denied_notice")==="1"){
      sessionStorage.removeItem("lao_access_denied_notice");
      toast("บัญชีนี้ยังไม่ได้รับคำเชิญจากผู้ดูแล SMIS","error");
    }
  }
  supabase.auth.onAuthStateChange(async(event,session)=>{
    if(recovering()||event==="PASSWORD_RECOVERY")return;
    if(event==="SIGNED_OUT"||!session){state.session=state.user=state.profile=state.currentMembership=null;state.memberships=[];showAuth();return;}
    if(event==="SIGNED_IN"&&state.reauthenticating)return;
    if(personnelJoinToken()){await showPersonnelJoin(session);return;}
    if(event==="SIGNED_IN")await showApp(session);
  });
}
init();
