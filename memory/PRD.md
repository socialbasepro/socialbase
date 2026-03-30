# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: Claude Opus 4.6 via emergentintegrations
- **Auth/DB**: Custom Supabase mock -> MongoDB, JWT persistent
- **Payments**: Stripe | **Email**: Resend

## Completed Features
1. Auth (JWT + Google OAuth), session + selectedClient persistent via localStorage
2. TopBar + Sidebar: brand logos con `resolveStorageUrl()` robusto, `onError` fallback
3. **PED Workspace** (`/ped`): Due colonne Ispirazione/Il Mio Contenuto, localStorage persistence, PDF export
4. **Pubblicazioni** (`/pubblicazioni`): 3 tab (Editoriale/Programmati/Cestino), card 100px, video preview, PDF export
5. **Analizza** (TikTok/Instagram/Analisi Video): bottone "PED" usa React Router navigate()
6. Builder, BrandID, Dashboard, Workflow, Collaboratori, Credits, Assistenza

## Navigation & Routes
| Sidebar | Route | Component |
|---------|-------|-----------|
| PED | `/ped` | PEDWorkspace.tsx |
| Pubblicazioni | `/pubblicazioni` | PED.tsx |
| Analizza | `/competitors` | Competitors.tsx |

## Key State Persistence
- `sb-selected-client` → localStorage (preserves brand selection across reload)
- `sb-session` → localStorage (JWT session)
- `ped-workspace-{clientId}` → localStorage (PED workspace user content)
- `resolveStorageUrl()` → resolves storage URLs to current backend (prevents stale URLs)

## P0 - Upcoming
- Media Upload + Google Drive integration

## P1 - Backlog
- Builder-Competitors Integration
- Refactor server.py (~2600 lines)
- Production deployment (socialbase.pro) - blocked on platform
