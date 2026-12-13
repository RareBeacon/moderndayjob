import { LegalPage } from '@/components/site/LegalPage';
import { SITE_URL } from '@/lib/site';

export const metadata = {
  alternates: { canonical: `${SITE_URL}/security` },
  title: 'Security at Jobiest',
  description:
    'How Jobiest protects your account, your documents and your data: encryption, access control, application security and disclosure policy.',
};

export default function SecurityPage() {
  return (
    <LegalPage title="Security at Jobiest" kicker="Trust" updated="13 December 2026">
      <p>
        Jobiest handles sensitive career data: your work history, your contact details and the
        documents you send to employers. This page describes, in plain terms, the controls that
        protect them. We would rather tell you exactly what we do than make vague claims.
      </p>

      <h2>1. Encryption in transit and at rest</h2>
      <ul>
        <li>All traffic is served over TLS 1.3 with HSTS enabled, so plain HTTP is refused.</li>
        <li>Data is encrypted at rest in our managed PostgreSQL database and object storage.</li>
        <li>
          Provider API keys you store in the product are encrypted with AES-256-GCM under a
          server-only master key. They are never rendered back to the browser and never written to
          logs.
        </li>
      </ul>

      <h2>2. Authentication and sessions</h2>
      <ul>
        <li>Passwords are hashed by our identity provider; we never store plaintext passwords.</li>
        <li>Email addresses must be verified before an account becomes usable.</li>
        <li>
          OAuth sign-in (Google, LinkedIn) uses the PKCE flow with httpOnly, SameSite context and
          verifier cookies to prevent request forgery and code interception.
        </li>
        <li>
          Sessions are server-validated and expire; signing out invalidates the session record so a
          stolen cookie stops working.
        </li>
        <li>Multi-factor authentication and single-use recovery codes are available.</li>
      </ul>

      <h2>3. Access control</h2>
      <ul>
        <li>
          Every table in the database enforces row-level security, so one account cannot read
          another account&rsquo;s rows even if an application bug were introduced.
        </li>
        <li>
          Every privileged operation is authorised on the server. The browser is never trusted for
          user identity, plan, price, role or entitlement state.
        </li>
        <li>Administrative access is role-gated and every admin action is written to an audit log.</li>
      </ul>

      <h2>4. Application security</h2>
      <ul>
        <li>
          A strict Content-Security-Policy, <code>X-Frame-Options: DENY</code>, nosniff,
          cross-origin isolation and a locked-down Permissions-Policy are served on every response.
        </li>
        <li>
          All user-supplied content is treated as untrusted and escaped on output; document exports
          are generated server-side.
        </li>
        <li>Public endpoints are rate-limited, and abuse signals feed a registration risk score.</li>
        <li>
          Automated submission to employer portals runs in an isolated browser worker with no
          database credentials. It enforces an SSRF guard, a domain allowlist and a kill switch,
          and it never submits without your explicit approval unless you enable Auto yourself.
        </li>
      </ul>

      <h2>5. Change management</h2>
      <ul>
        <li>
          Every change is type-checked, unit and integration tested, dependency-audited and
          secret-scanned before it reaches production.
        </li>
        <li>Production deploys are traceable to a specific commit and verified after release.</li>
        <li>Database changes are forward-only, additive and reviewed before execution.</li>
      </ul>

      <h2>6. What we will never do</h2>
      <ul>
        <li>We will never ask you for your email inbox password or request Gmail inbox access.</li>
        <li>We will never sell your personal data.</li>
        <li>
          We will never fabricate experience on your behalf. The product blocks unsupported
          employers, schools and credentials rather than inventing them.
        </li>
      </ul>

      <h2>7. Reporting a vulnerability</h2>
      <p>
        If you believe you have found a security issue, please email{' '}
        <a href="mailto:support@jobiest.com">support@jobiest.com</a> with enough detail to reproduce
        it. Please do not test against other people&rsquo;s accounts, run destructive tests, or
        publicly disclose an unresolved issue. We acknowledge reports promptly, keep you updated and
        credit researchers who ask to be credited.
      </p>

      <h2>8. Incident response</h2>
      <p>
        If we confirm a breach affecting your personal data, we will notify affected users without
        undue delay and, where required, the relevant regulator, describing what happened, what data
        was involved and what we are doing about it.
      </p>
    </LegalPage>
  );
}
