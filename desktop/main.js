// The game as a desktop program: a window around the web build, nothing more.
// The page has no access to the computer. It is served under an address of its
// own, so that the browser part keeps saved games and settings between versions.
//
// `node assemble.mjs` puts this file, the web build and the relay into app/.

import { writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BrowserWindow, Menu, app, protocol, session, shell } from 'electron';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const WEB = join(HERE, 'web');
const HOME = 'kop://game/';
const PORT = 8080; // where the page looks for a relay on this computer
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const POLICY = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob: ws: wss:",
  "object-src 'none'",
  "base-uri 'none'",
].join('; ');
// What the page may ask for. Everything else is refused.
const ALLOWED = ['fullscreen', 'keyboardLock', 'persistent-storage'];

protocol.registerSchemesAsPrivileged([{ scheme: 'kop', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

/** One file of the web build. Music asks for a part of the file at a time. */
async function serve(request) {
  const url = new URL(request.url);
  const file = normalize(join(WEB, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  if (url.host !== 'game' || !file.startsWith(WEB + sep)) return new Response(null, { status: 404 });
  let bytes;
  try {
    bytes = await readFile(file);
  } catch {
    return new Response(null, { status: 404 });
  }
  const headers = { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Content-Security-Policy': POLICY };
  const wanted = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('Range') || '');
  if (!wanted) return new Response(bytes, { headers });
  const from = Number(wanted[1]);
  const to = Math.min(wanted[2] ? Number(wanted[2]) : Infinity, bytes.length - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${bytes.length}` } });
  return new Response(bytes.subarray(from, to + 1), { status: 206, headers: { ...headers, 'Content-Range': `bytes ${from}-${to}/${bytes.length}` } });
}

// Whoever hosts a game on this computer needs a relay. It starts with the first
// connection to it, and friends on the same network can then reach it as well.
let relay = null;
function startRelay() {
  relay ||= import('./relay.js').then(
    ({ Relay }) =>
      new Promise((done) => {
        const server = createServer((req, res) => res.writeHead(200, { 'Content-Type': 'text/plain' }).end('Kingdoms of Plastic relay server\n'));
        server.once('error', done); // somebody else has the port: perhaps another relay
        server.listen(PORT, () => {
          new Relay(server);
          done();
        });
      }),
  );
  return relay;
}

const memory = () => join(app.getPath('userData'), 'window.json');

async function open() {
  const kept = await readFile(memory(), 'utf8').then(JSON.parse).catch(() => ({}));
  const win = new BrowserWindow({
    width: 1360,
    height: 850,
    minWidth: 800,
    minHeight: 520,
    backgroundColor: '#14100c',
    show: false,
    title: 'Kingdoms of Plastic',
    icon: join(WEB, 'icons/icon-512.png'),
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.once('ready-to-show', () => (kept.maximized === false ? win.show() : win.maximize()));
  const { webContents: page } = win;
  page.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  page.on('will-navigate', (e, url) => {
    if (!url.startsWith(HOME)) e.preventDefault();
  });
  // The page has a switch for the full screen in its settings; the usual keys do the same.
  const full = () => page.executeJavaScript('document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()', true).catch(() => {});
  let isFull = false;
  page.on('before-input-event', (e, { type, key, alt, isAutoRepeat }) => {
    if (type !== 'keyDown') return;
    if (key === 'F11' || (alt && key === 'Enter')) {
      e.preventDefault();
      if (!isAutoRepeat) full();
    } else if (key === 'Escape' && isFull) {
      // Esc would leave the full screen, but in the game it is the menu.
      e.preventDefault();
      page.executeJavaScript("(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })), 0").catch(() => {});
    }
  });
  win.on('enter-html-full-screen', () => (isFull = true));
  win.on('leave-html-full-screen', () => (isFull = false));
  win.on('close', () => {
    kept.full = isFull;
    if (!isFull) kept.maximized = win.isMaximized();
    try {
      writeFileSync(memory(), JSON.stringify(kept));
    } catch {
      // It opens in its usual size next time.
    }
  });
  await win.loadURL(`${HOME}?desktop`);
  if (kept.full) await full();
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    protocol.handle('kop', serve);
    session.defaultSession.setPermissionRequestHandler((_, permission, answer) => answer(ALLOWED.includes(permission)));
    session.defaultSession.setPermissionCheckHandler((_, permission) => ALLOWED.includes(permission));
    session.defaultSession.webRequest.onBeforeRequest({ urls: [`ws://localhost:${PORT}/*`] }, (_, go) => startRelay().then(() => go({})));
    open();
  });
}
