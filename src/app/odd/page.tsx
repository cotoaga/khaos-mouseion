import Link from 'next/link';
import { bookHref, Chip } from '@/components/BookCard';
import { BackLink, LibraryPage } from '@/components/LibraryPage';
import { oddBooks, usualThemes } from '@/lib/findings';
import { libraryOf } from '@/lib/library';

export const metadata = { title: 'Books on an unlikely shelf — KHAOS-Mouseion' };

/** Owner only: the middleware gates it. */
export default function OddPage() {
  const { books } = libraryOf('owner');
  const odd = oddBooks(books);
  return (
    <LibraryPage depth="owner">
      <section>
        <BackLink />
        <h1 className="text-2xl">Books on an unlikely shelf</h1>
        <p className="muted mt-2 max-w-[66ch]">
          For every book, Hypatia compares its themes with what the other books on the same shelf carry. These{' '}
          {odd.length} fit worst. Some are real mistakes, some are honest outsiders. The judgment is yours. She only points.
        </p>
      </section>
      <section>
        {odd.map(({ book }) => (
          <div key={book.title + book.author} className="odd">
            <div>
              <Link href={bookHref(book)} prefetch={false} className="link"><b>{book.title}</b></Link>
              <p className="muted text-[13px]">{book.author}</p>
            </div>
            <div>
              <div className="chips">
                <span className="chip mono">{book.type}</span>
                <Chip kind="shelf" name={book.category} />
                {book.themes.map(theme => <Chip key={theme} kind="theme" name={theme} />)}
              </div>
              <p className="muted mt-1.5 text-xs">Usual on this shelf: {usualThemes(books, book.category).join(', ')}</p>
            </div>
          </div>
        ))}
      </section>
    </LibraryPage>
  );
}
