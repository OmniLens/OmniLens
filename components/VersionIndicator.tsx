// External library imports
import packageJson from "../package.json";

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Props for the VersionIndicator component
 */
interface VersionIndicatorProps {
  version?: string;
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * VersionIndicator component
 * Displays the application version as a static badge pinned to the bottom-left corner.
 * Non-interactive (no navigation) — purely informational.
 * Uses package.json version as default if not provided.
 * @param version - Optional version string (defaults to package.json version)
 */
export function VersionIndicator({ version = packageJson.version }: VersionIndicatorProps) {
  return (
    <span className="version-indicator" title={`OmniLens v${version}`}>
      v{version}
    </span>
  );
}
