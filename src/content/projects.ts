// Profile content data, imported directly by the pages that render it.
// Copy lives in messages/*.json (Projects.*) for the site and in ./resume.ts for the PDF.

import type { ProjectType } from "@/app/app.type";

function defineProject(
  name: string,
  technologies: string[],
  duration: string,
  evidence?: ProjectType["evidence"],
  brand?: ProjectType["brand"]
): ProjectType {
  return { name, technologies, duration, evidence, brand };
}

export const projects = [
  defineProject(
    "LogiUP - Multi-tenant Logistics SaaS",
    [
      "Next.js",
      "Electron",
      "NestJS",
      "TypeScript",
      "Python",
      "PostgreSQL",
      "Redis",
      "Cloudflare R2",
      "Docker",
      "GitHub Actions"
    ],
    "Mar 2026 - Present"
  ),
  defineProject(
    "BonBon Mobility - VETC Mini App & Automotive Platform",
    [
      "Go",
      "React",
      "Next.js",
      "React Native",
      "PostgreSQL",
      "Redis",
      "PostHog",
      "Playwright"
    ],
    "Apr 2026 - Present",
    [
      {
        href: "https://www.tasco.com.vn/post/tasco-dan-dat-vong-dau-tu-500-000-usd-vao-bonbon-nen-tang-o2o-ket-noi-chu-xe-voi-mang-luoi-garage-va-trung-tam-cham-soc-xe",
        publisher: "Tasco",
        publishedAt: "2026-09-21"
      },
      {
        href: "https://genaifund.ai/2026/09/23/genai-fund-backs-bonbon-500k/",
        publisher: "GenAI Fund",
        publishedAt: "2026-09-23"
      }
    ],
    {
      href: "https://bonbon.com.vn/",
      label: "bonbon.com.vn",
      logo: "/brand/bonbon-mark.png"
    }
  ),
  {
    name: "Digital SAT Math",
    technologies: ["Next.js", "React", "React Native", "Docker", "GCP", "Directus", "Stripe"],
    duration: "Oct 2023 - Apr 2025"
  },
  {
    name: "Vietnam Australia Center",
    technologies: ["React", "Firebase", "Next.js"],
    duration: "May 2023"
  }
]
