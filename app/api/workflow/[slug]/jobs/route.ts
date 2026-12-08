// External library imports
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

// Internal utility imports
import { getUserRepo } from '@/lib/db-storage';
import { getWorkflowRunsForDate, type WorkflowRun } from '@/lib/github';
import { withAuth } from '@/lib/auth-middleware';
import { makeGitHubRequest } from '@/lib/github-auth';
import { WorkflowJobsResponse } from '@/lib/api-schemas';

// ============================================================================
// Validation Schemas
// ============================================================================

/** Repository slug parameter */
const slugSchema = z.string().min(1, 'Repository slug is required');

/** Date parameter (YYYY-MM-DD) */
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

// ============================================================================
// Constants
// ============================================================================

/** How many job requests to fire concurrently to stay friendly to GitHub's rate limits */
const JOB_FETCH_CONCURRENCY = 8;

// ============================================================================
// Helpers
// ============================================================================

/**
 * Run an async mapper over `items` with a bounded concurrency so we don't open
 * one fetch per run all at once (a busy day can have dozens of runs).
 */
async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await mapper(items[index]);
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}

// ============================================================================
// API Route Handler
// ============================================================================

/**
 * GET /api/workflow/[slug]/jobs?date=YYYY-MM-DD
 *
 * Returns the total number of GitHub Actions jobs per workflow for the given
 * date, summed across every run of that workflow. Powers the "N jobs" metric
 * on the per-repository workflows dashboard.
 *
 * @openapi
 * /api/workflow/{slug}/jobs:
 *   get:
 *     summary: Get per-workflow job counts for a date
 *     description: Returns the total number of GitHub Actions jobs per workflow for the given date, summed across every run of that workflow
 *     tags:
 *       - Workflows
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - name: slug
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *         description: Repository slug
 *       - name: date
 *         in: query
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^\d{4}-\d{2}-\d{2}$'
 *         description: Date in YYYY-MM-DD format
 *     responses:
 *       200:
 *         description: Successfully retrieved job counts
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WorkflowJobsResponse'
 *       400:
 *         description: Bad request - Invalid slug or date format
 *       401:
 *         description: Unauthorized - Authentication required
 *       404:
 *         description: Repository not found in dashboard
 *       500:
 *         description: Internal server error
 */
export const GET = withAuth(async (request: NextRequest, context, authData) => {
  try {
    // Validate slug
    const params = await context.params;
    const validatedSlug = slugSchema.parse(params.slug);

    // Validate date (required for this endpoint)
    const { searchParams } = new URL(request.url);
    const validatedDate = dateSchema.parse(searchParams.get('date'));

    // Ensure the repo belongs to this user
    const repo = await getUserRepo(validatedSlug, authData.user.id);
    if (!repo) {
      return NextResponse.json(
        { error: 'Repository not found in dashboard' },
        { status: 404 }
      );
    }

    const [owner, repoName] = repo.repoPath.split('/');
    if (!owner || !repoName) {
      return NextResponse.json(
        { error: 'Invalid repository path format' },
        { status: 400 }
      );
    }

    // All runs for the date (flat list — one entry per run)
    const runs = await getWorkflowRunsForDate(
      new Date(validatedDate),
      validatedSlug,
      authData.user.id
    );

    // Fetch the job count for each run, then sum per workflow.
    const perRun = await mapWithConcurrency(
      runs,
      JOB_FETCH_CONCURRENCY,
      async (run: WorkflowRun) => {
        try {
          // per_page=1 keeps the payload tiny; total_count reflects all jobs.
          const res = await makeGitHubRequest(
            authData.user.id,
            `https://api.github.com/repos/${owner}/${repoName}/actions/runs/${run.id}/jobs?per_page=1`
          );
          if (!res.ok) {
            return { workflowId: run.workflow_id, count: 0 };
          }
          const data = (await res.json()) as { total_count?: number };
          return { workflowId: run.workflow_id, count: data.total_count ?? 0 };
        } catch {
          return { workflowId: run.workflow_id, count: 0 };
        }
      }
    );

    const jobsByWorkflow: Record<number, number> = {};
    let totalJobs = 0;
    for (const { workflowId, count } of perRun) {
      jobsByWorkflow[workflowId] = (jobsByWorkflow[workflowId] ?? 0) + count;
      totalJobs += count;
    }

    const responseData = { jobsByWorkflow, totalJobs };
    WorkflowJobsResponse.parse(responseData);
    return NextResponse.json(responseData);
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request parameters', details: error.issues },
        { status: 400 }
      );
    }
    console.error('Error fetching workflow job counts:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
});
