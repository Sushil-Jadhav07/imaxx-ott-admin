import { lazy, Suspense, useEffect } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { Providers } from "@/components/Providers";
import { Shell, firstAllowed } from "@/components/Shell";
import { ErrorState, Notice, buttonClass } from "@/ui";
import { API_BASE_URL, useStaff } from "@/lib/client";
import { can } from "@/contracts";
import { SUPPORT_TABS } from "@/components/support/SupportTabs";
import { RouteSkeleton } from "@/components/Loaders";

const Login = lazy(() => import("@/pages/Login"));
const Overview = lazy(() => import("@/pages/Overview"));
const Account = lazy(() => import("@/pages/Account"));
const Titles = lazy(() => import("@/pages/Titles"));
const TitleEditor = lazy(() => import("@/pages/TitleEditor"));
const Media = lazy(() => import("@/pages/Media"));
const Taxonomy = lazy(() => import("@/pages/Taxonomy"));
const People = lazy(() => import("@/pages/People"));
const Audit = lazy(() => import("@/pages/Audit"));
const Roles = lazy(() => import("@/pages/Roles"));
const Staff = lazy(() => import("@/pages/Staff"));
const HomeBuilder = lazy(() => import("@/pages/HomeBuilder"));
const Plans = lazy(() => import("@/pages/Plans"));
const Coupons = lazy(() => import("@/pages/Coupons"));
const Ads = lazy(() => import("@/pages/Ads"));
const Users = lazy(() => import("@/pages/Users"));
const UserDetail = lazy(() => import("@/pages/UserDetail"));
const UserAccess = lazy(() => import("@/pages/UserAccess"));
const Pricing = lazy(() => import("@/pages/Pricing"));
const Settings = lazy(() => import("@/pages/Settings"));
const SupportTickets = lazy(() => import("@/pages/SupportTickets"));
const TicketDetail = lazy(() => import("@/pages/TicketDetail"));
const Faqs = lazy(() => import("@/pages/Faqs"));
const Notifications = lazy(() => import("@/pages/Notifications"));
const Moderation = lazy(() => import("@/pages/Moderation"));
const Rewards = lazy(() => import("@/pages/Rewards"));
const Store = lazy(() => import("@/pages/Store"));
const Enquiries = lazy(() => import("@/pages/Enquiries"));
const Creators = lazy(() => import("@/pages/Creators"));
const Live = lazy(() => import("@/pages/Live"));
const LiveDetail = lazy(() => import("@/pages/LiveDetail"));
const CreatorDetail = lazy(() => import("@/pages/CreatorDetail"));
const Transactions = lazy(() => import("@/pages/Transactions"));
const TransactionDetail = lazy(() => import("@/pages/TransactionDetail"));

/** Sets the tab title: "<page> | IMAXX Admin", or plain "IMAXX Admin" when no page title is given. */
function Page({ title, children }) {
  useEffect(() => { document.title = title ? `${title} | IMAXX Admin` : "IMAXX Admin"; }, [title]);
  return children;
}
const page = (title, el) => <Page title={title}>{el}</Page>;

function NotFound() {
  const { me } = useStaff();
  return (
    <Page title="Page not found">
      <div className="mx-auto max-w-lg py-16">
        <ErrorState title="Page not found" message="This page does not exist in the admin dashboard." />
        <Link to={me ? firstAllowed(me) : "/"} className={buttonClass("secondary", "md", "mt-4")}>Back to the dashboard</Link>
      </div>
    </Page>
  );
}

/** /support has no page of its own: it opens the first tab this admin may use. */
function SupportHome() {
  const { me } = useStaff();
  const tab = SUPPORT_TABS.find((t) => can(me, t.perm));
  return tab ? <Navigate to={tab.href} replace /> : <NotFound />;
}

function NotConfigured() {
  return (
    <main className="mx-auto max-w-lg p-6 pt-24">
      <Notice tone="warn" title="API not configured">
        <p>This build has no API address. Set <code className="rounded bg-surface-3 px-1">VITE_API_BASE_URL</code> in <code className="rounded bg-surface-3 px-1">.env</code> (see <code className="rounded bg-surface-3 px-1">.env.example</code>), then run <code className="rounded bg-surface-3 px-1">npm run dev</code> or <code className="rounded bg-surface-3 px-1">npm run build</code> again.</p>
      </Notice>
    </main>
  );
}

export function App() {
  if (!API_BASE_URL) return <NotConfigured />;
  return (
    <Providers>
      <Shell>
        <Suspense fallback={<RouteSkeleton />}>
          <Routes>
            <Route path="/login" element={page("Sign in", <Login />)} />
            <Route path="/" element={page("Overview", <Overview />)} />
            <Route path="/account" element={page("My account", <Account />)} />
            <Route path="/staff" element={page("Staff", <Staff />)} />
            <Route path="/roles" element={page("Roles", <Roles />)} />
            <Route path="/audit" element={page("Audit log", <Audit />)} />
            <Route path="/categories" element={page("Categories", <Taxonomy kind="categories" />)} />
            <Route path="/languages" element={page("Languages", <Taxonomy kind="languages" />)} />
            <Route path="/genres" element={page("Genres", <Taxonomy kind="genres" />)} />
            <Route path="/people" element={page("People", <People />)} />
            <Route path="/content" element={page("Catalogue", <Titles />)} />
            <Route path="/content/:id" element={page("Edit title", <TitleEditor />)} />
            <Route path="/media" element={page("Media library", <Media />)} />
            <Route path="/home-builder" element={page("Home builder", <HomeBuilder />)} />
            <Route path="/plans" element={page("Plans", <Plans />)} />
            <Route path="/coupons" element={page("Coupons", <Coupons />)} />
            <Route path="/ads" element={page("Ads", <Ads />)} />
            <Route path="/users" element={page("Users", <Users />)} />
            <Route path="/users/:id" element={page("User", <UserDetail />)} />
            <Route path="/user-access" element={page("User access", <UserAccess />)} />
            <Route path="/transactions" element={page("Transactions", <Transactions />)} />
            <Route path="/transactions/:id" element={page("Payment", <TransactionDetail />)} />
            <Route path="/moderation" element={page("Moderation", <Moderation />)} />
            <Route path="/rewards" element={page("Rewards & referrals", <Rewards />)} />
            <Route path="/store" element={page("My Store", <Store />)} />
            <Route path="/enquiries" element={page("Website enquiries", <Enquiries />)} />
            <Route path="/creators" element={page("Creators", <Creators />)} />
            <Route path="/creators/:id" element={page("Creator", <CreatorDetail />)} />
            <Route path="/live" element={page("Live events", <Live />)} />
            <Route path="/live/:id" element={page("Live event", <LiveDetail />)} />
            <Route path="/pricing" element={page("Title pricing", <Pricing />)} />
            <Route path="/settings" element={page("Settings", <Settings />)} />
            <Route path="/support" element={<SupportHome />} />
            <Route path="/support/tickets" element={page("Support tickets", <SupportTickets />)} />
            <Route path="/support/tickets/:id" element={page("Support ticket", <TicketDetail />)} />
            <Route path="/support/faqs" element={page("FAQs", <Faqs />)} />
            <Route path="/support/notifications" element={page("Notifications", <Notifications />)} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </Shell>
    </Providers>
  );
}
