# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB
- **AI**: Claude Opus 4.6 via emergentintegrations
- **Scraping**: Apify (clockworks/tiktok-scraper + apify/instagram-reel-scraper)
- **Auth/DB**: Custom Supabase mock (client.ts → auth_db.py → MongoDB)
- **Payments**: Stripe | **Email**: Resend | **Chat**: Tawk.to

## Completed Features
1. Auth (JWT + Google OAuth)
2. Workspace/Brand management
3. Builder AI Chat with canvas context (Claude)
4. PED with TikTok + Instagram tabs (2026-03-28)
5. Competitors: Profili-only with TikTok/Instagram sections (2026-03-28)
6. Competitors: Top 3 content per profile + "Implementa nel Builder" grouped (2026-03-28)
7. Competitors: Instagram scraping via Apify (2026-03-28)
8. Competitors: Notification settings (auto-update, email, in-app)
9. Builder: Auto-groups competitor videos in GroupNode (2026-03-28)
10. Sidebar: Bell icon notification (no text label)
11. PED: AI Inspiration removed (2026-03-28)
12. Workflow & Collaborators
13. Credits system, Email notifications, Dashboard insights

## P0 - Pending
- Stripe Payments full testing

## P1 - Upcoming
- App performance optimization
- Media Upload + Google Drive in PED
- Scheduled auto-refresh cron job

## P2 - Backlog
- Refactor server.py into modular routers
- Production deployment fix
