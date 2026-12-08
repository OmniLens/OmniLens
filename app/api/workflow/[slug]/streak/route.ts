// External library imports
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

// Internal utility imports
import { getUserRepo } from '@/lib/db-storage';
import { getWorkflowPassStreak } from '@/lib/github';
import { withAuth } from '@/lib/auth-middleware';
import { WorkflowStreakResponse } from '@/lib/api-schemas';

// ============================================================================
// Validation Schemas
// ============================================================================

/** Repository slug parameter */
const slugSchema = z.string().min(1, 'Repository slug is required');

/** Workflow id query parameter */
const workflowIdSchema = z.coerce.number().int().positive('workflowId must be a positive integer');

// ============================================================================
// API Route Handler
// ============================================================================

/**
 * GET /api/workflow/[slug]/streak?workflowId=123
 *
 * Returns the workflow's current pass streak: consecutive successful runs
 * counted newest-first across its full run history (all branches), not just
 * a single day. Skipped and cancelled runs neither extend nor break the
 * streak. Powers the "Pass streak" metric on the workflow detail page.
 *
 * @openapi
 * /api/workflow/{slug}/streak:
 *   get:
 *     summary: Get a workflow's consecutive pass streak
 *     description: Returns the number of consecutive successful runs for a workflow, counted newest-first across its run history. Skipped and cancelled runs are neutral. The walk is capped at 500 runs; capped=true means the streak is at least the reported value.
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
 *       - name: workflowId
 *         in: query
 *         required: true
 *         schema:
 *           type: integer
 *         description: GitHub workflow id
 *     responses:
 *       200:
 *         description: Successfully retrieved pass streak
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WorkflowStreakResponse'
 *       400:
 *         description: Bad request - Invalid slug or workflowId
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

    // Validate workflow id (required for this endpoint)
    const { searchParams } = new URL(request.url);
    const workflowId = workflowIdSchema.parse(searchParams.get('workflowId'));

    // Ensure the repo belongs to this user
    const repo = await getUserRepo(validatedSlug, authData.user.id);
    if (!repo) {
      return NextResponse.json(
        { error: 'Repository not found in dashboard' },
        { status: 404 }
      );
    }

    const { streak, capped } = await getWorkflowPassStreak(
      validatedSlug,
      authData.user.id,
      workflowId
    );

    const responseData = { workflowId, streak, capped };
    WorkflowStreakResponse.parse(responseData);
    return NextResponse.json(responseData);
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request parameters', details: error.issues },
        { status: 400 }
      );
    }
    console.error('Error fetching workflow pass streak:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
});
