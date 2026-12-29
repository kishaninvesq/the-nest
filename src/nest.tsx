import type { ComponentProps, ReactNode } from "react";
import { Link } from "./router";

const paths = {
  shield: "M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Z M9 12l2 2 4-4",
  chevron: "m6 9 6 6 6-6",
  left: "m15 18-6-6 6-6",
  right: "m9 18 6-6-6-6",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  pin: "M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  calendar: "M4 6h16v15H4zM8 3v6m8-6v6M4 11h16",
  document: "M14 3H6v18h12V7l-4-4Zm0 0v4h4M9 12h6m-6 4h6",
  users:
    "M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m19 0v-2a4 4 0 0 0-3-3.9M13 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Zm4-3.3a3.5 3.5 0 0 1 0 6.7",
  search: "M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.8 4.2L20 20",
  plane:
    "M12 3c-1 0-1.5 1-1.5 2v4L3 13.5v2l7.5-2V18l-2 1.5V21l3.5-1 3.5 1v-1.5l-2-1.5v-4.5l7.5 2v-2L13.5 9V5c0-1-.5-2-1.5-2Z",
  chat: "M20.5 11.5a8.5 8.5 0 0 1-12.1 7.7L4 20l1-4.2a8.5 8.5 0 1 1 15.5-4.3Z M8 9h8m-8 4h5",
  whatsapp:
    "M21 11.7a9 9 0 0 1-12.7 8.2L3 21l1.2-5.1a9 9 0 1 1 16.8-4.2Z M8.5 7.5 10 10l-1 1c.7 1.6 1.8 2.7 3.5 3.5l1.1-1.1 2.8 1.4c-.1 1.5-1.3 2.2-2.7 1.8-3.6-.9-6.2-3.5-7-6.6-.3-1.3.3-2.1 1.8-2.5Z",
  tag: "M3 4h8l10 10-7 7L3 10V4Z M7.5 8a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1Z",
  bed: "M3 18v-7m18 7v-5a2 2 0 0 0-2-2H3m0 5h18M5 11V8a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3m5-5V2m-2 2h4",
  heart:
    "M20.8 8.7c0 4.1-8.8 9.8-8.8 9.8S3.2 12.8 3.2 8.7A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.8 1.7Z",
  star: "m12 2.8 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9Z",
  close: "m6 6 12 12M18 6 6 18",
  menu: "M4 7h16M4 12h16M4 17h16",
  plus: "M5 12h14m-7-7v14",
  minus: "M5 12h14",
  check: "m4 12 5 5L20 6",
  phone: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm3 16h2",
  sparkle: "M12 2 9.5 9.5 2 12l7.5 2.5L12 22l2.5-7.5L22 12l-7.5-2.5L12 2Zm7 1v4m-2-2h4",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  instagram:
    "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm9 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm1.5-5h.1",
  facebook: "M14 21v-8h3l.5-3H14V8c0-1 .4-2 2-2h2V3h-3c-3 0-4 2-4 5v2H8v3h3v8",
  linkedin: "M5 9v11m0-15v.1M10 20V9m0 5a4 4 0 0 1 8 0v6",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  share: "M12 15V3m-4 4 4-4 4 4M5 12v8h14v-8",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4m-4 4v2",
  trash: "M4 7h16M9 7V4h6v3M6.5 7l1 13.5h9l1-13.5M10.2 11v5.5m3.6-5.5v5.5",
  pass: "M10 2.5h4V6h-4zM10 4.5H5V21h14V4.5h-5M14.2 11.6a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0ZM8.4 17.6c.6-1.6 1.9-2.4 3.6-2.4s3 .8 3.6 2.4",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5m0-8.2v.1",
  alert: "M12 3 2 20h20L12 3Zm0 7v4m0 3v.1",
  upload: "M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4",
  download: "M12 4v12m-5-5 5 5 5-5M4 20h16",
  copy: "M8 8h12v12H8zM16 8V4H4v12h4",
  edit: "m4 20 1-5L16 4l4 4L9 19l-5 1Zm10-14 4 4",
  map: "m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2V6Zm6-2v14m6-12v14",
  camera: "M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  list: "M8 6h13M8 12h13M8 18h13M3.5 6h.1m-.1 6h.1m-.1 6h.1",
  wifi: "M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0m-3 3.5v.1",
  pool: "M2 16c2 0 2 1.5 5 1.5S10 16 12 16s2 1.5 5 1.5 3-1.5 5-1.5M2 20.5c2 0 2 1 5 1s3-1 5-1 2 1 5 1 3-1 5-1M8 14V5a2 2 0 0 1 4 0m4 9V5a2 2 0 0 1 4 0M8 10h8",
  gym: "M6 7v10M3 9v6m15-8v10m3-8v6M6 12h12",
  cool: "M12 2v20M4 7l16 10M20 7 4 17",
  kitchen: "M5 3v6a3 3 0 0 0 6 0V3M8 3v18m8-18c-2 2-3 5-3 8h4v10",
  desk: "M3 9h18M5 9v11m14-11v11M9 9V4h7v5",
  bath: "M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-2Zm3 0V5a2 2 0 0 1 4 0m-3 14-1 2m11-2 1 2",
  tv: "M3 5h18v12H3zM8 21h8",
  balcony: "M4 12h16v9H4zM8 12v9m4-9v9m4-9v9M7 12V4h10v8",
  car: "M4 16v3h3v-2h10v2h3v-6l-2-6H6l-2 6v3Zm0-3h16M7.5 14.6h.1m8.9 0h.1",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  home: "M4 11 12 4l8 7v9H4zM10 20v-6h4v6",
  inbox: "M4 5h16v14H4zM4 14h5l1 2h4l1-2h5",
  key: "M14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM13 12l7 7m-3-3 2-2",
  wrench: "M14 7a4 4 0 0 1 5-3l-2.5 2.5 1 1L20 5a4 4 0 0 1-5 5l-8 8-2-2Z",
  broom: "M14 4 11 11M7 12l8 3-2 6H5c0-4 1-6 2-9Zm2 9 1-3",
  chart: "M4 4v16h16M8 16v-4m4 4V8m4 8v-6",
  wallet: "M4 7h16v12H4zM4 7l11-3v3M16 13h.1",
  bell: "M6 17V11a6 6 0 0 1 12 0v6l2 1H4l2-1Zm4 3h4",
  gear: "M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1M18.4 5.6l-2.1 2.1m-8.6 8.6-2.1 2.1",
  link: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1m2 4a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
  refresh: "M20 11a8 8 0 0 0-14-4L4 9m0-5v5h5m-5 4a8 8 0 0 0 14 4l2-2m0 5v-5h-5",
  filter: "M4 5h16l-6 7v6l-4 2v-8Z",
  columns: "M4 5h16v14H4zM10 5v14m5-14v14",
  dots: "M5 12h.1m6.9 0h.1m6.9 0h.1",
  building: "M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3m-3 4h3m-3 4h3",
  globe: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c3 3 3 15 0 18-3-3-3-15 0-18Z",
  expand: "M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7",
  shrink: "M20 10h-6V4m0 6 7-7M4 14h6v6m0-6-7 7",
  moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z",
  send: "M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z",
  up: "M12 19V5m-6 6 6-6 6 6",
  down: "M12 5v14m-6-6 6 6 6-6",
  print: "M7 8V3h10v5M5 17H3V8h18v9h-2M7 14h10v7H7z",
  washer: "M5 3h14v18H5zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM8 6h2",
} as const;
export type IconName = keyof typeof paths;
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className={`icon icon-${name}`}
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Button({
  className = "",
  variant = "primary",
  ...props
}: ComponentProps<"button"> & { variant?: "primary" | "secondary" | "ghost" | "dark" | "danger" }) {
  return <button className={`btn btn-${variant} ${className}`} type="button" {...props} />;
}
export function LinkButton({
  className = "",
  variant = "secondary",
  ...props
}: ComponentProps<"a"> & { variant?: "primary" | "secondary" | "ghost" | "dark" }) {
  return <a className={`btn btn-${variant} ${className}`} {...props} />;
}
export function IconButton({
  icon,
  label,
  className = "",
  ...props
}: ComponentProps<"button"> & { icon: IconName; label: string }) {
  return (
    <button type="button" className={`icon-btn ${className}`} aria-label={label} {...props}>
      <Icon name={icon} />
    </button>
  );
}
export function Kicker({ index, children }: { index?: string; children: ReactNode }) {
  return (
    <p className="kicker">
      {index && `${index} — `}
      {children}
    </p>
  );
}
/** Every photograph goes through this component so the warm dusk grade stays consistent. */
export function Photo({
  name,
  position = "50% 50%",
  className = "",
  style,
  ...props
}: ComponentProps<"img"> & { name: string; position?: string }) {
  return (
    <img
      loading="lazy"
      {...props}
      src={photo(name)}
      className={`graded graded-${name} ${className}`}
      style={{ objectPosition: position, ...style }}
    />
  );
}
export function Wordmark({ onClick }: Pick<ComponentProps<"a">, "onClick">) {
  return (
    <Link
      to="/"
      onClick={onClick}
      className="wordmark"
      aria-label="The Nest Vacation Homes Dubai, home"
    >
      <svg aria-hidden="true" viewBox="0 0 40 40" fill="none" className="brand-mark">
        <path d="m20 2 18 18-18 18L2 20 20 2Z" />
        <path d="m9 22 11-11 11 11m-19 4 8-8 8 8m-11 3 3-3 3 3" />
      </svg>
      <span>
        <span className="wordmark-title">THE NEST</span>
        <span className="wordmark-sub">VACATION HOMES · DUBAI</span>
      </span>
    </Link>
  );
}
export function Seal() {
  return (
    <svg className="seal" aria-hidden="true" width="64" height="64" viewBox="0 0 64 64" fill="none">
      <circle cx="32" cy="32" r="30.5" stroke="currentColor" />
      <circle cx="32" cy="32" r="26.5" stroke="currentColor" strokeWidth=".75" />
      <path d="M32 25l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" stroke="currentColor" />
      <text x="32" y="21" textAnchor="middle" fill="currentColor" fontSize="7" letterSpacing="1.3">
        DUBAI
      </text>
      <text
        x="32"
        y="47"
        textAnchor="middle"
        fill="currentColor"
        fontSize="6.5"
        letterSpacing=".55"
      >
        DET LICENSED
      </text>
    </svg>
  );
}
/** The DET seal redrawn for 44 px, where the full version's lettering is too small to read. */
export function SmallSeal() {
  return (
    <svg className="seal" aria-hidden="true" width="44" height="44" viewBox="0 0 44 44" fill="none">
      <circle cx="22" cy="22" r="21.5" stroke="currentColor" />
      <circle cx="22" cy="22" r="18.5" stroke="currentColor" strokeWidth=".75" />
      <g fill="currentColor" textAnchor="middle" fontWeight="700">
        <text x="22.5" y="23" fontSize="11" letterSpacing=".8">
          DET
        </text>
        <text x="22.5" y="31" fontSize="6" letterSpacing=".8">
          DUBAI
        </text>
      </g>
    </svg>
  );
}
/**
 * "THE NEST" in Manrope 200 at -4% tracking, as outlines so the word always spans its container
 * exactly. The viewBox ends at 62% of the cap height, which is what crops the letters.
 */
export function SignatureWordmark() {
  return (
    <svg className="footer-signature shell" viewBox="0 0 1200 134.7" aria-hidden="true">
      <linearGradient id="signature-fade" gradientUnits="userSpaceOnUse" x2="0" y2="134.7">
        <stop stopColor="var(--stone-700)" />
        <stop offset="1" stopColor="var(--bg-inverse)" />
      </linearGradient>
      <path
        fill="url(#signature-fade)"
        d="M77.1 214.5V16.6H0V4.4H166.4V16.6H89.3V214.5ZM178.1 214.5V4.4H190.3V103.3H317.6V4.4H329.8V214.5H317.6V115.6H190.3V214.5ZM359 214.5V4.4H487.5V16.6H371.3V103.3H470V115.6H371.3V202.3H487.5V214.5ZM557.5 214.5V4.4H569.8L697.6 192.7V4.4H709.9V214.5H697.6L569.8 26V214.5ZM739.1 214.5V4.4H867.5V16.6H751.4V103.3H850V115.6H751.4V202.3H867.5V214.5ZM960.6 218.9Q939.3 218.9 922.3 212Q905.3 205.1 894.2 192.4Q883 179.7 879.2 162.3L891.5 160Q897.2 181.6 915.7 194.1Q934.2 206.7 960.6 206.7Q979 206.7 992.8 200.8Q1006.5 195 1014.1 184.4Q1021.6 173.8 1021.6 159.7Q1021.6 149 1017.7 141.9Q1013.8 134.7 1007.7 130.3Q1001.7 125.8 995.1 123.2Q988.5 120.6 983.4 119.1L930.9 103.3Q919.5 100 911.2 95.2Q903 90.3 897.7 84.2Q892.5 78.1 889.9 70.8Q887.4 63.5 887.4 55.2Q887.4 39.1 896.1 26.6Q904.7 14.2 920.2 7.1Q935.7 0 956 0Q976.6 0 992.9 7.6Q1009.2 15.2 1019.7 29Q1030.1 42.8 1032.7 61.3L1020.5 63.6Q1018.4 48.3 1009.7 36.7Q1000.9 25.1 987.1 18.7Q973.2 12.3 956 12.3Q939.5 12.3 927 18Q914.5 23.6 907.5 33.3Q900.5 42.9 900.5 54.9Q900.5 67.4 907.3 74.9Q914.1 82.5 923.9 86.6Q933.6 90.8 942.5 93.4L986 106.5Q991.6 108.1 999.6 111.3Q1007.6 114.4 1015.4 120.3Q1023.3 126.1 1028.4 135.7Q1033.6 145.2 1033.6 159.7Q1033.6 173.2 1028.5 184.2Q1023.4 195.1 1013.8 202.9Q1004.1 210.6 990.7 214.8Q977.3 218.9 960.6 218.9ZM1110.7 214.5V16.6H1033.6V4.4H1200V16.6H1122.9V214.5Z"
      />
    </svg>
  );
}
export const buildings = ["All JVC studios", "Stonehenge II", "Vitality Residence"] as const;
export type BuildingFilter = (typeof buildings)[number];
export const currencies = ["AED", "USD", "EUR", "GBP"] as const;
export type Currency = (typeof currencies)[number];
export const symbols = { AED: "د.إ", USD: "$", EUR: "€", GBP: "£" };
const rates = { AED: 1, USD: 0.2723, EUR: 0.25, GBP: 0.21 };
export const price = (aed: number, currency: Currency) =>
  `${currency} ${Math.round(aed * rates[currency]).toLocaleString("en")}`;
/** Keeps the cents when converting, so the rows of a breakdown add up to its total. */
export const exactPrice = (aed: number, currency: Currency) =>
  currency === "AED"
    ? price(aed, currency)
    : `${currency} ${(aed * rates[currency]).toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const whatsapp = (message = "Hello The Nest, I’d like to ask about a stay in JVC.") =>
  `https://wa.me/971502696659?text=${encodeURIComponent(message)}`;
export const photo = (name: string) => `${import.meta.env.BASE_URL}nest/${name}.webp`;
export const imageAlts: Record<string, string> = {
  "dubai-dusk": "Balcony lounge overlooking the Dubai skyline at dusk",
  sunlit: "Cream studio bedroom with an oak nightstand and floor-to-ceiling balcony windows",
  terrace: "Tobacco leather lounge seating and a timber coffee table beside a balcony",
  sage: "Studio bedroom with a sage bed throw and a lounge chair by the window",
  pool: "Turquoise outdoor pool surrounded by contemporary residences and palms",
  ivory: "Ivory studio with a breakfast area beside tall balcony doors",
  linen: "Studio bedroom with crisp linen, framed artwork and taupe curtains",
  owner: "Contemporary studio lounge with soft upholstery and natural wood",
  welcome: "Coffee, folded linen and keys on a wooden welcome tray",
};
export const studios = [
  {
    id: "sunlit",
    name: "Sunlit Designer Studio",
    building: buildings[1],
    img: "sunlit",
    position: "62% 50%",
    alt: "Cream studio opening onto a furnished balcony with a hazy skyline view",
    features: ["Skyline view", "Balcony"],
    aed: 330,
  },
  {
    id: "terrace",
    name: "The Terrace Studio",
    building: buildings[2],
    img: "terrace",
    position: "10% 50%",
    alt: "Tobacco leather sofa and round timber table under a black dome pendant",
    features: ["Workspace", "Balcony"],
    aed: 350,
  },
  {
    id: "sage",
    name: "Sage & Sand Studio",
    building: buildings[1],
    img: "sage",
    position: "76% 50%",
    alt: "Reading chair and floor lamp beside full-height skyline windows",
    features: ["Skyline view", "Workspace", "Balcony"],
    aed: 320,
  },
  {
    id: "pool",
    name: "Pool View Studio",
    building: buildings[2],
    img: "pool",
    position: "50% 50%",
    alt: "Outdoor pool lined with parasols, palms and residences",
    features: ["Pool view", "Balcony"],
    aed: 340,
  },
  {
    id: "ivory",
    name: "Ivory Balcony Studio",
    building: buildings[1],
    img: "ivory",
    position: "72% 50%",
    alt: "Breakfast table for two beside tall balcony doors",
    features: ["Dining table", "Balcony"],
    aed: 330,
  },
  {
    id: "linen",
    name: "Soft Linen Studio",
    building: buildings[2],
    img: "linen",
    position: "92% 50%",
    alt: "Bed dressed in crisp white linen beneath framed artwork",
    features: ["Skyline view", "Balcony"],
    aed: 345,
  },
  {
    id: "oak",
    name: "Oak House Studio",
    building: buildings[1],
    img: "owner",
    position: "55% 50%",
    alt: "Curved bouclé sofa around an oak coffee table",
    features: ["Workspace", "Balcony"],
    aed: 325,
  },
  {
    id: "sundown",
    name: "Sundown Studio",
    building: buildings[2],
    img: "dubai-dusk",
    position: "100% 50%",
    alt: "Candlelit balcony lounge above the city at dusk",
    features: ["Skyline view", "Balcony"],
    aed: 350,
  },
];
/** `freeDates` comes from live availability. Until it is connected the cards show no dates. */
export type Studio = (typeof studios)[number] & { freeDates?: string[] };

export type Tonight = { free: number; from: number };
/** Live availability for the hero chip. The chip stays hidden while this is null. */
export const tonight = null as Tonight | null;
export type Rating = { average: string; platforms: string };
/** The client's real average and platforms. The rating row stays hidden while this is null. */
export const rating = null as Rating | null;

export const ledger: { figure: string; count?: number; label: string; line: string }[] = [
  { figure: "DET", label: "Licensed operator", line: "Every home registered with Dubai DET" },
  { figure: "0%", label: "Platform fees", line: "Book direct, pay the real price" },
  {
    figure: "/7",
    count: 24,
    label: "WhatsApp concierge",
    line: "A local team in Dubai, any hour",
  },
  {
    figure: "",
    count: 8,
    label: "Designer studios",
    line: "Across Stonehenge II & Vitality Residence",
  },
];

/** Anything factual on the page that the client still has to sign off. Listed in ?view=spec. */
export const toConfirm = [
  ["Coordinates", "25.06° N · 55.21° E, shown on the hero’s left edge"],
  ["DET permit", "Permit No. 4023647, and that every home is registered"],
  ["0% platform fees", "Applies to every direct booking"],
  ["24/7 concierge", "Cover is genuinely round the clock"],
  ["Nightly rates", "All eight studio rates are samples"],
  ["Guest reviews", "Both quotes, names, five-star ratings and the Mar 2026 stay date"],
  ["Average rating", "Hidden until a real figure and its platforms are supplied"],
  ["Tonight’s availability", "Hero chip and card dates are hidden until a live feed is connected"],
  ["Owner comparison", "The two bars are an illustration, not income data"],
  ["Guest limits", "Two guests per studio, up to two infants on top, and whether pets are allowed"],
  ["Estimate turnaround", "“Ready within one working day” on the owners card"],
  ["Newsletter", "Monthly frequency and the no-spam promise"],
  ["Photography", "All images are illustrative and need replacing"],
];
