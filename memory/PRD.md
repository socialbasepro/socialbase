# SocialBase App - PRD

## Original Problem Statement
Rebuild socialbasepro/socialbaseapp.git with improved code, performance, UX, and bug fixes.

## Architecture
- **Frontend:** Vite + React 18 + TypeScript + shadcn/ui + TailwindCSS
- **Backend:** FastAPI (Python) with AI, Stripe, email, competitors endpoints
- **Database:** MongoDB (fully migrated from dead Supabase)
- **Auth:** Custom JWT auth via auth_db.py (replaces dead Supabase Auth)
- **Email:** Resend (domain: socialbase.pro)
- **AI:** Claude Opus 4.6 via emergentintegrations (max_tokens=16000)
- **Payments:** Stripe via emergentintegrations (StripeCheckout)

## Design System
- **Theme:** Minimal futuristic dark, borderless glassmorphism
- **Background:** #0A0A0A / #1a1a1a
- **Primary:** #FFDA33 (yellow/gold)
- **Rules:** NO borders, NO white lines, NO blue/cyan. Max 3 colors: White, #1a1a1a, Yellow/Gold
- **Effects:** Glass-morphism, floating cards, glow effects

## Critical Architecture: Supabase Replacement
Supabase is DEAD. The entire auth + DB layer is replaced:
- **Frontend:** `/app/frontend/src/integrations/supabase/client.ts` — Custom QueryBuilder class emulates `supabase.from().select().eq()` fluent API, routes to FastAPI
- **Backend:** `/app/backend/auth_db.py` — JWT auth + MongoDB CRUD proxy

## What's Been Implemented

### Foundation (Sessions 1-8)
- Repository migration, TikTok fix, UI/UX redesign, Email system, Supabase proxy

### Session 12: Claude Opus 4.6 - Full AI Migration

### Session 13: Stripe + Competitors Video Preview

### Session 14: Bug Fixes - All 10 User-Reported Issues

### Session 15: Complete UI/UX Redesign (Dark, Borderless, Glassmorphism)

### Session 16: Supabase Death → Custom Auth/DB Proxy
- Built auth_db.py with JWT auth, register, login, user management
- Built custom QueryBuilder in client.ts to emulate Supabase fluent API
- Migrated all DB operations to MongoDB via REST proxy

### Session 17 (Current): Bug Fixes
- **Fixed:** Brand creation in TopBar dropdown (QueryBuilder .select() after .insert() bug)
- **Fixed:** Login redirect to /dashboard instead of landing page
- **Fixed:** LandingRoute redirects authenticated users to /dashboard
- **Fixed:** Owner email bypass for matteocelestebusiness@gmail.com
- **Set:** 999999 credits + business plan for owner account
- **Verified:** Builder AI chat works (Claude Opus 4.6, ~25-30s response time)
- Testing: 100% pass rate (iteration 22)

## Key API Endpoints
- `/api/auth/*` - Custom JWT auth (register, login, me, update)
- `/api/db/{collection}/*` - MongoDB CRUD proxy (query, insert, update, delete, upsert)
- `/api/ai/*` - Claude AI endpoints (builder-chat, brand-id, ped-inspiration, ped-suggest, dashboard-summary)
- `/api/stripe/*` - Stripe endpoints (create-checkout-session, purchase-credits, checkout-status, packages, webhook)
- `/api/email/*` - Email endpoints
- `/api/competitors/*` - TikTok competitor analysis

## Pending Tasks
- **P1: Google OAuth** - Re-implement social login (currently disabled)
- **P1: Upload media PED + Google Drive** - File uploads in PED, per-user Drive connection
- **P2: Builder-Competitors Integration** - Use competitor insights as Builder starting points
- **Platform: Production deploy** - socialbase.pro needs re-deploy

## Key Files
- `/app/frontend/src/integrations/supabase/client.ts` - Custom Supabase replacement (CRITICAL)
- `/app/backend/auth_db.py` - Custom auth + DB proxy (CRITICAL)
- `/app/backend/server.py` - FastAPI backend
- `/app/frontend/src/pages/Auth.tsx` - Auth page
- `/app/frontend/src/components/layout/TopBar.tsx` - Brand selector
- `/app/frontend/src/lib/deductCredits.ts` - Credit management with owner bypass
