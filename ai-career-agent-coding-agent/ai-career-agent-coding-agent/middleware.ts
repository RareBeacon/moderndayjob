import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { APP_SESSION_COOKIE, validateAppSession, touchAppSession, appSessionCookieOptions } from './lib/session';

type CookieToSet = { name: string; value: string; options: CookieOptions };

/** Pages that require an authenticated session. /verify-email is NOT here (pre-session for password signups / social gate). */
const PROTECTED = ['/dashboard', '/opportunities', '/onboarding', '/profile', '/settings', '/documents', '/applications', '/billing', '/generate', '/auto-apply', '/talent-pool', '/employer', '/admin', '/mfa-verify', '/complete-account'];
const AUTH_PAGES = ['/login', '/signup'];

function isProtected(pathname: string): boolean {
  return PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function isSocialProvider(user: {
  app_metadata?: { providers?: string[]; provider?: string; [key: string]: unknown } | null;
  identities?: Array<{ provider?: string }> | null;
}): boolean {
  const providers = user.app_metadata?.providers ?? [];
  const primary = typeof user.app_metadata?.provider === 'string' ? [user.app_metadata.provider] : [];
  const ids = user.identities?.map((i) => i.provider ?? '') ?? [];
  const all = [...providers, ...primary, ...ids];
  return all.includes('google') || all.includes('linkedin_oidc') || all.includes('linkedin');
}

async function socialGates(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  user: {
    id: string;
    app_metadata?: { providers?: string[]; provider?: string; [key: string]: unknown } | null;
    identities?: Array<{ provider?: string }> | null;
  },
): Promise<{ needsVerification: boolean; needsCompletion: boolean }> {
  if (!isSocialProvider(user)) return { needsVerification: false, needsCompletion: false };
  const { data } = await supabase
    .from('profiles')
    .select('email_verified_at, phone, password_set_at')
    .eq('user_id', user.id)
    .maybeSingle();
  const row = data as { email_verified_at: string | null; phone: string | null; password_set_at: string | null } | null;
  const verified = Boolean(row?.email_verified_at);
  return {
    needsVerification: !verified,
    needsCompletion: verified && (!row?.phone || !row?.password_set_at),
  };
}

function sessionCookieOptionsWithoutPersistence(opts: CookieOptions): CookieOptions {
  if (opts.maxAge === 0) return opts;
  const { maxAge, expires, ...rest } = opts as CookieOptions & { maxAge?: number; expires?: Date };
  return rest;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Never intercept OAuth starter or PKCE callback routes in middleware.
  if (pathname.startsWith('/auth/callback') || pathname.startsWith('/api/auth/oauth')) {
    return NextResponse.next();
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items: CookieToSet[]) => {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => {
          const sessionOpts = sessionCookieOptionsWithoutPersistence(options);
          response.cookies.set(name, value, sessionOpts);
        });
      },
    },
  });

  let user: Awaited<ReturnType<typeof supabase.auth.getUser>>['data']['user'] = null;
  try {
    ({ data: { user } } = await supabase.auth.getUser());
  } catch {
    user = null;
  }

  let appSessionValid = false;
  let appSessionRow: { id: string; user_id: string; token_hash: string; created_at: string; last_active_at: string; expires_at: string; revoked_at: string | null } | null = null;
  let appSessionReason = 'NO_CHECK';
  let preloadedSocialGates: { needsVerification: boolean; needsCompletion: boolean } | null = null;
  let preloadedAal: { currentLevel?: string | null; nextLevel?: string | null } | null = null;

  if (user && pathname !== '/verify-email') {
    const appToken = request.cookies.get(APP_SESSION_COOKIE)?.value;
    const [sessionOutcome, gatesOutcome, aalOutcome] = await Promise.all([
      (async () => {
        if (!appToken) return { valid: false as const, reason: 'NO_APP_COOKIE', row: null };
        try {
          const v = await validateAppSession({ token: appToken, userId: user.id });
          if (v.valid) return { valid: true as const, reason: 'VALID', row: v.row as any };
          const reason = (v as any).reason || 'INVALID';
          console.warn(`[middleware] appSession invalid user=${user.id.slice(0,8)} reason=${reason} path=${pathname}`);
          return { valid: false as const, reason, row: null };
        } catch (e: any) {
          const reason = `EXCEPTION:${e?.message?.slice(0,80) || 'unknown'}`;
          console.warn(`[middleware] appSession exception ${reason} path=${pathname}`);
          return { valid: false as const, reason, row: null };
        }
      })(),
      isSocialProvider(user) ? socialGates(supabase, user).catch(() => ({ needsVerification: false, needsCompletion: false })) : Promise.resolve(null),
      pathname !== '/mfa-verify'
        ? (async () => {
            try {
              const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
              return data ?? null;
            } catch {
              return null;
            }
          })()
        : Promise.resolve(null),
    ]);
    appSessionValid = sessionOutcome.valid;
    appSessionRow = sessionOutcome.row;
    appSessionReason = sessionOutcome.reason;
    preloadedSocialGates = gatesOutcome;
    preloadedAal = aalOutcome;
  } else if (!user) {
    appSessionReason = 'NO_SUPABASE_USER';
  }

  if (isProtected(pathname) && user && !appSessionValid) {
    console.warn(`[middleware] bounce to login: protected=${pathname} user=${user.id.slice(0,8)} reason=${appSessionReason} hasAppCookie=${Boolean(request.cookies.get(APP_SESSION_COOKIE)?.value)}`);
    const redirect = request.nextUrl.clone();
    redirect.pathname = '/login';
    redirect.searchParams.set('next', pathname + request.nextUrl.search);
    if (appSessionReason === 'IDLE_EXPIRED' || appSessionReason === 'ABSOLUTE_EXPIRED') {
      redirect.searchParams.set('expired', '1');
    }
    return NextResponse.redirect(redirect);
  }

  if (isProtected(pathname) && !user) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = '/login';
    redirect.searchParams.set('next', pathname + request.nextUrl.search);
    return NextResponse.redirect(redirect);
  }

  if (user && appSessionValid && appSessionRow) {
    if (appSessionRow.id?.startsWith('signed:')) {
      const refreshedToken = await touchAppSession(appSessionRow as any).catch(() => undefined);
      if (typeof refreshedToken === 'string') {
        response.cookies.set(APP_SESSION_COOKIE, refreshedToken, appSessionCookieOptions());
      }
    } else {
      void touchAppSession(appSessionRow as any).catch(() => undefined);
    }
  }

  if (user && pathname !== '/verify-email') {
    if (!isSocialProvider(user) && !user.email_confirmed_at && pathname !== '/verify-email') {
      const redirect = request.nextUrl.clone();
      redirect.pathname = '/verify-email';
      redirect.search = '';
      if (user.email) redirect.searchParams.set('email', user.email);
      return NextResponse.redirect(redirect);
    }
    if (appSessionValid) {
      const { needsVerification, needsCompletion } = preloadedSocialGates ?? (await socialGates(supabase, user));
      if (needsVerification && pathname !== '/verify-email') {
        const redirect = request.nextUrl.clone();
        redirect.pathname = '/verify-email';
        redirect.search = '';
        return NextResponse.redirect(redirect);
      }
      if (
        needsCompletion &&
        pathname !== '/complete-account' &&
        pathname !== '/verify-email' &&
        pathname !== '/mfa-verify'
      ) {
        const redirect = request.nextUrl.clone();
        redirect.pathname = '/complete-account';
        redirect.search = '';
        return NextResponse.redirect(redirect);
      }
    }
  }

  if (user && appSessionValid && pathname !== '/mfa-verify' && pathname !== '/verify-email') {
    const recoveryElevated = Boolean((appSessionRow as { mfa_recovery_verified_at?: string | null } | null)?.mfa_recovery_verified_at);
    if (preloadedAal?.nextLevel === 'aal2' && preloadedAal?.currentLevel !== 'aal2' && !recoveryElevated) {
      const redirect = request.nextUrl.clone();
      redirect.pathname = '/mfa-verify';
      redirect.search = '';
      return NextResponse.redirect(redirect);
    }
  }

  if (user && appSessionValid && AUTH_PAGES.includes(pathname)) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = '/dashboard';
    return NextResponse.redirect(redirect);
  }

  return response;
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/onboarding/:path*',
    '/profile/:path*',
    '/settings/:path*',
    '/documents/:path*',
    '/applications/:path*',
    '/billing/:path*',
    '/generate/:path*',
    '/auto-apply/:path*',
    '/talent-pool/:path*',
    '/employer/:path*',
    '/admin/:path*',
    '/login',
    '/signup',
    '/verify-email',
    '/mfa-verify',
    '/complete-account',
  ],
};
