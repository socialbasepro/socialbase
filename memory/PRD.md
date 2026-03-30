# SocialBase App - Product Requirements Document

## Original Problem Statement
Full-stack social media management platform (SocialBase) with AI-powered content creation, competitor analysis, editorial planning, and team collaboration.

## Core Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **AI**: Claude Opus 4.6 via emergentintegrations
- **Audio Transcription**: Whisper via emergentintegrations
- **Scraping**: Apify (TikTok + Instagram)
- **Auth/DB**: Custom Supabase mock (client.ts -> auth_db.py -> MongoDB)
- **Payments**: Stripe
- **Email**: Resend

## Completed Features
1. Auth (JWT + Google OAuth), session persistence
2. TopBar, Sidebar, Brand selector
3. Assistenza: Ticket page via Resend
4. Brand Logos: Upload + rimozione
5. Builder: AI Chat (Claude)
6. **PED Workspace** (`/ped`):
   - Due colonne: Ispirazione (analisi da Analizza) + Il Mio Contenuto (campi editabili)
   - Persistenza localStorage per i contenuti dell'utente
   - Esportazione PDF
   - Accordion espandibile per ogni analisi
7. **Pubblicazioni** (`/pubblicazioni`, ex-PED):
   - 3 tab: PED (bozze) + Programmati (approvati) + Cestino
   - Card a 100px con video preview funzionante
   - Esportazione PDF
   - Fix: hashtags.map crash, new posts non vanno in Cestino
8. **Analizza** (3 tab: TikTok | Instagram | Analisi Video):
   - Competitor monitoring, Analisi Video con Whisper+Claude
   - Bottone "PED" nell'header accordion per integrare in PED workspace
9. Credits/Pricing: 60% margin SRL
10. Stripe Payments, Workspace, Workflow, Collaboratori, Dashboard, BrandID
11. Data persistence, Email notifications

## Key Pages & Routes
- `/ped` → PEDWorkspace.tsx (two-column creative workspace)
- `/pubblicazioni` → PED.tsx (post management, scheduling)
- `/competitors` → Competitors.tsx (3 tabs: TikTok, Instagram, Analisi Video)
- `/assistenza` → Assistenza.tsx (ticket system)

## Sidebar Navigation Order
Account, Dashboard, Builder, Analizza, PED, Pubblicazioni, Workflow, Collaboratori

## P0 - In Progress
- Media Upload + Google Drive integration (massive storage: ~900 posts/month)

## P1 - Upcoming
- Builder-Competitors Integration

## P2 - Backlog
- Refactor server.py (~2600 lines) into modular routers
- Production deployment fix (socialbase.pro) - blocked on platform
