from fastapi import Header, HTTPException
from .database import client

async def current_user(authorization: str = Header("")) -> str:
    """Returns the Supabase user id for the request's access token."""
    token = authorization.removeprefix("Bearer ").strip()
    if token:
        try:
            res = await (await client()).auth.get_user(token)
            if res and res.user and not res.user.is_anonymous:
                return res.user.id
        except Exception as e:
            print("Token check failed:", e)
    raise HTTPException(status_code=401, detail="Please log in again.")
