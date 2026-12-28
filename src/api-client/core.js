/**
 * Transport for the IMAXX admin API (docs/api/ADMIN_API.md).
 * - Envelope { success, data } / { success: false, error: { code, message, details } }
 * - Bearer access token; refresh tokens work once, so all parallel requests share ONE refresh call.
 * Everything is injectable (fetch, storage) so it can be tested with mocked responses in Node.
 */

/** One error type for every failed call so UI code can show `message` and branch on `code`. */
export class ApiClientError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.name = "ApiClientError";
  }
}

export const TOKEN_KEY = "imaxx-admin-tokens";
/** Codes that end the session: tokens are cleared and the admin signs in again. */
export const SESSION_END_CODES = new Set(["SESSION_REVOKED", "REFRESH_TOKEN_EXPIRED", "INVALID_REFRESH_TOKEN", "INVALID_TOKEN", "ACCOUNT_DISABLED", "UNAUTHORIZED"]);

/** Access + refresh tokens in localStorage (memory only when storage is blocked). */
export function createTokenStore(storage) {
  let memory = null;
  const box = storage ?? (() => { try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; } })();
  return {
    get() {
      if (!box) return memory;
      try { return JSON.parse(box.getItem(TOKEN_KEY)) || null; } catch { return null; }
    },
    set({ accessToken, refreshToken }) {
      memory = { accessToken, refreshToken };
      try { box?.setItem(TOKEN_KEY, JSON.stringify(memory)); } catch { /* storage blocked: this tab only */ }
    },
    clear() {
      memory = null;
      try { box?.removeItem(TOKEN_KEY); } catch { /* ignore */ }
    },
  };
}

export const qs = (o = {}) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

/**
 * Seconds to wait after a 429. The Retry-After response header comes first (whole seconds, or an HTTP date),
 * then details.retryAfter from the JSON error. Returns a whole number of seconds (at least 1), or null.
 * A browser only exposes this header to the page if the API lists it in Access-Control-Expose-Headers.
 */
export function retryAfterSeconds(header, fromDetails, now = Date.now()) {
  const h = typeof header === "string" ? header.trim() : "";
  if (/^\d+(\.\d+)?$/.test(h)) { const n = Math.ceil(Number(h)); if (n > 0) return n; }
  else if (h) { const at = Date.parse(h); if (Number.isFinite(at)) { const n = Math.ceil((at - now) / 1000); if (n > 0) return n; } }
  const d = Number(fromDetails);
  return Number.isFinite(d) && d > 0 ? Math.ceil(d) : null;
}

export function createRequester({ baseUrl = "", fetcher, tokens = createTokenStore(), onSessionEnd = () => {} } = {}) {
  const base = String(baseUrl).replace(/\/+$/, "") + "/admin";
  const doFetch = (...a) => (fetcher ?? globalThis.fetch)(...a);
  let refreshing = null;

  const endSession = (code) => { tokens.clear(); onSessionEnd(code); };

  /** One HTTP call, no token refresh. */
  async function send(method, path, body, accessToken, asFile) {
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
    const headers = {};
    if (accessToken) headers.authorization = `Bearer ${accessToken}`;
    if (body !== undefined && !isForm) headers["content-type"] = "application/json";
    let res;
    try {
      res = await doFetch(base + path, { method, credentials: "omit", headers, body: body === undefined ? undefined : isForm ? body : JSON.stringify(body) });
    } catch {
      throw new ApiClientError(0, "NETWORK", "Could not reach the server. Check your internet connection and try again.");
    }
    // Downloads (CSV, PDF) come back as the file itself; their errors are still the JSON envelope.
    if (asFile && res.ok && !(res.headers.get("content-type") ?? "").includes("application/json")) return res.blob();
    let json = null;
    try { json = await res.json(); } catch { /* not JSON */ }
    if (res.ok && json && json.success === true) {
      if (!asFile) return json.data;
      if (typeof json.data === "string") return new Blob([json.data], { type: "text/csv;charset=utf-8" });
    }
    const e = json?.error;
    if (e?.code) {
      let message = e.message || `Request failed (${res.status}).`;
      const wait = res.status === 429 ? retryAfterSeconds(res.headers?.get?.("retry-after"), e.details?.retryAfter) : null;
      if (wait) message = `Too many attempts. Try again in ${wait} seconds.`;
      throw new ApiClientError(res.status, e.code, message, e.details);
    }
    if (res.status === 429) {
      const wait = retryAfterSeconds(res.headers?.get?.("retry-after"), null);
      throw new ApiClientError(429, "RATE_LIMITED", wait ? `Too many attempts. Try again in ${wait} seconds.` : "Too many attempts. Please wait a moment and try again.");
    }
    // The server answered in a shape the API documents do not describe: say so instead of guessing.
    throw new ApiClientError(res.status, "UNEXPECTED_RESPONSE", `The server gave an unexpected answer (HTTP ${res.status}) for ${method} ${path.split("?")[0]}.`);
  }

  async function doRefresh(staleAccess) {
    const used = tokens.get();
    if (!used?.refreshToken) throw new ApiClientError(401, "INVALID_REFRESH_TOKEN", "Please sign in again.");
    if (used.accessToken !== staleAccess) return; // another tab already saved a newer pair
    try {
      tokens.set(await send("POST", "/auth/refresh", { refreshToken: used.refreshToken }));
    } catch (e) {
      if (e.code !== "REFRESH_TOKEN_USED") throw e;
      // Two refreshes raced (usually another tab). Re-read storage and try once more with the newest token.
      await new Promise((r) => setTimeout(r, 400));
      const now = tokens.get();
      if (!now?.refreshToken) throw e;
      if (now.refreshToken !== used.refreshToken) return;
      tokens.set(await send("POST", "/auth/refresh", { refreshToken: now.refreshToken }));
    }
  }

  /** Shared by every request that hit TOKEN_EXPIRED; also locked across tabs where the browser supports it. */
  function refresh(staleAccess) {
    const current = tokens.get();
    if (current?.accessToken && current.accessToken !== staleAccess) return Promise.resolve();
    if (!refreshing) {
      const locks = globalThis.navigator?.locks;
      const run = () => doRefresh(staleAccess);
      refreshing = (locks ? locks.request("imaxx-admin-refresh", run) : run()).finally(() => { refreshing = null; });
    }
    return refreshing;
  }

  /**
   * request("GET", "/titles") -> the `data` of the envelope.
   * auth: false for the calls made without a token (login, forgot password).
   * file: true for downloads; the answer is a Blob.
   */
  async function request(method, path, body, { auth = true, file = false } = {}) {
    if (!auth) return send(method, path, body);
    const access = tokens.get()?.accessToken;
    if (!access) { endSession("UNAUTHORIZED"); throw new ApiClientError(401, "UNAUTHORIZED", "Please sign in to continue."); }
    try {
      return await send(method, path, body, access, file);
    } catch (e) {
      if (e.code === "TOKEN_EXPIRED") {
        try { await refresh(access); } catch (r) {
          // Only a definite "no" ends the session; a network blip keeps it.
          if (SESSION_END_CODES.has(r.code) || r.code === "REFRESH_TOKEN_USED") endSession(r.code);
          throw r;
        }
        try {
          return await send(method, path, body, tokens.get()?.accessToken, file);
        } catch (again) {
          if (SESSION_END_CODES.has(again.code)) endSession(again.code);
          throw again;
        }
      }
      if (SESSION_END_CODES.has(e.code)) endSession(e.code);
      throw e;
    }
  }

  return { request, tokens, base };
}
