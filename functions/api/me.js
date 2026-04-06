import { json, getUserFromRequest } from "./_lib.js";

export async function onRequestGet(context) {
  const user = await getUserFromRequest(context);

  if (!user) {
    return json({ authenticated: false }, 401);
  }

  return json({
    authenticated: true,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
    },
  });
}
