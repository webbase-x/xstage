import assert from "node:assert/strict";
import {listen,request} from "../card-bridge.js";
const ok=body=>({ok:true,json:async()=>body}),seen=[],status=[],urls=[];let n=0;
const replies=[()=>{throw Error("down")},()=>ok({seq:2,status:"ready",events:[{type:"status"},{type:"card",id:"a"}]}),()=>({ok:false,status:401})];
await listen({key:"k",signal:new AbortController().signal,sleep:async()=>{},onStatus:s=>status.push(s),onEvent:async e=>seen.push(e.id),fetcher:async(url,o)=>{urls.push(url);assert.equal(o.headers.Authorization,"Bearer k");return replies[n++]()}});
assert.deepEqual(status,["no_bridge","ready","unpaired"]);assert.deepEqual(seen,["a"]);assert.match(urls[2],/after=2$/);
await assert.rejects(request("/x",{fetcher:async()=>({ok:false,status:500})}),/bridge_500/);
console.log("PASS bridge client: reconnect, events, unpaired stop");
