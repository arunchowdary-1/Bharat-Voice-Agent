"""Who qualifies, decided by plain code. The AI model is never asked.

Each rule looks at one profile field and answers True, False or UNSURE.
A missing field means the rule cannot be answered yet, which becomes a follow-up question.
"""
import datetime
import re
from app.data.schemes import SCHEMES

UNSURE = "unsure"
EMPTY = {"", "none", "null", "not specified", "unknown", "na", "n/a"}
IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))

# ---------- reading profile values ----------

def text(value):
    s = str(value).strip().lower() if value is not None else ""
    return None if s in EMPTY else s

def yes_no(value):
    s = text(value)
    if s is None:
        return None
    if s in ("no", "n", "false", "0", "नहीं", "ना") or s.startswith("no "):
        return False
    if s in ("yes", "y", "true", "1", "हाँ", "हां") or s.startswith("yes ") or "disab" in s or "handicap" in s:
        return True
    return UNSURE

def number(value):
    """Rupees or years from 150000, "1,50,000", "1.5 lakh" or "15000 per month"."""
    s = text(value)
    if s is None:
        return None
    s = s.replace(",", "").replace("₹", "")
    found = re.search(r"\d+(\.\d+)?", s)
    if not found:
        return UNSURE
    n = float(found.group())
    if re.search(r"lakh|lac|लाख", s):
        n *= 100000
    elif re.search(r"thousand|हज़ार|हजार|\dk\b", s):
        n *= 1000
    if re.search(r"month|महीन", s):
        n *= 12
    return n

STATES = {"telangana": "telangana", "तेलंगाना": "telangana", "తెలంగాణ": "telangana",
          "andhra pradesh": "andhra pradesh", "andhra": "andhra pradesh", "ap": "andhra pradesh", "आंध्र प्रदेश": "andhra pradesh", "ఆంధ్రప్రదేశ్": "andhra pradesh",
          "uttar pradesh": "uttar pradesh", "up": "uttar pradesh", "उत्तर प्रदेश": "uttar pradesh",
          "tamil nadu": "tamil nadu", "tamilnadu": "tamil nadu", "தமிழ்நாடு": "tamil nadu", "तमिलनाडु": "tamil nadu",
          "west bengal": "west bengal", "bengal": "west bengal", "পশ্চিমবঙ্গ": "west bengal", "पश्चिम बंगाल": "west bengal",
          "maharashtra": "maharashtra", "महाराष्ट्र": "maharashtra",
          "karnataka": "karnataka", "कर्नाटक": "karnataka", "ಕರ್ನಾಟಕ": "karnataka"}

def gender(value):
    s = text(value)
    if s is None:
        return None
    if s.startswith(("f", "wom", "trans")) or s in ("महिला", "स्त्री", "பெண்", "মহিলা"):
        return "woman"
    if s.startswith(("m", "boy")) or s in ("पुरुष", "ஆண்", "পুরুষ"):
        return "man"
    return UNSURE

def state(value):
    s = text(value)
    return STATES.get(s, s) if s else None

def occupation(value):
    s = text(value)
    if s is None:
        return None
    for kind, words in [("student", "student|studying|छात्र|विद्यार्थी"),
                        ("farmer", "farm|kisan|agricultur|cultivat|किसान"),
                        ("unemployed", "unemploy|no job|jobless"),
                        ("worker", "unorgani|labou?r|driver|domestic|maid|vendor|hawker|worker|mason|tailor|weaver|rickshaw|construction|cook|मजदूर"),
                        ("salaried", "government|govt|teacher|engineer|doctor|lawyer|officer|salaried|professional|manager|clerk")]:
        if re.search(words, s):
            return kind
    return UNSURE

def caste(value):
    s = text(value)
    if s is None:
        return None
    s = s.replace(".", "")
    if re.search(r"\bsc\b|scheduled caste", s):
        return "sc"
    if re.search(r"\bst\b|scheduled tribe", s):
        return "st"
    if re.search(r"obc|backward|\bbc\b|\b(2a|2b|3a|3b)\b|category 1", s):
        return "obc"
    if re.search(r"general|open|forward|\boc\b|ews", s):
        return "general"
    return UNSURE

def level(value):
    """Current class as a number; college counts as 13."""
    s = text(value)
    if s is None:
        return None
    if re.search(r"pass|complet|dropout|jee|neet", s):
        return UNSURE  # finished or preparing: the current class is not known
    s = s.replace(".", "")
    if re.search(r"graduat|degree|college|diploma|btech|\bbe\b|\bba\b|bsc|bcom|mbbs|\biti\b|\bma\b|msc|mtech|mba|phd|bachelor|master|engineering", s):
        return 13
    if re.search(r"intermediate|\bpuc\b", s):
        return 11
    found = re.search(r"\b(1[0-2]|[1-9])(st|nd|rd|th)?\b", s)
    return int(found.group(1)) if found else UNSURE

# ---------- rules ----------
# A rule is (field, test). The test gets the profile and returns (True | False | UNSURE | None, sentence).

def in_state(name):
    def test(p):
        s = state(p.get("state"))
        if s is None:
            return None, ""
        return (True, f"you live in {name.title()}") if s == name else (False, f"This scheme is only for people in {name.title()}.")
    return "state", test

def income_up_to(limit, check_from=None):
    """check_from: above this but within the limit, the exact rule depends on something we don't ask."""
    def test(p):
        n = number(p.get("annual_income"))
        if n is None:
            return None, ""
        if n is UNSURE:
            return UNSURE, "Check your family income on your income certificate."
        if n > limit:
            return False, f"Family income must be ₹{limit:,.0f} a year or less."
        if check_from and n > check_from:
            return UNSURE, f"Above ₹{check_from:,.0f} it depends on your category or area."
        return True, f"family income is within ₹{limit:,.0f} a year"
    return "annual_income", test

def category(*allowed, unsure=()):
    def test(p):
        c = caste(p.get("caste_category"))
        if c is None:
            return None, ""
        names = ", ".join(a.upper() for a in allowed)
        if c in allowed:
            return True, f"your category is {c.upper()}"
        if c is UNSURE or c in unsure:
            return UNSURE, "Check that your category is covered."
        return False, f"This scheme is for {names} students."
    return "caste_category", test

def is_student(p):
    o = occupation(p.get("occupation"))
    if o is None:
        return None, ""
    if o == "student":
        return True, "you are a student"
    if o in ("unemployed", UNSURE):
        return UNSURE, "You must be studying now."
    return False, "This scheme is for students."

def studying(low, high, wanted):
    def test(p):
        n = level(p.get("education"))
        if n is None:
            return None, ""
        if n is UNSURE:
            return UNSURE, f"You must be studying in {wanted} now."
        return (True, f"you study in {wanted}") if low <= n <= high else (False, f"This scheme is for {wanted}.")
    return "education", test

def answer(field, wanted, yes_text, no_text):
    def test(p):
        a = yes_no(p.get(field))
        if a is None:
            return None, ""
        if a is UNSURE:
            return UNSURE, no_text
        return (True, yes_text) if a is wanted else (False, no_text)
    return field, test

no_income_tax = answer("income_tax_payer", False, "no one in the family pays income tax", "Families that pay income tax are not covered.")
owns_land = answer("owns_farmland", True, "you own farmland", "You need farmland in your family's name.")

def farms(p):
    o = occupation(p.get("occupation"))
    if o == "farmer" or yes_no(p.get("owns_farmland")) is True:
        return True, "you farm"
    if o is None:
        return None, ""
    return (UNSURE, "This scheme is for farmer families.") if o is UNSURE else (False, "This scheme is for farmer families.")

def unorganised(p):
    o = occupation(p.get("occupation"))
    if o is None:
        return None, ""
    if o == "worker":
        return True, "you are an unorganised worker"
    if o in ("farmer", UNSURE):
        return UNSURE, "You must be an unorganised worker, such as a farm labourer."
    return False, "This pension is for unorganised workers."

def aged(low, high):
    def test(p):
        n = number(p.get("age"))
        if n is None:
            return None, ""
        if n is UNSURE:
            return UNSURE, f"Age must be {low} to {high}."
        return (True, f"your age is {n:.0f}") if low <= n <= high else (False, f"This is only for ages {low} to {high}." if high < 100 else f"You must be {low} or older.")
    return "age", test

def woman(p):
    g = gender(p.get("gender"))
    if g is None:
        return None, ""
    if g is UNSURE:
        return UNSURE, "This scheme is for women."
    return (True, "you are a woman") if g == "woman" else (False, "This scheme is for women.")

def disability_percent(p):
    n = number(p.get("disability_percent"))
    if n is None:
        return None, ""
    if n is UNSURE:
        return UNSURE, "The disability must be 40% or more."
    return (True, "your disability is 40% or more") if n >= 40 else (False, "The disability must be 40% or more.")

def school_child(p):
    n = level(p.get("education"))
    if occupation(p.get("occupation")) == "student" and isinstance(n, int) and n <= 12:
        return True, "you study in school"
    a = yes_no(p.get("child_in_school"))
    if a is None:
        return None, ""
    if a is True:
        return True, "a child in your family studies in Classes 1 to 12"
    return (UNSURE if a is UNSURE else False), "A child must be studying in Classes 1 to 12."

student = ("occupation", is_student)
college_or_11 = studying(11, 13, "Class 11 or above")

RULES = {
    "pm_kisan_2026": [("occupation", farms), owns_land, no_income_tax],
    "post_matric_sc_2026": [student, category("sc"), college_or_11, income_up_to(250000)],
    "up_post_matric_obc_2026": [in_state("uttar pradesh"), student, category("obc"), college_or_11, income_up_to(200000)],
    "national_handicapped_finance_2026": [
        student, answer("disability_status", True, "you have a disability", "This scheme is for students with disabilities."),
        ("disability_percent", disability_percent), college_or_11, income_up_to(250000)],
    "telangana_rythu_bharosa_2026": [in_state("telangana"), ("occupation", farms), owns_land],
    "karnataka_vidyasiri_2026": [
        in_state("karnataka"), student, category("obc", unsure=("sc", "st")),
        studying(13, 13, "college"), income_up_to(250000, check_from=100000)],
    "ap_amma_vodi_2026": [in_state("andhra pradesh"), ("child_in_school", school_child), income_up_to(144000, check_from=120000), no_income_tax],
    "national_merit_scholarship_2026": [student, studying(9, 12, "Class 9 to 12"), income_up_to(350000)],
    "pm_shram_yogi_2026": [
        ("occupation", unorganised), aged(18, 40), income_up_to(180000), no_income_tax,
        answer("pf_member", False, "you are not in EPF, ESIC or NPS", "Members of EPF, ESIC or NPS cannot join.")],
    "atal_pension_yojana": [aged(18, 40), no_income_tax],
    "pm_suraksha_bima": [aged(18, 70)],
    "pm_jeevan_jyoti_bima": [aged(18, 50)],
    "tn_magalir_thittam": [in_state("tamil nadu"), ("gender", woman), aged(21, 120), income_up_to(250000)],
    "wb_annapurna": [in_state("west bengal"), ("gender", woman), aged(25, 60)],
    "mh_ladki_bahin": [in_state("maharashtra"), ("gender", woman), aged(21, 65), income_up_to(250000), no_income_tax],
}

# Asked in this order, one at a time
QUESTIONS = {
    "state": "Which state do you live in?",
    "gender": "Are you a woman or a man?",
    "occupation": "What work do you do? For example: farmer, student or daily wage worker.",
    "age": "How old are you?",
    "annual_income": "About how much does your family earn in a year?",
    "caste_category": "What is your category: SC, ST, OBC or General? You can say skip.",
    "education": "Which class or course are you studying now?",
    "owns_farmland": "Does your family own farmland?",
    "child_in_school": "Is any child in your family studying in Class 1 to 12?",
    "income_tax_payer": "Does anyone in your family pay income tax?",
    "pf_member": "Do you have a PF, ESI or NPS account from your work?",
    "disability_status": "Do you have a disability?",
    "disability_percent": "What percentage of disability is written on your certificate?",
}

def closes_info(scheme):
    closed = bool(scheme.get("no_new")) or bool(scheme["closes"]) and datetime.date.fromisoformat(scheme["closes"]) < datetime.datetime.now(IST).date()
    note = scheme["deadline_note"]
    if scheme["closes"]:
        day = datetime.date.fromisoformat(scheme["closes"]).strftime("%d %B %Y")
        label = f"Closed on {day}. Check the portal for the next round." if closed else f"Apply by {day}."
        label = f"{label} {note}." if note else label
    else:
        label = note
    return {"closed": closed, "application_deadline": label}

def public(scheme):
    return {**scheme, **closes_info(scheme)}

def evaluate(scheme, profile):
    passed, failed, unsure, missing = [], [], [], []
    for field, test in RULES[scheme["id"]]:
        result, sentence = test(profile)
        if result is None:
            missing.append(field)
        elif result is UNSURE:
            unsure.append(sentence)
        else:
            (passed if result else failed).append(sentence)
    if failed:
        status, reason = "not_eligible", failed[0]
    elif missing:
        status = "need_info"
        reason = "So far: " + "; ".join(passed) + ". A few more details are needed." if passed else "More details are needed."
    else:
        status = "check" if unsure else "eligible"
        reason = " ".join((["You match: " + "; ".join(passed) + "."] if passed else []) + unsure)
    return {**public(scheme), "status": status, "eligibility_reason": reason,
            "missing": [f for f in QUESTIONS if f in missing], "passed": len(passed)}

def match(profile, skip=()):
    """Returns (schemes worth showing, schemes ruled out, the next field to ask about or None). Closed schemes are left out."""
    results = [r for r in (evaluate(s, profile) for s in SCHEMES) if not r["closed"]]
    order = {"eligible": 0, "check": 1, "need_info": 2}
    shown = [r for r in results if r["status"] in ("eligible", "check") or (r["status"] == "need_info" and r["passed"])]
    shown.sort(key=lambda r: (order[r["status"]], -r["passed"]))
    ruled_out = [r for r in results if r["status"] == "not_eligible"]
    # Only ask what could still change a result for a scheme that is open
    wanted = {f for r in results if r["status"] == "need_info" for f in r["missing"]}
    ask = next((f for f in QUESTIONS if f in wanted and f not in skip), None)
    return shown, ruled_out, ask
