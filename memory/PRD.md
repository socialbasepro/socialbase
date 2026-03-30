# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: Claude Opus 4.6 via emergentintegrations
- **Audio Transcription**: Whisper via emergentintegrations
- **Scraping**: Apify (TikTok + Instagram)
- **Auth/DB**: Custom Supabase mock (client.ts → auth_db.py → MongoDB), JWT_SECRET persistent in .env
- **Payments**: Stripe
- **Email**: Resend (ticket + workflow notifications)
- **Support**: Ticket system via email to socialbasehq@gmail.com

## Completed Features
1. Auth (JWT + Google OAuth) — login redirects to /accounts, **session persists across refresh** (fixed JWT_SECRET)
2. **TopBar**: Brand selector con logo arrotondato (logo_url o iniziale). Icona profilo rimossa.
3. **Sidebar**: Profilo utente con immagine arrotondata e bordo primary/30. "Assistenza" come NavLink.
4. **Assistenza**: Pagina ticket (/assistenza) — Categoria, Oggetto, Messaggio → email a socialbasehq@gmail.com via Resend
5. **Brand Logos**: Upload + **rimozione** logo dal profilo. "Token non valido" risolto con JWT_SECRET persistente.
6. Builder: Real link/profile previews, AI Chat (Claude), delete confirmation
7. PED: Media rules (POST=photos, others=video), MessageCircle, AI suggestions
8. **Analizza** (3 tab: TikTok | Instagram | Analisi Video):
   - Competitor monitoring, top 3 content, refresh, notifications
   - Instagram: "Copia link" (non "Apri")
   - Analisi Video: Whisper+Claude, two-column layout, music detection, CRUD
9. **Credits/Pricing**: 60% margin SRL italiana (video_analysis=45, competitor_refresh=20, etc.)
10. Stripe Payments, Workspace/Brand management, Workflow, Collaborators, Dashboard, BrandID
11. Data persistence (localStorage) for BrandID forms
12. Email notifications for workflow tasks

## Key API Endpoints
- `/api/support/ticket` (POST) — Send ticket email to socialbasehq@gmail.com
- `/api/video/analyze` (POST), `/api/video/analyses/*` (CRUD)
- `/api/ai/*` — Builder, BrandID, PED
- `/api/competitors/*` — Profiles, ranking, refresh
- `/api/stripe/*` — Checkout, webhook, config

## P1 - Upcoming
- Media Upload + Google Drive integration in PED
- Video playback on hover in competitor cards

## P2 - Backlog
- Refactor server.py into modular FastAPI routers
- Production deployment fix (socialbase.pro)
- Builder-Competitors integration
