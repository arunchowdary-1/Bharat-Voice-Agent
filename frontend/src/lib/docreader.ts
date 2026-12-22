/* Reads a photo of a certificate inside the browser. The photo and its text are never sent anywhere;
   only the few details the person confirms are saved. */

export type Found = Record<string, string>;

const DIGITS = /[०-९]/g;

export function findDetails(raw: string): Found {
  const text = raw.replace(DIGITS, d => String(d.charCodeAt(0) - 0x966)).replace(/[ \t]+/g, " ");
  const found: Found = {};

  // The first believable amount shortly after the word "income"
  const income = /(?:income|आय|उत्पन्न)[^\d]{0,80}?(\d{1,2}(?:,\d{2})*,\d{3}|\d{4,7})(?!\d)/i.exec(text);
  if (income) found.annual_income = income[1].replace(/,/g, "");

  if (/scheduled\s+caste|अनुसूचित\s+जाति/i.test(text)) found.caste_category = "SC";
  else if (/scheduled\s+tribe|अनुसूचित\s+जनजाति/i.test(text)) found.caste_category = "ST";
  else if (/other\s+backward|backward\s+class|\bOBC\b|पिछड़ा\s+वर्ग/i.test(text)) found.caste_category = "OBC";

  if (/disabilit|divyang|विकलांग|दिव्यांग/i.test(text)) {
    found.disability_status = "Yes";
    const percent = /(\d{1,3})\s*(?:%|percent|per cent|प्रतिशत)/i.exec(text);
    if (percent && Number(percent[1]) <= 100) found.disability_percent = percent[1];
  }

  const state = /government\s+of\s+(telangana|andhra pradesh|uttar pradesh|karnataka|tamil\s?nadu|west bengal|maharashtra)/i.exec(text);
  if (state) found.state = state[1].toLowerCase().replace("tamilnadu", "tamil nadu").replace(/\b\w/g, c => c.toUpperCase());

  return found;
}

export async function readDocument(file: File, onProgress: (percent: number) => void): Promise<Found> {
  // Loaded only when used; the reader and its language files are a large download the first time
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["eng", "hin"], 1, {
    logger: m => { if (m.status === "recognizing text") onProgress(Math.round(m.progress * 100)); },
  });
  try {
    const { data } = await worker.recognize(file);
    return findDetails(data.text);
  } finally {
    await worker.terminate();
  }
}
