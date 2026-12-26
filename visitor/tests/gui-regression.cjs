/* Offline synthetic GUI regression. No real account, device, database or notification. */
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
(async()=>{
 const Drive=await import("../drive.js"),Reader=await import("../card-bridge.js"),Card=await import("../card-ocr.js"),Camera=await import("../camera-capture.js"),source=fs.readFileSync(path.join(__dirname,"../app.js"),"utf8").replace(/^import .*;$/gm,"").replace(/init\(\)\.catch\(e=>\{state\.appReady=true;render\(\);toast\(msg\(e\)\)\}\);\s*$/,"");
 const captured=[],ocrRetries=[];const cardMock={...Card,scanLocalText:async(card,progress,options)=>{ocrRetries.push({card,options});return {name:"นาย สมมติ ตัวอย่าง",status:"อ่านชื่อ–สกุลจากบัตรแล้ว",code:"ok"}},rotatePortraitPhoto:async(photo,angle)=>{assert.equal(angle,180);return photo+"-rotated"},scanCardPortrait:async(card,angle,progress,boxes,retry)=>{captured.push({card,retry});return {photo:"recropped",method:"structure"}}};
 const handlers={},dataStore=new Map(),local=new Map();
 const element=(id="")=>({id,innerHTML:"",textContent:"",hidden:true,inert:false,attrs:{},style:{},classList:{items:new Set(),add(k){this.items.add(k)},remove(k){this.items.delete(k)},toggle(k,on){on?this.add(k):this.remove(k)}},setAttribute(k,v){this.attrs[k]=v},replaceChildren(){},addEventListener(){},focus(){doc.activeElement=this},getBoundingClientRect(){return {bottom:54}}});
 const root=element("app");root.addEventListener=(type,fn)=>handlers[type]=fn;
 const toast=element("toast"),print=element("print-pass"),busy=element("busy-layer"),body=element("body"),menuPanel=element("menu-panel"),profilePanel=element("profile-panel"),shade=element("panel-shade"),menuTrigger=element("menu-trigger"),profileTrigger=element("profile-trigger"),main=element("main"),header=element("header"),menuClose=element("menu-close"),profileClose=element("profile-close"),orgSelect=element("org-switch"),menuLast=element("nav-last"),profileLast=element("logout");
 const panels=[menuPanel,profilePanel];for(const [p,items] of [[menuPanel,[menuClose,orgSelect,menuLast]],[profilePanel,[profileClose,profileLast]]]){items.forEach(i=>i.hidden=false);p.querySelector=()=>items[0];p.querySelectorAll=()=>items;p.contains=el=>items.includes(el)}
 root.children=[header,menuPanel,profilePanel,shade,main,busy];
 const elements=[root,toast,print,busy,body,menuPanel,profilePanel,shade,menuTrigger,profileTrigger,main,header,orgSelect];
 const doc={getElementById:id=>elements.find(el=>el.id===id)||null,activeElement:null,body,addEventListener:(type,fn)=>handlers[type]=fn};
 const store=m=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
 let printCount=0;class SyntheticForm{constructor(values){this.id="checkin-form";this.values=values}}class SyntheticFormData{constructor(f){this.values=f.values}*[Symbol.iterator](){yield*Object.entries(this.values)}}
 const ctx=vm.createContext({HTMLFormElement:SyntheticForm,FormData:SyntheticFormData,crypto:{randomUUID:()=>require("node:crypto").randomUUID()},CONFIG:{appUrl:"https://webbase-x.github.io/xstage/visitor/",url:"https://example.test"},Card:cardMock,Camera,Reader,Drive,AbortController,document:doc,window:{addEventListener(){},print(){printCount++}},navigator:{userAgent:"Synthetic",platform:"Synthetic",maxTouchPoints:0},matchMedia:()=>({matches:false}),sessionStorage:store(dataStore),localStorage:store(local),location:{href:"https://webbase-x.github.io/xstage/visitor/"},history:{replaceState(){}},URL,URLSearchParams,Intl,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,console});
 vm.runInContext(source+'\nstate.appReady=true;state.session=null;render();globalThis.test={departmentNames,settingsView,tryAutoSave,work,state,render,home,overview,checkin,nav,googleLogin,bootstrap,readEntry,checkoutUrl,parsePass,completeCheckout,checkoutDuration,cameraSettingsView,cameraOptions,saveCameraPreference,departmentsView,followPanel,destinationFields,setPanel,panelKeydown,setClient:v=>client=v};',ctx);
 const t=ctx.test,s=t.state;
 assert.match(root.innerHTML,/เสียบบัตรประชาชน/);assert.match(root.innerHTML,/ถ่ายรูปบัตร/);assert.match(root.innerHTML,/เข้าสู่ระบบด้วย Google/);assert.match(root.innerHTML,/VISITOR <small class="brand-version">v2\.6\.0<\/small>/);assert.doesNotMatch(root.innerHTML,/login-visual|checkin-form|ออกจากระบบ/);
 // Public choices require Google, without accessing camera or card reader.
 let login=0;
 t.setClient({auth:{signInWithOAuth:async opt=>{assert.equal(opt.provider,"google");login++;return {error:null}}}});
 const click=async(action,value="")=>{handlers.click({target:{closest:()=>({dataset:{action,value}})}});await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));};
 await click("service-start","camera");assert.equal(login,1);assert.equal(dataStore.get("visitor-service-method"),"camera");
 s.pendingJoin="a".repeat(64);t.render();assert.match(root.innerHTML,/เข้าร่วมหน่วยงาน/);assert.doesNotMatch(root.innerHTML,/เสียบบัตรประชาชน/);s.pendingJoin=null;
 const user={id:"synthetic-user",user_metadata:{full_name:"ผู้ทดสอบ"},email:"tester@example.invalid"};
 const makeData=role=>({role,org:{id:"tenant-a",name:"หน่วยงานทดสอบ"},members:[{user_id:"synthetic-user",display_name:"ผู้ทดสอบ",active:true,role}],stats:{today:0,active:0},visits:[],line:{configured:false},push_devices:0,line_linked:false});
 s.session={user};s.org="tenant-a";s.orgs=[{id:"tenant-a",name:"หน่วยงานทดสอบ"}];s.data=makeData("owner");s.tab="home";t.render();
 assert.match(root.innerHTML,/หน้าบริการ/);assert.match(root.innerHTML,/ภาพรวม/);assert.match(root.innerHTML,/เสียบบัตรประชาชน/);assert.match(root.innerHTML,/ถ่ายรูปบัตร/);assert.match(root.innerHTML,/สมาชิก/);assert.match(root.innerHTML,/ตั้งค่า/);
 const headerOnly=root.innerHTML.split("</header>")[0];
 assert.match(headerOnly,/VISITOR <small class="brand-version">v2\.6\.0<\/small>/);assert.match(headerOnly,/id="menu-trigger"/);assert.match(headerOnly,/id="profile-trigger"/);
 assert.doesNotMatch(headerOnly,/ออกจากระบบ|org-switch|data-value="history"/);
 assert.match(root.innerHTML,/id="menu-panel".*?hidden/s);assert.match(root.innerHTML,/id="profile-panel".*?hidden/s);
 assert.match(root.innerHTML,/id="org-switch"/);assert.match(root.innerHTML,/บัญชีของฉัน/);assert.match(root.innerHTML,/ออกจากระบบ/);
 assert.doesNotMatch(root.innerHTML,/<nav class="nav"/);
 const oldMarkup=root.innerHTML;
 await click("panel-toggle","menu");assert.equal(s.panel,"menu");assert.equal(menuPanel.hidden,false);assert.equal(shade.hidden,false);assert.equal(profilePanel.hidden,true);assert.equal(menuTrigger.attrs["aria-expanded"],"true");
 assert.equal(main.inert,true);assert.equal(header.inert,true);assert.equal(doc.activeElement,menuClose);
 assert.equal(root.innerHTML,oldMarkup);
 let prevented=false;doc.activeElement=menuLast;handlers.keydown({key:"Tab",shiftKey:false,preventDefault(){prevented=true}});assert.equal(prevented,true);assert.equal(doc.activeElement,menuClose);
 handlers.keydown({key:"Escape",preventDefault(){}});assert.equal(s.panel,null);assert.equal(main.inert,false);assert.equal(menuPanel.hidden,true);assert.equal(doc.activeElement,menuTrigger);
 await click("panel-toggle","profile");assert.equal(s.panel,"profile");assert.equal(profilePanel.hidden,false);assert.equal(menuPanel.hidden,true);assert.equal(doc.activeElement,profileClose);assert.equal(profilePanel.style.top,"64px");
 await click("panel-close");assert.equal(s.panel,null);assert.equal(doc.activeElement,profileTrigger);
 await click("panel-toggle","profile");await click("tab","account");assert.equal(s.panel,null);assert.equal(s.tab,"account");assert.match(root.innerHTML,/บัญชีของฉัน/);await click("tab","home");

 await click("service-start","manual");
 assert.equal(s.tab,"checkin");assert.match(root.innerHTML,/id="checkin-form"/);assert.match(root.innerHTML,/ชื่อ สกุล<input type="text" name="visitor_name"/);assert.doesNotMatch(root.innerHTML,/ข้อความจากบัตร|<textarea name="visitor_name"/);assert.match(root.innerHTML,/รูปบัตร \/ บุคคล/);assert.match(root.innerHTML,/แตะไอคอนกล้องเพื่อถ่ายบุคคลที่เข้าพบ/);assert.doesNotMatch(root.innerHTML,/data-action="portrait-camera"|ถ่ายเฉพาะรูป/);assert.match(root.innerHTML,/บันทึกและพิมพ์ใบผ่าน/);assert.doesNotMatch(root.innerHTML,/ชื่อ–สกุล.*ที่อยู่|type="checkbox"/);
 s.draft={visitor_name:"สมมติ ตัวอย่าง",purpose:"ทดสอบ"};s.face="synthetic";t.render();assert.match(root.innerHTML,/data:image\/jpeg;base64,synthetic/);assert.match(root.innerHTML,/alt="รูปบัตรหรือบุคคลที่เข้าพบ"/);assert.match(root.innerHTML,/data-action="portrait-remove"/);const formMarkup=root.innerHTML;await click("panel-toggle","menu");await click("panel-close");assert.equal(root.innerHTML,formMarkup);assert.equal(s.draft.visitor_name,"สมมติ ตัวอย่าง");assert.equal(s.face,"synthetic");await click("portrait-rotate");assert.equal(s.face,"synthetic-rotated");assert.equal(s.draft.visitor_name,"สมมติ ตัวอย่าง");await click("portrait-remove");assert.equal(s.face,"");assert.equal(s.draft.visitor_name,"สมมติ ตัวอย่าง");assert.equal(s.draft.purpose,"ทดสอบ");assert.match(root.innerHTML,/แตะไอคอนกล้องเพื่อถ่ายบุคคลที่เข้าพบ/);s.face="synthetic";const original={width:1000,height:630};s.cardCapture=original;s.cardAnalysis={method:"structure",angle:0,boxes:[]};t.render();assert.match(root.innerHTML,/data-action="portrait-recrop"/);assert.match(root.innerHTML,/data-action="ocr-retry"/);await click("ocr-retry");assert.equal(ocrRetries[0].card,original);assert.equal(ocrRetries[0].options.retry,true);assert.equal(s.face,"synthetic");assert.equal(s.draft.visitor_name,"นาย สมมติ ตัวอย่าง");assert.equal(s.draft.purpose,"ทดสอบ");assert.doesNotMatch(root.innerHTML,/ถ่ายเฉพาะรูป|data-action="portrait-camera"/);await click("portrait-recrop");assert.equal(s.face,"recropped");assert.equal(captured.length,1);assert.equal(captured[0].card,original);assert.equal(captured[0].retry,true);await click("manual");assert.equal(s.face,"recropped");assert.equal(s.cardCapture,original);await click("service-cancel");assert.equal(original.width,0);assert.equal(original.height,0);assert.equal(s.cardCapture,null);assert.equal(s.tab,"home");assert.equal(s.face,"");assert.equal(Object.keys(s.draft).length,0);
 await click("tab","overview");assert.match(root.innerHTML,/ภาพรวมผู้มาติดต่อ/);assert.match(root.innerHTML,/เชิญสมาชิก/);
 s.tab="home";s.data=makeData("guard");t.render();assert.match(root.innerHTML,/เสียบบัตรประชาชน/);{const keep=s.data.visits;s.data.visits=[{id:"p1",pass_no:"ABC123",visitor_name:"สมชาย ตัวอย่าง",recipient_name:"ไม่ระบุ",purpose:"ไม่ระบุ",checked_in_at:"2026-12-01T01:00:00Z",checked_out_at:"2026-12-01T02:00:00Z"}];s.tab="history";t.render();assert.match(root.innerHTML,/data-action="pass-view" data-value="p1"/);s.viewPass="p1";t.render();assert.match(root.innerHTML,/class="pass-view"/);assert.match(root.innerHTML,/สมชาย ตัวอย่าง/);assert.match(root.innerHTML,/pass-close/);s.viewPass=null;s.data.visits=keep;s.tab="home";}assert.match(t.nav(),/data-value="settings"/);assert.doesNotMatch(t.nav(),/data-value="members"|data-value="camera-settings"/);s.tab="settings";t.render();assert.match(root.innerHTML,/ตั้งค่ากล้อง/);assert.doesNotMatch(root.innerHTML,/id="org-settings"|id="line-settings"/);s.tab="home";t.render();
 s.data=makeData("member");t.render();assert.match(root.innerHTML,/รายการติดต่อของฉัน/);assert.doesNotMatch(root.innerHTML,/เสียบบัตรประชาชน|ถ่ายรูปบัตร|data-value="checkout"|data-value="members"/);
 await click("service-start","manual");assert.equal(s.tab,"home");assert.doesNotMatch(root.innerHTML,/checkin-form/);
 s.tab="notify";t.render();assert.match(root.innerHTML,/เปิดรับแจ้งเตือนอุปกรณ์นี้/);assert.match(root.innerHTML,/LINE OA/);
 s.org=null;s.data=null;s.tab="onboarding";t.render();assert.match(root.innerHTML,/สร้างหน่วยงานใหม่/);assert.match(root.innerHTML,/เข้าร่วมหน่วยงาน/);
 // Pending service method survives sign-in and routes authorized staff to the form, not to hardware permission automatically.
 let userCalls=0;const session={user};
 t.setClient({rpc:async(name,args)=>{assert.equal(name,"visitor_action");userCalls++;if(args.p_action==="bootstrap")return {data:{organizations:[{id:"tenant-a",name:"หน่วยงานทดสอบ"}]}};if(args.p_action==="dashboard")return {data:makeData("owner")};throw Error(args.p_action)}});
 await t.bootstrap(session);assert.equal(s.tab,"checkin");assert.equal(s.entryMethod,"camera");assert.equal(userCalls,2);assert.equal(dataStore.has("visitor-service-method"),false);assert.match(root.innerHTML,/ถ่ายรูปบัตร/);
 assert.equal(Card.readCardText("บัตรพนักงาน\nน.ส. ทดสอบ ระบบ\nเลขประจำตัว 0000000000000").text.replace(/\s+/g,""),"น.ส.ทดสอบระบบ");
 // Execute the real submit handler against a synthetic RPC implementing the
 // legacy nonempty-purpose constraint. No live visitor records are created.
 assert.match(root.innerHTML,/เรื่องที่ติดต่อ \(ถ้ามี\)<input name="purpose" maxlength="200"/);
 assert.doesNotMatch(root.innerHTML,/<input[^>]*name="purpose"[^>]*required/);
 assert.match(root.innerHTML,/<input[^>]*name="visitor_name"[^>]*required/);
 assert.match(root.innerHTML,/<select[^>]*name="recipient_id"[^>]*required/);
 const saved=[];
 t.setClient({rpc:async(name,args)=>{
  if(args.p_action==="checkin"){const payload=args.p_data;assert.ok(payload.purpose.length>=1&&payload.purpose.length<=200);assert.ok(payload.visitor_name&&payload.recipient_id);saved.push({...payload});return {data:{id:payload.request_id,pass_no:"TESTPASS"}}}
  if(args.p_action==="dashboard")return {data:makeData("owner")};
  throw Error(args.p_action)
 },functions:{invoke:async()=>({data:{ok:true}})}});
 for(const [input,expected] of [[undefined,"ไม่ระบุ"],["","ไม่ระบุ"],["  ","ไม่ระบุ"],[" นัดหมาย ","นัดหมาย"]]){
  s.tab="checkin";s.entryMethod="manual";s.draft={};t.render();
  const values={visitor_name:"สมมติ ตัวอย่าง",recipient_id:"synthetic-user",vehicle_plate:""};
  if(input!==undefined)values.purpose=input;
  const form=new SyntheticForm(values);
  elements.push(form);
  handlers.submit({target:form,preventDefault(){}});
  for(let i=0;i<6;i++)await new Promise(r=>setImmediate(r));
  elements.pop();
  assert.equal(saved.at(-1).purpose,expected);
  assert.equal(s.tab,"checkin","next visitor starts with the same method");assert.equal(s.entryMethod,"manual");assert.equal(JSON.stringify(s.draft),"{}");
  assert.match(print.innerHTML,new RegExp("เรื่อง: "+expected));
 }
 assert.equal(saved.length,4);assert.equal(printCount,4);
 // Department directory and subscription settings are available only in the intended views.
 s.org="tenant-a";s.data={...makeData("owner"),departments:[{id:"department-a",name:"ฝ่ายธุรการ",active:true}],contacts:[{id:"contact-a",department_id:"department-a",name:"ผู้รับพบ A",active:true}],followed_departments:["department-a"]};
 assert.match(t.departmentsView(),/ฝ่ายธุรการ/);assert.deepEqual([...t.departmentNames(" ฝ่ายบุคคล, ฝ่ายวิชาการ,,ฝ่ายบุคคล， ฝ่ายธุรการ ",["ฝ่ายธุรการ"])],["ฝ่ายบุคคล","ฝ่ายวิชาการ"]);assert.match(t.departmentsView(),/ผู้รับพบ A/);
 assert.match(t.followPanel(),/value="department-a" checked/);
 assert.match(t.destinationFields({department_id:"department-a",recipient_id:"contact:contact-a"}),/value="contact:contact-a" selected/);
 assert.match(t.destinationFields({department_id:"department-a"}),/ติดต่อฝ่ายโดยตรง/);
 assert.doesNotMatch(t.destinationFields({department_id:"department-a"}),/name="recipient_id" required/);
 // New QR is an app URL, legacy pass remains valid, foreign URLs are rejected.
 const exitOrg="00000000-0000-4000-8000-000000000001";s.org=exitOrg;
 const qr=t.checkoutUrl("ABCDEF1234");
 assert.match(qr,/#checkout=ABCDEF1234&org=/);
 assert.equal(t.parsePass(qr).pass,"ABCDEF1234");
 assert.equal(t.parsePass("abcdef1234").pass,"ABCDEF1234");
 assert.equal(t.parsePass(qr.replace("webbase-x.github.io","evil.example")),null);
 ctx.location.href=qr;t.readEntry();assert.equal(s.pendingCheckout.org,exitOrg);
 let exits=0;
 t.setClient({rpc:async(name,args)=>{
   if(args.p_action==="bootstrap")return {data:{organizations:[{id:exitOrg,name:"Test"}]}};
   if(args.p_action==="dashboard")return {data:{...makeData("guard"),org:{id:exitOrg,name:"Test"}}};
   if(args.p_action==="checkout"){assert.equal(args.p_org,exitOrg);assert.equal(args.p_data.pass_no,"ABCDEF1234");exits++;return {data:{ok:true,status:"CHECKED_OUT",visit:{visitor_name:"ผู้มาติดต่อทดสอบ",checked_in_at:"2026-12-24T07:10:00Z",checked_out_at:"2026-12-24T07:35:00Z",issued_by_name:"เจ้าหน้าที่ A",checked_out_by_name:"เจ้าหน้าที่ B"}}}}
   throw Error(args.p_action)
 }});
 await t.bootstrap(session);assert.equal(exits,1);assert.equal(s.tab,"checkout");assert.match(root.innerHTML,/บันทึกออกเรียบร้อยแล้ว/);assert.match(root.innerHTML,/ผู้มาติดต่อทดสอบ/);assert.match(root.innerHTML,/25 นาที/);assert.match(root.innerHTML,/เจ้าหน้าที่ A/);assert.match(root.innerHTML,/เจ้าหน้าที่ B/);assert.doesNotMatch(root.innerHTML,/id="checkout-form"/);assert.match(root.innerHTML,/สแกน QR รายการถัดไป/);
 await t.bootstrap(session);assert.equal(exits,1);
 // Member scan does not call checkout, even when a QR targets an organization the user belongs to.
 s.pendingCheckout={org:exitOrg,pass:"ABCDEF1234"};dataStore.set("visitor-pending-org",exitOrg);
 t.setClient({rpc:async(name,args)=>{
   if(args.p_action==="bootstrap")return {data:{organizations:[{id:exitOrg,name:"Test"}]}};
   if(args.p_action==="dashboard")return {data:makeData("member")};
   if(args.p_action==="checkout"){exits++;throw Error("unexpected checkout")}
   throw Error(args.p_action)
 }});
 await t.bootstrap(session);assert.equal(exits,1);assert.equal(s.pendingCheckout,null);

 // Service flow settings: both off saves a completed scan with no recipient, notify or print.
 {
  const calls=[];let dup=false;
  const data=makeData("owner");data.org={id:"tenant-a",name:"Test",auto_print:false,require_recipient:false};
  s.session={user};s.org="tenant-a";s.data=data;s.tab="settings";t.render();assert.match(t.nav(),/data-value="settings"/);assert.doesNotMatch(t.nav(),/data-value="(service|reader)-settings"/);
  assert.match(root.innerHTML,/การลงทะเบียน/);assert.equal(root.innerHTML.match(/บันทึกการตั้งค่า/g).length,1,"one save button");assert.doesNotMatch(root.innerHTML.match(/id="flow-preview"[^>]*>.*?<\/div>/)[0],/เลือกผู้รับพบ|รับใบผ่าน/);
  s.tab="home";t.render();assert.match(root.innerHTML,/เลือกวิธียืนยันตัวตนเพื่อลงทะเบียน/);assert.match(root.innerHTML,/<b>2<\/b><span>บันทึก<\/span>/);assert.doesNotMatch(root.innerHTML,/<b>3<\/b>/);
  s.tab="checkin";s.entryMethod="smartcard";s.source="SMARTCARD";s.draft={};t.render();
  assert.doesNotMatch(root.innerHTML,/name="recipient_id"|บันทึกและพิมพ์/);assert.match(root.innerHTML,/บันทึกข้อมูล<\/button>/);
  t.setClient({rpc:async(n,a)=>{calls.push(a);if(a.p_action==="checkin")return {data:{id:"v1",pass_no:"ABCDEF1234",duplicate:dup}};if(a.p_action==="dashboard")return {data};throw Error(a.p_action)},functions:{invoke:async()=>{throw Error("notify must not be called")}}});
  let submits=0;const form={id:"checkin-form",values:{visitor_name:"สมมติ ตัวอย่าง"},requestSubmit(){submits++;const f=new SyntheticForm(this.values);handlers.submit({target:f,preventDefault(){}})}};
  elements.push(form);
  form.values={visitor_name:""};s.autoSave=true;await t.work(async()=>{});assert.equal(submits,0,"incomplete data waits for the officer");
  form.values={visitor_name:"สมมติ ตัวอย่าง"};s.draft={};const printed=printCount;s.autoSave=true;await t.work(async()=>{});for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));
  assert.equal(submits,1);const sent=calls.find(a=>a.p_action==="checkin").p_data;assert.equal(sent.recipient_id,null);assert.equal(sent.auto,true);assert.equal(printCount,printed);assert.equal(s.tab,"checkin");assert.equal(s.entryMethod,"smartcard");
  // With a recipient required, nothing is saved until one is chosen.
  data.org.require_recipient=true;s.tab="checkin";s.source="OCR";s.draft={};t.tryAutoSave();assert.equal(submits,1);
  elements.splice(elements.indexOf(form),1);
 }

 const css=fs.readFileSync(path.join(__dirname,"../style.css"),"utf8"),manifest=JSON.parse(fs.readFileSync(path.join(__dirname,"../manifest.webmanifest"),"utf8"));
 assert.match(css,/#0f2c59/);assert.match(css,/#c8a24a/);assert.match(css,/\.choices\{grid-template-columns:1fr/);assert.equal(manifest.name,"X-Stage VISITOR");assert.equal(manifest.scope,"/xstage/visitor/");
 console.log("PASS: WCS service landing, Google-first, invitation, staff/member roles, card flow, cancel privacy, overview, notifications, onboarding, pending mode, OCR extraction and PWA scope, compact header, menu/profile, focus trap, Escape, preserved draft");
})().catch(e=>{console.error(e);process.exitCode=1})
