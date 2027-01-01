/** Shared pieces for the list screens: URL filters, pagination, loading / error / empty states. */
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ApiClientError } from "@/api-client";
import { Button, cn, EmptyState, ErrorState, Input } from "@/ui";
import { errMsg } from "@/lib/client";
import { TableSkeleton } from "@/components/Loaders";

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

/**
 * "1–20 of 184 · Page 1 of 10 · Previous · Next". Placed as the last child of a <Table>, it becomes the table card's
 * bottom strip (`footer`); elsewhere it sits under the content.
 */
export function Pager({ page, limit, total, onPage, footer }) {
  const pages = Math.max(1, Math.ceil((total ?? 0) / limit));
  if (!total) return null;
  const from = (page - 1) * limit + 1, to = Math.min(total, page * limit);
  return (
    <nav aria-label="Pagination" className={cn("flex flex-wrap items-center justify-between gap-3 text-sm text-muted", footer ? "border-t border-line-soft bg-surface px-4 py-3" : "mt-4")}>
      <p className="tabular-nums">{from > total ? `${total} in total` : <><span className="font-medium text-text">{from}–{to}</span> of {total.toLocaleString("en-IN")}</>}</p>
      <div className="flex items-center gap-2">
        {pages > 1 && <span className="mr-1 hidden text-xs tabular-nums text-dim sm:inline">Page {page} of {pages}</span>}
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft className="size-4" aria-hidden />Previous</Button>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next<ChevronRight className="size-4" aria-hidden /></Button>
      </div>
    </nav>
  );
}
Pager.isTableFooter = true;

/**
 * Pages a list that the server sends in full, in the browser. `rows` is the current page; `offset` turns a row's
 * position on the page into its position in the whole list. Goes back to the last page when the list shrinks.
 */
/** Rows per page on every list (server-paged and browser-paged). */
export const PAGE_SIZE = 10;

export function usePage(items, limit = PAGE_SIZE) {
  const [page, setPage] = useState(1);
  const total = items?.length ?? 0;
  const last = Math.max(1, Math.ceil(total / limit));
  const current = Math.min(page, last);
  const offset = (current - 1) * limit;
  return { page: current, setPage, limit, total, offset, rows: (items ?? []).slice(offset, offset + limit), pager: { page: current, limit, total, onPage: setPage } };
}

/** Loading skeleton, error with retry, empty state, or the content. */
export function QueryState({ query, empty, isEmpty, children, loadingRows = 6 }) {
  if (query.isPending) return <TableSkeleton rows={loadingRows} />;
  if (query.isError) return <ErrorState message={errMsg(query.error)} onRetry={() => query.refetch()} />;
  if (isEmpty) return <EmptyState title={empty?.title ?? "Nothing here yet"} action={empty?.action}>{empty?.text}</EmptyState>;
  return children;
}
