import handler from '../../api/mac.js';
import { run } from '../../cloudflare/run.js';

const answer = run(handler);

// Vercel's edge keeps the answer for the ten minutes api/mac.js asks for. Cloudflare doesn't
// keep what a function says unless it's told to, so GitHub would be asked for every visitor.
export async function onRequest(context) {
  const key = new URL('/api/mac', context.request.url).href;
  const kept = await caches.default.match(key);
  if (kept) return kept;
  const fresh = await answer(context);
  if (fresh.headers.get('Cache-Control').includes('s-maxage')) {
    context.waitUntil(caches.default.put(key, fresh.clone()));
  }
  return fresh;
}
