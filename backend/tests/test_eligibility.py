"""Run from the backend folder: python -m unittest discover tests"""
import unittest
from app.services.eligibility import match, evaluate, number, occupation, level, caste, RULES, QUESTIONS
from app.data.schemes import BY_ID, SCHEMES

def status(scheme, **profile):
    return evaluate(BY_ID[scheme], profile)["status"]

class Reading(unittest.TestCase):
    def test_money(self):
        self.assertEqual(number("1.5 lakh"), 150000)
        self.assertEqual(number("1,50,000"), 150000)
        self.assertEqual(number("12000 per month"), 144000)
        self.assertIsNone(number("Not specified"))

    def test_words(self):
        self.assertEqual(occupation("Unemployed"), "unemployed")
        self.assertEqual(occupation("Agricultural labourer"), "farmer")
        self.assertEqual(caste("BC 2A"), "obc")
        self.assertEqual(level("B.Tech"), 13)
        self.assertEqual(level("Class 9"), 9)
        self.assertEqual(level("12th pass"), "unsure")

class Rules(unittest.TestCase):
    def test_every_scheme_has_rules_and_questions(self):
        self.assertEqual(set(RULES), {s["id"] for s in SCHEMES})
        for rules in RULES.values():
            for field, _ in rules:
                self.assertIn(field, QUESTIONS)

    def test_pm_kisan(self):
        p = dict(occupation="Farmer", owns_farmland="Yes", income_tax_payer="No")
        self.assertEqual(status("pm_kisan_2026", **p), "eligible")
        self.assertEqual(status("pm_kisan_2026", **{**p, "income_tax_payer": "Yes"}), "not_eligible")
        self.assertEqual(status("pm_kisan_2026", occupation="Farmer"), "need_info")

    def test_pension_age_and_income_edges(self):
        p = dict(occupation="Driver", age=40, annual_income=180000, income_tax_payer="No", pf_member="No")
        self.assertEqual(status("pm_shram_yogi_2026", **p), "eligible")
        self.assertEqual(status("pm_shram_yogi_2026", **{**p, "age": 41}), "not_eligible")
        self.assertEqual(status("pm_shram_yogi_2026", **{**p, "annual_income": 180001}), "not_eligible")

    def test_state_and_category(self):
        p = dict(occupation="Student", caste_category="OBC", education="BA", annual_income=90000)
        self.assertEqual(status("karnataka_vidyasiri_2026", state="Karnataka", **p), "eligible")
        self.assertEqual(status("karnataka_vidyasiri_2026", state="Kerala", **p), "not_eligible")
        self.assertEqual(status("karnataka_vidyasiri_2026", state="Karnataka", **{**p, "annual_income": 200000}), "check")
        self.assertEqual(status("post_matric_sc_2026", **p), "not_eligible")

    def test_nothing_known_means_no_claims(self):
        shown, ruled_out, ask = match({})
        self.assertEqual((shown, ruled_out, ask), ([], [], "state"))

    def test_questions_move_on_and_can_be_skipped(self):
        _, _, ask = match({"state": "Telangana"})
        self.assertEqual(ask, "occupation")
        _, _, ask = match({"state": "Telangana"}, skip={"occupation"})
        self.assertNotEqual(ask, "occupation")

    def test_farmer_is_not_asked_student_questions(self):
        profile = dict(state="Telangana", occupation="Farmer", age=42, annual_income=150000)
        seen = set()
        while (ask := match(profile, skip=seen)[2]):
            seen.add(ask)
        self.assertNotIn("education", seen)
        self.assertNotIn("caste_category", seen)
        self.assertIn("owns_farmland", seen)

class NewStates(unittest.TestCase):
    def test_women_schemes(self):
        p = dict(state="Maharashtra", gender="Female", age=30, annual_income=200000, income_tax_payer="No")
        self.assertEqual(status("mh_ladki_bahin", **p), "eligible")
        self.assertEqual(status("mh_ladki_bahin", **{**p, "gender": "Male"}), "not_eligible")
        self.assertEqual(status("wb_annapurna", state="West Bengal", gender="महिला", age=24), "not_eligible")
        self.assertEqual(status("tn_magalir_thittam", state="Tamil Nadu", gender="F", age=70, annual_income=100000), "eligible")

    def test_closed_schemes_are_not_listed(self):
        shown, ruled_out, _ = match({"state": "West Bengal", "gender": "female", "age": 30})
        self.assertFalse([r["id"] for r in shown + ruled_out if r["closed"]])

    def test_closed_to_new_people(self):
        for key in ("tn_magalir_thittam", "mh_ladki_bahin", "wb_annapurna"):
            self.assertTrue(evaluate(BY_ID[key], {})["closed"])

    def test_insurance_ages(self):
        self.assertEqual(status("pm_suraksha_bima", age=70), "eligible")
        self.assertEqual(status("pm_jeevan_jyoti_bima", age=51), "not_eligible")

if __name__ == "__main__":
    unittest.main()
