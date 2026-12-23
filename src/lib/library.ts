import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { themeWeights } from './neighbours';
import { indexBySlug, type Catalog, type Totals } from './search';

/** Build-time view of one depth's catalog. Server only; the browser uses `fetchCatalog`. */
const read = (file: string) => JSON.parse(readFileSync(join(process.cwd(), 'public', file), 'utf8'));

const taxonomy: { categories: Record<string, Record<string, string>>; themes: Record<string, string> } =
  read('taxonomy.json');

export const themeDefinitions = taxonomy.themes;
export const shelfDefinitions: Record<string, string> = Object.assign({}, ...Object.values(taxonomy.categories));

function load(depth: string) {
  const catalog: Catalog = read(`depth/${depth}/pinakes.json`);
  const { themes, categories } = catalog.facets;
  const dated = catalog.books.every(book => book.read !== undefined);
  // Oldest entry first, the prototype's order: it decides ties between equal neighbours.
  // Without purchase dates the file's own order, by release year, decides them.
  const books = dated ? catalog.books.toReversed() : catalog.books;
  const count = (names: string[], holds: (book: Catalog['books'][number], name: string) => boolean) =>
    Object.fromEntries(names.map(name => [name, books.filter(book => holds(book, name)).length]));
  const totals: Totals = catalog.totals ?? {
    works: books.length,
    themes: count(themes, (book, name) => book.themes.includes(name)),
    categories: count(categories, (book, name) => book.category === name),
  };
  return { themes, categories, dated, books, totals, booksBySlug: indexBySlug(books), weights: themeWeights(books) };
}

const loaded = new Map<string, ReturnType<typeof load>>();

export function libraryOf(depth: string) {
  const library = loaded.get(depth) ?? load(depth);
  loaded.set(depth, library);
  return library;
}
