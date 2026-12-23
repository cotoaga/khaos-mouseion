import { NextRequest } from 'next/server';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { middleware } from './middleware';

// The signature check has its own tests. Here the session cookie simply names the person.
vi.mock('@/lib/khaos-id', () => ({
  verifySessionCookies: async (list: { name: string; value: string }[]) => {
    const session = list.find(cookie => cookie.name === 'session');
    return session ? { email: session.value } : null;
  },
}));
vi.stubEnv('KHAOS_OWNER_EMAILS', 'owner@x.io');
afterAll(() => { vi.unstubAllEnvs(); });

const SESSIONS = { visitor: '', guest: 'session=guest@x.io', owner: 'session=owner@x.io' };
const ADDRESSES = ['/', '/pinakes.json', '/time', '/book/unknown-book', '/whoami', '/no-such-page'];

async function get(who: keyof typeof SESSIONS, address: string, character?: string) {
  const cookie = [SESSIONS[who], character === undefined ? '' : `mouseion-as=${character}`].filter(Boolean).join('; ');
  const { status, headers } = await middleware(new NextRequest(`https://m.test${address}`, { headers: { cookie } }));
  return {
    status,
    rewrite: headers.get('x-middleware-rewrite'),
    location: headers.get('location'),
    cookie: headers.get('set-cookie'),
  };
}

describe('the character never raises', () => {
  it.each(['visitor', 'guest'] as const)('a %s gets what they got before, whatever the cookie says', async who => {
    for (const address of ADDRESSES) {
      const before = await get(who, address);
      for (const forged of ['owner', 'guest', 'visitor', 'root', '', '../owner']) {
        expect(await get(who, address, forged)).toEqual(before);
      }
    }
  });

  it('?as= from a guest or a visitor is dropped without effect', async () => {
    for (const [who, address] of [['guest', '/'], ['guest', '/time'], ['guest', '/pinakes.json'], ['visitor', '/'], ['visitor', '/time']] as const) {
      for (const as of ['owner', 'guest', 'visitor']) {
        expect(await get(who, `${address}?as=${as}`)).toEqual(await get(who, address));
      }
    }
  });
});

describe('the owner may lower his own depth', () => {
  it('a character gets what that role gets, except at /whoami', async () => {
    for (const role of ['visitor', 'guest'] as const) {
      for (const address of ADDRESSES.filter(a => a !== '/whoami' && a !== '/no-such-page')) {
        expect(await get('owner', address, role)).toEqual(await get(role, address));
      }
      expect(await get('owner', '/whoami', role)).toEqual(await get('owner', '/whoami'));
    }
  });

  it('a nonsense cookie leaves the owner the owner', async () => {
    for (const forged of ['root', '', '../owner', 'owner', 'Visitor']) {
      for (const address of ADDRESSES) expect(await get('owner', address, forged)).toEqual(await get('owner', address));
    }
  });

  it('?as= sets or clears the cookie and returns to the same address, also in character', async () => {
    const set = await get('owner', '/time?q=scrum&as=visitor');
    expect(set).toMatchObject({ status: 307, location: 'https://m.test/time?q=scrum' });
    expect(set.cookie).toBe('mouseion-as=visitor; Path=/; Secure; SameSite=lax');
    for (const as of ['owner', 'root', '']) {
      const cleared = await get('owner', `/?as=${as}`, 'guest');
      expect(cleared).toMatchObject({ status: 307, location: 'https://m.test/' });
      expect(cleared.cookie).toMatch(/^mouseion-as=; .*Max-Age=0/);
    }
  });
});
