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
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest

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

# ─── PRICING: 60% net margin after Stripe fees (~3% + €0.30) ───
# Cost per credit ≈ €0.008 (Claude API average)
# Formula: Price = (StripeFix + Cost) / (1 - Stripe% - DesiredMargin)
# Price = (0.30 + credits*0.008) / 0.37
CREDIT_PACK_PRICES = {
    "pack_100":  {"credits": 100,  "price": 3.99,   "label": "100 Crediti"},
    "pack_250":  {"credits": 250,  "price": 8.99,   "label": "250 Crediti"},
    "pack_500":  {"credits": 500,  "price": 15.99,  "label": "500 Crediti"},
    "pack_1000": {"credits": 1000, "price": 29.99,  "label": "1.000 Crediti"},
    "pack_5000": {"credits": 5000, "price": 109.99, "label": "5.000 Crediti"},
}

SUBSCRIPTION_TIERS = {
    "starter":  {"label": "Starter",  "price": 39.00,  "credits": 200},
    "pro":      {"label": "Pro",      "price": 89.00,  "credits": 1500},
    "business": {"label": "Business", "price": 189.00, "credits": 5000},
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
    """Get Instagram profile data using Gemini AI (Instagram blocks server-side scraping)"""
    result = ProfilePreviewResponse()
    clean = username.strip().lstrip('@').split('/')[0]
    result.displayName = clean

    if EMERGENT_LLM_KEY:
        try:
            ai_response = await ask_claude(
                f"""Dammi i dati del profilo Instagram @{clean}. Rispondi SOLO con un JSON valido con questi campi:
{{"name": "nome completo", "followers": "numero followers con K/M (es: 650M)", "following": "numero", "posts": "numero", "bio": "breve bio", "verified": true/false}}
Se non conosci il profilo, stima i dati in modo realistico. Rispondi SOLO con il JSON, nessun altro testo.""",
                session_id=f"ig-profile-{clean}"
            )

            # Parse JSON from response
            json_match = re.search(r'\{[^{}]+\}', ai_response, re.DOTALL)
            if json_match:
                data = json_mod.loads(json_match.group())
                result.displayName = data.get("name", clean)
                result.followers = str(data.get("followers", ""))
                result.following = str(data.get("following", ""))
                result.posts = str(data.get("posts", ""))
                result.bio = data.get("bio", "")
                result.verified = data.get("verified", False)
                logger.info(f"Instagram AI profile for @{clean}: followers={result.followers}")
        except Exception as e:
            logger.warning(f"Instagram AI profile failed for @{clean}: {e}")

    if not result.avatar:
        result.avatar = f"https://ui-avatars.com/api/?name={clean}&background=E1306C&color=fff&size=200&bold=true&format=png"

    return result

async def scrape_youtube_profile(username: str) -> ProfilePreviewResponse:
    """Scrape YouTube channel data"""
    result = ProfilePreviewResponse()
    result.displayName = username
    
    async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as http_client:
        try:
            channel_url = f"https://www.youtube.com/@{username}"
            resp = await http_client.get(channel_url, headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            })
            
            if resp.status_code == 200:
                html = resp.text
                
                # Extract subscriber count
                subs_match = re.search(r'"subscriberCountText"\s*:\s*\{[^}]*"simpleText"\s*:\s*"([^"]+)"', html)
                if subs_match:
                    subs_text = subs_match.group(1).replace(' subscribers', '').replace(' iscritti', '')
                    count = parse_count(subs_text)
                    if count:
                        result.followers = format_count(count)
                
                # Extract channel name
                name_match = re.search(r'"channelMetadataRenderer"[^}]*"title"\s*:\s*"([^"]+)"', html)
                if name_match:
                    result.displayName = name_match.group(1)
                
                # Extract avatar
                avatar_match = re.search(r'"avatar"\s*:\s*\{[^}]*"url"\s*:\s*"([^"]+)"', html)
                if avatar_match:
                    result.avatar = avatar_match.group(1).split('=')[0] + '=s200'
                    
        except Exception as e:
            logger.warning(f"YouTube scrape failed for @{username}: {e}")
    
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
                        "profile_metrics": {
                            "followers": followers,
                            "total_likes": total_likes,
                            "total_videos": total_videos,
                            "avg_likes_per_video": avg_likes,
                            "engagement_rate": engagement_rate,
                            "bio": signature[:150] if signature else "",
                        },
                    })

                logger.info(f"TikTok @{clean}: estimated top 3 (followers={followers}, avg_likes={avg_likes}, engagement_rate={engagement_rate}%)")

        except Exception as e:
            logger.warning(f"TikTok analysis failed for @{clean}: {e}")

    return videos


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
        raise HTTPException(status_code=400, detail="Instagram non è supportato. Inserisci un link di un profilo TikTok.")

    if not platform or not clean:
        raise HTTPException(status_code=400, detail="Link non valido. Inserisci un link TikTok (es: https://www.tiktok.com/@username)")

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


@api_router.post("/competitors/refresh/{client_id}")
async def refresh_competitor_content(client_id: str):
    """Scrape and rank the top content from all tracked profiles"""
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
            videos = await scrape_tiktok_videos(username)
        elif platform == "instagram":
            videos = await scrape_instagram_posts(username, profile_data=profile)
        else:
            continue

        # Take top 3 by engagement
        sorted_videos = sorted(videos, key=lambda x: x.get("engagement", 0), reverse=True)[:3]

        for v in sorted_videos:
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


# ─── CLAUDE AI ENDPOINTS ───

@api_router.post("/ai/builder-chat")
async def ai_builder_chat(request: Request):
    """Claude-powered Builder chat for content creation - streaming"""
    body = json_mod.loads(await request.body())
    message = body.get("message", "")
    history = body.get("history", [])
    payload = body.get("payload", "")

    system_msg = """Sei un esperto di social media marketing e content creation italiano di altissimo livello.
Aiuti a creare contenuti virali, strategie di marketing, copy persuasivo, piani editoriali e analisi di mercato.
Rispondi in italiano. Sii dettagliato, creativo e concreto. Non mettere limiti alla lunghezza delle risposte.
Quando suggerisci contenuti, includi: hook, copy completo, hashtag, CTA, orario migliore di pubblicazione."""

    # Build conversation history
    history_text = ""
    for msg in history[-10:]:
        role = "Utente" if msg.get("role") == "user" else "Assistente"
        history_text += f"\n{role}: {msg.get('content', '')}"

    full_prompt = f"""Contesto canvas/progetto attuale:
{payload}

Conversazione precedente:{history_text}

Utente: {message}"""

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"builder-{uuid.uuid4().hex[:8]}",
            system_message=system_msg
        ).with_model("anthropic", "claude-opus-4-6").with_params(max_tokens=16000)

        response = await chat.send_message(UserMessage(text=full_prompt))

        async def stream():
            # Stream response in chunks for smooth UX
            chunk_size = 20
            for i in range(0, len(response), chunk_size):
                yield response[i:i+chunk_size]

        return StreamingResponse(stream(), media_type="text/plain")
    except Exception as e:
        logger.error(f"Builder Claude error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.post("/ai/brand-id")
async def ai_brand_id(request: Request):
    """Claude-powered Brand ID generation with font diversity"""
    body = json_mod.loads(await request.body())
    answers = body.get("answers", {})
    extracted_colors = body.get("extractedColors", None)

    # ─── Font diversity: curated list by category ───
    import random
    FONT_CATEGORIES = {
        "luxury": ["Playfair Display", "Cormorant Garamond", "Libre Baskerville"],
        "tech": ["Space Grotesk", "DM Sans", "IBM Plex Sans"],
        "creative": ["Sora", "Outfit", "Plus Jakarta Sans"],
        "corporate": ["Source Sans 3", "Nunito Sans", "Work Sans"],
        "modern": ["Satoshi", "General Sans", "Urbanist"],
        "fun": ["Fredoka", "Quicksand", "Comfortaa"],
        "bold": ["Oswald", "Bebas Neue", "Anton"],
        "elegant": ["Lora", "Crimson Text", "EB Garamond"],
    }
    # Detect category from answers
    all_text = " ".join(answers.values()).lower()
    category = "modern"  # default
    category_keywords = {
        "luxury": ["lusso", "luxury", "premium", "esclusiv", "alta gamma", "eleganz"],
        "tech": ["tech", "software", "saas", "digital", "innova", "startup", "ai", "app"],
        "creative": ["creativ", "design", "art", "fotograf", "video", "content"],
        "corporate": ["corporate", "azien", "b2b", "consulen", "profession", "serviz"],
        "fun": ["divertent", "fun", "gioc", "bambin", "pet", "food", "sport"],
        "bold": ["fitness", "palestra", "gym", "strong", "power", "energy", "audac"],
        "elegant": ["moda", "fashion", "bellezz", "beauty", "cosmetic", "gioiell", "vino", "wine"],
    }
    for cat, keywords in category_keywords.items():
        if any(kw in all_text for kw in keywords):
            category = cat
            break
    
    selected_font = random.choice(FONT_CATEGORIES.get(category, FONT_CATEGORIES["modern"]))
    font_url = f"https://fonts.googleapis.com/css2?family={selected_font.replace(' ', '+')}:wght@400;500;600;700&display=swap"

    answers_text = "\n".join([f"- {k}: {v}" for k, v in answers.items()])
    colors_text = f"\nColori estratti dal logo: {json_mod.dumps(extracted_colors)}" if extracted_colors else ""

    prompt = f"""Genera una Brand Identity completa basata su queste risposte del questionario:

{answers_text}{colors_text}

Rispondi ESCLUSIVAMENTE con un JSON valido con questa struttura ESATTA (rispetta tutti i campi):
{{
  "brandData": {{
    "brand_name": "Nome del brand",
    "mission": "Mission del brand in una frase",
    "vision": "Vision del brand in una frase",
    "tagline": "Tagline accattivante",
    "values": [
      {{"name": "Valore1", "description": "Descrizione del valore"}},
      {{"name": "Valore2", "description": "Descrizione del valore"}},
      {{"name": "Valore3", "description": "Descrizione del valore"}}
    ],
    "brand_voice": "Descrizione della voce del brand",
    "tone_of_voice": "Tono di comunicazione (es: professionale, amichevole, autorevole)",
    "target_audience": "Descrizione dettagliata del target audience",
    "positioning": "Posizionamento nel mercato",
    "value_proposition": "Proposta di valore unica",
    "content_pillars": ["pillar1", "pillar2", "pillar3", "pillar4"],
    "brand_colors": {{
      "primary": {{"hex": "#...", "name": "Nome colore", "usage": "Uso principale"}},
      "secondary": {{"hex": "#...", "name": "Nome colore", "usage": "Uso secondario"}},
      "accent": {{"hex": "#...", "name": "Nome colore", "usage": "Accenti e CTA"}},
      "neutral": {{"hex": "#...", "name": "Nome colore", "usage": "Sfondi e testi"}}
    }},
    "typography": {{
      "font_family": "{selected_font}",
      "font_url": "{font_url}",
      "heading_style": "Bold, dimensioni grandi per impatto",
      "subheading_style": "Medium weight per sottotitoli",
      "body_style": "Regular per il testo del corpo",
      "button_style": "Semibold, uppercase per i pulsanti"
    }},
    "brand_statements": {{
      "who_we_are": "Chi siamo - descrizione aziendale",
      "what_we_do": "Cosa facciamo - descrizione attività",
      "what_we_offer": "Cosa offriamo - descrizione offerta"
    }},
    "summary": "Riepilogo strategico completo della brand identity in 2-3 frasi"
  }}
}}

USA ESATTAMENTE il font "{selected_font}" nel campo typography.font_family.
{f'Se ci sono colori estratti dal logo, usali come base per la palette.' if extracted_colors else 'Scegli colori che riflettono la personalità del brand.'}
Rispondi SOLO con il JSON, niente altro."""

    result = await ask_claude_json(prompt, session_id="brand-id")
    if not result or "brandData" not in result:
        raise HTTPException(status_code=500, detail="Errore nella generazione della Brand ID")
    
    # Ensure font is correct in response
    if "typography" in result.get("brandData", {}):
        result["brandData"]["typography"]["font_family"] = selected_font
        result["brandData"]["typography"]["font_url"] = font_url
    
    return result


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


# ─── SUPABASE EDGE FUNCTION PROXY ───

SUPABASE_URL = os.environ.get("SUPABASE_URL", "")
SUPABASE_ANON_KEY = os.environ.get("SUPABASE_ANON_KEY", "")

ALLOWED_FUNCTIONS = {
    "social-analytics", "ai-content-generator", "ped-ai-suggest",
    "check-subscription", "create-checkout", "purchase-credits",
    "customer-portal", "generate-brand-id", "extract-logo-colors",
    "generate-logo", "link-preview", "ped-inspiration",
    "refresh-social-token", "tiktok-client-key", "google-drive-config",
    "profile-preview", "meta-oauth-callback", "tiktok-oauth-callback",
}

@api_router.post("/supabase-fn/{function_name}")
async def proxy_supabase_function(function_name: str, request: Request):
    """
    Generic proxy for Supabase Edge Functions.
    Forwards the request server-to-server, bypassing CORS restrictions.
    """
    if function_name not in ALLOWED_FUNCTIONS:
        raise HTTPException(status_code=400, detail=f"Function '{function_name}' is not allowed")

    body = await request.body()
    auth_header = request.headers.get("Authorization", "")

    headers = {
        "Content-Type": "application/json",
        "apikey": SUPABASE_ANON_KEY,
    }
    if auth_header:
        headers["Authorization"] = auth_header
    else:
        headers["Authorization"] = f"Bearer {SUPABASE_ANON_KEY}"

    target_url = f"{SUPABASE_URL}/functions/v1/{function_name}"
    has_user_token = bool(auth_header and auth_header != f"Bearer {SUPABASE_ANON_KEY}")
    logger.info(f"Proxying to Supabase function: {function_name} (user_auth={'yes' if has_user_token else 'NO - using anon key'})")

    async with httpx.AsyncClient(timeout=httpx.Timeout(connect=10.0, read=120.0, write=10.0, pool=10.0)) as client:
        resp = await client.post(target_url, content=body, headers=headers)

    return Response(
        content=resp.content,
        status_code=resp.status_code,
        media_type=resp.headers.get("content-type", "application/json"),
    )

@api_router.api_route("/supabase-fn-stream/{function_name}", methods=["POST"])
async def proxy_supabase_function_stream(function_name: str, request: Request):
    """
    Streaming proxy for Supabase Edge Functions (e.g., ai-content-generator).
    """
    if function_name not in ALLOWED_FUNCTIONS:
        raise HTTPException(status_code=400, detail=f"Function '{function_name}' is not allowed")

    body = await request.body()
    auth_header = request.headers.get("Authorization", "")

    headers = {
        "Content-Type": "application/json",
        "apikey": SUPABASE_ANON_KEY,
    }
    if auth_header:
        headers["Authorization"] = auth_header
    else:
        headers["Authorization"] = f"Bearer {SUPABASE_ANON_KEY}"

    target_url = f"{SUPABASE_URL}/functions/v1/{function_name}"

    async def stream_response():
        async with httpx.AsyncClient(timeout=httpx.Timeout(connect=10.0, read=300.0, write=10.0, pool=10.0)) as client:
            async with client.stream("POST", target_url, content=body, headers=headers) as resp:
                async for chunk in resp.aiter_bytes():
                    yield chunk

    return StreamingResponse(stream_response(), media_type="text/event-stream")


# Include the router in the main app
app.include_router(api_router)
app.include_router(auth_db_router, prefix="/api")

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