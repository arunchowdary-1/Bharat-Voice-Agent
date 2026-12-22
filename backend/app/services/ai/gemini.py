from app.core.privacy import redact
import asyncio
import httpx
from app.core.config import settings
import json

class GeminiClient:
    """The LLM client (the class name is historical). Talks to Gnani Evon or Groq."""
    def __init__(self):
        self.provider = settings.LLM_PROVIDER
        if self.provider == "gnani":
            self.url = "https://api.vachana.ai/v1/chat/completions"
            self.headers = {"X-API-Key-ID": settings.GNANI_API_KEY}
            self.model = "evon-v3.5"
        else:
            self.url = "https://api.groq.com/openai/v1/chat/completions"
            self.headers = {"Authorization": f"Bearer {settings.GROQ_API_KEY}"}
            self.model = settings.GROQ_MODEL
        self.one_at_a_time = asyncio.Lock()  # Gnani's free plan runs one LLM request at a time

    async def _call_llm(self, prompt: str, system_prompt: str = None) -> str:
        prompt = redact(prompt)  # nothing sent to the model may hold a full Aadhaar number
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        payload = {"model": self.model, "messages": messages, "temperature": 0.1}
        if "json" in prompt.lower():
            payload["response_format"] = {"type": "json_object"}
        if self.provider == "gnani":
            payload["reasoning_effort"] = "none"
            payload["max_tokens"] = 4000
        elif "gpt-oss" in self.model:
            payload["reasoning_effort"] = "low"
            payload["include_reasoning"] = False

        async with self.one_at_a_time, httpx.AsyncClient() as client:
            for attempt in range(3):
                try:
                    response = await client.post(self.url, headers=self.headers, json=payload, timeout=45)
                except Exception as e:
                    print(f"Connection error to {self.provider}: {e}")
                    return ""
                if response.status_code == 200:
                    return response.json()["choices"][0]["message"]["content"]
                if response.status_code != 429 or attempt == 2:
                    break
                await asyncio.sleep(2 * (attempt + 1))  # rate limited: wait and retry
        print(f"{self.provider} LLM error ({response.status_code}): {response.text}")
        return ""

    async def extract_profile(self, transcript: str, existing_profile: dict = None, asked: str = None) -> dict:
        prompt = f"""
        You are an AI caseworker assistant. The user is having a voice conversation with you to build and refine their profile.
        
        Existing Profile:
        {json.dumps(existing_profile or {})}
        
        User statement: "{transcript}"
        {f'The assistant had just asked: "{asked}" A short answer such as "yes", "no" or a number answers that question.' if asked else ''}
        
        Extract the following fields in English:
        name, age, gender, state, district, occupation, education, annual_income, caste_category, parent_occupation, disability_status, disability_percent, owns_farmland, income_tax_payer, pf_member, child_in_school, mobile_number
        
        Rules:
        1. Contextual Corrections: If the user corrects or updates any info (e.g. "actually my name is Manoj", "no I am 22, not 20", "change my state to Karnataka"), modify that field to the new value.
        2. Field Preservation: Do not set existing fields to null unless explicitly contradicted or requested. If not mentioned and not in the Existing Profile, set to null.
        3. Standardize key fields in English:
           - "occupation": Standardize as "Farmer" (if kisan/rythu/farming), "Student", "Unemployed", "Professional", etc.
           - "state": Standardize as "Andhra Pradesh", "Telangana", "Uttar Pradesh", "Karnataka", "Maharashtra", etc.
           - "caste_category": Standardize as "SC", "ST", "OBC", "General", etc.
           - "disability_status": Standardize as "Physically Handicapped", "Yes", or "No".
           - "annual_income": Standardize as a clean integer number if possible (e.g. 300000).
           - "education": the class or course being studied, such as "9th", "12th", "Diploma", "Undergraduate".
           - "owns_farmland", "income_tax_payer" (anyone in the family), "pf_member" (PF, ESI or NPS account), "child_in_school" (a child in Class 1 to 12): "Yes" or "No", only if the user said so.
           - "annual_income" is for the whole year: multiply a monthly amount by 12.
           - "mobile_number": Extract a 10-digit phone number if mentioned.
           
        Return ONLY a raw JSON object containing these keys. Do not include markdown code blocks.
        """
        response_text = await self._call_llm(prompt)
        try:
            # Clean JSON string if LLM returned markdown blocks
            text = response_text.replace('```json', '').replace('```', '').strip()
            return json.loads(text)
        except Exception as e:
            print("Error parsing profile:", e)
            return {}

    async def translate_text(self, text: str, target_language: str) -> str:
        if not target_language or target_language.lower().startswith("en"):
            return text
        prompt = f"""
        Translate the following text into the target language. Keep the original formatting, bullet points, numbers, and styling (like markdown bolding or stars). Do not add any conversational filler, explanations, or quotes. Just return the raw translation.
        
        Target Language Code/Name: {target_language}
        Text to translate:
        {text}
        """
        translated = await self._call_llm(prompt)
        if not translated:
            return text
        return translated.strip()

    async def translate_many(self, texts: list[str], target_language: str) -> list[str]:
        """Translates a list in one request, to stay inside Groq rate limits."""
        if not texts or not target_language or target_language.lower().startswith("en"):
            return texts
        prompt = f"""
        Translate every string in this JSON array into {target_language}. Keep numbers, ₹ amounts and names accurate.
        Return EXACTLY a JSON object {{"translations": [...]}} with the same number of items in the same order.
        {json.dumps(texts, ensure_ascii=False)}
        """
        try:
            out = json.loads(await self._call_llm(prompt)).get("translations", [])
            if len(out) == len(texts) and all(isinstance(t, str) for t in out):
                return out
        except Exception as e:
            print("Error parsing translations:", e)
        return texts

gemini_client = GeminiClient()
