/** The three Support pages. Each tab has its own permission: an admin who has just one still opens that one. */
import { Link, useLocation } from "react-router-dom";
import { useStaff } from "@/lib/client";

export const SUPPORT_TABS = [
  { href: "/support/tickets", label: "Support tickets", perm: "support.view" },
  { href: "/support/faqs", label: "FAQs", perm: ["support.view", "faqs.manage"] },
  { href: "/support/notifications", label: "Notifications", perm: "notifications.send" },
];

export function SupportTabs() {
  const { can } = useStaff(); const { pathname } = useLocation();
  const tabs = SUPPORT_TABS.filter((t) => can(t.perm));
  return (
    <nav aria-label="Support sections" className="mb-5 flex flex-wrap gap-2">
      {tabs.map((t) => {
        const on = pathname === t.href || pathname.startsWith(`${t.href}/`);
        return <Link key={t.href} to={t.href} aria-current={on ? "page" : undefined} className={`inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium ${on ? "border-amber bg-amber/15 text-amber-ink" : "border-line text-muted hover:text-text"}`}>{t.label}</Link>;
      })}
    </nav>
  );
}
