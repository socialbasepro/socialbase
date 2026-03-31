# SocialBase App - Product Requirements Document

## Architecture
- **Frontend**: React, Vite, Tailwind CSS, shadcn/ui, React Flow, Framer Motion
- **Backend**: FastAPI, emergentintegrations (Claude Opus 4.6)
- **Auth/DB**: Custom `auth_db.py` proxy (Supabase JS Client -> MongoDB)
- **Primary Color**: Violet (#8b5cf6)

## What's Been Implemented

### Session 2026-03-31 (Latest batch)
- **Competitors Compact Design**: Video analysis cards redesigned - Hook+CTA in 2-col grid, inline stats bar, Content&Cuts collapsed by default, thumbnail 160px, hashtags inline
- **Riepilogo 3D Planet**: Space background, central 3D planet with orbits, 4 orbiting satellites, glass stat cards, no AI section
- **Builder**: Floating centered toolbar, glass effect, no canvas border lines
- **TopBar Cleanup**: Removed language toggle (IT/EN), removed Affiliazione link
- **Diventa Affiliato**: Added to Profile and Credits pages with "Scopri" button
- **PED -> Pubblicazioni**: Merged as tab (PED | Editoriale)
- **Workflow Removed**: From sidebar and routes
- **Builder Glassmorphism**: All nodes with glass effects, colored handles

### Key API Endpoints
- `/api/ai/builder-chat`, `/api/ai/brand-id`, `/api/ai/ped-inspiration`, `/api/ai/ped-suggest`, `/api/ai/ped-rewrite`
- `/api/brand-profile/{client_id}` (GET, PUT)
- `/api/competitors/add` (TikTok-only)

## Pending

### P0
- **Stripe Payments**: Checkout flow rebuild in FastAPI backend
- **Production Deployment**: `socialbase.pro` not updated (platform issue)

### P1
- Media Upload in PED + Google Drive Integration

### P2
- Refactor `server.py` into modular routers

## Test Reports
- `/app/test_reports/iteration_43.json` - Compact competitors, topbar, affiliate, planet (24/24 pass)
- `/app/test_reports/iteration_42.json` - 3D planet, canvas borders, language toggle (22/22 pass)
- `/app/test_reports/iteration_41.json` - Sidebar, toolbar, tabs (16/16 pass)
- `/app/test_reports/iteration_40.json` - Builder glassmorphism (100% pass)
