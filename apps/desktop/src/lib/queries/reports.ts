import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiClient } from "../apiClient";
import { isNetworkUnavailableError } from "../errorMapper";
import { getAccessToken } from "../useAuth";

export interface ReportRow {
  analyte: string;
  value: string;
  unit: string;
  referenceRange: string | null;
  flag: string | null;
}

export interface FacilityReport {
  id: string;
  facilityId: string;
  orderId: string;
  patientId: string;
  testName: string;
  loincCode?: string;
  status: "draft" | "verified" | "released";
  isCritical?: boolean;
  doctorAcknowledgedAt?: string | null;
  doctorAcknowledgedBy?: string | null;
  releasedAt: string | null;
  reviewRequestedAt: string | null;
  sealHash?: string | null;
  sealCode?: string | null;
  rows: ReportRow[];
}

let syntheticReports: FacilityReport[] = [
  {
    id: "rep-1",
    facilityId: "00000000-0000-4000-8000-000000000101",
    orderId: "ord-4",
    patientId: "10000000-0000-4000-8000-000000000001",
    testName: "Glycated Haemoglobin (HbA1c)",
    status: "verified",
    releasedAt: null,
    reviewRequestedAt: null,
    rows: [{ analyte: "HbA1c", value: "6.4", unit: "%", referenceRange: "4.0 - 5.6", flag: "H" }],
  },
  {
    id: "rep-2",
    facilityId: "00000000-0000-4000-8000-000000000101",
    orderId: "ord-5",
    patientId: "10000000-0000-4000-8000-000000000001",
    testName: "Liver Function Panel",
    status: "released",
    releasedAt: new Date(Date.now() - 20 * 60_000).toISOString(),
    reviewRequestedAt: null,
    rows: [{ analyte: "ALT", value: "24", unit: "U/L", referenceRange: "7 - 56", flag: null }],
  },
  {
    id: "rep-3",
    facilityId: "00000000-0000-4000-8000-000000000101",
    orderId: "ord-2",
    patientId: "10000000-0000-4000-8000-000000000002",
    testName: "Complete Blood Count",
    status: "draft",
    releasedAt: null,
    reviewRequestedAt: null,
    rows: [{ analyte: "Haemoglobin", value: "11.2", unit: "g/dL", referenceRange: "12.0 - 15.5", flag: "L" }],
  },
];

export function useReports(facilityId: string) {
  return useQuery({
    queryKey: ["reports", facilityId],
    queryFn: async () => {
      const token = getAccessToken();
      if (!token) {
        return { items: [...syntheticReports], synthetic: true };
      }
      try {
        const res = await apiClient.get<{ items: FacilityReport[] }>("/reports", token);
        return { items: res.items, synthetic: false };
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 403) {
          return { items: [], synthetic: false };
        }
        if (isNetworkUnavailableError(err)) {
          return { items: [...syntheticReports], synthetic: true };
        }
        throw err;
      }
    },
  });
}

export function useReleaseReport(facilityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (reportId: string) => {
      const token = getAccessToken();
      if (!token) {
        const now = new Date().toISOString();
        syntheticReports = syntheticReports.map((r) =>
          r.id === reportId ? { ...r, status: "released", releasedAt: now } : r
        );
        return { id: reportId, status: "released" as const };
      }
      try {
        return await apiClient.post<{ report: FacilityReport }>(
          `/reports/${encodeURIComponent(reportId)}/release`,
          {},
          token
        );
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          const now = new Date().toISOString();
          syntheticReports = syntheticReports.map((r) =>
            r.id === reportId ? { ...r, status: "released", releasedAt: now } : r
          );
          return { id: reportId, status: "released" as const };
        }
        throw err;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["reports", facilityId] });
    },
  });
}

export function useRequestReportReview(facilityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (reportId: string) => {
      const token = getAccessToken();
      if (!token) {
        const now = new Date().toISOString();
        syntheticReports = syntheticReports.map((r) =>
          r.id === reportId ? { ...r, reviewRequestedAt: now } : r
        );
        return { id: reportId, reviewRequestedAt: now };
      }
      try {
        return await apiClient.post<{ report: FacilityReport }>(
          `/reports/${encodeURIComponent(reportId)}/review`,
          {},
          token
        );
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          const now = new Date().toISOString();
          syntheticReports = syntheticReports.map((r) =>
            r.id === reportId ? { ...r, reviewRequestedAt: now } : r
          );
          return { id: reportId, reviewRequestedAt: now };
        }
        throw err;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["reports", facilityId] });
    },
  });
}
