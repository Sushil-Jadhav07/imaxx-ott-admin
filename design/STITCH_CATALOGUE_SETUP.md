# IMAXX TV admin: Catalogue setup screens for Stitch

Stitch prompts for **Categories, Languages, Genres and People**: list pages, detail pages, add/edit dialogs, delete dialogs and the row kebab (⋮) menu. Fields and messages are taken from the dashboard code (`src/pages/Taxonomy.jsx`, `src/pages/People.jsx`, `src/components/PersonDialog.jsx`).

**How to use it in Stitch**

1. Start a **Web** project and paste the **style prompt** first, so every screen matches the rest of the dashboard.
2. Then paste the screen prompts one at a time, in order: 1 (kebab menu), the lists, the detail pages, the dialogs.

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

These four pages share one pattern. Generate them in this order:

1. the shared kebab menu
2. each list page
3. each detail page
4. the add/edit dialog
5. the two delete dialogs

**Today vs. new:** the live dashboard has no detail pages yet, and its rows show separate Edit and Delete buttons. The detail pages and the kebab menu below are new designs. Title counts and "titles using it" lists on detail pages need an API change, except **Credits** on People, which exists now.

### a. Kebab menu (shared)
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

### b. Categories list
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

### c. Languages list
```
Admin page "Languages", subtitle "Content languages for browsing, audio languages for the player."
Header right: amber "New language" button.
Filters: "Used for" dropdown (Content and audio / Content languages / Audio languages), status dropdown.
Table columns: Order (drag handle), Name (thumbnail, English name bold with the native name beside it in grey,
e.g. "Hindi  हिन्दी", "Tamil  தமிழ்", "Bhojpuri  भोजपुरी"), Code (muted monospace: hi, ta, bho, en-IN),
Used for (small badges: blue "content", amber "audio"), Active (switch), kebab menu (⋮).
Show 7 rows.
```

### d. Genres list
```
Admin page "Genres", subtitle "Shown alphabetically in the apps."
Header right: amber "New genre" button. Filter: status dropdown.
Table (no ordering, alphabetical): Name (bold), Slug (muted monospace), Active (switch), kebab menu (⋮).
No images on genres. Show 10 rows: Action, Biography, Crime, Family, Fantasy, Horror, Musical, Mystery,
Sci-fi, Sports.
```

### e. People list
```
Admin page "People", subtitle "Cast and crew. One record per person, reused across titles."
Header right: amber "New person" button. Search box "Search people".
Table columns: Name (40px round photo or a grey person icon placeholder, bold name, one-line bio in grey),
Credits (number of titles they are credited on, right aligned), kebab menu (⋮: View details, Edit, Delete).
Pagination at the bottom: "1–20 of 184" with previous/next.
Show 8 Indian actor and crew rows with varied credit counts (0 to 14).
```

### f. Category detail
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

### g. Language detail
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

### h. Genre detail
```
Compact detail page for one genre, e.g. "Crime".
Header: breadcrumb "Catalogue setup / Genres / Crime", title, Active badge, "Edit" button, kebab menu (⋮).
Card "Details": Name, Slug (monospace with copy), Status, Last updated.
Card "Titles in this genre": count and a grid of 6 small posters with names, plus "View all".
```

### i. Person detail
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

### j. Add / edit dialog (one design per kind)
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

### k. Delete confirmation (allowed)
```
A small centred confirmation modal, 440px wide.
A red-tinted circular icon with a trash symbol at the top, title "Delete Action?", body text
"Deleting cannot be undone." Footer: ghost "Cancel" and a solid red "Delete" button
(the red button shows a spinner while deleting). Background page dimmed with a dark blurred overlay.
For People the body text reads "A person who is credited on a title cannot be deleted."
```

### l. Delete blocked (still in use)
```
The same modal after the server refuses the delete.
Amber warning icon, title "Action is still in use", body:
"Titles still use it, so it cannot be deleted. Deactivate it instead (turn off Active)."
Footer: ghost "Close" and an amber "Deactivate instead" button.
People version: "This person is still credited on a title. Remove the credit first." with a
"View credits" button.
```

