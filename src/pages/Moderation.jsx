/** Moderation: titles for review, viewer reviews and viewer reports. Every tab needs moderation.manage. */
import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/ui";
import { api } from "@/lib/client";
import { PageHead, Tabs } from "@/components/ui";
import { useFilters } from "@/components/list";

const TitleQueue = lazy(() => import("@/components/moderation/TitleQueue"));
const Reviews = lazy(() => import("@/components/moderation/Reviews"));
const Reports = lazy(() => import("@/components/moderation/Reports"));

const TABS = [
  ["titles", "Titles for review", "titlesForReview", TitleQueue],
  ["reviews", "Reviews", "flaggedReviews", Reviews],
  ["reports", "Viewer reports", "openViewerReports", Reports],
];

export default function Moderation() {
  const f = useFilters();
  const key = TABS.some(([k]) => k === f.get("tab")) ? f.get("tab") : "titles";
  const summary = useQuery({ queryKey: ["moderation", "summary"], queryFn: api.moderation.summary });
  const Panel = TABS.find(([k]) => k === key)[3];
  // The counts are real zeros when the API says zero; while they load, or if they fail, the tab shows no number.
  const items = TABS.map(([k, label, field]) => [k, <span key={k} className="inline-flex items-center gap-2">{label}{summary.data && <span className="tabular-nums opacity-80" aria-label={`${summary.data[field] ?? 0} ${k === "reviews" ? "flagged" : "waiting"}`}>{summary.data[field] ?? 0}</span>}</span>]);
  return (
    <>
      <PageHead title="Moderation" sub="Review titles before they go out, and handle what viewers flag." />
      <Tabs label="Moderation sections" value={key} onChange={(k) => f.setMany({ tab: k === "titles" ? "" : k, status: "", rating: "", q: "" })} items={items} />
      <Suspense fallback={<Skeleton className="h-60" />}><Panel /></Suspense>
      {summary.data && key === "reviews" && summary.data.hiddenReviews > 0 && <p className="mt-3 text-xs text-dim">{summary.data.hiddenReviews} {summary.data.hiddenReviews === 1 ? "review is" : "reviews are"} hidden from the apps.</p>}
    </>
  );
}
