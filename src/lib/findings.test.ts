import { describe, expect, it } from 'vitest';
import {
  aiCurrent, deepRoots, goneTheme, oddBooks, oddShelves, purchaseYears, quietStories, surge, timeRows, usualThemes,
  type Finding,
} from './findings';
import type { Book } from './search';

let made = 0;
/** `n` books bought in `year`. */
const bought = (year: number, n: number, over: Partial<Book> = {}): Book[] =>
  Array.from({ length: n }, () => ({
    title: `b${++made}`, author: 'a', released: String(year), read: `${year}-06-01`, medium: 'Kindle', type: 'Knowledge',
    category: 'Misc', methodology: '', themes: [], cynefin: 'Confused' as const,
    tetra: { business: 0, delivery: 0, design: 0, complexity: 0 }, ...over,
  }));
const said = (finding: Finding | null) => finding!.parts.map(p => (typeof p === 'string' ? p : p.strong)).join('');

describe('quietStories', () => {
  const library = (lateStories: number) => [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020].flatMap(
    year => {
      const stories = year < 2015 ? 5 : lateStories;
      return [...bought(year, stories, { type: 'Story' }), ...bought(year, 10 - stories)];
    });
  it('compares the first four full years with the last six', () => {
    expect(said(quietStories(library(1)))).toContain('From 2011 to 2014, 50% of the books bought were stories. Since 2015 it is 10%.');
  });
  it('is silent when the stories did not fall by ten points', () => {
    expect(quietStories(library(5))).toBeNull();
    expect(quietStories(bought(2020, 3, { type: 'Story' }))).toBeNull();
  });
});

describe('surge', () => {
  const library = (hot: number, carriers = 100) => [
    ...bought(2019, carriers - hot, { themes: ['lean'] }), ...bought(2019, 300 - carriers + hot),
    ...bought(2020, hot, { themes: ['lean'] }), ...bought(2020, 100 - hot),
  ];
  it('names the year, the count and the factor', () => {
    const found = surge(library(60));
    expect(found!.title).toBe('2020 belonged to lean');
    expect(said(found)).toBe('60 books on lean in one year, after 40 the year before. That is 4.5 times its usual share.');
  });
  it('is silent for a small theme or a flat one', () => {
    expect(surge(library(60, 99))).toBeNull();
    expect(surge(library(27))).toBeNull();
  });
});

describe('goneTheme', () => {
  const library = (peak: number, last = 0) => [
    ...bought(2020, peak, { themes: ['lean'] }), ...bought(2021, 1),
    ...bought(2022, 1), ...bought(2023, last || 1, last ? { themes: ['lean'] } : {}),
  ];
  it('takes a theme with 15 in one year and none in the last two', () => {
    expect(said(goneTheme(library(15)))).toBe('15 books in 2020, 0 in 2022 and 2023 together.');
  });
  it('is silent below 15, or when the theme is still bought', () => {
    expect(goneTheme(library(14))).toBeNull();
    expect(goneTheme(library(15, 1))).toBeNull();
  });
});

describe('aiCurrent', () => {
  const library = (stories: number, others: number) => [
    ...bought(2020, stories, { themes: ['ai-impact'], type: 'Story' }), ...bought(2021, others, { themes: ['ai-impact'] }),
    ...bought(2021, 2, { category: 'AI' }),
  ];
  it('sets the carriers against the shelf', () => {
    expect(said(aiCurrent(library(3, 1)))).toContain('4 books carry ai-impact, but only 2 stand on the AI shelf. 75% of them');
  });
  it('is silent when the shelf holds them, or when they are not stories', () => {
    expect(aiCurrent(library(2, 1))).toBeNull();
    expect(aiCurrent(library(1, 3))).toBeNull();
  });
});

describe('oddShelves', () => {
  const home = bought(2020, 6, { category: 'Poetry', themes: ['beauty'] });
  const work = bought(2020, 20, { category: 'Business', themes: ['lean'] });
  const [stray] = bought(2020, 1, { category: 'Poetry', themes: ['lean'] });
  it('lists the book whose theme is foreign to its shelf', () => {
    const books = [...home, ...work, stray];
    expect(oddBooks(books).map(o => o.book)).toEqual([stray]);
    expect(oddShelves(books)!.title).toBe('1 books on an unlikely shelf');
    expect(usualThemes(books, 'Poetry')).toEqual(['beauty', 'lean']);
  });
  it('is silent when every theme is at home', () => {
    expect(oddShelves([...home, ...work])).toBeNull();
  });
});

describe('deepRoots', () => {
  const fresh = bought(2020, 4, { released: '2018' });
  it('gives the median age, the old ones and the oldest', () => {
    const books = [...fresh, ...bought(2020, 1, { title: 'Old', released: '1500' })];
    expect(said(deepRoots(books))).toBe(
      'Half of all books were bought within 2 years of release. 1 were older than 20 years. The oldest: Old, 1500.');
  });
  it('is silent without an old book, or when the books are not mostly fresh', () => {
    expect(deepRoots(fresh)).toBeNull();
    expect(deepRoots(bought(2020, 3, { released: '1990' }))).toBeNull();
  });
});

describe('timeRows', () => {
  it('counts every year, gaps included, and orders rows by when their weight falls', () => {
    const years = purchaseYears([...bought(2020, 2, { themes: ['late'] }), ...bought(2018, 1, { themes: ['early'] })]);
    const rows = timeRows(years, ['late', 'early'], (book, name) => book.themes.includes(name));
    expect(rows.map(r => [r.name, r.counts, r.max])).toEqual([['early', [1, 0, 0], 1], ['late', [0, 0, 2], 2]]);
  });
});
