# X-Stage EduSpace

**ระบบสารสนเทศเพื่อการบริหารสถานศึกษา**

X-Stage EduSpace เป็นแพลตฟอร์มเดียวสำหรับหลายสถานศึกษาในสังกัด อปท. ออกแบบตามแนวคิด **Single Data Entry + Single Source of Truth + Role & Scope Based Access**

## โครงสร้างที่ใช้จริง

- Frontend: `webbase-x/xstage/eduspace/`
- GitHub Pages: `https://webbase-x.github.io/xstage/eduspace/`
- Supabase: Project `ISSQL`
- Database objects ของระบบนี้: ใช้คำนำหน้า `lao_` ทั้งหมด
- Authentication: ใช้ Supabase Auth ของ ISSQL แต่สิทธิ์ X-Stage EduSpace แยกด้วย `lao_memberships`
- ไฟล์จริง: Google Drive ของแต่ละสถานศึกษา
- Metadata ไฟล์และสิทธิ์: Supabase
- ความปลอดภัย: RLS + Role/Scope + Audit log

## Phase 1 ที่ทำแล้ว

1. Application shell แบบ responsive
2. หน้าเข้าสู่ระบบและสมัครบัญชี
3. โปรไฟล์ X-Stage EduSpace แยกจากระบบเดิม
4. Membership request: สมัคร → ขอเข้าร่วมโรงเรียน → รออนุมัติ
5. Role และขอบเขต อปท./โรงเรียน
6. Platform admin bootstrap model
7. โครงสร้าง อปท. / สถานศึกษา
8. ปีการศึกษา / ภาคเรียน
9. Google Drive connection metadata
10. File metadata และ Public/Internal/Private visibility
11. Audit log foundation
12. RLS สำหรับตาราง X-Stage EduSpace

## ตารางหลัก

`lao_organizations`, `lao_schools`, `lao_academic_years`, `lao_terms`, `lao_profiles`, `lao_memberships`, `lao_roles`, `lao_membership_roles`, `lao_platform_admins`, `lao_drive_connections`, `lao_files`, `lao_audit_logs`

## Google Drive

หลักการคือ **หนึ่งโรงเรียน = หนึ่ง Google Drive connection** ไฟล์จริงไม่เก็บใน GitHub และไม่เก็บซ้ำใน Supabase โดย Supabase เก็บเพียง File ID, metadata, relation และ visibility

OAuth/Upload/Preview ของ Google Drive จะทำในขั้นถัดไปผ่าน backend/Edge Function เพื่อไม่เปิดเผย token หรือ secret ใน browser

## ลำดับพัฒนาต่อ

1. ตั้งค่า อปท. และสถานศึกษาแรก
2. สร้าง Platform Admin คนแรก
3. Personnel
4. Students / Guardians
5. Academic structure
6. Attendance / Assessment
7. ปพ. และรายงานผล
8. School Website
9. Forms / Assignments / Surveys / Tests
10. Student Care
11. QA / SAR
12. Dashboards
13. Smart Search / AI

> ห้าม commit service-role key, Google OAuth client secret, refresh token หรือ credential ลับลง GitHub


## LEC Source of Truth

ข้อมูลทางราชการของสถานศึกษาและนักเรียนใช้ไฟล์ที่ดาวน์โหลดจากระบบ LEC เป็นแหล่งต้นทาง:
- School Admin เป็นผู้ทำรายการนำเข้า XLS/XLSX หลังได้รับอนุมัติ
- ไม่ยึด worksheet แรกหรือชื่อ worksheet: ระบบตรวจทุกชีตและเลือกชีตที่มีคอลัมน์ **จังหวัด / อำเภอ / อปท. / สถานศึกษา / เลขประจำตัวนักเรียน / ชื่อ / นามสกุล** ครบ
- ไม่มีหน้าจอแก้ไขข้อมูลนักเรียนจาก LEC ด้วยมือ
- ไฟล์รอบใหม่ทำหน้าที่ sync ข้อมูลปัจจุบัน แต่ไม่ลบประวัติเดิม
- นักเรียนที่ไม่พบในไฟล์รอบล่าสุดถูกทำเครื่องหมาย `not_in_latest_lec` และไม่ถือว่า “ย้ายออก”
- การย้ายออก/จบ/จำหน่ายจะเป็น workflow งานทะเบียนและเอกสาร ปพ. แยกต่างหาก
- ชีตอื่นที่ไม่ตรงโครงสร้าง เช่น `stuent`, ชีตย่อย หรือ ปพ.8 จะถูกข้ามโดยอัตโนมัติ
- เก็บชื่อชีตที่เลือก, import batch, raw row, canonical row, SHA-256 และ audit trail เพื่อย้อนตรวจสอบแหล่งที่มา


### School data confirmation on recurring LEC imports
The same LEC file is also used to sync official school details. On first import, the tenant is bound to the school identity found in LEC. On later imports:
- exact school match → import can continue;
- same school but official details changed → School Admin must explicitly accept the new LEC values before importing;
- school identity from the selected LEC sheet (province, district, LGO, school, and school code when available) is compared before import;
- choosing to keep the existing school data cancels that import round rather than mixing old school metadata with new student data.


## Admin-managed user accounts

Public self-registration is not part of X-Stage EduSpace. Accounts are initiated by administrators:
- Platform Admin invites only the first School Admin of a school.
- After that, the School Admin invites users and additional School Admins for that school.
- The recipient receives an authentication email, opens the secure link, completes their profile, and sets their own password.
- X-Stage EduSpace does not email plaintext temporary passwords.
- An Auth account from another app in the shared Supabase project does not grant X-Stage EduSpace access unless it has a LAO invitation/membership or Platform Admin status.


### Automatic LEC period import
The LEC import page has no manual academic-year or term fields. The importer reads school identity, academic year, term, classroom and student data from the selected authoritative LEC worksheet. If academic year or term is missing or inconsistent, the import is blocked rather than asking the user to type a replacement value.


### No manual LGO/school bootstrap
Platform Admin no longer types official LGO or school master data. The first School Admin is invited by email without a school record. After the recipient confirms the account and profile, the first LEC import creates or reuses the LGO and creates/binds the school from LEC source values. Direct authenticated INSERT/UPDATE/DELETE on `lao_organizations` and `lao_schools` is revoked.


### School setup gate after LEC
After the first LEC import, School Admin must finish school readiness before inviting any users:
1. LEC source is imported and the school has a stable `school_id`.
2. School operational settings are confirmed.
3. Google Drive is connected and a root folder named `/X-Stage EduSpace/` is provisioned.
4. Only then does the School Admin user-invitation workflow unlock.

The folder root defaults to `X-Stage EduSpace` and can be renamed by the School Admin. Subfolders are intentionally provisioned later by each module as those modules are enabled, rather than creating an unused folder tree upfront.


> Google Drive OAuth is implemented through the `lao-drive-oauth` Edge Function. It requests the narrow `drive.file` scope, provisions `/X-Stage EduSpace/` after consent, stores only encrypted refresh-token material server-side, and records connection metadata in ISSQL. The Edge Function requires `GOOGLE_DRIVE_CLIENT_ID` and `GOOGLE_DRIVE_CLIENT_SECRET`; its Google authorized redirect URI is `https://xnpzkhjodokvcgzovlxx.supabase.co/functions/v1/lao-drive-oauth`.


### Platform Admin School Admin invitation links
Platform Admin can create copyable School Admin application links and turn each link on or off. The link does not grant access. Applicants must provide identity/contact details and upload a PDF/JPG/PNG verification document (maximum 10 MB). Platform Admin reviews the private document before approval; only approval triggers the actual X-Stage EduSpace Auth invitation.

Verification files are temporarily stored in the private `lao-ems-admin-verification` bucket because the applicant's school Google Drive does not exist yet. Normal school files continue to use the per-school Google Drive architecture after school onboarding.

A Platform Admin who also manages a school can start their own School Admin context directly from LEC through `lao_platform_begin_school_onboarding()`.


### LEC workbook format
The workbook currently used during development contains **older-year data**, but the LEC workbook format remains the same as the current system format: `Sheet1` uses row 1 for the report title, rows 2–3 for main/subheaders with merged groups, and student data starts on row 4. The importer therefore treats this structure as the normal LEC format while retaining content-based fallback detection for resilience.

### Versioning
X-Stage EduSpace uses Semantic Versioning (`MAJOR.MINOR.PATCH`) with `eduspace/VERSION` as the release version source.

- `PATCH` (`0.1.0 → 0.1.1`): bug fixes, UI/text adjustments, small compatible changes.
- `MINOR` (`0.1.x → 0.2.0`): new module, new workflow, new user-facing capability, or compatible schema expansion.
- `MAJOR` (`1.x → 2.0.0`): incompatible production changes after the system reaches `1.0.0`.
- During `0.x`, the project is still in active development. Every merged X-Stage EduSpace change must still increase at least the patch number.

The current version is shown on the sign-in screen, sidebar and top bar. The running app also fetches `VERSION` with `no-store`; if the browser is still running an older cached build, it displays a new-version reload notice.


### Pull to refresh
On touch devices, pulling down from the top of a X-Stage EduSpace page reloads the current route. The refresh removes only X-Stage EduSpace-named Cache Storage entries, requests the current document again with a cache-busting query, and preserves authentication/session data. It does not clear other apps on the same GitHub Pages origin.


### LEC import progress
LEC import now shows a blocking progress dialog with a clear warning not to leave, close, refresh, sign out, or change routes while the RPC is running. Browser unload is guarded during the operation. Because the import currently executes as one database RPC rather than a server-side queued job, percentages from 20–88% are explicitly approximate; 96% is shown only after the database responds and 100% only after the result is loaded successfully.


### Student directory from LEC

After a successful LEC import, authorized school staff can open **นักเรียน** to search the school roster by name, student number, or citizen ID (server-side search only). The roster can be filtered by academic year, term, grade, classroom, and LEC presence status. Citizen IDs are never returned in the list and are masked in the detail view. The page reads the existing `lao_students`, `lao_student_school_records`, and `lao_student_term_enrollments` source-of-truth tables rather than copying student data into a second store.


### PWA install and Google sign-in

X-Stage EduSpace is installable as a Progressive Web App from the signed-in overview page. The install card is hidden when the app is running in standalone mode or the browser reports the related web app as installed.

Google sign-in uses the existing Supabase Google provider. After OAuth succeeds, X-Stage EduSpace calls `lao_email_is_authorized()` before loading any application data. The signed-in email must match an existing X-Stage EduSpace platform admin, membership, or pending invitation in ISSQL; otherwise the session is signed out and access is denied.
