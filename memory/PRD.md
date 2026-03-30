# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: Claude Opus 4.6 via emergentintegrations
- **Audio Transcription**: Whisper via emergentintegrations
- **Scraping**: Apify (TikTok + Instagram)
- **Auth/DB**: Custom Supabase mock (client.ts -> auth_db.py -> MongoDB), JWT_SECRET persistent in .env
- **Payments**: Stripe
- **Email**: Resend (ticket + workflow notifications)
- **Support**: Ticket system via email to socialbasehq@gmail.com

## Completed Features
1. Auth (JWT + Google OAuth) — login redirects to /accounts, session persists across refresh (fixed JWT_SECRET)
2. **TopBar**: Brand selector con logo arrotondato. Icona profilo rimossa.
3. **Sidebar**: Profilo utente con immagine arrotondata. "Assistenza" come NavLink.
4. **Assistenza**: Pagina ticket (/assistenza) — Categoria, Oggetto, Messaggio -> email a socialbasehq@gmail.com via Resend
5. **Brand Logos**: Upload + rimozione logo. "Token non valido" risolto con JWT_SECRET persistente.
6. Builder: AI Chat (Claude), delete confirmation
7. **PED (Piano Editoriale)**: 
   - 3 tab: **PED** (bozze/non approvati), **Programmati** (approvati), **Cestino** (eliminati)
   - Esportazione PDF per condivisione esterna
   - "Integra nel PED" da Analisi Video con copy, hashtags, media e copertina
   - Fix: hashtags.map crash risolto (parsing stringa -> array)
   - Fix: nuovi post non vanno più nel Cestino (deleted_at: null esplicito)
   - Fix: QueryBuilder .not() ora gestisce operatore "is"
8. **Analizza** (3 tab: TikTok | Instagram | Analisi Video):
   - Competitor monitoring, top 3 content, refresh, notifications
   - Analisi Video: Whisper+Claude, two-column layout, music detection, CRUD
   - Bottone "Integra nel PED" visibile nell'header dell'accordion (sempre visibile)
9. **Credits/Pricing**: 60% margin SRL italiana (video_analysis=45, competitor_refresh=20, etc.)
10. Stripe Payments, Workspace/Brand management, Workflow, Collaborators, Dashboard, BrandID
11. Data persistence (localStorage) for BrandID forms
12. Email notifications for workflow tasks

## Key API Endpoints
- `/api/support/ticket` (POST)
- `/api/video/analyze` (POST), `/api/video/analyses/*` (CRUD)
- `/api/ai/*` — Builder, BrandID, PED
- `/api/competitors/*` — Profiles, ranking, refresh
- `/api/stripe/*` — Checkout, webhook, config

## P0 - In Progress
- Media Upload + Google Drive integration in PED (user needs massive storage: ~900 posts/month)

## P1 - Upcoming
- Builder-Competitors Integration (use competitor content as starting point)

## P2 - Backlog
- Refactor server.py into modular FastAPI routers (~2600 lines)
- Production deployment fix (socialbase.pro) - blocked on platform
