import type {
  AuditEntry, Banner, Campaign, Coupon, Creator, Episode, HomeConfig, LiveEvent, MediaAsset, Permission, Plan, Report, Review, Role, Staff, SubtitleTrack, SuspiciousFlag, Ticket, Title, TitleInput,
  Transaction, User, Profile, Device, Subscription, Entitlement,
} from "../contracts";
import { makeRequester, qs, type ClientOptions } from "./core";

export type AdminTitle = Title & { creatorName?: string; episodeCount: number };
export type AdminMedia = MediaAsset & { usedBy: number; subtitles: SubtitleTrack[] };
export interface Analytics {
  range: { from?: string; to?: string };
  kpis: { revenue: number; transactions: number; activeSubscribers: number; newSubscribers: number; cancellations: number; watchHours: number; referrals: number; qualifiedReferrals: number; refunds: number };
  series: { date: string; revenue: number; watchHours: number }[];
  topTitles: { id: string; name: string; type: "movie" | "series"; poster: string; hours: number; views: number }[];
  planMix: { planId: string; name: string; count: number }[];
  referralFunnel: { invited: number; verified: number; qualified: number };
}
export type AdminMe = { signedIn: false } | { signedIn: true; staff: Staff; role: Role; permissions: Permission[]; creator?: Creator };
export interface ModerationQueue {
  titles: (Title & { creatorName?: string; problems: string[] })[]; reviews: (Review & { titleName?: string })[];
  reports: (Report & { targetName?: string; reporter?: string })[];
}

export function createAdminApi(o: ClientOptions = {}) {
  const r = makeRequester(o);
  const base = (o.baseUrl ?? "") + "/api/demo";
  return {
    login: (b: { email: string; password: string }) => r<{ ok: true }>("POST", "auth/login", b),
    logout: () => r<{ ok: true }>("POST", "auth/logout"),
    getMe: () => r<AdminMe>("GET", "me"),
    getAnalytics: (q: { from?: string; to?: string }) => r<Analytics>("GET", `analytics${qs(q)}`),
    exportUrl: (report: string, q: { from?: string; to?: string }) => `${base}/analytics/export${qs({ report, ...q })}`,
    // content
    listTitles: (q: { type?: string; status?: string; q?: string }) => r<{ items: AdminTitle[]; total: number }>("GET", `titles${qs(q)}`),
    getTitle: (id: string) => r<{ title: Title; episodes: Episode[]; problems: string[]; subtitles: SubtitleTrack[] }>("GET", `titles/${id}`),
    createTitle: (b: Partial<TitleInput>) => r<Title>("POST", "titles", b),
    updateTitle: (id: string, b: Record<string, unknown>) => r<Title>("PATCH", `titles/${id}`, b),
    publishTitle: (id: string) => r<{ status: string; message: string }>("POST", `titles/${id}/publish`),
    scheduleTitle: (id: string, publishAt: string) => r<{ status: string }>("POST", `titles/${id}/schedule`, { publishAt }),
    unpublishTitle: (id: string, reason: string) => r<{ status: string }>("POST", `titles/${id}/unpublish`, { reason }),
    deleteTitle: (id: string) => r<{ ok: true }>("DELETE", `titles/${id}`),
    createEpisode: (titleId: string, b: Partial<Episode>) => r<Episode>("POST", `titles/${titleId}/episodes`, b),
    updateEpisode: (id: string, b: Partial<Episode>) => r<Episode>("PATCH", `episodes/${id}`, b),
    deleteEpisode: (id: string) => r<{ ok: true }>("DELETE", `episodes/${id}`),
    tmdbSearch: (q: string) => r<{ source: "tmdb" | "fixture"; note?: string; items: { externalId: string; name: string; synopsis: string; year: number; genres: string[]; language: string; posterUrl?: string; backdropUrl?: string; type: "movie" | "series" }[] }>("GET", `tmdb/search${qs({ q })}`),
    // media
    listMedia: () => r<{ items: AdminMedia[] }>("GET", "media"),
    uploadMedia: (form: FormData) => r<MediaAsset & { url?: string }>("POST", "media/upload", form),
    linkMedia: (b: { url: string; name?: string }) => r<MediaAsset>("POST", "media/validate-url", b),
    deleteMedia: (id: string) => r<{ ok: true }>("DELETE", `media/${id}`),
    generateSubtitles: (b: { mediaId: string; lang: string }) => r<SubtitleTrack>("POST", "subtitles/generate", b),
    importSubtitles: (b: { mediaId: string; lang: string; vtt: string }) => r<SubtitleTrack>("POST", "subtitles/import", b),
    saveSubtitles: (id: string, cues: SubtitleTrack["cues"]) => r<SubtitleTrack>("PATCH", `subtitles/${id}`, { cues }),
    approveSubtitles: (id: string) => r<SubtitleTrack>("POST", `subtitles/${id}/approve`),
    deleteSubtitles: (id: string) => r<{ ok: true }>("DELETE", `subtitles/${id}`),
    // home
    getHome: () => r<{ config: HomeConfig; banners: Banner[]; titles: { id: string; name: string }[]; genres: string[] }>("GET", "home-config"),
    saveHome: (b: { config: HomeConfig; banners: Banner[] }) => r<{ ok: true }>("PUT", "home-config", b),
    // moderation
    getModeration: () => r<ModerationQueue>("GET", "moderation"),
    moderateTitle: (id: string, b: { action: "approve" | "reject"; reason: string }) => r<{ ok: true }>("POST", `moderation/title/${id}`, b),
    moderateReview: (id: string, b: { action: "approve" | "hide"; reason: string }) => r<{ ok: true }>("POST", `moderation/review/${id}`, b),
    moderateReport: (id: string, b: { action: "action" | "dismiss"; reason: string }) => r<{ ok: true }>("POST", `moderation/report/${id}`, b),
    // creators & live
    getCreators: () => r<{ items: (Creator & { stats: { titles: number; published: number; submitted: number; watchHours: number; views: number; liveStreams: number; peakViewers: number } })[] }>("GET", "creators"),
    setCreatorStatus: (id: string, b: { status: "pending" | "approved" | "suspended"; reason: string }) => r<Creator>("PATCH", `creators/${id}`, b),
    getLive: () => r<{ items: (LiveEvent & { creatorName?: string })[]; creators: Creator[]; media: { id: string; name: string }[] }>("GET", "live"),
    createLive: (b: Record<string, unknown>) => r<LiveEvent>("POST", "live", b),
    liveAction: (id: string, action: "start" | "stop" | "offline") => r<LiveEvent>("POST", `live/${id}/${action}`),
    deleteLive: (id: string) => r<{ ok: true }>("DELETE", `live/${id}`),
    // users & staff
    getUsers: (q: string) => r<{ items: (User & { plan?: string; subStatus?: string; profiles: number })[] }>("GET", `users${qs({ q })}`),
    getUser: (id: string) => r<{ user: User; profiles: Profile[]; devices: Device[]; subscription?: Subscription; plan?: Plan; transactions: Transaction[]; tickets: number; entitlements: Entitlement[]; coins: number }>("GET", `users/${id}`),
    setUserStatus: (id: string, b: { status: "active" | "suspended"; reason: string }) => r<User>("PATCH", `users/${id}`, b),
    getStaff: () => r<{ items: (Staff & { roleName?: string })[]; roles: Role[]; permissions: Permission[]; creators: Creator[] }>("GET", "staff"),
    createStaff: (b: Record<string, unknown>) => r<Staff>("POST", "staff", b),
    updateStaff: (id: string, b: { roleId?: string; status?: "active" | "disabled" }) => r<Staff>("PATCH", `staff/${id}`, b),
    saveRole: (id: string, permissions: Permission[]) => r<Role>("PUT", `roles/${id}`, { permissions }),
    getAudit: () => r<{ items: AuditEntry[] }>("GET", "audit"),
    // pricing
    getPricing: () => r<{ plans: Plan[]; coupons: Coupon[]; titles: { id: string; name: string; access: string; rentPrice?: number; buyPrice?: number; rentHours: number }[] }>("GET", "pricing"),
    savePlan: (id: string, b: Record<string, unknown>) => r<Plan>("PUT", `plans/${id}`, b),
    createCoupon: (b: Record<string, unknown>) => r<Coupon>("POST", "coupons", b),
    setCoupon: (code: string, active: boolean) => r<Coupon>("PATCH", `coupons/${code}`, { active }),
    getTransactions: (q: { status?: string; kind?: string; q?: string }) => r<{ items: (Transaction & { userName?: string; userEmail?: string })[]; total: number }>("GET", `transactions${qs(q)}`),
    refund: (id: string, reason: string) => r<{ ok: true }>("POST", `transactions/${id}/refund`, { reason }),
    invoiceUrl: (id: string) => `${base}/invoices/${encodeURIComponent(id)}`,
    // rewards
    getRewards: () => r<{ reward: any; referral: any; flags: SuspiciousFlag[]; performance: { invited: number; verified: number; qualified: number; topReferrers: { name: string; qualified: number }[] }; coinsIssued: number }>("GET", "rewards-config"),
    saveRewards: (b: Record<string, unknown>) => r<{ ok: true }>("PUT", "rewards-config", b),
    reviewFlag: (id: string, b: { action: "clear" | "revoke"; reason: string }) => r<{ ok: true }>("POST", `flags/${id}`, b),
    // support
    getTickets: (status?: string) => r<{ items: (Ticket & { userName?: string; userEmail?: string })[] }>("GET", `tickets${qs({ status })}`),
    replyTicket: (id: string, b: { body: string; status: string }) => r<Ticket>("POST", `tickets/${id}/reply`, b),
    setTicket: (id: string, b: Record<string, unknown>) => r<Ticket>("PATCH", `tickets/${id}`, b),
    getNotificationHistory: () => r<{ campaigns: Campaign[]; recent: { id: string; title: string; body: string; createdAt: string; userId: string }[]; optedIn: number }>("GET", "notification-history"),
    campaign: (b: Record<string, unknown>) => r<any>("POST", "campaigns", b),
    getSettings: () => r<{ optional: Record<string, boolean>; optionalMeta: { id: string; label: string; dependsOn: string }[]; tmdbEnabled: boolean; db: string }>("GET", "settings"),
    resetDemo: () => r<{ ok: true }>("POST", "demo/reset"),
  };
}
export type AdminApi = ReturnType<typeof createAdminApi>;
