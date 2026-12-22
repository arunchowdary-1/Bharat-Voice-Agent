import base64
import httpx
from app.core.config import settings

BASE = "https://api.vachana.ai"

class GnaniVoiceClient:
    def __init__(self):
        self.headers = {"X-API-Key-ID": settings.GNANI_API_KEY}

    async def speech_to_text(self, audio_content: bytes, language_code: str = "hi-IN", filename: str = "audio.wav", content_type: str = "audio/wav"):
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                f"{BASE}/stt/v3", headers=self.headers,
                files={"audio_file": (filename, audio_content, content_type)},
                data={"model": "prisma-v3.0", "language_code": language_code, "format": "transcribe"})
        if response.status_code == 200 and response.json().get("success", True):
            return response.json().get("transcript", "")
        print("Gnani STT Error:", response.status_code, response.text)
        return ""

    async def text_to_speech(self, text: str, target_language_code: str = "hi-IN"):
        payload = {
            "text": text[:2500],
            "model": "timbre-v3.0",
            "voice": settings.GNANI_VOICE,
            "language": target_language_code,
            "audio_config": {"sample_rate": 24000, "num_channels": 1, "sample_width": 2,
                             "encoding": "linear_pcm", "container": "wav"},
        }
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(f"{BASE}/api/v1/tts/inference", headers=self.headers, json=payload)
        if response.status_code == 200 and response.content[:4] == b"RIFF":
            return base64.b64encode(response.content).decode()  # Gnani returns raw audio bytes
        print("Gnani TTS Error:", response.status_code, response.text[:300])
        return ""

gnani_client = GnaniVoiceClient()
