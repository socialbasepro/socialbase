"""
Auth + DB proxy module — replaces Supabase entirely.
JWT-based auth with MongoDB storage.
"""
import os
import uuid
import jwt
import bcrypt
from datetime import datetime, timezone, timedelta
from typing import Optional
from fastapi import APIRouter, HTTPException, Request, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from motor.motor_asyncio import AsyncIOMotorClient

# ─── Config ───
JWT_SECRET = os.environ.get("JWT_SECRET", "sb_" + uuid.uuid4().hex)
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_HOURS = 72

mongo_url = os.environ["MONGO_URL"]
_client = AsyncIOMotorClient(mongo_url)
db = _client[os.environ["DB_NAME"]]

security = HTTPBearer(auto_error=False)
router = APIRouter()


# ─── Helpers ───
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())

def create_token(user_id: str, email: str, user_metadata: dict = None) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "user_metadata": user_metadata or {},
        "iat": datetime.now(timezone.utc),
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRY_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token scaduto")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token non valido")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> Optional[dict]:
    if not credentials:
        return None
    payload = decode_token(credentials.credentials)
    return payload

async def require_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    if not credentials:
        raise HTTPException(status_code=401, detail="Autenticazione richiesta")
    return decode_token(credentials.credentials)


# ─── Auth models ───
class RegisterRequest(BaseModel):
    email: str
    password: str
    full_name: Optional[str] = None
    referral_code: Optional[str] = None

class LoginRequest(BaseModel):
    email: str
    password: str

class UpdateUserRequest(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = None
    avatar_url: Optional[str] = None
    language: Optional[str] = None


# ─── Auth endpoints ───
@router.post("/auth/register")
async def register(req: RegisterRequest):
    email = req.email.strip().lower()
    existing = await db.users.find_one({"email": email}, {"_id": 0, "id": 1})
    if existing:
        raise HTTPException(status_code=400, detail="Email già registrata")

    user_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    user_meta = {"full_name": req.full_name or "", "avatar_url": ""}

    user_doc = {
        "id": user_id,
        "email": email,
        "password_hash": hash_password(req.password),
        "user_metadata": user_meta,
        "created_at": now,
        "updated_at": now,
    }
    await db.users.insert_one(user_doc)

    # Create default profile
    profile_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "full_name": req.full_name or "",
        "email": email,
        "avatar_url": "",
        "credits": 200,
        "plan_type": "free",
        "language": "it",
        "created_at": now,
        "updated_at": now,
    }
    await db.profiles.insert_one(profile_doc)

    # Create default workspace
    ws_doc = {
        "id": str(uuid.uuid4()),
        "owner_id": user_id,
        "name": "Il mio workspace",
        "created_at": now,
    }
    await db.workspaces.insert_one(ws_doc)

    # Handle referral code if provided
    if req.referral_code:
        ref = await db.affiliate_codes.find_one({"code": req.referral_code}, {"_id": 0})
        if ref:
            await db.affiliate_referrals.insert_one({
                "id": str(uuid.uuid4()),
                "code_id": ref["id"],
                "referred_email": email,
                "status": "registered",
                "created_at": now,
            })

    token = create_token(user_id, email, user_meta)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user_id,
            "email": email,
            "user_metadata": user_meta,
            "created_at": now,
        },
    }


@router.post("/auth/login")
async def login(req: LoginRequest):
    email = req.email.strip().lower()
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user or not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Credenziali non valide")

    token = create_token(user["id"], user["email"], user.get("user_metadata", {}))
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user["id"],
            "email": user["email"],
            "user_metadata": user.get("user_metadata", {}),
            "created_at": user.get("created_at"),
        },
    }


@router.get("/auth/me")
async def get_me(current_user: dict = Depends(require_user)):
    user = await db.users.find_one({"id": current_user["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Utente non trovato")
    return {
        "user": {
            "id": user["id"],
            "email": user["email"],
            "user_metadata": user.get("user_metadata", {}),
            "created_at": user.get("created_at"),
        }
    }


@router.patch("/auth/update")
async def update_user(req: UpdateUserRequest, current_user: dict = Depends(require_user)):
    user_id = current_user["sub"]
    updates = {}
    meta_updates = {}

    if req.full_name is not None:
        meta_updates["user_metadata.full_name"] = req.full_name
    if req.avatar_url is not None:
        meta_updates["user_metadata.avatar_url"] = req.avatar_url
    if req.email is not None:
        updates["email"] = req.email.strip().lower()
    if req.password is not None:
        updates["password_hash"] = hash_password(req.password)

    all_updates = {**updates, **meta_updates, "updated_at": datetime.now(timezone.utc).isoformat()}
    if all_updates:
        await db.users.update_one({"id": user_id}, {"$set": all_updates})

    # Also update profile
    profile_updates = {}
    if req.full_name is not None:
        profile_updates["full_name"] = req.full_name
    if req.avatar_url is not None:
        profile_updates["avatar_url"] = req.avatar_url
    if req.email is not None:
        profile_updates["email"] = req.email.strip().lower()
    if req.language is not None:
        profile_updates["language"] = req.language
    if profile_updates:
        profile_updates["updated_at"] = datetime.now(timezone.utc).isoformat()
        await db.profiles.update_one({"user_id": user_id}, {"$set": profile_updates})

    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    new_token = create_token(user["id"], user["email"], user.get("user_metadata", {}))
    return {
        "access_token": new_token,
        "user": {
            "id": user["id"],
            "email": user["email"],
            "user_metadata": user.get("user_metadata", {}),
        },
    }


# ─── Generic DB proxy ───
# This replaces all supabase.from("table").select/insert/update/delete calls

ALLOWED_COLLECTIONS = {
    "profiles", "credit_transactions", "workspaces", "workspace_members",
    "clients", "client_collaborators", "social_accounts", "brand_projects",
    "notifications", "post_comments", "workflow_tasks", "scheduled_slots",
    "affiliate_codes", "affiliate_referrals", "affiliate_payouts",
    "notification_settings", "google_drive_connections",
}

@router.post("/db/{collection}/query")
async def db_select(collection: str, request: Request, current_user: dict = Depends(require_user)):
    """SELECT proxy — replaces supabase.from(table).select()"""
    if collection not in ALLOWED_COLLECTIONS:
        raise HTTPException(status_code=400, detail=f"Collezione non valida: {collection}")

    body = await request.json() if await request.body() else {}
    filters = body.get("filters", {})
    select_fields = body.get("select", None)
    order_by = body.get("order", None)
    limit = body.get("limit", 100)
    single = body.get("single", False)

    projection = {"_id": 0}
    if select_fields and select_fields != "*":
        for field in select_fields.split(","):
            projection[field.strip()] = 1

    cursor = db[collection].find(filters, projection)

    if order_by:
        field = order_by.get("column", "created_at")
        ascending = order_by.get("ascending", True)
        cursor = cursor.sort(field, 1 if ascending else -1)

    if limit:
        cursor = cursor.limit(limit)

    docs = await cursor.to_list(length=limit)

    if single:
        return {"data": docs[0] if docs else None}
    return {"data": docs}


@router.post("/db/{collection}/insert")
async def db_insert(collection: str, request: Request, current_user: dict = Depends(require_user)):
    """INSERT proxy — replaces supabase.from(table).insert()"""
    if collection not in ALLOWED_COLLECTIONS:
        raise HTTPException(status_code=400, detail=f"Collezione non valida: {collection}")

    body = await request.json()
    doc = body.get("data", body)

    if isinstance(doc, list):
        for d in doc:
            if "id" not in d:
                d["id"] = str(uuid.uuid4())
            if "created_at" not in d:
                d["created_at"] = datetime.now(timezone.utc).isoformat()
        await db[collection].insert_many(doc)
        # Remove _id from each doc
        for d in doc:
            d.pop("_id", None)
        return {"data": doc}
    else:
        if "id" not in doc:
            doc["id"] = str(uuid.uuid4())
        if "created_at" not in doc:
            doc["created_at"] = datetime.now(timezone.utc).isoformat()
        await db[collection].insert_one(doc)
        doc.pop("_id", None)
        return {"data": doc}


@router.post("/db/{collection}/update")
async def db_update(collection: str, request: Request, current_user: dict = Depends(require_user)):
    """UPDATE proxy — replaces supabase.from(table).update().eq()"""
    if collection not in ALLOWED_COLLECTIONS:
        raise HTTPException(status_code=400, detail=f"Collezione non valida: {collection}")

    body = await request.json()
    filters = body.get("filters", {})
    data = body.get("data", {})
    data["updated_at"] = datetime.now(timezone.utc).isoformat()

    result = await db[collection].update_many(filters, {"$set": data})
    return {"data": None, "count": result.modified_count}


@router.post("/db/{collection}/upsert")
async def db_upsert(collection: str, request: Request, current_user: dict = Depends(require_user)):
    """UPSERT proxy — replaces supabase.from(table).upsert()"""
    if collection not in ALLOWED_COLLECTIONS:
        raise HTTPException(status_code=400, detail=f"Collezione non valida: {collection}")

    body = await request.json()
    doc = body.get("data", body)
    conflict_field = body.get("onConflict", "id")

    if "id" not in doc:
        doc["id"] = str(uuid.uuid4())
    doc["updated_at"] = datetime.now(timezone.utc).isoformat()

    await db[collection].update_one(
        {conflict_field: doc.get(conflict_field)},
        {"$set": doc},
        upsert=True,
    )
    doc.pop("_id", None)
    return {"data": doc}


@router.post("/db/{collection}/delete")
async def db_delete(collection: str, request: Request, current_user: dict = Depends(require_user)):
    """DELETE proxy — replaces supabase.from(table).delete().eq()"""
    if collection not in ALLOWED_COLLECTIONS:
        raise HTTPException(status_code=400, detail=f"Collezione non valida: {collection}")

    body = await request.json()
    filters = body.get("filters", {})
    result = await db[collection].delete_many(filters)
    return {"data": None, "count": result.deleted_count}
