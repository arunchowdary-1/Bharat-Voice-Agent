from app.core.config import settings

if settings.VOICE_PROVIDER == "gnani":
    from .gnani import gnani_client as voice_client
else:
    from .sarvam import sarvam_client as voice_client
