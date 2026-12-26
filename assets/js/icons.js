/* Aapna Map — small inline SVG icon set (original, stroke-based). */
(function () {
  'use strict';
  var GLYPHS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4.1-4.1"/>',
    layers: '<path d="M12 3.2 3.2 8l8.8 4.8L20.8 8 12 3.2Z"/><path d="m3.2 12.4 8.8 4.8 8.8-4.8"/><path d="m3.2 16.6 8.8 4.8 8.8-4.8"/>',
    locate: '<path d="M20.5 3.5 3.6 10.6l6.9 2.9 2.9 6.9 7.1-16.9Z"/>',
    check: '<path d="m5 12.5 4.4 4.4L19 6.6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    sidebar: '<rect x="3" y="4" width="18" height="16" rx="3.2"/><path d="M9.4 4v16"/><path d="m15.8 9.2-2.6 2.8 2.6 2.8"/>',
    grid: '<rect x="4" y="4" width="6.6" height="6.6" rx="1.9" fill="currentColor" stroke="none"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="1.9" fill="currentColor" stroke="none"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="1.9" fill="currentColor" stroke="none"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="1.9" fill="currentColor" stroke="none"/>',
    directions: '<path d="M7 21V10.5A5.5 5.5 0 0 1 12.5 5H18"/><path d="m14 1.6 4.4 3.4L14 8.4"/>',
    arrowUpRight: '<path d="M7 17 17 7M8.5 7H17v8.5"/>',
    back: '<path d="m14.5 5-7 7 7 7"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    clear: '<circle cx="12" cy="12" r="9.5" fill="currentColor" stroke="none"/><path d="m8.7 8.7 6.6 6.6m0-6.6-6.6 6.6" stroke="var(--item)" stroke-width="2.2"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    swap: '<path d="M7 4 3 8l4 4"/><path d="M3 8h14a4 4 0 0 1 4 4v1"/><path d="m17 20 4-4-4-4"/><path d="M21 16H7a4 4 0 0 1-4-4v-1"/>',
    car: '<path d="M4.5 15.5 6.2 10A2.2 2.2 0 0 1 8.3 8.4h7.4a2.2 2.2 0 0 1 2.1 1.6l1.7 5.5"/><rect x="3" y="15.2" width="18" height="4.8" rx="1.9"/><path d="M6.5 20v1.2M17.5 20v1.2"/><circle cx="7.3" cy="17.6" r=".7" fill="currentColor" stroke="none"/><circle cx="16.7" cy="17.6" r=".7" fill="currentColor" stroke="none"/>',
    walk: '<circle cx="13.2" cy="4.3" r="1.9" fill="currentColor" stroke="none"/><path d="m9.6 8.6 3.4-1.4 2 3.4-2.2 3.2.8 6.7"/><path d="m12.8 13.8-3.6 3-1.6 3.9"/><path d="m9.6 8.6-1.8 4.3 2.9 1.9"/>',
    bike: '<circle cx="5.5" cy="16.5" r="3.4"/><circle cx="18.5" cy="16.5" r="3.4"/><path d="m5.5 16.5 4.2-7h4.6l4.2 7M9.7 9.5h5.2M12 16.5l1.7-7M14 7.2h2.4"/>',
    route: '<circle cx="6" cy="18.5" r="2.3"/><circle cx="18" cy="5.5" r="2.3"/><path d="M8.3 18.5H15a3.2 3.2 0 0 0 0-6.4H9a3.2 3.2 0 0 1 0-6.4h6.7"/>',
    pin: '<path d="M12 21s6.6-6.4 6.6-11.2A6.6 6.6 0 0 0 5.4 9.8C5.4 14.6 12 21 12 21Z"/><circle cx="12" cy="9.7" r="2.3"/>',
    fuel: '<path d="M4 20V6.2a1.7 1.7 0 0 1 1.7-1.7h6.1A1.7 1.7 0 0 1 13.5 6.2V20"/><path d="M2.8 20h12.4"/><path d="M6.6 8.6h4.3"/><path d="M13.5 10h2.2a1.8 1.8 0 0 1 1.8 1.8v4.9a1.5 1.5 0 0 0 3 0V9.3L18 6.2"/>',
    train: '<rect x="5" y="3" width="14" height="14" rx="3.2"/><path d="M8 8.2h8"/><circle cx="9.2" cy="12.6" r=".9" fill="currentColor" stroke="none"/><circle cx="14.8" cy="12.6" r=".9" fill="currentColor" stroke="none"/><path d="m8.4 17-2.6 4M15.6 17l2.6 4M7.5 21h9"/>',
    hotel: '<path d="M3 19V6"/><path d="M3 15.5h18V19"/><path d="M3 12.5h6.2a3.3 3.3 0 0 1 3.3 3"/><circle cx="7.2" cy="9.6" r="1.8"/>',
    lunch: '<path d="M6 3v7.2M3.6 3v3.9a2.4 2.4 0 0 0 4.8 0V3M6 10.2V21"/><path d="M15.6 21V3c2.8 1.6 4.6 5 4.6 8.8h-4.6"/>',
    star: '<path d="m12 3.3 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.2l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3.3Z" fill="currentColor" stroke="none"/>',
    parking: '<path d="M8 19.5V4.5h4.8a4.3 4.3 0 0 1 0 8.6H8" stroke-width="2.7"/>',
    cafe: '<path d="M4.5 9.5H17v4.8a5 5 0 0 1-5 5h-2.5a5 5 0 0 1-5-5V9.5Z"/><path d="M17 10.6h1.6a2.5 2.5 0 0 1 0 5H17"/><path d="M8.2 3.2v2.6M12.2 2.8v3"/>',
    market: '<path d="M5.2 8h13.6l1 12.2H4.2L5.2 8Z"/><path d="M9 8V6.2a3 3 0 0 1 6 0V8"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/>',
    moon: '<path d="M20 14.2A8.4 8.4 0 0 1 9.8 4a8.5 8.5 0 1 0 10.2 10.2Z"/>',
    contrast: '<circle cx="12" cy="12" r="8.6"/><path d="M12 3.4a8.6 8.6 0 0 0 0 17.2V3.4Z" fill="currentColor" stroke="none"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v4.2a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 18.2V7.8A1.8 1.8 0 0 1 5.8 6H10"/>',
    share: '<path d="M12 15V3.5M8 7.2l4-4 4 4M5.5 12v6.3A1.7 1.7 0 0 0 7.2 20h9.6a1.7 1.7 0 0 0 1.7-1.7V12"/>',
    copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.6"/><path d="M15.5 8.5V6.1a2.1 2.1 0 0 0-2.1-2.1H6.1A2.1 2.1 0 0 0 4 6.1v7.3a2.1 2.1 0 0 0 2.1 2.1h2.4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.2"/><circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none"/>',
    warn: '<path d="M12 3.8 21.2 19.6H2.8L12 3.8Z"/><path d="M12 9.4v4.8"/><circle cx="12" cy="16.8" r=".9" fill="currentColor" stroke="none"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.4 2"/>',
    arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    straight: '<path d="M12 20V4M6.5 9.5 12 4l5.5 5.5"/>',
    turnLeft: '<path d="M18 20v-8a4 4 0 0 0-4-4H5"/><path d="m9 4-4 4 4 4"/>',
    turnRight: '<path d="M6 20v-8a4 4 0 0 1 4-4h9"/><path d="m15 4 4 4-4 4"/>',
    flag: '<path d="M5.5 21V4M5.5 4.5h11l-2.2 3.8 2.2 3.8h-11"/>',
    dot: '<circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none"/>',
    temple: '<path d="M3 20h18M5.5 20v-7M18.5 20v-7M2.5 13h19L12 7 2.5 13ZM12 7V4M9.2 20v-4.6h5.6V20"/>'
  };

  /* Aliases so names used in data.js map onto the glyph set. */
  GLYPHS.bed = GLYPHS.hotel;
  GLYPHS.utensils = GLYPHS.lunch;
  GLYPHS.cup = GLYPHS.cafe;
  GLYPHS.bag = GLYPHS.market;

  function svgIcon(name, cls) {
    var g = GLYPHS[name] || GLYPHS.search;
    return '<svg class="' + (cls || 'ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + g + '</svg>';
  }

  /* Replace static [data-ic] slots once the DOM is parsed (deferred scripts run before DOMContentLoaded). */
  function hydrate(root) {
    var nodes = (root || document).querySelectorAll('[data-ic]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.firstElementChild) continue;
      el.innerHTML = svgIcon(el.getAttribute('data-ic'), el.getAttribute('data-ic-class') || 'ic');
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { hydrate(); });
  else hydrate();

  window.AAPNA_ICONS = { GLYPHS: GLYPHS, svgIcon: svgIcon, hydrate: hydrate };
})();
