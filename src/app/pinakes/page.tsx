import { readFileSync } from 'fs';
import { join } from 'path';
import PinakesView from '@/components/PinakesView';

// Read once at build time: the page is static and the catalog is built before it.
const bookCount: number = JSON.parse(readFileSync(join(process.cwd(), 'public/pinakes.json'), 'utf8')).books.length;

export const metadata = {
  title: 'PINAKES — KHAOS-Mouseion',
  description: `Catalog of Callimachus. ${bookCount.toLocaleString('en-US')} books, faceted by theme, category, and medium.`,
};

export default function PinakesPage() {
  return <PinakesView />;
}
