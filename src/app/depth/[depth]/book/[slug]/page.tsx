import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { BookCard, Chip } from '@/components/BookCard';
import { CynefinMap } from '@/components/CynefinMap';
import { BackLink, LibraryPage } from '@/components/LibraryPage';
import { Tetrahedron } from '@/components/Tetrahedron';
import { libraryOf } from '@/lib/library';
import {
  arrivedWith, daysApart, sameAuthor, sameCurrents, sameMethod, writtenInItsTime,
} from '@/lib/neighbours';
import type { Book } from '@/lib/search';
import { cynefinHits, splitMedium, tetraPoints, tetraReasons } from '@/lib/taxonomy';

type Props = { params: Promise<{ depth: string; slug: string }> };

export const dynamicParams = false;

export function generateStaticParams({ params }: { params: { depth: string } }) {
  const { booksBySlug } = libraryOf(params.depth);
  console.log(`${params.depth} book pages: ${booksBySlug.size} works, ${booksBySlug.size} slugs, no collision`);
  return [...booksBySlug.keys()].map(slug => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { depth, slug } = await params;
  const { title, author } = libraryOf(depth).booksBySlug.get(slug)!;
  return { title: `${title} — KHAOS-Mouseion`, description: `${title} by ${author}, and its neighbours.` };
}

/** `2019-12-07` → `7 Dec 2019`, the same on every machine. */
const longDate = (iso: string) => new Date(iso).toUTCString().slice(5, 16).replace(/^0/, '');

function arrival(from: Book, to: Book): string {
  const days = daysApart(from, to), n = Math.abs(days);
  return days === 0 ? 'same day' : `${n} ${n === 1 ? 'day' : 'days'} ${days < 0 ? 'earlier' : 'later'}`;
}

function Shelf({ title, hint, children }: { title: string; hint?: string; children: ReactNode[] }) {
  if (!children.length) return null;
  return (
    <section>
      <h2>{title}{hint && <small>{hint}</small>}</h2>
      <div className="row-books">{children}</div>
    </section>
  );
}

const card = (book: Book, why?: string) => <BookCard key={book.title + book.author} book={book} why={why} />;

export default async function BookPage({ params }: Props) {
  const { depth, slug } = await params;
  const { books, booksBySlug, weights } = libraryOf(depth);
  const book = booksBySlug.get(slug)!;
  // All four weights are zero when no face matches, a story without a theme rule has no hit: then no glyph.
  const hasFaces = Object.values(book.tetra).some(share => share > 0);
  const hits = cynefinHits(book);

  return (
    <LibraryPage depth={depth}>
      <section>
        <BackLink />
        <h1 className="text-2xl">{book.title}</h1>
        <p className="muted mt-1.5">{book.author}</p>
        <p className="mono my-3 flex flex-wrap gap-x-5 gap-y-1">
          <span>released {book.released || '—'}</span>
          {book.read && <span>bought {longDate(book.read)}</span>}
          <span>{splitMedium(book.medium).sort().reverse().join(' and ')}</span>
          <span>{book.type}</span>
        </p>
        <div className="chips">
          <Chip kind="shelf" name={book.category} />
          {book.themes.map(theme => <Chip key={theme} kind="theme" name={theme} />)}
          <span className="chip mono">Method: {book.methodology || '—'}</span>
          <span className="chip mono">Cynefin: {book.cynefin}</span>
        </div>
      </section>
      {(hasFaces || hits.length > 0) && (
        <section>
          <h2>How this book is placed</h2>
          <div className="placed">
            {hasFaces && <Tetrahedron shares={book.tetra} points={tetraPoints(book)} said={tetraReasons(book)} />}
            {hits.length > 0 && <CynefinMap hits={hits} story={book.type === 'Story'} />}
          </div>
        </section>
      )}
      <Shelf title="Same author" hint="everything else here by this hand, oldest first">
        {sameAuthor(book, books).map(n => card(n.book, n.why))}
      </Shelf>
      <Shelf title="Same currents" hint="ranked by shared themes, rare themes count more">
        {sameCurrents(book, books, weights).map(n => card(n.book, n.shared.join(' · ')))}
      </Shelf>
      {book.read && (
        <Shelf title="Arrived with it" hint="bought within eight weeks">
          {arrivedWith(book, books).map(other => card(other, arrival(book, other)))}
        </Shelf>
      )}
      <Shelf title="Written in its time" hint="released within five years, sharing a theme">
        {writtenInItsTime(book, books, weights).map(n => card(n.book, n.shared.join(' · ')))}
      </Shelf>
      <Shelf title="Same method" hint={`also teaches ${book.methodology}`}>
        {sameMethod(book, books, weights).map(other => card(other))}
      </Shelf>
    </LibraryPage>
  );
}
