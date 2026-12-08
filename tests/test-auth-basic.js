#!/usr/bin/env bun

/**
 * Auth smoke test: every protected API route returns 401 when called without
 * a session (or, for admin routes, without a bearer token).
 *
 * Route-handler unit tests mock withAuth, so they cannot catch a route that
 * forgot to wrap itself. This runs against a live server at API_BASE with the
 * real better-auth session check in place.
 *
 * Run with: bun run test:auth:basic
 */

const API_BASE = process.env.API_BASE || 'http://localhost:3000';

const protectedEndpoints = [
  { method: 'GET', path: '/api/repo' },
  { method: 'POST', path: '/api/repo/add' },
  { method: 'POST', path: '/api/repo/validate' },
  { method: 'GET', path: '/api/repo/dashboard' },
  { method: 'GET', path: '/api/repo/test-repo' },
  { method: 'DELETE', path: '/api/repo/test-repo' },
  { method: 'GET', path: '/api/workflow/test-repo' },
  { method: 'PUT', path: '/api/workflow/test-repo' },
  { method: 'DELETE', path: '/api/workflow/test-repo' },
  { method: 'GET', path: '/api/workflow/test-repo/exists' },
  { method: 'GET', path: '/api/workflow/test-repo/overview?date=2026-01-01' },
  { method: 'GET', path: '/api/workflow/test-repo/jobs?date=2026-01-01' },
  { method: 'GET', path: '/api/workflow/test-repo/streak?workflowId=1' },
  // Admin routes use a separate bearer-token gate; no token is also a 401.
  { method: 'GET', path: '/api/admin/users' },
  { method: 'GET', path: '/api/admin/user-ids' },
];

async function testEndpoint({ method, path }) {
  const label = `${method} ${path}`;
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: method === 'POST' ? '{}' : undefined,
    });

    if (response.status === 401) {
      console.log(`✅ ${label} returns 401`);
      return true;
    }

    const body = await response.text().catch(() => '');
    console.log(`❌ ${label} expected 401, got ${response.status}: ${body.slice(0, 200)}`);
    return false;
  } catch (error) {
    console.log(`❌ ${label} request failed: ${error.message}`);
    return false;
  }
}

async function main() {
  const results = await Promise.all(protectedEndpoints.map(testEndpoint));
  const passed = results.filter(Boolean).length;

  console.log(`\n${passed}/${results.length} protected endpoints return 401 without a session`);
  process.exit(passed === results.length ? 0 : 1);
}

main();
