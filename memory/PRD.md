# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: Claude Opus 4.6 via emergentintegrations
- **Auth/DB**: Custom Supabase mock -> MongoDB, JWT persistent
- **Payments**: Stripe (emergentintegrations) | **Email**: Resend

## Completed Features
1. Auth (JWT + Google OAuth), session + selectedClient persistent via localStorage
2. TopBar + Sidebar: brand logos con `resolveStorageUrl()` robusto, `onError` fallback
3. **PED Workspace** (`/ped`): Griglia 5 colonne video importati (video+username+link TikTok), paginazione "CARICA ALTRI" (5 per volta), tasto X per rimuovere, sezione "I Miei Contenuti"
4. **Pubblicazioni** (`/pubblicazioni`): 3 tab (Editoriale/Programmati/Cestino), card 100px, video preview, PDF export. "AI Suggerisci" RIMOSSO dal form
5. **Analizza** (`/competitors`): Solo TikTok + Analisi Video (Instagram RIMOSSO)
6. Builder, BrandID, Dashboard, Workflow, Collaboratori, Credits, Assistenza
7. **Stripe Payments**: Checkout per sottoscrizioni + pacchetti crediti
8. Data persistence (localStorage) per BrandID form e selectedClient

## Navigation & Routes
| Sidebar | Route | Component |
|---------|-------|-----------|
| PED | `/ped` | PEDWorkspace.tsx |
| Pubblicazioni | `/pubblicazioni` | PED.tsx |
| Analizza | `/competitors` | Competitors.tsx |
| Credits | `/credits` | Credits.tsx |

## Key Decisions
- **Instagram rimosso**: CDN blocca hotlinking (403 Forbidden)
- **PED Video Grid**: 5 colonne, 5 video visibili, "CARICA ALTRI", X per rimuovere, link TikTok
- **AI Suggerisci rimosso**: Funzione rimossa dal form Pubblicazioni per volontà utente
- **Stripe pack_id**: Frontend usa pack_100...pack_5000 allineato con backend

## P0 - Upcoming
- Media Upload + Google Drive integration
- Production deployment fix (socialbase.pro) — blocked on platform

## P1 - Backlog
- Builder-Competitors Integration
- Refactor server.py (~2600 lines) into modular routers
