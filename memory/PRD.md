# SocialBase App - Product Requirements Document

## Original Problem Statement
A comprehensive social media management platform with AI-powered content strategy tools, editorial planning, competitor analysis, and team collaboration features.

## Architecture
- **Frontend**: React, Vite, Tailwind CSS, shadcn/ui, React Flow, Framer Motion
- **Backend**: FastAPI, emergentintegrations (Claude Opus 4.6)
- **Auth/DB**: Custom `auth_db.py` proxy (Supabase JS Client -> MongoDB)
- **Primary Color**: Violet (#8b5cf6)

## What's Been Implemented

### Session 2026-03-31 (Latest)
- **Riepilogo 3D Planet**: Space background with nebula gradients, central 3D planet/globe with brand initial/logo, 3 orbital CSS rings, 4 colored orbiting satellite dots matching stat cards, glassmorphism stat cards + info panel. AI section removed.
- **Builder Floating Toolbar**: Centered floating toolbar with rounded borders + glass effect (not full-width bar)
- **Builder Canvas**: Removed all visible border/outline lines
- **Language Toggle Removed**: No more IT/EN switcher in TopBar
- **Affiliazione Moved**: Removed from TopBar, added "Diventa affiliato" section at bottom of Profile and Credits pages
- **PED Merged into Pubblicazioni**: PED workspace is now a tab (PED | Editoriale) inside Pubblicazioni
- **Workflow Removed**: Eliminated from sidebar and routes
- **Renamed**: "Riepilogo Brand" -> "Riepilogo"
- **Builder Glassmorphism**: All node components restyled with glass effects, colored handles

### Previously Completed
- AI migration from Gemini to Claude Opus 4.6
- Competitors refactored to TikTok-only
- Builder AI constrained to analyze canvas nodes
- BrandID improvements, Data persistence
- Landing page rebuilt (VibeFlow style)
- Global theme: Gold -> Violet (#8b5cf6)

### Key API Endpoints
- `/api/ai/builder-chat`, `/api/ai/brand-id`, `/api/ai/ped-inspiration`, `/api/ai/ped-suggest`, `/api/ai/ped-rewrite`
- `/api/brand-profile/{client_id}` (GET, PUT)
- `/api/competitors/add` (TikTok-only)

## Pending

### P0 - Critical
- **Stripe Payments**: Checkout flow rebuild in FastAPI backend
- **Production Deployment**: `socialbase.pro` backend not updated (platform issue)

### P1
- Media Upload in PED + Google Drive Integration

### P2
- Refactor `server.py` into modular routers

## Test Reports
- `/app/test_reports/iteration_42.json` - 3D planet, canvas borders, language toggle, affiliate (22/22 pass)
- `/app/test_reports/iteration_41.json` - Sidebar, toolbar, tabs, riepilogo (16/16 pass)
- `/app/test_reports/iteration_40.json` - Builder glassmorphism nodes (100% pass)
