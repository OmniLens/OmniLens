// External library imports
import { Cog } from "lucide-react";

// Internal component imports
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import CompactMetricsOverview from "@/components/CompactMetricsOverview";

// Utility imports
import { formatDuration } from "@/lib/utils";
import { elapsedSeconds } from "@/components/dashboard/run-ui";

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Props for the WorkflowMetricCard component
 */
export interface WorkflowMetricCardProps {
  workflowName: string;
  /** Workflow file path (e.g. .github/workflows/ci.yml) shown as a subtle subtitle */
  workflowPath?: string;
  /** Per-workflow daily metrics — mirrors the repo card, but counts jobs not workflows */
  metrics: {
    jobCount: number;
    passedRuns: number;
    failedRuns: number;
    inProgressRuns: number;
    successRate: number;
  };
  /**
   * Present when this workflow has a run in progress — switches the card into
   * its live treatment: accent border, pulsing LIVE badge with an elapsed
   * timer, meta line for the active run, and a shimmer strip.
   */
  running?: {
    /** ISO timestamp the active run started — drives the elapsed timer */
    startedAt: string;
    /** Compact mono meta line, e.g. "main · push · run #123" */
    meta: string;
    /** Shared ticking clock (Date.now()) from useNowTick */
    now: number;
  };
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * WorkflowMetricCard component
 * Renders a single GitHub Actions workflow with the exact visual language of the
 * repository cards: avatar + name header, daily success-rate bar, and a footer of
 * meta chips — but the primary metric is the workflow's job count rather than a
 * workflow count. When a run is active, the card lights up with a live accent
 * treatment so running workflows are unmissable in the grid.
 */
export default function WorkflowMetricCard({
  workflowName,
  workflowPath,
  metrics,
  running,
}: WorkflowMetricCardProps) {
  const fileName = workflowPath
    ? workflowPath.replace(/^\.github\/workflows\//, "")
    : workflowName;

  const cardClass = running
    ? "border-[#4d9fff]/35 bg-[#4d9fff]/[0.03] hover:border-[#4d9fff]/50"
    : "bg-card hover:shadow-md";

  return (
    <div className="block h-full transition-all duration-200 hover:scale-[1.02]">
      <Card
        className={`relative h-full flex flex-col overflow-hidden transition-all duration-200 ${cardClass}`}
      >
        {/* Animated progress shimmer — signals "actively working" */}
        {running && (
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[#4d9fff]/15 overflow-hidden">
            <span className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#4d9fff] to-transparent animate-shimmer" />
          </span>
        )}

        {/* Header — workflow name (prominent) + file name subtitle */}
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="drc-head min-w-0">
              <span className="drc-name block truncate text-base font-semibold text-foreground">
                {workflowName}
              </span>
              <span className="block truncate font-mono text-xs text-muted-foreground/70">
                {running ? running.meta : fileName}
              </span>
            </div>

            {/* LIVE badge + elapsed timer for the active run */}
            {running && (
              <div className="flex items-center gap-1.5 flex-shrink-0 pt-0.5">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[#4d9fff]/60 animate-ping" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#4d9fff]" />
                </span>
                <span className="text-xs font-mono tabular-nums text-[#4d9fff]">
                  {formatDuration(elapsedSeconds(running.startedAt, running.now))}
                </span>
              </div>
            )}
          </div>
        </CardHeader>

        {/* Content — always show the metrics overview (zeros when idle), exactly
            like a repo card that has workflows but no runs on the date */}
        <CardContent className="flex-1 flex flex-col">
          <CompactMetricsOverview
            totalWorkflows={metrics.jobCount}
            passedRuns={metrics.passedRuns}
            failedRuns={metrics.failedRuns}
            inProgressRuns={metrics.inProgressRuns}
            successRate={metrics.successRate}
            primaryLabel="jobs"
            primaryIcon={<Cog className="h-4 w-4 flex-shrink-0" />}
          />
        </CardContent>
      </Card>
    </div>
  );
}
