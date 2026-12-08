#!/usr/bin/env bun

/**
 * Health smoke test: is the server up, and does /api/health report healthy?
 *
 * Runs against a live server at API_BASE. Response shape and error branches
 * are covered by the route-handler unit test (app/api/health/route.test.ts);
 * this only proves the deployed process boots and answers.
 *
 * Run with: bun run test:health
 */

const API_BASE = process.env.API_BASE || 'http://localhost:3000';

async function main() {
  const url = `${API_BASE}/api/health`;

  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    console.log(`❌ ${url} unreachable: ${error.message}`);
    process.exit(1);
  }

  const data = await response.json().catch(() => ({}));

  if (response.status !== 200) {
    console.log(`❌ ${url} returned ${response.status}: ${JSON.stringify(data)}`);
    process.exit(1);
  }

  if (data.status !== 'healthy') {
    console.log(`❌ ${url} reported non-healthy status: ${JSON.stringify(data)}`);
    process.exit(1);
  }

  console.log(`✅ ${url} returned 200 and reports healthy`);
}

main();
