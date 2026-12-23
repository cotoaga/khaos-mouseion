import type { Metadata } from 'next';
import { WorkList } from '@/components/LibraryPage';
import { books, themes, themeDefinitions } from '@/lib/library';

type Props = { params: Promise<{ name: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return themes.map(name => ({ name }));
}

/** Names arrive percent-encoded or plain, depending on who renders. No name holds a `%`. */
const nameOf = async ({ params }: Props) => decodeURIComponent((await params).name);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const name = await nameOf(props);
  return { title: `${name} — KHAOS-Mouseion`, description: themeDefinitions[name] };
}

export default async function ThemePage(props: Props) {
  const name = await nameOf(props);
  return (
    <WorkList kind="theme" name={name} definition={themeDefinitions[name]}
      works={books.filter(book => book.themes.includes(name))} />
  );
}
