import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { NextRequest } from "next/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Real cookie strings, real keys, faked fetch. The cookie reader is never mocked:
// next/headers only hands over what the request carried.
const jar = vi.hoisted(() => ({ cookies: [] as { name: string; value: string }[] }));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => jar.cookies }) }));

const PROJECT = "https://abcdref.supabase.co";
const JWKS_URL = `${PROJECT}/auth/v1/.well-known/jwks.json`;
const KEY = "sb-abcdref-auth-token";
const PROD = "https://khaos-mouseion.cotoaga.ai";
const PREVIEW = "https://khaos-mouseion-git-cot387.vercel.app";

type Keys = Awaited<ReturnType<typeof generateKeyPair>>;
let keys: Keys;
let intruder: Keys;
let fetchMock: ReturnType<typeof vi.fn>;
let consoleError: ReturnType<typeof vi.spyOn>;

async function sign(opts: { exp?: number; iss?: string; aud?: string; key?: Keys } = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ email: "someone@example.com" })
    .setProtectedHeader({ alg: "ES256", kid: "test-key" })
    .setSubject("user-uuid")
    .setIssuer(opts.iss ?? `${PROJECT}/auth/v1`)
    .setAudience(opts.aud ?? "authenticated")
    .setIssuedAt(now - 7200)
    .setExpirationTime(now + (opts.exp ?? 3600))
    .sign((opts.key ?? keys).privateKey);
}

// "ü" makes sure multi-byte characters survive the base64 path.
const session = (token: string, expiresIn = 3600) =>
  JSON.stringify({
    access_token: token,
    refresh_token: "refresh",
    token_type: "bearer",
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
    user: { id: "user-uuid", name: "Jürgen" },
  });
const b64 = (s: string) => `base64-${Buffer.from(s).toString("base64url")}`;
const whole = (value: string) => [{ name: KEY, value }];
const chunked = (value: string) => {
  const third = Math.ceil(value.length / 3);
  return [2, 0, 1].map((i) => ({
    name: `${KEY}.${i}`,
    value: value.slice(i * third, (i + 1) * third),
  }));
};

beforeAll(async () => {
  keys = await generateKeyPair("ES256", { extractable: true });
  intruder = await generateKeyPair("ES256", { extractable: true });
});

beforeEach(async () => {
  vi.resetModules();
  jar.cookies = [];
  vi.stubEnv("SUPABASE_JWKS_URL", JWKS_URL);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", PROJECT);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  vi.stubEnv("KHAOS_ID_LOGIN_URL", undefined);
  const jwk = { ...(await exportJWK(keys.publicKey)), kid: "test-key", alg: "ES256" };
  fetchMock = vi.fn(async (input: unknown) =>
    String(input) === JWKS_URL
      ? Response.json({ keys: [jwk] })
      : Response.json({ error: "unexpected" }, { status: 400 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  // Holds for every test here: the public key list is the only thing ever fetched.
  for (const [input] of fetchMock.mock.calls) expect(String(input)).toBe(JWKS_URL);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function claimsFor(cookies: { name: string; value: string }[]) {
  jar.cookies = cookies;
  const { getVerifiedClaims } = await import("./khaos-id");
  return getVerifiedClaims();
}

describe("getVerifiedClaims", () => {
  it.each([
    ["whole, plain", (s: string) => whole(s)],
    ["whole, base64-", (s: string) => whole(b64(s))],
    ["chunked, plain", (s: string) => chunked(s)],
    ["chunked, base64-", (s: string) => chunked(b64(s))],
  ])("returns the claims of a valid token (%s)", async (_, toCookies) => {
    const claims = await claimsFor(toCookies(session(await sign())));
    expect(claims?.sub).toBe("user-uuid");
    expect(claims?.email).toBe("someone@example.com");
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("returns null quietly for an expired token, fetching only the key list", async () => {
    const token = await sign({ exp: -3600 });
    expect(await claimsFor(whole(b64(session(token, -3600))))).toBeNull();
    expect(consoleError).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual([JWKS_URL]);
  });

  it.each([
    ["foreign signature", () => sign({ key: intruder })],
    ["wrong issuer", () => sign({ iss: "https://evil.example/auth/v1" })],
    ["wrong audience", () => sign({ aud: "anon" })],
  ])("returns null and logs on a tampered token (%s)", async (_, makeToken) => {
    const token = await makeToken();
    expect(await claimsFor(whole(b64(session(token))))).toBeNull();
    expect(consoleError).toHaveBeenCalledOnce();
    expect(consoleError.mock.calls[0][0]).toContain("[khaos-id]");
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(token);
  });

  it.each([
    ["no cookie", []],
    ["not json", whole("garbage")],
    ["broken base64", whole("base64-!!!")],
    ["json null", whole("null")],
    ["no access_token", whole("{}")],
    ["non-string access_token", whole('{"access_token":42}')],
    ["missing first chunk", [{ name: `${KEY}.1`, value: "x" }]],
    ["another project's cookie", [{ name: "sb-other-auth-token", value: "{}" }]],
  ])("returns null without crashing on %s", async (_, cookies) => {
    expect(await claimsFor(cookies)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("middleware", () => {
  async function run(url: string, cookies: { name: string; value: string }[] = []) {
    const { middleware } = await import("../middleware");
    const cookie = cookies.map(({ name, value }) => `${name}=${encodeURIComponent(value)}`);
    const res = await middleware(new NextRequest(url, { headers: { cookie: cookie.join("; ") } }));
    expect(res.headers.get("set-cookie")).toBeNull();
    const location = res.headers.get("location");
    return { res, login: location ? new URL(location) : null };
  }

  it.each(["/", "/pinakes", "/cyril", "/collection", "/topology", "/topology/currents", "/whoami"])(
    "leaves %s open without a login",
    async (path) => {
      expect((await run(PROD + path)).res.headers.get("x-middleware-next")).toBe("1");
    },
  );

  it.each([PROD, PREVIEW])("sends a gated path on %s to the login, query intact", async (origin) => {
    const { login } = await run(`${origin}/vault/report.pdf?a=1&b=x%20y`);
    expect(login!.origin + login!.pathname).toBe("https://id.cotoaga.ai/login");
    expect(login!.searchParams.get("redirect_to")).toBe(`${origin}/vault/report.pdf?a=1&b=x%20y`);
  });

  it("lets a valid token through a gated path", async () => {
    const { res } = await run(`${PROD}/vault`, chunked(b64(session(await sign()))));
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("redirects an expired token without refreshing it", async () => {
    const token = await sign({ exp: -3600 });
    const { login } = await run(`${PROD}/vault`, whole(b64(session(token, -3600))));
    expect(login!.searchParams.get("redirect_to")).toBe(`${PROD}/vault`);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("redirects a garbage cookie instead of crashing", async () => {
    expect((await run(`${PROD}/vault`, whole("base64-!!!"))).login).not.toBeNull();
  });
});

describe("/whoami without a login", () => {
  it.each([
    [PROD, {}, "/whoami"],
    [PREVIEW, {}, "/whoami"],
    [PROD, { a: "1", b: ["2", "3"] }, "/whoami?a=1&b=2&b=3"],
  ])("on %s with %j returns to %s", async (origin, query, expected) => {
    vi.doMock("next/headers", () => ({
      cookies: async () => ({ getAll: () => [] }),
      headers: async () => new Headers({ host: new URL(origin).host, "x-forwarded-proto": "https" }),
    }));
    const { default: WhoamiPage } = await import("../app/whoami/page");
    const thrown = await WhoamiPage({ searchParams: Promise.resolve(query) }).catch((e) => e);
    const login = new URL(thrown.digest.split(";").slice(2, -2).join(";"));
    expect(login.searchParams.get("redirect_to")).toBe(origin + expected);
  });
});
