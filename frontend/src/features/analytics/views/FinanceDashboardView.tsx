import {
  ArrowRight,
  Building2,
  Calculator,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  FileText,
  Landmark,
  MailWarning,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useId, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ICON_STROKE_WIDTH } from "@/lib/layoutTokens";
import { cn } from "@/lib/utils";
import { ChartCard, ResponsiveChartSlot } from "../components/ChartCard";
import { DepartmentErrorState } from "../components/DepartmentErrorState";
import { DisclosureBanner } from "../components/DisclosureBanner";
import { FinanceWhatIfSimulator } from "../components/FinanceWhatIfSimulator";
import { KpiStatCard } from "../components/KpiStatCard";
import {
  CHART_AXIS_TICK_STYLE,
  CHART_TOKENS,
  createRechartsTooltipRenderer,
} from "../lib/chartTokens";
import {
  formatCompactUsd,
  formatInt,
  formatPct,
  formatSignedPct,
  formatUsd,
} from "../lib/formatters";
import { type DepartmentKey } from "../schemas/common.schema";
import {
  DEFAULT_FINANCE_FILTER,
  selectFinanceAnomalies,
  selectFinanceCubeSlice,
  selectFinanceFilterOptions,
  selectFinanceGovernanceAndEmails,
  selectFinanceTimeIntelligence,
  type FinanceSliceFilter,
} from "../selectors/financeSelectors";
import { type AnalyticsBundle } from "../services/analyticsLoader";

export interface FinanceDashboardViewProps {
  readonly status: "loading" | "ready";
  readonly bundle: AnalyticsBundle | null;
  readonly onRetry: () => void;
  readonly onOpenAiDrawer: (department: "all" | DepartmentKey) => void;
}

type TimeChartTab = "yoy" | "quarterly";
type SpendBreakdownTab = "sectors" | "vendors";
type AnomalyReviewTab = "vendorProduct" | "product" | "days";
type GovernanceTab = "approvals" | "policies" | "ocr";

const VENDOR_PREVIEW_ROWS = 5;
const ANOMALY_PREVIEW_ROWS = 3;

const yoyTooltipRenderer = createRechartsTooltipRenderer({
  labelMap: {
    priorYearSpend: "2025 Actual",
    currentYearCompleteSpend: "2026 Actual",
    currentYearPartialSpend: "2026 Actual",
    currentYearRunRateEstimate: "Nov Pacing Estimate",
  },
  formatValue: (value) => formatUsd(value),
  footnote: (_label, raw) => {
    const coverage = raw?.calendarBoundaryCoverageCurrentYear;
    if (coverage === "partial_end") {
      return "2026 actual covers partial November; pacing estimate is arithmetic (not a forecast).";
    }
    if (coverage === "none") {
      return "No 2026 invoices observed after the November cutoff date.";
    }
    return "Executed invoice ledger comparison across matching calendar months.";
  },
});

const quarterlyTooltipRenderer = createRechartsTooltipRenderer({
  labelMap: {
    spend: "Quarterly Spend",
  },
  formatValue: (value) => formatUsd(value),
  footnote: (_label, raw) => {
    const invoices = raw?.invoices;
    const coverage = raw?.calendarBoundaryCoverage;
    const invPart =
      typeof invoices === "number" && Number.isFinite(invoices)
        ? `${formatInt(invoices)} invoices`
        : "Historical ledger";
    if (coverage && coverage !== "full") {
      return `${invPart} · Partial quarter through snapshot cutoff.`;
    }
    return `${invPart} · Complete calendar quarter.`;
  },
});

function CompactSegmentedTabs<T extends string>({
  idPrefix,
  ariaLabel,
  items,
  activeKey,
  onSelect,
}: {
  readonly idPrefix: string;
  readonly ariaLabel: string;
  readonly items: readonly { readonly key: T; readonly label: string }[];
  readonly activeKey: T;
  readonly onSelect: (key: T) => void;
}) {
  const panelId = `${idPrefix}-panel`;
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border-token-subtle bg-surface-subtle/80 p-1"
    >
      {items.map((item) => {
        const isSelected = item.key === activeKey;
        return (
          <button
            key={item.key}
            id={`${idPrefix}-tab-${item.key}`}
            role="tab"
            type="button"
            aria-selected={isSelected}
            aria-controls={panelId}
            onClick={() => onSelect(item.key)}
            className={cn(
              "inline-flex min-h-7 items-center rounded-md px-2.5 py-1 font-sans text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-token-focus-light max-lg:min-h-11",
              isSelected
                ? "bg-surface-card text-fg-primary shadow-ag-xs"
                : "text-fg-secondary hover:text-fg-primary",
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function FinanceDashboardView({
  status,
  bundle,
  onRetry,
  onOpenAiDrawer,
}: FinanceDashboardViewProps) {
  const uid = useId();
  const [filter, setFilter] =
    useState<FinanceSliceFilter>(DEFAULT_FINANCE_FILTER);
  const [timeTab, setTimeTab] = useState<TimeChartTab>("yoy");
  const [breakdownTab, setBreakdownTab] =
    useState<SpendBreakdownTab>("sectors");
  const [showAllVendors, setShowAllVendors] = useState(false);
  const [anomalyTab, setAnomalyTab] =
    useState<AnomalyReviewTab>("vendorProduct");
  const [expandedAnomalyTabs, setExpandedAnomalyTabs] = useState<
    Readonly<Record<AnomalyReviewTab, boolean>>
  >({
    vendorProduct: false,
    product: false,
    days: false,
  });
  const [governanceTab, setGovernanceTab] =
    useState<GovernanceTab>("approvals");
  const [simulatorOpen, setSimulatorOpen] = useState(false);

  if (status === "loading" || !bundle) {
    return (
      <div
        className="flex flex-col gap-5"
        aria-label="Loading Finance Department Overview"
      >
        <Card aria-busy="true" className="rounded-xl p-5">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-6 w-64" />
            <Skeleton className="h-4 w-96 max-w-full" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
        </Card>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiStatCard state="loading" label="Invoice Spend" />
          <KpiStatCard state="loading" label="Monthly Average" />
          <KpiStatCard state="loading" label="Vendor Spread" />
          <KpiStatCard state="loading" label="Amounts in Emails" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <ChartCard
            title="Spending Over Time"
            state="loading"
            height={295}
            className="lg:col-span-7"
          />
          <ChartCard
            title="Where Spend Goes"
            state="loading"
            height={295}
            className="lg:col-span-5"
          />
        </div>
      </div>
    );
  }

  const financeResult = bundle.finance;
  if (financeResult.status === "error") {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="sr-only">Finance Department Overview</h2>
        <DepartmentErrorState
          title="Finance Department Overview Unavailable"
          message={financeResult.message}
          onRetry={onRetry}
        />
      </div>
    );
  }

  const filterOptions = selectFinanceFilterOptions(financeResult);
  const slice = selectFinanceCubeSlice(financeResult, filter);
  const time = selectFinanceTimeIntelligence(financeResult);
  const anomalies = selectFinanceAnomalies(financeResult);
  const gov = selectFinanceGovernanceAndEmails(financeResult);

  if (
    filterOptions.status === "error" ||
    slice.status === "error" ||
    time.status === "error" ||
    anomalies.status === "error" ||
    gov.status === "error"
  ) {
    return (
      <DepartmentErrorState
        title="Finance Department Overview Unavailable"
        message="Finance selectors encountered an unexpected error."
        onRetry={onRetry}
      />
    );
  }

  const sectorSelectId = `${uid}-sector-filter`;
  const timeTabsPrefix = `${uid}-time`;
  const breakdownTabsPrefix = `${uid}-breakdown`;
  const anomalyTabsPrefix = `${uid}-anomaly`;
  const govTabsPrefix = `${uid}-gov`;
  const simulatorPanelId = `${uid}-simulator-panel`;

  function handleResetFilters() {
    setFilter(DEFAULT_FINANCE_FILTER);
    setShowAllVendors(false);
  }

  function toggleAnomalyRows(tab: AnomalyReviewTab) {
    setExpandedAnomalyTabs((prev) => ({ ...prev, [tab]: !prev[tab] }));
  }

  // Band 1 — Card 3 (Vendor Spread) truthful slice-aware state
  const vendorSpreadCardProps = (() => {
    const conc = slice.concentration;
    if (!conc) {
      return {
        primaryValue: "No Data",
        primaryMeta: "0 active vendors in slice",
        badge: {
          text: slice.isFiltered ? slice.scope.label : "Unavailable",
          variant: "neutral" as const,
        },
        sourceNote:
          "No executed invoice spend matches the selected year and sector filter.",
      };
    }

    if (conc.isSingleVendorSlice) {
      return {
        primaryValue: "Single Vendor",
        primaryMeta: "1 active vendor in slice",
        badge: {
          text: slice.scope.label,
          variant: "info" as const,
        },
        sourceNote: `Only 1 active vendor serves this filtered slice (${slice.vendors[0]?.vendor ?? "single supplier"}; mathematical HHI = ${formatInt(conc.hhiVendor)}). Displayed as Single Vendor rather than multi-vendor concentration.`,
      };
    }

    const baseSubline = `${formatInt(conc.activeVendorCount)} vendors · ${conc.topShareLabel}`;
    const primaryMeta =
      conc.scope === "within_sector"
        ? `${baseSubline} · Within sector · Min HHI: ${conc.minPossibleHhi.toLocaleString("en-US")}`
        : baseSubline;

    return {
      primaryValue: conc.plainLabel,
      primaryMeta,
      badge: {
        text: `HHI ${conc.hhiVendor}`,
        variant:
          conc.plainLabel === "Well Spread"
            ? ("info" as const)
            : ("warning" as const),
      },
      sourceNote: `Vendor spend Herfindahl-Hirschman Index (0–10,000 scale): HHI ${conc.hhiVendor} (${conc.hhiTier}). ${
        conc.scope === "within_sector"
          ? `Computed within ${String(filter.sector)} across ${formatInt(conc.activeVendorCount)} vendors (theoretical equal-split floor: Min HHI ${conc.minPossibleHhi.toLocaleString("en-US")}).`
          : `Computed across all ${formatInt(conc.activeVendorCount)} active ledger vendors.`
      }`,
    };
  })();

  // Band 2 Left — Chart data & companion tables
  // Split 2026 complete months from partial November so the solid 2026 line ends
  // cleanly at Oct without drawing a misleading cliff-drop segment into partial Nov*.
  const yoyChartData = time.yoyMonthly.map((row) => {
    const isPartial =
      row.calendarBoundaryCoverageCurrentYear === "partial_end";
    const isComplete = row.calendarBoundaryCoverageCurrentYear === "full";
    return {
      ...row,
      monthLabel: isPartial ? `${row.month}*` : row.month,
      currentYearCompleteSpend: isComplete ? row.currentYearSpend : null,
      currentYearPartialSpend: isPartial ? row.currentYearSpend : null,
    };
  });

  const quarterlyChartData = time.quarterlySeries.map((q) => ({
    ...q,
    quarterLabel:
      q.calendarBoundaryCoverage === "full" ? q.quarter : `${q.quarter}*`,
  }));

  const timeCompanionTable =
    timeTab === "yoy"
      ? {
          caption:
            "Monthly executed invoice spend comparing 2025 against 2026 and November pacing estimate",
          columns: [
            { key: "month", header: "Month" },
            { key: "prior", header: "2025 Actual", align: "end" as const },
            { key: "current", header: "2026 Actual", align: "end" as const },
            {
              key: "pacing",
              header: "Nov Pacing Est.",
              align: "end" as const,
            },
          ],
          rows: time.yoyMonthly.map((row) => ({
            month:
              row.calendarBoundaryCoverageCurrentYear === "partial_end"
                ? `${row.month} (Partial)`
                : row.month,
            prior:
              row.priorYearSpend !== null ? formatUsd(row.priorYearSpend) : "—",
            current:
              row.currentYearSpend !== null
                ? formatUsd(row.currentYearSpend)
                : "—",
            pacing:
              row.currentYearRunRateEstimate !== null
                ? `~${formatUsd(row.currentYearRunRateEstimate)}`
                : "—",
          })),
        }
      : {
          caption: "Quarterly executed invoice spend across full ledger",
          columns: [
            { key: "quarter", header: "Quarter" },
            { key: "spend", header: "Spend", align: "end" as const },
            { key: "invoices", header: "Invoices", align: "end" as const },
            { key: "status", header: "Coverage" },
          ],
          rows: time.quarterlySeries.map((q) => ({
            quarter: q.quarter,
            spend: formatUsd(q.spend),
            invoices: formatInt(q.invoices),
            status:
              q.calendarBoundaryCoverage === "full"
                ? `${formatInt(q.activeMonthsInQuarter)} complete months`
                : `Partial (${formatInt(q.activeMonthsInQuarter)} active months)`,
          })),
        };

  const visibleVendors = showAllVendors
    ? slice.vendors
    : slice.vendors.slice(0, VENDOR_PREVIEW_ROWS);

  const isAnomalyExpanded = expandedAnomalyTabs[anomalyTab];
  const visibleWithinVendorCases = isAnomalyExpanded
    ? anomalies.topWithinVendorProductCases
    : anomalies.topWithinVendorProductCases.slice(0, ANOMALY_PREVIEW_ROWS);
  const visibleWithinProductCases = isAnomalyExpanded
    ? anomalies.topWithinProductCases
    : anomalies.topWithinProductCases.slice(0, ANOMALY_PREVIEW_ROWS);
  const visibleUnusualDays = isAnomalyExpanded
    ? anomalies.unusualSpendingDays
    : anomalies.unusualSpendingDays.slice(0, ANOMALY_PREVIEW_ROWS);

  const activeAnomalyLoadedRows =
    anomalyTab === "vendorProduct"
      ? anomalies.topWithinVendorProductCases.length
      : anomalyTab === "product"
        ? anomalies.topWithinProductCases.length
        : anomalies.unusualSpendingDays.length;

  return (
    <div className="flex flex-col gap-5">
      {/* Header + Interactive Cube Filter Bar */}
      <Card className="rounded-xl border-border-token-subtle bg-surface-card/95 p-4 shadow-ag-sm sm:p-5">
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-tight text-fg-primary md:text-xl">
                Finance Department Overview
              </h2>
              <p className="mt-0.5 font-sans text-xs text-fg-secondary sm:text-[13px]">
                Executed invoice ledger, supplier distribution, pricing review
                candidates, and approval governance.
              </p>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenAiDrawer("finance")}
              className="border-border-token-default bg-surface-card text-fg-primary shadow-ag-xs hover:border-border-token-gold"
              leftIcon={
                <Sparkles
                  strokeWidth={ICON_STROKE_WIDTH.default}
                  className="h-3.5 w-3.5 text-gold-700"
                />
              }
            >
              Ask Finance AI
            </Button>
          </div>

          {/* Cube Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-token-subtle/70 pt-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* Year Toggle Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-sans text-xs font-medium text-fg-secondary">
                  Year:
                </span>
                <div
                  role="group"
                  aria-label="Filter Finance cube by year"
                  className="inline-flex items-center gap-1 rounded-lg border border-border-token-subtle bg-surface-subtle/80 p-1"
                >
                  <button
                    type="button"
                    aria-pressed={filter.year === "all"}
                    onClick={() =>
                      setFilter((prev) => ({ ...prev, year: "all" }))
                    }
                    className={cn(
                      "inline-flex min-h-7 items-center rounded-md px-2.5 py-0.5 font-sans text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-token-focus-light max-lg:min-h-11",
                      filter.year === "all"
                        ? "bg-navy-900 text-fg-inverse shadow-ag-xs"
                        : "text-fg-secondary hover:text-fg-primary",
                    )}
                  >
                    All
                  </button>
                  {filterOptions.years.map((yr) => {
                    const active = filter.year === yr;
                    return (
                      <button
                        key={yr}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setFilter((prev) => ({ ...prev, year: yr }))
                        }
                        className={cn(
                          "inline-flex min-h-7 items-center rounded-md px-2.5 py-0.5 font-sans text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-token-focus-light max-lg:min-h-11",
                          active
                            ? "bg-navy-900 text-fg-inverse shadow-ag-xs"
                            : "text-fg-secondary hover:text-fg-primary",
                        )}
                      >
                        {yr}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sector Select */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor={sectorSelectId}
                  className="font-sans text-xs font-medium text-fg-secondary"
                >
                  Sector:
                </label>
                <select
                  id={sectorSelectId}
                  value={filter.sector}
                  onChange={(e) => {
                    setFilter((prev) => ({
                      ...prev,
                      sector: e.target.value,
                    }));
                    setShowAllVendors(false);
                  }}
                  className="min-h-8 rounded-md border border-border-token-input bg-surface-input px-2.5 py-1 font-sans text-xs font-medium text-fg-primary shadow-ag-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-token-focus-light max-lg:min-h-11"
                >
                  <option value="all">All Sectors</option>
                  {filterOptions.sectors.map((sector) => (
                    <option key={sector} value={sector}>
                      {sector}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {slice.isFiltered ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="gold" shape="pill" size="sm">
                  {slice.scope.label}
                </Badge>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="h-7 px-2.5 text-xs text-fg-link hover:text-fg-primary"
                  leftIcon={
                    <RotateCcw
                      strokeWidth={ICON_STROKE_WIDTH.default}
                      className="h-3 w-3"
                    />
                  }
                >
                  Reset Filters
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </Card>

      {/* Band 1 — 4 Truthful KPI Cards (Compact Headlines + Exact Figures in Info Popovers) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Invoice Spend (Cube-Sliced) */}
        <KpiStatCard
          state="ready"
          label="Invoice Spend"
          accentTone="navy"
          icon={
            <Landmark
              strokeWidth={ICON_STROKE_WIDTH.default}
              className="h-4 w-4 text-navy-900"
            />
          }
          primaryValue={formatCompactUsd(slice.totalSpendUsd)}
          primaryMeta={`${formatInt(slice.totalInvoices)} invoices · ${
            slice.avgInvoiceUsd !== null
              ? `Avg ${formatUsd(slice.avgInvoiceUsd)}`
              : "Avg unavailable"
          }`}
          badge={{
            text: slice.isFiltered
              ? slice.scope.label
              : slice.ytdVsSplyPct !== null
                ? `${formatSignedPct(slice.ytdVsSplyPct)} YTD`
                : "YTD Unavailable",
            variant: slice.isFiltered ? "gold" : "neutral",
          }}
          sourceNote={`Exact executed ledger spend: ${formatUsd(slice.totalSpendUsd)} across ${formatInt(slice.totalInvoices)} deduplicated invoices (${formatInt(slice.totalQty)} units${
            slice.weightedUnitPriceUsd !== null
              ? `; weighted unit price ${formatUsd(slice.weightedUnitPriceUsd)}`
              : ""
          }). Strictly excludes email-reported amounts and isolated OCR batch2 images.`}
        />

        {/* KPI 2: Monthly Average (Non-Sliced) */}
        <KpiStatCard
          state="ready"
          label="Monthly Average"
          accentTone="navy"
          icon={
            <CalendarRange
              strokeWidth={ICON_STROKE_WIDTH.default}
              className="h-4 w-4 text-navy-900"
            />
          }
          primaryValue={
            time.avgCompleteMonthSpendUsd !== null
              ? formatCompactUsd(time.avgCompleteMonthSpendUsd)
              : "Unavailable"
          }
          primaryMeta={`12-month total: ${
            time.matSpendUsd !== null
              ? formatCompactUsd(time.matSpendUsd)
              : "Unavailable"
          }${slice.isFiltered ? " · Full Ledger" : ""}`}
          badge={{
            text:
              time.runRateEstimate.estimatedFullMonthSpend !== null
                ? `Nov pacing: ~${formatCompactUsd(time.runRateEstimate.estimatedFullMonthSpend)}`
                : slice.isFiltered
                  ? "Full Ledger"
                  : "Pacing Unavailable",
            variant: "gold",
          }}
          sourceNote={`Exact complete-month average: ${
            time.avgCompleteMonthSpendUsd !== null
              ? formatUsd(time.avgCompleteMonthSpendUsd)
              : "Unavailable"
          } across ${formatInt(time.completeMonthCount)} complete calendar months (${time.completeMonthWindowLabel}). Trailing 12-month total: ${
            time.matSpendUsd !== null ? formatUsd(time.matSpendUsd) : "Unavailable"
          } (${formatInt(time.matInvoices)} invoices).${
            time.runRateEstimate.estimatedFullMonthSpend !== null
              ? ` Arithmetic Nov pacing: ~${formatUsd(time.runRateEstimate.estimatedFullMonthSpend)} (${formatInt(time.runRateEstimate.daysElapsed)}/${formatInt(time.runRateEstimate.fullMonthCalendarDays)} days observed — not a statistical forecast).`
              : ""
          }`}
        />

        {/* KPI 3: Vendor Spread (Cube-Sliced) */}
        <KpiStatCard
          state="ready"
          label="Vendor Spread"
          accentTone="info"
          icon={
            <Building2
              strokeWidth={ICON_STROKE_WIDTH.default}
              className="h-4 w-4 text-status-info-base"
            />
          }
          primaryValue={vendorSpreadCardProps.primaryValue}
          primaryMeta={vendorSpreadCardProps.primaryMeta}
          badge={vendorSpreadCardProps.badge}
          sourceNote={vendorSpreadCardProps.sourceNote}
        />

        {/* KPI 4: Amounts in Emails (Non-Sliced — Not Executed Spend) */}
        <KpiStatCard
          state="ready"
          label="Amounts in Emails"
          accentTone="gold"
          icon={
            <MailWarning
              strokeWidth={ICON_STROKE_WIDTH.default}
              className="h-4 w-4 text-status-warning-base"
            />
          }
          primaryValue={formatCompactUsd(gov.emailIntelligence.reportedAmountUsd)}
          primaryMeta={`${formatInt(gov.emailIntelligence.singleAmountEmailCount)} finance emails${
            slice.isFiltered ? " · Full Ledger" : ""
          }`}
          badge={{
            text: "Separate from invoices",
            variant: "warning",
            dot: true,
          }}
          sourceNote={`Exact validated single-amount email mentions: ${formatUsd(gov.emailIntelligence.reportedAmountUsd)} (avg ${formatUsd(gov.emailIntelligence.avgReportedAmountUsd)}) across ${formatInt(gov.emailIntelligence.singleAmountEmailCount)} of ${formatInt(gov.emailIntelligence.totalFinanceEmails)} finance emails (${formatInt(gov.emailIntelligence.withAttachmentCount)} with attachments, ${formatPct(gov.emailIntelligence.attachmentPct, 1)}). Reported in emails only — NOT executed spend and never added to invoice totals.`}
        />
      </div>

      {/* Band 2 — 2-Column Visual Grid (7/5 Split) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left (7 cols): Spending Over Time */}
        <ChartCard
          title="Spending Over Time"
          description={
            timeTab === "yoy"
              ? `Monthly ledger comparison (${time.yoyMonthly[0]?.priorYear ?? 2025} vs ${time.yoyMonthly[0]?.currentYear ?? 2026}) with partial November & pacing estimate.`
              : "Quarterly invoice spend across complete and partial calendar quarters."
          }
          className="lg:col-span-7"
          badge={
            <div className="flex flex-wrap items-center gap-2">
              {slice.isFiltered ? (
                <Badge variant="neutral" shape="pill" size="sm">
                  Full Ledger
                </Badge>
              ) : null}
              <CompactSegmentedTabs
                idPrefix={timeTabsPrefix}
                ariaLabel="Spending Over Time view"
                activeKey={timeTab}
                onSelect={setTimeTab}
                items={[
                  { key: "yoy", label: "2025 vs 2026" },
                  { key: "quarterly", label: "By Quarter" },
                ]}
              />
            </div>
          }
          legend={
            timeTab === "yoy" ? (
              <div className="flex flex-wrap items-center gap-3 font-sans text-xs text-fg-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="inline-block w-3.5 border-t-2 border-dashed border-slate-600"
                  />
                  <span>2025 Actual</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="inline-block w-3.5 border-t-2 border-navy-900"
                  />
                  <span>2026 Actual</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2.5 w-2.5 rounded-full bg-navy-900"
                  />
                  <span>Nov* Partial</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2.5 w-2.5 rounded-full border-2 border-gold-700 bg-surface-card"
                  />
                  <span>Nov Pacing</span>
                </span>
              </div>
            ) : (
              <span className="font-sans text-xs text-fg-secondary">
                2026-Q4* reflects partial quarter through{" "}
                {time.runRateEstimate.cutoffDate}
              </span>
            )
          }
          state="ready"
          height={295}
          summaryText={
            timeTab === "yoy"
              ? `Full-ledger year-over-year monthly spend comparing 2025 and 2026 across 12 calendar months, with partial November 2026 actual spend of ${formatUsd(time.runRateEstimate.actualSpend)} and arithmetic pacing estimate of ${
                  time.runRateEstimate.estimatedFullMonthSpend !== null
                    ? formatUsd(time.runRateEstimate.estimatedFullMonthSpend)
                    : "unavailable"
                }.`
              : `Full-ledger quarterly spend across ${formatInt(time.quarterlySeries.length)} quarters, including partial 2026-Q4.`
          }
          companionTable={timeCompanionTable}
          disclosure={
            timeTab === "yoy" ? (
              <DisclosureBanner
                variant="info"
                title="Partial Nov & Pacing"
                description={`Nov* covers ${formatInt(time.runRateEstimate.daysElapsed)}/${formatInt(time.runRateEstimate.fullMonthCalendarDays)} days (${formatUsd(time.runRateEstimate.actualSpend)} through ${time.runRateEstimate.cutoffDate});${
                  time.runRateEstimate.estimatedFullMonthSpend !== null
                    ? ` ~${formatUsd(time.runRateEstimate.estimatedFullMonthSpend)} is arithmetic 30-day pacing, not a forecast.`
                    : " pacing unavailable."
                }`}
              />
            ) : (
              <DisclosureBanner
                variant="info"
                title="Partial Quarter"
                description={`2026-Q4* covers Oct plus ${formatInt(time.runRateEstimate.daysElapsed)} days of Nov through ${time.runRateEstimate.cutoffDate}.`}
              />
            )
          }
        >
          <div
            id={`${timeTabsPrefix}-panel`}
            role="tabpanel"
            aria-labelledby={`${timeTabsPrefix}-tab-${timeTab}`}
          >
            {timeTab === "yoy" ? (
              <ResponsiveChartSlot height={295}>
                <LineChart
                  data={yoyChartData}
                  margin={{ top: 14, right: 16, left: 0, bottom: 4 }}
                  title="Spending Over Time — 2025 vs 2026"
                  aria-label="Spending Over Time 2025 vs 2026 monthly line chart"
                >
                  <CartesianGrid
                    vertical={false}
                    stroke={CHART_TOKENS.gridline}
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="monthLabel"
                    axisLine={false}
                    tickLine={false}
                    tick={CHART_AXIS_TICK_STYLE}
                  />
                  <YAxis
                    domain={[0, "auto"]}
                    tickFormatter={(v: number) => formatCompactUsd(v)}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                    tick={CHART_AXIS_TICK_STYLE}
                  />
                  <RechartsTooltip
                    cursor={{
                      stroke: CHART_TOKENS.series2,
                      strokeDasharray: "3 3",
                    }}
                    content={yoyTooltipRenderer}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="priorYearSpend"
                    name="2025 Actual"
                    stroke={CHART_TOKENS.series2}
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    dot={{ r: 2.5, fill: CHART_TOKENS.series2 }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="currentYearCompleteSpend"
                    name="2026 Actual"
                    stroke={CHART_TOKENS.series1}
                    strokeWidth={2.25}
                    connectNulls={false}
                    dot={{ r: 3, fill: CHART_TOKENS.series1 }}
                    activeDot={{
                      r: 4.5,
                      fill: CHART_TOKENS.series1,
                      stroke: CHART_TOKENS.surfaceCard,
                      strokeWidth: 2,
                    }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="currentYearPartialSpend"
                    name="2026 Actual"
                    stroke={CHART_TOKENS.series1}
                    strokeWidth={0}
                    connectNulls={false}
                    dot={{
                      r: 4,
                      fill: CHART_TOKENS.series1,
                      stroke: CHART_TOKENS.surfaceCard,
                      strokeWidth: 1.5,
                    }}
                    activeDot={{
                      r: 5,
                      fill: CHART_TOKENS.series1,
                      stroke: CHART_TOKENS.surfaceCard,
                      strokeWidth: 2,
                    }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="currentYearRunRateEstimate"
                    name="Nov Pacing Estimate"
                    stroke={CHART_TOKENS.series3}
                    strokeWidth={2}
                    strokeDasharray="3 3"
                    connectNulls={false}
                    dot={{
                      r: 5,
                      fill: CHART_TOKENS.surfaceCard,
                      stroke: CHART_TOKENS.series3,
                      strokeWidth: 2,
                    }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveChartSlot>
            ) : (
              <ResponsiveChartSlot height={295}>
                <BarChart
                  data={quarterlyChartData}
                  margin={{ top: 14, right: 16, left: 0, bottom: 4 }}
                  title="Spending Over Time — By Quarter"
                  aria-label="Spending Over Time quarterly bar chart"
                >
                  <CartesianGrid
                    vertical={false}
                    stroke={CHART_TOKENS.gridline}
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="quarterLabel"
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    tick={CHART_AXIS_TICK_STYLE}
                  />
                  <YAxis
                    domain={[0, "auto"]}
                    tickFormatter={(v: number) => formatCompactUsd(v)}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                    tick={CHART_AXIS_TICK_STYLE}
                  />
                  <RechartsTooltip
                    cursor={{ fill: CHART_TOKENS.cursorFill }}
                    content={quarterlyTooltipRenderer}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="spend"
                    name="Quarterly Spend"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  >
                    {quarterlyChartData.map((entry) => (
                      <Cell
                        key={entry.quarter}
                        fill={
                          entry.calendarBoundaryCoverage === "full"
                            ? CHART_TOKENS.series1
                            : CHART_TOKENS.series3
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveChartSlot>
            )}
          </div>
        </ChartCard>

        {/* Right (5 cols): Where Spend Goes (Reacts to Cube Filters) */}
        <Card className="flex flex-col justify-between rounded-xl border-border-token-subtle bg-surface-card shadow-ag-sm lg:col-span-5">
          <div>
            <CardHeader className="gap-3 pb-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle as="h3">Where Spend Goes</CardTitle>
                  <CardDescription className="mt-1">
                    {breakdownTab === "sectors"
                      ? "Horizontal spend share across mapped supplier sectors."
                      : `Ranked supplier spend (${formatInt(slice.vendors.length)} active vendors in slice).`}
                  </CardDescription>
                </div>
                {slice.isFiltered ? (
                  <Badge variant="gold" shape="pill" size="sm">
                    {slice.scope.label}
                  </Badge>
                ) : null}
              </div>

              <div className="border-t border-border-token-subtle/70 pt-3">
                <CompactSegmentedTabs
                  idPrefix={breakdownTabsPrefix}
                  ariaLabel="Where Spend Goes view"
                  activeKey={breakdownTab}
                  onSelect={setBreakdownTab}
                  items={[
                    {
                      key: "sectors",
                      label: `By Sector (${formatInt(slice.sectors.length)})`,
                    },
                    {
                      key: "vendors",
                      label: `Top Vendors (${formatInt(slice.vendors.length)})`,
                    },
                  ]}
                />
              </div>
            </CardHeader>

            <CardContent>
              <div
                id={`${breakdownTabsPrefix}-panel`}
                role="tabpanel"
                aria-labelledby={`${breakdownTabsPrefix}-tab-${breakdownTab}`}
                className="flex flex-col gap-3"
              >
                {breakdownTab === "sectors" ? (
                  <>
                    {filter.sector !== "all" ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-token-gold/50 bg-surface-subtle/80 px-3 py-2.5 font-sans text-xs text-fg-secondary">
                        <span>
                          Filtered to{" "}
                          <strong className="font-semibold text-fg-primary">
                            {filter.sector}
                          </strong>{" "}
                          (100% of active slice). Switch to Top Vendors to
                          compare suppliers inside this sector.
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setBreakdownTab("vendors")}
                          className="h-7 px-2.5 text-xs"
                        >
                          Jump to Top Vendors
                        </Button>
                      </div>
                    ) : null}

                    {slice.sectors.length === 0 ? (
                      <p className="py-6 text-center font-sans text-xs text-fg-muted">
                        No sector spend in the selected filter slice.
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-2">
                        {slice.sectors.map((sec) => (
                          <li
                            key={sec.sector}
                            className="flex flex-col gap-1 rounded-lg border border-border-token-subtle/70 bg-surface-subtle/40 px-3 py-2"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-sans text-xs font-semibold text-fg-primary">
                                {sec.sector}
                              </span>
                              <span className="font-mono text-xs font-semibold tabular-nums text-fg-primary">
                                {formatUsd(sec.spendUsd)}{" "}
                                <span className="font-sans font-normal text-fg-secondary">
                                  ({formatPct(sec.shareOfSlicePct)})
                                </span>
                              </span>
                            </div>

                            <div
                              aria-hidden="true"
                              className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle"
                            >
                              <div
                                className="h-full rounded-full bg-navy-900"
                                style={{
                                  width: `${Math.min(100, Math.max(2, sec.shareOfSlicePct))}%`,
                                }}
                              />
                            </div>

                            <div className="flex items-center justify-between font-sans text-xs text-fg-muted">
                              <span>
                                {formatInt(sec.vendors)}{" "}
                                {sec.vendors === 1 ? "vendor" : "vendors"}
                              </span>
                              <span>{formatInt(sec.invoices)} invoices</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                ) : (
                  <>
                    {visibleVendors.length === 0 ? (
                      <p className="py-6 text-center font-sans text-xs text-fg-muted">
                        No active vendors in the selected filter slice.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-start font-sans text-xs">
                          <caption className="sr-only">
                            Ranked vendors by spend for {slice.scope.label}
                          </caption>
                          <thead>
                            <tr className="border-b border-border-token-subtle text-fg-secondary">
                              <th scope="col" className="py-2 pe-2 font-semibold">
                                Vendor
                              </th>
                              <th scope="col" className="px-2 py-2 font-semibold">
                                Sector
                              </th>
                              <th
                                scope="col"
                                className="px-2 py-2 text-end font-semibold"
                              >
                                Spend
                              </th>
                              <th
                                scope="col"
                                className="py-2 ps-2 text-end font-semibold"
                              >
                                Share
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border-token-subtle/70 text-fg-primary">
                            {visibleVendors.map((v) => (
                              <tr key={v.vendor}>
                                <td className="py-2.5 pe-2">
                                  <div className="font-semibold text-fg-primary">
                                    {v.vendor}
                                  </div>
                                  <div className="text-xs text-fg-muted">
                                    {formatInt(v.invoices)} invoices
                                  </div>
                                </td>
                                <td className="px-2 py-2.5 text-fg-secondary">
                                  {v.sector}
                                </td>
                                <td className="px-2 py-2.5 text-end font-mono font-semibold tabular-nums">
                                  {formatUsd(v.spendUsd)}
                                </td>
                                <td className="py-2.5 ps-2 text-end font-mono tabular-nums text-fg-secondary">
                                  {formatPct(v.shareOfSlicePct)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {slice.vendors.length > VENDOR_PREVIEW_ROWS ? (
                      <div className="flex justify-end pt-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowAllVendors((prev) => !prev)}
                          className="h-7 px-2.5 text-xs text-fg-link hover:text-fg-primary"
                        >
                          {showAllVendors
                            ? `Show top ${VENDOR_PREVIEW_ROWS}`
                            : `Show all (${formatInt(slice.vendors.length)})`}
                        </Button>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </CardContent>
          </div>

          <div className="border-t border-border-token-subtle/70 px-6 py-3">
            <p className="font-sans text-xs leading-relaxed text-fg-muted">
              {slice.sectorMappingDisclaimer}
            </p>
          </div>
        </Card>
      </div>

      {/* Band 3 — 2-Column Audit & Governance Grid (Full Ledger Scope) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Price Checks to Review */}
        <Card className="flex flex-col justify-between rounded-xl border-border-token-subtle bg-surface-card shadow-ag-sm">
          <div>
            <CardHeader className="gap-3 pb-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle as="h3">Price Checks to Review</CardTitle>
                  <CardDescription className="mt-1">
                    Statistical unit-price and daily spend candidates for review
                    (not confirmed errors).
                  </CardDescription>
                </div>
                {slice.isFiltered ? (
                  <Badge variant="neutral" shape="pill" size="sm">
                    Full Ledger
                  </Badge>
                ) : null}
              </div>

              <div className="border-t border-border-token-subtle/70 pt-3">
                <CompactSegmentedTabs
                  idPrefix={anomalyTabsPrefix}
                  ariaLabel="Price Checks to Review category"
                  activeKey={anomalyTab}
                  onSelect={setAnomalyTab}
                  items={[
                    {
                      key: "vendorProduct",
                      label: `Same Vendor & Item (${formatInt(anomalies.withinVendorProductCount)})`,
                    },
                    {
                      key: "product",
                      label: `Same Item (${formatInt(anomalies.withinProductCount)})`,
                    },
                    {
                      key: "days",
                      label: `High-Spend Days (${formatInt(anomalies.unusualDaysCount)})`,
                    },
                  ]}
                />
              </div>
            </CardHeader>

            <CardContent className="flex flex-col gap-3">
              <div
                id={`${anomalyTabsPrefix}-panel`}
                role="tabpanel"
                aria-labelledby={`${anomalyTabsPrefix}-tab-${anomalyTab}`}
                className="overflow-x-auto"
              >
                {anomalyTab === "vendorProduct" ? (
                  <table className="w-full border-collapse text-start font-sans text-xs">
                    <caption className="sr-only">
                      Top unit-price review candidates within the same vendor
                      and product ID
                    </caption>
                    <thead>
                      <tr className="border-b border-border-token-subtle text-fg-secondary">
                        <th scope="col" className="py-2 pe-2 font-semibold">
                          Invoice
                        </th>
                        <th scope="col" className="px-2 py-2 font-semibold">
                          Vendor &amp; Item
                        </th>
                        <th
                          scope="col"
                          className="px-2 py-2 text-end font-semibold"
                        >
                          Unit Price
                        </th>
                        <th
                          scope="col"
                          className="py-2 ps-2 text-end font-semibold"
                        >
                          vs. Avg
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-token-subtle/70 text-fg-primary">
                      {visibleWithinVendorCases.map((item) => (
                        <tr key={`${item.invoiceNumber}-${item.productId}`}>
                          <td className="py-2.5 pe-2">
                            <div className="font-mono font-medium">
                              {item.invoiceNumber}
                            </div>
                            <div className="text-fg-muted">
                              {item.date} · Qty {formatInt(item.qty)}
                            </div>
                          </td>
                          <td className="px-2 py-2.5">
                            <div className="font-medium text-fg-primary">
                              {item.vendor}
                            </div>
                            <div className="text-fg-secondary">
                              Product #{item.productId}
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-end font-mono tabular-nums">
                            <div className="font-semibold">
                              {formatUsd(item.unitPrice)}
                            </div>
                            <div className="text-fg-muted">
                              Avg{" "}
                              {formatUsd(item.vendorProductWeightedUnitPrice)}
                            </div>
                          </td>
                          <td className="py-2.5 ps-2 text-end">
                            <Badge variant="warning" shape="pill" size="sm">
                              {item.ratioToWeighted.toFixed(1)}x
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}

                {anomalyTab === "product" ? (
                  <table className="w-full border-collapse text-start font-sans text-xs">
                    <caption className="sr-only">
                      Top unit-price review candidates within the same product
                      ID across vendors
                    </caption>
                    <thead>
                      <tr className="border-b border-border-token-subtle text-fg-secondary">
                        <th scope="col" className="py-2 pe-2 font-semibold">
                          Invoice
                        </th>
                        <th scope="col" className="px-2 py-2 font-semibold">
                          Item &amp; Vendor
                        </th>
                        <th
                          scope="col"
                          className="px-2 py-2 text-end font-semibold"
                        >
                          Unit Price
                        </th>
                        <th
                          scope="col"
                          className="py-2 ps-2 text-end font-semibold"
                        >
                          vs. Avg
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-token-subtle/70 text-fg-primary">
                      {visibleWithinProductCases.map((item) => (
                        <tr key={`${item.invoiceNumber}-${item.productId}`}>
                          <td className="py-2.5 pe-2">
                            <div className="font-mono font-medium">
                              {item.invoiceNumber}
                            </div>
                            <div className="text-fg-muted">
                              {item.date} · Qty {formatInt(item.qty)}
                            </div>
                          </td>
                          <td className="px-2 py-2.5">
                            <div className="font-medium text-fg-primary">
                              Product #{item.productId}
                            </div>
                            <div className="text-fg-secondary">
                              {item.vendor}
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-end font-mono tabular-nums">
                            <div className="font-semibold">
                              {formatUsd(item.unitPrice)}
                            </div>
                            <div className="text-fg-muted">
                              Avg {formatUsd(item.productWeightedUnitPrice)}
                            </div>
                          </td>
                          <td className="py-2.5 ps-2 text-end">
                            <Badge variant="warning" shape="pill" size="sm">
                              {item.ratioToWeighted.toFixed(1)}x
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}

                {anomalyTab === "days" ? (
                  <table className="w-full border-collapse text-start font-sans text-xs">
                    <caption className="sr-only">
                      High-spend transaction days exceeding P95 or Z-Score
                      thresholds
                    </caption>
                    <thead>
                      <tr className="border-b border-border-token-subtle text-fg-secondary">
                        <th scope="col" className="py-2 pe-2 font-semibold">
                          Date
                        </th>
                        <th scope="col" className="px-2 py-2 font-semibold">
                          Top Driver
                        </th>
                        <th
                          scope="col"
                          className="px-2 py-2 text-end font-semibold"
                        >
                          Daily Spend
                        </th>
                        <th
                          scope="col"
                          className="py-2 ps-2 text-end font-semibold"
                        >
                          Signal
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-token-subtle/70 text-fg-primary">
                      {visibleUnusualDays.map((day) => (
                        <tr key={day.date}>
                          <td className="py-2.5 pe-2">
                            <div className="font-mono font-medium">
                              {day.date}
                            </div>
                            <div className="text-fg-muted">
                              {formatInt(day.invoices)} invoices
                            </div>
                          </td>
                          <td className="px-2 py-2.5">
                            <div className="font-medium text-fg-primary">
                              {day.topVendors[0]?.vendor ?? "Multiple vendors"}
                            </div>
                            <div className="text-fg-secondary">
                              {day.topProducts[0]
                                ? `Top item: Product #${day.topProducts[0].productId}`
                                : `Active-day mean ${formatUsd(anomalies.activeDayMeanUsd)}`}
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-end font-mono font-semibold tabular-nums">
                            {formatUsd(day.spend)}
                          </td>
                          <td className="py-2.5 ps-2 text-end">
                            <Badge variant="neutral" shape="pill" size="sm">
                              {day.flaggedBy.join(" · ")}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}
              </div>

              {activeAnomalyLoadedRows > ANOMALY_PREVIEW_ROWS ? (
                <div className="flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleAnomalyRows(anomalyTab)}
                    className="h-7 px-2.5 text-xs text-fg-link hover:text-fg-primary"
                  >
                    {isAnomalyExpanded
                      ? "Show less"
                      : `Show more (${formatInt(activeAnomalyLoadedRows - ANOMALY_PREVIEW_ROWS)} more)`}
                  </Button>
                </div>
              ) : null}

              <DisclosureBanner
                variant="warning"
                title="Review Candidates"
                description={
                  anomalyTab === "days"
                    ? `Active-day mean ${formatUsd(anomalies.activeDayMeanUsd)}, P95 ${formatUsd(anomalies.p95ThresholdUsd)}; P95 and Z-Score > 2.0 flag statistical spikes, not confirmed incidents.`
                    : "Unit-price IQR spikes occur on small quantities (qty 1–2); treat as review candidates within item/vendor groups, not confirmed pricing errors."
                }
              />
            </CardContent>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-token-subtle/70 px-6 py-3">
            <span className="font-sans text-xs text-fg-muted">
              {anomalyTab === "days"
                ? `P95 active-day threshold: ${formatUsd(anomalies.p95ThresholdUsd)}`
                : `Global unit-price IQR flags: ${formatInt(anomalies.globalUnitPriceFlaggedCount)} (all qty = 1–2)`}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenAiDrawer("finance")}
              className="h-7 px-2 text-xs font-medium text-fg-link hover:text-fg-primary"
              rightIcon={
                <ArrowRight
                  strokeWidth={ICON_STROKE_WIDTH.default}
                  className="h-3.5 w-3.5 rtl:rotate-180"
                />
              }
            >
              Inspect in Finance AI
            </Button>
          </div>
        </Card>

        {/* Right: Approval Rules & Policies */}
        <Card className="flex flex-col justify-between rounded-xl border-border-token-subtle bg-surface-card shadow-ag-sm">
          <div>
            <CardHeader className="gap-3 pb-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle as="h3">Approval Rules &amp; Policies</CardTitle>
                  <CardDescription className="mt-1">
                    Policy approval brackets, L1–L2 documents, and isolated OCR
                    benchmark disclosures.
                  </CardDescription>
                </div>
                {slice.isFiltered ? (
                  <Badge variant="neutral" shape="pill" size="sm">
                    Full Ledger
                  </Badge>
                ) : null}
              </div>

              <div className="border-t border-border-token-subtle/70 pt-3">
                <CompactSegmentedTabs
                  idPrefix={govTabsPrefix}
                  ariaLabel="Approval Rules and Policies view"
                  activeKey={governanceTab}
                  onSelect={setGovernanceTab}
                  items={[
                    { key: "approvals", label: "Approval Tiers" },
                    {
                      key: "policies",
                      label: `Policies (${formatInt(gov.publicPolicies.length)})`,
                    },
                    { key: "ocr", label: "Scanned PDFs" },
                  ]}
                />
              </div>
            </CardHeader>

            <CardContent className="flex flex-col gap-3.5">
              <div
                id={`${govTabsPrefix}-panel`}
                role="tabpanel"
                aria-labelledby={`${govTabsPrefix}-tab-${governanceTab}`}
                className="flex flex-col gap-3.5"
              >
                {governanceTab === "approvals" ? (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-start font-sans text-xs">
                        <caption className="sr-only">
                          Approval routing brackets with strictly separated
                          Ledger Invoices and Finance Emails columns
                        </caption>
                        <thead>
                          <tr className="border-b border-border-token-subtle text-fg-secondary">
                            <th
                              scope="col"
                              className="py-2 pe-2 font-semibold"
                            >
                              Tier &amp; Approver
                            </th>
                            <th
                              scope="col"
                              className="px-2 py-2 text-end font-semibold"
                            >
                              SLA
                            </th>
                            <th
                              scope="col"
                              className="px-2 py-2 text-end font-semibold"
                            >
                              Ledger Invoices
                            </th>
                            <th
                              scope="col"
                              className="py-2 ps-2 text-end font-semibold"
                            >
                              Finance Emails (Not Executed Spend)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-token-subtle/70 text-fg-primary">
                          {gov.approvalRouting.map((tier) => (
                            <tr key={tier.bracket}>
                              <td className="py-2.5 pe-2">
                                <div className="font-semibold text-fg-primary">
                                  {tier.bracket}
                                </div>
                                <div className="text-fg-secondary">
                                  {tier.approver}
                                </div>
                              </td>
                              <td className="px-2 py-2.5 text-end font-mono tabular-nums text-fg-secondary">
                                {formatInt(tier.policySlaBusinessDays)}d
                              </td>
                              <td className="px-2 py-2.5 text-end font-mono font-semibold tabular-nums">
                                {formatInt(tier.ledgerInvoiceCount)}
                              </td>
                              <td className="py-2.5 ps-2 text-end font-mono tabular-nums">
                                <div className="font-semibold text-fg-primary">
                                  {formatInt(tier.financeEmailCount)} emails
                                </div>
                                <div className="text-fg-muted">
                                  {formatUsd(tier.financeEmailReportedUsd)}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <DisclosureBanner
                      variant="info"
                      title={`3-Way Match (${gov.threeWayMatching.rule})`}
                      description={`${formatInt(gov.threeWayMatching.ledgerEligibleCount)} ledger invoices (${formatPct(gov.threeWayMatching.ledgerEligiblePct, 1)}) and ${formatInt(gov.threeWayMatching.financeEmailPotentialEligibleCount)} finance emails meet threshold; verification requires PO & GRN records.`}
                    />
                  </>
                ) : null}

                {governanceTab === "policies" ? (
                  <>
                    <ul className="flex flex-col gap-2.5">
                      {gov.publicPolicies.map((doc) => (
                        <li
                          key={doc.fileName}
                          className="flex items-start justify-between gap-3 rounded-lg border border-border-token-subtle/80 bg-surface-subtle/50 p-3"
                        >
                          <div className="flex min-w-0 items-start gap-2.5">
                            <FileText
                              aria-hidden="true"
                              strokeWidth={ICON_STROKE_WIDTH.default}
                              className="mt-0.5 h-4 w-4 shrink-0 text-navy-900"
                            />
                            <div className="min-w-0">
                              <div className="font-sans text-xs font-semibold text-fg-primary">
                                {doc.title}
                              </div>
                              <div className="mt-0.5 font-sans text-xs text-fg-muted">
                                <span className="capitalize">
                                  {doc.documentType}
                                </span>{" "}
                                · Effective {doc.effectiveDate}
                              </div>
                            </div>
                          </div>
                          <Badge variant="gold" shape="pill" size="sm">
                            L{doc.classificationLevel}
                          </Badge>
                        </li>
                      ))}
                    </ul>

                    <DisclosureBanner
                      variant="warning"
                      title={`${formatInt(gov.excludedAboveCeilingPolicyCount)} Restricted Policies Withheld`}
                      description="Fail-closed L1–L2 ceiling: L3–L4 policies are excluded from static snapshots and require server-side RBAC."
                    />
                  </>
                ) : null}

                {governanceTab === "ocr" ? (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="flex flex-col items-start gap-1.5 rounded-lg border border-border-token-subtle bg-surface-subtle/50 p-3.5">
                        <Badge variant="success" shape="pill" size="sm">
                          Verified
                        </Badge>
                        <span className="font-sans text-xs font-medium text-fg-secondary">
                          Matched Digital PDFs
                        </span>
                        <div className="font-display text-xl font-bold tabular-nums text-fg-primary">
                          {formatInt(gov.ocrBenchmarks.digitalPdfMatchedCount)}
                        </div>
                        <div className="font-sans text-xs text-fg-muted">
                          Matched to invoice ledger
                        </div>
                      </div>

                      <div className="flex flex-col items-start gap-1.5 rounded-lg border border-border-token-subtle bg-surface-subtle/50 p-3.5">
                        <Badge variant="warning" shape="pill" size="sm">
                          Excluded from Spend
                        </Badge>
                        <span className="font-sans text-xs font-medium text-fg-secondary">
                          Isolated Scanned Images
                        </span>
                        <div className="font-display text-xl font-bold tabular-nums text-fg-primary">
                          {formatInt(
                            gov.ocrBenchmarks.scannedImageIsolatedCount,
                          )}
                        </div>
                        <div className="font-sans text-xs text-fg-muted">
                          2012–2021 OCR benchmark images
                        </div>
                      </div>
                    </div>

                    <DisclosureBanner
                      variant="info"
                      title="Benchmark Isolation"
                      description="Historical scanned batch2 images (2012–2021) are isolated for OCR benchmarking and strictly excluded from financial totals."
                    />
                  </>
                ) : null}
              </div>
            </CardContent>
          </div>

          {governanceTab === "approvals" ? (
            <div className="flex items-center gap-2 border-t border-border-token-subtle/70 px-6 py-3 font-sans text-xs text-fg-muted">
              <ShieldCheck
                aria-hidden="true"
                strokeWidth={ICON_STROKE_WIDTH.default}
                className="h-3.5 w-3.5 shrink-0 text-gold-700"
              />
              <span>
                Ledger invoices and email mentions use independent bases and are
                never summed together.
              </span>
            </div>
          ) : null}
        </Card>
      </div>

      {/* Band 4 — Collapsible Cost Savings Simulator (Full Ledger) */}
      <Card className="rounded-xl border-border-token-gold/40 bg-surface-card p-4 shadow-ag-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-gold-700"
            >
              <Calculator
                strokeWidth={ICON_STROKE_WIDTH.default}
                className="h-4 w-4"
              />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-sm font-semibold text-fg-primary sm:text-base">
                  Cost Savings Simulator
                </h3>
                {slice.isFiltered ? (
                  <Badge variant="neutral" shape="pill" size="sm">
                    Full Ledger
                  </Badge>
                ) : null}
              </div>
              <p className="mt-0.5 font-sans text-xs text-fg-secondary">
                Test how price changes or vendor discounts affect spend
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            aria-expanded={simulatorOpen}
            aria-controls={simulatorOpen ? simulatorPanelId : undefined}
            onClick={() => setSimulatorOpen((prev) => !prev)}
            rightIcon={
              simulatorOpen ? (
                <ChevronUp
                  strokeWidth={ICON_STROKE_WIDTH.default}
                  className="h-3.5 w-3.5"
                />
              ) : (
                <ChevronDown
                  strokeWidth={ICON_STROKE_WIDTH.default}
                  className="h-3.5 w-3.5"
                />
              )
            }
          >
            {simulatorOpen ? "Hide Simulator" : "Open Simulator"}
          </Button>
        </div>

        {simulatorOpen ? (
          <div
            id={simulatorPanelId}
            className="mt-4 border-t border-border-token-subtle/70 pt-4"
          >
            <FinanceWhatIfSimulator
              baselines={financeResult.data.whatIfBaselines}
            />
          </div>
        ) : null}
      </Card>
    </div>
  );
}
