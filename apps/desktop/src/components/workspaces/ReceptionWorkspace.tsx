import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  KeyRound,
  Search,
  UserCheck,
  Users,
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
  Input,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
  type WorkflowStatus,
} from "@virelon/ui";
import { formatNumber } from "@virelon/localization";

interface ReceptionSlot {
  id: string;
  time: string;
  nexusId: string;
  patientKey: "patientAliasA" | "patientAliasB" | "patientAliasC" | "patientAliasD" | "patientAliasE";
  clinicKey: "clinicGeneral" | "clinicCardio" | "clinicOrtho";
  status: Extract<WorkflowStatus, "scheduled" | "checked_in" | "in_progress" | "no_show">;
}

const INITIAL_SLOTS: readonly ReceptionSlot[] = [
  { id: "rec-1", time: "10:30", nexusId: "NX-SYNTH1041", patientKey: "patientAliasA", clinicKey: "clinicGeneral", status: "checked_in" },
  { id: "rec-2", time: "10:45", nexusId: "NX-SYNTH2084", patientKey: "patientAliasB", clinicKey: "clinicCardio", status: "scheduled" },
  { id: "rec-3", time: "11:00", nexusId: "NX-SYNTH3192", patientKey: "patientAliasC", clinicKey: "clinicOrtho", status: "in_progress" },
  { id: "rec-4", time: "11:15", nexusId: "NX-SYNTH4405", patientKey: "patientAliasD", clinicKey: "clinicGeneral", status: "scheduled" },
  { id: "rec-5", time: "11:30", nexusId: "NX-SYNTH5920", patientKey: "patientAliasE", clinicKey: "clinicCardio", status: "no_show" },
];

export function ReceptionWorkspace() {
  const { t, i18n } = useTranslation(["reception", "common"]);
  const [slots, setSlots] = useState<ReceptionSlot[]>([...INITIAL_SLOTS]);
  const [query, setQuery] = useState("");
  const [activeCode, setActiveCode] = useState<{ code: string; nexusId: string; secondsLeft: number } | null>(null);

  useEffect(() => {
    if (!activeCode || activeCode.secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setActiveCode((prev) =>
        prev && prev.secondsLeft > 0 ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : prev
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCode]);

  const issueCheckInCode = (nexusId: string) => {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    setActiveCode({ code: `CHK-${suffix}`, nexusId, secondsLeft: 90 });
  };

  const markCheckedIn = (id: string) => {
    setSlots((prev) =>
      prev.map((slot) => (slot.id === id ? { ...slot, status: "checked_in" } : slot))
    );
  };

  const filteredSlots = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return slots;
    return slots.filter((slot) => {
      const name = t(slot.patientKey, { ns: "reception" }).toLowerCase();
      return slot.nexusId.toLowerCase().includes(q) || name.includes(q);
    });
  }, [query, slots, t]);

  const checkedInCount = slots.filter((s) => s.status === "checked_in").length + 36;
  const totalCapacity = 46;

  return (
    <div className="flex flex-col gap-5 min-w-0">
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
              <span className="text-sm text-ink2">/ {formatNumber(totalCapacity, i18n.language)}</span>
            </div>

            {/* 3-period slot capacity bar */}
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
                {formatNumber(9, i18n.language)} <span className="text-sm font-medium text-ink2">{t("bento.avgWaitUnit", { ns: "common" })}</span>
              </span>
            </div>
            <Badge variant="success" size="md">
              {t("walkIn", { ns: "reception" })}
            </Badge>
          </div>
        </BentoCard>

        {/* Tile 2: Luminous Check-in Token Desk */}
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
              style={{ backgroundColor: "rgb(255 255 255 / 0.18)", border: "1px solid rgb(255 255 255 / 0.30)" }}
            >
              <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {t("todayAppointments", { ns: "reception" })}
            </span>
          </div>

          <div
            className="rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
            style={{
              backgroundColor: "rgb(255 255 255 / 0.92)",
              color: "#14192D",
              boxShadow: "0 14px 34px -10px rgb(20 22 90 / 0.28)",
            }}
          >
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
              leftIcon={<KeyRound className="h-4 w-4" />}
              onClick={() => issueCheckInCode("NX-SYNTH2084")}
            >
              {t("issueCode", { ns: "reception" })}
            </Button>
          </div>
        </BentoCard>
      </section>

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
              {filteredSlots.length === 0 ? (
                <TableEmpty
                  colSpan={6}
                  icon={<Search className="h-6 w-6" />}
                  title={t("noResults", { ns: "common" })}
                  description={t("noResultsHint", { ns: "common" })}
                />
              ) : (
                filteredSlots.map((slot) => (
                  <TableRow key={slot.id} interactive>
                    <TableCell className="font-semibold tabular-nums whitespace-nowrap">
                      {slot.time}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-action whitespace-nowrap">
                      {slot.nexusId}
                    </TableCell>
                    <TableCell className="font-medium">
                      {t(slot.patientKey, { ns: "reception" })}
                    </TableCell>
                    <TableCell className="text-ink2">
                      {t(slot.clinicKey, { ns: "reception" })}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={slot.status}
                        label={t(`status.${slot.status}`, { ns: "common" })}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        {slot.status === "scheduled" ? (
                          <Button
                            size="sm"
                            variant="primary"
                            leftIcon={<UserCheck className="h-4 w-4" />}
                            onClick={() => markCheckedIn(slot.id)}
                          >
                            {t("checkIn", { ns: "reception" })}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<CheckCircle2 className="h-4 w-4" />}
                            onClick={() => issueCheckInCode(slot.nexusId)}
                          >
                            {t("issueCode", { ns: "reception" })}
                          </Button>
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
    </div>
  );
}
