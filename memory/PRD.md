# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## User Persona
Italian social media managers and content creators who need tools for TikTok and Instagram content strategy, competitor benchmarking, and editorial planning.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB
- **AI**: Claude Opus 4.6 via emergentintegrations (Emergent LLM Key)
- **Scraping**: Apify Python SDK (clockworks/tiktok-scraper + apify/instagram-reel-scraper)
- **Auth/DB**: Custom Supabase mock (client.ts → auth_db.py → MongoDB)
- **Payments**: Stripe (backend endpoints)
- **Email**: Resend
- **Support Chat**: Tawk.to

## Completed Features
1. Auth (JWT + Google OAuth via Emergent)
2. Workspace/Brand management with data persistence
3. Builder AI Chat with canvas context analysis (Claude)
4. PED (Editorial Plan) generation (Claude)
5. Competitors TikTok + Instagram analysis with Apify (2026-03-28)
6. Competitors: Profili tab first with top 3 content mini-previews (2026-03-28)
7. Competitors: 5-column content grid (2026-03-28)
8. Competitors: "Implementa nel Builder" button
9. Competitors: Notification settings (auto-update toggle, email time picker, in-app) (2026-03-28)
10. Notification bell in sidebar with unread count badge (2026-03-28)
11. Video URL fix - always opens video, not profile
12. Workflow & Collaborators
13. Credits system
14. Email notifications
15. Support chat (instant open)
16. Dashboard with strategic insights
17. Brand Identity feature REMOVED per user request
18. Instagram removed from Builder/PED (kept in Competitors + Dashboard)

## P0 - In Progress
- Stripe Payments (checkout + webhook endpoints exist, needs full testing)

## P1 - Upcoming
- App performance optimization (custom client.ts proxy → caching)
- Media Upload & Google Drive integration in PED

## P2 - Backlog
- Refactor server.py into modular routers (1900+ lines)
- Production deployment fix (platform-level issue)
- Competitors: scheduled auto-refresh job (cron)

## Key API Endpoints
- `/api/auth/*` - Auth endpoints
- `/api/db/{collection}/{operation}` - DB proxy
- `/api/ai/*` - AI endpoints (Claude)
- `/api/competitors/*` - Profiles, content, refresh, settings, auto-refresh
- `/api/notifications/*` - In-app notifications (list, unread, mark-read)
- `/api/stripe/*` - Payment endpoints

## 3rd Party Keys
- Emergent LLM Key (configured)
- Apify API Key (configured)
- Stripe API Key (test key configured)
- Resend API Key (configured)

## Test Reports
- iteration_25.json: Instagram + Notifications + Profili-first (100% pass)
- iteration_24.json: Apify TikTok scraping (100% pass)
