import type { Metadata } from 'next';
import { BackLink, LibraryPage, PlainLink } from '@/components/LibraryPage';

export const metadata: Metadata = { title: 'Closed shelf — KHAOS-Mouseion', robots: { index: false } };

/** One page for every address a visitor may not open. It never says whether the address exists. */
export default function ClosedPage() {
  return (
    <LibraryPage depth="visitor">
      <section>
        <BackLink />
        <h1 className="text-2xl">This shelf opens after sign-in</h1>
        <p className="mt-2 max-w-[70ch]">
          Hypatia keeps one shelf open to everyone and the rest for guests of the house.{' '}
          <PlainLink href="?signin" className="link">Sign in with your KHAOS-Id</PlainLink> and you come back to
          this address.
        </p>
      </section>
    </LibraryPage>
  );
}
