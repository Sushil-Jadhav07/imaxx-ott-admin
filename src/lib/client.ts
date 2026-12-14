"use client";
import { ApiClientError, createAdminApi } from "@/api-client";
import { useQuery } from "@tanstack/react-query";
import type { Permission } from "@/contracts";

export const api = createAdminApi();
export const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");
export const errCode = (e: unknown) => (e instanceof ApiClientError ? e.code : undefined);
export const money = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export const fmtDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
export const fmtDateTime = (iso?: string) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");
export const toLocalInput = (iso?: string) => { const d = iso ? new Date(iso) : new Date(Date.now() + 3600e3); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

export function useStaff() {
  const q = useQuery({ queryKey: ["admin-me"], queryFn: api.getMe, staleTime: 30_000 });
  const me = q.data && q.data.signedIn ? q.data : undefined;
  const can = (p: Permission) => !!me?.permissions.includes(p);
  return { me, loading: q.isLoading, signedIn: q.data?.signedIn === true, can, error: q.error, refetch: q.refetch };
}
