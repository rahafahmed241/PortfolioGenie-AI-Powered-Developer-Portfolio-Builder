# PortfolioGenie

Graduation project (front-end track): build a developer portfolio from one draft. You get a website, a PDF and a QR code. Templates, Explore and an AI review are included.

Moved off Whacka on 12 Dec 2026. The pages, components and styles are the same code. Only `src/lib/` (the platform library) was rewritten, with the same function names, so it runs on:

| Need | Service |
|---|---|
| Site hosting + server functions (`/api`) | **Vercel** |
| Database, accounts, files, live updates | **Supabase** (`supabase/schema.sql`) |
| AI (review, enhance, assistant, logo) | **Google Gemini** via `/api/ai` |
| PDF export | Headless Chromium on Vercel (`/api/pdf`) |
| Email for new messages (optional) | **Resend** via `/api/email` |

## Folders
- `src/pages`, `src/components`, `src/hooks`, `src/data`: the app (unchanged)
- `src/lib`: the library (`auth`, `db`, `team`, `storage`, `ai`, `docs`, `download`, `http`, `email`, `useLive`), now on Supabase
- `api/`: Vercel server functions (`team`, `ai`, `pdf`, `email`)
- `supabase/schema.sql`: tables, security rules and storage bucket. Run it once.
- `scripts/import-whacka-export.mjs`: copies the Whacka download (people, files, records) into Supabase

## Run
```
npm install
cp .env.example .env      # fill it in
npm run dev               # site only; `npx vercel dev` also runs /api
npm run build
```

Step-by-step setup (Arabic): **MIGRATION-GUIDE-AR.md**
