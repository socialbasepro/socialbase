# SocialBase App - PRD

## Original Problem Statement
Rebuild socialbasepro/socialbaseapp.git with improved code, performance, UX, and bug fixes.

## Architecture
- **Frontend:** Vite + React 18 + TypeScript + shadcn/ui
- **Backend:** FastAPI (Python) with AI, Stripe, email, competitors endpoints
- **Database:** Supabase (PostgreSQL) + MongoDB (competitors, payment transactions)
- **Auth:** Supabase Auth
- **Email:** Resend (domain: socialbase.pro)
- **AI:** Claude Opus 4.6 via emergentintegrations (max_tokens=16000)
- **Payments:** Stripe via emergentintegrations (StripeCheckout)

## What's Been Implemented

### Foundation (Sessions 1-8)
- Repository migration, TikTok fix, UI/UX redesign, Email system, Supabase proxy
- API centralization, Post Publishing, Auto-reload fix, Critical bug fixes

### Session 9: Deployment + Inspiration + Competitors
- Fixed production build, Inspiration Section Redesign, Initial Competitors feature

### Session 12: Claude Opus 4.6 - Full AI Migration
- Builder chat, BrandID, PED Inspiration, PED Suggest, Dashboard Summary, Competitors analysis
- All powered by Claude Opus 4.6
- Instagram removed from Competitors (TikTok only)

### Session 13: Stripe + Competitors Video Preview
- Stripe payment endpoints with 60% margin pricing
- TikTok video embeds in top 3 competitors ranking

### Session 14: Bug Fixes - All 10 User-Reported Issues (March 2026)

**1. Builder AI Length** - max_tokens=16000 on all Claude calls (ask_claude + builder-chat)
**2. Email Workflow** - Template fixed for 'task' role assignments (shows "Nuova task assegnata!" vs generic invite)
**3. Assistenza Chat** - Tawk.to pre-loaded for instant opening
**4. Brand ID Logo/Font** - Complete prompt rewrite to match BrandData TypeScript type; 8 font categories with keyword detection (luxury, tech, creative, corporate, modern, fun, bold, elegant)
**5. Media Upload + Drive** - PENDING (P1)
**6. PED Gateway Error** - Timeout increased to 120s
**7. Account Linking** - Opens in new tab (window.open _blank)
**8. Data Persistence** - localStorage persistence for BrandID drafts
**9. Stripe** - 5 backend endpoints, 60% margin pricing, Credits.tsx rewritten
**10. Dashboard Insights** - Improved Claude-powered strategic summary

Testing: 19/19 backend tests passed (iteration_19)

## Key API Endpoints
- `/api/supabase-fn/{function_name}` - Supabase Edge Function proxy
- `/api/supabase-fn-stream/{function_name}` - Streaming AI proxy
- `/api/profile-preview` - Profile scraping
- `/api/email/*` - Email endpoints (collaborator-invite, welcome, etc.)
- `/api/competitors/*` - Competitor analysis (TikTok only)
- `/api/ai/builder-chat` - Claude streaming builder chat
- `/api/ai/brand-id` - Brand identity generation with font diversity
- `/api/ai/ped-inspiration` - PED inspiration generation
- `/api/ai/ped-suggest` - PED content suggestion
- `/api/ai/dashboard-summary` - Strategic dashboard summary
- `/api/stripe/create-checkout-session` - Stripe checkout
- `/api/stripe/purchase-credits` - Credit pack purchase
- `/api/stripe/checkout-status` - Payment status polling
- `/api/stripe/packages` - Available packages & pricing
- `/api/webhook/stripe` - Stripe webhook handler

## Pending Tasks
- **P1: Upload media PED + Google Drive** - File uploads in PED, per-user Google Drive connection
- **P2: Builder-Competitors Integration** - Use competitor insights as Builder starting points
- **Platform: Production deploy** - socialbase.pro needs re-deploy

## Key Files
- `/app/backend/server.py` - FastAPI with all endpoints
- `/app/backend/email_service.py` - Email templates and sending
- `/app/frontend/src/pages/Credits.tsx` - Credits page with Stripe
- `/app/frontend/src/pages/Competitors.tsx` - Competitors with video embeds
- `/app/frontend/src/pages/BrandID.tsx` - Brand identity with persistence
- `/app/frontend/src/pages/Builder.tsx` - AI builder chat
- `/app/frontend/src/lib/supabaseProxy.ts` - Centralized API client
