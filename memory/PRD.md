# SocialBase App - Product Requirements Document

## Original Problem Statement
A comprehensive social media management platform with AI-powered content strategy tools, editorial planning, competitor analysis, and team collaboration features.

## Core Requirements
1. Builder AI Canvas with glassmorphism UI + floating toolbar
2. Brand Identity (BrandID) generation
3. Editorial Plan (PED) integrated in Pubblicazioni
4. Competitor Analysis (TikTok only)
5. Multi-platform account management
6. Dashboard with strategic insights
7. Credit-based payment system (Stripe)
8. Riepilogo (Brand Profile) page with 3D effects

## Architecture
- **Frontend**: React, Vite, Tailwind CSS, shadcn/ui, React Flow, Framer Motion
- **Backend**: FastAPI, emergentintegrations (Claude Opus 4.6)
- **Auth/DB**: Custom `auth_db.py` proxy (Supabase JS Client -> MongoDB)
- **Primary Color**: Violet (#8b5cf6)

## What's Been Implemented

### Session 2026-03-31 (Current)
- **Builder Glassmorphism**: All node components restyled with glass effects
- **Builder Floating Toolbar**: Centered, rounded, glass effect toolbar (not full-width top bar)
- **Riepilogo Page 3D Redesign**: Hero card with 3D perspective tilt, gradient stat cards, glassmorphism info section. AI section removed.
- **Renamed**: "Riepilogo Brand" -> "Riepilogo" in sidebar and translations
- **PED Merged into Pubblicazioni**: PED workspace is now a tab in the Pubblicazioni page (PED | Editoriale)
- **Workflow Removed**: Removed from sidebar, routes, and App.tsx

### Previously Completed
- AI migration from Gemini to Claude Opus 4.6
- Competitors feature refactored to TikTok-only
- Builder AI chat constrained to analyze canvas nodes only
- BrandID improvements (varied fonts)
- Data persistence (localStorage) for BrandID form
- Workflow email notifications
- Dashboard strategic insights improvements
- Landing page rebuilt (VibeFlow style)
- Global theme changed from Gold to Violet (#8b5cf6)
- Brand Profile page and `/api/brand-profile/{client_id}` endpoint
- AI Rewrite feature in PED Workspace with `/api/ai/ped-rewrite`

### Key API Endpoints
- `/api/ai/builder-chat` (POST, streaming)
- `/api/ai/brand-id` (POST)
- `/api/ai/ped-inspiration` (POST)
- `/api/ai/ped-suggest` (POST)
- `/api/ai/ped-rewrite` (POST)
- `/api/brand-profile/{client_id}` (GET, PUT)
- `/api/competitors/add` (POST, TikTok-only)

## Pending/In-Progress

### P0 - Critical
- **Production Deployment**: `socialbase.pro` backend not updated (BLOCKED on platform infra)
- **Stripe Payments**: Checkout flow needs to be rebuilt in FastAPI backend

### P1 - Important
- Media Upload in PED + Google Drive Integration

### P2 - Nice to Have
- Refactor `server.py` into modular FastAPI routers
- Weekly Automated Evaluation Email

## Known Issues
- Production deployment at `socialbase.pro` not reflecting changes (platform issue)
- Vite caching may require `sudo supervisorctl restart frontend` to see UI changes

## Test Reports
- `/app/test_reports/iteration_41.json` - UI batch: sidebar, toolbar, tabs, 3D riepilogo (100% pass)
- `/app/test_reports/iteration_40.json` - Builder glassmorphism nodes (100% pass)
- `/app/test_reports/iteration_39.json` - Brand Profile, AI Rewrite, Landing Page
