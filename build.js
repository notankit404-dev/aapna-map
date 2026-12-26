'use strict';
/* Build script: assembles the 1:1 Apple Maps Search copy as "Aapna Map".
   - downloads every external asset (fonts, symbols, images) for offline use
   - inlines the two SVG drawings
   - rewrites styles.css urls to local copies
   - renames the brand "Apple Maps" -> "Aapna Map" (user's app name) */
const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

async function fetchBuf(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Referer: 'https://www.apple.com/' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const ab = await res.arrayBuffer();
  return Buffer.from(ab);
}

function writeFile(dir, name, buf) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), buf);
}

// ---------- 1. download assets ----------
async function downloadAssets() {
  const css = fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8');
  const urls = [...new Set(css.match(/url\("([^"]+)"\)/g).map(m => m.slice(5, -2)))];

  const symbolBase = 'https://maps.apple.com/static/maps-app-web-client/images/symbols/';
  const imgBase = 'https://maps.apple.com/static/maps-app-web-client/images/';

  const jobs = [];
  for (const u of urls) {
    if (u.startsWith('https://www.apple.com/wss/fonts/') && u.endsWith('.woff2')) {
      jobs.push({ url: u, dir: 'fonts', name: path.basename(u) });
    } else if (u.startsWith(symbolBase)) {
      jobs.push({ url: u, dir: 'symbols', name: path.basename(u) });
    } else if (u.startsWith(imgBase)) {
      jobs.push({ url: u, dir: 'pictures', name: path.basename(u) });
    }
  }

  // POI icons from the section html (cdn.apple-mapkit.com)
  const section = fs.readFileSync(path.join(SRC, 'sections', '01-footer.html'), 'utf8');
  const poiUrls = [...new Set(section.match(/src="([^"]*apple-mapkit[^"]*)"/g).map(m =>
    m.slice(5, -1).replace(/&amp;/g, '&')
  ))];
  let i = 0;
  for (const u of poiUrls) {
    jobs.push({ url: u, dir: 'pictures/poi', name: `poi-${i++}.png` });
  }

  // brand wordmarks are created below, not downloaded

  let ok = 0, fail = 0;
  for (const job of jobs) {
    try {
      const buf = await fetchBuf(job.url);
      writeFile(path.join(ROOT, job.dir), job.name, buf);
      ok++;
    } catch (e) {
      fail++;
      console.warn('FAIL', job.url, e.message);
    }
  }
  console.log(`assets: ${ok} ok, ${fail} failed`);
}

// ---------- 2. inline drawings + build index.html ----------
function buildIndex() {
  let section = fs.readFileSync(path.join(SRC, 'sections', '01-footer.html'), 'utf8');

  // picture data file -> real image
  section = section.replace(
    'src="sitepeel-file:pictures/picture-01.webp.txt"',
    'src="pictures/picture-01.webp"'
  );

  // inline SVG drawings (replace the whole stand-in tag with file markup)
  for (const num of [1, 2]) {
    const file = `drawings/drawing-0${num}.svg`;
    const svg = fs.readFileSync(path.join(SRC, file), 'utf8').trim();
    const re = new RegExp(`<svg[^>]*data-sitepeel-file="${file}"[^>]*></svg>`);
    section = section.replace(re, svg);
    if (re.test(section)) throw new Error(`drawing ${num} not inlined`);
  }

  let html = fs.readFileSync(path.join(SRC, 'layout.html'), 'utf8');
  // insert section at the SECTION 01 comment (no wrapper div)
  html = html.replace(/<!-- SECTION 01: sections\/01-footer\.html -->/, section);

  // brand renames: Apple Maps -> Aapna Map (user's own app name)
  html = html.replace('<title>Search - Apple Maps</title>', '<title>Search - Aapna Map</title>');
  html = html.replace(/aria-label="Apple Maps"/g, 'aria-label="Aapna Map"');
  html = html.replace(/<h1 class="visually-hidden">Apple Maps<\/h1>/g, '<h1 class="visually-hidden">Aapna Map</h1>');
  html = html.replace('placeholder="Apple Maps"', 'placeholder="Aapna Map"');
  html = html.replace('Copyright © 2026 Apple Inc.', 'Copyright © 2026 Aapna Map Inc.');

  // favicon -> local copy
  html = html.replace(
    '<link rel="icon" href="https://maps.apple.com/static/maps-app-web-client/images/maps-app-icon-120x120.png">',
    '<link rel="icon" href="pictures/favicon.png">'
  );

  fs.writeFileSync(path.join(ROOT, 'index.html'), html);
  console.log('index.html written');
}

// ---------- 3. styles.css with local urls ----------
function buildStyles() {
  let css = fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8');

  const fontMap = {
    'https://www.apple.com/wss/fonts/SF-Pro/v4/SFPro.woff2': 'fonts/SFPro.woff2',
    'https://www.apple.com/wss/fonts/SF-Pro/v4/SFProItalic.woff2': 'fonts/SFProItalic.woff2',
    'https://maps.apple.com/static/maps-app-web-client/apl/assets/fonts/SFSymbolsAPL-Semibold.woff2': 'fonts/SFSymbolsAPL-Semibold.woff2',
    'https://maps.apple.com/static/maps-app-web-client/apl/assets/fonts/SFSymbolsAPL-Regular.woff2': 'fonts/SFSymbolsAPL-Regular.woff2'
  };
  for (const [u, local] of Object.entries(fontMap)) {
    css = css.split(u).join(local);
  }
  // drop the truetype fallbacks (external, blocked for other sites)
  css = css.replace(/ format\("truetype"\)/g, '');
  css = css.replace(/, url\("https:\/\/www\.apple\.com\/wss\/fonts\/SF-Pro\/v4\/SFPro\.ttf"\)/g, '');
  css = css.replace(/, url\("https:\/\/www\.apple\.com\/wss\/fonts\/SF-Pro\/v4\/SFProItalic\.ttf"\)/g, '');

  const symbolBase = 'https://maps.apple.com/static/maps-app-web-client/images/symbols/';
  css = css.replace(new RegExp(symbolBase, 'g'), 'symbols/');

  const imgBase = 'https://maps.apple.com/static/maps-app-web-client/images/';
  css = css.replace(new RegExp(imgBase, 'g'), 'pictures/');

  // brand wordmark (own app) replaces the Apple brand svg
  css = css.replaceAll(
    'url("pictures/apple-maps-en-US.svg")',
    'url("symbols/wordmark-light.svg")'
  );
  css = css.replaceAll(
    'url("pictures/apple-maps-dark-en-US.svg")',
    'url("symbols/wordmark-dark.svg")'
  );

  fs.writeFileSync(path.join(ROOT, 'styles.css'), css);
  console.log('styles.css written');
}

// ---------- 4. wordmark logos ----------
function writeWordmarks() {
  const light = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 142 60"><text x="4" y="44" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif" font-weight="700" font-size="44" fill="#1d1d1f">Aapna Map</text></svg>';
  const dark = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 142 60"><text x="4" y="44" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif" font-weight="700" font-size="44" fill="#ffffff">Aapna Map</text></svg>';
  fs.writeFileSync(path.join(ROOT, 'symbols', 'wordmark-light.svg'), light);
  fs.writeFileSync(path.join(ROOT, 'symbols', 'wordmark-dark.svg'), dark);
  console.log('wordmarks written');
}

// ---------- 5. service worker ----------
function buildSW() {
  const precache = [
    './', 'index.html', 'manifest.webmanifest', 'styles.css'
  ];
  for (const dir of ['fonts', 'symbols', 'pictures']) {
    for (const f of fs.readdirSync(path.join(ROOT, dir))) {
      precache.push(dir + '/' + f);
    }
  }
  precache.sort();
  const sw = `/* Aapna Map — service worker (Apple Maps Search copy). Shell assets precached for offline use. Cross-origin resources pass straight through. */
'use strict';

var VERSION = 'aapna-map-search-1.0.0';
var SHELL_CACHE = VERSION + '-shell';

var PRECACHE = ${JSON.stringify(precache, null, 2)};

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      return cache.addAll(PRECACHE.map(function (url) { return new Request(url, { cache: 'reload' }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('aapna-map-') === 0 && k !== SHELL_CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; // cross-origin: straight to network
  event.respondWith(
    caches.open(SHELL_CACHE).then(function (cache) {
      return cache.match(req).then(function (hit) {
        var network = fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(function () {});
          return res;
        }).catch(function () {
          if (hit) return hit;
          if (req.mode === 'navigate') return cache.match('index.html');
          return new Response('', { status: 504, statusText: 'Offline' });
        });
        if (hit) { network.catch(function () {}); return hit; }
        return network;
      });
    })
  );
});
`;
  fs.writeFileSync(path.join(ROOT, 'sw.js'), sw);
  console.log('sw.js written with', precache.length, 'assets');
}

(async function main() {
  await downloadAssets();
  writeWordmarks();
  buildIndex();
  buildStyles();
  buildSW();
  console.log('BUILD COMPLETE');
})();
