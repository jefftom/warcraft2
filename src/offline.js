// The build for web servers can be installed as an app and played without a
// connection. The work is done by web/sw.js; this is the page's side of it.

const MB = 1024 * 1024;

/**
 * Starts the service worker, if this page came with one, and fills in the part of
 * the settings about it: `section` (hidden until there is something to offer),
 * `keep`, `install` (buttons) and `note` (a line of text).
 */
export function startOffline({ section, keep, install, note }) {
  const worker = document.querySelector('script[data-worker]')?.dataset.worker;
  if (!worker || !window.isSecureContext || !navigator.serviceWorker) return;
  const { serviceWorker } = navigator;
  const send = async (type) => (await serviceWorker.ready).active.postMessage({ type });
  let busy = false;

  const fetchAll = () => {
    busy = true;
    keep.disabled = true;
    // Ask the browser not to clear this away when the disk fills up; saved games gain from it too.
    navigator.storage?.persist?.().catch(() => {});
    return send('all');
  };

  serviceWorker.addEventListener('message', ({ data }) => {
    if (data?.type === 'kept') {
      const { left, total } = data;
      section.hidden = false;
      if (!left) busy = false;
      keep.hidden = !left;
      keep.disabled = busy;
      keep.textContent = busy ? `Fetching, ${Math.floor((1 - left / total) * 100)} percent` : `Keep the whole game here (${Math.ceil(left / MB)} MB)`;
      note.textContent = left ? 'The game itself already starts without a connection. Some voices and music still need one.' : 'The whole game is on this device. It needs no connection, except to play with friends.';
    } else if (data?.type === 'failed') {
      busy = false;
      keep.disabled = false;
      keep.textContent = 'Try again';
      note.textContent = "Not everything could be fetched. Is there a connection, and enough room on the device?";
    }
  });

  let prompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    prompt = e;
    install.hidden = false;
  });
  install.addEventListener('click', () => {
    prompt?.prompt();
    prompt = null;
    install.hidden = true;
  });
  keep.addEventListener('click', fetchAll);

  serviceWorker.register(worker).then(
    () => {
      // Whoever installs the game wants all of it, unless they are saving data.
      const app = ['fullscreen', 'standalone'].some((mode) => matchMedia(`(display-mode: ${mode})`).matches) && !document.fullscreenElement;
      if (app && !navigator.connection?.saveData) return fetchAll();
      return send('state');
    },
    () => {}, // some hosts don't allow it; the game plays all the same
  );
}
