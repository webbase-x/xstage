# X-Stage VISITOR · v2.6.0

A separate, multi-organization visitor management PWA. Live path: https://webbase-x.github.io/xstage/visitor/

## Start
1. Sign in with Google. Create an organization as its owner, or accept an invitation URL/QR.
2. Owner/admin creates time-limited, unlimited-use member or guard invitation QR codes. Invitations do not grant administrative permissions.
3. Members can enable Web Push on each device or link their LINE account to the organization's own LINE OA. iPhone/iPad Web Push requires installation to the Home Screen and notification permission.
4. WCS-style service screen: guard/admin selects a card reader or camera, enters visitor name, purpose, and recipient, checks in and prints a pass; the chosen notification channel is attempted and its status recorded. Members acknowledge their own visits; staff check visitors out.

## Backend
Supabase migration: `backend/visitor_schema.sql`. The private schema has tenant-level authorization, RLS and restricted RPC grants. `visitor-api` and `visitor-line-webhook` are the corresponding Edge Functions. `backend/test_tenants.sql` and `backend/test_notifications.sql` are rollback-only regression scripts.

The Google callback is the exact live app URL above. Web Push requires server-side VISITOR_VAPID_SUBJECT, VISITOR_VAPID_PUBLIC_KEY and VISITOR_VAPID_PRIVATE_KEY. LINE OA setup uses the organization-specific channel access token and channel secret in the settings form; configure the displayed webhook URL in LINE Developers. Secrets are stored via Supabase Vault and never returned to the frontend. Client config contains only the public Supabase key. Browser OCR and portrait cropping do not persist the card picture; raw full card data is not sent to the backend. Check-in works without the OCR or card reader.

This release does not modify the school WCS data or app. The actual delivery of push messages depends on browser permissions/platform and recipient subscription; LINE delivery requires the recipient to link an account to that organization's OA. Print uses the browser's print dialog.

GUI regression (synthetic, no live credentials): `node tests/gui-regression.cjs`.

Navigation: hamburger drawer with role-specific pages and organization switcher, and a separate account icon with profile and sign-out. The service form is unchanged when opening or closing a menu.

Brand identity: the visitor pass/avatar and gold V-shaped check identify visitor check-in, in the established navy/gold family. The header, loading and invitation views, printed pass, favicons, iOS/Android PWA icons, maskable icon and Web Push badge use one coordinated icon set. The PWA ID and scope are unchanged; old asset filenames are retained for older cached clients. Existing iOS Home Screen icons may require removing and re-adding the web app to refresh.

Brand regression (offline): `node tests/brand-regression.cjs`.

The current app version appears immediately after VISITOR in the header and drawer, and on the initial loading screen and document title. The installed PWA name and ID remain stable.

Visitor check-in now uses one editable name field (120 characters) rather than raw OCR text. Automatic OCR fills only a plausible name; an on-device portrait detector uses the matching orientation and leaves a clear empty portrait state if no face was found. The app takes a single card photo; both OCR and automatic half-body portrait cropping use its pixels. Optional re-crop uses that same capture, not a second camera session. Full-card pixels stay only in temporary canvas memory until completing, cancelling, choosing another entry, changing organization, logging out or leaving the form/page. Smart-card chip portraits are normalized locally to JPEG. The crop is held in memory for preview and the immediate printed pass only, never sent to LINE, and not stored in Supabase. If an owner/admin connects Google Drive (v1.9.0), the portrait, a masked card picture or redacted OCR text pass through the `visitor-drive` Edge Function to that Drive, according to the settings.

Portrait analysis combines native/CPU MediaPipe face detection, magnified candidate regions, local portrait structure and OCR word geometry to exclude text areas. It favors a portrait including head and shoulders; no facial identification is performed. Uncertain results leave the portrait blank. Administrative legends including registrar lines and their common OCR variants are rejected as names.

Pixel-structure and text-exclusion regression: `node tests/portrait-structure.mjs`; single-capture/recrop and lifecycle regression: `node tests/gui-regression.cjs`, `node tests/portrait-regression.mjs`. Tests use synthetic cards and mocked detector responses, not real visitor records.

Purpose is optional in the check-in form. An omitted/blank/whitespace-only purpose is serialized as "ไม่ระบุ" (not specified) to remain compatible with the existing required nonempty database column and reporting/printing; no database migration is necessary. Visitor name and recipient remain required.

- v1.5.1: ตรวจทิศทาง 0/90/180/270 องศาจากตำแหน่งตา จมูก ปาก โดยใช้ OCR และโครงสร้างรูปครึ่งตัวเป็นหลักฐานสำรอง หากรูปไม่ชัดสามารถหมุน 180 องศาจากรูปที่ครอปแล้วได้โดยไม่ถ่ายซ้ำ ไม่เก็บภาพบัตรต้นฉบับหรือส่งไปภายนอก (ตั้งแต่ v1.9.0 เก็บรูปลง Google Drive ได้ตามที่ผู้ดูแลตั้งค่า)
- v1.5.2: OCR ภาษาไทยบนเครื่อง ตรวจคำนำหน้าแบบเต็ม/ย่อและหลายคำนำหน้า (รวมจุดและช่องว่างผิดรูป) จัดลำดับคำว่า ชื่อ–สกุล/ชื่อจริง/นามสกุล ตัดข้อความทะเบียนและคำกำกับ อ่านแบบข้อความกระจายและปรับแสงเทาเพื่ออ่านซ้ำ เปรียบเทียบความมั่นใจและเว้นชื่อที่กำกวมให้กรอกเอง โดยไม่เดาหรือเปลี่ยนอักษรของชื่อ
- v1.5.3: เก็บโมเดลภาษาไทย/อังกฤษ tessdata_fast บนเว็บเดียวกัน (Apache-2.0), โหลดตามการใช้งาน, สำรองเส้นทาง runtime, ตรวจแยกข้อผิดพลาดโหลดโมเดลและการอ่าน, ขยายบริเวณบรรทัดชื่อและอ่านพื้นที่ข้างรูปบุคคลจากภาพเดิมอัตโนมัติเมื่อไม่พบชื่อ พร้อมปุ่มอ่านชื่ออีกครั้งและสถานะการอ่านที่ไม่เปิดเผยข้อความดิบ
- v1.5.4: โหมดอ่านเร็ว เริ่มจากการหมุน 270° เมื่อวางบัตรแนวตั้งให้ด้านบนชี้ขวา (แนวนอนเริ่ม 0°) หยุด OCR ทันทีเมื่อได้ชื่อที่ผ่านเกณฑ์ ปรับภาพ/หมุนทิศอื่นเฉพาะเมื่อจำเป็น เตรียมโมเดลระหว่างเปิดกล้องโดยไม่ส่งภาพ และตรวจกรอบรูปทีละทิศจนพบใบหน้าตั้งตรง ไม่สแกนซ้ำทั้งรอบอัตโนมัติ; หากไม่พบชื่อยังอ่านภาพเดิมอีกครั้งได้

## v1.6.0 — Department notifications and checkout QR
- Apply `backend/visitor_v160.sql` after the base schema; deploy the matching `visitor-api.ts` (compatible with the old schema). Existing capped invitations retain their cap; new invitation links accept unlimited new members until expiry (1–30 days). Only owners promote administrators; member/guard links cannot grant admin privileges.
- Owner/admin manages departments and named contacts, optionally linking contacts to active Google members. Recipients can select multiple departments under Notifications. Department-only visits and contacts without accounts notify active followers; direct members receive notifications even without a department follow. Duplicate direct/follower recipients are combined. Department subscriptions affect new visits, and unfollowing removes department-only access. The first eligible acknowledgement marks the visit received; staff retain their existing full organization access.
- Web Push/LINE fallback is per recipient; lock screens retain generic messages. Combined status can indicate partial delivery.
- New printed checkout QR opens the VISITOR URL; after authorized staff login, checkout occurs automatically for the precise organization and pass. Prior numeric QR codes and manual pass entry remain supported. Unauthorized members cannot check out visitors.
- Rollback-only database regression: `backend/test_departments.sql`.
- Apply `backend/visitor_v160_operators.sql` after department migration. The database captures the Google-authenticated membership ID and display-name snapshot for issuance and checkout; repeated scans never overwrite the first checkout actor. Staff history shows both operators; historical checkout operators were not recorded and are explicitly shown as unavailable. `backend/test_operators.sql` verifies this.

## v1.6.1 — Checkout UX & Audit
- Apply `backend/visitor_v161_checkout.sql` after the v1.6.0 operator migration. The authorized checkout RPC returns the exact pass receipt independent of the 200-item dashboard limit. First checkout, already checked out and not found are distinct. Duplicate scans retain original times and actor snapshots; prior unknown actors remain unknown. No schema or grants changes.
- QR URLs, manual inputs, keyboard scanners and history checkout use the same receipt UI. The in-app scanner uses the rear camera and the pinned local jsQR 1.4.0 decoder (Apache-2.0, license in `assets/qr`), without uploading or retaining camera frames. The vendor is the unmodified npm 1.4.0 dist bundle (tarball SHA-1 8efb8d0a7cc6863cb6d95116b9069123ce9eb2d1). Valid QR is submitted once, camera stops, and receipt shows exact check-in/out times, duration and operators. If connection fails the operator can safely scan again.
- Rollback-only receipt regression: `backend/test_checkout_receipt.sql`.

## v1.6.2 — Camera selection and automatic shutter
- Staff menu → ตั้งค่ากล้อง: enumerate cameras after browser permission, choose separate card and checkout-QR devices, choose manual or auto card shutter (manual by default). Camera device IDs and mode are stored locally on this browser/device only. Live preview camera choice and shutter mode persist immediately. If a saved camera is disconnected/unavailable, the app tries the default rear-facing camera without discarding the preference.
- Auto capture checks the card's four visible edges within the orientation-specific guide, image contrast/printed detail, and at least 650 ms of stable frames. It then captures one frame and uses the existing local OCR/portrait workflow. Manual shutter remains available for unusual, low-contrast or reflective cards. Preview frames and camera IDs are never uploaded; camera tracks/timers end when switching, capturing, cancelling or leaving.
- Tests: `tests/camera-capture.test.mjs` (pure logic and fixtures), `tests/camera-browser.cjs` (synthetic browser streams), and the QR camera regression.

## v1.6.3 — Verified camera switching and last-used preferences
- Separate card / QR cameras and capture mode persist locally; automatic mode tries the last successfully opened camera first. Choosing automatic explicitly resets the remembered camera once.
- Camera settings show a live test preview immediately when a camera changes. The card, QR and test views show the camera actually opened by the browser. Exact camera selection is checked against the active track's device ID (or a unique label when available). A failed or mismatched explicit selection does not silently switch to another camera. Browsers that do not disclose identity are labeled accordingly.
- Camera requests are serialized; previous tracks are stopped before the next request, stale requests are discarded, and busy/mismatched exact requests retry once. Automatic mode alone can fall back if the remembered camera is unavailable.

## v1.7.0 — Service flow settings
- ตั้งค่า → ตั้งค่าการให้บริการ (owner/admin): พิมพ์ใบผ่านอัตโนมัติ / ไม่พิมพ์ และ เลือกผู้เข้าพบ / ไม่ต้องเลือก เก็บเป็นค่าของหน่วยงาน ค่าเริ่มต้นเหมือนรุ่นเดิม
- รายการจากการสแกนบันทึกอัตโนมัติเมื่อข้อมูลครบ ชื่อเดียวกัน ปลายทางเดียวกัน ที่ยังไม่บันทึกออก ภายใน 2 นาที จะไม่ถูกบันทึกซ้ำ กรอกเองยังต้องกดปุ่ม
- Apply `backend/visitor_v170_service_flow.sql` ก่อนเผยแพร่หน้าเว็บ

## v1.7.1
- ตั้งค่าการให้บริการ แยกเป็นเมนูของตัวเอง ใช้สวิตช์เปิด/ปิด และหน้าหลักแสดงขั้นตอนตามการตั้งค่า ไม่ต้องรัน SQL เพิ่ม

## v1.8.0 — Card reader Bridge (Windows / macOS / Linux)
- `bridge/` = X-Stage VISITOR Bridge, evolved from the previous local card agent (same port 8765, same chip read). Package: `downloads/X-Stage-VISITOR-Bridge.zip`.
- Apply `backend/visitor_v180_bridge.sql` first. A device token is limited to reading service settings and registering a chip card as the staff member who paired it; logout, organization switch or unpair revokes it; it expires after 30 days.
- Tests: `tests/card-bridge.test.mjs`, `bridge/test_core.py`, `backend/test_bridge.sql` (rollback-only, run by an operator).
- **Not tested on Windows, macOS, a Linux desktop or with a physical reader/printer.** Android and iOS browsers cannot reach a card reader; that needs a native app, which does not exist yet. Safari is not supported.
- การตั้งค่ากล้อง (บัตร, วิธีถ่าย, QR) อยู่ในเมนู ตั้งค่า ที่เดียว หน้าถ่ายบัตรและสแกน QR ไม่มีช่องเลือกกล้องแล้ว เจ้าหน้าที่ทุกคนเข้าเมนูตั้งค่าได้ ส่วนข้อมูลหน่วยงานเห็นเฉพาะผู้ดูแล

## v1.8.1 — Auto capture on webcams

- ถ่ายอัตโนมัติได้แม้ตรวจขอบบัตรได้ไม่ครบ 4 ด้าน (อย่างน้อย 2 ด้านและตัวอักษรชัด) โดยถือนิ่งประมาณ 1.5 วินาที ทดสอบด้วยภาพสังเคราะห์ ยังไม่ได้ทดสอบกับกล้องจริง

## v1.8.2 — Shaky hand

- ถ้าเห็นบัตรต่อเนื่องแต่มือไม่นิ่ง ระบบถ่ายเองภายในประมาณ 2–4 วินาที โดยเลือกเฟรมที่ค่อนข้างชัด

## v1.8.3

- ปุ่ม “ดูใบผ่าน” ในประวัติ เปิดดูบนหน้าจอได้โดยไม่ต้องพิมพ์ (เฉพาะรายการล่าสุด 200 รายการที่โหลดมา ไม่มีรูปใบหน้าเพราะไม่ได้เก็บ)
- OCR ตัดป้าย “และชื่อสกุล” ที่ติดมากับชื่อ

## v1.9.0 — Google Drive (ปิดไว้จนกว่า admin จะเชื่อม)

- ตั้งค่า: เปิด/ปิด OCR, เก็บรูปหน้า, รูปบัตร (ไม่เก็บ/ถมดำ), ข้อความ OCR (ชื่อในระบบ/ข้อความตัดตัวเลขและศาสนา), ลบหลัง 30/90/365 วัน
- ต้องตั้ง Supabase secrets XSTAGE_WEB_OAUTH_CLIENT_ID และ XSTAGE_WEB_OAUTH_CLIENT_SECRET (ดู v1.9.2) และเพิ่ม redirect URI https://xnpzkhjodokvcgzovlxx.supabase.co/functions/v1/visitor-drive
- ไฟล์หมดอายุถูกลบตอนมีการอัปโหลดครั้งถัดไป
- ยังไม่ได้ทดสอบกับ Google จริง และการถมดำยังไม่ได้ทดสอบกับบัตรจริง

## v1.9.1 — อัปเดตรุ่นเอง

- ตรวจรุ่นใหม่ทุกครั้งที่เปิดหรือกลับมาที่แอป ไฟล์แอปโหลดจากเครือข่ายก่อน (ออฟไลน์จึงใช้แคช) และรีโหลดเองเมื่อไม่มีข้อมูลค้าง
- แก้เลขรุ่นที่แสดง: v1.9.0 ยังแสดงเป็น v1.8.3

## v1.9.2

- ปุ่ม “เชื่อม Google Drive” แสดงเสมอสำหรับผู้ดูแล สร้างโฟลเดอร์ X-Stage VISITOR ให้อัตโนมัติและใช้โฟลเดอร์เดิมเมื่อเชื่อมซ้ำ
- visitor-drive ใช้ XSTAGE_WEB_OAUTH_CLIENT_ID/SECRET ชุดเดียวกับเว็บ X-Stage (ตามที่เจ้าของเลือก) เว้นแต่ตั้ง VISITOR_GDRIVE_* แยก

## v1.9.3

- เพิ่มฝ่ายได้ครั้งละหลายฝ่าย คั่นด้วย , (ข้ามชื่อซ้ำ)

## v1.9.4

- ลบฝ่ายได้ (เจ้าของ/ผู้ดูแล) ผู้รับพบในฝ่ายถูกลบด้วย ประวัติเดิมยังมีชื่อฝ่าย · SQL: backend/visitor_v194_department_delete.sql

## v1.9.5

- หน้าบัญชีมี "ฝ่ายของฉัน": สมาชิกเลือกฝ่ายที่จะเป็นผู้รับพบ เจ้าของ/ผู้ดูแลพิมพ์เพิ่มฝ่ายใหม่ได้ · SQL: backend/visitor_v195_my_departments.sql

## v1.9.6

- ข้อความบนหน้าจอตรงกับการตั้งค่า Google Drive และ OCR จริง ข้อความ OCR ที่เก็บตัดบรรทัดที่อยู่เหมือนรูปถมดำ (ต้อง deploy `visitor-drive` ใหม่) และแสดงสาเหตุข้อผิดพลาดชัดขึ้น

## v1.9.7

- รายการจากการสแกน (กล้อง OCR และบัตรชิป) ของคนที่ยังไม่บันทึกออกจะไม่ถูกบันทึกซ้ำภายใน 24 ชั่วโมง ตรงกับ Bridge (แทนกติกา 2 นาทีของ v1.7.0) กรอกเองยังบันทึกได้ · SQL: backend/visitor_v197_duplicate_window.sql · ทดสอบ: backend/test_duplicate_window.sql

## v1.9.8

- ใช้ชื่อหน้า ปุ่ม และสถานะเดียวกันทุกหน้า · คำค้นในหน้าประวัติไม่หายเมื่อรีเฟรชอัตโนมัติ · สร้างไฟล์ Bridge ZIP ใหม่

## v1.9.9

- หน้าตั้งค่าจัดเป็นหมวดหมู่ · เลือกไม่บันทึกชื่อ ไม่อ่านชื่อด้วย OCR ไม่ครอบรูปใบหน้า หรือโหมดเก็บรูปบัตรอย่างเดียว (ยังใช้ OCR บนเครื่องเพื่อถมดำเลข 13 หลัก) · เครื่องพิมพ์ที่ต่อกับ Bridge ยังพิมพ์ชื่อจากชิปลงกระดาษ · SQL: backend/visitor_v199_record_options.sql · ทดสอบ: backend/test_record_options.sql

## v2.0.0

- รวมการตั้งค่าเป็นหน้าเดียว (การลงทะเบียน · รูปและการเก็บข้อมูล · หน่วยงานและการแจ้งเตือน · LINE OA · เครื่องนี้) · ปุ่มบันทึกเดียว · เลือกรูปแบบ ปกติ / เก็บรูปบัตรอย่างเดียว / กำหนดเอง · ไม่ต้องรัน SQL

## v2.0.1

- หาเลข 13 หลักไม่พบ ให้อัปโหลดรูปบัตรได้ รวมถึงภาพที่อ่านไม่ออก (ยังถมดำตัวเลข ศาสนา ที่อยู่ ที่อ่านพบ) · ไม่อัปโหลดเฉพาะเมื่ออ่านเจอว่าเป็นบัตรประชาชน/ใบขับขี่แต่หาเลขไม่พบ · ข้อควรระวัง: บัตรประชาชนที่ภาพอ่านไม่ออกเลยอาจขึ้น Drive โดยไม่ถูกถมดำ

## v2.1.0

- หน้าประวัติ: เจ้าของและผู้ดูแลกด "ดูรูปบัตร" เพื่อเปิดรูปที่เก็บใน Google Drive · ต้อง deploy `visitor-drive` · ไม่ต้องรัน SQL

## v2.2.0

- มีเสียงเมื่อบันทึกสำเร็จทุกช่องทาง (เดิมเฉพาะเครื่องอ่านบัตร) และเสียงเตือนเมื่อไม่สำเร็จ · ปิดได้ที่ ตั้งค่า > เครื่องนี้ · ไม่ต้องรัน SQL หรือ deploy ฟังก์ชัน

## v2.3.0

- เมื่อเปิด OCR เลือกได้ว่าจะบันทึกชื่อ หรือบันทึกข้อความทั้งหมด
- พิมพ์ทันทีโดยไม่มีหน้าต่างยืนยันบน Windows: `downloads/VISITOR-print-now.bat` (Chrome/Edge `--kiosk-printing`, โปรไฟล์แยก ต้องเข้าสู่ระบบและจับคู่ Bridge ใหม่ครั้งแรก)
- ไม่ต้องรัน SQL หรือ deploy ฟังก์ชัน

## v2.4.0

- บันทึกแล้วกลับไปที่วิธีเดิมสำหรับคนถัดไป: กล้องเปิดรอ (โหมดถ่ายอัตโนมัติรอให้นำบัตรเดิมออกก่อน) · กรอกเองได้ฟอร์มใหม่ · บัตรประชาชนรอบัตรใบถัดไป · กดยกเลิกเพื่อกลับหน้าหลัก

## v2.4.1

- ขยายภาพกล้องถ่ายบัตรให้กรอบบัตรเต็มพื้นที่ และเอาข้อความใต้ปุ่มถ่ายออก

## v2.4.2

- มีเสียงชัตเตอร์เมื่อถ่ายบัตร ทั้งกดเองและอัตโนมัติ (ปิดได้ด้วยตัวเลือกเสียงเดิม)
- ซ่อนบรรทัดชื่อกล้องที่กำลังใช้ และเอาข้อความให้วางบัตรในกรอบออก

## v2.4.3

- เปลี่ยนชื่อเมนู ถ่ายรูปบัตรอื่น เป็น ถ่ายรูปบัตร

## v2.5.0

- ถ่ายแล้วบันทึกในหน้ากล้องเดียว เมื่อไม่ต้องเลือกผู้รับพบและได้ข้อมูลครบ (ถ้าอ่านชื่อไม่ได้หรือต้องเลือกผู้รับพบ จะเปิดฟอร์มเหมือนเดิม)
- แฟลชและเสียงชัตเตอร์ตอนถ่าย เปลี่ยนไอคอนปุ่มไฟเป็นไฟฉาย

## v2.5.1

- อัปโหลดรูปบัตรทุกกรณี (แทนกติกาเดิมใน v2.0.1) · บัตรประชาชนที่อ่านแถวเลขไม่พบ หรือกรณีตัวอ่านข้อความใช้ไม่ได้ จะถมดำแถบตำแหน่งเลขโดยประมาณ
- ข้อควรระวัง: ตำแหน่งโดยประมาณอาจคลาดได้ และบัตรที่อ่านข้อความไม่ออกเลย หรือใบขับขี่ อาจมีเลข 13 หลักติดไปใน Google Drive

## v2.5.2

- แก้แถบถมดำวางผิดที่เมื่อต้องหมุนภาพบัตร (ถ่ายด้วยมือถือแนวตั้ง) ทำให้เลขประจำตัวยังอ่านได้
- รูปบัตรที่อัปโหลดก่อนรุ่นนี้ควรตรวจและลบรูปที่ยังเห็นเลข
- จับเลข 13 หลัก (เลขไทย/อารบิก มีหรือไม่มีวรรค จุด ขีด) รวมคำที่แยกกันในแถวเดียว และเพิ่มรอบอ่านเฉพาะตัวเลข ใช้เพื่อถมดำเท่านั้น ไม่เก็บตัวเลข

## v2.5.3

- แก้เสียงชัตเตอร์หาย: เล่นเสียงผ่านตัวเล่นเสียงของเบราว์เซอร์ และปลดล็อกเสียงเมื่อแตะจบ (iPhone)

## v2.5.4

- จับภาพอัตโนมัติเร็วขึ้น (ถือนิ่ง 0.15 วินาทีจากเดิม 0.65) และขึ้นผลบันทึกทันทีโดยไม่รอโหลดรายการ

## v2.5.5

- ถมดำเฉพาะช่วงตัวเลข ไม่พาดเต็มความกว้างบัตร (ยอมให้ถมไม่ครบได้ตามที่เจ้าของระบบเลือก)

## v2.5.6

- อ่านชื่อ: เพิ่มรอบตัดตราประทับสีแดงและอ่านเฉพาะฝั่งข้อความ รองรับคำ ชื่อ ที่อ่านเพี้ยน
- ไม่หยิบบรรทัดตำแหน่ง หรือชื่อผู้ลงนาม มาเป็นชื่อผู้มาติดต่อ
- ข้อควรระวัง: สระหรือวรรณยุกต์อาจหล่นได้ ควรตรวจชื่อในประวัติ

## v2.5.7

- เลือก บันทึกชื่อและข้อความทั้งหมด: ฟอร์มลงทะเบียนมีช่อง ข้อความบนบัตร ให้ตรวจ แก้ หรือพิมพ์เองก่อนบันทึก

## v2.5.8

- ช่องรูปในฟอร์มเป็นไอคอนกล้อง เลือกถ่ายบัตร หรือถ่ายบุคคลที่เข้าพบได้

## v2.5.9

- หน้า หน่วยงานของฉัน: บัญชีเดียวดูแลหลายหน่วยงาน เห็นสิทธิ์และยอดวันนี้ของแต่ละหน่วย แตะชื่อหน่วยงานบนหัวจอเพื่อเปิด

## v2.6.0

- เสียบบัตรประชาชน: เก็บรูปจากชิป (ลง Drive เมื่อเชื่อมแล้ว) ชื่อ สกุล และที่อยู่ แม้หน่วยงานปิดการบันทึกชื่อจากวิธีอื่น ที่อยู่เห็นได้เฉพาะเจ้าหน้าที่
- ต้องดาวน์โหลด Bridge ใหม่จึงจะอ่านที่อยู่ได้
- ฐานข้อมูล: backend/visitor_v260_smartcard_address.sql
