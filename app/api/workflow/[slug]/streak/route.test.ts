import { afterEach, describe, expect, it, vi } from "vitest";

import { ctx, getRequest } from "@/lib/test-utils/route-harness";

vi.mock("@/lib/auth-middleware", () => ({
  withAuth:
    (handler: (req: unknown, context: unknown, auth: unknown) => unknown) =>
    (req: unknown, context: unknown) =>
      handler(req, context, { user: { id: "test-user-1" }, session: { id: "s" } }),
}));

vi.mock("@/lib/db-storage", () => ({ getUserRepo: vi.fn() }));
vi.mock("@/lib/github", () => ({ getWorkflowPassStreak: vi.fn() }));

import { GET } from "@/app/api/workflow/[slug]/streak/route";
import { getUserRepo } from "@/lib/db-storage";
import { getWorkflowPassStreak } from "@/lib/github";

const mockGetUserRepo = vi.mocked(getUserRepo);
const mockGetStreak = vi.mocked(getWorkflowPassStreak);

const URL = "http://localhost/api/workflow/owner-repo/streak";
const repo = { slug: "owner-repo", repoPath: "owner/repo", displayName: "Repo", htmlUrl: "h", defaultBranch: "main" };

afterEach(() => vi.clearAllMocks());

describe("GET /api/workflow/[slug]/streak", () => {
  it("returns 400 when workflowId is missing", async () => {
    const res = await GET(getRequest(URL), ctx({ slug: "owner-repo" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when workflowId is not a positive integer", async () => {
    const res = await GET(getRequest(`${URL}?workflowId=abc`), ctx({ slug: "owner-repo" }));
    expect(res.status).toBe(400);
  });

  it("returns 404 when the repo isn't in the dashboard", async () => {
    mockGetUserRepo.mockResolvedValue(null);

    const res = await GET(getRequest(`${URL}?workflowId=189007162`), ctx({ slug: "owner-repo" }));
    expect(res.status).toBe(404);
    expect(mockGetStreak).not.toHaveBeenCalled();
  });

  it("returns the streak from the history walk, scoped to the authenticated user", async () => {
    mockGetUserRepo.mockResolvedValue(repo);
    mockGetStreak.mockResolvedValue({ streak: 42, capped: false });

    const res = await GET(getRequest(`${URL}?workflowId=189007162`), ctx({ slug: "owner-repo" }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ workflowId: 189007162, streak: 42, capped: false });
    expect(mockGetStreak).toHaveBeenCalledWith("owner-repo", "test-user-1", 189007162);
  });

  it("passes through capped=true when the walk hit the history cap", async () => {
    mockGetUserRepo.mockResolvedValue(repo);
    mockGetStreak.mockResolvedValue({ streak: 500, capped: true });

    const res = await GET(getRequest(`${URL}?workflowId=1`), ctx({ slug: "owner-repo" }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ workflowId: 1, streak: 500, capped: true });
  });

  it("returns 500 when the GitHub history walk fails", async () => {
    mockGetUserRepo.mockResolvedValue(repo);
    mockGetStreak.mockRejectedValue(new Error("GitHub API error: 403"));

    const res = await GET(getRequest(`${URL}?workflowId=1`), ctx({ slug: "owner-repo" }));
    expect(res.status).toBe(500);
  });
});
