import { describe, expect, it } from "vitest";
import { buildApp } from "../../apps/api/src/app.js";
import { analyzeMedicalText } from "../../apps/api/src/modules/doc-summary/summarizer.js";

describe("Document & Prescription Summarizer", () => {
  it("classifies critical, moderate, and normal medical findings with humane tips", () => {
    const critical = analyzeMedicalText({
      fileName: "er-note.txt",
      text: "Haemoglobin: 6.9 g/dL\nSpO2: 88%\nBP: 190/122",
      locale: "en-IN",
    });
    expect(critical.severity).toBe("critical");
    expect(critical.findings.length).toBeGreaterThanOrEqual(3);
    expect(critical.smallActions.length).toBeGreaterThan(0);

    const moderate = analyzeMedicalText({
      fileName: "rx.txt",
      text: "HbA1c: 6.8%\nTab Metformin 500mg BD after food",
      locale: "en-IN",
    });
    expect(moderate.severity).toBe("moderate");
    expect(moderate.medications[0]).toContain("twice a day");

    const normal = analyzeMedicalText({
      fileName: "checkup.txt",
      text: "Haemoglobin: 14.1 g/dL\nBP: 118/76\nSpO2: 98%",
      locale: "en-IN",
    });
    expect(normal.severity).toBe("normal");
  });

  it("supports Gujarati and Hindi localized summaries", () => {
    const gu = analyzeMedicalText({
      fileName: "checkup.txt",
      text: "Haemoglobin: 13.8 g/dL",
      locale: "gu-IN",
    });
    expect(gu.headline).toContain("સામાન્ય");

    const hi = analyzeMedicalText({
      fileName: "checkup.txt",
      text: "Haemoglobin: 13.8 g/dL",
      locale: "hi-IN",
    });
    expect(hi.headline).toContain("सामान्य");
  });
});

describe("POST /doc-summary/analyze endpoint", () => {
  it("requires authentication and summarizes an uploaded text report", async () => {
    const app = await buildApp();
    try {
      const unauth = await app.inject({
        method: "POST",
        url: "/doc-summary/analyze",
        payload: {
          fileName: "report.txt",
          contentBase64: Buffer.from("Haemoglobin: 10.8 g/dL").toString("base64"),
        },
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

      const ok = await app.inject({
        method: "POST",
        url: "/doc-summary/analyze",
        headers: { authorization: `Bearer ${token}` },
        payload: {
          fileName: "report.txt",
          mimeType: "text/plain",
          contentBase64: Buffer.from(
            "Haemoglobin: 10.8 g/dL\nTab Ferrous Sulfate 200mg OD after food"
          ).toString("base64"),
          locale: "en-IN",
        },
      });
      expect(ok.statusCode).toBe(200);
      expect(ok.json().severity).toBe("moderate");
      expect(ok.json().findings.length).toBe(1);
      expect(ok.json().medications.length).toBe(1);
      expect(ok.json().smallActions.length).toBeGreaterThan(0);
    } finally {
      await app.close();
    }
  });
});
