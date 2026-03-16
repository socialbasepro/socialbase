# SocialBase App - PRD

## Original Problem Statement
Analyze the connected GitHub repository (socialbasepro/socialbaseapp.git) and rebuild the application with the same features but improved code structure, performance, responsiveness, UX consistency, and bug fixes.

## Architecture
- **Frontend:** Vite + React 18 + TypeScript
- **Backend:** FastAPI (Python) with proxy, profile-preview, email, competitors endpoints
- **Database:** Supabase (PostgreSQL) + MongoDB (competitor data)
- **Auth:** Supabase Auth
- **Email:** Resend (domain: socialbase.pro)
- **AI:** Google Gemini via Supabase Edge Functions (proxied)

## What's Been Implemented

### Sessions 1-8: Foundation + Features
- Repository migration, TikTok fix, UI/UX redesign, Email system, Supabase proxy
- API centralization, Post Publishing redesign, Auto-reload fix, Critical bug fixes

### Session 9: Deployment Fix + Inspiration Redesign + Competitors (March 2026)

**Deployment Fix:**
- Fixed production build: `eslint-visitor-keys` resolution in package.json
- Verified: `yarn install` + `yarn build` succeed, deployment health check passed

**Inspiration Section Redesign:**
1. "Video simili" → "Idee di Post" (numbered cards with hook highlight)
2. "Audio popolari" → vinyl-style gradient carousel
3. "Account suggeriti" → real avatar fetching, fixed profile links, grid layout

**NEW: Competitors Feature:**
- New page `/competitors` in sidebar with Trophy icon
- Add unlimited TikTok/Instagram competitor profiles
- Real profile scraping (followers, total likes, post count from TikTok HTML)
- Top 3 content entries per profile, ranked globally by engagement
- Profile-level metrics: avg_likes/video, engagement rate (calculated from real data)
- AI-powered analysis popup (via Supabase Edge Function + fallback template)
- "Aggiungi al Builder" button on each ranking item (stores in sessionStorage)
- MongoDB collections: `competitor_profiles`, `competitor_content`
- Manual "Aggiorna" button for on-demand refresh

**Note on TikTok scraping:** TikTok blocks video-level data server-side. Content entries use ESTIMATED metrics calculated from real profile data (followers, total_likes, videoCount). The estimation uses Zipf-distribution with daily-seeded randomization.

## Key API Endpoints
- `/api/supabase-fn/{function_name}` - Supabase Edge Function proxy
- `/api/supabase-fn-stream/{function_name}` - Streaming AI proxy
- `/api/profile-preview` - Profile scraping
- `/api/email/*` - Email endpoints
- `/api/competitors/profiles` (POST) - Add competitor profile
- `/api/competitors/profiles/list/{client_id}` (POST) - List profiles
- `/api/competitors/profiles/delete/{profile_id}` (POST) - Delete profile
- `/api/competitors/refresh/{client_id}` (POST) - Scrape & rank content
- `/api/competitors/ranking/{client_id}` (POST) - Get saved ranking
- `/api/competitors/explain` (POST) - AI analysis of content

## Resolved Issues
- Auto-reload bug: FIXED
- Production deployment: FIXED
- Dashboard broken: FIXED
- Collaborator invites: FIXED
- Infinite credits for owner: IMPLEMENTED
- Inspiration section: REDESIGNED (3 fixes)

## Pending / Future Tasks
- **P1: Builder AI Intelligence** - Improve prompt engineering for Gemini
- **P1: Builder integration with Competitors** - Use sessionStorage data in Builder
- **P1: User validation** - User needs to test PED UI/UX and Competitors feature
- **P2: Email Integration Audit** - Verify all emails go through Resend
- **P2: Move infinite credits to backend** - More secure than frontend check

## Key Files
- `/app/frontend/src/pages/Competitors.tsx` - Competitors page
- `/app/frontend/src/components/ped/InspirationSection.tsx` - Redesigned inspiration
- `/app/frontend/package.json` - Deployment fix (resolutions)
- `/app/frontend/src/lib/supabaseProxy.ts` - Centralized API client
- `/app/backend/server.py` - FastAPI with all endpoints
