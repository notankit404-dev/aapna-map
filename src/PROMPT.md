Rebuild "Search - Apple Maps" (maps.apple.com) as a 1:1 copy: the same layout, text, images, colors, fonts and spacing, pixel for pixel, at desktop and phone widths. Source: https://maps.apple.com/search?center=26.161517%2C91.726908&span=0.034667%2C0.031543

THE CODE IS THE SOURCE OF TRUTH
- The files that come with this prompt are the page's own HTML and CSS, read from the live page by Sitepeel. Copy them; don't redesign or "improve" anything.
- styles.css: use it exactly as it is, as one global stylesheet. Never retype it, convert it to Tailwind or rename its classes: that is where copies stop being exact.
- layout.html: the page's frame. Each <!-- SECTION NN: sections/NN-name.html --> comment is where that section's file goes, in order.
- drawings/: 2 large SVG drawings. Each <svg data-sitepeel-file="drawings/…"> in the HTML is a stand-in: put that file's SVG markup in its place, inline (the CSS styles shapes inside it).
- pictures/: embedded pictures as data: links. src="sitepeel-file:pictures/…" means use that file's contents as the src (or save it as an image file).
- Keep every element, class name, attribute, inline style and word of text. Images, videos and fonts load from the full links in the code: keep them, or download them into the project and point to the copies.
- Don't retype big files by hand: copy them with a command, and convert markup with a small script. Retyping is where text, classes and links get lost.
- In a component framework (React, Next.js, Vue, Svelte): one component per section file, converted with a script (class to className, tabindex to tabIndex and other attributes to their framework names, style strings to objects with custom properties like --x as string keys, HTML entities decoded, void tags self-closed) and nothing else changed; styles.css imported once, globally.
- Never add wrapper elements around a section or inside the frame: an extra <div> breaks flex and grid layouts. If your framework needs a wrapper to place raw HTML, give it style="display:contents".

NOT IN THE CODE
- Scripts are not included, so menus, sliders, tabs, carousels, video players and scroll animations are frozen in the state the page showed. Open the source page, see how each one behaves, and add that behaviour with your own small scripts without changing how anything looks at rest.
- Hover and focus styles, breakpoints, keyframe animations and the rules for open states ([data-open], [aria-expanded] and the like) are already in styles.css: a script only needs to set those attributes.
- Some text may have been caught mid-animation (letters at opacity 0.001 or moved out of place). Show it in its finished state.
- Fonts: styles.css loads these 4 font files from the source site's servers, which usually refuse to serve other sites (the text then falls back to another font and wraps differently). Download each file into the project and point its @font-face src to the copy, if the font's license allows it; otherwise use the closest free font:
  SF Pro 1 1000: https://www.apple.com/wss/fonts/SF-Pro/v4/SFPro.woff2
  SF Pro 1 1000 italic: https://www.apple.com/wss/fonts/SF-Pro/v4/SFProItalic.woff2
  SF Pro Symbols APL: https://maps.apple.com/static/maps-app-web-client/apl/assets/fonts/SFSymbolsAPL-Semibold.woff2
  SF Pro Symbols APL: https://maps.apple.com/static/maps-app-web-client/apl/assets/fonts/SFSymbolsAPL-Regular.woff2
- Canvas and WebGL drawings can't be copied: where the code has a still picture of one, keep it; where a canvas is blank, show a fallback image the code already has next to it, or a screenshot of the source page.

CHECK IT
- Open the source page and your copy side by side at 1440 px and 390 px wide and compare them section by section. Fix every difference until they match.
- In the browser's network panel, every font, image and video should load. A font that fails is the usual reason headings wrap differently.

SECTIONS, TOP TO BOTTOM
- sections/01-footer.html: "Apple Maps" (22 KB)

FILES: download them as one ZIP: https://sitepeel.dev/api/tools/clone-zip?page=https%3A%2F%2Fmaps.apple.com%2Fsearch%3Fcenter%3D26.161517%252C91.726908%26span%3D0.017746%252C0.012133 (152 KB; the link works for a day, so download it now and keep the files in the project). Unzip it, then read layout.html and each section file in order; copy styles.css and drawings/ as files.

DESIGN NOTES MEASURED FROM THE LIVE PAGE (background only; the code above wins)

OVERALL AESTHETIC
- light UI, gradient backgrounds, glassmorphism (backdrop blur) surfaces, mostly flat surfaces, CSS grid sections, flexbox layout.

FONTS
- Font families: SF Pro, -apple-system-font
- Body text: 18.0625px / line-height normal, weight 400
- H1: 36.125px, weight 700, color #000000
- H2: 15.997px, weight 600, color #000000
- Type scale in use: 18.0625px, 11.05px, 13.3333px, 14.008px, 16.9788px, 11.6864px, 10.999px, 36.125px

COLOR THEME (CSS custom properties)
The page defines these custom properties — reuse them verbatim:

:root {
  --apl-color-border-brand-accent: #0071e3;
  --apl-color-border-default: #86868b;
  --apl-color-border-error: #e30000;
  --apl-color-border-focus: #0071e3;
  --apl-color-border-muted: #e8e8ed;
  --apl-color-border-strong: #1d1d1f;
  --apl-color-border-success: #008009;
  --apl-color-border-warning: #ffe045;
  --apl-color-fill-error: #fff2f4;
  --apl-color-fill-elevation: #fff;
  --apl-color-fill-primary: #fff;
  --apl-color-fill-secondary: #fbfbfd;
  --apl-color-fill-success: #f5fff6;
  --apl-color-fill-tertiary: #f5f5f7;
  --apl-color-fill-warning: #fffef2;
  --apl-color-fill-action-brand-default: #000;
  --apl-color-fill-action-brand-disabled: #6e6e73;
  --apl-color-fill-action-brand-hover: #1d1d1f;
  --apl-color-fill-action-brand-pressed: #333336;
  --apl-color-fill-action-brand-selected: #1d1d1f;
  --apl-color-fill-action-brand-accent-default: #0071e3;
  --apl-color-fill-action-brand-accent-disabled: #add6ff;
  --apl-color-fill-action-brand-accent-hover: #06c;
  --apl-color-fill-action-brand-accent-pressed: #00488f;
  --apl-color-fill-action-brand-accent-selected: #0071e3;
  --apl-color-fill-action-brand-accent-selection: #d6eaff;
  --apl-color-fill-action-brand-accent-selection-hover: #add6ff;
  --apl-color-fill-action-secondary-default: #f5f5f7;
  --apl-color-fill-action-secondary-hover: #e8e8ed;
  --apl-color-fill-action-secondary-pressed: #d2d2d7;
  --apl-color-fill-action-secondary-selected: #e8e8ed;
  --apl-color-fill-action-secondary-disabled: #f5f5f7;
  --apl-color-fill-action-tertiary-default: transparent;
  --apl-color-fill-action-tertiary-hover: #f5f5f7;
  --apl-color-fill-action-tertiary-pressed: #e8e8ed;
  --apl-color-fill-action-tertiary-selected: #f5f5f7;
  --apl-color-fill-action-tertiary-disabled: transparent;
  --apl-color-fill-input-default: #fff;
  --apl-color-fill-input-disabled: #f5f5f7;
  --apl-color-fill-input-hover: #f5f5f7;
  --apl-color-glyph-default: #1d1d1f;
  --apl-color-glyph-error: #e30000;
  --apl-color-glyph-muted: #6e6e73;
  --apl-color-glyph-success: #008009;
  --apl-color-glyph-warning: #977009;
  --apl-color-glyph-action-brand-default: #fff;
  --apl-color-glyph-action-brand-disabled: #d2d2d7;
  --apl-color-glyph-action-brand-accent-default: #fff;
}

- Accent/brand colors: #007aff, #0000ee, #007cff, #0278fc
- Surface colors: #ffffff, #ffffffcc, #000000, #0000000a, #3c3c4399, #007cff
- Text colors: #000000, #3c3c4399, #8e8e93, #007aff, #0000ee

COMPONENT CSS (measured from the live page — reuse these blocks)

.button-primary {
  background: #FFFFFF;
  color: #000000;
  border-radius: 16px;
  padding: 10px 12px;
  font-size: 13.3333px;
}

.input {
  background: transparent;
  color: #000000;
  font-size: 15.997px;
}

- Primary call to action (“Gas Stations”): background #FFFFFF, text #000000, radius 16px, padding 10px 12px, font 13.3333px/400
- Links: color #0000ee, underline

SECTION-BY-SECTION BREAKDOWN
1. Hero (first screen) <div> — "Apple Maps" — background: transparent, flex column, buttons: "Gas Stations", "Train Stations", "Hotels", contains imagery

PAGE CONTENT (top to bottom)
- Link “Privacy” — 11.05px/600, #3C3C4399
- Link “Terms” — 11.05px/600, #3C3C4399
- Link “Legal” — 11.05px/600, #3C3C4399
- Link “Imagery” — 11.05px/600, #3C3C4399
- Link “Search” — 16.9788px, #3C3C4399
- Link “Guides” — 16.9788px, #3C3C4399
- Link “Directions” — 16.9788px, #3C3C4399
- Link “Manage Your Business” — 10.999px, #007AFF
- H1 “Search” — 21.998px/700, #000000
- H2 “Find Nearby” — 15.997px/600, #000000
- BUTTON “Gas Stations” — 13.3333px, #000000, center
- BUTTON “Train Stations” — 13.3333px, #000000, center
- BUTTON “Hotels” — 13.3333px, #000000, center
- BUTTON “Lunch” — 13.3333px, #000000, center
- BUTTON “Tourist Attractions” — 13.3333px, #000000, center
- BUTTON “Parking” — 13.3333px, #000000, center
- Layout: about 1440px wide

DARK MODE
The page also has a dark color scheme (58 @media (prefers-color-scheme: dark) rules). Support both: the light values above, and these under @media (prefers-color-scheme: dark):

@media (prefers-color-scheme: dark) {
  :root {
    --background: #242628;
    --foreground: #FFFFFF;
    --link: #0A84FF;
    --surface-1: #FFFFFF;
    --surface-2: #00000099;
    --surface-3: #242424;
    --surface-4: #3B3B3B;
    --muted-1: #EBEBF599;
    --muted-2: #CCCCCC;
  }
}

SHAPE, DEPTH & SPACING
- Corner radii: 16px, 12px, 9px, 50%, 6px
- Shadows: #0000001A 0px -2px 20px 0px, #0000001A 0px 0px 12px 0px, #FFFFFF0D 0px 0px 0px 0.5px, #00000024 0px 0px 0px 0.5px
- Spacing scale (padding/gaps): 10px, 12px, 20px, 8px, 6px
- Content max-width: 535px
- Structure: flexbox sections, grid sections, footer

ANIMATION PATTERNS
- Hover/state transitions are used widely — add smooth 150-300ms transitions on interactive elements.
- Named keyframe animations defined on the page: fadeIn, fadeOut, moveIn, moveOut, top-left-out, top-left-in, top-right-out, top-right-in
