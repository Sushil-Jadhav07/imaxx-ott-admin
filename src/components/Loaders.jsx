/**
 * Loading screens: the full-screen logo loader (start-up, signing in) and skeletons shaped like the real pages
 * (lists, forms, the dashboard), so the layout does not jump when the data arrives.
 */
import { useLocation } from "react-router-dom";
import { Skeleton } from "@/ui";
import { LogoCrop } from "@/components/Brand";

/** Full screen: the logo breathing inside a spinning amber ring, the wordmark and an indeterminate bar. */
export function AppLoader({ label = "Loading…" }) {
  return (
    <div role="status" aria-live="polite" className="grid min-h-dvh place-items-center bg-bg p-6">
      <div className="grid justify-items-center gap-6">
        <div className="relative grid size-32 place-items-center">
          <div aria-hidden className="absolute inset-3 animate-pulse rounded-full bg-amber/20 blur-2xl" />
          <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full animate-spin [animation-duration:1.6s]">
            <circle cx="50" cy="50" r="46" fill="none" stroke="var(--color-line)" strokeWidth="2.5" />
            <circle cx="50" cy="50" r="46" fill="none" stroke="var(--color-amber)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="72 217" />
          </svg>
          <div className="animate-[imaxx-breathe_1.8s_ease-in-out_infinite]"><LogoCrop part="icon" height="60px" /></div>
        </div>
        <p aria-hidden className="font-brand text-3xl leading-none tracking-[0.07em]">IMAXX<span className="ml-2 text-amber-ink">ADMIN</span></p>
        <div aria-hidden className="h-1 w-44 overflow-hidden rounded-full bg-surface-3"><div className="h-full w-1/3 rounded-full bg-amber animate-[imaxx-indeterminate_1.2s_ease-in-out_infinite]" /></div>
        <p className="text-xs text-dim">{label}</p>
      </div>
    </div>
  );
}

/** A small logo loader for inside a page or card. */
export function InlineLoader({ label = "Loading…" }) {
  return (
    <div role="status" className="grid place-items-center gap-3 py-16">
      <div className="relative grid size-16 place-items-center">
        <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full animate-spin [animation-duration:1.4s]">
          <circle cx="50" cy="50" r="44" fill="none" stroke="var(--color-line)" strokeWidth="4" />
          <circle cx="50" cy="50" r="44" fill="none" stroke="var(--color-amber)" strokeWidth="4" strokeLinecap="round" strokeDasharray="60 217" />
        </svg>
        <LogoCrop part="icon" height="30px" />
      </div>
      <p className="text-xs text-dim">{label}</p>
    </div>
  );
}

const Card = ({ className = "", children }) => <div className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>{children}</div>;

/** Page title, subtitle and the action button on the right. */
export function HeadSkeleton({ action = true }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="grid gap-2"><Skeleton className="h-9 w-52" /><Skeleton className="h-4 w-72 max-w-[70vw]" /></div>
      {action && <Skeleton className="h-10 w-36 rounded-lg" />}
    </div>
  );
}

/** The table card alone (for lists whose header and filters are already on screen). */
export function TableSkeleton({ rows = 7, thumb = true }) {
  return (
    <div role="status" aria-label="Loading" className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center gap-6 bg-surface-2 px-4 py-3">
        {["w-16", "w-24", "w-14", "w-12"].map((w, i) => <Skeleton key={i} className={`h-3 ${w} ${i === 0 ? "" : i === 1 ? "ml-auto sm:ml-24" : "hidden sm:block"}`} />)}
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-t border-line-soft px-4 py-3.5" style={{ opacity: 1 - i * 0.09 }}>
          {thumb && <Skeleton className="size-10 shrink-0 rounded-lg" />}
          <div className="grid min-w-0 flex-1 gap-2"><Skeleton className="h-3.5" style={{ width: `${38 + ((i * 17) % 30)}%` }} /><Skeleton className="h-3 w-2/3 max-w-xs opacity-70" /></div>
          <Skeleton className="hidden h-3 w-20 sm:block" />
          <Skeleton className="hidden h-5 w-10 rounded-full md:block" />
          <Skeleton className="size-7 shrink-0 rounded-full" />
        </div>
      ))}
      <span className="sr-only">Loading</span>
    </div>
  );
}

/** A whole list page: header, filter card and table. */
export function ListSkeleton({ rows = 7, thumb = true }) {
  return (
    <div aria-busy="true">
      <HeadSkeleton />
      <Card className="mb-4 flex flex-wrap gap-3 p-4"><Skeleton className="h-11 w-full sm:flex-1" /><Skeleton className="h-11 w-44" /></Card>
      <TableSkeleton rows={rows} thumb={thumb} />
    </div>
  );
}

const Fields = ({ n = 6 }) => (
  <div className="grid gap-5 sm:grid-cols-2">
    {Array.from({ length: n }, (_, i) => <div key={i} className={`grid gap-2 ${i === 0 ? "sm:col-span-2" : ""}`}><Skeleton className="h-3 w-24" /><Skeleton className="h-10 rounded-lg" /></div>)}
  </div>
);

/** An editor page: back link, header, form cards on the left and a side panel. */
export function FormSkeleton() {
  return (
    <div role="status" aria-label="Loading" aria-busy="true">
      <Skeleton className="mb-3 h-4 w-20" />
      <HeadSkeleton action={false} />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="grid gap-4">
          <Card><Skeleton className="mb-5 h-5 w-28" /><Fields n={7} /></Card>
          <Card><Skeleton className="mb-5 h-5 w-24" /><div className="flex flex-wrap gap-4"><Skeleton className="aspect-2/3 w-28 rounded-xl" /><Skeleton className="aspect-video w-56 rounded-xl" /><Skeleton className="aspect-video w-44 rounded-xl" /></div></Card>
        </div>
        <Card className="grid gap-4"><Skeleton className="h-5 w-24" /><Skeleton className="h-8 w-32 rounded-full" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-4/5" /><Skeleton className="mt-2 h-11 rounded-lg" /></Card>
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}

/** The Overview: six tiles, two charts, three cards. */
export function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading" aria-busy="true">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-2"><Skeleton className="h-9 w-44" /><Skeleton className="h-4 w-80 max-w-[70vw]" /></div>
        <Skeleton className="h-10 w-80 max-w-full rounded-full" />
      </div>
      <div className="grid gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <Card key={i} className="grid gap-3"><Skeleton className="h-3 w-24" /><Skeleton className="h-8 w-36" /><Skeleton className="h-3 w-28 opacity-70" /></Card>)}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><Skeleton className="h-5 w-48" /><Skeleton className="mt-2 h-3 w-64 opacity-70" /><Skeleton className="mt-6 h-52 rounded-xl" /></Card>
          <Card>
            <Skeleton className="h-5 w-40" /><Skeleton className="mt-2 h-3 w-52 opacity-70" />
            <div className="mt-6 flex h-52 items-end gap-2">{[40, 55, 48, 70, 62, 80, 58, 74, 90, 66, 84, 72].map((h, i) => <Skeleton key={i} className="flex-1 rounded-t-md rounded-b-none" style={{ height: `${h}%` }} />)}</div>
          </Card>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => <Card key={i} className="grid gap-4"><Skeleton className="h-5 w-36" />{Array.from({ length: 4 }, (_, j) => <div key={j} className="grid gap-1.5"><Skeleton className="h-3 w-3/5" /><Skeleton className="h-2 rounded-full" style={{ width: `${90 - j * 18}%` }} /></div>)}</Card>)}
        </div>
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}

/** While a page's code loads: the skeleton that matches where you are going. */
export function RouteSkeleton() {
  const { pathname } = useLocation();
  if (pathname === "/login") return <AppLoader />;
  if (pathname === "/") return <DashboardSkeleton />;
  if (/^\/(content|users|live|creators|transactions|support\/tickets)\/[^/]+$/.test(pathname) || ["/account", "/settings"].includes(pathname)) return <FormSkeleton />;
  return <ListSkeleton />;
}
