// Keeps the game in the browser, so that it starts without a connection.
// scripts/build.js puts the list of files and their hashes in here.
//
// The code and the sound effects are stored right away. Everything else is stored
// when it is first used, or all at once when the page asks for it. A file is kept
// under its name and hash: a new version fetches only what has changed.

const FILES = {}; // path: [hash, size, needed at once]
const CACHE = 'kingdoms-of-plastic';
const FONTS = 'kingdoms-of-plastic-fonts';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

const key = (path) => new URL(`${path}?h=${FILES[path][0]}`, self.registration.scope).href;
const paths = Object.keys(FILES);

const sha = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Fetches one file. It is stored only if it is the one that belongs to this version. */
async function store(cache, path) {
  const res = await fetch(new URL(path, self.registration.scope), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  const bytes = await res.clone().arrayBuffer();
  if ((await sha(bytes)).startsWith(FILES[path][0])) await cache.put(key(path), res.clone());
  else if (FILES[path][2]) throw new Error(`${path} has changed`);
  return res;
}

const missing = async (cache, list) => {
  const have = new Set((await cache.keys()).map((r) => r.url));
  return list.filter((p) => !have.has(key(p)));
};

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all((await missing(cache, paths.filter((p) => FILES[p][2]))).map((p) => store(cache, p)));
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const wanted = new Set(paths.map(key));
      await Promise.all((await cache.keys()).filter((r) => !wanted.has(r.url)).map((r) => cache.delete(r)));
      await self.clients.claim();
    })(),
  );
});

/** Music is played by an <audio> element, which asks for a part of the file. */
async function part(res, range) {
  const wanted = /^bytes=(\d+)-(\d*)$/.exec(range || '');
  if (!wanted) return res;
  const bytes = await res.arrayBuffer();
  const from = Number(wanted[1]);
  const to = Math.min(wanted[2] ? Number(wanted[2]) : Infinity, bytes.byteLength - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${bytes.byteLength}` } });
  return new Response(bytes.slice(from, to + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Length': String(to - from + 1),
      'Content-Range': `bytes ${from}-${to}/${bytes.byteLength}`,
      'Accept-Ranges': 'bytes',
    },
  });
}

async function serve(path, request) {
  const cache = await caches.open(CACHE);
  const res = (await cache.match(key(path))) || (await store(cache, path));
  return part(res, request.headers.get('Range'));
}

async function font(request) {
  const cache = await caches.open(FONTS);
  const kept = await cache.match(request);
  if (kept) return kept;
  const res = await fetch(request);
  if (res.ok || res.type === 'opaque') await cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (FONT_HOSTS.includes(url.hostname)) return void e.respondWith(font(request));
  const { scope } = self.registration;
  if (!url.href.startsWith(scope)) return;
  const path = decodeURIComponent(`${url.origin}${url.pathname}`.slice(scope.length)) || 'index.html';
  if (Object.hasOwn(FILES, path)) e.respondWith(serve(path, request));
});

async function report(client) {
  const left = await missing(await caches.open(CACHE), paths);
  const bytes = (list) => list.reduce((n, p) => n + FILES[p][1], 0);
  client?.postMessage({ type: 'kept', left: bytes(left), total: bytes(paths) });
  return left;
}

self.addEventListener('message', (e) => {
  const { type } = e.data || {};
  if (type === 'state') e.waitUntil(report(e.source));
  if (type !== 'all') return;
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const left = await missing(cache, paths);
        // Three at a time, so that the game itself still gets what it asks for.
        const next = async () => {
          for (let p = left.shift(); p; p = left.shift()) {
            await store(cache, p);
            await report(e.source);
          }
        };
        await Promise.all([next(), next(), next()]);
        await report(e.source);
      } catch (err) {
        e.source?.postMessage({ type: 'failed', message: String(err?.message || err) });
      }
    })(),
  );
});
