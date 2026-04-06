import { json, sha256Hex, createSessionCookie } from "./_lib.js";

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (!email || !password) {
    return json({ error: "Email and password are required" }, 400);
  }

  const passwordHash = await sha256Hex(password);

  const user = await env.DB.prepare(`
    SELECT id, email, role
    FROM users
    WHERE email = ? AND password_hash = ?
  `).bind(email, passwordHash).first();

  if (!user) {
    return json({ error: "Invalid email or password" }, 401);
  }

  const sessionId = crypto.randomUUID();

  await env.DB.prepare(`
    INSERT INTO sessions (id, user_id, expires_at)
    VALUES (?, ?, datetime('now', '+8 hours'))
  `).bind(sessionId, user.id).run();

  return json(
    { ok: true, user: { email: user.email, role: user.role } },
    200,
    { "Set-Cookie": createSessionCookie(sessionId) }
  );
}
