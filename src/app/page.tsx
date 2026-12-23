import { Suspense } from 'react';
import { BookCard } from '@/components/BookCard';
import { LibraryPage, PlainLink } from '@/components/LibraryPage';
import SearchResults from '@/components/SearchResults';
import { books, categories, themes } from '@/lib/library';
import { byNewest } from '@/lib/search';

const LATEST = 14;

export default function Home() {
  const newestFirst = books.toSorted(byNewest);
  const [first, last] = [newestFirst[newestFirst.length - 1], newestFirst[0]].map(b => b.read.slice(0, 4));
  const latest = (
    <section>
      <h2>Latest arrivals<small>open one and follow its neighbours</small></h2>
      <div className="row-books">
        {newestFirst.slice(0, LATEST).map(book => <BookCard key={book.title + book.author} book={book} />)}
      </div>
    </section>
  );
  return (
    <LibraryPage
      headline={
        <>
          <h1 className="mb-3 text-[clamp(26px,4.2vw,44px)]">
            Ask Hypatia <span className="muted">(and not Cyril)</span>
          </h1>
          <p className="muted mb-4 max-w-[46ch]">
            A physical shelf gives a book two neighbours. Here every book has neighbours in every direction:
            what it is about, when it arrived, what else was written in its time.
          </p>
        </>
      }
      counted={
        <p className="mono mt-3">
          {books.length.toLocaleString('en')} works · bought {first} to {last} · {themes.length} themes ·{' '}
          {categories.length} shelves
        </p>
      }
    >
      <Suspense fallback={latest}>
        <SearchResults>{latest}</SearchResults>
      </Suspense>
      <footer className="muted border-t border-[var(--lib-line)] py-7 text-[13px]">
        Older views: <PlainLink href="/pinakes" className="link">Pinakes</PlainLink> ·{' '}
        <PlainLink href="/topology" className="link">Topology</PlainLink>
      </footer>
    </LibraryPage>
  );
}
