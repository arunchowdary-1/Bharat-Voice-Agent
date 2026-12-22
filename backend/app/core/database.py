import datetime
from typing import Optional
from supabase import AsyncClient, acreate_client
from .config import settings
from .privacy import redact, scrub_profile

_client: Optional[AsyncClient] = None

async def client() -> AsyncClient:
    global _client
    if _client is None:
        _client = await acreate_client(settings.SUPABASE_URL, settings.SUPABASE_SECRET_KEY)
    return _client

def now() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat()

async def get_profile(user_id: str) -> Optional[dict]:
    res = await (await client()).table("profiles").select("data").eq("user_id", user_id).execute()
    return {**scrub_profile(res.data[0]["data"]), "id": user_id} if res.data else None

async def save_profile(user_id: str, changes: dict) -> dict:
    """Merges the changes into the stored profile and returns the result."""
    current = await get_profile(user_id) or {}
    data = {k: v for k, v in scrub_profile({**current, **changes}).items() if k not in ("id", "_id", "created_at", "updated_at")}
    await (await client()).table("profiles").upsert({"user_id": user_id, "data": data, "updated_at": now()}).execute()
    return {**data, "id": user_id}

async def add_session(session_id: str, user_id: str, transcript: str, language_code: str):
    await (await client()).table("sessions").insert(
        {"id": session_id, "user_id": user_id, "transcript": redact(transcript), "language_code": language_code}).execute()

async def list_applications(user_id: str) -> list[dict]:
    res = await (await client()).table("applications").select("scheme_id,status,updated_at").eq("user_id", user_id).execute()
    return res.data

async def save_application(user_id: str, scheme_id: str, status: str):
    await (await client()).table("applications").upsert(
        {"user_id": user_id, "scheme_id": scheme_id, "status": status, "updated_at": now()}).execute()

async def delete_application(user_id: str, scheme_id: str):
    await (await client()).table("applications").delete().eq("user_id", user_id).eq("scheme_id", scheme_id).execute()
