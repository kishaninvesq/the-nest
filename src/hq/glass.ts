/*
 * Liquid glass, for Nest HQ and the owner portal. The look is in glass.css. This file adds the one
 * thing a stylesheet can't do alone: glass that bends what is behind it.
 */

import { figmaView } from "../figma/view";

const svg = "http://www.w3.org/2000/svg";
/** Only Chromium (Chrome, Edge, Arc) can bend a backdrop. Elsewhere the glass is evenly frosted. */
const canBend = () =>
  !figmaView &&
  /Chrome\//.test(navigator.userAgent) &&
  !window.matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)")
    .matches;
let shelf: SVGSVGElement | undefined;
let made = 0;

/**
 * Bends what is behind a pane near its edges, as thick glass does, and keeps the middle frosted so
 * words stay readable. For elements with the "glass" class; --bevel and --bend set how much. Use it
 * as a ref, or call it in an effect: it returns its own clean-up.
 */
export function lens(pane: HTMLElement | null) {
  if (!pane || !canBend()) return;
  const id = `glass-${++made}`;
  const filter = document.createElementNS(svg, "filter");
  filter.id = id;
  filter.setAttribute("filterUnits", "userSpaceOnUse");
  filter.setAttribute("color-interpolation-filters", "sRGB");
  if (!shelf) {
    shelf = document.createElementNS(svg, "svg");
    shelf.setAttribute("aria-hidden", "true");
    shelf.style.cssText = "position:absolute;width:0;height:0";
    document.body.append(shelf);
  }
  shelf.append(filter);
  let drawn = "";
  let timer = 0;
  let gone = false;
  async function draw() {
    const width = pane!.offsetWidth;
    const height = pane!.offsetHeight;
    const size = `${width} ${height}`;
    if (!width || !height || size === drawn) return;
    const style = getComputedStyle(pane!);
    const bevel = parseFloat(style.getPropertyValue("--bevel")) || 14;
    const bend = parseFloat(style.getPropertyValue("--bend")) || 16;
    const { map, frost } = shapes(width, height, parseFloat(style.borderStartStartRadius) || 0, bevel);
    // Shown only once the picture is ready, so the pane never flashes.
    const image = new Image();
    image.src = map;
    await image.decode().catch(() => {});
    if (gone) return;
    drawn = size;
    const box = `x="0" y="0" width="${width}" height="${height}"`;
    ["x", "y"].forEach((side) => filter.setAttribute(side, "0"));
    filter.setAttribute("width", `${width}`);
    filter.setAttribute("height", `${height}`);
    filter.innerHTML =
      `<feImage href="${map}" ${box} preserveAspectRatio="none" result="map"/>` +
      `<feDisplacementMap in="SourceGraphic" in2="map" scale="${bend * 2}" xChannelSelector="R" yChannelSelector="G"/>`;
    pane!.style.setProperty("--lens", `url(#${id})`);
    pane!.style.setProperty("--frost", `url(${frost})`);
  }
  // While a pane is changing size, such as the menu getting narrower, wait until it settles.
  const watch = new ResizeObserver(() => {
    clearTimeout(timer);
    timer = window.setTimeout(draw, drawn ? 120 : 0);
  });
  watch.observe(pane);
  return () => {
    gone = true;
    clearTimeout(timer);
    watch.disconnect();
    filter.remove();
    ["--lens", "--frost"].forEach((name) => pane.style.removeProperty(name));
  };
}

/**
 * Two pictures of a rounded rectangle. In the map, red and green say how far each point looks
 * inwards: not at all in the middle, most at the rim. The frost is solid in the middle and clears
 * towards the rim.
 */
function shapes(width: number, height: number, corner: number, bevel: number) {
  const radius = Math.min(corner, width / 2, height / 2);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  // Kept in memory rather than on the graphics chip, because it is only ever read back.
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  const map = context.createImageData(width, height);
  const frost = context.createImageData(width, height);
  const row = width * 4;
  const edge = Math.ceil(Math.max(radius, bevel));
  for (let y = 0, at = 0; y < height; y++) {
    // Between the corners every row is the same, and most of a tall pane is just that.
    if (y > edge && y < height - edge) {
      [map, frost].forEach(({ data }) => data.copyWithin(at, at - row, at));
      at += row;
      continue;
    }
    for (let x = 0; x < width; x++, at += 4) {
      const fromX = x + 0.5 - width / 2;
      const fromY = y + 0.5 - height / 2;
      const outX = Math.abs(fromX) - (width / 2 - radius);
      const outY = Math.abs(fromY) - (height / 2 - radius);
      // How far the point is from the nearest edge, and which way that edge lies.
      let deep: number;
      let toX = 0;
      let toY = 0;
      if (outX > 0 && outY > 0) {
        const out = Math.hypot(outX, outY);
        deep = radius - out;
        toX = (outX / out) * Math.sign(fromX);
        toY = (outY / out) * Math.sign(fromY);
      } else if (outX > outY) {
        deep = radius - outX;
        toX = Math.sign(fromX);
      } else {
        deep = radius - outY;
        toY = Math.sign(fromY);
      }
      const near = Math.min(1, Math.max(0, 1 - deep / bevel));
      const pull = 1 - Math.sqrt(1 - near * near);
      map.data[at] = 128 - toX * pull * 127;
      map.data[at + 1] = 128 - toY * pull * 127;
      map.data[at + 2] = 128;
      map.data[at + 3] = 255;
      const solid = 1 - near;
      frost.data[at + 3] = 255 * solid * solid * (3 - 2 * solid);
    }
  }
  const save = (picture: ImageData) => {
    context.putImageData(picture, 0, 0);
    return canvas.toDataURL();
  };
  return { map: save(map), frost: save(frost) };
}
