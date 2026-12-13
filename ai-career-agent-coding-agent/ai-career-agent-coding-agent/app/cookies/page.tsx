import { LegalPage } from '@/components/site/LegalPage';
import { SITE_URL } from '@/lib/site';

export const metadata = {
  alternates: { canonical: `${SITE_URL}/cookies` },
  title: 'Cookie Policy',
  description:
    'Which cookies Jobiest sets, why each one exists, how long it lasts, and how to control them.',
};

export default function CookiesPage() {
  return (
    <LegalPage title="Cookie Policy" updated="13 December 2026">
      <p>
        This policy explains the cookies and similar technologies that Jobiest sets when you use
        jobiest.com, what each one is for, and how you can control them. It should be read together
        with our Privacy Policy and Terms of Service.
      </p>

      <h2>1. What cookies are</h2>
      <p>
        A cookie is a small text file a website stores in your browser. It can be a session cookie
        (deleted when you close the browser) or a persistent cookie (kept until it expires or you
        clear it). We also use equivalent storage such as browser <code>localStorage</code>, which is
        not sent to our servers automatically.
      </p>

      <h2>2. Cookies we use</h2>

      <h3>Strictly necessary</h3>
      <p>
        These are required for the service to function. Because they are essential to security and
        to delivering what you requested, they cannot be switched off through a consent toggle.
      </p>
      <ul>
        <li>
          <b>Authentication session</b> (<code>sb-*</code> cookies) - holds your signed-in session
          so you stay logged in between pages. Host-only, secure, and SameSite-restricted.
        </li>
        <li>
          <b>Application session</b> (<code>jobiest_app_session</code>) - server-issued session
          record used to validate your signed-in state and support sign-out across devices.
        </li>
        <li>
          <b>Device signal</b> (<code>jobiest_device</code>) - a random identifier used only for
          registration abuse prevention and risk scoring. It is not used for advertising.
        </li>
        <li>
          <b>OAuth PKCE state and verifier</b> - short-lived values that protect the Google and
          LinkedIn sign-in flow against request forgery. Set as httpOnly, SameSite cookies and
          discarded once the flow completes.
        </li>
        <li>
          <b>Security challenge cookies</b> - issued by our hosting provider&rsquo;s edge network to
          distinguish real browsers from automated attacks.
        </li>
      </ul>

      <h3>Functional</h3>
      <p>
        These remember choices you make so the product behaves consistently for you, for example
        dismissed onboarding hints and interface preferences. They contain no advertising
        identifiers.
      </p>

      <h3>Service worker cache</h3>
      <p>
        We register a service worker that caches static assets so repeat visits load faster and
        survive a flaky connection. Its cache lives in your browser and can be cleared at any time
        from your browser settings.
      </p>

      <h3>Analytics</h3>
      <p>
        We use first-party, privacy-respecting product analytics to understand which features are
        used and where people get stuck. We do not sell personal data, and we do not run third-party
        advertising or cross-site tracking pixels on jobiest.com.
      </p>

      <h2>3. Cookies we do not use</h2>
      <ul>
        <li>We do not set advertising or retargeting cookies.</li>
        <li>We do not sell or share cookie data with data brokers.</li>
        <li>We do not read your email inbox. Jobiest never requests Gmail inbox access.</li>
      </ul>

      <h2>4. Third parties that may set cookies</h2>
      <p>
        When you choose to sign in with Google or LinkedIn, those providers may set their own
        cookies under their own policies. Payment providers (Flutterwave, Paystack) set cookies only
        on their own checkout pages, not on jobiest.com. Our hosting and edge network&rsquo;s
        security cookies are strictly functional.
      </p>

      <h2>5. How to control cookies</h2>
      <p>
        You can clear or block cookies in your browser settings. Every major browser lets you view,
        delete and block cookies per site. Blocking the strictly necessary cookies above will stop
        you from signing in, so we do not recommend it while using the product.
      </p>
      <p>
        To withdraw consent for anything non-essential, clear the stored data for jobiest.com in
        your browser. For any question about this policy, email{' '}
        <a href="mailto:support@jobiest.com">support@jobiest.com</a>.
      </p>

      <h2>6. Changes</h2>
      <p>
        If we add a new category of cookie we will update this page and, where the change is
        material, tell you in the product. The &ldquo;last updated&rdquo; date above always reflects
        the current version.
      </p>
    </LegalPage>
  );
}
