import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BarChart3,
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FlaskConical,
  Globe,
  HelpCircle,
  Layers,
  Lock,
  LogOut,
  Pill,
  RefreshCw,
  Stethoscope,
  UserCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Dialog,
  PriorityBadge,
  StatusBadge,
  StatusTrack,
  cn,
  type HandoffStatus,
  type PriorityLevel,
} from "@virelon/ui";
import {
  SUPPORTED_LOCALES,
  LOCALE_META,
  formatTime,
} from "@virelon/localization";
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
import { VirelonMark } from "../brand/VirelonMark";
import { ThemeSwitcher } from "../ui/ThemeSwitcher";
import { useAuth } from "../../lib/useAuth";
import { runSharedTransition } from "../../lib/viewTransition";
import { type BentoOrderSummary } from "./BentoOverview";
import { ReceptionWorkspace } from "../workspaces/ReceptionWorkspace";
import { DoctorWorkspace } from "../workspaces/DoctorWorkspace";
import { LabWorkspace } from "../workspaces/LabWorkspace";
import { OperationsWorkspace } from "../workspaces/OperationsWorkspace";
import { PharmacyWorkspace } from "../workspaces/PharmacyWorkspace";
import { PatientWorkspace } from "../workspaces/PatientWorkspace";
import { ComponentShowcase } from "./ComponentShowcase";
import { PatientHealthGuide } from "../assistant/PatientHealthGuide";
import { DocumentSummarizer } from "../doc-summary/DocumentSummarizer";
import {
  useMarkNotificationsRead,
  useNotifications,
} from "../../lib/queries/pharmacy";
import type { AppTheme } from "../../app/App";

interface AppShellProps {
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
}

type NavKey =
  | "reception"
  | "doctor"
  | "laboratory"
  | "pharmacy"
  | "patientPortal"
  | "operations"
  | "components";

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

export function AppShell({ theme, onThemeChange }: AppShellProps) {
  const { t, i18n } = useTranslation();
  const { session, facilityKey, setFacilityKey } = useSessionStore();
  const { signOut } = useAuth();
  const {
    browserOnline,
    lastSyncedAt,
    previewMode,
    setPreviewMode,
    markSynced,
  } = useConnectionStore();

  const initialNav: NavKey =
    session?.staffMember.role === "patient_assisted"
      ? "patientPortal"
      : session?.staffMember.role
        ? (session.staffMember.role as NavKey)
        : "reception";

  const [activeNav, setActiveNav] = useState<NavKey>(initialNav);
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<BentoOrderSummary | null>(null);

  if (!session) return null;

  const { staffMember } = session;
  const connectionState = resolveConnectionState(browserOnline, previewMode);
  const notificationsQuery = useNotifications(staffMember.facilityId);
  const markReadMutation = useMarkNotificationsRead(staffMember.facilityId);
  const notifications = notificationsQuery.data?.items ?? [];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: readonly {
    key: NavKey;
    label: string;
    Icon: typeof ClipboardCheck;
  }[] = [
    { key: "reception", label: t("nav.reception"), Icon: ClipboardCheck },
    { key: "doctor", label: t("nav.doctor"), Icon: Stethoscope },
    { key: "laboratory", label: t("nav.laboratory"), Icon: FlaskConical },
    { key: "pharmacy", label: t("nav.pharmacy"), Icon: Pill },
    { key: "patientPortal", label: t("nav.patientPortal"), Icon: UserCheck },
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

  const formattedLastSync = formatTime(lastSyncedAt, i18n.language);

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
    <div className="flex flex-1 min-h-0 w-full flex-col pf-canvas-ambient text-ink overflow-x-clip">
      {/* Skip link for keyboard navigation */}
      <a href="#main-content" className="skip-link">
        {t("skipToContent")}
      </a>

      {/* ─── Top Bar ──────────────────────────────────────────────────────── */}
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b pf-glass-chrome px-4 py-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <VirelonMark size={30} />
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

        <div className="flex flex-wrap items-center gap-2 min-w-0">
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

          <ThemeSwitcher theme={theme} onThemeChange={onThemeChange} />

          <button
            type="button"
            onClick={() => setNotifOpen(true)}
            aria-label={t("notifications.title")}
            className="relative inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm font-medium text-ink hover:border-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
          >
            <Bell className="h-4 w-4 text-action shrink-0" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-urgent px-1.5 text-[11px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setLocked(true)}
            aria-label={t("lockScreen.lockBtn")}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
          >
            <Lock className="h-3.5 w-3.5 text-ink2 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t("lockScreen.lockBtn")}</span>
          </button>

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

      {/* ─── Body: Nav Rail + Role Workspace ──────────────────────────────── */}
      <div className="flex flex-1 flex-col md:flex-row min-h-0 min-w-0">
        <nav
          aria-label={t("primaryNavigation")}
          className={cn(
            "flex md:flex-col border-b md:border-b-0 md:border-r pf-glass-chrome shrink-0",
            "transition-[width] duration-150 motion-reduce:transition-none",
            navCollapsed ? "md:w-[72px]" : "md:w-[216px]"
          )}
        >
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

          <div className="flex flex-1 flex-row md:flex-col flex-wrap md:flex-nowrap gap-1 p-2 min-w-0">
            {navItems.map(({ key, label, Icon }) => {
              const isActive = activeNav === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => runSharedTransition(() => setActiveNav(key))}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={navCollapsed ? label : undefined}
                  title={navCollapsed ? label : undefined}
                  className={cn(
                    "relative flex items-center gap-2.5 rounded-md min-h-[42px] px-3 py-2 text-sm font-medium",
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
                          viewTransitionName: "pf-nav-pill",
                        }
                      : undefined
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className={cn("break-words leading-snug", navCollapsed && "md:sr-only")}>
                    {label}
                  </span>
                </button>
              );
            })}
          </div>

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
              onClick={() => runSharedTransition(() => void signOut())}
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

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 min-w-0 focus:outline-none"
        >
          <div
            className="mx-auto max-w-6xl flex flex-col gap-5 min-w-0"
            style={{ viewTransitionName: "pf-workspace" }}
          >
            {activeNav === "components" ? (
              <ComponentShowcase />
            ) : (
              <>
                {/* Workspace Header & Connection Preview Controls */}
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

                {/* Role-Specific Architecture */}
                {activeNav === "reception" && (
                  <ReceptionWorkspace facilityId={staffMember.facilityId} />
                )}
                {activeNav === "doctor" && (
                  <DoctorWorkspace facilityId={staffMember.facilityId} />
                )}
                {activeNav === "laboratory" && (
                  <LabWorkspace
                    facilityId={staffMember.facilityId}
                    roleHeading={roleHeading}
                    facilityLabel={t(`facilities.${facilityKey}`)}
                    orders={SYNTHETIC_ORDERS}
                    statusLabels={statusLabels}
                    trackStateLabels={trackStateLabels}
                    onInspectOrder={(order) => setSelectedOrder(order)}
                  />
                )}
                {activeNav === "pharmacy" && (
                  <PharmacyWorkspace facilityId={staffMember.facilityId} />
                )}
                {activeNav === "patientPortal" && (
                  <PatientWorkspace facilityId={staffMember.facilityId} />
                )}
                {activeNav === "operations" && (
                  <OperationsWorkspace facilityId={staffMember.facilityId} />
                )}

                {/* Session Summary Footer */}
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

      <DocumentSummarizer />
      <PatientHealthGuide facilityId={staffMember.facilityId} />

      {/* ─── Notifications Dialog ────────────────────────────────────────── */}
      <Dialog
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title={t("notifications.title")}
        closeLabel={t("close")}
        size="md"
        footer={
          <div className="flex items-center justify-between gap-2 w-full">
            <Button
              variant="outline"
              disabled={unreadCount === 0 || markReadMutation.isPending}
              onClick={() => void markReadMutation.mutateAsync()}
            >
              {t("notifications.markAllRead")}
            </Button>
            <Button variant="primary" onClick={() => setNotifOpen(false)}>
              {t("done")}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-2.5">
          {notifications.length === 0 ? (
            <p className="text-sm text-ink2">{t("notifications.empty")}</p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-line bg-surface p-3 flex flex-col gap-1"
                style={{ opacity: n.read ? 0.72 : 1 }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-ink">{n.title}</span>
                  <Badge
                    variant={
                      n.severity === "emergency"
                        ? "emergency"
                        : n.severity === "urgent"
                          ? "urgent"
                          : "action"
                    }
                    size="sm"
                  >
                    {n.severity}
                  </Badge>
                </div>
                <p className="text-xs text-ink2 leading-relaxed">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </Dialog>

      {/* ─── Workstation Lock Overlay ────────────────────────────────────── */}
      {locked && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/90 backdrop-blur-xl p-6"
          role="dialog"
          aria-modal="true"
          aria-label={t("lockScreen.title")}
        >
          <Card variant="elevated" padding="lg" className="max-w-sm w-full text-center flex flex-col items-center gap-4 rounded-[26px]">
            <span
              className="inline-flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
            >
              <Lock className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="text-xl font-bold text-ink">{t("lockScreen.title")}</h2>
              <p className="text-sm text-ink2">{t("lockScreen.subtitle")}</p>
            </div>
            <Button variant="primary" size="lg" fullWidth onClick={() => setLocked(false)}>
              {t("lockScreen.unlockBtn")}
            </Button>
          </Card>
        </div>
      )}
    </div>
  );
}
