import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { MarketingHeader } from "./marketing-header";
import styles from "./marketing-shell.module.css";

/**
 * Marketing shell (header + footer) from the approved redesign.
 * Pass autoAuth on shared-cache pages to resolve navigation after hydration.
 * Authentication and authorization remain server-side on protected routes.
 */
export function MarketingShell({
  children,
  activePath = "/",
  authenticated = false,
  autoAuth = false,
}: {
  children: ReactNode;
  activePath?: string;
  authenticated?: boolean;
  autoAuth?: boolean;
}) {
  return (
    <div className={styles.site}>
      <MarketingHeader activePath={activePath} initialAuthenticated={authenticated} autoAuth={autoAuth} />

      {children}

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerBrand}>
            <Link href="/" aria-label="Jobiest home">
              <Image src="/images/logo-wordmark-dark.png" alt="Jobiest" width={550} height={265} loading="lazy" sizes="144px" />
            </Link>
            <p>Truthful job applications, prepared from your experience. Approval is the default; Auto requires your opt-in.</p>
          </div>

          <div className={styles.footerLinks}>
            <div>
              <h2>Explore</h2>
              <Link href="/how-it-works">How it works</Link>
              <Link href="/tools">Free tools</Link>
              <Link href="/pricing">Pricing</Link>
              <Link href="/apply">Founding Team &amp; Partners</Link>
              <Link href="/blog">Blog</Link>
              <Link href="/about">About</Link>
              <Link href="/contact">Contact</Link>
            </div>
            <div>
              <h2>Help</h2>
              <Link href="/support">Support</Link>
              <a href="mailto:support@jobiest.com">Email support</a>
              <Link href="/templates">Templates</Link>
              <Link href="/dpa">Data Processing Addendum</Link>
              <Link href="/msa">Master Services Agreement</Link>
              <Link href="/security">Security</Link>
              <Link href="/cookies">Cookies</Link>
            </div>
          </div>
        </div>
        <div className={styles.footerInner}>
          <p className={styles.copyright}>
            © 2026 Jobiest. Approval is the default; Auto requires your opt-in.{" "}
            <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/refund">Refunds</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
