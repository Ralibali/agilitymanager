import { supportedPushEndpoint } from "../_shared/push-endpoint.ts";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";

const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  if (req.method === "GET") {
    return json({ vapidPublicKey: VAPID_PUBLIC_KEY });
  }

  if (req.method !== "POST") return json({ error: "Ogiltig metod" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
  } catch {
    return json({ error: "Ogiltig JSON" }, 400);
  }

  const action = typeof body.action === "string" ? body.action : "subscribe";
  const endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : "";

  const p256dh = typeof body.p256dh === "string" ? body.p256dh : "";
  const auth = typeof body.auth === "string" ? body.auth : "";
  if (!/^B[A-Za-z0-9_-]{86}$/.test(p256dh) || !/^[A-Za-z0-9_-]{22}$/.test(auth)) {
    return json({ error: "Ogiltiga prenumerationsuppgifter." }, 400);
  }
  if (!["subscribe", "sync", "unsubscribe"].includes(action) || !endpoint || endpoint.length > 1000) {
    return json({ error: "Ogiltig prenumeration." }, 400);
  }
  if (action === "unsubscribe") {
    const { error } = await supabase.from("push_subscriptions").delete()
      .eq("endpoint", endpoint).eq("auth", auth).eq("p256dh", p256dh);
    return error ? json({ error: "Kunde inte spara." }, 503) : json({ ok: true });
  }
  if (!supportedPushEndpoint(endpoint)) return json({ error: "Pushleverantören stöds inte." }, 400);

  const rawKeys = Array.isArray(body.competitionKeys) ? body.competitionKeys : [];
  const competitionKeys = rawKeys
    .filter((k): k is string => typeof k === "string" && /^[ah]-[\w-]{1,64}$/.test(k))
    .slice(0, 200);

  if (action === "subscribe") {
    // Never replace a saved device credential when an endpoint already exists.
    const { error } = await supabase.from("push_subscriptions").upsert({
      endpoint, p256dh, auth, competition_keys: competitionKeys,
      user_agent: (req.headers.get("user-agent") ?? "").slice(0, 300),
    }, { onConflict: "endpoint", ignoreDuplicates: true });
    if (error) return json({ error: "Kunde inte spara." }, 503);
  }
  const { data, error } = await supabase.from("push_subscriptions")
    .update({ competition_keys: competitionKeys })
    .eq("endpoint", endpoint).eq("auth", auth).eq("p256dh", p256dh)
    .select("id").maybeSingle();
  if (error) return json({ error: "Kunde inte spara." }, 503);
  if (!data) return json({ error: "Prenumerationen kunde inte verifieras." }, 403);
  return json({ ok: true, count: competitionKeys.length });
});
