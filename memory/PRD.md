# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: Claude Opus 4.6 via emergentintegrations (connected everywhere)
- **Audio Transcription**: Whisper via emergentintegrations
- **Scraping**: Apify (TikTok: clockworks/tiktok-scraper, Instagram: apify/instagram-reel-scraper + apify/instagram-profile-scraper)
- **Auth/DB**: Custom Supabase mock (client.ts -> auth_db.py -> MongoDB)
- **Payments**: Stripe (emergentintegrations)
- **Email**: Resend
- **Chat**: Tawk.to

## Completed Features
1. Auth (JWT + Google OAuth) — login redirects to /accounts
2. TopBar: User avatar icon replaces notification bell
3. Builder: Real link preview fetching OG tags via httpx
4. Builder: ProfileNode with real platform logos (TikTok SVG, Instagram, YouTube)
5. Builder: GroupNode wider (minWidth 400px) with better header spacing
6. Builder: NodeDeleteButton shared component — "Elimina?" red border + Si/No
7. Builder: CompetitorVideoNode with cover, stats, platform badge
8. Builder AI Chat with canvas context (Claude)
9. PED (Editorial Plan) with TikTok + Instagram tabs, media rules (POST=photos, others=video)
10. PED comment icon changed to MessageCircle
11. Competitors: Single page with internal TikTok/Instagram toggle
12. Competitors: Instagram scraping via Apify (30-day window, all_posts fallback)
13. Competitors: Instagram profile scraping via apify/instagram-profile-scraper
14. Competitors: Top 3 content per profile + "Implementa nel Builder"
15. Competitors: Mini content cards with "Analizza" hover button → navigates to Video Analysis
16. Competitors: Email digest notifications with Resend template + daily scheduler
17. Sidebar: Floating card design with glassmorphism
18. Stripe Payments: Credit packs + subscription tiers
19. MongoDB Indexes: Performance optimization
20. Workspace/Brand management, Workflow, Collaborators, Dashboard, BrandID
21. **Video Analysis (Analisi Video)**: Full restructure (2026-03-30)
    - Tab-based UI: COMPETITORS tab (profiles + top 3 videos) | ANALISI EFFETTUATE tab (saved analyses accordion)
    - Backend: Whisper audio transcription → Claude structural analysis
    - Music-only video detection: shows Trend, Musica, Copy, Visual Concept
    - Spoken video analysis: shows Hook, Content & Cuts, CTA, Description
    - CRUD: Save, list, rename, delete analyses
    - Integration from Competitors page via "Analizza" button + URL param

## Key API Endpoints
- `/api/video/analyze` (POST) — Download video, transcribe with Whisper, analyze with Claude, save to DB
- `/api/video/analyses/{client_id}` (GET) — List saved analyses
- `/api/video/analyses/{analysis_id}` (PUT) — Rename analysis
- `/api/video/analyses/{analysis_id}` (DELETE) — Delete analysis
- `/api/ai/builder-chat` (POST, streaming)
- `/api/ai/brand-id` (POST)
- `/api/ai/ped-inspiration` (POST)
- `/api/ai/ped-suggest` (POST)
- `/api/competitors/*` — Profiles, ranking, refresh, settings

## Known Limitations
- Instagram CDN cover image URLs are temporary (Play icon fallback shown)
- TikTok CDN cover images may expire (CORS issues)
- Claude AI endpoints may timeout on first call (latency)

## P1 - Upcoming
- Media Upload + Google Drive integration in PED
- Video playback on hover in Competitors page
- App performance optimization (frontend bundle, lazy loading)

## P2 - Backlog
- Refactor server.py into modular FastAPI routers
- Production deployment fix (socialbase.pro)
- Builder-Competitors integration (use competitor content as starting point)
