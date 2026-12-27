// Run with node --test smis/tests/regression.test.cjs. All services and data are synthetic.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const source=read("assets/js/app.js").replace(/^import .*$/gm,"").replace(/\ninit\(\);\s*$/,"");
const noop=()=>{};
function app(globals={}){
  const XLSX={read:file=>file,utils:{sheet_to_json:sheet=>sheet}};
  const context=vm.createContext({
    URL,URLSearchParams,APP_VERSION:read("VERSION").trim(),XLSX,crypto:null,console,setTimeout,clearTimeout,
    window:{addEventListener:noop,XLSX},document:{addEventListener:noop,querySelector:()=>null,querySelectorAll:()=>[]},
    location:new URL("https://example.invalid/xstage/smis/"),...globals
  });
  vm.runInContext(source+"\nglobalThis.model=state;",context);
  return context;
}
const headers=["ลำดับที่","จังหวัด","อำเภอ","อปท.","ชื่อสถานศึกษา","เลขประจำตัวนักเรียน","รหัส","คำนำหน้า","ชื่อ","นามสกุล","ปีการศึกษา","ภาคเรียน"];
const row=["1","จังหวัด ก","อำเภอ ก","เทศบาล ก","โรงเรียนตัวอย่าง","001","","","ชื่อทดสอบ","นามสกุลทดสอบ","2569","1"];
const sheet=()=>[["รายงาน"],headers.slice(),[],row.slice(),row.map((x,i)=>i===5?"002":x)];
const file=(Sheets,name="RPT318_2569-1.xlsx")=>({name,size:100,arrayBuffer:async()=>({SheetNames:Object.keys(Sheets),Sheets})});
test("row and grade summary agree at decimal thresholds",()=>{
  const a=app();
  for(const [values,type,expected,sum] of [
    [[14.3,20,29.9,15.8],"grade8","4",80],[[12.2,19.9,17.9],"pass_fail","ผ",50],
    [[14.3,20,29.9,15.79],"grade8","3.5",79.99],[[12.2,19.9,17.89],"pass_fail","มผ",49.99],
    [[20,20,20,20],"grade8","4",80],[[20,15,15],"pass_fail","ผ",50]
  ]){
    const board={},book={grading_type:type,components:values.map((_,id)=>({id})),students:[{scores:values.map((score,component_id)=>({component_id,score}))}]};
    const ctx=vm.runInContext("({run:assessmentRefreshRow})",a);
    a.form={dataset:{gradingType:type}};a.board=board;a.cells=values.map(n=>({value:String(n)}));
    // Supply an isolated row without mounting a real grade book.
    a.document.querySelector=()=>a.form;
    ctx.run({querySelectorAll:()=>a.cells,querySelector:key=>board[key]={}});
    assert.equal(board["[data-assessment-result]"].textContent,expected);
    assert.equal(board["[data-assessment-total]"].textContent,String(sum));
    const metrics=a.assessmentBookMetrics(book);
    assert.equal(metrics.results[expected],1);assert.equal(metrics.average,sum);
  }
  for(const [cut,grade,below] of [[50,"1","0"],[55,"1.5","1"],[60,"2","1.5"],[65,"2.5","2"],[70,"3","2.5"],[75,"3.5","3"],[80,"4","3.5"]]){
    for(const delta of [-1,0,1])assert.equal(a.assessmentResult((cut*100+delta)/100,true,"grade8"),delta<0?below:grade);
  }
  assert.equal(a.assessmentResult(100,false,"grade8"),"—");
});
test("failed reading of assessment outcomes blocks editing instead of clearing them",async()=>{
  const a=app({supabase:{rpc:async name=>name==="lao_assessment_outcomes_page"?{error:new Error("connection lost")}:{data:{book:{students:[]}}}}});
  a.model.currentMembership={lao_schools:{id:"school"}};
  await assert.rejects(a.loadAssessmentPage("book"),/connection lost/);
});
test("scores and outcomes go through only one RPC and failure leaves the draft",async()=>{
  const calls=[],events={};
  let done;const failed=new Promise(resolve=>done=resolve);
  const score={value:"20",dataset:{student:"test",component:"comp"}};
  const result={value:"pass",dataset:{student:"test"},hasAttribute:k=>k==="data-assessment-reading"};
  const form={dataset:{bookId:"book",unsaved:"1"},isConnected:true,checkValidity:()=>true,
    addEventListener:(name,fn)=>events[name]=fn,querySelector:()=>null,
    querySelectorAll:key=>key==="[data-assessment-score]"?[score]:key.startsWith("[data-assessment-reading]")?[result]:[]};
  const a=app({FormData:class{get(){return ""}},supabase:{rpc:async(name,params)=>{calls.push([name,params]);return {error:new Error("mock failure")}}}});
  a.document.querySelector=()=>form;a.toast=done;
  a.bindGradeDraft(form);
  events.click({target:{closest:()=>({dataset:{assessmentSave:"draft"}})}});
  assert.equal(await failed,"mock failure");
  assert.equal(calls.length,1);assert.equal(calls[0][0],"lao_save_assessment_bundle");
  assert.equal(calls[0][1].p_scores[0].score,20);assert.equal(calls[0][1].p_outcomes[0].reading_level,"pass");
  assert.equal(form.dataset.unsaved,"1");assert.equal(form.dataset.saving,undefined);
});
test("LEC maps school and student separately even when school name appears first",async()=>{
  const a=app(),p=await a.parseLecFile(file({Sheet1:sheet()}));
  assert.equal(p.rows[0].canonical.first_name_th,"ชื่อทดสอบ");
  assert.equal(p.metadata.school_name_th,"โรงเรียนตัวอย่าง");
  assert.notEqual(p.map.school_name_th,p.map.first_name_th);
  const missing=sheet();missing[1][8]="ชื่อบิดา";
  await assert.rejects(a.parseLecFile(file({Sheet1:missing})),/กรุณาตรวจสอบ ชื่อ/);
});
test("LEC rejects mixed terms and years, including positional fallback",async()=>{
  const a=app();
  for(const col of [10,11]){
    const mixed=sheet();mixed[4][col]=col===10?"2570":"2";
    await assert.rejects(a.parseLecFile(file({Sheet1:mixed})),/ไม่สอดคล้อง/);
    mixed[1][5]="";
    await assert.rejects(a.parseLecFile(file({Sheet1:mixed})),/ไม่สอดคล้อง/);
  }
  await assert.rejects(a.parseLecFile(file({Sheet1:sheet()},"RPT318_2569-2.xlsx")),/ไม่ตรง/);
});
test("LEC ranks complete sheets before legacy pages and asks when ambiguous",async()=>{
  const a=app(),missing=[["สรุป"],[],[],row.slice(0,6)],legacy=[["สรุป"],[],[],row.slice(0,10)];
  const p=await a.parseLecFile(file({Sheet1:missing,LEC:sheet()}));
  assert.equal(p.sheetName,"LEC");assert.equal(p.sheetConfirmed,true);
  const book=file({Sheet1:legacy,LEC:sheet()});
  const scan=await a.parseLecFile(book);
  assert.equal(scan.sheetName,"LEC");assert.equal(scan.sheetConfirmed,false);
  assert.equal((await a.parseLecFile(book,"Sheet1")).sheetConfirmed,true);
});
test("LEC reads beyond row 12000, never sends a partial roster, keeps duplicates for review",async()=>{
  const a=app(),m=sheet();m[12000]=row.map((x,i)=>i===5?"003":x);
  const p=await a.parseLecFile(file({Sheet1:Array.from(m,x=>x||[])}));
  assert.equal(p.rows.length,3);assert.equal(p.rows[2].source_row_no,12001);
  assert.throws(()=>a.lecWorksheetMatrix([Array(513).fill("")]),/ขนาดใหญ่/);
  const many=sheet().slice(0,3).concat(Array.from({length:10001},(_,n)=>row.map((x,i)=>i===5?String(n+1):x)));
  await assert.rejects(a.parseLecFile(file({Sheet1:many})),/10,000/);
  // เลขซ้ำไม่บล็อกไฟล์: ส่งครบทุกแถว ให้ฐานข้อมูลกักไว้รอแก้
  const same=sheet();same[4][5]="001";const d=await a.parseLecFile(file({Sheet1:same}));
  assert.equal(d.rows.length,p.rows.length-1);assert.equal(d.duplicateRows.length,1);assert.equal(d.duplicateRows[0].student_no,"001");
});
function importHarness(){
  const handlers={},classes=new Set(),classList={add:s=>classes.add(s),remove:s=>classes.delete(s)};
  const input={isConnected:true,files:[],addEventListener:(e,f)=>handlers[e]=f};
  const elements={"#lec-file":input,"#lec-import-form":input,"#lec-import-progress":{classList,querySelector:()=>null},"[data-lec-import]":{dataset:{}},"#lec-preview":{querySelector:()=>null}};
  const a=app({confirm:()=>true,setInterval:()=>1,clearInterval:noop,setTimeout:fn=>fn(),
    supabase:{rpc:async name=>({data:name==="lao_lec_school_check"?{can_import:true}:{imported_rows:2}})}});
  a.document.querySelector=k=>elements[k];a.document.body={classList};a.toast=noop;
  a.model.currentMembership={lao_schools:{id:"A"}};
  a.renderLecPreview=p=>a.preview=p.fileName;
  a.bindLec();return {a,handlers,classes,input,elements};
}
test("late result from first file cannot replace selection; reload failure after commit unlocks screen",async()=>{
  const {a,handlers,classes,input,elements}=importHarness();
  const pending={};
  a.parseLecFile=f=>new Promise(resolve=>pending[f.name]=()=>resolve({fileName:f.name,rows:[{}],missingRequired:[],metadata:{academic_year_be:2569,term_no:1},sheetConfirmed:true}));
  input.files=[{name:"A.xlsx"}];const earlier=handlers.change();
  input.files=[{name:"B.xlsx"}];const later=handlers.change();
  pending["B.xlsx"]();await later;pending["A.xlsx"]();await earlier;
  assert.equal(a.preview,"B.xlsx");assert.equal(a.model.lecPreview.fileName,"B.xlsx");
  a.loadContext=async()=>{throw Error("connection lost")};
  let submitted=0;
  a.supabase.rpc=async(_,p)=>{submitted++;assert.equal(p.p_file_name,"B.xlsx");return {data:{imported_rows:1}}};
  await handlers.submit({preventDefault:noop});await handlers.submit({preventDefault:noop});
  assert.equal(submitted,1);assert.equal(a.model.lecImporting,false);
  assert.equal(classes.has("is-lec-importing"),false);assert.match(elements["#lec-preview"].innerHTML,/บันทึกแล้ว/);
});
test("student page loads all 2001 students once, grouped and collapsed",async()=>{
  const offsets=[];
  const a=app({supabase:{rpc:async(_,p)=>{
    const start=p.p_offset;offsets.push(start);
    return {data:{total:2001,items:Array.from({length:Math.min(2001-start,p.p_limit)},(_,i)=>({
      student_id:String(start+i),full_name:"ทดสอบ",grade_level:start+i<10?"อนุบาล 1":"ประถมศึกษาปีที่ 1",classroom:"1",lec_presence_status:"present"
    }))}};
  }}});
  a.location.hash="#/students";a.document.querySelector=()=>({});
  a.model.currentMembership={lao_schools:{id:"B"}};a.canViewStudentDirectory=()=>true;
  const html=await a.studentsHtml();
  assert.deepEqual(offsets,[0,1000,2000]);
  const ids=[...html.matchAll(/href="#\/students\/(\d+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,2001);assert.equal(new Set(ids).size,2001);
  assert.match(html,/class="tree-level" data-tree="อนุบาล"><summary>/);
  assert.match(html,/ป\.1\/1/);assert.doesNotMatch(html,/data-roster-offset| open>/);
  a.model.studentOpen=new Set(["อนุบาล"]);
  assert.match(await a.studentsHtml(),/data-tree="อนุบาล" open>/);
});
test("switching schools starts a clean context without carrying book identifiers",()=>{
  const a=app();let reloaded=0,url;
  a.history={replaceState:(_,__,s)=>url=s};a.location.hash="#/assessment/old-id";
  a.location.reload=()=>reloaded++;
  a.reopenSchool();
  assert.equal(reloaded,1);assert.equal(url,"/xstage/smis/#/assessment");
  const fresh=app().model;
  assert.equal(fresh.assessmentYearId,null);assert.equal(fresh.schoolSetup,null);
  assert.equal(fresh.studentFilters.grade_level,"");
});
test("cancelled academic year change retains draft, pending saves also block a switch",()=>{
  const a=app();
  const handler=source.slice(source.indexOf('  const yearSelect=q("[data-academic-year-select]")'),source.indexOf('  const yearForm=q("#academic-year-form")'));
  const select={value:"new",addEventListener:(_,cb)=>a.change=cb};
  a.document.querySelector=()=>select;a.toast=noop;a.renderRoute=noop;
  Object.assign(a.model,{academicYearId:"old",timetableDirty:true,timetableDraft:[{day_no:1}]});
  let prompts=0;
  a.confirm=()=>{prompts++;return false;};
  vm.runInContext(handler,a);a.change();
  assert.equal(select.value,"old");assert.equal(a.model.timetableDraft.length,1);assert.equal(prompts,1);
  a.confirm=()=>true;a.model.timetableAutosaveInFlight=true;select.value="new";a.change();
  assert.equal(select.value,"old");assert.equal(a.model.timetableDirty,true);
  a.model.timetableAutosaveInFlight=false;select.value="new";a.change();
  assert.equal(a.model.academicYearId,"new");assert.equal(a.model.timetableDirty,false);assert.equal(a.model.timetableDraft,null);
});
test("refresh preserves invitation and unregisters SMIS alone",async()=>{
  const removed=[];
  const a=app({fetch:noop,navigator:{serviceWorker:{getRegistrations:async()=>["/","/xstage/","/xstage/smis/","/xstage/timeflow/"].map(p=>({
    scope:"https://example.invalid"+p,update:noop,unregister:()=>removed.push(p)
  }))}}});
  const token="x".repeat(32);
  a.location.search="?personnel_join="+token+"&unrelated=ignored";a.location.hash="#/overview";
  a.location.replace=url=>a.location=new URL(url);
  a.setPullRefreshState=noop;
  await a.forceRefreshCurrentPage();
  assert.equal(a.personnelJoinToken(),token);assert.deepEqual(removed,["/xstage/smis/"]);
  assert.equal(a.location.searchParams.has("unrelated"),false);
});
test("PWA registers on both sides of load and slow boot stays retryable",()=>{
  for(const ready of ["complete","loading"]){
    let calls=0;const events={};
    const a=app({navigator:{serviceWorker:{register:async()=>{calls++}}}});
    a.document.readyState=ready;
    a.window.addEventListener=(name,fn)=>events[name]=fn;
    a.bindPwaRuntime();
    if(ready==="loading"){assert.equal(calls,0);events.load();}
    assert.equal(calls,1);
  }
  let notice,elapsed;
  const boot={classList:{contains:()=>false},querySelector:()=>({appendChild:el=>notice=el})};
  const script=read("index.html").match(/<script>\s*(window\.smisSlowBootTimer=[\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(script,{window:{setTimeout:(cb,time)=>{elapsed=time;cb()}},document:{getElementById:()=>boot,createElement:()=>({querySelector:()=>({addEventListener:noop})})}});
  assert.equal(elapsed,8000);assert.match(notice.innerHTML,/ลองอีกครั้ง/);assert.equal(boot.innerHTML,undefined);
});
test("rendered grade book and summary use the same grade; missing scores stay incomplete",()=>{
  const a=app();
  const data={own_personnel_id:"teacher",book:{id:"book",personnel_id:"teacher",status:"draft",grading_type:"grade8",
    components:[20,20,30,30].map((max_score,i)=>({id:"c"+i,label:"คะแนน"+i,max_score})),
    students:[{student_id:"s",full_name:"สมมติ",student_no:"1",scores:[14.3,20,29.9,15.8].map((score,i)=>({component_id:"c"+i,score}))}]}};
  const html=a.assessmentBookHtml(data);
  assert.match(html,/data-assessment-total>80</);assert.match(html,/data-assessment-result>4</);
  assert.match(html,/assessment-result-summary"><span><b>4<\/b>/);
  data.book.students[0].scores[0].score=null;
  const incomplete=a.assessmentBookHtml(data);
  assert.match(incomplete,/data-assessment-result>—</);assert(!incomplete.includes('data-assessment-save="submit"'));
});
test("name columns with a merged group header never read the school name",async()=>{
  const a=app(),m=sheet();
  m[1][8]="ชื่อ-นามสกุล";m[1][9]="ชื่อ-นามสกุล";m[2][8]="ชื่อ";m[2][9]="นามสกุล";
  const p=await a.parseLecFile(file({Sheet1:m}));
  assert.equal(p.map.first_name_th,8);assert.equal(p.map.last_name_th,9);
  const partial=sheet();partial[3][9]="";
  assert.equal((await a.parseLecFile(file({Sheet1:partial}))).incompleteNames,1);
});
test("password recovery requires an Auth event, matching passwords and the same account",async()=>{
  const mock=()=>({classList:{add:noop,remove:noop},dataset:{},value:"",events:{},focus:noop,reset:noop,
    addEventListener(name,cb){this.events[name]=cb;}});
  const map=new Map(),get=key=>{if(!map.has(key))map.set(key,mock());return map.get(key)};
  for(const key of ["#signin-form","#recover-password","#new-password"]){
    const form=get(key);form.elements={email:mock(),password:mock(),confirm_password:mock()};form.querySelector=k=>get(key+k);
  }
  const writes=[];let event,redirect,current="one";
  const auth={
    onAuthStateChange:fn=>event=fn,
    resetPasswordForEmail:async(_,opts)=>{redirect=opts.redirectTo;return {}},
    getSession:async()=>({data:{session:{user:{id:current}}}}),
    updateUser:async()=>{writes.push(current);return {}},signOut:async()=>{}
  };
  const a=app({supabase:{auth},clearLaoAuthSession:noop,history:{replaceState:noop},localStorage:{setItem:noop}});
  a.document.querySelector=get;a.toast=noop;a.dismissBootScreen=noop;a.showAuth=noop;
  a.bindPasswordRecovery();
  const form=get("#new-password"),send=()=>form.events.submit({preventDefault:noop});
  await get("#recover-password").events.submit({preventDefault:noop});
  assert.equal(redirect,"https://example.invalid/xstage/smis/");
  form.elements.password.value="demo-password";form.elements.confirm_password.value="demo-password";
  await send();assert.equal(writes.length,0);
  event("PASSWORD_RECOVERY",{user:{id:"one"}});
  form.elements.confirm_password.value="different";await send();assert.equal(writes.length,0);
  form.elements.confirm_password.value="demo-password";current="two";await send();assert.equal(writes.length,0);
  current="one";await send();assert.deepEqual(writes,["one"]);
});
test("dropped connection during import checks whether the file was saved",async()=>{
  const a=app({setTimeout:fn=>fn()});
  const query=rows=>({select(){return this;},eq(){return this;},limit:async()=>rows});
  a.supabase={from:()=>query({data:[{id:1}]})};
  assert.equal(await a.lecImportSaved("A","x"),true);
  a.supabase={from:()=>query({data:[]})};
  assert.equal(await a.lecImportSaved("A","x"),false);
  a.supabase={from:()=>query({error:{message:"offline"}})};
  assert.equal(await a.lecImportSaved("A","x"),null);
});
test("roster export makes one sheet per room and keeps student numbers as text",async()=>{
  const sheets=[];let saved="";
  const items=[{class_no:1,student_no:"00123",first_name_th:"ก",grade_level:"ประถมศึกษาปีที่ 1",classroom:"4",lec_presence_status:"present"},
    {class_no:1,student_no:"9",first_name_th:"ข",grade_level:"อนุบาล 1",classroom:"1",lec_presence_status:"not_in_latest_lec"}];
  const a=app();
  a.supabase={rpc:async()=>({data:{items,total:2}})};
  a.window.XLSX=a.XLSX={utils:{book_new:()=>({}),aoa_to_sheet:rows=>({rows}),book_append_sheet:(wb,ws,name)=>sheets.push([name,ws.rows])},writeFile:(wb,name)=>saved=name};
  assert.equal(await a.exportStudentRoster("A",2569,2),2);
  assert.deepEqual(sheets.map(s=>s[0]),["ป.1-4","อ.1-1"]);
  assert.equal(sheets[0][1][1][1],"00123");
  assert.equal(saved,"รายชื่อนักเรียน_2569_เทอม2.xlsx");
});

test("attendance counts late as present and keeps unsaved taps",()=>{
  const a=app();
  assert.equal(a.attendanceSummary({a:"sick",b:"late"},12),"มา 11 · ไม่มา 1 · สาย 1");
  a.model.currentMembership={lao_schools:{id:"B"}};
  a.model.attendanceDrafts={"B|2026-12-27|อนุบาล 1|1":{x:"absent"}};
  const html=a.attendanceRoomHtml("2026-12-27",{grade:"อนุบาล 1",room:"1"},[{student_id:"x",class_no:1,full_name:"ทดสอบ",status:"present"}]);
  assert.match(html,/data-att-mark="absent" data-student="x" aria-pressed="true"/);
});

test("attendance dashboard percentages ignore unchecked rooms",()=>{
  const a=app();
  const t=a.attendanceTotals([{total:10,marked:10,absent:1,on_leave:0,sick:1,late:2},{total:20,marked:0,absent:0,on_leave:0,sick:0,late:0}]);
  assert.deepEqual([t.done,t.rooms,t.present,t.percent,t.late],[1,2,8,80,2]);
  assert.equal(a.attendanceTotals([]).percent,null);
});

test("join request matches one registry person by name",()=>{
  const a=app(),people=[{id:"1",first_name_th:"สม ชาย",last_name_th:"ใจดี"},{id:"2",first_name_th:"ก",last_name_th:"ข"}];
  assert.equal(a.matchRegistryPerson({first_name_th:"สมชาย",last_name_th:"ใจดี"},people).id,"1");
  assert.equal(a.matchRegistryPerson({first_name_th:"ไม่มี",last_name_th:"ชื่อ"},people),null);
});

test("attendance summary flags students below 80 percent and lists months",()=>{
  const a=app(),x={recorded:10,absent:2,on_leave:1,sick:0,late:3};
  assert.equal(a.attendanceRate(x),70);
  assert.equal(a.attendanceLow(x),true);
  assert.equal(a.attendanceLow({...x,on_leave:0}),false);
  assert.equal(a.attendanceRate({recorded:0,absent:0,on_leave:0,sick:0}),null);
  assert.deepEqual(Array.from(a.attendanceMonths("2026-09-18","2026-12-27")),["2026-09","2026-10","2026-11","2026-12"]);
});

test("pp5 sheet totals scores and joins attendance by student number",()=>{
  const a=app();
  a.model.currentMembership={lao_schools:{id:"A",name_th:"ทดสอบ"}};
  const data={years:[{id:"y",year_be:2569,terms:[{id:"t",name:"ภาคเรียนที่ 2",is_current:true}]}],selected_year_id:"y",selected_term_id:"t",
    book:{class_short:"ป.1/4",subject_name:"ภาษาไทย",grading_type:"grade8",components:[{id:"c",label:"สอบ",max_score:100}],
      students:[{student_no:"00007",class_no:1,full_name:"ก",scores:[{component_id:"c",score:72}],outcome:{reading_level:"good"}}]}};
  const html=a.pp5Html(data,{school_days:5,items:[{student_no:"00007",recorded:5,absent:1,on_leave:0,sick:0}]});
  assert.match(html,/ปพ\.5/);
  assert.match(html,/<td>72<\/td><td>3<\/td>/);
  assert.match(html,/<td>80<\/td>/);
});

test("simple course table builds outcomes, units and a score plan",()=>{
  const a=app();
  const p=a.courseSimplePayload([{term_no:1,final:"30",units:[{title:"สระ",codes:"ท 1.1 ป.1/1,  ท 1.1 ป.1/2",hours:"10",score:"70"},{title:"",codes:"",hours:"",score:""}]}],null);
  assert.equal(p.units.length,1);
  assert.equal(p.outcomes.length,2);
  assert.deepEqual(Array.from(p.assessment_plan,x=>[x.label,x.max_score,x.unit_no]),[["สระ","70","1"],["สอบปลายภาค","30",""]]);
  assert.equal(a.courseSimpleFits(p),true);
  assert.equal(a.courseSimpleFits({units:[],assessment_plan:[{term_no:1,category:"midterm"}]}),false);
});
