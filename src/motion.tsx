import { useEffect, useRef, useState, type ReactNode } from "react";
import { figmaView } from "./figma/view";

const reducedQuery = "(prefers-reduced-motion: reduce)";
export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia(reducedQuery).matches);
  useEffect(() => {
    const query = window.matchMedia(reducedQuery);
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced || figmaView;
}

export function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(figmaView);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { threshold: 0.2 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, seen] as const;
}

/** Headline whose lines slide up inside a mask, 80 ms apart, the first time it is seen. */
export function Lines({ lines }: { lines: ReactNode[] }) {
  const [ref, seen] = useInView<HTMLSpanElement>();
  return (
    <span ref={ref} className={`lines ${seen ? "is-seen" : ""}`}>
      {lines.map((line, index) => (
        <span className="line" key={index}>
          <span style={{ transitionDelay: `${index * 80}ms` }}>
            {line}
            {index < lines.length - 1 && " "}
          </span>
        </span>
      ))}
    </span>
  );
}

export function CountUp({ to }: { to: number }) {
  const [ref, seen] = useInView<HTMLSpanElement>();
  const reduced = useReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!seen || reduced) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const progress = Math.min(1, Math.max(0, now - start) / 1100);
      setValue(Math.round(to * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [seen, reduced, to]);
  return (
    <span ref={ref}>
      <span aria-hidden="true">{reduced ? to : value}</span>
      <span className="sr-only">{to}</span>
    </span>
  );
}
