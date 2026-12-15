"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons/icons";
import styles from "./marketing-shell.module.css";

const navItems = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/templates", label: "Templates" },
  { href: "/tools", label: "Free tools" },
  { href: "/pricing", label: "Pricing" },
  { href: "/blog", label: "Blog" },
  { href: "/about", label: "About" },
];

export function MarketingHeader({ activePath, initialAuthenticated, autoAuth }: { activePath: string; initialAuthenticated: boolean; autoAuth: boolean }) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  useEffect(() => {
    if (!autoAuth) return;
    const controller = new AbortController();
    fetch("/api/auth/marketing-status", { cache: "no-store", signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data: { authenticated?: boolean } | null) => { if (data) setAuthenticated(data.authenticated === true); })
      .catch(() => {});
    return () => controller.abort();
  }, [autoAuth]);
  return (
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link className={styles.logo} href={authenticated ? "/dashboard" : "/"} aria-label="Jobiest home" aria-current={activePath === "/" ? "page" : undefined}>
            <Image src="/images/logo-wordmark-light.png" alt="Jobiest" width={544} height={262} priority sizes="156px" />
          </Link>

          <nav className={styles.desktopNav} aria-label="Main navigation">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href} aria-current={activePath === item.href ? "page" : undefined}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className={styles.accountLinks}>
            {authenticated ? (
              <a className={styles.headerCta} href="/dashboard">
                Go to Dashboard
              </a>
            ) : (
              <>
                <a href="/login">Sign in</a>
                <a className={styles.headerCta} href="/signup">
                  Create free account
                </a>
              </>
            )}
          </div>

          <details className={styles.mobileMenu}>
            <summary><span>Menu</span><Icon name="chevron-down" width={18} height={18} /></summary>
            <nav aria-label="Mobile navigation">
              {navItems.map((item) => (
                <Link key={item.href} href={item.href} aria-current={activePath === item.href ? "page" : undefined}>
                  {item.label}
                </Link>
              ))}
              {authenticated ? (
                <a href="/dashboard">Go to Dashboard</a>
              ) : (
                <>
                  <a href="/login">Sign in</a>
                  <a className={styles.mobileCta} href="/signup">
                    Create free account
                  </a>
                </>
              )}
            </nav>
          </details>
        </div>
      </header>
  );
}
