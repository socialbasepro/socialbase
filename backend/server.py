from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import httpx
import re


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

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