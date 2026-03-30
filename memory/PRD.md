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
2. TopBar: User avatar icon replaces notification bell
3. Builder: Real link/profile previews with yt-dlp, OG tags, platform SVG logos
4. Builder AI Chat with canvas context (Claude)
5. PED with media rules (POST=photos, others=video), MessageCircle comment icon
6. **Analizza page** (formerly "Competitors"):
   - Sidebar renamed from "Competitors" to "Analizza"
   - Three tabs: TikTok | Instagram | Analisi Video
   - TikTok/Instagram tabs: Add profiles, top 3 content per profile, refresh, settings
   - Instagram: "Copia link" instead of "Apri" (avoids ERR_BLOCKED_BY_RESPONSE)
   - Analisi Video tab: URL input + saved analyses in accordion
   - **Two-column analysis layout**: Analysis content LEFT, video preview RIGHT
   - **Music-only video detection**: Shows Trend, Musica, Copy, Concept Visivo
   - **Spoken video analysis**: Shows Hook, Contenuto & Tagli, CTA, Descrizione
   - CRUD: Save, list, rename, delete analyses
   - Mini content cards with "Analizza" hover button on each competitor video
7. Stripe Payments: Credit packs + subscription tiers
8. Workspace/Brand management, Workflow, Collaborators, Dashboard, BrandID
9. Data persistence (localStorage) for BrandID forms
10. Email notifications for workflow tasks

## Key API Endpoints
- `/api/video/analyze` (POST) — Whisper + Claude analysis, saves to DB
- `/api/video/analyses/{client_id}` (GET) — List saved analyses
- `/api/video/analyses/{analysis_id}` (PUT) — Rename analysis
- `/api/video/analyses/{analysis_id}` (DELETE) — Delete analysis
- `/api/ai/builder-chat` (POST, streaming)
- `/api/ai/brand-id`, `/api/ai/ped-inspiration`, `/api/ai/ped-suggest` (POST)
- `/api/competitors/*` — Profiles, ranking, refresh, settings

## Routing
- `/competitors` — Main "Analizza" page with 3 tabs
- `/video-analysis` → Redirects to `/competitors?tab=analysis`

## P1 - Upcoming
- Media Upload + Google Drive integration in PED
- Video playback on hover in Competitors page

## P2 - Backlog
- Refactor server.py into modular FastAPI routers
- Production deployment fix (socialbase.pro)
- Builder-Competitors integration
