# KHAOS-Mouseion — Standing Tactical Calibration

**Aesthetic:** Klein Bottle Green (`#00A86B`) + Deep Space Blue (`#0088FF`) on near-absolute-zero black (`#0A0A0A`). Sharp edges. This is Cotoaga.AI — not the rounded Cotoaga.NET legacy.

**Linear:** Team `CotoagaDotNet`. Issues are source of truth for work state. Pre-push summary as a Linear comment on the active issue before every push.

---

## Surgical Discipline

Every changed line traces to the active directive. No drive-by refactors. No comment massage. No "while I'm here" cleanup. If something unrelated needs fixing, open a Linear comment on the active issue — don't fix it in this commit.

## Orphan Rules

Remove only imports/symbols YOUR changes orphaned. Pre-existing dead code: flag in a Linear comment, never delete.

## Atomic Commits

Conventional format: `feat|fix|refactor|docs|chore(scope): description`. One concern per commit. No omnibus commits. Pre-push summary in Linear comment on the active issue.

## No Drive-By Abstractions

Do not extract until the second use case lands. No premature interfaces. No speculative generality. Three similar lines beats a premature abstraction.

## Test Discipline

Tests live with their feature. No zero-test green theater. If no test suite exists at the time of a feature commit, the feature commit creates meaningful tests for that feature.

## Avoid Unless Justified

- Microservices for small teams
- Kubernetes for everything
- Event sourcing everywhere
- Abstraction before second use case

## Stack

Next.js App Router · TypeScript · Tailwind · Supabase SSR (`lib/supabase/`) · Vercel

Deploy target: `khaos-mouseion.cotoaga.ai`

## Seed Pins

Canonical source: `../khaos-seeds/` (clone `cotoaga/khaos-seeds` alongside this repo).

- **Style Seed:** v2.1 — `../khaos-seeds/seed-style.md`. Layer 1–3 foundation + brand chapters. Apply via brand-axis decision (parked, Q1).
- **Multiverse Seed:** v1.0 — `../khaos-seeds/seed-multiverse.md`. Layer 0 (Kydroon) + Layer 4 (Cognitive Sovereignty). Doctrine reference; read once, consulted rarely.

Bumping a pinned seed version is an ADR, not a passive sync (see `docs/adr/` when the first one lands).

## Federated Identity (Architecture B)

Mouseion does **not** own identity. The seam is `khaos-id` (ADR-0001). Two rules:

- **No local users/profiles/accounts table.** Per-user data joins to `sub` (UUID) only. If you find yourself reaching for one, stop.
- **JWT in httpOnly cookie only.** KHAOS-Id alone writes and refreshes the cookie; Mouseion only reads it. Never call `getSession()`, `getUser()` or `refreshSession()` on it. Browser JS never sees tokens. Verification: `lib/khaos-id.ts` → `getVerifiedClaims()` against `SUPABASE_JWKS_URL`. Unauthenticated visitors to gated routes redirect to `id.cotoaga.ai/login`.

## Boundaries

Direct production DDL/DML against Supabase is Dev-session or Kurt territory only. Knight fences never include `supabase db query --linked`, `apply_migration`, or any direct write against the production database. Migration files land in `supabase/migrations/` inside the same commit as their code; Dev applies them post-merge and verifies via `execute_sql`.

Prod DB is read-only for you. If the task seems to require prod DDL/DML, comment and stop.
