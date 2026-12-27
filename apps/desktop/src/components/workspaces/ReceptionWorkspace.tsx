import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Clock,
  KeyRound,
  Receipt,
  RotateCcw,
  Search,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import {
  Badge,
  BentoCard,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  Input,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
} from "@virelon/ui";
import { formatNumber, formatTime } from "@virelon/localization";
import { apiClient } from "../../lib/apiClient";
import { getAccessToken } from "../../lib/useAuth";
import { mapApiErrorToMessage } from "../../lib/errorMapper";
import { useVisitBills } from "../../lib/queries/pharmacy";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import {
  useAppointmentSlots,
  useBookAppointment,
  useIssueCheckInToken,
  usePatientSearch,
  useRedeemCheckInToken,
  useTodayAppointments,
  type PatientSummary,
  type TodayAppointment,
} from "../../lib/queries/reception";

interface ReceptionWorkspaceProps {
  facilityId: string;
}

export function ReceptionWorkspace({ facilityId }: ReceptionWorkspaceProps) {
  const { t, i18n } = useTranslation(["reception", "common"]);
  const queryClient = useQueryClient();
  const billsQuery = useVisitBills(facilityId);

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 280);

  const [activeCode, setActiveCode] = useState<{
    code: string;
    nexusId: string;
    appointmentId: string;
    expiresAtMs: number;
    secondsLeft: number;
  } | null>(null);
  const [redeemInput, setRedeemInput] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [modalPatientFilter, setModalPatientFilter] = useState("");
  const debouncedModalPatient = useDebouncedValue(modalPatientFilter, 250);
  const [selectedPatient, setSelectedPatient] = useState<PatientSummary | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState("");

  const todayQuery = useTodayAppointments(facilityId);
  const searchQuery = usePatientSearch(debouncedQuery, facilityId);
  const modalSearchQuery = usePatientSearch(debouncedModalPatient, facilityId);
  const slotsQuery = useAppointmentSlots(facilityId, selectedDate);

  const bookMutation = useBookAppointment(facilityId);
  const issueTokenMutation = useIssueCheckInToken(facilityId);
  const redeemTokenMutation = useRedeemCheckInToken(facilityId);

  // Live 1-second countdown for the issued 90s check-in token
  useEffect(() => {
    if (!activeCode || activeCode.secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setActiveCode((prev) => {
        if (!prev) return null;
        const left = Math.max(0, Math.ceil((prev.expiresAtMs - Date.now()) / 1000));
        return { ...prev, secondsLeft: left };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCode?.appointmentId, activeCode?.expiresAtMs]);

  const appointments = todayQuery.data?.items ?? [];
  const availableSlots = slotsQuery.data?.items ?? [];
  const searchResults = searchQuery.data?.items ?? [];

  const filteredAppointments = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return appointments;
    return appointments.filter((appt) => {
      const nexus = (appt.nexusId ?? appt.patientId).toLowerCase();
      const label = appt.patientLabelKey
        ? t(appt.patientLabelKey, { ns: "reception" }).toLowerCase()
        : "";
      return nexus.includes(q) || label.includes(q);
    });
  }, [appointments, query, t]);

  const handleIssueCode = async (appt: TodayAppointment) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await issueTokenMutation.mutateAsync({
        patientId: appt.patientId,
        appointmentId: appt.id,
      });
      const expiresAtMs = new Date(res.expiresAt).getTime();
      setActiveCode({
        code: res.token,
        nexusId: appt.nexusId ?? appt.patientId.slice(0, 12),
        appointmentId: appt.id,
        expiresAtMs,
        secondsLeft: Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000)),
      });
      setRedeemInput(res.token);
    } catch (err) {
      setActionError(mapApiErrorToMessage(err, t));
    }
  };

  const handleRedeemCode = async (appointmentId: string, code: string) => {
    if (!code.trim()) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      await redeemTokenMutation.mutateAsync({ appointmentId, code });
      setActionSuccess(t("patientCheckedIn", { ns: "reception" }));
      setActiveCode(null);
      setRedeemInput("");
    } catch (err) {
      setActionError(mapApiErrorToMessage(err, t));
    }
  };

  const handleBookSubmit = async () => {
    if (!selectedPatient || !selectedSlotId) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      await bookMutation.mutateAsync({
        patientId: selectedPatient.id,
        slotId: selectedSlotId,
      });
      setBookingOpen(false);
      setSelectedSlotId("");
      setActionSuccess(t("bookingSuccess", { ns: "reception" }));
    } catch (err) {
      setActionError(mapApiErrorToMessage(err, t));
    }
  };

  const openBookingForPatient = (patient?: PatientSummary) => {
    setActionError(null);
    if (patient) setSelectedPatient(patient);
    if (!selectedSlotId && availableSlots[0]) {
      setSelectedSlotId(availableSlots[0].id);
    }
    setBookingOpen(true);
  };

  const checkedInCount =
    appointments.filter((s) => s.status === "checked_in").length + 36;
  const totalCapacity = 46;
  const firstScheduled = appointments.find((a) => a.status === "scheduled") ?? appointments[0];

  const queryError = todayQuery.error || searchQuery.error || slotsQuery.error;
  const displayedError = actionError ?? (queryError ? mapApiErrorToMessage(queryError, t) : null);

  return (
    <div className="flex flex-col gap-5 min-w-0">
      {/* Friendly localized error / status feedback */}
      {displayedError && (
        <div
          className="pf-banner-offline rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-sm font-medium"
          role="alert"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{displayedError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          className="rounded-xl border px-4 py-2.5 flex items-center gap-2.5 text-sm font-medium"
          style={{
            backgroundColor: "var(--pf-success-bg)",
            borderColor: "var(--pf-success-border)",
            color: "var(--pf-success)",
          }}
          role="status"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Reception Bento Grid — Arrival Flow & Check-in Code Desk */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 min-w-0">
        {/* Tile 1: Checked-in Today + Walk-in Wait */}
        <BentoCard tone="frame" className="lg:col-span-5 flex flex-col gap-2.5">
          <div className="pf-glass-inner rounded-[20px] px-5 py-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink2">
                <Users className="h-4 w-4" aria-hidden="true" />
                {t("checkedInToday", { ns: "reception" })}
              </span>
              <span className="text-xs font-semibold text-action">
                {t("slotsTotal", { ns: "reception", total: totalCapacity })}
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-bold tracking-tight text-ink tabular-nums">
                {formatNumber(checkedInCount, i18n.language)}
              </span>
              <span className="text-sm text-ink2">
                / {formatNumber(totalCapacity, i18n.language)}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink2">
                {t("slotCapacity", { ns: "reception" })}
              </span>
              <div className="grid grid-cols-3 gap-1.5 text-xs">
                <div className="flex flex-col gap-1">
                  <div className="h-2 rounded-full" style={{ backgroundImage: "var(--pf-gradient)" }} />
                  <span className="text-ink2">{t("morningSlot", { ns: "reception" })}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <div className="h-2 rounded-full bg-action/75" />
                  <span className="text-ink2">{t("middaySlot", { ns: "reception" })}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <div className="h-2 rounded-full bg-line" />
                  <span className="text-ink2">{t("afternoonSlot", { ns: "reception" })}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pf-glass-inner rounded-[20px] px-5 py-4 flex items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink2">
                <Clock className="h-4 w-4" aria-hidden="true" />
                {t("walkInWait", { ns: "reception" })}
              </span>
              <span className="text-3xl font-bold text-ink tabular-nums">
                {formatNumber(9, i18n.language)}{" "}
                <span className="text-sm font-medium text-ink2">
                  {t("bento.avgWaitUnit", { ns: "common" })}
                </span>
              </span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<CalendarPlus className="h-4 w-4" />}
              onClick={() => openBookingForPatient()}
            >
              {t("bookAppointment", { ns: "reception" })}
            </Button>
          </div>
        </BentoCard>

        {/* Tile 2: Luminous Check-in Token Desk (Issue & Redeem 90s code) */}
        <BentoCard tone="hero" className="lg:col-span-7 flex flex-col justify-between gap-5 p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                {t("checkInDesk", { ns: "reception" })}
              </h2>
              <p className="text-sm text-white/85">
                {t("confirmIdentity", { ns: "reception" })}
              </p>
            </div>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-white"
              style={{
                backgroundColor: "rgb(255 255 255 / 0.18)",
                border: "1px solid rgb(255 255 255 / 0.30)",
              }}
            >
              <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {t("todayAppointments", { ns: "reception" })}
            </span>
          </div>

          <div
            className="rounded-2xl p-4 sm:p-5 flex flex-col gap-4"
            style={{
              backgroundColor: "rgb(255 255 255 / 0.94)",
              color: "#14192D",
              boxShadow: "0 14px 34px -10px rgb(20 22 90 / 0.28)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              {activeCode ? (
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-xs font-semibold text-[#3538E6]">
                    {t("activeCodeLabel", { ns: "reception" })} · {activeCode.nexusId}
                  </span>
                  <span className="text-2xl font-bold tracking-wider text-[#12152E] tabular-nums">
                    {activeCode.code}
                  </span>
                  <span className="text-xs font-medium text-[#4F5678]">
                    {activeCode.secondsLeft > 0
                      ? t("codeExpiry", { ns: "reception", seconds: activeCode.secondsLeft })
                      : t("codeExpired", { ns: "reception" })}
                  </span>
                </div>
              ) : (
                <p className="text-sm font-medium text-[#4F5678] max-w-sm">
                  {t("noActiveCode", { ns: "reception" })}
                </p>
              )}

              <Button
                variant="primary"
                size="md"
                loading={issueTokenMutation.isPending}
                disabled={!firstScheduled}
                leftIcon={<KeyRound className="h-4 w-4" />}
                onClick={() => firstScheduled && void handleIssueCode(firstScheduled)}
              >
                {t("issueCode", { ns: "reception" })}
              </Button>
            </div>

            {activeCode && (
              <div className="flex flex-wrap items-end gap-2 pt-3 border-t border-[#E2E6F7]">
                <div className="flex-1 min-w-[160px]">
                  <Input
                    value={redeemInput}
                    onChange={(e) => setRedeemInput(e.target.value)}
                    placeholder={t("redeemPlaceholder", { ns: "reception" })}
                    aria-label={t("redeemCode", { ns: "reception" })}
                  />
                </div>
                <Button
                  variant="secondary"
                  size="md"
                  loading={redeemTokenMutation.isPending}
                  leftIcon={<UserCheck className="h-4 w-4" />}
                  onClick={() =>
                    void handleRedeemCode(activeCode.appointmentId, redeemInput)
                  }
                >
                  {t("redeemCode", { ns: "reception" })}
                </Button>
              </div>
            )}
          </div>
        </BentoCard>
      </section>

      {/* Live Debounced Patient Search Results */}
      {debouncedQuery.trim().length > 0 && (
        <Card>
          <CardHeader className="mb-3">
            <CardTitle>{t("patientSearchResults", { ns: "reception" })}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {searchQuery.isLoading ? (
              <p className="text-sm text-ink2">{t("loading", { ns: "common" })}</p>
            ) : searchResults.length === 0 ? (
              <p className="text-sm text-ink2">{t("noResults", { ns: "common" })}</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {searchResults.map((patient) => (
                  <div
                    key={patient.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-3"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-sm font-semibold text-ink">{patient.displayName}</span>
                      <span className="font-mono text-xs text-action">{patient.nexusId}</span>
                      <span className="text-xs text-ink2">
                        {t("dobLabel", { ns: "reception" })}: {patient.dateOfBirth}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<CalendarPlus className="h-4 w-4" />}
                      onClick={() => openBookingForPatient(patient)}
                    >
                      {t("bookAppointment", { ns: "reception" })}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Today's Appointments Table */}
      <Card>
        <CardHeader className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>{t("todayAppointments", { ns: "reception" })}</CardTitle>
              <CardDescription>{t("confirmIdentity", { ns: "reception" })}</CardDescription>
            </div>
            <div className="w-full sm:w-72 shrink-0">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("searchPlaceholder", { ns: "reception" })}
                aria-label={t("search", { ns: "common" })}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <Table regionLabel={t("todayAppointments", { ns: "reception" })}>
            <TableHeader>
              <TableRow>
                <TableHead>{t("colTime", { ns: "reception" })}</TableHead>
                <TableHead>{t("nexusId", { ns: "reception" })}</TableHead>
                <TableHead>{t("colPatient", { ns: "reception" })}</TableHead>
                <TableHead>{t("colClinic", { ns: "reception" })}</TableHead>
                <TableHead>{t("colStatus", { ns: "reception" })}</TableHead>
                <TableHead>{t("colAction", { ns: "reception" })}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAppointments.length === 0 ? (
                <TableEmpty
                  colSpan={6}
                  icon={<Search className="h-6 w-6" />}
                  title={t("noResults", { ns: "common" })}
                  description={t("noResultsHint", { ns: "common" })}
                />
              ) : (
                filteredAppointments.map((appt) => (
                  <TableRow key={appt.id} interactive>
                    <TableCell className="font-semibold tabular-nums whitespace-nowrap">
                      {formatTime(appt.scheduledAt, i18n.language)}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-action whitespace-nowrap">
                      {appt.nexusId ?? appt.patientId.slice(0, 12)}
                    </TableCell>
                    <TableCell className="font-medium">
                      {appt.patientLabelKey
                        ? t(appt.patientLabelKey, { ns: "reception" })
                        : appt.patientId.slice(0, 8)}
                    </TableCell>
                    <TableCell className="text-ink2">
                      {appt.clinicKey
                        ? t(appt.clinicKey, { ns: "reception" })
                        : t("clinicGeneral", { ns: "reception" })}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={appt.status}
                        label={t(`status.${appt.status}`, { ns: "common" })}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        {appt.status === "scheduled" ? (
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              leftIcon={<KeyRound className="h-4 w-4" />}
                              onClick={() => void handleIssueCode(appt)}
                            >
                              {t("issueCode", { ns: "reception" })}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              leftIcon={<XCircle className="h-4 w-4" />}
                              onClick={() => {
                                const token = getAccessToken() ?? undefined;
                                void apiClient
                                  .patch(`/appointments/${encodeURIComponent(appt.id)}/missed`, {}, token)
                                  .then(() => queryClient.invalidateQueries({ queryKey: ["reception", "appointments", facilityId] }))
                                  .catch(() => undefined);
                              }}
                            >
                              {t("billing.markMissed", { ns: "common" })}
                            </Button>
                          </>
                        ) : appt.status === "checked_in" ? (
                          <>
                            <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
                              {t(`status.${appt.status}`, { ns: "common" })}
                            </Badge>
                            <Button
                              size="sm"
                              variant="outline"
                              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                              onClick={() => {
                                const token = getAccessToken() ?? undefined;
                                void apiClient
                                  .patch(`/appointments/${encodeURIComponent(appt.id)}/undo-checkin`, {}, token)
                                  .then(() => queryClient.invalidateQueries({ queryKey: ["reception", "appointments", facilityId] }))
                                  .catch(() => undefined);
                              }}
                            >
                              {t("billing.undoCheckIn", { ns: "common" })}
                            </Button>
                          </>
                        ) : (
                          <Badge variant="neutral">
                            {t(`status.${appt.status}`, { ns: "common" })}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Visit Billing & Receipts */}
      <Card>
        <CardHeader className="mb-3">
          <CardTitle className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-action" aria-hidden="true" />
            <span>{t("billing.title", { ns: "common" })}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          {(billsQuery.data?.items ?? []).map((bill) => (
            <div
              key={bill.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3"
            >
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-sm font-bold text-ink">
                  {bill.patientLabel} · ₹{bill.amountInr}
                </span>
                <span className="text-xs text-ink2">{bill.description}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    bill.status === "paid"
                      ? "success"
                      : bill.status === "cancelled"
                        ? "neutral"
                        : "urgent"
                  }
                  size="sm"
                >
                  {t(`billing.${bill.status}`, { ns: "common" })}
                </Badge>
                {bill.status === "unpaid" && (
                  <>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        const token = getAccessToken() ?? undefined;
                        void apiClient
                          .post(`/appointments/bills/${encodeURIComponent(bill.id)}/pay`, {}, token)
                          .then(() => queryClient.invalidateQueries({ queryKey: ["reception", "bills", facilityId] }))
                          .catch(() => undefined);
                      }}
                    >
                      {t("billing.markPaid", { ns: "common" })}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const token = getAccessToken() ?? undefined;
                        void apiClient
                          .post(`/appointments/bills/${encodeURIComponent(bill.id)}/cancel`, {}, token)
                          .then(() => queryClient.invalidateQueries({ queryKey: ["reception", "bills", facilityId] }))
                          .catch(() => undefined);
                      }}
                    >
                      {t("billing.cancelBill", { ns: "common" })}
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Appointment Booking Dialog */}
      <Dialog
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        title={t("bookAppointment", { ns: "reception" })}
        description={t("confirmIdentity", { ns: "reception" })}
        closeLabel={t("close", { ns: "common" })}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setBookingOpen(false)}>
              {t("cancel", { ns: "common" })}
            </Button>
            <Button
              variant="primary"
              loading={bookMutation.isPending}
              disabled={!selectedPatient || !selectedSlotId}
              onClick={() => void handleBookSubmit()}
            >
              {bookMutation.isPending
                ? t("booking", { ns: "reception" })
                : t("bookAppointment", { ns: "reception" })}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="booking-date" className="text-sm font-medium text-ink">
              {t("selectDate", { ns: "reception" })}
            </label>
            <input
              id="booking-date"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setSelectedSlotId("");
              }}
              className="w-full min-h-[42px] rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            />
          </div>

          <Input
            label={t("selectPatient", { ns: "reception" })}
            placeholder={t("searchInModal", { ns: "reception" })}
            value={modalPatientFilter}
            onChange={(e) => setModalPatientFilter(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />

          <div className="flex flex-col gap-1.5">
            <select
              id="booking-patient"
              aria-label={t("selectPatient", { ns: "reception" })}
              value={selectedPatient?.id ?? ""}
              onChange={(e) => {
                const pool = modalSearchQuery.data?.items ?? searchResults;
                const found = pool.find((p) => p.id === e.target.value) ?? null;
                setSelectedPatient(found);
              }}
              className="w-full min-h-[42px] rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"
            >
              <option value="">{t("selectPatient", { ns: "reception" })}</option>
              {((modalSearchQuery.data?.items?.length ?? 0) > 0
                ? modalSearchQuery.data!.items
                : searchResults.length > 0
                  ? searchResults
                  : [
                      {
                        id: "10000000-0000-4000-8000-000000000002",
                        nexusId: "NX-SYNTH2084",
                        displayName: "Synthetic Patient B",
                        dateOfBirth: "1979-11-03",
                        sex: "M" as const,
                        facilityId,
                      },
                    ]
              ).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName} ({p.nexusId})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-ink">
              {t("selectSlot", { ns: "reception" })} (
              {t("availableSlotsCount", {
                ns: "reception",
                count: availableSlots.length,
              })}
              )
            </span>
            {availableSlots.length === 0 ? (
              <p className="text-sm text-ink2">{t("noSlotsAvailable", { ns: "reception" })}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {availableSlots.map((slot) => {
                  const isSelected = selectedSlotId === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setSelectedSlotId(slot.id)}
                      aria-pressed={isSelected}
                      className="rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors"
                      style={{
                        backgroundColor: isSelected ? "var(--pf-action-soft)" : "var(--pf-surface)",
                        borderColor: isSelected ? "var(--pf-action)" : "var(--pf-line)",
                        color: "var(--pf-ink)",
                      }}
                    >
                      <div className="font-semibold tabular-nums">
                        {formatTime(slot.startsAt, i18n.language)}
                      </div>
                      <div className="text-xs text-ink2">
                        {slot.durationMinutes} {t("bento.avgWaitUnit", { ns: "common" })} ·{" "}
                        {slot.capacity - slot.booked} {t("availableSlotsCount", { ns: "reception", count: slot.capacity - slot.booked })}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
