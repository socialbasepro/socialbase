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
3. **PED Workspace** (`/ped`): Due sezioni — Video Importati (libreria analisi) + I Miei Contenuti (crea contenuto da ispirazione o da zero), localStorage persistence, PDF export
4. **Pubblicazioni** (`/pubblicazioni`): 3 tab (Editoriale/Programmati/Cestino), card 100px, video preview, PDF export
5. **Analizza** (`/competitors`): Solo TikTok + Analisi Video (Instagram RIMOSSO - CDN blocca immagini)
6. Builder, BrandID, Dashboard, Workflow, Collaboratori, Credits, Assistenza
7. **Stripe Payments**: Checkout sessioni per sottoscrizioni (Starter/Pro/Business) e pacchetti crediti (100-5000), webhook, status check
8. Data persistence (localStorage) per BrandID form e selectedClient
9. Email notifications per workflow task assignment

## Navigation & Routes
| Sidebar | Route | Component |
|---------|-------|-----------|
| PED | `/ped` | PEDWorkspace.tsx |
| Pubblicazioni | `/pubblicazioni` | PED.tsx |
| Analizza | `/competitors` | Competitors.tsx |
| Credits | `/credits` | Credits.tsx |

## Key Decisions
- **Instagram rimosso**: CDN di Instagram restituisce 403 Forbidden per le immagini. Stats spesso nulle. Impossibile garantire esperienza pari a TikTok.
- **React Router navigation**: Tutti i link interni usano `navigate()` per preservare contesto React.
- **Brand persistence**: `sb-selected-client` in localStorage ripristina il brand selezionato dopo reload.
- **Stripe pack_id**: Frontend usa pack_100, pack_250, etc. allineato con backend CREDIT_PACK_PRICES.

## P0 - Upcoming
- Media Upload + Google Drive integration
- Production deployment fix (socialbase.pro) — blocked on platform

## P1 - Backlog
- Builder-Competitors Integration
- Refactor server.py (~2600 lines) into modular routers

## P2 - Future
- Advanced analytics/reporting
