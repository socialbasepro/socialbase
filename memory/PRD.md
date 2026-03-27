# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## User Persona
Italian social media managers and content creators who need tools for TikTok content strategy, competitor benchmarking, and editorial planning.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB
- **AI**: Claude Opus 4.6 via emergentintegrations (Emergent LLM Key)
- **Scraping**: Apify Python SDK (clockworks/tiktok-scraper)
- **Auth/DB**: Custom Supabase mock (client.ts → auth_db.py → MongoDB)
- **Payments**: Stripe (backend endpoints)
- **Email**: Resend
- **Support Chat**: Tawk.to

## Completed Features
1. Auth (JWT + Google OAuth via Emergent) ✅
2. Workspace/Brand management with data persistence ✅
3. Builder AI Chat with canvas context analysis (Claude) ✅
4. PED (Editorial Plan) generation (Claude) ✅
5. Competitors TikTok analysis with **Apify real scraping** ✅ (2026-03-27)
6. Competitors 4-column grid ranking layout ✅ (2026-03-27)
7. "Implementa nel Builder" button from Competitors ✅ (2026-03-27)
8. Instagram removed from Builder/PED/Competitors ✅ (2026-03-27)
9. Workflow & Collaborators ✅
10. Credits system ✅
11. Email notifications ✅
12. Support chat (instant open) ✅
13. Dashboard with strategic insights ✅
14. Brand Identity feature REMOVED per user request ✅

## P0 - In Progress
- Stripe Payments (checkout + webhook endpoints exist, needs full testing)

## P1 - Upcoming
- App performance optimization (custom client.ts proxy → caching)
- Builder "Analizza" canvas context verification (code looks complete, needs user testing)
- Competitors email notifications (daily/weekly best content digest)
- Media Upload & Google Drive integration in PED

## P2 - Backlog
- Refactor server.py into modular routers (currently 1500+ lines)
- Production deployment fix (platform-level issue)

## Key API Endpoints
- `/api/auth/*` - Auth endpoints
- `/api/db/{collection}/{operation}` - DB proxy
- `/api/ai/builder-chat` - Builder AI (streaming, Claude)
- `/api/ai/ped-*` - PED AI endpoints
- `/api/competitors/*` - Competitor profiles, ranking, refresh (Apify), explain
- `/api/stripe/*` - Payment endpoints
- `/api/email/*` - Email notifications

## 3rd Party Keys Required
- Emergent LLM Key (configured)
- Apify API Key (configured: apify_api_A7VZ...)
- Stripe API Key (test key configured)
- Resend API Key (configured)

## Test Reports
- iteration_24.json: Competitors Apify scraping + grid layout (100% pass)
- iteration_23.json: Auth/DB proxy rebuild
- iteration_22.json: Multiple features test
