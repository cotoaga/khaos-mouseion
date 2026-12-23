import { createRemoteJWKSet, jwtVerify, errors as joseErrors, type JWTPayload } from "jose";
import { cookies } from "next/headers";

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
function getJWKS() {
  if (!jwks) jwks = createRemoteJWKSet(new URL(process.env.SUPABASE_JWKS_URL!));
  return jwks;
}

// Supabase mints tokens with iss = https://<project>.supabase.co/auth/v1 —
// derive it from the JWKS URL so siblings repoint one env var, not two.
function getExpectedIssuer(): string {
  return process.env.SUPABASE_JWKS_URL!.replace(/\/\.well-known\/jwks\.json$/, "");
}

type CookieLike = { name: string; value: string };

// Mouseion only READS the KHAOS-Id cookie. Never getSession/getUser/refreshSession
// on it: a refresh rotates the refresh token, and only KHAOS-Id can store the new
// one (COT-387). Same cookie format as @supabase/ssr: sb-<project-ref>-auth-token,
// whole or chunked .0, .1, …, optionally base64url behind a "base64-" prefix.
function readAccessToken(cookieList: CookieLike[]): string | null {
  try {
    const ref = new URL(process.env.SUPABASE_JWKS_URL!).hostname.split(".")[0];
    const key = `sb-${ref}-auth-token`;
    const values = new Map(cookieList.map(({ name, value }) => [name, value]));
    let raw = values.get(key) ?? "";
    if (!raw) {
      for (let i = 0; values.get(`${key}.${i}`); i++) raw += values.get(`${key}.${i}`);
    }
    if (raw.startsWith("base64-")) {
      const binary = atob(raw.slice(7).replace(/-/g, "+").replace(/_/g, "/"));
      raw = new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
    }
    const token = JSON.parse(raw)?.access_token;
    return typeof token === "string" && token ? token : null;
  } catch {
    return null;
  }
}

export async function getVerifiedClaims(): Promise<JWTPayload | null> {
  return verifySessionCookies((await cookies()).getAll());
}

// Same check for the middleware, which reads cookies off the request.
export async function verifySessionCookies(cookieList: CookieLike[]): Promise<JWTPayload | null> {
  const token = readAccessToken(cookieList);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJWKS(), {
      audience: "authenticated",
      issuer: getExpectedIssuer(),
    });
    return payload;
  } catch (err) {
    // Contract (khaos-id seam — siblings copy this):
    // • Expired token → routine, quiet null; caller redirects to login.
    // • Any other failure (signature, issuer, audience, JWKS) → attack
    //   indicator or misconfig: log loudly, still return null. Users never
    //   500; the log drain carries the alarm.
    if (!(err instanceof joseErrors.JWTExpired)) {
      console.error(
        "[khaos-id] JWT verification failed — possible tampered token:",
        err instanceof Error ? `${err.name}: ${err.message}` : err,
      );
    }
    return null;
  }
}
