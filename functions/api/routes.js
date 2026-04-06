import { json, requireUser } from "./_lib.js";

let gatewaySessionCookie = null;
let gatewaySessionAt = 0;

async function ensureGatewaySession(env) {
  const now = Date.now();

  if (gatewaySessionCookie && now - gatewaySessionAt < 12 * 60 * 1000) {
    return gatewaySessionCookie;
  }

  const loginUrl = `${env.GATEWAY_BASE_URL}/api/session`;
  const loginRes = await fetch(loginUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: JSON.stringify({
      username: env.GATEWAY_USERNAME,
      password: env.GATEWAY_PASSWORD,
    }),
  });

  const rawText = await loginRes.text();

  if (!loginRes.ok) {
    throw new Error(`Gateway login failed (${loginRes.status}): ${rawText.slice(0, 400)}`);
  }

  let sessionId = null;

  try {
    const parsed = JSON.parse(rawText);
    sessionId =
      parsed?.response?.sessionID ||
      parsed?.sessionID ||
      null;
  } catch (_) {
  }

  const setCookie = loginRes.headers.get("set-cookie");

  if (setCookie) {
    gatewaySessionCookie = setCookie.split(";")[0];
  } else if (sessionId) {
    gatewaySessionCookie = `sessionID=${sessionId}`;
  } else {
    throw new Error("Gateway login succeeded, but neither set-cookie nor sessionID was returned.");
  }

  gatewaySessionAt = now;
  return gatewaySessionCookie;
}

async function fetchGatewayRoutes(env) {
  const url = `${env.GATEWAY_BASE_URL}/api/gateway/${env.GATEWAY_ID}/routes?page=1&pageSize=100`;
  let cookie = await ensureGatewaySession(env);

  let response = await fetch(url, {
    headers: {
      Cookie: cookie,
      Accept: "application/json",
    },
  });

  if (response.status === 401 || response.status === 403) {
    gatewaySessionCookie = null;
    gatewaySessionAt = 0;

    cookie = await ensureGatewaySession(env);
    response = await fetch(url, {
      headers: {
        Cookie: cookie,
        Accept: "application/json",
      },
    });
  }

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Gateway routes failed (${response.status}): ${text.slice(0, 400)}`);
  }

  return response.json();
}

function normalizeRoutes(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.routes)) return payload.routes;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

function getRouteId(route, index) {
  return route?.id || route?.routeId || route?.uuid || `route-${index + 1}`;
}

function getRouteName(route, index) {
  return (
    route?.name ||
    route?.title ||
    route?.routeName ||
    route?.source?.name ||
    `Route ${index + 1}`
  );
}

function safeDestinations(route) {
  if (Array.isArray(route?.destinations)) return route.destinations;
  if (Array.isArray(route?.destination)) return route.destination;
  return [];
}

export async function onRequestGet(context) {
  const auth = await requireUser(context);
  if (!auth.ok) return auth.response;

  const { env } = context;

  if (!env.GATEWAY_BASE_URL || !env.GATEWAY_ID || !env.GATEWAY_USERNAME || !env.GATEWAY_PASSWORD) {
    return json(
      {
        error: "Gateway settings are missing. Add GATEWAY_BASE_URL, GATEWAY_ID, GATEWAY_USERNAME, and GATEWAY_PASSWORD in Cloudflare Pages settings.",
      },
      500
    );
  }

  try {
    const payload = await fetchGatewayRoutes(env);
    const routes = normalizeRoutes(payload);

    for (let i = 0; i < routes.length; i += 1) {
      const route = routes[i];
      const routeId = getRouteId(route, i);
      const routeName = getRouteName(route, i);

      try {
        await env.DB.prepare(`
          INSERT INTO route_logs (route_id, route_name, payload)
          VALUES (?, ?, ?)
        `)
          .bind(routeId, routeName, JSON.stringify(route))
          .run();
      } catch (_) {
      }
    }

    const summary = {
      totalRoutes: routes.length,
      totalDestinations: routes.reduce((sum, route) => sum + safeDestinations(route).length, 0),
      fetchedAt: new Date().toISOString(),
    };

    return json({
      ok: true,
      summary,
      routes,
      raw: payload,
    });
  } catch (error) {
    return json(
      {
        error: "Failed to fetch routes from gateway.",
        details: String(error.message || error),
      },
      500
    );
  }
}
