import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiClient } from "../apiClient";
import { isNetworkUnavailableError } from "../errorMapper";
import { getAccessToken } from "../useAuth";

export interface PharmacyStockItem {
  id: string;
  facilityId: string;
  medicineName: string;
  strength: string;
  unit: string;
  quantity: number;
  reorderLevel: number;
  batchNumber?: string;
  expiryDate?: string;
}

export interface PharmacyOrder {
  id: string;
  facilityId: string;
  patientLabel: string;
  prescriptionCode: string;
  medicineName: string;
  dosageInstructions: string;
  quantity: number;
  status: "pending" | "handed_over";
  handedOverAt: string | null;
  allergyWarning?: string | null;
  doctorQuestion?: string | null;
}

export interface AppNotification {
  id: string;
  facilityId: string;
  title: string;
  message: string;
  severity: "info" | "urgent" | "emergency";
  read: boolean;
  createdAt: string;
}

export interface VisitBill {
  id: string;
  facilityId: string;
  appointmentId: string;
  patientLabel: string;
  amountInr: number;
  description: string;
  status: "unpaid" | "paid" | "cancelled";
  createdAt: string;
}

export interface CarePlanEntry {
  id: string;
  medicine: string;
  schedule: string;
  followUpDays: number;
  instructions: string;
  createdAt: string;
}

let syntheticStock: PharmacyStockItem[] = [
  { id: "stk-1", facilityId: "00000000-0000-4000-8000-000000000101", medicineName: "Ferrous Sulfate", strength: "200 mg", unit: "tablets", quantity: 140, reorderLevel: 40, batchNumber: "FS-2026-A4", expiryDate: "2028-03-31" },
  { id: "stk-2", facilityId: "00000000-0000-4000-8000-000000000101", medicineName: "Metformin", strength: "500 mg", unit: "tablets", quantity: 26, reorderLevel: 35, batchNumber: "MF-2026-B1", expiryDate: "2027-01-18" },
  { id: "stk-3", facilityId: "00000000-0000-4000-8000-000000000101", medicineName: "Paracetamol", strength: "650 mg", unit: "tablets", quantity: 220, reorderLevel: 50, batchNumber: "PC-2026-C9", expiryDate: "2028-09-15" },
];

let syntheticOrders: PharmacyOrder[] = [
  { id: "rx-1", facilityId: "00000000-0000-4000-8000-000000000101", patientLabel: "Synthetic Patient A", prescriptionCode: "RX-8841", medicineName: "Ferrous Sulfate 200 mg", dosageInstructions: "Once daily after lunch (OD)", quantity: 30, status: "pending", handedOverAt: null, allergyWarning: null, doctorQuestion: null },
  { id: "rx-2", facilityId: "00000000-0000-4000-8000-000000000101", patientLabel: "Synthetic Patient B", prescriptionCode: "RX-8842", medicineName: "Metformin 500 mg", dosageInstructions: "Twice daily with meals (BD)", quantity: 60, status: "pending", handedOverAt: null, allergyWarning: "Allergy status unknown — confirm before dispensing", doctorQuestion: null },
];

let syntheticNotifications: AppNotification[] = [
  { id: "not-1", facilityId: "00000000-0000-4000-8000-000000000101", title: "Emergency Troponin Ordered", message: "Token T-0412 marked emergency at Bench A.", severity: "emergency", read: false, createdAt: new Date().toISOString() },
  { id: "not-2", facilityId: "00000000-0000-4000-8000-000000000101", title: "Low Stock Alert", message: "Metformin 500 mg is below reorder level.", severity: "urgent", read: false, createdAt: new Date().toISOString() },
];

const syntheticBills: VisitBill[] = [
  { id: "bill-1", facilityId: "00000000-0000-4000-8000-000000000101", appointmentId: "40000000-0000-4000-8000-000000000001", patientLabel: "Synthetic Patient A", amountInr: 450, description: "OPD Consultation + CBC", status: "unpaid", createdAt: new Date().toISOString() },
];

export function usePharmacyStock(facilityId: string) {
  return useQuery({
    queryKey: ["pharmacy", "stock", facilityId],
    queryFn: async () => {
      const token = getAccessToken();
      if (!token) return { items: [...syntheticStock] };
      try {
        return await apiClient.get<{ items: PharmacyStockItem[] }>("/pharmacy/stock", token);
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 403) return { items: [] };
        if (isNetworkUnavailableError(err)) return { items: [...syntheticStock] };
        throw err;
      }
    },
  });
}

export function useAddPharmacyStock(facilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { medicineName: string; strength: string; quantity: number }) => {
      const token = getAccessToken();
      if (!token) {
        const item: PharmacyStockItem = {
          id: `stk-${Date.now()}`,
          facilityId,
          medicineName: input.medicineName,
          strength: input.strength,
          unit: "tablets",
          quantity: input.quantity,
          reorderLevel: 30,
        };
        syntheticStock = [item, ...syntheticStock];
        return { item };
      }
      return apiClient.post<{ item: PharmacyStockItem }>("/pharmacy/stock", input, token);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["pharmacy", "stock", facilityId] });
    },
  });
}

export function useAdjustPharmacyStock(facilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; delta: number }) => {
      const token = getAccessToken();
      if (!token) {
        syntheticStock = syntheticStock.map((s) =>
          s.id === input.id ? { ...s, quantity: Math.max(0, s.quantity + input.delta) } : s
        );
        return { ok: true };
      }
      return apiClient.patch(`/pharmacy/stock/${encodeURIComponent(input.id)}/adjust`, { delta: input.delta }, token);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["pharmacy", "stock", facilityId] });
      void qc.invalidateQueries({ queryKey: ["notifications", facilityId] });
    },
  });
}

export function usePharmacyOrders(facilityId: string) {
  return useQuery({
    queryKey: ["pharmacy", "orders", facilityId],
    queryFn: async () => {
      const token = getAccessToken();
      if (!token) return { items: [...syntheticOrders] };
      try {
        return await apiClient.get<{ items: PharmacyOrder[] }>("/pharmacy/orders", token);
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 403) return { items: [] };
        if (isNetworkUnavailableError(err)) return { items: [...syntheticOrders] };
        throw err;
      }
    },
  });
}

export function useHandOverPrescription(facilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (orderId: string) => {
      const token = getAccessToken();
      if (!token) {
        syntheticOrders = syntheticOrders.map((o) =>
          o.id === orderId ? { ...o, status: "handed_over", handedOverAt: new Date().toISOString() } : o
        );
        return { ok: true };
      }
      return apiClient.post(`/pharmacy/orders/${encodeURIComponent(orderId)}/hand-over`, {}, token);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["pharmacy", "orders", facilityId] });
      void qc.invalidateQueries({ queryKey: ["pharmacy", "stock", facilityId] });
    },
  });
}

export function useAskDoctorPharmacy(facilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { orderId: string; question: string }) => {
      const token = getAccessToken();
      if (!token) {
        syntheticOrders = syntheticOrders.map((o) =>
          o.id === input.orderId ? { ...o, doctorQuestion: input.question } : o
        );
        return { ok: true };
      }
      return apiClient.post(
        `/pharmacy/orders/${encodeURIComponent(input.orderId)}/ask`,
        { question: input.question },
        token
      );
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["pharmacy", "orders", facilityId] });
      void qc.invalidateQueries({ queryKey: ["notifications", facilityId] });
    },
  });
}

export function useNotifications(facilityId: string) {
  return useQuery({
    queryKey: ["notifications", facilityId],
    queryFn: async () => {
      const token = getAccessToken();
      if (!token) return { items: [...syntheticNotifications] };
      try {
        return await apiClient.get<{ items: AppNotification[] }>("/operations/notifications", token);
      } catch (err) {
        if (isNetworkUnavailableError(err)) return { items: [...syntheticNotifications] };
        throw err;
      }
    },
  });
}

export function useMarkNotificationsRead(facilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const token = getAccessToken();
      if (!token) {
        syntheticNotifications = syntheticNotifications.map((n) => ({ ...n, read: true }));
        return { ok: true };
      }
      return apiClient.post("/operations/notifications/read", {}, token);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["notifications", facilityId] });
    },
  });
}

export function useVisitBills(facilityId: string) {
  return useQuery({
    queryKey: ["reception", "bills", facilityId],
    queryFn: async () => {
      const token = getAccessToken();
      if (!token) return { items: [...syntheticBills] };
      try {
        return await apiClient.get<{ items: VisitBill[] }>("/appointments/bills", token);
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 403) return { items: [] };
        if (isNetworkUnavailableError(err)) return { items: [...syntheticBills] };
        throw err;
      }
    },
  });
}
