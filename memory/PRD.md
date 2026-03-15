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

### Session 6: Post Publishing Redesign (World-Class UI)
- **Deleted CopyPage.tsx and MarketingPlan.tsx** as requested by user
- **Created new CreatePostForm component** (`/app/frontend/src/components/ped/CreatePostForm.tsx`):
  - Visual post type selector: Post Foto / Reel / Reel di Prova (pill buttons with icons/colors)
  - **Google Drive integration**: Pick media from Google Drive via `useGoogleDrivePicker` hook
  - **Direct media upload**: Drag & drop + file picker, uploads to Supabase Storage
  - Media grid with thumbnails, cover indicator, remove button
  - Inline hashtag/tag inputs (type and press space/enter to add, click to remove)
  - Clean schedule row: date + time + optional link
  - Collapsible "Opzioni avanzate" for audio & location
  - Inline AI suggestions button
- **Completely redesigned PED.tsx**:
  - Modern platform tabs (Instagram/TikTok) with gradient colors
  - Post cards with media thumbnails, quick approval buttons, expandable comment panel
  - Clean empty states, trash tab, send for approval flow
  - All data-testid attributes for testability
- **Cleaned App.tsx**: Removed all references to deleted pages

### Session 8: 4 Fix Critiche (Crea Post, Crediti, Auto-Reload, Icone)
- **"Crea post" button fix**: Aggiunto error toast "Seleziona un brand" quando nessun brand è selezionato nel workspace
- **Crediti infiniti per il proprietario**: `deductCredits.ts` ora bypassa il controllo crediti per `matteoceleste1995@gmail.com`
- **Auto-reload ROOT CAUSE FOUND (definitiva)**: 
  - Causa 1: Vite client WebSocket (`/@vite/client`) → Fix: `stripViteClient` plugin che rimuove lo script dall'HTML
  - Causa 2 (PRINCIPALE): `useWorkspace.tsx` aveva `[user, currentWorkspace, selectedClient]` come dipendenze useEffect. Il token refresh di Supabase (~ogni 30-60 min) creava nuovi oggetti Session/User → re-render cascade → loading flash = "reload" percepito. Fix: Tutte le dipendenze cambiate a `[user?.id, currentWorkspace?.id, selectedClient?.id]` (primitivi stabili)
  - Causa 3: `watch: null` in vite.config.ts per disabilitare completamente il file watching
  - Debug: Aggiunto interceptor `location.reload()` in index.html per tracciare futuri tentativi
- **Icone sidebar professionali**: BarChart3, PenTool, CalendarCheck, Crosshair, Wallet, Briefcase, Globe, UsersRound, KanbanSquare

## Test Results (Session 8)
- Backend: 100%
- Frontend: 100% (12/12 test verificati)
- Test file: `/app/test_reports/iteration_10.json`

## Pending Issues
- ~~**P1: Auto-reload** - FIXED! Root cause: Vite client WebSocket reconnection in Kubernetes. Fixed by removing @vite/client via plugin.~~
- **P1: Builder AI Intelligence** - AI analysis quality needs user validation and prompt improvement.

## Next Tasks
- User verification of Dashboard with real connected social accounts
- User verification of collaborator invitation email delivery
- Improve Builder AI analysis prompts for deeper insights
- Systematic email audit for all transactional email triggers

### Session 7: Auto-Reload Fix + Post Duplication
- **ROOT CAUSE FOUND AND FIXED**: The auto-reload bug was caused by Vite's dev client (`/@vite/client`) WebSocket connection. When the WebSocket disconnected in the Kubernetes environment, the client would poll for server restart and trigger `location.reload()`. Fix: Created `stripViteClient` Vite plugin that removes the client script from HTML via `transformIndexHtml`. Also set `watch: null` to disable file watching entirely.
- **Post Duplication**: Added "Duplica" button (Copy icon) on each post card in PED. Copies all fields (media, copy, hashtags, tags, audio, location, post type) but clears the date for rescheduling. Toast notification "Post duplicato! Imposta una nuova data."

## Test Results (Session 7)
- Backend: 100%
- Frontend: 100% (no Vite client, no WebSocket, no auto-reload)
- Vite client removal: Verified via curl (HTML comment instead of script tag)
- Test file: `/app/test_reports/iteration_9.json`
- Apply Social Friendly design to remaining pages if needed
