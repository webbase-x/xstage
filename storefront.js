"use strict";
// Storefront only. It never initializes a karaoke player or accesses private Drive data.
(function(){
  const REPO="https://github.com/webbase-x/xstage";
  const SHA256=/^[a-f0-9]{64}$/i;
  // Fail closed until the existing Google portal confirms the allowed account.
  // This gates storefront controls only: public release URLs still need private hosting for real access control.
  let DOWNLOADS_ENABLED=false;
  const deviceGuide=window.XStageDeviceGuide;
  const currentDevice=deviceGuide?deviceGuide.detect(navigator):{kind:"unknown",label:"อุปกรณ์นี้"};
  function suitability(id){return deviceGuide?deviceGuide.forApp(currentDevice,id):{level:"unknown",text:"โปรดตรวจสอบระบบที่รองรับ",target:"ตรวจสอบรายละเอียดอุปกรณ์ที่รองรับ",fallback:[]};}
  function populateDeviceGuide(){
    document.getElementById("device-advice-title").textContent="อุปกรณ์ที่ตรวจพบ: "+currentDevice.label;
    document.getElementById("device-advice-message").textContent=deviceGuide?deviceGuide.overview(currentDevice):"ตรวจสอบอุปกรณ์ที่รองรับในรายละเอียดแต่ละแอป";
    for(const id of Object.keys(appInfo)){
      const tag=document.querySelector('[data-device-app="'+id+'"]');
      if(!tag)continue;
      const item=suitability(id);
      tag.className="device-compat "+item.level;
      tag.textContent=item.level==="supported"?"เหมาะกับอุปกรณ์นี้":item.level==="other"?"ต้องใช้อุปกรณ์อื่น":"ตรวจสอบความเข้ากันได้";
      tag.title=item.text+" · "+item.target;
    }
  }
  function renderDeviceInfo(id){
    const support=suitability(id);
    const label=document.getElementById("detail-device-label");
    const title=document.getElementById("detail-device-title");
    const message=document.getElementById("detail-device-message");
    const target=document.getElementById("detail-device-target");
    const alternatives=document.getElementById("detail-device-alternatives");
    label.className="detail-device-label "+support.level;
    label.textContent=support.level==="supported"?"✓ อุปกรณ์ที่เหมาะสม":support.level==="other"?"! ต้องใช้อุปกรณ์อื่น":"i ตรวจสอบเพิ่มเติม";
    title.textContent="สำหรับ "+currentDevice.label;
    message.textContent=support.text;
    target.textContent="อุปกรณ์ที่แนะนำ: "+support.target;
    alternatives.replaceChildren();
    const names={"karaoke-web":"Karaoke Online","studio-pro":"Song Studio Pro"};
    if(support.level!=="supported"){
      for(const alt of support.fallback){
        if(alt===id||!appInfo[alt])continue;
        const a=document.createElement("a");a.href="?app="+encodeURIComponent(alt);
        a.textContent="แนะนำ "+(names[alt]||appInfo[alt].title)+" ↗";
        alternatives.appendChild(a);
      }
    }
  }
  const appInfo={
    "cctv-cloud":{
      title:"X-Stage CCTV Cloud",category:"WEB · CCTV · EXPERIMENTAL",
      subtitle:"จัดการกล้องและทดลองค้นหาในเครือข่าย",
      description:"เว็บรุ่นทดลองสำหรับจัดการกล้องวงจรปิดและค้นหาอุปกรณ์ใน LAN การเชื่อมกล้องผ่าน Cloud ยังไม่พร้อมให้บริการทั่วไป",
      features:["จัดการรายการกล้อง","ทดลองค้นหาอุปกรณ์ในเครือข่าย","ตรวจสอบสถานะการเชื่อมต่อก่อนใช้งาน"],
      hero:"รวมรายการกล้องไว้ที่เดียว",blurb:"ทดลองใช้งานเว็บจัดการกล้อง",preview:"CCTV CLOUD · EXPERIMENTAL",
      type:"web",url:"./cctv-cloud/",note:"เว็บรุ่นทดลอง ไม่รับรองการดูภาพจากอินเทอร์เน็ตหรือกล้องทุกรุ่น ห้ามเปิดพอร์ตกล้องโดยไม่มีการรักษาความปลอดภัย"
    },
    "apps-portal":{
      title:"X-Stage Apps Portal",category:"ANDROID · APP CENTER",
      subtitle:"รวมแอป X-Stage ไว้ในแอปเดียว",
      description:"แอป Android สำหรับเปิดศูนย์รวม X-Stage Apps โดยตรงจากเว็บไซต์ รายชื่อแอปและเนื้อหาปรับตามเว็บโดยไม่ต้องติดตั้ง APK ใหม่ มี Google Login ความคิดเห็นและประวัติการดาวน์โหลดเมื่อเชื่อมฐานข้อมูล X-Stage",
      features:["เปิดแล้วแสดงหน้า X-Stage Apps ล่าสุดจากเว็บไซต์","อัปเดตเนื้อหาและรายการดาวน์โหลดจากเว็บโดยอัตโนมัติเมื่อเชื่อมอินเทอร์เน็ต","รองรับมือถือ แท็บเล็ต และ Android TV ที่มี WebView และเบราว์เซอร์","ซ่อนรายการดาวน์โหลด X-Stage Apps Portal ภายใน APK นี้เอง","ระบบเข้าสู่ระบบ Google และรีวิวใช้บัญชีเดียวกับหน้าเว็บ"],
      hero:"ทุกแอป X-Stage พร้อมในมือ",blurb:"ดาวน์โหลดและสำรวจทุกแอปจากที่เดียว",preview:"X-STAGE APPS · ANDROID PORTAL",
      type:"manifest",manifest:"./downloads/apps-portal-latest.json",
      note:"ตัวแอปโหลดข้อมูลจากเว็บไซต์อัตโนมัติ ส่วนการอัปเดตโค้ด Android หรือสิทธิ์ระบบ ต้องออก APK รุ่นใหม่และติดตั้งด้วยลายเซ็นเดิม",
      fallback:"ยังไม่มี APK Apps Portal ที่ลงลายเซ็นและตรวจสอบได้"
    },
    "karaoke-web":{
      title:"X-Stage Karaoke Online",category:"WEB · KARAOKE",
      subtitle:"ร้องเพลงจากคลังส่วนตัวบนเว็บ",
      description:"เครื่องเล่นคาราโอเกะบนเบราว์เซอร์สำหรับคลังเพลง Google Drive ส่วนตัว พร้อมระบบค้นหา คิวเพลง แสดงเนื้อร้อง และความสามารถเกี่ยวกับ MIDI/SoundFont ตามชนิดไฟล์ที่รองรับ ใช้โดยไม่ต้องติดตั้งโปรแกรม Windows",
      features:["ค้นหาเพลง จัดคิว และแสดงเนื้อร้องแบบสัมพันธ์กับเวลา","รองรับเพลงเสียง วิดีโอ และ MIDI ในรูปแบบที่เบราว์เซอร์รองรับ","เลือก SoundFont สำหรับเพลง MIDI ได้","ใช้ Google Drive เป็นคลังเพลงส่วนตัว ไม่ใช่บริการแจกเพลงสาธารณะ"],
      hero:"คาราโอเกะที่พร้อมไปกับคุณ",blurb:"เวทีส่วนตัวของคุณในหนึ่งแท็บ",preview:"KARAOKE ONLINE · YOUR STAGE",
      type:"web",url:"./karaoke.html",secondary:{label:"เปิดรีโมทเพลงบนมือถือ",url:"./remote.html"},
      note:"เปิดเว็บได้ทันที การใช้คลังเพลงจาก Google Drive ต้องลงชื่อเข้าใช้และอนุญาตสิทธิ์ตามที่ระบบกำหนด"
    },
    "karaoke-pc":{
      title:"X-Stage Karaoke PC",category:"WINDOWS · KARAOKE",
      subtitle:"เวทีคาราโอเกะบนคอมพิวเตอร์ Windows",
      description:"โปรแกรมคาราโอเกะสำหรับ Windows ในโครงการ X-Stage ออกแบบสำหรับจัดการและเล่นคลังเพลงบนคอมพิวเตอร์ รุ่น PC แยกจาก Karaoke Online โดยเฉพาะ",
      features:["ใช้งานคาราโอเกะบนเครื่อง Windows","จัดการการเล่นเพลงและคิวเพลงในโปรแกรม PC","พัฒนาการรองรับไฟล์เพลงและข้อมูลคลังร่วมกับ X-Stage Song Studio","แยกส่วนการทำงานจาก Google Drive ของ Karaoke Online"],
      hero:"เวทีเต็มรูปแบบบน PC",blurb:"คุมเสียงเพลงจากคอมพิวเตอร์ของคุณ",preview:"KARAOKE PC · WINDOWS",
      type:"manifest",manifest:"./downloads/windows-pc-latest.json",previewManifest:"./downloads/windows-pc-preview-latest.json",
      candidate:{label:"ดูผล Build และไฟล์ทดสอบ Windows",url:"https://github.com/webbase-x/xstage/actions/workflows/build-windows-pc.yml"},
      note:"ดาวน์โหลดได้ต่อเมื่อโครงการเผยแพร่ตัวติดตั้ง Windows ที่ตรวจสอบแล้วเท่านั้น หากยังไม่มี กรุณาดูประกาศที่ GitHub Releases",
      fallback:"ยังไม่มีตัวติดตั้ง Windows ที่ยืนยัน"
    },
    "touchpad":{
      title:"X-Stage TouchPad",category:"WINDOWS · REMOTE INPUT",
      subtitle:"v2.6 Preview · ใช้ iPhone เป็นทัชแพดและแป้นตัวเลข",
      description:"โปรแกรมติดตั้ง Windows 10/11 x64 สำหรับควบคุมเมาส์และป้อนตัวเลขจาก iPhone ผ่าน Wi-Fi ภายในเครือข่ายเดียวกัน เปิดเว็บผ่าน Safari แล้วเพิ่มลง Home Screen ได้โดยไม่ติดตั้งแอป iOS เพิ่ม",
      features:["ติดตั้งถาวร สร้างทางลัด เปิดหลังเข้าสู่ Windows และทำงานใน System Tray","สแกน QR ครั้งแรกและใช้การจับคู่เดิมเมื่อ IP และรหัสไม่เปลี่ยน","คลิกซ้ายขวา ลาก เลื่อนหน้าจอ และแป้นตัวเลข 123 / NumPad","UI ตอบสนองตามขนาดหน้าจอ ไอคอนบนปุ่ม แถบชื่อขนาดเล็ก และซ่อนคำแนะนำเมื่อจอเตี้ย","หน้า iPhone ตรวจเลขรุ่นจาก PC และโหลดหน้าใหม่เมื่อรุ่นเปลี่ยน"],
      hero:"เปลี่ยน iPhone เป็น Touchpad",blurb:"Wi-Fi · Mouse · Numeric Keypad",preview:"TOUCHPAD · WINDOWS / iPHONE",
      type:"manifest",manifest:"./downloads/touchpad-latest.json",
      note:"v2.6 Preview · SHA-256 ตรวจสอบแล้ว · EXE ยังไม่ลงลายเซ็นดิจิทัล · ผ่านการจำลอง 12 ขนาดหน้าจอ แต่ยังไม่ได้ทดสอบ Windows/iPhone จริง · ใช้เฉพาะเครือข่ายที่เชื่อถือได้ ไม่เปิดพอร์ตสู่อินเทอร์เน็ต · PC ต้องเข้าสู่ Windows แล้ว · ระบบอัปเดต PC ออนไลน์ยังไม่ได้เปิดใช้งาน",
      fallback:"ยังไม่มี Setup EXE ที่ตรวจสอบได้"
    },
    "download-manager":{
      title:"X-Stage Download Manager",category:"WINDOWS · DOWNLOADS",
      subtitle:"ดาวน์โหลดไฟล์และวิดีโอ · เชื่อม Chrome/Edge · ตรวจอัปเดตอัตโนมัติ",
      description:"ตัวจัดการดาวน์โหลด Windows รองรับไฟล์ HTTP/HTTPS หลายส่วน 1–32 ช่วง พร้อมโหมดวิดีโอสำหรับ YouTube, TikTok และ Facebook/Instagram Reels ที่เข้าถึงได้สาธารณะ เลือกคุณภาพ 1080p/720p/480p หรือ MP3 ได้ ใช้ FFmpeg รวมภาพและเสียงโดยรวมเครื่องมือในไฟล์ติดตั้งแล้ว",
      features:["วางลิงก์ YouTube, Shorts, TikTok, Facebook Reels และ Instagram Reels เลือกคุณภาพวิดีโอหรือ MP3 เมื่อแหล่งรองรับ","ไฟล์ทั่วไปแบ่งโหลดได้ 1, 2, 4, 8, 16, 32 ส่วน พร้อมแถบแสดงความคืบหน้าแต่ละช่วงจริง","ดาวน์โหลดเสร็จชื่อไฟล์เปลี่ยนสี คลิกเพื่อเปิดไฟล์หรือโฟลเดอร์ปลายทาง","ตรวจอัปเดตเมื่อเปิดโปรแกรม และมีปุ่มตรวจสอบเอง พร้อมถามก่อนดาวน์โหลดรุ่นใหม่","ส่วนขยาย Chrome/Edge แบบเปิดใช้เอง รับลิงก์จากเบราว์เซอร์โดยไม่ยกเลิกงานเดิมหากแอปไม่พร้อม","รวม yt-dlp, FFmpeg และ Deno กับไฟล์ติดตั้ง EXE เดียว ไม่ต้องติดตั้งเพิ่ม"],
      hero:"ดาวน์โหลดอย่างเป็นระบบ",blurb:"หลายส่วน · หยุดและทำต่อ · ไม่สูญหายจากคิว",preview:"DOWNLOAD MANAGER · WINDOWS",
      type:"manifest",manifest:"./downloads/download-manager-preview-latest.json",
      candidate:{label:"ดู Windows Preview ใน GitHub Actions",url:"https://github.com/webbase-x/xstage/actions/workflows/build-xstage-download-manager.yml"},
      note:"Preview v0.2.1 Build 4 · ส่วนขยาย Chrome/Edge ต้องเปิดใช้งานและจับคู่จากในแอปก่อน · ดาวน์โหลดเฉพาะไฟล์ที่เข้าถึงได้โดยชอบและไม่ข้าม DRM · Windows ยังไม่ได้ลงลายเซ็น Code Signing และยังไม่ได้ทดสอบเบราว์เซอร์จริงครบทุกเครื่อง",
      fallback:"กำลังสร้างตัวติดตั้ง Windows Preview"
    },
    "board":{
      title:"X-Stage Notes",category:"WINDOWS · CLASSROOM",
      subtitle:"กระดานและเครื่องมือหน้าชั้นเรียน",
      description:"โปรแกรม Windows สำหรับครู เขียนทับหน้าเว็บและไฟล์ สุ่มเลขที่หรือชื่อ ให้คะแนนรายกลุ่มและรายคน จับเวลา และมีตัวติดตั้งแบบวิซาร์ด",
      features:["เขียน เน้นคำ วาดรูปทรง บนเว็บ ไฟล์ หรือกระดาน","วงล้อสุ่ม คะแนนกับเส้นชัย และจับเวลา","เปิด PDF, Word, Excel, รูป, เสียง และวิดีโอ","ตรวจรุ่นใหม่เมื่อเปิดโปรแกรม และถามก่อนอัปเดต"],
      hero:"กระดานหน้าชั้นในแอปเดียว",blurb:"เขียนจอ · วงล้อ · คะแนน",preview:"BOARD · WINDOWS",
      type:"manifest",manifest:"https://api.github.com/repos/webbase-x/xstage/releases/tags/xstage-board-stable",
      secondary:{label:"ใช้แบบเว็บไม่ต้องติดตั้ง",url:"./classroom/"},
      note:"Windows 10/11 x64 · ตัวติดตั้งยังไม่ลงลายเซ็นดิจิทัล Windows SmartScreen อาจเตือน · รายชื่อและคะแนนเก็บในเครื่อง",
      fallback:"กำลังสร้างตัวติดตั้ง Windows"
    },
    "timeflow":{
      title:"X-Stage TimeFlow",category:"ระบบบริหารจัดการบุคลากร",
      subtitle:"ตรวจเวลาเข้าออกและวันลา",
      description:"ตรวจสอบการลงเวลาจากมือถือหรือคอมพิวเตอร์ ผู้ดูแลดูภาพรวมรายวันและจัดทำรายงานได้ตามสิทธิ์",
      features:["ตรวจเวลาเข้าออกและประวัติการลาบนปฏิทิน พ.ศ.","ดูรายการแจ้งเตือนจาก BioHub ขณะเปิดแอป","ดูรายงานรายวัน สรุปวันลา และพิมพ์เป็น PDF ตามสิทธิ์"],
      hero:"ตรวจเวลาของฉัน",blurb:"เวลาเข้าออก · วันลา · รายงาน",preview:"TIMEFLOW · WEB",
      type:"web",url:"./timeflow/",note:"ใช้รหัสบุคลากร 5 หลักและรหัสผ่านเดิม ต้องเชื่อมต่ออินเทอร์เน็ตเพื่อดูข้อมูลล่าสุด"
    },
    "timeasset":{
      title:"X-Stage TimeAsset",category:"WINDOWS · ATTENDANCE",
      subtitle:"ระบบบริหารจัดการข้อมูลลงเวลาปฏิบัติงาน",
      description:"โปรแกรมสำหรับ Windows x64 จัดการเครื่องบันทึกเวลา HIP และ ZKTeco ข้อมูลบุคลากร การลงเวลา การลา และรายงาน โดยจัดเก็บข้อมูลใน SQLite บนเครื่อง",
      features:["ค้นหาและเชื่อมต่อเครื่องบันทึกเวลาผ่าน LAN / Wi-Fi ตามรุ่นและโปรโตคอลที่รองรับ","ตรวจหา SDK ที่จำเป็นและนำเข้าจากโฟลเดอร์หรือเปิดหน้าดาวน์โหลดของผู้ผลิต","อัปเดตข้อมูลต่อจากล่าสุด ป้องกันรายการซ้ำ และแสดงผู้ที่ยังไม่ได้ลงเวลา","ตรวจสอบแก้ไขเวลา หมายเหตุและการลา โดยเก็บประวัติการแก้ไข","จัดทำรายงาน พิมพ์ PDF และส่งออกข้อมูล","ตรวจรุ่นใหม่จาก Stable Release เมื่อเปิดโปรแกรม"],
      hero:"บริหารเวลาปฏิบัติงานอย่างเป็นระบบ",blurb:"Attendance · Personnel · Reports",preview:"TIMEASSET · WINDOWS",
      type:"manifest",manifest:"https://api.github.com/repos/webbase-x/xstage/releases/tags/timeasset-stable",
      note:"Windows x64 · Setup EXE ติดตั้งสำหรับบัญชี Windows ปัจจุบันและสร้างทางลัด · ไม่รวม SDK ของผู้ผลิต · หากเครื่องต้องใช้ SDK ให้จัดการจากหน้าเครื่องบันทึกเวลา · ตรวจสอบ SHA-256 ของไฟล์เผยแพร่แล้ว แต่ยังไม่รับรองการลงลายเซ็นดิจิทัล การอัปเดตจริง หรือเครื่องสแกนทุกรุ่น",
      fallback:"ยังไม่มี EXE TimeAsset ที่ตรวจสอบได้"
    },
    "ag06-studio":{
      title:"X-Stage Audio Studio",category:"WEB · WINDOWS · ANDROID · AUDIO",
      subtitle:"มิกเซอร์เสียงและบันทึกเสียงสำหรับ USB Audio",
      description:"เลือกอุปกรณ์รับเสียง AG06/03 ผ่านระบบปฏิบัติการ วัดระดับเสียงสเตอริโอ ปรับ HPF/EQ/Compressor/Reverb/Guitar Drive แบบซอฟต์แวร์ และบันทึกเสียงลงเครื่อง โดยไม่สั่งแก้ DSP ในตัว AG06 และไม่อ้างว่าควบคุมปุ่มบนฮาร์ดแวร์",
      features:["แสดงระดับเสียง L/R แบบเรียลไทม์จากอุปกรณ์เสียงที่เลือก","ปรับเสียงด้วย Web Audio (HPF, EQ 3 ย่าน, Compressor, Reverb และ Drive)","พรีเซ็ตเสียงพูด ร้องเพลง กีตาร์ และเสียงต้นฉบับ","บันทึกเสียงจริงในเครื่องโดยไม่อัปโหลดไฟล์","เวอร์ชันเว็บพร้อมใช้เมื่ออนุญาตไมโครโฟน; Windows EXE/Android APK อยู่ระหว่างตรวจสอบ Build และฮาร์ดแวร์จริง"],
      hero:"สตูดิโอเสียงและบันทึกเสียง",blurb:"USB Audio · Software DSP · Recording",preview:"AUDIO STUDIO · USB AUDIO",
      type:"web",url:"./ag06/",
      secondary:{label:"ซอฟต์แวร์ AG Controller ของ Yamaha",url:"https://usa.yamaha.com/audio/streaming-gaming/explore/guides/ag-controller.html"},
      note:"แอปเว็บต้องอนุญาตไมโครโฟน และต้องใช้ USB Audio ที่ระบบปฏิบัติการรองรับ · เอฟเฟกต์ของแอปเป็นซอฟต์แวร์ ไม่ควบคุม AG06 hardware DSP · Windows/Android ยังไม่เปิดลิงก์ EXE/APK จนกว่าจะยืนยันไฟล์"
    },
    "studio-pro":{
      title:"X-Stage Song Studio Pro",category:"WINDOWS · MUSIC PRODUCTION",
      subtitle:"สตูดิโอคาราโอเกะหนึ่งเดียวสำหรับ Windows",
      description:"จัดคลังเพลง NCN และสื่อเสียง/วิดีโอผ่าน SQLite แยกต้นฉบับจากประวัติเนื้อร้อง ตรวจจุดผิดปกติและจับเวลาปาดสีจากเพลงจริง",
      features:["นำเข้า NCN, MIDI, เสียงและวิดีโอ โดยเก็บ Media SHA-256 และ Lyrics Version","ตรวจจุดผิดปกติในเนื้อร้องและเวลาปาด พร้อมแนะนำบรรทัดให้แก้","คลิกเลือกช่วงคำแล้วกดจับเวลาปาดตามเสียงจริง คืนเวลาได้","ตรวจตัวอย่างก่อนสร้าง XMID, XMP3, XM4A หรือ XMP4","ใช้คลังเพลง SQLite เดิมโดยไม่ลบข้อมูล"],
      hero:"หนึ่งสตูดิโอ จัดเพลงและปาดเนื้อร้อง",blurb:"เลือกช่วงข้อความ · ฟังเพลง · จับเวลา · ตรวจแก้ · สร้าง .X",preview:"SONG STUDIO PRO · SQLITE & LYRIC SWIPE",
      type:"manifest",manifest:"./downloads/song-studio-pro-latest.json",
      secondary:{label:"ชมหน้าตา Song Studio Pro",url:"./songstudio-plus/web/"},
      candidate:{label:"ดาวน์โหลดตัวติดตั้ง Windows จากผล Build",url:"https://github.com/webbase-x/xstage/actions/workflows/test-songstudio-pro.yml"},
      note:"Pro Preview สำหรับ Windows x64 · ติดตั้งใน Program Files · EXE ยังไม่ลงลายเซ็น Code Signing และระบบคาราโอเกะต้องรองรับ X-Media สำหรับเล่นไฟล์ .X",
      fallback:"Pro Preview · ตรวจไฟล์ EXE ใน GitHub Actions"
    },
    "karaoke-android":{
      title:"X-Stage Karaoke Android",category:"ANDROID TV · MOBILE",
      subtitle:"เลือก APK สำหรับทีวี หรือโทรศัพท์และแท็บเล็ต Android",
      description:"แอปคาราโอเกะ Android สำหรับ Android TV และแท็บเล็ต เข้าสู่เวที X-Stage ผ่านตัวแอป รองรับฟังก์ชันของเวอร์ชันเว็บที่เชื่อมกับแอป และตรวจสอบอัปเดตได้ตามช่องทางของรุ่น",
      features:["ออกแบบสำหรับ Android TV และแท็บเล็ต","เข้าถึงเครื่องเล่นคาราโอเกะในแอป","เชื่อมคลังเพลงส่วนตัวตามขั้นตอนของระบบ","มีช่องทางอัปเดต APK รุ่นทดสอบเมื่อเผยแพร่"],
      hero:"เวทีขนาดใหญ่ในห้องนั่งเล่น",blurb:"ย้ายความสนุกจากเว็บไปสู่ทีวี",preview:"ANDROID TV · TABLET",
      type:"manifest",manifest:"./downloads/android-tv-latest.json",
      note:"APK ที่ให้ดาวน์โหลดเป็นรุ่นทดสอบสำหรับติดตั้งเอง (sideload) ไม่ใช่แอปที่เผยแพร่ผ่าน Google Play ควรตรวจความเข้ากันได้กับอุปกรณ์ก่อนติดตั้ง",
      fallback:"ยังตรวจสอบไฟล์ APK ที่ยืนยันไม่ได้"
    },
    "file-share":{
      title:"X-Stage File Share",category:"ANDROID · FILE TRANSFER",
      subtitle:"รับ–ส่งไฟล์ผ่าน LAN และอินเทอร์เน็ตโดยเลือกเส้นทางให้อัตโนมัติ",
      description:"ติดตั้ง APK บนอุปกรณ์ Android เพื่อให้เครื่องอื่นสแกน QR เปิดเบราว์เซอร์แล้วรับ–ส่งไฟล์ได้ รองรับหลายอุปกรณ์พร้อมกัน ไฟล์ที่ได้รับยังอยู่ในเครื่อง Android โดยไม่ต้องพึ่ง Cloud สำหรับการรับ–ส่งผ่าน LAN ส่วนการเชื่อมต่อ Internet ใช้ WebRTC แบบทดลองและอาจไม่สำเร็จในบางเครือข่าย",
      features:["Android เป็นเครื่องหลัก: รับไฟล์เป็นค่าเริ่มต้น หรือเปลี่ยนเป็นส่งไฟล์","QR เปิดหน้าเบราว์เซอร์สำหรับผู้ร่วมใช้โดยไม่ต้องติดตั้งแอป","ใช้งานใน LAN ได้โดยไม่ต้องมีอินเทอร์เน็ต และหลายเครื่องเชื่อมต่อได้","Internet P2P (Preview): เชื่อมต่อข้ามเครือข่ายเมื่อสภาพแวดล้อมรองรับ; ยังไม่มี TURN relay","แสดงประวัติและเปิดไฟล์ที่ยังอยู่ใน Android ด้วยแอปที่ติดตั้งไว้"],
      hero:"ส่งไฟล์ถึงกัน ไม่ว่าจะอยู่ใกล้หรือไกล",blurb:"หนึ่งแอป Android หลายเบราว์เซอร์ เชื่อมต่อด้วย QR",preview:"FILE SHARE · LAN & INTERNET",
      type:"manifest",manifest:"./downloads/file-share-latest.json",secondary:{label:"เปิดหน้าเชื่อมต่อผ่าน Internet (Preview)",url:"./file-share/"},
      note:"APK นี้เป็นรุ่น Preview สำหรับติดตั้งเอง ยังต้องทดสอบกับอุปกรณ์จริง โดย Internet P2P อาจล้มเหลวบนเครือข่ายที่ต้องพึ่ง TURN; หน้าเว็บ Internet ไม่ใช่เซิร์ฟเวอร์เก็บไฟล์ การรับ–ส่งผ่าน LAN ใช้งานได้โดยไม่ต้องเชื่อมอินเทอร์เน็ต",
      fallback:"ยังไม่มีไฟล์ APK X-Stage File Share ที่ตรวจสอบได้"
    },
    "mirror-ios-pc":{
      title:"X-Stage Mirror iOS PC",category:"WINDOWS · AIRPLAY",
      subtitle:"รับภาพ iPhone / iPad บน Windows 10/11",
      description:"แอปตัวรับ AirPlay สำหรับ iPhone/iPad โดยเฉพาะ แสดงชื่อเครื่องรับ X-Stage Mirror PC No.XXXX สุ่มเลขประจำ Windows ครั้งแรกและคงค่าไว้ พร้อมแสดง IP ของผู้ส่งที่เชื่อมต่อกับ UxPlay จริง และสถานะการแสดงภาพที่ตรวจจับได้",
      features:["ชื่อเครื่องรับ X-Stage Mirror PC No.XXXX สุ่มและบันทึกประจำเครื่อง","เปิดตัวรับ AirPlay โดยอัตโนมัติ พร้อม Bonjour และตรวจการค้นพบอุปกรณ์","แสดงอุปกรณ์เชื่อมต่อจริงเป็น IP โดยไม่เดาชื่อ iPhone","ติดตั้ง EXE ชุดเดียว รวม .NET, UxPlay, GStreamer และ Bonjour ไม่ต้องดาวน์โหลดส่วนประกอบเพิ่ม","อนุญาต Firewall เฉพาะเครือข่าย Private โดยผู้ใช้ยืนยัน"],
      hero:"AirPlay ที่พร้อมค้นหา",blurb:"รับภาพ iPhone/iPad อย่างเป็นระบบ",preview:"MIRROR iOS PC · AIRPLAY",
      type:"manifest",manifest:"./downloads/mirror-ios-pc-preview-latest.json",
      candidate:{label:"ตรวจผล Build iOS PC",url:"https://github.com/webbase-x/xstage/actions/workflows/build-xstage-mirror-ios-pc.yml"},
      note:"รุ่น Preview ที่ผ่าน Build ยังต้องทดสอบกับ iPhone/iPad และเครือข่ายจริง หากตั้งค่า AirPlay เดิมใน Windows อาจต้องยืนยันการใช้ชื่อเครื่องรับใหม่ ตัวติดตั้งอาจขอสิทธิ์ Administrator สำหรับ Bonjour และ Firewall",
      fallback:"ยังไม่มีตัวติดตั้ง AirPlay iOS PC ที่เผยแพร่พร้อมตรวจสอบ SHA-256"
    },
    "mirror-android-pc":{
      title:"X-Stage Mirror Android PC",category:"WINDOWS · MIRACAST",
      subtitle:"รับภาพ Android ผ่าน Wireless Display บน Windows 10/11",
      description:"แอป Windows สำหรับ Android ใช้ตัวรับ Wireless Display ของ Windows และแสดงชื่อคอมพิวเตอร์ Windows ที่ใช้งานจริงกลางหน้าจอ เพื่อให้ผู้ส่ง Android ค้นหาและเลือกเครื่องได้ถูกต้อง",
      features:["ไอคอนหุ่น Android บนหน้าแรกและโปรแกรม Windows","UX/UI เต็มจอเหมือน X-Stage Mirror iOS PC พร้อมชื่อคอมพิวเตอร์ Windows ขนาดใหญ่","แสดงชื่อ Windows จริงที่ Android ต้องเลือก","เปิดตัวรับ Windows Wireless Display เมื่อเริ่มแอป","ตรวจอัปเดตทันทีเมื่อเปิดแอป ดาวน์โหลด ตรวจ SHA-256 และติดตั้งอัตโนมัติ","Setup EXE รวม .NET Runtime ไม่ต้องติดตั้งส่วนประกอบแอปเพิ่ม"],
      hero:"รับภาพ Android บนจอ PC",blurb:"ใช้ Miracast ที่ Windows รองรับ",preview:"MIRROR ANDROID PC · MIRACAST",
      type:"manifest",manifest:"./downloads/mirror-android-pc-preview-latest.json",
      candidate:{label:"ตรวจผล Build Android PC",url:"https://github.com/webbase-x/xstage/actions/workflows/build-xstage-mirror-android-pc.yml"},
      note:"ระบบ Windows ต้องรองรับ Miracast/Wi-Fi Direct และ Wireless Display Optional Feature; ชุดติดตั้งไม่สามารถสร้างความสามารถไดรเวอร์หรือแปลง Google Cast เป็น Miracast ให้เองได้ รุ่น Preview ต้องทดสอบจริง",
      fallback:"ยังไม่มีตัวติดตั้ง Android PC ที่เผยแพร่พร้อมตรวจสอบ SHA-256"
    },
    "mirror-pc":{
      title:"X-Stage Mirror PC (รุ่นรวมเดิม)",category:"WINDOWS · LEGACY",
      subtitle:"เปลี่ยนเป็นสองแอปแยกเพื่อความเสถียร",
      description:"รุ่นรวม iOS/Android เดิมหยุดแนะนำติดตั้งแล้ว โปรดเปลี่ยนเป็น X-Stage Mirror iOS PC สำหรับ AirPlay หรือ X-Stage Mirror Android PC สำหรับ Windows Wireless Display โดยแยกการรับสัญญาณและตัวติดตั้งอย่างชัดเจน",
      features:["แยก AirPlay บน iPhone/iPad ออกจาก Miracast บน Android","สุ่มเลข No.XXXX ประจำเครื่องและแสดงอุปกรณ์ที่ตรวจสอบได้","Setup EXE พร้อมชุด .NET / AirPlay ตามแอปที่เลือก","โปรดปิดแอปรุ่นรวมเดิมก่อนเริ่มตัวรับ AirPlay รุ่นใหม่"],
      hero:"เลือกแอปที่ตรงกับอุปกรณ์",blurb:"รับสัญญาณแยกระบบให้ใช้งานได้ชัดเจน",preview:"LEGACY · SELECT A NEW RECEIVER",
      type:"manifest",manifest:"./downloads/mirror-pc-latest.json",
      candidate:{label:"เปิด X-Stage Mirror iOS PC",url:"?app=mirror-ios-pc"},
      secondary:{label:"เปิด X-Stage Mirror Android PC",url:"?app=mirror-android-pc"},
      note:"เลิกแนะนำการดาวน์โหลดรุ่นรวมเดิมเพื่อป้องกันตัวรับ AirPlay หลายตัวแย่งพอร์ตเดียวกัน อุปกรณ์ที่รองรับ Miracast ต้องใช้ตัวรับ Windows",
      fallback:"โปรดเลือก X-Stage Mirror iOS PC หรือ Mirror Android PC"
    },
    "mirror-tv":{
      title:"X-Stage Mirror TV",category:"ANDROID TV · DISPLAY",
      subtitle:"รับภาพจาก iPhone และ iPad บนจอ Android TV",
      description:"โครงการตัวรับภาพหน้าจอสำหรับ Android TV เพื่อแสดงหน้าจอจาก iPhone หรือ iPad โดยใช้ฟังก์ชัน Screen Mirroring ของ iOS หน้าคู่มือแนะนำการเชื่อมต่อและเงื่อนไขเครือข่าย",
      features:["ใช้การส่งหน้าจอจากเมนู Screen Mirroring ของ iOS","มีคู่มือเชื่อมต่อบนทีวีและการตั้งชื่อตัวรับ","ออกแบบเพื่อรับภาพจากอุปกรณ์ใน Wi-Fi เดียวกัน","การเล่นเนื้อหาบางชนิดอาจถูกจำกัดด้วย DRM และความสามารถของอุปกรณ์"],
      hero:"ให้ทุกหน้าจอมีพื้นที่ของตัวเอง",blurb:"ส่งภาพจากมือถือสู่จอที่ใหญ่กว่า",preview:"MIRROR TV · SCREEN SHARING",
      type:"manifest",manifest:"./mirror-tv/latest.json",testManifest:"./mirror-tv/test-latest.json",secondary:{label:"ดูคู่มือการเชื่อมต่อ",url:"./mirror-tv/"},
      candidate:{label:"ดู APK รุ่นทดสอบใน GitHub Actions",url:"https://github.com/webbase-x/xstage/actions/workflows/build-xstage-mirror-tv.yml"},
      note:"สถานะเผยแพร่ของตัวรับ Mirror TV ตรวจสอบจากประกาศเวอร์ชันของโครงการ การมีคู่มือไม่ได้หมายความว่ามี APK ที่ติดตั้งได้แล้ว",
      fallback:"กำลังเตรียมการเผยแพร่ APK"
    }
  };
  const portalNative=!!window.XStagePortalAndroid || /XStageAppsPortal\/\d+/i.test(navigator.userAgent) ||
    new URLSearchParams(location.search).get("source")==="apps-portal-android";
  if(portalNative){
    // The current app must never advertise its own APK inside the app itself.
    document.querySelectorAll('.portal-self-card').forEach(card=>card.remove());
    const requested=new URLSearchParams(location.search).get("app");
    if(requested==="apps-portal")history.replaceState(null,"",location.pathname+"?source=apps-portal-android");
  }
  const states={};
  const cards=Array.from(document.querySelectorAll(".app-card"));
  const home=document.getElementById("store-home");
  const detail=document.getElementById("app-detail");
  const detailElements={
    category:document.getElementById("detail-category"),
    title:document.getElementById("detail-title"),
    subtitle:document.getElementById("detail-subtitle"),
    status:document.getElementById("detail-status"),
    icon:document.getElementById("detail-icon"),
    actions:document.getElementById("detail-actions"),
    showcaseTitle:document.getElementById("detail-showcase-title"),
    showcaseCopy:document.getElementById("detail-showcase-copy"),
    preview:document.getElementById("detail-preview"),
    description:document.getElementById("detail-description"),
    features:document.getElementById("detail-features"),
    note:document.getElementById("detail-download-note")
  };
  for(const id of Object.keys(appInfo)){
    states[id]={status:appInfo[id].type==="web"?"พร้อมใช้งาน":"กำลังตรวจสอบไฟล์เผยแพร่",available:appInfo[id].type==="web",url:appInfo[id].url||"",version:"",kind:appInfo[id].type==="web"?"web":"pending"};
  }
  function sameOriginFile(file,folder,pattern){
    return typeof file==="string" && pattern.test(file) ? "./"+folder+"/"+encodeURIComponent(file) : "";
  }
  function verifiedReleaseUrl(value,extension){
    if(typeof value!=="string")return "";
    try{
      const url=new URL(value);
      if(url.protocol!=="https:" || url.hostname!=="github.com" || !url.pathname.startsWith("/webbase-x/xstage/releases/download/") || !url.pathname.toLowerCase().endsWith(extension))return "";
      return url.href;
    }catch{return "";}
  }
  // Only installable files are exposed by the public X-Stage download portal.
  function isInstallableDownload(url){
    if(!url)return false;
    try{return /\.(?:exe|apk)$/i.test(new URL(url,location.href).pathname);}
    catch{return false;}
  }
  function attachDownloadIcon(link,id){
    const src=document.querySelector('[data-app="'+id+'"] .app-art img')?.getAttribute("src");
    if(!src||!isInstallableDownload(link.href))return;
    const icon=document.createElement("img");
    icon.className="binary-download-icon";
    icon.src=src;
    icon.width=23;icon.height=23;icon.alt="";
    icon.setAttribute("aria-hidden","true");
    link.prepend(icon);
  }
  function getRelease(id,data){
    if(!data||typeof data!=="object")throw Error("invalid release data");
    if(id==="board"){
      const pending={available:false,url:"",status:"ยังไม่มี Setup EXE ที่ตรวจสอบได้",kind:"pending"};
      if(data.tag_name!=="xstage-board-stable"||data.draft!==false||!Array.isArray(data.assets))return pending;
      let meta;
      try{meta=JSON.parse(data.body);}catch{return pending;}
      if(!meta||!/^\d+\.\d+\.\d+$/.test(meta.version||"")||!SHA256.test(meta.sha256||""))return pending;
      const file="X-Stage-Board-Setup-"+meta.version+".exe";
      const expected="https://github.com/webbase-x/xstage/releases/download/xstage-board-stable/"+file;
      const asset=data.assets.find(a=>a&&a.name===file);
      if(!asset||asset.state!=="uploaded"||asset.size!==meta.size||asset.browser_download_url!==expected||
        String(asset.digest||"").toLowerCase()!=="sha256:"+meta.sha256.toLowerCase())return pending;
      return {available:true,url:expected,status:"Setup EXE v"+meta.version,kind:"download",version:meta.version,installer:true};
    }
    if(id==="timeasset"){
      const pending={available:false,url:"",status:"ยังไม่มี EXE TimeAsset ที่ตรวจสอบได้",kind:"pending"};
      if(data.tag_name!=="timeasset-stable"||data.draft!==false||data.prerelease!==false||!Array.isArray(data.assets))return pending;
      let meta;
      try{meta=JSON.parse(data.body);}catch{return pending;}
      if(!meta||typeof meta!=="object"||typeof meta.version!=="string"||
        !/^\d+\.\d+\.\d+$/.test(meta.version)||!SHA256.test(meta.sha256||"")||
        !Number.isSafeInteger(meta.size)||meta.size<=0)return pending;
      const file="X-Stage-TimeAsset-v"+meta.version+".exe";
      const expected=REPO+"/releases/download/timeasset-stable/"+file;
      const matching=data.assets.filter(a=>a&&a.name===file);
      const asset=matching.length===1?matching[0]:null;
      if(!asset||asset.state!=="uploaded"||asset.size!==meta.size||
        asset.browser_download_url!==expected||typeof asset.digest!=="string"||
        asset.digest.toLowerCase()!=="sha256:"+meta.sha256.toLowerCase())return pending;
      const setup=meta.setup;
      const setupFile="X-Stage-TimeAsset-v"+meta.version+"-Setup.exe";
      const setupUrl=REPO+"/releases/download/timeasset-stable/"+setupFile;
      const setups=data.assets.filter(a=>a&&a.name===setupFile);
      const sa=setups.length===1?setups[0]:null;
      if(!setup||setup.file!==setupFile||!SHA256.test(setup.sha256||"")||
        !Number.isSafeInteger(setup.size)||setup.size<=0||
        !sa||sa.state!=="uploaded"||sa.size!==setup.size||sa.browser_download_url!==setupUrl||
        typeof sa.digest!=="string"||sa.digest.toLowerCase()!=="sha256:"+setup.sha256.toLowerCase())
        return {...pending,status:"v"+meta.version+" · รอตัวติดตั้ง Setup EXE ที่ตรวจสอบแล้ว",version:meta.version};
      return {available:true,url:setupUrl,status:"Setup EXE v"+meta.version+" · Stable",kind:"download",version:meta.version,installer:true};
    }
    if(id==="touchpad"){
      const version=String(data.version||"");
      const file="X-Stage-TouchPad-Setup-v"+version+".exe";
      const valid=data.available===true&&data.channel==="preview"&&/^\d+\.\d+(?:\.\d+)?$/.test(version)&&data.file===file&&SHA256.test(data.sha256||"")&&data.download_url==="https://webbase-x.github.io/xstage/downloads/"+file;
      const url=valid?sameOriginFile(file,"downloads",/^X-Stage-TouchPad-Setup-v\d+\.\d+(?:\.\d+)?\.exe$/):"";
      return url?{available:true,url,status:"Setup EXE v"+version+" · Preview (ยังไม่ลงนาม)",kind:"download",version,installer:true}:{available:false,url:"",status:"ยังไม่มี Setup EXE ที่ตรวจสอบได้",kind:"pending"};
    }
    if(id==="download-manager"){
      const version=String(data.version||"");
      const build=data.build;
      const file="X-Stage-Download-Manager-v"+version+"-build"+build+"-win-x64-Setup.exe";
      const expected="https://github.com/webbase-x/xstage/releases/download/xstage-download-manager-v"+
        version+"-build"+build+"-preview/"+file;
      const valid=data.available===true&&data.channel==="preview"&&
        /^\d+\.\d+\.\d+$/.test(version)&&Number.isSafeInteger(build)&&build>0&&
        data.file===file&&SHA256.test(data.sha256||"")&&data.download_url===expected;
      const url=valid?verifiedReleaseUrl(expected,".exe"):"";
      return url?{available:true,url,status:"Setup EXE Preview v"+version+" · Build "+build,
        kind:"download",version,build,preview:true,installer:true}:
        {available:false,url:"",status:"Windows Preview v"+(version||"0.1.0")+
          " · ยังไม่มีไฟล์ติดตั้งที่ตรวจสอบแล้ว",kind:"pending",version,build};
    }
    if(id==="studio-pro"){
      const url=data.available===true&&SHA256.test(data.sha256||"")?
        verifiedReleaseUrl(data.download_url,".exe"):"";
      return url?{available:true,url,status:"EXE Pro v"+data.version+" · Preview",kind:"download",version:String(data.version||"")}:
        {available:false,url:"",status:"Pro v"+String(data.version||"ล่าสุด")+" · Windows Preview",kind:"pending",version:String(data.version||"")};
    }
    if(id==="apps-portal"){
      const version=String(data.version||"");
      const build=data.build;
      const filename="X-Stage-Apps-Portal-v"+version+"-build"+build+".apk";
      const valid=data.available===true&&data.channel==="signed"&&
        /^\d+\.\d+\.\d+$/.test(version)&&Number.isSafeInteger(build)&&build>0&&
        data.file===filename&&SHA256.test(data.sha256||"")&&
        data.download_url==="https://webbase-x.github.io/xstage/downloads/"+filename;
      const url=valid?sameOriginFile(filename,"downloads",/^X-Stage-Apps-Portal-v\d+\.\d+\.\d+-build\d+\.apk$/):"";
      return url?{available:true,url,status:"APK v"+version+" · Build "+build+" · ลงลายเซ็นแล้ว",
        kind:"download",version,build}:
        {available:false,url:"",status:"ยังไม่เผยแพร่ APK ที่ลงลายเซ็นแล้ว",kind:"pending"};
    }
    if(id==="karaoke-android"){
      const url=data.available!==false && SHA256.test(data.sha256||"") ? sameOriginFile(data.file,"downloads",/^X-Stage-Karaoke-Android-v\d+\.\d+\.\d+-build\d+\.apk$/) : "";
      return url?{available:true,url:url,status:"APK v"+String(data.version||"ล่าสุด")+" · รุ่นทดสอบ",kind:"download",version:String(data.version||"")}:
        {available:false,url:"",status:"ยังไม่มี APK ที่ตรวจสอบได้",kind:"pending"};
    }
    if(id==="karaoke-pc"){
      if(data.channel==="preview"){
        const valid=data.available===true&&SHA256.test(data.sha256||"")&&/^(?:X-StageKaraoke|X-Stage-Karaoke-PC-Windows-v\d+\.\d+\.\d+-build\d+)\.exe$/.test(data.installer_file||"");
        const sourceOk=data.download_url==="https://webbase-x.github.io/xstage/downloads/"+data.installer_file;
        const url=valid&&sourceOk?sameOriginFile(data.installer_file,"downloads",/^(?:X-StageKaraoke|X-Stage-Karaoke-PC-Windows-v\d+\.\d+\.\d+-build\d+)\.exe$/):"";
        return url?{available:true,url,status:"EXE v"+String(data.version||"ล่าสุด")+" · รุ่นทดลอง (ยังไม่ลงนาม)",kind:"download",version:String(data.version||""),preview:true}:
          {available:false,url:"",status:"ยังไม่มี EXE รุ่นทดลองที่ตรวจสอบได้",kind:"pending"};
      }
      const remote=data.installer_published===true||data.available===true;
      const verified=remote && SHA256.test(data.sha256||"");
      const url=verified?verifiedReleaseUrl(data.download_url||data.installer_url,".exe"):"";
      return url?{available:true,url:url,status:"Windows v"+String(data.version||"ล่าสุด"),kind:"download",version:String(data.version||"")}:
        {available:false,url:"",status:"ยังไม่มีตัวติดตั้ง Windows ที่ยืนยัน",kind:"pending"};
    }
    if(id==="mirror-pc"||id==="mirror-ios-pc"||id==="mirror-android-pc"){
      const version=String(data.version||"");
      const build=data.build;
      const preview=data.channel==="preview";
      const namePrefix=id==="mirror-ios-pc"?"X-Stage-Mirror-iOS-PC-v":
        id==="mirror-android-pc"?"X-Stage-Mirror-Android-PC-v":"X-Stage-Mirror-PC-v";
      const tagPrefix=id==="mirror-ios-pc"?"xstage-mirror-ios-pc-v":
        id==="mirror-android-pc"?"xstage-mirror-android-pc-v":"xstage-mirror-pc-v";
      const prefix=namePrefix+version+"-build"+build+"-win-x64-";
      const installer=data.file===prefix+"Setup.exe";
      const valid=data.available===true&&/^\d+\.\d+\.\d+$/.test(version)&&
        Number.isSafeInteger(build)&&build>0&&SHA256.test(data.sha256||"")&&installer;
      const expectedUrl=preview?
        "https://github.com/webbase-x/xstage/releases/download/"+tagPrefix+
        version+"-build"+build+"-preview/"+data.file:null;
      const url=valid&&(!preview||data.download_url===expectedUrl)?
        verifiedReleaseUrl(data.download_url,".exe"):"";
      return url?{
        available:true,url,
        status:"Setup EXE v"+version+" · Build "+build+
          (preview?" · รุ่นทดสอบ":" · รุ่นล่าสุด"),
        kind:"download",version,build,preview,installer:true
      }:{available:false,url:"",status:"ยังไม่มีตัวติดตั้ง EXE ที่ตรวจสอบแล้ว",kind:"pending"};
    }
    if(id==="file-share"){
      const version=String(data.version||"");
      const expectedFile="X-Stage-File-Share-v"+version+".apk";
      const validVersion=/^\d+\.\d+\.\d+(?:-preview\.\d+)?$/.test(version);
      const file=String(data.file||"");
      const valid=data.available===true&&validVersion&&file===expectedFile&&SHA256.test(data.sha256||"");
      const expectedUrl="https://github.com/webbase-x/xstage/releases/download/xstage-file-share-v"+version+"/"+file;
      const url=valid&&data.download_url===expectedUrl?verifiedReleaseUrl(expectedUrl,".apk"):"";
      return url?{available:true,url,status:"APK v"+version+" · "+(data.channel==="preview"?"รุ่น Preview":"เผยแพร่แล้ว"),kind:"download",version}:
        {available:false,url:"",status:"ยังไม่มี APK File Share ที่ตรวจสอบได้",kind:"pending"};
    }
    if(id==="mirror-tv"){
      const verified=data.available===true && SHA256.test(data.sha256||"");
      if(verified && data.channel==="test-preview"){
        // TrueID / Android TV browsers may block GitHub's redirect or target=_blank.
        // Prefer the exact same-origin binary ONLY after its SHA-256-backed feed is published.
        const directValid=data.direct_download_available===true &&
          data.direct_download_file===data.file &&
          data.direct_download_sha256===data.sha256 &&
          data.direct_download_url==="https://webbase-x.github.io/xstage/downloads/"+data.file;
        const direct=directValid?sameOriginFile(data.file,"downloads",/^X-Stage-Mirror-TV-test-v\d+\.\d+\.\d+-build\d+\.apk$/):"";
        const release=verifiedReleaseUrl(data.download_url,".apk");
        const url=direct||release;
        return url?{available:true,url,status:"APK v"+String(data.version||"ล่าสุด")+
          (direct?" · ดาวน์โหลดตรงสำหรับ Android TV":" · ดาวน์โหลดจาก GitHub")+
          " · รุ่นทดสอบ",kind:"download",version:String(data.version||""),test:true,direct:!!direct,
          releaseUrl:release}:
          {available:false,url:"",status:"ยังไม่มี APK ทดสอบ Mirror TV ที่ตรวจสอบได้",kind:"pending"};
      }
      const releaseUrl=verified && /^X-Stage-Mirror-TV-v\d+\.\d+\.\d+-build\d+\.apk$/.test(data.file||"") && /^\d+\.\d+\.\d+$/.test(data.version||"") && Number.isSafeInteger(data.build)
        ? "https://github.com/webbase-x/xstage/releases/download/xstage-mirror-tv-v"+data.version+"-build"+data.build+"/"+data.file : "";
      const url=verified?verifiedReleaseUrl(data.download_url||releaseUrl,".apk"):"";
      return url?{available:true,url:url,status:"APK v"+String(data.version||"ล่าสุด"),kind:"download",version:String(data.version||"")}:
        {available:false,url:"",status:"ยังไม่มี APK Mirror TV เผยแพร่",kind:"pending"};
    }
    return {available:false,url:"",status:"ยังไม่มีไฟล์เผยแพร่",kind:"pending"};
  }
  function updateCardStatus(id){
    const el=document.querySelector('[data-status="'+id+'"]');
    if(!el)return;
    const state=states[id];
    const release=(state.version&&Number.isSafeInteger(state.build))
      ?' · v'+state.version+' · Build '+state.build : '';
    el.textContent=!DOWNLOADS_ENABLED&&appInfo[id].type!=="web"?"ปุ่มดาวน์โหลดเฉพาะบัญชีที่ได้รับอนุญาต":state.status+release;
    el.classList.toggle("ready",(DOWNLOADS_ENABLED||appInfo[id].type==="web")&&states[id].available);
    el.classList.toggle("pending",(!DOWNLOADS_ENABLED&&appInfo[id].type!=="web")||!states[id].available);
    const quick=document.querySelector('[data-download-app="'+id+'"]');
    if(quick){
      const available=DOWNLOADS_ENABLED&&states[id].available&&isInstallableDownload(states[id].url);
      quick.hidden=!available;
      if(!available)quick.removeAttribute("href");
      if(available){
        quick.href=states[id].url;
        // Derive the platform label from the verified binary extension.
        // Never show an APK label for a Windows EXE (Song Studio Pro/Karaoke PC).
        const isWindowsExe=/\.exe$/i.test(new URL(states[id].url,location.href).pathname);
        quick.textContent=isWindowsExe?
          (id==="studio-pro"?"⬇ ดาวน์โหลด Song Studio Pro Setup EXE v"+states[id].version+" · Preview":
          id==="touchpad"||id==="download-manager"||id==="mirror-pc"||id==="mirror-ios-pc"||id==="mirror-android-pc"?
          "⬇ ดาวน์โหลด Setup EXE v"+states[id].version+
            (Number.isSafeInteger(states[id].build)?" (Build "+states[id].build+")":""):
          id==="timeasset"||id==="board"?"⬇ ดาวน์โหลด Setup EXE v"+states[id].version:
          "⬇ ดาวน์โหลด EXE สำหรับ Windows"):
          (id==="mirror-tv"&&states[id].direct?"⬇ ดาวน์โหลด APK สำหรับ TV":"⬇ ดาวน์โหลด APK รุ่นทดสอบ");
        attachDownloadIcon(quick,id);
        if(states[id].url.startsWith("./")){
          quick.setAttribute("download",states[id].url.split("/").at(-1));
          quick.removeAttribute("target");
        }else{
          quick.removeAttribute("download");
          quick.target="_blank";
          quick.rel="noopener noreferrer";
        }
      }
    }
    if(new URLSearchParams(location.search).get("app")===id)renderDetail(id);
  }
  async function loadLatest(id,manifest){
    try{
      const response=await fetch(manifest,{cache:"no-store",credentials:"omit"});
      if(!response.ok)throw Error("HTTP "+response.status);
      const data=await response.json();
      states[id]=getRelease(id,data);
      states[id].build=Number.isSafeInteger(data.build)?data.build:
        (Number.isSafeInteger(data.build_code)?data.build_code:null);
      if(id==="karaoke-pc"&&!states[id].available&&appInfo[id].previewManifest){
        try{
          const candidateResponse=await fetch(appInfo[id].previewManifest,{cache:"no-store",credentials:"omit"});
          if(candidateResponse.ok){
            const candidate=await candidateResponse.json();
            states[id]=getRelease(id,candidate);
            states[id].build=Number.isSafeInteger(candidate.build)?candidate.build:null;
          }
        }catch{} // Stable release metadata remains authoritative.
      }
      if((id==="mirror-pc"||id==="mirror-ios-pc"||id==="mirror-android-pc")&&!states[id].available&&appInfo[id].previewManifest){
        try{
          const previewResponse=await fetch(appInfo[id].previewManifest,{cache:"no-store",credentials:"omit"});
          if(previewResponse.ok)states[id]=getRelease(id,await previewResponse.json());
        }catch{} // Never offer a broken or unverified release URL.
      }
      if(id==="mirror-tv"&&!states[id].available&&appInfo[id].testManifest){
        try{
          const previewResponse=await fetch(appInfo[id].testManifest,{cache:"no-store",credentials:"omit"});
          if(previewResponse.ok){
            const preview=await previewResponse.json();
            states[id]=getRelease(id,preview);
            states[id].build=Number.isSafeInteger(preview.build)?preview.build:null;
          }
        }catch{} // The production signing feed remains authoritative.
      }
    }catch{
      // A missing production feed must never hide a verified TEST channel.
      if(id==="mirror-tv"&&appInfo[id].testManifest){
        try{
          const fallback=await fetch(appInfo[id].testManifest,{cache:"no-store",credentials:"omit"});
          if(fallback.ok){
            const preview=await fallback.json();
            states[id]=getRelease(id,preview);
            states[id].build=Number.isSafeInteger(preview.build)?preview.build:null;
          }
          else states[id]={available:false,url:"",status:"ตรวจสอบ APK Mirror TV ไม่ได้",kind:"pending"};
        }catch{
          states[id]={available:false,url:"",status:"ตรวจสอบ APK Mirror TV ไม่ได้",kind:"pending"};
        }
      }else{
        states[id]={available:false,url:"",status:"ตรวจสอบรุ่นล่าสุดไม่ได้",kind:"pending",version:""};
      }
    }
    updateCardStatus(id);
  }
  function createAction(label,url,kind,external,id=""){
    const a=document.createElement("a");
    a.className="detail-action "+kind;
    a.textContent=label;
    a.href=url;
    if(external){a.target="_blank";a.rel="noopener noreferrer";}
    if(!external&&/\.apk$/i.test(url))a.setAttribute("download",url.split("/").at(-1));
    if(id)attachDownloadIcon(a,id);
    return a;
  }
  function renderActions(id){
    const info=appInfo[id],state=states[id],container=detailElements.actions;
    container.replaceChildren();
    if(info.type==="web"){
      container.appendChild(createAction("เข้าสู่เว็บไซต์ ↗",info.url,"primary",false));
    }else if(!DOWNLOADS_ENABLED){
      const disabled=document.createElement("span");
      disabled.className="detail-action disabled";
      disabled.setAttribute("aria-disabled","true");
      disabled.textContent="ปุ่มดาวน์โหลดเฉพาะบัญชีที่ได้รับอนุญาต";
      container.appendChild(disabled);
    }else if(state.available && isInstallableDownload(state.url)){
      const label=id==="download-manager"?"ดาวน์โหลด Setup EXE v"+state.version+" (Build "+state.build+") ↗":
        id==="timeasset"||id==="board"?"ดาวน์โหลด Setup EXE v"+state.version+" ↗":
        id==="touchpad"?"ดาวน์โหลด Setup EXE v"+state.version+" · Preview ↗":
        id==="studio-pro"?"ดาวน์โหลดตัวติดตั้ง Song Studio Pro ↗":
        (id==="mirror-pc"||id==="mirror-ios-pc"||id==="mirror-android-pc")?"ดาวน์โหลด Setup EXE พร้อมใช้ ↗":
        id==="karaoke-pc"?"ดาวน์โหลดตัวติดตั้ง Windows EXE ↗":
        id==="karaoke-android"?"ดาวน์โหลด TV APK รุ่นทดสอบ ↗":id==="file-share"?"ดาวน์โหลด APK รุ่นทดสอบ ↗":"ดาวน์โหลด APK ↗";
      const support=suitability(id);
      const adjusted=support.level==="other"?"ไฟล์สำหรับอุปกรณ์ที่รองรับ ↗":label;
      container.appendChild(createAction(adjusted,state.url,"primary",!state.url.startsWith("./"),id));
    }else{
      const pending=document.createElement("span");
      pending.className="detail-action disabled";
      pending.setAttribute("aria-disabled","true");
      pending.textContent="ยังไม่เปิดดาวน์โหลด";
      container.appendChild(pending);
      // Do not route end users to Actions artifacts, source ZIPs or release lists.
      if(info.candidate?.url.startsWith("?app=")){
        container.appendChild(createAction(info.candidate.label+" ↗",info.candidate.url,"secondary",false));
      }
    }
    if(DOWNLOADS_ENABLED&&id==="karaoke-android"){
      const mobile=document.createElement("span");mobile.className="detail-action disabled";mobile.textContent="ตรวจรุ่น Mobile APK…";container.appendChild(mobile);
      fetch("./downloads/android-mobile-latest.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Mobile APK pending");return r.json();}).then(meta=>{
        if(!mobile.isConnected||!DOWNLOADS_ENABLED)return;
        const version=String(meta.version||""),build=Number(meta.build),name="X-Stage-Karaoke-Android-Mobile-v"+version+"-build"+build+".apk";
        const url=meta.file===name&&/^\d+\.\d+\.\d+$/.test(version)&&Number.isSafeInteger(build)&&build>0&&SHA256.test(meta.sha256||"")&&meta.package==="com.webbasex.xstage.mobile.debug"?sameOriginFile(name,"downloads",/^X-Stage-Karaoke-Android-Mobile-v\d+\.\d+\.\d+-build\d+\.apk$/):"";
        if(!url)throw Error("Mobile APK invalid");mobile.replaceWith(createAction("ดาวน์โหลด Mobile APK v"+version+" · Build "+build+" ↗",url,"secondary",false));
      }).catch(()=>{if(mobile.isConnected)mobile.textContent="Mobile APK ยังไม่เผยแพร่";});
    }
    if(DOWNLOADS_ENABLED&&id==="mirror-tv"&&state.test){
      if(state.direct&&state.releaseUrl){
        if(isInstallableDownload(state.releaseUrl))container.appendChild(createAction("สำรอง: ดาวน์โหลดจาก GitHub ↗",state.releaseUrl,"secondary",true,id));
      }
    }
    if(info.secondary){
      container.appendChild(createAction(info.secondary.label+" ↗",info.secondary.url,"secondary",info.secondary.url.startsWith("https://")));
    }
  }
  function renderDetail(id){
    const info=appInfo[id];
    if(!info)return false;
    const state=states[id],card=cards.find(card=>card.dataset.app===id);
    detailElements.category.textContent=info.category;
    detailElements.title.textContent=info.title;
    detailElements.subtitle.textContent=info.subtitle;
    detailElements.status.textContent=!DOWNLOADS_ENABLED&&info.type!=="web"?"ปุ่มดาวน์โหลดเฉพาะบัญชีที่ได้รับอนุญาต":state.status+
      (state.version&&Number.isSafeInteger(state.build)?' · v'+state.version+' · Build '+state.build:'');
    detailElements.description.textContent=info.description;
    detailElements.showcaseTitle.textContent=info.hero;
    detailElements.showcaseCopy.textContent=info.blurb;
    detailElements.note.textContent=(!DOWNLOADS_ENABLED&&info.type!=="web")?"ปุ่มดาวน์โหลด EXE/APK แสดงเฉพาะผู้ดูแลที่ลงชื่อเข้าใช้ด้วย Google เท่านั้น ผู้เยี่ยมชมยังดูข้อมูลแอปได้ตามปกติ":info.note+(id==="download-manager"&&(!state.available||state.version!=="0.2.0"||state.build!==3)?" · ขณะนี้ลิงก์ดาวน์โหลดยังเป็นรุ่นเก่า v"+(state.version||"0.1.1")+" Build "+(state.build||2)+" ที่ยังไม่มีโหมดดาวน์โหลดวิดีโอ · รุ่น v0.2.0 Build 3 ผ่านการสร้างแล้วแต่ยังรอสิทธิ์เผยแพร่ EXE บน GitHub":"")+(state.kind==="pending"?" · "+state.status:"")+
      (state.test?" · Mirror TV รุ่นทดสอบลงนามด้วยกุญแจ Debug ของ CI; การติดตั้งทับรุ่นก่อนหรือการอัปเดตอัตโนมัติอาจใช้ไม่ได้ ต้องถอนการติดตั้งก่อนหากลายเซ็นไม่ตรงกัน":"")+
      (state.preview?" · Karaoke PC EXE เป็นรุ่นทดลองที่ผ่าน CI แต่ยังไม่มีลายเซ็นผู้เผยแพร่ที่เชื่อถือได้ และยังไม่ได้ทดสอบติดตั้งด้วยตนเองครบทุกเครื่อง Windows SmartScreen อาจเตือน และไม่ควรใช้เป็นการอัปเดตอัตโนมัติของรุ่นทางการ":"");
    renderDeviceInfo(id);
    detailElements.features.replaceChildren();
    for(const feature of info.features){
      const li=document.createElement("li");li.textContent=feature;detailElements.features.appendChild(li);
    }
    detailElements.icon.replaceChildren();
    detailElements.icon.className="detail-app-icon";
    const cardArt=card&&card.querySelector(".app-art");
    if(cardArt){
      for(const cls of cardArt.classList){if(cls!=="app-art")detailElements.icon.classList.add(cls);}
      const icon=cardArt.firstElementChild;
      if(icon)detailElements.icon.appendChild(icon.cloneNode(true));
    }
    const preview=detailElements.preview;
    preview.replaceChildren();
    preview.className="detail-preview";
    if(id.startsWith("studio-"))preview.classList.add("is-studio");
    else if(id==="karaoke-android")preview.classList.add("is-tv");
    else if(id==="mirror-tv"||id==="mirror-pc"||id==="mirror-ios-pc"||id==="mirror-android-pc")preview.classList.add("is-mirror");
    if(id==="mirror-tv"&&cardArt){
      preview.appendChild(cardArt.firstElementChild.cloneNode(true));
    }else{
      const img=document.createElement("img");
      img.src=({ "karaoke-web":"./assets/xstage-app-icon.svg","karaoke-pc":"./assets/app-icons/karaoke-pc.svg","touchpad":"./assets/app-icons/touchpad.svg","download-manager":"./assets/app-icons/download-manager.svg","timeflow":"./timeflow/assets/icon-192.png","timeasset":"./assets/app-icons/timeasset.svg","board":"./assets/app-icons/board.svg","studio-pro":"./songstudio-plus/web/icon.svg","ag06-studio":"./ag06/icon.svg","karaoke-android":"./assets/app-icons/karaoke-android.svg","mirror-tv":"./assets/app-icons/mirror-tv.svg","mirror-pc":"./assets/app-icons/mirror-pc.svg","mirror-ios-pc":"./assets/app-icons/mirror-ios-pc.svg","mirror-android-pc":"./assets/app-icons/mirror-android-pc.svg","file-share":"./assets/app-icons/file-share.svg" })[id]||"./assets/xstage-stage-logo.png";
      img.alt="";
      preview.appendChild(img);
    }
    const label=document.createElement("span");label.className="preview-label";label.textContent=info.preview;preview.appendChild(label);
    renderActions(id);
    document.title=info.title+" | X-Stage Apps";
    return true;
  }
  function routeToCurrent(){
    const requested=new URLSearchParams(location.search).get("app");
    const id=["studio-pc","studio-web","studio-plus"].includes(requested)?"studio-pro":requested;
    if(id && (!portalNative||id!=="apps-portal") && renderDetail(id)){
      home.hidden=true;detail.hidden=false;
      window.scrollTo({top:0,behavior:"instant"});
    }else{
      detail.hidden=true;home.hidden=false;
      document.title="X-Stage Apps | เวทีของคุณ เริ่มที่นี่";
    }
    window.dispatchEvent(new CustomEvent("xstage:app-route"));
  }
  document.addEventListener("click",function(event){
    const anchor=event.target.closest && event.target.closest('a[href^="?app="]');
    if(!anchor || event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)return;
    const target=new URL(anchor.href);
    if(target.origin!==location.origin || target.pathname!==location.pathname)return;
    event.preventDefault();
    history.pushState(null,"",target.pathname+target.search);
    routeToCurrent();
  });
  document.getElementById("detail-back").addEventListener("click",function(event){
    if(event.button!==0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)return;
    event.preventDefault();
    history.pushState(null,"",location.pathname+"#catalog");
    routeToCurrent();
    document.getElementById("catalog").scrollIntoView({block:"start"});
  });
  window.addEventListener("popstate",routeToCurrent);
  // Supabase portal reports identity changes on login, logout and session restore.
  // Never reveal installer actions before a positive owner identity event.
  window.addEventListener("xstage:portal-auth",event=>{
    const allowed=event.detail?.canDownload===true;
    if(DOWNLOADS_ENABLED===allowed)return;
    DOWNLOADS_ENABLED=allowed;
    for(const id of Object.keys(appInfo))updateCardStatus(id);
    if(allowed){
      for(const [id,info] of Object.entries(appInfo)){
        if(info.manifest)void loadLatest(id,info.manifest);
      }
    }
  });
  const filterButtons=Array.from(document.querySelectorAll("[data-filter]"));
  const platformButtons=Array.from(document.querySelectorAll("[data-platform-filter]"));
  const search=document.getElementById("app-search");
  let selectedFilter="all";
  let selectedPlatform="all";
  function applyFilters(){
    const query=search.value.trim().toLocaleLowerCase("th-TH");
    let visible=0;
    cards.forEach(card=>{
      const categoryMatches=selectedFilter==="all"||card.dataset.category===selectedFilter;
      const platformMatches=selectedPlatform==="all"||card.dataset.platform.split(/\s+/).includes(selectedPlatform);
      const textMatches=!query||card.dataset.name.toLocaleLowerCase("th-TH").includes(query);
      const matches=categoryMatches&&platformMatches&&textMatches;
      card.hidden=!matches;
      if(matches)visible++;
    });
    document.getElementById("catalog-empty").hidden=visible!==0;
  }
  filterButtons.forEach(button=>button.addEventListener("click",function(){
    selectedFilter=button.dataset.filter;
    filterButtons.forEach(other=>{
      const active=other===button;
      other.classList.toggle("active",active);
      other.setAttribute("aria-pressed",String(active));
    });
    applyFilters();
  }));
  platformButtons.forEach(button=>button.addEventListener("click",function(){
    selectedPlatform=button.dataset.platformFilter;
    platformButtons.forEach(other=>{
      const active=other===button;
      other.classList.toggle("active",active);
      other.setAttribute("aria-pressed",String(active));
    });
    applyFilters();
  }));
  search.addEventListener("input",applyFilters);
  populateDeviceGuide();
  for(const id of Object.keys(appInfo))updateCardStatus(id);
  routeToCurrent();
  for(const id of Object.keys(appInfo)){
    if(DOWNLOADS_ENABLED&&appInfo[id].manifest)loadLatest(id,appInfo[id].manifest);
  }
  for(const [id,url] of Object.entries({
    'karaoke-web':'./version.json',

  })){
    fetch(url,{cache:'no-store',credentials:'omit'})
      .then(response=>response.ok?response.json():null)
      .then(data=>{
        if(!data||typeof data.version!=='string'||!Number.isSafeInteger(data.build))return;
        states[id].version=data.version;
        states[id].build=data.build;
        updateCardStatus(id);
      }).catch(()=>{});
  }
})();
