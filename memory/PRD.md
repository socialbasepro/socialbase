# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: Claude Opus 4.6 via emergentintegrations (connected everywhere)
- **Scraping**: Apify (TikTok: clockworks/tiktok-scraper, Instagram: apify/instagram-reel-scraper + apify/instagram-profile-scraper)
- **Auth/DB**: Custom Supabase mock (client.ts -> auth_db.py -> MongoDB)
- **Payments**: Stripe (emergentintegrations)
- **Email**: Resend
- **Chat**: Tawk.to

## Completed Features
1. Auth (JWT + Google OAuth) — login redirects to /accounts (2026-03-29)
2. TopBar: User avatar icon replaces notification bell (2026-03-29)
3. Builder: Real link preview fetching OG tags via httpx (title, description, image, favicon) (2026-03-29)
4. Builder: ProfileNode with real platform logos (TikTok SVG, Instagram, YouTube) (2026-03-29)
5. Builder: GroupNode wider (minWidth 400px) with better header spacing (2026-03-29)
6. Builder: NodeDeleteButton shared component — "Elimina?" red border + Si/No (2026-03-29)
7. Builder: CompetitorVideoNode with cover, stats, platform badge
8. Builder AI Chat with canvas context (Claude)
9. PED (Editorial Plan) with TikTok + Instagram tabs
10. Competitors: Single page with internal TikTok/Instagram toggle
11. Competitors: Instagram scraping via Apify (30-day window, all_posts fallback) (2026-03-29)
12. Competitors: Instagram profile scraping via apify/instagram-profile-scraper (2026-03-29)
13. Competitors: Top 3 content per profile + "Implementa nel Builder"
14. Competitors: Email digest notifications with Resend template + daily scheduler
15. Sidebar: Floating card design with glassmorphism
16. Stripe Payments: Credit packs + subscription tiers
17. MongoDB Indexes: Performance optimization
18. Workspace/Brand management, Workflow, Collaborators, Dashboard, BrandID

## Known Limitations
- Instagram CDN cover image URLs are temporary (Play icon fallback shown)
- Claude AI endpoints may timeout on first call (latency)

## P1 - Upcoming
- Media Upload + Google Drive integration in PED
- App performance optimization (frontend bundle, lazy loading)

## P2 - Backlog
- Refactor server.py into modular FastAPI routers
- Production deployment fix (socialbase.pro)
