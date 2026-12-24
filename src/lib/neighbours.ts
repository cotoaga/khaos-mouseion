import type { Book } from './search';

const SHELF_SIZE = 14;
const ARRIVAL_DAYS = 56;
const ERA_YEARS = 5;

export interface Neighbour {
  book: Book;
  score: number;
  shared: string[];
}

/** theme → ln(N / works carrying it). Rare themes weigh more. */
export type ThemeWeights = Map<string, number>;

export function themeWeights(books: Book[]): ThemeWeights {
  const carriers = new Map<string, number>();
  for (const theme of books.flatMap(b => b.themes)) carriers.set(theme, (carriers.get(theme) ?? 0) + 1);
  return new Map([...carriers].map(([theme, n]) => [theme, Math.log(books.length / n)]));
}

/** Every other book, scored by shared themes. A theme named early on `book` counts more. */
function scoreOthers(book: Book, books: Book[], weights: ThemeWeights): Neighbour[] {
  return books.filter(other => other !== book).map(other => {
    const shared = book.themes.filter(theme => other.themes.includes(theme));
    const score = shared.reduce(
      (sum, theme) => sum + (weights.get(theme) ?? 0) / (1 + 0.25 * book.themes.indexOf(theme)), 0);
    // From the prototype: the same shelf lifts a book that already shares a theme.
    return { book: other, shared, score: score && other.category === book.category ? score + 0.2 : score };
  });
}

const byScore = (a: Neighbour, b: Neighbour) => b.score - a.score;

/** Days from `book`'s purchase to `other`'s; negative means earlier. NaN without purchase dates. */
export function daysApart(book: Book, other: Book): number {
  return (Date.parse(other.read ?? '') - Date.parse(book.read ?? '')) / 86_400_000;
}

export function sameCurrents(book: Book, books: Book[], weights: ThemeWeights): Neighbour[] {
  return scoreOthers(book, books, weights).filter(n => n.score > 0).sort(byScore).slice(0, SHELF_SIZE);
}

export function arrivedWith(book: Book, books: Book[]): Book[] {
  const distance = (other: Book) => Math.abs(daysApart(book, other));
  return books
    .filter(other => other !== book && distance(other) <= ARRIVAL_DAYS)
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, SHELF_SIZE);
}

/** Empty for a book without a release year: its era is unknown. */
export function writtenInItsTime(book: Book, books: Book[], weights: ThemeWeights): Neighbour[] {
  if (!book.released) return [];
  const already = new Set(sameCurrents(book, books, weights).map(n => n.book));
  return scoreOthers(book, books, weights)
    .filter(n => n.score > 0 && !already.has(n.book) && n.book.released !== ''
      && Math.abs(Number(n.book.released) - Number(book.released)) <= ERA_YEARS)
    .sort(byScore)
    .slice(0, SHELF_SIZE);
}

export function sameMethod(book: Book, books: Book[], weights: ThemeWeights): Book[] {
  if (!book.methodology) return [];
  return scoreOthers(book, books, weights)
    .filter(n => n.book.methodology === book.methodology)
    .sort(byScore)
    .slice(0, SHELF_SIZE)
    .map(n => n.book);
}

/** The names in an author field. A translator, `(tr. Name)`, is not one of them. */
const authorsOf = ({ author }: Book) =>
  author.replace(/\(tr\.[^)]*\)/g, '').split(' & ').map(name => name.trim());

/**
 * Every other work sharing an author name, oldest release first, works without a year last.
 * `why` names the shared authors when they are not all of this book's.
 */
export function sameAuthor(book: Book, books: Book[]): { book: Book; why?: string }[] {
  const names = authorsOf(book);
  const year = (other: Book) => other.released || '9999';
  return books
    .filter(other => other !== book)
    .flatMap(other => {
      const theirs = new Set(authorsOf(other).map(name => name.toLowerCase()));
      const shared = names.filter(name => theirs.has(name.toLowerCase()));
      return shared.length
        ? [{ book: other, why: shared.length < names.length ? shared.join(' & ') : undefined }]
        : [];
    })
    .sort((a, b) => year(a.book).localeCompare(year(b.book)) || a.book.title.localeCompare(b.book.title));
}
