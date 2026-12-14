// Browser (real Chrome) checks of the Admin's interactive flows. Requires the Admin running on :3001.
import { chromium } from "playwright-core";
const A = process.env.ADMIN_URL ?? "http://localhost:3001";
const out = process.env.OUT ?? ".";
const browser = await chromium.launch({ channel: "chrome" });
let pass = 0, fail = 0; const ok = (n, c, x = "") => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}${c ? "" : "  -> " + x}`); };
{ const c = await browser.newContext(); const r = await c.request.post(A + "/api/demo/auth/login", { data: { email: "admin@imaxx.demo", password: "admin1234" } }); await c.request.post(A + "/api/demo/demo/reset"); await c.close(); void r; }

/* Admin UI */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage();
  await page.goto(A + "/login", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /moderator@imaxx.demo/ }).click(); await page.waitForURL((u) => !u.pathname.includes("login"), { timeout: 10000 });
  const nav = await page.locator('nav[aria-label="Admin sections"]').innerText();
  ok("moderator menu hides Pricing, Roles and Settings", !/Pricing/.test(nav) && !/Roles and audit/.test(nav) && /Moderation/.test(nav), nav.replace(/\n/g, "|"));
  await page.goto(A + "/pricing", { waitUntil: "networkidle" }); await page.waitForTimeout(800);
  ok("moderator opening /pricing directly sees an access-denied message", await page.locator("text=do not have access").count() > 0);
  await ctx.close();
  const c2 = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p2 = await c2.newPage();
  await p2.goto(A + "/login", { waitUntil: "networkidle" }); await p2.getByRole("button", { name: /admin@imaxx.demo/ }).click(); await p2.waitForURL((u) => !u.pathname.includes("login"));
  await p2.goto(A + "/content?type=movie", { waitUntil: "networkidle" }); await p2.getByRole("button", { name: /New movie/ }).click(); await p2.waitForURL(/content\/.+/, { timeout: 45000 });
  await p2.waitForSelector('input[name="name"]'); await p2.fill('input[name="name"]', "UI Test Film"); await p2.getByRole("button", { name: "Save changes" }).click();
  await p2.waitForSelector("text=Saved", { timeout: 8000 }).then(() => ok("admin edits and saves a new title", true)).catch(() => ok("admin edits and saves a new title", false));
  const problems = await p2.locator('ul[aria-label="Problems to fix before publishing"] li').allInnerTexts();
  ok("publish panel lists the problems that block publishing", problems.length > 0, JSON.stringify(problems));
  await p2.screenshot({ path: `${out}/admin-editor.png` });
  await c2.close();
}

/* Creator Management lives inside the Admin dashboard */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage();
  await page.goto(A + "/login", { waitUntil: "networkidle" }); await page.getByRole("button", { name: /admin@imaxx.demo/ }).click(); await page.waitForURL((u) => !u.pathname.includes("login"));
  const nav = await page.locator('nav[aria-label="Admin sections"]').innerText();
  ok("super admin menu includes Creators", /Creators/.test(nav), nav.replace(/\n/g, "|"));
  await page.goto(A + "/creators", { waitUntil: "networkidle" }); await page.waitForSelector("text=Creator management");
  ok("Creator management lists the seeded creators", await page.locator("text=Studio Kaveri").count() > 0 && await page.locator("text=Rooftop Films").count() > 0);
  await page.screenshot({ path: `${out}/admin-creators.png` });
  await ctx.close();
}

/* Edit and publish a title in the Admin's own demo store */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const api = ctx.request;
  await api.post(A + "/api/demo/auth/login", { data: { email: "admin@imaxx.demo", password: "admin1234" } });
  const t = await (await api.post(A + "/api/demo/titles", { data: { type: "movie", name: "Publish Flow Film", tagline: "t", synopsis: "A film created by the browser test.", year: 2026, runtimeMin: 1, ageRating: 13, genres: ["Drama"], language: "English", access: "subscription" } })).json();
  await api.patch(A + `/api/demo/titles/${t.id}`, { data: { mediaId: "media-a", audioLanguages: ["English"], subtitleLanguages: [] } });
  const page = await ctx.newPage(); await page.goto(A + `/content/${t.id}`, { waitUntil: "networkidle" });
  await page.waitForSelector('input[name="name"]'); await page.fill('input[name="name"]', "Publish Flow Film (edited)");
  await page.getByRole("button", { name: "Save changes" }).click(); await page.waitForSelector("text=Saved", { timeout: 8000 }).then(() => ok("editing a title saves", true)).catch(() => ok("editing a title saves", false));
  await page.getByRole("button", { name: "Publish now" }).click();
  await page.waitForSelector("text=Published.", { timeout: 8000 }).then(() => ok("Publish now publishes the title", true)).catch(() => ok("Publish now publishes the title", false));
  const after = await (await api.get(A + `/api/demo/titles/${t.id}`)).json();
  ok("the title is published in the Admin's store with the edited name", after.title?.status === "published" && after.title.name === "Publish Flow Film (edited)", JSON.stringify(after.title).slice(0, 160));
  await page.screenshot({ path: `${out}/admin-published.png` });
  await ctx.close();
}
console.log(`\n${pass}/${pass + fail} UI checks passed`); await browser.close(); process.exit(fail ? 1 : 0);
