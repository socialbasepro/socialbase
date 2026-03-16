# SocialBase App - PRD

## Original Problem Statement
Analyze the connected GitHub repository (socialbasepro/socialbaseapp.git) and rebuild the application with the same features but improved code structure, performance, responsiveness, UX consistency, and bug fixes.

## Architecture
- **Frontend:** Vite + React 18 + TypeScript
- **Backend:** FastAPI (Python) with proxy, profile-preview, email, competitors endpoints
- **Database:** Supabase (PostgreSQL) + MongoDB (competitor data)
- **Auth:** Supabase Auth
- **Email:** Resend (domain: socialbase.pro)
- **AI:** Google Gemini via Supabase Edge Functions (proxied) + emergentintegrations (Competitors)

## What's Been Implemented

### Sessions 1-8: Foundation + Features
- Repository migration, TikTok fix, UI/UX redesign, Email system, Supabase proxy
- API centralization, Post Publishing redesign, Auto-reload fix, Critical bug fixes

### Session 9: Deployment Fix + Inspiration Redesign + Competitors (March 2026)
- Fixed production build, Inspiration Section Redesign, Initial Competitors feature

### Session 10: Competitors Feature Complete + Rich UI (March 2026)

**Backend:**
- TikTok profile scraping: Real data extraction (followers, likes, avatar, bio, verified status)
- TikTok video scraping: Extracts cover_url (thumbnail) from itemList when available
- Instagram profile: AI-generated via Gemini (Instagram blocks server-side scraping)
- Ranking system: Global ranking by engagement across all tracked profiles
- AI Analysis: Gemini-powered content analysis explaining why posts succeed

**Frontend - Rich Classifica UI:**
- Sidebar: Competitors page always visible (bypasses collaborator permission filter)
- Two main tabs: ANALIZZA (profile cards) and CLASSIFICA (ranked content)
- **RankingCard (h-120px):** Video thumbnail, @username, display_name, description with copy button, metrics (views/likes/comments/shares), engagement total, builder + external link buttons
- **Detail Dialog:** TikTok video embed (iframe via /embed/v2/{videoId}), profile info with avatar, description, 4-metric grid, profile_metrics, AI analysis, action buttons (Apri video + Aggiungi al Builder)
- **VideoThumbnail:** Shows cover image with hover Play overlay, graceful fallback to Play icon placeholder
- **TikTokEmbed:** iframe-based TikTok player for real video URLs (/video/ pattern)
- Profile cards: Uniform height (160px)
- Platform filter: All/Instagram/TikTok sub-filtering

**Note:** Instagram data is SIMULATED via Gemini AI, not real scraping.

## Key API Endpoints
- `/api/supabase-fn/{function_name}` - Supabase Edge Function proxy
- `/api/supabase-fn-stream/{function_name}` - Streaming AI proxy
- `/api/profile-preview` - Profile scraping
- `/api/email/*` - Email endpoints
- `/api/competitors/profiles` (POST) - Add competitor profile
- `/api/competitors/profiles/list/{client_id}` (POST) - List profiles
- `/api/competitors/profiles/delete/{profile_id}` (POST) - Delete profile
- `/api/competitors/refresh/{client_id}` (POST) - Scrape & rank content (returns cover_url)
- `/api/competitors/ranking/{client_id}` (POST) - Get saved ranking
- `/api/competitors/explain` (POST) - AI analysis of content

## Resolved Issues
- Auto-reload bug: FIXED
- Production deployment: FIXED
- Dashboard broken: FIXED
- Collaborator invites: FIXED
- Infinite credits for owner: IMPLEMENTED
- Inspiration section: REDESIGNED
- Competitors page not visible in sidebar: FIXED
- Competitors backend endpoints broken: FIXED
- Card heights not uniform: FIXED
- Ranking cards too basic (no video preview): FIXED with rich cards + TikTok embed

## Pending / Future Tasks
- **P1: Builder AI Intelligence** - Improve prompt engineering for Gemini
- **P1: Builder integration with Competitors** - Use sessionStorage data in Builder
- **P2: Email Integration Audit** - Verify all emails go through Resend
- **P2: Move infinite credits to backend** - More secure than frontend check

## Key Files
- `/app/frontend/src/pages/Competitors.tsx` - Competitors page with rich ranking UI
- `/app/frontend/src/components/layout/AppSidebar.tsx` - Sidebar with competitors always visible
- `/app/frontend/src/lib/supabaseProxy.ts` - Centralized API client
- `/app/backend/server.py` - FastAPI with all endpoints
