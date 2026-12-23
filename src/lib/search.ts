import type { Cynefin, Tetra } from './taxonomy';

export interface Book {
  title: string;
  author: string;
  released: string;
  read: string;
  medium: string;
  type: string;
  category: string;
  methodology: string;
  themes: string[];
  cynefin: Cynefin;
  tetra: Tetra;
}

export interface Catalog {
  books: Book[];
  facets: { themes: string[]; categories: string[] };
}

/** Letters that carry no combining mark, so NFD leaves them alone. */
const LETTERS: Record<string, string> = { ß: 'ss', ø: 'o', ł: 'l', æ: 'ae', œ: 'oe', đ: 'd', ı: 'i' };

/** Lower case, diacritics off: `führen` → `fuhren`. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[ßøłæœđı]/g, letter => LETTERS[letter]);
}

/** Title and first author. Co-authors are joined with ` & ` in the catalog. */
export function bookSlug({ title, author }: Pick<Book, 'title' | 'author'>): string {
  return fold(`${title} ${author.split(' & ')[0]}`)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Slug → book. Throws on a collision, which stops the build. */
export function indexBySlug(books: Book[]): Map<string, Book> {
  const index = new Map<string, Book>();
  for (const book of books) {
    const slug = bookSlug(book);
    const taken = index.get(slug);
    if (taken) throw new Error(`Slug collision "${slug}": "${taken.title}" and "${book.title}"`);
    index.set(slug, book);
  }
  return index;
}

export const byNewest = (a: Book, b: Book) => b.read.localeCompare(a.read);

/** Every word must match somewhere. Books whose title holds all words lead, then newest purchase. */
export function searchBooks(books: Book[], query: string): Book[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const holdsAll = (text: string) => words.every(word => text.includes(word));
  const hits = books.flatMap(book => {
    const title = fold(book.title);
    const rest = fold([book.author, book.category, ...book.themes, book.methodology].join(' '));
    return holdsAll(`${title} ${rest}`) ? [{ book, inTitle: holdsAll(title) }] : [];
  });
  return hits
    .sort((a, b) => Number(b.inTitle) - Number(a.inTitle) || byNewest(a.book, b.book))
    .map(hit => hit.book);
}

let pending: Promise<Catalog> | null = null;

/** Browser side: one shared request for the catalog, asked again only after a failure. */
export function fetchCatalog(): Promise<Catalog> {
  pending ??= fetch('/pinakes.json')
    .then(r => {
      if (!r.ok) throw new Error(`pinakes.json: ${r.status}`);
      return r.json() as Promise<Catalog>;
    })
    .catch(error => {
      pending = null;
      throw error;
    });
  return pending;
}
