import { afterEach, describe, expect, it, vi } from "vitest";

import { ctx, getRequest, githubResponse } from "@/lib/test-utils/route-harness";

vi.mock("@/lib/auth-middleware", () => ({
  withAuth:
    (handler: (req: unknown, context: unknown, auth: unknown) => unknown) =>
    (req: unknown, context: unknown) =>
      handler(req, context, { user: { id: "test-user-1" }, session: { id: "s" } }),
}));

vi.mock("@/lib/db-storage", () => ({ getUserRepo: vi.fn() }));
vi.mock("@/lib/github", () => ({ getWorkflowRunsForDate: vi.fn() }));
vi.mock("@/lib/github-auth", () => ({ makeGitHubRequest: vi.fn() }));

import { GET } from "@/app/api/workflow/[slug]/jobs/route";
import { getUserRepo } from "@/lib/db-storage";
import { getWorkflowRunsForDate, type WorkflowRun } from "@/lib/github";
import { makeGitHubRequest } from "@/lib/github-auth";

const mockGetUserRepo = vi.mocked(getUserRepo);
const mockGetRuns = vi.mocked(getWorkflowRunsForDate);
const mockGitHub = vi.mocked(makeGitHubRequest);

const URL = "http://localhost/api/workflow/owner-repo/jobs";
const repo = { slug: "owner-repo", repoPath: "owner/repo", displayName: "Repo", htmlUrl: "h", defaultBranch: "main" };

/** Minimal run: the route only reads id and workflow_id. */
const run = (id: number, workflow_id: number) => ({ id, workflow_id }) as WorkflowRun;

/** Answer each run's jobs request from a runId -> reply map. */
function githubRepliesByRun(replies: Record<number, () => Promise<Response>>) {
  mockGitHub.mockImplementation((_userId: string, url: string) => {
    const runId = Number(url.match(/\/runs\/(\d+)\/jobs/)![1]);
    return replies[runId]();
  });
}

const call = (query = "?date=2026-12-01") =>
  GET(getRequest(`${URL}${query}`), ctx({ slug: "owner-repo" }));

afterEach(() => vi.resetAllMocks());

describe("GET /api/workflow/[slug]/jobs: request validation", () => {
  it("returns 400 when date is missing", async () => {
    const res = await call("");
    expect(res.status).toBe(400);
    expect(mockGetUserRepo).not.toHaveBeenCalled();
  });

  it("returns 400 when date is not YYYY-MM-DD", async () => {
    const res = await call("?date=12/01/2026");
    expect(res.status).toBe(400);
  });

  it("returns 404 when the repo isn't in the user's dashboard", async () => {
    mockGetUserRepo.mockResolvedValue(null);

    const res = await call();

    expect(res.status).toBe(404);
    expect(mockGetUserRepo).toHaveBeenCalledWith("owner-repo", "test-user-1");
    expect(mockGetRuns).not.toHaveBeenCalled();
  });

  it("returns 400 when the stored repo path has no owner/name split", async () => {
    mockGetUserRepo.mockResolvedValue({ ...repo, repoPath: "just-a-name" });

    const res = await call();

    expect(res.status).toBe(400);
    expect(mockGetRuns).not.toHaveBeenCalled();
  });
});

describe("GET /api/workflow/[slug]/jobs: job counting", () => {
  it("returns zero totals when there are no runs on that date", async () => {
    mockGetUserRepo.mockResolvedValue(repo);
    mockGetRuns.mockResolvedValue([]);

    const res = await call();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ jobsByWorkflow: {}, totalJobs: 0 });
    expect(mockGitHub).not.toHaveBeenCalled();
  });

  it("sums job counts across runs of the same workflow", async () => {
    mockGetUserRepo.mockResolvedValue(repo);
    mockGetRuns.mockResolvedValue([run(1, 100), run(2, 100), run(3, 200)]);
    githubRepliesByRun({
      1: async () => githubResponse(200, { total_count: 4 }),
      2: async () => githubResponse(200, { total_count: 3 }),
      3: async () => githubResponse(200, { total_count: 5 }),
    });

    const res = await call();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ jobsByWorkflow: { 100: 7, 200: 5 }, totalJobs: 12 });
  });

  it("asks GitHub for each run's jobs in the repo's owner/name, as the authenticated user", async () => {
    mockGetUserRepo.mockResolvedValue(repo);
    mockGetRuns.mockResolvedValue([run(42, 100)]);
    mockGitHub.mockResolvedValue(githubResponse(200, { total_count: 1 }));

    await call("?date=2026-12-01");

    expect(mockGetRuns).toHaveBeenCalledWith(new Date("2026-12-01"), "owner-repo", "test-user-1");
    expect(mockGitHub).toHaveBeenCalledWith(
      "test-user-1",
      "https://api.github.com/repos/owner/repo/actions/runs/42/jobs?per_page=1",
    );
  });

  // Current contract: a failed per-run lookup is best-effort and counts as 0
  // jobs rather than failing the whole response. These pin that behaviour.
  it("counts a run as 0 jobs when GitHub answers non-200", async () => {
    mockGetUserRepo.mockResolvedValue(repo);
    mockGetRuns.mockResolvedValue([run(1, 100), run(2, 100)]);
    githubRepliesByRun({
      1: async () => githubResponse(200, { total_count: 4 }),
      2: async () => githubResponse(403, { message: "rate limited" }),
    });

    const res = await call();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ jobsByWorkflow: { 100: 4 }, totalJobs: 4 });
  });

  it("counts a run as 0 jobs when the GitHub request throws", async () => {
    mockGetUserRepo.mockResolvedValue(repo);
    mockGetRuns.mockResolvedValue([run(1, 100), run(2, 200)]);
    githubRepliesByRun({
      1: async () => githubResponse(200, { total_count: 2 }),
      2: async () => {
        throw new Error("network down");
      },
    });

    const res = await call();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ jobsByWorkflow: { 100: 2, 200: 0 }, totalJobs: 2 });
  });

  it("counts a run as 0 jobs when GitHub omits total_count", async () => {
    mockGetUserRepo.mockResolvedValue(repo);
    mockGetRuns.mockResolvedValue([run(1, 100)]);
    mockGitHub.mockResolvedValue(githubResponse(200, { jobs: [] }));

    const res = await call();

    expect(await res.json()).toEqual({ jobsByWorkflow: { 100: 0 }, totalJobs: 0 });
  });

  it("returns 500 when fetching the day's runs fails", async () => {
    mockGetUserRepo.mockResolvedValue(repo);
    mockGetRuns.mockRejectedValue(new Error("GitHub API error: 500"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await call();

    expect(res.status).toBe(500);
  });
});

describe("GET /api/workflow/[slug]/jobs: concurrency", () => {
  it("never has more than 8 job requests in flight, and still counts every run", async () => {
    const runs = Array.from({ length: 20 }, (_, i) => run(i + 1, 100));
    mockGetUserRepo.mockResolvedValue(repo);
    mockGetRuns.mockResolvedValue(runs);

    let inFlight = 0;
    let peak = 0;
    mockGitHub.mockImplementation(async () => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setImmediate(resolve));
      inFlight--;
      return githubResponse(200, { total_count: 1 });
    });

    const res = await call();

    expect(peak).toBe(8);
    expect(mockGitHub).toHaveBeenCalledTimes(20);
    expect(await res.json()).toEqual({ jobsByWorkflow: { 100: 20 }, totalJobs: 20 });
  });
});
