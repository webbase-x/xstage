// Uploads visitor pictures and redacted text to the organization admin's Google Drive.
// verify_jwt is off for the OAuth redirect (GET); every POST checks the user itself.
import {createClient} from "npm:@supabase/supabase-js@2.95.3";
const ORIGIN="https://webbase-x.github.io";
const APP=ORIGIN+"/xstage/visitor/";
const env=(k:string)=>Deno.env.get(k)||"";
const db=createClient(env("SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
const headers={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"no-store","Content-Type":"application/json"};
const out=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers});
const CALLBACK=env("SUPABASE_URL")+"/functions/v1/visitor-drive";
// The owner chose to share the X-Stage web OAuth client (also used by xstage-tv-oauth).
// VISITOR_GDRIVE_* still wins if a separate client is added later; both values come from one client.
const own=()=>!!(env("VISITOR_GDRIVE_CLIENT_ID")&&env("VISITOR_GDRIVE_CLIENT_SECRET"));
const clientId=()=>env(own()?"VISITOR_GDRIVE_CLIENT_ID":"XSTAGE_WEB_OAUTH_CLIENT_ID"),clientSecret=()=>env(own()?"VISITOR_GDRIVE_CLIENT_SECRET":"XSTAGE_WEB_OAUTH_CLIENT_SECRET");
const configured=()=>!!(clientId()&&clientSecret());
const uuid=(x:unknown)=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
function fail(code:string,status=400):never{throw Object.assign(new Error(code),{status,publicCode:code})}
async function service(action:string,org:string|null,data:Record<string,unknown>){
 const r=await db.rpc("visitor_drive_service",{p_action:action,p_org:org,p_data:data});
 if(r.error)fail(["forbidden","invalid_visit","invalid_state"].includes(r.error.message)?r.error.message:"database_error",r.error.code==="42501"?403:400);
 return r.data as any;
}
const bytes=(s:string)=>new TextEncoder().encode(s);
const b64=(a:Uint8Array)=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)};
const unb64=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const sha=async(s:string)=>new Uint8Array(await crypto.subtle.digest("SHA-256",bytes(s)));
const key=async()=>crypto.subtle.importKey("raw",await sha(env("SUPABASE_SERVICE_ROLE_KEY")+":visitor-drive"),"AES-GCM",false,["encrypt","decrypt"]);
async function seal(v:string){const iv=crypto.getRandomValues(new Uint8Array(12));return b64(iv)+"."+b64(new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await key(),bytes(v))))}
async function open(v:string){const [iv,data]=v.split(".");return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(iv)},await key(),unb64(data)))}
async function google(url:string,init:RequestInit){return fetch(url,{...init,signal:AbortSignal.timeout(20000)})}
async function accessToken(c:any){
 if(!c.token_enc)fail("drive_not_connected");
 const r=await google("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({client_id:clientId(),client_secret:clientSecret(),refresh_token:await open(c.token_enc),grant_type:"refresh_token"})});
 const d=await r.json().catch(()=>({}));
 if(!r.ok||!d.access_token)fail("drive_reconnect_required");
 return d.access_token as string;
}
async function upload(token:string,folder:string,name:string,type:string,data:Uint8Array){
 const boundary="visitor"+crypto.randomUUID().replaceAll("-","");
 const head=bytes(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name,parents:[folder]})}\r\n--${boundary}\r\nContent-Type: ${type}\r\n\r\n`),tail=bytes(`\r\n--${boundary}--`);
 const body=new Uint8Array(head.length+data.length+tail.length);body.set(head);body.set(data,head.length);body.set(tail,head.length+data.length);
 const r=await google("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"multipart/related; boundary="+boundary},body});
 if(!r.ok)fail("drive_upload_failed",502);
 return (await r.json()).id as string;
}
const remove=(token:string,id:string)=>google("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(id),{method:"DELETE",headers:{Authorization:"Bearer "+token}});
// Second line of defence; the browser redacts first. Keep in step with drive.js.
export function redact(raw:string){
 return String(raw||"").split("\n").filter(l=>!/ศาสนา|religion|พุทธ(?!ศักราช)|อิสลาม|คริสต|ที่อยู่|address/i.test(l)).join("\n").replace(/(?:[0-9๐-๙][\s.\-–—\/]*){4,}/g,"[ตัดเลข] ").slice(0,4000);
}
const jpeg=(v:unknown)=>{if(typeof v!=="string"||!v.startsWith("/9j/")||v.length>2000000||!/^[A-Za-z0-9+/=]+$/.test(v))return null;return unb64(v)};
const redirect=(q:string)=>new Response(null,{status:302,headers:{Location:APP+"?drive="+q,"Cache-Control":"no-store"}});
// Reuse the app's own folder when reconnecting; create it the first time.
const FOLDER="X-Stage VISITOR",FOLDER_TYPE="application/vnd.google-apps.folder";
async function appFolder(token:string){
 const q=`name='${FOLDER}' and mimeType='${FOLDER_TYPE}' and trashed=false`;
 const found=await google("https://www.googleapis.com/drive/v3/files?fields=files(id)&q="+encodeURIComponent(q),{headers:{Authorization:"Bearer "+token}});
 if(found.ok){const id=(await found.json()).files?.[0]?.id;if(id)return id as string}
 const made=await google("https://www.googleapis.com/drive/v3/files?fields=id",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({name:FOLDER,mimeType:FOLDER_TYPE})});
 return made.ok?(await made.json()).id as string:"";
}
async function callback(u:URL){
 try{
  const code=u.searchParams.get("code"),state=u.searchParams.get("state");
  if(!code||!state||!configured())return redirect("cancelled");
  const s=await service("state_take",null,{state_hash:b64(await sha(state))});
  const r=await google("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({client_id:clientId(),client_secret:clientSecret(),code,grant_type:"authorization_code",redirect_uri:CALLBACK})});
  const d=await r.json();
  if(!r.ok||!d.refresh_token||!String(d.scope).includes("drive.file"))return redirect("denied");
  const me=await google("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:"Bearer "+d.access_token}}).then(x=>x.ok?x.json():{});
  const folder=await appFolder(d.access_token);
  if(!folder)return redirect("failed");
  await service("connect",s.org_id,{user_id:s.user_id,token_enc:await seal(d.refresh_token),email:(me as any).email||"",folder_id:folder});
  return redirect("ok");
 }catch{return redirect("failed")}
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method==="GET")return callback(new URL(req.url));
 if(req.method!=="POST")return out({error:"method_not_allowed"},405);
 if(req.headers.get("origin")&&req.headers.get("origin")!==ORIGIN)return out({error:"origin_denied"},403);
 try{
  const auth=req.headers.get("authorization")||"";
  if(!auth.startsWith("Bearer "))fail("sign_in_required",401);
  const {data:{user},error}=await db.auth.getUser(auth.slice(7));
  if(error||!user||user.is_anonymous)fail("sign_in_required",401);
  if(Number(req.headers.get("content-length")||0)>4500000)fail("request_too_large",413);
  const raw=await req.text();if(raw.length>4500000)fail("request_too_large",413);
  let p:any;try{p=JSON.parse(raw)}catch{fail("invalid_request")}
  const action=p?.action,org=p?.org_id,who={user_id:user.id};
  if(!uuid(org))fail("invalid_org");
  const c=await service("get",org,who),admin=["owner","admin"].includes(c.role);
  if(action==="status")return out({configured:configured(),connected:!!c.token_enc,email:admin?c.email:null,ocr_enabled:c.ocr_enabled,card_mode:c.card_mode,text_mode:c.text_mode,store_face:c.store_face,retention_days:c.retention_days,callback:admin?CALLBACK:null});
  if(action==="save_settings"){
   if(!["none","masked"].includes(p.card_mode)||!["name","full"].includes(p.text_mode)||![30,90,365].includes(p.retention_days))fail("invalid_request");
   await service("save_settings",org,{...who,ocr_enabled:p.ocr_enabled===true,card_mode:p.card_mode,text_mode:p.text_mode,store_face:p.store_face===true,retention_days:p.retention_days});
   return out({ok:true});
  }
  if(action==="auth_url"){
   if(!configured())fail("drive_not_configured");
   const state=crypto.randomUUID()+crypto.randomUUID();
   await service("state_new",org,{...who,state_hash:b64(await sha(state))});
   return out({url:"https://accounts.google.com/o/oauth2/v2/auth?"+new URLSearchParams({client_id:clientId(),redirect_uri:CALLBACK,response_type:"code",access_type:"offline",prompt:"consent select_account",scope:"openid email https://www.googleapis.com/auth/drive.file",state})});
  }
  if(action==="disconnect"){await service("disconnect",org,who);return out({ok:true})}
  if(!uuid(p.visit_id))fail("invalid_visit");
  if(action==="face"){
   const f=await service("file_get",org,{...who,visit_id:p.visit_id,kind:"face"});
   if(!f.file_id)return out({face:""});
   const r=await google("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(f.file_id)+"?alt=media",{headers:{Authorization:"Bearer "+await accessToken(c)}});
   return out({face:r.ok?b64(new Uint8Array(await r.arrayBuffer())):""});
  }
  if(action==="card"){
   // Card pictures show more than the pass does, so only owners and admins may open them.
   if(!admin)fail("forbidden",403);
   const f=await service("file_get",org,{...who,visit_id:p.visit_id,kind:"card"});
   if(!f.file_id)return out({card:""});
   const r=await google("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(f.file_id)+"?alt=media",{headers:{Authorization:"Bearer "+await accessToken(c)}});
   if(r.status===404)return out({card:""});
   if(!r.ok)fail("drive_read_failed",502);
   return out({card:b64(new Uint8Array(await r.arrayBuffer()))});
  }
  if(action!=="upload")fail("unknown_action");
  const claim=await service("claim_upload",org,{...who,visit_id:p.visit_id});
  const items:[string,string,string,Uint8Array][]=[];
  // A chip-card check-in always keeps the chip photo.
  const face=c.store_face||claim?.source==="SMARTCARD"?jpeg(p.face):null,card=c.card_mode==="masked"?jpeg(p.card):null;
  if(face)items.push(["face","face.jpg","image/jpeg",face]);
  if(card)items.push(["card","card-masked.jpg","image/jpeg",card]);
  if(c.text_mode==="full"&&c.ocr_enabled&&typeof p.text==="string"&&p.text.trim())items.push(["text","ocr.txt","text/plain; charset=UTF-8",bytes(redact(p.text))]);
  const token=await accessToken(c);
  let saved=0;
  for(const [kind,name,type,data] of items){
   if((await service("file_get",org,{...who,visit_id:p.visit_id,kind})).file_id)continue;
   const id=await upload(token,c.folder_id,p.visit_id+"-"+name,type,data);
   const added=await service("file_add",org,{...who,visit_id:p.visit_id,kind,file_id:id,days:c.retention_days});
   if(added.added)saved++;else await remove(token,id);
  }
  // Retention: tidy a few expired files each time something new is stored.
  for(const old of await service("expired",org,who)){const r=await remove(token,old.file_id);if(r.ok||r.status===404)await service("file_del",org,{...who,id:old.id})}
  return out({ok:true,saved});
 }catch(e){
  const x=e as {publicCode?:string,status?:number};
  return out({error:x.publicCode||"server_error"},x.status||500);
 }
});
