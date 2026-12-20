import { ApiClientError, createAdminApi } from "@/api-client";
import { useQuery } from "@tanstack/react-query";
import { can as hasPermission } from "@/contracts";

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").trim();

/** Listeners are told when the server ends the session (expired, revoked, disabled), so the app can go to /login. */
const sessionEnd = new Set();
export const onSessionEnd = (fn) => { sessionEnd.add(fn); return () => sessionEnd.delete(fn); };

export const api = createAdminApi({ baseUrl: API_BASE_URL, onSessionEnd: (code) => sessionEnd.forEach((fn) => fn(code)) });

export const errCode = (e) => (e instanceof ApiClientError ? e.code : undefined);
/** Plain words for the error codes the admin is likely to meet; anything else shows the server's own message. */
export function errMsg(e, extra) {
  const code = errCode(e);
  if (code && extra?.[code]) return extra[code];
  if (code === "PERMISSION_DENIED") return `Permission denied (PERMISSION_DENIED): your role does not allow this.${e.message ? ` ${e.message}` : ""}`;
  if (code === "VALIDATION_ERROR") {
    const issues = e.details?.issues;
    if (Array.isArray(issues) && issues.length) return issues.map((i) => [Array.isArray(i.path) ? i.path.join(".") : i.path, i.message].filter(Boolean).join(": ")).join(" · ");
  }
  return e instanceof Error ? e.message : "Something went wrong. Try again.";
}

export const money = (n) => (n === null || n === undefined ? "" : `₹${Number(n).toLocaleString("en-IN")}`);
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
export const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "");

export const ME_KEY = ["admin-me"];
export function useStaff() {
  const has = api.hasSession();
  const q = useQuery({ queryKey: ME_KEY, queryFn: api.me.get, enabled: has, staleTime: 30_000, retry: (n, e) => n < 1 && e.status >= 500 });
  const me = has ? q.data : undefined;
  return { me, loading: has && q.isPending, signedIn: has && !!q.data, can: (p) => hasPermission(me, p), error: has ? q.error : null, refetch: q.refetch };
}
