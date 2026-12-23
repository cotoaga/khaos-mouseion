import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildLoginRedirect } from "./login-redirect";

const redirectTo = (path: string, origin: string) =>
  new URL(buildLoginRedirect(path, origin)).searchParams.get("redirect_to");

describe("buildLoginRedirect — single source for the khaos-id login hop", () => {
  beforeEach(() => {
    vi.stubEnv("KHAOS_ID_LOGIN_URL", "https://login.example/login");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("sends people to the login with the page they wanted as redirect_to", () => {
    const url = new URL(
      buildLoginRedirect("/whoami", "https://khaos-mouseion.cotoaga.ai")
    );
    expect(url.origin + url.pathname).toBe("https://login.example/login");
    expect(url.searchParams.get("redirect_to")).toBe(
      "https://khaos-mouseion.cotoaga.ai/whoami"
    );
  });

  it("preserves preview origins — never rewrites to production", () => {
    const preview = "https://khaos-mouseion-git-cot52.vercel.app";
    expect(redirectTo("/whoami", preview)).toBe(`${preview}/whoami`);
  });

  it("keeps the whole query string inside redirect_to", () => {
    expect(redirectTo("/vault?a=1&b=x%20y", "https://example.com")).toBe(
      "https://example.com/vault?a=1&b=x%20y"
    );
  });

  it("never leaves our origin on a protocol-relative path", () => {
    expect(new URL(redirectTo("//evil.com", "https://example.com")!).origin).toBe(
      "https://example.com"
    );
  });

  it("falls back to the canonical khaos-id login when env is unset", () => {
    vi.stubEnv("KHAOS_ID_LOGIN_URL", undefined);
    const url = new URL(buildLoginRedirect("/x", "https://example.com"));
    expect(url.origin + url.pathname).toBe("https://id.cotoaga.ai/login");
  });
});
