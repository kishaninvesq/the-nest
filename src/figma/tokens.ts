/**
 * The colours by readable names. In the Figma view every fill, line and text uses these names, and
 * the component page saves the same names as Figma variables, so a captured page can link to them.
 */
type Use = "fill" | "button" | "text" | "line" | "tone";
/** name: where it is used, its colour in the admin and owner portal, and on the public website */
export const tokens: Record<string, [Use, string, string]> = {
  "color-page": ["fill", "--bg-app", "--bg-surface"],
  "color-surface": ["fill", "--s1", "--bg-canvas"],
  "color-surface-soft": ["fill", "--s2", "--bg-subtle"],
  "color-surface-strong": ["fill", "--s3", "--border-subtle"],
  "color-channel": ["fill", "--g-channel", "--stone-100"],
  "color-inverse": ["fill", "--bg-inverse", "--bg-inverse"],
  "color-inverse-soft": ["fill", "--bg-inverse-raised", "--bg-inverse-raised"],
  "color-gold-soft": ["fill", "--gold-soft", "--gold-100"],
  "color-success-soft": ["fill", "--ok-bg", "--green-100"],
  "color-warning-soft": ["fill", "--warn-bg", "--amber-100"],
  "color-error-soft": ["fill", "--bad-bg", "--red-100"],
  "color-info-soft": ["fill", "--info-bg", "--blue-100"],
  "color-button-main": ["button", "--lit", "--bg-brand"],
  "color-button-main-hover": ["button", "--lit-over", "--bg-brand-hover"],
  "color-button": ["button", "--g-fill", "--bg-canvas"],
  "color-button-hover": ["button", "--g-over", "--gold-50"],
  "color-button-chosen": ["button", "--g-on", "--gold-100"],
  "color-button-delete": ["button", "--g-danger", "--red-100"],
  "color-button-delete-hover": ["button", "--g-danger-over", "--red-100"],
  "color-text": ["text", "--t1", "--text-primary"],
  "color-text-soft": ["text", "--t2", "--text-secondary"],
  "color-text-quiet": ["text", "--t3", "--text-tertiary"],
  "color-text-gold": ["text", "--gold-text", "--text-brand"],
  "color-text-menu": ["text", "--g-ink-2", "--stone-700"],
  "color-text-menu-soft": ["text", "--g-ink-3", "--stone-600"],
  "color-text-inverse": ["text", "--text-inverse", "--text-inverse"],
  "color-text-inverse-soft": ["text", "--text-inverse-secondary", "--text-inverse-secondary"],
  "color-text-inverse-gold": ["text", "--text-inverse-brand", "--text-inverse-brand"],
  "color-button-main-text": ["text", "--lit-ink", "--text-on-brand"],
  "color-button-delete-text": ["text", "--g-danger-ink", "--red-600"],
  "color-gold": ["tone", "--gold", "--gold-500"],
  "color-gold-icon": ["tone", "--g-gold", "--gold-700"],
  "color-success": ["tone", "--ok", "--green-600"],
  "color-warning": ["tone", "--warn", "--amber-700"],
  "color-error": ["tone", "--bad", "--red-600"],
  "color-info": ["tone", "--info", "--blue-600"],
  "color-line": ["line", "--g-edge", "--border-default"],
  "color-line-soft": ["line", "--line", "--border-subtle"],
  "color-line-strong": ["line", "--line-strong", "--border-strong"],
  "color-button-line": ["line", "--g-rule", "--border-brand"],
};

const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
/** Any CSS colour as [red, green, blue, alpha], after an optional CSS filter. */
export function rgba(color: string, filter = "none"): [number, number, number, number] {
  const plain = filter === "none" && color.match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/);
  if (plain) return [+plain[1], +plain[2], +plain[3], +(plain[4] ?? 1)];
  const mixed = color.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)$/);
  if (mixed && filter === "none") return [...[1, 2, 3].map((at) => Math.round(+mixed[at] * 255)), +(mixed[4] ?? 1)] as [number, number, number, number];
  pen.canvas.width = pen.canvas.height = 1;
  pen.filter = filter;
  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
  return [r, g, b, Math.round((a / 255) * 1000) / 1000];
}
export const css = ([r, g, b, a]: number[]) => (a >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`);
export const hex = (color: number[]) => `#${color.slice(0, 3).map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}`;

/** The names as CSS, for both sides. */
export const tokenRules = () => {
  const list = (at: 1 | 2) => Object.entries(tokens).map(([name, one]) => `--${name}:var(${one[at]});`).join("");
  return `:root[data-figma]{${list(2)}}:root[data-figma] .hq[data-theme]{${list(1)}}`;
};
/** What each name stands for on this side of the product. */
export function valuesAt(place: Element) {
  const style = getComputedStyle(place);
  return Object.fromEntries(Object.keys(tokens).map((name) => [name, rgba(style.getPropertyValue(`--${name}`).trim())]));
}
/** A file for Figma's Variables view: drag in one for each mode. */
export function variablesFile(place: Element) {
  const all = Object.entries(valuesAt(place)).map(([name, color]) => [
    name,
    {
      $type: "color",
      $value: { colorSpace: "srgb", components: color.slice(0, 3).map((part) => +(part / 255).toFixed(4)), alpha: color[3], hex: hex(color) },
    },
  ]);
  const sizes = Object.entries({ "radius-small": 8, "radius-field": 14, "radius-card": 20, "radius-panel": 26, "radius-button": 999, "space-1": 4, "space-2": 8, "space-3": 12, "space-4": 16, "space-6": 24, "space-8": 32 }).map(
    ([name, value]) => [name, { $type: "number", $value: value }],
  );
  return JSON.stringify(Object.fromEntries([...all, ...sizes]), null, 2);
}
