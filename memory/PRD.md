# SocialBase App - PRD

## Original Problem Statement
Rebuild socialbasepro/socialbaseapp.git with improved code, performance, UX, and bug fixes.

## Architecture
- **Frontend:** Vite + React 18 + TypeScript + shadcn/ui + TailwindCSS
- **Backend:** FastAPI (Python) with AI, Stripe, email, competitors endpoints
- **Database:** MongoDB (fully migrated from dead Supabase)
- **Auth:** Custom JWT auth via auth_db.py + Google OAuth via Emergent Auth
- **Email:** Resend (domain: socialbase.pro)
- **AI:** Claude Opus 4.6 via emergentintegrations (max_tokens=16000)
- **Payments:** Stripe via emergentintegrations (StripeCheckout)

## Design System
- **Theme:** Minimal futuristic dark, borderless glassmorphism
- **Background:** #0A0A0A / #1a1a1a
- **Primary:** #FFDA33 (yellow/gold)
- **Rules:** NO borders, NO white lines, NO blue/cyan. Max 3 colors: White, #1a1a1a, Yellow/Gold

## Critical Architecture: Supabase Replacement
Supabase is DEAD. The entire auth + DB layer is replaced:
- **Frontend:** `/app/frontend/src/integrations/supabase/client.ts` — Custom QueryBuilder class emulates full supabase-js fluent API
- **Backend:** `/app/backend/auth_db.py` — JWT auth + MongoDB CRUD proxy + File Storage
- **Supabase Edge Functions:** ALL replaced with local implementations in server.py (social-analytics, extract-logo-colors, etc.)

## What's Been Implemented

### Core Infrastructure
- Custom JWT authentication (register, login, Google OAuth)
- MongoDB CRUD proxy (query, insert, update, delete, upsert with count support)
- File storage backend (upload, download, list, delete)
- Supabase Edge Function replacements (all return local/fallback data)

### AI Features (Claude Opus 4.6)
- Builder AI chat (streaming)
- Brand ID generation
- PED inspiration & suggestions
- Dashboard strategic summary
- Competitor analysis (TikTok-only)

### Payment System (Stripe)
- Checkout session creation
- Credit purchase packages
- Webhook handling

### UI/UX
- Complete dark theme redesign (borderless, glassmorphism)
- 3-color palette enforcement (White, #1a1a1a, Yellow/Gold)

### Session 18 (Current)
- **Fixed:** Custom client.ts completely rewritten — count queries, storage API, improved error handling
- **Fixed:** Backend auth_db.py rewritten — storage endpoints, count queries, proper _id exclusion
- **Fixed:** Workspace filtering by owner_id (no more showing all users' workspaces)
- **Fixed:** Brand creation error handling with specific toast messages
- **Fixed:** Login redirect to /dashboard with localStorage fallback for race conditions
- **Fixed:** ALL Supabase Edge Function proxies replaced with local implementations
- **Added:** Google OAuth via Emergent Auth (AuthCallback.tsx, /api/auth/google/callback)
- **Verified:** ALL pages load and function correctly (Dashboard, Builder, PED, Brand ID, Competitors, Profile, Credits, Workflow, Collaborators)

## Key API Endpoints
- `/api/auth/*` — JWT auth (register, login, me, update, google/callback)
- `/api/db/{collection}/*` — MongoDB CRUD proxy
- `/api/storage/*` — File storage (upload, file, list, delete)
- `/api/ai/*` — Claude AI endpoints
- `/api/stripe/*` — Stripe payment endpoints
- `/api/supabase-fn/*` — Local replacements for dead Supabase Edge Functions

## Pending Tasks
- **P1:** Media Upload in PED + Google Drive integration
- **P2:** Builder-Competitors Integration
- **P2:** Production deployment (socialbase.pro needs re-deploy)

## Key Files
- `/app/frontend/src/integrations/supabase/client.ts` — Custom Supabase replacement (CRITICAL)
- `/app/backend/auth_db.py` — Custom auth + DB proxy + Storage (CRITICAL)
- `/app/backend/server.py` — FastAPI backend with AI, Stripe, local edge functions
- `/app/frontend/src/pages/AuthCallback.tsx` — Google OAuth callback handler
- `/app/frontend/src/App.tsx` — Routing with ProtectedRoute, AuthRoute, LandingRoute
