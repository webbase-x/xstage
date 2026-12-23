import { createClient } from "npm:@supabase/supabase-js@2.95.3";
export function env(key: string) {
  const v = Deno.env.get(key);
  if (!v) throw Error();
  return v;
}
const url = env("SUPABASE_URL");
export const db = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false },
});
export function ok(r: any) {
  if (r.error) throw Error();
  return r.data;
}
export async function identity(req: Request) {
  const h = req.headers.get("authorization") || "";
  if (!h.startsWith("Bearer ")) throw Error();
  const { data: { user } } = await db.auth.getUser(h.slice(7));
  if (!user) throw Error();
  const client = createClient(url, env("SUPABASE_ANON_KEY"), {
    global: { headers: { Authorization: h } },
  });
  const role = ok(await client.rpc("wcs_role"));
  if (!role) throw Error();
  return { role, client, id: user.id };
}
export function serve(handler: (r: Request) => Promise<unknown>) {
  Deno.serve(async (req) => {
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers":
        "authorization,apikey,x-client-info,content-type",
      "Cache-Control": "no-store",
    };
    if (req.method === "OPTIONS") return new Response("ok", { headers });
    try {
      if (req.method !== "POST") throw Error();
      return Response.json(await handler(req), { headers });
    } catch {
      return Response.json({ error: "request rejected" }, {
        status: 400,
        headers,
      });
    }
  });
}
export async function line(method: string, body: unknown) {
  const r = await fetch("https://api.line.me/v2/bot/message/" + method, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env("LINE_CHANNEL_ACCESS_TOKEN"),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Error();
}
export const photos = db.storage.from("visitor-photos");
