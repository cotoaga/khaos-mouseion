'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { BookCard, Chip } from '@/components/BookCard';
import { fetchCatalog, fold, searchBooks, type Catalog } from '@/lib/search';

const SHOWN = 60;

/** Search results while there is a query, `children` otherwise. */
export default function SearchResults({ children }: { children: ReactNode }) {
  const query = (useSearchParams().get('q') ?? '').trim();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!query || catalog) return;
    fetchCatalog().then(setCatalog, () => setFailed(true));
  }, [query, catalog]);

  const hits = useMemo(() => (catalog ? searchBooks(catalog.books, query) : []), [catalog, query]);

  if (!query) return children;
  if (!catalog) {
    return (
      <section>
        <p className="muted" role="status">
          {failed ? 'The catalog did not load. Reload the page to try again.' : 'Loading the catalog…'}
        </p>
      </section>
    );
  }
  const named = (names: string[]) => names.filter(name => fold(name).includes(fold(query)));
  const themes = named(catalog.facets.themes), shelves = named(catalog.facets.categories);
  return (
    <section>
      <h2 role="status">
        {hits.length} {hits.length === 1 ? 'book' : 'books'}
        <small>title matches first, then newest</small>
      </h2>
      {themes.length + shelves.length > 0 && (
        <div className="chips mb-4">
          {themes.map(name => <Chip key={name} kind="theme" name={name} />)}
          {shelves.map(name => <Chip key={name} kind="shelf" name={name} />)}
        </div>
      )}
      <div className="grid-books">
        {hits.slice(0, SHOWN).map(book => <BookCard key={book.title + book.author} book={book} />)}
      </div>
      {hits.length > SHOWN && <p className="muted mt-4">Showing the first {SHOWN}. Add a word to narrow it down.</p>}
      {!hits.length && (
        <p className="muted">
          Nothing on these shelves matches. Try an author, a theme such as “complexity”, or a shelf such as “Space Opera”.
        </p>
      )}
    </section>
  );
}
