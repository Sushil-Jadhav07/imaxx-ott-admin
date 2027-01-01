/** Shared pieces for the list screens: URL filters, pagination, loading / error / empty states. */
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ApiClientError } from "@/api-client";
import { Button, cn, EmptyState, ErrorState, Input, Skeleton } from "@/ui";
import { errMsg } from "@/lib/client";

/** Filters and page number live in the address bar, so reload, back and shared links keep them. */
export function useFilters() {
  const [sp, setSp] = useSearchParams();
  const get = (k) => sp.get(k) ?? "";
  /** Sets several filters at once; changing anything but the page goes back to page 1. */
  const setMany = useCallback((values) => setSp((prev) => {
    const n = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(values)) if (v === undefined || v === null || v === "") n.delete(k); else n.set(k, String(v));
    if (!("page" in values)) n.delete("page");
    return n;
  }, { replace: true }), [setSp]);
  const set = useCallback((k, v) => setMany({ [k]: v }), [setMany]);
  const page = Math.max(1, Number(sp.get("page")) || 1);
  return { get, set, setMany, page };
}

/** A text filter that is applied after the admin stops typing. */
export function FilterInput({ value, onChange, ...props }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text === value) return;
    const t = setTimeout(() => onChange(text.trim()), 350);
    return () => clearTimeout(t);
  }, [text, value, onChange]);
  return <Input {...props} value={text} onChange={(e) => setText(e.target.value)} />;
}

/** Search box that updates the filter after the admin stops typing. */
export function SearchBox({ value, onChange, label, className }) {
  return (
    <div className={cn("relative w-full sm:w-64", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-dim" aria-hidden />
      <FilterInput type="search" aria-label={label} placeholder={label} value={value} onChange={onChange} className="h-11 rounded-lg bg-surface pl-9" />
    </div>
  );
}

/** Lists are documented either as an array or as { items }. Anything else is reported, not guessed. */
export function asList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  throw new ApiClientError(200, "UNEXPECTED_RESPONSE", "The server answered with a list shape the API documents do not describe.");
}

/** `footer`: drawn as the bottom strip of a table card (no page count, a line above). */
export function Pager({ page, limit, total, onPage, footer }) {
  const pages = Math.max(1, Math.ceil((total ?? 0) / limit));
  if (!total) return null;
  const from = (page - 1) * limit + 1, to = Math.min(total, page * limit);
  return (
    <nav aria-label="Pagination" className={cn("flex flex-wrap items-center justify-between gap-3 text-sm text-muted", footer ? "border-t border-line-soft px-4 py-3" : "mt-4")}>
      <p className="tabular-nums">{from > total ? `${total} in total` : `${from}–${to} of ${total}`}</p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>{!footer && <ChevronLeft className="size-4" aria-hidden />}Previous</Button>
        {!footer && <span className="tabular-nums">Page {page} of {pages}</span>}
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next{!footer && <ChevronRight className="size-4" aria-hidden />}</Button>
      </div>
    </nav>
  );
}

/** Loading skeleton, error with retry, empty state, or the content. */
export function QueryState({ query, empty, isEmpty, children }) {
  if (query.isPending) return <div aria-busy="true" aria-label="Loading" className="grid gap-2"><Skeleton className="h-11" /><Skeleton className="h-11" /><Skeleton className="h-11" /></div>;
  if (query.isError) return <ErrorState message={errMsg(query.error)} onRetry={() => query.refetch()} />;
  if (isEmpty) return <EmptyState title={empty?.title ?? "Nothing here yet"} action={empty?.action}>{empty?.text}</EmptyState>;
  return children;
}
