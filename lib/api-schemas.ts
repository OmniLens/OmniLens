// Central zod schemas for every documented API request/response body.
//
// These are the single source of truth for API shapes:
// - scripts/generate-openapi.ts converts each entry in `apiSchemas` to an
//   OpenAPI component schema (components.schemas.<Name>) via z.toJSONSchema.
// - Route handlers import the same schema objects and .parse() their
//   request/response payloads, so the served spec and the runtime behavior
//   cannot diverge.
// - app/api/openapi/spec-contract.test.ts fails if a route's @openapi block
//   $refs a component its handler does not parse with.
//
// Exports are PascalCase and named exactly like their OpenAPI component so
// the coupling between annotation ($ref) and handler code is greppable.
//
// Objects that carry database rows or GitHub API payloads use z.looseObject
// (extra keys allowed) so upstream additions never turn into runtime 500s.

import { z } from 'zod';

// ============================================================================
// Shared building blocks (not exposed as components — inlined by toJSONSchema)
// ============================================================================

/** Repository identity block embedded in workflow responses */
const repoIdentity = z.object({
  slug: z.string(),
  displayName: z.string(),
  repoPath: z.string()
});

/** A stored repository row as returned by the DB layer */
const repositoryRecord = z.looseObject({
  id: z.number().optional(),
  slug: z.string(),
  repoPath: z.string(),
  displayName: z.string(),
  htmlUrl: z.string(),
  defaultBranch: z.string(),
  avatarUrl: z.string().nullish(),
  visibility: z.enum(['public', 'private']).optional(),
  addedAt: z.unknown().optional(),
  updatedAt: z.unknown().optional()
});

/** A workflow definition (DB row or transformed GitHub workflow) */
const workflowRecord = z.looseObject({
  id: z.number(),
  name: z.string(),
  path: z.string(),
  state: z.string(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
  deletedAt: z.string().nullish()
});

/** A workflow run as produced by lib/github.ts getWorkflowRunsForDate* */
const workflowRun = z.looseObject({
  id: z.number(),
  name: z.string(),
  workflow_id: z.number(),
  workflow_name: z.string().optional(),
  path: z.string().optional(),
  conclusion: z.string().nullable(),
  status: z.string(),
  html_url: z.string(),
  run_started_at: z.string(),
  updated_at: z.string(),
  run_count: z.number().optional(),
  all_runs: z
    .array(
      z.looseObject({
        id: z.number(),
        conclusion: z.string().nullable(),
        status: z.string(),
        html_url: z.string(),
        run_started_at: z.string()
      })
    )
    .optional()
});

/** Per-hour run counts (24 entries, one per hour) */
const hourlyBreakdown = z.object({
  hour: z.number(),
  passed: z.number(),
  failed: z.number(),
  total: z.number()
});

/** A better-auth user row exposed via the admin API */
const adminUser = z.looseObject({
  id: z.string(),
  name: z.string(),
  email: z.string().nullable(),
  emailVerified: z.boolean(),
  image: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  githubId: z.string().nullable(),
  avatarUrl: z.string().nullable()
});

const adminUserWithStats = adminUser.extend({
  repositoryCount: z.number(),
  workflowCount: z.number(),
  lastActivity: z.string().nullable()
});

// ============================================================================
// Repositories
// ============================================================================

/** GET /api/repo — 200 */
export const RepoListResponse = z.object({
  repositories: z.array(
    z.object({
      slug: z.string(),
      repoPath: z.string(),
      displayName: z.string(),
      avatarUrl: z.string().nullable(),
      htmlUrl: z.string().nullable()
    })
  )
});

/** GET /api/repo/{slug} — 200 */
export const RepoDetailResponse = z.object({
  success: z.boolean(),
  repo: repositoryRecord
});

/** DELETE /api/repo/{slug} — 200 */
export const RepoDeleteResponse = z.object({
  success: z.boolean(),
  message: z.string(),
  deletedRepo: repositoryRecord
});

/** POST /api/repo/add — request body */
export const AddRepoRequest = z.object({
  repoPath: z.string().min(1, 'Repository path is required'),
  displayName: z.string().min(1, 'Display name is required'),
  htmlUrl: z.string().url('Valid HTML URL is required'),
  defaultBranch: z.string().min(1, 'Default branch is required'),
  avatarUrl: z.string().url('Valid avatar URL is required').optional()
});

/** POST /api/repo/add — 200 */
export const AddRepoResponse = z.object({
  success: z.boolean(),
  repo: repositoryRecord,
  workflowData: z.looseObject({}).nullable(),
  message: z.string()
});

/** POST /api/repo/validate — request body */
export const ValidateRepoRequest = z.object({
  repoUrl: z.string().min(1, 'Repository URL is required')
});

/** POST /api/repo/validate — 200 */
export const ValidateRepoResponse = z.object({
  valid: z.boolean(),
  repoPath: z.string(),
  htmlUrl: z.string(),
  defaultBranch: z.string(),
  displayName: z.string(),
  owner: z.string(),
  avatarUrl: z.string(),
  visibility: z.enum(['public', 'private']),
  workflowsAccessible: z.boolean(),
  workflowCount: z.number()
});

/** GET /api/repo/dashboard — 200 */
export const DashboardResponse = z.object({
  repositories: z.array(
    z.object({
      slug: z.string(),
      repoPath: z.string(),
      displayName: z.string(),
      avatarUrl: z.string().nullish(),
      htmlUrl: z.string().nullish(),
      visibility: z.string(),
      hasWorkflows: z.boolean(),
      metrics: z.object({
        totalWorkflows: z.number(),
        passedRuns: z.number(),
        failedRuns: z.number(),
        inProgressRuns: z.number(),
        successRate: z.number()
      }),
      hasError: z.boolean(),
      errorMessage: z.string().nullable()
    })
  ),
  totalCount: z.number(),
  loadedAt: z.string().optional()
});

// ============================================================================
// Workflows
// ============================================================================

/** GET /api/workflow/{slug} (no date param) — 200 */
export const WorkflowListResponse = z.object({
  repository: repoIdentity,
  workflows: z.array(workflowRecord),
  totalCount: z.number()
});

/** GET /api/workflow/{slug}?date=… — 200 */
export const WorkflowRunsResponse = z.object({
  workflowRuns: z.array(workflowRun),
  overviewData: z.object({
    completedRuns: z.number(),
    inProgressRuns: z.number(),
    passedRuns: z.number(),
    failedRuns: z.number(),
    totalRuntime: z.number(),
    didntRunCount: z.number(),
    totalWorkflows: z.number(),
    missingWorkflows: z.array(z.string()),
    runsByHour: z.array(hourlyBreakdown),
    avgRunsPerHour: z.number(),
    minRunsPerHour: z.number(),
    maxRunsPerHour: z.number()
  })
});

/** PUT /api/workflow/{slug} — request body */
export const SaveWorkflowsRequest = z.object({
  workflows: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      path: z.string(),
      state: z.string()
    })
  )
});

/** PUT /api/workflow/{slug} — 200 */
export const SaveWorkflowsResponse = z.object({
  success: z.boolean(),
  message: z.string(),
  workflows: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      path: z.string(),
      state: z.string()
    })
  )
});

/** DELETE /api/workflow/{slug} — 200 */
export const DeleteWorkflowsResponse = z.object({
  success: z.boolean(),
  message: z.string()
});

/** GET /api/workflow/{slug}/exists — 200 */
export const WorkflowExistsResponse = z.object({
  hasWorkflows: z.boolean(),
  workflowCount: z.number(),
  message: z.string()
});

/** GET /api/workflow/{slug}/overview — 200 */
export const WorkflowOverviewResponse = z.object({
  repository: repoIdentity,
  overview: z.object({
    completedRuns: z.number(),
    inProgressRuns: z.number(),
    passedRuns: z.number(),
    failedRuns: z.number(),
    totalRuntime: z.number(),
    didntRunCount: z.number(),
    totalWorkflows: z.number(),
    missingWorkflows: z.array(z.string()),
    successRate: z.number(),
    passRate: z.number(),
    // Hourly fields are absent on the "no active workflows" early return
    avgRunsPerHour: z.number().optional(),
    minRunsPerHour: z.number().optional(),
    maxRunsPerHour: z.number().optional(),
    runsByHour: z.array(hourlyBreakdown).optional(),
    totalRuns: z.number().optional()
  }),
  date: z.string().optional(),
  generatedAt: z.string().optional(),
  message: z.string().optional()
});

/** GET /api/workflow/{slug}/jobs — 200 */
export const WorkflowJobsResponse = z.object({
  jobsByWorkflow: z.record(z.string(), z.number().int()),
  totalJobs: z.number().int()
});

/** GET /api/workflow/{slug}/streak — 200 */
export const WorkflowStreakResponse = z.object({
  workflowId: z.number().int(),
  streak: z.number().int(),
  capped: z.boolean()
});

// ============================================================================
// Admin
// ============================================================================

/** GET /api/admin/users?userId=… — 200 (single user) */
export const AdminUserResponse = z.object({
  user: adminUser
});

/** GET /api/admin/users — 200 (all users) */
export const AdminUsersResponse = z.object({
  users: z.array(adminUser)
});

/** GET /api/admin/users?includeStats=true — 200 (all users with stats) */
export const AdminUsersWithStatsResponse = z.object({
  users: z.array(adminUserWithStats)
});

/** GET /api/admin/user-ids — 200 */
export const AdminUserIdsResponse = z.object({
  userIds: z.array(z.string()),
  count: z.number(),
  message: z.string()
});

// ============================================================================
// Status
// ============================================================================

/** GET /api/health — 200 */
export const HealthResponse = z.object({
  status: z.literal('healthy'),
  timestamp: z.string(),
  uptime: z.number(),
  version: z.string()
});

/** GET /api/health — 500 */
export const HealthErrorResponse = z.object({
  status: z.literal('unhealthy'),
  error: z.string(),
  timestamp: z.string()
});

/** GET /api/github-status — 200 (named to avoid clashing with the upstream GitHubStatusResponse interface) */
export const GitHubActionsStatusResponse = z.object({
  hasIssues: z.boolean(),
  status: z.enum(['operational', 'degraded_performance', 'partial_outage', 'major_outage']),
  message: z.string(),
  components: z.array(
    z.object({
      name: z.string(),
      status: z.string(),
      description: z.string().nullish()
    })
  ),
  lastUpdated: z.string(),
  source: z.enum(['GitHub Status API', 'fallback']),
  error: z.string().optional()
});

// ============================================================================
// Component registry — everything here becomes components.schemas.<Name>
// ============================================================================

export const apiSchemas = {
  RepoListResponse,
  RepoDetailResponse,
  RepoDeleteResponse,
  AddRepoRequest,
  AddRepoResponse,
  ValidateRepoRequest,
  ValidateRepoResponse,
  DashboardResponse,
  WorkflowListResponse,
  WorkflowRunsResponse,
  SaveWorkflowsRequest,
  SaveWorkflowsResponse,
  DeleteWorkflowsResponse,
  WorkflowExistsResponse,
  WorkflowOverviewResponse,
  WorkflowJobsResponse,
  WorkflowStreakResponse,
  AdminUserResponse,
  AdminUsersResponse,
  AdminUsersWithStatsResponse,
  AdminUserIdsResponse,
  HealthResponse,
  HealthErrorResponse,
  GitHubActionsStatusResponse
} as const;
