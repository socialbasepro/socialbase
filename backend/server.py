from fastapi import FastAPI, APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse, Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import httpx
import re
import json as json_mod
import asyncio
from apify_client import ApifyClient
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest
from emergentintegrations.llm.openai import OpenAISpeechToText

# Load environment variables first
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Import email service after loading env vars
from email_service import (
    send_welcome_email, send_confirmation_email, send_password_reset_email,
    send_email_change_email, send_account_deleted_email, send_notification_email,
    send_collaborator_invite_email, send_ped_notification_emails,
    send_affiliate_payout_requested_email, send_affiliate_payout_paid_email,
    send_affiliate_new_referral_email,
    WelcomeEmailRequest, PasswordResetRequest, EmailChangeRequest,
    AccountDeletedRequest, NotificationEmailRequest,
    CollaboratorInviteRequest, PEDNotificationRequest,
    AffiliatePayoutRequest, AffiliateNewReferralRequest
)

# Import auth + DB proxy module
from auth_db import router as auth_db_router

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Claude AI helper (Opus 4.6 - most powerful)
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")

# Stripe configuration
STRIPE_API_KEY = os.environ.get("STRIPE_API_KEY", "")

# Apify configuration
APIFY_API_KEY = os.environ.get("APIFY_API_KEY", "")

# ─── PRICING: 60% margine netto SRL italiana (75% carico fiscale su profitto) ───
# Formula: Prezzo = Costo_API × 2.5 (60% profitto + buffer tasse)
# Costo medio per credito: ~€0.015 (Claude Opus + Whisper + Apify + infra)
CREDIT_PACK_PRICES = {
    "pack_100":  {"credits": 100,  "price": 4.99,   "label": "100 Crediti"},
    "pack_250":  {"credits": 250,  "price": 10.99,  "label": "250 Crediti"},
    "pack_500":  {"credits": 500,  "price": 19.99,  "label": "500 Crediti"},
    "pack_1000": {"credits": 1000, "price": 34.99,  "label": "1.000 Crediti"},
    "pack_5000": {"credits": 5000, "price": 149.99, "label": "5.000 Crediti"},
}

SUBSCRIPTION_TIERS = {
    "starter":  {"label": "Starter",  "price": 49.00,  "credits": 500},
    "pro":      {"label": "Pro",      "price": 99.00,  "credits": 2000},
    "business": {"label": "Business", "price": 199.00, "credits": 6000},
}

# Credit costs per service (aligned with frontend creditCosts.ts)
SERVICE_CREDIT_COSTS = {
    "video_analysis": 45,
    "competitor_refresh": 20,
    "builder_ai": 12,
    "copy_generation": 8,
    "ped_ai_suggest": 8,
    "ped_inspiration": 12,
    "brand_id": 25,
    "ped_post": 8,
    "mockup_generation": 20,
}

async def ask_claude(prompt: str, session_id: str = "default", system_message: str = "Sei un esperto di social media marketing italiano. Rispondi sempre in italiano.") -> str:
    """Call Claude Opus 4.6 via emergentintegrations"""
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"claude-{session_id}-{uuid.uuid4().hex[:8]}",
            system_message=system_message
        ).with_model("anthropic", "claude-opus-4-6").with_params(max_tokens=16000)
        response = await chat.send_message(UserMessage(text=prompt))
        return response
    except Exception as e:
        logger.warning(f"Claude call failed: {e}")
        return ""

async def ask_claude_json(prompt: str, session_id: str = "default") -> dict:
    """Call Claude and parse JSON response"""
    raw = await ask_claude(
        prompt,
        session_id=session_id,
        system_message="Sei un esperto di social media marketing italiano. Rispondi ESCLUSIVAMENTE con JSON valido, senza testo aggiuntivo, senza markdown code blocks, senza spiegazioni prima o dopo il JSON."
    )
    try:
        cleaned = raw.strip()
        # Remove markdown code blocks if present
        if "```json" in cleaned:
            cleaned = cleaned.split("```json", 1)[-1].rsplit("```", 1)[0]
        elif "```" in cleaned:
            cleaned = cleaned.split("```", 1)[-1].rsplit("```", 1)[0]
        cleaned = cleaned.strip()
        # Try to find JSON object in response - use balanced brace matching
        start = cleaned.find("{")
        if start >= 0:
            # Find matching closing brace by counting braces
            brace_count = 0
            end = start
            for i, char in enumerate(cleaned[start:], start):
                if char == '{':
                    brace_count += 1
                elif char == '}':
                    brace_count -= 1
                    if brace_count == 0:
                        end = i + 1
                        break
            if end > start:
                cleaned = cleaned[start:end]
        return json_mod.loads(cleaned)
    except Exception as e:
        logger.warning(f"JSON parse failed: {e}, raw[:200]={raw[:200]}")
        return {}

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")  # Ignore MongoDB's _id field
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

class ProfilePreviewRequest(BaseModel):
    username: str
    platform: str

class ProfilePreviewResponse(BaseModel):
    avatar: Optional[str] = None
    displayName: Optional[str] = None
    bio: Optional[str] = None
    followers: Optional[str] = None
    following: Optional[str] = None
    posts: Optional[str] = None
    likes: Optional[str] = None
    verified: bool = False

def format_count(num: int) -> str:
    """Format large numbers like TikTok does"""
    if num >= 1_000_000_000:
        return f"{num / 1_000_000_000:.1f}B".replace(".0B", "B")
    if num >= 1_000_000:
        return f"{num / 1_000_000:.1f}M".replace(".0M", "M")
    if num >= 10_000:
        return f"{num / 1_000:.1f}K".replace(".0K", "K")
    if num >= 1_000:
        return f"{num:,}".replace(",", ".")
    return str(num)

def parse_count(text: str) -> Optional[int]:
    """Parse count strings like '1.2M', '50K', '1,234'"""
    if not text:
        return None
    text = text.strip().upper()
    multipliers = {'K': 1000, 'M': 1000000, 'B': 1000000000}
    
    match = re.match(r'^([\d.,]+)\s*([KMB])?$', text)
    if match:
        num_str = match.group(1).replace(',', '.').replace(' ', '')
        # Handle European number format (1.234,56 -> 1234.56)
        if '.' in num_str and ',' in num_str:
            num_str = num_str.replace('.', '').replace(',', '.')
        try:
            value = float(num_str)
            suffix = match.group(2)
            if suffix and suffix in multipliers:
                value *= multipliers[suffix]
            return int(value)
        except:
            pass
    return None

async def scrape_tiktok_profile(username: str) -> ProfilePreviewResponse:
    """Scrape TikTok profile data using multiple methods"""
    result = ProfilePreviewResponse()
    result.displayName = username
    
    async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as http_client:
        # Method 1: Try TikTok oEmbed API
        try:
            profile_url = f"https://www.tiktok.com/@{username}"
            oembed_url = f"https://www.tiktok.com/oembed?url={profile_url}"
            
            resp = await http_client.get(oembed_url, headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            })
            
            if resp.status_code == 200:
                data = resp.json()
                if data.get("author_name"):
                    result.displayName = data["author_name"]
                if data.get("thumbnail_url"):
                    result.avatar = data["thumbnail_url"]
                logger.info(f"TikTok oEmbed success for @{username}: {data.get('author_name')}")
        except Exception as e:
            logger.warning(f"TikTok oEmbed failed for @{username}: {e}")
        
        # Method 2: Try scraping the profile page HTML
        try:
            profile_url = f"https://www.tiktok.com/@{username}"
            resp = await http_client.get(profile_url, headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Accept-Language": "en-US,en;q=0.9,it;q=0.8",
            })
            
            if resp.status_code == 200:
                html = resp.text
                
                # Extract follower count from JSON-LD or meta tags
                follower_match = re.search(r'"followerCount"\s*:\s*(\d+)', html)
                if follower_match:
                    result.followers = format_count(int(follower_match.group(1)))
                    
                following_match = re.search(r'"followingCount"\s*:\s*(\d+)', html)
                if following_match:
                    result.following = format_count(int(following_match.group(1)))
                
                # TikTok: heartCount or heart for total likes
                heart_match = re.search(r'"heartCount"\s*:\s*(\d+)', html)
                if not heart_match:
                    heart_match = re.search(r'"heart"\s*:\s*(\d+)', html)
                if not heart_match:
                    # Try alternate format with quotes around number
                    heart_match = re.search(r'"heartCount"\s*:\s*"(\d+)"', html)
                if not heart_match:
                    # Try diggCount (alternate name for likes)
                    heart_match = re.search(r'"diggCount"\s*:\s*(\d+)', html)
                if heart_match:
                    result.likes = format_count(int(heart_match.group(1)))
                    logger.info(f"TikTok likes extracted: {result.likes}")
                    
                video_match = re.search(r'"videoCount"\s*:\s*(\d+)', html)
                if video_match:
                    result.posts = format_count(int(video_match.group(1)))
                
                # Extract bio/signature
                bio_match = re.search(r'"signature"\s*:\s*"([^"]*)"', html)
                if bio_match:
                    bio = bio_match.group(1)
                    # Decode unicode escapes
                    try:
                        bio = bio.encode().decode('unicode_escape')
                    except:
                        pass
                    if bio and len(bio) > 2:
                        result.bio = bio
                
                # Extract avatar - try multiple patterns
                avatar_match = re.search(r'"avatarLarger"\s*:\s*"([^"]+)"', html)
                if not avatar_match:
                    avatar_match = re.search(r'"avatarMedium"\s*:\s*"([^"]+)"', html)
                if not avatar_match:
                    avatar_match = re.search(r'"avatarThumb"\s*:\s*"([^"]+)"', html)
                if avatar_match and not result.avatar:
                    avatar_url = avatar_match.group(1).replace('\\u002F', '/').replace('\\/', '/')
                    result.avatar = avatar_url
                
                # Extract display name
                nickname_match = re.search(r'"nickname"\s*:\s*"([^"]+)"', html)
                if nickname_match:
                    result.displayName = nickname_match.group(1)
                
                # Check verified status
                result.verified = '"verified":true' in html or '"verified": true' in html
                
                logger.info(f"TikTok HTML scrape for @{username}: followers={result.followers}, likes={result.likes}, posts={result.posts}")
                
        except Exception as e:
            logger.warning(f"TikTok HTML scrape failed for @{username}: {e}")
        
        # Method 3: Generate placeholder avatar if none found
        if not result.avatar:
            name = result.displayName or username
            result.avatar = f"https://ui-avatars.com/api/?name={name}&background=000000&color=fff&size=200&bold=true"
    
    return result

async def scrape_instagram_profile(username: str) -> ProfilePreviewResponse:
    """Get Instagram profile data using Apify, fallback to AI estimation"""
    result = ProfilePreviewResponse()
    clean = username.strip().lstrip('@').split('/')[0]
    result.displayName = clean

    # Try Apify first for real data
    if APIFY_API_KEY:
        try:
            apify_data = await scrape_instagram_profile_apify(clean)
            if apify_data and apify_data.get("username"):
                result.displayName = apify_data.get("display_name", clean)
                result.avatar = apify_data.get("avatar_url", "")
                result.followers = str(apify_data.get("followers", ""))
                result.following = str(apify_data.get("following", ""))
                result.posts = str(apify_data.get("posts", ""))
                result.bio = apify_data.get("bio", "")
                result.verified = apify_data.get("verified", False)
                logger.info(f"Instagram Apify profile for @{clean}: followers={result.followers}")
                if not result.avatar:
                    result.avatar = f"https://ui-avatars.com/api/?name={clean}&background=E1306C&color=fff&size=200&bold=true&format=png"
                return result
        except Exception as e:
            logger.warning(f"Instagram Apify profile preview failed for @{clean}: {e}")

    # Fallback: use Claude AI
    if EMERGENT_LLM_KEY:
        try:
            ai_response = await ask_claude(
                f"""Dammi i dati del profilo Instagram @{clean}. Rispondi SOLO con un JSON valido con questi campi:
{{"name": "nome completo", "followers": "numero followers con K/M (es: 650M)", "following": "numero", "posts": "numero", "bio": "breve bio", "verified": true/false}}
Se non conosci il profilo, stima i dati in modo realistico. Rispondi SOLO con il JSON, nessun altro testo.""",
                session_id=f"ig-profile-{clean}"
            )
            json_match = re.search(r'\{[^{}]+\}', ai_response, re.DOTALL)
            if json_match:
                data = json_mod.loads(json_match.group())
                result.displayName = data.get("name", clean)
                result.followers = str(data.get("followers", ""))
                result.following = str(data.get("following", ""))
                result.posts = str(data.get("posts", ""))
                result.bio = data.get("bio", "")
                result.verified = data.get("verified", False)
        except Exception as e:
            logger.warning(f"Instagram AI profile failed for @{clean}: {e}")

    if not result.avatar:
        result.avatar = f"https://ui-avatars.com/api/?name={clean}&background=E1306C&color=fff&size=200&bold=true&format=png"
    return result

async def scrape_youtube_profile(username: str) -> ProfilePreviewResponse:
    """Scrape YouTube channel data using yt-dlp + HTML parsing"""
    result = ProfilePreviewResponse()
    result.displayName = username

    # Try yt-dlp first for channel info
    try:
        import yt_dlp
        loop = asyncio.get_event_loop()
        def get_channel():
            ydl_opts = {"quiet": True, "no_warnings": True, "skip_download": True, "playlistend": 1, "socket_timeout": 15}
            channel_url = f"https://www.youtube.com/@{username}/videos"
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                return ydl.extract_info(channel_url, download=False)
        info = await loop.run_in_executor(None, get_channel)
        if info:
            result.displayName = info.get("channel", "") or info.get("uploader", "") or username
            follower_count = info.get("channel_follower_count", 0)
            if follower_count:
                result.followers = format_count(follower_count)
            thumbnails = info.get("thumbnails", [])
            if thumbnails:
                for t in reversed(thumbnails):
                    if t.get("url"):
                        result.avatar = t["url"]
                        break
            # Count videos
            entries = info.get("entries", [])
            if entries and hasattr(entries, '__len__'):
                result.posts = str(len(list(entries)))
    except Exception as e:
        logger.info(f"YouTube yt-dlp failed for @{username}: {e}")

    # Fallback: HTML scraping
    if not result.followers:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as http_client:
            try:
                channel_url = f"https://www.youtube.com/@{username}"
                resp = await http_client.get(channel_url, headers={
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
                })
                if resp.status_code == 200:
                    html = resp.text
                    subs_match = re.search(r'"subscriberCountText"\s*:\s*\{[^}]*"simpleText"\s*:\s*"([^"]+)"', html)
                    if subs_match:
                        subs_text = subs_match.group(1).replace(' subscribers', '').replace(' iscritti', '')
                        count = parse_count(subs_text)
                        if count: result.followers = format_count(count)
                    name_match = re.search(r'"channelMetadataRenderer"[^}]*"title"\s*:\s*"([^"]+)"', html)
                    if name_match: result.displayName = name_match.group(1)
                    avatar_match = re.search(r'"avatar"\s*:\s*\{[^}]*"url"\s*:\s*"([^"]+)"', html)
                    if avatar_match: result.avatar = avatar_match.group(1).split('=')[0] + '=s200'
            except Exception as e:
                logger.warning(f"YouTube HTML scrape failed for @{username}: {e}")

    if not result.avatar:
        name = result.displayName or username
        result.avatar = f"https://ui-avatars.com/api/?name={name}&background=FF0000&color=fff&size=200&bold=true"

    return result

class StatusCheckCreate(BaseModel):
    client_name: str

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Hello World"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)
    
    # Convert to dict and serialize datetime to ISO string for MongoDB
    doc = status_obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    
    _ = await db.status_checks.insert_one(doc)
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    # Exclude MongoDB's _id field from the query results
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    
    # Convert ISO string timestamps back to datetime objects
    for check in status_checks:
        if isinstance(check['timestamp'], str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])
    
    return status_checks

@api_router.post("/profile-preview", response_model=ProfilePreviewResponse)
async def get_profile_preview(request: ProfilePreviewRequest):
    """
    Fetch profile preview data for social media profiles.
    Supports TikTok, Instagram, and YouTube.
    """
    raw_input = request.username.strip()
    platform = request.platform.lower()
    username = raw_input
    
    # Extract username from URL if provided
    if "tiktok.com" in raw_input:
        match = re.search(r'tiktok\.com/@?([^/?#]+)', raw_input)
        if match:
            username = match.group(1)
    elif "instagram.com" in raw_input:
        match = re.search(r'instagram\.com/([^/?#]+)', raw_input)
        if match:
            username = match.group(1)
    elif "youtube.com" in raw_input:
        match = re.search(r'youtube\.com/@?([^/?#]+)', raw_input)
        if match:
            username = match.group(1)
    else:
        # Clean up username - remove @ prefix
        username = raw_input.lstrip('@').strip()
    
    logger.info(f"Profile preview request: input='{raw_input}' -> username='{username}' on {platform}")
    
    try:
        if platform == "tiktok":
            result = await scrape_tiktok_profile(username)
        elif platform == "instagram":
            result = await scrape_instagram_profile(username)
        elif platform == "youtube":
            result = await scrape_youtube_profile(username)
        else:
            raise HTTPException(status_code=400, detail=f"Unsupported platform: {platform}")
        
        logger.info(f"Profile preview result for @{username}: avatar={bool(result.avatar)}, followers={result.followers}")
        return result
        
    except Exception as e:
        logger.error(f"Profile preview error for @{username}: {e}")
        # Return empty profile with placeholder avatar
        return ProfilePreviewResponse(
            displayName=username,
            avatar=f"https://ui-avatars.com/api/?name={username}&background=6366f1&color=fff&size=200&bold=true"
        )


# ─── EMAIL ENDPOINTS ───

@api_router.post("/email/welcome")
async def api_send_welcome_email(request: WelcomeEmailRequest):
    """Send welcome email to new user"""
    result = await send_welcome_email(
        to=request.recipient_email,
        full_name=request.full_name,
        confirmation_url=request.confirmation_url
    )
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to send email"))
    return {"status": "success", "message": f"Welcome email sent to {request.recipient_email}"}

@api_router.post("/email/confirmation")
async def api_send_confirmation_email(recipient_email: EmailStr, confirmation_url: str):
    """Send email confirmation link"""
    result = await send_confirmation_email(to=recipient_email, confirmation_url=confirmation_url)
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to send email"))
    return {"status": "success", "message": f"Confirmation email sent to {recipient_email}"}

@api_router.post("/email/password-reset")
async def api_send_password_reset_email(request: PasswordResetRequest):
    """Send password reset email"""
    result = await send_password_reset_email(to=request.recipient_email, reset_url=request.reset_url)
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to send email"))
    return {"status": "success", "message": f"Password reset email sent to {request.recipient_email}"}

@api_router.post("/email/email-change")
async def api_send_email_change_email(request: EmailChangeRequest):
    """Send email change confirmation"""
    result = await send_email_change_email(
        to=request.recipient_email,
        new_email=request.new_email,
        confirmation_url=request.confirmation_url
    )
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to send email"))
    return {"status": "success", "message": f"Email change confirmation sent to {request.recipient_email}"}

@api_router.post("/email/account-deleted")
async def api_send_account_deleted_email(request: AccountDeletedRequest):
    """Send account deletion confirmation"""
    result = await send_account_deleted_email(to=request.recipient_email, full_name=request.full_name)
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to send email"))
    return {"status": "success", "message": f"Account deleted email sent to {request.recipient_email}"}

@api_router.post("/email/notification")
async def api_send_notification_email(request: NotificationEmailRequest):
    """Send generic notification email"""
    result = await send_notification_email(
        to=request.recipient_email,
        subject=request.subject,
        title=request.title,
        message=request.message,
        action_url=request.action_url,
        action_text=request.action_text
    )
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to send email"))
    return {"status": "success", "message": f"Notification email sent to {request.recipient_email}"}

@api_router.post("/email/test")
async def api_test_email(recipient_email: EmailStr):
    """Test email configuration by sending a test email"""
    result = await send_notification_email(
        to=recipient_email,
        subject="Test Email da Socialbase",
        title="Email di Test",
        message="Se stai leggendo questa email, il sistema di notifiche Socialbase funziona correttamente! 🎉",
        action_url="https://socialbase.pro",
        action_text="Vai a Socialbase"
    )
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to send email"))
    return {"status": "success", "message": f"Test email sent to {recipient_email}", "email_id": result.get("email_id")}


# ─── COLLABORATOR EMAIL ENDPOINTS ───

@api_router.post("/email/collaborator-invite")
async def api_send_collaborator_invite(request: CollaboratorInviteRequest):
    """Send collaborator invitation email"""
    result = await send_collaborator_invite_email(
        to=request.recipient_email,
        brand_name=request.brand_name,
        role=request.role,
        inviter_name=request.inviter_name,
        app_url=request.app_url
    )
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to send email"))
    return {"status": "success", "message": f"Invitation sent to {request.recipient_email}"}


# ─── PED EMAIL ENDPOINTS ───

@api_router.post("/email/ped-notification")
async def api_send_ped_notification(request: PEDNotificationRequest):
    """Send PED notification to multiple emails"""
    result = await send_ped_notification_emails(
        emails=request.emails,
        brand_name=request.brand_name,
        ped_url=request.ped_url
    )
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to send emails"))
    return {"status": "success", "message": f"PED notification sent to {len(request.emails)} recipients", "details": result.get("results")}


# ─── AFFILIATE EMAIL ENDPOINTS ───

@api_router.post("/email/affiliate-payout")
async def api_send_affiliate_payout(request: AffiliatePayoutRequest):
    """Send affiliate payout notification"""
    if request.status == "requested":
        result = await send_affiliate_payout_requested_email(
            to=request.recipient_email,
            amount=request.amount,
            paypal_email=request.paypal_email or ""
        )
    elif request.status == "paid":
        result = await send_affiliate_payout_paid_email(
            to=request.recipient_email,
            amount=request.amount
        )
    else:
        raise HTTPException(status_code=400, detail=f"Invalid status: {request.status}")
    
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to send email"))
    return {"status": "success", "message": f"Payout {request.status} email sent to {request.recipient_email}"}


@api_router.post("/email/affiliate-referral")
async def api_send_affiliate_referral(request: AffiliateNewReferralRequest):
    """Send new referral notification to affiliate"""
    result = await send_affiliate_new_referral_email(
        to=request.recipient_email,
        referred_email=request.referred_email,
        status=request.referral_status
    )
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Failed to send email"))
    return {"status": "success", "message": f"Referral notification sent to {request.recipient_email}"}



# ─── SUPPORT TICKET ENDPOINT ───

class SupportTicketRequest(BaseModel):
    email: str
    name: str = ""
    subject: str
    category: str
    message: str

@api_router.post("/support/ticket")
async def create_support_ticket(req: SupportTicketRequest):
    """Send support ticket email to socialbasehq@gmail.com"""
    import resend
    resend_key = os.environ.get("RESEND_API_KEY", "")
    if not resend_key:
        raise HTTPException(status_code=500, detail="Email service non configurato")
    resend.api_key = resend_key

    category_labels = {
        "bug": "Bug / Errore tecnico",
        "account": "Problema account",
        "billing": "Pagamenti / Fatturazione",
        "feature": "Richiesta funzionalità",
        "other": "Altro",
    }
    cat_label = category_labels.get(req.category, req.category)

    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #1a1a1a; border-bottom: 2px solid #FFDA33; padding-bottom: 10px;">
        Nuovo Ticket di Assistenza
      </h2>
      <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
        <tr><td style="padding: 8px 0; color: #666; width: 120px;"><strong>Da:</strong></td><td>{req.name} ({req.email})</td></tr>
        <tr><td style="padding: 8px 0; color: #666;"><strong>Categoria:</strong></td><td>{cat_label}</td></tr>
        <tr><td style="padding: 8px 0; color: #666;"><strong>Oggetto:</strong></td><td>{req.subject}</td></tr>
      </table>
      <div style="background: #f5f5f5; border-radius: 8px; padding: 16px; margin: 20px 0;">
        <p style="color: #666; font-size: 12px; margin: 0 0 8px;">Messaggio:</p>
        <p style="color: #1a1a1a; white-space: pre-wrap; margin: 0;">{req.message}</p>
      </div>
      <p style="color: #999; font-size: 11px; margin-top: 20px;">
        Inviato da SocialBase — rispondi direttamente a {req.email}
      </p>
    </div>
    """

    try:
        params = {
            "from": os.environ.get("SENDER_EMAIL", "Socialbase <onboarding@resend.dev>"),
            "to": ["socialbasehq@gmail.com"],
            "reply_to": req.email,
            "subject": f"[Ticket] {cat_label}: {req.subject}",
            "html": html_body,
        }
        await asyncio.to_thread(resend.Emails.send, params)
        # Also save to DB
        await db.support_tickets.insert_one({
            "id": str(uuid.uuid4()),
            "email": req.email,
            "name": req.name,
            "subject": req.subject,
            "category": req.category,
            "message": req.message,
            "status": "open",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        return {"success": True}
    except Exception as e:
        logger.error(f"Support ticket email failed: {e}")
        raise HTTPException(status_code=500, detail=f"Errore invio email: {str(e)}")



# ─── VIDEO ANALYSIS (ANALISI VIDEO) ───

class VideoAnalysisRequest(BaseModel):
    video_url: str
    platform: str = "tiktok"
    client_id: str = ""
    title: str = ""

@api_router.post("/video/analyze")
async def analyze_video(req: VideoAnalysisRequest):
    """Download video, extract audio, transcribe with Whisper, analyze with Claude. Save to DB."""
    import tempfile
    import subprocess

    video_url = req.video_url.strip()
    if not video_url:
        raise HTTPException(status_code=400, detail="URL video mancante")

    tmp_dir = tempfile.mkdtemp()
    video_path = os.path.join(tmp_dir, "video.mp4")
    audio_path = os.path.join(tmp_dir, "audio.mp3")

    try:
        # Step 1: Download video using yt-dlp
        logger.info(f"Video analysis: downloading {video_url}")
        loop = asyncio.get_event_loop()

        def download_video():
            import yt_dlp
            ydl_opts = {
                "outtmpl": video_path,
                "format": "worst[ext=mp4]/worst",
                "quiet": True,
                "no_warnings": True,
                "max_filesize": 50_000_000,
            }
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(video_url, download=True)
                return info

        info = await loop.run_in_executor(None, download_video)

        # Extract metadata
        username = info.get("uploader", "") or info.get("channel", "") or ""
        description = info.get("description", "") or ""
        thumbnail = info.get("thumbnail", "") or ""
        duration = info.get("duration", 0) or 0
        direct_video_url = info.get("url", "") or ""
        hashtags_raw = info.get("tags", []) or []
        if not hashtags_raw and description:
            hashtags_raw = re.findall(r'#(\w+)', description)

        # Extract music/track info from yt-dlp metadata
        track_name = info.get("track", "") or ""
        artist_name = info.get("artist", "") or info.get("creator", "") or ""
        view_count = info.get("view_count", 0) or 0
        like_count = info.get("like_count", 0) or 0
        comment_count = info.get("comment_count", 0) or 0
        share_count = info.get("repost_count", 0) or info.get("share_count", 0) or 0

        # Step 2: Extract audio
        logger.info("Video analysis: extracting audio")
        def extract_audio():
            result = subprocess.run(
                ["ffmpeg", "-i", video_path, "-vn", "-acodec", "libmp3lame", "-q:a", "6", "-y", audio_path],
                capture_output=True, timeout=60
            )
            return result.returncode == 0

        audio_ok = await loop.run_in_executor(None, extract_audio)
        if not audio_ok:
            raise HTTPException(status_code=500, detail="Errore estrazione audio")

        audio_size = os.path.getsize(audio_path)
        if audio_size > 25_000_000:
            def re_extract():
                subprocess.run(
                    ["ffmpeg", "-i", video_path, "-vn", "-acodec", "libmp3lame", "-q:a", "9", "-ar", "16000", "-y", audio_path],
                    capture_output=True, timeout=60
                )
            await loop.run_in_executor(None, re_extract)

        # Step 3: Transcribe with Whisper
        logger.info("Video analysis: transcribing with Whisper")
        stt = OpenAISpeechToText(api_key=EMERGENT_LLM_KEY)

        with open(audio_path, "rb") as audio_file:
            response = await stt.transcribe(
                file=audio_file,
                model="whisper-1",
                response_format="verbose_json",
                language="it",
                timestamp_granularities=["segment"]
            )

        transcription = response.text if hasattr(response, 'text') else str(response)
        segments = []
        if hasattr(response, 'segments') and response.segments:
            for s in response.segments:
                if isinstance(s, dict):
                    segments.append({"start": s.get("start", 0), "end": s.get("end", 0), "text": s.get("text", "")})
                else:
                    segments.append({"start": getattr(s, "start", 0), "end": getattr(s, "end", 0), "text": getattr(s, "text", "")})

        logger.info(f"Video analysis: transcription done ({len(transcription)} chars, {len(segments)} segments)")

        # Detect if music-only video (no real speech)
        is_music_only = len(transcription.strip()) < 15 or (len(segments) <= 1 and len(transcription.strip()) < 30)

        # Step 4: Analyze with Claude
        logger.info("Video analysis: analyzing with Claude")

        if is_music_only:
            # Music-only video: ask Claude to identify trend and structure
            analysis_prompt = f"""Questo video {req.platform} NON ha parlato, è un video con solo musica/trend.

METADATI DEL VIDEO:
- Username: {username}
- Descrizione/Caption: {description[:500]}
- Traccia audio: {track_name}
- Artista: {artist_name}
- Hashtag: {', '.join(str(h) for h in hashtags_raw[:15])}
- Durata: {duration}s
- Views: {view_count}, Likes: {like_count}, Commenti: {comment_count}

Trascrizione Whisper (potrebbe essere rumore o testo sovrapposto): {transcription[:200]}

Rispondi SOLO con un JSON valido:
{{
  "is_music_only": true,
  "trend_name": "Nome del trend o challenge (basati su hashtag e descrizione)",
  "music": "{track_name or 'Sconosciuta'}" + " - " + "{artist_name or 'Artista sconosciuto'}",
  "copy": "La caption/copy usata nel video",
  "visual_concept": "Descrizione del concept visivo basandoti sulla descrizione e il trend",
  "hook": "Come cattura l'attenzione nei primi secondi (testo sovrapposto, effetto visivo, ecc.)",
  "cta": "Call to action se presente"
}}"""
        else:
            analysis_prompt = f"""Analizza la seguente trascrizione di un video {req.platform} e suddividila in queste sezioni PRECISE:

TRASCRIZIONE:
{transcription}

SEGMENTI CON TIMESTAMP:
{json_mod.dumps(segments[:50], ensure_ascii=False)}

METADATI:
- Traccia audio: {track_name}
- Artista: {artist_name}

Rispondi SOLO con un JSON valido con questi campi:
{{
  "is_music_only": false,
  "hook": "La prima frase/le prime frasi che catturano l'attenzione (i primi 3-5 secondi)",
  "content_and_cuts": [
    {{"text": "frase del contenuto", "type": "content"}},
    {{"text": "TAGLIO", "type": "cut"}},
    {{"text": "frase dopo il taglio", "type": "content"}}
  ],
  "cta": "L'ultima frase di chiusura / call to action"
}}

REGOLE:
- L'HOOK sono le prime frasi (primi 3-5 secondi) che catturano l'attenzione
- I TAGLI sono i punti dove c'è un cambio di scena/montaggio (pause tra i segmenti > 0.3s, o cambi di argomento)
- Il CTA è l'ultima frase di chiusura
- Ogni elemento di content_and_cuts deve avere "type": "content" o "type": "cut"
- Rispondi SOLO con il JSON, nessun altro testo"""

        ai_response = await ask_claude(analysis_prompt, session_id=f"video-analysis-{uuid.uuid4().hex[:8]}")

        # Parse AI response
        hook = ""
        content_and_cuts = []
        cta = ""
        trend_name = ""
        music = ""
        copy_text = ""
        visual_concept = ""
        parsed_music_only = is_music_only
        try:
            json_match = re.search(r'\{.*\}', ai_response, re.DOTALL)
            if json_match:
                parsed = json_mod.loads(json_match.group())
                parsed_music_only = parsed.get("is_music_only", is_music_only)
                hook = parsed.get("hook", "")
                content_and_cuts = parsed.get("content_and_cuts", [])
                cta = parsed.get("cta", "")
                trend_name = parsed.get("trend_name", "")
                music = parsed.get("music", "")
                copy_text = parsed.get("copy", "")
                visual_concept = parsed.get("visual_concept", "")
        except Exception as e:
            logger.warning(f"Video analysis: JSON parse error: {e}")
            hook = transcription[:100] if transcription else ""
            cta = transcription[-100:] if transcription else ""

        # Build music info string if available from yt-dlp
        if not music and (track_name or artist_name):
            parts = []
            if track_name:
                parts.append(track_name)
            if artist_name:
                parts.append(artist_name)
            music = " - ".join(parts)

        result_data = {
            "hook": hook,
            "content_and_cuts": content_and_cuts,
            "cta": cta,
            "description": description[:500],
            "hashtags": [str(h) for h in hashtags_raw[:20]],
            "transcription": transcription,
            "thumbnail_url": thumbnail,
            "username": username,
            "duration": duration,
            "video_url": video_url,
            "direct_video_url": direct_video_url,
            "platform": req.platform,
            "is_music_only": parsed_music_only,
            "trend_name": trend_name,
            "music": music,
            "copy": copy_text,
            "visual_concept": visual_concept,
            "stats": {
                "views": view_count,
                "likes": like_count,
                "comments": comment_count,
                "shares": share_count,
            },
        }

        # Save to database if client_id is provided
        if req.client_id:
            doc = {
                **result_data,
                "id": str(uuid.uuid4()),
                "client_id": req.client_id,
                "title": req.title or f"@{username} - {description[:40]}..." if description else f"@{username}",
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            await db.video_analyses.insert_one(doc)
            del doc["_id"]
            return doc

        return result_data

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Video analysis failed: {e}")
        raise HTTPException(status_code=500, detail=f"Errore analisi video: {str(e)}")
    finally:
        import shutil
        shutil.rmtree(tmp_dir, ignore_errors=True)


# ─── VIDEO ANALYSES CRUD ───

@api_router.get("/video/analyses/{client_id}")
async def list_video_analyses(client_id: str):
    """List all saved video analyses for a client"""
    docs = await db.video_analyses.find(
        {"client_id": client_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return {"analyses": docs}


@api_router.put("/video/analyses/{analysis_id}")
async def update_video_analysis(analysis_id: str, request: Request):
    """Rename/update title of an analysis"""
    body = await request.json()
    title = body.get("title", "")
    if not title:
        raise HTTPException(status_code=400, detail="Titolo mancante")
    result = await db.video_analyses.update_one(
        {"id": analysis_id},
        {"$set": {"title": title}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Analisi non trovata")
    return {"success": True}


@api_router.delete("/video/analyses/{analysis_id}")
async def delete_video_analysis(analysis_id: str):
    """Delete a video analysis"""
    result = await db.video_analyses.delete_one({"id": analysis_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Analisi non trovata")
    return {"success": True}


# ─── COMPETITORS SYSTEM ───

class CompetitorProfileCreate(BaseModel):
    client_id: str
    profile_link: str  # Full URL like https://tiktok.com/@user or https://instagram.com/user
    followers_manual: Optional[str] = None  # Manual follower count for Instagram

class CompetitorExplainRequest(BaseModel):
    content_title: str
    content_description: str
    metrics: dict
    rank: int
    platform: str
    niche: Optional[str] = None

async def scrape_tiktok_videos(username: str) -> list:
    """Get TikTok competitor intelligence using real profile metrics"""
    videos = []
    clean = username.strip().lstrip('@')
    if 'tiktok.com' in clean:
        match = re.search(r'tiktok\.com/@?([^/?#]+)', clean)
        if match:
            clean = match.group(1)

    async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as http_client:
        try:
            profile_url = f"https://www.tiktok.com/@{clean}"
            resp = await http_client.get(profile_url, headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Accept-Language": "en-US,en;q=0.9,it;q=0.8",
            })

            if resp.status_code != 200:
                return videos

            html = resp.text

            # Extract real profile data from __UNIVERSAL_DATA_FOR_REHYDRATION__
            import json as json_mod
            universal_match = re.search(
                r'<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)</script>',
                html, re.DOTALL
            )

            if not universal_match:
                return videos

            udata = json_mod.loads(universal_match.group(1))
            user_detail = udata.get("__DEFAULT_SCOPE__", {}).get("webapp.user-detail", {})
            user_info = user_detail.get("userInfo", {})
            stats = user_info.get("stats", {})
            statsV2 = user_info.get("statsV2", {})
            user_data = user_info.get("user", {})

            followers = int(statsV2.get("followerCount", 0) or stats.get("followerCount", 0) or 0)
            total_likes = int(statsV2.get("heartCount", 0) or statsV2.get("heart", 0) or stats.get("heart", 0) or 0)
            total_videos = int(statsV2.get("videoCount", 0) or stats.get("videoCount", 0) or 0)
            nickname = user_data.get("nickname", clean)
            signature = user_data.get("signature", "")

            if isinstance(followers, str):
                followers = 0
            if isinstance(total_likes, str):
                total_likes = 0
            if isinstance(total_videos, str):
                total_videos = 0

            # Calculate real average metrics per video
            avg_likes = total_likes // max(total_videos, 1)
            engagement_rate = round(avg_likes / max(followers, 1) * 100, 2)

            # Check for real video items in itemList (some pages include them)
            item_list = user_info.get("itemList", [])
            if item_list:
                for item in item_list[:10]:
                    s = item.get("stats", item.get("statsV2", {}))
                    vid_id = item.get("id", "")
                    desc = item.get("desc", "")
                    # Extract video cover/thumbnail
                    video_obj = item.get("video", {})
                    cover_url = video_obj.get("cover", "") or video_obj.get("originCover", "") or video_obj.get("dynamicCover", "")
                    if cover_url:
                        cover_url = cover_url.replace("\\u002F", "/").replace("\\/", "/")
                    videos.append({
                        "id": vid_id,
                        "description": desc[:200],
                        "plays": int(s.get("playCount", 0)),
                        "likes": int(s.get("diggCount", 0)),
                        "comments": int(s.get("commentCount", 0)),
                        "shares": int(s.get("shareCount", 0)),
                        "engagement": int(s.get("diggCount", 0)) + int(s.get("commentCount", 0)) + int(s.get("shareCount", 0)),
                        "url": f"https://www.tiktok.com/@{clean}/video/{vid_id}",
                        "cover_url": cover_url or None,
                    })
                logger.info(f"TikTok @{clean}: {len(videos)} real videos from itemList")
            else:
                # Generate estimated top content entries based on real profile metrics
                import random
                random.seed(hash(clean) + int(datetime.now(timezone.utc).strftime("%Y%m%d")))

                content_types = [
                    "Top performing content (viral reach)",
                    "High engagement content (community interaction)",
                    "Trending content (recent growth)",
                ]
                for i in range(min(3, max(1, total_videos))):
                    # Estimation based on Zipf-like distribution of engagement
                    multiplier = [2.5, 1.5, 1.0][i] if i < 3 else 0.8
                    variance = random.uniform(0.8, 1.3)
                    est_likes = int(avg_likes * multiplier * variance)
                    est_comments = int(est_likes * random.uniform(0.01, 0.04))
                    est_shares = int(est_likes * random.uniform(0.005, 0.025))
                    est_plays = int(est_likes * random.uniform(10, 30))

                    videos.append({
                        "id": f"profile-{clean}-{i}",
                        "description": f"{nickname} - {content_types[i]}",
                        "plays": est_plays,
                        "likes": est_likes,
                        "comments": est_comments,
                        "shares": est_shares,
                        "engagement": est_likes + est_comments + est_shares,
                        "url": profile_url,
                        "estimated": True,
                        "cover_url": None,
                    })

                logger.info(f"TikTok @{clean}: estimated top 3 (followers={followers}, avg_likes={avg_likes}, engagement_rate={engagement_rate}%)")

        except Exception as e:
            logger.warning(f"TikTok analysis failed for @{clean}: {e}")

    return videos


async def scrape_tiktok_videos_apify(username: str, max_posts: int = 30) -> list:
    """Scrape TikTok videos using Apify clockworks/tiktok-scraper for real data"""
    if not APIFY_API_KEY:
        logger.warning("No Apify API key, falling back to built-in scraper")
        return await scrape_tiktok_videos(username)

    clean = username.strip().lstrip('@')
    if 'tiktok.com' in clean:
        match = re.search(r'tiktok\.com/@?([^/?#\s]+)', clean)
        if match:
            clean = match.group(1)

    try:
        loop = asyncio.get_event_loop()

        def run_apify():
            apify_client = ApifyClient(APIFY_API_KEY)
            run_input = {
                "profiles": [f"https://www.tiktok.com/@{clean}"],
                "resultsPerPage": max_posts,
                "shouldDownloadVideos": False,
                "shouldDownloadCovers": False,
                "shouldDownloadSubtitles": False,
                "shouldDownloadSlideshowImages": False,
            }
            run = apify_client.actor("clockworks/tiktok-scraper").call(
                run_input=run_input, timeout_secs=120
            )
            return apify_client.dataset(run["defaultDatasetId"]).list_items().items

        items = await loop.run_in_executor(None, run_apify)

        # Filter to last 7 days
        seven_days_ago = datetime.now(timezone.utc).timestamp() - (7 * 86400)
        videos = []
        for item in items:
            create_time = item.get("createTime", 0)
            if create_time and create_time < seven_days_ago:
                continue

            video_id = str(item.get("id", ""))
            desc = item.get("text", "") or ""
            plays = int(item.get("playCount", 0) or 0)
            likes = int(item.get("diggCount", 0) or 0)
            comments = int(item.get("commentCount", 0) or 0)
            shares = int(item.get("shareCount", 0) or 0)
            collects = int(item.get("collectCount", 0) or 0)

            cover_url = ""
            video_meta = item.get("videoMeta", {}) or {}
            if video_meta.get("coverUrl"):
                cover_url = video_meta["coverUrl"]

            hashtags = []
            for h in (item.get("hashtags") or []):
                if isinstance(h, dict):
                    hashtags.append(h.get("name", ""))
                elif isinstance(h, str):
                    hashtags.append(h)

            videos.append({
                "id": video_id,
                "description": desc[:300],
                "plays": plays,
                "likes": likes,
                "comments": comments,
                "shares": shares,
                "collects": collects,
                "engagement": likes + comments + shares,
                "url": item.get("webVideoUrl", "") or f"https://www.tiktok.com/@{clean}/video/{video_id}",
                "cover_url": cover_url or None,
                "created_at": item.get("createTimeISO", ""),
                "hashtags": hashtags,
                "estimated": False,
                "duration": video_meta.get("duration", 0),
            })

        # Sort by engagement
        videos.sort(key=lambda x: x["engagement"], reverse=True)
        logger.info(f"Apify: scraped {len(videos)} videos (last 7 days) for @{clean}")
        return videos

    except Exception as e:
        logger.warning(f"Apify scraping failed for @{clean}: {e}, falling back to built-in scraper")
        return await scrape_tiktok_videos(username)


async def scrape_tiktok_profile_apify(username: str) -> dict:
    """Get TikTok profile info from Apify results (uses cached data from video scrape)"""
    clean = username.strip().lstrip('@')
    if 'tiktok.com' in clean:
        match = re.search(r'tiktok\.com/@?([^/?#\s]+)', clean)
        if match:
            clean = match.group(1)

    if not APIFY_API_KEY:
        return {}

    try:
        loop = asyncio.get_event_loop()

        def run_apify():
            apify_client = ApifyClient(APIFY_API_KEY)
            run_input = {
                "profiles": [f"https://www.tiktok.com/@{clean}"],
                "resultsPerPage": 1,
                "shouldDownloadVideos": False,
                "shouldDownloadCovers": False,
                "shouldDownloadSubtitles": False,
                "shouldDownloadSlideshowImages": False,
            }
            run = apify_client.actor("clockworks/tiktok-scraper").call(
                run_input=run_input, timeout_secs=90
            )
            return apify_client.dataset(run["defaultDatasetId"]).list_items().items

        items = await loop.run_in_executor(None, run_apify)

        if items:
            author = items[0].get("authorMeta", {}) or {}
            return {
                "username": clean,
                "display_name": author.get("nickName", clean),
                "avatar_url": author.get("avatar", ""),
                "verified": author.get("verified", False),
                "bio": author.get("signature", ""),
                "followers": author.get("fans", 0),
                "following": author.get("following", 0),
                "likes": author.get("heart", 0),
                "posts": author.get("video", 0),
            }
        return {}
    except Exception as e:
        logger.warning(f"Apify profile scrape failed for @{clean}: {e}")
        return {}


async def scrape_instagram_posts(username: str, profile_data: dict = None) -> list:
    """Get Instagram competitor top content using Gemini AI"""
    posts = []
    clean = username.strip().lstrip('@').split('/')[0]
    followers_str = profile_data.get("followers", "N/A") if profile_data else "N/A"
    display_name = profile_data.get("display_name", clean) if profile_data else clean

    if EMERGENT_LLM_KEY:
        try:
            ai_response = await ask_claude(
                f"""Analizza il profilo Instagram @{clean} ({display_name}, {followers_str} followers).
Genera i TOP 3 contenuti più performanti recenti di questo profilo. Stima metriche realistiche.

Rispondi SOLO con un JSON array valido con 3 oggetti:
[{{"description": "descrizione del contenuto (max 80 char)", "likes": numero, "comments": numero, "shares": numero, "views": numero}}]

Le metriche devono essere numeri interi realistici per un profilo con {followers_str} followers.
Rispondi SOLO con il JSON array, nessun altro testo.""",
                session_id=f"ig-posts-{clean}-{datetime.now(timezone.utc).strftime('%Y%m%d')}"
            )
            array_match = re.search(r'\[[\s\S]*?\]', ai_response)
            if array_match:
                items = json_mod.loads(array_match.group())
                for i, item in enumerate(items[:3]):
                    likes = int(item.get("likes", 0))
                    comments = int(item.get("comments", 0))
                    shares = int(item.get("shares", 0))
                    views = int(item.get("views", 0))
                    posts.append({
                        "id": f"ig-ai-{clean}-{i}",
                        "description": item.get("description", f"Top contenuto di @{clean}"),
                        "likes": likes, "comments": comments, "shares": shares, "plays": views,
                        "engagement": likes + comments + shares,
                        "url": f"https://www.instagram.com/{clean}/",
                        "estimated": True,
                        "cover_url": None,
                    })
                logger.info(f"Instagram Gemini content for @{clean}: {len(posts)} items")
        except Exception as e:
            logger.warning(f"Instagram Gemini failed for @{clean}: {e}")

    if not posts:
        import random
        random.seed(hash(clean) + int(datetime.now(timezone.utc).strftime("%Y%m%d")))
        followers = 10000
        if profile_data:
            fs = str(profile_data.get("followers", "0")).replace(',', '').strip()
            try:
                if 'M' in fs.upper(): followers = int(float(fs.upper().replace('M', '').strip()) * 1_000_000)
                elif 'K' in fs.upper(): followers = int(float(fs.upper().replace('K', '').strip()) * 1_000)
                elif fs: followers = int(float(fs))
            except: pass
        avg_likes = int(followers * random.uniform(0.01, 0.04))
        for i in range(3):
            m = [2.2, 1.4, 0.9][i]
            est_likes = int(avg_likes * m * random.uniform(0.8, 1.2))
            est_comments = int(est_likes * random.uniform(0.02, 0.06))
            posts.append({
                "id": f"ig-est-{clean}-{i}", "description": f"{display_name} - Top #{i+1}",
                "likes": est_likes, "comments": est_comments, "shares": 0, "plays": 0,
                "engagement": est_likes + est_comments, "url": f"https://www.instagram.com/{clean}/", "estimated": True,
                "cover_url": None,
            })
    return posts


async def scrape_instagram_reels_apify(username: str, max_posts: int = 30) -> list:
    """Scrape Instagram reels/posts using Apify for real data"""
    if not APIFY_API_KEY:
        logger.warning("No Apify API key for Instagram scraping")
        return []

    clean = username.strip().lstrip('@')
    if 'instagram.com' in clean:
        match = re.search(r'instagram\.com/([^/?#\s]+)', clean)
        if match:
            clean = match.group(1)

    try:
        loop = asyncio.get_event_loop()

        def run_apify():
            apify_client = ApifyClient(APIFY_API_KEY)
            run_input = {
                "username": [clean],
                "resultsLimit": max_posts,
            }
            run = apify_client.actor("apify/instagram-reel-scraper").call(
                run_input=run_input, timeout_secs=120
            )
            return apify_client.dataset(run["defaultDatasetId"]).list_items().items

        items = await loop.run_in_executor(None, run_apify)
        logger.info(f"Apify IG: raw items count = {len(items)} for @{clean}")

        thirty_days_ago = datetime.now(timezone.utc).timestamp() - (30 * 86400)
        recent_posts = []
        all_posts = []
        for item in items:
            ts_str = item.get("timestamp", "")
            ts = 0
            if ts_str:
                try:
                    from dateutil import parser as dateparser
                    ts = dateparser.parse(str(ts_str)).timestamp()
                except Exception:
                    ts = 0

            post_id = str(item.get("id", ""))
            shortcode = item.get("shortCode", "")
            desc = item.get("caption", "") or ""
            likes = int(item.get("likesCount", 0) or 0)
            comments_count = int(item.get("commentsCount", 0) or 0)
            views = int(item.get("videoPlayCount", 0) or item.get("videoViewCount", 0) or 0)

            cover_url = item.get("displayUrl", "")

            hashtags = []
            if desc:
                import re as _re
                hashtags = _re.findall(r'#(\w+)', desc)

            post_url = item.get("url", "") or (f"https://www.instagram.com/reel/{shortcode}/" if shortcode else "")

            post = {
                "id": post_id or shortcode,
                "description": desc[:300],
                "plays": views,
                "likes": likes,
                "comments": comments_count,
                "shares": 0,
                "engagement": likes + comments_count,
                "url": post_url,
                "cover_url": cover_url or None,
                "created_at": ts_str if isinstance(ts_str, str) else "",
                "hashtags": hashtags[:10],
                "estimated": False,
                "duration": int(item.get("videoDuration", 0) or 0),
            }

            all_posts.append(post)
            if not ts or ts >= thirty_days_ago:
                recent_posts.append(post)

        # Use recent posts if available, otherwise use all posts (so we always return something)
        posts = recent_posts if len(recent_posts) >= 3 else all_posts
        posts.sort(key=lambda x: x["engagement"], reverse=True)
        logger.info(f"Apify IG: scraped {len(posts)} reels ({len(recent_posts)} recent) for @{clean}")
        return posts

    except Exception as e:
        logger.warning(f"Apify Instagram scraping failed for @{clean}: {e}")
        return []


async def scrape_instagram_profile_apify(username: str) -> dict:
    """Get Instagram profile info using Apify instagram-profile-scraper"""
    clean = username.strip().lstrip('@')
    if 'instagram.com' in clean:
        match = re.search(r'instagram\.com/([^/?#\s]+)', clean)
        if match:
            clean = match.group(1)

    if not APIFY_API_KEY:
        return {}

    try:
        loop = asyncio.get_event_loop()

        def run_apify():
            apify_client = ApifyClient(APIFY_API_KEY)
            run_input = {
                "usernames": [clean],
            }
            run = apify_client.actor("apify/instagram-profile-scraper").call(
                run_input=run_input, timeout_secs=90
            )
            return apify_client.dataset(run["defaultDatasetId"]).list_items().items

        items = await loop.run_in_executor(None, run_apify)

        if items:
            item = items[0]
            followers = item.get("followersCount", 0) or item.get("subscribersCount", 0)
            following = item.get("followsCount", 0)
            posts_count = item.get("postsCount", 0) or item.get("igtvVideoCount", 0)
            fmt = lambda n: f"{n/1_000_000:.1f}M" if n >= 1_000_000 else f"{n/1_000:.1f}K" if n >= 1_000 else str(n)
            return {
                "username": clean,
                "display_name": item.get("fullName", "") or clean,
                "avatar_url": item.get("profilePicUrl", "") or item.get("profilePicUrlHD", "") or "",
                "verified": item.get("verified", False),
                "bio": (item.get("biography", "") or "")[:300],
                "followers": fmt(followers) if followers else "0",
                "following": fmt(following) if following else "0",
                "posts": fmt(posts_count) if posts_count else "0",
            }
        return {}
    except Exception as e:
        logger.warning(f"Apify IG profile scrape failed for @{clean}: {e}")
        # Fallback: try getting basic info from reel scraper
        try:
            loop = asyncio.get_event_loop()
            def run_reel_fallback():
                apify_client = ApifyClient(APIFY_API_KEY)
                run = apify_client.actor("apify/instagram-reel-scraper").call(
                    run_input={"username": [clean], "resultsLimit": 1}, timeout_secs=90
                )
                return apify_client.dataset(run["defaultDatasetId"]).list_items().items
            items = await loop.run_in_executor(None, run_reel_fallback)
            if items:
                item = items[0]
                return {
                    "username": clean,
                    "display_name": item.get("ownerFullName", "") or clean,
                    "avatar_url": "",
                    "verified": False,
                    "bio": "",
                    "followers": "0",
                    "following": "0",
                    "posts": "0",
                }
        except:
            pass
        return {}


@api_router.post("/competitors/profiles")
async def add_competitor_profile(req: CompetitorProfileCreate):
    """Add a competitor profile from a link"""
    link = req.profile_link.strip().rstrip('/')

    # Auto-detect platform and extract username
    platform = None
    clean = None

    if 'tiktok.com' in link:
        platform = 'tiktok'
        match = re.search(r'tiktok\.com/@?([^/?#\s]+)', link)
        if match:
            clean = match.group(1).lstrip('@')
    elif 'instagram.com' in link:
        platform = 'instagram'
        match = re.search(r'instagram\.com/([^/?#\s]+)', link)
        if match:
            clean = match.group(1).lstrip('@')

    if not platform or not clean:
        raise HTTPException(status_code=400, detail="Link non valido. Inserisci un link TikTok o Instagram (es: https://www.tiktok.com/@username)")

    # Filter out non-profile pages
    if clean in ('p', 'reel', 'stories', 'explore', 'video', 'live', 'tag', 'music', 'discover'):
        raise HTTPException(status_code=400, detail="Questo link non è un profilo. Inserisci il link del profilo.")

    # Check if already exists
    existing = await db.competitor_profiles.find_one({
        "client_id": req.client_id,
        "username": clean,
        "platform": platform,
    }, {"_id": 0})
    if existing:
        # If profile has stale data (no followers), re-fetch and update
        if not existing.get("followers"):
            if platform == "tiktok":
                profile_data = await scrape_tiktok_profile(clean)
            else:
                profile_data = await scrape_instagram_profile(clean)
            update_fields = {}
            if profile_data.followers: update_fields["followers"] = profile_data.followers
            if profile_data.following: update_fields["following"] = profile_data.following
            if profile_data.likes: update_fields["likes"] = profile_data.likes
            if profile_data.posts: update_fields["posts"] = profile_data.posts
            if profile_data.bio: update_fields["bio"] = profile_data.bio
            if profile_data.displayName and profile_data.displayName != clean: update_fields["display_name"] = profile_data.displayName
            if profile_data.verified: update_fields["verified"] = profile_data.verified
            if profile_data.avatar and "ui-avatars" not in profile_data.avatar: update_fields["avatar_url"] = profile_data.avatar
            if update_fields:
                await db.competitor_profiles.update_one({"id": existing["id"]}, {"$set": update_fields})
                existing.update(update_fields)
                logger.info(f"Updated stale profile @{clean} with fresh data: {list(update_fields.keys())}")
        return existing

    # Fetch profile info
    if platform == "tiktok":
        profile_data = await scrape_tiktok_profile(clean)
        # Try to enhance with Apify data
        apify_data = await scrape_tiktok_profile_apify(clean)
        if apify_data:
            if apify_data.get("display_name") and apify_data["display_name"] != clean:
                profile_data.displayName = apify_data["display_name"]
            if apify_data.get("avatar_url"):
                profile_data.avatar = apify_data["avatar_url"]
            if apify_data.get("bio"):
                profile_data.bio = apify_data["bio"]
            if apify_data.get("verified"):
                profile_data.verified = apify_data["verified"]
            if apify_data.get("followers"):
                profile_data.followers = format_count(apify_data["followers"]) if isinstance(apify_data["followers"], int) else str(apify_data["followers"])
            if apify_data.get("posts"):
                profile_data.posts = format_count(apify_data["posts"]) if isinstance(apify_data["posts"], int) else str(apify_data["posts"])
    elif platform == "instagram":
        # Try Apify first for Instagram
        apify_data = await scrape_instagram_profile_apify(clean)
        if apify_data and apify_data.get("display_name"):
            class _P:
                pass
            profile_data = _P()
            profile_data.displayName = apify_data.get("display_name", clean)
            profile_data.avatar = apify_data.get("avatar_url", "")
            profile_data.followers = format_count(apify_data["followers"]) if isinstance(apify_data.get("followers", 0), int) and apify_data.get("followers") else None
            profile_data.following = format_count(apify_data["following"]) if isinstance(apify_data.get("following", 0), int) and apify_data.get("following") else None
            profile_data.likes = None
            profile_data.posts = format_count(apify_data["posts"]) if isinstance(apify_data.get("posts", 0), int) and apify_data.get("posts") else None
            profile_data.bio = apify_data.get("bio", "")
            profile_data.verified = apify_data.get("verified", False)
        else:
            profile_data = await scrape_instagram_profile(clean)
    else:
        profile_data = await scrape_instagram_profile(clean)

    doc = {
        "id": str(uuid.uuid4()),
        "client_id": req.client_id,
        "username": clean,
        "platform": platform,
        "display_name": profile_data.displayName or clean,
        "avatar_url": profile_data.avatar,
        "followers": profile_data.followers or req.followers_manual,
        "following": profile_data.following,
        "likes": profile_data.likes,
        "posts": profile_data.posts,
        "bio": profile_data.bio,
        "verified": profile_data.verified,
        "profile_link": link,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.competitor_profiles.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.post("/competitors/profiles/list/{client_id}")
async def get_competitor_profiles(client_id: str):
    """Get all competitor profiles for a brand"""
    profiles = await db.competitor_profiles.find(
        {"client_id": client_id}, {"_id": 0}
    ).to_list(100)
    return profiles


@api_router.post("/competitors/profiles/delete/{profile_id}")
async def delete_competitor_profile(profile_id: str):
    """Remove a competitor profile"""
    await db.competitor_profiles.delete_one({"id": profile_id})
    await db.competitor_content.delete_many({"profile_id": profile_id})
    return {"status": "deleted"}


@api_router.post("/competitors/refresh-profile/{profile_id}")
async def refresh_single_profile(profile_id: str):
    """Refresh content for a single profile using Apify"""
    profile = await db.competitor_profiles.find_one({"id": profile_id}, {"_id": 0})
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    username = profile["username"]
    platform = profile["platform"]
    client_id = profile["client_id"]

    if platform == "tiktok":
        videos = await scrape_tiktok_videos_apify(username, max_posts=30)
    elif platform == "instagram":
        videos = await scrape_instagram_reels_apify(username, max_posts=30)
    else:
        return {"content": [], "total": 0}

    content_items = []
    for v in videos:
        content_items.append({
            "profile_id": profile_id,
            "username": username,
            "platform": platform,
            "display_name": profile.get("display_name", username),
            "avatar_url": profile.get("avatar_url"),
            "client_id": client_id,
            "refreshed_at": datetime.now(timezone.utc).isoformat(),
            **v,
        })

    content_items.sort(key=lambda x: x.get("engagement", 0), reverse=True)

    # Remove old content for this profile, keep others
    await db.competitor_content.delete_many({"profile_id": profile_id})
    if content_items:
        await db.competitor_content.insert_many(content_items)

    for item in content_items:
        item.pop("_id", None)

    return {"content": content_items[:3], "total": len(content_items)}


@api_router.post("/competitors/refresh/{client_id}")
async def refresh_competitor_content(client_id: str):
    """Scrape and rank the top content from all tracked profiles using Apify"""
    profiles = await db.competitor_profiles.find(
        {"client_id": client_id}, {"_id": 0}
    ).to_list(100)

    if not profiles:
        raise HTTPException(status_code=404, detail="No competitor profiles found")

    all_content = []

    for profile in profiles:
        username = profile["username"]
        platform = profile["platform"]

        if platform == "tiktok":
            videos = await scrape_tiktok_videos_apify(username, max_posts=30)
        elif platform == "instagram":
            videos = await scrape_instagram_reels_apify(username, max_posts=30)
        else:
            continue

        for v in videos:
            all_content.append({
                "profile_id": profile["id"],
                "username": username,
                "platform": platform,
                "display_name": profile.get("display_name", username),
                "avatar_url": profile.get("avatar_url"),
                **v,
            })

    # Sort all content by engagement (global ranking)
    all_content.sort(key=lambda x: x.get("engagement", 0), reverse=True)

    # Assign ranks
    for i, item in enumerate(all_content):
        item["rank"] = i + 1

    # Store in DB
    await db.competitor_content.delete_many({"client_id": client_id})
    if all_content:
        for item in all_content:
            item["client_id"] = client_id
            item["refreshed_at"] = datetime.now(timezone.utc).isoformat()
        await db.competitor_content.insert_many(all_content)

    # Remove _id from response
    for item in all_content:
        item.pop("_id", None)

    return {
        "ranking": all_content,
        "total": len(all_content),
        "profiles_analyzed": len(profiles),
    }


@api_router.post("/competitors/ranking/{client_id}")
async def get_competitor_ranking(client_id: str):
    """Get the current ranking"""
    items = await db.competitor_content.find(
        {"client_id": client_id}, {"_id": 0}
    ).sort("rank", 1).to_list(500)

    return {
        "ranking": items,
        "total": len(items),
        "refreshed_at": items[0].get("refreshed_at") if items else None,
    }


@api_router.post("/competitors/top-content/{profile_id}")
async def get_profile_top_content(profile_id: str):
    """Get top 3 content for a specific profile"""
    items = await db.competitor_content.find(
        {"profile_id": profile_id}, {"_id": 0}
    ).sort("engagement", -1).to_list(3)
    return items


# ---- Competitor Notification Settings ----

@api_router.post("/competitors/settings/get/{client_id}")
async def get_competitor_settings(client_id: str):
    """Get notification settings for a workspace"""
    settings = await db.competitor_settings.find_one(
        {"client_id": client_id}, {"_id": 0}
    )
    if not settings:
        settings = {
            "client_id": client_id,
            "auto_update_enabled": False,
            "email_enabled": False,
            "email_time": "08:00",
            "inapp_enabled": True,
        }
    return settings


@api_router.post("/competitors/settings/save")
async def save_competitor_settings(request: Request):
    """Save notification settings"""
    body = await request.json()
    client_id = body.get("client_id")
    if not client_id:
        raise HTTPException(status_code=400, detail="client_id required")

    settings = {
        "client_id": client_id,
        "auto_update_enabled": body.get("auto_update_enabled", False),
        "email_enabled": body.get("email_enabled", False),
        "email_time": body.get("email_time", "08:00"),
        "inapp_enabled": body.get("inapp_enabled", True),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.competitor_settings.update_one(
        {"client_id": client_id}, {"$set": settings}, upsert=True
    )
    settings.pop("_id", None)
    return settings


# ---- In-App Notifications ----

@api_router.post("/notifications/list/{user_id}")
async def get_notifications(user_id: str):
    """Get notifications for a user"""
    items = await db.notifications.find(
        {"user_id": user_id}, {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    return items


@api_router.post("/notifications/unread/{user_id}")
async def get_unread_count(user_id: str):
    """Get unread notification count"""
    count = await db.notifications.count_documents(
        {"user_id": user_id, "read": False}
    )
    return {"count": count}


@api_router.post("/notifications/mark-read")
async def mark_notification_read(request: Request):
    """Mark notification(s) as read"""
    body = await request.json()
    notification_id = body.get("notification_id")
    user_id = body.get("user_id")
    mark_all = body.get("mark_all", False)

    if mark_all and user_id:
        await db.notifications.update_many(
            {"user_id": user_id, "read": False},
            {"$set": {"read": True}}
        )
    elif notification_id:
        await db.notifications.update_one(
            {"id": notification_id},
            {"$set": {"read": True}}
        )
    return {"status": "ok"}


async def create_notification(user_id: str, client_id: str, title: str, message: str, notif_type: str = "competitor_update", data: dict = None):
    """Helper to create an in-app notification"""
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "client_id": client_id,
        "type": notif_type,
        "title": title,
        "message": message,
        "data": data or {},
        "read": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.notifications.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.post("/competitors/auto-refresh/{client_id}")
async def auto_refresh_competitors(client_id: str, request: Request):
    """Auto-refresh competitor content and send notifications"""
    body = await request.json()
    user_id = body.get("user_id", "")

    # Check if auto-update is enabled
    settings = await db.competitor_settings.find_one(
        {"client_id": client_id}, {"_id": 0}
    )
    if not settings or not settings.get("auto_update_enabled"):
        return {"status": "auto_update_disabled"}

    # Run the refresh
    profiles = await db.competitor_profiles.find(
        {"client_id": client_id}, {"_id": 0}
    ).to_list(100)

    if not profiles:
        return {"status": "no_profiles"}

    all_content = []
    for profile in profiles:
        username = profile["username"]
        platform = profile["platform"]
        if platform == "tiktok":
            videos = await scrape_tiktok_videos_apify(username, max_posts=30)
        elif platform == "instagram":
            videos = await scrape_instagram_reels_apify(username, max_posts=30)
        else:
            continue
        for v in videos:
            all_content.append({
                "profile_id": profile["id"],
                "username": username,
                "platform": platform,
                "display_name": profile.get("display_name", username),
                "avatar_url": profile.get("avatar_url"),
                **v,
            })

    all_content.sort(key=lambda x: x.get("engagement", 0), reverse=True)
    for i, item in enumerate(all_content):
        item["rank"] = i + 1

    await db.competitor_content.delete_many({"client_id": client_id})
    if all_content:
        for item in all_content:
            item["client_id"] = client_id
            item["refreshed_at"] = datetime.now(timezone.utc).isoformat()
        await db.competitor_content.insert_many(all_content)

    for item in all_content:
        item.pop("_id", None)

    top3 = all_content[:3]
    top3_desc = "\n".join([f"#{i+1} @{c['username']} ({c['platform']}) - {format_count(c['engagement'])} engagement" for i, c in enumerate(top3)])

    # In-app notification
    if settings.get("inapp_enabled", True) and user_id:
        await create_notification(
            user_id=user_id,
            client_id=client_id,
            title="Aggiornamento Competitors",
            message=f"{len(all_content)} contenuti analizzati.\n\nTop 3:\n{top3_desc}",
            data={"top3": [{"username": c["username"], "platform": c["platform"], "engagement": c["engagement"], "url": c.get("url", "")} for c in top3]},
        )

    # Email notification
    if settings.get("email_enabled") and user_id:
        try:
            user = await db.users.find_one({"id": user_id}, {"_id": 0, "email": 1})
            if user and user.get("email"):
                from email_service import send_competitor_digest_email
                await send_competitor_digest_email(
                    to=user["email"],
                    top_items=top3,
                    total_analyzed=len(all_content),
                    app_url="https://socialbase.pro",
                )
                logger.info(f"Sent competitor digest email to {user['email']}")
        except Exception as e:
            logger.warning(f"Failed to send competitor email: {e}")

    return {
        "status": "refreshed",
        "total": len(all_content),
        "profiles_analyzed": len(profiles),
        "ranking": all_content,
    }


@api_router.post("/competitors/explain")
async def explain_competitor_content(req: CompetitorExplainRequest):
    """Use Gemini AI to explain why a piece of content performed well"""
    metrics_str = ", ".join([f"{k}: {format_count(v) if isinstance(v, int) else v}" for k, v in req.metrics.items() if v])

    prompt = f"""Analizza questo contenuto social classificato #{req.rank} nella classifica dei competitor.

Piattaforma: {req.platform}
Titolo/Descrizione: {req.content_title}
{f'Contesto: {req.content_description}' if req.content_description else ''}
Metriche: {metrics_str}
{f'Nicchia: {req.niche}' if req.niche else ''}

Rispondi in italiano con un'analisi strutturata:
1. **Perché ha funzionato** (2-3 punti chiave)
2. **Elementi vincenti** (hook, formato, tempismo, etc.)
3. **Come replicarlo** (suggerimenti pratici per creare contenuti simili)
4. **Punteggio strategico** (da 1 a 10, quanto è utile studiare questo contenuto)

Sii conciso ma incisivo. Rispondi come un esperto di social media marketing."""

    if EMERGENT_LLM_KEY:
        try:
            analysis = await ask_claude(prompt, session_id=f"explain-{req.rank}")
            if analysis and len(analysis) > 20:
                return {"analysis": analysis, "rank": req.rank}
        except Exception as e:
            logger.warning(f"Gemini explain failed: {e}")

    # Fallback analysis
    likes = req.metrics.get("likes", 0)
    comments = req.metrics.get("comments", 0)
    shares = req.metrics.get("shares", 0)
    plays = req.metrics.get("plays", 0)
    engagement = likes + comments + shares

    analysis = f"""## Analisi Contenuto #{req.rank}

### Perché ha funzionato
- **Alto engagement**: {format_count(engagement)} interazioni totali
- **{format_count(likes)} like**: Forte reazione emotiva positiva
{"- **" + format_count(plays) + " visualizzazioni**: Grande reach organico" if plays > 0 else ""}

### Elementi vincenti
- Formato ottimizzato per {req.platform}
{"- Rapporto commenti/like " + str(round(comments/max(likes,1)*100, 1)) + "% - stimola conversazione" if likes > 0 else ""}

### Come replicarlo
- Studia l'hook iniziale e il formato
- Replica la struttura narrativa mantenendo il tuo stile

### Punteggio strategico: {min(10, max(5, engagement // 1000 + 5))}/10"""

    return {"analysis": analysis, "rank": req.rank}



# ─── BRAND PROFILE ENDPOINTS ───

@api_router.get("/brand-profile/{client_id}")
async def get_brand_profile(client_id: str):
    """Get brand profile with all aggregated data"""
    profile = await db.brand_profiles.find_one({"client_id": client_id}, {"_id": 0})
    if not profile:
        profile = {"client_id": client_id}
    
    # Get client basic info
    client = await db.clients.find_one({"id": client_id}, {"_id": 0})
    
    # Get social accounts for this client
    accounts_cursor = db.social_accounts.find({"client_id": client_id}, {"_id": 0})
    accounts = await accounts_cursor.to_list(20)
    
    # Get dashboard stats: count posts, projects, competitors
    posts_count = await db.ped_slots.count_documents({"client_id": client_id})
    projects_count = await db.brand_projects.count_documents({"client_id": client_id}) if "brand_projects" in await db.list_collection_names() else 0
    competitors_count = await db.competitor_profiles.count_documents({"client_id": client_id})
    video_analyses = await db.video_analyses.count_documents({"client_id": client_id}) if "video_analyses" in await db.list_collection_names() else 0
    
    return {
        "profile": profile,
        "client": client,
        "social_accounts": accounts,
        "stats": {
            "posts_count": posts_count,
            "projects_count": projects_count,
            "competitors_count": competitors_count,
            "video_analyses": video_analyses,
        }
    }


@api_router.put("/brand-profile/{client_id}")
async def update_brand_profile(client_id: str, request: Request):
    """Update brand profile info"""
    body = json_mod.loads(await request.body())
    
    update_data = {
        "client_id": client_id,
        "brand_name": body.get("brand_name", ""),
        "brand_birth": body.get("brand_birth", ""),
        "brand_description": body.get("brand_description", ""),
        "brand_niche": body.get("brand_niche", ""),
        "target_audience": body.get("target_audience", ""),
        "tone_of_voice": body.get("tone_of_voice", ""),
        "goals": body.get("goals", ""),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    
    await db.brand_profiles.update_one(
        {"client_id": client_id},
        {"$set": update_data},
        upsert=True
    )
    
    return {"status": "ok"}


@api_router.post("/ai/ped-rewrite")
async def ai_ped_rewrite(request: Request):
    """AI rewrites video content strategy based on brand profile"""
    body = json_mod.loads(await request.body())
    video_data = body.get("video_data", {})
    brand_profile = body.get("brand_profile", {})
    client_id = body.get("client_id", "")
    
    # Build brand context
    brand_ctx = f"""PROFILO BRAND:
- Nome: {brand_profile.get('brand_name', 'N/A')}
- Nicchia: {brand_profile.get('brand_niche', 'N/A')}
- Descrizione: {brand_profile.get('brand_description', 'N/A')}
- Target: {brand_profile.get('target_audience', 'N/A')}
- Tono di voce: {brand_profile.get('tone_of_voice', 'N/A')}
- Obiettivi: {brand_profile.get('goals', 'N/A')}"""

    video_ctx = f"""VIDEO DI RIFERIMENTO:
- Descrizione: {video_data.get('description', 'N/A')}
- Hook: {video_data.get('hook', 'N/A')}
- Tagli: {json_mod.dumps(video_data.get('cuts', []), ensure_ascii=False)}
- CTA: {video_data.get('cta', 'N/A')}
- Hashtag: {video_data.get('hashtags', 'N/A')}
- Musica: {video_data.get('music', 'N/A')}"""

    system_msg = """Sei un esperto di social media marketing italiano.
Il tuo compito è RISCRIVERE una strategia video su misura per il brand, partendo da un video di riferimento.

REGOLE:
1. Mantieni la struttura del video originale (hook, tagli, CTA) ma adattala al brand
2. Il tono, il linguaggio e i riferimenti devono essere coerenti con il profilo brand
3. Suggerisci hashtag e musica rilevanti per la nicchia del brand
4. Rispondi in italiano con contenuto pratico e pronto all'uso
5. Struttura la risposta come: HOOK | TAGLIO 1 | TAGLIO 2 | ... | CTA | HASHTAG | MUSICA"""

    prompt = f"""{brand_ctx}

{video_ctx}

Riscrivi questo contenuto video adattandolo completamente al brand sopra descritto. Il risultato deve essere un contenuto originale, pronto da produrre, con la stessa struttura ma personalizzato per il brand."""

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"ped-rewrite-{uuid.uuid4().hex[:8]}",
            system_message=system_msg
        ).with_model("anthropic", "claude-sonnet-4-5").with_params(max_tokens=4000)

        response = await chat.send_message(UserMessage(text=prompt))

        async def stream():
            chunk_size = 30
            for i in range(0, len(response), chunk_size):
                yield response[i:i+chunk_size]

        return StreamingResponse(stream(), media_type="text/plain")
    except Exception as e:
        logger.error(f"PED rewrite error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.post("/ai/brand-recommendations")
async def ai_brand_recommendations(request: Request):
    """AI generates strategic recommendations based on brand profile and data"""
    body = json_mod.loads(await request.body())
    brand_profile = body.get("brand_profile", {})
    stats = body.get("stats", {})
    social_data = body.get("social_data", {})

    context = f"""PROFILO BRAND:
- Nome: {brand_profile.get('brand_name', 'N/A')}
- Nicchia: {brand_profile.get('brand_niche', 'N/A')}
- Descrizione: {brand_profile.get('brand_description', 'N/A')}
- Target: {brand_profile.get('target_audience', 'N/A')}
- Tono di voce: {brand_profile.get('tone_of_voice', 'N/A')}
- Obiettivi: {brand_profile.get('goals', 'N/A')}

STATISTICHE PIATTAFORMA:
- Post creati: {stats.get('posts_count', 0)}
- Progetti builder: {stats.get('projects_count', 0)}
- Competitor monitorati: {stats.get('competitors_count', 0)}
- Video analizzati: {stats.get('video_analyses', 0)}

DATI SOCIAL:
{json_mod.dumps(social_data, ensure_ascii=False, default=str)[:2000]}"""

    system_msg = """Sei un consulente di social media marketing di altissimo livello.
Genera raccomandazioni strategiche SPECIFICHE e ACTIONABLE per il brand.

Rispondi ESCLUSIVAMENTE con JSON valido:
{
  "score": 75,
  "recommendations": [
    {
      "title": "Titolo raccomandazione",
      "description": "Spiegazione dettagliata",
      "priority": "alta/media/bassa",
      "category": "contenuti/engagement/crescita/strategia"
    }
  ]
}

REGOLE:
- Lo score (0-100) rappresenta la salute complessiva del profilo brand
- Genera 4-6 raccomandazioni basate sui dati REALI
- Sii specifico: numeri, frequenze, azioni concrete
- Categorie: contenuti, engagement, crescita, strategia"""

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"brand-rec-{uuid.uuid4().hex[:8]}",
            system_message=system_msg
        ).with_model("anthropic", "claude-sonnet-4-5").with_params(max_tokens=3000)

        response = await chat.send_message(UserMessage(text=context))
        
        # Try to parse JSON
        try:
            import re as re_mod
            json_match = re_mod.search(r'\{[\s\S]*\}', response)
            if json_match:
                result = json_mod.loads(json_match.group())
                return result
        except Exception:
            pass
        
        return {"score": 50, "recommendations": [{"title": "Completa il profilo", "description": response[:500], "priority": "alta", "category": "strategia"}]}
    except Exception as e:
        logger.error(f"Brand recommendations error: {e}")
        raise HTTPException(status_code=500, detail=str(e))



# ─── CLAUDE AI ENDPOINTS ───

@api_router.post("/ai/builder-chat")
async def ai_builder_chat(request: Request):
    """Claude-powered Builder chat for content creation - fast streaming"""
    body = json_mod.loads(await request.body())
    message = body.get("message", "")
    history = body.get("history", [])
    payload = body.get("payload", "")

    # Convert payload to readable context if it's a dict/list
    if isinstance(payload, (dict, list)):
        payload_text = json_mod.dumps(payload, ensure_ascii=False, indent=1)
    else:
        payload_text = str(payload) if payload else "Canvas vuoto"

    system_msg = """Sei un esperto di social media marketing italiano di altissimo livello.
Il tuo compito è ANALIZZARE ESCLUSIVAMENTE il contenuto reale presente nel canvas del Builder.

REGOLE CRITICHE:
1. Analizza SOLO gli elementi effettivamente presenti nel canvas (nodi, testi, link, profili, connessioni)
2. NON inventare dati, strategie generiche o contenuti che non siano basati su ciò che vedi nel canvas
3. Per ogni nodo di testo: leggi il contenuto e commenta/migliora basandoti su quello
4. Per ogni nodo link: analizza il link e il suo contesto
5. Per ogni nodo profilo: analizza i dati reali del profilo (follower, engagement, ecc.)
6. Per le connessioni tra nodi: spiega il significato della relazione e come ottimizzarla
7. Se il canvas è vuoto o ha pochi elementi, dillo chiaramente senza inventare
8. Rispondi in italiano, sii SPECIFICO e basato sui dati reali del canvas
9. Non generare automaticamente strategie, piani editoriali o suggerimenti non richiesti
10. Rispondi alla domanda dell'utente usando il contesto del canvas come riferimento"""

    # Build conversation history
    history_text = ""
    for msg in history[-6:]:
        role = "Utente" if msg.get("role") == "user" else "Assistente"
        content = msg.get("content", "")[:500]  # Limit history length for speed
        history_text += f"\n{role}: {content}"

    full_prompt = f"""=== CONTENUTO DEL CANVAS (Analizza tutto attentamente) ===
{payload_text}

=== CONVERSAZIONE PRECEDENTE ==={history_text}

=== RICHIESTA UTENTE ===
{message}"""

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"builder-{uuid.uuid4().hex[:8]}",
            system_message=system_msg
        ).with_model("anthropic", "claude-sonnet-4-5").with_params(max_tokens=8000)

        response = await chat.send_message(UserMessage(text=full_prompt))

        async def stream():
            chunk_size = 30
            for i in range(0, len(response), chunk_size):
                yield response[i:i+chunk_size]

        return StreamingResponse(stream(), media_type="text/plain")
    except Exception as e:
        logger.error(f"Builder Claude error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.post("/ai/ped-inspiration")
async def ai_ped_inspiration(request: Request):
    """Claude-powered PED inspiration generation"""
    body = json_mod.loads(await request.body())
    posts = body.get("posts", [])
    dashboard = body.get("dashboardSnapshot", {})
    niche = body.get("niche", "")
    account_name = body.get("accountName", "")

    recent_posts = ""
    for p in posts[:10]:
        recent_posts += f"- {p.get('caption', '')[:100]} (likes: {p.get('likes', 0)}, comments: {p.get('comments', 0)})\n"

    prompt = f"""Analizza il profilo social di "{account_name}" nel settore "{niche}" e genera ispirazione per il piano editoriale.

Post recenti:
{recent_posts}

Rispondi ESCLUSIVAMENTE con JSON valido con questa struttura:
{{
  "postIdeas": [
    {{
      "number": 1,
      "title": "Titolo idea",
      "hook": "Hook accattivante per catturare attenzione nei primi 3 secondi",
      "description": "Descrizione dettagliata del contenuto",
      "format": "reel/carousel/post/story",
      "hashtags": ["hashtag1", "hashtag2", "hashtag3"],
      "best_time": "Orario migliore di pubblicazione",
      "expected_engagement": "alto/medio/basso"
    }}
  ],
  "popularAudios": [
    {{
      "title": "Nome audio trending",
      "artist": "Artista",
      "genre": "Genere",
      "why": "Perché è adatto al brand",
      "color": "#hex"
    }}
  ],
  "suggestedAccounts": [
    {{
      "username": "nome_account",
      "display_name": "Nome Display",
      "niche": "nicchia",
      "why_follow": "Perché seguirlo per ispirazione",
      "platform": "instagram"
    }}
  ]
}}

Genera 5 idee di post creative e originali, 5 audio trending, e 4 account da seguire per ispirazione."""

    result = await ask_claude_json(prompt, session_id="ped-inspiration")
    return {"data": result}


@api_router.post("/ai/ped-suggest")
async def ai_ped_suggest(request: Request):
    """Claude-powered PED caption suggestion"""
    body = json_mod.loads(await request.body())
    caption = body.get("existingCaption", "")
    niche = body.get("niche", "")
    content_type = body.get("contentType", "post")

    prompt = f"""Migliora questa caption per un {content_type} nel settore "{niche}":

Caption attuale: "{caption}"

Rispondi con una caption migliorata che sia:
1. Più coinvolgente con un hook forte all'inizio
2. Con CTA chiara alla fine
3. Con emoji appropriate (non troppe)
4. Con 5-10 hashtag mirati
5. Lunghezza ottimale per Instagram

Rispondi SOLO con la caption migliorata, senza spiegazioni."""

    result = await ask_claude(prompt, session_id="ped-suggest")
    return {"suggestion": result}


@api_router.post("/ai/dashboard-summary")
async def ai_dashboard_summary(request: Request):
    """Claude-powered strategic dashboard summary"""
    body = json_mod.loads(await request.body())
    metrics = body.get("metrics", {})
    insights = body.get("insights", [])
    account_name = body.get("accountName", "")

    insights_text = "\n".join([f"- [{i.get('type')}] {i.get('title')}: {i.get('description')}" for i in insights[:8]])

    prompt = f"""Sei un consulente di social media strategy di alto livello. Analizza questi dati per l'account "{account_name}" e fornisci un riepilogo strategico conciso e azionabile:

Metriche:
- Follower: {metrics.get('followers', 'N/A')}
- Engagement Rate: {metrics.get('engagementRate', 'N/A')}
- Post nel periodo: {metrics.get('totalPosts', 'N/A')}
- Reach medio: {metrics.get('avgReach', 'N/A')}

Insight attuali:
{insights_text}

Fornisci un riepilogo strategico in 3-5 punti chiave con azioni concrete da implementare questa settimana. Sii specifico con numeri e percentuali. Non ripetere le stesse cose degli insight, aggiungi VALORE con analisi più profonde."""

    result = await ask_claude(prompt, session_id="dashboard-summary")
    return {"summary": result}


# ─── TIKTOK OAUTH CALLBACK ───

@api_router.get("/tiktok-oauth-callback")
async def tiktok_oauth_callback(request: Request, code: str = "", state: str = "", error: str = ""):
    """Handle TikTok OAuth callback: exchange code for token, save social account.
    Returns JSON with redirect URL (for frontend-forwarded calls)."""
    import base64

    # Decode state to get redirect info
    try:
        state_data = json_mod.loads(base64.b64decode(state))
    except:
        state_data = {}

    redirect_url = state_data.get("redirectUrl", "/accounts")
    client_id = state_data.get("clientId", "")
    workspace_id = state_data.get("workspaceId", "")
    user_id = state_data.get("userId", "")

    if error or not code:
        return {"success": False, "redirect": f"{redirect_url}?error=oauth_denied", "error": "oauth_denied"}

    # Exchange code for access token
    tiktok_client_key = os.environ.get("TIKTOK_CLIENT_KEY", "")
    tiktok_client_secret = os.environ.get("TIKTOK_CLIENT_SECRET", "")

    if not tiktok_client_key or not tiktok_client_secret:
        return {"success": False, "redirect": f"{redirect_url}?error=missing_config", "error": "missing_config"}

    # Use TIKTOK_REDIRECT_URI env var — MUST match what's registered in TikTok Developer Portal
    callback_uri = os.environ.get("TIKTOK_REDIRECT_URI") or f"{os.environ.get('BACKEND_PUBLIC_URL', '')}/api/tiktok-oauth-callback"

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            token_resp = await client.post(
                "https://open.tiktokapis.com/v2/oauth/token/",
                data={
                    "client_key": tiktok_client_key,
                    "client_secret": tiktok_client_secret,
                    "code": code,
                    "grant_type": "authorization_code",
                    "redirect_uri": callback_uri,
                },
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            token_data = token_resp.json()

        access_token = token_data.get("access_token", "")
        open_id = token_data.get("open_id", "")
        expires_in = token_data.get("expires_in", 86400)
        refresh_token = token_data.get("refresh_token", "")

        if not access_token:
            logger.error(f"TikTok token exchange failed: {token_data}")
            return {"success": False, "redirect": f"{redirect_url}?error=oauth_failed", "error": "token_exchange_failed"}

        # Fetch user info
        async with httpx.AsyncClient(timeout=15) as client:
            user_resp = await client.get(
                "https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name,username",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            user_data = user_resp.json().get("data", {}).get("user", {})

        username = user_data.get("username", "") or user_data.get("display_name", open_id)
        display_name = user_data.get("display_name", username)
        avatar_url = user_data.get("avatar_url", "")

        # Save to DB
        expires_at = datetime.now(timezone.utc).isoformat()
        if expires_in:
            from datetime import timedelta
            expires_at = (datetime.now(timezone.utc) + timedelta(seconds=expires_in)).isoformat()

        account_doc = {
            "id": str(uuid.uuid4()),
            "client_id": client_id,
            "workspace_id": workspace_id,
            "user_id": user_id,
            "provider": "tiktok",
            "platform": "tiktok",
            "username": username,
            "display_name": display_name,
            "avatar_url": avatar_url,
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_expires_at": expires_at,
            "open_id": open_id,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }

        db = app.state.db
        # Upsert: remove existing for same client+platform, then insert
        await db.social_accounts.delete_many({"client_id": client_id, "platform": "tiktok"})
        await db.social_accounts.insert_one(account_doc)

        logger.info(f"TikTok account connected: @{username} for client {client_id}")
        return {"success": True, "redirect": f"{redirect_url}?connected={username}", "username": username}

    except Exception as e:
        logger.error(f"TikTok OAuth error: {e}")
        return {"success": False, "redirect": f"{redirect_url}?error=oauth_failed", "error": str(e)}


# ─── TIKTOK API: TOKEN REFRESH + DATA + VIDEO POSTING ───

async def refresh_tiktok_token(account_doc: dict) -> dict | None:
    """Refresh a TikTok access token using the stored refresh_token.
    Returns updated account fields or None on failure."""
    refresh_tok = account_doc.get("refresh_token", "")
    if not refresh_tok:
        return None

    tiktok_client_key = os.environ.get("TIKTOK_CLIENT_KEY", "")
    tiktok_client_secret = os.environ.get("TIKTOK_CLIENT_SECRET", "")
    if not tiktok_client_key or not tiktok_client_secret:
        return None

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(
                "https://open.tiktokapis.com/v2/oauth/token/",
                data={
                    "client_key": tiktok_client_key,
                    "client_secret": tiktok_client_secret,
                    "grant_type": "refresh_token",
                    "refresh_token": refresh_tok,
                },
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            data = resp.json()

        new_access = data.get("access_token", "")
        new_refresh = data.get("refresh_token", "") or refresh_tok
        expires_in = data.get("expires_in", 86400)

        if not new_access:
            logger.error(f"TikTok token refresh failed: {data}")
            return None

        from datetime import timedelta
        new_expires = (datetime.now(timezone.utc) + timedelta(seconds=expires_in)).isoformat()

        update_fields = {
            "access_token": new_access,
            "refresh_token": new_refresh,
            "token_expires_at": new_expires,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        await db.social_accounts.update_one(
            {"id": account_doc["id"]},
            {"$set": update_fields}
        )
        logger.info(f"TikTok token refreshed for @{account_doc.get('username', '?')}")
        return {**account_doc, **update_fields}
    except Exception as e:
        logger.error(f"TikTok token refresh error: {e}")
        return None


async def get_valid_tiktok_account(account_id: str) -> dict:
    """Get a TikTok social_account with a valid (refreshed if needed) access_token."""
    account = await db.social_accounts.find_one({"id": account_id, "platform": "tiktok"}, {"_id": 0})
    if not account:
        raise HTTPException(status_code=404, detail="Account TikTok non trovato")

    # Check if token is expired or expiring soon (within 1 hour)
    expires_at = account.get("token_expires_at", "")
    if expires_at:
        try:
            exp_dt = datetime.fromisoformat(expires_at.replace("Z", "+00:00"))
            from datetime import timedelta
            if exp_dt < datetime.now(timezone.utc) + timedelta(hours=1):
                refreshed = await refresh_tiktok_token(account)
                if refreshed:
                    account = refreshed
                else:
                    raise HTTPException(status_code=401, detail="Token TikTok scaduto. Ricollega l'account.")
        except (ValueError, TypeError):
            pass

    if not account.get("access_token"):
        raise HTTPException(status_code=401, detail="Token TikTok non disponibile. Ricollega l'account.")

    return account


@api_router.get("/tiktok/user-info")
async def tiktok_user_info(account_id: str):
    """Fetch TikTok user profile stats using the stored access token."""
    account = await get_valid_tiktok_account(account_id)
    access_token = account["access_token"]

    fields = "open_id,union_id,avatar_url,display_name,bio_description,profile_deep_link,is_verified,follower_count,following_count,likes_count,video_count"
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.get(
                f"https://open.tiktokapis.com/v2/user/info/?fields={fields}",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            data = resp.json()

        user_data = data.get("data", {}).get("user", {})
        error_info = data.get("error", {})
        if error_info.get("code") and error_info["code"] != "ok":
            logger.warning(f"TikTok user info error: {error_info}")
            return {"success": False, "error": error_info.get("message", "API error"), "user": {}}

        return {
            "success": True,
            "user": {
                "display_name": user_data.get("display_name", account.get("display_name", "")),
                "username": account.get("username", ""),
                "avatar_url": user_data.get("avatar_url", account.get("avatar_url", "")),
                "bio": user_data.get("bio_description", ""),
                "is_verified": user_data.get("is_verified", False),
                "follower_count": user_data.get("follower_count", 0),
                "following_count": user_data.get("following_count", 0),
                "likes_count": user_data.get("likes_count", 0),
                "video_count": user_data.get("video_count", 0),
                "profile_deep_link": user_data.get("profile_deep_link", ""),
            },
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"TikTok user info fetch error: {e}")
        return {"success": False, "error": str(e), "user": {}}


@api_router.post("/tiktok/videos")
async def tiktok_video_list(request: Request):
    """Fetch user's recent TikTok videos."""
    body = await request.json()
    account_id = body.get("account_id", "")
    cursor = body.get("cursor", None)
    max_count = min(body.get("max_count", 20), 20)

    account = await get_valid_tiktok_account(account_id)
    access_token = account["access_token"]

    fields = "id,title,video_description,duration,cover_image_url,share_url,view_count,like_count,comment_count,share_count,create_time"
    payload: dict = {"max_count": max_count}
    if cursor:
        payload["cursor"] = cursor

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(
                f"https://open.tiktokapis.com/v2/video/list/?fields={fields}",
                json=payload,
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Content-Type": "application/json",
                },
            )
            data = resp.json()

        error_info = data.get("error", {})
        if error_info.get("code") and error_info["code"] != "ok":
            logger.warning(f"TikTok video list error: {error_info}")
            return {"success": False, "error": error_info.get("message", "API error"), "videos": []}

        video_data = data.get("data", {})
        videos = video_data.get("videos", [])
        has_more = video_data.get("has_more", False)
        next_cursor = video_data.get("cursor", None)

        return {
            "success": True,
            "videos": videos,
            "has_more": has_more,
            "cursor": next_cursor,
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"TikTok video list error: {e}")
        return {"success": False, "error": str(e), "videos": []}


class TikTokPostRequest(BaseModel):
    account_id: str
    title: str = ""
    privacy_level: str = "SELF_ONLY"
    disable_comment: bool = False
    disable_duet: bool = False
    disable_stitch: bool = False


@api_router.post("/tiktok/post-video")
async def tiktok_post_video(request: Request):
    """Upload and publish a video to TikTok using FILE_UPLOAD source.
    Expects multipart form: video file + JSON fields."""
    import tempfile

    form = await request.form()
    video_file = form.get("video")
    account_id = form.get("account_id", "")
    title = form.get("title", "")
    privacy_level = form.get("privacy_level", "SELF_ONLY")

    if not video_file or not hasattr(video_file, "read"):
        raise HTTPException(status_code=400, detail="File video mancante")
    if not account_id:
        raise HTTPException(status_code=400, detail="account_id mancante")

    account = await get_valid_tiktok_account(str(account_id))
    access_token = account["access_token"]

    # Save video to temp file
    video_bytes = await video_file.read()
    video_size = len(video_bytes)
    chunk_size = min(video_size, 10 * 1024 * 1024)  # 10MB chunks max
    total_chunks = (video_size + chunk_size - 1) // chunk_size

    try:
        # Step 1: Init upload
        init_payload = {
            "post_info": {
                "title": str(title)[:2200],
                "privacy_level": privacy_level,
                "disable_comment": False,
                "disable_duet": False,
                "disable_stitch": False,
            },
            "source_info": {
                "source": "FILE_UPLOAD",
                "video_size": video_size,
                "chunk_size": chunk_size,
                "total_chunk_count": total_chunks,
            },
        }

        async with httpx.AsyncClient(timeout=30) as client:
            init_resp = await client.post(
                "https://open.tiktokapis.com/v2/post/publish/video/init/",
                json=init_payload,
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Content-Type": "application/json; charset=UTF-8",
                },
            )
            init_data = init_resp.json()

        error_info = init_data.get("error", {})
        if error_info.get("code") and error_info["code"] != "ok":
            logger.error(f"TikTok post init error: {init_data}")
            return {"success": False, "error": error_info.get("message", "Errore inizializzazione upload"), "publish_id": None}

        publish_id = init_data.get("data", {}).get("publish_id", "")
        upload_url = init_data.get("data", {}).get("upload_url", "")

        if not upload_url:
            return {"success": False, "error": "URL di upload non ricevuto da TikTok", "publish_id": None}

        # Step 2: Upload video chunks
        async with httpx.AsyncClient(timeout=120) as client:
            for i in range(total_chunks):
                start = i * chunk_size
                end = min(start + chunk_size, video_size)
                chunk = video_bytes[start:end]

                headers = {
                    "Content-Range": f"bytes {start}-{end - 1}/{video_size}",
                    "Content-Type": "video/mp4",
                }
                upload_resp = await client.put(upload_url, content=chunk, headers=headers)
                if upload_resp.status_code not in (200, 201, 206):
                    logger.error(f"TikTok chunk upload failed: {upload_resp.status_code} {upload_resp.text}")
                    return {"success": False, "error": f"Upload chunk {i+1}/{total_chunks} fallito", "publish_id": publish_id}

        logger.info(f"TikTok video uploaded for @{account.get('username', '?')}, publish_id={publish_id}")
        return {
            "success": True,
            "publish_id": publish_id,
            "message": "Video caricato su TikTok! La pubblicazione è in elaborazione.",
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"TikTok post video error: {e}")
        return {"success": False, "error": str(e), "publish_id": None}


@api_router.get("/tiktok/publish-status")
async def tiktok_publish_status(account_id: str, publish_id: str):
    """Check the publishing status of a TikTok video."""
    account = await get_valid_tiktok_account(account_id)
    access_token = account["access_token"]

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(
                "https://open.tiktokapis.com/v2/post/publish/status/fetch/",
                json={"publish_id": publish_id},
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Content-Type": "application/json",
                },
            )
            data = resp.json()

        status = data.get("data", {}).get("status", "UNKNOWN")
        return {"success": True, "status": status, "raw": data.get("data", {})}
    except Exception as e:
        logger.error(f"TikTok publish status error: {e}")
        return {"success": False, "status": "ERROR", "error": str(e)}


@api_router.post("/tiktok/refresh-token")
async def tiktok_refresh_token_endpoint(request: Request):
    """Manually refresh a TikTok account token."""
    body = await request.json()
    account_id = body.get("account_id", "")
    account = await db.social_accounts.find_one({"id": account_id, "platform": "tiktok"}, {"_id": 0})
    if not account:
        raise HTTPException(status_code=404, detail="Account TikTok non trovato")

    refreshed = await refresh_tiktok_token(account)
    if refreshed:
        return {"success": True, "message": "Token aggiornato con successo"}
    else:
        return {"success": False, "error": "Impossibile aggiornare il token. Ricollega l'account."}


# ─── STRIPE PAYMENT ENDPOINTS ───

class StripeCheckoutRequest(BaseModel):
    pack_id: Optional[str] = None
    tier_key: Optional[str] = None
    origin_url: str

class StripeStatusRequest(BaseModel):
    session_id: str

@api_router.post("/stripe/create-checkout-session")
async def stripe_create_checkout(req: StripeCheckoutRequest, http_request: Request):
    """Create a Stripe Checkout session for subscription or credit pack"""
    if not STRIPE_API_KEY:
        raise HTTPException(status_code=500, detail="Stripe non configurato")

    # Determine what to charge
    if req.tier_key and req.tier_key in SUBSCRIPTION_TIERS:
        tier = SUBSCRIPTION_TIERS[req.tier_key]
        amount = tier["price"]
        metadata = {"type": "subscription", "tier_key": req.tier_key, "credits": str(tier["credits"])}
        product_label = f"Abbonamento {tier['label']}"
    elif req.pack_id and req.pack_id in CREDIT_PACK_PRICES:
        pack = CREDIT_PACK_PRICES[req.pack_id]
        amount = pack["price"]
        metadata = {"type": "credit_pack", "pack_id": req.pack_id, "credits": str(pack["credits"])}
        product_label = pack["label"]
    else:
        raise HTTPException(status_code=400, detail="Pacchetto non valido")

    origin = req.origin_url.rstrip("/")
    success_url = f"{origin}/credits?success=true&session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/credits?canceled=true"

    try:
        host_url = str(http_request.base_url).rstrip("/")
        webhook_url = f"{host_url}/api/webhook/stripe"
        stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)

        checkout_req = CheckoutSessionRequest(
            amount=float(amount),
            currency="eur",
            success_url=success_url,
            cancel_url=cancel_url,
            metadata=metadata
        )
        session: CheckoutSessionResponse = await stripe_checkout.create_checkout_session(checkout_req)

        # Save pending transaction
        tx_doc = {
            "id": str(uuid.uuid4()),
            "session_id": session.session_id,
            "amount": amount,
            "currency": "eur",
            "metadata": metadata,
            "payment_status": "pending",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        await db.payment_transactions.insert_one(tx_doc)

        return {"url": session.url, "session_id": session.session_id}
    except Exception as e:
        logger.error(f"Stripe checkout error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.post("/stripe/purchase-credits")
async def stripe_purchase_credits(req: StripeCheckoutRequest, http_request: Request):
    """Shortcut for credit pack purchase"""
    if not req.pack_id or req.pack_id not in CREDIT_PACK_PRICES:
        raise HTTPException(status_code=400, detail="Pacchetto crediti non valido")
    req.tier_key = None
    return await stripe_create_checkout(req, http_request)


@api_router.post("/stripe/checkout-status")
async def stripe_checkout_status(req: StripeStatusRequest):
    """Check payment status and fulfill if completed"""
    if not STRIPE_API_KEY:
        raise HTTPException(status_code=500, detail="Stripe non configurato")

    try:
        stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url="")
        status: CheckoutStatusResponse = await stripe_checkout.get_checkout_status(req.session_id)

        # Update transaction in DB
        tx = await db.payment_transactions.find_one({"session_id": req.session_id}, {"_id": 0})

        if tx and tx.get("payment_status") != "paid" and status.payment_status == "paid":
            # Mark as paid (prevent double-fulfillment)
            await db.payment_transactions.update_one(
                {"session_id": req.session_id},
                {"$set": {"payment_status": "paid", "status": status.status, "paid_at": datetime.now(timezone.utc).isoformat()}}
            )
            logger.info(f"Payment fulfilled for session {req.session_id}: {tx.get('metadata', {})}")

        return {
            "status": status.status,
            "payment_status": status.payment_status,
            "amount_total": status.amount_total,
            "currency": status.currency,
            "metadata": status.metadata,
        }
    except Exception as e:
        logger.error(f"Stripe status check error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    """Handle Stripe webhook events"""
    try:
        body = await request.body()
        sig = request.headers.get("Stripe-Signature", "")

        stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url="")
        webhook_response = await stripe_checkout.handle_webhook(body, sig)

        if webhook_response.payment_status == "paid":
            session_id = webhook_response.session_id
            tx = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
            if tx and tx.get("payment_status") != "paid":
                await db.payment_transactions.update_one(
                    {"session_id": session_id},
                    {"$set": {"payment_status": "paid", "status": "complete", "paid_at": datetime.now(timezone.utc).isoformat()}}
                )
                logger.info(f"Webhook: Payment fulfilled for session {session_id}")

        return {"status": "ok"}
    except Exception as e:
        logger.error(f"Stripe webhook error: {e}")
        return {"status": "error", "detail": str(e)}


@api_router.get("/stripe/packages")
async def get_stripe_packages():
    """Return available credit packs and subscription tiers with prices"""
    return {
        "credit_packs": CREDIT_PACK_PRICES,
        "subscription_tiers": SUBSCRIPTION_TIERS,
    }


# ─── LOCAL REPLACEMENTS FOR DEAD SUPABASE EDGE FUNCTIONS ───

@api_router.post("/supabase-fn/{function_name}")
async def proxy_supabase_function(function_name: str, request: Request):
    """
    Local replacement for Supabase Edge Functions (Supabase is dead).
    Returns appropriate fallback/empty data for each function.
    """
    body_bytes = await request.body()
    try:
        body = json_mod.loads(body_bytes) if body_bytes else {}
    except:
        body = {}

    # Each function gets a local fallback
    if function_name == "social-analytics":
        return {"data": {"followers": 0, "engagement": 0, "posts": 0, "summary": "Nessun account social connesso."}}

    elif function_name == "extract-logo-colors":
        # Return default color palette
        return {"colors": ["#FFDA33", "#1a1a1a", "#FFFFFF", "#333333", "#666666"]}

    elif function_name == "generate-logo":
        return {"error": "La generazione del logo richiede un account social connesso. Usa il caricamento manuale."}

    elif function_name == "tiktok-client-key":
        return {"client_key": os.environ.get("TIKTOK_CLIENT_KEY", "")}

    elif function_name == "google-drive-config":
        return {"client_id": os.environ.get("GOOGLE_DRIVE_CLIENT_ID", ""), "api_key": os.environ.get("GOOGLE_DRIVE_API_KEY", "")}

    elif function_name == "refresh-social-token":
        return {"error": "Token refresh non disponibile. Ricollega il tuo account social."}

    elif function_name == "check-subscription":
        return {"active": True, "plan": "business"}

    elif function_name == "link-preview":
        url = body.get("url", "")
        if not url:
            return {"title": "", "description": "", "image": "", "siteName": "", "favicon": ""}

        # For social video URLs, try yt-dlp first for richer metadata
        is_video_url = any(d in url.lower() for d in ["tiktok.com", "youtube.com", "youtu.be", "instagram.com/reel", "instagram.com/p/"])
        if is_video_url:
            try:
                import yt_dlp
                loop = asyncio.get_event_loop()
                def get_info():
                    ydl_opts = {"quiet": True, "no_warnings": True, "skip_download": True, "socket_timeout": 10}
                    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                        return ydl.extract_info(url, download=False)
                info = await loop.run_in_executor(None, get_info)
                if info:
                    uploader = info.get("uploader", "") or info.get("channel", "") or ""
                    views = info.get("view_count", 0) or 0
                    likes = info.get("like_count", 0) or 0
                    fmt_n = lambda n: f"{n/1_000_000:.1f}M" if n >= 1_000_000 else f"{n/1_000:.1f}K" if n >= 1_000 else str(n) if n else ""
                    title = info.get("title", "") or info.get("description", "")[:80] or url
                    desc_parts = []
                    if uploader: desc_parts.append(f"@{uploader}")
                    if views: desc_parts.append(f"{fmt_n(views)} views")
                    if likes: desc_parts.append(f"{fmt_n(likes)} likes")
                    return {
                        "title": title[:120],
                        "description": " | ".join(desc_parts),
                        "image": info.get("thumbnail", "") or "",
                        "siteName": info.get("extractor_key", ""),
                        "favicon": "",
                        "uploader": uploader,
                        "views": views,
                        "likes": likes,
                        "duration": info.get("duration", 0) or 0,
                    }
            except Exception as e:
                logger.info(f"yt-dlp info failed for {url}: {e}")

        # Fallback: regular OG tag extraction
        try:
            import httpx
            from html.parser import HTMLParser

            class OGParser(HTMLParser):
                def __init__(self):
                    super().__init__()
                    self.og = {}
                    self.title_tag = ""
                    self._in_title = False
                def handle_starttag(self, tag, attrs):
                    a = dict(attrs)
                    if tag == "meta":
                        prop = a.get("property", "") or a.get("name", "")
                        content = a.get("content", "")
                        if prop.startswith("og:") and content:
                            self.og[prop[3:]] = content
                        elif prop == "description" and content:
                            self.og.setdefault("description", content)
                    elif tag == "title":
                        self._in_title = True
                    elif tag == "link" and a.get("rel") in ("icon", "shortcut icon"):
                        self.og.setdefault("favicon", a.get("href", ""))
                def handle_data(self, data):
                    if self._in_title:
                        self.title_tag += data
                def handle_endtag(self, tag):
                    if tag == "title":
                        self._in_title = False

            async with httpx.AsyncClient(timeout=8, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0 (compatible; SocialBase/1.0)"}) as client:
                resp = await client.get(url)
                html_text = resp.text[:30000]

            parser = OGParser()
            parser.feed(html_text)
            og = parser.og

            # Resolve relative favicon
            favicon = og.get("favicon", "")
            if favicon and not favicon.startswith("http"):
                from urllib.parse import urljoin
                favicon = urljoin(url, favicon)
            if not favicon:
                from urllib.parse import urlparse
                base = f"{urlparse(url).scheme}://{urlparse(url).netloc}"
                favicon = f"{base}/favicon.ico"

            return {
                "title": og.get("title", parser.title_tag.strip() or url),
                "description": og.get("description", "")[:200],
                "image": og.get("image", ""),
                "siteName": og.get("site_name", ""),
                "favicon": favicon,
            }
        except Exception as e:
            logger.warning(f"Link preview failed for {url}: {e}")
            return {"title": url, "description": "", "image": "", "siteName": "", "favicon": ""}

    else:
        return {"data": None, "message": f"Funzione {function_name} non disponibile"}


@api_router.api_route("/supabase-fn-stream/{function_name}", methods=["POST"])
async def proxy_supabase_function_stream(function_name: str, request: Request):
    """Streaming fallback for dead Supabase Edge Functions."""
    return Response(content="Funzione non disponibile", status_code=200, media_type="text/plain")


# Include the router in the main app
app.include_router(api_router)
app.include_router(auth_db_router, prefix="/api")

# ─── TIKTOK SANDBOX CALLBACK (root level for http://localhost:8001/callback) ───
@app.get("/callback")
async def tiktok_sandbox_callback(request: Request, code: str = "", state: str = "", error: str = ""):
    """TikTok OAuth callback - works with any domain (ngrok, preview, production)."""
    from fastapi.responses import RedirectResponse
    import base64
    try:
        state_data = json_mod.loads(base64.b64decode(state))
    except:
        state_data = {}
    redirect_url = state_data.get("redirectUrl", "/accounts")
    client_id = state_data.get("clientId", "")
    workspace_id = state_data.get("workspaceId", "")
    user_id = state_data.get("userId", "")
    if error or not code:
        return RedirectResponse(url=f"{redirect_url}?error=oauth_denied")
    tiktok_client_key = os.environ.get("TIKTOK_CLIENT_KEY", "")
    tiktok_client_secret = os.environ.get("TIKTOK_CLIENT_SECRET", "")
    if not tiktok_client_key or not tiktok_client_secret:
        return RedirectResponse(url=f"{redirect_url}?error=missing_config")
    # Build redirect_uri dynamically from the incoming request
    callback_uri = os.environ.get("TIKTOK_REDIRECT_URI", str(request.url_for("tiktok_sandbox_callback")))
    try:
        async with httpx.AsyncClient(timeout=30) as hc:
            token_resp = await hc.post(
                "https://open.tiktokapis.com/v2/oauth/token/",
                data={
                    "client_key": tiktok_client_key,
                    "client_secret": tiktok_client_secret,
                    "code": code,
                    "grant_type": "authorization_code",
                    "redirect_uri": callback_uri,
                },
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            token_data = token_resp.json()
        access_token = token_data.get("access_token", "")
        open_id = token_data.get("open_id", "")
        refresh_token = token_data.get("refresh_token", "")
        expires_in = token_data.get("expires_in", 86400)
        if not access_token:
            logger.error(f"TikTok sandbox token exchange failed: {token_data}")
            return RedirectResponse(url=f"{redirect_url}?error=oauth_failed")
        async with httpx.AsyncClient(timeout=15) as hc:
            user_resp = await hc.get(
                "https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name,username",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            user_data = user_resp.json().get("data", {}).get("user", {})
        username = user_data.get("username", "") or user_data.get("display_name", open_id)
        display_name = user_data.get("display_name", username)
        avatar_url = user_data.get("avatar_url", "")
        from datetime import timedelta
        expires_at = (datetime.now(timezone.utc) + timedelta(seconds=expires_in)).isoformat()
        account_doc = {
            "id": str(uuid.uuid4()),
            "client_id": client_id, "workspace_id": workspace_id, "user_id": user_id,
            "provider": "tiktok", "platform": "tiktok",
            "username": username, "display_name": display_name, "avatar_url": avatar_url,
            "access_token": access_token, "refresh_token": refresh_token,
            "token_expires_at": expires_at, "open_id": open_id,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        db = app.state.db
        await db.social_accounts.delete_many({"client_id": client_id, "platform": "tiktok"})
        await db.social_accounts.insert_one(account_doc)
        logger.info(f"TikTok sandbox account connected: @{username}")
        return RedirectResponse(url=f"{redirect_url}?connected={username}")
    except Exception as e:
        logger.error(f"TikTok sandbox OAuth error: {e}")
        return RedirectResponse(url=f"{redirect_url}?error=oauth_failed")

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()


# ─── DAILY COMPETITOR DIGEST SCHEDULER ───
import asyncio

async def daily_competitor_digest():
    """Background task: sends competitor digest emails to users with auto_update + email enabled"""
    while True:
        try:
            now = datetime.now(timezone.utc)
            # Find all settings with auto_update + email enabled
            settings_cursor = db.competitor_settings.find(
                {"auto_update_enabled": True, "email_enabled": True}, {"_id": 0}
            )
            async for settings in settings_cursor:
                client_id = settings.get("client_id")
                target_time = settings.get("email_time", "08:00")
                current_time = now.strftime("%H:%M")

                # Only send at the configured hour (check within 5-min window)
                if abs(int(current_time.replace(":", "")) - int(target_time.replace(":", ""))) > 5:
                    continue

                # Check if already sent today
                today_key = f"digest_{client_id}_{now.strftime('%Y-%m-%d')}"
                already_sent = await db.digest_log.find_one({"key": today_key})
                if already_sent:
                    continue

                # Get top content
                content = await db.competitor_content.find(
                    {"client_id": client_id}, {"_id": 0}
                ).sort("engagement", -1).to_list(3)

                if not content:
                    continue

                total = await db.competitor_content.count_documents({"client_id": client_id})

                # Find workspace owner's email
                workspace = await db.clients.find_one({"id": client_id}, {"_id": 0, "workspace_id": 1})
                if workspace:
                    ws = await db.workspaces.find_one({"id": workspace["workspace_id"]}, {"_id": 0, "owner_id": 1})
                    if ws:
                        user = await db.users.find_one({"id": ws["owner_id"]}, {"_id": 0, "email": 1})
                        if user and user.get("email"):
                            from email_service import send_competitor_digest_email
                            await send_competitor_digest_email(
                                to=user["email"],
                                top_items=content,
                                total_analyzed=total,
                            )
                            await db.digest_log.insert_one({"key": today_key, "sent_at": now.isoformat()})
                            logger.info(f"Daily digest sent to {user['email']} for client {client_id}")

        except Exception as e:
            logger.warning(f"Digest scheduler error: {e}")

        # Check every 5 minutes
        await asyncio.sleep(300)


@app.on_event("startup")
async def start_digest_scheduler():
    # Create MongoDB indexes for performance
    try:
        await db.users.create_index("id", unique=True)
        await db.users.create_index("email")
        await db.profiles.create_index("user_id")
        await db.clients.create_index("workspace_id")
        await db.clients.create_index("id", unique=True)
        await db.competitor_profiles.create_index("client_id")
        await db.competitor_content.create_index([("client_id", 1), ("engagement", -1)])
        await db.competitor_settings.create_index("client_id", unique=True)
        await db.payment_transactions.create_index("session_id", unique=True)
        await db.credit_transactions.create_index([("user_id", 1), ("created_at", -1)])
        await db.notifications.create_index([("user_id", 1), ("created_at", -1)])
        await db.social_accounts.create_index("client_id")
        await db.ped_slots.create_index([("client_id", 1), ("platform", 1)])
        await db.workflow_tasks.create_index("client_id")
        logger.info("MongoDB indexes created")
    except Exception as e:
        logger.warning(f"Index creation error (non-fatal): {e}")

    asyncio.create_task(daily_competitor_digest())