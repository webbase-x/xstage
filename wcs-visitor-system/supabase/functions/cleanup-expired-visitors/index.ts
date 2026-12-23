import { db, identity, ok, photos, serve } from "../_shared/api.ts";
serve(async (req) => {
  const secret = Deno.env.get("WCS_CLEANUP_TOKEN");
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret) {
    if ((await identity(req)).role !== "admin") throw Error();
  }
  let deleted = 0;
  const now = new Date().toISOString();
  for (let i = 0; i < 50; i++) {
    const rows = ok(
      await db.from("wcs_visitor_logs").select("visit_id,photo_path").lt(
        "expires_at",
        now,
      ).limit(100),
    );
    if (!rows.length) break;
    const files = rows.map((r: any) => r.photo_path).filter(Boolean);
    if (files.length) ok(await photos.remove(files));
    deleted += ok(
      await db.from("wcs_visitor_logs").delete().in(
        "visit_id",
        rows.map((r: any) => r.visit_id),
      ).lt("expires_at", now).select("visit_id"),
    ).length;
  }
  const extra = ok(await db.rpc("wcs_orphans"));
  if (extra.length) ok(await photos.remove(extra.map((r: any) => r.path)));
  return { deleted, orphans: extra.length };
});
