(function(root,factory){const a=factory();if(typeof module==='object'&&module.exports)module.exports=a;else root.CCTVCore=a})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
function octets(ip){if(typeof ip!=='string'||!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip))return null;const p=ip.split('.');if(p.some(x=>String(Number(x))!==x||Number(x)>255))return null;return p.map(Number)}
function privateIp(ip){const p=octets(ip);return !!p&&(p[0]===10||(p[0]===172&&p[1]>=16&&p[1]<=31)||(p[0]===192&&p[1]===168))}
function hosts(input){const q=String(input).trim();if(q.endsWith('/24')){const ip=q.slice(0,-3),p=octets(ip);if(!p||!privateIp(ip)||p[3]!==0)throw Error('ระบุวง LAN ส่วนตัวที่ลงท้าย .0/24');return Array.from({length:254},(_,i)=>p.slice(0,3).concat(i+1).join('.'))}if(!privateIp(q))throw Error('กรอก IPv4 ส่วนตัวที่ถูกต้อง');return [q]}
function classify(status,body){if(status>=200&&status<500&&typeof body==='string'&&/(?:https?:\/\/www\.onvif\.org\/|<[^>]*GetDeviceInformationResponse\b|<[^>]*GetServicesResponse\b)/i.test(body))return 'ONVIF response';return null}
function normalize(item){if(!item||!privateIp(item.ip))return null;const providers=['ไม่ทราบ','Tapo','WATASHI / Tuya','ONVIF / RTSP'];const evidence=['manual','http-onvif','android-rtsp'];return {ip:item.ip,name:String(item.name||item.ip).slice(0,80),provider:providers.includes(item.provider)?item.provider:'ไม่ทราบ',evidence:evidence.includes(item.evidence)?item.evidence:'manual'}}
return {privateIp,hosts,classify,normalize};
});