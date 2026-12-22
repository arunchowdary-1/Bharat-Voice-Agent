export type Profile = Record<string, string | number | boolean | null | undefined>;

export interface Scheme {
  id: string;
  title: string;
  description?: string;
  benefits?: string;
  eligibility_reason?: string;
  required_documents?: string[];
  application_deadline?: string;
  source_url?: string;
  status?: "eligible" | "check" | "need_info";
  closed?: boolean;
  closes?: string | null;
  also_needed?: string[];
  last_checked?: string;
  source_type?: "official" | "other";
}

export interface Application {
  scheme_id: string;
  status: "saved" | "applied";
}

export const LANGUAGES = [
  { code: "hi-IN", name: "Hindi (हिन्दी)" },
  { code: "te-IN", name: "Telugu (తెలుగు)" },
  { code: "ta-IN", name: "Tamil (தமிழ்)" },
  { code: "kn-IN", name: "Kannada (ಕನ್ನಡ)" },
  { code: "ml-IN", name: "Malayalam (മലയാളം)" },
  { code: "mr-IN", name: "Marathi (मराठी)" },
  { code: "gu-IN", name: "Gujarati (ગુજરાતી)" },
  { code: "bn-IN", name: "Bengali (বাংলা)" },
  { code: "en-IN", name: "English" },
];

// The details almost every scheme needs; the progress bar counts these
export const CORE_FIELDS = [
  ["name", "Name"], ["age", "Age"], ["gender", "Gender"], ["state", "State"], ["district", "District"],
  ["occupation", "Occupation"], ["annual_income", "Family income a year (₹)"], ["caste_category", "Caste category"],
  ["mobile_number", "Mobile number"],
] as const;

// Only some schemes need these
export const EXTRA_FIELDS = [
  ["education", "Class or course now"], ["disability_status", "Disability (Yes or No)"], ["disability_percent", "Disability percentage"],
  ["owns_farmland", "Family owns farmland"], ["income_tax_payer", "Family pays income tax"], ["pf_member", "PF, ESI or NPS member"],
  ["child_in_school", "Child in Class 1 to 12"],
] as const;

export const PROFILE_FIELDS = [...CORE_FIELDS, ...EXTRA_FIELDS];

export const fieldLabel = (key: string) =>
  key === "aadhaar_last4" ? "Aadhaar (last 4 digits)" : key.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

export const filledCount = (profile: Profile | null) =>
  CORE_FIELDS.filter(([key]) => profile?.[key] !== undefined && profile[key] !== null && profile[key] !== "").length;
