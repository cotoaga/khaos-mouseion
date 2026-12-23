/**
 * Reads what `next build` wrote and stops the build when a depth holds more than it may (COT-394).
 * View-source is not a privilege: this looks at HTML, RSC payloads, JSON and browser JS, not at components.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { findings } from '../src/lib/findings.ts';
import { bookSlug, fold } from '../src/lib/search.ts';
import { CATEGORIES, THEMES } from '../src/lib/taxonomy.ts';
import { readCatalog } from './validate-catalog.mjs';

const root = new URL('../', import.meta.url).pathname;
const pages = `${root}.next/server/app/depth`;
const works = readCatalog();
const isOpen = work => ['Kindle', 'Audible'].every(m => work.medium.split('|').map(s => s.trim()).includes(m));
const [open, hidden] = [works.filter(isOpen), works.filter(work => !isOpen(work))];

const filesIn = folder => readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile()).map(entry => `${entry.parentPath}/${entry.name}`);
const allPages = filesIn(pages);
const pagesOf = depth => allPages.filter(file => new RegExp(`^${pages}/${depth}[./]`).test(file));
const catalogOf = depth => `${root}public/depth/${depth}/pinakes.json`;

const ENTITIES = { '&amp;': '&', '&quot;': '"', '&#x27;': "'", '&lt;': '<', '&gt;': '>' };
/** Every distinct piece of text in the files, unescaped. Pages repeat each other, so this is small. */
async function textOf(files) {
  const pieces = new Set();
  for (let i = 0; i < files.length; i += 200) {
    for (const content of await Promise.all(files.slice(i, i + 200).map(file => readFile(file, 'utf8')))) {
      for (const piece of content.split(/[<>]|\\?"children\\?":|\},?\{/)) pieces.add(piece);
    }
  }
  return [...pieces].join('\n').replace(/\\+(?=["\\])/g, '').replace(/&(?:amp|quot|lt|gt|#x27);/g, e => ENTITIES[e]);
}
const words = text => ` ${fold(text).replace(/[^a-z0-9]+/g, ' ').trim()} `;

const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const dates = new Set(works.flatMap(({ read }) => {
  const [year, month, day] = read.split('-');
  return [read, `${Number(day)} ${months[month - 1]} ${year}`];
}));
const datesIn = text => [...new Set(text.match(/\d{4}-\d\d-\d\d|\d{1,2} [A-Z][a-z]{2} \d{4}/g))].filter(date => dates.has(date));
const OWNER_WORDS = /Arrived with it|Latest arrivals|bought (?:\d|within)|same day|days? (?:earlier|later)/;

// A title that also stands on the open shelf or in the taxonomy ("Flow") proves nothing; its address does.
// One or two words may be prose ("Rest"), so they count only as a whole piece of text, as a card shows them.
const allowed = words(JSON.stringify([open, CATEGORIES, THEMES]));
const telling = hidden.map(({ title }) => ({ title, plain: words(title) })).filter(({ plain }) => !allowed.includes(plain));
const titlesIn = text => {
  const all = words(text), pieces = new Set(text.split('\n').map(words));
  return telling
    .filter(({ plain }) => (plain.split(' ').length > 4 ? all.includes(plain) : pieces.has(plain)))
    .map(({ title }) => title);
};
const slugsIn = text => {
  const linked = new Set([...text.matchAll(/book\/([a-z0-9-]+)/g)].map(match => match[1]));
  return hidden.map(bookSlug).filter(slug => linked.has(slug));
};

const text = {};
for (const name of ['visitor', 'guest', 'owner', 'closed']) text[name] = await textOf(pagesOf(name));

test('the scan finds what it looks for: all of it is in the owner pages', () => {
  assert.equal(slugsIn(text.owner).length, hidden.length);
  assert.equal(titlesIn(text.owner).length, telling.length);
  assert.ok(telling.length > hidden.length * 0.9, `only ${telling.length} of ${hidden.length} titles are telling`);
  assert.ok(datesIn(text.owner).length > 100);
  assert.match(text.owner, OWNER_WORDS);
});

test('each depth has one page per work it may see, and no other', () => {
  for (const [depth, expected] of [['visitor', open], ['guest', works], ['owner', works]]) {
    const built = readdirSync(`${pages}/${depth}/book`).filter(f => f.endsWith('.html')).map(f => f.slice(0, -5));
    assert.deepEqual(built.sort(), expected.map(bookSlug).sort(), depth);
  }
});

test('visitor pages, closed page, catalog and slug list name no work outside the open shelf', () => {
  const catalog = readFileSync(catalogOf('visitor'), 'utf8');
  for (const content of [text.visitor, text.closed, catalog, readFileSync(`${root}public/taxonomy.json`, 'utf8')]) {
    assert.deepEqual([slugsIn(content), titlesIn(content)], [[], []]);
  }
  assert.deepEqual(JSON.parse(catalog).books.map(b => b.title).sort(), open.map(b => b.title).sort());
  assert.deepEqual(JSON.parse(readFileSync(`${root}src/generated/visitor-slugs.json`, 'utf8')).sort(), open.map(bookSlug).sort());
});

test('no purchase date, and no trace of one, below the owner', () => {
  for (const depth of ['visitor', 'guest']) {
    const catalog = readFileSync(catalogOf(depth), 'utf8');
    assert.ok(!catalog.includes('"read"'));
    assert.deepEqual([datesIn(text[depth]), datesIn(catalog)], [[], []]);
    assert.doesNotMatch(text[depth], OWNER_WORDS);
    const years = JSON.parse(catalog).books.map(b => b.released);
    assert.deepEqual(years, years.toSorted().reverse(), 'the order must not give the purchase order away');
  }
  assert.equal(JSON.parse(readFileSync(catalogOf('guest'), 'utf8')).books.length, works.length);
});

// What the owner's view says (COT-392): the block's heading, each finding's sentence, the links to its pages.
const said = [
  'What the library says about its reader',
  ...findings(JSON.parse(readFileSync(catalogOf('owner'), 'utf8')).books.toReversed())
    .flatMap(({ title, parts }) => [title, ...parts.filter(part => typeof part === 'string' && part.length > 12)]),
];
const readerIn = content => [
  ...said.filter(sentence => content.includes(sentence)),
  ...new Set([...content.matchAll(/["'`]\/(time|odd)(?![\w.-])/g)].map(match => `a link to /${match[1]}`)),
];
// The owner's own pages lie outside /depth; the middleware's OWNER_ONLY list gates them.
const ownerPage = file => /\/server\/app\/(time|odd)[./]/.test(file);

test('nothing of the reader reaches a visitor or a guest', () => {
  assert.ok(said.length > 6);
  assert.equal(readerIn(text.owner).length, said.length + 2, 'the scan must find all of it in the owner pages');
  for (const content of [text.visitor, text.guest, text.closed]) assert.deepEqual(readerIn(content), []);
  for (const depth of ['visitor', 'guest']) assert.deepEqual(readerIn(readFileSync(catalogOf(depth), 'utf8')), []);
});

test('nothing served without the gate holds a catalog', async () => {
  assert.ok(!existsSync(`${root}public/pinakes.json`));
  const loose = [
    ...filesIn(`${root}.next/static`),
    ...filesIn(`${root}public`).filter(file => !file.startsWith(`${root}public/depth/`)),
    ...filesIn(`${root}.next/server/app`).filter(file => !file.startsWith(pages) && !ownerPage(file) && /\.(html|rsc|body|meta)$/.test(file)),
  ].filter(file => /\.(js|css|html|rsc|body|meta|json|map|txt)$/.test(file));
  const content = await textOf(loose);
  assert.deepEqual([slugsIn(content), datesIn(content), readerIn(content)], [[], [], []]);
  // Minified code holds single words as strings; a title of three or more is no accident.
  assert.deepEqual(titlesIn(content).filter(title => words(title).split(' ').length > 4), []);
});
