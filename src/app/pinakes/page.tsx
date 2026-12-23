import PinakesView from '@/components/PinakesView';
import { libraryOf } from '@/lib/library';

// Read once at build time: the page is static and the catalog is built before it.
const bookCount = libraryOf('owner').books.length;

export const metadata = {
  title: 'PINAKES — KHAOS-Mouseion',
  description: `Catalog of Callimachus. ${bookCount.toLocaleString('en-US')} books, faceted by theme, category, and medium.`,
};

export default function PinakesPage() {
  return <PinakesView />;
}
