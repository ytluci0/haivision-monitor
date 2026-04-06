const loginView = document.getElementById("loginView");
const dashboardView = document.getElementById("dashboardView");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const refreshBtn = document.getElementById("refreshBtn");
const logoutBtn = document.getElementById("logoutBtn");

const userEmail = document.getElementById("userEmail");
const userRole = document.getElementById("userRole");
const totalRoutesEl = document.getElementById("totalRoutes");
const totalDestinationsEl = document.getElementById("totalDestinations");
const lastFetchEl = document.getElementById("lastFetch");
const routesGrid = document.getElementById("routesGrid");
const rawOutput = document.getElementById("rawOutput");

let pollInterval = null;

function showLogin() {
  loginView.classList.remove("hidden");
  dashboardView.classList.add("hidden");
  stopPolling();
}

function showDashboard() {
  loginView.classList.add("hidden");
  dashboardView.classList.remove("hidden");
}

function setLoginError(message) {
  loginError.textContent = message;
  loginError.classList.remove("hidden");
}

function clearLoginError() {
  loginError.textContent = "";
  loginError.classList.add("hidden");
}

function formatDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function valueOf(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return "-";
}

function routeCardTemplate(route, index) {
  const routeId = valueOf(route.id, route.routeId, route.uuid, `route-${index + 1}`);
  const routeName = valueOf(route.name, route.title, route.routeName, route.source?.name, `Route ${index + 1}`);
  const destinations = Array.isArray(route.destinations) ? route.destinations : [];
  const sourceName = valueOf(route.source?.name, route.source?.id, "-");
  const sourceBitrate = valueOf(route.source?.bitrate, route.source?.usedBandwidth, route.source?.currentBitrate, "-");
  const status = valueOf(route.status, route.state, route.health, "Unknown");

  return `
    <article class="route-card">
      <div>
        <div class="route-title">${escapeHtml(routeName)}</div>
        <div class="route-meta">${escapeHtml(String(routeId))}</div>
      </div>

      <div class="kv-grid">
        <div class="kv">
          <div class="label">Status</div>
          <div class="value">${escapeHtml(String(status))}</div>
        </div>
        <div class="kv">
          <div class="label">Destinations</div>
          <div class="value">${destinations.length}</div>
        </div>
        <div class="kv">
          <div class="label">Source</div>
          <div class="value">${escapeHtml(String(sourceName))}</div>
        </div>
        <div class="kv">
          <div class="label">Source Bitrate</div>
          <div class="value">${escapeHtml(String(sourceBitrate))}</div>
        </div>
      </div>
    </article>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function checkAuth() {
  const res = await fetch("/api/me", {
    credentials: "include",
  });

  if (!res.ok) {
    showLogin();
    return false;
  }

  const data = await res.json();
  userEmail.textContent = data.user.email;
  userRole.textContent = data.user.role;
  showDashboard();
  return true;
}

async function login(email, password) {
  const res = await fetch("/api/login", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || "Login failed");
  }

  userEmail.textContent = data.user.email;
  userRole.textContent = data.user.role;
  showDashboard();
}

async function logout() {
  await fetch("/api/logout", {
    method: "POST",
    credentials: "include",
  });
  showLogin();
}

async function fetchRoutes() {
  const res = await fetch("/api/routes", {
    credentials: "include",
  });

  if (res.status === 401) {
    showLogin();
    return;
  }

  const data = await res.json();

  if (!res.ok) {
    routesGrid.innerHTML = `<div class="empty-state">${escapeHtml(data.error || "Failed to load routes")}</div>`;
    rawOutput.textContent = JSON.stringify(data, null, 2);
    return;
  }

  const routes = Array.isArray(data.routes) ? data.routes : [];

  totalRoutesEl.textContent = data.summary?.totalRoutes ?? routes.length;
  totalDestinationsEl.textContent = data.summary?.totalDestinations ?? 0;
  lastFetchEl.textContent = formatDateTime(data.summary?.fetchedAt);

  rawOutput.textContent = JSON.stringify(data.raw, null, 2);

  if (!routes.length) {
    routesGrid.innerHTML = `<div class="empty-state">No routes were returned from the gateway.</div>`;
    return;
  }

  routesGrid.innerHTML = routes.map(routeCardTemplate).join("");
}

function startPolling() {
  stopPolling();
  pollInterval = setInterval(fetchRoutes, 5000);
}

function stopPolling() {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearLoginError();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    await login(email, password);
    await fetchRoutes();
    startPolling();
  } catch (error) {
    setLoginError(error.message || "Login failed");
  }
});

refreshBtn.addEventListener("click", async () => {
  await fetchRoutes();
});

logoutBtn.addEventListener("click", async () => {
  await logout();
});

(async function init() {
  const authenticated = await checkAuth();
  if (authenticated) {
    await fetchRoutes();
    startPolling();
  }
})();
