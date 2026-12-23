import type { Metadata } from 'next';
import { WorkList } from '@/components/LibraryPage';
import { books, categories, shelfDefinitions } from '@/lib/library';

type Props = { params: Promise<{ name: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return categories.map(name => ({ name }));
}

/** Names arrive percent-encoded or plain, depending on who renders. No name holds a `%`. */
const nameOf = async ({ params }: Props) => decodeURIComponent((await params).name);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const name = await nameOf(props);
  return { title: `${name} — KHAOS-Mouseion`, description: shelfDefinitions[name] };
}

export default async function ShelfPage(props: Props) {
  const name = await nameOf(props);
  return (
    <WorkList kind="shelf" name={name} definition={shelfDefinitions[name]}
      works={books.filter(book => book.category === name)} />
  );
}
