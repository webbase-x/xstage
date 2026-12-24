import {createClient} from "npm:@supabase/supabase-js@2.95.3";
const env=(k:string)=>Deno.env.get(k)||"";
const db=createClient(env("SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
const service=async(action:string,org:string,data:unknown={})=>{const r=await db.rpc("visitor_service_action",{p_action:action,p_org:org,p_data:data});if(r.error)throw Error("database_error");return r.data};
const out=(x:unknown,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store"}});
Deno.serve(async req=>{
 if(req.method!=="POST")return out({error:"method_not_allowed"},405);
 try{
  const org=new URL(req.url).searchParams.get("org");
  if(!org||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(org))return out({error:"invalid_org"},400);
  if(Number(req.headers.get("content-length")||0)>250000)return out({error:"request_too_large"},413);
  const raw=await req.arrayBuffer(); if(raw.byteLength>250000)return out({error:"request_too_large"},413);
  const cfg=await service("line_get",org);
  if(!cfg?.secret||!cfg?.token)return out({error:"not_configured"},404);
  const signature=req.headers.get("x-line-signature")||"";
  let sig:Uint8Array;try{sig=Uint8Array.from(atob(signature),c=>c.charCodeAt(0))}catch{return out({error:"signature_invalid"},401)}
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(cfg.secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  if(!await crypto.subtle.verify("HMAC",key,sig,raw))return out({error:"signature_invalid"},401);
  const body=JSON.parse(new TextDecoder().decode(raw));
  const events=Array.isArray(body?.events)?body.events.slice(0,100):[];
  for(const e of events){
   const m=typeof e?.message?.text==="string"?e.message.text.trim().match(/^LINK\s+([A-F0-9]{12})$/i):null;
   if(!m||e.type!=="message"||e.source?.type!=="user"||!e.source.userId||!e.replyToken)continue;
   // A signed event can consume the one-time code only within its own organization.
   const result=await service("line_bind",org,{code:m[1].toUpperCase(),line_user_id:e.source.userId});
   try{await fetch("https://api.line.me/v2/bot/message/reply",{method:"POST",headers:{Authorization:"Bearer "+cfg.token,"Content-Type":"application/json"},body:JSON.stringify({replyToken:e.replyToken,messages:[{type:"text",text:result?.ok?"เชื่อมต่อ X-Stage VISITOR สำเร็จ":"รหัสไม่ถูกต้องหรือหมดอายุ กรุณาขอรหัสใหม่ในเว็บแอป"}]}),redirect:"error",signal:AbortSignal.timeout(8000)})}catch{}
  }
  return out({ok:true});
 }catch{return out({error:"request_failed"},400)}
});
