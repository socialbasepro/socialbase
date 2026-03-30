# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: Claude Opus 4.6 via emergentintegrations
- **Audio Transcription**: Whisper via emergentintegrations
- **Scraping**: Apify (TikTok + Instagram)
- **Auth/DB**: Custom Supabase mock (client.ts → auth_db.py → MongoDB)
- **Payments**: Stripe
- **Email**: Resend
- **Chat**: Tawk.to

## Completed Features
1. Auth (JWT + Google OAuth) — login redirects to /accounts
2. **TopBar**: Brand selector shows logo arrotondato (logo_url or initial fallback). Icona profilo rimossa (già in sidebar).
3. **Sidebar**: Profilo utente con immagine arrotondata e bordo primary. Voce "Analizza" (ex "Competitors") senza voce separata "Analisi Video".
4. Builder: Real link/profile previews with yt-dlp, OG tags, platform SVG logos
5. Builder AI Chat with canvas context (Claude)
6. PED with media rules (POST=photos, others=video), MessageCircle comment icon
7. **Analizza page** (3 tab: TikTok | Instagram | Analisi Video):
   - TikTok/Instagram: profili competitor, top 3 contenuti, refresh, notifiche
   - Instagram: "Copia link" (non "Apri") per evitare ERR_BLOCKED_BY_RESPONSE
   - Analisi Video: URL input + accordion analisi salvate (layout 2 colonne: analisi SX, video DX)
   - Music-only detection: Trend, Musica, Copy, Concept Visivo
   - Spoken video: Hook, Contenuto & Tagli (allineati a sinistra), CTA
   - CRUD analisi: salva, lista, rinomina, elimina
8. **Credits/Pricing** ricalcolati per 60% margine netto SRL italiana (75% carico fiscale):
   - Servizi: video_analysis=45, competitor_refresh=20, builder_ai=12, brand_id=25, mockup=20, ped_post=8, copy=8
   - Pack: 100=€4.99, 250=€10.99, 500=€19.99, 1000=€34.99, 5000=€149.99
   - Abbonamenti: Starter €49/500cr, Pro €99/2000cr, Business €199/6000cr
9. Stripe Payments: Credit packs + subscription tiers
10. Workspace/Brand management, Workflow, Collaborators, Dashboard, BrandID
11. Data persistence (localStorage) for BrandID forms
12. Email notifications for workflow tasks

## Key API Endpoints
- `/api/video/analyze` (POST) — Whisper + Claude analysis, saves to DB
- `/api/video/analyses/{client_id}` (GET) — List saved analyses
- `/api/video/analyses/{analysis_id}` (PUT/DELETE) — Rename/delete
- `/api/ai/builder-chat`, `/api/ai/brand-id`, `/api/ai/ped-*` (POST)
- `/api/competitors/*` — Profiles, ranking, refresh, settings
- `/api/stripe/*` — Checkout, webhook, packages

## P1 - Upcoming
- Media Upload + Google Drive integration in PED
- Video playback on hover in Competitors page

## P2 - Backlog
- Refactor server.py into modular FastAPI routers
- Production deployment fix (socialbase.pro)
- Builder-Competitors integration
