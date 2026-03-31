# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui + jsPDF + Framer Motion
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: Claude Opus 4.6 via emergentintegrations
- **Auth/DB**: Custom Supabase mock -> MongoDB, JWT persistent
- **Payments**: Stripe | **Email**: Resend

## Color Scheme
- **Primary**: #8b5cf6 (Violet) — used across entire app
- **Secondary accents**: Rose-400, Emerald (success), Amber (warning)
- **Background**: #0a0a0a (near-black)

## Completed Features
1. Auth, session + selectedClient persistent via localStorage
2. **PED Workspace** (`/ped`): 5-column grid, video cuts, PDF export, AI Rewrite button
3. **Pubblicazioni** (`/pubblicazioni`): Approva/Rifiuta, date validation
4. **Analizza** (`/competitors`): TikTok only, Hook/Tagli/CTA accordion
5. **Stripe Payments**: Subscriptions + credit packages
6. **TikTok OAuth**: Custom backend callback, dynamic redirect URI
7. Builder, BrandID, Dashboard, Workflow, Collaboratori, Credits
8. **Landing Page**: VibeFlow-style, floating pill nav, interactive tab bars with dynamic mockups, FAQ accordion
9. **Brand Profile** (`/brand-profile`): Editable brand info, stats cards, social accounts, AI recommendations
10. **AI Rewrite in PED**: Button to regenerate strategy based on brand profile context
11. **Builder AI Chat Fixed**: Analyzes actual canvas content, no auto-generated prompts
12. Tawk.to chat completely removed
13. **Violet color scheme**: Entire app migrated from gold #FFDA33 to violet #8b5cf6

## P0 - Upcoming
- Media Upload + Google Drive integration
- Production deployment fix (socialbase.pro)

## P1 - Backlog
- Builder-Competitors Integration
- Refactor server.py into modular routers

## Key API Endpoints
- `/api/brand-profile/{client_id}` (GET/PUT)
- `/api/ai/brand-recommendations` (POST)
- `/api/ai/ped-rewrite` (POST, streaming)
- `/api/ai/builder-chat` (POST, streaming)
- `/api/stripe/create-checkout-session` (POST)
