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

### Session 12: Claude Opus 4.6 - Full AI Migration (March 2026)

**Replaced ALL AI with Claude Opus 4.6 (most powerful version):**
- Builder chat: Claude-powered streaming content creation (/api/ai/builder-chat)
- BrandID: Claude-powered brand identity generation with unique fonts (/api/ai/brand-id)
- PED Inspiration: Claude-powered editorial plan ideas (/api/ai/ped-inspiration)
- PED Suggest: Claude-powered caption improvement (/api/ai/ped-suggest)
- Dashboard: Claude-powered strategic summary (/api/ai/dashboard-summary)
- Competitors analysis: Claude-powered content analysis (/api/competitors/explain)
- Removed Gemini completely

**Instagram removed from Competitors:**
- Backend rejects Instagram links with 400 error
- Frontend only shows TikTok input
- Accordion "Perché TikTok e non altri social?" added

All 9 backend tests passing (100%).

**Builder AI Chat - Response Limit Fix:**
- Increased streaming proxy timeout from 120s to 300s (read timeout)
- Added `max_tokens: 16000` to Builder AI request body for longer responses
- Fixed separate read/connect/write timeouts using httpx.Timeout

**PED Gateway Error Fix:**
- Increased non-streaming proxy timeout from 60s to 120s (read timeout)
- This prevents 502 Gateway errors when Supabase Edge Functions take longer to respond

**Workflow Email Notifications:**
- Added email sending when creating tasks with assigned_to_email
- Uses existing Resend email service (/api/email/collaborator-invite with role='task')

**OAuth Account Connection in New Tab:**
- Changed window.location.href to window.open("_blank") for both Meta and TikTok OAuth
- User's current page is preserved while OAuth opens in new tab

**BrandID Draft Persistence:**
- Added localStorage auto-save for BrandID page (step, answers, brandData, mockups, logoUrl, extractedColors)
- Draft key is user-specific (brandid-draft-{userId})
- Automatically restores on page load

**BrandID Font Diversification:**
- Added 7 font categories (luxury, tech, creative, corporate, modern, fun, bold) with 3 Google Fonts each
- Auto-detects brand category from user answers (keyword matching in Italian + English)
- Random font selection within category ensures variety
- Overrides Edge Function's default font with contextually appropriate alternative

**Dashboard Strategic Insights:**
- Rewrote generateAIInsights with follower-tier benchmarks (>100K=1.5%, >10K=2.5%, >1K=3.5%, else=5%)
- Insights now include exact percentages, ratios, and comparisons to benchmarks
- Added save-to-like ratio analysis (algorithm signal)
- Content type performance comparison with percentage difference
- More actionable and specific recommendations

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
- **P0: Stripe pagamenti** - Ricollegare pacchetti con calcolo margini (60% netto + commissioni affiliati)
- **P1: Upload media PED + Google Drive** - Integrazione upload file e Drive per ogni account
- **P2: Builder integration with Competitors** - Use sessionStorage data in Builder

## Key Files
- `/app/frontend/src/pages/Competitors.tsx` - Competitors page with rich ranking UI
- `/app/frontend/src/components/layout/AppSidebar.tsx` - Sidebar with competitors always visible
- `/app/frontend/src/lib/supabaseProxy.ts` - Centralized API client
- `/app/backend/server.py` - FastAPI with all endpoints
