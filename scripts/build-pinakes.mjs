import { writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  CATEGORIES, TAXONOMY_VERSION, THEMES, deriveCynefin, deriveTetra, splitMedium,
} from '../src/lib/taxonomy.ts';
import { readCatalog, validateCatalog } from './validate-catalog.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = join(__dirname, '../public/pinakes.json');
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

writeFileSync(outPath, JSON.stringify(output));
writeFileSync(taxonomyPath, JSON.stringify({ version: TAXONOMY_VERSION, categories: CATEGORIES, themes: THEMES }));
console.log(`pinakes.json: ${books.length} books · ${themes.size} themes · ${categories.size} categories · ${mediums.size} mediums`);
