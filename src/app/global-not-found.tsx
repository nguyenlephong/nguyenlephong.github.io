import type { Metadata } from "next";
import { SITE_URL } from "@/app/seo.config";
import PostHogBootstrap from "@/components/analytics/PostHogBootstrap";
import NotFoundRecovery from "@/components/not-found/NotFoundRecovery";
import ThemeScript from "@/components/theme/ThemeScript";
import { READER_LOCALE_JS } from "@/i18n/reader-locale";
import { globalSearchConfig } from "@/lib/content/global-search.server";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Page not found | Nguyen Le Phong",
  description:
    "The requested page is not available. Continue to Nguyen Le Phong's profile, résumé, writing or notes."
};

// Addresses that can be repaired are retried before the app starts:
// - //vi/blog (a base URL glued to a path) reads as another host, so the app's own history call would throw;
// - /blog or /about, typed without a language, opens in the reader's language (/notes is another site on this host).
const REPAIR_ADDRESS = `(function(p){var q=p.replace(/\\/+/g,"/");if(/^\\/(about|apps|blog|gallery|guess|paths|sitemap|studio)(\\/|$)/.test(q))q="/"+${READER_LOCALE_JS}+q;if(q!==p)location.replace(q+location.search+location.hash)})(location.pathname)`;

export default function GlobalNotFound() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: REPAIR_ADDRESS }} />
        {/* Same pre-paint script as the site, so a stored Light/Dark choice applies here too. */}
        <ThemeScript />
        <link rel="preconnect" href="https://us.i.posthog.com" crossOrigin="" />
        <link
          rel="preconnect"
          href="https://us-assets.i.posthog.com"
          crossOrigin=""
        />
        <style>{`
          /* Light tokens by default; dark when the stored preference (ThemeScript) or, without JS,
             the OS asks for it. A stored Light choice wins over a dark OS (MEP-31). */
          :root {
            color-scheme: light;
            --nf-fg: #20201d;
            --nf-bg: #f7f7f4;
            --nf-glow: rgba(133, 206, 209, 0.22);
            --nf-surface: rgba(255, 255, 255, 0.82);
            --nf-border: #deded8;
            --nf-shadow: 0 1.25rem 4rem rgba(42, 42, 36, 0.07);
            --nf-eyebrow: #5f5f58;
            --nf-muted: #55554f;
            --nf-subtle: #66665f;
            --nf-pill: #d5d5cf;
          }
          :root[data-theme="dark"] {
            color-scheme: dark;
            --nf-fg: #f3f3ef;
            --nf-bg: #11110f;
            --nf-glow: rgba(133, 206, 209, 0.12);
            --nf-surface: rgba(27, 27, 24, 0.88);
            --nf-border: #383833;
            --nf-shadow: none;
            --nf-eyebrow: #b6b6ae;
            --nf-muted: #b6b6ae;
            --nf-subtle: #b6b6ae;
            --nf-pill: #4a4a43;
          }
          @media (prefers-color-scheme: dark) {
            :root:not([data-theme]) {
              color-scheme: dark;
              --nf-fg: #f3f3ef;
              --nf-bg: #11110f;
              --nf-glow: rgba(133, 206, 209, 0.12);
              --nf-surface: rgba(27, 27, 24, 0.88);
              --nf-border: #383833;
              --nf-shadow: none;
              --nf-eyebrow: #b6b6ae;
              --nf-muted: #b6b6ae;
              --nf-subtle: #b6b6ae;
              --nf-pill: #4a4a43;
            }
          }
          * { box-sizing: border-box; }
          body {
            min-height: 100vh;
            margin: 0;
            color: var(--nf-fg);
            background:
              radial-gradient(circle at 85% 12%, var(--nf-glow), transparent 28rem),
              var(--nf-bg);
            font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          }
          a { color: inherit; }
          .not-found {
            width: min(70rem, 100%);
            min-height: 100vh;
            margin-inline: auto;
            padding: clamp(2rem, 8vw, 7rem) clamp(1rem, 5vw, 3rem);
          }
          .not-found__card,
          .not-found__languages {
            border: 1px solid var(--nf-border);
            border-radius: 1.25rem;
            background: var(--nf-surface);
            box-shadow: var(--nf-shadow);
          }
          .not-found__card { padding: clamp(1.5rem, 5vw, 4rem); }
          .not-found__eyebrow {
            margin: 0 0 1rem;
            color: var(--nf-eyebrow);
            font-size: 0.78rem;
            font-weight: 700;
            letter-spacing: 0.12em;
            text-transform: uppercase;
          }
          .not-found h1 {
            max-width: 18ch;
            margin: 0;
            font-size: clamp(2.3rem, 7vw, 5.25rem);
            font-weight: 650;
            letter-spacing: -0.04em;
            line-height: 0.98;
          }
          .not-found__description {
            max-width: 46rem;
            margin: 1.5rem 0 0;
            color: var(--nf-muted);
            font-size: clamp(1rem, 2vw, 1.15rem);
            line-height: 1.7;
          }
          .not-found__actions {
            display: flex;
            flex-wrap: wrap;
            gap: 0.75rem;
            margin-top: 2rem;
          }
          .not-found__actions a,
          .not-found__languages a {
            display: inline-flex;
            align-items: center;
            min-height: 44px;
            border: 1px solid var(--nf-pill);
            border-radius: 999px;
            padding: 0.7rem 1rem;
            font-weight: 650;
            text-decoration: none;
            white-space: nowrap;
          }
          .not-found__actions a:hover,
          .not-found__languages a:hover { border-color: #157079; }
          .not-found__actions a:focus-visible,
          .not-found__languages a:focus-visible {
            outline: 3px solid rgba(21, 112, 121, 0.38);
            outline-offset: 3px;
          }
          .not-found__actions .not-found__primary {
            border-color: #0e5761;
            background: #0e5761;
            color: #ffffff;
          }
          .not-found__closest { margin-top: 2.5rem; }
          .not-found__closest h2 { margin: 0; font-size: 1.15rem; }
          .not-found__closest ul { display: grid; gap: 0.9rem; margin: 0.9rem 0 0; padding: 0; list-style: none; }
          .not-found__closest a {
            font-size: 1.1rem;
            font-weight: 600;
            line-height: 1.4;
            text-underline-offset: 0.2em;
            text-decoration-color: var(--nf-pill);
          }
          .not-found__closest a:hover { text-decoration-color: currentColor; }
          .not-found__closest a:focus-visible { outline: 3px solid rgba(21, 112, 121, 0.38); outline-offset: 3px; }
          .not-found__closest span { display: block; margin-top: 0.15rem; color: var(--nf-subtle); font-size: 0.9rem; }
          .not-found__languages {
            display: grid;
            grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
            gap: 2rem;
            margin-top: 1rem;
            padding: clamp(1.25rem, 4vw, 2rem);
          }
          .not-found__languages h2 { margin: 0; font-size: 1.15rem; }
          .not-found__languages p {
            max-width: 34rem;
            margin: 0.65rem 0 0;
            color: var(--nf-subtle);
            line-height: 1.6;
          }
          .not-found__languages ul {
            display: flex;
            flex-wrap: wrap;
            gap: 0.6rem;
            align-content: start;
            margin: 0;
            padding: 0;
            list-style: none;
          }
          .not-found__languages a {
            gap: 0.45rem;
            padding: 0.55rem 0.8rem;
            font-size: 0.9rem;
          }
          @media (max-width: 44rem) {
            .not-found__languages { grid-template-columns: 1fr; gap: 1.25rem; }
          }
        `}</style>
      </head>
      <body>
        <PostHogBootstrap locale="en" surface="not_found" />
        <NotFoundRecovery search={{ en: globalSearchConfig("en"), vi: globalSearchConfig("vi") }} />
      </body>
    </html>
  );
}
