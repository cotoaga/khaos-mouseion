import { NextResponse, type NextRequest } from 'next/server';
import { verifySessionCookies } from '@/lib/khaos-id';
import { buildLoginRedirect } from '@/lib/login-redirect';

export async function middleware(request: NextRequest) {
  const { pathname, search, origin } = request.nextUrl;

  const alwaysPublicRoutes = ['/', '/pinakes', '/pinakes.json', '/taxonomy.json', '/cyril', '/collection', '/whoami', '/topology', '/book', '/theme', '/shelf'];

  const isAlwaysPublic = alwaysPublicRoutes.some(
    route => pathname === route || pathname.startsWith(route + '/')
  );

  // Static assets are excluded by the matcher below — no dot-based bypass here.
  // `pathname.includes('.')` would let any gated route containing a dot
  // (/vault/report.pdf, /admin/v1.2/) skip auth entirely.
  if (isAlwaysPublic || pathname.startsWith('/_next')) {
    return NextResponse.next();
  }

  if (!(await verifySessionCookies(request.cookies.getAll()))) {
    return NextResponse.redirect(buildLoginRedirect(pathname + search, origin));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
