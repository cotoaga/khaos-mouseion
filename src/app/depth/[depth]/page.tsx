import { Suspense } from 'react';
import Link from 'next/link';
import { BookCard } from '@/components/BookCard';
import { LibraryPage, PlainLink } from '@/components/LibraryPage';
import SearchResults from '@/components/SearchResults';
import { libraryOf, shelfDefinitions, themeDefinitions } from '@/lib/library';
import { byNewest, type Book } from '@/lib/search';

const LATEST = 14;

const cards = (books: Book[]) => books.map(book => <BookCard key={book.title + book.author} book={book} />);

/** Every theme or shelf with its definition and its count over the whole library. */
function MapOf({ kind, names, definitions, counts }: {
  kind: 'theme' | 'shelf'; names: string[]; definitions: Record<string, string>; counts: Record<string, number>;
}) {
  return (
    <section>
      <h2>{names.length} {kind === 'theme' ? 'themes' : 'shelves'}</h2>
      <div className="grid-books">
        {names.map(name => (
          <Link key={name} href={`/${kind}/${encodeURIComponent(name)}`} prefetch={false} className="card">
            <b>{name}</b>
            <span className="muted">{definitions[name]}</span>
            <span className="mono">{counts[name]} {counts[name] === 1 ? 'work' : 'works'}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function Home({ params }: { params: Promise<{ depth: string }> }) {
  const { depth } = await params;
  const { books, categories, dated, themes, totals } = libraryOf(depth);
  const newestFirst = books.toSorted(byNewest);
  const [first, last] = [newestFirst[newestFirst.length - 1], newestFirst[0]].map(b => b.read?.slice(0, 4));
  const shelves = dated ? (
    <section>
      <h2>Latest arrivals<small>open one and follow its neighbours</small></h2>
      <div className="row-books">{cards(newestFirst.slice(0, LATEST))}</div>
    </section>
  ) : (
    <>
      {books.length < totals.works && (
        <section>
          <h2>The open shelf<small>{books.length} works held both as Kindle and as Audible</small></h2>
          <div className="row-books">{cards(newestFirst)}</div>
        </section>
      )}
      <MapOf kind="theme" names={themes} definitions={themeDefinitions} counts={totals.themes} />
      <MapOf kind="shelf" names={categories} definitions={shelfDefinitions} counts={totals.categories} />
    </>
  );
  return (
    <LibraryPage
      depth={depth}
      headline={
        <>
          <h1 className="mb-3 text-[clamp(26px,4.2vw,44px)]">
            Ask Hypatia <span className="muted">(and not Cyril)</span>
          </h1>
          <p className="muted mb-4 max-w-[46ch]">
            A physical shelf gives a book two neighbours. Here every book has neighbours in every direction:
            what it is about, {dated ? 'when it arrived' : 'who wrote it'}, what else was written in its time.
          </p>
        </>
      }
      counted={
        <p className="mono mt-3">
          {totals.works.toLocaleString('en')} works · {dated && `bought ${first} to ${last} · `}{themes.length} themes ·{' '}
          {categories.length} shelves
        </p>
      }
    >
      <Suspense fallback={shelves}>
        <SearchResults>{shelves}</SearchResults>
      </Suspense>
      {dated && (
        <footer className="muted border-t border-[var(--lib-line)] py-7 text-[13px]">
          Older views: <PlainLink href="/pinakes" className="link">Pinakes</PlainLink> ·{' '}
          <PlainLink href="/topology" className="link">Topology</PlainLink>
        </footer>
      )}
    </LibraryPage>
  );
}
