import axios from "axios";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let supabase: SupabaseClient | null = null;

export function getSupabase() {
  // Created on first use, in the browser only. sessionStorage logs the user out when the tab closes,
  // which matters on shared computers because profiles hold personal details.
  supabase ??= createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { storage: window.sessionStorage } },
  );
  return supabase;
}

async function accessToken(): Promise<string> {
  const { data } = await getSupabase().auth.getSession();
  if (!data.session) throw new Error("Please log in again.");
  return data.session.access_token;
}

export async function signOut() {
  await getSupabase().auth.signOut({ scope: "local" });
}

export const api = axios.create({
  baseURL: `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/v1`,
});

api.interceptors.request.use(async (config) => {
  config.headers.Authorization = `Bearer ${await accessToken()}`;
  return config;
});

// A plain link cannot send the sign-in token, so fetch the PDF and then save it
export async function downloadDraftPdf(schemeId: string) {
  const res = await api.get("/schemes/pdf-draft", { params: { scheme_id: schemeId }, responseType: "blob" });
  const url = URL.createObjectURL(res.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `draft_${schemeId}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
