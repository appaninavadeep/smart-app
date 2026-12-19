# SMART LIFE HUB

A futuristic 3D interactive productivity, multi-language learning, and camera-to-PDF document vault platform built with React, Vite, TypeScript, Tailwind CSS, React Three Fiber, and Supabase.

## Key Features
- **Neural 3D Landing Page** — Scroll-driven 6-chapter 3D tour with blueprint unfold intro, Free Orbit controls, neural brain visual backdrop, and 2D fallback mode.
- **Interactive 3D Hub** — Floating workspace connecting **Smart Planner**, **Language Matrix**, and **Document Vault**.
- **Smart Goal Divider & Event Planner** — Automatic workload division (`Ceiling(Remaining / Days)`), dynamic recalculation, impossible-deadline warnings, Recharts progress charts, calendar view, and streak tracking.
- **Multi-Language Matrix** — Simultaneous English, Kannada (`ಕನ್ನಡ`), Malayalam (`മലയാളം`), and Hindi (`हिन्दी`) learning with transliteration, Web Speech API audio, 10 themed decks (60 curated words), daily 5-word challenge, flashcards, quizzes, and matching game.
- **Camera-to-PDF Scanner** — WebRTC camera capture (or photo import), enhancement filters (`Original`, `Document Color`, `Grayscale`, `Black & White` adaptive thresholding), manual cropping, rotation, multi-page reordering, and A4 PDF export (`jspdf`).
- **Encrypted Document Vault** — Private folders, search, upload, rename, move, preview, download, and delete backed by Supabase Storage signed URLs + IndexedDB local persistence.
- **Installable PWA** — Web app manifest, service worker offline shell, install prompt, and Web Push notification infrastructure.

## Getting Started

```bash
npm install
cp .env.example .env
npm run dev
```

### Build for Production

```bash
npm run typecheck
npm run build
npm run preview
```

## Environment Variables
Copy `.env.example` to `.env`:
- `VITE_SUPABASE_URL` — Your Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Your Supabase publishable/anon key (never use the service-role key on the frontend)
- `VITE_VAPID_PUBLIC_KEY` — Public VAPID key for background Web Push
- `VITE_ENABLE_GOOGLE_AUTH` — Set to `true` after enabling Google OAuth in Supabase

When Supabase credentials are omitted, Smart Life Hub runs seamlessly in **Local Mode** (persisting account hashes in Web Crypto SHA-256, app state in `localStorage`, and PDF binaries in private IndexedDB).

## Supabase Setup & Migrations
1. Create a new Supabase project.
2. Run `supabase/migrations/20261219000000_init_smart_life_hub.sql` in the SQL Editor or via `supabase db push`.
3. Confirm the private `documents` storage bucket and RLS policies are active.
4. Deploy `supabase/functions/send-reminders/index.ts` and configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` as Edge Function secrets.

## Deployment (Vercel)
Push to GitHub and import into Vercel, or run `vercel --prod`. Set the `VITE_*` environment variables in Vercel Project Settings. `vercel.json` includes SPA rewrites and security headers.
