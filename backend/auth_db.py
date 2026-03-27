"""
Auth + DB proxy + Storage module — replaces Supabase entirely.
JWT-based auth with MongoDB storage.
"""
import os
import uuid
import httpx
import jwt
import bcrypt
import shutil
from pathlib import Path
from datetime import datetime, timezone, timedelta
from typing import Optional
from fastapi import APIRouter, HTTPException, Request, Depends, UploadFile, File, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import FileResponse
from motor.motor_asyncio import AsyncIOMotorClient

# ─── Config ───
JWT_SECRET = os.environ.get("JWT_SECRET", "sb_" + uuid.uuid4().hex)
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_HOURS = 72
STORAGE_DIR = Path("/app/uploads")
STORAGE_DIR.mkdir(parents=True, exist_ok=True)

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
        raise HTTPException(status_code=401, detail="Non autenticato")
    return decode_token(credentials.credentials)


# ─── Auth endpoints ───

@router.post("/auth/register")
async def register(request: Request):
    body = await request.json()
    email = body.get("email", "").strip().lower()
    password = body.get("password", "")
    full_name = body.get("full_name", "")
    referral_code = body.get("referral_code", "")

    if not email or not password:
        raise HTTPException(status_code=400, detail="Email e password obbligatori")
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="Password troppo corta (min 6 caratteri)")

    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email gi\u00e0 registrata")

    user_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    user_doc = {
        "id": user_id,
        "email": email,
        "password_hash": hash_password(password),
        "user_metadata": {"full_name": full_name},
        "created_at": now,
    }
    await db.users.insert_one(user_doc)

    profile_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "full_name": full_name,
        "email": email,
        "avatar_url": None,
        "credits": 200,
        "plan_type": "free",
        "created_at": now,
        "updated_at": now,
    }
    await db.profiles.insert_one(profile_doc)

    workspace_doc = {
        "id": str(uuid.uuid4()),
        "owner_id": user_id,
        "name": "Il mio workspace",
        "created_at": now,
    }
    await db.workspaces.insert_one(workspace_doc)

    token = create_token(user_id, email, {"full_name": full_name})
    return {
        "access_token": token,
        "user": {
            "id": user_id,
            "email": email,
            "user_metadata": {"full_name": full_name},
            "created_at": now,
        },
    }


@router.post("/auth/login")
async def login(request: Request):
    body = await request.json()
    email = body.get("email", "").strip().lower()
    password = body.get("password", "")

    user = await db.users.find_one({"email": email})
    if not user or not verify_password(password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Credenziali non valide")

    token = create_token(user["id"], user["email"], user.get("user_metadata", {}))
    return {
        "access_token": token,
        "user": {
            "id": user["id"],
            "email": user["email"],
            "user_metadata": user.get("user_metadata", {}),
            "created_at": user.get("created_at"),
        },
    }


@router.post("/auth/google/callback")
async def google_oauth_callback(request: Request):
    """Exchange Emergent Auth session_id for a JWT token."""
    body = await request.json()
    session_id = body.get("session_id")
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id mancante")

    # Exchange session_id with Emergent Auth
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id},
            timeout=15.0,
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Sessione Google non valida")

    google_data = resp.json()
    google_email = google_data.get("email", "").strip().lower()
    google_name = google_data.get("name", "")
    google_picture = google_data.get("picture", "")

    if not google_email:
        raise HTTPException(status_code=400, detail="Email Google non disponibile")

    now = datetime.now(timezone.utc).isoformat()

    # Find or create user
    existing_user = await db.users.find_one({"email": google_email})
    if existing_user:
        user_id = existing_user["id"]
        # Update metadata if needed
        await db.users.update_one(
            {"id": user_id},
            {"$set": {"user_metadata.full_name": google_name, "user_metadata.picture": google_picture}},
        )
        await db.profiles.update_one(
            {"user_id": user_id},
            {"$set": {"full_name": google_name, "avatar_url": google_picture, "updated_at": now}},
        )
    else:
        user_id = str(uuid.uuid4())
        user_doc = {
            "id": user_id,
            "email": google_email,
            "password_hash": "",  # No password for Google users
            "user_metadata": {"full_name": google_name, "picture": google_picture},
            "created_at": now,
        }
        await db.users.insert_one(user_doc)

        profile_doc = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "full_name": google_name,
            "email": google_email,
            "avatar_url": google_picture,
            "credits": 200,
            "plan_type": "free",
            "created_at": now,
            "updated_at": now,
        }
        await db.profiles.insert_one(profile_doc)

        workspace_doc = {
            "id": str(uuid.uuid4()),
            "owner_id": user_id,
            "name": "Il mio workspace",
            "created_at": now,
        }
        await db.workspaces.insert_one(workspace_doc)

    token = create_token(user_id, google_email, {"full_name": google_name, "picture": google_picture})

    return {
        "access_token": token,
        "user": {
            "id": user_id,
            "email": google_email,
            "user_metadata": {"full_name": google_name, "picture": google_picture},
            "created_at": now,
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
async def update_user(request: Request, current_user: dict = Depends(require_user)):
    body = await request.json()
    user_id = current_user["sub"]

    user_updates = {}
    profile_updates = {}

    if "full_name" in body:
        user_updates["user_metadata.full_name"] = body["full_name"]
        profile_updates["full_name"] = body["full_name"]
    if "email" in body:
        user_updates["email"] = body["email"]
        profile_updates["email"] = body["email"]
    if "password" in body:
        user_updates["password_hash"] = hash_password(body["password"])
    if "avatar_url" in body:
        profile_updates["avatar_url"] = body["avatar_url"]
    if "language" in body:
        user_updates["user_metadata.language"] = body["language"]

    if user_updates:
        await db.users.update_one({"id": user_id}, {"$set": user_updates})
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
            "created_at": user.get("created_at"),
        },
    }


# ─── Generic DB proxy ───
ALLOWED_COLLECTIONS = {
    "profiles", "credit_transactions", "workspaces", "workspace_members",
    "clients", "client_collaborators", "social_accounts", "brand_projects",
    "notifications", "post_comments", "workflow_tasks", "scheduled_slots",
    "affiliate_codes", "affiliate_referrals", "affiliate_payouts",
    "notification_settings", "google_drive_connections",
}

@router.post("/db/{collection}/query")
async def db_select(collection: str, request: Request, current_user: dict = Depends(require_user)):
    if collection not in ALLOWED_COLLECTIONS:
        raise HTTPException(status_code=400, detail=f"Collezione non valida: {collection}")

    body = await request.json() if await request.body() else {}
    filters = body.get("filters", {})
    select_fields = body.get("select", None)
    order_by = body.get("order", None)
    limit = body.get("limit", 1000)
    single = body.get("single", False)
    count_mode = body.get("count", False)
    head_only = body.get("head", False)

    projection = {"_id": 0}
    if select_fields and select_fields != "*":
        for field in select_fields.split(","):
            f = field.strip()
            if f:
                projection[f] = 1

    # If head-only count query, just return count
    if head_only and count_mode:
        cnt = await db[collection].count_documents(filters)
        return {"data": None, "count": cnt}

    cursor = db[collection].find(filters, projection)

    if order_by:
        field = order_by.get("column", "created_at")
        ascending = order_by.get("ascending", True)
        cursor = cursor.sort(field, 1 if ascending else -1)

    if limit:
        cursor = cursor.limit(limit)

    docs = await cursor.to_list(length=limit or 1000)

    count = None
    if count_mode:
        count = await db[collection].count_documents(filters)

    if single:
        return {"data": docs[0] if docs else None, "count": count}
    return {"data": docs, "count": count}


@router.post("/db/{collection}/insert")
async def db_insert(collection: str, request: Request, current_user: dict = Depends(require_user)):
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
    if collection not in ALLOWED_COLLECTIONS:
        raise HTTPException(status_code=400, detail=f"Collezione non valida: {collection}")

    body = await request.json()
    filters = body.get("filters", {})
    data = body.get("data", {})
    data["updated_at"] = datetime.now(timezone.utc).isoformat()

    result = await db[collection].update_many(filters, {"$set": data})
    
    # Return updated doc if single filter
    if filters:
        updated = await db[collection].find_one(filters, {"_id": 0})
        return {"data": updated, "count": result.modified_count}
    return {"data": None, "count": result.modified_count}


@router.post("/db/{collection}/upsert")
async def db_upsert(collection: str, request: Request, current_user: dict = Depends(require_user)):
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
    if collection not in ALLOWED_COLLECTIONS:
        raise HTTPException(status_code=400, detail=f"Collezione non valida: {collection}")

    body = await request.json()
    filters = body.get("filters", {})
    result = await db[collection].delete_many(filters)
    return {"data": None, "count": result.deleted_count}


# ─── File Storage endpoints ───

@router.post("/storage/upload")
async def storage_upload(
    file: UploadFile = File(...),
    path: str = Form(...),
    bucket: str = Form("media"),
    upsert: str = Form("false"),
    current_user: dict = Depends(require_user),
):
    bucket_dir = STORAGE_DIR / bucket
    file_path = bucket_dir / path
    file_path.parent.mkdir(parents=True, exist_ok=True)

    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)

    return {"path": path, "bucket": bucket}


@router.get("/storage/file/{bucket}/{path:path}")
async def storage_get_file(bucket: str, path: str):
    file_path = STORAGE_DIR / bucket / path
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File non trovato")
    return FileResponse(str(file_path))


@router.get("/storage/list/{bucket}")
async def storage_list(bucket: str, prefix: str = "", current_user: dict = Depends(require_user)):
    bucket_dir = STORAGE_DIR / bucket
    if prefix:
        bucket_dir = bucket_dir / prefix

    files = []
    if bucket_dir.exists():
        for f in bucket_dir.iterdir():
            if f.is_file():
                files.append({"name": f.name, "id": f.name, "created_at": datetime.fromtimestamp(f.stat().st_mtime).isoformat()})
    return {"files": files}


@router.post("/storage/delete")
async def storage_delete(request: Request, current_user: dict = Depends(require_user)):
    body = await request.json()
    bucket = body.get("bucket", "media")
    paths = body.get("paths", [])
    for p in paths:
        file_path = STORAGE_DIR / bucket / p
        if file_path.exists():
            file_path.unlink()
    return {"deleted": len(paths)}
