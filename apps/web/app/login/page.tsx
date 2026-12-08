"use client";

// External library imports
import React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Github } from "lucide-react";

// Internal component imports
import { VersionIndicator } from "@/components/VersionIndicator";

// Hook imports
import { signIn, useSession } from "@/lib/auth-client";

// Styles - shared landing design system
import "../spotlight.css";

// ============================================================================
// Main Component
// ============================================================================

/**
 * LoginPage component
 * Authentication page for GitHub OAuth sign-in.
 * Uses the same design system, font, and footer as the landing page.
 * Automatically redirects authenticated users to dashboard.
 */
export default function LoginPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(false);
  const { data: session } = useSession();

  // ============================================================================
  // Effects
  // ============================================================================

  // Authentication redirect - send authenticated users to dashboard
  React.useEffect(() => {
    if (session) {
      router.push("/dashboard");
    }
  }, [session, router]);

  // ============================================================================
  // Event Handlers
  // ============================================================================

  /**
   * Handle GitHub OAuth sign-in
   * Initiates GitHub social authentication flow and redirects to dashboard on success
   */
  const handleGitHubSignIn = async () => {
    try {
      setIsLoading(true);
      await signIn.social({
        provider: "github",
        callbackURL: "/dashboard",
      });
      // Keep loading state active - it will be reset when component unmounts on navigation
    } catch (error) {
      console.error("Sign in error:", error);
      setIsLoading(false);
    }
  };

  // ============================================================================
  // Main Render
  // ============================================================================

  return (
    <div className="poc-root login-page">
      <nav className="nav">
        <Link className="nav-logo" href="/">
          <span className="logo-mark">
            <Image src="/omnilens.png" alt="OmniLens" width={30} height={30} className="logo-img" />
          </span>
          <span>OmniLens</span>
        </Link>
      </nav>

      <section className="hero wrap">
        <Link href="/" className="login-logo">
          <Image
            src="/omnilens.png"
            alt="OmniLens"
            width={192}
            height={192}
            quality={100}
            className="login-logo-img"
            priority
          />
        </Link>

        <h1>OmniLens</h1>

        <div className="hero-actions">
          <button
            type="button"
            onClick={handleGitHubSignIn}
            disabled={isLoading}
            className="login-submit"
          >
            <Github className="h-5 w-5" strokeWidth={2} />
            {isLoading ? "Signing in..." : "Continue with GitHub"}
          </button>
        </div>
      </section>

      <footer>
        <div className="wrap">
          <div className="foot-brand">
            <span className="foot-copy">
              © {new Date().getFullYear()} OmniLens. All rights reserved.
            </span>
            <VersionIndicator />
          </div>
          <ul className="foot-links">
            <li><Link href="/legal">Legal</Link></li>
            <li><Link href="/legal/privacy">Privacy</Link></li>
            <li><Link href="/legal/terms">Terms</Link></li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
