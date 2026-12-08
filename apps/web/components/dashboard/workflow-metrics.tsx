"use client";

// External library imports
import {
  CheckCircle,
  Clock,
  XCircle,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Workflow,
} from "lucide-react";
import { Bar, BarChart, PieChart, Pie, Cell, XAxis } from "recharts";

// Internal component imports
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

// ============================================================================
// Type Definitions
// ============================================================================

interface WorkflowMetricsProps {
  passedRuns: number;
  failedRuns: number;
  completedRuns: number;
  totalRuntime: number;
  didntRunCount: number;
  activeWorkflows: number;
  consistentCount: number;
  improvedCount: number;
  regressedCount: number;
  stillFailingCount: number;
  runsByHour?: Array<{ hour: number; passed: number; failed: number; total: number }>;
}

// ============================================================================
// Helper Functions
// ============================================================================

/** Format duration from seconds to human-readable format (e.g. "17m 18s"). */
function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${secs}s`;
  return `${secs}s`;
}

// ============================================================================
// Sub-Components
// ============================================================================

/**
 * Pass/Fail donut. The success rate uses the same denominator as every other
 * metric in the app — passed / completed — so completed runs that are neither
 * success nor failure (cancelled, skipped, timed-out, …) are counted and shown
 * as an "Other" slice rather than silently inflating the percentage.
 *
 * Exported so the per-workflow detail page can render the identical donut.
 */
export function PassFailPieChart({
  passed,
  failed,
  completed,
}: {
  passed: number;
  failed: number;
  completed: number;
}) {
  // Completed runs that resolved to something other than success/failure.
  const other = Math.max(0, completed - passed - failed);
  const total = completed;

  // "No Data" state when nothing completed on the date
  if (total === 0) {
    return (
      <div className="flex items-center gap-6">
        <div className="relative">
          <div className="h-32 w-32 bg-muted/20 rounded-full flex items-center justify-center border-2 border-dashed border-muted">
            <div className="text-center">
              <div className="text-sm font-medium text-muted-foreground">No Data</div>
              <div className="text-xs text-muted-foreground">No runs today</div>
            </div>
          </div>
        </div>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 bg-muted rounded-full" />
            <span className="text-sm text-muted-foreground">No runs today</span>
          </div>
        </div>
      </div>
    );
  }

  // Canonical success rate — passed / completed — matching the workflow cards.
  const successRate = Math.round((passed / total) * 100);

  const chartData = [
    { name: "Passed", value: passed, fill: "hsl(var(--chart-1))" },
    { name: "Failed", value: failed, fill: "hsl(var(--chart-2))" },
    ...(other > 0
      ? [{ name: "Other", value: other, fill: "hsl(var(--muted-foreground))" }]
      : []),
  ];

  const chartConfig = {
    Passed: { label: "Passed", color: "hsl(var(--chart-1))" },
    Failed: { label: "Failed", color: "hsl(var(--chart-2))" },
    Other: { label: "Other", color: "hsl(var(--muted-foreground))" },
  };

  return (
    <div className="flex items-center gap-6">
      <div className="relative">
        <ChartContainer config={chartConfig} className="h-32 w-32">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={40}
              outerRadius={60}
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg font-semibold">{successRate}%</span>
        </div>
      </div>
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 bg-green-500 rounded-full" />
          <span className="text-sm">Pass: {passed}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 bg-red-500 rounded-full" />
          <span className="text-sm">Fail: {failed}</span>
        </div>
        {other > 0 && (
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 bg-muted-foreground rounded-full" />
            <span className="text-sm">Other: {other}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * WorkflowMetrics — the four daily-metric cards above the workflow grid:
 * Pass/Fail Rate (donut), Overview, Workflow Health, and Runs by hour.
 */
export default function WorkflowMetrics({
  passedRuns,
  failedRuns,
  completedRuns,
  totalRuntime,
  didntRunCount,
  activeWorkflows,
  consistentCount,
  improvedCount,
  regressedCount,
  stillFailingCount,
  runsByHour,
}: WorkflowMetricsProps) {
  const noHourData =
    !runsByHour || runsByHour.length === 0 || runsByHour.every((h) => h.total === 0);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {/* Card 1: Pass/Fail Rate */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl">Pass/Fail Rate</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex-1 flex items-center justify-center">
            <PassFailPieChart
              passed={passedRuns}
              failed={failedRuns}
              completed={completedRuns}
            />
          </div>
        </CardContent>
      </Card>

      {/* Card 2: Overview */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl">Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Workflow className="h-4 w-4 text-blue-500" />
                <span className="text-sm">Workflows</span>
              </div>
              <span className="text-sm font-medium">{activeWorkflows}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Completed</span>
              </div>
              <span className="text-sm font-medium">{completedRuns}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <XCircle className="h-4 w-4 text-red-500" />
                <span className="text-sm">Didn&apos;t run</span>
              </div>
              <span className="text-sm font-medium">{didntRunCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-purple-500" />
                <span className="text-sm">Total Runtime</span>
              </div>
              <span className="text-sm font-medium">{formatDuration(totalRuntime)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Card 3: Workflow Health */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl">Workflow Health</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Consistent</span>
              </div>
              <span className="text-sm font-medium">{consistentCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <TrendingUp className="h-4 w-4 text-blue-500" />
                <span className="text-sm">Improved</span>
              </div>
              <span className="text-sm font-medium">{improvedCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <TrendingDown className="h-4 w-4 text-orange-500" />
                <span className="text-sm">Regressed</span>
              </div>
              <span className="text-sm font-medium">{regressedCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-4 w-4 text-red-500" />
                <span className="text-sm">Still failing</span>
              </div>
              <span className="text-sm font-medium">{stillFailingCount}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Card 4: Runs by hour */}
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
                data={runsByHour!.filter((h) => h.total > 0)}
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
    </div>
  );
}
