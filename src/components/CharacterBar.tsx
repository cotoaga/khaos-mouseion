'use client';

import { useSyncExternalStore, type ReactNode } from 'react';

const read = () => document.cookie.match(/(?:^|; )mouseion-as=(visitor|guest)(?:;|$)/)?.[1] ?? null;
const unchanging = () => () => {};

/** A link that keeps the address and changes the character. The middleware does the switching. */
export function CharacterLink({ as, children }: { as: 'visitor' | 'guest' | 'owner'; children: ReactNode }) {
  return (
    <a href={`?as=${as}`} className="link" onClick={event => {
      const url = new URL(window.location.href);
      // The gate passes /cyril to everyone unread, so the switch happens at the front.
      if (url.pathname === '/cyril') url.pathname = '/';
      url.searchParams.set('as', as);
      event.currentTarget.href = url.href;
    }}>{children}</a>
  );
}

/** Never in the prerendered pages: the server renders nothing, the browser looks for the cookie. */
export default function CharacterBar() {
  const role = useSyncExternalStore(unchanging, read, () => null);
  if (!role) return null;
  const other = role === 'visitor' ? 'guest' : 'visitor';
  return (
    <div className="character-bar" role="status">
      In character: {role}. This is what a {role} sees.{' '}
      <CharacterLink as="owner">Back to owner</CharacterLink>
      {' · '}<CharacterLink as={other}>view as {other}</CharacterLink>
    </div>
  );
}
