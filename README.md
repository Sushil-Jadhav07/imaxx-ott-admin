# IMAXX TV Admin

The staff dashboard for IMAXX TV, an OTT platform. It is a static React app (Vite, Tailwind CSS) that talks to the
IMAXX API.

## Setup

Requirements: Node 20.19 or newer and npm 10+.

```bash
npm install
cp .env.example .env     # then check VITE_API_BASE_URL
npm run dev              # http://localhost:5173
```

The API only accepts browser requests from `http://localhost:5173`, `http://localhost:3000` and
`https://adminimaxx.asynk.in`, so keep the dev and preview port at 5173.

## Environment variables

| Variable | Needed | Meaning |
| --- | --- | --- |
| `VITE_API_BASE_URL` | yes | API base URL **without** `/admin`, for example `https://imaxx-api-746079734000.asia-south1.run.app/api/v1` |
| `VITE_VIEWER_URL` | no | Address of the viewer website. Adds an "open title page" link to published titles |

These values are built into the public JavaScript: never put passwords, tokens or provider keys in them.
Without `VITE_API_BASE_URL` the app shows an "API not configured" screen.

## Build

| Command | What it does |
| --- | --- |
| `npm run build` | Static production build in `dist/` |
| `npm run preview` | Serve the built `dist/` on port 5173 |
| `npm run lint` | ESLint |

## Deploy (for example Hostinger, adminimaxx.asynk.in)

1. Set `VITE_API_BASE_URL` in `.env`, then `npm run build`.
2. Upload **everything inside `dist/`** to the subdomain's web root (`public_html`). Include the hidden `.htaccess`
   file (turn on "show hidden files" in the file manager). Delete the old files first.
3. Open the site and sign in with your staff account.

`.htaccess` makes page reloads and direct links work, forces HTTPS and sets caching. No Node.js server is needed
on the host.
