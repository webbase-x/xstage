"use strict";
/* Offline illustrative screen previews. Never present a design as a captured screen.
   Verified screenshots can be added to assets/app-previews/screenshots.json. */
(function(){
 const scenes={
 "apps-portal":[["รวมแอป","ค้นหาแอป","Karaoke Online|Song Studio Pro|Mirror TV|TimeAsset","catalog"],["บัญชีและดาวน์โหลด","บัญชีของฉัน","ประวัติดาวน์โหลด|คะแนนและความคิดเห็น|รายการแอป","list"]],
 "karaoke-web":[["เวทีคาราโอเกะ","เพลงตัวอย่าง","ร้องเพลงไปด้วยกัน|ให้เสียงเพลงเป็นความสุข","stage"],["ค้นหาและคิวเพลง","ค้นหาชื่อเพลง / ศิลปิน","เพลงตัวอย่าง A|เพลงตัวอย่าง B|เพลงตัวอย่าง C","queue"]],
 "karaoke-pc":[["หน้าจอเล่นเพลง","X-Stage Karaoke PC","ร้องเพลงไปด้วยกัน|ให้เสียงเพลงเป็นความสุข","stage"],["คลังเพลงและมิกเซอร์","ค้นหาเพลงในฐาน","เพลงตัวอย่าง A|เพลงตัวอย่าง B|เพลงตัวอย่าง C","mixer"]],
 "karaoke-android":[["เวทีบนทีวี","Karaoke Android TV","ร้องเพลงไปด้วยกัน|ให้เสียงเพลงเป็นความสุข","stage"],["คิวเพลงและรีโมท","เชื่อมรีโมทจากมือถือ","ค้นหาเพลง|เพลงถัดไป|ควบคุมระดับเสียง","queue"]],
 "studio-pro":[["จัดการคลังเพลง","Song Studio Pro","NCN / MIDI|Lyrics Version|ตรวจสอบสื่อ","list"],["จับเวลาปาดเนื้อร้อง","ตรวจเนื้อร้องและเวลา","ร้องเพลงไปด้วยกัน|ให้เสียงเพลงเป็นความสุข|บันทึกเวลา","wave"]],
 "touchpad":[["ทัชแพด iPhone","TouchPad · Wi-Fi","คลิกซ้าย|คลิกขวา|เลื่อนหน้าจอ","touch"],["แป้นตัวเลข","NumPad","7 8 9|4 5 6|1 2 3|0 . Enter","keys"]],
 "download-manager":[["คิวดาวน์โหลด","Download Manager","ไฟล์ตัวอย่าง.zip|วิดีโอตัวอย่าง.mp4|ไฟล์เสียงตัวอย่าง.mp3","progress"],["เลือกคุณภาพและจำนวนช่วง","เพิ่มรายการดาวน์โหลด","URL|1080p / 720p / MP3|1–32 ช่วง","form"]],
 "board":[["กระดาน","X-Stage Board","ปากกา|เน้นคำ|รูปทรง|ข้อความ","เขียนบนเว็บและไฟล์"],["เครื่องมือหน้าชั้น","วงล้อและคะแนน","สุ่มเลขที่|รายกลุ่ม|เส้นชัย|จับเวลา","ให้คะแนนจากผลสุ่ม"]],
 "timeasset":[["ตรวจสอบข้อมูลลงเวลา","อัปเดตข้อมูล / DB","บุคลากร A / 07:30 / 16:30|บุคลากร B / 07:45 / 17:00|บุคลากร C / ลาป่วย|บุคลากร D / ลืมลงเวลา","attendance"],["รายงานและสำรองข้อมูล","ศูนย์ออกรายงาน","รายงานรายวัน|สรุปวันลา / มาสาย|ส่งออก CSV / PDF","report"]],
 "timeflow":[["ภาพรวมการลงเวลา","X-Stage TimeFlow","บุคลากรปฏิบัติงาน|เวลาเข้า–ออก|รายการลา|รายงานประจำวัน","attendance"],["รายงานและการจัดการ","X-Stage TimeFlow","ประวัติลงเวลา|ประเภทการลา|สรุปเวลารายวัน|ตั้งค่าโรงเรียน","report"]],
 "ag06-studio":[["มิกเซอร์เสียง","Audio Studio","Input L|Input R|EQ / Compressor|Reverb","mixer"],["บันทึกเสียง","USB Audio · Recording","เลือกอุปกรณ์เสียง|เริ่มบันทึก|บันทึกไฟล์ลงเครื่อง","wave"]],
 "mirror-ios-pc":[["หน้ารอ AirPlay","X-Stage Mirror PC No.XXXX","เชื่อม Wi-Fi เดียวกัน|เปิด Screen Mirroring|เลือกชื่อเครื่องรับ","mirror"],["แสดงภาพ iPhone / iPad","AirPlay","ภาพตัวอย่างจากอุปกรณ์ส่ง","display"]],
 "mirror-android-pc":[["หน้ารอ Miracast","ชื่อคอมพิวเตอร์ Windows","เปิด Smart View / Cast|เลือก Wireless Display|เชื่อมต่อเครื่องรับ","mirror"],["แสดงภาพ Android","Windows Wireless Display","ภาพตัวอย่างจากอุปกรณ์ส่ง","display"]],
 "mirror-tv":[["หน้ารอเชื่อมต่อ","X-Stage Mirror TV","เชื่อม Wi-Fi เดียวกัน|เปิด Screen Mirroring|เลือกชื่อ TV","mirror"],["แสดงภาพบนทีวี","Mirror TV","ภาพตัวอย่างจาก iPhone / iPad","display"]],
 "mirror-pc":[["เลือกตัวรับ","Mirror PC รุ่นเดิม","Mirror iOS PC|Mirror Android PC","list"],["รับภาพบนจอใหญ่","เลือกตัวรับที่ตรงอุปกรณ์","AirPlay / Miracast","display"]],
 "file-share":[["ส่งไฟล์","File Share","เลือกไฟล์|รับ–ส่งผ่าน LAN|เชื่อมด้วย QR","form"],["รับไฟล์และประวัติ","รายการไฟล์","ภาพตัวอย่าง.jpg|เอกสารตัวอย่าง.pdf|ไฟล์ตัวอย่าง.zip","list"]],
 "cctv-cloud":[["จัดการกล้อง","CCTV Cloud · ทดลอง","เพิ่มกล้อง|ค้นหาในเครือข่าย|รายการกล้อง","list"],["หน้าดูภาพ","กล้องตัวอย่าง","กล้อง 1|กล้อง 2|กล้อง 3|กล้อง 4","camera"]]
 };
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]);
 const rect=(x,y,w,h,fill,rx=8)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+fill+'"/>';
 const txt=(x,y,v,size=20,fill="#eaf0ff",weight=400,anchor="start")=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+esc(v)+'</text>';
 function artwork(id,s){
  const [caption,title,body,kind]=s,rows=body.split("|");
  const light=["attendance","report","list","progress","form","catalog"].includes(kind);
  const bg=light?"#edf2f8":"#10172b",panel=light?"#fff":"#202d47",ink=light?"#23334b":"#eef4ff",muted=light?"#64758b":"#a3b6d3";
  let z='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" font-family="Tahoma, Noto Sans Thai, sans-serif"><defs><linearGradient id="g"><stop stop-color="#182d54"/><stop offset="1" stop-color="#24154c"/></linearGradient></defs>';
  z+=rect(0,0,960,600,"#0c1730",0)+rect(28,28,904,544,bg,19)+rect(28,28,904,56,"#172b4e",19);
  z+=rect(28,58,904,26,"#172b4e",0)+txt(54,65,"X-STAGE",23,"#fff",700)+txt(905,65,caption,20,"#bfd6ff",400,"end");
  if(kind==="stage"){
   z+=rect(48,102,864,370,"url(#g)",12);
   for(let n=0;n<9;n++)z+='<path d="M'+(110+n*92)+' 104 L'+(60+n*100)+' 470" stroke="#6479ee" stroke-width="12" opacity=".15"/>';
   z+=txt(480,208,title,25,"#b8c8ff",600,"middle")+txt(480,330,rows[0],47,"#fff",700,"middle")+txt(480,394,rows[1],38,"#fbd45c",700,"middle");
   z+=rect(48,489,864,61,"#202d47")+rect(76,510,480,7,"#52617b",3)+rect(76,510,198,7,"#4bb4ff",3)+txt(595,529,"◀    ▶    ■    ♪",30);
  }else if(kind==="mirror"||kind==="display"){
   z+=rect(48,104,864,444,"url(#g)",12);
   if(kind==="mirror"){
    z+='<circle cx="480" cy="205" r="48" fill="#1b91d0"/><rect x="449" y="185" width="62" height="40" rx="6" stroke="white" fill="none" stroke-width="4"/><path d="M460 233 L500 233" stroke="white" stroke-width="4"/>';
    z+=txt(480,300,title,34,"#fff",700,"middle");
    rows.forEach((r,i)=>z+=txt(480,350+i*38,r,24,"#c5d7fa",400,"middle"));
   }else{
    z+=rect(210,126,540,386,"#080f20",17)+rect(225,142,510,353,"#314b7b",10);
    z+=rect(245,163,470,120,"#5678a7",8)+txt(480,235,"ตัวอย่างภาพที่ส่งขึ้นจอ",29,"#fff",700,"middle");
    for(let i=0;i<6;i++)z+=rect(254+(i%3)*150,308+Math.floor(i/3)*78,125,58,["#689cc9","#7965b9","#3a9e93"][i%3],10);
   }
  }else if(kind==="touch"||kind==="keys"){
   z+=rect(326,103,308,440,"#0b1224",28)+txt(480,150,title,22,"#e5f1ff",700,"middle");
   if(kind==="touch"){
    z+=rect(346,170,268,270,"#303d58",12)+txt(480,305,"TOUCHPAD",21,"#afc4e4",600,"middle");
    z+=rect(346,455,129,64,"#3d6fab")+rect(485,455,129,64,"#3d6fab")+txt(410,493,"L",23,"#fff",700,"middle")+txt(550,493,"R",23,"#fff",700,"middle");
   }else{["7","8","9","4","5","6","1","2","3","0",".","Enter"].forEach((n,i)=>{let x=346+(i%3)*90,y=169+Math.floor(i/3)*86;z+=rect(x,y,82,75,"#34435f")+txt(x+41,y+46,n,24,"#fff",600,"middle");});}
   z+=txt(90,190,"PC",30,"#fff",700)+txt(90,225,"Wi-Fi",24,"#96bde9")+txt(755,190,"iPhone",28,"#fff",700);
  }else if(kind==="mixer"||kind==="wave"){
   z+=txt(60,135,title,25,ink,700);
   if(kind==="mixer"){for(let i=0;i<6;i++){let x=64+i*140;z+=rect(x,156,125,382,panel)+txt(x+62,192,["L","R","EQ","COMP","REV","OUT"][i],19,ink,600,"middle");z+=rect(x+22,216,20,225,"#43516b",3)+rect(x+22,310-i*9,20,131+i*9,"#38bf97",3)+rect(x+77,215,5,228,"#72839d",2)+rect(x+65,300+i*13,28,16,"#e8f0ff",4)+txt(x+62,507,"LEVEL",16,muted,500,"middle");}}
   else{z+=rect(60,161,840,153,panel);for(let i=0;i<118;i++){const hh=12+Math.abs(Math.sin(i*1.87)*Math.cos(i*.13))*106;z+=rect(71+i*7,237-hh/2,3,hh,"#52addf",1);}rows.forEach((r,i)=>{z+=rect(60,331+i*62,840,52,panel)+txt(80,364+i*62,r,23,ink);});}
  }else if(kind==="camera"){
   z+=txt(60,136,title,26,ink,700);rows.forEach((r,i)=>{let x=60+(i%2)*427,y=158+Math.floor(i/2)*191;z+=rect(x,y,413,180,"#25344d")+txt(x+206,y+78,"◉",42,"#7b96b9",500,"middle")+txt(x+206,y+118,r+" · ตัวอย่าง",22,"#c1d5ee",400,"middle");});
  }else{
   z+=rect(49,103,190,445,light?"#dbe5f2":"#24334f")+txt(67,139,"เมนู",23,ink,700);
   ["ภาพรวม","จัดการข้อมูล","รายการ","ตั้งค่า"].forEach((r,i)=>{z+=rect(60,160+i*53,168,43,i===1?(light?"#b9d8ff":"#376da8"):panel,6)+txt(76,188+i*53,r,19,ink,500);});
   z+=txt(262,139,title,25,ink,700)+rect(262,155,645,49,panel)+txt(282,185,kind==="queue"?"ค้นหาเพลง…":"ค้นหา / เลือกรายการ",21,muted);
   if(kind==="catalog"){rows.forEach((r,i)=>{let x=262+(i%2)*327,y=222+Math.floor(i/2)*155;z+=rect(x,y,310,139,panel)+rect(x+16,y+16,57,57,"#4a79bd",12)+txt(x+90,y+49,r,21,ink,600)+txt(x+90,y+79,"ดูรายละเอียด",17,muted);});}
   else if(kind==="report"){z+=rect(418,220,345,315,"#fff",3)+txt(590,253,"รายงานการลงเวลา",22,"#263950",700,"middle");for(let i=0;i<6;i++){z+=rect(439,272+i*34,303,28,i%2?"#e9f0f8":"#dce5f0",1)+txt(450,291+i*34,["ชื่อ–สกุล    เข้า       กลับ","บุคลากร A    07:30    16:30","บุคลากร B    07:45    17:00","บุคลากร C     ลาป่วย","บุคลากร D     ลืมลงเวลา","สรุปข้อมูลตัวอย่าง"][i],15,"#23334b");}}
   else{rows.forEach((r,i)=>{let y=220+i*73;z+=rect(262,y,645,62,panel)+txt(280,y+34,r,kind==="attendance"?19:22,ink,500);if(kind==="progress"){z+=rect(280,y+43,585,7,"#d0dae7",3)+rect(280,y+43,[420,210,585][i],"#319f89",3);}else if(kind==="form"){z+=rect(675,y+13,214,34,"#b9d8ff")+txt(782,y+36,"เลือก",18,"#24466f",500,"middle");}});}
  }
  z+=txt(900,592,"ภาพจำลองหน้าจอ · ข้อมูลตัวอย่าง",16,"#9fb5d9",400,"end")+"</svg>";
  return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(z);
 }
 let screenshots={};
 function entries(id){return [...(Array.isArray(screenshots[id])?screenshots[id]:[]).filter(s=>s&&typeof s.title==="string"&&/^assets\/app-previews\/[a-z0-9-]+\.png$/.test(s.path)).map(s=>({title:s.title,url:"./"+s.path,real:true})),...(scenes[id]||[]).map(s=>({title:s[0],url:artwork(id,s),real:false}))];}
 function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
 const dialog=node("dialog","app-preview-dialog");dialog.setAttribute("aria-label","ภาพตัวอย่างแอป");const close=node("button","preview-close","ปิด ×");close.type="button";close.addEventListener("click",()=>dialog.close());dialog.append(close);
 const big=node("img");big.alt="";const bigCaption=node("p");dialog.append(big,bigCaption);document.body.append(dialog);dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
 function open(item){big.src=item.url;big.alt=item.title;bigCaption.textContent=item.title+" · "+(item.real?"ภาพหน้าจอจากเว็บจริง":"ภาพจำลองหน้าจอ");if(dialog.showModal)dialog.showModal();else window.open(item.url,"_blank","noopener");}
 function picture(item,compact=false){const b=node("button",compact?"preview-thumb":"preview-tile");b.type="button";b.setAttribute("aria-label","ขยายภาพ "+item.title);const im=node("img");im.src=item.url;im.alt=item.title;im.loading="lazy";im.decoding="async";b.append(im,node("span","preview-caption",item.title+" · "+(item.real?"หน้าจอเว็บจริง":"ภาพจำลอง")));b.addEventListener("click",()=>open(item));return b;}
 const cards=Array.from(document.querySelectorAll(".app-card[data-app]"));
 const stats={};let active=null,rendered=null;
 function updateStats(){document.querySelectorAll("[data-app-stats]").forEach(el=>{const s=stats[el.dataset.appStats];el.textContent=s?"เข้าชม "+Number(s.view_count).toLocaleString("th-TH")+" · กดดาวน์โหลด "+Number(s.download_clicks).toLocaleString("th-TH"):"เข้าชม — · กดดาวน์โหลด —";});}
 function statLine(id){
  if(cards.some(card=>card.dataset.app===id&&card.dataset.viewStats==="off"))return document.createDocumentFragment();
  const el=node("p","app-public-stats");el.dataset.appStats=id;el.title="เข้าชมหน้ารายละเอียด นับหนึ่งครั้งต่อเซสชันต่อวัน · กดดาวน์โหลด ไม่ใช่ยอดติดตั้งสำเร็จ";return el;}
 function renderCards(){for(const card of cards){const id=card.dataset.app,list=entries(id);if(!list.length)continue;card.querySelector(".card-preview-gallery")?.remove();const group=node("div","card-preview-gallery");group.append(picture(list[0],true));const more=node("a","preview-more","ดูภาพทั้งหมด "+list.length+" ภาพ");more.href="?app="+id;group.append(more);card.insertBefore(group,card.querySelector(".app-detail-link"));if(!card.querySelector("[data-app-stats]"))card.insertBefore(statLine(id),card.querySelector(".app-detail-link"));}updateStats();}
 function renderDetail(id,force=false){if(!id||(!force&&rendered===id))return;rendered=id;const list=entries(id),host=document.getElementById("detail-gallery");if(!host)return;host.replaceChildren();if(!list.length)return;host.append(node("h2","","ภาพตัวอย่างการใช้งาน"),statLine(id));const grid=node("div","detail-gallery-grid");list.forEach(item=>grid.append(picture(item)));host.append(grid,node("p","preview-explanation","ภาพจำลองใช้ข้อมูลสมมติและอธิบายฟังก์ชัน ไม่ใช่ภาพหน้าจอจากโปรแกรมที่ติดตั้งจริง ส่วนภาพหน้าจอเว็บจริงจะระบุไว้ใต้ภาพ"));updateStats();}
 function route(){const id=new URLSearchParams(location.search).get("app");const normalized=["studio-pc","studio-web","studio-plus"].includes(id)?"studio-pro":id;active=scenes[normalized]?normalized:null;if(active)renderDetail(active);else rendered=null;}
 renderCards();route();
 window.addEventListener("xstage:app-route",route);window.addEventListener("popstate",route);
 window.addEventListener("xstage:app-stats",e=>{if(Array.isArray(e.detail))for(const r of e.detail)stats[r.app_id]=r;updateStats();});
 fetch("./assets/app-previews/screenshots.json",{cache:"no-store"}).then(r=>r.ok?r.json():{}).then(data=>{screenshots=data||{};renderCards();if(active)renderDetail(active,true);}).catch(()=>{});
})();
