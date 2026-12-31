const FOUNDER_EMAIL = "homaaiteam@gmail.com";
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  },
});
const hex = bytes => [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, "0")).join("");
const sha = value => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)).then(hex);
function sessionToken(request) {
  const cookie = String(request.headers.get("Cookie") || "").split(";").find(value => value.trim().startsWith("homa_session="));
  return cookie ? cookie.trim().slice(13) : "";
}
export async function requireFounderAdmin(request, env) {
  const token = sessionToken(request);
  if (!token) return { response: json({ error: "Authentication required" }, 401) };
  if (!env?.DB) return { response: json({ error: "Service unavailable" }, 503) };
  const user = await env.DB.prepare(
    "SELECT u.id,u.email,u.timezone,u.role,u.status,u.verified FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? LIMIT 1"
  ).bind(await sha(token), Date.now()).first();
  if (!user) return { response: json({ error: "Authentication required" }, 401) };
  const allowed =
    String(user.email || "").trim().toLowerCase() === FOUNDER_EMAIL &&
    Number(user.verified || 0) === 1 &&
    String(user.role || "user") === "admin" &&
    String(user.status || "active") !== "blocked";
  if (!allowed) return { response: json({ error: "Forbidden" }, 403) };
  return { user };
}
