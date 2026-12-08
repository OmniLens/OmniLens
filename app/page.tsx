import Image from "next/image";
import Link from "next/link";
import "./spotlight.css";

// ============================================================================
// Repo card data
// A realistic spread: a couple of busy repos, but several light-usage ones
// (<3 workflows, 1-2 runs/day) — how most users actually look.
// ============================================================================

type Health = "high" | "y" | "r";

interface RepoCard {
  avatar: string;
  color: string;
  name: string;
  rate: string;
  health: Health;
  workflows: number;
  runs: number;
  visibility: "public" | "private";
}

const CARDS: RepoCard[] = [
  { avatar: "O", color: "var(--accent)", name: "omnilens/core", rate: "98.4%", health: "high", workflows: 6, runs: 14, visibility: "public" },
  { avatar: "A", color: "var(--accent2)", name: "org/api-gateway", rate: "96.1%", health: "high", workflows: 5, runs: 12, visibility: "public" },
  { avatar: "P", color: "var(--accent3)", name: "me/portfolio", rate: "100%", health: "high", workflows: 1, runs: 1, visibility: "private" },
  { avatar: "S", color: "#6366f1", name: "me/side-project", rate: "100%", health: "high", workflows: 2, runs: 2, visibility: "private" },
  { avatar: "D", color: "var(--amber)", name: "org/data-pipeline", rate: "67%", health: "y", workflows: 2, runs: 3, visibility: "public" },
  { avatar: "C", color: "var(--red)", name: "acme/deploy-bot", rate: "50%", health: "r", workflows: 2, runs: 2, visibility: "public" },
];

const rateColor = (h: Health) =>
  h === "high" ? "var(--accent)" : h === "y" ? "var(--amber)" : "var(--red)";

const barGradient = (h: Health) =>
  h === "high"
    ? "linear-gradient(90deg, #00e5a0, #00ff99)"
    : h === "y"
      ? "linear-gradient(90deg, #f59e0b, #fcd34d)"
      : "linear-gradient(90deg, #ef4444, #f87171)";

// ============================================================================
// Inline icons
// ============================================================================

const WorkflowIcon = () => (
  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
    <path d="M3 12h4l3 8 4-16 3 8h4" />
  </svg>
);

const RunIcon = () => (
  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
    <polygon points="6 4 20 12 6 20 6 4" />
  </svg>
);

const LockIcon = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

// ============================================================================
// Page
// ============================================================================

export default function LandingPage() {
  return (
    <div className="poc-root">
      <div className="glow" />

      <nav className="nav">
        <Link className="nav-logo" href="/">
          <span className="logo-mark">
            <Image src="/omnilens.png" alt="OmniLens" width={30} height={30} className="logo-img" />
          </span>
          <span>OmniLens</span>
        </Link>
        <div className="nav-actions">
          <Link className="btn-ghost" href="/login">
            Sign In
          </Link>
          <Link className="btn-primary" href="/login">
            Get Started
          </Link>
        </div>
      </nav>

      <section className="hero wrap">
        <h1>
          Workflow health,<em>finally visible.</em>
        </h1>
        <p className="hero-sub">
          An open-source platform for visualizing and tracking GitHub Actions workflow health.
        </p>
        <div className="hero-actions">
          <Link className="btn-primary btn-lg" href="/login">
            Get Started →
          </Link>
        </div>

        <div className="frame">
          <div className="frame-bar">
            <span className="wdot r" />
            <span className="wdot y" />
            <span className="wdot g" />
            <span className="frame-url">omnilens.xyz/dashboard</span>
          </div>
          <div className="frame-body">
            <div className="side">
              <div className="side-ic on">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </div>
              <div className="side-ic">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                  <rect x="14" y="14" width="7" height="7" />
                </svg>
              </div>
              <div className="side-ic">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="8" y1="6" x2="21" y2="6" />
                  <line x1="8" y1="12" x2="21" y2="12" />
                  <line x1="8" y1="18" x2="21" y2="18" />
                  <line x1="3" y1="6" x2="3.01" y2="6" />
                  <line x1="3" y1="12" x2="3.01" y2="12" />
                  <line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
              </div>
            </div>
            <div className="cont">
              <div className="cont-head">
                <span className="t">Repositories</span>
                <span className="add">+ Add Repo</span>
              </div>
              <div className="repo-grid">
                {CARDS.map((card) => {
                  const isPrivate = card.visibility === "private";
                  return (
                    <div className="rcard" key={card.name}>
                      <div className="rc-head">
                        <span className="rc-av" style={{ background: card.color }}>
                          {card.avatar}
                        </span>
                        <span className="rc-nm">{card.name}</span>
                        {isPrivate && (
                          <span className="rc-vis">
                            <LockIcon />
                            Private
                          </span>
                        )}
                      </div>
                      <div className="rc-rate">
                        <span>Daily Success Rate</span>
                        <b style={{ color: rateColor(card.health) }}>{card.rate}</b>
                      </div>
                      <div className="rc-bar-wrap">
                        <div
                          className="rc-bar"
                          style={{ ["--w" as string]: card.rate, background: barGradient(card.health) } as React.CSSProperties}
                        />
                      </div>
                      <div className="rc-foot">
                        <span>
                          <WorkflowIcon />
                          {card.workflows} workflow{card.workflows === 1 ? "" : "s"}
                        </span>
                        <span>
                          <RunIcon />
                          {card.runs} run{card.runs === 1 ? "" : "s"} today
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="feats wrap">
        <div className="feats-head">
          <div className="eyebrow">Core Capabilities</div>
          <h2>
            The building blocks behind <em>workflow health.</em>
          </h2>
        </div>
        <div className="trio">
          <div className="card">
            <div className="card-top">
              <div className="ic">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-7l-2-2H5a2 2 0 00-2 2z" />
                </svg>
              </div>
              <h3>Repository Management</h3>
            </div>
            <p>Add and manage repositories from a central dashboard. Up to 12, with zero configuration.</p>
          </div>
          <div className="card">
            <div className="card-top">
              <div className="ic">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12h4l3 8 4-16 3 8h4" />
                </svg>
              </div>
              <h3>Signal Ingestion</h3>
            </div>
            <p>Ingest workflow signals from tests, checks, and jobs across all your GitHub Actions runs.</p>
          </div>
          <div className="card">
            <div className="card-top">
              <div className="ic">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 3v18h18" />
                  <path d="M7 14l4-4 3 3 5-6" />
                </svg>
              </div>
              <h3>Metrics &amp; Visualization</h3>
            </div>
            <p>Track health with success rates, run counts, runtimes, and stability trends over time.</p>
          </div>
        </div>
      </section>

      <section className="plans wrap">
        <div className="plans-head">
          <div className="eyebrow">Pricing</div>
          <h2>
            Start free.
            <br />
            <em>Scale when you need to.</em>
          </h2>
        </div>
        <div className="plan-grid">
          <div className="plan">
            <div className="plan-top">
              <span className="plan-name">Free</span>
            </div>
            <div className="plan-price">
              <span className="amt">$0</span>
              <span className="per">/ forever</span>
            </div>
            <p className="plan-desc">
              Everything you need to track workflow health across your public repositories.
            </p>
            <ul className="plan-feats">
              <li><CheckIcon /> Up to 12 public repositories</li>
              <li><CheckIcon /> Workflow health metrics</li>
              <li><CheckIcon /> Signal ingestion from every run</li>
              <li><CheckIcon /> Daily success rates &amp; trends</li>
            </ul>
            <Link className="btn-primary btn-lg plan-cta" href="/login">
              Get Started
            </Link>
          </div>

          <div className="plan featured">
            <div className="plan-top">
              <span className="plan-name">Pro</span>
              <span className="plan-soon">Coming Soon</span>
            </div>
            <div className="plan-price">
              <span className="amt tba">TBA</span>
              <span className="per">pricing at launch</span>
            </div>
            <p className="plan-desc">
              For teams and power users who need private repositories and room to grow.
            </p>
            <ul className="plan-feats">
              <li><CheckIcon /> Everything in Free</li>
              <li><CheckIcon /> <span className="hl">Private repositories</span></li>
              <li><CheckIcon /> <span className="hl">Unlimited repositories</span></li>
            </ul>
            <button className="btn-primary btn-lg plan-cta soon" disabled>
              Coming Soon
            </button>
          </div>
        </div>
      </section>

      <section className="cta wrap">
        <div className="cta-box">
          <h2>
            Start monitoring your
            <br />
            workflows <em>today.</em>
          </h2>
          <p>
            Connect your GitHub account and get full visibility into workflow health across every repository.
          </p>
          <div className="hero-actions">
            <Link className="btn-primary btn-lg" href="/login">
              Get Started →
            </Link>
          </div>
        </div>
      </section>

      <footer>
        <div className="wrap">
          <div className="foot-brand">
            <span className="foot-copy">© 2026 OmniLens. All rights reserved.</span>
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
