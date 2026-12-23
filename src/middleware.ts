import { NextResponse, type NextRequest } from 'next/server';
import visitorSlugs from '@/generated/visitor-slugs.json';
import { verifySessionCookies } from '@/lib/khaos-id';
import { buildLoginRedirect } from '@/lib/login-redirect';
import { CATEGORIES, THEMES } from '@/lib/taxonomy';
import { getTier } from '@/lib/tiers';

/**
 * The one gate (COT-394). It reads the depth off the verified token and rewrites the public
 * address to that depth's prerendered page or catalog under /depth. Nothing else may choose.
 */
const PREFIX = 'depth';
const SAME_FOR_ALL = /^\/(?:taxonomy\.json|cyril|_next\/image|_next\/static\/.+)$/;
const OWNER_ONLY = ['/pinakes', '/topology', '/collection', '/time', '/odd'];

const openBooks = new Set<string>(visitorSlugs);
const shelves = new Set(Object.values(CATEGORIES).flatMap(shelf => Object.keys(shelf)));

const under = (pathname: string, routes: string[]) =>
  routes.some(route => pathname === route || pathname.startsWith(route + '/'));

/** Decoded until nothing changes, so no spelling of the prefix slips by. Null when malformed. */
function decoded(pathname: string): string | null {
  try {
    for (let before = ''; before !== pathname; ) [before, pathname] = [pathname, decodeURIComponent(pathname)];
    return pathname;
  } catch {
    return null;
  }
}

/** The address below a depth, built from known names only. Null when the library has no such address. */
function libraryPath(pathname: string): string | null {
  if (pathname === '/') return '';
  if (pathname === '/pinakes.json') return pathname;
  const [, kind, name, ...rest] = pathname.split('/');
  if (!name || rest.length) return null;
  const known =
    (kind === 'book' && /^[a-z0-9-]+$/.test(name)) ||
    (kind === 'theme' && Object.hasOwn(THEMES, name)) ||
    (kind === 'shelf' && shelves.has(name));
  return known ? `/${kind}/${encodeURIComponent(name)}` : null;
}

/** True for the internal prefix in any spelling, and for every address that climbs with `..`. */
const isOffLimits = (plain: string) =>
  plain.toLowerCase().split(/[\\/]/).some(segment => segment === PREFIX || segment === '..');

const notFound = (request: NextRequest) => NextResponse.rewrite(new URL('/not-found', request.nextUrl.origin));

/** `?as=visitor|guest` sets the character, any other value ends it. Back to the same address. */
function switchCharacter(request: NextRequest) {
  const url = request.nextUrl.clone();
  const as = url.searchParams.get('as');
  url.searchParams.delete('as');
  const response = NextResponse.redirect(url);
  // Readable by the page: the bar shows itself by it.
  const cookie = { path: '/', sameSite: 'lax', secure: true } as const;
  if (as === 'visitor' || as === 'guest') response.cookies.set('mouseion-as', as, cookie);
  else response.cookies.set('mouseion-as', '', { ...cookie, maxAge: 0 });
  return response;
}

/** `plain` is the decoded address and has passed the guard. Every comparison uses it. */
async function answer(request: NextRequest, plain: string): Promise<NextResponse> {
  const { pathname, search, searchParams, origin } = request.nextUrl;
  // Only the search text travels on: no other parameter can reach the internal route.
  const rewrite = (path: string) => {
    const url = new URL(path, origin);
    const query = searchParams.get('q');
    if (query) url.searchParams.set('q', query);
    return NextResponse.rewrite(url);
  };

  const claims = await verifySessionCookies(request.cookies.getAll());
  const tier = getTier(claims);

  // The owner may walk in character (COT-397). Only ever downwards, and only read for him.
  if (tier === 'owner' && searchParams.has('as')) return switchCharacter(request);
  const character = tier === 'owner' ? request.cookies.get('mouseion-as')?.value : undefined;
  const depth = character === 'visitor' || character === 'guest' ? character : tier;

  // `?signin` is the link on the page: it leads to the login and back to this address.
  if (depth === 'visitor' && searchParams.has('signin')) {
    return NextResponse.redirect(buildLoginRedirect(pathname, origin));
  }
  if (under(plain, OWNER_ONLY)) {
    if (depth === 'owner') return NextResponse.next();
    return depth === 'visitor' ? rewrite(`/${PREFIX}/closed`) : notFound(request);
  }
  if (plain === '/' || under(plain, ['/pinakes.json', '/book', '/theme', '/shelf'])) {
    const path = libraryPath(plain);
    if (path === null) return notFound(request);
    if (depth === 'visitor' && path.startsWith('/book/') && !openBooks.has(path.slice(6))) {
      return rewrite(`/${PREFIX}/closed`);
    }
    return rewrite(`/${PREFIX}/${depth}${path}`);
  }
  // /whoami sends people without a session to the login itself.
  if (under(plain, ['/whoami']) || depth === 'owner') return NextResponse.next();
  // Closed by default: an address the gate does not know, such as a page's segment file.
  if (depth === 'guest') return notFound(request);
  return NextResponse.redirect(buildLoginRedirect(pathname + search, origin));
}

export async function middleware(request: NextRequest) {
  // The guard comes first, for every request. Nothing may pass before it.
  const plain = decoded(request.nextUrl.pathname);
  const blocked = plain === null || isOffLimits(plain);
  if (!blocked && SAME_FOR_ALL.test(plain)) return NextResponse.next();
  const response = blocked ? notFound(request) : await answer(request, plain);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    // The prefix again, without the exceptions for static files.
    '/depth/:path*',
    // And every address that could climb out of an exception: `..`, `%` or a backslash anywhere.
    '/(.*(?:\\.\\.|%|\\\\).*)',
  ],
};
