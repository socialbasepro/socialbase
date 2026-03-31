# SocialBase App - Product Requirements Document

## Original Problem Statement
The user wants a comprehensive social media management platform (SocialBase) with AI-powered content strategy tools, editorial planning, competitor analysis, and team collaboration features.

## Core Requirements
1. Builder AI Canvas with glassmorphism UI
2. Brand Identity (BrandID) generation
3. Editorial Plan (PED) with AI features
4. Competitor Analysis (TikTok only)
5. Multi-platform account management
6. Dashboard with strategic insights
7. Team collaboration (Workflow)
8. Credit-based payment system (Stripe)
9. Brand Profile summary page

## Architecture
- **Frontend**: React, Vite, Tailwind CSS, shadcn/ui, React Flow, Framer Motion
- **Backend**: FastAPI, emergentintegrations (Claude Opus 4.6)
- **Auth/DB**: Custom `auth_db.py` proxy (Supabase JS Client → MongoDB)
- **Primary Color**: Violet (#8b5cf6)

## What's Been Implemented

### Completed Features
- AI migration from Gemini to Claude Opus 4.6 (all AI endpoints)
- Competitors feature refactored to TikTok-only
- Builder AI chat constrainted to analyze canvas nodes only
- BrandID improvements (varied fonts)
- Data persistence (localStorage) for BrandID form
- Workflow email notifications
- Account linking in new tab
- Dashboard strategic insights improvements
- PED Gateway Error fix (timeout increase)
- Builder AI response length fix
- Instant assistant chat (Tawk.to preload)
- Landing page rebuilt (VibeFlow style)
- Global theme changed from Gold to Violet (#8b5cf6)
- Brand Profile (Riepilogo Brand) page with `/api/brand-profile/{client_id}`
- AI Rewrite feature in PED Workspace with `/api/ai/ped-rewrite`
- **Builder UI/UX Glassmorphism Redesign** (2026-03-31):
  - Translucent dark node backgrounds with backdrop-blur
  - Colored connection handles (purple input, green output)
  - Glass toolbar, panels, floating buttons
  - Dark dotted canvas background (#0d0d0d)
  - Glass AI Chat panel
  - All node types restyled: Text, Link, Profile, Account, Image, Dashboard, BrandProject, Group, CompetitorVideo
  - Glass minimap and zoom controls

### Key API Endpoints
- `/api/ai/builder-chat` (POST, streaming)
- `/api/ai/brand-id` (POST)
- `/api/ai/ped-inspiration` (POST)
- `/api/ai/ped-suggest` (POST)
- `/api/ai/ped-rewrite` (POST)
- `/api/brand-profile/{client_id}` (GET)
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
- Builder-Competitors Integration

## Known Issues
- Production deployment at `socialbase.pro` not reflecting changes (platform issue)
- Vite caching may require `sudo supervisorctl restart frontend` to see UI changes

## Test Reports
- `/app/test_reports/iteration_40.json` - Builder glassmorphism UI (100% pass)
- `/app/test_reports/iteration_39.json` - Brand Profile, AI Rewrite, Landing Page
