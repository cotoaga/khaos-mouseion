/**
 * Referee for data/library_enriched_v1_2.csv against taxonomy v1.2.
 *
 *   npm run validate:catalog              report: list everything, exit 0
 *   npm run validate:catalog -- --fail    exit 1 on any enum violation
 *
 * `violation` = outside the taxonomy document. `review` = a human must look;
 * never fails, because the rule is open (theme minimum) or blank is legitimate.
 */
import { readFileSync } from 'fs';
import { pathToFileURL } from 'url';
import {
  CATEGORIES, MEDIUMS, METHODOLOGIES, THEMES, deriveCynefin, splitMedium,
} from '../src/lib/taxonomy.ts';

const csvUrl = new URL('../data/library_enriched_v1_2.csv', import.meta.url);

function parseCSV(raw) {
  const lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim());
  const result = [];
  for (const line of lines) {
    const fields = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { inQ = !inQ; }
      else if (ch === ',' && !inQ) { fields.push(cur); cur = ''; }
      else { cur += ch; }
    }
    fields.push(cur);
    result.push(fields.map(f => f.trim()));
  }
  return result;
}

/** `row` is the line number in the file; the header is line 1. */
export function readCatalog() {
  const [headers, ...dataRows] = parseCSV(readFileSync(csvUrl, 'utf8'));
  return dataRows.map((fields, n) => {
    const r = Object.fromEntries(headers.map((h, i) => [h, fields[i] ?? '']));
    return {
      row: n + 2,
      title: r.Title,
      author: r.Author,
      released: r.Released,
      read: r.Purchased,
      medium: r.Medium,
      type: r.Type,
      category: r.Category,
      methodology: r.Methodology,
      themes: [r.Theme1, r.Theme2, r.Theme3, r.Theme4, r.Theme5].filter(Boolean),
    };
  });
}

export function validateCatalog(books) {
  const findings = [];
  const seen = new Map();
  const allCategories = Object.values(CATEGORIES).flatMap(c => Object.keys(c));

  for (const b of books) {
    const add = (level, check, field, detail) =>
      findings.push({ level, check, field, detail, row: b.row, title: b.title, type: b.type });

    if (!b.title) add('violation', 'missing title', 'Title', '(blank)');
    if (!Object.hasOwn(CATEGORIES, b.type)) add('violation', 'stray type', 'Type', b.type || '(blank)');
    if (!allCategories.includes(b.category)) {
      add('violation', 'stray category', 'Category', b.category || '(blank)');
    } else if (Object.hasOwn(CATEGORIES, b.type) && !Object.hasOwn(CATEGORIES[b.type], b.category)) {
      add('violation', 'type/category mismatch', 'Category', `${b.type}/${b.category}`);
    }
    if (b.methodology && !METHODOLOGIES.includes(b.methodology)) {
      add('violation', 'stray methodology', 'Methodology', b.methodology);
    }
    const mediums = splitMedium(b.medium);
    if (!mediums.length || mediums.some(m => !MEDIUMS.includes(m))) {
      add('violation', 'stray medium', 'Medium', b.medium || '(blank)');
    }
    for (const t of b.themes) {
      if (!Object.hasOwn(THEMES, t)) add('violation', 'stray theme', 'Theme', t);
    }
    if (new Set(b.themes).size < b.themes.length) {
      add('violation', 'repeated theme', 'Theme', b.themes.join(', '));
    }
    const work = `${b.title}|${b.author}`.toLowerCase().replace(/[^\p{L}\p{N}|]+/gu, ' ');
    if (seen.has(work)) add('violation', 'duplicate work', 'Title', `same as row ${seen.get(work)}`);
    else seen.set(work, b.row);

    if (!b.author) add('review', 'missing author', 'Author', '(blank)');
    if (!/^\d{4}$/.test(b.released)) add('review', 'missing year', 'Released', b.released || '(blank)');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.read)) add('review', 'missing date', 'Purchased', b.read || '(blank)');
    if (b.released > b.read.slice(0, 4) && b.read) {
      add('review', 'released after purchase', 'Released', `${b.released} > ${b.read}`);
    }
    if (b.themes.length < 3) {
      add('review', 'fewer than 3 themes', 'Theme', `${b.themes.length}: ${b.themes.join(', ')}`);
    }
    // Rows whose Cynefin domain changes if the open chaos/complexity ruling flips.
    if (deriveCynefin(b) === 'Chaotic' && deriveCynefin({ ...b, themes: b.themes.filter(t => t !== 'chaos') }) === 'Complex') {
      add('review', 'chaos vs complex', 'Theme', b.themes.join(', '));
    }
  }
  return findings;
}

function print(findings) {
  // Grouped by Type within each check, so a ruling can be applied per Type.
  const groups = Map.groupBy(findings, f => `${f.level} · ${f.check}`);
  for (const [name, items] of [...groups].sort(([a], [b]) => b.localeCompare(a))) {
    console.log(`\n## ${name} (${items.length})`);
    for (const [type, rows] of Map.groupBy(items, f => f.type)) {
      console.log(`\n${type} (${rows.length})`);
      for (const f of rows) console.log(`- row ${f.row} · ${f.field} · ${f.detail} · ${f.title}`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const fail = process.argv.includes('--fail');
  const books = readCatalog();
  const findings = validateCatalog(books);
  const violations = findings.filter(f => f.level === 'violation').length;
  print(findings);
  console.log(`\ncatalog v1.2: ${books.length} books · ${violations} violations · ${findings.length - violations} to review · mode ${fail ? 'fail' : 'report'}`);
  if (fail && violations) process.exitCode = 1;
}
