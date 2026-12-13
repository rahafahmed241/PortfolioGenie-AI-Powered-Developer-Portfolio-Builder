# PortfolioGenie

Build a developer portfolio from one draft: a website, a PDF and a QR code. You can start from templates, browse published portfolios in Explore, and get an AI review of an existing portfolio.

## Stack
| Part | Service |
|---|---|
| Front end | React 18, Vite, Tailwind CSS, React Router |
| Hosting and server functions (`/api`) | Vercel |
| Database, accounts, file storage, live updates | Supabase (`supabase/schema.sql`) |
| AI review, content enhance, assistant, logo | Google Gemini via `/api/ai` |
| PDF export | Headless Chromium via `/api/pdf` |
| Email notifications (optional) | Resend via `/api/email` |

## Project structure
- `src/pages`: Home, Templates, Builder, Explore, Review, Dashboard, Sign in, public portfolio page
- `src/components`: UI, portfolio templates, builder steps, PDF sheets, messaging
- `src/lib`: data, accounts, storage, AI, PDF and download helpers
- `api/`: Vercel server functions (`team`, `ai`, `pdf`, `email`)
- `supabase/schema.sql`: tables, row-level security rules and the storage bucket

## Run locally
```
npm install
cp .env.example .env   # fill in the keys
npm run dev
```

## Deploy
1. Run `supabase/schema.sql` in the Supabase SQL Editor.
2. Import the repository in Vercel.
3. Add the variables from `.env.example` in Vercel → Settings → Environment Variables.
