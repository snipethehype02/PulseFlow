import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, Eye, FlaskConical, Search } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PriorityBadge,
  StatusBadge,
  StatusTrack,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
  type HandoffStatus,
  type HandoffStep,
  type PriorityLevel,
  type SortDirection,
} from "@virelon/ui";
import { formatTime } from "@virelon/localization";
import { BentoOverview, type BentoOrderSummary } from "../layout/BentoOverview";
import { useQueueEvents } from "../../lib/useQueueEvents";
import { useAdvanceOrderStep, useLabQueue } from "../../lib/queries/laboratory";
import { useReleaseReport, useReports } from "../../lib/queries/reports";

interface LabWorkspaceProps {
  facilityId: string;
  roleHeading: string;
  facilityLabel: string;
  orders: readonly BentoOrderSummary[];
  statusLabels: Record<HandoffStatus, string>;
  trackStateLabels: {
    completed: string;
    current: string;
    pending: string;
  };
  onInspectOrder: (order: BentoOrderSummary) => void;
}

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  emergency: 0,
  urgent: 1,
  normal: 2,
};

const STEP_ACTION_KEY: Record<Exclude<HandoffStep, "released">, string> = {
  ordered: "acknowledge",
  acknowledged: "startSample",
  started: "markProcessed",
  processed: "verifySample",
  verified: "releaseReport",
};

export function LabWorkspace({
  facilityId,
  roleHeading,
  facilityLabel,
  orders: fallbackOrders,
  statusLabels,
  trackStateLabels,
  onInspectOrder,
}: LabWorkspaceProps) {
  const { t, i18n } = useTranslation(["laboratory", "reports", "common"]);
  const queueQuery = useLabQueue(facilityId);
  const advanceMutation = useAdvanceOrderStep(facilityId);
  const reportsQuery = useReports(facilityId);
  const releaseReportMutation = useReleaseReport(facilityId);
  useQueueEvents(facilityId, true);

  const [benchStep, setBenchStep] = useState<HandoffStep>("started");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState<"priority" | "updated">("priority");
  const [sortDir, setSortDir] = useState<SortDirection>("asc");

  const orders = queueQuery.data?.items ?? fallbackOrders;

  const advanceBench = async () => {
    const res = await advanceMutation.mutateAsync({
      orderId: orders[0]?.id ?? "ord-1",
      currentStep: benchStep,
    });
    setBenchStep(res.nextStep);
  };

  const toggleSort = (key: "priority" | "updated") => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const filteredOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const matches = orders.filter((order) => {
      if (!query) return true;
      const testName = t(`shell.tests.${order.testKey}`, { ns: "common" }).toLowerCase();
      return order.token.toLowerCase().includes(query) || testName.includes(query);
    });

    return [...matches].sort((a, b) => {
      const factor = sortDir === "desc" ? -1 : 1;
      if (sortKey === "priority") {
        const diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        return (diff !== 0 ? diff : a.updatedMinutesAgo - b.updatedMinutesAgo) * factor;
      }
      return (a.updatedMinutesAgo - b.updatedMinutesAgo) * factor;
    });
  }, [orders, searchQuery, sortKey, sortDir, t]);

  const nextActionLabel =
    benchStep === "released"
      ? t("claimNext", { ns: "laboratory" })
      : t(STEP_ACTION_KEY[benchStep], { ns: "laboratory" });

  return (
    <div className="flex flex-col gap-5 min-w-0">
      {/* Lab Bento Grid + Shared-Element View Transitions */}
      <BentoOverview
        roleLabel={roleHeading}
        facilityLabel={facilityLabel}
        orders={orders}
        statusLabels={statusLabels}
        trackStateLabels={trackStateLabels}
        onInspectOrder={onInspectOrder}
      />

      {/* Active Bench Spotlight */}
      <Card>
        <CardHeader className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
              >
                <FlaskConical className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <CardTitle>
                  {t("activeBench", { ns: "laboratory" })} · T-0412
                </CardTitle>
                <CardDescription>
                  {t("shell.tests.troponin", { ns: "common" })} ·{" "}
                  {t("runningNotInterrupted", { ns: "laboratory" })}
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PriorityBadge
                priority="emergency"
                label={t("priority.emergency", { ns: "common" })}
                size="md"
              />
              <Button
                size="sm"
                variant="primary"
                loading={advanceMutation.isPending}
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => void advanceBench()}
              >
                {nextActionLabel}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <StatusTrack
            currentStatus={benchStep}
            labels={statusLabels}
            ariaLabel={t("handoffTrack", { ns: "laboratory" })}
            stateLabels={trackStateLabels}
          />
        </CardContent>
      </Card>

      {/* Ready Queue Table */}
      <Card>
        <CardHeader className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>{t("readyQueue", { ns: "laboratory" })}</CardTitle>
              <CardDescription>{t("barcodeHint", { ns: "laboratory" })}</CardDescription>
            </div>
            <div className="w-full sm:w-72 shrink-0">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("shell.filterPlaceholder", { ns: "common" })}
                aria-label={t("search", { ns: "common" })}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <Table regionLabel={t("shell.tableLabel", { ns: "common" })}>
            <TableHeader>
              <TableRow>
                <TableHead>{t("shell.colToken", { ns: "common" })}</TableHead>
                <TableHead>{t("shell.colTest", { ns: "common" })}</TableHead>
                <TableHead
                  sortable
                  sortDirection={sortKey === "priority" ? sortDir : null}
                  onSort={() => toggleSort("priority")}
                >
                  {t("shell.colPriority", { ns: "common" })}
                </TableHead>
                <TableHead>{t("shell.colStatus", { ns: "common" })}</TableHead>
                <TableHead className="min-w-[260px]">{t("shell.colTrack", { ns: "common" })}</TableHead>
                <TableHead
                  sortable
                  sortDirection={sortKey === "updated" ? sortDir : null}
                  onSort={() => toggleSort("updated")}
                >
                  {t("shell.colUpdated", { ns: "common" })}
                </TableHead>
                <TableHead>{t("shell.colAction", { ns: "common" })}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.length === 0 ? (
                <TableEmpty
                  colSpan={7}
                  icon={<Search className="h-6 w-6" />}
                  title={t("noResults", { ns: "common" })}
                  description={t("noResultsHint", { ns: "common" })}
                  action={
                    <Button variant="outline" size="sm" onClick={() => setSearchQuery("")}>
                      {t("cancel", { ns: "common" })}
                    </Button>
                  }
                />
              ) : (
                filteredOrders.map((order) => (
                  <TableRow key={order.id} interactive>
                    <TableCell className="font-semibold whitespace-nowrap">{order.token}</TableCell>
                    <TableCell className="font-medium">
                      {t(`shell.tests.${order.testKey}`, { ns: "common" })}
                    </TableCell>
                    <TableCell>
                      <PriorityBadge
                        priority={order.priority}
                        label={t(`priority.${order.priority}`, { ns: "common" })}
                      />
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={order.status}
                        label={statusLabels[order.status]}
                      />
                    </TableCell>
                    <TableCell>
                      <StatusTrack
                        currentStatus={order.status}
                        labels={statusLabels}
                        ariaLabel={t("trackState.ariaLabel", { ns: "common" })}
                        stateLabels={trackStateLabels}
                        variant="compact"
                      />
                    </TableCell>
                    <TableCell className="text-ink2 whitespace-nowrap">
                      {formatTime(Date.now() - order.updatedMinutesAgo * 60_000, i18n.language)}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<Eye className="h-4 w-4" />}
                        onClick={() => onInspectOrder(order)}
                      >
                        {t("shell.viewTrack", { ns: "common" })}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* PulseVault Reports Release Desk */}
      <Card>
        <CardHeader className="mb-3">
          <CardTitle>{t("title", { ns: "reports" })}</CardTitle>
          <CardDescription>{t("emergencyDisclaimer", { ns: "reports" })}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          {(reportsQuery.data?.items ?? []).map((rep) => {
            const heldForDoctor = Boolean(rep.isCritical && !rep.doctorAcknowledgedAt && rep.status !== "released");
            return (
              <div
                key={rep.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{rep.testName}</span>
                    {heldForDoctor && (
                      <Badge variant="emergency" size="sm">
                        {t("criticalHold.holdBadge", { ns: "common" })}
                      </Badge>
                    )}
                    {rep.isCritical && rep.doctorAcknowledgedAt && (
                      <Badge variant="success" size="sm">
                        {t("criticalHold.ackedBadge", { ns: "common" })}
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-ink2">
                    {rep.rows.map((r) => `${r.analyte}: ${r.value} ${r.unit}`).join(" · ")}
                    {rep.sealCode ? ` · #${rep.sealCode}` : ""}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    status={rep.status}
                    label={t(rep.status, { ns: "reports" })}
                  />
                  {rep.status === "verified" && (
                    <Button
                      size="sm"
                      variant={heldForDoctor ? "outline" : "primary"}
                      disabled={heldForDoctor}
                      loading={releaseReportMutation.isPending}
                      onClick={() => void releaseReportMutation.mutateAsync(rep.id)}
                    >
                      {heldForDoctor
                        ? t("criticalHold.releaseBlocked", { ns: "common" })
                        : t("releaseReport", { ns: "laboratory" })}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
