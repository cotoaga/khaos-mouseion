/**
 * What the owner's catalog says about its reader (COT-392): counted, never written by hand.
 * Arithmetic and wording are the prototype's. Only type imports: the build scan loads this file in Node.
 */
import type { Book } from './search';

export type Part = string | { strong: string };

export interface Finding {
  title: string;
  parts: Part[];
  /** One bar per purchase year: `count` of the `of` books bought then. */
  series?: { unit: string; bars: { year: number; count: number; of: number; hi: boolean }[] };
  link: { to: string | Book; label: string };
}

/** A finding shows only from these values on. */
const STORY_DROP = 0.1;
const SURGE_CARRIERS = 100, SURGE_YEAR_BOOKS = 30, SURGE_FACTOR = 1.5;
const GONE_PEAK = 15;
const AI_TO_SHELF = 2, AI_STORY_SHARE = 0.5;
const SHELF_BOOKS = 6, ODD_FIT = -0.2;
const OLD_YEARS = 20, FRESH_MEDIAN = 5;

const strong = (value: string | number): Part => ({ strong: String(value) });
const percent = (share: number) => `${Math.round(share * 100)}%`;
const bought = (book: Book) => Number(book.read!.slice(0, 4));
const carries = (theme: string) => (book: Book) => book.themes.includes(theme);
const themesOf = (books: Book[]) => [...new Set(books.flatMap(book => book.themes))].sort();

/** Every purchase year from first to last, with its books. */
export function purchaseYears(books: Book[]) {
  const all = books.map(bought);
  const first = Math.min(...all);
  return Array.from({ length: books.length ? Math.max(...all) - first + 1 : 0 }, (_, i) => ({
    year: first + i,
    books: books.filter(book => bought(book) === first + i),
  }));
}

type Years = ReturnType<typeof purchaseYears>;

const series = (years: Years, holds: (book: Book) => boolean, unit: string, hi?: number) => ({
  unit,
  bars: years.map(y => ({ year: y.year, count: y.books.filter(holds).length, of: y.books.length, hi: y.year === hi })),
});

/** The share of stories in the first four full years against the last six. */
export function quietStories(books: Book[]): Finding | null {
  const years = purchaseYears(books);
  // The first year is a partial one, and the two windows must not overlap.
  if (years.length < 11) return null;
  const isStory = (book: Book) => book.type === 'Story';
  const share = (window: Years) => {
    const all = window.flatMap(y => y.books);
    return all.length ? all.filter(isStory).length / all.length : 0;
  };
  const [early, late] = [years.slice(1, 5), years.slice(-6)];
  if (share(early) - share(late) < STORY_DROP) return null;
  return {
    title: 'The stories went quiet',
    parts: [
      `From ${early[0].year} to ${early[3].year}, `, strong(percent(share(early))),
      ` of the books bought were stories. Since ${late[0].year} it is `, strong(percent(share(late))),
      '. The library turned from imagining to explaining.',
    ],
    series: series(years, isStory, 'were stories'),
    link: { to: '/time', label: 'See the years' },
  };
}

/** The strongest single year of a big theme, against its share in all other years. */
export function surge(books: Book[]): Finding | null {
  const years = purchaseYears(books);
  let best: { theme: string; i: number; count: number; factor: number } | undefined;
  for (const theme of themesOf(books)) {
    const total = books.filter(carries(theme)).length;
    if (total < SURGE_CARRIERS) continue;
    years.forEach((y, i) => {
      if (i === 0 || y.books.length < SURGE_YEAR_BOOKS) return;
      const count = y.books.filter(carries(theme)).length;
      // Carried in no other year: there is no usual share to compare with.
      if (count === total) return;
      const factor = count / y.books.length / ((total - count) / (books.length - y.books.length));
      if (!best || factor > best.factor) best = { theme, i, count, factor };
    });
  }
  if (!best || best.factor < SURGE_FACTOR) return null;
  const { theme, i, count, factor } = best;
  return {
    title: `${years[i].year} belonged to ${theme}`,
    parts: [
      strong(`${count} books`),
      ` on ${theme} in one year, after ${years[i - 1].books.filter(carries(theme)).length} the year before. `
      + `That is ${factor.toFixed(1)} times its usual share.`,
    ],
    series: series(years, carries(theme), 'carry it', years[i].year),
    link: { to: `/theme/${theme}`, label: 'Open this current' },
  };
}

/** A theme with a big year and nothing in the last two. */
export function goneTheme(books: Book[]): Finding | null {
  const years = purchaseYears(books);
  let gone: { theme: string; year: number; peak: number } | undefined;
  for (const theme of themesOf(books)) {
    const counts = years.map(y => y.books.filter(carries(theme)).length);
    const peak = Math.max(...counts);
    if (peak < GONE_PEAK || counts.slice(-2).some(n => n > 0)) continue;
    if (!gone || peak > gone.peak) gone = { theme, peak, year: years[counts.indexOf(peak)].year };
  }
  if (!gone) return null;
  const last = years[years.length - 1].year;
  return {
    title: `${gone.theme} has left the building`,
    parts: [
      strong(`${gone.peak} books`), ` in ${gone.year}, `, strong(0), ` in ${last - 1} and ${last} together.`,
    ],
    series: series(years, carries(gone.theme), 'carry it', gone.year),
    link: { to: `/theme/${gone.theme}`, label: 'Open this current' },
  };
}

/** Far more works carry `ai-impact` than stand on the AI shelf. */
export function aiCurrent(books: Book[]): Finding | null {
  const carriers = books.filter(carries('ai-impact'));
  const onShelf = books.filter(book => book.category === 'AI').length;
  if (!onShelf || carriers.length < AI_TO_SHELF * onShelf) return null;
  const stories = carriers.filter(book => book.type === 'Story').length / carriers.length;
  // "The thinking came through fiction" has to be true.
  if (stories < AI_STORY_SHARE) return null;
  return {
    title: 'AI is a current, not a shelf',
    parts: [
      strong(`${carriers.length} books`), ' carry ai-impact, but only ', strong(onShelf),
      ` stand on the AI shelf. ${percent(stories)} of them are stories: the thinking about AI came through fiction first.`,
    ],
    series: series(purchaseYears(books), carries('ai-impact'), 'carry it'),
    link: { to: '/theme/ai-impact', label: 'Open this current' },
  };
}

/** Books whose themes fit their shelf badly, worst first. A book is left out of its own count. */
export function oddBooks(books: Book[]) {
  const counts = new Map<string, number>();
  const add = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const { category, themes } of books) {
    add(category);
    for (const theme of themes) {
      add(theme + '\n');
      add(`${theme}\n${category}`);
    }
  }
  const count = (key: string) => counts.get(key)!;
  return books
    .flatMap(book => {
      const shelf = count(book.category);
      if (!book.themes.length || shelf < SHELF_BOOKS) return [];
      const fit = book.themes.reduce((sum, theme) => {
        const here = (count(`${theme}\n${book.category}`) - 0.5) / shelf;
        const anywhere = (count(theme + '\n') - 0.5) / books.length;
        return sum + Math.log(here / anywhere);
      }, 0) / book.themes.length;
      return fit < ODD_FIT ? [{ book, fit }] : [];
    })
    .sort((a, b) => a.fit - b.fit);
}

/** The four themes a shelf carries most often. */
export function usualThemes(books: Book[], shelf: string): string[] {
  const here = books.filter(book => book.category === shelf);
  return themesOf(here)
    .map(theme => ({ theme, n: here.filter(carries(theme)).length }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 4)
    .map(t => t.theme);
}

export function oddShelves(books: Book[]): Finding | null {
  const odd = oddBooks(books);
  if (!odd.length) return null;
  const { book } = odd[0];
  return {
    title: `${odd.length} books on an unlikely shelf`,
    parts: [
      'Their themes do not fit the shelf they stand on. First in line: ', strong(book.title),
      `, shelved as ${book.type} / ${book.category}. No language model involved, only counting.`,
    ],
    link: { to: '/odd', label: 'Review the list' },
  };
}

/** How old a book was when bought. */
export function deepRoots(books: Book[]): Finding | null {
  const released = books.filter(book => book.released).sort((a, b) => Number(a.released) - Number(b.released));
  const ages = released.map(book => bought(book) - Number(book.released)).sort((a, b) => a - b);
  const old = ages.filter(age => age > OLD_YEARS).length;
  if (!old) return null;
  const median = ages[Math.floor(ages.length / 2)];
  // "Mostly fresh" has to be true as well.
  if (median > FRESH_MEDIAN) return null;
  const oldest = released[0];
  return {
    title: 'Mostly fresh, with deep roots',
    parts: [
      'Half of all books were bought within ', strong(`${median} years`),
      ` of release. ${old} were older than ${OLD_YEARS} years. The oldest: `, strong(oldest.title),
      `, ${oldest.released}.`,
    ],
    link: { to: oldest, label: 'Open the oldest book' },
  };
}

export const findings = (books: Book[]): Finding[] =>
  [quietStories, surge, goneTheme, aiCurrent, oddShelves, deepRoots]
    .map(finding => finding(books))
    .filter(finding => finding !== null);

/** One row per name, its count in every purchase year. Rows are ordered by when their weight falls. */
export function timeRows(years: Years, names: string[], holds: (book: Book, name: string) => boolean) {
  return names
    .map(name => {
      const counts = years.map(y => y.books.filter(book => holds(book, name)).length);
      const centre = counts.reduce((sum, n, i) => sum + n * i, 0) / (counts.reduce((sum, n) => sum + n, 0) || 1);
      return { name, counts, max: Math.max(...counts), centre };
    })
    .sort((a, b) => a.centre - b.centre);
}
