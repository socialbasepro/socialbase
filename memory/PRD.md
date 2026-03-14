# SocialBase App - PRD

## Original Problem Statement
Analyze the connected GitHub repository (socialbasepro/socialbaseapp.git) and rebuild the application with the same features but improved code structure, performance, responsiveness, UX consistency, and bug fixes. Keep the current visual design and UI layout the same. Fix any bugs found during analysis. Keep all existing integrations and APIs working exactly as they are.

**Specific Bug Fix:** Builder TikTok profiles not showing: profile image, Following (Seguiti), Followers, Likes (Mi piace) - exactly like TikTok.

## Architecture
- **Frontend:** Vite + React 18 + TypeScript
- **Backend:** FastAPI (Python) with new endpoints
- **Database:** Supabase (PostgreSQL)
- **Auth:** Supabase Auth
- **Edge Functions:** Supabase Edge Functions

## User Personas
1. **Social Media Manager** - Creates projects for clients, needs to visualize social profiles
2. **Agency Owner** - Manages multiple client accounts and workspaces
3. **Creator** - Tracks own social media performance

## Core Requirements (Static)
- Multi-workspace support
- Social account connections (TikTok, Instagram, YouTube)
- Builder canvas for visual project creation
- Profile preview with real-time stats
- Analytics dashboard
- Editorial calendar (PED)
- Collaborator system

## What's Been Implemented

### 2024-03-14 - Initial Migration & TikTok Fix
1. **Repository Migration**
   - Cloned socialbasepro/socialbaseapp from GitHub
   - Configured Vite for Emergent environment
   - Updated environment variables for Supabase

2. **TikTok Profile Display Fix (Builder)**
   - Created new backend endpoint: `POST /api/profile-preview`
   - Scrapes TikTok profiles using oEmbed API and HTML parsing
   - Returns: avatar, displayName, bio, followers, following, posts, likes, verified
   - Frontend ProfileNode now calls backend API instead of Supabase edge function
   
3. **Components Updated:**
   - `/app/frontend/src/components/builder/AccountNode.tsx` - TikTok stats display
   - `/app/frontend/src/components/builder/DashboardNode.tsx` - TikTok dashboard layout
   - `/app/frontend/src/components/builder/ProfileNode.tsx` - TikTok profile layout with likes
   - `/app/backend/server.py` - New profile-preview endpoint

4. **Bug Fixes:**
   - URL parsing for TikTok profile links (handles full URLs)
   - Large number formatting (supports B for billions)
   - VITE_BACKEND_URL environment variable added

## Prioritized Backlog

### P0 (Critical)
- [x] TikTok profile image display
- [x] TikTok stats (Following, Followers, Likes)
- [x] URL parsing for profile links

### P1 (High)
- [ ] Test with real authenticated TikTok account
- [ ] Verify Instagram scraping works
- [ ] Verify YouTube scraping works

### P2 (Medium)
- [ ] Add caching for profile previews
- [ ] Rate limiting for scraping endpoints
- [ ] Error handling improvements

### P3 (Low)
- [ ] Video thumbnail previews in Builder nodes
- [ ] Profile preview refresh button
- [ ] Bulk profile import

## Next Tasks
1. Test end-to-end with authenticated user in Builder
2. Add more robust error handling for failed scrapes
3. Consider caching layer for frequently accessed profiles
