/*
 * /marketing — storefront product images for OmniLens paid plans.
 *  - Preview mode: lists every plan frame at on-page scale with labels.
 *  - Export mode (?only=<slug>): renders one frame full-bleed for headless capture.
 * Frames are true 16:9 sized in cqw, so they are pixel-identical at any width.
 * Edit plan copy/price/features below — it's all plain JSX.
 */
import type { Metadata } from "next";
import Link from "next/link";
import "./marketing.css";

export const metadata: Metadata = {
  title: "OmniLens — Marketing assets",
  robots: { index: false, follow: false },
};

function Lens() {
  // OmniLens brand mark: aperture / lens ring
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="3.4" fill="currentColor" stroke="none" />
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
    </svg>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm13.36-1.814a.75.75 0 1 0-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.14-.094l3.75-5.25z" clipRule="evenodd" />
    </svg>
  );
}

function Lock() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="9" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

// Run-strip segments: passed (mint), running (blue), fail (red), idle.
const RUN_SEGMENTS = [
  "pass", "pass", "pass", "run", "pass", "pass", "pass",
  "pass", "run", "pass", "pass", "pass", "pass", "pass",
] as const;

function DashboardMock() {
  return (
    <div className="mk-win">
      <div className="mk-titlebar">
        <span className="mk-wdot r" />
        <span className="mk-wdot y" />
        <span className="mk-wdot g" />
        <span className="mk-tb-url">omnilens.xyz/dashboard</span>
      </div>
      <div className="mk-win-body">
        <div className="mk-card">
          <div className="mk-card-head">
            <span className="mk-avatar"><Lens /></span>
            <span className="mk-card-name">omnilens/web</span>
            <span className="mk-lock"><Lock /> Private</span>
          </div>

          <div className="mk-rate-row">
            <span>Success rate · 7d</span>
            <span className="mk-rate-val">98%</span>
          </div>
          <div className="mk-bar"><i style={{ width: "98%" }} /></div>

          <div className="mk-runstrip">
            {RUN_SEGMENTS.map((s, i) => (
              <i key={i} className={`mk-seg-${s}`} />
            ))}
          </div>

          <div className="mk-stats">
            <div className="mk-stat">
              <div className="k">Workflows</div>
              <div className="v">12</div>
            </div>
            <div className="mk-stat">
              <div className="k">Runs today</div>
              <div className="v">48</div>
            </div>
            <div className="mk-stat">
              <div className="k">Avg duration</div>
              <div className="v accent">2m 14s</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProFrame() {
  return (
    <div className="mk-frame mk-frame--pro">
      <div className="mk-bg mk-bg--pro" />
      <div className="mk-blob" />
      <div className="mk-content">
        <div className="mk-copy">
          <div className="mk-brand"><Lens /><span className="mk-brand-name">OmniLens</span></div>
          <span className="mk-eyebrow"><span className="dot" />Pro Plan</span>
          <h2 className="mk-title">Every repo,<br /><em>finally visible.</em></h2>
          <p className="mk-sub">
            Track GitHub Actions health across all your repositories — public and private — in one lens.
          </p>
          <ul className="mk-feats">
            <li><Check /> Unlimited repositories</li>
            <li><Check /> Private repository support</li>
            <li><Check /> Real-time workflow health</li>
            <li><Check /> Historical metrics &amp; trends</li>
          </ul>
          <div className="mk-price">
            <span className="mk-price-val">$5</span>
            <span className="mk-price-per">/ month</span>
          </div>
        </div>
        <div className="mk-product"><DashboardMock /></div>
      </div>
      <div className="mk-grain" />
    </div>
  );
}

export default async function MarketingPage({
  searchParams,
}: {
  searchParams: Promise<{ only?: string }>;
}) {
  const { only } = await searchParams;

  if (only === "pro") {
    return (
      <main className="mk-export">
        <div className="mk-stage mk-stage--bare">
          <ProFrame />
        </div>
      </main>
    );
  }

  return (
    <main className="mk-page">
      <div className="mk-page-head">
        <Link href="/" className="mk-back">← Back to site</Link>
        <h1 className="mk-page-title">Product <em>images</em></h1>
        <p className="mk-page-sub">
          Showcase art for the OmniLens Pro plan. Each frame renders at a true 16:9 —
          export at 1600×900. Key content sits inside a safe zone so storefront cards can
          crop the edges without losing anything.
        </p>
      </div>

      {/* ── PRO ── */}
      <section className="mk-asset">
        <div className="mk-asset-label">
          <span className="name">Pro</span>
          <span className="dim">1600 × 900 · 16:9</span>
        </div>
        <div className="mk-stage"><ProFrame /></div>
      </section>
    </main>
  );
}
