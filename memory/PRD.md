# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: Claude Opus 4.6 via emergentintegrations
- **Scraping**: Apify (TikTok + Instagram)
- **Auth/DB**: Custom Supabase mock (client.ts -> auth_db.py -> MongoDB)
- **Payments**: Stripe (emergentintegrations)
- **Email**: Resend
- **Chat**: Tawk.to

## Completed Features
1. Auth (JWT + Google OAuth) — login redirects to /accounts
2. Workspace/Brand management with persistence
3. Builder AI Chat with canvas context (Claude Opus 4.6)
4. Builder: Enhanced delete confirmation with red "Elimina?" + Si/No buttons (NodeDeleteButton.tsx)
5. Builder: CompetitorVideoNode with cover, stats, platform badge
6. PED (Editorial Plan) with TikTok + Instagram tabs
7. **Competitors**: Single page with internal TikTok/Instagram toggle (2026-03-28)
8. **Competitors**: Instagram scraping working via Apify with 30-day window (2026-03-28)
9. **Competitors**: Top 3 content per profile + "Implementa nel Builder"
10. **Competitors**: Single profile refresh ("Aggiorna")
11. **Competitors**: Email digest notifications with beautiful Resend template + daily scheduler
12. **Sidebar**: Floating card design with rounded-2xl, glassmorphism, gap from edges (2026-03-28)
13. **TopBar**: User avatar icon (replaces notification bell) (2026-03-28)
14. **Stripe Payments**: Credit packs + subscription tiers, checkout, webhook, status polling
15. **MongoDB Indexes**: Performance optimization for all major collections
16. Workflow & Collaborators with email invitations
17. Dashboard with strategic AI insights
18. BrandID generation with data persistence

## Known Limitations
- Instagram CDN cover image URLs are temporary and may not always load in browser (Play icon fallback shown)
- Production deployment (socialbase.pro) requires manual re-deploy

## P1 - Upcoming
- Media Upload + Google Drive integration in PED
- App performance optimization (frontend bundle, lazy loading)

## P2 - Backlog
- Refactor server.py into modular FastAPI routers
- Production deployment fix (socialbase.pro)
- Builder-Competitors deep integration
