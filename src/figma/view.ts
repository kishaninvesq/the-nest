/**
 * The Figma view: any page, prepared for a browser extension that turns web pages into Figma
 * layers. It is on when the address has `?figma` in it, and on the component page at /figma.
 * It looks like the page, but holds only what Figma can draw. prepare.ts does the work.
 */
export const figmaView =
  new URLSearchParams(window.location.search).has("figma") || /\/figma\/?$/.test(window.location.pathname);

if (figmaView) document.documentElement.dataset.figma = "";
