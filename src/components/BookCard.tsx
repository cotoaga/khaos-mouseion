import Link from 'next/link';
import { bookSlug, type Book } from '@/lib/search';

export const bookHref = (book: Book) => `/book/${bookSlug(book)}`;

/** `why` says what makes this book a neighbour. No prefetch: a page can hold hundreds of these. */
export function BookCard({ book, why }: { book: Book; why?: string }) {
  return (
    <Link href={bookHref(book)} prefetch={false} className="card">
      <b>{book.title}</b>
      <span className="muted">{book.author}</span>
      {why && <i>{why}</i>}
      <span className="mono"><span>{book.category}</span><span>{book.released || '—'}</span></span>
    </Link>
  );
}

export function Chip({ kind, name }: { kind: 'theme' | 'shelf'; name: string }) {
  return (
    <Link href={`/${kind}/${encodeURIComponent(name)}`} prefetch={false} className={`chip ${kind}`}>{name}</Link>
  );
}
