// Server-side Google token exchange. No Google client secret or refresh token in browser/APK.
const origin="https://webbase-x.github.io", redirect="https://webbase-x.github.io/xstage/tv-oauth-callback.html", endpoint="https://oauth2.googleapis.com/token";
const enc=new TextEncoder(),dec=new TextDecoder();
const headers={"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":origin,"Vary":"Origin","X-Content-Type-Options":"nosniff"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
const b64=(a:Uint8Array)=>btoa(String.fromCharCode(...a)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const bytes=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const aad=enc.encode("xstage-tv-oauth-v1");
async function key(){
 const b=bytes(Deno.env.get("XSTAGE_WEB_SESSION_KEY")||"");
 if(b.length!==32)throw Error("configuration");
 return crypto.subtle.importKey("raw",b,"AES-GCM",false,["encrypt","decrypt"]);
}
async function seal(refresh:string,k:CryptoKey){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 return "web1."+b64(iv)+"."+b64(new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad},k,enc.encode(refresh))));
}
async function unseal(value:string,k:CryptoKey){
 if(!/^web1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{20,8192}$/.test(value))throw Error("invalid_grant");
 const [,iv,cipher]=value.split(".");
 try{return dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes(iv),additionalData:aad},k,bytes(cipher)));}catch{throw Error("invalid_grant");}
}
async function tokenRequest(params:Record<string,string>){
 const r=await fetch(endpoint,{method:"POST",body:new URLSearchParams(params),signal:AbortSignal.timeout(12000)}),t=await r.json();
 if(!r.ok)throw Error(r.status===429||r.status>=500?"temporarily_unavailable":t.error==="invalid_grant"?"invalid_grant":"oauth_failed");
 return t;
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{...headers,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"content-type"}});
 const id=Deno.env.get("XSTAGE_WEB_OAUTH_CLIENT_ID")||"",secret=Deno.env.get("XSTAGE_WEB_OAUTH_CLIENT_SECRET")||"";
 let k:CryptoKey;try{if(!id||!secret)throw Error("configuration");k=await key();}catch{return json({ready:false,error:"configuration"},503);}
 if(req.method==="GET")return json({ready:true,clientId:id,redirectUri:redirect});
 if(req.method!=="POST")return json({error:"method"},405);
 try{
  if(!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))return json({error:"format"},415);
  if(Number(req.headers.get("content-length"))>16000)return json({error:"size"},413);
  const raw=await req.text();if(raw.length>16000)return json({error:"size"},413);
  const p=new URLSearchParams(raw),action=p.get("action"),base={client_id:id,client_secret:secret};
  if(action==="exchange"){
   const code=p.get("code")||"",verifier=p.get("verifier")||"";
   if(!/^[A-Za-z0-9._~/-]{10,2048}$/.test(code)||!/^[a-f0-9]{64}$/.test(verifier))return json({error:"invalid_grant"},400);
   const t=await tokenRequest({...base,code,code_verifier:verifier,redirect_uri:redirect,grant_type:"authorization_code"});
   if(!t.access_token||!t.refresh_token||!["https://www.googleapis.com/auth/drive.file","https://www.googleapis.com/auth/drive.readonly"].every(scope=>String(t.scope||"").split(" ").includes(scope)))throw Error("oauth_failed");
   const r=await fetch("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:"Bearer "+t.access_token},signal:AbortSignal.timeout(10000)});
   if(!r.ok)throw Error("oauth_failed");const u=await r.json();if(!u.sub||u.email_verified!==true)throw Error("oauth_failed");
   return json({access_token:t.access_token,expires_in:t.expires_in,session:await seal(t.refresh_token,k)});
  }
  const refresh=await unseal(p.get("session")||"",k);
  if(action==="refresh"){
   const t=await tokenRequest({...base,refresh_token:refresh,grant_type:"refresh_token"});
   if(!t.access_token)throw Error("oauth_failed");
   return json({access_token:t.access_token,expires_in:t.expires_in,session:t.refresh_token?await seal(t.refresh_token,k):undefined});
  }
  if(action==="revoke"){
   const r=await fetch("https://oauth2.googleapis.com/revoke",{method:"POST",body:new URLSearchParams({token:refresh}),signal:AbortSignal.timeout(10000)});
   return json({ok:r.ok},r.ok?200:502);
  }
  return json({error:"method"},400);
 }catch(e){const m=e instanceof Error?e.message:"oauth_failed";return json({error:m==="invalid_grant"?"invalid_grant":m==="temporarily_unavailable"?"temporarily_unavailable":"oauth_failed"},m==="temporarily_unavailable"?503:400);}
});