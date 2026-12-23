/**
 * Tier seam — the warren's hospitality layer (COT-86, COT-394).
 *
 * khaos-id answers "who is this?" — this module answers "how deep may they see?"
 * That separation is the ratified architecture (Option B): identity is
 * federated, authorization is per-warren. khaos-pluto copies this file.
 *
 * Core rule: A VALID SESSION IS A GUEST. The old rule "authenticated is not
 * invited" is retired: khaos-id admits an account only after Kurt's review
 * (COT-384), so the invitation has already happened there. khaos-id's own
 * level `user` counts as guest here. The owner is named by email.
 *
 * Callers only ever see getTier().
 */
import type { JWTPayload } from "jose";

export const TIERS = ["visitor", "guest", "owner"] as const;
export type Tier = (typeof TIERS)[number];

/** Parse a comma-separated env allowlist: trimmed, lowercased, empties dropped. */
export function parseAllowlist(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Resolve the tier for a set of verified claims.
 * Pass the result of getVerifiedClaims() — never unverified cookie data.
 */
export function getTier(claims: JWTPayload | null): Tier {
  if (!claims) return "visitor";
  const email =
    typeof claims.email === "string" ? claims.email.trim().toLowerCase() : null;
  const owners = parseAllowlist(process.env.KHAOS_OWNER_EMAILS);
  return email && owners.includes(email) ? "owner" : "guest";
}
