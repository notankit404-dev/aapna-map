/* Aapna Map — service worker (Apple Maps Search copy). Shell assets precached for offline use. Cross-origin resources pass straight through. */
'use strict';

var VERSION = 'aapna-map-search-1.0.0';
var SHELL_CACHE = VERSION + '-shell';

var PRECACHE = [
  "./",
  "fonts/SFPro.woff2",
  "fonts/SFProItalic.woff2",
  "index.html",
  "manifest.webmanifest",
  "pictures/apple-maps-dark-en-US.svg",
  "pictures/apple-maps-en-US.svg",
  "pictures/favicon.png",
  "pictures/look-around-cone.png",
  "pictures/look-around-puck.png",
  "pictures/map-type-hybrid.png",
  "pictures/map-type-satellite.png",
  "pictures/map-type-standard.png",
  "pictures/picture-01.webp",
  "pictures/picture-01.webp.txt",
  "styles.css",
  "symbols/arrow.down.left.and.arrow.up.right.svg",
  "symbols/arrow.triangle.turn.up.right.semibold.svg",
  "symbols/arrow.up.right.and.arrow.down.left.svg",
  "symbols/arrow.up.right.svg",
  "symbols/binoculars.fill.svg",
  "symbols/binoculars.levelled.north.fill.svg",
  "symbols/checkmark.svg",
  "symbols/ellipsis.svg",
  "symbols/exclamationmark.bubble.svg",
  "symbols/location.semibold.svg",
  "symbols/magnifyingglass.semibold.svg",
  "symbols/magnifyingglass.svg",
  "symbols/map.fill.semibold.svg",
  "symbols/minus.semibold.svg",
  "symbols/plus.semibold.svg",
  "symbols/sidebar.left.semibold.svg",
  "symbols/square.and.arrow.up.svg",
  "symbols/square.grid.2x2.fill.semibold.svg",
  "symbols/wordmark-dark.svg",
  "symbols/wordmark-light.svg",
  "symbols/xmark.circle.fill.svg",
  "symbols/xmark.svg"
];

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
