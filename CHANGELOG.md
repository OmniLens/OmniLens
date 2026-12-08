# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.2.0] - 2026-12-09

### Added
- `GET /api/workflow/{slug}/jobs` returns the number of GitHub Actions jobs per workflow for a date, summed across every run of that workflow.
- `GET /api/workflow/{slug}/streak` returns how many consecutive runs of a workflow have passed, and whether the count hit the history limit.
- The OpenAPI specification is now generated from annotations on each API route, with request and response shapes defined once as zod schemas. A contract test fails CI when the spec and the routes drift apart.
- `/marketing` page with plan showcase images, and a `/poc` prototype page.
- Handler tests for the jobs endpoint, covering validation, per-workflow totals, GitHub failures, and the limit of 8 concurrent GitHub requests.

### Changed
- Redesigned the repository dashboard and per-workflow pages around new workflow metric cards, using the jobs and streak endpoints.
- Replaced the landing page with a new single-page design, and restyled the login page to match.
- The project is now a single Next.js app at the repository root instead of a Turborepo monorepo with one app. All commands run from the root.
- Workflow `createdAt` and `updatedAt` values are now returned as ISO 8601 strings.
- The `omnilens.xyz` domain without `www` is now an allowed sign-in origin.
- Private repository support is disabled: GitHub sign-in no longer requests the `repo` scope, so only public repositories can be added. The "Private" badge and stored visibility remain for when it is re-enabled.
- The health smoke test now checks only that `/api/health` returns 200 and reports healthy.
- The auth smoke test now checks that all 15 protected API endpoints return 401 without a session or admin token, up from 2.

### Removed
- Playwright end-to-end tests, their CI workflow, and the `@playwright/test` dependency. End-to-end testing will be re-implemented later.
- The GitHub status smoke test and its CI workflow, which duplicated the route handler tests and depended on GitHub's live status API.
- The duplicate `test-auth.js` smoke script.
- Turborepo, the unused `specproof` dependency, and the stale second lockfile.
- The unused `clearAllRepos` database helper, the placeholder `/dashboard/[slug]/workflows` page, and unused skeleton and mouse-tracking components.

### Fixed
- The sidebar and header logos pointed at a deleted `omnilens.jpeg` file and would not have loaded.

## [3.1.4] — 2026-06-07

### Added
- Handler tests for the OpenAPI specification endpoint and the Better Auth catch-all route, bringing API route coverage to all 14 routes.
- Expanded workflow-overview endpoint tests covering the hourly run breakdown, the repository-not-found and malformed-path cases, and the GitHub repository-info failure path.
- Cache-miss tests for the workflow endpoint that exercise the live GitHub sync, active-workflow filtering, best-effort persistence, and GitHub error mapping.
- Tests for the GitHub run-fetching layer, covering date-windowed pagination, the page-count safety cap, deduplicated grouping, and the not-modified, not-found, and forbidden responses.
- Unit tests for the authentication middleware.

### Changed
- Test coverage reporting now includes the authentication middleware module.

## [3.1.3] — 2026-06-07

### Added
- Handler tests for the dashboard batch endpoint, the workflow-existence check, the health endpoint, and the GitHub status endpoint, raising API route coverage to 12 of 14 routes.
- Integration tests for the remaining database query functions — admin user listing and lookup, per-user statistics, combined users-with-stats, and the clear-all-repositories helper — bringing the storage layer to full query-function coverage.

### Changed
- The dashboard batch endpoint now loads workflow records through a static import instead of a per-repository dynamic import, making its parallel repository processing deterministic.

## [3.1.2] — 2026-06-07

### Added
- Database integration test suite for the repository and workflow storage layer (16 tests) covering the 12-repository limit, per-user scoping, duplicate handling, and workflow persistence, with new `test:integration` and `test:integration:cov` scripts and a dedicated Vitest config.
- Direct-handler API route tests (37 tests) for the repository, workflow, and admin endpoints, asserting request validation, status-code branching, GitHub error mapping, and response shapes.
- Unit tests for the admin authentication gate (`validateAdminToken` and `withAdminAuth`), covering missing, malformed, invalid, and invalidated tokens as well as an unconfigured admin token.

### Changed
- The previously disabled API Tests GitHub Actions workflow now runs the database integration suite with coverage on pushes and pull requests to `main`.
- Unit-test coverage now includes the API route handlers, and integration tests are kept out of the fast, database-free unit run.

### Security
- `GET /api/admin/user-ids` now requires an admin API token instead of an ordinary user session, preventing any signed-in user from enumerating every user ID; its OpenAPI documentation was updated to match.

## [3.1.1] — 2026-06-06

### Added
- Vitest-based unit test suite (89 tests) covering string/time/feature-flag utilities, GitHub workflow metric aggregators, dashboard run helpers, and admin token logic, with new `test:unit`, `test:unit:watch`, and `test:unit:cov` scripts.
- "🤏 Unit Tests" GitHub Actions workflow that runs the unit suite with coverage reports on pushes and pull requests to `main`.

### Changed
- The default `test` script now runs the unit tests before the API/integration checks.
- Extracted the repository slug logic into a reusable `slugFromRepoPath` helper shared by the add-repository route.

### Removed
- Removed the self-referential fake slug check from the health test script, now replaced by a real unit test that imports the actual implementation.
- Removed the redundant `api-health` E2E spec that duplicated the API-layer health check; its `status === 'healthy'` assertion is now part of the health test script.

## [3.1.0] — 2026-06-06

### Added
- Private repository support: the GitHub OAuth flow now requests the `repo` scope, and private repositories are marked with a distinct amber "Private" badge on repository cards.
- Redesigned the per-workflow detail page into a triage-style layout with a Latest Run card, running spotlight, overview ribbon, branch breakdown, and live feed.

### Changed
- Standardized workflow health labels to uppercase (`HEALTHY`, `IMPROVED`, `REGRESSED`, `FAILING`, `IDLE`) across the workflow cards, status list, and dashboards.
- Repository cards now use an amber accent border for private repositories.
- Compact metrics overview now renders a muted style for a 0% success rate instead of the failing-state styling.

### Removed
- Removed the Mintlify documentation site (`docs/`), the standalone `index.html`, the lifecycle PRD, and legacy `.cursor` editor configuration.

## [3.0.2] — 2026-06-06

### Fixed
- Fixed the workflow dashboard overflowing past the viewport when the sidebar was expanded; the content area now shrinks to the available width and the Signal Feed table scrolls horizontally within its own card on narrow screens.
