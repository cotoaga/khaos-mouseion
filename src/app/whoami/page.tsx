import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { getVerifiedClaims } from "@/lib/khaos-id";
import { getTier } from "@/lib/tiers";
import { buildLoginRedirect } from "@/lib/login-redirect";

export const dynamic = "force-dynamic";

function formatValue(value: unknown): string {
  if (value === undefined || value === null) return "—";
  if (typeof value === "number") return String(value);
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default async function WhoamiPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const claims = await getVerifiedClaims();
  if (!claims) {
    // Origin from the live request — preview deploys must round-trip to
    // themselves, not to the canonical production domain.
    const h = await headers();
    const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
    const query = new URLSearchParams(
      Object.entries(await searchParams).flatMap(([key, value]) =>
        [value ?? []].flat().map((v) => [key, v]),
      ),
    ).toString();
    redirect(buildLoginRedirect(query ? `/whoami?${query}` : "/whoami", origin));
  }

  const expIso =
    typeof claims.exp === "number"
      ? new Date(claims.exp * 1000).toISOString()
      : "—";

  // The real owner is answered here; the character is only mentioned (COT-397).
  const tier = getTier(claims);
  const character = tier === "owner" ? (await cookies()).get("mouseion-as")?.value : undefined;

  const rows: Array<[string, string]> = [
    ["sub", formatValue(claims.sub)],
    ["email", formatValue(claims.email)],
    ["KHAOS-Id level", claims.tier === undefined ? "none" : formatValue(claims.tier)],
    ["depth", tier],
    ["iss", formatValue(claims.iss)],
    ["exp", `${formatValue(claims.exp)} (${expIso})`],
  ];

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-6 py-16">
      <header className="space-y-2">
        <h1
          className="text-3xl font-semibold uppercase tracking-[0.18em]"
          style={{ color: "var(--green)", fontFamily: "var(--font-space-grotesk)" }}
        >
          /whoami
        </h1>
        <p
          className="text-sm"
          style={{ color: "var(--grey-light)", fontFamily: "var(--font-inter)" }}
        >
          Federated identity from khaos-id. Verified locally against the JWKS
          endpoint — no round-trip to khaos-id required.
        </p>
      </header>

      <p
        className="text-sm"
        style={{ fontFamily: "var(--font-inter)" }}
      >
        <span style={{ color: "var(--green)", fontWeight: 600 }}>
          Signature verified
        </span>{" "}
        <span style={{ color: "var(--grey-light)" }}>
          against <code style={{ fontFamily: "var(--font-mono)" }}>
            {process.env.SUPABASE_JWKS_URL}
          </code>
          .
        </span>
      </p>

      <dl
        className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-2 text-sm"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt style={{ color: "var(--grey-light)" }}>{label}</dt>
            <dd className="break-all" style={{ color: "var(--white)" }}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {(character === "visitor" || character === "guest") && (
        <p className="text-sm" style={{ color: "#EB9929", fontFamily: "var(--font-mono)" }}>
          depth owner, viewing as {character}
        </p>
      )}
    </main>
  );
}
