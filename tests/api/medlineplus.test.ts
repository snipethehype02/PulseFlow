import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../../apps/api/src/app.js";
import {
  clearMedlinePlusCache,
  clearMedlinePlusTopicCache,
  fetchMedlinePlusHealthTopic,
  fetchMedlinePlusTopic,
  simplifyMedlinePlusHtml,
} from "../../apps/api/src/modules/reports/medlineplus.js";
import {
  classifyPatientQuestion,
  detectQuestionLocale,
} from "../../apps/desktop/src/lib/patientAssistant.js";

describe("MedlinePlus helper & 24h cache", () => {
  beforeEach(() => {
    clearMedlinePlusCache();
  });

  it("strips headings and HTML tags into a concise plain-language summary", () => {
    const html =
      '<h2>What is a Complete Blood Count?</h2><p>A <a href="#">CBC</a> measures red &amp; white blood cells and platelets in your blood.</p>';
    const text = simplifyMedlinePlusHtml(html);
    expect(text).toBe(
      "A CBC measures red & white blood cells and platelets in your blood."
    );
  });

  it("caches MedlinePlus results in memory and serves subsequent requests from cache", async () => {
    const mockFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          feed: {
            entry: [
              {
                title: { _value: "Complete Blood Count (CBC)" },
                summary: {
                  _value:
                    "<h2>What is a CBC?</h2><p>A complete blood count checks red cells, white cells, and platelets.</p>",
                },
                link: [{ href: "https://medlineplus.gov/lab-tests/complete-blood-count-cbc/" }],
              },
            ],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }) as unknown as typeof fetch;

    const first = await fetchMedlinePlusTopic("58410-2", mockFetch);
    expect(first.source).toBe("medlineplus");
    expect(first.cached).toBe(false);
    expect(first.summary).toContain("complete blood count checks");
    expect(first.attribution).toContain("MedlinePlus");

    const second = await fetchMedlinePlusTopic("58410-2", mockFetch);
    expect(second.cached).toBe(true);
    expect(second.summary).toBe(first.summary);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("falls back cleanly to offline mode when network is unavailable", async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error("Network unreachable");
    }) as unknown as typeof fetch;

    const result = await fetchMedlinePlusTopic("24331-1", failingFetch);
    expect(result.source).toBe("offline");
    expect(result.summary).toBeNull();
    expect(result.url).toContain("medlineplus.gov");
    expect(result.attribution).toContain("MedlinePlus");
  });
});

describe("GET /reports/medlineplus endpoint", () => {
  it("requires authentication and validates supported LOINC codes", async () => {
    const app = await buildApp();
    try {
      const unauth = await app.inject({
        method: "GET",
        url: "/reports/medlineplus?code=58410-2",
      });
      expect(unauth.statusCode).toBe(401);

      const signIn = await app.inject({
        method: "POST",
        url: "/auth/dev-signin",
        payload: {
          role: "patient_assisted",
          facilityId: "00000000-0000-4000-8000-000000000101",
        },
      });
      const token = signIn.json().accessToken;

      const bad = await app.inject({
        method: "GET",
        url: "/reports/medlineplus?code=99999-9",
        headers: { authorization: `Bearer ${token}` },
      });
      expect(bad.statusCode).toBe(400);
      expect(bad.json().code).toBe("UNSUPPORTED_TEST_CODE");
    } finally {
      await app.close();
    }
  });
});

describe("3-language patient assistant intent routing", () => {
  it("routes English questions to the right handler", () => {
    expect(classifyPatientQuestion("What is a blood count?")).toEqual({
      kind: "medlineplus_topic",
      code: "58410-2",
    });
    expect(classifyPatientQuestion("What is a metabolic panel?")).toEqual({
      kind: "medlineplus_topic",
      code: "24321-2",
    });
    expect(classifyPatientQuestion("What is a cholesterol test?")).toEqual({
      kind: "medlineplus_topic",
      code: "24331-1",
    });
    expect(classifyPatientQuestion("What was my haemoglobin?")).toMatchObject({
      kind: "personal_report",
    });
    expect(classifyPatientQuestion("Should I take iron?")).toEqual({
      kind: "medical_advice",
    });
    expect(classifyPatientQuestion("I have chest pain")).toEqual({
      kind: "emergency",
    });
  });

  it("detects and routes Gujarati and Hindi questions", () => {
    expect(detectQuestionLocale("કોલેસ્ટ્રોલ ટેસ્ટ શું છે?", "en-IN")).toBe("gu-IN");
    expect(classifyPatientQuestion("બ્લડ કાઉન્ટ (CBC) શું છે?")).toEqual({
      kind: "medlineplus_topic",
      code: "58410-2",
    });
    expect(classifyPatientQuestion("મારું હિમોગ્લોબિન કેટલું હતું?")).toMatchObject({
      kind: "personal_report",
    });
    expect(classifyPatientQuestion("મને છાતીમાં દુખાવો છે")).toEqual({
      kind: "emergency",
    });

    expect(detectQuestionLocale("कोलेस्ट्रॉल टेस्ट क्या है?", "en-IN")).toBe("hi-IN");
    expect(classifyPatientQuestion("मेटाबोलिक पैनल क्या है?")).toEqual({
      kind: "medlineplus_topic",
      code: "24321-2",
    });
    expect(classifyPatientQuestion("क्या मुझे आयरन लेना चाहिए?")).toEqual({
      kind: "medical_advice",
    });
    expect(classifyPatientQuestion("मुझे सीने में दर्द है")).toEqual({
      kind: "emergency",
    });

    expect(classifyPatientQuestion("What is an HbA1c test?")).toEqual({
      kind: "medlineplus_topic",
      code: "4548-4",
    });
    expect(classifyPatientQuestion("લિવર ફંક્શન ટેસ્ટ શું છે?")).toEqual({
      kind: "medlineplus_topic",
      code: "24325-3",
    });
    expect(classifyPatientQuestion("सी-रिएक्टिव प्रोटीन CRP क्या है?")).toEqual({
      kind: "medlineplus_topic",
      code: "1988-5",
    });
    expect(classifyPatientQuestion("What is a troponin test?")).toEqual({
      kind: "medlineplus_topic",
      code: "10839-9",
    });
    expect(classifyPatientQuestion("hello")).toEqual({ kind: "greeting" });
    expect(classifyPatientQuestion("I have a headache")).toEqual({
      kind: "symptom_topic",
      key: "headache",
      searchTerm: "headache",
    });
    expect(classifyPatientQuestion("મને માથાનો દુખાવો છે")).toEqual({
      kind: "symptom_topic",
      key: "headache",
      searchTerm: "headache",
    });
    expect(classifyPatientQuestion("मुझे बुखार है")).toEqual({
      kind: "symptom_topic",
      key: "fever",
      searchTerm: "fever",
    });
  });
});

describe("MedlinePlus Health Topics search & endpoint", () => {
  beforeEach(() => {
    clearMedlinePlusTopicCache();
  });

  it("parses MedlinePlus XML health topic and caches it for 24h", async () => {
    const mockXmlFetch = vi.fn(async () => {
      return new Response(
        `<?xml version="1.0" encoding="UTF-8"?>
        <nlmSearchResult>
          <list>
            <document url="https://medlineplus.gov/headache.html">
              <content name="title">&lt;span class="qt0"&gt;Headache&lt;/span&gt;</content>
              <content name="FullSummary">&lt;p&gt;Almost everyone has had a headache.&lt;/p&gt;</content>
            </document>
          </list>
        </nlmSearchResult>`,
        { status: 200, headers: { "content-type": "application/xml" } }
      );
    }) as unknown as typeof fetch;

    const first = await fetchMedlinePlusHealthTopic("headache", mockXmlFetch);
    expect(first?.source).toBe("medlineplus");
    expect(first?.title).toBe("Headache");
    expect(first?.summary).toContain("Almost everyone has had a headache.");
    expect(first?.cached).toBe(false);

    const second = await fetchMedlinePlusHealthTopic("headache", mockXmlFetch);
    expect(second?.cached).toBe(true);
    expect(mockXmlFetch).toHaveBeenCalledTimes(1);
  });

  it("validates topic terms on GET /reports/medlineplus-topic", async () => {
    const app = await buildApp();
    try {
      const signIn = await app.inject({
        method: "POST",
        url: "/auth/dev-signin",
        payload: {
          role: "patient_assisted",
          facilityId: "00000000-0000-4000-8000-000000000101",
        },
      });
      const token = signIn.json().accessToken;

      const bad = await app.inject({
        method: "GET",
        url: "/reports/medlineplus-topic?term=12345",
        headers: { authorization: `Bearer ${token}` },
      });
      expect(bad.statusCode).toBe(400);
      expect(bad.json().code).toBe("INVALID_TOPIC_TERM");
    } finally {
      await app.close();
    }
  });
});

describe("Synthetic SSO test-key directory & sign-in", () => {
  it("lists synthetic SSO test accounts and issues JWT for valid email + ssoKey", async () => {
    const app = await buildApp();
    try {
      const dir = await app.inject({
        method: "GET",
        url: "/auth/sso-test-directory",
      });
      expect(dir.statusCode).toBe(200);
      expect(dir.json().accounts.length).toBeGreaterThanOrEqual(5);

      const bad = await app.inject({
        method: "POST",
        url: "/auth/sso-test-signin",
        payload: { email: "doctor@virelon.local", ssoKey: "WRONG-KEY" },
      });
      expect(bad.statusCode).toBe(401);
      expect(bad.json().code).toBe("INVALID_SSO_KEY");

      const ok = await app.inject({
        method: "POST",
        url: "/auth/sso-test-signin",
        payload: { email: "doctor@virelon.local", ssoKey: "VF-DEV-DOC-01" },
      });
      expect(ok.statusCode).toBe(200);
      expect(ok.json().accessToken).toBeTruthy();
      expect(ok.json().staffMember.role).toBe("doctor");
    } finally {
      await app.close();
    }
  });
});
