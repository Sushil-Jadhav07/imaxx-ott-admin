# IMAXX TV admin dashboard: design brief for Stitch

Taken from the dashboard code on 1 Jan 2027 (colours from `src/ui/styles.css`, pages from `src/App.jsx` and `src/components/Shell.jsx`, fields from the page forms).

**How to use it in Stitch**

1. Start a **Web** project. Paste **Step 1: the style prompt** first and generate the app shell.
2. Then paste one screen prompt at a time from **Step 3**, in the same project, so every screen keeps the same style.
3. Make the dark version first. Ask for the light version at the end with the prompt in **Step 4**.

Stitch does best with one screen per prompt. If a screen comes out crowded, ask for "more spacing, fewer borders".

---

## Step 1. Style prompt (paste first)

```
Design a desktop web admin dashboard for "IMAXX TV", an Indian OTT streaming service (movies, series, live events).
Staff use it all day to manage the catalogue, users, payments, support and live streams.

Style: dark, calm, premium cinema feel. Near-black backgrounds, warm amber accent, no gradients, no glassmorphism.
Flat cards with a 1px border, 12px corner radius, generous spacing. Dense but readable tables.

Colours:
- Page background #151515, sidebar #111111
- Cards #1F1F1F, raised areas #272727, inputs and hover #313131
- Borders #363636, soft dividers #2B2B2B
- Text #F4F4F2, secondary text #A8A8A4, hints #8A8A86
- Accent amber #FFB33C (primary buttons, active nav item, selected chips, key numbers), hover #FFC464, pressed #E89A1C
- Text on amber buttons #1A1000
- Status: success #4ADE80, warning #FBBF24, error #FF6B7A, info #5CC8FF
- Chart series: #FFB33C, #6FB08F, #8A8178, #5CC8FF, #B28CFF, #FF8A65; grid lines #3A3A3A

Type: Inter for everything (page titles 24-28px bold with slightly tight letter spacing, body 14px, labels 13px medium,
hints 12px). The "IMAXX TV" logo wordmark uses Bebas Neue.

Layout: fixed left sidebar 248px with the logo on top, nav grouped under small uppercase group labels, and
"Sign out" plus a light/dark toggle at the bottom. Main area max 1400px wide, page title with a one-line subtitle,
then cards. Status shown as small rounded badges (green ok, amber warning, red error, blue info, grey neutral).
Buttons: amber filled primary, dark grey secondary, transparent ghost, red danger. Inputs 36px high on #313131.
Prices in Indian rupees (₹), dates like "1 Jan 2027, 7:00 pm", India time.
```

---

## Step 2. Colour scheme

The dashboard has two themes that use the same token names. **Dark is the default.**

| Token | Used for | Dark | Light |
|---|---|---|---|
| bg | Page background | `#151515` | `#F6EEE0` |
| sidebar | Sidebar | `#111111` | `#FBF6EA` |
| surface | Cards | `#1F1F1F` | `#FDF9F1` |
| surface-2 | Raised areas, table header | `#272727` | `#F6EDDA` |
| surface-3 | Inputs, hover | `#313131` | `#EDE1C8` |
| line | Borders | `#363636` | `#E4D6BA` |
| line-soft | Dividers | `#2B2B2B` | `#EEE3CD` |
| text | Main text | `#F4F4F2` | `#2A2117` |
| muted | Secondary text | `#A8A8A4` | `#5C4D39` |
| dim | Hints, captions | `#8A8A86` | `#6A5B46` |
| amber | Accent, primary button | `#FFB33C` | `#FFB33C` |
| amber-hover | Button hover | `#FFC464` | `#FFC464` |
| amber-deep | Button pressed | `#E89A1C` | `#E89A1C` |
| amber-ink | Amber text on cards | `#FFB33C` | `#7D4A04` |
| on-amber | Text on amber | `#1A1000` | `#1A1000` |
| ok | Success | `#4ADE80` | `#166A3A` |
| warn | Warning | `#FBBF24` | `#7A5000` |
| bad | Error, danger | `#FF6B7A` | `#AF2038` |
| info | Info | `#5CC8FF` | `#125B8A` |
| chart 1–6 | Chart series | `#FFB33C` `#6FB08F` `#8A8178` `#5CC8FF` `#B28CFF` `#FF8A65` | `#EBA233` `#4F9A74` `#B7C58B` `#2F6FA3` `#7A52B3` `#C25A32` |
| chart-grid | Chart grid lines | `#3A3A3A` | `#E8DCC3` |

**Fonts:** Inter (UI), Bebas Neue (logo only).
**Shadows:** pop-ups `0 18px 50px -12px rgba(0,0,0,.65)` in dark, `0 18px 40px -14px rgba(90,60,20,.3)` in light.

---

## Step 3. Screens

### Navigation (sidebar groups)

| Group | Pages |
|---|---|
| Insights | Overview |
| Catalogue | Movies, Series, Media library, Home builder |
| Catalogue setup | Categories, Languages, Genres, People |
| Community | Moderation, Creators, Live events |
| Customers | Users, User access |
| Money | Transactions, Rewards & referrals, Plans, Title pricing, Coupons, Ads |
| Support | Support tickets, FAQs, Notifications |
| Administration | Staff, Roles, Audit log |
| System | Settings |
| You | My account |

Staff only see the pages their role allows.

---

### 1. Sign in
```
Sign-in screen, centred card on the dark background with the IMAXX TV logo above.
Step 1 fields: Work email, Password, "Forgot password?" link, amber "Sign in" button.
Step 2 (shown after, same card): "6-digit code" from the authenticator app, one wide input with spaced digits.
Also a "Set or reset password" view: Work email, then "Code from the email", then new password twice with rules.
```

### 2. Overview
```
Overview dashboard. Top: date range picker (7 / 30 / 90 days or custom).
Row of stat tiles: Net revenue (₹), Active subscribers, New subscribers, Cancelled, Total users, Watch hours.
Revenue chart: daily gross vs net (area/line). Watch hours per day (bar).
Subscribers by plan (horizontal bars). Revenue by kind: subscription, rental, purchase.
Top titles table: Rank, poster, Title, Type, Watch hours, Viewers.
Catalogue card: published movies, series, episodes, scheduled, drafts.
Referral funnel: Invited, Verified, Rewarded.
```

### 3. Catalogue list (Movies / Series)
```
Catalogue list page for Movies (same layout for Series). Header with "New title" amber button.
Filters: search by title, Type, Status, Sort.
Table columns: Title (poster thumbnail + name + slug), Status badge (Draft, Scheduled, Published), Access
(Free / Subscription / Rent / Buy), Rating, Languages, Updated. Pagination at the bottom.
```

### 4. Title editor
```
Title editor, long form split into cards with a sticky right panel "Publishing" (status, "Goes live at (India time)",
list "Problems to fix before publishing", Publish / Schedule / Unpublish buttons).
Cards:
- Basics: Title, Slug, Synopsis, Release date, Release year, Length (minutes), Original language, Age rating,
  Content warnings (chips), Tags (chips), Genres, Categories, Featured switch, Coming soon switch.
- Images: poster, banner, thumbnail, logo (image drop zones with previews).
- Videos: video cards (Main, Trailer) with status Uploading / Processing / Ready, progress bar, "Import from link",
  Subtitles (Language code, Name in the player, Subtitle file), Markers "Skip intro and credits".
- Seasons and episodes (series only): season list, each with episodes (Episode number, Title, Synopsis, Length,
  Release date, Thumbnail, Free preview switch).
- Cast and crew: "Find a person to credit", rows with person, role, order.
- Access and pricing: How viewers can watch (Subscription / Rent / Buy / Free), Rent price (₹), Rent window (hours),
  Buy price (₹), Downloads allowed switch, Downloads expire after (days).
- Search engines: Page title, description.
```

### 5. Media library
```
Media library: tabs Images / Videos. Filters: Status. Video table: Belongs to (title), Kind, Status badge
(Uploading, Processing, Ready, Failed), Progress bar, Started. Images shown as a grid of cards.
```

### 6. Home builder
```
Home builder for the apps' home screens. Top: "App page" selector and "Copy to page". Left: table of rows with
drag handle: Order, Row (title), Shows (e.g. "Top 10", "Continue watching"), Apps (platform chips), Schedule, Active switch.
Right: live "Preview" of the page with "Preview platform" and "Viewer age limit" selectors.
Row dialog: Row type, Title, Subtitle, Card style, Order of titles, Most titles shown, Show in (platforms),
Show from, Hide after, Active. Banner rows: Headline, Button label, chosen title.
```

### 7. Catalogue setup: Categories, Languages, Genres, People

These four pages share one pattern. Generate them in this order:

1. the shared kebab menu
2. each list page
3. each detail page
4. the add/edit dialog
5. the two delete dialogs

**Today vs. new:** the live dashboard has no detail pages yet, and its rows show separate Edit and Delete buttons. The detail pages and the kebab menu below are new designs. Title counts and "titles using it" lists on detail pages need an API change, except **Credits** on People, which exists now.

#### 7a. Kebab menu (shared)
```
A row actions menu for admin tables. Trigger: a 32px round ghost icon button with a vertical three-dot icon (⋮),
at the right end of every row, muted grey, amber-tinted background on hover and while open.
Menu: a floating card (surface #272727, 1px border #363636, 12px radius, soft dark shadow), 200px wide,
opens below-left of the button, with a small 4px gap. Items are 36px high with a 16px icon and a label:
- View details (eye icon)
- Edit (pencil icon)
- Move up / Move down (arrow icons; only where the list can be ordered)
- Deactivate / Activate (toggle icon; label flips with the current state)
- a thin divider
- Delete (trash icon, red text #FF6B7A, red-tinted hover)
Keyboard focus ring in amber. Show one example menu open over a table row.
```

#### 7b. Categories list
```
Admin page "Categories", subtitle "Rows and menus in the apps, in this order."
Header right: amber "New category" button with a plus icon.
Filter bar: search box "Search categories", status dropdown (All statuses / Active / Inactive).
Helper text under filters when filtered: "Clear the filters to change the order."
Table columns: Order (drag handle plus small up/down arrows), Name (40px square thumbnail, bold name, one-line
description in grey underneath), Slug (muted monospace, e.g. "action-thriller"), Active (toggle switch),
and a kebab menu (⋮) at the end of each row.
Show 8 rows: Action, Drama, Comedy, Thriller, Romance, Kids, Devotional, Documentary; two of them inactive
(switch off, row text slightly dimmed).
Empty state card: "No categories yet · Add the first category."
```

#### 7c. Languages list
```
Admin page "Languages", subtitle "Content languages for browsing, audio languages for the player."
Header right: amber "New language" button.
Filters: "Used for" dropdown (Content and audio / Content languages / Audio languages), status dropdown.
Table columns: Order (drag handle), Name (thumbnail, English name bold with the native name beside it in grey,
e.g. "Hindi  हिन्दी", "Tamil  தமிழ்", "Bhojpuri  भोजपुरी"), Code (muted monospace: hi, ta, bho, en-IN),
Used for (small badges: blue "content", amber "audio"), Active (switch), kebab menu (⋮).
Show 7 rows.
```

#### 7d. Genres list
```
Admin page "Genres", subtitle "Shown alphabetically in the apps."
Header right: amber "New genre" button. Filter: status dropdown.
Table (no ordering, alphabetical): Name (bold), Slug (muted monospace), Active (switch), kebab menu (⋮).
No images on genres. Show 10 rows: Action, Biography, Crime, Family, Fantasy, Horror, Musical, Mystery,
Sci-fi, Sports.
```

#### 7e. People list
```
Admin page "People", subtitle "Cast and crew. One record per person, reused across titles."
Header right: amber "New person" button. Search box "Search people".
Table columns: Name (40px round photo or a grey person icon placeholder, bold name, one-line bio in grey),
Credits (number of titles they are credited on, right aligned), kebab menu (⋮: View details, Edit, Delete).
Pagination at the bottom: "1–20 of 184" with previous/next.
Show 8 Indian actor and crew rows with varied credit counts (0 to 14).
```

#### 7f. Category detail
```
Detail page for one category, e.g. "Action".
Top: breadcrumb "Catalogue setup / Categories / Action", a back arrow, the name as the page title with an
Active/Inactive badge, and on the right a secondary "Edit" button plus a kebab menu (⋮: Move up, Move down,
Deactivate, divider, Delete in red).
Hero card: the banner image full width (16:5, rounded), the poster (2:3) overlapping its lower-left corner.
Two columns below.
Left, card "Details": Name, Slug (monospace with a copy button), Description, Position in the apps ("3 of 12"),
Status, Last updated.
Left, card "Images": three tiles, Poster, Banner, Thumbnail, each with a preview and its size hint; an empty
tile shows a dashed border and "No image".
Right, card "Titles in this category": count in the header (e.g. 42), a list of titles with a small poster,
name, type badge (Movie / Series) and status badge, and a "View all in catalogue" link.
```

#### 7g. Language detail
```
Detail page for one language, e.g. "Hindi".
Header: breadcrumb "Catalogue setup / Languages / Hindi", title "Hindi" with the native name "हिन्दी"
beside it in large grey text, an Active badge, then the "Edit" button and a kebab menu (⋮).
Cards:
- "Details": English name, Native name, Code "hi" (monospace), Status.
- "Used for": two rows with switches shown read-only: Content language ("Titles can be tagged in it and
  browsed by it"), Audio language ("Offered as an audio track").
- "Images": Poster, Banner, Thumbnail tiles.
- "Titles in Hindi": count, a short list of titles, and a "View all" link.
```

#### 7h. Genre detail
```
Compact detail page for one genre, e.g. "Crime".
Header: breadcrumb "Catalogue setup / Genres / Crime", title, Active badge, "Edit" button, kebab menu (⋮).
Card "Details": Name, Slug (monospace with copy), Status, Last updated.
Card "Titles in this genre": count and a grid of 6 small posters with names, plus "View all".
```

#### 7i. Person detail
```
Profile page for one cast or crew member.
Header: breadcrumb "Catalogue setup / People / <name>", back arrow, "Edit" button and a kebab menu
(⋮: Edit, divider, Delete in red).
Profile card: large round photo (120px) on the left, name as a big title, "Credited on 14 titles" in amber,
and the bio paragraph beside it.
Card "Credits": table of titles they appear in, with columns Title (small poster and name), Type badge,
Role (e.g. Actor, Director, Music), Character (for actors), Year. Each row links to the title editor.
Empty state for no credits: "Not credited on any title yet."
```

#### 7j. Add / edit dialog (one design per kind)
```
A centred modal, 640px wide, dark surface #1F1F1F, 16px radius, title "New category" (or "Edit Action"),
footer with a ghost "Cancel" and an amber "Save" button. Red error notice at the top when something is wrong.
Category fields (two columns where it fits): Name; Slug (optional, hint "Made from the name when empty");
Description (optional, full width, 500 characters); Active switch ("Inactive items stay here but are
hidden in the apps"); three image upload fields side by side: Poster, Banner, Thumbnail.
Language fields: Name (hint "English name"); Code (hint "hi, ta, bho, en-IN"); Native name (hint "In its own
script", full width); switches Content language and Audio language with one-line descriptions; Active; the
three image fields.
Genre fields: Name, Slug (optional), Active. No images.
Person fields: Name, Photo (round image upload), Bio (optional, textarea).
Show the Category version filled in, and a smaller Genre version beside it.
```

#### 7k. Delete confirmation (allowed)
```
A small centred confirmation modal, 440px wide.
A red-tinted circular icon with a trash symbol at the top, title "Delete Action?", body text
"Deleting cannot be undone." Footer: ghost "Cancel" and a solid red "Delete" button
(the red button shows a spinner while deleting). Background page dimmed with a dark blurred overlay.
For People the body text reads "A person who is credited on a title cannot be deleted."
```

#### 7l. Delete blocked (still in use)
```
The same modal after the server refuses the delete.
Amber warning icon, title "Action is still in use", body:
"Titles still use it, so it cannot be deleted. Deactivate it instead (turn off Active)."
Footer: ghost "Close" and an amber "Deactivate instead" button.
People version: "This person is still credited on a title. Remove the credit first." with a
"View credits" button.
```

### 9. Moderation
```
Moderation with three tabs: Titles for review, Reviews, Viewer reports.
Titles for review table: Title, Submitted by, Submitted, Note, Review status, Decision buttons
(Approve, Request changes) with "Publish as well" and "Publish at (India time)".
Reviews: search review text, filter Rating and Review status; cards with stars, review text and its reports,
buttons Keep / Hide / Delete.
Reports table: Title, Problem, Viewer, Reported, Status, Decision.
```

### 10. Creators and Creator detail
```
Creators list: search "Name, email or contact", filters Status and Type. Table: Name, Type, Status, Contact,
Titles, Revenue share, Added.
Creator detail: Profile card (Name, Type, Contact person, Email, Phone, Website, Logo, About, Revenue share (%),
Internal notes); Performance (Watch hours, Viewers, Rent and buy revenue, Estimated share, watch hours per day
chart, titles table); Titles (add / remove); Staff accounts for this creator. Status banners for
"Waiting for approval" and "This creator is suspended".
```

### 11. Live events and Live event detail
```
Live events list: search by title, Status filter. Table: Event (poster + title), Status badge (Scheduled, Live
in red, Ended, Cancelled), Starts, Creator, Who can watch, Reminders, Viewers. "New event" button.
Live event detail: big Preview player, status and actions (Prepare the stream, Start, Stop, Cancel, Delete),
Details card (Title, Description, Starts at (India time), Creator, Who can watch, Age rating, Poster, Banner,
Keep a replay, Visible in the apps), Encoder card "Broadcaster settings" (RTMPS server, Stream key, SRT address,
SRT stream ID, SRT passphrase, copy buttons, masked secrets, "Reset the stream key"), Recording card.
Warning banner "No video is arriving" when live without signal.
```

### 12. Users and User detail
```
Users list: search "Name, email, phone or id", Sort. Table: User (name, email/phone), Status, Plan, Devices,
Signed up, Last sign-in.
User detail: header with name, status badge and actions (Block, Sign out everywhere, Stop auto-renewal).
Cards: Account, Access (Access, Period, Source, Status), Activity and renewal, Devices (Device, Platform,
Last seen, State, sign out button), Recent payments (Date, For, Amount, Status, Invoice), Watch history
(Title, Profile, Watched, Last watched), Coins (balance, history, "Adjust coins").
```

### 13. User access
```
User access: search "Email or phone", then "Current access" list and a "Grant free access" form:
Kind of access (Plan / Title), Plan or "Find a title", Days (optional), Note (optional), confirm dialog.
```

### 14. Transactions and Payment detail
```
Transactions list: search "Email, invoice or Razorpay id", filters status/kind/date. Table: Date, User, For,
Amount (₹), Status badge (Paid, Failed, Refunded, Partly refunded), Invoice.
Payment detail: amounts breakdown (list price, discount, GST, total), Razorpay ids, invoice download,
Refund form: Amount to refund (₹), "End the access it paid for" switch, red Refund button.
```

### 15. Rewards & referrals
```
Rewards with tabs: Overview (Referral funnel, Top referrers: Referrer, Invited, Verified, Rewarded, Coins earned),
Referrals (search "Email or code", quick filters, Status; table Referrer, Code, Joined, Started, Status,
Risk flags, Coins, Decision), Reward rules (settings form).
```

### 16. Plans
```
Subscription plans. Table: drag Order, Plan, Price (₹ per period), Includes, Subscribers, Active switch.
Plan dialog: Name, Billing period, Price, Description (optional), Features (optional, list), Best video quality,
Downloads allowed, Shows ads, Active.
```

### 17. Title pricing
```
Title pricing for rent and buy. Search by title, select rows with checkboxes.
Table: Title, Status, Ways to watch, Rent (₹), Buy (₹), Updated, edit button.
Edit dialog: Ways to watch, Rent price (₹, with GST), Rental window (hours), Buy price (₹, with GST).
Bulk bar when rows are selected: set all rows' ways to watch, rent, buy and window, with a result column.
```

### 18. Coupons
```
Coupons list: search, filters Status and Type. Table: Code, Offer, Plans, Valid (dates), Uses, Status.
Coupon dialog: Code, Type (percent / fixed / free trial), value, Plans it works on, valid from/to,
usage limit, First-time subscribers only, Active.
```

### 19. Ads
```
Ads settings. Table per platform: Platform, Ads (on/off), Set up, Last changed.
Edit: Ads enabled switch, Pre-roll, Post-roll, Slot ids.
```

### 20. Support tickets and Ticket detail
```
Support tickets: tabs Tickets / FAQs / Notifications. Search "#1042, subject, email or name", quick filter chips
(Open, Waiting on me, Unassigned, Urgent), Sort. Table: Ticket #, Subject, Viewer, Priority badge, Status badge,
Assigned to, Last message.
Ticket detail: two columns. Left: Conversation (chat bubbles, viewer vs staff, yellow internal notes), reply box
"Reply or note" with Message type (Reply / Internal note) and "After sending, set the status to".
Right: Handling (status, priority, assigned to), Viewer (Name, Email, Phone, Account), Details (Category,
Platform, App version, Device, Title, Payment, Opened, First reply, Resolved), Other tickets.
```

### 21. FAQs
```
FAQs: list grouped by category with drag to reorder. Dialog: Category, Question, Answer, Visible in the apps.
```

### 22. Notifications (send push to viewers)
```
Notifications, two columns.
Left card "New notification": Title (2-100), Message (2-500 with counter), Image (optional), Tapping it opens
(No link / A title / A web address / An app screen) plus Where to or Which screen, Kind of message
(General / New release / Offer), Who gets it (Every active account / Chosen plans / Users without a plan /
Chosen platforms / Specific users) with chips for plans or platforms, line "This will reach 12,480 users ·
9,102 push devices", Channels switches (Push notification, In-app inbox, WhatsApp disabled),
When to send (Send now / Schedule, Send at), amber "Send…" button.
Right card "History": filter Show, list of sent notifications with status badge, kind, audience, time,
stats "Audience · Inbox · Push sent, failed, skipped", Details and Cancel buttons.
```

### 23. Staff and Roles
```
Staff: search name or email, Status filter, "Invite staff" button. Table: Name, Role, Status, 2FA, Last sign-in.
Invite dialog: Name, Work email, Role.
Roles: list of roles; editor with Name, Description and permission checkboxes grouped (Dashboard & analytics,
Content, Users, Monetisation, Support & communication, Administration).
```

### 24. Audit log
```
Audit log: filters Action, Actor id, Item type, Item id, From / To (India time).
Table: When, Who, Action, Item, Changes (from → to).
```

### 25. Settings
```
Settings with tabs: App settings, Integrations, Pages.
App settings: Maintenance mode (switch, Message viewers see, Expected back), App versions table (Platform,
Minimum, Latest, Store link), Support contacts (email, phone, WhatsApp, hours), Legal links (terms, privacy,
refund, about).
Integrations: "Push notifications (Firebase)" check card (Check button, result badge Reachable, Configured,
Project, Firebase answered with), then a grid of integration cards (video, images, payments, email, sign-in)
with Connected / Not configured badges.
Pages: list of content pages with a markdown editor and preview.
```

### 26. My account
```
My account: name, email and role badge. Cards:
- Notifications in this browser: On/Off badge, "Turn on in this browser" button, "Send a test", switches for
  alerts (New support requests, Viewer replies, Titles submitted for review, Failed renewals).
- Two-step sign-in (2FA): QR code setup, 6-digit code.
- Change password: Current password, New password, Repeat.
```

---

## Step 4. Light theme prompt (paste last)

```
Make a light version of all screens with the same layout. Warm paper feel:
background #F6EEE0, sidebar #FBF6EA, cards #FDF9F1, raised #F6EDDA, inputs #EDE1C8, borders #E4D6BA,
text #2A2117, secondary #5C4D39, hints #6A5B46. Keep amber #FFB33C for primary buttons, but amber text on
cards is #7D4A04. Status: success #166A3A, warning #7A5000, error #AF2038, info #125B8A.
Soft warm shadows instead of borders where it helps.
```
