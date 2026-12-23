import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  dayKey,
  emptyRange,
  fromKey,
  newDraft,
  oneAdult,
  sampleBooking,
  slugOf,
  type Booking,
  type DateRange,
  type Draft,
  type Guests,
} from "./booking";
import type { Currency, Studio } from "./nest";
import { navigate } from "./router";

/** Survives a reload. Session values go when the tab closes, local ones stay on the device. */
export function useSaved<T>(name: string, initial: T, where: "session" | "local" = "session") {
  const key = `nest:${name}`;
  const read = () => (where === "local" ? localStorage : sessionStorage);
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = read().getItem(key);
      return saved ? (JSON.parse(saved) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      read().setItem(key, JSON.stringify(value));
    } catch {
      // Private browsing can refuse storage. The journey still works without it.
    }
  }, [key, value]);
  return [value, setValue] as const;
}

export type Toast = { message: string; action?: { label: string; run: () => void } };
export type Consent = { analytics: boolean; marketing: boolean };

function useSiteState() {
  const [currency, setCurrency] = useSaved<Currency>("currency", "AED");
  const [saved, setSaved] = useSaved<string[]>("saved", [], "local");
  const [dates, setDates] = useSaved<{ start: string; end: string }>("dates", {
    start: "",
    end: "",
  });
  const [guests, setGuests] = useSaved<Guests>("guests", oneAdult);
  const [draft, setDraft] = useSaved<Draft | null>("draft", null);
  const [bookings, setBookings] = useSaved<Booking[]>("bookings", []);
  const [managing, setManaging] = useSaved<string>("managing", "");
  const [info, openInfo] = useState("");
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [toast, showToast] = useState<Toast | null>(null);
  const [consent, setConsent] = useSaved<Consent | null>("consent", null, "local");
  const [cookiesOpen, setCookiesOpen] = useState(false);
  const [account, setAccount] = useSaved("account", "");
  const [signInOpen, setSignInOpen] = useState(false);
  const start = dates.start ? fromKey(dates.start) : null;
  // Dates saved yesterday may be in the past today.
  const range: DateRange =
    start && dayKey(start) >= dayKey(new Date())
      ? { start, end: dates.end ? fromKey(dates.end) : null }
      : emptyRange;
  return {
    currency,
    setCurrency,
    saved,
    toggleSaved: (id: string) => {
      const before = saved;
      const removing = saved.includes(id);
      setSaved(removing ? saved.filter((one) => one !== id) : [...saved, id]);
      showToast(
        removing
          ? {
              message: "Removed from saved",
              action: { label: "Undo", run: () => setSaved(before) },
            }
          : {
              message: "Saved",
              action: { label: "View saved studios", run: () => navigate("/saved") },
            },
      );
    },
    /** Starts checkout for a studio, with a fresh hold on the chosen dates. */
    reserve: (studio: Studio) => {
      const slug = slugOf(studio);
      const fresh = newDraft(slug);
      // Coming back to the same studio keeps what was already filled in.
      setDraft(draft?.slug === slug ? { ...draft, holdUntil: fresh.holdUntil } : fresh);
      navigate(`/book/${slug}`);
    },
    toast,
    showToast,
    consent,
    setConsent,
    cookiesOpen,
    setCookiesOpen,
    account,
    setAccount,
    signInOpen,
    setSignInOpen,
    range,
    setRange: ({ start, end }: DateRange) =>
      setDates({ start: start ? dayKey(start) : "", end: end ? dayKey(end) : "" }),
    guests,
    setGuests,
    draft,
    setDraft,
    updateDraft: (patch: Partial<Draft>) =>
      setDraft((current) => current && { ...current, ...patch }),
    findBooking: (ref: string) =>
      bookings.find((booking) => booking.ref === ref) ??
      (ref === "TN-48213" ? sampleBooking() : undefined),
    saveBooking: (booking: Booking) =>
      setBookings((list) => [...list.filter(({ ref }) => ref !== booking.ref), booking]),
    managing,
    setManaging,
    info,
    openInfo,
    ownerOpen,
    setOwnerOpen,
  };
}

const SiteContext = createContext<ReturnType<typeof useSiteState> | null>(null);
export function SiteProvider({ children }: { children: ReactNode }) {
  return <SiteContext value={useSiteState()}>{children}</SiteContext>;
}
export function useSite() {
  const site = useContext(SiteContext);
  if (!site) throw new Error("useSite needs a SiteProvider above it");
  return site;
}
