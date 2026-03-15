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

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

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
    """Scrape Instagram profile - limited without API access"""
    result = ProfilePreviewResponse()
    result.displayName = username
    
    # Instagram requires login for most data, so we return placeholder
    name = username
    result.avatar = f"https://ui-avatars.com/api/?name={name}&background=E1306C&color=fff&size=200&bold=true"
    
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
    logger.info(f"Proxying to Supabase function: {function_name}")

    async with httpx.AsyncClient(timeout=60.0) as client:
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
        async with httpx.AsyncClient(timeout=120.0) as client:
            async with client.stream("POST", target_url, content=body, headers=headers) as resp:
                async for chunk in resp.aiter_bytes():
                    yield chunk

    return StreamingResponse(stream_response(), media_type="text/event-stream")


# Include the router in the main app
app.include_router(api_router)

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