# SocialBase App - PRD

## Original Problem Statement
Analyze the connected GitHub repository (socialbasepro/socialbaseapp.git) and rebuild the application with the same features but improved code structure, performance, responsiveness, UX consistency, and bug fixes.

## Architecture
- **Frontend:** Vite + React 18 + TypeScript
- **Backend:** FastAPI (Python) with proxy, profile-preview, email, competitors, Stripe endpoints
- **Database:** Supabase (PostgreSQL) + MongoDB (competitor data, payment transactions)
- **Auth:** Supabase Auth
- **Email:** Resend (domain: socialbase.pro)
- **AI:** Claude Opus 4.6 via emergentintegrations
- **Payments:** Stripe via emergentintegrations (StripeCheckout)

## What's Been Implemented

### Sessions 1-8: Foundation + Features
- Repository migration, TikTok fix, UI/UX redesign, Email system, Supabase proxy
- API centralization, Post Publishing redesign, Auto-reload fix, Critical bug fixes

### Session 9: Deployment Fix + Inspiration Redesign + Competitors (March 2026)
- Fixed production build, Inspiration Section Redesign, Initial Competitors feature

### Session 12: Claude Opus 4.6 - Full AI Migration (March 2026)
- Builder chat, BrandID, PED Inspiration, PED Suggest, Dashboard Summary, Competitors analysis
- All powered by Claude Opus 4.6
- Instagram removed from Competitors (TikTok only)

### Session 13: Stripe Payment Integration + Competitors Video Preview (March 2026)

**Stripe Payments (60% Net Margin):**
- New backend endpoints: `/api/stripe/create-checkout-session`, `/api/stripe/purchase-credits`, `/api/stripe/checkout-status`, `/api/stripe/packages`, `/api/webhook/stripe`
- Backend-defined pricing with 60% margin after Stripe fees (~3%+€0.30):
  - 100 credits: €3.99, 250: €8.99, 500: €15.99, 1000: €29.99, 5000: €109.99
  - Starter: €39/month (200cr), Pro: €89/month (1500cr), Business: €189/month (5000cr)
- Frontend Credits.tsx rewritten to use new backend API (no more Supabase Edge Functions)
- Checkout status polling on payment success redirect
- MongoDB `payment_transactions` collection for payment tracking
- All 17 Stripe backend tests passing (100%)

**Competitors Video Preview:**
- Top 3 ranked TikTok content now shows inline TikTok video embed
- Large cards with embedded TikTok player (200x355px iframe)
- Side-by-side layout: video embed + description + metrics grid
- Non-top-3 items retain compact card layout with thumbnails

## Key API Endpoints
- `/api/supabase-fn/{function_name}` - Supabase Edge Function proxy
- `/api/supabase-fn-stream/{function_name}` - Streaming AI proxy
- `/api/profile-preview` - Profile scraping
- `/api/email/*` - Email endpoints
- `/api/competitors/*` - Competitor analysis (TikTok only)
- `/api/ai/*` - Claude AI endpoints (builder-chat, brand-id, ped-inspiration, ped-suggest, dashboard-summary)
- `/api/stripe/create-checkout-session` - Stripe checkout for subscriptions & credit packs
- `/api/stripe/purchase-credits` - Credit pack purchase shortcut
- `/api/stripe/checkout-status` - Payment status check + polling
- `/api/stripe/packages` - Available packages & pricing
- `/api/webhook/stripe` - Stripe webhook handler

## Resolved Issues
- Auto-reload bug: FIXED
- Production deployment: FIXED (platform-level issue persists for socialbase.pro)
- Dashboard broken: FIXED
- Collaborator invites: FIXED
- Infinite credits for owner: IMPLEMENTED
- Inspiration section: REDESIGNED
- Competitors page not visible in sidebar: FIXED
- Competitors backend endpoints broken: FIXED
- All AI migrated to Claude Opus 4.6: DONE
- Stripe payments broken: FIXED (new backend endpoints)
- Builder AI length limit: FIXED
- PED Gateway error: FIXED
- Workflow email notifications: IMPLEMENTED
- BrandID draft persistence: IMPLEMENTED
- Account linking in new tab: IMPLEMENTED

## Pending / Future Tasks
- **P1: Upload media PED + Google Drive** - Integrazione upload file e Drive per ogni account
- **P2: Builder integration with Competitors** - Use sessionStorage data in Builder
- **Platform: Production deployment** - socialbase.pro needs re-deploy after completing all changes

## Key Files
- `/app/frontend/src/pages/Credits.tsx` - Credits page with Stripe integration
- `/app/frontend/src/pages/Competitors.tsx` - Competitors page with TikTok video embeds
- `/app/frontend/src/lib/supabaseProxy.ts` - Centralized API client
- `/app/backend/server.py` - FastAPI with all endpoints including Stripe
