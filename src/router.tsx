import { useEffect, useState, type ComponentProps } from "react";

// BASE_URL can be a full address when published, so only its path is used.
const base = new URL(import.meta.env.BASE_URL, window.location.origin).pathname.replace(/\/$/, "");
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
window.addEventListener("popstate", emit);

/**
 * Keeps `?direction=rtl` and `?figma` while moving between pages, so a whole journey can be checked
 * in RTL, or copied into Figma.
 */
function address(to: string) {
  const url = new URL(base + to, window.location.origin);
  const now = new URLSearchParams(window.location.search);
  for (const name of ["direction", "figma"]) if (now.has(name)) url.searchParams.set(name, now.get(name)!);
  return url.pathname + url.search + url.hash;
}
export function navigate(to: string, { replace = false } = {}) {
  window.history[replace ? "replaceState" : "pushState"](null, "", address(to));
  emit();
  if (!to.includes("#")) window.scrollTo({ top: 0, behavior: "instant" });
  else setTimeout(scrollToHash);
}
/** Goes to the part of the page named after the # and moves focus there. */
export function scrollToHash() {
  const target = document.getElementById(window.location.hash.slice(1));
  if (!target) return;
  target.scrollIntoView();
  target.focus({ preventScroll: true });
}
export function useHash() {
  const read = () => window.location.hash.slice(1);
  const [hash, setHash] = useState(read);
  useEffect(() => {
    const update = () => setHash(read());
    listeners.add(update);
    window.addEventListener("hashchange", update);
    return () => {
      listeners.delete(update);
      window.removeEventListener("hashchange", update);
    };
  }, []);
  return hash;
}
/** Plain state rather than an external store, so a page change and the data it needs land together. */
export function usePath() {
  const read = () => window.location.pathname + window.location.search;
  const [location, setLocation] = useState(read);
  useEffect(() => {
    const update = () => setLocation(read());
    listeners.add(update);
    return () => void listeners.delete(update);
  }, []);
  return (location.split("?")[0].slice(base.length) || "/").replace(/(.)\/$/, "$1");
}
/**
 * One value in the address, such as `?new=1`. Pages use it for panels that can be opened from
 * elsewhere, so a link to one works even when its page is already showing.
 */
export function useQuery(name: string) {
  const read = () => new URLSearchParams(window.location.search).get(name) ?? "";
  const [value, setValue] = useState(read);
  useEffect(() => {
    const update = () => setValue(read());
    listeners.add(update);
    return () => void listeners.delete(update);
  }, [name]);
  const set = (next: string) => {
    const url = new URL(window.location.href);
    if (next) url.searchParams.set(name, next);
    else url.searchParams.delete(name);
    window.history.replaceState(null, "", url);
    emit();
  };
  return [value, set] as const;
}
/** `?state=declined` and friends put a page into a state that is hard to reach by hand. */
export const previewState = () => new URLSearchParams(window.location.search).get("state");

export function Link({ to, onClick, ...props }: ComponentProps<"a"> & { to: string }) {
  return (
    <a
      {...props}
      href={address(to)}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey) return;
        if (event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigate(to);
      }}
    />
  );
}
