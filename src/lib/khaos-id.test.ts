import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { NextRequest } from "next/server";
import { getRewrittenUrl, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import visitorSlugs from "@/generated/visitor-slugs.json";
import { config } from "../middleware";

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

async function sign(opts: { email?: string; exp?: number; iss?: string; aud?: string; key?: Keys } = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ email: opts.email ?? "someone@example.com" })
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
  vi.stubEnv("KHAOS_OWNER_EMAILS", "owner@example.com");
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

  it.each(["/cyril", "/taxonomy.json", "/whoami"])(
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

  it("lets the owner's token through a gated path", async () => {
    const token = await sign({ email: "owner@example.com" });
    const { res } = await run(`${PROD}/vault`, chunked(b64(session(token))));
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

describe("the depth", () => {
  const OPEN_BOOK = `/book/${visitorSlugs[0]}`;
  const HIDDEN_BOOK = "/book/no-visitor-may-open-this";

  /** Where the gate leads: a rewritten path, `next`, or `login → <return address>`. */
  async function lead(path: string, cookies: { name: string; value: string }[] = [], headers = {}) {
    const { middleware } = await import("../middleware");
    const cookie = cookies.map(({ name, value }) => `${name}=${encodeURIComponent(value)}`).join("; ");
    const res = await middleware(new NextRequest(PROD + path, { headers: { ...headers, cookie } }));
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const location = res.headers.get("location");
    if (location) return `login → ${new URL(location).searchParams.get("redirect_to")!.slice(PROD.length)}`;
    const rewritten = getRewrittenUrl(res);
    return rewritten ? rewritten.replace(PROD, "") : "next";
  }
  const as = async (email: string, opts = {}) => whole(b64(session(await sign({ email, ...opts }))));

  it.each([
    ["no cookie", async () => [], "visitor"],
    ["a garbage cookie", async () => whole("base64-!!!"), "visitor"],
    ["an expired owner token", () => as("owner@example.com", { exp: -3600 }), "visitor"],
    ["a forged owner token", () => as("owner@example.com", { key: intruder }), "visitor"],
    ["a valid token", () => as("someone@example.com"), "guest"],
    ["the owner's token", () => as("owner@example.com"), "owner"],
    ["the owner's email in another case", () => as("Owner@Example.COM"), "owner"],
  ])("%s decides it for every library address", async (_, cookies, depth) => {
    const jar = await cookies();
    for (const path of ["/pinakes.json", OPEN_BOOK, "/theme/lean", "/shelf/Agile%20%26%20Lean"]) {
      expect(await lead(path, jar)).toBe(`/depth/${depth}${path}`);
    }
    expect(await lead("/", jar)).toBe(`/depth/${depth}`);
    expect(await lead(HIDDEN_BOOK, jar)).toBe(depth === "visitor" ? "/depth/closed" : `/depth/${depth}${HIDDEN_BOOK}`);
    for (const path of ["/pinakes", "/topology", "/topology/currents", "/collection", "/time", "/odd", "/%74ime", "/%6fdd"]) {
      expect(await lead(path, jar)).toBe({ visitor: "/depth/closed", guest: "/not-found", owner: "next" }[depth]);
    }
  });

  it("closes an address it does not know to everyone but the owner", async () => {
    const [guest, owner] = [await as("someone@example.com"), await as("owner@example.com")];
    for (const path of ["/pinakes.segments/_full.segment.rsc", "/topology.segments/x", "/collection.txt", "/anything"]) {
      expect(await lead(path, guest), path).toBe("/not-found");
      expect(await lead(path, owner), path).toBe("next");
      expect(await lead(path), path).toBe(`login → ${path}`);
    }
    expect(await lead("/whoami", guest)).toBe("next");
  });

  it("gives a guest no segment file of the owner's pages", async () => {
    const guest = await as("someone@example.com");
    for (const path of ["/time.segments/_full.segment.rsc", "/odd.segments/_full.segment.rsc"]) {
      expect(await lead(path, guest), path).toBe("/not-found");
    }
  });

  it("answers 404 for the internal prefix, however it is spelled, to everyone", async () => {
    for (const jar of [[], await as("someone@example.com"), await as("owner@example.com")]) {
      for (const path of [
        "/depth", "/depth/owner", "/depth/owner/pinakes.json", "/depth/closed", "/depth/owner/x.png", "//depth/owner",
        "/%64epth/owner", "/%2564epth/owner", "/DEPTH/owner", "/x/..%2fdepth%2fowner", "/x%5cdepth/owner", "/%",
        "/book/..%2f..%2fdepth%2fowner", "/depth/owner.rsc", "/depth/owner.segments/_tree.segment.rsc",
      ]) expect(await lead(path, jar), path).toBe("/not-found");
    }
  });

  // Layer 2: addresses that start like a public one and climb out. Some never reached the guard.
  const climbs = ["/_next", "/cyril", "/taxonomy.json", "/favicon.ico", "/_next/static/x", "/_next/image/x"].flatMap(
    (start) => ["%2f", "%5c", "%252f", "%255c"].flatMap((slash) =>
      ["..", "%2e%2e"].map((up) => `${start}/${[up, up, "depth", "owner", "pinakes.json"].join(slash)}`)),
  );

  it("exempts no address from the guard", async () => {
    for (const jar of [[], await as("someone@example.com"), await as("owner@example.com")]) {
      for (const path of climbs) {
        expect(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: path }), path).toBe(true);
        expect(await lead(path, jar), path).toBe("/not-found");
      }
      for (const path of ["/cyril/x", "/taxonomy.json/x", "/_next/x", "/cyril/..%2fpinakes"]) {
        expect(await lead(path, jar), path).not.toMatch(/^\/depth\/(guest|owner)/);
      }
    }
    expect(await lead("/%70inakes", await as("someone@example.com"))).toBe("/not-found");
  });

  it("still lets what is the same for all pass untouched", async () => {
    const { middleware } = await import("../middleware");
    for (const path of ["/cyril", "/taxonomy.json", "/_next/image", "/_next/static/chunks/a.js"]) {
      const res = await middleware(new NextRequest(PROD + path));
      expect(res.headers.get("x-middleware-next"), path).toBe("1");
      expect(res.headers.get("cache-control"), path).toBeNull();
    }
  });

  it("lets nothing in the request but the token choose", async () => {
    const headers = { "x-depth": "owner", "x-middleware-rewrite": "/depth/owner" };
    const jar = [{ name: "depth", value: "owner" }, { name: "khaos_visitor", value: "x" }];
    expect(await lead("/?depth=owner&nxtPdepth=owner&q=lean", jar, headers)).toBe("/depth/visitor?q=lean");
  });

  it("answers 404 for an address the library does not have", async () => {
    for (const path of ["/book", "/theme/nonsense", "/shelf/constructor", "/theme/lean/x", "/pinakes.json/x"]) {
      expect(await lead(path), path).toBe("/not-found");
    }
  });

  it("leads the sign-in link to the login and back to the same address", async () => {
    expect(await lead(`${HIDDEN_BOOK}?signin`)).toBe(`login → ${HIDDEN_BOOK}`);
    expect(await lead("/?signin")).toBe("login → /");
    expect(await lead("/?signin", await as("someone@example.com"))).toBe("/depth/guest");
  });

  it("runs on every address that could hold a library page", () => {
    const covered = (url: string) => unstable_doesMiddlewareMatch({ config, nextConfig: {}, url });
    for (const url of ["/", "/pinakes.json", OPEN_BOOK, "/depth/owner/x.png", "/depth/owner/pinakes.json"]) {
      expect(covered(url), url).toBe(true);
    }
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
