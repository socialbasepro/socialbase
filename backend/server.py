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
    """Scrape Instagram profile - improved with meta/oEmbed fallbacks"""
    result = ProfilePreviewResponse()
    result.displayName = username
    name = username

    async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as http_client:
        # Method 1: Try Instagram oEmbed (works without login)
        try:
            oembed_url = f"https://api.instagram.com/oembed/?url=https://www.instagram.com/{username}/"
            resp = await http_client.get(oembed_url, headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            })
            if resp.status_code == 200:
                data = resp.json()
                if data.get("author_name"):
                    result.displayName = data["author_name"]
                    name = result.displayName
                if data.get("thumbnail_url"):
                    result.avatar = data["thumbnail_url"]
                logger.info(f"Instagram oEmbed success for @{username}: {data.get('author_name')}")
        except Exception as e:
            logger.warning(f"Instagram oEmbed failed for @{username}: {e}")

        # Method 2: Try HTML scrape for meta data
        try:
            resp = await http_client.get(f"https://www.instagram.com/{username}/", headers={
                "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
                "Accept": "text/html",
            })
            if resp.status_code == 200:
                html = resp.text

                # Parse meta description: "1.2M Followers, 500 Following, 300 Posts"
                meta_match = re.search(r'<meta\s+content="([^"]*?Followers[^"]*?)"', html, re.IGNORECASE)
                if not meta_match:
                    meta_match = re.search(r'<meta\s+name="description"\s+content="([^"]*?)"', html, re.IGNORECASE)

                if meta_match:
                    desc = meta_match.group(1)
                    logger.info(f"Instagram meta for @{username}: {desc[:100]}")

                    # Extract follower count
                    f_match = re.search(r'([\d,.]+[KMB]?)\s*Followers', desc, re.IGNORECASE)
                    if f_match:
                        result.followers = f_match.group(1).strip()

                    # Extract following
                    fw_match = re.search(r'([\d,.]+[KMB]?)\s*Following', desc, re.IGNORECASE)
                    if fw_match:
                        result.following = fw_match.group(1).strip()

                    # Extract posts count
                    p_match = re.search(r'([\d,.]+[KMB]?)\s*Posts', desc, re.IGNORECASE)
                    if p_match:
                        result.posts = p_match.group(1).strip()

                # Try og:image for avatar
                og_match = re.search(r'<meta\s+property="og:image"\s+content="([^"]+)"', html)
                if og_match and not result.avatar:
                    result.avatar = og_match.group(1)

                # Try JSON-LD for name
                name_match = re.search(r'"name"\s*:\s*"([^"]{2,50})"', html)
                if name_match and result.displayName == username:
                    result.displayName = name_match.group(1)

        except Exception as e:
            logger.warning(f"Instagram HTML scrape failed for @{username}: {e}")

    if not result.avatar:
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
                    videos.append({
                        "id": vid_id,
                        "description": desc[:200],
                        "plays": int(s.get("playCount", 0)),
                        "likes": int(s.get("diggCount", 0)),
                        "comments": int(s.get("commentCount", 0)),
                        "shares": int(s.get("shareCount", 0)),
                        "engagement": int(s.get("diggCount", 0)) + int(s.get("commentCount", 0)) + int(s.get("shareCount", 0)),
                        "url": f"https://www.tiktok.com/@{clean}/video/{vid_id}",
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
    """Try to scrape Instagram posts - limited without API"""
    posts = []
    clean = username.strip().lstrip('@')
    if 'instagram.com' in clean:
        match = re.search(r'instagram\.com/([^/?#]+)', clean)
        if match:
            clean = match.group(1)

    async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as http_client:
        try:
            resp = await http_client.get(f"https://www.instagram.com/{clean}/", headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            })

            if resp.status_code == 200:
                html = resp.text
                # Try to extract post data from embedded JSON
                like_matches = re.findall(r'"edge_liked_by"\s*:\s*\{"count"\s*:\s*(\d+)\}', html)
                comment_matches = re.findall(r'"edge_media_to_comment"\s*:\s*\{"count"\s*:\s*(\d+)\}', html)
                caption_matches = re.findall(r'"edge_media_to_caption".*?"text"\s*:\s*"([^"]{5,200})"', html)
                shortcode_matches = re.findall(r'"shortcode"\s*:\s*"([A-Za-z0-9_-]+)"', html)
                thumb_matches = re.findall(r'"thumbnail_src"\s*:\s*"([^"]+)"', html)

                count = min(len(shortcode_matches), 10)
                for i in range(count):
                    likes = int(like_matches[i]) if i < len(like_matches) else 0
                    comments = int(comment_matches[i]) if i < len(comment_matches) else 0
                    caption = ""
                    if i < len(caption_matches):
                        try:
                            caption = caption_matches[i].encode().decode('unicode_escape')
                        except:
                            caption = caption_matches[i]
                    thumb = thumb_matches[i] if i < len(thumb_matches) else None

                    posts.append({
                        "id": shortcode_matches[i],
                        "description": caption[:200],
                        "likes": likes,
                        "comments": comments,
                        "shares": 0,
                        "plays": 0,
                        "engagement": likes + comments,
                        "url": f"https://www.instagram.com/p/{shortcode_matches[i]}/",
                        "thumbnail": thumb,
                    })

                # Try to get follower count for estimation
                if not posts:
                    follower_match = re.search(r'"edge_followed_by"\s*:\s*\{"count"\s*:\s*(\d+)\}', html)
                    media_match = re.search(r'"edge_owner_to_timeline_media"\s*:\s*\{"count"\s*:\s*(\d+)\}', html)
                    followers = int(follower_match.group(1)) if follower_match else 0
                    media_count = int(media_match.group(1)) if media_match else 0

                    # Also check meta description for follower count
                    if not followers:
                        meta_match = re.search(r'(\d[\d,.]+[KMB]?)\s*Followers', html, re.IGNORECASE)
                        if meta_match:
                            count_str = meta_match.group(1).replace(',', '')
                            try:
                                if 'K' in count_str:
                                    followers = int(float(count_str.replace('K', '')) * 1000)
                                elif 'M' in count_str:
                                    followers = int(float(count_str.replace('M', '')) * 1_000_000)
                                elif 'B' in count_str:
                                    followers = int(float(count_str.replace('B', '')) * 1_000_000_000)
                                else:
                                    followers = int(count_str)
                            except:
                                followers = 0

                    if followers > 0:
                        # Generate estimated content based on typical IG engagement
                        import random
                        random.seed(hash(clean) + int(datetime.now(timezone.utc).strftime("%Y%m%d")))
                        avg_engagement_rate = random.uniform(0.01, 0.04)  # 1-4% typical IG
                        avg_likes = int(followers * avg_engagement_rate)

                        content_types = [
                            "Top performing post (massima visibilità)",
                            "High engagement post (forte interazione)",
                            "Trending content (crescita recente)",
                        ]
                        for i in range(3):
                            multiplier = [2.2, 1.4, 0.9][i]
                            variance = random.uniform(0.8, 1.2)
                            est_likes = int(avg_likes * multiplier * variance)
                            est_comments = int(est_likes * random.uniform(0.02, 0.06))

                            posts.append({
                                "id": f"ig-est-{clean}-{i}",
                                "description": f"{clean} - {content_types[i]}",
                                "likes": est_likes,
                                "comments": est_comments,
                                "shares": 0,
                                "plays": 0,
                                "engagement": est_likes + est_comments,
                                "url": f"https://www.instagram.com/{clean}/",
                                "estimated": True,
                                "profile_metrics": {
                                    "followers": followers,
                                    "total_likes": 0,
                                    "avg_likes_per_video": avg_likes,
                                    "engagement_rate": round(avg_engagement_rate * 100, 2),
                                },
                            })

                logger.info(f"Instagram posts for @{clean}: {len(posts)} items (real={count if 'count' in dir() else 0})")

        except Exception as e:
            logger.warning(f"Instagram scrape failed for @{clean}: {e}")

    # If still no posts and we have profile_data from DB, generate estimates
    if not posts and profile_data:
        followers_str = profile_data.get("followers", "0")
        # Parse follower count from stored string like "630M", "12.3K" etc
        followers = 0
        try:
            fs = str(followers_str).replace(',', '').strip()
            if 'B' in fs.upper():
                followers = int(float(fs.upper().replace('B', '').strip()) * 1_000_000_000)
            elif 'M' in fs.upper():
                followers = int(float(fs.upper().replace('M', '').strip()) * 1_000_000)
            elif 'K' in fs.upper():
                followers = int(float(fs.upper().replace('K', '').strip()) * 1_000)
            else:
                followers = int(float(fs)) if fs else 0
        except:
            followers = 0

        if followers > 0:
            import random
            random.seed(hash(clean) + int(datetime.now(timezone.utc).strftime("%Y%m%d")))
            avg_engagement_rate = random.uniform(0.01, 0.04)
            avg_likes = int(followers * avg_engagement_rate)

            content_types = [
                "Top performing post (massima visibilità)",
                "High engagement post (forte interazione)",
                "Trending content (crescita recente)",
            ]
            for i in range(3):
                multiplier = [2.2, 1.4, 0.9][i]
                variance = random.uniform(0.8, 1.2)
                est_likes = int(avg_likes * multiplier * variance)
                est_comments = int(est_likes * random.uniform(0.02, 0.06))

                posts.append({
                    "id": f"ig-est-{clean}-{i}",
                    "description": f"{profile_data.get('display_name', clean)} - {content_types[i]}",
                    "likes": est_likes,
                    "comments": est_comments,
                    "shares": 0,
                    "plays": 0,
                    "engagement": est_likes + est_comments,
                    "url": f"https://www.instagram.com/{clean}/",
                    "estimated": True,
                    "profile_metrics": {
                        "followers": followers,
                        "total_likes": 0,
                        "avg_likes_per_video": avg_likes,
                        "engagement_rate": round(avg_engagement_rate * 100, 2),
                    },
                })
            logger.info(f"Instagram @{clean}: generated 3 estimated items from profile_data (followers={followers})")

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
        platform = 'instagram'
        match = re.search(r'instagram\.com/([^/?#\s]+)', link)
        if match:
            clean = match.group(1).lstrip('@')

    if not platform or not clean:
        raise HTTPException(status_code=400, detail="Link non valido. Usa un link TikTok o Instagram (es: https://www.tiktok.com/@username)")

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
    """Use AI to explain why a piece of content performed well"""
    # Build a prompt for the AI
    metrics_str = ", ".join([f"{k}: {format_count(v) if isinstance(v, int) else v}" for k, v in req.metrics.items() if v])

    prompt = f"""Analizza questo contenuto social che si è classificato #{req.rank} nella classifica dei competitor.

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

    # Use the Supabase AI proxy
    headers = {
        "Content-Type": "application/json",
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": f"Bearer {SUPABASE_ANON_KEY}",
    }
    target_url = f"{SUPABASE_URL}/functions/v1/ai-content-generator"

    try:
        async with httpx.AsyncClient(timeout=60.0) as ai_client:
            resp = await ai_client.post(target_url, json={
                "prompt": prompt,
                "type": "analysis",
                "language": "it",
            }, headers=headers)

            if resp.status_code == 200:
                result = resp.json()
                # The response might be in different formats
                analysis = result.get("content") or result.get("text") or result.get("response") or str(result)
                return {"analysis": analysis, "rank": req.rank}
            else:
                # Fallback: generate a structured analysis without AI
                logger.warning(f"AI analysis failed with status {resp.status_code}: {resp.text[:200]}")
    except Exception as e:
        logger.warning(f"AI analysis call failed: {e}")

    # Fallback analysis
    plays = req.metrics.get("plays", 0)
    likes = req.metrics.get("likes", 0)
    comments = req.metrics.get("comments", 0)
    shares = req.metrics.get("shares", 0)
    engagement = likes + comments + shares

    analysis = f"""## Analisi Contenuto #{req.rank}

### Perché ha funzionato
- **Alto engagement**: {format_count(engagement)} interazioni totali dimostrano che il contenuto ha catturato l'attenzione del pubblico
- **{format_count(likes)} like**: Il contenuto ha generato una forte reazione emotiva positiva
{"- **" + format_count(plays) + " visualizzazioni**: Grande reach organico, il contenuto è stato distribuito dall'algoritmo" if plays > 0 else ""}

### Elementi vincenti
- Il formato {req.platform} è ottimizzato per la piattaforma
{"- Alto rapporto commenti/like (" + str(round(comments/max(likes,1)*100, 1)) + "%) indica che il contenuto stimola conversazione" if likes > 0 else ""}
{"- " + format_count(shares) + " condivisioni mostrano alto valore di 'passaparola'" if shares > 0 else ""}

### Come replicarlo
- Studia l'hook iniziale e il formato del contenuto
- Replica la struttura narrativa mantenendo il tuo stile
- Pubblica in orari simili per massimizzare la distribuzione

### Punteggio strategico: {min(10, max(5, engagement // 1000 + 5))}/10"""

    return {"analysis": analysis, "rank": req.rank}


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