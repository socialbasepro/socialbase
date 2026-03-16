# SocialBase App - PRD

## Original Problem Statement
Analyze the connected GitHub repository (socialbasepro/socialbaseapp.git) and rebuild the application with the same features but improved code structure, performance, responsiveness, UX consistency, and bug fixes.

## Architecture
- **Frontend:** Vite + React 18 + TypeScript
- **Backend:** FastAPI (Python) with proxy, profile-preview & email endpoints
- **Database:** Supabase (PostgreSQL)
- **Auth:** Supabase Auth
- **Email:** Resend (domain: socialbase.pro)
- **AI:** Google Gemini (2.5 Pro/Flash) via Supabase Edge Functions (proxied)

## What's Been Implemented

### Sessions 1-8: Foundation + Features
- Repository migration, TikTok fix, UI/UX redesign, Email system, Supabase proxy
- API centralization, Post Publishing redesign, Auto-reload fix, Critical bug fixes

### Session 9: Deployment Fix + Inspiration Redesign (March 2026)

**Deployment Fix:**
- Fixed production build failure: `eslint-visitor-keys@5.0.1` required Node.js ^20.19.0
- Solution: Added `resolutions: {"eslint-visitor-keys": "4.2.0"}` to package.json
- Verified: `yarn install` + `yarn build` both succeed, deployment health check passed

**Infinite Credits Verified:**
- Bypass for `matteoceleste1995@gmail.com` works correctly in centralized `deductCredits.ts`
- All 8 credit deduction points in codebase use the centralized function

**Inspiration Section Complete Redesign (3 fixes):**
1. **"Video simili" → "Idee di Post"**: Renamed tab, redesigned cards with numbered layout, format badge, and highlighted hook section with Zap icon
2. **"Audio popolari"**: Complete UX overhaul - vinyl-style gradient carousel with animated disc design, TREND badge, scroll arrows, 6 rotating gradient color schemes
3. **"Account suggeriti"**: 
   - Fixed `cleanUsername()` to strip @, spaces, and URL paths
   - `AvatarWithFallback` component fetches real avatars via `/api/profile-preview` backend
   - Fixed profile links with `getProfileLink()` using cleaned usernames
   - Grid layout (2-4 columns responsive) instead of horizontal scroll
   - Loading spinner while fetching real avatars

## Key API Endpoints
- `/api/supabase-fn/{function_name}` - Generic proxy for Supabase Edge Functions
- `/api/supabase-fn-stream/{function_name}` - Streaming proxy for AI functions
- `/api/profile-preview` - TikTok/Instagram/YouTube profile scraping (used for avatar fetching)
- `/api/email/*` - All transactional email endpoints

## Resolved Issues
- Auto-reload bug: FIXED
- Production deployment: FIXED  
- Dashboard broken: FIXED
- Collaborator invites: FIXED
- Infinite credits for owner: IMPLEMENTED
- Inspiration "Video simili" wrong concept: FIXED → "Idee di Post"
- Inspiration Audio bad UX: FIXED → vinyl carousel with gradients
- Inspiration Account avatars missing: FIXED → real avatar fetching via backend
- Inspiration Account links broken: FIXED → cleaned usernames + correct URLs

## Pending / Future Tasks
- **P1: Builder AI Intelligence** - Improve prompt engineering and data context for Gemini model
- **P1: User validation of PED UI/UX** - User needs to review redesigned post publishing
- **P2: Email Integration Audit** - Verify all transactional emails go through Resend
- **P2: Move infinite credits logic to backend** - Currently frontend-only

## Key Files
- `/app/frontend/package.json` - Has resolutions fix for deployment
- `/app/frontend/src/components/ped/InspirationSection.tsx` - Completely redesigned
- `/app/frontend/src/lib/deductCredits.ts` - Centralized credit deduction with owner bypass
- `/app/frontend/src/lib/supabaseProxy.ts` - Centralized API client
- `/app/backend/server.py` - FastAPI with all endpoints
- `/app/frontend/src/i18n/translations.ts` - Updated "Idee di Post" translation
