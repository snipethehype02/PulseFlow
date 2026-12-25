import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  BarChart3,
  Clock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  Badge,
  BentoCard,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@virelon/ui";
import { formatNumber, formatTime } from "@virelon/localization";
import {
  useAuditLog,
  useOperationsAggregate,
  useOverdueHandoffs,
} from "../../lib/queries/operations";

interface OperationsWorkspaceProps {
  facilityId: string;
}

export function OperationsWorkspace({ facilityId }: OperationsWorkspaceProps) {
  const { t, i18n } = useTranslation(["operations", "common"]);
  const aggQuery = useOperationsAggregate(facilityId);
  const handoffsQuery = useOverdueHandoffs(facilityId);
  const auditQuery = useAuditLog(facilityId);

  const booked = aggQuery.data?.appointmentsBooked ?? 64;
  const checkedIn = aggQuery.data?.appointmentsCheckedIn ?? 49;
  const oldestWait = aggQuery.data?.oldestRoutineWaitMinutes ?? 34;
  const pendingReceipts = aggQuery.data?.pendingLabReceipts ?? 7;
  const pendingRelease = aggQuery.data?.reportsPendingRelease ?? 5;
  const checkInPct = booked > 0 ? Math.round((checkedIn / booked) * 100) : 0;

  const overdueItems = handoffsQuery.data ?? [];
  const auditRows = auditQuery.data ?? [];

  return (
    <div className="flex flex-col gap-5 min-w-0">
      {/* Zero-PHI privacy banner */}
      <div
        className="pf-glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        role="note"
      >
        <div className="flex items-center gap-2.5 text-sm font-medium text-ink">
          <ShieldAlert className="h-4 w-4 text-action shrink-0" aria-hidden="true" />
          <span>{t("noClinicalContent", { ns: "operations" })}</span>
        </div>
        <Badge variant="action" size="sm">
          {t("facilityOverview", { ns: "operations" })}
        </Badge>
      </div>

      {/* Operations Bento Architecture — Aggregate KPIs + Opaque Overdue Tokens */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 min-w-0">
        <BentoCard tone="frame" className="lg:col-span-7 flex flex-col gap-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="pf-glass-inner rounded-[20px] p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-ink2">{t("booked", { ns: "operations" })}</span>
                <span className="text-3xl font-bold text-ink tabular-nums">
                  {formatNumber(booked, i18n.language)}
                </span>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="text-xs font-semibold text-ink2">{t("checkedIn", { ns: "operations" })}</span>
                <span className="text-2xl font-bold text-action tabular-nums">
                  {formatNumber(checkedIn, i18n.language)}
                </span>
              </div>
            </div>

            <div className="pf-glass-inner rounded-[20px] p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-ink2">{t("oldestWait", { ns: "operations" })}</span>
                <span className="text-3xl font-bold text-urgent tabular-nums">
                  {formatNumber(oldestWait, i18n.language)}{" "}
                  <span className="text-sm font-medium text-ink2">{t("bento.avgWaitUnit", { ns: "common" })}</span>
                </span>
              </div>
              <Clock className="h-6 w-6 text-urgent shrink-0" aria-hidden="true" />
            </div>
          </div>

          <div className="pf-glass-inner rounded-[20px] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-ink2">{t("pendingReceipts", { ns: "operations" })}</span>
                <span className="text-2xl font-bold text-ink tabular-nums">{formatNumber(pendingReceipts, i18n.language)}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-ink2">{t("pendingRelease", { ns: "operations" })}</span>
                <span className="text-2xl font-bold text-ink tabular-nums">{formatNumber(pendingRelease, i18n.language)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90" aria-hidden="true">
                <circle cx="22" cy="22" r="18" fill="none" stroke="var(--pf-line)" strokeWidth="4" />
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke="var(--pf-action)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={`${(checkInPct / 100) * 113.1} 113.1`}
                />
              </svg>
              <span className="text-sm font-bold text-ink tabular-nums">{checkInPct}%</span>
            </div>
          </div>
        </BentoCard>

        <BentoCard tone="frame" className="lg:col-span-5 flex flex-col gap-2.5">
          <div className="pf-glass-inner rounded-[20px] px-5 py-3.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
              <AlertTriangle className="h-4 w-4 text-urgent" aria-hidden="true" />
              {t("overdueHandoffs", { ns: "operations" })}
            </span>
            <Badge variant="urgent" size="sm">
              {formatNumber(overdueItems.length, i18n.language)}
            </Badge>
          </div>

          {overdueItems.map((item) => (
            <div
              key={item.id}
              className="pf-glass-inner rounded-[18px] px-5 py-3 flex items-center justify-between gap-3"
            >
              <div className="flex flex-col">
                <span className="font-mono text-sm font-bold text-ink">{item.caseToken}</span>
                <span className="text-xs text-ink2">
                  {t("responsibleTeam", { ns: "operations" })}: {t(item.teamKey, { ns: "operations" })}
                </span>
              </div>
              <Badge variant="emergency" size="sm">
                {t("overdueBy", { ns: "operations", minutes: item.overdueMinutes })}
              </Badge>
            </div>
          ))}
        </BentoCard>
      </section>

      {/* Non-PHI Audit Log Table */}
      <Card>
        <CardHeader className="mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-action" aria-hidden="true" />
            <CardTitle>{t("auditLog", { ns: "operations" })}</CardTitle>
          </div>
          <CardDescription>{t("noClinicalContent", { ns: "operations" })}</CardDescription>
        </CardHeader>
        <CardContent>
          <Table regionLabel={t("auditLog", { ns: "operations" })}>
            <TableHeader>
              <TableRow>
                <TableHead>{t("actor", { ns: "operations" })}</TableHead>
                <TableHead>{t("action", { ns: "operations" })}</TableHead>
                <TableHead>{t("outcome", { ns: "operations" })}</TableHead>
                <TableHead>{t("timestamp", { ns: "operations" })}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {auditRows.map((row) => (
                <TableRow key={row.id} interactive>
                  <TableCell className="font-mono text-xs font-semibold text-ink">
                    {row.actor}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-action">
                    {row.action}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={row.outcome === "success" ? "success" : "emergency"}
                      icon={<ShieldCheck className="h-3.5 w-3.5" />}
                    >
                      {row.outcome === "success"
                        ? t("outcomeSuccess", { ns: "operations" })
                        : t("outcomeDenied", { ns: "operations" })}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-ink2 whitespace-nowrap">
                    {formatTime(row.timestamp, i18n.language)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
