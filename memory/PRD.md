# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: Claude Opus 4.6 via emergentintegrations
- **Scraping**: Apify (TikTok + Instagram)
- **Auth/DB**: Custom Supabase mock (client.ts → auth_db.py → MongoDB)
- **Payments**: Stripe (emergentintegrations)
- **Email**: Resend
- **Chat**: Tawk.to

## Completed Features (2026-03-28)
1. Auth (JWT + Google OAuth)
2. Workspace/Brand management with persistence
3. Builder AI Chat with canvas context (Claude Opus 4.6)
4. PED (Editorial Plan) with TikTok + Instagram tabs
5. **Competitors** — Single page with internal TikTok/Instagram toggle, Apify real data, Top 3 content per profile, "Implementa nel Builder", single profile refresh
6. **CompetitorVideoNode** — Custom Builder node with cover image, stats (plays/likes), platform badge
7. **Floating Sidebar** — Glassmorphism card with rounded-2xl, gap from edges, collapsed state
8. **Stripe Payments** — Credit packs + subscription tiers, checkout sessions, webhook handling, payment status polling
9. **Email Notifications** — Competitor digest with beautiful Resend template, daily scheduler
10. **MongoDB Indexes** — Performance optimization for all major collections
11. Workflow & Collaborators with email invitations
12. Dashboard with strategic AI insights
13. BrandID generation with data persistence

## P1 - Upcoming
- Media Upload + Google Drive integration in PED
- App performance optimization (frontend bundle, lazy loading)

## P2 - Backlog
- Refactor server.py into modular FastAPI routers
- Production deployment fix (socialbase.pro)
- Builder-Competitors deep integration
