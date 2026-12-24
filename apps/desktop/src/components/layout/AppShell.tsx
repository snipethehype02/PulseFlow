import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Activity,
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Eye,
  FlaskConical,
  Globe,
  HelpCircle,
  Layers,
  LogOut,
  Palette,
  RefreshCw,
  Search,
  Stethoscope,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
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
  cn,
  type HandoffStatus,
  type PriorityLevel,
  type SortDirection,
} from "@pulseflow/ui";
import {
  SUPPORTED_LOCALES,
  LOCALE_META,
  formatNumber,
  formatTime,
} from "@pulseflow/localization";
import {
  FACILITY_OPTIONS,
  useSessionStore,
  type FacilityKey,
} from "../../lib/sessionStore";
import {
  resolveConnectionState,
  useConnectionStore,
  type ConnectionMode,
} from "../../lib/connectionStore";
import { PulseFlowMark } from "../brand/PulseFlowMark";
import { ComponentShowcase } from "./ComponentShowcase";
import type { AppTheme } from "../../app/App";

interface AppShellProps {
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
}

type NavKey = "reception" | "doctor" | "laboratory" | "operations" | "components";

interface SyntheticOrder {
  id: string;
  token: string;
  testKey: "cbc" | "troponin" | "bmp" | "hba1c" | "lft" | "crp";
  priority: PriorityLevel;
  status: HandoffStatus;
  updatedMinutesAgo: number;
}

const SYNTHETIC_ORDERS: readonly SyntheticOrder[] = [
  { id: "ord-1", token: "T-0412", testKey: "troponin", priority: "emergency", status: "started", updatedMinutesAgo: 4 },
  { id: "ord-2", token: "T-0415", testKey: "cbc", priority: "urgent", status: "processed", updatedMinutesAgo: 11 },
  { id: "ord-3", token: "T-0418", testKey: "bmp", priority: "urgent", status: "acknowledged", updatedMinutesAgo: 16 },
  { id: "ord-4", token: "T-0420", testKey: "hba1c", priority: "normal", status: "verified", updatedMinutesAgo: 23 },
  { id: "ord-5", token: "T-0422", testKey: "lft", priority: "normal", status: "released", updatedMinutesAgo: 31 },
  { id: "ord-6", token: "T-0425", testKey: "crp", priority: "normal", status: "ordered", updatedMinutesAgo: 38 },
] as const;

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  emergency: 0,
  urgent: 1,
  normal: 2,
};

export function AppShell({ theme, onThemeChange }: AppShellProps) {
  const { t, i18n } = useTranslation();
  const { session, facilityKey, setFacilityKey, clearSession } = useSessionStore();
  const {
    browserOnline,
    lastSyncedAt,
    previewMode,
    setPreviewMode,
    markSynced,
  } = useConnectionStore();

  const initialNav: NavKey =
    session && session.staffMember.role !== "patient_assisted"
      ? session.staffMember.role
      : "reception";

  const [activeNav, setActiveNav] = useState<NavKey>(initialNav);
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState<"priority" | "updated">("priority");
  const [sortDir, setSortDir] = useState<SortDirection>("asc");
  const [selectedOrder, setSelectedOrder] = useState<SyntheticOrder | null>(null);

  if (!session) return null;

  const { staffMember } = session;
  const connectionState = resolveConnectionState(browserOnline, previewMode);

  const navItems: readonly {
    key: NavKey;
    label: string;
    Icon: typeof ClipboardCheck;
  }[] = [
    { key: "reception", label: t("nav.reception"), Icon: ClipboardCheck },
    { key: "doctor", label: t("nav.doctor"), Icon: Stethoscope },
    { key: "laboratory", label: t("nav.laboratory"), Icon: FlaskConical },
    { key: "operations", label: t("nav.operations"), Icon: BarChart3 },
    { key: "components", label: t("nav.designSystem"), Icon: Layers },
  ];

  const statusLabels: Record<HandoffStatus, string> = {
    ordered: t("status.ordered"),
    acknowledged: t("status.acknowledged"),
    started: t("status.started"),
    processed: t("status.processed"),
    verified: t("status.verified"),
    released: t("status.released"),
    cancelled: t("status.cancelled"),
  };

  const trackStateLabels = {
    completed: t("trackState.completed"),
    current: t("trackState.current"),
    pending: t("trackState.pending"),
  };

  const filteredOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const matches = SYNTHETIC_ORDERS.filter((order) => {
      if (!query) return true;
      const testName = t(`shell.tests.${order.testKey}`).toLowerCase();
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
  }, [searchQuery, sortKey, sortDir, t]);

  function toggleSort(key: "priority" | "updated") {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  const formattedLastSync = formatTime(lastSyncedAt, i18n.language);

  const summaryCounts = {
    active: SYNTHETIC_ORDERS.filter((o) => o.status !== "released").length,
    emergency: SYNTHETIC_ORDERS.filter((o) => o.priority === "emergency").length,
    urgent: SYNTHETIC_ORDERS.filter((o) => o.priority === "urgent").length,
    released: SYNTHETIC_ORDERS.filter((o) => o.status === "released").length,
  };

  const roleHeading =
    activeNav === "components"
      ? t("showcase.title")
      : t(`roles.${activeNav}`);

  const roleSubtitle =
    activeNav === "components"
      ? t("showcase.description")
      : t(`roleDescriptions.${activeNav}`);

  const activeTimestamps = selectedOrder
    ? {
        ordered: formatTime(
          Date.now() - (selectedOrder.updatedMinutesAgo + 42) * 60_000,
          i18n.language
        ),
        acknowledged:
          selectedOrder.status !== "ordered"
            ? formatTime(
                Date.now() - (selectedOrder.updatedMinutesAgo + 28) * 60_000,
                i18n.language
              )
            : undefined,
        started:
          ["started", "processed", "verified", "released"].includes(selectedOrder.status)
            ? formatTime(
                Date.now() - (selectedOrder.updatedMinutesAgo + 16) * 60_000,
                i18n.language
              )
            : undefined,
        processed:
          ["processed", "verified", "released"].includes(selectedOrder.status)
            ? formatTime(
                Date.now() - (selectedOrder.updatedMinutesAgo + 8) * 60_000,
                i18n.language
              )
            : undefined,
        verified:
          ["verified", "released"].includes(selectedOrder.status)
            ? formatTime(
                Date.now() - (selectedOrder.updatedMinutesAgo + 3) * 60_000,
                i18n.language
              )
            : undefined,
        released:
          selectedOrder.status === "released"
            ? formatTime(Date.now() - selectedOrder.updatedMinutesAgo * 60_000, i18n.language)
            : undefined,
      }
    : undefined;

  return (
    <div className="flex flex-1 min-h-0 w-full flex-col bg-canvas text-ink overflow-x-clip">
      {/* Skip link for keyboard navigation */}
      <a href="#main-content" className="skip-link">
        {t("skipToContent")}
      </a>

      {/* ─── Top Bar ──────────────────────────────────────────────────────── */}
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-2.5 shrink-0">
        {/* Left: Brand + active user/role */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <PulseFlowMark size={30} />
            <span className="text-lg font-bold tracking-tight text-ink leading-tight">
              {t("appName")}
            </span>
          </div>

          <span className="hidden sm:inline-block h-5 w-px bg-line" aria-hidden="true" />

          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-sm font-medium text-ink2 break-words">
              {t(`roleNames.${staffMember.role === "patient_assisted" ? "reception" : staffMember.role}`)}
            </span>
            <Badge variant="action" size="sm">
              {t(`roles.${staffMember.role}`)}
            </Badge>
          </div>
        </div>

        {/* Right: Facility, Language, Theme, Connection indicator */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {/* Facility switcher */}
          <label className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 min-h-[40px] text-sm text-ink hover:border-action focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-action">
            <Building2 className="h-4 w-4 shrink-0 text-ink2" aria-hidden="true" />
            <span className="sr-only">{t("selectFacility")}</span>
            <select
              value={facilityKey}
              onChange={(e) => setFacilityKey(e.target.value as FacilityKey)}
              aria-label={t("selectFacility")}
              className="bg-transparent text-sm font-medium text-ink focus:outline-none cursor-pointer pr-1"
            >
              {FACILITY_OPTIONS.map((f) => (
                <option key={f.key} value={f.key} className="bg-surface text-ink">
                  {t(`facilities.${f.key}`)}
                </option>
              ))}
            </select>
          </label>

          {/* Language switcher */}
          <label className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 min-h-[40px] text-sm text-ink hover:border-action focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-action">
            <Globe className="h-4 w-4 shrink-0 text-ink2" aria-hidden="true" />
            <span className="sr-only">{t("selectLanguage")}</span>
            <select
              value={i18n.language}
              onChange={(e) => void i18n.changeLanguage(e.target.value)}
              aria-label={t("selectLanguage")}
              className="bg-transparent text-sm font-medium text-ink focus:outline-none cursor-pointer"
            >
              {SUPPORTED_LOCALES.map((code) => (
                <option key={code} value={code} className="bg-surface text-ink">
                  {LOCALE_META[code].nativeLabel}
                </option>
              ))}
            </select>
          </label>

          {/* Theme switcher */}
          <label className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 min-h-[40px] text-sm text-ink hover:border-action focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-action">
            <Palette className="h-4 w-4 shrink-0 text-ink2" aria-hidden="true" />
            <span className="sr-only">{t("selectTheme")}</span>
            <select
              value={theme}
              onChange={(e) => onThemeChange(e.target.value as AppTheme)}
              aria-label={t("selectTheme")}
              className="bg-transparent text-sm font-medium text-ink focus:outline-none cursor-pointer"
            >
              <option value="default" className="bg-surface text-ink">
                {t("themeHandoff")}
              </option>
              <option value="ledger" className="bg-surface text-ink">
                {t("themeLedger")}
              </option>
              <option value="night" className="bg-surface text-ink">
                {t("themeNight")}
              </option>
            </select>
          </label>

          {/* Live status pill */}
          <Badge
            variant={
              connectionState === "offline"
                ? "emergency"
                : connectionState === "stale"
                  ? "urgent"
                  : "success"
            }
            size="sm"
            icon={
              connectionState === "offline" ? (
                <WifiOff className="h-3.5 w-3.5" />
              ) : connectionState === "stale" ? (
                <Clock className="h-3.5 w-3.5" />
              ) : (
                <Wifi className="h-3.5 w-3.5" />
              )
            }
          >
            {connectionState === "offline"
              ? t("shell.simulateOffline")
              : connectionState === "stale"
                ? t("shell.simulateStale")
                : t("online")}
          </Badge>
        </div>
      </header>

      {/* ─── Offline / Stale Banner ───────────────────────────────────────── */}
      {connectionState === "offline" && (
        <div
          className="pf-banner-offline flex flex-wrap items-center justify-between gap-3 px-4 py-2 text-sm font-medium shrink-0"
          role="alert"
          aria-live="assertive"
        >
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{t("offline")}</span>
            <span className="text-xs opacity-85">
              ({t("lastSync")}: {formattedLastSync})
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={markSynced}
          >
            {t("retry")}
          </Button>
        </div>
      )}

      {connectionState === "stale" && (
        <div
          className="pf-banner-stale flex flex-wrap items-center justify-between gap-3 px-4 py-2 text-sm font-medium shrink-0"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{t("stale")}</span>
            <span className="text-xs opacity-85">
              ({t("lastSync")}: {formattedLastSync})
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={markSynced}
          >
            {t("refresh")}
          </Button>
        </div>
      )}

      {/* ─── Body: Nav Rail + Main Content ────────────────────────────────── */}
      <div className="flex flex-1 flex-col md:flex-row min-h-0 min-w-0">
        {/* Left Navigation Rail */}
        <nav
          aria-label={t("primaryNavigation")}
          className={cn(
            "flex md:flex-col border-b md:border-b-0 md:border-r border-line bg-surface shrink-0",
            "transition-[width] duration-150 motion-reduce:transition-none",
            navCollapsed ? "md:w-[72px]" : "md:w-[216px]"
          )}
        >
          {/* Collapse toggle (desktop rail) */}
          <div className="hidden md:flex items-center justify-end px-2.5 pt-2.5 pb-1">
            <button
              type="button"
              onClick={() => setNavCollapsed((v) => !v)}
              aria-expanded={!navCollapsed}
              aria-label={navCollapsed ? t("expandNav") : t("collapseNav")}
              title={navCollapsed ? t("expandNav") : t("collapseNav")}
              className={cn(
                "inline-flex h-10 w-10 items-center justify-center rounded-md text-ink2",
                "hover:bg-canvas hover:text-ink transition-colors duration-150 motion-reduce:transition-none",
                "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
              )}
            >
              {navCollapsed ? (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Nav items */}
          <div className="flex flex-1 flex-row md:flex-col flex-wrap md:flex-nowrap gap-1 p-2 min-w-0">
            {navItems.map(({ key, label, Icon }) => {
              const isActive = activeNav === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveNav(key)}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={navCollapsed ? label : undefined}
                  title={navCollapsed ? label : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md min-h-[42px] px-3 py-2 text-sm font-medium",
                    "transition-colors duration-150 motion-reduce:transition-none",
                    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
                    navCollapsed ? "md:justify-center md:px-2" : "md:w-full text-left",
                    isActive
                      ? "font-semibold border"
                      : "text-ink2 hover:bg-canvas hover:text-ink border border-transparent"
                  )}
                  style={
                    isActive
                      ? {
                          backgroundColor: "var(--pf-action-soft)",
                          color: "var(--pf-action)",
                          borderColor: "var(--pf-action-border, var(--pf-line))",
                        }
                      : undefined
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span
                    className={cn(
                      "break-words leading-snug",
                      navCollapsed && "md:sr-only"
                    )}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bottom actions: Help & Sign out */}
          <div className="flex flex-row md:flex-col gap-1 border-l md:border-l-0 md:border-t border-line p-2 shrink-0">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label={navCollapsed ? t("nav.help") : undefined}
              title={navCollapsed ? t("nav.help") : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-md min-h-[42px] px-3 py-2 text-sm font-medium text-ink2",
                "hover:bg-canvas hover:text-ink transition-colors duration-150 motion-reduce:transition-none",
                "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
                navCollapsed ? "md:justify-center md:px-2" : "md:w-full text-left"
              )}
            >
              <HelpCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className={cn("break-words leading-snug", navCollapsed && "md:sr-only")}>
                {t("nav.help")}
              </span>
            </button>

            <button
              type="button"
              onClick={clearSession}
              aria-label={navCollapsed ? t("signOut") : undefined}
              title={navCollapsed ? t("signOut") : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-md min-h-[42px] px-3 py-2 text-sm font-medium text-ink2",
                "hover:bg-canvas hover:text-emergency transition-colors duration-150 motion-reduce:transition-none",
                "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
                navCollapsed ? "md:justify-center md:px-2" : "md:w-full text-left"
              )}
            >
              <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className={cn("break-words leading-snug", navCollapsed && "md:sr-only")}>
                {t("signOut")}
              </span>
            </button>
          </div>
        </nav>

        {/* Main Workspace */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 overflow-y-auto p-4 sm:p-6 min-w-0 focus:outline-none"
        >
          <div className="mx-auto max-w-6xl flex flex-col gap-5 min-w-0">
            {activeNav === "components" ? (
              <ComponentShowcase />
            ) : (
              <>
                {/* Header & Connection Preview Controls */}
                <div className="flex flex-wrap items-start justify-between gap-4 min-w-0">
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl font-bold text-ink leading-snug break-words">
                        {roleHeading}
                      </h1>
                      <Badge variant="neutral" size="sm">
                        {t("shell.syntheticBadge")}
                      </Badge>
                    </div>
                    <p className="text-sm text-ink2 max-w-2xl leading-relaxed break-words">
                      {roleSubtitle}
                    </p>
                  </div>

                  {/* Connection banner preview toggle */}
                  <div
                    className="flex flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface p-1.5"
                    role="group"
                    aria-label={t("shell.simulateStatus")}
                  >
                    <span className="px-2 text-xs font-medium text-ink2">
                      {t("shell.simulateStatus")}:
                    </span>
                    {(["online", "stale", "offline"] as const).map((mode: ConnectionMode) => (
                      <Button
                        key={mode}
                        size="sm"
                        variant={connectionState === mode ? "secondary" : "ghost"}
                        aria-pressed={connectionState === mode}
                        onClick={() => setPreviewMode(mode)}
                      >
                        {mode === "online"
                          ? t("shell.simulateOnline")
                          : mode === "stale"
                            ? t("shell.simulateStale")
                            : t("shell.simulateOffline")}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Summary Stat Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                  <Card padding="sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink2 break-words">
                        {t("shell.summaryActive")}
                      </span>
                      <Activity className="h-4 w-4 shrink-0 text-action" aria-hidden="true" />
                    </div>
                    <p className="mt-1.5 text-2xl font-bold text-ink">
                      {formatNumber(summaryCounts.active, i18n.language)}
                    </p>
                  </Card>

                  <Card padding="sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emergency break-words">
                        {t("shell.summaryEmergency")}
                      </span>
                      <PriorityBadge priority="emergency" label={t("priority.emergency")} />
                    </div>
                    <p className="mt-1.5 text-2xl font-bold text-ink">
                      {formatNumber(summaryCounts.emergency, i18n.language)}
                    </p>
                  </Card>

                  <Card padding="sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-urgent break-words">
                        {t("shell.summaryUrgent")}
                      </span>
                      <PriorityBadge priority="urgent" label={t("priority.urgent")} />
                    </div>
                    <p className="mt-1.5 text-2xl font-bold text-ink">
                      {formatNumber(summaryCounts.urgent, i18n.language)}
                    </p>
                  </Card>

                  <Card padding="sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-success break-words">
                        {t("shell.summaryReleased")}
                      </span>
                      <StatusBadge status="released" label={t("status.released")} />
                    </div>
                    <p className="mt-1.5 text-2xl font-bold text-ink">
                      {formatNumber(summaryCounts.released, i18n.language)}
                    </p>
                  </Card>
                </div>

                {/* Handoff Queue Table Card */}
                <Card>
                  <CardHeader className="mb-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle>{t("shell.recentHandoffs")}</CardTitle>
                      <CardDescription>{t("shell.workspaceHint")}</CardDescription>
                    </div>
                    <div className="w-full sm:w-72 shrink-0">
                      <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t("shell.filterPlaceholder")}
                        aria-label={t("search")}
                        leftIcon={<Search className="h-4 w-4" />}
                      />
                    </div>
                  </div>
                  </CardHeader>

                  <CardContent>
                    <Table regionLabel={t("shell.tableLabel")}>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("shell.colToken")}</TableHead>
                          <TableHead>{t("shell.colTest")}</TableHead>
                          <TableHead
                            sortable
                            sortDirection={sortKey === "priority" ? sortDir : null}
                            onSort={() => toggleSort("priority")}
                          >
                            {t("shell.colPriority")}
                          </TableHead>
                          <TableHead>{t("shell.colStatus")}</TableHead>
                          <TableHead className="min-w-[260px]">{t("shell.colTrack")}</TableHead>
                          <TableHead
                            sortable
                            sortDirection={sortKey === "updated" ? sortDir : null}
                            onSort={() => toggleSort("updated")}
                          >
                            {t("shell.colUpdated")}
                          </TableHead>
                          <TableHead>{t("shell.colAction")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredOrders.length === 0 ? (
                          <TableEmpty
                            colSpan={7}
                            icon={<Search className="h-6 w-6" />}
                            title={t("noResults")}
                            description={t("noResultsHint")}
                            action={
                              <Button variant="outline" size="sm" onClick={() => setSearchQuery("")}>
                                {t("cancel")}
                              </Button>
                            }
                          />
                        ) : (
                          filteredOrders.map((order) => (
                            <TableRow key={order.id} interactive>
                              <TableCell className="font-semibold whitespace-nowrap">
                                {order.token}
                              </TableCell>
                              <TableCell className="font-medium">
                                {t(`shell.tests.${order.testKey}`)}
                              </TableCell>
                              <TableCell>
                                <PriorityBadge
                                  priority={order.priority}
                                  label={t(`priority.${order.priority}`)}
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
                                  ariaLabel={t("trackState.ariaLabel")}
                                  stateLabels={trackStateLabels}
                                  variant="compact"
                                />
                              </TableCell>
                              <TableCell className="text-ink2 whitespace-nowrap">
                                {formatTime(
                                  Date.now() - order.updatedMinutesAgo * 60_000,
                                  i18n.language
                                )}
                              </TableCell>
                              <TableCell>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  leftIcon={<Eye className="h-4 w-4" />}
                                  onClick={() => setSelectedOrder(order)}
                                >
                                  {t("shell.viewTrack")}
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>

                {/* Session Summary Card */}
                <Card variant="subtle" padding="sm">
                  <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-ink2">
                      <span>
                        <strong className="text-ink">{t("shell.signedInAs")}:</strong>{" "}
                        {staffMember.email}
                      </span>
                      <span>
                        <strong className="text-ink">{t("shell.facilityLabel")}:</strong>{" "}
                        {t(`facilities.${facilityKey}`)}
                      </span>
                      <span>
                        <strong className="text-ink">{t("shell.localeLabel")}:</strong>{" "}
                        {i18n.language}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<Layers className="h-4 w-4" />}
                      onClick={() => setActiveNav("components")}
                    >
                      {t("nav.designSystem")}
                    </Button>
                  </div>
                </Card>
              </>
            )}
          </div>
        </main>
      </div>

      {/* ─── Order Inspect Dialog ─────────────────────────────────────────── */}
      <Dialog
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={
          selectedOrder
            ? `${t("shell.inspectTitle")} — ${selectedOrder.token}`
            : t("shell.inspectTitle")
        }
        description={t("shell.inspectDescription")}
        closeLabel={t("close")}
        size="xl"
        footer={
          <Button variant="primary" onClick={() => setSelectedOrder(null)}>
            {t("done")}
          </Button>
        }
      >
        {selectedOrder && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-lg font-semibold text-ink">
                {t(`shell.tests.${selectedOrder.testKey}`)}
              </span>
              <PriorityBadge
                priority={selectedOrder.priority}
                label={t(`priority.${selectedOrder.priority}`)}
                size="md"
              />
              <StatusBadge
                status={selectedOrder.status}
                label={statusLabels[selectedOrder.status]}
                size="md"
              />
            </div>

            <StatusTrack
              currentStatus={selectedOrder.status}
              labels={statusLabels}
              timestamps={activeTimestamps}
              ariaLabel={t("trackState.ariaLabel")}
              stateLabels={trackStateLabels}
            />
          </div>
        )}
      </Dialog>

      {/* ─── Help & Keyboard Shortcuts Dialog ─────────────────────────────── */}
      <Dialog
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title={t("shell.helpTitle")}
        description={t("shell.helpDescription")}
        closeLabel={t("close")}
        size="md"
        footer={
          <Button variant="primary" onClick={() => setHelpOpen(false)}>
            {t("close")}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          {(["tab", "enter", "escape", "skip"] as const).map((shortcut) => (
            <div
              key={shortcut}
              className="flex flex-col gap-1 rounded-md border border-line p-3"
              style={{ backgroundColor: "var(--pf-surface-alt)" }}
            >
              <span className="text-sm font-semibold text-ink">
                {t(`shell.shortcuts.${shortcut}Title`)}
              </span>
              <span className="text-sm text-ink2 leading-relaxed">
                {t(`shell.shortcuts.${shortcut}Desc`)}
              </span>
            </div>
          ))}
          <p className="mt-1 text-xs text-ink2 leading-relaxed">
            {t("shell.scalingNote")}
          </p>
        </div>
      </Dialog>
    </div>
  );
}
