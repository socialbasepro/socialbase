# SocialBase App - PRD

## Original Problem Statement
Rebuild socialbasepro/socialbaseapp.git with improved code, performance, UX, and bug fixes.

## Architecture
- **Frontend:** Vite + React 18 + TypeScript + shadcn/ui + TailwindCSS
- **Backend:** FastAPI (Python) with AI, Stripe, email, competitors endpoints
- **Database:** Supabase (PostgreSQL) + MongoDB (competitors, payment transactions)
- **Auth:** Supabase Auth
- **Email:** Resend (domain: socialbase.pro)
- **AI:** Claude Opus 4.6 via emergentintegrations (max_tokens=16000)
- **Payments:** Stripe via emergentintegrations (StripeCheckout)

## Design System (Session 15)
- **Theme:** Minimal futuristic dark
- **Background:** #10101A with diamond grid pattern
- **Primary:** #FFDA33 (yellow/gold)
- **Secondary:** #95E3FF (aqua/cyan)
- **Card bg:** #1A1A2E with glassmorphism
- **Fonts:** Outfit (headings) + IBM Plex Sans (body)
- **Effects:** Glass-morphism, glow effects, bento grid cards, staggered animations
- **Buttons:** Pill-shaped with glow hover effects

## What's Been Implemented

### Foundation (Sessions 1-8)
- Repository migration, TikTok fix, UI/UX redesign, Email system, Supabase proxy

### Session 9: Deployment + Inspiration + Competitors

### Session 12: Claude Opus 4.6 - Full AI Migration

### Session 13: Stripe + Competitors Video Preview

### Session 14: Bug Fixes - All 10 User-Reported Issues

### Session 15: Complete UI/UX Redesign (March 2026)
- **Tailwind config:** New color palette (yellow primary, aqua secondary, dark backgrounds), custom fonts, glass effects, animations
- **Global CSS:** Dark theme variables, glass-card/bento-card classes, button styles, chart tooltips, scrollbar styling
- **Landing page:** Complete rewrite - hero with gradient text, stat cards, bento feature grid, social proof, glass CTA card, footer
- **Auth page:** Dark theme with yellow glow, pill buttons
- **Sidebar:** Dark gradient, yellow active indicators, credit progress bar
- **All components:** Updated Button shadows, Card borders, Badge styling via CSS variables
- Testing: 100% pass rate (iteration 20)

## Key API Endpoints
- `/api/ai/*` - Claude AI endpoints (builder-chat, brand-id, ped-inspiration, ped-suggest, dashboard-summary)
- `/api/stripe/*` - Stripe endpoints (create-checkout-session, purchase-credits, checkout-status, packages, webhook)
- `/api/email/*` - Email endpoints
- `/api/competitors/*` - TikTok competitor analysis
- `/api/supabase-fn/*` - Supabase proxy
- `/api/profile-preview` - Profile scraping

## Pending Tasks
- **P1: Upload media PED + Google Drive** - File uploads in PED, per-user Drive connection
- **P2: Builder-Competitors Integration** - Use competitor insights as Builder starting points
- **Platform: Production deploy** - socialbase.pro needs re-deploy

## Key Files
- `/app/frontend/tailwind.config.ts` - Design system colors and effects
- `/app/frontend/src/index.css` - Global CSS with dark theme
- `/app/frontend/src/pages/Landing.tsx` - Landing page
- `/app/frontend/src/pages/Auth.tsx` - Auth page
- `/app/frontend/src/components/layout/AppSidebar.tsx` - Sidebar
- `/app/frontend/src/pages/Dashboard.tsx` - Dashboard
- `/app/backend/server.py` - FastAPI backend
