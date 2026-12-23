# WCS Visitor • ระบบลงทะเบียนผู้มาติดต่อราชการ

โรงเรียนวรนารีเฉลิม จังหวัดสงขลา (ว.ฉ. / W.C.S.)  
ในพระอุปถัมภ์สมเด็จพระเจ้าพี่นางเธอ เจ้าฟ้ากัลยาณิวัฒนา กรมหลวงนราธิวาสราชนครินทร์

พัฒนาโดย นายนนทพัทธ์ อินควรชุม นักศึกษาฝึกประสบการณ์วิชาชีพ สหกิจศึกษา มหาวิทยาลัยราชภัฏสงขลา

## 1. ขอบเขตและการติดตั้งฐาน

ไฟล์ทั้งหมดอยู่ใน wcs-visitor-system ยกเว้น .github/workflows/cleanup.yml ที่ต้องอยู่ระดับราก GitHub ใช้คำสั่งต่อไปนี้จากโฟลเดอร์ wcs-visitor-system ส่วนบัญชีและคีย์ต้องแยกตามสภาพแวดล้อม

โปรเจกต์ **xnpzkhjodokvcgzovlxx** ใช้ร่วมกับแอปอื่น ติดตั้ง 001_init.sql และฟังก์ชันทั้งสามแล้ว **อย่ารัน SQL ตั้งต้นซ้ำ** อย่า reset ฐานหรือปรับ Auth ส่วนกลางเพื่อแอปนี้ การเข้าระบบต้องมีทั้งบัญชี Auth และแถวใน wcs_profiles การใช้ Auth ร่วมกันอาจทำให้บัญชีใหม่มีสิทธิ์ทั่วไปในแอปอื่น ควรตรวจนโยบายแอปเหล่านั้นก่อนเพิ่มบัญชีจริง

| วัตถุใน public | การใช้งาน |
|---|---|
| wcs_profiles | สิทธิ์ guard, teacher, admin ตาม UUID ผู้ใช้ |
| wcs_teachers | ทะเบียนและการผูก LINE |
| wcs_teachers_public_list | วิวจำกัดคอลัมน์สำหรับค้นหาครู |
| wcs_push_subscriptions | การสมัครรายเครื่อง |
| wcs_app_settings | ค่ากลาง 1 แถว |
| wcs_visitor_logs | เวลาเข้าออก รูปอ้างอิง ผลแจ้งเตือนและการตอบรับ |

SQL ใช้ wcs_role, wcs_before, wcs_checkout, wcs_orphans และลำดับ wcs_pass_seq ส่วน Storage ใช้ visitor-photos ตามข้อกำหนด ภาพเก็บที่ <UUID เจ้าหน้าที่>/<UUID รายการ>.jpg ลิงก์มีอายุ 600 วินาที อย่าส่งต่อลิงก์หรือบันทึกภาพหน้าจอ ระบบกำหนดวันหมดอายุตอนลงทะเบียน การเปลี่ยนจำนวนวันมีผลกับรายการใหม่เท่านั้น

หากสร้างสภาพแวดล้อมใหม่ ให้สร้าง Project ใน Supabase เลือก Singapore (ap-southeast-1) ตั้งรหัสผ่านฐานข้อมูลที่ปลอดภัย แล้วรันคำสั่งต่อไปนี้หลังติดตั้ง Node.js 22.14 ขึ้นไปและ Docker หากใช้ชุดทดสอบ Supabase ในเครื่อง

```sh
npx supabase login
npx supabase link --project-ref YOUR_NEW_PROJECT_REF
npx supabase db push --dry-run
npx supabase db push
npx supabase functions deploy notify-visitor
npx supabase functions deploy line-webhook
npx supabase functions deploy cleanup-expired-visitors
```

ตรวจว่าแผนมีเฉพาะ migration ของ WCS บนฐานใหม่ หากฐานร่วมมีประวัติ migration คนละชุด ให้ใช้ SQL Editor สำหรับไฟล์ใหม่ที่ตรวจแล้วเท่านั้น เปลี่ยน URL ใน workflow และเว็บให้ตรงโครงการ เปิดเผย public schema ผ่าน Data API ตามการตั้งค่าของโครงการ

## 2. บัญชีและสิทธิ์

ใช้ Authentication → Users เชิญผู้รับผิดชอบที่โรงเรียนยืนยัน หรือใช้ UUID บัญชีเดิม ห้ามใช้ชื่อหรืออีเมลเดาว่าเป็นผู้ดูแล ใช้ SQL Editor แทนค่าตัวอย่างทีละบัญชี

```sql
insert into public.wcs_profiles(id,role,display_name)
values ('ADMIN_AUTH_UUID','admin','ผู้ดูแลระบบ'),
       ('GUARD_AUTH_UUID','guard','เจ้าหน้าที่ป้อม');
```

ผู้ดูแลเพิ่มครูจากเว็บและดู UUID ในรายชื่อครู จากนั้นเชื่อมกับ Auth ด้วยคำสั่งต่อไปนี้ ตรวจชื่อก่อนยืนยันทุกครั้ง

```sql
begin;
update public.wcs_teachers set user_id='TEACHER_AUTH_UUID'
where id='TEACHER_ROW_UUID' and user_id is null;
insert into public.wcs_profiles(id,role,display_name,teacher_id)
select user_id,'teacher',full_name,id from public.wcs_teachers
where id='TEACHER_ROW_UUID' and user_id='TEACHER_AUTH_UUID';
commit;
```

ตรวจว่าทั้งสองคำสั่งกระทบหนึ่งแถว ครูที่ user_id ไม่ตรงกับโปรไฟล์หรือ is_active เป็น false จะเข้าไม่ได้ เมื่อตัดสิทธิ์ให้ยกเลิกการผูก LINE ปิดอุปกรณ์ และทบทวนสิทธิ์ Auth ร่วมกับผู้ดูแลระบบอื่น

## 3. Web Push, LINE และงานกลางคืน

1. รัน `npx web-push generate-vapid-keys` ในเครื่องที่ไว้ใจได้ เก็บคู่กุญแจถาวร อย่ารันใน CI หรือใส่คีย์ลับลง Git
2. ใน Supabase → Edge Functions → Secrets เพิ่ม VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY และ VAPID_SUBJECT เช่น mailto:admin@example.org ใช้กุญแจสาธารณะชุดเดียวกันใน VITE_VAPID_PUBLIC_KEY
3. สร้าง LINE Official Account ของโรงเรียน เปิด Messaging API ใน OA Manager เลือก Provider แล้วเข้า [LINE Developers](https://developers.line.biz/console/) เลือกช่องนั้น ใช้ Channel secret จาก Basic settings และออก Channel access token จาก Messaging API ตั้ง LINE_CHANNEL_SECRET และ LINE_CHANNEL_ACCESS_TOKEN ใน Edge Secrets ตามลำดับ
4. ตั้ง Webhook URL เป็น https://xnpzkhjodokvcgzovlxx.supabase.co/functions/v1/line-webhook เปิด Use webhook และกด Verify หลังตั้ง Secret ปิดคำตอบอัตโนมัติที่ซ้ำซ้อน ฟังก์ชันตรวจ HMAC ของข้อมูลดิบก่อนอ่านเหตุการณ์ ส่วน notify-visitor ตรวจ JWT ด้วย Auth และสิทธิ์ผ่าน RLS ภายในโค้ด จึงตั้ง verify_jwt ที่เกตเวย์เป็น false ห้ามถอดการตรวจในโค้ด
5. SUPABASE_URL, SUPABASE_ANON_KEY และ SUPABASE_SERVICE_ROLE_KEY ใช้ค่าของ Edge runtime ไม่ใส่ service role ฝั่งเว็บ ไม่ส่งค่าลับในแชต
6. สร้างค่าสุ่มแยกสำหรับงานล้างข้อมูล เช่น `openssl rand -hex 32` ตั้ง WCS_CLEANUP_TOKEN ตรงกันใน Edge Secrets และ GitHub → Settings → Secrets and variables → Actions → Repository secrets ห้ามใช้ service role เป็น token งานนี้
7. หลังรวม workflow เข้าสาขาหลัก เปิด Actions และตรวจ WCS nightly retention รอบ 01.17 น. เวลาไทย กด Run workflow เมื่อพร้อมลบข้อมูลหมดอายุจริง ตรวจผล deleted และ orphans งานหนึ่งรอบลบสูงสุด 5,000 รายการและรูปกำพร้าอายุเกินหนึ่งวันสูงสุด 500 รูป หากเต็มเพดานให้ตรวจและทำซ้ำ งานอาจลบรายการที่ยังไม่ออกหากเกินอายุจัดเก็บ โปรดตรวจรายการค้างทุกวัน
8. BOTH ส่งสองช่องทาง WEB_PUSH_ONLY และ LINE_ONLY ส่งเฉพาะทางที่เลือก WEB_PUSH_FALLBACK_LINE ส่ง LINE เมื่อไม่มีบริการ Push ใดรับข้อความ รายการพัสดุข้าม LINE ทุกโหมด SENT หมายถึงบริการรับคำขอ ต้องดูการตอบรับแยกต่างหาก การส่งซ้ำเว้น 30 วินาที แดชบอร์ดนับผลล่าสุดต่อรายการ ไม่ใช้แทนยอดเรียกเก็บจริงใน OA Manager

## 4. เครื่อง Windows หน้าป้อม

ติดตั้ง Python 3.12 แบบ 64 บิต เปิด Windows Smart Card Service ต่อ ZOWEETEK ZW-12026-1C หรือ ZW-12026-1 ติดตั้งไดรเวอร์ PC/SC จากผู้ผลิต ตรวจใน Device Manager และติดตั้งไดรเวอร์เครื่องพิมพ์ที่รับ RAW ESC/POS จดชื่อคิวจาก Get-Printer

```powershell
Set-Location local-agent
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item ..\.env.example .env
Invoke-WebRequest https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx -OutFile yunet.onnx
Invoke-WebRequest https://raw.githubusercontent.com/google/fonts/main/ofl/sarabun/Sarabun-Regular.ttf -OutFile Sarabun-Regular.ttf
.\.venv\Scripts\python.exe -m unittest
.\run_agent.bat
```

- ติดตั้ง [Tesseract OCR](https://tesseract-ocr.github.io/tessdoc/Installation.html) พร้อม tha.traineddata ตรวจด้วย tesseract --list-langs ต้องเห็น tha ตรวจไฟล์โมเดลและฟอนต์จากผู้เผยแพร่ก่อนใช้งาน
- แก้ local-agent/.env ระบุ ALLOWED_ORIGINS เป็น HTTPS ต้นทางจริงแบบไม่มี / ท้าย ตัด localhost ออกในงานจริง กำหนด READER เริ่มจาก 0, PRINTER เป็นชื่อคิวตรงตัว, PAPER_MM เป็น 58 หรือ 80, TESSERACT และ FONT ให้ตรงไฟล์จริง เก็บ web-app/public ไว้ในโครงสร้างเดิมเพื่อโหลดตราโรงเรียน
- เปิดเว็บบนคอมเครื่องเดียวกับ Agent อนุญาตกล้องและการเข้าถึงเครือข่ายภายในเมื่อเบราว์เซอร์ถาม ห้ามเปิด Agent สู่ LAN ใช้เบราว์เซอร์ที่อนุญาต HTTPS เรียก loopback หากถูกบล็อกให้ตรวจนโยบายเครื่อง ไม่ปิดความปลอดภัยทั้งระบบ สถานะเขียวแสดงว่าเห็นอุปกรณ์หรือคิว ต้องทดสอบงานพิมพ์จริง
- บัตรประชาชนใช้ชิปเท่านั้น บัตรอื่นใช้กล้องและตรวจชื่อกับรูปทุกครั้ง ถ้า OCR ไม่พบชื่อให้กรอกเอง กล้องส่งภาพ JPEG เข้า Agent ในเครื่องผ่าน RAM ประมวลผลด้วย YuNet และ Tesseract ผ่าน stdin ล้างบัฟเฟอร์ที่จัดการได้ใน finally ไม่มีการรับประกันล้างสำเนาภายในเบราว์เซอร์ ระบบปฏิบัติการ หรือไลบรารี เลี่ยงการใส่เลขประจำตัว ที่อยู่ หรือข้อมูลอ่อนไหวในช่องชื่อและเรื่องที่ติดต่อ ปิดการเก็บงานพิมพ์ย้อนหลังและจำกัดผู้เข้าถึงคิว
- หากพิมพ์หรือแจ้งเตือนล้มเหลวหลังบันทึก ให้ใช้ปุ่มซ้ำที่รายการเดิม ตรวจรายการก่อนลงทะเบียนซ้ำเมื่อเครือข่ายหลุด

## 5. เว็บและ PWA

1. จาก web-app คัดลอก ../.env.example เป็น .env.local เก็บไว้เฉพาะ VITE_SUPABASE_URL, VITE_SUPABASE_KEY (publishable หรือ anon ของโครงการ) และ VITE_VAPID_PUBLIC_KEY รัน `npm ci` แล้ว `npm run build` ใช้ `npm run dev` สำหรับพัฒนา และ `npx vite preview` สำหรับตรวจ Service Worker หลัง build
2. นำเข้า webbase-x/xstage ใน Vercel เป็นโปรเจกต์แยก เลือกสาขาที่มีโค้ด ตั้ง Root Directory เป็น wcs-visitor-system/web-app เลือก Vite, Build Command เป็น npm run build, Output Directory เป็น dist ตั้งตัวแปร VITE ทั้งสามและ Deploy ใช้โดเมน HTTPS ที่รากเว็บไซต์ เพิ่มต้นทางนี้ใน ALLOWED_ORIGINS และเริ่ม Agent ใหม่ ตรวจ /teacher เมื่อเปิดตรง
3. ครูใช้ iPhone เปิดด้วย Safari แตะแชร์ → เพิ่มไปยังหน้าจอโฮม → เปิดจากไอคอน Android ใช้ Chrome กดติดตั้งแอปลงเครื่องหรือเมนูติดตั้ง เข้าใช้ด้วยบัญชีส่วนตัว เปิด Web Push แล้วกดทดสอบ ลองล็อกจอและแตะข้อความกลับมาดูรายการ การออกจากระบบจะยกเลิกการสมัครเครื่องนี้ ปิดตัวอย่างข้อความบนจอล็อกเมื่อมีความเสี่ยง
4. เพิ่มเพื่อน LINE OA ขอรหัสเฉพาะตัวจากแอดมิน ส่งข้อความส่วนตัวรูปแบบ `LINK ABCDEF123456` ภายใน 15 นาที ใช้ได้ครั้งเดียว การรีเซ็ตจะยกเลิกการผูกเดิมทันที ตรวจสถานะหลังรีเฟรช

## 6. ตรวจรับด้วยข้อมูลจำลองก่อนเปิดใช้

- [ ] รัน supabase/tests/roles.sql ในโครงการทดสอบ ตรวจ rollback แล้วตรวจบัญชีที่ไม่มีโปรไฟล์ ครูคนอื่น สิทธิ์ รปภ. และการปฏิเสธอ่านรูปโดยตรง
- [ ] ทดสอบ ZOWEETEK ทั้งสองรุ่น ตรวจเฉพาะ offset คำสั่งโดยไม่บันทึกข้อมูลตอบกลับ ต้องไม่มีคำสั่งอ่านเลขประจำตัว ทดสอบทั้งเปิดและปิดที่อยู่
- [ ] ทดสอบภาพบัตรอื่นเมื่อแสงน้อย ไม่มีใบหน้า หลายใบหน้า ตรวจว่าอัปโหลดเฉพาะภาพครอปและลิงก์หมดอายุหลัง 10 นาที
- [ ] พิมพ์ 58/80 มม. ตรวจตรา ว.ฉ. สระไทย ภาพใบหน้าและการตัดกระดาษ สแกน QR ต้องได้ UUID อย่างเดียว ทดสอบออกซ้ำและข้ามวัน
- [ ] ตรวจ Web Push ในหลายอุปกรณ์ ทดสอบ 404/410 ปิดการสมัคร ทดสอบ LINE เมื่อ Push ไม่สำเร็จ และข้ามพัสดุ ทดสอบลายเซ็นผิด รหัสหมดอายุ และการใช้รหัสซ้ำ
- [ ] เปิดหน้าป้อมและครูพร้อมกัน กดรับทราบและกำลังเดินไปรับ ตรวจสถานะทันที ค้นหาและส่งออก CSV ตรวจว่าไม่มีเลขประจำตัว
- [ ] ใช้ข้อมูลจำลองหมดอายุในฐานทดสอบ ตรวจทั้งรูปและแถวถูกลบ รายการยังไม่หมดอายุต้องอยู่ ทดสอบอินเทอร์เน็ตขัดข้องและเครื่องพิมพ์ปิด
- [ ] ให้โรงเรียนตรวจฐานการประมวลผล ประกาศความเป็นส่วนตัว สิทธิ์เข้าถึง ระยะเก็บ และการส่งข้อมูลให้ผู้ให้บริการภายนอกก่อนรับข้อมูลจริง
WCS Visitor • จุดบริการหน้าป้อม
1. แตก ZIP ทั้งชุด ติดตั้ง Python 3.12 x64 พร้อม py launcher และติดตั้งไดรเวอร์ PC/SC กับเครื่องพิมพ์ RAW ESC/POS
2. ติดตั้ง Tesseract OCR พร้อมภาษาไทย tha.traineddata สำหรับบัตรอื่น
3. เปิด local-agent/setup.bat ครั้งแรกขณะต่ออินเทอร์เน็ต ตั้ง PRINTER ให้ตรงชื่อคิว Windows, PAPER_MM=58 หรือ 80 และตรวจ TESSERACT ในไฟล์ .env แล้วบันทึก
4. ครั้งต่อไปเปิด local-agent/run_agent.bat ค้างไว้ เปิด https://webbase-x.github.io/xstage/wcs/ ใน Chrome หรือ Edge อนุญาตกล้องและเครือข่ายภายในเครื่อง
5. เจ้าหน้าที่เลือกวิธีอ่านบัตรแล้วลงชื่อเข้าใช้ครั้งแรกด้วยบัญชี guard หรือ admin หรือกด สำหรับเจ้าหน้าที่ เข้าสู่ระบบ แล้วกด หน้าบริการ ใช้เครื่องภายใต้การดูแลของเจ้าหน้าที่และแนะนำบัญชี guard ที่ป้อม
6. เสียบบัตรและรออ่านชิป หรือเลือกถ่ายรูปบัตรอื่นแล้วกดถ่ายภาพ ตรวจชื่อ ระบุเรื่อง เลือกครูจากรายการ กด บันทึกและพิมพ์ใบผ่าน รับกระดาษและนำบัตรออก
7. หากพิมพ์ขัดข้องตรวจคิวและกระดาษก่อนกดพิมพ์ใบเดิม ไม่ต้องลงทะเบียนใหม่ เมื่อเลิกงานออกจากระบบและปิดโปรแกรม
