# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui + jsPDF + Framer Motion
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: Claude Opus 4.6 via emergentintegrations
- **Auth/DB**: Custom Supabase mock -> MongoDB, JWT persistent
- **Payments**: Stripe (emergentintegrations) | **Email**: Resend

## Completed Features
1. Auth, session + selectedClient persistent via localStorage
2. **PED Workspace** (`/ped`):
   - Griglia 5 colonne video importati (indipendente da Analisi Video via localStorage)
   - Contenuti con struttura a **tagli**: Hook -> Taglio 1, 2, 3... -> CTA
   - Textarea ridimensionabili (resize-y)
   - + Aggiungi taglio / rimuovi taglio
   - Scarica singolo come .pdf (jsPDF, no finestra di stampa)
   - **Scarica tutti PDF** in un unico file
   - Note, Hashtag, Musica per ogni contenuto
3. **Pubblicazioni** (`/pubblicazioni`): Approva/Rifiuta visibili, date validation
4. **Analizza** (`/competitors`): Solo TikTok, Accordion per Hook/Tagli/CTA, bordi rimossi
5. **Stripe Payments**: Sottoscrizioni + pacchetti crediti
6. **TikTok OAuth**: Endpoint callback nel backend, client key/secret configurati
7. Builder, BrandID, Dashboard, Workflow, Collaboratori, Credits
8. **Landing Page**: Animated with Framer Motion, iPhone 17 mockups, dashboard screenshots, parallax effects
9. Tawk.to chat completely removed

## P0 - Upcoming
- Media Upload + Google Drive integration
- Production deployment fix (socialbase.pro)

## P1 - Backlog
- Builder-Competitors Integration
- Refactor server.py into modular routers
