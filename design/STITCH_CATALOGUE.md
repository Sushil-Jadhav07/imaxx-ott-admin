# IMAXX TV admin: Movies, Series, Media library and Home builder screens for Stitch

Stitch prompts for the catalogue pages: **Movies, Series, Media library and Home builder**, with list pages, detail pages, create and edit screens, delete dialogs and the row kebab (⋮) menus. Fields, options and messages are taken from the dashboard code (`src/pages/Titles.jsx`, `TitleEditor.jsx`, `Media.jsx`, `HomeBuilder.jsx`, `src/components/content`, `video`, `home` and `src/contracts`).

**How to use it in Stitch**

1. Start a **Web** project and paste the **style prompt** first, so every screen matches the rest of the dashboard.
2. Then paste the screen prompts one at a time, in the order given under **Screens**.

---

## Style prompt (paste first)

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

## Screens

**Today vs. new:** the live dashboard already has the Movies and Series lists, the New title pop-up, the title editor, the Media library (videos) and the Home builder. The **detail pages** (read-only overview of a title or a video), the **Images** tab in the Media library and the **kebab menus** are new designs. Lists show **10 rows per page** with the pager inside the table card ("1–10 of 184 · Page 1 of 19 · Previous · Next").

Generate in this order: the kebab menus (A1, B1, C1), then each list, then detail, create/edit and delete.

Also new: the **Seasons** column on the Series list, and the **Length** column, search box and **Kind** filter in the Media library. The API may need small additions for them.

---

### A. Movies and Series

#### A1. Title kebab menu (shared)
```
Row actions menu for a movie or series, opened from a 32px round ghost button with a vertical three-dot icon (⋮)
at the right end of each row. Floating card (surface #272727, border #363636, 12px radius, soft shadow), 220px wide.
Items, 36px high, 16px icon + label:
- View details (eye)
- Edit (pencil)
- Open on the viewer site (external link; only when published)
- Duplicate (copy)
- Publish now / Unpublish (rocket / eye-off; label follows the status)
- Submit for review (send)
- a thin divider
- Delete (trash, red #FF6B7A)
Show it open over a table row.
```

#### A2. Movies list
```
Admin page "Movies", subtitle "Every movie in the catalogue, newest change first."
Header right: amber "New movie" button with a plus icon.
Filter card (rounded, #1F1F1F): search "Search by title", then dropdowns Status (All / Draft / Scheduled /
Published / Unpublished), Access (Free / Subscription / Rent / Buy), Language, Category, Genre, chips
"Featured" and "Coming soon", and Sort (Recently updated / Title A to Z / Release date / Recently published).
Table card: columns Title (44x66 poster, bold name, slug in small monospace grey underneath), Status badge
(Draft grey, Scheduled blue with the date, Published green, Unpublished amber), Access (small badges:
Subscription, Rent ₹79, Buy ₹199, Free), Rating (U, UA 13+, A), Languages (Hindi, Tamil…), Updated
("2 Jan 2027, 4:10 pm"), kebab menu (⋮).
10 rows of Indian film titles; pager strip at the bottom of the card: "1–10 of 64 · Page 1 of 7 · Previous · Next".
```

#### A3. Series list
```
Same layout as the Movies list, titled "Series" with an amber "New series" button.
Extra column after Title: "Seasons" ("3 seasons · 24 episodes"). Status, Access, Rating, Languages, Updated,
kebab menu. 10 rows, pager in the table footer.
```

#### A4. New title dialog
```
Centred modal, 520px, title "New title", subtitle "It is saved as a draft. Add the details next."
Fields: Type (Movie / Series as two selectable cards with film and TV icons; note "Cannot be changed later"),
Title (placeholder "Steel City"), Slug (a "/" prefix box, auto-filled from the title as you type, e.g.
"steel-city", with a small amber link icon and the hint "Made from the name automatically. Type here to set
your own."; a "Make from name" button appears when it differs).
Footer: ghost "Cancel", amber "Create draft".
```

#### A5. Movie detail (new)
```
Read-only overview of one movie, e.g. "Steel City".
Header: back link "Movies", the title with a status badge (Published) and on the right an amber "Edit" button
plus the kebab menu (⋮).
Hero: the banner image full width (16:9, rounded 16px) with a dark bottom gradient; the 2:3 poster overlaps the
lower-left corner; next to it the title logo, year, length ("2h 14m"), age rating (UA 13+), original language.
Below, two columns.
Left:
- "Synopsis": short synopsis in bold, full synopsis under it.
- "Tags": chips for Genres, Categories, Content languages, Audio languages; content warnings as amber chips.
- "Cast and crew": round photos with name and role (Cast, Director, Writer, Producer, Music), character name
  for cast.
- "Videos": the main video and trailer as cards with a thumbnail, status (Ready), length, sizes (1080p, 720p,
  480p), subtitles (Hindi, English) and an intro/credits markers line.
Right:
- "Publishing": status, published on / goes live at (India time), "Viewer site" link, Featured and Coming soon
  flags.
- "Access and pricing": How viewers can watch (badges), Rent ₹79 for 48 hours, Buy ₹199, Downloads allowed,
  downloads expire after 7 days.
- "Search engines": page title and description preview like a search result.
- "Activity": created and last updated, with who changed it.
```

#### A6. Series detail (new)
```
Same header and hero as the movie detail (no length; "3 seasons · 24 episodes" instead).
Main column adds "Seasons and episodes": season tabs (Season 1, Season 2, Season 3) with the season poster,
year and status; an episode list with episode number, 16:9 thumbnail, title, length, release date, status badge,
"Free preview" tag, and a small kebab per episode (Edit, Publish / Unpublish, Delete).
Buttons "Add episode" and "Add season"; season-level actions "Publish whole season" and "Schedule whole season".
```

#### A7. Title editor (edit)
```
Edit page for one title. Back link, title as page heading, type under it (Movie / Series).
Two columns: form on the left, a sticky "Publishing" panel on the right.
Left cards:
1. "Basics": Title (full width), Slug ("/" prefix, "Make from name" button, hint "The address of the title page.
   Changing it breaks old links."), Age rating (U, UA 7+, UA 13+, UA 16+, A), Release year, Release date,
   Length (minutes, movies only), Original language, Short synopsis, Synopsis, Content warnings (chips:
   Violence, Strong language, Sexual content, Nudity, Drug use, Alcohol and smoking, Horror, Self-harm),
   switches Featured and Coming soon.
2. "Access and pricing": How viewers can watch (toggle chips Free, Subscription, Rent, Buy), Rent price (₹),
   Rent window (hours), Buy price (₹), Downloads allowed switch, Downloads expire after (days).
3. "Tags": chip pickers Genres, Categories, Content languages, Audio languages.
4. "Images": drop-zone tiles in their real shapes: Poster (2:3), Banner (16:9), Thumbnail (16:9), Title logo
   (transparent PNG), each "Click or drop a file", with Replace / Choose existing / Remove on hover.
5. "Videos" (movies): main video and trailer cards with upload progress, Processing, Ready or "Processing
   failed · Try again"; "Import from link" (Link to the video file, Use as); "Add subtitles" (Subtitle file,
   Language code, Name in the player); "Skip intro and credits" markers with "Use player time".
6. "Seasons and episodes" (series).
7. "Cast and crew": "Find a person to credit" search, rows with photo, name, role dropdown, character, drag
   to reorder, remove.
8. "Search engines": Page title, Page description with a Google-style preview.
Sticky bottom bar when something changed: "Unsaved changes" with ghost "Discard" and amber "Save".
Right panel "Publishing": status badge, "Before you can publish" checklist (red items like "Add a poster",
"Upload the main video", or green "Everything needed is filled in."), "Goes live at (India time, +05:30)",
buttons "Publish now", "Schedule", "Submit for review", and small actions Duplicate / Delete.
```

#### A8. Season and episode dialogs
```
Two modals side by side.
"New season": Season number, Name (optional), Release year (optional), Synopsis (optional), Season poster tile.
"New episode": Episode number, Title, Synopsis, Length (minutes), Release date, Thumbnail tile (16:9),
"Free preview" switch ("Anyone can watch this episode"). Footer: Cancel, amber Save.
```

#### A9. Delete title
```
Small confirmation modal: red-tinted trash icon, title "Delete Steel City?", text "The title, its videos and its
credits are removed. This cannot be undone." Ghost "Cancel", red "Delete".
Blocked version (the server refuses the delete): amber warning icon, "Steel City cannot be deleted",
the server's reason under it, and the suggestion "Unpublish it instead.", buttons "Close" and amber "Unpublish instead".
```

---

### B. Media library

#### B1. Media kebab menu
```
⋮ menu for a video row: Preview (play), Open its title (film), Copy video id (copy), Upload again
(refresh; only when failed), divider, Delete video (trash, red).
For an image card: Preview, Copy image address, Used by…, divider, Delete image (red).
```

#### B2. Media library: Videos tab
```
Admin page "Media library", subtitle "Every uploaded video. Open its movie or episode to replace it, add
subtitles or set markers." Tabs: "Videos" (selected) and "Images".
Filter card: search "Search by title", Status (All / Waiting for upload / Processing / Ready / Failed),
Kind (Main video / Trailer).
Table card: Belongs to (16:9 thumbnail, title name, "Season 1 · Episode 4" for episodes), Kind badge
(Main / Trailer), Status badge (Uploading blue, Processing amber with a spinner, Ready green, Failed red),
Progress (thin amber bar with "68%"), Length, Started ("1 Jan 2027, 6:05 pm"), kebab (⋮).
10 rows, pager in the table footer.
```

#### B3. Media library: Images tab (new)
```
Same page, "Images" tab selected. Filter: Kind (Poster, Banner, Thumbnail, Logo, Photo), search by file name.
A responsive grid of image cards (6 per row on desktop): the image in its own shape on a dark tile, file name,
kind badge, size ("1280 × 720"), uploaded date; a kebab (⋮) on hover. Top right: amber "Upload image" button.
Pager under the grid: "1–18 of 240 · Previous · Next".
```

#### B4. Video detail (new)
```
Detail page for one video. Header: back link "Media library", "Steel City · Main video", Ready badge, kebab.
Left: a large 16:9 player with the IMAXX amber progress bar and controls.
Right cards:
- "Details": Belongs to (link to the title), Kind, Length "2:14:08", Sizes (1080p, 720p, 480p), Audio tracks,
  Uploaded on, Source (Upload / Imported from link).
- "Subtitles": rows with language name and code (Hindi · hi), remove button; "Add subtitles" button.
- "Skip intro and credits": Intro start, Intro end, Credits start (mm:ss), "Use player time" buttons, "Save markers".
- Danger zone: "Delete video" (red outline) with the note "The title loses this video".
```

#### B5. Upload and import dialog
```
Modal "Add a video" with two tabs: "Upload a file" (big dashed drop zone "Drop a video file or click to choose",
formats note, then a progress row with file name, percent, speed and "Cancel upload") and "Import from link"
(Link to the video file, Use as: Main video / Trailer). Footer: Cancel, amber "Upload" / "Import".
```

---

### C. Home builder

#### C1. Row kebab menu
```
⋮ menu for a home-screen row: Edit row (pencil), Choose titles (list; only for hand-picked rows), Duplicate
(copy), Copy to page… (arrow to page), Move up / Move down, Activate / Deactivate, divider, Delete row (red).
```

#### C2. Home builder page
```
Admin page "Home builder", subtitle "The rows each page of the apps shows, top to bottom."
Top bar: "App page" as segmented tabs (Home, Movies, Series, Kids), "Copy to page" secondary button, amber
"New row" button.
Two columns.
Left, table card of rows: Order (drag handle + up/down), Row (title and subtitle; type badge under it: Hero
banner, Picked by hand, Top 10, Category, Genre, Language, New releases, Coming soon, Continue watching,
Watchlist), Shows ("8 titles", "Newest first · up to 20", "Filled for each viewer in the app"), Apps (platform
chips: Android, iOS, Web, Android TV…), Schedule ("From 1 Jan · until 15 Jan" or "Always"), Active switch,
kebab (⋮).
Right, sticky "Preview" card: a phone-shaped (or TV-shaped) frame rendering the page: hero banner carousel,
then rows of poster, landscape or numbered Top-10 cards. Controls above it: Preview platform (Android, iOS,
Web, Android TV, Fire TV…) and Viewer age limit (All, 7+, 13+, 16+, 18+).
```

#### C3. Create / edit row dialog
```
Modal "New row" (or "Edit Trending now"), 640px.
Row type as a grid of selectable cards with icons and one-line descriptions: Hero banner, Picked by hand,
Top 10, Category, Genre, Language, New releases, Coming soon, Continue watching, Watchlist.
Fields: Title (optional, hint "The heading shown above the row"), Subtitle (optional), Category / Genre /
Language picker (for those types), Card style (Poster / Landscape / Numbered as three visual thumbnails),
Order of titles (Newest first / Title A to Z / Release date), Most titles shown, Show in (platform chips),
Show from (optional) and Hide after (optional) with the hint "India time", Active switch.
Footer: Cancel, amber "Save row".
```

#### C4. Choose titles for a row
```
Modal "Titles in Trending now" for hand-picked, Top 10 and hero banner rows.
Top: "Find a title to add" search with results (poster, name, type, status) and an "Add" button.
Below: the chosen titles as a numbered list with drag handles, poster, name and a remove button; a counter
"8 of 10" and the note "This row is full." when at the limit.
Hero banner version: each item also has Headline (optional), Button label (optional) and a banner image tile
with the hint "Without one, the title's banner is used."
Footer: Cancel, amber "Save".
```

#### C5. Delete row
```
Small confirmation modal: "Delete Trending now?", "The row disappears from the Home page of the apps.
This cannot be undone." Ghost "Cancel", red "Delete".
```
