# SocialBase App - PRD

## Original Problem Statement
Analyze the connected GitHub repository (socialbasepro/socialbaseapp.git) and rebuild the application with the same features but improved code structure, performance, responsiveness, UX consistency, and bug fixes.

**Updates:**
1. TikTok Builder Fix - Profile data not showing
2. Social Friendly UI/UX Redesign - Twitter/X dark theme
3. Email System - Complete transactional email setup with Resend
4. Supabase Edge Function Proxy - Server-to-server proxy to fix CORS issues

## Architecture
- **Frontend:** Vite + React 18 + TypeScript
- **Backend:** FastAPI (Python) with proxy, profile-preview & email endpoints
- **Database:** Supabase (PostgreSQL)
- **Auth:** Supabase Auth
- **Email:** Resend (domain: socialbase.pro)
- **AI:** Google Gemini (2.5 Pro/Flash) via Supabase Edge Functions (proxied)

## What's Been Implemented

### Session 1: Initial Migration & TikTok Fix
- Repository cloned from GitHub
- Vite configured for Emergent environment
- TikTok Profile Display Fix with scraping endpoint

### Session 2: Social Friendly UI/UX Redesign  
- Twitter/X Dark Mode aesthetic
- New color palette (#1D9BF0 primary, pure black bg)
- Satoshi + Inter typography
- Glass headers, pill buttons, glow effects
- Landing + Auth pages redesigned

### Session 3: Email System Complete
- **Resend Integration** with verified domain socialbase.pro
- **Email Templates** (dark theme, Italian)
- **Backend Endpoints** for all email types

### Session 4: Supabase Edge Function Proxy (Current)
- **Created generic proxy endpoint** `/api/supabase-fn/{function_name}` that forwards requests server-to-server to Supabase Edge Functions, bypassing CORS restrictions
- **Created streaming proxy** `/api/supabase-fn-stream/{function_name}` for AI content generation streaming
- **Created frontend utility** `/app/frontend/src/lib/supabaseProxy.ts` with `invokeSupabaseFunction()`, `getStreamUrl()`, `getAuthHeaders()`
- **Migrated ALL supabase.functions.invoke() calls** across the entire frontend codebase (18+ functions):
  - Dashboard.tsx, Builder.tsx, MarketingPlan.tsx, CopyPage.tsx, PED.tsx, Credits.tsx, Accounts.tsx, BrandID.tsx
  - Components: ProfileNode.tsx, LinkNode.tsx, LogoUploadStep.tsx, InspirationSection.tsx
  - Hooks: useWorkspace.tsx, useGoogleDrivePicker.ts
- **18 whitelisted functions** in ALLOWED_FUNCTIONS: social-analytics, ai-content-generator, ped-ai-suggest, check-subscription, create-checkout, purchase-credits, customer-portal, generate-brand-id, extract-logo-colors, generate-logo, link-preview, ped-inspiration, refresh-social-token, tiktok-client-key, google-drive-config, profile-preview, meta-oauth-callback, tiktok-oauth-callback
- **Auto-reload mitigation**: Disabled HMR, reduced realtime events

## Key API Endpoints
- `/api/supabase-fn/{function_name}` - Generic proxy for Supabase Edge Functions
- `/api/supabase-fn-stream/{function_name}` - Streaming proxy for AI functions
- `/api/profile-preview` - TikTok/Instagram/YouTube profile scraping
- `/api/email/*` - All transactional email endpoints

### Session 5: API Call Centralization & Perfection
- **Created centralized API client** in `supabaseProxy.ts` with:
  - `invokeSupabaseFunction()` - Supabase Edge Function proxy calls
  - `callBackendApi()` - Direct backend API calls with proper error handling
  - `emailApi` - Type-safe helpers for all email endpoints (8 methods)
  - `getAuthHeaders()` - Centralized auth token management
  - `getStreamUrl()` - Streaming proxy URL generator
- **Eliminated ALL scattered `VITE_BACKEND_URL` references** from 8+ files
- **Eliminated ALL raw `fetch()` calls** to backend, replaced with centralized functions
- **Improved error handling**: All API calls now properly check response status, parse error bodies, and throw meaningful errors
- **Files updated**: Auth.tsx, Collaborators.tsx, PED.tsx, Profile.tsx, Affiliates.tsx, ProfileNode.tsx

## Test Results (Session 5)
- Backend: 100% (25/25 tests passed - proxy, email, profile-preview)
- Frontend: 100% (no console errors, no stale VITE_BACKEND_URL refs, no supabase.functions.invoke calls)
- Test file: `/app/test_reports/iteration_7.json`

## Pending Issues
- **P1: Auto-reload** - HMR disabled, realtime throttled. User needs to verify if issue persists.
- **P1: Builder AI Intelligence** - AI analysis quality needs user validation and prompt improvement.

## Next Tasks
- User verification of Dashboard with real connected social accounts
- User verification of collaborator invitation email delivery
- Improve Builder AI analysis prompts for deeper insights
- Systematic email audit for all transactional email triggers
- Apply Social Friendly design to remaining pages if needed
