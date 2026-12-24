import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getTier, parseAllowlist } from "./tiers";
import type { JWTPayload } from "jose";

function claims(email?: unknown): JWTPayload {
  return { sub: "user-1", aud: "authenticated", ...(email !== undefined ? { email } : {}) } as JWTPayload;
}

describe("parseAllowlist", () => {
  it("splits, trims, lowercases, drops empties", () => {
    expect(parseAllowlist("  Kurt@Cotoaga.de , guest@x.io ,,")).toEqual([
      "kurt@cotoaga.de",
      "guest@x.io",
    ]);
  });
  it("handles undefined and empty", () => {
    expect(parseAllowlist(undefined)).toEqual([]);
    expect(parseAllowlist("")).toEqual([]);
  });
});

describe("getTier — a valid session is a guest", () => {
  beforeEach(() => {
    vi.stubEnv("KHAOS_OWNER_EMAILS", "kurt@cotoaga.de");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("null claims → visitor (anonymous)", () => {
    expect(getTier(null)).toBe("visitor");
  });

  it("owner email → owner, case-insensitively", () => {
    expect(getTier(claims("Kurt@Cotoaga.DE"))).toBe("owner");
  });

  it("any other valid session → guest, khaos-id's level `user` included", () => {
    expect(getTier(claims("zaphod@president.gov"))).toBe("guest");
    expect(getTier({ ...claims("ford@betelgeuse.io"), app_metadata: { tier: "user" } })).toBe("guest");
  });

  it("claims without a usable email → guest, never owner", () => {
    for (const email of [undefined, 42, ""]) expect(getTier(claims(email))).toBe("guest");
  });

  it("KHAOS-Id's root is the owner, with or without the list", () => {
    expect(getTier({ ...claims("zaphod@president.gov"), tier: "root" })).toBe("owner");
    vi.stubEnv("KHAOS_OWNER_EMAILS", "");
    expect(getTier({ ...claims(), tier: "root" })).toBe("owner");
  });

  it.each([
    { tier: "user" },
    { tier: "guest" },
    { tier: "Root" },
    { tier: ["root"] },
    { role: "root" },
    { app_metadata: { tier: "root" } },
    { user_metadata: { tier: "root" } },
  ])("%j does not make an owner", (extra) => {
    expect(getTier({ ...claims("ford@betelgeuse.io"), ...extra })).toBe("guest");
  });

  it("no root claim and no owner configured → nobody is the owner", () => {
    vi.stubEnv("KHAOS_OWNER_EMAILS", "");
    expect(getTier(claims("kurt@cotoaga.de"))).toBe("guest");
    expect(getTier(claims(""))).toBe("guest");
  });
});
