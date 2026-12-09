import {
  Database,
  Inbox,
  Paperclip,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { useId, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ICON_STROKE_WIDTH } from "@/lib/layoutTokens";
import { ChartCard } from "../components/ChartCard";
import { DepartmentErrorState } from "../components/DepartmentErrorState";
import { KpiStatCard } from "../components/KpiStatCard";
import {
  formatAdaptivePct,
  formatCategoryDepartmentLabel,
  formatCompactUsd,
  formatInt,
  formatPct,
  formatUsd,
} from "../lib/formatters";
import { type DepartmentKey } from "../schemas/common.schema";
import {
  DEFAULT_EMAIL_FILTER,
  selectEmailFilterOptions,
  selectEmailGovernanceAndBec,
  selectEmailKpis,
  selectEmailStage1Signals,
  selectEmailStage2CubeSlice,
  type EmailPriorityFilter,
  type EmailSliceFilter,
} from "../selectors/emailSelectors";
import { type AnalyticsBundle } from "../services/analyticsLoader";
import { EmailGovernanceAndSpamBand } from "./email/EmailGovernanceAndSpamBand";
import { EmailOperationsBand } from "./email/EmailOperationsBand";

const USD_WHOLE_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

function formatWholeOrExactUsd(value: number): string {
  if (!Number.isFinite(value)) return "Unavailable";
  const normalized = Object.is(value, -0) ? 0 : value;
  return Number.isInteger(normalized)
    ? USD_WHOLE_FORMATTER.format(normalized)
    : formatUsd(normalized);
}

export interface EmailDashboardViewProps {
  readonly status: "loading" | "ready";
  readonly bundle: AnalyticsBundle | null;
  readonly onRetry: () => void;
  readonly onOpenAiDrawer?: (department: "all" | DepartmentKey) => void;
}

export function EmailDashboardView({
  status,
  bundle,
  onRetry,
}: EmailDashboardViewProps) {
  const uid = useId();
  const [filter, setFilter] = useState<EmailSliceFilter>(DEFAULT_EMAIL_FILTER);

  if (status === "loading" || !bundle) {
    return (
      <div
        className="flex flex-col gap-5"
        aria-label="Loading Email Department Overview"
      >
        <Card aria-busy="true" className="rounded-xl px-4 py-3 sm:px-5">
          <Skeleton className="h-8 w-full rounded-lg" />
        </Card>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiStatCard state="loading" label="Routed Dev Queue" />
          <KpiStatCard state="loading" label="Attachment Rate" />
          <KpiStatCard state="loading" label="BEC Spoofing Attempts" />
          <KpiStatCard state="loading" label="Spam Corpus Rate" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <ChartCard
            title="Department Workload & Priority"
            state="loading"
            height={275}
            className="lg:col-span-7"
          />
          <ChartCard
            title="Domain & Attachment Signals"
            state="loading"
            height={275}
            className="lg:col-span-5"
          />
        </div>
      </div>
    );
  }

  const emailResult = bundle.email;
  if (emailResult.status === "error") {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="sr-only">Email Department Overview</h2>
        <DepartmentErrorState
          title="Email Department Overview Unavailable"
          message={emailResult.message}
          onRetry={onRetry}
        />
      </div>
    );
  }

  const filterOptions = selectEmailFilterOptions(emailResult);
  const slice = selectEmailStage2CubeSlice(emailResult, filter);
  const kpis = selectEmailKpis(emailResult, filter);
  const governance = selectEmailGovernanceAndBec(emailResult);
  const stage1 = selectEmailStage1Signals(emailResult);

  if (
    filterOptions.status === "error" ||
    slice.status === "error" ||
    kpis.status === "error" ||
    governance.status === "error" ||
    stage1.status === "error"
  ) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="sr-only">Email Department Overview</h2>
        <DepartmentErrorState
          title="Email Department Overview Unavailable"
          message="Email selectors encountered an unexpected error."
          onRetry={onRetry}
        />
      </div>
    );
  }

  const deptSelectId = `${uid}-department-filter`;
  const prioritySelectId = `${uid}-priority-filter`;

  const showFinPlusLegalAttachmentShare =
    filter.category === "all" &&
    kpis.attachmentRate.financePlusLegalShareOfSliceAttachmentsPct !== null &&
    kpis.attachmentRate.financePlusLegalShareOfSliceAttachmentsPct > 0;

  const attachmentCountLabel = `${formatInt(kpis.attachmentRate.attachmentCount)} emails`;
  const attachmentSubtitle = kpis.attachmentRate.isEmptySlice
    ? "No records in active slice"
    : showFinPlusLegalAttachmentShare
      ? `${attachmentCountLabel} · ${formatAdaptivePct(kpis.attachmentRate.financePlusLegalShareOfSliceAttachmentsPct!, 1)} Finance + Legal`
      : attachmentCountLabel;

  const canonicalSplitOrder = ["train", "val", "test"];
  const orderedSplitKeys = [
    ...canonicalSplitOrder.filter(
      (k) => k in stage1.splitIntegrity.expectedTargetsPct,
    ),
    ...Object.keys(stage1.splitIntegrity.expectedTargetsPct).filter(
      (k) => !canonicalSplitOrder.includes(k),
    ),
  ];
  const splitTargetsRatioLabel = orderedSplitKeys
    .map((key) =>
      formatAdaptivePct(
        stage1.splitIntegrity.expectedTargetsPct[key] ?? 0,
        1,
      ).replace("%", ""),
    )
    .join("/");

  return (
    <div className="flex flex-col gap-5">
      <h2 className="sr-only">Email Department Overview</h2>

      {/* Stage 2 Cube Filter Bar */}
      <Card className="rounded-xl border-border-token-subtle bg-surface-card/95 px-4 py-3 shadow-ag-sm sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Department Select */}
            <div className="flex items-center gap-2">
              <label
                htmlFor={deptSelectId}
                className="font-sans text-xs font-medium text-fg-secondary"
              >
                Department
              </label>
              <select
                id={deptSelectId}
                value={filter.category}
                onChange={(e) =>
                  setFilter((prev) => ({
                    ...prev,
                    category: e.target.value,
                  }))
                }
                className="min-h-8 rounded-md border border-border-token-input bg-surface-input px-2.5 py-1 font-sans text-xs font-medium text-fg-primary shadow-ag-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-token-focus-light max-lg:min-h-11"
              >
                <option value="all">All departments</option>
                {filterOptions.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {formatCategoryDepartmentLabel(cat)}
                  </option>
                ))}
              </select>
            </div>

            {/* Priority Select */}
            <div className="flex items-center gap-2">
              <label
                htmlFor={prioritySelectId}
                className="font-sans text-xs font-medium text-fg-secondary"
              >
                Priority
              </label>
              <select
                id={prioritySelectId}
                value={filter.priority}
                onChange={(e) =>
                  setFilter((prev) => ({
                    ...prev,
                    priority: e.target.value as EmailPriorityFilter,
                  }))
                }
                className="min-h-8 rounded-md border border-border-token-input bg-surface-input px-2.5 py-1 font-sans text-xs font-medium text-fg-primary shadow-ag-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-token-focus-light max-lg:min-h-11"
              >
                <option value="all">All priorities</option>
                {filterOptions.priorities.map((prio) => (
                  <option key={prio} value={prio}>
                    {formatCategoryDepartmentLabel(prio)}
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
                onClick={() => setFilter(DEFAULT_EMAIL_FILTER)}
                className="h-7 px-2.5 text-xs text-fg-link hover:text-fg-primary"
                leftIcon={
                  <RotateCcw
                    strokeWidth={ICON_STROKE_WIDTH.default}
                    className="h-3 w-3"
                  />
                }
              >
                Reset
              </Button>
            </div>
          ) : null}
        </div>
      </Card>

      {/* Band 1 — 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Routed Dev Queue (Filtered Live — Stage 2) */}
        <KpiStatCard
          state="ready"
          label="Routed Dev Queue"
          accentTone="navy"
          icon={
            <Inbox
              strokeWidth={ICON_STROKE_WIDTH.default}
              className="h-4 w-4 text-navy-900"
            />
          }
          primaryValue={formatInt(kpis.routedQueue.totalEmails)}
          primaryMeta={
            kpis.routedQueue.isEmptySlice ||
            kpis.routedQueue.highPriorityPct === null
              ? "No matching Stage 2 dev records"
              : `${formatInt(kpis.routedQueue.highPriorityCount)} high priority (${formatAdaptivePct(kpis.routedQueue.highPriorityPct, 1)})`
          }
          badge={
            kpis.isFiltered
              ? { text: kpis.scope.label, variant: "gold" }
              : { text: "Stage 2 Dev Set", variant: "neutral" }
          }
          sourceNote={`Stage 2 department routing development set (${kpis.scope.label}): ${formatInt(kpis.routedQueue.totalEmails)} of ${formatInt(kpis.routedQueue.stage2TotalEmails)} undated dev records (${formatPct(slice.shareOfStage2Pct)} of Stage 2${
            kpis.routedQueue.highPriorityPct !== null
              ? `; exact high-priority rate ${formatPct(kpis.routedQueue.highPriorityPct)}`
              : ""
          }). Not live enterprise inbox traffic; strictly separated from the Stage 1 offline spam corpus.`}
        />

        {/* KPI 2: Attachment Rate (Filtered Live — Stage 2) */}
        <KpiStatCard
          state="ready"
          label="Attachment Rate"
          accentTone="info"
          icon={
            <Paperclip
              strokeWidth={ICON_STROKE_WIDTH.default}
              className="h-4 w-4 text-status-info-base"
            />
          }
          primaryValue={
            kpis.attachmentRate.attachmentRatePct !== null
              ? formatAdaptivePct(kpis.attachmentRate.attachmentRatePct, 1)
              : "—"
          }
          primaryMeta={attachmentSubtitle}
          badge={
            kpis.isFiltered
              ? { text: kpis.scope.label, variant: "gold" }
              : { text: "Presence Flag Only", variant: "info" }
          }
          sourceNote={`Exact attachment rate: ${
            kpis.attachmentRate.attachmentRatePct !== null
              ? formatPct(kpis.attachmentRate.attachmentRatePct)
              : "Unavailable for empty slice"
          } (${formatInt(kpis.attachmentRate.attachmentCount)} of ${formatInt(kpis.routedQueue.totalEmails)} emails). ${kpis.attachmentRate.note}`}
        />

        {/* KPI 3: BEC Spoofing Attempts (NEVER Filtered — Stage 2 Full Snapshot) */}
        <KpiStatCard
          state="ready"
          label="BEC Spoofing Attempts"
          accentTone="warning"
          icon={
            <ShieldAlert
              strokeWidth={ICON_STROKE_WIDTH.default}
              className="h-4 w-4 text-status-warning-base"
            />
          }
          primaryValue={formatCompactUsd(
            kpis.becAttempts.validatedSingleAmountBecTotalUsd,
          )}
          primaryMeta={
            kpis.isFiltered
              ? `${formatInt(kpis.becAttempts.totalBecAttempts)} attempts · attempted, not loss`
              : `${formatInt(kpis.becAttempts.totalBecAttempts)} attempts · avg ${formatWholeOrExactUsd(kpis.becAttempts.avgSingleAmountAttemptUsd)}`
          }
          badge={
            kpis.isFiltered
              ? {
                  text: kpis.becAttempts.nonFilteredScopeLabel,
                  variant: "neutral",
                }
              : {
                  text: "Attempted · Not Loss",
                  variant: "warning",
                  dot: true,
                }
          }
          sourceNote={`Exact validated single-amount BEC total: ${formatUsd(kpis.becAttempts.validatedSingleAmountBecTotalUsd)} across ${formatInt(kpis.becAttempts.totalBecAttempts)} spoofed attempts (range ${formatUsd(kpis.becAttempts.minSingleAmountAttemptUsd)}–${formatUsd(kpis.becAttempts.maxSingleAmountAttemptUsd)}, avg ${formatUsd(kpis.becAttempts.avgSingleAmountAttemptUsd)}; ${formatPct(kpis.becAttempts.shareOfStage2Pct)} of Stage 2). ${kpis.becAttempts.disclaimer} ${kpis.becAttempts.datasetLabelPriorityNote}`}
        />

        {/* KPI 4: Spam Corpus Rate (NEVER Filtered — Stage 1 Offline Corpus) */}
        <KpiStatCard
          state="ready"
          label="Spam Corpus Rate"
          accentTone="gold"
          icon={
            <Database
              strokeWidth={ICON_STROKE_WIDTH.default}
              className="h-4 w-4 text-gold-700"
            />
          }
          primaryValue={formatAdaptivePct(
            kpis.spamCorpusRate.stage1SpamPct,
            1,
          )}
          primaryMeta={`${formatInt(kpis.spamCorpusRate.stage1SpamCount)} spam of ${formatInt(kpis.spamCorpusRate.stage1TotalEmails)} offline emails`}
          badge={
            kpis.isFiltered
              ? {
                  text: kpis.spamCorpusRate.nonFilteredScopeLabel,
                  variant: "neutral",
                }
              : {
                  text: `Balanced ${splitTargetsRatioLabel} Split`,
                  variant: "success",
                  dot: true,
                }
          }
          sourceNote={`Offline Stage 1 evaluation corpus (not live inbox traffic): ${formatPct(kpis.spamCorpusRate.stage1SpamPct)} spam (${formatInt(kpis.spamCorpusRate.stage1SpamCount)}) vs. ${formatPct(kpis.spamCorpusRate.stage1HamPct)} ham (${formatInt(kpis.spamCorpusRate.stage1HamCount)}) across ${formatInt(kpis.spamCorpusRate.stage1TotalEmails)} records. Split status (${splitTargetsRatioLabel}): ${kpis.spamCorpusRate.splitStatus}. Data quality: ${formatInt(kpis.spamCorpusRate.exactDuplicatesExcluded)} exact duplicates excluded, ${formatInt(kpis.spamCorpusRate.whitespaceNormalizedNearDuplicateGroups)} whitespace-normalized near-duplicate groups (${formatInt(kpis.spamCorpusRate.crossSplitNearDuplicateOverlapGroups)} cross-split overlap groups).`}
        />
      </div>

      {/* Band 2 — Live Stage 2 Department Operations & Signals */}
      <EmailOperationsBand slice={slice} />

      {/* Band 3 — Full-Snapshot Governance, BEC Cases, and Stage 1 Spam Signals */}
      <EmailGovernanceAndSpamBand
        governance={governance}
        stage1={stage1}
        isFiltered={slice.isFiltered}
      />
    </div>
  );
}
