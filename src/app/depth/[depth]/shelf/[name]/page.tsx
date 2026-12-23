import type { Metadata } from 'next';
import { WorkList } from '@/components/LibraryPage';
import { libraryOf, shelfDefinitions } from '@/lib/library';

type Props = { params: Promise<{ depth: string; name: string }> };

export const dynamicParams = false;

export function generateStaticParams({ params }: { params: { depth: string } }) {
  return libraryOf(params.depth).categories.map(name => ({ name }));
}

/** Names arrive percent-encoded or plain, depending on who renders. No name holds a `%`. */
const nameOf = async ({ params }: Props) => decodeURIComponent((await params).name);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const name = await nameOf(props);
  return { title: `${name} — KHAOS-Mouseion`, description: shelfDefinitions[name] };
}

export default async function ShelfPage(props: Props) {
  const name = await nameOf(props);
  const { depth } = await props.params;
  const { books, totals } = libraryOf(depth);
  return (
    <WorkList depth={depth} kind="shelf" name={name} definition={shelfDefinitions[name]}
      total={totals.categories[name]} works={books.filter(book => book.category === name)} />
  );
}
