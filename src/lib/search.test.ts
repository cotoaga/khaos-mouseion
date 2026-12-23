import { describe, expect, it } from 'vitest';
import { libraryOf } from './library';
import { bookSlug, fold, indexBySlug, searchBooks, type Book } from './search';

const { books } = libraryOf('owner');

const book = (over: Partial<Book>): Book => ({
  title: 't', author: 'a', released: '2020', read: '2021-01-01', medium: 'Kindle', type: 'Knowledge',
  category: 'Psychology', methodology: '', themes: [], cynefin: 'Confused',
  tetra: { business: 0, delivery: 0, design: 0, complexity: 0 }, ...over,
});

describe('fold', () => {
  it('drops case and diacritics, including letters without a combining mark', () => {
    expect(fold('Führen Übergröße Stanisław Ørsted')).toBe('fuhren ubergrosse stanislaw orsted');
  });
});

describe('bookSlug', () => {
  it('joins title and first author only', () => {
    expect(bookSlug({ title: 'The Goal', author: 'Eliyahu M. Goldratt & Dwight Jon Zimmerman' }))
      .toBe('the-goal-eliyahu-m-goldratt');
  });
  it('folds diacritics and trims the edges', () => {
    expect(bookSlug({ title: '„Müßiggang?"', author: 'José (Hg.)' })).toBe('mussiggang-jose-hg');
  });
});

describe('indexBySlug', () => {
  it('throws when two works share a slug', () => {
    expect(() => indexBySlug([book({ title: 'Über' }), book({ title: 'uber!' })])).toThrow(/collision "uber-a"/);
  });
  it('gives every work in the catalog its own slug', () => {
    expect(indexBySlug(books).size).toBe(books.length);
  });
});

describe('searchBooks', () => {
  const titles = (list: Book[], query: string) => searchBooks(list, query).map(b => b.title);

  it('puts title matches first, then the newest purchase', () => {
    const list = [
      book({ title: 'Other', methodology: 'Scrum', read: '2025-01-01' }),
      book({ title: 'Scrum old', read: '2015-01-01' }),
      book({ title: 'Scrum new', read: '2019-01-01' }),
    ];
    expect(titles(list, 'SCRUM')).toEqual(['Scrum new', 'Scrum old', 'Other']);
  });
  it('falls back to the newest release without purchase dates', () => {
    const list = ['2001', '', '2019'].map(released => book({ title: `Scrum ${released}`, released, read: undefined }));
    expect(titles(list, 'scrum')).toEqual(['Scrum 2019', 'Scrum 2001', 'Scrum ']);
  });
  it('needs every word, in any of title, author, shelf, themes and method', () => {
    const list = [book({ title: 'Alpha', author: 'Beta', category: 'Gamma', themes: ['delta'], methodology: 'TOC' })];
    expect(titles(list, 'toc delta gamma beta alpha')).toEqual(['Alpha']);
    expect(titles(list, 'alpha omega')).toEqual([]);
  });
  it('finds nothing for a blank query', () => {
    expect(titles(books, '  ')).toEqual([]);
  });
  it('answers the two reference queries on the real catalog', () => {
    expect(titles(books, 'scrum')).toHaveLength(24);
    expect(titles(books, 'fuhren')).toContain('Selbstorganisierte Teams führen');
  });
});
