import { cancelAllUploads } from "@/lib/uploads";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, Building2, Radio, CircleHelp, Gift, IndianRupee, ShieldAlert, Clapperboard, CreditCard, Film, HardDrive, History, Languages, LayoutDashboard, LayoutTemplate, LogOut, Megaphone, Menu, KeyRound, LifeBuoy, Receipt, Settings, ShieldCheck, ContactRound, Tags, Shapes, TicketPercent, UserRound, Users, UserSquare2, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { Button, ErrorState, Skeleton, ThemeToggle } from "@/ui";
import { Brand } from "./Brand";
import { api, errMsg, useStaff } from "@/lib/client";
import { can } from "@/contracts";
import { refreshPushToken } from "@/lib/staffPush";

/** Only modules that exist in the API are listed. perm: any one of the listed permissions opens the page. */
const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard, perm: ["dashboard.view", "analytics.view", "content.view"], group: "Insights" },
  { href: "/content?type=movie", label: "Movies", icon: Film, perm: "content.view", group: "Catalogue" },
  { href: "/content?type=series", label: "Series", icon: Clapperboard, perm: "content.view", group: "Catalogue" },
  { href: "/media", label: "Media library", icon: HardDrive, perm: "content.view", group: "Catalogue" },
  { href: "/home-builder", label: "Home builder", icon: LayoutTemplate, perm: "home.manage", group: "Catalogue" },
  { href: "/categories", label: "Categories", icon: Tags, perm: ["categories.manage", "content.view"], group: "Catalogue setup" },
  { href: "/languages", label: "Languages", icon: Languages, perm: ["languages.manage", "content.view"], group: "Catalogue setup" },
  { href: "/genres", label: "Genres", icon: Shapes, perm: ["content.view", "content.edit"], group: "Catalogue setup" },
  { href: "/people", label: "People", icon: UserSquare2, perm: "content.view", group: "Catalogue setup" },
  { href: "/moderation", label: "Moderation", icon: ShieldAlert, perm: "moderation.manage", group: "Community" },
  { href: "/creators", label: "Creators", icon: Building2, perm: ["creators.view", "creators.manage"], group: "Community" },
  { href: "/live", label: "Live events", icon: Radio, perm: ["live.view", "live.manage"], group: "Community" },
  { href: "/users", label: "Users", icon: ContactRound, perm: "users.view", group: "Customers" },
  { href: "/user-access", label: "User access", icon: KeyRound, perm: "users.view", group: "Customers" },
  { href: "/transactions", label: "Transactions", icon: Receipt, perm: "transactions.view", group: "Money" },
  { href: "/rewards", label: "Rewards & referrals", icon: Gift, perm: ["rewards.view", "rewards.manage"], group: "Money" },
  { href: "/plans", label: "Plans", icon: CreditCard, perm: "plans.manage", group: "Money" },
  { href: "/pricing", label: "Title pricing", icon: IndianRupee, perm: "pricing.manage", group: "Money" },
  { href: "/coupons", label: "Coupons", icon: TicketPercent, perm: "coupons.manage", group: "Money" },
  { href: "/ads", label: "Ads", icon: Megaphone, perm: "ads.manage", group: "Money" },
  { href: "/support/tickets", label: "Support tickets", icon: LifeBuoy, perm: "support.view", group: "Support" },
  { href: "/support/faqs", label: "FAQs", icon: CircleHelp, perm: ["support.view", "faqs.manage"], group: "Support" },
  { href: "/support/notifications", label: "Notifications", icon: Bell, perm: "notifications.send", group: "Support" },
  { href: "/staff", label: "Staff", icon: Users, perm: "staff.view", group: "Administration" },
  { href: "/roles", label: "Roles", icon: ShieldCheck, perm: "staff.view", group: "Administration" },
  { href: "/audit", label: "Audit log", icon: History, perm: "audit.view", group: "Administration" },
  { href: "/settings", label: "Settings", icon: Settings, perm: ["settings.view", "settings.manage"], group: "System" },
  { href: "/account", label: "My account", icon: UserRound, perm: null, group: "You" },
];
/** The first page this admin may open (used after sign-in and for denied pages). */
export const firstAllowed = (me) => NAV.find((n) => can(me, n.perm)).href;
const permForPath = (path) => {
  if (path === "/") return NAV[0].perm;
  return NAV.find((n) => n.href !== "/" && (path === n.href.split("?")[0] || path.startsWith(n.href.split("?")[0] + "/")))?.perm ?? null;
};

export function Shell({ children }) {
  const { pathname: path, search } = useLocation(); const navigate = useNavigate(); const qc = useQueryClient();
  const { me, loading, signedIn, error, refetch } = useStaff();
  const [open, setOpen] = useState(false);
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
  if (loading || !signedIn || !me) return <div className="p-8"><Skeleton className="h-10 w-64" /><Skeleton className="mt-4 h-72" /></div>;
  const items = NAV.filter((n) => can(me, n.perm));
  const groups = [...new Set(items.map((i) => i.group))];
  const need = permForPath(path);
  const cur = (href) => { const [p, q] = href.split("?"); return p === "/" ? path === "/" : path.startsWith(p) && (!q || search.includes(q)); };
  const nav = (
    <nav aria-label="Admin sections" className="grid gap-5">
      {groups.map((g) => (
        <div key={g}><p className="px-3 pb-1 text-xs font-semibold text-dim">{g}</p>
          <ul className="grid gap-0.5">{items.filter((i) => i.group === g).map((i) => (
            <li key={i.href}><Link to={i.href} aria-current={cur(i.href) ? "page" : undefined} className={`flex h-10 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors ${cur(i.href) ? "bg-amber/20 font-semibold text-amber-ink" : "text-muted hover:bg-text/6 hover:text-text"}`}><i.icon className="size-[18px]" aria-hidden />{i.label}</Link></li>))}</ul></div>))}
    </nav>
  );
  const initials = me.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-sidebar/95 px-4 backdrop-blur lg:px-6">
        <button aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-md hover:bg-text/10 lg:hidden"><Menu className="size-5" /></button>
        <Link to="/" aria-label="IMAXX Admin home" className="rounded-md"><Brand /></Link>
        <div className="ml-auto flex items-center gap-3">
          <ThemeToggle />
          <Link to="/account" aria-label={`My account: ${me.name}, ${me.role.name}`} className="flex items-center gap-2.5 rounded-lg hover:bg-text/6 md:px-1.5 md:py-1">
            <span aria-hidden className="grid size-9 place-items-center rounded-full bg-amber/20 text-sm font-bold text-amber-ink">{initials}</span>
            <span className="hidden text-sm leading-tight md:block"><span className="block font-medium">{me.name}</span><span className="block text-xs text-dim">{me.role.name}</span></span>
          </Link>
        </div>
      </header>
      {open && <div className="fixed inset-0 z-40 lg:hidden"><button aria-label="Close menu" className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} /><div className="scrollbar-none absolute inset-y-0 left-0 w-72 overflow-y-auto border-r border-line bg-sidebar p-4"><button aria-label="Close menu" onClick={() => setOpen(false)} className="mb-3 grid size-9 place-items-center rounded-md hover:bg-text/10"><X className="size-5" /></button>{nav}
        <Button variant="ghost" size="sm" className="mt-6" onClick={signOut}><LogOut className="size-4" aria-hidden />Sign out</Button></div></div>}
      <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="scrollbar-none sticky top-16 hidden h-[calc(100dvh-4rem)] overflow-y-auto border-r border-line bg-sidebar p-4 lg:block">
          {nav}
          <div className="mt-8 border-t border-line pt-4 text-sm"><p className="px-3 font-medium" data-testid="staff-name">{me.name}</p><p className="px-3 text-xs text-dim">{me.role.name}</p>
            <Button variant="ghost" size="sm" className="mt-2" onClick={signOut}><LogOut className="size-4" aria-hidden />Sign out</Button></div>
        </aside>
        <main id="main" className="min-w-0 p-4 sm:p-6 lg:p-8">
          {need && !can(me, need) ? <div className="mx-auto max-w-lg py-16"><ErrorState title="You do not have access to this page" message={`The ${me.role.name} role does not include this page. Ask a Super admin to change your role.`} /><Link to={firstAllowed(me)} className="mt-4 inline-block text-amber-ink hover:underline">Go to a page you can open</Link></div> : children}
        </main>
      </div>
    </div>
  );
}
