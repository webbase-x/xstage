import {createClient} from "npm:@supabase/supabase-js@2.95.3";
import webpush from "npm:web-push@3.6.7";
const ORIGIN="https://webbase-x.github.io";
const APP=ORIGIN+"/xstage/visitor/";
const env=(k:string)=>Deno.env.get(k)||"";
const db=createClient(env("SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
const headers={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"no-store","Content-Type":"application/json"};
const out=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers});
const uuid=(x:unknown)=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
function fail(code:string,status=400){throw Object.assign(new Error(code),{status,publicCode:code})}
function unwrap(r:any){if(r.error){const allowed=["line_already_used","forbidden","rate_limited","invalid_line_config","not_a_member"];fail(allowed.includes(r.error.message)?r.error.message:"database_error",r.error.code==="42501"?403:400)}return r.data}
const service=(action:string,org:string,data:unknown={})=>db.rpc("visitor_service_action",{p_action:action,p_org:org,p_data:data}).then(unwrap);
const vapid=()=>({subject:env("VISITOR_VAPID_SUBJECT"),publicKey:env("VISITOR_VAPID_PUBLIC_KEY"),privateKey:env("VISITOR_VAPID_PRIVATE_KEY")});
const pushReady=()=>Object.values(vapid()).every(Boolean);
function safeEndpoint(value:string){try{const u=new URL(value);return u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(u.hostname)}catch{return false}}
async function sendPush(org:string,s:any,payload:unknown){
 if(!pushReady()||!safeEndpoint(s.endpoint))return false;
 try{
  const request=webpush.generateRequestDetails({endpoint:s.endpoint,keys:{auth:s.auth,p256dh:s.p256dh}},JSON.stringify(payload),{TTL:300,vapidDetails:vapid()});
  const r=await fetch(s.endpoint,{method:"POST",headers:request.headers,body:request.body,redirect:"error",signal:AbortSignal.timeout(8000)});
  if([404,410].includes(r.status))await service("push_dead",org,{id:s.id}).catch(()=>{});
  return r.ok;
 }catch{return false}
}
async function linePush(token:string,to:string,text:string){
 const r=await fetch("https://api.line.me/v2/bot/message/push",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({to,messages:[{type:"text",text}]}),signal:AbortSignal.timeout(8000),redirect:"error"});
 return r.ok;
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return out({error:"method_not_allowed"},405);
 if(req.headers.get("origin")&&req.headers.get("origin")!==ORIGIN)return out({error:"origin_denied"},403);
 try{
  const auth=req.headers.get("authorization")||"";
  if(!auth.startsWith("Bearer "))fail("sign_in_required",401);
  const {data:{user},error}=await db.auth.getUser(auth.slice(7));
  if(error||!user||user.is_anonymous)fail("sign_in_required",401);
  const providers=user.app_metadata?.providers;
  if(user.app_metadata?.provider!=="google"&&!(Array.isArray(providers)&&providers.includes("google")))fail("google_required",403);
  if(Number(req.headers.get("content-length")||0)>16000)fail("request_too_large",413);
  const raw=await req.text();if(raw.length>16000)fail("request_too_large",413);
  let p:any;try{p=JSON.parse(raw)}catch{fail("invalid_request")}
  const action=p?.action,org=p?.org_id,userID=user.id;
  if(action==="config")return out({push_ready:pushReady(),vapid_public_key:pushReady()?vapid().publicKey:null});
  if(!uuid(org))fail("invalid_org");
  const client=createClient(env("SUPABASE_URL"),env("SUPABASE_ANON_KEY"),{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
  if(action==="line_config"){
   const d=unwrap(await client.rpc("visitor_action",{p_action:"dashboard",p_org:org,p_data:{}}));
   if(!["owner","admin"].includes(d?.role))fail("forbidden",403);
   const token=String(p.channel_access_token||"").trim(),secret=String(p.channel_secret||"").trim();
   if(token.length<20||token.length>3000||secret.length<16||secret.length>300)fail("invalid_line_config");
   // Verify the account token before persisting secrets. The webhook signature verifies the channel secret.
   const botResp=await fetch("https://api.line.me/v2/bot/info",{headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(8000)});
   if(!botResp.ok)fail("line_token_invalid");
   const bot=await botResp.json();
   if(!/^U[0-9a-fA-F]{32}$/.test(bot?.userId)||!/^@[A-Za-z0-9._-]{2,60}$/.test(bot?.basicId))fail("invalid_line_bot");
   await service("line_save",org,{user_id:userID,token,secret,bot_user_id:bot.userId,basic_id:bot.basicId,bot_name:String(bot.displayName||bot.basicId).slice(0,120)});
   return out({ok:true,basic_id:bot.basicId,bot_name:String(bot.displayName||bot.basicId).slice(0,120),webhook:env("SUPABASE_URL")+"/functions/v1/visitor-line-webhook?org="+org});
  }
  if(action==="test_push"){
   const data=await service("test_push",org,{user_id:userID});
   const devices=data?.devices||[];
   if(!pushReady())return out({sent:false,status:"NOT_CONFIGURED"});
   const target=typeof p.endpoint==="string"?devices.filter((x:any)=>x.endpoint===p.endpoint):[];
   const sent=(await Promise.all(target.map((s:any)=>sendPush(org,s,{title:"X-Stage VISITOR",body:"ทดสอบการแจ้งเตือน",url:APP+"?org="+org,tag:"visitor-test"})))).some(Boolean);
   return out({sent,status:sent?"SENT":target.length?"FAILED":"NO_SUBSCRIPTION"});
  }
  if(action==="notify"){
   if(!uuid(p.visit_id))fail("invalid_visit");
   const claim=await service("notify_claim",org,{user_id:userID,visit_id:p.visit_id});
   if(!claim)return out({status:"ALREADY_SENT_OR_CLOSED"});
   const url=APP+"?org="+org+"&visit="+claim.id;
   // No visitor names, photos or purpose on lock screens or external LINE messages.
   const payload={title:"X-Stage VISITOR • "+claim.org_name,body:"มีผู้มาติดต่อ เปิดแอปเพื่อดูรายละเอียด",url,tag:claim.id};
   const targets=Array.isArray(claim.targets)?claim.targets:[{devices:claim.devices,line_user_id:claim.line_user_id}];
   let config:any=null;
   if(claim.mode!=="WEB"&&targets.some((t:any)=>t.line_user_id)){try{config=await service("line_get",org)}catch{}}
   const statuses:{web:string,line:string}[]=[];
   // Bound concurrent network requests; FALLBACK is evaluated per recipient, not per organization.
   for(let i=0;i<targets.length;i+=8){
    statuses.push(...await Promise.all(targets.slice(i,i+8).map(async(t:any)=>{
     let web="DISABLED",line="DISABLED";
     if(claim.mode!=="LINE"){
      try{web=!pushReady()?"NOT_CONFIGURED":!t.devices?.length?"NO_SUBSCRIPTION":(await Promise.all(t.devices.map((s:any)=>sendPush(org,s,payload)))).some(Boolean)?"SENT":"FAILED"}catch{web="FAILED"}
     }
     if(claim.mode!=="WEB"&&!(claim.mode==="FALLBACK"&&web==="SENT")){
      try{line=!t.line_user_id?"NO_LINK":!config?.token?"NOT_CONFIGURED":await linePush(config.token,t.line_user_id,payload.title+"\nมีผู้มาติดต่อ กรุณาเปิดแอปเพื่อดูรายละเอียด\n"+url)?"SENT":"FAILED"}catch{line="FAILED"}
     }
     return {web,line};
    })));
   }
   const summarize=(key:"web"|"line",missing:string)=>{
    const values=statuses.map(s=>s[key]).filter(s=>s!=="DISABLED");
    if(!values.length)return statuses.length?"DISABLED":missing;
    if(values.every(s=>s==="SENT"))return "SENT";
    if(values.includes("SENT"))return "PARTIAL";
    return ["FAILED","NOT_CONFIGURED","NO_SUBSCRIPTION","NO_LINK"].find(s=>values.includes(s))||"DISABLED";
   };
   const web=summarize("web",claim.mode==="LINE"?"DISABLED":"NO_SUBSCRIPTION"),line=summarize("line",claim.mode==="WEB"?"DISABLED":"NO_LINK");
   await service("notify_finish",org,{visit_id:claim.id,web_status:web,line_status:line});
   return out({web_status:web,line_status:line});
  }
  fail("unknown_action");
 }catch(e:any){return out({error:e?.publicCode||"request_failed"},Number(e?.status)||400)}
});
