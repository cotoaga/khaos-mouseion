import { mkdirSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  CATEGORIES, TAXONOMY_VERSION, THEMES, deriveCynefin, deriveTetra, splitMedium,
} from '../src/lib/taxonomy.ts';
import { bookSlug } from '../src/lib/search.ts';
import { readCatalog, validateCatalog } from './validate-catalog.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const taxonomyPath = join(__dirname, '../public/taxonomy.json');

const catalog = readCatalog();

// The lock: nothing outside the taxonomy reaches public/. Review items never fail.
const violations = validateCatalog(catalog).filter(f => f.level === 'violation').length;
if (violations) {
  console.error(`Build stopped: ${violations} taxonomy violation(s) in the catalog. List them with: npm run validate:catalog`);
  process.exit(1);
}

const themes = new Set();
const categories = new Set();
const mediums = new Set();

const books = catalog.map(b => {
  b.themes.forEach(t => themes.add(t));
  if (b.category) categories.add(b.category);
  splitMedium(b.medium).forEach(m => mediums.add(m));
  return {
    title: b.title,
    author: b.author,
    released: b.released,
    read: b.read,
    medium: b.medium,
    type: b.type,
    category: b.category,
    methodology: b.methodology,
    themes: b.themes,
    cynefin: deriveCynefin(b),
    tetra: deriveTetra(b),
  };
});

const output = {
  books,
  facets: {
    themes: [...themes].sort(),
    categories: [...categories].sort(),
    mediums: [...mediums].sort(),
  },
};

// One catalog per depth, cut here and nowhere later (COT-394). Only the middleware hands them out:
// a direct request to /depth answers 404. Below the owner no purchase date survives, and neither
// does the order of purchase: release year decides, then title.
const undated = books
  .map(book => ({ ...book, read: undefined }))
  .sort((a, b) => b.released.localeCompare(a.released) || a.title.localeCompare(b.title));
const open = undated.filter(({ medium }) => ['Kindle', 'Audible'].every(m => splitMedium(medium).includes(m)));
const count = (names, holds) => Object.fromEntries(names.map(name => [name, books.filter(b => holds(b, name)).length]));
const depths = {
  owner: output,
  guest: { ...output, books: undated },
  visitor: {
    ...output,
    books: open,
    // The map: numbers about the whole library, no names.
    totals: {
      works: books.length,
      themes: count(output.facets.themes, (b, name) => b.themes.includes(name)),
      categories: count(output.facets.categories, (b, name) => b.category === name),
    },
  },
};
for (const [depth, content] of Object.entries(depths)) {
  const folder = join(__dirname, '../public/depth', depth);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'pinakes.json'), JSON.stringify(content));
}
const generated = join(__dirname, '../src/generated');
mkdirSync(generated, { recursive: true });
writeFileSync(join(generated, 'visitor-slugs.json'), JSON.stringify(open.map(bookSlug)));
writeFileSync(taxonomyPath, JSON.stringify({ version: TAXONOMY_VERSION, categories: CATEGORIES, themes: THEMES }));
console.log(`pinakes.json: ${books.length} books · ${open.length} open to visitors · ${themes.size} themes · ${categories.size} categories · ${mediums.size} mediums`);
