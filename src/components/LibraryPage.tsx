import type { ReactNode } from 'react';
import { BookCard } from '@/components/BookCard';
import { CharacterLink } from '@/components/CharacterBar';
import SearchBox from '@/components/SearchBox';
import TesseractCanvas from '@/components/TesseractCanvas';
import { byNewest, type Book } from '@/lib/search';

/** The frame every library page shares. `headline` and `counted` make the large hero of the front. */
export function LibraryPage({ depth, headline, counted, children }: {
  depth: string; headline?: ReactNode; counted?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="library">
      <div className="mx-auto max-w-[1120px] px-5">
        <header className="flex items-baseline justify-between gap-4 py-4 border-b border-[var(--lib-line)]">
          <div className="flex flex-wrap items-baseline gap-x-5">
            <PlainLink href="/" className="link font-bold tracking-[0.22em] [font-family:var(--font-space-grotesk)]">
              KHAOS-MOUSEION
            </PlainLink>
            {depth === 'owner' && (
              <>
                <PlainLink href="/time" className="link text-xs">Time</PlainLink>
                <PlainLink href="/odd" className="link text-xs">Odd shelves</PlainLink>
              </>
            )}
          </div>
          {depth === 'visitor'
            ? <PlainLink href="?signin" className="link text-xs">Sign in</PlainLink>
            : (
              <div className="text-xs">
                <PlainLink href="/whoami" className="link">{depth}</PlainLink>
                {depth === 'owner' && (
                  <span className="muted">
                    {' · view as '}<CharacterLink as="visitor">visitor</CharacterLink>
                    {' · '}<CharacterLink as="guest">guest</CharacterLink>
                  </span>
                )}
              </div>
            )}
        </header>
        <div className={headline ? 'hero' : 'hero compact'}>
          <TesseractCanvas />
          <div>
            {headline ?? (
              <p className="mb-2 text-xl font-bold [font-family:var(--font-space-grotesk)]">
                Ask Hypatia <span className="muted">(and not Cyril)</span>
              </p>
            )}
            <SearchBox />
            {counted}
          </div>
        </div>
        <main>{children}</main>
      </div>
    </div>
  );
}

/** All works of one theme or shelf, newest first, under its definition. `total` counts the whole library. */
export function WorkList({ depth, kind, name, definition, works, total }: {
  depth: string; kind: 'theme' | 'shelf'; name: string; definition: string; works: Book[]; total: number;
}) {
  return (
    <LibraryPage depth={depth}>
      <section>
        <BackLink />
        <p><span className={`chip ${kind}`}>{kind}</span></p>
        <h1 className="mt-2 text-2xl">{name}</h1>
        <p className="mt-2 max-w-[70ch]">{definition}</p>
      </section>
      <section>
        <h2>
          {works.length} {works.length === 1 ? 'book' : 'books'}
          <small>newest first{total > works.length && ` · ${total} in the whole library`}</small>
        </h2>
        <div className="grid-books">
          {works.toSorted(byNewest).map(book => <BookCard key={book.title + book.author} book={book} />)}
        </div>
      </section>
    </LibraryPage>
  );
}

export function BackLink() {
  return <PlainLink href="/" className="link mb-3 inline-block text-xs">← Library</PlainLink>;
}

/**
 * A document navigation, for every way back to the front. Next 16.2.4 files a front page that was
 * loaded as `/?q=scrum` under `/`, so a client-side move to `/` would bring the old query back.
 */
export function PlainLink({ href, className, children }: {
  href: string; className: string; children: ReactNode;
}) {
  return <a href={href} className={className}>{children}</a>;
}
