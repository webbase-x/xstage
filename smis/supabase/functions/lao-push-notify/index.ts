// เรียกจากทริกเกอร์ฐานข้อมูลเท่านั้น ยืนยันตัวด้วยรหัสลับใน lao_push_config
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function route(t: string, e: string, id: string): string {
  if (e === "attendance_room") {
    const [g, r] = id.split("|");
    return r ? "#/attendance/" + encodeURIComponent(g) + "/" + encodeURIComponent(r) : "#/notifications";
  }
  if (e === "personnel_join_request") return /request/.test(t) ? "#/personnel/requests" : "#/notifications";
  if (e === "personnel") return /authority/.test(t) ? "#/personnel" : "#/personnel/" + encodeURIComponent(id);
  if (e === "teaching_workload") return /submitted/.test(t) ? "#/academics/workload" : "#/teacher-work";
  if (e === "subject_group_task") return "#/teacher-work/subject-group";
  if (e === "course_curriculum") return "#/academics/subjects";
  if (e === "assessment_book") return "#/academic-group";
  if (e === "membership") return /request/.test(t) ? "#/users" : "#/membership";
  return "#/notifications";
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: keys } = await admin.from("lao_push_config").select("public_key,private_key,hook_secret").maybeSingle();
    const given = req.headers.get("x-smis-hook") || "";
    if (!keys?.hook_secret || given !== keys.hook_secret) return json({ error: "Forbidden" }, 401);
    const body = await req.json().catch(() => ({}));
    const { data: note } = await admin.from("lao_notifications")
      .select("id,user_id,title,body,notification_type,entity_type,entity_id,read_at").eq("id", body.id).maybeSingle();
    if (!note || note.read_at) return json({ sent: 0 });
    const message = JSON.stringify({
      title: note.title,
      body: note.body || "",
      url: route(String(note.notification_type || ""), String(note.entity_type || ""), String(note.entity_id || "")),
      tag: "smis-" + note.id,
    });
    const { data: subs } = await admin.from("lao_push_subscriptions").select("endpoint,p256dh,auth").eq("user_id", note.user_id);
    let sent = 0;
    for (const sub of subs ?? []) {
      try {
        const details = webpush.generateRequestDetails(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          message,
          {
            vapidDetails: { subject: "https://webbase-x.github.io/xstage/smis/", publicKey: keys.public_key, privateKey: keys.private_key },
            TTL: 86400,
            urgency: "high",
          },
        );
        const headers = { ...details.headers } as Record<string, string>;
        delete headers["Content-Length"];
        const res = await fetch(details.endpoint, { method: "POST", headers, body: details.body, redirect: "error" });
        if (res.ok) sent++;
        else if (res.status === 404 || res.status === 410) await admin.from("lao_push_subscriptions").delete().eq("endpoint", sub.endpoint);
        else console.error("push failed", res.status, await res.text());
      } catch (error) {
        console.error("push error", String(error));
      }
    }
    return json({ sent, devices: subs?.length ?? 0 });
  } catch (error) {
    console.error(error);
    return json({ error: "Push failed" }, 500);
  }
});
