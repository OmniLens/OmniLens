// External library imports
import type { ReactNode } from "react";
import { Loader, Play, Workflow } from "lucide-react";

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Props for the CompactMetricsOverview component
 */
interface CompactMetricsProps {
  /** The headline count (workflows for repos, jobs for a single workflow) */
  totalWorkflows: number;
  passedRuns: number;
  failedRuns: number;
  inProgressRuns: number;
  successRate: number;
  /** Label for the primary metric — defaults to "workflows" (repo cards) */
  primaryLabel?: string;
  /** Icon for the primary metric — defaults to the Workflow glyph */
  primaryIcon?: ReactNode;
  /** When true, render at a larger scale (used where the overview fills a whole card) */
  large?: boolean;
}

// ============================================================================
// Helper - Progress bar class and percentage color from success rate
// ============================================================================

function getRateStyles(successRate: number): {
  barClass: string;
  barStyle: React.CSSProperties;
  percentClass: string;
  percentStyle: React.CSSProperties;
} {
  if (successRate === 0) {
    return {
      barClass: 'zero',
      barStyle: {},
      percentClass: 'zero',
      percentStyle: { color: 'hsl(var(--muted-foreground))', fontWeight: 600 },
    };
  }
  if (successRate >= 90) {
    return {
      barClass: 'full',
      barStyle: { background: 'linear-gradient(90deg, #00e5a0, #00ff99)' },
      percentClass: 'high',
      percentStyle: { color: '#00e5a0', fontWeight: 600 },
    };
  }
  if (successRate >= 60) {
    return {
      barClass: 'med',
      barStyle: { background: 'linear-gradient(90deg, #f59e0b, #fcd34d)' },
      percentClass: '',
      percentStyle: { color: '#f59e0b', fontWeight: 600 },
    };
  }
  return {
    barClass: 'low',
    barStyle: { background: 'linear-gradient(90deg, #ef4444, #f87171)' },
    percentClass: '',
    percentStyle: { color: '#ef4444', fontWeight: 600 },
  };
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * CompactMetricsOverview component
 * Displays a compact overview of repository workflow metrics in mockup style
 * Shows success rate progress bar with coloured percentage and workflow/runs footer
 */
export default function CompactMetricsOverview({
  totalWorkflows,
  passedRuns,
  failedRuns,
  inProgressRuns,
  successRate,
  primaryLabel = "workflows",
  primaryIcon,
  large = false,
}: CompactMetricsProps) {
  const totalRuns = passedRuns + failedRuns + inProgressRuns;
  const { barStyle, percentClass, percentStyle } = getRateStyles(successRate);
  const textClass = large ? "text-base" : "text-sm";
  const iconClass = large ? "h-5 w-5 flex-shrink-0" : "h-4 w-4 flex-shrink-0";

  return (
    <div className={large ? "space-y-4" : "space-y-3"}>
      {/* Daily Success Rate - Mockup style row + progress bar */}
      <div className="space-y-2">
        <div className={`drc-rate-row flex items-center justify-between ${textClass} text-muted-foreground`}>
          <span>Daily Success Rate</span>
          <span
            className={`drc-rate-val ${percentClass}`}
            style={percentStyle}
          >
            {successRate}%
          </span>
        </div>
        <div className={`drc-bar-wrap ${large ? "h-[5px]" : "h-[3px]"} overflow-hidden rounded-[2px] bg-[rgba(255,255,255,0.05)]`}>
          <div
            className="drc-bar h-full rounded-[2px] transition-all duration-300"
            style={{ width: `${successRate}%`, ...barStyle }}
          />
        </div>
      </div>

      {/* Footer - X workflows + X runs + optional running badge */}
      <div className={`drc-footer flex items-center ${large ? "gap-3" : "gap-2"} ${textClass} text-muted-foreground`}>
        <span className="drc-meta-item flex items-center gap-1.5">
          {primaryIcon ?? <Workflow className={iconClass} />}
          {totalWorkflows} {primaryLabel}
        </span>
        <span className="drc-meta-item flex items-center gap-1.5">
          <Play className={iconClass} />
          {totalRuns} runs
        </span>
        {inProgressRuns > 0 && (
          <span className="drc-meta-item flex items-center gap-1.5 text-blue-400">
            <Loader className={`${iconClass} animate-spin`} />
            {inProgressRuns} running
          </span>
        )}
      </div>
    </div>
  );
}
