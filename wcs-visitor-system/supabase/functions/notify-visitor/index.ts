import push from "npm:web-push@3.6.7";
import { db, env, identity, line, ok, photos, serve } from "../_shared/api.ts";
async function send(s: any, payload: unknown) {
  try {
    const u = new URL(s.endpoint);
    if (
      u.protocol !== "https:" || u.port || u.username || u.password ||
      !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/
        .test(u.hostname)
    ) return false;
    const opts = push.generateRequestDetails(
      { endpoint: s.endpoint, keys: { auth: s.auth, p256dh: s.p256dh } },
      JSON.stringify(payload),
      {
        TTL: 300,
        vapidDetails: {
          subject: env("VAPID_SUBJECT"),
          publicKey: env("VAPID_PUBLIC_KEY"),
          privateKey: env("VAPID_PRIVATE_KEY"),
        },
      },
    );
    const res = await fetch(s.endpoint, {
      method: "POST",
      headers: opts.headers,
      body: opts.body,
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if ([404, 410].includes(res.status)) {
      await db.from("wcs_push_subscriptions").update({ is_active: false }).eq(
        "id",
        s.id,
      );
    }
    return res.ok;
  } catch {
    return false;
  }
}
const signed = async (path: string) =>
  ok(await photos.createSignedUrl(path, 600)).signedUrl;
serve(async (req) => {
  const { client, role, id } = await identity(req);
  const { visit_id, test, photo } = await req.json();
  const base = {
    title: "ว.ฉ. • มีผู้มาติดต่อ",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
  };
  if (test) {
    const s = ok(
      await client.from("wcs_push_subscriptions").select("*").eq("user_id", id)
        .eq("endpoint", test).eq("is_active", true).single(),
    );
    return {
      sent: await send(s, {
        ...base,
        title: "ว.ฉ.",
        body: "ทดสอบการแจ้งเตือน",
        url: "/teacher",
        tag: "test",
      }),
    };
  }
  const logs = "wcs_visitor_logs";
  const v = ok(
    await client.from(logs).select("*").eq("visit_id", visit_id).single(),
  );
  if (photo) return { url: v.photo_path ? await signed(v.photo_path) : null };
  if (!["guard", "admin"].includes(role) || v.check_out_at) throw Error();
  const claim = await db.from(logs).update({
    last_notify_at: new Date().toISOString(),
  }).eq("visit_id", v.visit_id).is("check_out_at", null).or(
    "last_notify_at.is.null,last_notify_at.lt." +
      new Date(Date.now() - 30000).toISOString(),
  ).select("visit_id").single();
  ok(claim);
  const cfg = ok(await db.from("wcs_app_settings").select("*").single());
  const t = v.teacher_id
    ? ok(
      await db.from("wcs_teachers").select("*").eq("id", v.teacher_id).eq(
        "is_active",
        true,
      ).maybeSingle(),
    )
    : null;
  const body = "ผู้มาติดต่อ: " + v.full_name + " | เรื่อง: " + v.purpose;
  const url = "/teacher?visit=" + v.visit_id;
  let web = "DISABLED", oa = "DISABLED";
  if (cfg.notify_mode !== "LINE_ONLY") {
    try {
      const devices = t?.user_id
        ? ok(
          await db.from("wcs_push_subscriptions").select("*").eq(
            "teacher_id",
            t.id,
          ).eq("user_id", t.user_id).eq("is_active", true),
        )
        : [];
      web = !devices.length
        ? "NO_SUBSCRIPTION"
        : (await Promise.all(devices.map((s: any) =>
            send(s, { ...base, body, url, tag: v.visit_id })
          ))).some(Boolean)
        ? "SENT"
        : "FAILED";
    } catch {
      web = "FAILED";
    }
  }
  if (
    v.entry_method !== "DELIVERY" && cfg.notify_mode !== "WEB_PUSH_ONLY" &&
    !(cfg.notify_mode === "WEB_PUSH_FALLBACK_LINE" && web === "SENT")
  ) {
    oa = "SKIPPED_NO_LINE";
    if (t?.line_user_id) {
      try {
        const contents: any[] = [{
          type: "text",
          text: "ว.ฉ.  •  " + v.pass_no,
          color: "#C8A24A",
          weight: "bold",
        }, { type: "text", text: body, wrap: true, color: "#FFFFFF" }];
        if (cfg.line_include_photo && v.photo_path) {
          contents.push({
            type: "image",
            url: await signed(v.photo_path),
            size: "md",
          });
        }
        await line("push", {
          to: t.line_user_id,
          messages: [{
            type: "flex",
            altText: "มีผู้มาติดต่อที่ป้อมโรงเรียน",
            contents: {
              type: "bubble",
              body: {
                type: "box",
                layout: "vertical",
                spacing: "md",
                backgroundColor: "#0F2C59",
                contents,
              },
            },
          }],
        });
        oa = "SENT";
      } catch {
        oa = "FAILED";
      }
    }
  }
  const status = { web_push_status: web, line_notify_status: oa };
  ok(
    await db.from(logs).update(status).eq("visit_id", v.visit_id).select(
      "visit_id",
    ).single(),
  );
  return status;
});
