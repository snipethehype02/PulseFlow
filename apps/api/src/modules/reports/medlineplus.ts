/**
 * MedlinePlus Connect client with 24-hour in-memory cache.
 *
 * Privacy guarantee:
 *   Only public LOINC codes are sent to connect.medlineplus.gov.
 *   No patient names, results, identifiers, or free-text questions ever leave Virelon.
 */

export type SupportedLoincCode =
  | "58410-2"
  | "24321-2"
  | "24331-1"
  | "4548-4"
  | "24325-3"
  | "1988-5"
  | "10839-9";

export interface MedlinePlusInfo {
  code: SupportedLoincCode;
  title: string;
  summary: string | null;
  url: string;
  attribution: string;
  source: "medlineplus" | "offline";
  cached: boolean;
}

const MEDLINEPLUS_ATTRIBUTION = "MedlinePlus (U.S. National Library of Medicine)";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const FETCH_TIMEOUT_MS = 4000;

export const SUPPORTED_LOINC_TOPICS: Record<
  SupportedLoincCode,
  { title: string; fallbackUrl: string }
> = {
  "58410-2": {
    title: "Complete Blood Count (CBC)",
    fallbackUrl: "https://medlineplus.gov/lab-tests/complete-blood-count-cbc/",
  },
  "24321-2": {
    title: "Basic Metabolic Panel (BMP)",
    fallbackUrl: "https://medlineplus.gov/lab-tests/basic-metabolic-panel-bmp/",
  },
  "24331-1": {
    title: "Cholesterol Levels",
    fallbackUrl: "https://medlineplus.gov/lab-tests/cholesterol-levels/",
  },
  "4548-4": {
    title: "Hemoglobin A1C (HbA1c) Test",
    fallbackUrl: "https://medlineplus.gov/lab-tests/hemoglobin-a1c-hba1c-test/",
  },
  "24325-3": {
    title: "Liver Function Tests",
    fallbackUrl: "https://medlineplus.gov/lab-tests/liver-function-tests/",
  },
  "1988-5": {
    title: "C-Reactive Protein (CRP) Test",
    fallbackUrl: "https://medlineplus.gov/lab-tests/c-reactive-protein-crp-test/",
  },
  "10839-9": {
    title: "Troponin Test",
    fallbackUrl: "https://medlineplus.gov/lab-tests/troponin-test/",
  },
};

interface CacheEntry {
  info: Omit<MedlinePlusInfo, "cached">;
  expiresAt: number;
}

const topicCache = new Map<SupportedLoincCode, CacheEntry>();

export function isSupportedLoincCode(code: string): code is SupportedLoincCode {
  return code in SUPPORTED_LOINC_TOPICS;
}

export function clearMedlinePlusCache(): void {
  topicCache.clear();
}

/**
 * Strips HTML tags and condenses MedlinePlus HTML into a short,
 * plain-language excerpt (never copying full pages).
 */
export function simplifyMedlinePlusHtml(html: string, maxChars = 320): string {
  const withoutHeadings = html.replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi, " ");
  const withoutTags = withoutHeadings.replace(/<[^>]+>/g, " ");
  const decoded = withoutTags
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
  const normalized = decoded.replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  if (normalized.length <= maxChars) return normalized;

  const sentences = normalized.match(/[^.!?]+[.!?]+/g) ?? [];
  let excerpt = "";
  for (const s of sentences) {
    if ((excerpt + " " + s).trim().length > maxChars) break;
    excerpt = (excerpt + " " + s).trim();
  }
  if (excerpt.length >= 60) return excerpt;

  const sliced = normalized.slice(0, maxChars - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced) + "…";
}

interface MedlinePlusFeedResponse {
  feed?: {
    entry?: Array<{
      title?: { _value?: string };
      summary?: { _value?: string };
      link?: Array<{ href?: string }>;
    }>;
  };
}

export async function fetchMedlinePlusTopic(
  code: SupportedLoincCode,
  fetchImpl: typeof fetch = fetch
): Promise<MedlinePlusInfo> {
  const now = Date.now();
  const cachedEntry = topicCache.get(code);
  if (cachedEntry && cachedEntry.expiresAt > now) {
    return { ...cachedEntry.info, cached: true };
  }

  const meta = SUPPORTED_LOINC_TOPICS[code];
  const endpoint =
    `https://connect.medlineplus.gov/service` +
    `?mainSearchCriteria.v.cs=2.16.840.1.113883.6.1` +
    `&mainSearchCriteria.v.c=${encodeURIComponent(code)}` +
    `&knowledgeResponseType=application/json`;

  try {
    const res = await fetchImpl(endpoint, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!res.ok) {
      throw new Error(`MedlinePlus HTTP ${res.status}`);
    }

    const payload = (await res.json()) as MedlinePlusFeedResponse;
    const entry = payload.feed?.entry?.[0];
    const rawHtml = entry?.summary?._value ?? "";
    const summary = simplifyMedlinePlusHtml(rawHtml) || null;
    const title = entry?.title?._value?.trim() || meta.title;
    const url = entry?.link?.[0]?.href?.trim() || meta.fallbackUrl;

    const info: Omit<MedlinePlusInfo, "cached"> = {
      code,
      title,
      summary,
      url,
      attribution: MEDLINEPLUS_ATTRIBUTION,
      source: summary ? "medlineplus" : "offline",
    };

    if (summary) {
      topicCache.set(code, { info, expiresAt: now + CACHE_TTL_MS });
    }

    return { ...info, cached: false };
  } catch {
    return {
      code,
      title: meta.title,
      summary: null,
      url: meta.fallbackUrl,
      attribution: MEDLINEPLUS_ATTRIBUTION,
      source: "offline",
      cached: false,
    };
  }
}

export interface MedlinePlusTopicSearchInfo {
  term: string;
  title: string;
  summary: string | null;
  url: string;
  attribution: string;
  source: "medlineplus" | "offline";
  cached: boolean;
}

const healthTopicCache = new Map<
  string,
  { info: Omit<MedlinePlusTopicSearchInfo, "cached">; expiresAt: number }
>();

export function clearMedlinePlusTopicCache(): void {
  healthTopicCache.clear();
}

export function sanitizePublicTopicTerm(raw: string): string | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned.length < 2 || cleaned.length > 40) return null;
  return cleaned;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/**
 * Fetches a plain-language health topic summary from MedlinePlus Health Topics
 * web service (`wsearch.nlm.nih.gov`). Accepts only sanitized public topic words.
 */
export async function fetchMedlinePlusHealthTopic(
  rawTerm: string,
  fetchImpl: typeof fetch = fetch
): Promise<MedlinePlusTopicSearchInfo | null> {
  const term = sanitizePublicTopicTerm(rawTerm);
  if (!term) return null;

  const now = Date.now();
  const cachedEntry = healthTopicCache.get(term);
  if (cachedEntry && cachedEntry.expiresAt > now) {
    return { ...cachedEntry.info, cached: true };
  }

  const fallbackUrl = `https://medlineplus.gov/search/?query=${encodeURIComponent(term)}`;
  const endpoint =
    `https://wsearch.nlm.nih.gov/ws/query` +
    `?db=healthTopics&term=${encodeURIComponent(term)}&retmax=1`;

  try {
    const res = await fetchImpl(endpoint, {
      method: "GET",
      headers: { Accept: "application/xml, text/xml" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) {
      throw new Error(`MedlinePlus search HTTP ${res.status}`);
    }

    const xml = await res.text();
    const docMatch = xml.match(/<document\b[^>]*\burl="([^"]+)"[^>]*>([\s\S]*?)<\/document>/i);
    if (!docMatch) {
      throw new Error("No matching MedlinePlus health topic");
    }

    const url = decodeXmlEntities(docMatch[1] ?? fallbackUrl);
    const body = docMatch[2] ?? "";
    const titleMatch = body.match(/<content\b[^>]*name="title"[^>]*>([\s\S]*?)<\/content>/i);
    const summaryMatch = body.match(/<content\b[^>]*name="FullSummary"[^>]*>([\s\S]*?)<\/content>/i);

    const rawTitle = decodeXmlEntities(titleMatch?.[1] ?? term);
    const title = rawTitle.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() || term;
    const rawSummary = decodeXmlEntities(summaryMatch?.[1] ?? "");
    const summary = simplifyMedlinePlusHtml(rawSummary, 340) || null;

    const info: Omit<MedlinePlusTopicSearchInfo, "cached"> = {
      term,
      title,
      summary,
      url,
      attribution: MEDLINEPLUS_ATTRIBUTION,
      source: summary ? "medlineplus" : "offline",
    };

    if (summary) {
      healthTopicCache.set(term, { info, expiresAt: now + CACHE_TTL_MS });
    }

    return { ...info, cached: false };
  } catch {
    return {
      term,
      title: term.replace(/\b\w/g, (c) => c.toUpperCase()),
      summary: null,
      url: fallbackUrl,
      attribution: MEDLINEPLUS_ATTRIBUTION,
      source: "offline",
      cached: false,
    };
  }
}
