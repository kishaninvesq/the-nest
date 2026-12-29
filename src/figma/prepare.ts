import { css, rgba, tokenRules, tokens, valuesAt } from "./tokens";
import "./view.css";

/*
 * Prepares a page for a browser extension that copies it into Figma. The extensions read the final
 * style of every element, so this rewrites, in place, the styles that have no match in Figma:
 *
 *   A page that scrolls in a box      becomes as long as its content
 *   Hairlines drawn as shadows        become borders, which are strokes in Figma
 *   Mixed colours                     become plain ones, by name where they have one (tokens.ts)
 *   Gradients in pixels               become percentages, with no black in the see-through part
 *   Stripes, masks, stacked skies     become pictures
 *   Photo filters                     are put into the photo itself
 *
 * It runs again whenever the page changes, so a menu or a panel can be opened first.
 */
type Part = "" | "::before" | "::after";
type Job = { element: HTMLElement; part: Part; styles: Record<string, string> };

let undo: (() => void)[] = [];
let sheet: CSSStyleSheet;
let made = 0;

export function start() {
  const rules = document.createElement("style");
  rules.textContent = tokenRules();
  sheet = new CSSStyleSheet();
  document.head.append(rules);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  let timer = 0;
  const watch = new MutationObserver(() => later());
  const look = () =>
    watch.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ["class", "hidden", "open", "aria-pressed", "aria-current", "aria-expanded", "aria-checked", "data-theme"],
    });
  let busy = false;
  const run = async () => {
    if (busy) return later();
    busy = true;
    watch.disconnect();
    await prepare().finally(() => (busy = false));
    look();
  };
  function later() {
    clearTimeout(timer);
    timer = window.setTimeout(run, 160);
  }
  window.addEventListener("resize", later);
  void document.fonts.ready.then(later);
  look();
  later();
}

async function prepare() {
  undo.reverse().forEach((back) => back());
  undo = [];
  sheet.replaceSync("");
  delete document.documentElement.dataset.figmaReady;
  document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((image) => (image.loading = "eager"));
  unroll();
  hang();

  // First read everything, then write, so the browser lays the page out only twice.
  const themes = new Map<Element, [string, string][]>();
  const named = (element: Element) => {
    const theme = element.closest(".hq[data-theme]") ?? document.documentElement;
    if (!themes.has(theme)) themes.set(theme, Object.entries(valuesAt(theme)).map(([name, color]) => [name, css(color)]));
    return themes.get(theme)!;
  };
  const filters = new Map<Element, string>();
  const jobs: Job[] = [];
  const photos: [HTMLImageElement, string][] = [];
  const pictures: [Job, string, number, number][] = [];
  for (const element of document.body.querySelectorAll<HTMLElement>("*")) {
    if (/^(SCRIPT|STYLE|PATH|DEFS|OPTION|BR)$/i.test(element.tagName) || element.closest("[data-h2d-ignore]")) continue;
    const own = getComputedStyle(element);
    // What nobody can see would still be a layer in Figma.
    if (own.display === "none" || own.clipPath === "inset(50%)" || (own.opacity === "0" && own.position === "absolute")) {
      jobs.push({ element, part: "", styles: { display: "none" } });
      element.dataset.h2dIgnore = "true";
      undo.push(() => delete element.dataset.h2dIgnore);
      continue;
    }
    const box = element.getBoundingClientRect();
    if (!box.width && !box.height) continue;
    for (const part of ["", "::before", "::after"] as Part[]) {
      const style = getComputedStyle(element, part);
      if (part && (style.content === "none" || style.content === "normal")) continue;
      const job: Job = { element, part, styles: {} };
      if (part && style.opacity === "0") {
        jobs.push({ ...job, styles: { content: "none" } });
        continue;
      }
      const out = job.styles;

      /* Colours */
      let filter = filters.get(element) ?? filters.get(element.parentElement!) ?? "";
      if (!part && !(element instanceof HTMLImageElement) && /(saturate|brightness|contrast|sepia|grayscale)\(/.test(style.filter)) {
        filter = style.filter;
        out.filter = "none";
      }
      if (filter && !part) filters.set(element, filter);
      const plain = (color: string) => css(rgba(color, filter || "none"));
      const words = (text: string) => text.replace(/(?:rgba?|color|oklab|oklch)\([^()]*\)/g, plain);
      const pressable = element.matches("button, a, summary, select, label, .btn, .choice, .count");
      const nameOf = (color: string, uses: string[]) => {
        const same = named(element).filter(([name, value]) => value === color && uses.includes(tokens[name][0]));
        return (same.find(([name]) => tokens[name][0] === uses[0]) ?? same[0])?.[0];
      };
      const color = (from: string, uses: string[]) => {
        const value = plain(from);
        const name = rgba(value)[3] >= 1 ? nameOf(value, uses) : undefined;
        return name ? `var(--${name})` : value;
      };
      const seen = (value: string) => rgba(value)[3] > 0;
      if (seen(style.backgroundColor)) out["background-color"] = color(style.backgroundColor, pressable ? ["button", "fill", "tone"] : ["fill", "button", "tone"]);
      if (!part && (filter || element.parentElement === document.body || style.color !== getComputedStyle(element.parentElement!).color)) out.color = color(style.color, ["text", "tone"]);
      let edge = 0;
      for (const side of ["top", "right", "bottom", "left"]) {
        if (style.getPropertyValue(`border-${side}-style`) === "none" || !parseFloat(style.getPropertyValue(`border-${side}-width`))) continue;
        edge++;
        out[`border-${side}-color`] = color(style.getPropertyValue(`border-${side}-color`), ["line", "tone", "text"]);
      }

      /* Lines drawn as a shadow or an outline */
      const canEdge = !edge && !/^(inline|table|table-row|table-cell|contents)$/.test(style.display) && !(element instanceof SVGElement);
      const draw = (width: number, tone: string, kind = "solid") => {
        edge = Math.max(1, Math.round(width * 2) / 2);
        out.border = `${edge}px ${kind} ${color(tone, ["line", "tone", "text"])}`;
        for (const side of ["top", "right", "bottom", "left"]) {
          const room = parseFloat(style.getPropertyValue(`padding-${side}`));
          if (room >= edge) out[`padding-${side}`] = `${room - edge}px`;
        }
      };
      if (canEdge && style.outlineStyle !== "none" && parseFloat(style.outlineWidth) && !element.matches(":focus") && seen(style.outlineColor)) {
        draw(parseFloat(style.outlineWidth), style.outlineColor, style.outlineStyle === "dashed" ? "dashed" : "solid");
        out.outline = "none";
      }
      if (style.boxShadow !== "none") {
        const left = split(style.boxShadow).filter((one) => {
          const tone = one.match(/^\S+\([^()]*\)|^#\w+|^[a-z]+/)![0];
          if (!seen(tone)) return false;
          const [x, y, blur, spread] = (one.slice(tone.length).match(/-?[\d.]+(?=px)/g) ?? []).map(Number);
          if (x || y || blur || spread <= 0 || !canEdge || edge) return true;
          draw(spread, tone);
          return false;
        });
        const next = left.length ? words(left.join(", ")) : "none";
        if (next !== style.boxShadow) out["box-shadow"] = next;
      }

      /* Blur is all of a backdrop that Figma has. */
      if (style.backdropFilter !== "none") {
        const blur = style.backdropFilter.match(/blur\([^)]*\)/)?.[0] ?? "none";
        if (blur !== style.backdropFilter) out["backdrop-filter"] = blur;
      }

      /* Backgrounds */
      const width = part ? parseFloat(style.width) || box.width : box.width;
      const height = part ? parseFloat(style.height) || box.height : box.height;
      const layers = style.backgroundImage === "none" ? [] : split(style.backgroundImage);
      const isMasked = style.maskImage !== "none";
      const isCut = !/^(none|inset\(0px\))$/.test(style.clipPath);
      const paints = layers.length > 0 || seen(style.backgroundColor);
      const sizes = split(style.backgroundSize);
      const patterned = layers.some((one, at) => /^repeating/.test(one) || (/gradient/.test(one) && !/^(auto|cover|contain|100%)( (auto|100%))?$/.test(sizes[at % sizes.length])));
      const local = !layers.some((one) => /^url\("(?!data:)/.test(one));
      const canCut = local && paints && (part || !element.childNodes.length);
      if ((canCut && (isMasked || isCut)) || (local && (patterned || layers.length > 4))) {
        const look = ["background-color", "background-image", "background-size", "background-position", "background-repeat", "background-origin", "background-clip", "mask-image", "mask-size", "mask-position", "mask-repeat", "mask-composite", "mask-mode", ...(canCut ? ["clip-path", "border-radius"] : [])]
          .map((name) => `${name}:${name === "background-color" ? plain(style.backgroundColor) : words(style.getPropertyValue(name))}`)
          .join(";");
        pictures.push([job, look, width, height]);
      } else if (layers.length) {
        const next = layers.map((one) => (/gradient/.test(one) ? steady(words(one), width, height) : one)).join(", ");
        if (next !== style.backgroundImage) out["background-image"] = next;
      }
      if (isMasked) out.mask = "none";
      if (style.clipPath === "inset(0px)" || (isCut && canCut)) out["clip-path"] = "none";

      if (!part && element instanceof HTMLImageElement && style.filter !== "none") photos.push([element, style.filter]);
      jobs.push(job);
    }
  }
  await Promise.all([
    ...pictures.map(async ([job, look, width, height]) => {
      const url = await picture(look, width, height).catch(() => "");
      if (!url) return;
      Object.assign(job.styles, { "background-color": "transparent", "background-image": `url("${url}")`, "background-size": "100% 100%", "background-position": "0 0", "background-repeat": "no-repeat" });
    }),
    ...photos.map(([image, filter]) => developed(image, filter)),
  ]);
  for (const { element, part, styles } of jobs) {
    const list = Object.entries(styles);
    if (!list.length) continue;
    if (part) {
      element.dataset.nest ??= `${++made}`;
      sheet.insertRule(`[data-nest="${element.dataset.nest}"]${part}{${list.map(([name, value]) => `${name}:${value} !important`).join(";")}}`);
      continue;
    }
    const before = element.getAttribute("style");
    list.forEach(([name, value]) => element.style.setProperty(name, value, "important"));
    undo.push(() => (before === null ? element.removeAttribute("style") : element.setAttribute("style", before)));
  }
  // Hairlines that became borders can add a few pixels.
  unroll(true);
  document.documentElement.dataset.figmaReady = "";
}

/** Makes the frame as tall as the longest thing that scrolls in it, or in the panel on top of it. */
function unroll(again = false) {
  const frame = document.querySelector<HTMLElement>(".hq-shell");
  if (!frame) return;
  if (!again) frame.style.removeProperty("--sheet");
  const top = [...document.querySelectorAll<HTMLElement>("#hq-inspector > .inspector")].at(-1) ?? frame;
  const more = (box: HTMLElement) => box.scrollHeight - box.clientHeight;
  // The menu has to fit as well, when it stands beside a panel.
  let boxes = [...top.querySelectorAll<HTMLElement>("*"), ...(top === frame ? [] : frame.querySelectorAll<HTMLElement>(".hq-nav"))].filter((one) => /auto|scroll/.test(getComputedStyle(one).overflowY) && more(one) > 1);
  for (let round = 0; round < 6 && boxes.length; round++) {
    const before = boxes.map(more);
    frame.style.setProperty("--sheet", `${frame.offsetHeight + Math.max(...before)}px`);
    // A box with a height of its own, such as a list in a menu, doesn't grow with the frame.
    const grew = boxes.filter((one, at) => more(one) < before[at] - 1);
    if (!grew.length) {
      frame.style.setProperty("--sheet", `${frame.offsetHeight - Math.max(...before)}px`);
      break;
    }
    boxes = grew.filter((one) => more(one) > 1);
  }
}

/** The sky behind the menu, the page's colour over it, and the sun in the corner. */
function hang() {
  const frame = document.querySelector<HTMLElement>(".hq-shell");
  if (!frame) return;
  const css = (name: string) => getComputedStyle(frame).getPropertyValue(name).trim();
  const page = rgba(css("--bg-app"));
  const side = parseFloat(css("--side"));
  const wide = side + 160;
  const fade = (color: number[], alpha: number) => `rgba(${color.slice(0, 3).join(", ")}, ${alpha})`;
  const sky = `linear-gradient(180deg, ${css("--sky-top")} 0%, ${css("--sky-high")} 34%, ${css("--sky-low")} 66%, ${css("--sky-foot")} 100%)`;
  const at = (color: string, place: string) => `radial-gradient(100% 100% at ${place}, ${fade(rgba(color), 0.62)} 0%, ${fade(rgba(color), 0)} 100%)`;
  const sun = rgba(css("--sky-sun"));
  const layers: [string, string, string][] = side
    ? [
        ["Sky", `inset: 0 auto 0 0; width: ${wide}px`, sky],
        ["Page over the sky", `inset: 0 auto 0 0; width: ${wide + 1}px`, `linear-gradient(90deg, ${fade(page, 0)} ${(2000 / wide).toFixed(1)}%, ${fade(page, 0.88)} ${(((side + 28) / wide) * 100).toFixed(1)}%, ${fade(page, 1)} 100%)`],
        ["Sun in the corner", "inset: 0 0 auto auto; width: 40%; height: 414px", `radial-gradient(100% 100% at 100% 0%, ${fade(sun, sun[3])} 0%, ${fade(sun, 0)} 74%)`],
      ]
    : [
        ["Sky at the top", "inset: 0 auto auto 0; width: 90%; height: 190px", at(css("--sky-top"), "0% 0%")],
        ["Sunset at the top", "inset: 0 0 auto auto; width: 80%; height: 190px", at(css("--sky-foot"), "100% 0%")],
        ["Sunset at the foot", "inset: auto 0 0 0; height: 170px", at(css("--sky-low"), "50% 100%")],
      ];
  layers.reverse().forEach(([name, place, image]) => {
    const layer = document.createElement("div");
    layer.className = "nest-sky";
    layer.id = name.toLowerCase().replaceAll(" ", "-");
    layer.setAttribute("aria-label", name);
    layer.setAttribute("style", `${place}; background-image: ${image}`);
    frame.prepend(layer);
    undo.push(() => layer.remove());
  });
}

/** Splits a list on its commas, but not on those inside brackets or quotes. */
function split(list: string) {
  const out = [""];
  let deep = 0;
  let quoted = false;
  for (const letter of list) {
    if (letter === '"') quoted = !quoted;
    else if (!quoted && letter === "(") deep++;
    else if (!quoted && letter === ")") deep--;
    if (letter === "," && !deep && !quoted) out.push("");
    else out[out.length - 1] += letter;
  }
  return out.map((one) => one.trim());
}

/** A gradient with its stops in percentages. "Transparent" becomes its neighbour's colour, faded out. */
function steady(gradient: string, width: number, height: number) {
  const open = gradient.indexOf("(");
  const kind = gradient.slice(0, open);
  const parts = split(gradient.slice(open + 1, -1));
  const isStop = (text: string) => /^(rgba?|#|color)/.test(text);
  let head = isStop(parts[0]) ? "" : parts.shift()!;
  let length = height;
  if (kind === "linear-gradient") {
    const turn = { "to right": 90, "to left": 270, "to top": 0 }[head] ?? parseFloat(/deg/.test(head) ? head : "180");
    const angle = (turn * Math.PI) / 180;
    length = Math.abs(width * Math.sin(angle)) + Math.abs(height * Math.cos(angle));
  } else if (kind === "radial-gradient") {
    const [size, place = "50% 50%"] = head.split(/\s*at\s+/);
    const [wide, high] = size.match(/[\d.]+(?:px|%)/g) ?? [];
    const words: Record<string, string> = { left: "0%", top: "0%", center: "50%", right: "100%", bottom: "100%" };
    const px = (value: string, whole: number) =>
      [...(words[value] ?? value).matchAll(/([-+] )?(-?[\d.]+)(px|%)/g)].reduce((sum, [, sign, amount, unit]) => sum + (sign === "- " ? -1 : 1) * +amount * (unit === "%" ? whole / 100 : 1), 0);
    const [left = "50%", top = "50%"] = place.match(/calc\([^()]*\)|\S+/g) ?? [];
    const x = px(left, width);
    const y = px(top, height);
    let tall: number;
    if (wide) {
      length = px(wide, width);
      tall = high ? px(high, height) : length;
    } else {
      // No size given: the last ring touches the farthest corner, or the side it names.
      const near = /closest/.test(size);
      const [across, down] = [[x, width - x], [y, height - y]].map(([a, b]) => (near ? Math.min(Math.abs(a), Math.abs(b)) : Math.max(a, b)));
      const round = /circle/.test(size);
      if (/side/.test(size)) [length, tall] = round ? Array(2).fill(near ? Math.min(across, down) : Math.max(across, down)) : [across, down];
      else [length, tall] = round ? Array(2).fill(Math.hypot(across, down)) : [across * Math.SQRT2, down * Math.SQRT2];
    }
    const part = (value: number, whole: number) => `${+((value / whole) * 100).toFixed(2)}%`;
    head = `${part(length, width)} ${part(tall, height)} at ${part(x, width)} ${part(y, height)}`;
  } else return gradient;
  const stops = parts.filter(isStop).flatMap((text) => {
    const color = text.match(/^\S+?\([^()]*\)|^#\w+/)![0];
    const spots = text.slice(color.length).match(/calc\([^()]*\)|-?[\d.]+(?:px|%)/g) ?? [undefined];
    return spots.map((spot) => {
      if (!spot) return { color, at: undefined };
      const [share, pixels] = [/-?[\d.]+(?=%)/, /(?:- )?-?[\d.]+(?=px)/].map((find) => parseFloat(spot.match(find)?.[0].replace("- ", "-") ?? "0"));
      return { color, at: share + (pixels && length ? (pixels / length) * 100 : 0) as number | undefined };
    });
  });
  stops[0].at ??= 0;
  stops.at(-1)!.at ??= 100;
  for (let at = 1; at < stops.length; at++) {
    if (stops[at].at !== undefined) continue;
    const next = stops.findIndex((one, index) => index > at && one.at !== undefined);
    stops[at].at = stops[at - 1].at! + (stops[next].at! - stops[at - 1].at!) / (next - at + 1);
  }
  const clear = (color: string) => rgba(color)[3] === 0;
  const faded = (color: string) => css([...rgba(color).slice(0, 3), 0]);
  const clean = stops.flatMap(({ color, at }, index) => {
    if (!clear(color)) return [`${color} ${+at!.toFixed(2)}%`];
    const near = [stops[index - 1], stops[index + 1]].filter((one) => one && !clear(one.color));
    return (near.length ? near : [{ color }]).map((one) => `${faded(one.color)} ${+at!.toFixed(2)}%`);
  });
  return `${kind}(${[head, ...clean].filter(Boolean).join(", ")})`;
}

const drawn = new Map<string, Promise<string>>();
/** Draws a background, with its mask, as a sharp picture of the same size. */
function picture(look: string, width: number, height: number) {
  const key = `${Math.round(width)} ${Math.round(height)} ${look}`;
  if (!drawn.has(key))
    drawn.set(
      key,
      (async () => {
        const safe = look.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
        // Twice as sharp, but a whole sky is soft and would weigh several megabytes that way.
        const scale = Math.min(2, 4096 / Math.max(width, height), Math.max(1, Math.sqrt(1e6 / (width * height))));
        const image = new Image();
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;${safe}"></div></foreignObject></svg>`,
        )}`;
        await image.decode();
        return onCanvas(image, width * scale, height * scale);
      })(),
    );
  return drawn.get(key)!;
}
/** Puts the filter of a photo into its pixels, as a photo in Figma has no such filters. */
async function developed(image: HTMLImageElement, filter: string) {
  await image.decode().catch(() => {});
  if (!image.naturalWidth) return;
  const from = image.currentSrc;
  const scale = Math.min(1, (Math.max(image.offsetWidth, 200) * 2) / image.naturalWidth);
  const key = `${from} ${filter} ${scale.toFixed(2)}`;
  if (!drawn.has(key)) drawn.set(key, Promise.resolve(onCanvas(image, image.naturalWidth * scale, image.naturalHeight * scale, filter)));
  const [src, srcset, style] = ["src", "srcset", "style"].map((name) => image.getAttribute(name));
  const url = await drawn.get(key)!;
  image.removeAttribute("srcset");
  image.src = url;
  image.style.setProperty("filter", "none", "important");
  undo.push(() => {
    [["src", src], ["srcset", srcset], ["style", style]].forEach(([name, value]) => (value === null ? image.removeAttribute(name!) : image.setAttribute(name!, value!)));
  });
  await image.decode().catch(() => {});
}
function onCanvas(image: HTMLImageElement, width: number, height: number, filter = "") {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const pen = canvas.getContext("2d")!;
  if (filter) pen.filter = filter;
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  // A picture with nothing see-through in it is ten times lighter as a photo.
  const dots = pen.getImageData(0, 0, canvas.width, canvas.height).data;
  let solid = true;
  for (let at = 3; at < dots.length && solid; at += 4 * 37) solid = dots[at] === 255;
  return solid && canvas.width * canvas.height > 40000 ? canvas.toDataURL("image/jpeg", 0.92) : canvas.toDataURL("image/png");
}
