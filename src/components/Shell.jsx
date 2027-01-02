import { cancelAllUploads } from "@/lib/uploads";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, Building2, Gem, Inbox, Radio, CircleHelp, Gift, IndianRupee, ShieldAlert, Clapperboard, CreditCard, Film, HardDrive, History, Languages, LayoutDashboard, LayoutTemplate, LogOut, Megaphone, Menu, KeyRound, LifeBuoy, Pin, PinOff, Receipt, Search, Settings, ShieldCheck, ContactRound, Tags, Shapes, TicketPercent, UserRound, Users, UserSquare2, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { Button, ErrorState, ThemeToggle } from "@/ui";
import { Brand } from "./Brand";
import { api, errMsg, useStaff } from "@/lib/client";
import { can } from "@/contracts";
import { refreshPushToken } from "@/lib/staffPush";
import { AppLoader } from "./Loaders";

/** Only modules that exist in the API are listed, in sidebar order. perm: any one of the listed permissions opens the page. */
const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard, perm: ["dashboard.view", "analytics.view", "content.view"], group: "Insights" },
  { href: "/categories", label: "Categories", icon: Tags, perm: ["categories.manage", "content.view"], group: "Catalogue setup" },
  { href: "/languages", label: "Languages", icon: Languages, perm: ["languages.manage", "content.view"], group: "Catalogue setup" },
  { href: "/genres", label: "Genres", icon: Shapes, perm: ["content.view", "content.edit"], group: "Catalogue setup" },
  { href: "/people", label: "People", icon: UserSquare2, perm: "content.view", group: "Catalogue setup" },
  { href: "/content?type=movie", label: "Movies", icon: Film, perm: "content.view", group: "Catalogue" },
  { href: "/content?type=series", label: "Series", icon: Clapperboard, perm: "content.view", group: "Catalogue" },
  { href: "/media", label: "Media library", icon: HardDrive, perm: "content.view", group: "Catalogue" },
  { href: "/home-builder", label: "Home builder", icon: LayoutTemplate, perm: "home.manage", group: "Catalogue" },
  { href: "/moderation", label: "Moderation", icon: ShieldAlert, perm: "moderation.manage", group: "Community" },
  { href: "/creators", label: "Creators", icon: Building2, perm: ["creators.view", "creators.manage"], group: "Community" },
  { href: "/live", label: "Live events", icon: Radio, perm: ["live.view", "live.manage"], group: "Community" },
  { href: "/transactions", label: "Transactions", icon: Receipt, perm: "transactions.view", group: "Money" },
  { href: "/rewards", label: "Rewards & referrals", icon: Gift, perm: ["rewards.view", "rewards.manage"], group: "Money" },
  { href: "/store", label: "My Store", icon: Gem, perm: ["rewards.view", "rewards.manage"], group: "Money" },
  { href: "/plans", label: "Plans", icon: CreditCard, perm: "plans.manage", group: "Money" },
  { href: "/pricing", label: "Title pricing", icon: IndianRupee, perm: "pricing.manage", group: "Money" },
  { href: "/coupons", label: "Coupons", icon: TicketPercent, perm: "coupons.manage", group: "Money" },
  { href: "/ads", label: "Ads", icon: Megaphone, perm: "ads.manage", group: "Money" },
  { href: "/support/tickets", label: "Support tickets", icon: LifeBuoy, perm: "support.view", group: "Support" },
  { href: "/support/faqs", label: "FAQs", icon: CircleHelp, perm: ["support.view", "faqs.manage"], group: "Support" },
  { href: "/support/notifications", label: "Notifications", icon: Bell, perm: "notifications.send", group: "Support" },
  { href: "/enquiries", label: "Website enquiries", icon: Inbox, perm: ["enquiries.view", "enquiries.manage"], group: "Support" },
  { href: "/users", label: "Users", icon: ContactRound, perm: "users.view", group: "Customers" },
  { href: "/user-access", label: "User access", icon: KeyRound, perm: "users.view", group: "Customers" },
  { href: "/staff", label: "Staff", icon: Users, perm: "staff.view", group: "Administration" },
  { href: "/roles", label: "Roles", icon: ShieldCheck, perm: "staff.view", group: "Administration" },
  { href: "/audit", label: "Audit log", icon: History, perm: "audit.view", group: "Administration" },
  { href: "/settings", label: "Settings", icon: Settings, perm: ["settings.view", "settings.manage"], group: "System" },
];
/** Not in the sidebar (the avatar opens it), but found by the page search. */
const ACCOUNT = { href: "/account", label: "My account", icon: UserRound, perm: null, group: "Account" };
const PIN_KEY = "imaxx-admin-sidebar-pinned";
const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";
const readPinned = () => { try { return localStorage.getItem(PIN_KEY) === "1"; } catch { return false; } };
/** The first page this admin may open (used after sign-in and for denied pages); My account is open to everyone. */
export const firstAllowed = (me) => NAV.find((n) => can(me, n.perm))?.href ?? ACCOUNT.href;

/** Top-bar search over the pages this admin can open. Ctrl/Cmd+K focuses it; arrows move, Enter opens, Esc closes. */
function PageSearch({ pages }) {
  const navigate = useNavigate(); const { pathname } = useLocation();
  const [q, setQ] = useState(""); const [open, setOpen] = useState(false); const [at, setAt] = useState(0);
  const input = useRef(null); const root = useRef(null);
  useEffect(() => { setQ(""); setOpen(false); }, [pathname]);
  useEffect(() => {
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); input.current?.focus(); setOpen(true); } };
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    window.addEventListener("keydown", onKey); document.addEventListener("pointerdown", away);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", away); };
  }, []);
  const term = q.trim().toLowerCase();
  const found = term ? pages.filter((p) => p.label.toLowerCase().includes(term) || p.group.toLowerCase().includes(term)) : pages;
  const go = (p) => { if (!p) return; navigate(p.href); setOpen(false); setQ(""); input.current?.blur(); };
  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setAt((i) => Math.min(i + 1, found.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); go(found[at]); }
    else if (e.key === "Escape") { setOpen(false); input.current?.blur(); }
  };
  const listId = "page-search-results";
  return (
    <div ref={root} className="relative w-full max-w-md">
      <label className="flex h-10 items-center gap-2 rounded-full border border-line-soft bg-surface px-3.5 text-sm text-dim transition-colors focus-within:border-amber/60 focus-within:text-text">
        <Search className="size-4 shrink-0" aria-hidden />
        <input ref={input} value={q} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-label="Search pages"
          aria-activedescendant={open && found[at] ? `page-search-${at}` : undefined} placeholder="Search pages…"
          onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }} onKeyDown={onKeyDown}
          className="min-w-0 flex-1 bg-transparent text-text outline-none placeholder:text-dim" />
        {q ? <button type="button" aria-label="Clear search" onClick={() => { setQ(""); input.current?.focus(); }} className="grid size-6 place-items-center rounded-full hover:bg-surface-3"><X className="size-3.5" /></button>
          : <kbd className="hidden rounded border border-line px-1.5 text-[10px] text-dim sm:inline">Ctrl K</kbd>}
      </label>
      {open && (
        <ul id={listId} role="listbox" aria-label="Pages" className="scrollbar-none absolute inset-x-0 top-12 z-50 max-h-96 overflow-y-auto rounded-2xl border border-line bg-surface-2 p-1.5 shadow-pop">
          {found.length ? found.map((p, i) => (
            <li key={p.href} id={`page-search-${i}`} role="option" aria-selected={i === at}>
              <button type="button" onMouseEnter={() => setAt(i)} onClick={() => go(p)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm ${i === at ? "bg-amber/15 text-text" : "text-muted"}`}>
                <p.icon className={`size-4 shrink-0 ${i === at ? "text-amber-ink" : "text-dim"}`} aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium">{p.label}</span>
                <span className="shrink-0 text-xs text-dim">{p.group}</span>
              </button>
            </li>
          )) : <li className="px-3 py-6 text-center text-sm text-dim">No page called “{q.trim()}”.</li>}
        </ul>
      )}
    </div>
  );
}
const permForPath = (path) => {
  if (path === "/") return NAV[0].perm;
  return NAV.find((n) => n.href !== "/" && (path === n.href.split("?")[0] || path.startsWith(n.href.split("?")[0] + "/")))?.perm ?? null;
};

export function Shell({ children }) {
  const { pathname: path, search } = useLocation(); const navigate = useNavigate(); const qc = useQueryClient();
  const { me, loading, signedIn, error, refetch } = useStaff();
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(readPinned); // desktop: keep the sidebar open instead of opening on hover
  useEffect(() => { try { localStorage.setItem(PIN_KEY, pinned ? "1" : "0"); } catch { /* storage blocked */ } }, [pinned]);
  // Desktop hover: open after a short pause (so passing the mouse across does nothing), close a little after leaving.
  const [hover, setHover] = useState(false); const hoverTimer = useRef(null);
  const hoverTo = (on) => { clearTimeout(hoverTimer.current); hoverTimer.current = setTimeout(() => setHover(on), on ? 120 : 180); };
  useEffect(() => () => clearTimeout(hoverTimer.current), []);
  const isLogin = path === "/login";
  const hasSession = api.hasSession();
  useEffect(() => { if (!isLogin && !hasSession) navigate("/login", { replace: true }); }, [isLogin, hasSession, navigate]);
  useEffect(() => setOpen(false), [path]);
  // A new sign-in is a new session: re-register this browser for staff push if it was turned on here.
  useEffect(() => { if (signedIn) refreshPushToken(); }, [signedIn]);
  const signOut = async () => {
    try { await api.auth.logout(); } catch { /* the tokens are cleared either way */ }
    cancelAllUploads(); qc.clear(); navigate("/login", { replace: true });
  };
  if (isLogin) return <main id="main">{children}</main>;
  if (error) return <div className="mx-auto max-w-xl p-8"><ErrorState message={errMsg(error)} onRetry={() => refetch()} /><Button variant="ghost" size="sm" className="mt-3" onClick={signOut}><LogOut className="size-4" aria-hidden />Sign out</Button></div>;
  if (loading || !signedIn || !me) return <AppLoader label="Loading your dashboard…" />;
  const items = NAV.filter((n) => can(me, n.perm));
  const groups = [...new Set(items.map((i) => i.group))];
  const need = permForPath(path);
  const cur = (href) => { const [p, q] = href.split("?"); return p === "/" ? path === "/" : path.startsWith(p) && (!q || search.includes(q)); };
  const initials = me.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const avatar = (size) => <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-amber text-sm font-bold text-on-amber ${size}`}>{initials}</span>;
  /**
   * The whole sidebar: logo, grouped links, and who is signed in. On desktop it is an icon strip that opens while
   * hovered or focused (labels fade in), unless pinned open. The phone drawer always shows it open.
   */
  const expanded = pinned || hover;
  const sidebar = (phone) => {
    const wide = phone || expanded;
    // Hidden while the strip is closed; fades in as it opens (after the width has started to grow).
    const fade = `transition-opacity ${wide ? "opacity-100 duration-300 delay-100" : "opacity-0 duration-150"}`;
    return (
      <div className="flex h-full flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line-soft pl-4 pr-3">
          <Link to="/" aria-label="IMAXX Admin home" className="rounded-md"><Brand wordClassName={fade} /></Link>
          {phone
            ? <button aria-label="Close menu" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-text"><X className="size-5" /></button>
            : <button type="button" aria-label={pinned ? "Unpin the sidebar" : "Keep the sidebar open"} aria-pressed={pinned} title={pinned ? "Unpin" : "Keep open"} onClick={() => setPinned((p) => !p)}
                className={`grid size-8 shrink-0 place-items-center rounded-lg transition-colors ${pinned ? "bg-amber/15 text-amber-ink" : "text-dim hover:bg-surface-2 hover:text-text"} ${fade}`}>{pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}</button>}
        </div>
        <nav aria-label="Admin sections" className="scrollbar-none grid flex-1 content-start gap-5 overflow-y-auto overflow-x-hidden px-[15px] py-5">
          {groups.map((g) => (
            <div key={g}>
              <p className={`truncate whitespace-nowrap px-0.5 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-dim ${fade}`}>{g}</p>
              <ul className="grid gap-0.5">{items.filter((i) => i.group === g).map((i) => {
                const on = cur(i.href);
                return (
                  <li key={i.href}>
                    <Link to={i.href} aria-current={on ? "page" : undefined} title={wide ? undefined : i.label}
                      className={`group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors ${on ? "bg-amber/12 font-semibold text-text" : "text-muted hover:bg-surface-2 hover:text-text"}`}>
                      {on && <span aria-hidden className="absolute inset-y-2 -left-[15px] w-1 rounded-r-full bg-amber" />}
                      <i.icon className={`size-[18px] shrink-0 ${on ? "text-amber-ink" : "text-dim group-hover:text-text"}`} aria-hidden />
                      <span className={`truncate whitespace-nowrap ${fade}`}>{i.label}</span>
                    </Link>
                  </li>
                );
              })}</ul>
            </div>
          ))}
        </nav>
        <div className="shrink-0 border-t border-line-soft px-3 py-3">
          <div className="flex items-center gap-3 rounded-xl bg-surface p-1.5">
            {avatar("size-9")}
            <Link to="/account" className={`min-w-0 flex-1 whitespace-nowrap text-sm leading-tight hover:text-amber-ink ${fade}`}><span className="block truncate font-medium" data-testid="staff-name">{me.name}</span><span className="block truncate text-xs text-dim">{me.role.name}</span></Link>
            <button type="button" aria-label="Sign out" title="Sign out" onClick={signOut} className={`grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-bad/12 hover:text-bad ${fade}`}><LogOut className="size-[18px]" /></button>
          </div>
        </div>
      </div>
    );
  };
  return (
    <div className={`min-h-dvh lg:grid lg:transition-[grid-template-columns] lg:duration-300 lg:ease-[cubic-bezier(0.22,1,0.36,1)] ${expanded ? "lg:grid-cols-[16.5rem_minmax(0,1fr)]" : "lg:grid-cols-[4.5rem_minmax(0,1fr)]"}`}>
      {/* Desktop: the column itself grows and shrinks, so every page narrows or widens with the sidebar. */}
      <aside className="sticky top-0 z-40 hidden h-dvh overflow-hidden border-r border-line-soft bg-sidebar lg:block"
        onMouseEnter={() => hoverTo(true)} onMouseLeave={() => hoverTo(false)}
        onFocus={(e) => { if (e.target.matches(":focus-visible")) hoverTo(true); }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) hoverTo(false); }}>
        <div className="h-full w-[16.5rem]">{sidebar(false)}</div>
      </aside>
      {/* Phone: stays mounted so the drawer can slide in and out. */}
      <div className={`fixed inset-0 z-40 lg:hidden ${open ? "" : "pointer-events-none"}`} inert={!open || undefined}>
        <button aria-label="Close menu" tabIndex={-1} className={`absolute inset-0 bg-black/70 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} onClick={() => setOpen(false)} />
        <div className={`absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-line-soft bg-sidebar shadow-pop transition-transform duration-300 ${EASE} ${open ? "translate-x-0" : "-translate-x-full"}`}>{sidebar(true)}</div>
      </div>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line-soft bg-bg/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-md hover:bg-surface-2 lg:hidden"><Menu className="size-5" /></button>
          <Link to="/" aria-label="IMAXX Admin home" className="hidden rounded-md sm:block lg:hidden"><Brand /></Link>
          <PageSearch pages={[...items, ACCOUNT]} />
          <div className="ml-auto flex shrink-0 items-center gap-3">
            <ThemeToggle />
            <Link to="/account" aria-label={`My account: ${me.name}, ${me.role.name}`} className="flex items-center gap-2.5 rounded-full hover:bg-surface-2 md:py-1 md:pl-1 md:pr-3">
              {avatar("size-8")}
              <span className="hidden text-sm leading-tight md:block"><span className="block font-medium">{me.name}</span><span className="block text-xs text-dim">{me.role.name}</span></span>
            </Link>
          </div>
        </header>
        <main id="main" className="min-w-0 p-4 sm:p-6 lg:p-8">
          {need && !can(me, need) ? <div className="mx-auto max-w-lg py-16"><ErrorState title="You do not have access to this page" message={`The ${me.role.name} role does not include this page. Ask a Super admin to change your role.`} /><Link to={firstAllowed(me)} className="mt-4 inline-block text-amber-ink hover:underline">Go to a page you can open</Link></div> : children}
        </main>
      </div>
    </div>
  );
}
