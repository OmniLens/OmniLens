// External library imports
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

// Internal utility imports
import { loadUserAddedRepos, type Repository } from '@/lib/db-storage';
import { withAuth } from '@/lib/auth-middleware';
import { RepoListResponse } from '@/lib/api-schemas';

export const dynamic = 'force-dynamic';

// ============================================================================
// Type Definitions & Validation Schemas
// ============================================================================

// ============================================================================
// API Route Handlers
// ============================================================================

/**
 * GET /api/repo
 * 
 * Retrieves all repositories added by the authenticated user.
 * 
 * @openapi
 * /api/repo:
 *   get:
 *     summary: List all repositories for authenticated user
 *     description: Returns a list of all repositories that the authenticated user has added to their dashboard
 *     tags:
 *       - Repositories
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Successfully retrieved repositories
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RepoListResponse'
 *       401:
 *         description: Unauthorized - Authentication required
 *       500:
 *         description: Internal server error
 */
export const GET = withAuth(async (request: NextRequest, _context, authData) => {
  try {
    // Fetch user's repositories from database
    const userAddedRepos = await loadUserAddedRepos(authData.user.id);
    
    // Convert database repository format to API response format
    const allRepos = userAddedRepos.map((repo: Repository) => ({
      slug: repo.slug,
      repoPath: repo.repoPath,
      displayName: repo.displayName,
      avatarUrl: repo.avatarUrl || null,
      htmlUrl: repo.htmlUrl || null
    }));

    // Validate response structure with Zod before returning
    const responseData = { repositories: allRepos };
    RepoListResponse.parse(responseData);

    return NextResponse.json(responseData, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });

  } catch (error: unknown) {
    // Handle Zod validation errors (response structure validation failed)
    if (error instanceof z.ZodError) {
      console.error('Validation Error: Response data structure is invalid');
      return NextResponse.json(
        { error: 'Invalid response data structure' },
        { status: 500 }
      );
    }
    
    // Handle unexpected errors
    console.error('API Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch repositories' },
      { status: 500 }
    );
  }
});