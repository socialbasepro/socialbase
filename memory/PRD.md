# SocialBase App - Product Requirements Document

## Architecture
- **Frontend**: React, Vite, Tailwind CSS, shadcn/ui, React Flow, Framer Motion
- **Backend**: FastAPI, emergentintegrations (Claude Opus 4.6)
- **Auth/DB**: Custom `auth_db.py` proxy (Supabase JS Client -> MongoDB)
- **Primary Color**: Violet (#8b5cf6)

## What's Been Implemented

### Session 2026-03-31 (Latest)
- **TikTok OAuth Fix**: redirect_uri now matches TikTok Developer Portal (`https://socialbase.pro/callback`). Created React `/callback` route that intercepts TikTok callback and forwards to backend API. Backend returns JSON instead of RedirectResponse.
- **Competitors Compact Design**: Video analysis cards redesigned compact
- **Riepilogo 3D Planet**: Space background, central 3D planet with orbits
- **Builder**: Floating centered toolbar, glassmorphism nodes, no canvas borders
- **TopBar**: Removed language toggle and Affiliazione link
- **Diventa Affiliato**: Added to Profile and Credits pages
- **PED -> Pubblicazioni**: Merged as tab (PED | Editoriale)
- **Workflow Removed**: From sidebar and routes

### Key Files for TikTok OAuth
- Frontend redirect_uri: `VITE_TIKTOK_REDIRECT_URI` in `/app/frontend/.env`
- Backend redirect_uri: `TIKTOK_REDIRECT_URI` in `/app/backend/.env`
- Frontend callback handler: `/app/frontend/src/pages/TikTokCallback.tsx`
- Backend token exchange: `/app/backend/server.py` → `tiktok_oauth_callback()`
- Auth URL builder: `/app/frontend/src/hooks/useWorkspace.tsx` → `connectTikTok()`

## Pending

### P0
- **Stripe Payments**: Checkout flow rebuild in FastAPI backend
- **Production Deployment**: `socialbase.pro` not updated (platform issue)

### P1
- Media Upload in PED + Google Drive Integration

### P2
- Refactor `server.py` into modular routers

## Test Reports
- `/app/test_reports/iteration_43.json` - Compact competitors, topbar, affiliate (24/24 pass)
- `/app/test_reports/iteration_42.json` - 3D planet, canvas borders, language toggle (22/22 pass)
