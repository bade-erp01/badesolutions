// Calls to the BADE backend's delivery portal API (/api/portal/delivery/...).
// The session is an httpOnly cookie set by the API (bade_delivery_sid); writes echo the
// readable CSRF cookie (bade_delivery_csrf) in the x-csrf-token header.
// Every call resolves to { ok, status, data, error } and never throws for HTTP errors.

// NEXT_PUBLIC_API_URL=same-origin: the API is reached through this site itself (next.config.mjs
// forwards /api/portal and /socket.io), e.g. when testing from a phone through a tunnel.
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL === "same-origin"
    ? ""
    : process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== "undefined" && window.location.hostname === "localhost"
    ? "http://localhost:3000"
    : "https://api.badesolutions.com.ng");

export const PORTAL = "delivery";
const CSRF_COOKIE = "bade_delivery_csrf";
const WRITES = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function readCookie(name) {
  if (typeof document === "undefined") return "";
  const hit = document.cookie.split("; ").find((c) => c.startsWith(`${name}=`));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : "";
}

export async function api(path, { method = "GET", body, signal } = {}) {
  method = method.toUpperCase();
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (WRITES.has(method)) {
    const csrf = readCookie(CSRF_COOKIE);
    if (csrf) headers["x-csrf-token"] = csrf;
  }

  let res;
  try {
    res = await fetch(`${API_URL}/api/portal/${PORTAL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "include",
      signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    return { ok: false, status: 0, data: null, error: "Can't reach the server. Check your connection." };
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  const error = res.ok ? null : data?.error || (res.status === 429 ? "Too many attempts. Please wait a little and try again." : "Something went wrong. Please try again.");

  // session gone: back to login (except on the login call itself)
  // (signed in on another phone: one phone per account, the login page says why)
  if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/login") && window.location.pathname !== "/delivery/login") {
    const why = data?.code === "SIGNED_IN_ELSEWHERE" ? "&reason=elsewhere" : "";
    window.location.assign(`/delivery/login?next=${encodeURIComponent(window.location.pathname)}${why}`);
  }
  return { ok: res.ok, status: res.status, data, error };
}

api.get = (path, opts) => api(path, { ...opts, method: "GET" });
api.post = (path, body, opts) => api(path, { ...opts, method: "POST", body });

export default api;
