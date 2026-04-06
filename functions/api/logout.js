import { json, getCookieValue, clearSessionCookie } from "./_lib.js";

export async function onRequestPost(context) {
  const sessionId = getCookieValue(context.request, "app_session");

  if (sessionId) {
    await context.env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(sessionId).run();
  }

  return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie() });
}
