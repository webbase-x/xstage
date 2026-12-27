import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    const options = { auth: { persistSession: false, autoRefreshToken: false } };
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, options);
    const { data: auth } = await admin.auth.getUser(token);
    if (!auth?.user) return json({ error: "Authentication required" }, 401);
    const body = await req.json().catch(() => ({}));

    // กุญแจ VAPID สร้างครั้งเดียวบนเซิร์ฟเวอร์ กุญแจลับไม่ออกจากฐานข้อมูล
    let { data: keys } = await admin.from("lao_push_config").select("public_key,private_key").maybeSingle();
    if (!keys) {
      const made = webpush.generateVAPIDKeys();
      await admin.from("lao_push_config").upsert(
        { id: true, public_key: made.publicKey, private_key: made.privateKey },
        { onConflict: "id", ignoreDuplicates: true },
      );
      ({ data: keys } = await admin.from("lao_push_config").select("public_key,private_key").maybeSingle());
    }
    if (!keys) return json({ error: "Push is not configured" }, 500);
    if (body.action === "key") return json({ public_key: keys.public_key });

    let userId = auth.user.id;
    let message = { title: "X-Stage SMIS", body: "ทดสอบแจ้งเตือนสำเร็จ", url: "#/notifications", tag: "smis-test" };

    if (body.action === "delegation") {
      // ตรวจสิทธิ์ด้วยบัญชีของผู้เรียก (เฉพาะผู้มอบหมายหรือผู้ดูแล) และบันทึกแจ้งเตือนในแอป
      const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
        ...options,
        global: { headers: { Authorization: authHeader } },
      });
      const checked = await caller.rpc("lao_attendance_notify", { p_id: body.delegation_id });
      if (checked.error) return json({ error: checked.error.message }, 403);
      const { data: d } = await admin.from("lao_attendance_delegations")
        .select("school_id,personnel_id,grade_level,classroom").eq("id", body.delegation_id).single();
      const { data: account } = await admin.from("lao_personnel_accounts")
        .select("user_id").eq("school_id", d!.school_id).eq("personnel_id", d!.personnel_id).single();
      userId = account!.user_id;
      const key = d!.grade_level + "|" + d!.classroom;
      const { data: note } = await admin.from("lao_notifications").select("title,body")
        .eq("user_id", userId).eq("notification_type", "attendance_delegation").eq("entity_id", key)
        .order("created_at", { ascending: false }).limit(1).single();
      message = {
        title: note!.title,
        body: note!.body || "",
        url: "#/attendance/" + encodeURIComponent(d!.grade_level) + "/" + encodeURIComponent(d!.classroom),
        tag: "attendance-" + key,
      };
    } else if (body.action !== "test") {
      return json({ error: "Unknown action" }, 400);
    }

    const { data: subs } = await admin.from("lao_push_subscriptions").select("endpoint,p256dh,auth").eq("user_id", userId);
    let sent = 0;
    for (const sub of subs ?? []) {
      try {
        const details = webpush.generateRequestDetails(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(message),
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
