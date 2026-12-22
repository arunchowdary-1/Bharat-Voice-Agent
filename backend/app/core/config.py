from typing import Literal
from pydantic import AliasChoices, Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    VOICE_PROVIDER: Literal["gnani", "sarvam"] = "gnani"   # speech-to-text and text-to-speech
    LLM_PROVIDER: Literal["gnani", "groq"] = "gnani"       # understanding and translation
    GNANI_API_KEY: str = ""
    GNANI_VOICE: str = "Shivani"                           # a timbre-v3.0 voice; speaks all app languages
    SARVAM_API_KEY: str = ""
    # The LLM runs on Groq. GEMINI_API_KEY is still accepted so an old .env keeps working.
    GROQ_API_KEY: str = Field("", validation_alias=AliasChoices("GROQ_API_KEY", "GEMINI_API_KEY"))
    GROQ_MODEL: str = "openai/gpt-oss-20b"
    SUPABASE_URL: str
    SUPABASE_SECRET_KEY: str             # server only, never in the frontend
    LIMIT_PER_MINUTE: int = 30            # costly requests per person
    LIMIT_VOICE_PER_DAY: int = 40         # recordings per person
    LIMIT_SPEECH_PER_DAY: int = 60        # spoken replies per person
    LIMIT_AI_PER_DAY: int = 100           # AI model requests per person
    LIMIT_EVERYONE_PER_DAY: int = 1000    # all people together
    N8N_WEBHOOK_URL: str = "http://localhost:5678/webhook/draft-application"
    ALLOWED_ORIGINS: str = "http://localhost:3000"
    ENABLE_LOCAL_AUTOFILL: bool = False   # opens Chrome on the machine running the backend

    @model_validator(mode="after")
    def keys_for_chosen_providers(self):
        needed = {"GNANI_API_KEY": "gnani" in (self.VOICE_PROVIDER, self.LLM_PROVIDER),
                  "SARVAM_API_KEY": self.VOICE_PROVIDER == "sarvam",
                  "GROQ_API_KEY": self.LLM_PROVIDER == "groq"}
        missing = [k for k, wanted in needed.items() if wanted and not getattr(self, k)]
        if missing:
            raise ValueError("Add to backend/.env: " + ", ".join(missing))
        return self

settings = Settings()
