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
3. **PED Workspace** (`/ped`): 
   - Griglia 5 colonne video importati (video+username+link TikTok+pencil per note)
   - Paginazione "CARICA ALTRI" (5 per volta), tasto X per rimuovere
   - **INDIPENDENTE da Analisi Video**: usa localStorage (`ped-imports-{clientId}`), cancellare da PED NON cancella da Analisi Video
   - Card espandibili con textarea per note manuali
   - Sezione "I Miei Contenuti" con crea da ispirazione o da zero
4. **Pubblicazioni** (`/pubblicazioni`): 
   - 3 tab (Editoriale/Programmati/Cestino), card 100px, video preview, PDF export
   - Bottoni **Approva/Rifiuta** visibili sotto orario e tipologia con etichette testo
   - Date picker blocca date/orari passati con messaggio di errore
   - "AI Suggerisci" RIMOSSO
5. **Analizza** (`/competitors`): 
   - Solo TikTok + Analisi Video (Instagram RIMOSSO)
   - Hook/Contenuto e Tagli/CTA in **Accordion** collassabili
   - Bordi bianchi rimossi dalle card analisi
   - "Integra nel PED" salva in localStorage prima di navigare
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
- **PED indipendente da Analisi Video**: localStorage separato, nessun impatto reciproco
- **Instagram rimosso**: CDN blocca hotlinking (403 Forbidden)
- **Accordion per analisi**: Hook, Contenuto e Tagli, CTA collassabili
- **Date validation**: min=today + isPastDateTime() nel form post

## P0 - Upcoming
- Media Upload + Google Drive integration
- Production deployment fix (socialbase.pro) — blocked on platform

## P1 - Backlog
- Builder-Competitors Integration
- Refactor server.py (~2600 lines) into modular routers
