import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  Bell,
  Camera,
  Printer,
  ScanLine,
  LogOut,
  IdCard,
  PenLine,
  ShieldCheck,
  Share,
  PlusSquare,
} from "lucide-react";
import "./style.css";

const env = import.meta.env;
const configured = !!(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_KEY);
const params = new URLSearchParams(location.hash.slice(1));
const recovering =
  params.get("type") === "recovery" ||
  params.has("error") ||
  new URLSearchParams(location.search).has("error");
const db = createClient(
  env.VITE_SUPABASE_URL || "https://example.invalid",
  env.VITE_SUPABASE_KEY || "unset",
  {
    auth: {
      persistSession: !recovering,
      detectSessionInUrl: recovering,
      storageKey: recovering ? "wcs-recovery" : "wcs-auth-v1",
      storage: sessionStorage,
    },
  },
);
const school = "โรงเรียนวรนารีเฉลิม จังหวัดสงขลา";
const subtitle =
  "ในพระอุปถัมภ์สมเด็จพระเจ้าพี่นางเธอ เจ้าฟ้ากัลยาณิวัฒนา กรมหลวงนราธิวาสราชนครินทร์";
const credit =
  "พัฒนาโดย นายนนทพัทธ์ อินควรชุม นักศึกษาฝึกประสบการณ์วิชาชีพ สหกิจศึกษา มหาวิทยาลัยราชภัฏสงขลา";
const logs = "wcs_visitor_logs";
type Row = Record<string, any>;
const day = (d: any = Date.now()) =>
  new Date(d).toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });
const time = (d: string) =>
  new Date(d).toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok",
    dateStyle: "short",
    timeStyle: "short",
  });
const ack: Row = {
  WAITING: "รอรับทราบ",
  ACKNOWLEDGED: "รับทราบแล้ว",
  ON_THE_WAY: "กำลังเดินไปรับ",
};
const image = (s: string) => "data:image/jpeg;base64," + s;
let install: any;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  install = e;
  window.dispatchEvent(new Event("caninstall"));
});
function check(r: any) {
  if (r.error) throw Error();
  return r.data;
}
async function call(body: Row, name = "notify-visitor") {
  return check(await db.functions.invoke(name, { body }));
}
async function agent(path: string, body?: Blob | string) {
  const r = await fetch("http://127.0.0.1:8765/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "X-WCS": "1",
      ...(typeof body === "string"
        ? { "Content-Type": "application/json" }
        : {}),
    },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(25000),
  });
  if (!r.ok) throw Error();
  return r.json();
}
async function print(v: Row, photo?: string) {
  if (!photo && v.photo_path) {
    const { url } = await call({ visit_id: v.visit_id, photo: true });
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw Error();
    photo = await new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result).split(",")[1]);
      fr.onerror = reject;
      r.blob().then((b) => fr.readAsDataURL(b), reject);
    });
  }
  await agent(
    "print-pass",
    JSON.stringify({
      pass_no: v.pass_no,
      qr_token: v.qr_token,
      full_name: v.full_name,
      time: time(v.check_in_at),
      contact_person: v.contact_person,
      photo,
    }),
  );
}
function Photo({ v }: { v: Row }) {
  const [url, set] = useState("");
  useEffect(() => {
    if (!v.photo_path) return;
    let alive = true;
    const get = () =>
      call({ visit_id: v.visit_id, photo: true })
        .then((r) => alive && set(r.url))
        .catch(() => set(""));
    get();
    const timer = setInterval(get, 540000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [v.visit_id, v.photo_path]);
  return url ? <img className="face" alt="ผู้มาติดต่อ" src={url} /> : null;
}
function Recovery({ back }: { back: () => void }) {
  const [stage, setStage] = useState(recovering ? "checking" : "request");
  const [busy, setBusy] = useState(false),
    [note, setNote] = useState(""),
    [email, setEmail] = useState("");
  useEffect(() => {
    if (!recovering) return;
    db.auth
      .getUser()
      .then(({ data, error }) => {
        if (error || !data.user?.email || params.get("type") !== "recovery") {
          setStage("expired");
          return;
        }
        setEmail(data.user.email);
        setStage("reset");
      })
      .catch(() => setStage("expired"))
      .finally(() => history.replaceState(null, "", env.BASE_URL));
  }, []);
  const reset = stage === "reset";
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    setNote("");
    setBusy(true);
    try {
      if (reset) {
        const password = String(form.get("password"));
        if (password !== form.get("repeat"))
          return setNote("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
        const { error } = await db.auth.updateUser({ password });
        if (error) {
          if (error.status === 401 || error.status === 403) setStage("expired");
          else setNote("เปลี่ยนรหัสผ่านไม่ได้ ลองใช้รหัสใหม่ที่รัดกุมขึ้น หรือขอลิงก์ใหม่");
          return;
        }
        setStage("done");
        await db.auth.signOut({ scope: "local" }).catch(() => {});
      } else {
        const { error } = await db.auth.resetPasswordForEmail(
          String(form.get("email")).trim(),
          { redirectTo: "https://webbase-x.github.io/xstage/wcs/" },
        );
        if (error && error.status === 429)
          return setNote("ขออีเมลบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่");
        if (error && error.status !== 400 && error.status !== 404) throw error;
        setStage("sent");
      }
    } catch {
      setNote("ติดต่อระบบไม่ได้ โปรดลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="login">
      <ShieldCheck size={42} />
      <h1>
        {
          {
            checking: "กำลังตรวจสอบลิงก์",
            expired: "ลิงก์ไม่ถูกต้องหรือหมดอายุ",
            request: "ลืมรหัสผ่าน",
            sent: "ตรวจสอบอีเมล",
            reset: "ตั้งรหัสผ่านใหม่",
            done: "เปลี่ยนรหัสผ่านแล้ว",
          }[stage]
        }
      </h1>
      {stage === "sent" && (
        <p>
          หากมีบัญชีนี้ในระบบ โปรดเปิดลิงก์ในอีเมลเพื่อตั้งรหัสผ่านใหม่ หากไม่พบให้ตรวจโฟลเดอร์สแปม
        </p>
      )}
      {stage === "done" && <p>กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่</p>}
      {(stage === "expired" || stage === "sent") && (
        <button
          onClick={() => {
            setNote("");
            setStage("request");
          }}
        >
          ขอลิงก์ใหม่
        </button>
      )}
      {(stage === "request" || reset) && (
        <form onSubmit={submit}>
          {reset ? (
            <>
              <p>{email}</p>
              <p>รหัสผ่านใหม่จะใช้กับทุกแอปที่ใช้บัญชี Supabase นี้ร่วมกัน</p>
              <label>
                รหัสผ่านใหม่ อย่างน้อย 8 ตัวอักษร
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </label>
              <label>
                ยืนยันรหัสผ่านใหม่
                <input
                  name="repeat"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </label>
            </>
          ) : (
            <label>
              อีเมลที่ใช้เข้าสู่ระบบ
              <input name="email" type="email" autoComplete="email" required />
            </label>
          )}
          <button disabled={busy || !configured}>
            {busy
              ? "กำลังดำเนินการ…"
              : reset
                ? "บันทึกรหัสผ่านใหม่"
                : "ส่งลิงก์ตั้งรหัสผ่านใหม่"}
          </button>
        </form>
      )}
      <p role="status">{note}</p>
      <button className="light" disabled={busy} onClick={back}>
        กลับไปเข้าสู่ระบบ
      </button>
    </section>
  );
}

function Choices({
  pick,
  busy,
  active,
}: {
  pick: (mode: string) => void;
  busy: boolean;
  active: boolean;
}) {
  return (
    <div className="welcome">
      <div className="eyebrow">W.C.S. • VISITOR</div>
      <h1>ลงทะเบียนผู้มาติดต่อ</h1>
      <p>เลือกวิธียืนยันตัวตนเพื่อรับใบผ่านเข้าโรงเรียน</p>
      <div className="choices">
        <button disabled={busy} onClick={() => pick("SMARTCARD")}>
          <IdCard />
          <strong>เสียบบัตรประชาชน</strong>
          <small>ใส่บัตรในเครื่องอ่านชิป</small>
        </button>
        <button disabled={busy} onClick={() => pick("OCR_OTHER")}>
          <Camera />
          <strong>ถ่ายรูปบัตรอื่น</strong>
          <small>ใช้บัตรที่มีชื่อและรูปใบหน้า</small>
        </button>
      </div>
      <div className="route">
        <b>1</b> อ่านบัตร <i /> <b>2</b> ตรวจข้อมูล <i /> <b>3</b> รับใบผ่าน
      </div>
      {!active && <small>เจ้าหน้าที่ลงชื่อเข้าใช้ครั้งเดียวเพื่อเปิดจุดบริการ</small>}
    </div>
  );
}
function App() {
  const [login, Login] = useState(false),
    [office, Office] = useState(false),
    [choice, Choice] = useState("");
  const desk = useRef(false);
  function enterOffice() {
    Choice("");
    Login(true);
  }
  function kiosk() {
    desk.current = false;
    Office(false);
    R([]);
    Choice("");
    Login(false);
  }

  const [forgot, F] = useState(recovering || location.search === "?forgot");

  const [p, P] = useState<Row>(),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    [live, L] = useState(false);
  const [rows, R] = useState<Row[]>([]),
    [teachers, T] = useState<Row[]>([]),
    [cfg, C] = useState<Row>();
  const seq = useRef(0),
    timer = useRef(0);
  function toast(m: string) {
    M(m);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => M(""), 7500);
  }
  async function run(fn: () => Promise<any>) {
    if (busy) return;
    B(true);
    try {
      await fn();
    } catch {
      toast("ดำเนินการไม่สำเร็จ โปรดตรวจข้อมูล สิทธิ์ หรือการเชื่อมต่อ");
    } finally {
      B(false);
    }
  }
  async function load() {
    const n = ++seq.current;
    const user = check(await db.auth.getSession()).session?.user;
    if (!user) {
      P(undefined);
      R([]);
      T([]);
      return;
    }
    const profile = check(
      await db.from("wcs_profiles").select("*").eq("id", user.id).single(),
    );
    if (!check(await db.rpc("wcs_role"))) throw Error();
    const list: Row[] = [];
    for (let i = 0; desk.current || profile.role === "teacher"; i += 500) {
      let q = db
        .from(logs)
        .select("*")
        .order("check_in_at", { ascending: false })
        .order("visit_id")
        .range(i, i + 499);
      if (profile.role !== "admin") q = q.is("check_out_at", null);
      if (profile.role === "teacher")
        q = q.gte("check_in_at", day() + "T00:00:00+07:00");
      const part = check(await q);
      list.push(...part);
      if (part.length < 500) break;
    }
    const settings = check(
      await db.from("wcs_app_settings").select("*").single(),
    );
    const ts = check(
      await db.from("wcs_teachers_public_list").select("*").order("full_name"),
    );
    if (n !== seq.current) return;

    C(settings);
    T(ts);
    R(list);
    P(profile);
  }
  useEffect(() => {
    if (configured && !forgot) run(load);
  }, []);
  useEffect(() => {
    if (!p) return;
    const refresh = () =>
      load().catch(() => {
        L(false);
        P(undefined);
        R([]);
        T([]);
        toast("กรุณาเข้าสู่ระบบใหม่");
      });
    const ch = db
      .channel("wcs")
      .on(
        "postgres_changes",
        { schema: "public", table: logs, event: "*" },
        refresh,
      )
      .subscribe((s) => {
        L(s === "SUBSCRIBED");
        if (s === "SUBSCRIBED") refresh();
      });
    const timer = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      db.removeChannel(ch);
    };
  }, [p?.id, office]);
  const props = { p, rows, teachers, cfg, load, run, toast, busy };
  return (
    <>
      <header>
        <div>
          <img src={import.meta.env.BASE_URL + "icon-192.png"} alt="ว.ฉ." />
          <div>
            <strong>{school}</strong>
            <small>{subtitle}</small>
          </div>
          {!forgot && !login && p?.role !== "teacher" && (
            <button
              className="light"
              disabled={busy}
              onClick={office ? kiosk : enterOffice}
            >
              {office ? "หน้าบริการ" : "สำหรับเจ้าหน้าที่"}
            </button>
          )}
          {p && !login && (
            <button
              className="light"
              disabled={busy}
              title="ออกจากระบบ"
              onClick={async () => {
                if (p.role === "teacher" && "serviceWorker" in navigator) {
                  const reg = await navigator.serviceWorker.getRegistration();
                  const local = await reg?.pushManager?.getSubscription();
                  if (local) {
                    await local.unsubscribe();
                    await db
                      .from("wcs_push_subscriptions")
                      .delete()
                      .eq("endpoint", local.endpoint);
                  }
                }
                await db.auth.signOut({ scope: "local" });
                location.replace(import.meta.env.BASE_URL);
              }}
            >
              <LogOut />
              {office || p.role === "teacher" ? p.display_name : "ออกจากระบบ"}
            </button>
          )}
        </div>
      </header>
      <main>
        {forgot ? (
          <Recovery back={() => location.replace(env.BASE_URL)} />
        ) : !login && !p ? (
          <Choices
            active={false}
            busy={busy}
            pick={(m) => {
              Choice(m);
              Login(true);
            }}
          />
        ) : login ? (
          <section className="login">
            <ShieldCheck size={42} />
            <h1>{choice ? "เปิดจุดบริการ" : "เข้าสู่ระบบเจ้าหน้าที่"}</h1>
            {choice && <p>ให้เจ้าหน้าที่ลงชื่อเข้าใช้ก่อนเริ่มบริการ ผู้มาติดต่อไม่ต้องมีบัญชี</p>}
            <p>ว.ฉ. • W.C.S. Visitor</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run(async () => {
                  check(
                    await db.auth.signInWithPassword({
                      email: String(f.get("email")),
                      password: String(f.get("password")),
                    }),
                  );
                  desk.current = !choice;
                  Office(!choice);
                  R([]);
                  P(undefined);
                  await load();
                  Login(false);
                });
              }}
            >
              <label>
                อีเมล
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  required
                />
              </label>
              <label>
                รหัสผ่าน
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  required
                />
              </label>
              <button disabled={!configured || busy}>เข้าสู่ระบบ</button>
            </form>
            <button className="light" disabled={busy} onClick={() => F(true)}>
              ลืมรหัสผ่าน?
            </button>
            <button disabled={busy} className="light" onClick={kiosk}>
              กลับหน้าบริการ
            </button>
            {!configured && <p>รอตั้งค่า Supabase</p>}
          </section>
        ) : p && !office && p.role !== "teacher" ? (
          <Guard key={p.id} {...props} service initial={choice} />
        ) : p ? (
          <>
            <div className="bar">
              <h1>
                {
                  {
                    guard: "ลงทะเบียนผู้มาติดต่อ",
                    teacher: "ผู้มาติดต่อของฉัน",
                    admin: "ภาพรวมการเข้าออก",
                  }[String(p.role)]
                }
              </h1>
              <span className={live ? "good" : ""}>
                ● {live ? "Realtime ออนไลน์" : "รอเชื่อมต่อ"}
              </span>
            </div>
            {p.role === "guard" ? (
              <Guard {...props} />
            ) : p.role === "teacher" ? (
              <Teacher {...props} />
            ) : (
              <Admin {...props} />
            )}
          </>
        ) : null}
      </main>
      <footer>{credit}</footer>
      {msg && (
        <aside role="status" onClick={() => M("")}>
          {msg}
        </aside>
      )}
    </>
  );
}
type Props = {
  p?: Row;
  rows: Row[];
  teachers: Row[];
  cfg?: Row;
  load: () => Promise<void>;
  run: (fn: () => Promise<any>) => Promise<void>;
  toast: (m: string) => void;
  busy: boolean;
};
function channels(t?: Row) {
  return (
    t && (
      <div className="bar">
        <span className={t.web_push_device_count ? "good" : ""}>
          Web Push {t.web_push_device_count} เครื่อง
        </span>
        <span className={t.has_line_linked ? "blue" : ""}>
          LINE {t.has_line_linked ? "เชื่อมแล้ว" : "ยังไม่ผูก"}
        </span>
      </div>
    )
  );
}
function Guard({
  p,
  rows,
  teachers,
  cfg,
  run,
  load,
  busy,
  toast,
  service = false,
  initial = "",
}: Props & { service?: boolean; initial?: string }) {
  const [mode, modeSet] = useState(initial),
    [d, D] = useState<Row>({}),
    [health, H] = useState<Row>({}),
    [camera, K] = useState(initial === "OCR_OTHER");
  const [progress, Show] = useState(""),
    [retry, Retry] = useState<Row>(),
    [status, Status] = useState(""),
    [cameraReady, Ready] = useState(false);
  const video = useRef<HTMLVideoElement>(null),
    latch = useRef(false),
    reading = useRef(false),
    saving = useRef(false),
    attempt = useRef(""),
    uploaded = useRef(false);
  const label = (x: Row) =>
    [x.full_name, x.department, x.room].filter(Boolean).join(" • ");
  const t = teachers.find((x) => label(x) === d.contact_person);
  const complete = !!(
    d.full_name?.trim() &&
    d.purpose?.trim() &&
    d.contact_person?.trim() &&
    (t || d.delivery) &&
    (mode === "WEBCAM_MANUAL" || d.photo) &&
    !camera
  );
  function reset() {
    D({});
    K(false);
    Ready(false);
    modeSet("");
    Show("");
    Status("");
    Retry(undefined);
    attempt.current = "";
    uploaded.current = false;
  }
  function pick(m: string) {
    reset();
    modeSet(m);
    K(m === "OCR_OTHER");
    if (m === "SMARTCARD" && latch.current)
      Status("นำบัตรเดิมออกก่อน แล้วเสียบบัตรใหม่");
  }
  useEffect(() => {
    const get = () =>
      agent("health")
        .then(H)
        .catch(() => H({}));
    get();
    const i = setInterval(get, 20000);
    return () => clearInterval(i);
  }, []);
  useEffect(() => {
    if ((!mode && !retry) || busy) return;
    let timeout: number;
    const renew = () => {
      clearTimeout(timeout);
      timeout = window.setTimeout(() => {
        reset();
        toast("ล้างข้อมูลแล้วเนื่องจากไม่มีการใช้งาน");
      }, 120000);
    };
    renew();
    window.addEventListener("pointerdown", renew);
    window.addEventListener("keydown", renew);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("pointerdown", renew);
      window.removeEventListener("keydown", renew);
    };
  }, [mode, busy, retry]);
  async function read() {
    if (reading.current || saving.current) return;
    reading.current = true;
    latch.current = true;
    modeSet("SMARTCARD");
    Status("กำลังอ่านบัตร กรุณาอย่าเพิ่งดึงบัตรออก");
    try {
      const result = await agent("read-idcard?address=" + cfg!.collect_address);
      D(result);
      Status("อ่านบัตรแล้ว กรุณานำบัตรออกและตรวจสอบชื่อ");
    } catch {
      Status("อ่านไม่สำเร็จ ตรวจเครื่องอ่านและเสียบบัตรใหม่ แล้วกดอ่านอีกครั้ง");
    } finally {
      reading.current = false;
    }
  }
  useEffect(() => {
    if (
      (!service && !mode) ||
      busy ||
      retry ||
      !health.card ||
      d.photo ||
      (mode && mode !== "SMARTCARD")
    )
      return;
    let active = true,
      timer: number;
    async function poll() {
      try {
        const { present } = await agent("card-present");
        if (!active) return;
        if (!present) latch.current = false;
        else if (!latch.current && !document.hidden) {
          void run(read);
          return;
        }
      } catch {
        if (active && mode)
          Status("กดอ่านบัตรด้านล่าง หรือติดตั้งโปรแกรมหน้าป้อมรุ่นที่รองรับการอ่านอัตโนมัติ");
        return;
      }
      if (active) timer = window.setTimeout(poll, 1100);
    }
    poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [service, busy, mode, d.photo, health.card, retry]);
  useEffect(() => {
    if (!camera) return;
    let stream: MediaStream | undefined,
      active = true;
    Ready(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      K(false);
      toast("อุปกรณ์นี้ไม่รองรับกล้อง");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { width: 1280, height: 720 } })
      .then((s) => {
        stream = s;
        if (active && video.current) video.current.srcObject = s;
        else s.getTracks().forEach((x) => x.stop());
      })
      .catch(() => {
        toast("เปิดกล้องไม่ได้");
        K(false);
      });
    return () => {
      active = false;
      stream?.getTracks().forEach((x) => x.stop());
    };
  }, [camera]);
  async function capture() {
    if (!cameraReady) return;
    const v = video.current!,
      c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) =>
      c.toBlob((b) => (b ? resolve(b) : reject()), "image/jpeg", 0.92),
    );
    c.width = c.height = 0;
    K(false);
    const r = await agent(
      "scan-other-card?ocr=" + (mode === "OCR_OTHER"),
      blob,
    );
    D({
      ...d,
      photo: r.photo,
      full_name: mode === "OCR_OTHER" ? r.full_name : d.full_name,
    });
  }
  function field(k: string, title: string, required = false) {
    return (
      <label>
        {title}
        <input
          required={required}
          maxLength={k === "purpose" ? 200 : 120}
          list={k === "contact_person" ? "staff" : undefined}
          value={d[k] || ""}
          onChange={(e) => D({ ...d, [k]: e.target.value })}
        />
      </label>
    );
  }
  async function save() {
    if (!complete || saving.current) return;
    if (!t && !d.delivery) return toast("เลือกครูจากรายชื่อ");
    if (mode !== "WEBCAM_MANUAL" && !d.photo)
      return toast("กรุณาอ่านบัตรหรือถ่ายภาพก่อน");
    if (
      Object.values({ ...d, photo: null })
        .join("")
        .replace(/[^0-9๐-๙]/g, "").length >= 13
    )
      return toast("ตรวจข้อมูล ห้ามกรอกเลขประจำตัว");
    saving.current = true;
    const visit_id = (attempt.current ||= crypto.randomUUID());
    const photo_path = d.photo ? p!.id + "/" + visit_id + ".jpg" : null;
    try {
      Show("กำลังบันทึกข้อมูล");
      if (photo_path && !uploaded.current) {
        const result = await db.storage
          .from("visitor-photos")
          .upload(photo_path, await (await fetch(image(d.photo))).blob(), {
            contentType: "image/jpeg",
          });
        if (result.error && String((result.error as any).statusCode) !== "409")
          throw Error();
        uploaded.current = true;
      }
      const result = await db
        .from(logs)
        .insert({
          visit_id,
          photo_path,
          entry_method: d.delivery ? "DELIVERY" : mode,
          full_name: d.full_name.trim(),
          address: cfg!.collect_address ? d.address : null,
          teacher_id: t?.id,
          contact_person: t?.full_name || d.contact_person,
          purpose: d.purpose.trim(),
          vehicle_plate: d.vehicle_plate,
        })
        .select()
        .single();
      const v =
        result.error?.code === "23505"
          ? check(
              await db.from(logs).select("*").eq("visit_id", visit_id).single(),
            )
          : check(result);
      D({});
      K(false);
      modeSet("");
      attempt.current = "";
      uploaded.current = false;
      Show("บันทึกแล้ว • กำลังแจ้งผู้รับพบและสั่งพิมพ์");
      const [notify, printed] = await Promise.allSettled([
        call({ visit_id }),
        print(v, d.photo),
      ]);
      const warn =
        notify.status === "rejected" ||
        ![
          notify.value?.web_push_status,
          notify.value?.line_notify_status,
        ].includes("SENT");
      if (printed.status === "rejected") {
        Retry(v);
        Show("บันทึกแล้ว • ยังยืนยันการพิมพ์ไม่ได้");
      } else {
        reset();
        toast(
          "ส่งคำสั่งพิมพ์ " +
            v.pass_no +
            " แล้ว กรุณารับใบผ่าน" +
            (warn ? " • โปรดแจ้งผู้รับพบโดยตรง" : ""),
        );
      }
      if (!service) await load().catch(() => toast("กรุณารีเฟรชรายการ"));
    } catch {
      Show("");
      toast("ยังยืนยันการบันทึกไม่ได้ ตรวจอินเทอร์เน็ตแล้วกดซ้ำได้โดยใช้เลขรายการเดิม");
    } finally {
      saving.current = false;
    }
  }
  const devices = (
    <div className="devices">
      {[
        ["card", "เครื่องอ่านบัตร"],
        ["camera", "กล้อง"],
        ["printer", "เครื่องพิมพ์"],
      ].map(([k, title]) => (
        <span key={k} className={health[k] ? "good" : ""}>
          ● {title} {health[k] ? "พร้อม" : "รอตรวจสอบ"}
        </span>
      ))}
    </div>
  );
  const serviceForm = retry ? (
    <section className="flow">
      <h2>{progress}</h2>
      <p>
        ใบผ่าน {retry.pass_no} • หากยังไม่ได้รับใบผ่าน ตรวจเครื่องพิมพ์และกระดาษก่อนกดพิมพ์ซ้ำ
      </p>
      <button
        disabled={busy}
        onClick={() =>
          run(async () => {
            try {
              await print(retry);
              reset();
              toast("สั่งพิมพ์แล้ว กรุณารับใบผ่าน");
            } catch {
              toast("ตรวจโปรแกรมหน้าป้อมและเครื่องพิมพ์");
            }
          })
        }
      >
        <Printer />
        พิมพ์ใบเดิมอีกครั้ง
      </button>
      <button disabled={busy} className="light" onClick={reset}>
        จบรายการและรับคนถัดไป
      </button>
    </section>
  ) : progress ? (
    <section className="flow" role="status">
      <h2>{progress}</h2>
    </section>
  ) : !mode ? (
    <>
      <Choices active busy={busy} pick={pick} />
      <div className="devices">
        <button
          className="light"
          onClick={() => pick("WEBCAM_MANUAL")}
          disabled={busy}
        >
          <PenLine />
          กรอกเอง / ส่งพัสดุ
        </button>
      </div>
      {devices}
    </>
  ) : (
    <section className="flow">
      <fieldset disabled={busy}>
        <div className="flowtop">
          <h2>
            {mode === "SMARTCARD"
              ? "เสียบบัตรประชาชน"
              : mode === "OCR_OTHER"
                ? "ถ่ายรูปบัตรอื่น"
                : "กรอกข้อมูลผู้มาติดต่อ"}
          </h2>
          <button className="light" onClick={reset}>
            ยกเลิก
          </button>
        </div>
        {mode === "SMARTCARD" ? (
          <>
            <p role="status">
              {status || "เสียบบัตรที่เครื่องอ่าน ระบบจะอ่านข้อมูลอัตโนมัติ"}
            </p>
            {!d.photo && (
              <button onClick={() => run(read)}>
                <IdCard />
                อ่านบัตรอีกครั้ง
              </button>
            )}
          </>
        ) : (
          <>
            {camera && (
              <video
                ref={video}
                autoPlay
                muted
                playsInline
                onLoadedData={() => Ready(true)}
              />
            )}
            {mode === "OCR_OTHER" ? (
              <small>
                ใช้บัตรอื่นที่มีรูปใบหน้าเท่านั้น วางบัตรให้ครบกรอบ ห้ามถ่ายบัตรประชาชน
              </small>
            ) : (
              <label>
                <input
                  type="checkbox"
                  checked={!!d.delivery}
                  onChange={(e) => D({ ...d, delivery: e.target.checked })}
                />{" "}
                ส่งพัสดุ
              </label>
            )}
            <button
              className="light"
              disabled={camera && !cameraReady}
              onClick={() =>
                camera
                  ? run(async () => {
                      try {
                        await capture();
                      } catch {
                        toast("อ่านภาพไม่ได้ ตรวจโปรแกรมหน้าป้อมและถ่ายใหม่ในที่สว่าง");
                        K(false);
                      }
                    })
                  : K(true)
              }
            >
              <Camera />
              {camera ? "ถ่ายภาพ" : d.photo ? "ถ่ายใหม่" : "เปิดกล้อง"}
            </button>
          </>
        )}
        {(d.photo || mode === "WEBCAM_MANUAL") && !camera && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(save);
            }}
            autoComplete="off"
          >
            {d.photo && (
              <img
                className="face"
                src={image(d.photo)}
                alt="รูปใบหน้าสำหรับตรวจสอบ"
              />
            )}
            {field("full_name", "ตรวจสอบชื่อ–สกุล", true)}
            {cfg!.collect_address && field("address", "ที่อยู่")}
            {field("purpose", "เรื่องที่ติดต่อ", true)}
            {field(
              "contact_person",
              d.delivery ? "ผู้รับพัสดุ" : "พิมพ์ชื่อแล้วเลือกครูผู้รับพบ",
              true,
            )}
            <datalist id="staff">
              {teachers.map((x) => (
                <option key={x.id} value={label(x)} />
              ))}
            </datalist>
            {channels(t)}
            {!d.delivery && !t && d.contact_person && (
              <small>กรุณาเลือกชื่อจากรายการ</small>
            )}
            {field("vehicle_plate", "ทะเบียนรถ (ถ้ามี)")}
            <button disabled={!complete}>
              <Printer />
              บันทึกและพิมพ์ใบผ่าน
            </button>
            <small>ระบบจะแจ้งผู้รับพบและสั่งพิมพ์อัตโนมัติ</small>
          </form>
        )}
      </fieldset>
    </section>
  );
  if (service) return serviceForm;
  return (
    <>
      <div className="columns">
        <div>{serviceForm}</div>
        <div>
          <section>
            <h2>
              <ScanLine />
              สแกน QR ออกจากโรงเรียน
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const input = e.currentTarget.elements.namedItem(
                  "token",
                ) as HTMLInputElement;
                const token = input.value.trim();
                input.value = "";
                run(async () => {
                  toast(
                    check(await db.rpc("wcs_checkout", { token }))
                      ? "บันทึกออกแล้ว"
                      : "ไม่พบใบผ่านที่ใช้งาน",
                  );
                  await load();
                });
              }}
            >
              <input
                name="token"
                placeholder="สแกนด้วยเครื่องอ่าน QR แล้วกด Enter"
                autoComplete="off"
                required
              />
              <button disabled={busy}>บันทึกออก</button>
            </form>
          </section>
          <h2>อยู่ในโรงเรียนขณะนี้ · {rows.length}</h2>
          {rows.map((v) => (
            <section key={v.visit_id}>
              <span
                className={v.teacher_ack_status === "WAITING" ? "" : "good"}
              >
                {ack[v.teacher_ack_status]}
              </span>
              <h3>{v.full_name}</h3>
              {v.pass_no} • {time(v.check_in_at)}
              <p>
                พบ {v.contact_person} · {v.purpose}
              </p>
              <small>
                Push {v.web_push_status} / LINE {v.line_notify_status}
              </small>
              <div className="bar">
                <button disabled={busy} onClick={() => run(() => print(v))}>
                  <Printer />
                  พิมพ์ซ้ำ
                </button>
                <button
                  disabled={busy}
                  className="light"
                  onClick={() =>
                    run(async () => {
                      const s = await call({ visit_id: v.visit_id });
                      toast(
                        "Push " +
                          s.web_push_status +
                          " • LINE " +
                          s.line_notify_status,
                      );
                      await load();
                    })
                  }
                >
                  <Bell />
                  แจ้งซ้ำ
                </button>
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
function Teacher({ p, rows, teachers, load, busy, run, toast }: Props) {
  const [ready, I] = useState(!!install),
    [sub, S] = useState<PushSubscription | null>(null);
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const needInstall = ios && !matchMedia("(display-mode: standalone)").matches;
  const visit = new URLSearchParams(location.search).get("visit");
  useEffect(() => {
    const show = () => I(true);
    window.addEventListener("caninstall", show);
    if ("serviceWorker" in navigator && "PushManager" in window)
      navigator.serviceWorker.ready.then(async (r) => {
        const s = await r.pushManager.getSubscription();
        if (
          s &&
          (
            await db
              .from("wcs_push_subscriptions")
              .select("id")
              .eq("endpoint", s.endpoint)
              .eq("is_active", true)
              .maybeSingle()
          ).data
        )
          S(s);
      });
    return () => window.removeEventListener("caninstall", show);
  }, []);
  async function toggle() {
    if (!("PushManager" in window) || !env.VITE_VAPID_PUBLIC_KEY)
      return toast("ตรวจการติดตั้ง PWA และ VAPID");
    if (!sub && (await Notification.requestPermission()) !== "granted")
      return toast("เปิดสิทธิ์แจ้งเตือนในการตั้งค่าอุปกรณ์");
    const mgr = (await navigator.serviceWorker.ready).pushManager;
    if (sub) {
      check(
        await db
          .from("wcs_push_subscriptions")
          .delete()
          .eq("endpoint", sub.endpoint),
      );
      await sub.unsubscribe();
      S(null);
    } else {
      await (await mgr.getSubscription())?.unsubscribe();
      const s = await mgr.subscribe({
        userVisibleOnly: true,
        applicationServerKey: env.VITE_VAPID_PUBLIC_KEY,
      });
      const k = s.toJSON().keys!;
      check(
        await db.from("wcs_push_subscriptions").insert({
          endpoint: s.endpoint,
          auth: k.auth,
          p256dh: k.p256dh,
          teacher_id: p!.teacher_id,
          user_id: p!.id,
          device_label: navigator.platform,
        }),
      );
      S(s);
    }
    await load();
  }
  return (
    <div className="mobile">
      <section>
        <h2>
          <Bell />
          การแจ้งเตือน
        </h2>
        {channels(teachers.find((t) => t.id === p!.teacher_id))}
        {needInstall ? (
          <p>
            <Share /> แตะปุ่มแชร์ → <PlusSquare /> เพิ่มไปยังหน้าจอโฮม →
            เปิดแอปจากหน้าจอโฮมเพื่อเปิดแจ้งเตือน
          </p>
        ) : (
          <>
            {ready && (
              <button
                onClick={async () => {
                  await install.prompt();
                  install = null;
                  I(false);
                }}
              >
                ติดตั้งแอปลงเครื่อง
              </button>
            )}
            <button
              role="switch"
              aria-checked={!!sub}
              disabled={busy}
              onClick={() => run(toggle)}
            >
              {sub ? "ปิด" : "เปิด"}รับแจ้งเตือน Web Push
            </button>
            {sub && (
              <button
                className="light"
                disabled={busy}
                onClick={() =>
                  run(async () =>
                    toast(
                      (await call({ test: sub.endpoint })).sent
                        ? "ส่งแล้ว"
                        : "ส่งไม่สำเร็จ",
                    ),
                  )
                }
              >
                ทดสอบส่งแจ้งเตือนเข้าเครื่องนี้
              </button>
            )}
          </>
        )}
        <small>
          ผูก LINE โดยส่ง LINK ตามด้วยเว้นวรรคและรหัสจากผู้ดูแล ไปยัง LINE OA ของโรงเรียน
        </small>
      </section>
      <h2>รอพบวันนี้ · {rows.length}</h2>
      {!rows.length && <section>ยังไม่มีผู้มาติดต่อ</section>}
      {[...rows]
        .sort(
          (a, b) => Number(b.visit_id === visit) - Number(a.visit_id === visit),
        )
        .map((v) => (
          <section
            key={v.visit_id}
            className={v.visit_id === visit ? "selected" : ""}
          >
            <Photo v={v} />
            <span className="good">{ack[v.teacher_ack_status]}</span>
            <h2>{v.full_name}</h2>
            {v.pass_no} • {time(v.check_in_at)}
            <p>{v.purpose}</p>
            <div className="bar">
              {["ACKNOWLEDGED", "ON_THE_WAY"].map((k) => (
                <button
                  key={k}
                  disabled={busy || v.teacher_ack_status === k}
                  onClick={() =>
                    run(async () => {
                      check(
                        await db
                          .from(logs)
                          .update({ teacher_ack_status: k })
                          .eq("visit_id", v.visit_id)
                          .select("visit_id")
                          .single(),
                      );
                      await load();
                      toast("แจ้งป้อมแล้ว");
                    })
                  }
                >
                  {ack[k]}
                </button>
              ))}
            </div>
          </section>
        ))}
    </div>
  );
}
function csv(rows: Row[]) {
  const keys = [
    "pass_no",
    "full_name",
    "purpose",
    "contact_person",
    "check_in_at",
    "check_out_at",
    "web_push_status",
    "line_notify_status",
  ];
  const data = [
    keys,
    ...rows.map((r) =>
      keys.map((k) =>
        String(r[k] || "")
          .replace(/^\s*[=+@-]/, "'$&")
          .replace(/[0-9๐-๙]{13,}/g, "***"),
      ),
    ),
  ];
  const a = document.createElement("a");
  a.download = "WCS-" + day() + ".csv";
  a.href = URL.createObjectURL(
    new Blob(
      [
        "\uFEFF" +
          data
            .map((row) =>
              row.map((s) => '"' + s.replaceAll('"', '""') + '"').join(","),
            )
            .join("\r\n"),
      ],
      { type: "text/csv" },
    ),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Admin({ rows, teachers, cfg, run, load, toast, busy }: Props) {
  const [q, Q] = useState(""),
    [code, Z] = useState(""),
    [limit, N] = useState(20),
    [date, A] = useState("");
  const filtered = rows.filter(
    (v) =>
      (!date || day(v.check_in_at) === date) &&
      [v.pass_no, v.full_name, v.contact_person, v.purpose]
        .join(" ")
        .includes(q),
  );
  const today = rows.filter((v) => day(v.check_in_at) === day());
  const push = today.filter((v) => v.web_push_status === "SENT").length,
    line = today.filter((v) => v.line_notify_status === "SENT").length;
  return (
    <>
      <div className="metrics">
        {[
          ["เข้าวันนี้", today.length],
          ["อยู่ในโรงเรียน", rows.filter((v) => !v.check_out_at).length],
          ["Push / LINE วันนี้", push + " / " + line],
          ["สัดส่วน LINE", Math.round((100 * line) / (push + line || 1)) + "%"],
        ].map(([k, v]) => (
          <section key={k}>
            {k}
            <h1>{v}</h1>
          </section>
        ))}
      </div>
      <div className="columns">
        <section>
          <h2>ประวัติผู้มาติดต่อ</h2>
          <input
            placeholder="ค้นหาใบผ่าน ชื่อ ครู หรือเรื่อง"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          <input type="date" value={date} onChange={(e) => A(e.target.value)} />
          <button onClick={() => csv(filtered)}>
            ส่งออก CSV · {filtered.length}
          </button>
          {filtered.slice(0, limit).map((v) => (
            <details key={v.visit_id}>
              <summary>
                {v.pass_no} · {v.full_name}
              </summary>
              <Photo v={v} />
              <p>
                {v.purpose} • พบ {v.contact_person}
              </p>
              เข้า {time(v.check_in_at)}
              <br />
              ออก {v.check_out_at ? time(v.check_out_at) : "—"}
            </details>
          ))}
          {filtered.length > limit && (
            <button onClick={() => N(limit + 20)}>แสดงเพิ่ม</button>
          )}
        </section>
        <div>
          <section>
            <h2>ตั้งค่าระบบ</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run(async () => {
                  check(
                    await db
                      .from("wcs_app_settings")
                      .update({
                        notify_mode: f.get("mode"),
                        retention_days: Number(f.get("days")),
                        collect_address: f.has("addr"),
                        line_include_photo: f.has("photo"),
                        updated_at: new Date().toISOString(),
                      })
                      .eq("id", 1)
                      .select()
                      .single(),
                  );
                  toast("บันทึกแล้ว");
                  await load();
                });
              }}
            >
              <label>
                ช่องทางแจ้งเตือน
                <select defaultValue={cfg!.notify_mode} name="mode">
                  {[
                    "BOTH",
                    "WEB_PUSH_FALLBACK_LINE",
                    "WEB_PUSH_ONLY",
                    "LINE_ONLY",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  name="addr"
                  defaultChecked={cfg!.collect_address}
                />{" "}
                เก็บที่อยู่
              </label>
              <label>
                <input
                  type="checkbox"
                  name="photo"
                  defaultChecked={cfg!.line_include_photo}
                />{" "}
                แนบรูปใน LINE
              </label>
              <label>
                เก็บข้อมูลรายการใหม่ (วัน)
                <input
                  required
                  type="number"
                  min="1"
                  max="3650"
                  name="days"
                  defaultValue={cfg!.retention_days}
                />
              </label>
              <button disabled={busy}>บันทึกการตั้งค่า</button>
            </form>
            <button
              className="light"
              disabled={busy}
              onClick={() =>
                confirm("ลบรูปและข้อมูลหมดอายุถาวรหรือไม่") &&
                run(async () => {
                  toast(
                    "ลบแล้ว " +
                      (await call({}, "cleanup-expired-visitors")).deleted +
                      " รายการ",
                  );
                  await load();
                })
              }
            >
              ลบข้อมูลหมดอายุ
            </button>
          </section>
          <section>
            <h2>รายชื่อครู</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                run(async () => {
                  check(
                    await db
                      .from("wcs_teachers")
                      .insert(Object.fromEntries(new FormData(form))),
                  );
                  form.reset();
                  await load();
                });
              }}
            >
              <input required name="full_name" placeholder="ชื่อ–สกุลครู" />
              <input required name="department" placeholder="กลุ่มสาระ" />
              <input name="room" placeholder="ห้อง" />
              <button disabled={busy}>เพิ่มครู</button>
            </form>
            {code && (
              <p className="good" onClick={() => Z("")}>
                {code} · 15 นาที (แตะเพื่อซ่อน)
              </p>
            )}
            {teachers.map((t) => (
              <details key={t.id}>
                <summary>
                  {t.full_name} • {t.department}
                </summary>
                {channels(t)}
                <small>{t.id}</small>
                <button
                  className="light"
                  disabled={busy}
                  onClick={() => {
                    if (
                      t.has_line_linked &&
                      !confirm("ยกเลิกการผูกเดิมและสร้างรหัสใหม่หรือไม่")
                    )
                      return;
                    run(async () => {
                      const link_code = crypto
                        .randomUUID()
                        .replaceAll("-", "")
                        .slice(0, 12)
                        .toUpperCase();
                      check(
                        await db
                          .from("wcs_teachers")
                          .update({
                            link_code,
                            line_user_id: null,
                            link_until: new Date(
                              Date.now() + 900000,
                            ).toISOString(),
                          })
                          .eq("id", t.id)
                          .select("id")
                          .single(),
                      );
                      Z(t.full_name + " • LINK " + link_code);
                      await load();
                    });
                  }}
                >
                  สร้าง / รีเซ็ตรหัส LINE
                </button>
              </details>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
