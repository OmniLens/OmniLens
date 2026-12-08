"use client";

// External library imports
import React, { useMemo, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  RefreshCw,
  ExternalLink,
  GitBranch,
  Cog,
  Clock,
  Timer,
  CheckCircle,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Flame,
  Minus,
  Play,
} from "lucide-react";
import { Bar, BarChart, XAxis } from "recharts";

// Internal component imports
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { DatePicker } from "@/components/DatePicker";
import GitHubStatusBanner from "@/components/GitHubStatusBanner";
import CompactMetricsOverview from "@/components/CompactMetricsOverview";
import { PassFailPieChart } from "@/components/dashboard/workflow-metrics";
import {
  RunningSpotlight,
  useNowTick,
  getRunLabel,
  getLabelColor,
  shortenTrigger,
  elapsedSeconds,
  type RunningSpotlightItem,
} from "@/components/dashboard/run-ui";

// Hook imports
import { useSession } from "@/lib/auth-client";
import {
  useDateState,
  useRepositoryWorkflows,
  useWorkflowRuns,
  useYesterdayWorkflowRuns,
  useWorkflowJobCounts,
  useWorkflowPassStreak,
  type WorkflowRun,
} from "@/lib/hooks/use-repository-dashboard";

// Utility imports
import {
  duration,
  formatRunTime,
  formatDuration,
  getWorkflowHealthLabel,
  getWorkflowPillClass,
  getWorkflowTextClass,
  type WorkflowHealth,
} from "@/lib/utils";

// ============================================================================
// Helper Functions
// ============================================================================

/** Outcome of a run set's most recent completed run. */
function lastCompletedResult(runs: WorkflowRun[]): "success" | "failure" | null {
  const completed = runs
    .filter((r) => r.status === "completed")
    .sort(
      (a, b) =>
        new Date(b.run_started_at).getTime() - new Date(a.run_started_at).getTime()
    );
  if (completed.length === 0) return null;
  return completed[0].conclusion === "success" ? "success" : "failure";
}

/**
 * Classify this workflow's health for the selected date against the previous
 * day — the same improved/regressed/consistent/still-failing model the repo
 * dashboard uses for its Workflow Health card, applied to a single workflow.
 */
function classifyTrend(
  todayRuns: WorkflowRun[],
  yesterdayRuns: WorkflowRun[]
): WorkflowHealth {
  const completed = todayRuns.filter((r) => r.status === "completed");
  if (completed.length === 0) return "idle";

  const yesterdayLast = lastCompletedResult(yesterdayRuns);
  const allPass = completed.every((r) => r.conclusion === "success");
  const allFail = completed.every((r) => r.conclusion === "failure");

  if (allPass) return yesterdayLast === "failure" ? "improved" : "consistent";
  if (allFail) return yesterdayLast === "success" ? "regressed" : "still_failing";

  // Mixed day — weigh the latest result against yesterday's close
  const todayLast = lastCompletedResult(completed);
  const s = completed.filter((r) => r.conclusion === "success").length;
  const f = completed.filter((r) => r.conclusion === "failure").length;
  if (yesterdayLast === null) return s > f ? "improved" : "regressed";
  if (yesterdayLast === "failure" && todayLast === "success") return "improved";
  if (yesterdayLast === "success" && todayLast === "failure") return "regressed";
  if (yesterdayLast === "success") return s > f ? "consistent" : "regressed";
  return s > f ? "improved" : "still_failing";
}

/** Icon + color treatment for a trend value. */
function getTrendIcon(health: WorkflowHealth, sizeClass = "h-4 w-4"): React.ReactNode {
  switch (health) {
    case "consistent":    return <CheckCircle className={`${sizeClass} text-green-500`} />;
    case "improved":      return <TrendingUp className={`${sizeClass} text-blue-500`} />;
    case "regressed":     return <TrendingDown className={`${sizeClass} text-orange-500`} />;
    case "still_failing": return <AlertTriangle className={`${sizeClass} text-red-500`} />;
    case "idle":          return <Minus className={`${sizeClass} text-muted-foreground`} />;
  }
}

/** Title-case a health label for inline display (e.g. "HEALTHY" → "Healthy"). */
function trendDisplayLabel(health: WorkflowHealth): string {
  const label = getWorkflowHealthLabel(health);
  return label.charAt(0) + label.slice(1).toLowerCase();
}

/** First line of a commit message, for compact run-log display. */
function commitSubject(run: WorkflowRun): string {
  return run.head_commit?.message?.split("\n")[0] ?? "";
}

// ============================================================================
// Sub-Components — card building blocks
// ============================================================================

/** Icon + label + value row, matching the repo dashboard's Overview/Health cards. */
function MetricRow({
  icon,
  label,
  value,
  valueClass = "font-medium",
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        {icon}
        <span className="text-sm">{label}</span>
      </div>
      <span className={`text-sm ${valueClass}`}>{value}</span>
    </div>
  );
}

// ============================================================================
// Sub-Components — Today card
// ============================================================================

/**
 * Today card — CompactMetricsOverview (the exact content block of the
 * workflow grid cards: daily success-rate bar + jobs/runs footer) rendered
 * at a larger size, anchored by a tinted trend status band underneath.
 */
function TodayCard({
  trend,
  jobCount,
  passedRuns,
  failedRuns,
  inProgressRuns,
  successRate,
}: {
  trend: WorkflowHealth;
  jobCount: number;
  passedRuns: number;
  failedRuns: number;
  inProgressRuns: number;
  successRate: number;
}) {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl">Today</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <CompactMetricsOverview
            totalWorkflows={jobCount}
            passedRuns={passedRuns}
            failedRuns={failedRuns}
            inProgressRuns={inProgressRuns}
            successRate={successRate}
            primaryLabel="jobs"
            primaryIcon={<Cog className="h-5 w-5 flex-shrink-0" />}
            large
          />
          {/* Trend status band — tinted with the trend color so it anchors
              the card bottom instead of floating as loose text */}
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${getWorkflowPillClass(trend)} ${getWorkflowTextClass(trend)}`}
          >
            {getTrendIcon(trend, "h-4 w-4")}
            {trendDisplayLabel(trend)}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ============================================================================
// Sub-Components — Health card
// ============================================================================

/**
 * Health card — the single-workflow analog of the repo dashboard's Workflow
 * Health card: pass streak plus the day's runtime and run totals. Same
 * icon-row layout as the repo cards.
 */
function HealthCard({
  streak,
  streakCapped,
  avgRuntimeSec,
  totalRuntimeSec,
  totalRuns,
}: {
  streak: number;
  streakCapped: boolean;
  avgRuntimeSec: number;
  totalRuntimeSec: number;
  totalRuns: number;
}) {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl">Health</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <MetricRow
            icon={<Flame className="h-4 w-4 text-amber-500" />}
            label="Pass streak"
            value={
              streak > 0 ? (
                <span className="text-[#00e5a0] font-medium">
                  {streak}
                  {streakCapped ? "+" : ""} in a row
                </span>
              ) : (
                <span className="text-muted-foreground">—</span>
              )
            }
          />
          <MetricRow
            icon={<Timer className="h-4 w-4 text-blue-500" />}
            label="Avg runtime"
            value={avgRuntimeSec > 0 ? formatDuration(avgRuntimeSec) : "—"}
          />
          <MetricRow
            icon={<Clock className="h-4 w-4 text-purple-500" />}
            label="Total runtime"
            value={totalRuntimeSec > 0 ? formatDuration(totalRuntimeSec) : "—"}
          />
          <MetricRow
            icon={<Play className="h-4 w-4 text-green-500" />}
            label="Total runs"
            value={totalRuns > 0 ? totalRuns : "—"}
          />
        </div>
      </CardContent>
    </Card>
  );
}

// ============================================================================
// Sub-Components — Runs by hour card
// ============================================================================

/** Per-workflow runs-by-hour chart — identical to the repo dashboard's card. */
function RunsByHourCard({ runs }: { runs: WorkflowRun[] }) {
  const hourData = useMemo(() => {
    const hours = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      passed: 0,
      failed: 0,
      total: 0,
    }));
    runs.forEach((r) => {
      if (!r.run_started_at) return;
      const h = new Date(r.run_started_at).getHours();
      hours[h].total++;
      if (r.conclusion === "success") hours[h].passed++;
      if (r.conclusion === "failure") hours[h].failed++;
    });
    return hours;
  }, [runs]);

  const noHourData = hourData.every((h) => h.total === 0);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl">Runs by hour</CardTitle>
      </CardHeader>
      <CardContent className="w-full">
        {noHourData ? (
          <div className="flex items-center justify-center h-36">
            <div className="text-center">
              <div className="text-sm font-medium text-muted-foreground">No Data</div>
              <div className="text-xs text-muted-foreground">No runs today</div>
            </div>
          </div>
        ) : (
          <ChartContainer
            config={{
              passed: { label: "Passed", color: "hsl(var(--chart-1))" },
              failed: { label: "Failed", color: "hsl(var(--chart-2))" },
            }}
            className="h-36 w-full"
          >
            <BarChart
              data={hourData.filter((h) => h.total > 0)}
              margin={{ left: 0, right: 12, top: 5, bottom: 5 }}
            >
              <XAxis
                dataKey="hour"
                tickFormatter={(hour) => `${hour}:00`}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12 }}
              />
              <Bar dataKey="passed" stackId="runs" fill="var(--color-passed)" radius={[0, 0, 0, 0]} />
              <Bar dataKey="failed" stackId="runs" fill="var(--color-failed)" radius={[2, 2, 0, 0]} />
              <ChartTooltip
                content={<ChartTooltipContent labelFormatter={() => "Runs"} />}
                cursor={false}
              />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}

// ============================================================================
// Sub-Components — Run Log card
// ============================================================================

/** A single run row in the Run Log card. */
function RunLogRow({ run, now }: { run: WorkflowRun; now: number }) {
  const label = getRunLabel(run);
  const isActive = label === "RUN";
  const dur = isActive
    ? formatDuration(elapsedSeconds(run.run_started_at, now))
    : run.run_started_at && run.updated_at
    ? duration(run.run_started_at, run.updated_at)
    : "—";

  return (
    <div className="flex items-center gap-3 px-6 py-3 border-b border-border/50 last:border-0 text-sm hover:bg-muted/30 transition-colors">
      <span className="font-mono text-muted-foreground w-12 flex-shrink-0 tabular-nums">
        {run.run_started_at ? formatRunTime(run.run_started_at) : "--:--"}
      </span>
      <span className={`font-mono font-bold w-11 flex-shrink-0 ${getLabelColor(label)} ${isActive ? "animate-pulse" : ""}`}>
        {label}
      </span>
      <span className="font-mono text-muted-foreground/60 w-14 flex-shrink-0 tabular-nums">
        #{run.run_number}
        {run.run_attempt > 1 && (
          <span className="text-amber-400/80">·{run.run_attempt}</span>
        )}
      </span>
      <span className="flex items-center gap-1.5 w-36 flex-shrink-0 min-w-0 text-foreground/80">
        <GitBranch className="h-3 w-3 flex-shrink-0 text-muted-foreground/50" />
        <span className="truncate">{run.head_branch || "—"}</span>
      </span>
      <span className="hidden lg:block flex-1 min-w-0 truncate text-muted-foreground">
        {commitSubject(run) || "—"}
      </span>
      <span className="hidden sm:block lg:flex-none flex-1 font-mono text-xs text-muted-foreground/60 w-16 flex-shrink-0 truncate">
        {shortenTrigger(run.event || "")}
      </span>
      <span
        className={`font-mono w-20 flex-shrink-0 text-right tabular-nums ${
          isActive ? "text-[#4d9fff] animate-pulse" : "text-muted-foreground/60"
        }`}
      >
        {dur}
      </span>
      {run.html_url ? (
        <Link
          href={run.html_url}
          target="_blank"
          className="text-muted-foreground/40 hover:text-foreground transition-colors flex-shrink-0 p-1 rounded hover:bg-muted"
          aria-label={`Open run #${run.run_number} on GitHub`}
        >
          <ExternalLink className="h-4 w-4" />
        </Link>
      ) : (
        <span className="w-6 flex-shrink-0" />
      )}
    </div>
  );
}

/**
 * Run Log card — every run of this workflow on the selected date, newest
 * first, in the dashboard's card language.
 */
function RunLogCard({
  runs,
  now,
}: {
  runs: WorkflowRun[];
  now: number;
}) {
  const sorted = useMemo(
    () =>
      [...runs].sort(
        (a, b) =>
          new Date(b.run_started_at).getTime() - new Date(a.run_started_at).getTime()
      ),
    [runs]
  );

  return (
    <Card className="w-full overflow-hidden lg:col-span-2 flex flex-col">
      <CardHeader>
        <CardTitle className="text-xl">Run Log</CardTitle>
      </CardHeader>
      <CardContent className="p-0 flex-1">
        {sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1 py-16">
            <span className="text-sm font-medium text-muted-foreground">No runs on this date</span>
            <span className="text-xs text-muted-foreground/60">
              Pick another date or trigger the workflow on GitHub.
            </span>
          </div>
        ) : (
          <div className="max-h-[480px] overflow-y-auto">
            {sorted.map((run) => (
              <RunLogRow key={run.id} run={run} now={now} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ============================================================================
// Sub-Components — Branch Breakdown card
// ============================================================================

/**
 * Branch Breakdown card — per-branch pass/fail with the same gradient
 * success-rate bar the grid cards use for their daily rate.
 */
function BranchBreakdownCard({ runs }: { runs: WorkflowRun[] }) {
  const branches = useMemo(() => {
    const map = new Map<
      string,
      { name: string; total: number; passed: number; failed: number }
    >();
    runs.forEach((r) => {
      const b = r.head_branch || "unknown";
      const entry = map.get(b) ?? { name: b, total: 0, passed: 0, failed: 0 };
      entry.total++;
      if (r.conclusion === "success") entry.passed++;
      if (r.conclusion === "failure") entry.failed++;
      map.set(b, entry);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [runs]);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl">Branches</CardTitle>
      </CardHeader>
      <CardContent>
        {branches.length === 0 ? (
          <div className="flex items-center justify-center h-36">
            <div className="text-center">
              <div className="text-sm font-medium text-muted-foreground">No Data</div>
              <div className="text-xs text-muted-foreground">No runs today</div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {branches.map((b) => {
              const completed = b.passed + b.failed;
              const rate = completed > 0 ? Math.round((b.passed / completed) * 100) : 0;
              const barStyle =
                rate >= 90
                  ? { background: "linear-gradient(90deg, #00e5a0, #00ff99)" }
                  : rate >= 60
                  ? { background: "linear-gradient(90deg, #f59e0b, #fcd34d)" }
                  : { background: "linear-gradient(90deg, #ef4444, #f87171)" };
              return (
                <div key={b.name} className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <GitBranch className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground/50" />
                      <span className="truncate">{b.name}</span>
                    </span>
                    <span className="flex items-center gap-2 flex-shrink-0 font-mono text-xs tabular-nums">
                      <span className="text-[#00e5a0]">{b.passed}✓</span>
                      {b.failed > 0 && <span className="text-red-500">{b.failed}✗</span>}
                      <span className="text-muted-foreground">{b.total} runs</span>
                    </span>
                  </div>
                  <div className="h-[3px] overflow-hidden rounded-[2px] bg-[rgba(255,255,255,0.05)]">
                    <div
                      className="h-full rounded-[2px] transition-all duration-300"
                      style={{
                        width: `${completed > 0 ? rate : 0}%`,
                        ...(completed > 0 ? barStyle : {}),
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * WorkflowDetailPage — a focused dashboard for a single GitHub Actions
 * workflow, built from the same card system as the repository dashboard:
 *
 *  1. Header — back, name, live "running" pill, date controls
 *  2. Running Spotlight — only when a run is in progress (live elapsed timers)
 *  3. Metric cards — Pass/Fail donut, Today (success bar + jobs/runs +
 *     trend band), Health (streak + runtime/run totals), Runs by hour
 *  4. Run Log card + Branch Breakdown card
 */
export default function WorkflowDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;
  const workflowId = parseInt(params.workflowId as string, 10);

  const { data: session, isPending } = useSession();
  const { selectedDate, setSelectedDate } = useDateState();

  useEffect(() => {
    if (!isPending && !session) router.push("/login");
  }, [session, isPending, router]);

  // ============================================================================
  // Data Fetching
  // ============================================================================

  const { data: workflows = [], isLoading: isLoadingWorkflows } =
    useRepositoryWorkflows(slug);

  const { data: allRuns = [], isLoading: isLoadingRuns } =
    useWorkflowRuns(slug, selectedDate);

  const { data: yesterdayAllRuns = [], isLoading: isLoadingYesterday } =
    useYesterdayWorkflowRuns(slug, selectedDate);

  const { data: jobCounts, isLoading: isLoadingJobs } = useWorkflowJobCounts(
    slug,
    selectedDate
  );

  // ============================================================================
  // Computed Values
  // ============================================================================

  /** The workflow definition for this page */
  const workflow = useMemo(
    () => workflows.find((w) => w.id === workflowId) ?? null,
    [workflows, workflowId]
  );

  /** Only the runs that belong to this workflow */
  const runs = useMemo(
    () => allRuns.filter((r) => r.workflow_id === workflowId),
    [allRuns, workflowId]
  );

  const yesterdayRuns = useMemo(
    () => yesterdayAllRuns.filter((r) => r.workflow_id === workflowId),
    [yesterdayAllRuns, workflowId]
  );

  /** Active (in-progress / queued) runs, oldest first */
  const activeRuns = useMemo(
    () =>
      runs
        .filter((r) => r.status === "in_progress" || r.status === "queued")
        .sort(
          (a, b) =>
            new Date(a.run_started_at).getTime() - new Date(b.run_started_at).getTime()
        ),
    [runs]
  );

  const now = useNowTick(activeRuns.length > 0);

  /** Running spotlight items — one per active run of this workflow */
  const runningItems: RunningSpotlightItem[] = useMemo(
    () =>
      activeRuns.map((run) => ({
        id: run.id,
        name: `Run #${run.run_number}`,
        meta: `${run.head_branch || "—"} · ${shortenTrigger(run.event || "")}`,
        startedAt: run.run_started_at,
        todayRuns: runs,
        href: run.html_url,
        external: true,
      })),
    [activeRuns, runs]
  );

  /** Day stats for the metric cards */
  const stats = useMemo(() => {
    const completed = runs.filter((r) => r.status === "completed");
    const passed = runs.filter((r) => r.conclusion === "success").length;
    const failed = runs.filter((r) => r.conclusion === "failure").length;
    const inProgress = activeRuns.length;
    const successRate =
      completed.length > 0 ? Math.round((passed / completed.length) * 100) : 0;
    const totalMs = completed.reduce((sum, r) => {
      if (r.run_started_at && r.updated_at) {
        return (
          sum +
          Math.abs(new Date(r.updated_at).getTime() - new Date(r.run_started_at).getTime())
        );
      }
      return sum;
    }, 0);
    const totalRuntimeSec = Math.floor(totalMs / 1000);
    const avgRuntimeSec =
      completed.length > 0 ? Math.floor(totalMs / completed.length / 1000) : 0;
    return {
      passed,
      failed,
      inProgress,
      completed: completed.length,
      successRate,
      totalRuntimeSec,
      avgRuntimeSec,
    };
  }, [runs, activeRuns]);

  /** Trend vs yesterday — drives the header pill and the Health card */
  const trend = useMemo(
    () => classifyTrend(runs, yesterdayRuns),
    [runs, yesterdayRuns]
  );

  /** Consecutive pass streak across the workflow's full run history */
  const { data: streakData } = useWorkflowPassStreak(slug, workflowId);
  const streak = streakData?.streak ?? 0;
  const streakCapped = streakData?.capped ?? false;

  const handleDateChange = useCallback(
    (date: Date | undefined) => {
      if (!date) return;
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      setSelectedDate(`${y}-${m}-${d}`);
    },
    [setSelectedDate]
  );

  const todayStr = new Date().toISOString().slice(0, 10);

  // ============================================================================
  // Render Logic — Early Returns
  // ============================================================================

  if (
    isPending ||
    isLoadingWorkflows ||
    isLoadingRuns ||
    isLoadingJobs ||
    isLoadingYesterday
  ) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
          <p className="text-muted-foreground text-sm font-mono">Loading...</p>
        </div>
      </div>
    );
  }

  if (!session) return null;

  // ============================================================================
  // Main Render
  // ============================================================================

  return (
    <div className="min-h-screen bg-background">
      <div className="w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
        <GitHubStatusBanner className="mb-2" />

        {/* ── Header ── */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              asChild
              className="flex-shrink-0 h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <Link href={`/dashboard/${slug}`}>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>

            {/* Workflow identity */}
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold truncate">
                {workflow?.name ?? `Workflow #${workflowId}`}
              </h1>
            </div>

            {/* Live running pill — only when a run is in progress */}
            {runningItems.length > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#4d9fff]/30 bg-[#4d9fff]/10 text-[10px] font-mono uppercase tracking-widest flex-shrink-0 text-[#4d9fff] animate-in fade-in-0">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[#4d9fff]/60 animate-ping" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#4d9fff]" />
                </span>
                {runningItems.length} running
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedDate(todayStr)}
              className={selectedDate === todayStr ? "bg-primary text-primary-foreground" : ""}
            >
              Today
            </Button>
            <div className="hidden sm:block">
              <DatePicker date={new Date(selectedDate)} onDateChange={handleDateChange} />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.location.reload()}
              aria-label="Refresh"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* ── Running Spotlight (conditional) ── */}
        {runningItems.length > 0 && <RunningSpotlight items={runningItems} now={now} />}

        {/* ── Metric cards — same grid as the repo dashboard ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="w-full">
            <CardHeader>
              <CardTitle className="text-xl">Pass/Fail Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex-1 flex items-center justify-center">
                <PassFailPieChart
                  passed={stats.passed}
                  failed={stats.failed}
                  completed={stats.completed}
                />
              </div>
            </CardContent>
          </Card>

          <TodayCard
            trend={trend}
            jobCount={jobCounts?.jobsByWorkflow[workflowId] ?? 0}
            passedRuns={stats.passed}
            failedRuns={stats.failed}
            inProgressRuns={stats.inProgress}
            successRate={stats.successRate}
          />

          <HealthCard
            streak={streak}
            streakCapped={streakCapped}
            avgRuntimeSec={stats.avgRuntimeSec}
            totalRuntimeSec={stats.totalRuntimeSec}
            totalRuns={runs.length}
          />

          <RunsByHourCard runs={runs} />
        </div>

        {/* ── Run Log + Branch Breakdown ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <RunLogCard runs={runs} now={now} />
          <BranchBreakdownCard runs={runs} />
        </div>
      </div>
    </div>
  );
}
