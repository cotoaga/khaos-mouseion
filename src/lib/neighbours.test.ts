import { describe, expect, it } from 'vitest';
import {
  arrivedWith, sameAuthor, sameCurrents, sameMethod, themeWeights, writtenInItsTime,
} from './neighbours';
import type { Book } from './search';

const book = (title: string, over: Partial<Book> = {}): Book => ({
  title, author: title, released: '2000', read: '2020-03-01', medium: 'Kindle', type: 'Knowledge',
  category: title, methodology: '', themes: [], cynefin: 'Confused',
  tetra: { business: 0, delivery: 0, design: 0, complexity: 0 }, ...over,
});
const titles = (list: (Book | { book: Book })[]) => list.map(x => ('book' in x ? x.book : x).title);
const many = (n: number, over: Partial<Book>) => Array.from({ length: n }, (_, i) => book(`m${i}`, over));

describe('sameCurrents', () => {
  const me = book('me', { themes: ['common', 'rare'] });
  const common = book('common', { themes: ['common'] });
  const rare = book('rare', { themes: ['rare'] });
  const all = [me, common, rare, ...many(3, { themes: ['common'] }), ...many(4, {})];

  it('ranks a rare shared theme above a common one and discounts its position', () => {
    const found = sameCurrents(me, all, themeWeights(all));
    expect(titles(found).slice(0, 2)).toEqual(['rare', 'common']);
    expect(found[0].score).toBeCloseTo(Math.log(10 / 2) / 1.25);
    expect(found[1].score).toBeCloseTo(Math.log(10 / 5));
    expect(found[0].shared).toEqual(['rare']);
  });
  it('lifts a book from the same shelf, as the prototype does', () => {
    const twin = book('twin', { themes: ['common'], category: 'me' });
    const list = [...all, twin];
    expect(titles(sameCurrents(me, list, themeWeights(list))).slice(0, 3)).toEqual(['rare', 'twin', 'common']);
  });
  it('is empty without a shared theme and stops at 14', () => {
    const list = [me, ...many(20, { themes: ['rare'] }), ...many(5, {})];
    expect(sameCurrents(me, list, themeWeights(list))).toHaveLength(14);
    expect(sameCurrents(me, [me, book('x')], themeWeights([me]))).toEqual([]);
  });
});

describe('arrivedWith', () => {
  const me = book('me');
  it('takes 56 days either way, not 57, nearest first', () => {
    const list = [
      me, book('56 after', { read: '2020-04-26' }), book('57 after', { read: '2020-04-27' }),
      book('57 before', { read: '2020-01-04' }), book('56 before', { read: '2020-01-05' }),
      book('same day'),
    ];
    expect(titles(arrivedWith(me, list))).toEqual(['same day', '56 after', '56 before']);
  });
  it('is empty without purchase dates', () => {
    const undated = many(3, { read: undefined });
    expect(arrivedWith(undated[0], undated)).toEqual([]);
  });
  it('is empty when nothing else arrived', () => {
    expect(arrivedWith(me, [me])).toEqual([]);
  });
});

describe('writtenInItsTime', () => {
  const me = book('me', { themes: ['a', 'b'] });
  // 14 books sharing both themes fill "Same currents", so the rest compete for this shelf.
  const closer = many(14, { themes: ['a', 'b'] });
  const rest = [
    book('5 before', { released: '1995', themes: ['a'] }), book('6 before', { released: '1994', themes: ['a'] }),
    book('5 after', { released: '2005', themes: ['a'] }), book('6 after', { released: '2006', themes: ['a'] }),
    book('no year', { released: '', themes: ['a'] }), book('no theme'),
  ];
  const all = [me, ...closer, ...rest];

  it('takes 5 years either way, with a shared theme, minus the first shelf', () => {
    expect(titles(writtenInItsTime(me, all, themeWeights(all)))).toEqual(['5 before', '5 after']);
  });
  it('is empty for a book without a release year', () => {
    const undated = { ...me, released: '' };
    expect(writtenInItsTime(undated, [undated, ...closer, ...rest], themeWeights(all))).toEqual([]);
  });
});

describe('sameMethod', () => {
  const me = book('me', { methodology: 'TOC', themes: ['a'] });
  it('keeps the method and puts the best theme overlap first', () => {
    const list = [
      me, book('plain', { methodology: 'TOC' }), book('close', { methodology: 'TOC', themes: ['a'] }),
      book('other', { methodology: 'Scrum', themes: ['a'] }),
    ];
    expect(titles(sameMethod(me, list, themeWeights(list)))).toEqual(['close', 'plain']);
  });
  it('is empty for a book without a method', () => {
    const none = book('none');
    expect(sameMethod(none, [none, book('also none')], themeWeights([none]))).toEqual([]);
  });
});

describe('sameAuthor', () => {
  const by = (title: string, author: string, released = '2000') => book(title, { author, released });
  const me = by('me', 'X');
  it('is uncapped, oldest release first, then by title, works without a year last', () => {
    const list = [
      me, by('no year', 'X', ''), by('b', 'X', '2001'), by('a', 'X', '2001'), by('old', 'X', '1990'),
      ...many(20, { author: 'X', released: '2010' }),
    ];
    const found = titles(sameAuthor(me, list));
    expect(found).toHaveLength(24);
    expect(found.slice(0, 3)).toEqual(['old', 'a', 'b']);
    expect(found.at(-1)).toBe('no year');
  });
  it('links co-authors and solo works both ways, and names the shared author', () => {
    const list = [by('duo', 'X & Y'), by('x', 'X'), by('y', 'Y'), by('both', 'Y & X')];
    expect(sameAuthor(list[0], list).map(n => [n.book.title, n.why]))
      .toEqual([['both', undefined], ['x', 'X'], ['y', 'Y']]);
    expect(titles(sameAuthor(list[2], list))).toEqual(['both', 'duo']);
  });
  it('does not take a translator for an author', () => {
    const list = [by('Odyssey', 'Homer (tr. Emily Wilson)'), by('hers', 'Emily Wilson'), by('Iliad', 'Homer')];
    expect(titles(sameAuthor(list[0], list))).toEqual(['Iliad']);
    expect(sameAuthor(list[1], list)).toEqual([]);
  });
  it('matches whole names, trimmed and case folded, and nothing fuzzier', () => {
    const list = [me, by('case', ' x '), by('initial', 'X F.'), by('part', 'Xavier')];
    expect(titles(sameAuthor(me, list))).toEqual(['case']);
  });
});
