// External library imports
import { NextResponse } from 'next/server';

import { HealthResponse, HealthErrorResponse } from '@/lib/api-schemas';

// ============================================================================
// Route Configuration
// ============================================================================

/**
 * Force dynamic rendering for health check endpoint
 */
export const dynamic = 'force-dynamic';

// ============================================================================
// API Route Handlers
// ============================================================================

/**
 * GET /api/health
 * 
 * Health check endpoint - no authentication required.
 * Used by health tests and monitoring to verify server is running.
 * 
 * @openapi
 * /api/health:
 *   get:
 *     summary: Health check endpoint
 *     description: Returns server health status, uptime, and version information. No authentication required.
 *     tags:
 *       - Status
 *     responses:
 *       200:
 *         description: Server is healthy
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthResponse'
 *       500:
 *         description: Server is unhealthy
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthErrorResponse'
 */
export async function GET() {
  try {
    const responseData = {
      status: 'healthy' as const,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: process.env.npm_package_version || '1.0.0'
    };
    HealthResponse.parse(responseData);
    return NextResponse.json(responseData, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });
  } catch (error: unknown) {
    // Handle health check failures
    console.error('Health check failed:', error);
    const errorData = {
      status: 'unhealthy' as const,
      error: 'Health check failed',
      timestamp: new Date().toISOString()
    };
    HealthErrorResponse.parse(errorData);
    return NextResponse.json(errorData, { status: 500 });
  }
}
