"use client";

// External library imports
import React, { useCallback, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";

// Internal component imports
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/DatePicker";
import GitHubStatusBanner from "@/components/GitHubStatusBanner";
import WorkflowMetricCard from "@/components/WorkflowMetricCard";
import WorkflowMetrics from "@/components/dashboard/workflow-metrics";
import { useNowTick, shortenTrigger } from "@/components/dashboard/run-ui";

// Hook imports
import { useSession } from "@/lib/auth-client";
import {
  useDateState,
  useRepositoryWorkflows,
  useWorkflowRuns,
  useWorkflowOverview,
  useYesterdayWorkflowRuns,
  useWorkflowJobCounts,
  type WorkflowRun,
} from "@/lib/hooks/use-repository-dashboard";

// ============================================================================
// Type Definitions
// ============================================================================

type RepoHealth = "healthy" | "degraded" | "failing" | "idle";

// ============================================================================
// Helper Functions
// ============================================================================

/** Per-workflow daily metrics derived from the selected date's runs. */
function computeWorkflowMetrics(runs: WorkflowRun[]) {
  const passedRuns = runs.filter((r) => r.conclusion === "success").length;
  const failedRuns = runs.filter((r) => r.conclusion === "failure").length;
  const inProgressRuns = runs.filter(
    (r) => r.status === "in_progress" || r.status === "queued"
  ).length;
  const completedRuns = runs.filter((r) => r.status === "completed").length;
  const successRate =
    completedRuns > 0 ? Math.round((passedRuns / completedRuns) * 100) : 0;

  return { passedRuns, failedRuns, inProgressRuns, successRate };
}

/** Overall repo health from aggregate pass rate across the day's completed runs. */
function getRepoHealthConfig(health: RepoHealth): {
  dotClass: string;
  label: string;
  pillClass: string;
} {
  switch (health) {
    case "healthy":
      return {
        dotClass: "bg-[#00e5a0] animate-pulse",
        label: "HEALTHY",
        pillClass: "border-[#00e5a0]/20 bg-[#00e5a0]/5 text-[#00e5a0]/80",
      };
    case "degraded":
      return {
        dotClass: "bg-amber-500",
        label: "DEGRADED",
        pillClass: "border-amber-500/20 bg-amber-500/5 text-amber-400/80",
      };
    case "failing":
      return {
        dotClass: "bg-red-500 animate-pulse",
        label: "FAILING",
        pillClass: "border-red-500/20 bg-red-500/5 text-red-400/80",
      };
    case "idle":
      return {
        dotClass: "bg-white/30",
        label: "IDLE",
        pillClass: "border-white/10 bg-white/5 text-white/40",
      };
  }
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * DashboardPage — the per-repository workflows dashboard.
 *
 * Mirrors the repository dashboard exactly: every workflow is rendered as a card
 * identical to the repo cards (avatar, name, daily success-rate bar, meta footer).
 * The only difference is the primary metric — a workflow card shows its job count
 * where a repo card shows its workflow count.
 */
export default function DashboardPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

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

  const { data: workflowRuns = [], isLoading: isLoadingRuns } =
    useWorkflowRuns(slug, selectedDate);

  const { data: jobCounts, isLoading: isLoadingJobs } = useWorkflowJobCounts(
    slug,
    selectedDate
  );

  const { data: overviewData, isLoading: isLoadingOverview } =
    useWorkflowOverview(slug, selectedDate);

  const { data: yesterdayRuns = [], isLoading: isLoadingYesterday } =
    useYesterdayWorkflowRuns(slug, selectedDate);

  /** True until every query the workflow components depend on has settled */
  const isLoadingData =
    isLoadingWorkflows ||
    isLoadingRuns ||
    isLoadingJobs ||
    isLoadingOverview ||
    isLoadingYesterday;

  // ============================================================================
  // Computed Values
  // ============================================================================

  /** workflowId → run[] map for the selected date */
  const groupedRuns = useMemo(() => {
    const map = new Map<number, WorkflowRun[]>();
    workflowRuns.forEach((r) => {
      const list = map.get(r.workflow_id) ?? [];
      list.push(r);
      map.set(r.workflow_id, list);
    });
    return map;
  }, [workflowRuns]);

  /** Card view-model per workflow, sorted alphabetically by name. */
  const cards = useMemo(() => {
    return workflows
      .map((wf) => {
        const wfRuns = groupedRuns.get(wf.id) ?? [];
        const { passedRuns, failedRuns, inProgressRuns, successRate } =
          computeWorkflowMetrics(wfRuns);
        return {
          id: wf.id,
          name: wf.name,
          path: wf.path,
          metrics: {
            jobCount: jobCounts?.jobsByWorkflow[wf.id] ?? 0,
            passedRuns,
            failedRuns,
            inProgressRuns,
            successRate,
          },
        };
      })
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
      );
  }, [workflows, groupedRuns, jobCounts]);

  /** Aggregate repo health from the day's completed runs */
  const repoHealth: RepoHealth = useMemo(() => {
    const completed = workflowRuns.filter((r) => r.status === "completed");
    if (completed.length === 0) return "idle";
    const passed = completed.filter((r) => r.conclusion === "success").length;
    const rate = passed / completed.length;
    if (rate >= 0.7) return "healthy";
    if (rate >= 0.4) return "degraded";
    return "failing";
  }, [workflowRuns]);

  const runningCount = useMemo(
    () =>
      workflowRuns.filter(
        (r) => r.status === "in_progress" || r.status === "queued"
      ).length,
    [workflowRuns]
  );

  /** workflowId → active (in-progress/queued) run, if any */
  const activeRunMap = useMemo(() => {
    const map = new Map<number, WorkflowRun>();
    workflowRuns.forEach((r) => {
      if (
        (r.status === "in_progress" || r.status === "queued") &&
        !map.has(r.workflow_id)
      ) {
        map.set(r.workflow_id, r);
      }
    });
    return map;
  }, [workflowRuns]);

  /** Cards split into running (active run in flight) vs idle, running first */
  const runningCards = useMemo(
    () => cards.filter((c) => activeRunMap.has(c.id)),
    [cards, activeRunMap]
  );
  const idleCards = useMemo(
    () => cards.filter((c) => !activeRunMap.has(c.id)),
    [cards, activeRunMap]
  );

  /** Shared ticking clock — drives the live elapsed timers on running cards */
  const now = useNowTick(runningCount > 0);

  /** Latest run outcome for a workflow within a given run set */
  const getLastRunResult = useCallback(
    (workflowId: number, runs: WorkflowRun[]): "success" | "failure" | null => {
      const wfRuns = runs.filter((r) => r.workflow_id === workflowId);
      if (wfRuns.length === 0) return null;
      const sorted = [...wfRuns].sort(
        (a, b) =>
          new Date(b.run_started_at).getTime() - new Date(a.run_started_at).getTime()
      );
      return sorted[0].conclusion === "success" ? "success" : "failure";
    },
    []
  );

  /** Classify a workflow's health for the selected date (vs yesterday) */
  const classifyWorkflowHealth = useCallback(
    (
      workflowId: number
    ): "consistent" | "improved" | "regressed" | "still_failing" | "no_runs_today" => {
      const currentlyRunning = activeRunMap.has(workflowId);
      const todayRuns = groupedRuns.get(workflowId) ?? [];

      if (currentlyRunning) return todayRuns.length === 0 ? "no_runs_today" : "consistent";
      if (todayRuns.length === 0) return "no_runs_today";

      const allSuccessfulToday = todayRuns.every((r) => r.conclusion === "success");
      const allFailedToday = todayRuns.every((r) => r.conclusion === "failure");
      const yesterdayLastResult = getLastRunResult(workflowId, yesterdayRuns);

      if (allSuccessfulToday) {
        return yesterdayLastResult === "failure" ? "improved" : "consistent";
      }
      if (allFailedToday) {
        return yesterdayLastResult === "success" ? "regressed" : "still_failing";
      }

      const todayLastResult = getLastRunResult(workflowId, todayRuns);
      const s = todayRuns.filter((r) => r.conclusion === "success").length;
      const f = todayRuns.filter((r) => r.conclusion === "failure").length;
      if (yesterdayLastResult === null) return s > f ? "improved" : "regressed";
      if (yesterdayLastResult === "failure" && todayLastResult === "success") return "improved";
      if (yesterdayLastResult === "success" && todayLastResult === "failure") return "regressed";
      if (yesterdayLastResult === "success") return s > f ? "consistent" : "regressed";
      return s > f ? "improved" : "still_failing";
    },
    [activeRunMap, groupedRuns, yesterdayRuns, getLastRunResult]
  );

  /** Aggregate workflow-health counts for the Workflow Health card */
  const healthCounts = useMemo(() => {
    let consistent = 0,
      improved = 0,
      regressed = 0,
      stillFailing = 0;
    workflows.forEach((w) => {
      switch (classifyWorkflowHealth(w.id)) {
        case "consistent": consistent++; break;
        case "improved": improved++; break;
        case "regressed": regressed++; break;
        case "still_failing": stillFailing++; break;
      }
    });
    return { consistent, improved, regressed, stillFailing };
  }, [workflows, classifyWorkflowHealth]);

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
  const healthConfig = getRepoHealthConfig(repoHealth);

  // ============================================================================
  // Render Logic — Early Returns
  // ============================================================================

  if (isPending) {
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
              <Link href="/dashboard">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>

            <h1 className="text-xl sm:text-2xl font-bold truncate">Workflows</h1>

            {/* Repo health pill */}
            {!isLoadingData && (
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono uppercase tracking-widest flex-shrink-0 ${healthConfig.pillClass}`}
              >
                <div className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${healthConfig.dotClass}`} />
                {healthConfig.label}
              </div>
            )}

            {/* Live running pill — only when something is in progress */}
            {runningCount > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#4d9fff]/30 bg-[#4d9fff]/10 text-[10px] font-mono uppercase tracking-widest flex-shrink-0 text-[#4d9fff] animate-in fade-in-0">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[#4d9fff]/60 animate-ping" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#4d9fff]" />
                </span>
                {runningCount} running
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

        {/* ── Daily metrics — four cards above the grid ── */}
        {!isLoadingData && cards.length > 0 && (
          <WorkflowMetrics
            passedRuns={overviewData?.passedRuns ?? 0}
            failedRuns={overviewData?.failedRuns ?? 0}
            completedRuns={overviewData?.completedRuns ?? 0}
            totalRuntime={overviewData?.totalRuntime ?? 0}
            didntRunCount={overviewData?.didntRunCount ?? 0}
            activeWorkflows={overviewData?.totalWorkflows ?? workflows.length}
            consistentCount={healthCounts.consistent}
            improvedCount={healthCounts.improved}
            regressedCount={healthCounts.regressed}
            stillFailingCount={healthCounts.stillFailing}
            runsByHour={overviewData?.runsByHour}
          />
        )}

        {/* ── Workflow Grid — same responsive layout as the repo dashboard ── */}
        {isLoadingData ? (
          <div className="flex items-center justify-center min-h-[50vh]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
              <p className="text-muted-foreground">Loading workflows...</p>
            </div>
          </div>
        ) : cards.length === 0 ? (
          <div className="flex items-center justify-center min-h-[50vh]">
            <div className="rounded-lg border border-border bg-card flex flex-col items-center justify-center gap-3 py-16 px-8 w-full max-w-md">
              <span className="text-sm font-semibold text-foreground">
                No workflows found
              </span>
              <p className="text-sm text-muted-foreground text-center max-w-[220px]">
                This repository has no active GitHub Actions workflows.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Running group — the loudest element on the page while active */}
            {runningCards.length > 0 && (
              <div className="rounded-lg border border-[#4d9fff]/25 bg-[#4d9fff]/[0.02] overflow-hidden animate-in fade-in-0 slide-in-from-top-1 duration-300">
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#4d9fff]/15 bg-[#4d9fff]/[0.04]">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full rounded-full bg-[#4d9fff]/60 animate-ping" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-[#4d9fff]" />
                    </span>
                    <span className="text-xs font-mono uppercase tracking-widest text-[#4d9fff]">
                      Running now
                    </span>
                  </div>
                  <span className="text-xs font-mono text-[#4d9fff]/60 tabular-nums">
                    {runningCards.length} active
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
                  {runningCards.map((card) => {
                    const activeRun = activeRunMap.get(card.id)!;
                    return (
                      <Link
                        key={card.id}
                        href={`/dashboard/${slug}/workflow/${card.id}`}
                        className="block h-full cursor-pointer"
                      >
                        <WorkflowMetricCard
                          workflowName={card.name}
                          workflowPath={card.path}
                          metrics={card.metrics}
                          running={{
                            startedAt: activeRun.run_started_at,
                            meta: `${activeRun.head_branch || "—"} · ${shortenTrigger(activeRun.event || "")} · run #${activeRun.run_number}`,
                            now,
                          }}
                        />
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Idle group — everything without a run in flight */}
            {idleCards.length > 0 && (
              <div className="space-y-3">
                {runningCards.length > 0 && (
                  <span className="block text-xs font-mono uppercase tracking-widest text-muted-foreground/50">
                    Not running
                  </span>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {idleCards.map((card) => (
                    <Link
                      key={card.id}
                      href={`/dashboard/${slug}/workflow/${card.id}`}
                      className="block h-full cursor-pointer"
                    >
                      <WorkflowMetricCard
                        workflowName={card.name}
                        workflowPath={card.path}
                        metrics={card.metrics}
                      />
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
