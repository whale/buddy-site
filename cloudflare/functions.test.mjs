// The functions the way Cloudflare runs them, with a pretend GitHub, Ghost and cache.
// Nothing here reaches the internet. Run: node --test cloudflare/functions.test.mjs
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { onRequest as mac } from '../functions/api/mac.js';
import { onRequest as signup } from '../functions/api/signup.js';

const DMG = 'https://github.com/whale/buddy/releases/download/v1.2.3/Buddy_1.2.3_universal.dmg';
const PAGE = 'https://github.com/whale/buddy/releases/latest';
let calls, pretend, kept;

beforeEach(() => {
  calls = [];
  kept = new Map();
  pretend = (url) => { throw new Error('nothing pretends to be ' + url); };
  globalThis.caches = { default: { match: async (key) => kept.get(key)?.clone(), put: async (key, res) => void kept.set(key, res) } };
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url, ...init, headers: new Headers(init.headers) });
    return pretend(url, init);
  };
  console.error = () => {};
});
const ask = async (fn, path, init, site = 'https://buddy.whale.fyi') => {
  const waiting = [];
  const res = await fn({ request: new Request(site + path, init), waitUntil: (p) => waiting.push(p) });
  await Promise.all(waiting);
  return res;
};
const send = (body) => ask(signup, '/api/signup', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });

test('the Mac link goes to the current installer and is kept, so GitHub is asked once', async () => {
  pretend = () => Response.json({ tag_name: 'v1.2.3', assets: [{ name: 'latest.json' }, { name: 'Buddy_1.2.3_universal.dmg', browser_download_url: DMG }] });
  for (let i = 0; i < 3; i++) {
    const res = await ask(mac, '/api/mac?from=' + i);
    assert.deepEqual([res.status, res.headers.get('location')], [302, DMG]);
  }
  assert.equal(calls.length, 1);
});

test('when GitHub’s API says no, the releases page gives the installer', async () => {
  pretend = (url) =>
    url.startsWith('https://api.') ? new Response('', { status: 403 })
      : url === PAGE ? new Response(null, { status: 302, headers: { location: 'https://github.com/whale/buddy/releases/tag/v1.2.3' } })
      : new Response(null, { status: url === DMG ? 302 : 404 });
  assert.equal((await ask(mac, '/api/mac')).headers.get('location'), DMG);
});

test('never a dead end: with GitHub down it’s the releases page, and that isn’t kept', async () => {
  for (const down of [() => { throw new Error('down'); }, () => new Response('', { status: 500 })]) {
    pretend = down;
    const res = await ask(mac, '/api/mac');
    assert.deepEqual([res.status, res.headers.get('location'), res.headers.get('cache-control')], [302, PAGE, 'no-store']);
  }
  assert.equal(kept.size, 0);
});

test('a sign-up goes to Ghost, with a name on every call', async () => {
  pretend = (url) => (url.endsWith('/integrity-token/') ? new Response('token\n') : new Response('', { status: 201 }));
  const res = await send({ email: ' Someone@Example.com ' });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.ok(calls.every((c) => c.headers.get('user-agent')), 'Ghost answers 406 without one');
  const { email, integrityToken, redirect, labels } = JSON.parse(calls[1].body);
  assert.deepEqual({ email, integrityToken, redirect, labels }, {
    email: 'someone@example.com', integrityToken: 'token', redirect: 'https://buddy.whale.fyi/?welcome=1', labels: ['buddy']
  });
});

test('a sign-up that can’t work says why', async () => {
  pretend = (url) => (url.endsWith('/integrity-token/') ? new Response('token') : new Response('', { status: 429 }));
  assert.equal((await send({ email: 'someone@example.com' })).status, 429);
  pretend = () => new Response('', { status: 406 });
  assert.equal((await send({ email: 'someone@example.com' })).status, 500);
  calls = [];
  for (const body of ['', 'not json', {}, { email: 'nope' }, { email: '=cmd@example.com' }]) assert.equal((await send(body)).status, 400);
  assert.equal(calls.length, 0, 'none of those reach Ghost');
  const get = await ask(signup, '/api/signup');
  assert.deepEqual([get.status, get.headers.get('allow')], [405, 'POST']);
});

test('away from the site’s own addresses nothing reaches Ghost', async () => {
  pretend = () => new Response('token');
  const init = { method: 'POST', body: JSON.stringify({ email: 'someone@example.com' }) };
  for (const site of ['http://localhost:8788', 'http://127.0.0.1:8788', 'https://try-it.buddy-site.pages.dev', 'https://buddy-site-git-try-it.vercel.app', 'https://buddy.whale.fyi.example.com', 'https://buddy.whale.fyi:8788']) {
    assert.equal((await ask(signup, '/api/signup', init, site)).status, 503, site);
  }
  assert.equal(calls.length, 0);
  for (const site of ['https://buddy.whale.fyi', 'https://buddy-site-three.vercel.app', 'https://buddy-site.pages.dev', 'https://0a1b2c3d.buddy-site.pages.dev']) {
    assert.equal((await ask(signup, '/api/signup', init, site)).status, 200, site);
  }
});
