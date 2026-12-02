// Service worker: lets the app open without internet once it has been loaded.
// App files are fetched from the network first (so your published changes show up)
// and taken from the cache when the phone is offline.

const CACHE = 'bibcit-v249';
const APP_FILES = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'letters.js',
  'audio/index.json',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  // the emoji pictures (see emoji/README.txt)
  'emoji/1f319.svg',
  'emoji/1f332.svg',
  'emoji/1f333.svg',
  'emoji/1f337.svg',
  'emoji/1f338.svg',
  'emoji/1f33b.svg',
  'emoji/1f33c.svg',
  'emoji/1f344.svg',
  'emoji/1f345.svg',
  'emoji/1f34c.svg',
  'emoji/1f34d.svg',
  'emoji/1f34e.svg',
  'emoji/1f35e.svg',
  'emoji/1f366.svg',
  'emoji/1f369.svg',
  'emoji/1f383.svg',
  'emoji/1f3a9.svg',
  'emoji/1f3c6.svg',
  'emoji/1f3e0.svg',
  'emoji/1f3e1.svg',
  'emoji/1f3f0.svg',
  'emoji/1f404.svg',
  'emoji/1f40d.svg',
  'emoji/1f410.svg',
  'emoji/1f418.svg',
  'emoji/1f41d.svg',
  'emoji/1f41f.svg',
  'emoji/1f42c.svg',
  'emoji/1f43b.svg',
  'emoji/1f440.svg',
  'emoji/1f442.svg',
  'emoji/1f443.svg',
  'emoji/1f444.svg',
  'emoji/1f446.svg',
  'emoji/1f467.svg',
  'emoji/1f469.svg',
  'emoji/31_20e3.svg',
  'emoji/1f986.svg',
  'emoji/1f457.svg',
  'emoji/1f680.svg',
  'emoji/1f916.svg',
  'emoji/2602.svg',
  'emoji/1f6aa.svg',
  'emoji/1f984.svg',
  'emoji/1f466.svg',
  'emoji/1f469_200d_1f467.svg',
  'emoji/1f48d.svg',
  'emoji/1f4cb.svg',
  'emoji/1f4d6.svg',
  'emoji/1f4de.svg',
  'emoji/1f4f1.svg',
  'emoji/1f501.svg',
  'emoji/1f50a.svg',
  'emoji/1f524.svg',
  'emoji/1f525.svg',
  'emoji/1f5bc.svg',
  'emoji/1f5fa.svg',
  'emoji/1f681.svg',
  'emoji/1f695.svg',
  'emoji/1f697.svg',
  'emoji/1f95a.svg',
  'emoji/1f95d.svg',
  'emoji/1f993.svg',
  'emoji/1f9b7.svg',
  'emoji/1f9d8.svg',
  'emoji/1f9e5.svg',
  'emoji/1f9e9.svg',
  'emoji/1f9f8.svg',
  'emoji/23f3.svg',
  'emoji/2600.svg',
  'emoji/2601.svg',
  'emoji/26bd.svg',
  'emoji/26f0.svg',
  'emoji/26fa.svg',
  'emoji/2708.svg',
  'emoji/270d.svg',
  'emoji/274c.svg',
  'emoji/2764.svg',
  'emoji/2b06.svg',
  'emoji/2b50.svg',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(APP_FILES)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== MUSIC_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function saveCopy(request, response) {
  if (response.ok || response.type === 'opaque') {
    const copy = response.clone();
    caches.open(CACHE).then(cache => cache.put(request, copy));
  }
  return response;
}

// The background music: downloaded whole once and kept on the phone (also offline). It has its own
// cache, so a new app version does not download it again; give MUSIC_CACHE a new name when the music
// file changes. The browser asks for a long sound in parts (a "range"): each part is cut out of the copy.
// Before the copy is saved, the music plays straight from the internet (no waiting for 5.5 MB),
// while the whole file is saved in the background (only one download at a time).
const MUSIC_CACHE = 'bibcit-music-1';
let savingMusic = null;
function saveMusic(url) {
  if (!savingMusic) {
    savingMusic = caches.open(MUSIC_CACHE)
      .then(cache => fetch(url).then(res => (res.status === 200 ? cache.put(url, res) : null)))
      .catch(() => {})
      .finally(() => { savingMusic = null; });
  }
  return savingMusic;
}
async function musicResponse(event) {
  const request = event.request;
  const cache = await caches.open(MUSIC_CACHE);
  let whole = await cache.match(request.url);
  const range = /bytes=(\d*)-(\d*)/.exec(request.headers.get('range') || '');
  if (!whole) {
    if (range) {
      // playing: from the internet now, saved meanwhile
      event.waitUntil(saveMusic(request.url));
      return fetch(request).catch(() => new Response('', { status: 504 }));
    }
    // the app's background download: save the copy
    await saveMusic(request.url);
    return (await cache.match(request.url)) || new Response('', { status: 504 });
  }
  if (!range) return whole;
  const data = await whole.arrayBuffer();
  const size = data.byteLength;
  let start = range[1] ? +range[1] : size - +range[2];
  let end = range[1] && range[2] ? Math.min(+range[2], size - 1) : size - 1;
  if (start >= size || start < 0) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(data.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': whole.headers.get('Content-Type') || 'audio/mp4',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin && url.pathname.includes('/api/')) return; // laptop server only
  if (url.origin === self.location.origin && url.pathname.includes('/music/')) {
    event.respondWith(musicResponse(event));
    return;
  }
  if (url.origin === self.location.origin) {
    event.respondWith(
      // 'no-cache': always ask GitHub whether the file changed (otherwise the phone may keep
      // using a downloaded copy for up to 10 minutes after you publish)
      fetch(request, { cache: 'no-cache' })
        .then(response => saveCopy(request, response))
        .catch(() =>
          caches.match(request, { ignoreSearch: true })
            .then(hit => hit || caches.match('index.html'))
        )
    );
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    // The font never changes: use the saved copy when there is one.
    event.respondWith(
      caches.match(request).then(hit => hit || fetch(request).then(response => saveCopy(request, response)))
    );
  }
});
