# SocialBase App - PRD

## Original Problem Statement
Analyze the connected GitHub repository (socialbasepro/socialbaseapp.git) and rebuild the application with the same features but improved code structure, performance, responsiveness, UX consistency, and bug fixes. Keep the current visual design and UI layout the same. Fix any bugs found during analysis. Keep all existing integrations and APIs working exactly as they are.

**Updates:**
1. TikTok Builder Fix - Profile data not showing
2. Social Friendly UI/UX Redesign - Twitter/X dark theme

## Architecture
- **Frontend:** Vite + React 18 + TypeScript
- **Backend:** FastAPI (Python) with profile-preview endpoint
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

### 2024-03-14 - Session 1: Initial Migration & TikTok Fix
1. **Repository Migration**
   - Cloned socialbasepro/socialbaseapp from GitHub
   - Configured Vite for Emergent environment
   - Updated environment variables for Supabase

2. **TikTok Profile Display Fix (Builder)**
   - Created new backend endpoint: `POST /api/profile-preview`
   - Scrapes TikTok profiles using oEmbed API and HTML parsing
   - Returns: avatar, displayName, bio, followers, following, posts, likes, verified

### 2024-03-14 - Session 2: Social Friendly UI/UX Redesign
1. **Design System Overhaul**
   - Twitter/X Dark Mode aesthetic
   - Color palette: Twitter Blue (#1D9BF0), Pure Black (#000000)
   - Typography: Satoshi (headings) + Inter (body)
   - Pill-shaped buttons with glow effects
   - Glass headers with backdrop blur
   - Feed-style card layouts

2. **Pages Updated:**
   - Landing.tsx - Full dark theme with gradient text, glow CTAs, social proof
   - Auth.tsx - Dual panel with form + decorative social panel
   - index.css - Complete redesign with Twitter-like variables
   - tailwind.config.ts - New color palette, animations, utilities

3. **New CSS Classes:**
   - `.btn-social-primary` - Primary pill button with glow
   - `.btn-social-outline` - Outline pill button
   - `.glass-header` - Glassmorphism navbar
   - `.feed-card` - Twitter-style feed cards
   - `.avatar-social` - Prominent avatar styling
   - `.glow-primary` - Blue glow effect
   - `.text-gradient-primary` - Blue-purple text gradient

## Prioritized Backlog

### P0 (Critical) - DONE
- [x] TikTok profile image display
- [x] TikTok stats (Following, Followers, Likes)
- [x] Social Friendly UI redesign (Landing + Auth)

### P1 (High)
- [ ] Apply Social Friendly design to Dashboard
- [ ] Apply Social Friendly design to Builder
- [ ] Apply Social Friendly design to all other pages

### P2 (Medium)
- [ ] Add micro-animations to all interactive elements
- [ ] Feed-style activity layout in Dashboard
- [ ] Notification badges with pulse animation

### P3 (Low)
- [ ] Video thumbnail previews in Builder
- [ ] Profile preview refresh button

## Next Tasks
1. Continue Social Friendly redesign to Dashboard page
2. Apply consistent styling to Builder canvas
3. Add more micro-interactions with Framer Motion
