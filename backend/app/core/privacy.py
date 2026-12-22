"""Keeps full Aadhaar numbers out of the database and the AI model. Only the last 4 digits are kept."""
import re

# 12 digits, possibly spaced or hyphenated. \d also matches Devanagari, Telugu and other digits.
# A leading + means a phone number with its country code.
AADHAAR = re.compile(r"(?<![\d+])\d(?:[\s-]?\d){11}(?!\d)")
MASKED = re.compile(r"XXXX XXXX (\d{4})")

def redact(text: str) -> str:
    return AADHAAR.sub(lambda m: "XXXX XXXX " + re.sub(r"\D", "", m.group())[-4:], text)

def last4(text: str):
    """The last 4 digits of an already redacted Aadhaar number in the text, if there is one."""
    found = MASKED.search(text)
    return found.group(1) if found else None

def scrub_profile(profile: dict) -> dict:
    clean = {k: redact(v) if isinstance(v, str) and k != "mobile_number" else v for k, v in profile.items()}
    full = str(profile.get("aadhaar_number") or "")
    digits = re.sub(r"\D", "", full or str(clean.get("aadhaar_last4") or ""))
    clean.pop("aadhaar_number", None)
    if digits:
        clean["aadhaar_last4"] = digits[-4:]
    elif "aadhaar_last4" in clean:
        clean["aadhaar_last4"] = ""
    return clean
