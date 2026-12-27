import path from "node:path";
import { PDFParse } from "pdf-parse";

export type SummarySeverity = "critical" | "moderate" | "normal";
export type SummaryLocale = "en-IN" | "gu-IN" | "hi-IN";

export interface SummaryFinding {
  label: string;
  observed: string;
  severity: SummarySeverity;
  explanation: string;
}

export interface DocumentSummaryResult {
  fileName: string;
  severity: SummarySeverity;
  headline: string;
  plainSummary: string;
  findings: SummaryFinding[];
  medications: string[];
  smallActions: string[];
  disclaimer: string;
  extractedPreview: string;
}

const MAX_DECODED_BYTES = 8 * 1024 * 1024; // 8 MB

function getTesseractCachePath(): string {
  // Always keep OCR language data inside the D: drive workspace, never C:
  return path.resolve(process.cwd(), ".tesseract-cache");
}

export async function extractDocumentText(params: {
  fileName: string;
  mimeType?: string;
  contentBase64: string;
}): Promise<string> {
  const { fileName, mimeType = "", contentBase64 } = params;
  const cleanedB64 = contentBase64.includes(",")
    ? contentBase64.split(",").pop() ?? ""
    : contentBase64;
  const buffer = Buffer.from(cleanedB64, "base64");

  if (buffer.length === 0) {
    throw new Error("EMPTY_FILE");
  }
  if (buffer.length > MAX_DECODED_BYTES) {
    throw new Error("FILE_TOO_LARGE");
  }

  const ext = path.extname(fileName).toLowerCase();
  const mime = mimeType.toLowerCase();

  if (ext === ".pdf" || mime === "application/pdf") {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return (result.text ?? "").trim();
    } finally {
      await parser.destroy().catch(() => undefined);
    }
  }

  if (
    [".png", ".jpg", ".jpeg", ".webp", ".bmp"].includes(ext) ||
    mime.startsWith("image/")
  ) {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng", 1, {
      cachePath: getTesseractCachePath(),
    });
    try {
      const { data } = await worker.recognize(buffer);
      return (data.text ?? "").trim();
    } finally {
      await worker.terminate().catch(() => undefined);
    }
  }

  // Plain text / CSV / JSON / HL7-text fallback
  return buffer.toString("utf8").trim();
}

const LOCALE_COPY: Record<
  SummaryLocale,
  {
    headlines: Record<SummarySeverity, string>;
    summaryPrefix: Record<SummarySeverity, string>;
    noNumbersFound: string;
    disclaimer: string;
    medPrefix: string;
    freqMap: Record<string, string>;
    tips: Record<SummarySeverity, string[]>;
  }
> = {
  "en-IN": {
    headlines: {
      critical: "Critical attention needed — please contact a doctor promptly",
      moderate: "Moderate findings — follow up with your doctor soon",
      normal: "Looks reassuring / within normal range",
    },
    summaryPrefix: {
      critical:
        "This document contains values or terms that need urgent medical review. Please do not wait — contact your doctor or emergency desk right away.",
      moderate:
        "Some values or prescription notes need routine medical follow-up, even though they do not look immediately life-threatening.",
      normal:
        "The measurements we found in this document look steady and within typical healthy limits.",
    },
    noNumbersFound:
      "We read your document text, though no standard lab numbers were matched. Share the full document with your doctor for a complete review.",
    disclaimer:
      "This is a plain-language helper summary for understanding only — not a medical diagnosis.",
    medPrefix: "Medicine note",
    freqMap: {
      OD: "once a day",
      BD: "twice a day",
      TDS: "three times a day",
      QID: "four times a day",
      HS: "at bedtime",
      SOS: "only when needed",
    },
    tips: {
      critical: [
        "Reach out to your doctor or nearest emergency desk immediately and carry this report with you.",
        "Avoid heavy exertion or driving yourself if you feel dizzy, breathless, or unwell.",
        "Do not take extra doses or new medicines without a clinician's guidance.",
      ],
      moderate: [
        "Drink enough water through the day unless your doctor advised fluid limits.",
        "Take prescribed medicines on schedule (with food if instructed) and note any side effects.",
        "Schedule a routine follow-up visit and eat balanced, home-cooked meals with less excess salt and sugar.",
      ],
      normal: [
        "Keep up steady hydration, regular sleep, and 20–30 minutes of gentle daily movement.",
        "Continue any prescribed routine care and keep this document saved for your next check-up.",
      ],
    },
  },
  "gu-IN": {
    headlines: {
      critical: "તાત્કાલિક તબીબી ધ્યાન જરૂરી છે — તરત ડૉક્ટરનો સંપર્ક કરો",
      moderate: "મધ્યમ તારણો — ટૂંક સમયમાં તમારા ડૉક્ટરને બતાવો",
      normal: "સામાન્ય અને સંતોષકારક સ્થિતિ",
    },
    summaryPrefix: {
      critical:
        "આ દસ્તાવેજમાં એવા મૂલ્યો કે શબ્દો છે જેની તાત્કાલિક ડૉક્ટર દ્વારા તપાસ જરૂરી છે. વિલંબ કર્યા વિના ડૉક્ટર અથવા ઇમરજન્સી ડેસ્કનો સંપર્ક કરો.",
      moderate:
        "કેટલાક મૂલ્યો અથવા દવાની નોંધો માટે નિયમિત ફોલો-અપ જરૂરી છે, પરંતુ હાલમાં તાત્કાલિક ગંભીર સંકેત દેખાતા નથી.",
      normal:
        "આ દસ્તાવેજમાં મળેલા માપ સામાન્ય અને તંદુરસ્ત મર્યાદામાં દેખાય છે.",
    },
    noNumbersFound:
      "તમારો દસ્તાવેજ વાંચવામાં આવ્યો છે, પરંતુ સ્ટાન્ડર્ડ લેબ આંકડા મળ્યા નથી. સંપૂર્ણ સમજ માટે ડૉક્ટરને બતાવો.",
    disclaimer:
      "આ માત્ર સરળ સમજ માટેનો સારાંશ છે — તે તબીબી નિદાન નથી.",
    medPrefix: "દવાની નોંધ",
    freqMap: {
      OD: "દિવસમાં એકવાર",
      BD: "દિવસમાં બે વાર",
      TDS: "દિવસમાં ત્રણ વાર",
      QID: "દિવસમાં ચાર વાર",
      HS: "રાત્રે સૂતી વખતે",
      SOS: "જરૂર પડે ત્યારે જ",
    },
    tips: {
      critical: [
        "આ રિપોર્ટ સાથે તરત જ તમારા ડૉક્ટર અથવા નજીકના ઇમરજન્સી વિભાગનો સંપર્ક કરો.",
        "જો ચક્કર કે શ્વાસની તકલીફ હોય તો જાતે વાહન ચલાવશો નહીં અને આરામ કરો.",
        "ડૉક્ટરની સલાહ વિના વધારાની દવા કે ડોઝ લેશો નહીં.",
      ],
      moderate: [
        "દિવસ દરમિયાન પૂરતું પાણી પીઓ (જો ડૉક્ટરે મર્યાદા ન કહી હોય તો).",
        "લખેલી દવાઓ સમયસર લો અને કોઈ અસર થાય તો ડૉક્ટરને જણાવો.",
        "ઓછા મીઠા-ખાંડ સાથે સંતુલિત ઘરનું ભોજન લો અને ફોલો-અપ મુલાકાત નક્કી કરો.",
      ],
      normal: [
        "પૂરતું પાણી, નિયમિત ઊંઘ અને રોજ 20–30 મિનિટ હળવી ચાલ ચાલુ રાખો.",
        "આગળના ચેક-અપ માટે આ દસ્તાવેજ સાચવી રાખો.",
      ],
    },
  },
  "hi-IN": {
    headlines: {
      critical: "तत्काल ध्यान देने की ज़रूरत — कृपया तुरंत डॉक्टर से मिलें",
      moderate: "मध्यम संकेत — जल्द अपने डॉक्टर से फ़ॉलो-अप करें",
      normal: "सामान्य और संतोषजनक परिणाम",
    },
    summaryPrefix: {
      critical:
        "इस दस्तावेज़ में कुछ ऐसे मान या शब्द हैं जिनकी तुरंत डॉक्टर द्वारा जांच ज़रूरी है। कृपया देर न करें और तुरंत डॉक्टर या इमरजेंसी डेस्क से संपर्क करें।",
      moderate:
        "कुछ मानों या दवा के निर्देशों के लिए नियमित डॉक्टर फ़ॉलो-अप ज़रूरी है, हालांकि तत्काल गंभीर खतरा नहीं दिखता।",
      normal:
        "इस दस्तावेज़ में पाए गए मान सामान्य और स्वस्थ सीमा के भीतर दिखते हैं।",
    },
    noNumbersFound:
      "दस्तावेज़ पढ़ा गया, लेकिन मानक लैब संख्याएँ नहीं मिलीं। पूरी समीक्षा के लिए इसे अपने डॉक्टर को दिखाएं।",
    disclaimer:
      "यह केवल सरल समझ के लिए एक सहायक सारांश है — यह चिकित्सीय निदान नहीं है।",
    medPrefix: "दवा निर्देश",
    freqMap: {
      OD: "दिन में एक बार",
      BD: "दिन में दो बार",
      TDS: "दिन में तीन बार",
      QID: "दिन में चार बार",
      HS: "रात को सोते समय",
      SOS: "केवल ज़रूरत पड़ने पर",
    },
    tips: {
      critical: [
        "यह रिपोर्ट लेकर तुरंत अपने डॉक्टर या नजदीकी इमरजेंसी डेस्क पर जाएं।",
        "यदि चक्कर या सांस लेने में तकलीफ हो तो आराम करें और खुद गाड़ी न चलाएं।",
        "डॉक्टर की सलाह के बिना कोई अतिरिक्त खुराक या नई दवा न लें।",
      ],
      moderate: [
        "दिन भर पर्याप्त पानी पिएं (जब तक डॉक्टर ने तरल सीमित न किया हो)।",
        "निर्धारित दवाएं समय पर लें और किसी भी लक्षण को नोट करें।",
        "कम नमक व चीनी वाला संतुलित घर का भोजन लें और फ़ॉलो-अप अपॉइंटमेंट लें।",
      ],
      normal: [
        "नियमित पानी, अच्छी नींद और रोज़ 20–30 मिनट की हल्की सैर जारी रखें।",
        "अगले चेक-अप के लिए इस दस्तावेज़ को संभालकर रखें।",
      ],
    },
  },
};

function maxSeverity(a: SummarySeverity, b: SummarySeverity): SummarySeverity {
  const rank: Record<SummarySeverity, number> = { normal: 0, moderate: 1, critical: 2 };
  return rank[a] >= rank[b] ? a : b;
}

export function analyzeMedicalText(params: {
  fileName: string;
  text: string;
  locale?: string | undefined;
}): DocumentSummaryResult {
  const locale: SummaryLocale =
    params.locale === "gu-IN" || params.locale === "hi-IN" ? params.locale : "en-IN";
  const copy = LOCALE_COPY[locale];
  const raw = params.text.trim();
  const findings: SummaryFinding[] = [];
  let overall: SummarySeverity = "normal";

  // 1. Critical keyword check
  if (/\b(acute\s*mi|myocardial\s*infarction|stroke|sepsis|critical|icu\s*admission|severe\s*bleeding)\b/i.test(raw)) {
    overall = maxSeverity(overall, "critical");
    findings.push({
      label: "Urgent Clinical Flag",
      observed: "High-priority clinical term detected",
      severity: "critical",
      explanation: "The document mentions an urgent medical term that requires prompt clinician review.",
    });
  }

  // 2. Haemoglobin (Hb)
  const hbMatch = raw.match(/\b(?:ha?emoglobin|hb)\b[^0-9]{0,16}(\d+(?:\.\d+)?)/i);
  if (hbMatch?.[1]) {
    const val = parseFloat(hbMatch[1]);
    let sev: SummarySeverity = "normal";
    let exp = "Red blood cell oxygen-carrying protein is in a typical range.";
    if (val < 8.5 || val > 18) {
      sev = "critical";
      exp = "Haemoglobin is markedly outside the safe range and needs prompt medical attention.";
    } else if (val < 12.0 || val > 16.5) {
      sev = "moderate";
      exp = "Haemoglobin is mildly outside the typical range (mild anaemia or elevated count).";
    }
    overall = maxSeverity(overall, sev);
    findings.push({ label: "Haemoglobin", observed: `${val} g/dL`, severity: sev, explanation: exp });
  }

  // 3. HbA1c
  const a1cMatch = raw.match(/\bhba1c\b[^0-9]{0,16}(\d+(?:\.\d+)?)/i);
  if (a1cMatch?.[1]) {
    const val = parseFloat(a1cMatch[1]);
    let sev: SummarySeverity = "normal";
    let exp = "3-month average blood sugar is in the normal range.";
    if (val >= 9.0) {
      sev = "critical";
      exp = "3-month average blood sugar is high and needs prompt diabetes management review.";
    } else if (val >= 5.7) {
      sev = "moderate";
      exp = "3-month average blood sugar is above normal (prediabetes or diabetes range).";
    }
    overall = maxSeverity(overall, sev);
    findings.push({ label: "HbA1c", observed: `${val}%`, severity: sev, explanation: exp });
  }

  // 4. Blood Glucose
  const gluMatch = raw.match(/\b(?:glucose|blood\s*sugar|fbs|ppbs|rbs)\b[^0-9]{0,16}(\d+(?:\.\d+)?)/i);
  if (gluMatch?.[1]) {
    const val = parseFloat(gluMatch[1]);
    let sev: SummarySeverity = "normal";
    let exp = "Blood sugar reading is within typical limits.";
    if (val > 250 || val < 55) {
      sev = "critical";
      exp = "Blood sugar is dangerously high or very low — contact a doctor immediately.";
    } else if (val > 140 || val < 70) {
      sev = "moderate";
      exp = "Blood sugar is mildly elevated or borderline low.";
    }
    overall = maxSeverity(overall, sev);
    findings.push({ label: "Blood Glucose", observed: `${val} mg/dL`, severity: sev, explanation: exp });
  }

  // 5. Blood Pressure
  const bpMatch = raw.match(/\b(?:bp|blood\s*pressure)\b[^0-9]{0,12}(\d{2,3})\s*\/\s*(\d{2,3})/i);
  if (bpMatch?.[1] && bpMatch?.[2]) {
    const sys = parseInt(bpMatch[1], 10);
    const dia = parseInt(bpMatch[2], 10);
    let sev: SummarySeverity = "normal";
    let exp = "Blood pressure is within a healthy range.";
    if (sys >= 180 || dia >= 120 || sys < 85) {
      sev = "critical";
      exp = "Blood pressure is in a hypertensive crisis or very low range — seek urgent care.";
    } else if (sys >= 130 || dia >= 85) {
      sev = "moderate";
      exp = "Blood pressure is mildly elevated and should be monitored with your clinician.";
    }
    overall = maxSeverity(overall, sev);
    findings.push({ label: "Blood Pressure", observed: `${sys}/${dia} mmHg`, severity: sev, explanation: exp });
  }

  // 6. Oxygen Saturation (SpO2)
  const spo2Match = raw.match(/\b(?:spo2|oxygen(?:\s*saturation)?)\b[^0-9]{0,12}(\d{2,3})\s*%?/i);
  if (spo2Match?.[1]) {
    const val = parseInt(spo2Match[1], 10);
    let sev: SummarySeverity = "normal";
    let exp = "Blood oxygen saturation is healthy.";
    if (val < 92) {
      sev = "critical";
      exp = "Blood oxygen is low (< 92%) — seek immediate medical evaluation.";
    } else if (val < 95) {
      sev = "moderate";
      exp = "Blood oxygen is slightly below optimal and should be re-checked.";
    }
    overall = maxSeverity(overall, sev);
    findings.push({ label: "Oxygen (SpO2)", observed: `${val}%`, severity: sev, explanation: exp });
  }

  // 7. Total Cholesterol
  const cholMatch = raw.match(/\b(?:total\s*cholesterol|cholesterol)\b[^0-9]{0,16}(\d+(?:\.\d+)?)/i);
  if (cholMatch?.[1]) {
    const val = parseFloat(cholMatch[1]);
    let sev: SummarySeverity = "normal";
    let exp = "Total cholesterol is within the desirable range.";
    if (val >= 260) {
      sev = "critical";
      exp = "Total cholesterol is markedly high — discuss heart-health management with your doctor.";
    } else if (val >= 200) {
      sev = "moderate";
      exp = "Total cholesterol is borderline or moderately elevated.";
    }
    overall = maxSeverity(overall, sev);
    findings.push({ label: "Cholesterol", observed: `${val} mg/dL`, severity: sev, explanation: exp });
  }

  // 8. Prescription / Medication lines
  const medications: string[] = [];
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (/\b(tab|tablet|cap|capsule|syrup|inj|mg|mcg|od|bd|tds|qid|sos)\b/i.test(line)) {
      let friendly = line;
      for (const [code, label] of Object.entries(copy.freqMap)) {
        friendly = friendly.replace(new RegExp(`\\b${code}\\b`, "gi"), `(${label})`);
      }
      medications.push(`${copy.medPrefix}: ${friendly.slice(0, 140)}`);
      if (medications.length >= 6) break;
    }
  }

  if (medications.length > 0 && overall === "normal" && findings.length === 0) {
    overall = "moderate";
  }

  const plainSummary =
    findings.length === 0 && medications.length === 0
      ? `${copy.summaryPrefix[overall]} ${copy.noNumbersFound}`
      : copy.summaryPrefix[overall];

  return {
    fileName: params.fileName,
    severity: overall,
    headline: copy.headlines[overall],
    plainSummary,
    findings,
    medications,
    smallActions: copy.tips[overall],
    disclaimer: copy.disclaimer,
    extractedPreview: raw.slice(0, 320),
  };
}
