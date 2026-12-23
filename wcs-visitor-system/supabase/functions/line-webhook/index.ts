import { db, env, line, serve } from "../_shared/api.ts";
serve(async (req) => {
  const raw = await req.arrayBuffer();
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env("LINE_CHANNEL_SECRET")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const sig = Uint8Array.from(
    atob(req.headers.get("x-line-signature") || ""),
    (c) => c.charCodeAt(0),
  );
  if (!await crypto.subtle.verify("HMAC", key, sig, raw)) throw Error();
  for (const e of JSON.parse(new TextDecoder().decode(raw)).events) {
    const match = e.message?.text?.trim().match(/^LINK\s+([a-f0-9]{12})$/i);
    if (!match || e.source.type !== "user" || !e.source.userId) continue;
    const { data } = await db.from("wcs_teachers").update({
      link_code: null,
      link_until: null,
      line_user_id: e.source.userId,
    }).eq("link_code", match[1].toUpperCase()).gt(
      "link_until",
      new Date().toISOString(),
    ).eq("is_active", true).select("id").single();
    await line("reply", {
      replyToken: e.replyToken,
      messages: [{
        type: "text",
        text: data ? "ผูกบัญชี ว.ฉ. สำเร็จ" : "ตรวจสอบรหัสหรือขอรหัสใหม่จากผู้ดูแล",
      }],
    });
  }
  return { ok: true };
});
