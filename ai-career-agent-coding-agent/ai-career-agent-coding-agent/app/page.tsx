import type { Metadata } from "next";
import { websiteJsonLd, organizationJsonLd } from "@/lib/seo";
import { marketingMetadata } from "@/components/marketing/metadata";
import "./jobiest-exact.css";
import HomeClient from "./HomeClient";

export const metadata: Metadata = marketingMetadata({
  title: "Jobiest - Tailored CVs, cover letters, and controlled job applications",
  description: "Build your career profile once, paste any job link, and get a truthful CV and cover letter tailored from your real experience.",
  path: "/",
});

/**
 * Rendering contract (performance fix 2026-12-13):
 *
 * This page MUST stay static. Awaiting `searchParams` here forced Next.js to
 * render the homepage dynamically on every request, so Vercel could never
 * cache it (cache-control: private, no-store, x-vercel-cache: MISS) and every
 * visitor paid full server render cost.
 *
 * The OAuth return handling (`?code=`, `?error=`, `?error_code=`) is already
 * implemented client-side in HomeClient's mount effect, which inspects
 * window.location.search and forwards to /auth/callback. That is the correct
 * layer for it: the homepage is deliberately excluded from middleware (see
 * tests/middleware-routing.test.ts and the middleware matcher), so the
 * redirect has to happen in the browser anyway.
 */
export const dynamic = 'force-static';
export const revalidate = 300;

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd()) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd()) }} />
      <HomeClient />
    </>
  );
}
