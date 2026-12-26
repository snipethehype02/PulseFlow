import type { TFunction } from "i18next";
import { apiClient } from "./apiClient";
import { getAccessToken } from "./useAuth";
import type { FacilityReport } from "./queries/reports";

export type SupportedLoincCode =
  | "58410-2"
  | "24321-2"
  | "24331-1"
  | "4548-4"
  | "24325-3"
  | "1988-5"
  | "10839-9";
export type AssistantLocale = "en-IN" | "gu-IN" | "hi-IN";

export type SymptomKey =
  | "headache"
  | "fever"
  | "cough"
  | "stomach"
  | "dizziness"
  | "diabetes"
  | "bp"
  | "fatigue"
  | "allergy"
  | "backpain";

export type AssistantIntent =
  | { kind: "emergency" }
  | { kind: "medical_advice" }
  | { kind: "personal_report"; query: string }
  | { kind: "medlineplus_topic"; code: SupportedLoincCode }
  | { kind: "symptom_topic"; key: SymptomKey; searchTerm: string }
  | { kind: "greeting" }
  | { kind: "fallback" };

export interface MedlinePlusApiResponse {
  code: SupportedLoincCode;
  title: string;
  summary: string | null;
  url: string;
  attribution: string;
  source: "medlineplus" | "offline";
  cached: boolean;
}

export interface MedlinePlusTopicSearchResponse {
  term: string;
  title: string;
  summary: string | null;
  url: string;
  attribution: string;
  source: "medlineplus" | "offline";
  cached: boolean;
}

export interface AssistantReply {
  kind: AssistantIntent["kind"];
  text: string;
  title?: string;
  attribution?: string;
  linkUrl?: string;
  linkLabel?: string;
  offlineNote?: string;
  followUps?: string[];
}

const DEFAULT_URLS: Record<SupportedLoincCode, string> = {
  "58410-2": "https://medlineplus.gov/lab-tests/complete-blood-count-cbc/",
  "24321-2": "https://medlineplus.gov/lab-tests/basic-metabolic-panel-bmp/",
  "24331-1": "https://medlineplus.gov/lab-tests/cholesterol-levels/",
  "4548-4": "https://medlineplus.gov/lab-tests/hemoglobin-a1c-hba1c-test/",
  "24325-3": "https://medlineplus.gov/lab-tests/liver-function-tests/",
  "1988-5": "https://medlineplus.gov/lab-tests/c-reactive-protein-crp-test/",
  "10839-9": "https://medlineplus.gov/lab-tests/troponin-test/",
};

export function detectQuestionLocale(
  question: string,
  fallbackLocale: string
): AssistantLocale {
  if (/[\u0A80-\u0AFF]/.test(question)) return "gu-IN";
  if (/[\u0900-\u097F]/.test(question)) return "hi-IN";
  if (fallbackLocale === "gu-IN" || fallbackLocale === "hi-IN") {
    return fallbackLocale;
  }
  return "en-IN";
}

const EMERGENCY_PATTERNS: readonly RegExp[] = [
  /chest\s*pain|can't\s*breathe|cannot\s*breathe|trouble\s*breathing|shortness\s*of\s*breath|unconscious|severe\s*bleeding|heart\s*attack/i,
  /છાતીમાં\s*દુખાવો|છાતી\s*દુખ|શ્વાસ\s*લેવામાં|શ્વાસ\s*નથી|બેભાન|ભારે\s*રક્તસ્ત્રાવ/,
  /સીનેમાં\s*દુખાવો|સીને\s*મેં\s*દર્દ/,
  /सीने\s*में\s*दर्द|छाती\s*में\s*दर्द|सांस\s*लेने\s*में|सांस\s*नहीं|बेहोश|तेज\s*रक्तस्राव/,
];

const ADVICE_PATTERNS: readonly RegExp[] = [
  /\b(should\s+i\s+take|can\s+i\s+take|what\s+dose|dosage|prescribe|recommend\s+medicine|take\s+iron|take\s+medicine|take\s+tablets?)\b/i,
  /દવા\s*લઉં|દવા\s*લેવી\s*જોઈએ|ગોળી\s*લઉં|લેવી\s*જોઈએ|લેવું\s*જોઈએ|કેટલી\s*ગોળી|ડોઝ/,
  /दवा\s*लूँ|दवा\s*लेनी\s*चाहिए|गोली\s*लूँ|लेना\s*चाहिए|लेनी\s*चाहिए|कितनी\s*गोली|खुराक/,
];

const PERSONAL_REPORT_PATTERNS: readonly RegExp[] = [
  /\b(my\s+report|my\s+result|my\s+results|what\s+was\s+my|my\s+haemoglobin|my\s+hemoglobin|my\s+hba1c|my\s+alt|my\s+cbc)\b/i,
  /મારો\s*રિપોર્ટ|મારું\s*પરિણામ|મારું\s*હિમોગ્લોબિન|મારું\s*hba1c|કેટલું\s*હતું/i,
  /मेरा\s*रिपोर्ट|मेरी\s*रिपोर्ट|मेरा\s*रिजल्ट|मेरा\s*हीमोग्लोबिन|मेरा\s*hba1c|कितना\s*था/i,
];

const GREETING_PATTERNS: readonly RegExp[] = [
  /^(hi|hello|hey|good\s*(morning|afternoon|evening)|namaste|hii+|help)\b[!?. ]*$/i,
  /^(નમસ્તે|હેલો|કેમ\s*છો|મદદ)[!?. ]*$/,
  /^(नमस्ते|हेलो|हाय|मदद|कैसे\s*हैं)[!?. ]*$/,
];

const TOPIC_PATTERNS: readonly { code: SupportedLoincCode; patterns: readonly RegExp[] }[] = [
  {
    code: "58410-2",
    patterns: [
      /\b(blood\s*count|complete\s*blood|cbc)\b/i,
      /બ્લડ\s*કાઉન્ટ|કમ્પ્લીટ\s*બ્લડ|લોહીની\s*તપાસ|સીબીસી/,
      /ब्लड\s*काउंट|कंप्लीट\s*ब्लड|खून\s*की\s*जांच|सीबीसी/,
    ],
  },
  {
    code: "24321-2",
    patterns: [
      /\b(metabolic\s*panel|basic\s*metabolic|bmp)\b/i,
      /મેટાબોલિક|ચયાપચય|બીએમપી/,
      /मेटाबोलिक|चयापचय|बीएमपी/,
    ],
  },
  {
    code: "24331-1",
    patterns: [
      /\b(cholesterol|lipid\s*panel|lipid\s*profile|ldl|hdl)\b/i,
      /કોલેસ્ટ્રોલ|લિપિડ/,
      /कोलेस्ट्रॉल|लिपिड/,
    ],
  },
  {
    code: "4548-4",
    patterns: [
      /\b(hba1c|a1c|glycated\s*ha?emoglobin|average\s*blood\s*sugar)\b/i,
      /hba1c|ગ્લાયકેટેડ/i,
      /hba1c|ग्लाइकेटेड/i,
    ],
  },
  {
    code: "24325-3",
    patterns: [
      /\b(liver\s*function|liver\s*panel|hepatic\s*panel|lft|alt\b|ast\b|bilirubin)\b/i,
      /લિવર|યકૃત|એલએફટી/,
      /लिवर|यकृत|एलएफटी/,
    ],
  },
  {
    code: "1988-5",
    patterns: [
      /\b(c-?reactive\s*protein|crp)\b/i,
      /સી-રિએક્ટિવ|crp/i,
      /सी-रिएक्टिव|crp/i,
    ],
  },
  {
    code: "10839-9",
    patterns: [
      /\b(troponin|cardiac\s*troponin)\b/i,
      /ટ્રોપોનિન/,
      /ट्रोपोनिन/,
    ],
  },
];

const SYMPTOM_PATTERNS: readonly {
  key: SymptomKey;
  searchTerm: string;
  patterns: readonly RegExp[];
}[] = [
  {
    key: "headache",
    searchTerm: "headache",
    patterns: [/\b(headache|migraine|head\s*pain|head\s*ache)\b/i, /માથાનો\s*દુખાવો|માથું\s*દુખ/, /सिर\s*दर्द|सिरदर्द|सर\s*दर्द/],
  },
  {
    key: "fever",
    searchTerm: "fever",
    patterns: [/\b(fever|high\s*temperature|chills)\b/i, /તાવ|ગરમી/, /बुखार|ज्वर/],
  },
  {
    key: "cough",
    searchTerm: "cough",
    patterns: [/\b(cough|common\s*cold|sore\s*throat|runny\s*nose|cold)\b/i, /ઉધરસ|શરદી|ગળામાં/, /खांसी|जुकाम|सर्दी|गले\s*में/],
  },
  {
    key: "stomach",
    searchTerm: "abdominal pain",
    patterns: [/\b(stomach\s*pain|stomach\s*ache|abdominal\s*pain|acidity|nausea|vomiting)\b/i, /પેટમાં\s*દુખાવો|પેટ\s*દુખ|એસિડિટી/, /पेट\s*दर्द|पेट\s*में\s*दर्द|एसिडिटी/],
  },
  {
    key: "dizziness",
    searchTerm: "dizziness",
    patterns: [/\b(dizziness|dizzy|vertigo|lightheaded)\b/i, /ચક્કર/, /चक्कर/],
  },
  {
    key: "diabetes",
    searchTerm: "diabetes",
    patterns: [/\b(diabetes|blood\s*sugar|glucose)\b/i, /ડાયાબિટીસ|બ્લડ\s*સુગર/, /डायबिटीज|डायबिटीज़|मधुमेह|ब्लड\s*शुगर/],
  },
  {
    key: "bp",
    searchTerm: "high blood pressure",
    patterns: [/\b(blood\s*pressure|hypertension|high\s*bp|low\s*bp)\b/i, /બ્લડ\s*પ્રેશર|બીપી/, /ब्लड\s*प्रेशर|बीपी/],
  },
  {
    key: "fatigue",
    searchTerm: "fatigue",
    patterns: [/\b(fatigue|tired|tiredness|weakness)\b/i, /થાક|નબળાઈ/, /थकान|कमजोरी/],
  },
  {
    key: "allergy",
    searchTerm: "allergy",
    patterns: [/\b(allergy|allergies|rash|sneezing)\b/i, /એલર્જી|છીંક/, /एलर्जी|छींक/],
  },
  {
    key: "backpain",
    searchTerm: "back pain",
    patterns: [/\b(back\s*pain|backache|neck\s*pain)\b/i, /કમરનો\s*દુખાવો|કમર\s*દુખ/, /कमर\s*दर्द|पीठ\s*दर्द/],
  },
];

export function classifyPatientQuestion(question: string): AssistantIntent {
  const q = question.trim();
  if (!q) return { kind: "fallback" };

  if (GREETING_PATTERNS.some((re) => re.test(q))) {
    return { kind: "greeting" };
  }
  if (EMERGENCY_PATTERNS.some((re) => re.test(q))) {
    return { kind: "emergency" };
  }
  if (ADVICE_PATTERNS.some((re) => re.test(q))) {
    return { kind: "medical_advice" };
  }
  if (PERSONAL_REPORT_PATTERNS.some((re) => re.test(q))) {
    return { kind: "personal_report", query: q };
  }
  for (const entry of TOPIC_PATTERNS) {
    if (entry.patterns.some((re) => re.test(q))) {
      return { kind: "medlineplus_topic", code: entry.code };
    }
  }
  for (const entry of SYMPTOM_PATTERNS) {
    if (entry.patterns.some((re) => re.test(q))) {
      return { kind: "symptom_topic", key: entry.key, searchTerm: entry.searchTerm };
    }
  }
  return { kind: "fallback" };
}

function findMatchingReportRow(query: string, reports: readonly FacilityReport[]) {
  const lower = query.toLowerCase();
  const released = reports.filter((r) => r.status === "released");
  const pool = released.length > 0 ? released : reports;

  const wantsHb = /haemoglobin|hemoglobin|hb\b|હિમોગ્લોબિન|हीमोग्लोबिन/i.test(lower);
  const wantsA1c = /hba1c|a1c|sugar|ગ્લુકોઝ|शुगर/i.test(lower);
  const wantsAlt = /alt|liver|લિવર|लिवर/i.test(lower);

  for (const report of pool) {
    for (const row of report.rows) {
      const analyte = row.analyte.toLowerCase();
      if (wantsHb && (analyte.includes("haemoglobin") || analyte.includes("hemoglobin"))) {
        return { report, row };
      }
      if (wantsA1c && analyte.includes("hba1c")) {
        return { report, row };
      }
      if (wantsAlt && analyte.includes("alt")) {
        return { report, row };
      }
    }
  }

  const first = pool[0];
  if (first && first.rows[0]) {
    return { report: first, row: first.rows[0] };
  }
  return null;
}

export async function answerPatientQuestion(params: {
  question: string;
  uiLocale: string;
  t: TFunction;
  reports: readonly FacilityReport[];
}): Promise<AssistantReply> {
  const { question, uiLocale, t, reports } = params;
  const lang = detectQuestionLocale(question, uiLocale);
  const lngOpt = { ns: "common", lng: lang };
  const intent = classifyPatientQuestion(question);

  if (intent.kind === "greeting") {
    return {
      kind: "greeting",
      text: t("assistant.greetingReply", lngOpt),
      followUps: [
        t("assistant.followUps.headacheQuestion", lngOpt),
        t("assistant.followUps.explainCbc", lngOpt),
        t("assistant.followUps.checkReport", lngOpt),
      ],
    };
  }

  if (intent.kind === "emergency") {
    return {
      kind: "emergency",
      title: t("assistant.emergencyTitle", lngOpt),
      text: t("assistant.emergencyReply", lngOpt),
    };
  }

  if (intent.kind === "medical_advice") {
    return {
      kind: "medical_advice",
      text: t("assistant.adviceReply", lngOpt),
      followUps: [
        t("assistant.followUps.explainCbc", lngOpt),
        t("assistant.followUps.checkReport", lngOpt),
      ],
    };
  }

  if (intent.kind === "personal_report") {
    const match = findMatchingReportRow(intent.query, reports);
    if (!match) {
      return {
        kind: "personal_report",
        text: t("assistant.reportNotFound", lngOpt),
        followUps: [t("assistant.followUps.explainCbc", lngOpt)],
      };
    }
    const { report, row } = match;
    const rangeText = row.referenceRange
      ? ` (${t("referenceRange", { ns: "reports", lng: lang })}: ${row.referenceRange})`
      : "";
    const flagText = row.flag ? ` [${row.flag}]` : "";
    return {
      kind: "personal_report",
      title: report.testName,
      text: `${t("assistant.reportAnswerPrefix", lngOpt)}: ${row.analyte} = ${row.value} ${row.unit}${flagText}${rangeText}.`,
      followUps: [
        t("assistant.followUps.explainCbc", lngOpt),
        t("assistant.followUps.seeDoctor", lngOpt),
      ],
    };
  }

  if (intent.kind === "medlineplus_topic") {
    const localTitle = t(`assistant.topics.${intent.code}.title`, lngOpt);
    const localSummary = t(`assistant.topics.${intent.code}.summary`, lngOpt);
    const token = getAccessToken();

    let apiInfo: MedlinePlusApiResponse | null = null;
    if (token) {
      try {
        apiInfo = await apiClient.get<MedlinePlusApiResponse>(
          `/reports/medlineplus?code=${encodeURIComponent(intent.code)}`,
          token
        );
      } catch {
        apiInfo = null;
      }
    }

    const useEnglishLive = lang === "en-IN" && apiInfo?.source === "medlineplus" && apiInfo.summary;
    const isOffline = !apiInfo || apiInfo.source === "offline";

    return {
      kind: "medlineplus_topic",
      title: useEnglishLive && apiInfo ? apiInfo.title : localTitle,
      text: useEnglishLive && apiInfo?.summary ? apiInfo.summary : localSummary,
      attribution: apiInfo?.attribution ?? t("assistant.sourceCredit", lngOpt),
      linkUrl: apiInfo?.url ?? DEFAULT_URLS[intent.code],
      linkLabel: t("assistant.readFullPage", lngOpt),
      offlineNote: isOffline ? t("assistant.offlineNote", lngOpt) : undefined,
      followUps: [
        t("assistant.followUps.checkReport", lngOpt),
        t("assistant.followUps.headacheQuestion", lngOpt),
      ],
    };
  }

  if (intent.kind === "symptom_topic") {
    const localTitle = t(`assistant.symptoms.${intent.key}.title`, lngOpt);
    const localSummary = t(`assistant.symptoms.${intent.key}.summary`, lngOpt);
    const token = getAccessToken();

    let topicInfo: MedlinePlusTopicSearchResponse | null = null;
    if (token) {
      try {
        topicInfo = await apiClient.get<MedlinePlusTopicSearchResponse>(
          `/reports/medlineplus-topic?term=${encodeURIComponent(intent.searchTerm)}`,
          token
        );
      } catch {
        topicInfo = null;
      }
    }

    const useEnglishLive = lang === "en-IN" && topicInfo?.source === "medlineplus" && topicInfo.summary;
    const isOffline = !topicInfo || topicInfo.source === "offline";

    return {
      kind: "symptom_topic",
      title: useEnglishLive && topicInfo ? topicInfo.title : localTitle,
      text: useEnglishLive && topicInfo?.summary ? topicInfo.summary : localSummary,
      attribution: topicInfo?.attribution ?? t("assistant.sourceCredit", lngOpt),
      linkUrl:
        topicInfo?.url ??
        `https://medlineplus.gov/search/?query=${encodeURIComponent(intent.searchTerm)}`,
      linkLabel: t("assistant.readFullPage", lngOpt),
      offlineNote: isOffline ? t("assistant.symptomOfflineFallback", lngOpt) : undefined,
      followUps: [
        t("assistant.followUps.seeDoctor", lngOpt),
        t("assistant.followUps.explainCbc", lngOpt),
        t("assistant.followUps.feverQuestion", lngOpt),
      ],
    };
  }

  return {
    kind: "fallback",
    text: t("assistant.fallbackReply", lngOpt),
    followUps: [
      t("assistant.followUps.headacheQuestion", lngOpt),
      t("assistant.followUps.feverQuestion", lngOpt),
      t("assistant.followUps.explainCbc", lngOpt),
    ],
  };
}
