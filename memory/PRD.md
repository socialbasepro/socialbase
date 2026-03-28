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
1. Auth (JWT + Google OAuth via Emergent)
2. Workspace/Brand management with data persistence
3. Builder AI Chat with canvas context analysis (Claude)
4. PED (Editorial Plan) generation (Claude)
5. Competitors TikTok analysis with Apify real scraping
6. Competitors 5-column grid layout (2026-03-28)
7. Competitors detail dialog with cover preview + play button (2026-03-28)
8. Video URL fix: getVideoUrl() always constructs /video/{id} (2026-03-28)
9. "Implementa nel Builder" button from Competitors
10. Instagram removed from Builder/PED/Competitors
11. Workflow & Collaborators
12. Credits system
13. Email notifications
14. Support chat (instant open)
15. Dashboard with strategic insights
16. Brand Identity feature REMOVED per user request

## P0 - In Progress
- Stripe Payments (checkout + webhook endpoints exist, needs full testing)

## P1 - Upcoming
- App performance optimization (custom client.ts proxy → caching)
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
- `/api/competitors/*` - Competitor profiles, content, refresh (Apify)
- `/api/stripe/*` - Payment endpoints
- `/api/email/*` - Email notifications

## 3rd Party Keys Required
- Emergent LLM Key (configured)
- Apify API Key (configured)
- Stripe API Key (test key configured)
- Resend API Key (configured)

## Key Files
- `/app/backend/server.py` - Core API logic (1500+ lines)
- `/app/backend/auth_db.py` - Custom DB/Auth proxy
- `/app/frontend/src/pages/Competitors.tsx` - 5-col grid, Apify scraping UI
- `/app/frontend/src/pages/Builder.tsx` - Canvas AI chat
- `/app/frontend/src/integrations/supabase/client.ts` - Mocked Supabase client

## Test Reports
- iteration_24.json: Competitors Apify scraping + grid layout (100% pass)
