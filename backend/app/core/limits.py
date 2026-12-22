"""Stops one person, or many sign-ups together, from using up the paid voice and AI credits."""
import time
from collections import defaultdict, deque
from datetime import datetime
from fastapi import Depends, HTTPException
from .auth import current_user
from .config import settings
from .database import client
from app.services.eligibility import IST

_recent = defaultdict(deque)   # user -> times of requests in the last minute
_memory = defaultdict(int)     # fallback counts when the database table is missing

async def bump(key: str) -> int:
    """Adds one to today's count for the key and returns it."""
    day = datetime.now(IST).date().isoformat()
    try:
        res = await (await client()).rpc("bump_usage", {"p_key": key, "p_day": day}).execute()
        return int(res.data)
    except Exception as e:
        print("Usage counts are only in memory. Run supabase/usage_limits.sql.", e)
        _memory[(key, day)] += 1
        return _memory[(key, day)]

def limited(kind: str):
    """Use in place of current_user on routes that cost credits."""
    daily = {"voice": "LIMIT_VOICE_PER_DAY", "speech": "LIMIT_SPEECH_PER_DAY", "ai": "LIMIT_AI_PER_DAY"}[kind]

    async def check(user_id: str = Depends(current_user)) -> str:
        now, recent = time.monotonic(), _recent[user_id]
        while recent and now - recent[0] > 60:
            recent.popleft()
        if len(recent) >= settings.LIMIT_PER_MINUTE:
            raise HTTPException(429, "Too many requests. Please wait a minute and try again.", {"Retry-After": "60"})
        recent.append(now)
        if await bump(f"{user_id}:{kind}") > getattr(settings, daily):
            raise HTTPException(429, "You have reached today's limit. Please come back tomorrow.")
        if await bump("everyone") > settings.LIMIT_EVERYONE_PER_DAY:
            raise HTTPException(429, "The service is very busy today. Please try again tomorrow.")
        return user_id

    return check
