// Copy for the résumé PDF (one A4 sheet, two sides). Company, title and dates stay in
// experience.ts and projects.ts. Claims follow AI/research/cv-evidence-inventory-2026-11-12.md.

// The figure prints large in teal with its unit under it (about 27 characters fit). An empty unit makes a plain navy label.
type Point = [figure: string, unit: string, how: string];

type ResumeRole = { scope: string; points: Point[] };

export const resume = {
  headline: "Lead Software Engineer at Zalo PC, co-founder of BonBon Mobility",
  summary:
    "I lead engineering teams and still write the critical code. After a CTO transition, I had 11 people <b>back on sprint pace in two weeks</b>. Then Zalo <b>hired me back as Lead</b>.",

  roles: {
    zaloLead: {
      scope:
        "Vietnamese messaging app, <b>18M+ MAU</b> on desktop. I own sync, backup and storage, and since November 2026 lead the two-person Core team (platform, security, login).",
      points: [
        ["73.1%", "sync success, from 43.7%", "Raised on PC with the Mobile and Server teams (Aug to Dec 2026). We first logged why each sync failed; the biggest PC-side error then fell almost tenfold."],
        ["93.5%", "offload success, from 21.7%", "Share of runs that finish. I rebuilt cloud offload to delete a local file only after the cloud can restore it: no wrong deletion in 2,730 audited files; live on about 30% of PCs."],
        ["6 weeks", "internal build to every user", "Shipped PC message backup, with restore on the phone. It went out in waves, with the risky parts behind kill switches."],
        ["Nearly 3x", "zCloud revenue from banners", "Built the in-app banner channel, tracked from view to purchase. September against mid-October to mid-November 2026, product team figures."],
        ["Mentoring", "", "Onboarded an engineer who owned avatars and logging within about four months."]
      ]
    },
    bonbon: {
      scope:
        "Car-care booking inside VETC, a toll-payment app with <b>4.3M users</b> (April 2026, per Tasco). I write most of the product specs and work across apps, backend and releases.",
      points: [
        ["$500K", "pre-seed, led by Tasco", "BonBon won Tasco Foundry Wash3000 out of about 100 applicants, then closed the round with GenAI Fund co-investing (Sep 2026)."],
        ["5 products", "most of the code is mine", "The VETC Mini App and back office from zero, the garage and supplier portals, and the garage app (App Store, Google Play). In the Go backend: feature flags with kill switches, remote config, back-office API and roles."],
        ["4 weeks", "idea to working product", "Then a one-month field pilot. Booking has been live inside VETC since October 2026, after VETC's OWASP review, an independent pentest and change approval."]
      ]
    },
    logiup: {
      scope:
        "AI drafts customs declarations from a shipment's documents, and a specialist confirms every value. Runs on the web and as an Electron desktop app. I own the architecture and lead a 4-person engineering team.",
      points: [
        ["58 seconds", "median to an exported draft", "Measured on 482 finished staging runs over 30 days, before specialist review. Export declarations have been in production since November 2026."],
        ["99.8%+", "goods codes right", "Rules I designed, tested on about 94,000 past lines from five exporters. If no rule fits, it reuses a specialist-confirmed code, then asks AI."],
        ["51.5%", "less AI cost per document", "The ticket asked for local OCR. I read the bill first and cut an audit step and page text nobody used. In a small A/B test, recall stayed within noise."],
        ["11 days", "spec to production", "Built our own OAuth 2.1/OIDC provider after outages at the hosted one broke login three times. Each customer's permissions stay inside its own tenant."],
        ["203", "shipments replayed", "On staging, the test I built scores each AI draft against the declaration customs cleared. One wrong critical field fails the shipment."]
      ]
    },
    ndsvn: {
      scope: "Took technical ownership after a CTO transition: <b>8 developers and 3 QC</b>.",
      points: [
        ["2 weeks", "back on sprint pace", "Started with 1:1s and watching how the team worked, then wrote a 3, 6 and 12-month growth plan with each person."],
        ["30+ tenants", "on one flag platform", "Built it in .NET Core for about 40k users. A change goes out by percentage, tenant, segment or environment."],
        ["One playbook", "", "Wrote down ownership and how a release is cut. Added a competency matrix, structured interviews, performance reviews, and AI agents that review code."],
        ["Gtel, Napas", "", "Integrated both (telecom and payment) over mTLS; a replayed message applies once."]
      ]
    }
  } satisfies Record<string, ResumeRole>,

  // Older jobs keep one highlight each; the site still lists them in full.
  earlier: {
    zaloSenior: ["50+ devs", "on the design system I led", "A Storybook library. Shipped dark mode, dynamic theming and the download module."],
    primedata: ["3 months", "first commit to first client", "Built the front end from scratch and later led its team of 4. The platform served 10+ businesses, among them Canifa and 30Shine. <b>Most Valuable Employee 2020</b>."],
    first: ["Best Rookie", "of the Year 2019, at Splus", "One of the founding engineers at Propman Guru, then client projects at Splus."]
  } satisfies Record<string, Point>,

  skills: [
    ["Front end, desktop", "TypeScript, React, Next.js, Electron, React Native"],
    ["Back end, data", "Go, NestJS, Node.js, .NET Core, Python (FastAPI), PostgreSQL, Redis"],
    ["Architecture", "Multi-tenant SaaS, OAuth 2.1/OIDC, mTLS, idempotent APIs, feature flags"],
    ["AI", "LLM document extraction, evaluation against real outcomes, cost control, OCR"],
    ["Platform, quality", "Docker, Kubernetes, ArgoCD, GitHub Actions, PostHog, Playwright"]
  ],

  also: [
    ["Side project", "Digital SAT Math, built and run end to end: <b>3,000+ signups</b> in two months."],
    ["Teaching", "Front-end project course for 12 students, Vietnam Australia Center."]
  ]
};
