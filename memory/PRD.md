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

### Session 1-4: Foundation
- Repository migration, TikTok fix, UI/UX redesign, Email system, Supabase proxy

### Session 5: API Call Centralization
- Centralized API client (`supabaseProxy.ts`), eliminated scattered fetch calls

### Session 6: Post Publishing Redesign
- New CreatePostForm component, redesigned PED.tsx, deleted unused pages

### Session 7: Auto-Reload Fix + Post Duplication
- ROOT CAUSE: Vite client WebSocket + useWorkspace re-render loop. FIXED.

### Session 8: Critical Fixes
- "Crea post" button, infinite credits bypass, sidebar icons

### Session 9: Deployment Fix (Current - March 2026)
- **FIXED:** Production build failure caused by `eslint-visitor-keys@5.0.1` requiring Node.js ^20.19.0
- **Solution:** Added `resolutions: {"eslint-visitor-keys": "4.2.0"}` to package.json
- **Verified:** `yarn install` + `yarn build` both succeed, deployment health check passed
- **Verified:** "Infinite credits" bypass is correctly implemented in centralized `deductCredits.ts` for `matteoceleste1995@gmail.com`

## Key API Endpoints
- `/api/supabase-fn/{function_name}` - Generic proxy for Supabase Edge Functions
- `/api/supabase-fn-stream/{function_name}` - Streaming proxy for AI functions
- `/api/profile-preview` - TikTok/Instagram/YouTube profile scraping
- `/api/email/*` - All transactional email endpoints

## Resolved Issues
- Auto-reload bug: FIXED (React re-render loop in useWorkspace)
- Production deployment: FIXED (eslint-visitor-keys resolution)
- Dashboard broken: FIXED (supabaseProxy migration)
- Collaborator invites: FIXED (Resend email integration)
- Infinite credits for owner: IMPLEMENTED (centralized deductCredits bypass)

## Pending / Future Tasks
- **P1: Builder AI Intelligence** - Improve prompt engineering and data context for Gemini model
- **P1: User validation of PED UI/UX** - User needs to review redesigned post publishing
- **P2: Email Integration Audit** - Verify all transactional emails go through Resend
- **P2: Move infinite credits logic to backend** - Currently frontend-only, should be backend for security

## Key Files
- `/app/frontend/package.json` - Has resolutions fix for deployment
- `/app/frontend/src/lib/deductCredits.ts` - Centralized credit deduction with owner bypass
- `/app/frontend/src/lib/supabaseProxy.ts` - Centralized API client
- `/app/backend/server.py` - FastAPI with all endpoints
- `/app/frontend/src/hooks/useWorkspace.tsx` - Fixed auto-reload root cause
- `/app/frontend/vite.config.ts` - stripViteClient plugin + watch:null
