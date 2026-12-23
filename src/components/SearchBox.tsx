'use client';

import { Suspense, useCallback, useEffect, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { bookHref } from '@/components/BookCard';
import { fetchCatalog } from '@/lib/search';

function FollowUrl({ follow }: { follow: (query: string) => void }) {
  const query = useSearchParams().get('q') ?? '';
  useEffect(() => follow(query), [query, follow]);
  return null;
}

export default function SearchBox() {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const onFront = usePathname() === '/';

  /** The URL holds the query. Follow it, except while the visitor is typing. */
  const follow = useCallback((query: string) => {
    const field = input.current;
    if (field && document.activeElement !== field) field.value = query;
  }, []);
  function show(query: string) {
    window.history.replaceState(null, '', query.trim() ? `/?q=${encodeURIComponent(query)}` : '/');
  }
  async function surprise() {
    const { books } = await fetchCatalog();
    router.push(bookHref(books[Math.floor(Math.random() * books.length)]));
  }

  return (
    // Off the front this submits natively to /?q=…, a document load on purpose: see PlainLink.
    <form className="search" role="search" action="/" onSubmit={e => { if (onFront) e.preventDefault(); }}>
      <input ref={input} name="q" type="search" autoComplete="off" aria-label="Search the library"
        placeholder="Title, author, theme or shelf"
        onFocus={() => { fetchCatalog().catch(() => {}); }}
        onChange={e => { if (onFront) show(e.target.value); }} />
      <button type="button" onClick={() => { surprise().catch(() => {}); }}>Surprise me</button>
      <Suspense><FollowUrl follow={follow} /></Suspense>
    </form>
  );
}
