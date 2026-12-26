/* Aapna Map — application logic (vanilla JS + Leaflet 1.9, no build step). */
(function () {
  'use strict';
  var DATA = window.AAPNA_DATA;
  var ICONS = window.AAPNA_ICONS;
  if (!DATA || !ICONS || !window.L) {
    document.body.innerHTML = '<div style="padding:32px;font-family:sans-serif"><h1>Aapna Map</h1><p>This app could not start because its local assets did not load. Reopen the app or refresh the page.</p></div>';
    return;
  }
  var svgIcon = ICONS.svgIcon;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- Constants & small helpers ---------- */
  var START = { lat: DATA.center.lat, lon: DATA.center.lon, zoom: 14 };
  var GUWAHATI = { lat: DATA.center.lat, lon: DATA.center.lon };
  var HOST = 'https://notankit404-dev.github.io/aapna-map/';
  var OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
  var OVERPASS_FILTERS = {
    gas: 'nwr["amenity"="fuel"]',
    train: 'nwr["railway"="station"]',
    hotel: 'nwr["tourism"="hotel"]',
    lunch: 'nwr["amenity"~"^(restaurant|fast_food|food_court)$"]',
    attraction: 'nwr["tourism"~"^(attraction|museum|viewpoint|zoo|theme_park|gallery|planetarium)$"]',
    parking: 'nwr["amenity"="parking"]',
    cafe: 'nwr["amenity"="cafe"]'
  };
  var EXTRA_CATS = {
    place: { id: 'place', label: 'Place', singular: 'Place', kind: 'Place', color: '#0d9488', icon: 'pin' },
    search: { id: 'search', label: 'Search result', singular: 'Search result', kind: 'Search', color: '#64748b', icon: 'search' }
  };
  var CAT_BY_ID = {};
  DATA.categories.forEach(function (c) { CAT_BY_ID[c.id] = c; });
  function catMeta(id) {
    if (id === 'market') return { id: 'market', label: 'Market', singular: 'Market', kind: 'Market', color: (DATA.icons && DATA.icons.market && DATA.icons.market.color) || '#ff9500', icon: 'market' };
    return CAT_BY_ID[id] || EXTRA_CATS[id] || EXTRA_CATS.search;
  }
  function catBadge(id, extra) { var m = catMeta(id); return '<span class="cat-badge ' + (extra || '') + '" style="--c:' + m.color + '" aria-hidden="true">' + svgIcon(m.icon, 'cat-ic') + '</span>'; }

  function haversine(a, b) {
    var R = 6371000, p = Math.PI / 180;
    var dLat = (b.lat - a.lat) * p, dLon = (b.lon - a.lon) * p;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * p) * Math.cos(b.lat * p) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  }
  function fmtDist(m) { m = Math.max(0, m || 0); if (m < 1000) return Math.round(m / 10) * 10 + ' m'; return (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km'; }
  function fmtDur(sec) { var min = Math.round((sec || 0) / 60); if (min < 1) return 'under 1 min'; if (min < 60) return min + ' min'; var h = Math.floor(min / 60), r = min % 60; return h + ' h' + (r ? ' ' + r + ' min' : ''); }
  function fmtRouteDist(m) { m = m || 0; if (m < 950) return Math.round(m) + ' m'; return (m / 1000).toFixed(m < 9500 ? 1 : 0) + ' km'; }
  function shortAddress(p) {
    var a = (p.address || '').trim();
    if (!a) return '';
    var parts = a.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    // Drop the leading place name if it duplicates the name, and the trailing country.
    if (parts.length && p.name && parts[0].toLowerCase() === String(p.name).toLowerCase()) parts.shift();
    if (parts.length > 1 && /^india$/i.test(parts[parts.length - 1])) parts.pop();
    return parts.join(', ');
  }
  function debounce(fn, ms) { var t; return function () { var a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms); }; }
  function infoIconHtml(name, cls) { return svgIcon(name, cls || 'ic'); }

  /* ---------- Theme (Auto / Light / Dark) ---------- */
  var THEME_KEY = 'aapna.theme';
  var themePref = 'auto';
  try { var savedTheme = localStorage.getItem(THEME_KEY); if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'auto') themePref = savedTheme; } catch (e) {}
  var darkMQ = window.matchMedia('(prefers-color-scheme: dark)');
  function effectiveTheme() { return themePref === 'auto' ? (darkMQ.matches ? 'dark' : 'light') : themePref; }
  function applyTheme() {
    var t = effectiveTheme();
    document.documentElement.dataset.theme = t;
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#2b2b2b' : '#f2f2f2');
    var label = themePref === 'auto' ? 'Auto' : (themePref === 'light' ? 'Light' : 'Dark');
    $$('.theme-label').forEach(function (n) { n.textContent = label; });
    var ic = themePref === 'auto' ? 'contrast' : (themePref === 'light' ? 'sun' : 'moon');
    $$('[data-theme-ic]').forEach(function (n) { n.innerHTML = svgIcon(ic); });
    $$('#btn-theme-nav, #btn-theme, #btn-theme-mobile').forEach(function (b) {
      b.setAttribute('aria-label', 'Appearance: ' + label + '. Change theme');
      b.title = 'Appearance: ' + label;
    });
    if (mapReady) refreshTilesForTheme();
  }
  function cycleTheme() {
    themePref = themePref === 'auto' ? 'light' : (themePref === 'light' ? 'dark' : 'auto');
    try { localStorage.setItem(THEME_KEY, themePref); } catch (e) {}
    applyTheme();
    toast('Appearance: ' + (themePref === 'auto' ? 'match device' : themePref));
  }
  if (darkMQ.addEventListener) darkMQ.addEventListener('change', function () { if (themePref === 'auto') applyTheme(); });
  else if (darkMQ.addListener) darkMQ.addListener(function () { if (themePref === 'auto') applyTheme(); });

  /* ---------- Toast ---------- */
  var toastTimer = null;
  function toast(msg, ms) {
    var box = $('#map-toast');
    if (!box) return;
    box.textContent = msg;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.hidden = true; }, ms || 3400);
  }

  /* ---------- Map ---------- */
  var map = null, mapReady = false;
  var tileLayers = [], maptype = null;
  var markersGroup = null, routeGroup = null, markerIndex = {};
  var userMarker = null, userAim = null, userLatLon = null;
  var TILES = {
    street: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', attr: 'Tiles © Esri — HERE, Garmin, © OpenStreetMap contributors', maxZoom: 19 },
    streetDarkBase: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', attr: 'Tiles © Esri — HERE, Garmin, © OpenStreetMap contributors', maxZoom: 19 },
    streetDarkRef: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', attr: '', maxZoom: 19 },
    imagery: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attr: 'Tiles © Esri, Vantor, Earthstar Geographics, GIS User Community', maxZoom: 19 },
    roads: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', attr: '', maxZoom: 19 },
    boundaries: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', attr: '', maxZoom: 19 }
  };

  function setMapType(type, force) {
    if (!mapReady || (!force && maptype === type)) return;
    maptype = type;
    tileLayers.forEach(function (l) { map.removeLayer(l); });
    tileLayers = [];
    var dark = effectiveTheme() === 'dark';
    var keys;
    if (type === 'satellite') keys = ['imagery'];
    else if (type === 'hybrid') keys = ['imagery', 'roads', 'boundaries'];
    else keys = dark ? ['streetDarkBase', 'streetDarkRef'] : ['street'];
    keys.forEach(function (k) {
      var t = TILES[k];
      var layer = L.tileLayer(t.url, { maxZoom: t.maxZoom, minZoom: 3, attribution: t.attr || undefined, zIndex: k === 'street' || k === 'imagery' || k === 'streetDarkBase' ? 1 : 2 });
      layer.addTo(map);
      tileLayers.push(layer);
    });
    $$('.maptype-btn').forEach(function (b) { b.setAttribute('aria-checked', b.dataset.maptype === type ? 'true' : 'false'); });
    try { localStorage.setItem('aapna.maptype', type); } catch (e) {}
  }
  function refreshTilesForTheme() { if (maptype === 'standard') setMapType('standard', true); }

  function initMap() {
    map = L.map('map', { zoomControl: false, attributionControl: false, minZoom: 3, maxZoom: 19 });
    if (typeof map.attributionControl !== 'object') {
      var attribution = L.control.attribution({ prefix: false, position: 'bottomleft' });
      attribution.addTo(map);
    }
    map.setView([START.lat, START.lon], START.zoom);
    markersGroup = L.layerGroup().addTo(map);
    routeGroup = L.layerGroup().addTo(map);
    mapReady = true;
    var savedType = 'standard';
    try { var s = localStorage.getItem('aapna.maptype'); if (s === 'standard' || s === 'satellite' || s === 'hybrid') savedType = s; } catch (e) {}
    setMapType(savedType, true);
  }

  /* ---------- Pins ---------- */
  function pinIcon(catId, selected) {
    var m = catMeta(catId);
    var glyph = ICONS.GLYPHS[m.icon] || ICONS.GLYPHS.search;
    var html = '<div class="pin' + (selected ? ' is-selected' : '') + '" style="color:#fff">' +
      '<svg viewBox="0 0 34 42" width="34" height="42" aria-hidden="true">' +
      '<path d="M17 1.6C8.8 1.6 2.2 8.1 2.2 16.2 2.2 26.8 14.4 38 17 41.2 19.6 38 31.8 26.8 31.8 16.2 31.8 8.1 25.2 1.6 17 1.6Z" fill="' + m.color + '" stroke="#fff" stroke-width="2"/>' +
      '<g transform="translate(8.3 6.9) scale(0.72)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + glyph + '</g>' +
      '</svg></div>';
    return L.divIcon({ className: 'pin-wrap', html: html, iconSize: [34, 42], iconAnchor: [17, 41] });
  }

  function addMarker(p) {
    var marker = L.marker([p.lat, p.lon], { icon: pinIcon(p.category, false), title: p.name, keyboard: false, riseOnHover: true });
    marker.on('click', function () {
      openPlace(p, { push: true });
    });
    marker.addTo(markersGroup);
    markerIndex[p.id] = { marker: marker, place: p };
    return marker;
  }
  function setPlacesOnMap(places, max) {
    markersGroup.clearLayers();
    markerIndex = {};
    (places || []).slice(0, max || 40).forEach(addMarker);
  }
  function selectMarker(id) {
    Object.keys(markerIndex).forEach(function (k) {
      var e = markerIndex[k], on = k === id;
      e.marker.setIcon(pinIcon(e.place.category, on));
      e.marker.setZIndexOffset(on ? 500 : 0);
    });
  }
  function ensureMarker(p) {
    if (!markerIndex[p.id]) addMarker(p);
    selectMarker(p.id);
  }
  function clearRoute() { routeGroup.clearLayers(); }
  function drawRoute(coords, opts) {
    clearRoute();
    opts = opts || {};
    if (!coords || coords.length < 2) return;
    var casing = L.polyline(coords, { color: '#ffffff', weight: 8, opacity: 0.95, lineJoin: 'round', lineCap: 'round', interactive: false }).addTo(routeGroup);
    var line = L.polyline(coords, { color: opts.color || '#0a7cff', weight: 5, opacity: 0.95, lineJoin: 'round', lineCap: 'round', interactive: false }).addTo(routeGroup);
    if (opts.dash) line.setStyle({ dashArray: '2 9', weight: 5 });
    return { casing: casing, line: line };
  }
  function fitToPlaces(places) {
    var pts = (places || []).filter(function (p) { return typeof p.lat === 'number' && typeof p.lon === 'number'; }).map(function (p) { return [p.lat, p.lon]; });
    if (!pts.length) return;
    if (pts.length === 1) { map.setView(pts[0], Math.max(map.getZoom(), 15), { animate: true }); return; }
    var bounds = L.latLngBounds(pts);
    if (mobileMQ.matches) {
      var peek = peekHeightPx();
      map.fitBounds(bounds, { paddingTopLeft: [28, 66], paddingBottomRight: [28, peek + 28], maxZoom: 15, animate: true, duration: 0.6 });
    } else {
      map.fitBounds(bounds, { padding: [64, 64], maxZoom: 15, animate: true, duration: 0.6 });
    }
  }
  function fitToCoords(coords, opts) {
    opts = opts || {};
    if (!coords || !coords.length) return;
    var bounds = L.latLngBounds(coords);
    if (mobileMQ.matches) map.fitBounds(bounds, { paddingTopLeft: [28, 66], paddingBottomRight: [28, peekHeightPx() + 28], maxZoom: opts.maxZoom || 15, animate: true, duration: 0.6 });
    else map.fitBounds(bounds, { padding: [72, 72], maxZoom: opts.maxZoom || 15, animate: true, duration: 0.6 });
  }

  /* ---------- Map controls wiring ---------- */
  var popMapType = $('#pop-map-type'), popLocate = $('#pop-locate'), btnMapType = $('#btn-map-type'), btnLocate = $('#btn-locate');
  function closeLocatePopover() { popLocate.hidden = true; btnLocate.setAttribute('aria-expanded', 'false'); }
  function closeMapTypePopover() { popMapType.hidden = true; btnMapType.setAttribute('aria-expanded', 'false'); }
  function showLocatePopover(html) { popLocate.innerHTML = html; popLocate.hidden = false; btnLocate.setAttribute('aria-expanded', 'true'); closeMapTypePopover(); }
  function showLocateError(title, msg) { showLocatePopover('<strong>' + esc(title) + '</strong>' + esc(msg)); }

  function initMapControls() {
    btnMapType.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = popMapType.hidden;
      closeLocatePopover();
      popMapType.hidden = !open;
      btnMapType.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $$('.maptype-btn').forEach(function (b) {
      b.addEventListener('click', function () { setMapType(b.dataset.maptype); });
    });
    popMapType.addEventListener('click', function (e) { e.stopPropagation(); });

    btnLocate.addEventListener('click', function (e) {
      e.stopPropagation();
      closeMapTypePopover();
      locateUser();
    });
    popLocate.addEventListener('click', function (e) { e.stopPropagation(); });

    document.addEventListener('click', function (e) {
      if (!popMapType.hidden && !popMapType.contains(e.target) && e.target !== btnMapType && !btnMapType.contains(e.target)) closeMapTypePopover();
      if (!popLocate.hidden && !popLocate.contains(e.target) && e.target !== btnLocate && !btnLocate.contains(e.target)) closeLocatePopover();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeMapTypePopover(); closeLocatePopover(); closeModal(); }
    });

    $('#btn-zoom-in').addEventListener('click', function () { map.zoomIn(1, { animate: true }); });
    $('#btn-zoom-out').addEventListener('click', function () { map.zoomOut(1, { animate: true }); });
    $('#btn-compass').addEventListener('click', function () {
      map.flyTo([START.lat, START.lon], START.zoom, { duration: 0.7 });
      toast('Back to Guwahati');
    });
  }

  function locateUser() {
    if (!('geolocation' in navigator)) { showLocateError('Location isn’t available', 'This browser doesn’t support location access.'); return; }
    showLocatePopover('<strong>Finding your location…</strong>Waiting for your device to share its position.');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var ll = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      userLatLon = ll;
      closeLocatePopover();
      if (userMarker) map.removeLayer(userMarker);
      if (userAim) map.removeLayer(userAim);
      userMarker = L.marker([ll.lat, ll.lon], {
        icon: L.divIcon({ className: 'user-dot-wrap', html: '<div class="user-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
        interactive: false, keyboard: false
      }).addTo(map);
      if (pos.coords.accuracy) {
        userAim = L.circle([ll.lat, ll.lon], { radius: Math.min(pos.coords.accuracy, 1500), color: '#007aff', weight: 1, opacity: 0.3, fillColor: '#007aff', fillOpacity: 0.08, interactive: false }).addTo(map);
      }
      map.flyTo([ll.lat, ll.lon], Math.max(map.getZoom(), 15), { duration: 0.9 });
      toast('Showing your location');
      if (current && current.view === 'directions' && !dirFrom) setDirEnd('from', { name: 'Your location', lat: ll.lat, lon: ll.lon, category: 'place' }, true);
    }, function (err) {
      var title = 'Location unavailable', msg = 'We couldn’t work out where you are. Try again in a moment.';
      if (err && err.code === 1) { title = 'Location access is off'; msg = 'Allow location access for this site or app in your settings, then tap the arrow again.'; }
      else if (err && err.code === 3) { title = 'Location timed out'; msg = 'Your device took too long to find a fix. Move somewhere with a clearer view of the sky and try again.'; }
      showLocateError(title, msg);
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }

  /* ---------- Mobile bottom sheet ---------- */
  var sheet = $('#sheet'), sheetGrab = $('#sheet-grab');
  var mobileMQ = window.matchMedia('(max-width: 768px)');
  function peekHeightPx() {
    var v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--peek-h'));
    return isNaN(v) ? 338 : v;
  }
  function setSnap(snap) {
    var full = snap === 'full';
    sheet.classList.toggle('is-full', full);
    sheet.classList.toggle('is-peek', !full);
    /* On phones the map controls and attribution tuck away while the sheet covers the map. */
    document.body.classList.toggle('sheet-full', full && mobileMQ.matches);
  }
  var SHEET_TOP = 24;
  var drag = null;
  function dragStart(e) {
    if (!mobileMQ.matches || drag) return;
    if (e.target.closest && e.target.closest('a, button, input, ul, ol')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var rect = sheet.getBoundingClientRect();
    drag = { id: e.pointerId, startY: e.clientY, startOffset: rect.top - SHEET_TOP, lastY: e.clientY, lastT: performance.now(), vy: 0, startT: performance.now(), moved: false, target: e.target };
    sheet.classList.add('is-dragging');
    sheet.style.transform = 'translateY(' + drag.startOffset + 'px)';
    try { drag.target.setPointerCapture(e.pointerId); } catch (err) {}
  }
  function dragMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var maxOffset = Math.max(0, window.innerHeight - SHEET_TOP - peekHeightPx());
    var y = drag.startOffset + (e.clientY - drag.startY);
    if (Math.abs(e.clientY - drag.startY) > 6) drag.moved = true;
    if (y < 0) y = y * 0.3;
    if (y > maxOffset) y = maxOffset + (y - maxOffset) * 0.22;
    var now = performance.now(), dt = Math.max(1, now - drag.lastT);
    drag.vy = (e.clientY - drag.lastY) / dt;
    drag.lastY = e.clientY; drag.lastT = now;
    e.preventDefault();
    sheet.style.transform = 'translateY(' + y + 'px)';
  }
  function dragEnd(e) {
    if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    var maxOffset = Math.max(0, window.innerHeight - SHEET_TOP - peekHeightPx());
    var currentOffset = sheet.getBoundingClientRect().top - SHEET_TOP;
    var wasFull = sheet.classList.contains('is-full');
    var target;
    if (!drag.moved) target = wasFull ? 'peek' : 'full';
    else if (drag.vy < -0.4) target = 'full';
    else if (drag.vy > 0.4) target = 'peek';
    else target = currentOffset < maxOffset / 2 ? 'full' : 'peek';
    sheet.classList.remove('is-dragging');
    sheet.style.transform = '';
    setSnap(target);
    try { drag.target.releasePointerCapture(drag.id); } catch (err) {}
    drag = null;
  }
  function initSheet() {
    sheet.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('[data-drag]')) dragStart(e);
    });
    window.addEventListener('pointermove', dragMove, { passive: false });
    window.addEventListener('pointerup', dragEnd);
    window.addEventListener('pointercancel', dragEnd);
    window.addEventListener('resize', function () {
      if (drag) { drag = null; sheet.classList.remove('is-dragging'); sheet.style.transform = ''; }
      if (!mobileMQ.matches) { sheet.classList.remove('is-full'); sheet.classList.add('is-peek'); document.body.classList.remove('sheet-full'); }
    });
  }

  /* ---------- Modal (privacy / terms / credits) ---------- */
  var INFO = {
    privacy: {
      title: 'Privacy',
      body: '<p>Aapna Map is an open-source map front end. There are no accounts, no ads and no analytics or tracking scripts.</p>' +
        '<h3>What leaves your device</h3><ul>' +
        '<li><b>Searches</b> and <b>nearby-place queries</b> are sent to OpenStreetMap services (Nominatim and Overpass) so results can be found.</li>' +
        '<li><b>Directions</b> are sent to OSRM routing servers (OSRM demo server and routing.openstreetmap.de).</li>' +
        '<li><b>Map tiles</b> are loaded from Esri ArcGIS Online.</li></ul>' +
        '<h3>What stays on your device</h3><p>Your appearance and map-type preferences are kept in local storage. Your location is only requested when you tap the locate button, is used to show you on the map and to fill in directions, and is never stored or sent anywhere by Aapna Map.</p>' +
        '<p>Third-party services listed above receive standard request information such as your IP address, as with any website. Please review their own privacy policies.</p>'
    },
    terms: {
      title: 'Terms & data',
      body: '<p>Aapna Map is a free, open-source demo app provided as-is, without warranties of any kind. Always check conditions on the ground before travelling.</p>' +
        '<h3>Map data</h3><p>Places, addresses and routes come from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, available under the Open Database License (ODbL). Geocoding is by Nominatim; nearby results are from Overpass; routing is by OSRM.</p>' +
        '<h3>Map tiles</h3><p>Standard, dark, satellite and hybrid imagery are served by Esri ArcGIS Online and its partners, including Esri, HERE, Garmin, Vantor, Earthstar Geographics and the GIS User Community.</p>' +
        '<h3>Open source</h3><p>The interface and code live at <a href="https://github.com/notankit404-dev/aapna-map" target="_blank" rel="noopener">github.com/notankit404-dev/aapna-map</a> under the MIT licence. Aapna Map is an independent project and is not affiliated with Apple, Esri or the OpenStreetMap Foundation.</p>' +
        '<p>Public demo services such as Nominatim, Overpass and OSRM have usage limits and may be slow or unavailable at times.</p>'
    },
    credits: {
      title: 'Data & credits',
      body: '<h3>Data</h3><ul><li><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> — map data, ODbL</li><li>Geocoding: Nominatim</li><li>Nearby places: Overpass API</li><li>Routing: OSRM Project and FOSSGIS (routing.openstreetmap.de)</li><li>Tiles: Esri ArcGIS Online (World Street Map, World Imagery, Dark Gray Canvas, references) and contributors</li></ul>' +
        '<h3>Software & type</h3><ul><li><a href="https://leafletjs.com/" target="_blank" rel="noopener">Leaflet</a> 1.9.4 (BSD-2-Clause)</li><li><a href="https://rsms.me/inter/" target="_blank" rel="noopener">Inter</a> by Rasmus Andersson (SIL OFL 1.1)</li></ul>' +
        '<h3>Guides & icons</h3><p>The three Guwahati guides, the Aapna Map logo, category icons and interface icons were made for this project. Guide routes are not walking directions — use the Directions tab for turn-by-turn routing.</p>' +
        '<p>Aapna Map v1.0.0 · an independent open-source project by Ankit.</p>'
    }
  };
  function openModal(kind) {
    var info = INFO[kind]; if (!info) return;
    $('#modal-title').textContent = info.title;
    $('#modal-body').innerHTML = info.body;
    $('#modal').hidden = false;
    var closeBtn = $('#modal .modal-head .round-btn'); if (closeBtn) closeBtn.focus();
  }
  function closeModal() {
    var m = $('#modal');
    if (m && !m.hidden) { m.hidden = true; }
  }
  function initModal() {
    $$('[data-info]').forEach(function (b) { b.addEventListener('click', function () { openModal(b.dataset.info); }); });
    $$('#modal [data-modal-close]').forEach(function (b) { b.addEventListener('click', closeModal); });
  }

  /* ---------- History / view state ---------- */
  var current = { view: 'home' };
  var stackDepth = 0;
  var resultsCache = {};      // key -> { status, title, subtitle, places, notice, error, center, kind }
  var pendingKeys = {};       // key -> true while a fetch is in flight
  var activeReq = {};         // key -> AbortController
  function bridgeBack(can) { try { if (window.AapnaHost && typeof window.AapnaHost.setCanGoBack === 'function') window.AapnaHost.setCanGoBack(!!can); } catch (e) {} }
  function updateHistoryUi() {
    var can = stackDepth > 0;
    var back = $('#btn-back');
    back.hidden = !can;
    back.setAttribute('aria-label', 'Go back');
    back.title = 'Back';
    bridgeBack(can);
  }
  function snapshotMapView() { var c = map.getCenter(); return { lat: c.lat, lon: c.lng, zoom: map.getZoom() }; }
  function depthOf(st) { return (st && typeof st._depth === 'number') ? st._depth : 0; }
  function pushState(st) {
    var mv = snapshotMapView();
    if (current && current.view) {
      current._mapView = { lat: mv.lat, lon: mv.lon, zoom: mv.zoom };
      try { history.replaceState(current, ''); } catch (e) {}
    }
    st._mapView = { lat: mv.lat, lon: mv.lon, zoom: mv.zoom };
    st._depth = depthOf(current) + 1;
    try { history.pushState(st, ''); } catch (e) {}
    stackDepth = st._depth;
    current = st;
    renderFromState(st);
    if (mobileMQ.matches) sheet.style.transform = '';
  }
  function replaceRoot(st) {
    st._mapView = snapshotMapView();
    st._depth = 0;
    try { history.replaceState(st, ''); } catch (e) {}
    stackDepth = 0;
    current = st;
    renderFromState(st);
  }
  function goHome() {
    if (current.view === 'home') {
      cancelSuggest();
      setSearchValue('');
      $('#sheet-body').scrollTop = 0;
      if (mobileMQ.matches) setSnap('peek');
      return;
    }
    clearMapOverlays();
    replaceRoot({ view: 'home' });
  }
  function initHistory() {
    current = { view: 'home', _depth: 0 };
    try { history.replaceState(current, ''); } catch (e) {}
    window.addEventListener('popstate', function (e) {
      var st = e.state;
      if (!st || !st.view) st = { view: 'home', _depth: 0 };
      stackDepth = depthOf(st);
      current = st;
      renderFromState(st, { pop: true });
    });
    $('#btn-back').addEventListener('click', function () { if (stackDepth > 0) history.back(); });
  }
/* ---------- View switching helpers ---------- */
  var lastFittedKey = null, guideRouteOn = null;

  function setSheet(view, title) {
    $$('.view').forEach(function (v) { v.hidden = v.id !== 'view-' + view; });
    sheet.dataset.view = view;
    $('#view-title').textContent = title || '';
    $('#search-area').hidden = !(view === 'home' || view === 'results');
    hideSuggestions();
    $('#sheet-body').scrollTop = 0;
    var navMap = { home: 'home', results: 'home', place: 'home', guides: 'guides', guide: 'guides', directions: 'directions' };
    $$('.nav-btn').forEach(function (b) {
      var on = b.dataset.nav === navMap[view];
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.title = title && title !== 'Search' ? title + ' — Aapna Map' : 'Aapna Map — Search';
    if (mobileMQ.matches) sheet.classList.toggle('is-full', !(view === 'home' || view === 'results'));
  }

  /* ---------- Home ---------- */
  function renderNearby() {
    var grid = $('#nearby-grid');
    grid.innerHTML = DATA.categories.map(function (c) {
      return '<button type="button" class="nearby-item" data-category="' + esc(c.id) + '">' + catBadge(c.id) +
        '<span class="nearby-title">' + esc(c.label) + '</span></button>';
    }).join('');
    grid.addEventListener('click', function (e) {
      var b = e.target.closest('[data-category]');
      if (b) startCategory(b.dataset.category);
    });
  }
  function guideCardHtml(g) {
    return '<button type="button" class="guide-card" data-guide="' + esc(g.id) + '">' +
      '<span class="guide-thumb g-theme-' + esc(g.theme) + '">' + svgIcon(g.icon) + '</span>' +
      '<span class="guide-info"><span class="guide-title">' + esc(g.title) + '</span>' +
      '<span class="guide-tag">' + esc(g.tagline) + '</span><span class="guide-meta">' + esc(g.meta) + '</span></span></button>';
  }
  function renderHome() {
    var cards = $('#home-guides');
    cards.innerHTML = DATA.guides.map(guideCardHtml).join('');
    cards.addEventListener('click', function (e) {
      var b = e.target.closest('[data-guide]');
      if (b) openGuide(b.dataset.guide);
    });
  }
  function showHomeView(st, opts) {
    setSheet('home', 'Search');
    setSearchValue('');
    if (opts && opts.pop) {
      clearRoute();
      guideRouteOn = null;
      markersGroup.clearLayers();
      markerIndex = {};
      lastFittedKey = null;
      if (st._mapView) map.setView([st._mapView.lat, st._mapView.lon], st._mapView.zoom, { animate: false });
    }
    if (mobileMQ.matches) setSnap('peek');
  }

  /* ---------- Results ---------- */
  function nearName(center) { return (center && haversine(center, GUWAHATI) < 45000) ? 'Guwahati' : 'the map centre'; }
  function resultsKeyForCategory(catId, center, radius) { return 'cat:' + catId + '@' + center.lat.toFixed(3) + ',' + center.lon.toFixed(3) + '@' + radius; }
  function resultsKeyForQuery(q) { return 'q:' + q.trim().toLowerCase().replace(/\s+/g, ' '); }

  function startCategory(catId) {
    var meta = catMeta(catId);
    var center = map.getCenter();
    var z = Math.round(map.getZoom());
    var radius = z <= 11 ? 20000 : z === 12 ? 15000 : z === 13 ? 10000 : z === 14 ? 6500 : z === 15 ? 3500 : 2200;
    var c = { lat: +center.lat.toFixed(4), lon: +center.lng.toFixed(4) };
    var request = { kind: 'category', key: resultsKeyForCategory(catId, c, radius), category: catId, center: c, radius: radius, nearName: nearName(c) };
    var st = { view: 'results', category: catId, key: request.key, radius: radius, center: c, title: meta.label, query: null, request: request };
    lastFittedKey = null;
    pushState(st);
  }
  function startTextSearch(q, opts) {
    opts = opts || {};
    var title = q.length > 26 ? q.slice(0, 25) + '…' : q;
    var entryTitle = 'Results for “' + title + '”';
    var request = { kind: 'query', key: resultsKeyForQuery(q), query: q, center: opts.center || null, nearName: opts.center ? nearName(opts.center) : null };
    var st = { view: 'results', query: q, title: entryTitle, key: request.key, category: null, request: request };
    lastFittedKey = null;
    if (opts.replace) { replaceRoot(st); } else { pushState(st); }
  }
  function skeletonHtml(n) {
    var s = '';
    for (var i = 0; i < n; i++) s += '<li class="skel-row"><span class="skel skel-badge"></span><span class="skel-lines"><span class="skel skel-line w1"></span><span class="skel skel-line w2"></span></span></li>';
    return s;
  }
  function resultRowHtml(p, dist) {
    var sub = shortAddress(p) || catMeta(p.category).kind || '';
    var distHtml = (typeof dist === 'number' && isFinite(dist) && dist > 0) ? '<span class="result-dist">' + fmtDist(dist) + '</span>' : '';
    return '<li><button type="button" class="result-row" data-place-id="' + esc(p.id) + '">' + catBadge(p.category) +
      '<span class="result-text"><span class="result-name">' + esc(p.name) + '</span><span class="result-sub">' + esc(sub) + '</span></span>' +
      '<span class="result-side">' + distHtml + '<span class="chev">' + svgIcon('chevron') + '</span></span></button></li>';
  }
  function showResultsState(st) {
    if (!resultsCache[st.key] && st.request) {
      if (st.request.kind === 'category') loadCategory(st.request);
      else runTextSearch(st.request.key, st.request.query, st.request);
    }
    paintResults(st);
    if (mobileMQ.matches) setSnap('peek');
  }
  function paintResults(st) {
    setSheet('results', st.title || 'Results');
    var entry = resultsCache[st.key];
    var titleEl = $('#results-title'), subEl = $('#results-sub'), listEl = $('#results-list'), stateEl = $('#results-state'), noticeEl = $('#results-notice');
    /* On phones the title row (with its back button) is hidden in results, so Cancel stays visible there to get back home. */
    setSearchValue(st.query != null ? st.query : (entry && entry.searchText ? entry.searchText : (st.category ? catMeta(st.category).label : '')), !mobileMQ.matches);
    if (!entry || entry.status === 'loading') {
      titleEl.textContent = (entry && entry.title) || st.title || 'Results';
      subEl.textContent = (entry && entry.subtitle) || 'Searching…';
      noticeEl.hidden = true;
      stateEl.hidden = true;
      listEl.innerHTML = skeletonHtml(4);
      return;
    }
    titleEl.textContent = entry.title || st.title || 'Results';
    subEl.textContent = entry.subtitle || '';
    noticeEl.hidden = !entry.notice;
    if (entry.notice) noticeEl.innerHTML = svgIcon('info') + '<span>' + esc(entry.notice) + '</span>';
    if (entry.status === 'ok') {
      stateEl.hidden = true;
      listEl.innerHTML = entry.places.map(function (p) { return resultRowHtml(p, p._dist); }).join('');
      listEl.onclick = function (ev) {
        var row = ev.target.closest('[data-place-id]');
        if (!row) return;
        var place = entry.places.filter(function (x) { return x.id === row.dataset.placeId; })[0];
        if (place) openPlace(place, { push: true });
      };
      if (lastFittedKey !== st.key) {
        lastFittedKey = st.key;
        setPlacesOnMap(entry.places, 40);
        fitToPlaces(entry.places);
      }
      return;
    }
    listEl.innerHTML = '';
    stateEl.hidden = false;
    stateEl.innerHTML = '<span class="empty-ic">' + svgIcon(entry.status === 'error' ? 'warn' : 'search') + '</span>' +
      '<h3 class="empty-title">' + esc(entry.emptyTitle || 'Nothing found') + '</h3>' +
      '<p class="empty-text">' + esc(entry.emptyText || '') + '</p>' +
      (entry.retryable === false ? '' : '<button type="button" class="btn-secondary" data-retry="1">Try again</button>');
    var retryBtn = stateEl.querySelector('[data-retry]');
    if (retryBtn) retryBtn.onclick = function () {
      var req = entry.request;
      if (!req) return;
      if (req.kind === 'category') loadCategory(req, true);
      else runTextSearch(req.key, req.query, req, true);
    };
  }

  /* ---------- Place details ---------- */
  function openPlace(place, opts) {
    opts = opts || {};
    var c = map.getCenter();
    var p = Object.assign({}, place);
    var known = CAT_BY_ID[p.category] || (p.category === 'place' || p.category === 'search');
    if (!known) p.category = mapCategoryFromTags(p.osmCategory, p.osmType);
    if (typeof p.away !== 'number') {
      if (typeof place._dist === 'number') p.away = place._dist;
      else if (opts.keepAway && current.place) p.away = current.place.away;
      else p.away = haversine({ lat: c.lat, lon: c.lng }, p);
    }
    delete p._dist;
    delete p.osmCategory;
    delete p.osmType;
    if (opts.note) p.guideNote = opts.note;
    var st = { view: 'place', place: p };
    pushState(st);
  }
  function showPlaceView(st) {
    var p = st.place || {};
    var meta = catMeta(p.category);
    setSheet('place', meta.singular || 'Place');
    var view = $('#view-place');
    var addr = p.address || '';
    var sub = shortAddress(p);
    var opensm = 'https://www.openstreetmap.org/?mlat=' + p.lat + '&mlon=' + p.lon + '#map=17/' + p.lat + '/' + p.lon;
    var away = typeof p.away === 'number' ? fmtDist(p.away) + ' away' : '';
    var sourceLabel = p.source === 'curated' ? 'Aapna Map curated guide' : (p.source === 'osm' ? 'OpenStreetMap via Overpass' : 'OpenStreetMap via Nominatim');
    var canShare = typeof navigator.share === 'function';
    view.innerHTML = '<div class="place">' +
      '<div class="place-top">' + catBadge(p.category, 'xl') +
        '<div class="place-kind">' + esc(meta.kind || meta.label) + '</div>' +
        '<h2 class="place-name">' + esc(p.name || meta.singular) + '</h2>' +
        (sub || addr ? '<p class="place-addr">' + esc(sub || addr) + '</p>' : '') +
        '<div class="place-meta">' +
          (away ? '<span>' + esc(away) + '</span><span class="dot" aria-hidden="true"></span>' : '') +
          '<span>' + esc(meta.label) + '</span>' +
          (p.guideNote ? '<span class="dot" aria-hidden="true"></span><span>Guide stop</span>' : '') +
        '</div>' +
      '</div>' +
      '<div class="place-actions">' +
        '<button type="button" class="btn-primary" data-place-act="directions">' + svgIcon('directions') + 'Directions</button>' +
        '<a class="btn-ghost" href="' + opensm + '" target="_blank" rel="noopener">' + svgIcon('external') + 'OpenStreetMap</a>' +
        (canShare ? '<button type="button" class="btn-ghost" data-place-act="share">' + svgIcon('share') + 'Share</button>' : '') +
        '<button type="button" class="btn-ghost" data-place-act="copy" aria-label="Copy name and coordinates">' + svgIcon('copy') + 'Copy pin</button>' +
      '</div>' +
      (p.guideNote ? '<blockquote class="note"><b>From the guide</b>' + esc(p.guideNote) + '</blockquote>' : '') +
      '<div class="card-group">' +
        '<div class="info-row"><span class="info-ic">' + svgIcon('pin') + '</span><div><div class="info-label">Coordinates</div><div class="info-value">' + Number(p.lat).toFixed(5) + ', ' + Number(p.lon).toFixed(5) + '</div></div></div>' +
        '<div class="info-row"><span class="info-ic">' + svgIcon(meta.icon) + '</span><div><div class="info-label">Category</div><div class="info-value">' + esc(meta.label) + '</div></div></div>' +
        '<div class="info-row"><span class="info-ic">' + svgIcon('layers') + '</span><div><div class="info-label">Data source</div><div class="info-value">' + esc(sourceLabel) + '</div></div></div>' +
      '</div>' +
      '<p class="fineprint">Opening hours, phone numbers and photos aren’t in the open data yet. Check details on the ground before you travel.</p>' +
    '</div>';
    view.querySelector('[data-place-act="directions"]').addEventListener('click', function () { startDirectionsTo(p); });
    view.querySelector('[data-place-act="copy"]').addEventListener('click', function () {
      copyText(p.name + ' · ' + Number(p.lat).toFixed(5) + ', ' + Number(p.lon).toFixed(5));
    });
    var shareBtn = view.querySelector('[data-place-act="share"]');
    if (shareBtn) shareBtn.addEventListener('click', function () { sharePlace(p, opensm); });
    focusPlaceOnMap(p);
    if (mobileMQ.matches) setSnap('full');
  }
  function focusPlaceOnMap(p) {
    ensureMarker(p);
    var targetZoom = Math.min(17, Math.max(map.getZoom(), 15));
    map.flyTo([p.lat, p.lon], targetZoom, { duration: 0.65 });
  }
  function copyText(text) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
        toast('Copied to clipboard');
      } catch (e) { toast('Couldn’t copy — long-press to select instead'); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('Copied to clipboard'); }, fallback);
    } else fallback();
  }
  function sharePlace(p, url) {
    if (typeof navigator.share !== 'function') { copyText(p.name + ' · ' + Number(p.lat).toFixed(5) + ', ' + Number(p.lon).toFixed(5) + ' · ' + url); return; }
    navigator.share({ title: p.name + ' — Aapna Map', text: p.name + (p.address ? ' · ' + shortAddress(p) : '') + ' · ' + Number(p.lat).toFixed(5) + ', ' + Number(p.lon).toFixed(5), url: url }).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      copyText(p.name + ' · ' + Number(p.lat).toFixed(5) + ', ' + Number(p.lon).toFixed(5) + ' · ' + url);
    });
  }

  /* ---------- Guides ---------- */
  var GUIDE_COLORS = { blue: '#0a7cff', saffron: '#f97316', green: '#059669' };
  function numberedPinIcon(p, n, color) {
    var html = '<div class="pin" style="color:#fff">' +
      '<svg viewBox="0 0 34 42" width="34" height="42" aria-hidden="true">' +
      '<path d="M17 1.6C8.8 1.6 2.2 8.1 2.2 16.2 2.2 26.8 14.4 38 17 41.2 19.6 38 31.8 26.8 31.8 16.2 31.8 8.1 25.2 1.6 17 1.6Z" fill="' + color + '" stroke="#fff" stroke-width="2"/>' +
      '<text x="17" y="21.5" text-anchor="middle" font-size="14" font-weight="750" fill="#fff" font-family="Inter, Arial, sans-serif">' + n + '</text>' +
      '</svg></div>';
    return L.divIcon({ className: 'pin-wrap', html: html, iconSize: [34, 42], iconAnchor: [17, 41] });
  }
  function openGuide(id) { pushState({ view: 'guide', guideId: id }); }
  function showGuidesView(st, opts) {
    setSheet('guides', 'Guides');
    if (opts && opts.pop && st._mapView) map.setView([st._mapView.lat, st._mapView.lon], st._mapView.zoom, { animate: false });
    var list = $('#guides-list');
    list.innerHTML = '<p class="guides-intro">Three hand-picked routes through Guwahati — from the hilltop shrines of Kamakhya to slow evenings on the Brahmaputra. Tap a guide to see every stop and draw its route on the map.</p>' +
      DATA.guides.map(function (g) {
        return '<button type="button" class="guide-feature" data-guide="' + esc(g.id) + '">' +
          '<span class="guide-hero g-theme-' + esc(g.theme) + '">' +
            '<span class="hero-ic">' + svgIcon(g.icon) + '</span><span class="hero-tag">' + esc(g.tagline) + '</span>' +
          '</span>' +
          '<span class="guide-body">' +
            '<span class="g-title">' + esc(g.title) + '</span><span class="guide-desc">' + esc(g.description) + '</span>' +
            '<span class="guide-foot"><span>' + esc(g.meta) + '</span><span class="go">View guide ' + svgIcon('arrowRight') + '</span></span>' +
          '</span></button>';
      }).join('');
    list.onclick = function (e) {
      var b = e.target.closest('[data-guide]');
      if (b) openGuide(b.dataset.guide);
    };
    if (mobileMQ.matches) setSnap('full');
  }
  function showGuideView(st, opts) {
    var g = DATA.guides.filter(function (x) { return x.id === st.guideId; })[0] || DATA.guides[0];
    setSheet('guide', 'Guide');
    clearRoute();
    guideRouteOn = null;
    markersGroup.clearLayers();
    markerIndex = {};
    lastFittedKey = null;
    var view = $('#view-guide');
    var stops = g.places.map(function (p, i) {
      var m = catMeta(p.category);
      return '<li><button type="button" class="stop" data-stop="' + i + '">' +
        '<span class="stop-num">' + (i + 1) + '</span>' +
        '<span class="stop-body"><span class="stop-top"><span class="stop-name">' + esc(p.name) + '</span><span class="stop-kind">' + esc(m.kind || m.label) + '</span></span>' +
        '<span class="stop-note">' + esc(g.notes[i] || '') + '</span></span>' +
        '<span class="stop-go">' + svgIcon('chevron') + '</span></button></li>';
    }).join('');
    view.innerHTML = '<div class="guide-detail">' +
      '<div class="guide-hero g-theme-' + esc(g.theme) + '"><span class="hero-ic">' + svgIcon(g.icon) + '</span><span class="hero-tag">' + esc(g.tagline) + '</span></div>' +
      '<div class="guide-detail-body">' +
        '<h2>' + esc(g.title) + '</h2><p class="lede">' + esc(g.description) + '</p>' +
        '<div class="guide-detail-meta"><span class="pill">' + svgIcon('pin') + esc(g.meta) + '</span><span class="pill">' + svgIcon('star') + 'Curated by Aapna Map</span></div>' +
        '<div class="route-btn-row"><button type="button" class="btn-primary" id="guide-route-btn">' + svgIcon('route') + '<span>Show route on map</span></button></div>' +
        '<p class="fineprint" style="text-align:left;padding:0 4px 12px">Draws the driving line between stops in order. The map moves to fit every stop — drag the sheet down to see it on your phone.</p>' +
        '<h3 class="stops-title">Stops</h3><ol class="stops">' + stops + '</ol>' +
      '</div></div>';
    var color = GUIDE_COLORS[g.theme] || GUIDE_COLORS.blue;
    g.places.forEach(function (p, i) {
      var marker = L.marker([p.lat, p.lon], { icon: numberedPinIcon(p, i + 1, color), title: (i + 1) + '. ' + p.name, keyboard: false, zIndexOffset: 100 });
      marker.on('click', function () { openPlace(p, { push: true, note: g.notes[i] }); });
      marker.addTo(markersGroup);
      markerIndex[p.id] = { marker: marker, place: p, numbered: i + 1 };
    });
    var routeBtn = $('#guide-route-btn');
    routeBtn.addEventListener('click', function () { toggleGuideRoute(g, routeBtn); });
    view.querySelector('.stops').addEventListener('click', function (e) {
      var b = e.target.closest('[data-stop]');
      if (!b) return;
      var i = Number(b.dataset.stop);
      openPlace(g.places[i], { push: true, note: g.notes[i] });
    });
    fitToPlaces(g.places);
    if (mobileMQ.matches) setSnap('full');
    void opts;
  }
  function toggleGuideRoute(g, btn) {
    if (guideRouteOn === g.id) {
      guideRouteOn = null;
      clearRoute();
      btn.innerHTML = svgIcon('route') + '<span>Show route on map</span>';
      toast('Route hidden');
      return;
    }
    var label = btn.querySelector('span');
    label.textContent = 'Finding route…';
    btn.disabled = true;
    var coords = g.places.map(function (p) { return p.lon + ',' + p.lat; }).join(';');
    var url = 'https://router.project-osrm.org/route/v1/driving/' + coords + '?overview=full&geometries=geojson&steps=false';
    fetchWithTimeout(url, {}, 16000).then(function (r) { if (!r.ok) throw new Error('route'); return r.json(); }).then(function (json) {
      if (!json || json.code !== 'Ok' || !json.routes || !json.routes[0]) throw new Error('route');
      var route = json.routes[0];
      var latlngs = route.geometry.coordinates.map(function (c) { return [c[1], c[0]]; });
      drawRoute(latlngs, { color: GUIDE_COLORS[g.theme] || '#0a7cff' });
      guideRouteOn = g.id;
      fitToCoords(latlngs, { maxZoom: 14 });
      btn.disabled = false;
      btn.innerHTML = svgIcon('close') + '<span>Hide route</span>';
      toast(fmtRouteDist(route.distance) + ' · about ' + fmtDur(route.duration) + ' by car across ' + g.places.length + ' stops');
    }).catch(function () {
      drawRoute(g.places.map(function (p) { return [p.lat, p.lon]; }), { color: GUIDE_COLORS[g.theme] || '#0a7cff', dash: true });
      guideRouteOn = g.id;
      fitToPlaces(g.places);
      btn.disabled = false;
      btn.innerHTML = svgIcon('close') + '<span>Hide route</span>';
      toast('Showing a simple line between stops — live routing is unavailable.');
    });
  }
/* ---------- Search bar & suggestions ---------- */
  var searchInput = $('#search-input'), suggestionsEl = $('#suggestions'), searchArea = $('#search-area');
  var sugItems = [], sugActive = -1, sugSeq = 0, sugTimer = null, LOCAL_PLACES = null;

  function hideSuggestions() {
    if (!suggestionsEl) return;
    suggestionsEl.hidden = true;
    searchInput.setAttribute('aria-expanded', 'false');
    searchInput.removeAttribute('aria-activedescendant');
    sugActive = -1;
  }
  function cancelSuggest() {
    clearTimeout(sugTimer);
    sugSeq++;
    hideSuggestions();
  }
  function setSearchValue(value, keepCancelHidden) {
    searchInput.value = value || '';
    var has = searchInput.value.length > 0;
    $('#btn-clear').hidden = !has;
    $('#btn-cancel').hidden = !has || !!keepCancelHidden;
  }
  function suggestSub(p) { var a = shortAddress(p); return a || catMeta(p.category).label || 'Place'; }
  function showSuggestions(items, q) {
    /* If the list is refreshed (local first, then live results) keep the keyboard-highlighted place selected. */
    var prevName = (sugActive >= 0 && sugItems[sugActive]) ? sugItems[sugActive].name : null;
    suggestionsEl.hidden = false;
    searchInput.setAttribute('aria-expanded', 'true');
    sugActive = -1;
    searchInput.removeAttribute('aria-activedescendant');
    if (!items.length) {
      sugItems = [];
      suggestionsEl.innerHTML = '<li class="sug-empty" role="presentation">' + svgIcon('search') + '<span>No matches yet. Try a landmark, a street name or an area' + (navigator.onLine === false ? ' — you’re offline, so only saved places can be searched.' : '.') + '</span></li>';
      return;
    }
    sugItems = items;
    suggestionsEl.innerHTML = items.map(function (p, i) {
      var meta = catMeta(p.category);
      return '<li role="option" id="sug-' + i + '" aria-selected="false" data-sug="' + i + '"><button type="button" class="sug-item" tabindex="-1">' +
        catBadge(p.category) +
        '<span class="sug-text"><span class="sug-name">' + esc(p.name) + '</span><span class="sug-sub">' + esc(suggestSub(p)) + '</span></span>' +
        '<span class="sug-kind">' + esc(meta.kind || '') + '</span></button></li>';
    }).join('');
    if (prevName) {
      for (var i = 0; i < items.length; i++) {
        if (items[i].name === prevName) { markSuggestion(i); break; }
      }
    }
    void q;
  }
  function markSuggestion(idx) {
    var nodes = $$('[data-sug]', suggestionsEl);
    sugActive = idx;
    nodes.forEach(function (li, i) {
      var on = i === idx;
      li.setAttribute('aria-selected', on ? 'true' : 'false');
      var btn = li.querySelector('.sug-item');
      if (btn) btn.classList.toggle('is-active', on);
      if (on) {
        searchInput.setAttribute('aria-activedescendant', li.id);
        if (li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
      }
    });
    if (idx < 0) searchInput.removeAttribute('aria-activedescendant');
  }
  function localPlaces() {
    var seen = {}, out = [];
    function add(p) {
      if (!p || !p.name) return;
      var k = String(p.name).toLowerCase() + '@' + Math.round(p.lat * 100) + ',' + Math.round(p.lon * 100);
      if (seen[k]) return;
      seen[k] = 1; out.push(p);
    }
    Object.keys(DATA.curated || {}).forEach(function (k) { add(DATA.curated[k]); });
    Object.keys(DATA.fallback || {}).forEach(function (k) { (DATA.fallback[k] || []).forEach(add); });
    return out;
  }
  function localMatches(q, limit) {
    if (!LOCAL_PLACES) LOCAL_PLACES = localPlaces();
    var needle = q.toLowerCase().replace(/\s+/g, ' ').trim();
    var words = needle.split(' ').filter(Boolean);
    var res = [];
    for (var i = 0; i < LOCAL_PLACES.length; i++) {
      var p = LOCAL_PLACES[i];
      var hay = (p.name + ' ' + (p.address || '') + ' ' + catMeta(p.category).label).toLowerCase();
      var ok = words.every(function (w) { return hay.indexOf(w) !== -1; });
      if (ok) res.push(Object.assign({}, p, { local: true }));
    }
    res.sort(function (a, b) {
      var an = a.name.toLowerCase().indexOf(needle) === 0 ? 0 : 1, bn = b.name.toLowerCase().indexOf(needle) === 0 ? 0 : 1;
      if (an !== bn) return an - bn;
      return a.name.length - b.name.length;
    });
    return res.slice(0, limit || 6);
  }
  function mergePlaces(a, b, limit) {
    var out = [], seen = {};
    a.concat(b).forEach(function (p) {
      if (!p) return;
      var k = p.name.toLowerCase() + '@' + Math.round(p.lat * 100) + ',' + Math.round(p.lon * 100);
      if (seen[k]) return;
      seen[k] = 1; out.push(p);
    });
    return out.slice(0, limit);
  }
  function dedupePlaces(places) {
    var out = [], seen = {};
    places.forEach(function (p) {
      if (!p) return;
      var k = p.name.toLowerCase() + '@' + Math.round(p.lat * 200) + ',' + Math.round(p.lon * 200);
      if (seen[k]) return;
      seen[k] = 1; out.push(p);
    });
    return out;
  }
  function mapCategoryFromTags(cat, type) {
    if (cat === 'amenity' && type === 'fuel') return 'gas';
    if (cat === 'railway' && type === 'station') return 'train';
    if (cat === 'tourism' && type === 'hotel') return 'hotel';
    if (cat === 'amenity' && type === 'cafe') return 'cafe';
    if (cat === 'amenity' && (type === 'restaurant' || type === 'fast_food' || type === 'food_court')) return 'lunch';
    if (cat === 'amenity' && type === 'parking') return 'parking';
    if (cat === 'tourism' || cat === 'historic' || cat === 'leisure' || cat === 'natural' || (cat === 'amenity' && (type === 'place_of_worship' || type === 'museum'))) return 'attraction';
    if (cat === 'place' || cat === 'boundary' || cat === 'highway' || cat === 'shop' || cat === 'building' || cat === 'amenity' || cat === 'office') return 'place';
    return 'search';
  }
  function nominatimToPlace(r) {
    var name = r.name || (r.display_name || '').split(',')[0] || 'Place';
    var full = r.display_name || name;
    var addr = full.indexOf(name) === 0 ? full.slice(name.length).replace(/^,\s*/, '') : full;
    var id = (r.osm_type && r.osm_id) ? ('osm-' + r.osm_type + '-' + r.osm_id) : ('place-' + Number(r.lat).toFixed(5) + ',' + Number(r.lon).toFixed(5));
    return {
      id: id, name: name, address: addr, lat: parseFloat(r.lat), lon: parseFloat(r.lon),
      category: mapCategoryFromTags(r.category, r.type), source: 'search', osmCategory: r.category, osmType: r.type
    };
  }
  function fetchSuggestions(q) {
    var seq = ++sugSeq;
    var local = localMatches(q, 3);
    showSuggestions(local, q);
    if (navigator.onLine === false) return;
    var c = map.getCenter();
    var params = new URLSearchParams({
      format: 'jsonv2', addressdetails: '1', limit: '8', q: q, 'accept-language': 'en', bounded: '0',
      viewbox: [c.lng - 0.6, c.lat + 0.45, c.lng + 0.6, c.lat - 0.45].map(function (n) { return n.toFixed(4); }).join(',')
    });
    fetchWithTimeout('https://nominatim.openstreetmap.org/search?' + params.toString(), { headers: { Accept: 'application/json' } }, 9000).then(function (r) {
      if (!r.ok) throw new Error('nominatim ' + r.status);
      return r.json();
    }).then(function (arr) {
      if (seq !== sugSeq) return;
      var net = (arr || []).map(nominatimToPlace).filter(function (p) { return isFinite(p.lat) && isFinite(p.lon); });
      showSuggestions(mergePlaces(local, net, 8), q);
    }).catch(function () {
      if (seq !== sugSeq) return;
      if (local.length) showSuggestions(local, q);
      else if (navigator.onLine === false) showSuggestions([], q);
    });
  }
  function chooseSuggestion(p) {
    cancelSuggest();
    searchInput.blur();
    setSearchValue(p.name);
    openPlace(p, { push: true });
  }
  function submitSearch(q) {
    q = (q || '').trim();
    if (!q) { searchInput.focus(); return; }
    cancelSuggest();
    searchInput.blur();
    var c = map.getCenter();
    startTextSearch(q, { center: { lat: +c.lat.toFixed(4), lon: +c.lng.toFixed(4) } });
  }
  function initSearch() {
    searchInput.addEventListener('input', function () {
      var q = searchInput.value;
      setSearchValue(q);
      if (searchInput.value.trim().length >= 2) {
        clearTimeout(sugTimer);
        sugTimer = setTimeout(function () { fetchSuggestions(searchInput.value.trim()); }, 480);
      } else {
        clearTimeout(sugTimer);
        sugSeq++;
        hideSuggestions();
      }
    });
    searchInput.addEventListener('blur', function () {
      /* Clicking a suggestion keeps focus in the field (mousedown is prevented), so a blur means the field was really left. */
      clearTimeout(sugTimer);
      hideSuggestions();
    });
    searchInput.addEventListener('focus', function () {
      if (searchInput.value.trim().length >= 2 && suggestionsEl.hidden) fetchSuggestions(searchInput.value.trim());
      if (current.view === 'results' && searchInput.value) {
        setTimeout(function () { try { searchInput.select(); } catch (e) {} }, 10);
      }
    });
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (suggestionsEl.hidden) { fetchSuggestions(searchInput.value.trim()); return; }
        if (sugItems.length) markSuggestion((sugActive + 1) % sugItems.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (sugItems.length && !suggestionsEl.hidden) markSuggestion(sugActive <= 0 ? sugItems.length - 1 : sugActive - 1);
      } else if (e.key === 'Escape') {
        hideSuggestions();
        if (current.view === 'results' || current.view === 'place') searchInput.blur();
      }
    });
    $('#search-form').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!suggestionsEl.hidden && sugActive >= 0 && sugItems[sugActive]) chooseSuggestion(sugItems[sugActive]);
      else submitSearch(searchInput.value);
    });
    suggestionsEl.addEventListener('mousedown', function (e) { e.preventDefault(); });
    suggestionsEl.addEventListener('click', function (e) {
      var li = e.target.closest('[data-sug]');
      if (!li) return;
      var p = sugItems[Number(li.dataset.sug)];
      if (p) chooseSuggestion(p);
    });
    $('#btn-clear').addEventListener('click', function () {
      cancelSuggest();
      setSearchValue('');
      searchInput.focus();
    });
    $('#btn-cancel').addEventListener('click', function () {
      cancelSuggest();
      setSearchValue('');
      searchInput.blur();
      if (current.view === 'results') goHome();
    });
    document.addEventListener('pointerdown', function (e) {
      if (!suggestionsEl.hidden && searchArea && !searchArea.contains(e.target)) hideSuggestions();
    });
  }

  /* ---------- Fetch helpers ---------- */
  function fetchWithTimeout(url, opts, ms) {
    opts = opts || {};
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, ms || 15000);
    opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (res) { clearTimeout(timer); return res; }, function (err) { clearTimeout(timer); throw err; });
  }
  function overpassRequest(q) {
    var url = OVERPASS[0] + '?data=' + encodeURIComponent(q);
    return fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 17000).then(function (res) {
      if (res.ok) return res.json();
      return fetchWithTimeout(OVERPASS[1] + '?data=' + encodeURIComponent(q), { headers: { Accept: 'application/json' } }, 17000).then(function (r2) {
        if (!r2.ok) throw new Error('overpass ' + r2.status);
        return r2.json();
      });
    }).then(function (json) { return (json && json.elements) || []; });
  }
  function repaintIfCurrent(key) {
    if (current && current.view === 'results' && current.key === key && resultsCache[key]) paintResults(current);
  }
  function osmAddress(t, fallbackCity) {
    var parts = [];
    if (t['addr:housenumber'] && t['addr:street']) parts.push(t['addr:housenumber'] + ' ' + t['addr:street']);
    else if (t['addr:street']) parts.push(t['addr:street']);
    if (t['addr:suburb']) parts.push(t['addr:suburb']);
    if (t['addr:city']) parts.push(t['addr:city']);
    if (!parts.length) return fallbackCity || '';
    if (parts.indexOf('Guwahati') === -1 && !t['addr:city'] && /^Guwahati/.test(fallbackCity || '')) parts.push('Guwahati');
    if (t['addr:postcode'] && parts.indexOf(t['addr:postcode']) === -1) parts.push(t['addr:postcode']);
    if (t['addr:state'] && t['addr:state'] !== 'Assam') parts.push(t['addr:state']);
    if (/^Guwahati/.test(fallbackCity || '')) parts.push('Assam');
    return parts.filter(function (v, i, a) { return a.indexOf(v) === i; }).join(', ');
  }
  function overpassToPlaces(elements, cat, center, fallbackCity) {
    var out = [], seen = {};
    (elements || []).forEach(function (el) {
      var t = el.tags || {};
      var lat = el.lat != null ? el.lat : (el.center && el.center.lat);
      var lon = el.lon != null ? el.lon : (el.center && el.center.lon);
      if (typeof lat !== 'number' || typeof lon !== 'number') return;
      if (cat === 'train' && t.railway !== 'station') return;
      if (cat === 'lunch' && ['restaurant', 'fast_food', 'food_court'].indexOf(t.amenity) === -1) return;
      if (cat === 'cafe' && t.amenity !== 'cafe') return;
      if (cat === 'parking' && t.amenity !== 'parking') return;
      if (cat === 'gas' && t.amenity !== 'fuel') return;
      if (cat === 'hotel' && t.tourism !== 'hotel') return;
      var name = (t.name || t.brand || t.operator || '').trim();
      if (!name) {
        if (cat === 'parking') name = 'Parking' + (t['addr:street'] || t['addr:full'] ? ' · ' + (t['addr:street'] || t['addr:full']) : (t.parking && t.parking !== 'yes' ? ' · ' + t.parking : ''));
        else if (cat === 'gas') name = 'Fuel station';
        else return;
      }
      var key = name.toLowerCase().replace(/\s+/g, ' ').trim() + '@' + lat.toFixed(3) + ',' + lon.toFixed(3);
      if (seen[key]) return;
      seen[key] = 1;
      out.push({ id: 'osm-' + el.type + '-' + el.id, name: name, category: cat, lat: +lat, lon: +lon, address: osmAddress(t, fallbackCity), source: 'osm' });
    });
    out.sort(function (a, b) {
      var ag = /^(Parking|Fuel station)\b/.test(a.name) ? 1 : 0, bg = /^(Parking|Fuel station)\b/.test(b.name) ? 1 : 0;
      if (ag !== bg) return ag - bg;
      return haversine(center, a) - haversine(center, b);
    });
    return out;
  }

  /* ---------- Category ("nearby") loader ---------- */
  function loadCategory(request) {
    var key = request.key, center = request.center, radius = request.radius, cat = request.category, meta = catMeta(cat);
    request.nearName = request.nearName || nearName(center);
    resultsCache[key] = {
      status: 'loading', title: meta.label, subtitle: 'Searching near ' + request.nearName + '…', places: [], notice: '',
      request: request, category: cat, query: null, searchText: meta.label, updated: Date.now()
    };
    pendingKeys[key] = true;
    repaintIfCurrent(key);
    var q = '[out:json][timeout:25];(' + OVERPASS_FILTERS[cat] + '(around:' + radius + ',' + center.lat + ',' + center.lon + '););out center tags 60;';
    overpassRequest(q).then(function (elements) {
      var e = resultsCache[key];
      if (!e) return;
      pendingKeys[key] = false;
      var fallbackCity = haversine(center, GUWAHATI) < 45000 ? 'Guwahati, Assam' : '';
      var places = overpassToPlaces(elements, cat, center, fallbackCity).slice(0, 30);
      places.forEach(function (p) { p._dist = haversine(center, p); });
      if (places.length) {
        e.status = 'ok';
        e.places = places;
        e.title = meta.label;
        e.subtitle = places.length + (places.length === 1 ? ' place' : ' places') + ' near ' + request.nearName + ' · nearest first · OpenStreetMap';
      } else {
        e.status = 'empty';
        e.emptyTitle = 'No ' + meta.label.toLowerCase() + ' found nearby';
        e.emptyText = 'Nothing showed up within ' + Math.round(radius / 1000) + ' km of the map centre. Zoom out or move the map, then tap the category again.';
        e.subtitle = 'Near ' + request.nearName;
      }
      repaintIfCurrent(key);
    }).catch(function () {
      var e = resultsCache[key];
      if (!e) return;
      pendingKeys[key] = false;
      var nearGuwahati = haversine(center, GUWAHATI) < 60000 && radius >= 2000;
      var fallback = nearGuwahati && DATA.fallback && DATA.fallback[cat] ? DATA.fallback[cat] : [];
      if (fallback.length) {
        var places = fallback.map(function (p) { return Object.assign({}, p, { _dist: haversine(center, p) }); }).sort(function (a, b) { return a._dist - b._dist; });
        e.status = 'ok';
        e.places = places;
        e.title = meta.label;
        e.subtitle = places.length + (places.length === 1 ? ' saved place' : ' saved places') + ' · offline Guwahati snapshot';
        e.notice = 'Live map data could not be reached just now, so these are saved places around Guwahati. Distances may be approximate.';
      } else {
        e.status = 'error';
        e.emptyTitle = 'Couldn’t load places here';
        e.emptyText = 'Live map data could not be reached. Check your internet connection and try again.';
        e.subtitle = 'Near ' + request.nearName;
      }
      repaintIfCurrent(key);
    });
  }

  /* ---------- Text search loader ---------- */
  function runTextSearch(key, query, request) {
    request = request || { kind: 'query', key: key, query: query };
    if (!request.center) {
      var cc = map.getCenter();
      request.center = { lat: +cc.lat.toFixed(4), lon: +cc.lng.toFixed(4) };
    }
    var center = request.center;
    resultsCache[key] = {
      status: 'loading', title: 'Results for “' + query + '”', subtitle: 'Searching…', places: [], notice: '',
      request: request, query: query, searchText: query, updated: Date.now()
    };
    pendingKeys[key] = true;
    repaintIfCurrent(key);
    var params = new URLSearchParams({
      format: 'jsonv2', addressdetails: '1', limit: '12', q: query, 'accept-language': 'en', bounded: '0',
      viewbox: [center.lon - 0.8, center.lat + 0.6, center.lon + 0.8, center.lat - 0.6].map(function (n) { return n.toFixed(4); }).join(',')
    });
    fetchWithTimeout('https://nominatim.openstreetmap.org/search?' + params.toString(), { headers: { Accept: 'application/json' } }, 14000).then(function (r) {
      if (!r.ok) throw new Error('nominatim ' + r.status);
      return r.json();
    }).then(function (arr) {
      var e = resultsCache[key];
      if (!e) return;
      pendingKeys[key] = false;
      var places = [];
      (arr || []).forEach(function (r) {
        var p = nominatimToPlace(r);
        if (!isFinite(p.lat) || !isFinite(p.lon)) return;
        p._dist = haversine(center, p);
        places.push(p);
      });
      places = dedupePlaces(places);
      if (places.length) {
        e.status = 'ok';
        e.places = places;
        e.subtitle = places.length + (places.length === 1 ? ' result' : ' results') + ' for “' + query + '” · best matches first · OpenStreetMap';
      } else {
        e.status = 'empty';
        e.subtitle = 'No results';
        e.emptyTitle = 'No places match “' + query + '”';
        e.emptyText = 'Check the spelling, add the city name, or try one of the categories on the Find Nearby grid.';
        e.retryable = false;
      }
      repaintIfCurrent(key);
    }).catch(function () {
      var e = resultsCache[key];
      if (!e) return;
      pendingKeys[key] = false;
      var local = localMatches(query, 8).map(function (p) { return Object.assign({}, p, { _dist: haversine(center, p) }); });
      if (local.length) {
        e.status = 'ok';
        e.places = local;
        e.subtitle = local.length + (local.length === 1 ? ' saved place' : ' saved places') + ' for “' + query + '”';
        e.notice = 'Live search is unavailable right now, so these results come from the saved offline snapshot of Guwahati.';
      } else {
        e.status = 'error';
        e.subtitle = 'Search unavailable';
        e.emptyTitle = 'Couldn’t search right now';
        e.emptyText = 'Live search could not be reached. Check your internet connection and try again.';
      }
      repaintIfCurrent(key);
    });
  }

  /* ---------- Router ---------- */
  function renderFromState(st, opts) {
    opts = opts || {};
    switch (st.view) {
      case 'results': showResultsState(st); break;
      case 'place': showPlaceView(st); break;
      case 'guides': showGuidesView(st, opts); break;
      case 'guide': showGuideView(st, opts); break;
      case 'directions': showDirectionsView(st, opts); break;
      default: showHomeView(st, opts); break;
    }
    updateHistoryUi();
  }
/* ---------- Directions ---------- */
  var dirFrom = null, dirTo = null, dirMode = 'driving', dirActive = null;
  var dirSuggestSeq = 0, dirSuggestItems = [], dirSuggestActive = -1, dirSuggestTimer = null, dirReqSeq = 0, dirLastRoute = null;
  var ROUTERS = {
    driving: { base: 'https://router.project-osrm.org/route/v1/driving/', label: 'Driving', verb: 'by car' },
    walking: { base: 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/', label: 'Walking', verb: 'on foot' },
    cycling: { base: 'https://routing.openstreetmap.de/routed-bike/route/v1/driving/', label: 'Cycling', verb: 'by bike' }
  };
  function defaultDirFrom() {
    var c = map.getCenter();
    if (haversine({ lat: c.lat, lon: c.lng }, GUWAHATI) < 45000) return { name: 'Guwahati city centre', lat: START.lat, lon: START.lon, address: '', category: 'place' };
    return { name: 'Map centre', lat: +c.lat.toFixed(5), lon: +c.lng.toFixed(5), address: '', category: 'place' };
  }
  function syncDirInputs() {
    var f = $('#dir-from'), t = $('#dir-to');
    if (f) f.value = dirFrom ? dirFrom.name : '';
    if (t) t.value = dirTo ? dirTo.name : '';
  }
  function updateDirGo() { var b = $('#dir-go'); if (b) b.disabled = !(dirFrom && dirTo); }
  function updateModeButtons() {
    $$('.mode-btn').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.mode === dirMode ? 'true' : 'false'); });
  }
  function setDirEnd(which, place, silent) {
    var v = { name: place.name, lat: place.lat, lon: place.lon, address: place.address || '', category: place.category || 'place' };
    if (which === 'from') { dirFrom = v; var fi = $('#dir-from'); if (fi) fi.value = v.name; }
    else { dirTo = v; var ti = $('#dir-to'); if (ti) ti.value = v.name; }
    dirLastRoute = null;
    var res = $('#dir-result'); if (res) res.innerHTML = '';
    clearRoute();
    updateDirGo();
    if (!silent) updateDirGo();
  }
  function hideDirSuggest() {
    var el = $('#dir-suggest');
    if (el) el.hidden = true;
    dirSuggestItems = []; dirSuggestActive = -1;
  }
  function showDirSuggest(items) {
    var el = $('#dir-suggest');
    if (!el) return;
    el.hidden = false;
    dirSuggestActive = -1;
    if (!items.length) {
      dirSuggestItems = [];
      el.innerHTML = '<li class="sug-empty" role="presentation">' + svgIcon('search') + '<span>No matching place found. Try a landmark or area name.</span></li>';
      return;
    }
    dirSuggestItems = items;
    el.innerHTML = items.map(function (p, i) {
      var meta = catMeta(p.category);
      return '<li role="option" id="dsug-' + i + '" aria-selected="false" data-dsug="' + i + '"><button type="button" class="sug-item" tabindex="-1">' +
        catBadge(p.category) +
        '<span class="sug-text"><span class="sug-name">' + esc(p.name) + '</span><span class="sug-sub">' + esc(suggestSub(p)) + '</span></span>' +
        '<span class="sug-kind">' + esc(meta.kind || '') + '</span></button></li>';
    }).join('');
  }
  function markDirSuggestion(idx) {
    var el = $('#dir-suggest'); if (!el) return;
    dirSuggestActive = idx;
    $$('[data-dsug]', el).forEach(function (li, i) {
      var on = i === idx;
      li.setAttribute('aria-selected', on ? 'true' : 'false');
      var btn = li.querySelector('.sug-item');
      if (btn) btn.classList.toggle('is-active', on);
      if (on && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
    });
  }
  function fetchDirSuggestions(q, which) {
    var seq = ++dirSuggestSeq;
    var local = localMatches(q, 3);
    showDirSuggest(local);
    if (navigator.onLine === false) return;
    var c = map.getCenter();
    var params = new URLSearchParams({
      format: 'jsonv2', addressdetails: '1', limit: '6', q: q, 'accept-language': 'en', bounded: '0',
      viewbox: [c.lng - 0.8, c.lat + 0.6, c.lng + 0.8, c.lat - 0.6].map(function (n) { return n.toFixed(4); }).join(',')
    });
    fetchWithTimeout('https://nominatim.openstreetmap.org/search?' + params.toString(), { headers: { Accept: 'application/json' } }, 9000).then(function (r) {
      if (!r.ok) throw new Error('nominatim');
      return r.json();
    }).then(function (arr) {
      if (seq !== dirSuggestSeq || dirActive !== which) return;
      var net = (arr || []).map(nominatimToPlace).filter(function (p) { return isFinite(p.lat) && isFinite(p.lon); });
      showDirSuggest(mergePlaces(local, net, 6));
    }).catch(function () {});
  }
  function chooseDirSuggestion(p) {
    var which = dirActive;
    if (!which) return;
    dirSuggestSeq++;
    hideDirSuggest();
    setDirEnd(which, p, false);
    if (which === 'from' && !dirTo) { var t = $('#dir-to'); if (t) t.focus(); }
    else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  function initDirections() {
    [['from', '#dir-from'], ['to', '#dir-to']].forEach(function (pair) {
      var which = pair[0], input = $(pair[1]);
      if (!input) return;
      input.addEventListener('input', function () {
        dirActive = which;
        if (which === 'from') dirFrom = null; else dirTo = null;
        dirLastRoute = null;
        updateDirGo();
        var q = input.value.trim();
        clearTimeout(dirSuggestTimer);
        if (q.length >= 2) {
          dirSuggestTimer = setTimeout(function () { if (dirActive === which) fetchDirSuggestions(q, which); }, 430);
        } else {
          dirSuggestSeq++;
          hideDirSuggest();
        }
      });
      input.addEventListener('focus', function () {
        dirActive = which;
        var q = input.value.trim();
        if (q.length >= 2 && (!dirSuggestItems.length || dirSuggestActive < 0)) fetchDirSuggestions(q, which);
      });
      input.addEventListener('keydown', function (e) {
        var el = $('#dir-suggest');
        var open = el && !el.hidden;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (!open && input.value.trim().length >= 2) { dirActive = which; fetchDirSuggestions(input.value.trim(), which); return; }
          if (dirSuggestItems.length) markDirSuggestion((dirSuggestActive + 1) % dirSuggestItems.length);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (open && dirSuggestItems.length) markDirSuggestion(dirSuggestActive <= 0 ? dirSuggestItems.length - 1 : dirSuggestActive - 1);
        } else if (e.key === 'Enter') {
          if (open && dirSuggestItems.length) {
            e.preventDefault();
            chooseDirSuggestion(dirSuggestItems[dirSuggestActive >= 0 ? dirSuggestActive : 0]);
          }
        } else if (e.key === 'Escape') {
          hideDirSuggest();
        }
      });
    });
    var dsw = $('#dir-swap');
    if (dsw) dsw.addEventListener('click', function () {
      var tmp = dirFrom; dirFrom = dirTo; dirTo = tmp;
      dirLastRoute = null; dirReqSeq++;
      hideDirSuggest();
      syncDirInputs();
      var res = $('#dir-result'); if (res) res.innerHTML = '';
      clearRoute(); markersGroup.clearLayers(); markerIndex = {};
      updateDirGo();
      if (dirFrom && dirTo) computeRoute();
    });
    $$('.mode-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        if (dirMode === b.dataset.mode) return;
        dirMode = b.dataset.mode;
        updateModeButtons();
        if (dirFrom && dirTo) computeRoute();
      });
    });
    var go = $('#dir-go');
    if (go) go.addEventListener('click', computeRoute);
    var ds = $('#dir-suggest');
    if (ds) {
      ds.addEventListener('mousedown', function (e) { e.preventDefault(); });
      ds.addEventListener('click', function (e) {
        var li = e.target.closest('[data-dsug]');
        if (!li) return;
        var p = dirSuggestItems[Number(li.dataset.dsug)];
        if (p) chooseDirSuggestion(p);
      });
    }
    document.addEventListener('pointerdown', function (e) {
      var box = $('.dir-box');
      if (box && !box.contains(e.target)) hideDirSuggest();
    });
    var resEl = $('#dir-result');
    if (resEl) resEl.addEventListener('click', function (e) {
      if (e.target.closest('#dir-retry')) computeRoute();
    });
  }
  function resetDirectionsView() {
    /* Opening Directions from the sidebar starts a fresh form; opening it from a place keeps that destination. */
    dirReqSeq++;
    hideDirSuggest();
    dirActive = null;
    dirLastRoute = null;
    dirFrom = null;
    dirTo = null;
    var res = $('#dir-result'); if (res) res.innerHTML = '';
    syncDirInputs();
    updateDirGo();
    updateModeButtons();
  }
  function startDirectionsTo(p) {
    dirReqSeq++;
    hideDirSuggest();
    dirActive = null;
    dirLastRoute = null;
    /* Start from the user's location if we already know it, otherwise from the map centre. */
    if (userLatLon) dirFrom = { name: 'Your location', lat: userLatLon.lat, lon: userLatLon.lon, address: '', category: 'place' };
    else dirFrom = defaultDirFrom();
    dirTo = { name: p.name, lat: p.lat, lon: p.lon, address: p.address || '', category: p.category || 'place' };
    var res = $('#dir-result'); if (res) res.innerHTML = '';
    syncDirInputs();
    updateDirGo();
    pushState({ view: 'directions' });
    computeRoute();
  }
  function showDirectionsView(st, opts) {
    setSheet('directions', 'Directions');
    if (!dirFrom) dirFrom = defaultDirFrom();
    syncDirInputs();
    hideDirSuggest();
    updateModeButtons();
    if (opts && opts.pop && st._mapView) map.setView([st._mapView.lat, st._mapView.lon], st._mapView.zoom, { animate: false });
    if (mobileMQ.matches) setSnap('full');
    var res = $('#dir-result');
    if (res && !res.innerHTML.trim()) {
      if (!dirTo) {
        res.innerHTML = '<div class="dir-hint">' + svgIcon('info') + '<span>Pick a destination above — or open any place and tap <b>Directions</b>. Times are estimated from OpenStreetMap routing without live traffic.</span></div>';
      } else {
        updateDirGo();
      }
    }
  }
  function addEndMarker(e, label, color) {
    var html = '<div class="pin" style="color:#fff"><svg viewBox="0 0 34 42" width="34" height="42" aria-hidden="true">' +
      '<path d="M17 1.6C8.8 1.6 2.2 8.1 2.2 16.2 2.2 26.8 14.4 38 17 41.2 19.6 38 31.8 26.8 31.8 16.2 31.8 8.1 25.2 1.6 17 1.6Z" fill="' + color + '" stroke="#fff" stroke-width="2"/>' +
      '<text x="17" y="21.5" text-anchor="middle" font-size="14" font-weight="750" fill="#fff" font-family="Inter, Arial, sans-serif">' + label + '</text></svg></div>';
    return L.marker([e.lat, e.lon], { icon: L.divIcon({ className: 'pin-wrap', html: html, iconSize: [34, 42], iconAnchor: [17, 41] }), title: e.name, keyboard: false, zIndexOffset: 200 }).addTo(markersGroup);
  }
  function directionWord(mod) {
    if (!mod) return '';
    if (mod.indexOf('sharp left') === 0) return 'sharp left';
    if (mod.indexOf('slight left') === 0) return 'slightly left';
    if (mod.indexOf('left') !== -1) return 'left';
    if (mod.indexOf('sharp right') === 0) return 'sharp right';
    if (mod.indexOf('slight right') === 0) return 'slightly right';
    if (mod.indexOf('right') !== -1) return 'right';
    return '';
  }
  function stepIconName(st) {
    var m = st.maneuver || {}, type = m.type || '', mod = m.modifier || '';
    if (type === 'arrive') return 'flag';
    if (type === 'depart') return 'straight';
    if (type === 'roundabout' || type === 'rotary' || type === 'roundabout turn') return 'route';
    if (mod === 'left' || mod === 'sharp left' || mod === 'slight left') return 'turnLeft';
    if (mod === 'right' || mod === 'sharp right' || mod === 'slight right') return 'turnRight';
    if (mod === 'uturn') return 'swap';
    return 'straight';
  }
  function stepInstruction(st) {
    var m = st.maneuver || {}, type = m.type || '', mod = m.modifier || '';
    var onto = st.name ? ' onto ' + st.name : '';
    var compass = ['north', 'south', 'east', 'west', 'northeast', 'northwest', 'southeast', 'southwest'];
    if (type === 'depart') return 'Head ' + (compass.indexOf(mod) !== -1 ? mod : 'out') + (st.name ? ' on ' + st.name : '');
    if (type === 'arrive') return 'Arrive at ' + (st.name || 'your destination');
    if (m.exit) return 'At the roundabout, take exit ' + m.exit + onto;
    if (type === 'roundabout' || type === 'rotary' || type === 'roundabout turn') return 'Go around the roundabout' + onto;
    if (type === 'merge') return 'Merge ' + (directionWord(mod) ? directionWord(mod) + ' ' : '') + (st.name ? 'onto ' + st.name : 'ahead');
    if (type === 'on ramp') return 'Take the ramp ' + (directionWord(mod) ? directionWord(mod) + ' ' : '') + (st.name ? 'onto ' + st.name : 'ahead');
    if (type === 'off ramp' || type === 'exit ramp') return 'Take the exit ' + (directionWord(mod) ? directionWord(mod) + ' ' : '') + (st.name ? 'toward ' + st.name : 'ahead');
    if (type === 'fork') return 'Keep ' + (mod.indexOf('left') !== -1 ? 'left' : mod.indexOf('right') !== -1 ? 'right' : 'straight') + onto;
    if (type === 'end of road') return 'At the end of the road, turn ' + (mod === 'left' ? 'left' : 'right') + onto;
    if (type === 'continue' || type === 'new name') return 'Continue ' + (mod && mod !== 'straight' ? directionWord(mod) + ' ' : 'straight ') + (st.name ? 'on ' + st.name : 'ahead');
    if (type === 'turn') return (mod === 'straight' ? 'Continue straight' : 'Turn ' + (directionWord(mod) || 'sharply')) + onto;
    return 'Continue ' + (directionWord(mod) ? directionWord(mod) + ' ' : 'straight ') + (st.name ? 'on ' + st.name : 'ahead');
  }
  function paintRoute(mode, from, to, route, latlngs) {
    var router = ROUTERS[mode];
    var steps = [];
    (route.legs || []).forEach(function (leg) { (leg.steps || []).forEach(function (s) { steps.push(s); }); });
    if (steps.length > 13) {
      var first = steps.slice(0, 5), last = steps.slice(-3);
      steps = first.concat([{ _more: steps.length - 8 }], last);
    }
    var stepsHtml = steps.map(function (st) {
      if (st._more) return '<li><span class="step-ic">' + svgIcon('dot') + '</span><span class="step-text" style="color:var(--label-2);font-weight:400">' + st._more + ' more steps in between</span></li>';
      return '<li><span class="step-ic">' + svgIcon(stepIconName(st)) + '</span><span class="step-text">' + esc(stepInstruction(st)) + '</span><span class="step-dist">' + fmtRouteDist(st.distance || 0) + '</span></li>';
    }).join('');
    var res = $('#dir-result');
    res.innerHTML = '<div class="route-summary">' +
        '<div class="route-time">' + fmtDur(route.duration) + '<span>' + router.verb + '</span></div>' +
        '<div class="route-sub">' + fmtRouteDist(route.distance) + ' · ' + esc(from.name) + ' → ' + esc(to.name) + '</div>' +
        '<div class="route-sub" style="margin-top:6px;font-size:12px;color:var(--label-3)">' + router.label + ' estimate from OpenStreetMap routing, without live traffic. Drag the sheet down to see the whole route on the map.</div>' +
      '</div>' +
      (steps.length ? '<ol class="route-steps" aria-label="Route steps">' + stepsHtml + '</ol>' : '') +
      '<div class="dir-hint">' + svgIcon('info') + '<span>Times are estimates and don’t include traffic, crossings or waiting. Always follow signs and road rules.</span></div>';
    void latlngs;
  }
  function computeRoute() {
    hideDirSuggest();
    dirActive = null;
    if (!dirFrom || !dirTo) { updateDirGo(); return; }
    var seq = ++dirReqSeq;
    var mode = dirMode, router = ROUTERS[mode];
    var from = dirFrom, to = dirTo;
    var res = $('#dir-result');
    res.innerHTML = '<div class="skel-row" style="background:var(--item);border-radius:16px;padding:16px 14px"><span class="skel-lines"><span class="skel skel-line w1" style="height:18px;width:38%"></span><span class="skel skel-line w2" style="height:11px;width:60%;margin-top:4px"></span></span></div>';
    $('#dir-go').disabled = true;
    clearRoute();
    markersGroup.clearLayers();
    markerIndex = {};
    addEndMarker(from, 'A', '#34c759');
    addEndMarker(to, 'B', '#ff3b30');
    var coords = from.lon + ',' + from.lat + ';' + to.lon + ',' + to.lat;
    var url = router.base + coords + '?overview=full&geometries=geojson&steps=true&alternatives=false';
    fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 18000).then(function (r) {
      if (!r.ok) throw new Error('route ' + r.status);
      return r.json();
    }).then(function (json) {
      if (seq !== dirReqSeq) return;
      if (!json || json.code !== 'Ok' || !json.routes || !json.routes[0]) throw new Error('no route');
      var route = json.routes[0];
      var latlngs = route.geometry.coordinates.map(function (c) { return [c[1], c[0]]; });
      drawRoute(latlngs, { color: '#0a7cff' });
      dirLastRoute = { from: from, to: to, mode: mode };
      fitToCoords(latlngs, { maxZoom: 16 });
      paintRoute(mode, from, to, route, latlngs);
      $('#dir-go').disabled = false;
    }).catch(function () {
      if (seq !== dirReqSeq) return;
      $('#dir-go').disabled = false;
      res.innerHTML = '<div class="empty-state" style="margin:0"><span class="empty-ic">' + svgIcon('warn') + '</span>' +
        '<h3 class="empty-title">Couldn’t find a route</h3><p class="empty-text">The routing service is unavailable right now, or there’s no road route between these points. Check your connection and try again.</p>' +
        '<button type="button" class="btn-secondary" id="dir-retry">Try again</button></div>';
    });
  }

  /* ---------- Navigation, reset, boot ---------- */
  function clearMapOverlays() {
    dirReqSeq++;
    clearRoute();
    guideRouteOn = null;
    markersGroup.clearLayers();
    markerIndex = {};
    lastFittedKey = null;
  }
  function resetMapToStart() {
    clearMapOverlays();
    map.setView([START.lat, START.lon], START.zoom, { animate: false });
  }
  function initNav() {
    $$('#btn-theme-nav, #btn-theme, #btn-theme-mobile').forEach(function (b) { b.addEventListener('click', cycleTheme); });
    $$('[data-nav]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        var target = b.dataset.nav;
        closeModal();
        hideSuggestions();
        hideDirSuggest();
        if (target === 'home') {
          if (current.view === 'home') { $('#sheet-body').scrollTop = 0; if (mobileMQ.matches) setSnap('peek'); return; }
          resetMapToStart();
          replaceRoot({ view: 'home' });
        } else if (target === 'guides') {
          if (current.view === 'guides') { if (mobileMQ.matches) setSnap('full'); return; }
          clearMapOverlays();
          /* On phones there is no sidebar, so opening a section from Home is a push (back returns Home). */
          if (mobileMQ.matches) pushState({ view: 'guides' }); else replaceRoot({ view: 'guides' });
        } else if (target === 'directions') {
          if (current.view === 'directions') { if (mobileMQ.matches) setSnap('full'); return; }
          clearMapOverlays();
          resetDirectionsView();
          if (mobileMQ.matches) pushState({ view: 'directions' }); else replaceRoot({ view: 'directions' });
        }
      });
    });
    $('#btn-reset').addEventListener('click', function () {
      cancelSuggest();
      if (current.view === 'home') {
        setSearchValue('');
        searchInput.blur();
        $('#sheet-body').scrollTop = 0;
        return;
      }
      goHome();
    });
    $('#btn-collapse').addEventListener('click', function () {
      var collapsed = document.body.classList.toggle('nav-collapsed');
      this.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      this.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
      this.title = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
      setTimeout(function () { map.invalidateSize(); }, 320);
    });
  }
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.AapnaHost) return; /* APK assets are already bundled locally */
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
    function register() {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        if (window.AapnaHost && typeof window.AapnaHost.setOfflineReady === 'function') window.AapnaHost.setOfflineReady();
        void reg;
      }).catch(function () { /* offline shell is optional */ });
    }
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register);
  }
  function boot() {
    applyTheme();
    initMap();
    initMapControls();
    initSheet();
    initModal();
    renderNearby();
    renderHome();
    initSearch();
    initDirections();
    initNav();
    initHistory();
    renderFromState(current);
    if (mobileMQ.matches) setSnap('peek');
    registerServiceWorker();
    var onMQ = function () {
      if (mobileMQ.matches) {
        setSnap((current.view === 'home' || current.view === 'results') ? 'peek' : 'full');
      } else {
        sheet.classList.remove('is-full');
        sheet.classList.add('is-peek');
        document.body.classList.remove('sheet-full');
        sheet.style.transform = '';
      }
      map.invalidateSize();
    };
    if (mobileMQ.addEventListener) mobileMQ.addEventListener('change', onMQ);
    else if (mobileMQ.addListener) mobileMQ.addListener(onMQ);
    window.addEventListener('offline', function () { toast('You’re offline — saved Guwahati places still work'); });
    window.addEventListener('online', function () { toast('Back online'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
