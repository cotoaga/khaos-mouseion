import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { themeWeights } from './neighbours';
import { indexBySlug, type Catalog } from './search';

/** Build-time view of the generated catalog. Server only; the browser uses `fetchCatalog`. */
const read = (file: string) => JSON.parse(readFileSync(join(process.cwd(), 'public', file), 'utf8'));

const catalog: Catalog = read('pinakes.json');
const taxonomy: { categories: Record<string, Record<string, string>>; themes: Record<string, string> } =
  read('taxonomy.json');

export const { themes, categories } = catalog.facets;
/** Oldest entry first, the prototype's order: it decides ties between equal neighbours. */
export const books = catalog.books.toReversed();
export const booksBySlug = indexBySlug(books);
export const weights = themeWeights(books);
export const themeDefinitions = taxonomy.themes;
export const shelfDefinitions: Record<string, string> = Object.assign({}, ...Object.values(taxonomy.categories));
