/** Typed methods for every admin endpoint the dashboard uses. Source of truth: docs/api/*.md. Never add an endpoint that is not there. */
import { createRequester, qs } from "./core.js";

export function createAdminApi(options = {}) {
  const { request: r, tokens, base } = createRequester(options);
  const open = { auth: false };
  const get = (p, q) => r("GET", p + qs(q));
  const post = (p, b) => r("POST", p, b);
  const patch = (p, b) => r("PATCH", p, b);
  const put = (p, b) => r("PUT", p, b);
  const del = (p) => r("DELETE", p);
  /** A file fetched with the admin token, so no address ever carries a token. */
  const download = (p, q) => r("GET", p + qs(q), undefined, { file: true });
  const id = encodeURIComponent;
  const file = (fields) => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.append(k, v); return f; };
  const signedIn = (data) => { tokens.set(data); return data; };
  /** /categories, /languages, /genres, /people share the same shape. */
  const collection = (name) => ({
    list: (q) => get(`/${name}`, q),
    get: (i) => get(`/${name}/${id(i)}`),
    create: (b) => post(`/${name}`, b),
    update: (i, b) => patch(`/${name}/${id(i)}`, b),
    remove: (i) => del(`/${name}/${id(i)}`),
    reorder: (ids) => put(`/${name}/order`, { ids }),
  });

  return {
    base,
    tokens,
    hasSession: () => !!tokens.get()?.accessToken,

    auth: {
      /** Returns { twoFactorRequired, challengeToken } or { admin, ... } (tokens are saved). */
      login: async (email, password) => { const d = await r("POST", "/auth/login", { email, password }, open); return d.twoFactorRequired ? d : signedIn(d); },
      login2fa: async (challengeToken, code) => signedIn(await r("POST", "/auth/login/2fa", { challengeToken, code }, open)),
      forgot: (email) => r("POST", "/auth/password/forgot", { email }, open),
      verifyOtp: (email, otp) => r("POST", "/auth/password/verify-otp", { email, otp }, open),
      resetPassword: (resetToken, newPassword) => r("POST", "/auth/password/reset", { resetToken, newPassword }, open),
      /** Tokens are cleared even when the server cannot be reached. */
      logout: async () => { try { if (tokens.get()) await post("/auth/logout"); } finally { tokens.clear(); } },
    },

    me: {
      get: () => get("/me"),
      changePassword: (currentPassword, newPassword) => put("/me/password", { currentPassword, newPassword }),
      setup2fa: () => post("/me/2fa/setup"),
      enable2fa: (code) => post("/me/2fa/enable", { code }),
      disable2fa: (password, code) => post("/me/2fa/disable", { password, code }),
      /** Staff push in this browser: status, register / remove the Firebase token, alert choices, test. */
      push: {
        get: () => get("/me/push"),
        register: (token) => put("/me/push/device", { token }),
        remove: () => del("/me/push/device"),
        preferences: (b) => put("/me/push/preferences", b),
        test: () => post("/me/push/test"),
      },
    },

    permissions: () => get("/permissions"),
    roles: { list: () => get("/roles"), create: (b) => post("/roles", b), update: (i, b) => patch(`/roles/${id(i)}`, b), remove: (i) => del(`/roles/${id(i)}`) },
    staff: {
      list: (q) => get("/staff", q),
      invite: (b) => post("/staff", b),
      update: (i, b) => patch(`/staff/${id(i)}`, b),
      resendInvite: (i) => post(`/staff/${id(i)}/resend-invite`),
      reset2fa: (i) => post(`/staff/${id(i)}/reset-2fa`),
      revokeSessions: (i) => post(`/staff/${id(i)}/revoke-sessions`),
    },
    auditLogs: (q) => get("/audit-logs", q),

    categories: collection("categories"),
    languages: collection("languages"),
    genres: collection("genres"),
    people: collection("people"),

    titles: {
      ...collection("titles"),
      publish: (i, publishAt) => post(`/titles/${id(i)}/publish`, publishAt ? { publishAt } : {}),
      unpublish: (i) => post(`/titles/${id(i)}/unpublish`),
      duplicate: (i) => post(`/titles/${id(i)}/duplicate`),
      /** Puts the title in the Moderation review queue, with an optional note for the reviewer. */
      submitReview: (i, note) => post(`/titles/${id(i)}/submit-review`, note ? { note } : {}),
    },
    seasons: {
      list: (titleId) => get(`/titles/${id(titleId)}/seasons`),
      create: (titleId, b) => post(`/titles/${id(titleId)}/seasons`, b),
      update: (i, b) => patch(`/seasons/${id(i)}`, b),
      remove: (i) => del(`/seasons/${id(i)}`),
      publish: (i, publishAt) => post(`/seasons/${id(i)}/publish`, publishAt ? { publishAt } : {}),
    },
    episodes: {
      list: (seasonId) => get(`/seasons/${id(seasonId)}/episodes`),
      create: (seasonId, b) => post(`/seasons/${id(seasonId)}/episodes`, b),
      reorder: (seasonId, ids) => put(`/seasons/${id(seasonId)}/episodes/order`, { ids }),
      get: (i) => get(`/episodes/${id(i)}`),
      update: (i, b) => patch(`/episodes/${id(i)}`, b),
      remove: (i) => del(`/episodes/${id(i)}`),
      publish: (i, publishAt) => post(`/episodes/${id(i)}/publish`, publishAt ? { publishAt } : {}),
      unpublish: (i) => post(`/episodes/${id(i)}/unpublish`),
    },

    /** Home page builder. `page` is home | movies | series | kids. */
    home: {
      rows: (page) => get(`/home/pages/${id(page)}/rows`),
      createRow: (page, b) => post(`/home/pages/${id(page)}/rows`, b),
      reorder: (page, ids) => put(`/home/pages/${id(page)}/rows/order`, { ids }),
      preview: (page, q) => get(`/home/pages/${id(page)}/preview`, q),
      updateRow: (i, b) => patch(`/home/rows/${id(i)}`, b),
      removeRow: (i) => del(`/home/rows/${id(i)}`),
      duplicateRow: (i, page) => post(`/home/rows/${id(i)}/duplicate`, { page }),
      setItems: (i, titleIds) => put(`/home/rows/${id(i)}/items`, { titleIds }),
      setBanners: (i, banners) => put(`/home/rows/${id(i)}/banners`, { banners }),
    },
    plans: {
      list: () => get("/plans"),
      create: (b) => post("/plans", b),
      update: (i, b) => patch(`/plans/${id(i)}`, b),
      remove: (i) => del(`/plans/${id(i)}`),
      reorder: (ids) => put("/plans/order", { ids }),
    },
    /** Coupons have no delete in the API: they are deactivated with update({ isActive: false }). */
    coupons: {
      list: (q) => get("/coupons", q),
      create: (b) => post("/coupons", b),
      update: (i, b) => patch(`/coupons/${id(i)}`, b),
    },
    ads: {
      settings: () => get("/ads/settings"),
      save: (platform, b) => put(`/ads/settings/${id(platform)}`, b),
    },

    users: {
      list: (q) => get("/users", q),
      export: (q) => download("/users/export", q),
      lookup: (email) => get("/users/lookup", { email }),
      get: (i) => get(`/users/${id(i)}`),
      watchHistory: (i, q) => get(`/users/${id(i)}/watch-history`, q),
      block: (i, b) => post(`/users/${id(i)}/block`, b),
      unblock: (i) => post(`/users/${id(i)}/unblock`),
      signOut: (i) => post(`/users/${id(i)}/sign-out`),
      /** deviceRowId is devices[].id from the user detail, not devices[].deviceId. */
      signOutDevice: (i, deviceRowId) => del(`/users/${id(i)}/devices/${id(deviceRowId)}`),
      resetPin: (i) => post(`/users/${id(i)}/reset-pin`),
      remove: (i, reason) => post(`/users/${id(i)}/delete`, { reason }),
      entitlements: (i) => get(`/users/${id(i)}/entitlements`),
      grant: (i, b) => post(`/users/${id(i)}/entitlements`, b),
      revoke: (i, entitlementId, note) => post(`/users/${id(i)}/entitlements/${id(entitlementId)}/revoke`, note ? { note } : {}),
    },
    transactions: {
      list: (q) => get("/transactions", q),
      export: (q) => download("/transactions/export", q),
      get: (i) => get(`/transactions/${id(i)}`),
      invoice: (i) => download(`/transactions/${id(i)}/invoice`),
      refund: (i, b) => post(`/transactions/${id(i)}/refund`, b),
    },

    /** Overview data for a range: { days } (7, 30, 90) or { from, to } (YYYY-MM-DD, at most a year). report: revenue | titles | subscriptions | users. */
    analytics: {
      overview: (q) => get("/analytics/overview", q),
      export: (report, q) => download(`/analytics/export/${id(report)}`, q),
    },
    /** key: maintenance | appVersions | support | legal. A PUT changes only the fields it sends. */
    settings: {
      list: () => get("/settings"),
      save: (key, b) => put(`/settings/${id(key)}`, b),
      integrations: () => get("/settings/integrations"),
      /** Asks Firebase whether our credentials work. Sends no notification. Needs settings.manage. */
      checkPush: () => post("/settings/integrations/push/check"),
    },
    /** Terms, privacy, refund policy and about (Markdown). Reading needs settings.view or settings.manage, writing settings.manage. */
    pages: {
      list: () => get("/pages"),
      get: (slug) => get(`/pages/${id(slug)}`),
      /** { title?, body?, isPublished? }. A new slug needs title and body. */
      save: (slug, b) => put(`/pages/${id(slug)}`, b),
      remove: (slug) => del(`/pages/${id(slug)}`),
    },
    /** Rent / buy pricing of titles. Needs pricing.manage. */
    pricing: {
      titles: (q) => get("/pricing/titles", q),
      /** { accessTypes?, rentPrice?, rentWindowHours?, buyPrice? } */
      update: (i, b) => patch(`/pricing/titles/${id(i)}`, b),
      /** items: up to 100 of { titleId, accessTypes?, rentPrice?, rentWindowHours?, buyPrice? }. Each is applied on its own. */
      bulk: (items) => put("/pricing/titles", { items }),
    },
    support: {
      summary: () => get("/support/summary"),
      tickets: (q) => get("/support/tickets", q),
      ticket: (i) => get(`/support/tickets/${id(i)}`),
      /** { message, internal?, status? }: a reply reaches the viewer, an internal note stays with staff. */
      reply: (i, b) => post(`/support/tickets/${id(i)}/messages`, b),
      update: (i, b) => patch(`/support/tickets/${id(i)}`, b),
    },
    faqs: {
      list: () => get("/faqs"),
      create: (b) => post("/faqs", b),
      update: (i, b) => patch(`/faqs/${id(i)}`, b),
      remove: (i) => del(`/faqs/${id(i)}`),
      /** Every FAQ id, in the new order. */
      reorder: (ids) => put("/faqs/order", { ids }),
    },
    notifications: {
      preview: (b) => post("/notifications/audience-preview", b),
      send: (b) => post("/notifications", b),
      list: (q) => get("/notifications", q),
      get: (i) => get(`/notifications/${id(i)}`),
      cancel: (i) => post(`/notifications/${id(i)}/cancel`),
    },

    /** Moderation: titles for review, flagged reviews and viewer reports. All need moderation.manage. */
    moderation: {
      summary: () => get("/moderation/summary"),
      titles: (q) => get("/moderation/titles", q),
      /** { action: approve | request_changes, note?, publish?, publishAt? } */
      decideTitle: (i, b) => post(`/moderation/titles/${id(i)}/decision`, b),
      reviews: (q) => get("/moderation/reviews", q),
      review: (i) => get(`/moderation/reviews/${id(i)}`),
      /** { action: keep | hide | delete, reason? } */
      decideReview: (i, b) => post(`/moderation/reviews/${id(i)}/decision`, b),
      reports: (q) => get("/moderation/reports", q),
      /** { action: resolve | dismiss, note?, applyToSimilar? } */
      decideReport: (i, b) => post(`/moderation/reports/${id(i)}/decision`, b),
    },
    /** Rewards and referrals. Reading needs rewards.view or rewards.manage; changing needs rewards.manage. */
    rewards: {
      stats: (q) => get("/rewards/stats", q),
      rules: () => get("/rewards/rules"),
      saveRules: (b) => put("/rewards/rules", b),
      referrals: (q) => get("/rewards/referrals", q),
      /** { action: approve | reject, note? } */
      decideReferral: (i, b) => post(`/rewards/referrals/${id(i)}/decision`, b),
      coins: (userId, q) => get(`/users/${id(userId)}/coins`, q),
      /** { amount: integer (negative removes), note } */
      adjustCoins: (userId, b) => post(`/users/${id(userId)}/coins`, b),
      /** The IMAXX wallet (rupees, from scratch card cashback). */
      wallet: (userId, q) => get(`/users/${id(userId)}/wallet`, q),
      /** { amount: rupees (negative removes), note } */
      adjustWallet: (userId, b) => post(`/users/${id(userId)}/wallet`, b),
    },
    /** My Store: scratch card categories (4 cards each) and the prizes won. Reading needs rewards.view or rewards.manage; changing needs rewards.manage. */
    store: {
      categories: () => get("/store/categories"),
      /** { name, priceDiamonds, description?, imageUrl? } (starts switched off) */
      createCategory: (b) => post("/store/categories", b),
      /** { name?, priceDiamonds?, description?, imageUrl?, isActive? } (isActive true needs the 4 cards: 409 CARDS_REQUIRED) */
      updateCategory: (i, b) => patch(`/store/categories/${id(i)}`, b),
      removeCategory: (i) => del(`/store/categories/${id(i)}`),
      reorder: (ids) => put("/store/categories/order", { ids }),
      /** Exactly 4 of { label, prizeType: cashback | diamonds | coupon | gift | nothing, value?, couponCode?, imageUrl?, stock? } */
      setCards: (i, cards) => put(`/store/categories/${id(i)}/cards`, { cards }),
      stats: () => get("/store/stats"),
      /** { status?, type?, q?, page, limit } */
      prizes: (q) => get("/store/prizes", q),
      /** { status?: shipped | delivered | cancelled, tracking?, note? } */
      updatePrize: (i, b) => patch(`/store/prizes/${id(i)}`, b),
    },
    /**
     * Live events. Reading needs live.view or live.manage; everything else needs live.manage.
     * Only a live.manage caller gets the stream key and the encoder settings back (the `ingest` block).
     */
    live: {
      /** { status: scheduled | live | ended | cancelled, q, creatorId, page, limit } */
      list: (q) => get("/live", q),
      get: (i) => get(`/live/${id(i)}`),
      create: (b) => post("/live", b),
      update: (i, b) => patch(`/live/${id(i)}`, b),
      remove: (i) => del(`/live/${id(i)}`),
      /** The answer is the event plus remindersSent. */
      start: (i) => post(`/live/${id(i)}/start`),
      /** reason is optional (up to 300 characters). */
      stop: (i, reason) => post(`/live/${id(i)}/stop`, reason ? { reason } : {}),
      cancel: (i, reason) => post(`/live/${id(i)}/cancel`, reason ? { reason } : {}),
      /** Starts the (billed) channel ahead of time for a Google Cloud (provider.name "gcp") event. live.manage; 409 NOT_SCHEDULED once it has started or was called off. */
      prepare: (i) => post(`/live/${id(i)}/prepare`),
      resetStreamKey: (i) => post(`/live/${id(i)}/stream-key/reset`),
    },
    /** Creators and studios. Reading needs creators.view or creators.manage; changing needs creators.manage. */
    creators: {
      list: (q) => get("/creators", q),
      create: (b) => post("/creators", b),
      get: (i) => get(`/creators/${id(i)}`),
      update: (i, b) => patch(`/creators/${id(i)}`, b),
      performance: (i, q) => get(`/creators/${id(i)}/performance`, q),
      /** Replaces the staff accounts linked to this creator. Needs staff.manage as well. */
      setStaff: (i, adminIds) => put(`/creators/${id(i)}/staff`, { adminIds }),
      /** { action: approve | suspend | reactivate, reason?, unpublishTitles? } */
      setStatus: (i, b) => post(`/creators/${id(i)}/status`, b),
      /** { add?: titleIds, remove?: titleIds } */
      setTitles: (i, b) => post(`/creators/${id(i)}/titles`, b),
    },

    /** Profile pictures the apps offer. Reading needs settings.view or settings.manage; changing needs settings.manage. */
    avatars: {
      list: () => get("/avatars"),
      /** { name, imageUrl?, group?, isKids?, isActive?, key? } (the key is generated when left out) */
      create: (b) => post("/avatars", b),
      update: (i, b) => patch(`/avatars/${id(i)}`, b),
      /** 409 AVATAR_IN_USE while a profile uses it. */
      remove: (i) => del(`/avatars/${id(i)}`),
      reorder: (ids) => put("/avatars/order", { ids }),
    },

    /** Enquiries from the company website (imaxxtvdigital.com). Reading needs enquiries.view or enquiries.manage; changing needs enquiries.manage. */
    enquiries: {
      summary: () => get("/enquiries/summary"),
      /** { formType?, status?, q?, assigned?: me | none | staffId, from?, to?, page, limit } (spam only with status=spam) */
      list: (q) => get("/enquiries", q),
      get: (i) => get(`/enquiries/${id(i)}`),
      /** { status?, assignedTo?: staffId | null } */
      update: (i, b) => patch(`/enquiries/${id(i)}`, b),
      addNote: (i, body) => post(`/enquiries/${id(i)}/notes`, { body }),
      remove: (i) => del(`/enquiries/${id(i)}`),
      cv: (i) => download(`/enquiries/${id(i)}/cv`),
      export: (q) => download("/enquiries/export", q),
      settings: () => get("/enquiries/settings"),
      /** { notifyEmails?: { default?: [], general?: [], … }, autoReply? } */
      saveSettings: (b) => put("/enquiries/settings", b),
    },

    images: {
      upload: (kind, blob) => post("/uploads/image", file({ kind, file: blob })),
      list: (q) => get("/media/images", q),
      kinds: () => get("/media/image-kinds"),
    },
    videos: {
      startForTitle: (titleId, purpose, fileName) => post(`/titles/${id(titleId)}/videos`, { purpose, fileName }),
      startForEpisode: (episodeId, fileName) => post(`/episodes/${id(episodeId)}/videos`, { fileName }),
      /** The server fetches the file from the link itself (Dropbox, Google Drive, any direct download). */
      importForTitle: (titleId, purpose, url) => post(`/titles/${id(titleId)}/videos/import`, { purpose, url }),
      importForEpisode: (episodeId, url) => post(`/episodes/${id(episodeId)}/videos/import`, { url }),
      resume: (i) => post(`/videos/${id(i)}/upload`),
      forTitle: (titleId) => get(`/titles/${id(titleId)}/videos`),
      forEpisode: (episodeId) => get(`/episodes/${id(episodeId)}/videos`),
      get: (i) => get(`/videos/${id(i)}`),
      library: (q) => get("/media/videos", q),
      preview: (i) => get(`/videos/${id(i)}/preview`),
      markers: (i, b) => put(`/videos/${id(i)}/markers`, b),
      addSubtitles: (i, blob, languageCode, label) => post(`/videos/${id(i)}/subtitles`, file({ file: blob, languageCode, label })),
      removeSubtitles: (i, languageCode) => del(`/videos/${id(i)}/subtitles/${id(languageCode)}`),
      remove: (i) => del(`/videos/${id(i)}`),
    },
  };
}
