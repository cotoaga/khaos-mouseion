import Link from 'next/link';
import { BackLink, LibraryPage } from '@/components/LibraryPage';
import { purchaseYears, timeRows } from '@/lib/findings';
import { libraryOf } from '@/lib/library';

export const metadata = { title: 'What mattered when — KHAOS-Mouseion' };

/** Owner only: the middleware gates it. */
export default function TimePage() {
  const { books, themes, categories } = libraryOf('owner');
  const years = purchaseYears(books);
  const tables = [
    { id: 'themes', label: 'Themes', one: 'theme', kind: 'theme', tone: 'var(--lib-act)',
      rows: timeRows(years, themes, (book, name) => book.themes.includes(name)) },
    { id: 'shelves', label: 'Shelves', one: 'shelf', kind: 'shelf', tone: 'var(--lib-shelf)',
      rows: timeRows(years, categories, (book, name) => book.category === name) },
  ];
  return (
    <LibraryPage depth="owner">
      <section className="rows">
        <BackLink />
        <h1 className="mb-3 text-2xl">What mattered when</h1>
        <fieldset className="flex gap-4 text-xs">
          <legend className="sr-only">Rows</legend>
          {tables.map(({ id, label }) => (
            <label key={id}><input type="radio" name="rows" value={id} defaultChecked={id === 'themes'} /> {label}</label>
          ))}
        </fieldset>
        {tables.map(({ id, one, kind, tone, rows }) => (
          <div key={id} className={id}>
            <p className="muted mt-3 max-w-[66ch]">
              Each row is one {one}, each column a year of buying. A bright cell is that row&apos;s own strongest year.
              Rows are sorted by when their weight falls, so attention drifts from the top left to the bottom right.
            </p>
            <div className="heat">
              <table>
                <thead>
                  <tr><td />{years.map(y => <th key={y.year} scope="col" title={String(y.year)}>{String(y.year).slice(2)}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map(({ name, counts, max }) => (
                    <tr key={name}>
                      <th scope="row"><Link href={`/${kind}/${encodeURIComponent(name)}`} prefetch={false}>{name}</Link></th>
                      {counts.map((count, i) => (
                        <td key={years[i].year} tabIndex={0} className={count ? undefined : 'muted'}
                          title={`${name}, ${years[i].year}: ${count} of ${years[i].books.length} books`}
                          style={{ background: `color-mix(in srgb, ${tone} ${Math.round(6 + (max ? count / max : 0) * 74)}%, var(--lib-surface))` }}>
                          {count || '·'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </section>
    </LibraryPage>
  );
}
