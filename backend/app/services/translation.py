"""Puts English text into the person's language. The result is remembered to save credits."""
from app.services.ai.gemini import gemini_client

LANGUAGES = {"hi-IN": "Hindi", "te-IN": "Telugu", "ta-IN": "Tamil", "kn-IN": "Kannada",
             "ml-IN": "Malayalam", "mr-IN": "Marathi", "gu-IN": "Gujarati", "bn-IN": "Bengali"}
_cache: dict[tuple[str, str], str] = {}

async def translate(texts: list[str], code: str | None) -> list[str]:
    language = LANGUAGES.get(code or "")
    if not language:
        return texts
    todo = list(dict.fromkeys(t for t in texts if t and (language, t) not in _cache))
    batch, size = [], 0
    for t in todo + [None]:
        # Small batches, so a long reply is not cut off by the model's length limit
        if batch and (t is None or size + len(t) > 1500):
            out = await gemini_client.translate_many(batch, language)
            if out is not batch:  # the same list back means translation failed
                _cache.update({(language, a): b for a, b in zip(batch, out)})
            batch, size = [], 0
        if t is not None:
            batch.append(t)
            size += len(t)
    if len(_cache) > 5000:
        kept = [_cache.get((language, t), t) for t in texts]
        _cache.clear()
        return kept
    return [_cache.get((language, t), t) for t in texts]
