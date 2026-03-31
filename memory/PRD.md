# SocialBase App - Product Requirements Document

## Architecture
- **Frontend**: React, Vite, Tailwind CSS, shadcn/ui, React Flow, Framer Motion
- **Backend**: FastAPI, emergentintegrations (Claude Opus 4.6)
- **Auth/DB**: Custom `auth_db.py` proxy (Supabase JS Client -> MongoDB)
- **Primary Color**: Violet (#8b5cf6)

## What's Been Implemented

### Session 2026-03-31 (TikTok Integration)
- **TikTok Studio Page**: Full dashboard at `/tiktok` with profile stats, video list, and video upload
- **TikTok API Endpoints**:
  - `GET /api/tiktok/user-info` — Fetch TikTok profile stats (followers, likes, videos)
  - `POST /api/tiktok/videos` — Fetch recent TikTok videos with pagination
  - `POST /api/tiktok/post-video` — Upload and publish video via TikTok Content Posting API (FILE_UPLOAD)
  - `GET /api/tiktok/publish-status` — Check video publishing status
  - `POST /api/tiktok/refresh-token` — Manually refresh TikTok access token
- **Token Auto-Refresh**: Automatic token refresh when expired or expiring within 1 hour
- **Sidebar Navigation**: Added "TikTok Studio" nav item with Play icon
- **Frontend Upload Panel**: Video file selection, caption input, privacy notice, progress bar

### Session 2026-03-31 (Earlier - UI/UX)
- **TikTok OAuth Fix**: redirect_uri matches TikTok Developer Portal (`/callback`)
- **Competitors Compact Design**: Video analysis cards redesigned compact
- **Riepilogo 3D Planet**: Space background, central 3D planet with orbits
- **Builder**: Floating centered toolbar, glassmorphism nodes, no canvas borders
- **TopBar**: Removed language toggle and Affiliazione link
- **Diventa Affiliato**: Added to Profile and Credits pages
- **PED -> Pubblicazioni**: Merged as tab (PED | Editoriale)
- **Workflow Removed**: From sidebar and routes

### Previous Sessions
- AI Migration to Claude Opus 4.6 (all AI features)
- Stripe Payments (checkout, webhook, credit packs, subscriptions)
- Email Notifications (collaborator invites, PED notifications)
- Data Persistence (BrandID form localStorage)
- Competitors TikTok-only (Instagram removed)

## Key Files
- **Backend TikTok**: `/app/backend/server.py` (lines ~2503-2730 for TikTok API)
- **Frontend TikTok**: `/app/frontend/src/pages/TikTokDashboard.tsx`
- **Frontend Callback**: `/app/frontend/src/pages/TikTokCallback.tsx`
- **OAuth Flow**: `/app/frontend/src/hooks/useWorkspace.tsx` → `connectTikTok()`
- **Sidebar**: `/app/frontend/src/components/layout/AppSidebar.tsx`

## Pending

### P0
- **Production Deployment**: `socialbase.pro` not updated (platform infrastructure issue)

### P1
- Media Upload in PED + Google Drive Integration

### P2
- Refactor `server.py` into modular routers (~3200 lines)

## Test Reports
- `/app/test_reports/iteration_44.json` - TikTok integration (15/16 backend, 100% frontend)
- `/app/test_reports/iteration_43.json` - Compact competitors, topbar, affiliate (24/24 pass)
- `/app/test_reports/iteration_42.json` - 3D planet, canvas borders (22/22 pass)
