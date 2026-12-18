import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

const system = window.matchMedia("(prefers-reduced-motion: reduce)");
function subscribe(onChange: () => void) {
  system.addEventListener("change", onChange);
  return () => system.removeEventListener("change", onChange);
}
export function useMotion(reduced: boolean) {
  const quiet = useSyncExternalStore(subscribe, () => system.matches);
  return !quiet && !reduced;
}

// Keep the last content only while the short exit animation is playing.
// The exiting layer is inert. Reopening it cancels the pending removal.
export function usePresence<T>(value: T, motion: boolean) {
  const [retained, keep] = useState(value);
  useLayoutEffect(() => {
    if (value || !motion) {
      keep(value);
      return;
    }
    const timeout = window.setTimeout(() => keep(value), 155);
    return () => clearTimeout(timeout);
  }, [value, motion]);
  return value || (motion && retained);
}

type Edge = { x: number; velocity: number };
function spring(edge: Edge, target: number, omega: number, seconds: number) {
  // Exact damped spring step. Position and velocity survive interrupted taps.
  const damping = 0.84 * omega;
  const frequency = Math.sqrt(omega * omega - damping * damping);
  const decay = Math.exp(-damping * seconds);
  const c = Math.cos(frequency * seconds),
    s = Math.sin(frequency * seconds) / frequency;
  const offset = edge.x - target;
  edge.x =
    target + decay * (offset * c + (edge.velocity + damping * offset) * s);
  edge.velocity =
    decay *
    (edge.velocity * c -
      (damping * edge.velocity + omega * omega * offset) * s);
}

export function useTabs(route: string, motion: boolean) {
  const header = useRef<HTMLElement>(null);
  const move = useRef<(animate: boolean) => void>(() => {});
  useLayoutEffect(() => {
    const root = header.current!;
    const line = root.querySelector<HTMLElement>(".indicator")!;
    const more = root.querySelector<HTMLElement>(".more span")!;
    const left = { x: 0, velocity: 0 },
      right = { x: 0, velocity: 0 };
    let from = 0,
      to = 0,
      previous = 0,
      frame = 0,
      visible = false;
    function paint() {
      // Animate just the transform, without changing the layout of the tabs.
      line.style.transform =
        "translate3d(" +
        left.x +
        "px,0,0) scaleX(" +
        Math.max(1, right.x - left.x) +
        ")";
    }
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      left.x = from;
      right.x = to;
      left.velocity = right.velocity = 0;
      paint();
    }
    function tick(now: number) {
      const elapsed = Math.max(0, (now - previous) / 1000);
      previous = now;
      const forward = to + from > left.x + right.x;
      spring(left, from, forward ? 24 : 27, elapsed);
      spring(right, to, forward ? 27 : 24, elapsed);
      if (
        Math.abs(left.x - from) + Math.abs(right.x - to) < 0.12 &&
        Math.abs(left.velocity) + Math.abs(right.velocity) < 3
      ) {
        stop();
        return;
      }
      paint();
      frame = requestAnimationFrame(tick);
    }
    function measure(animate: boolean) {
      const item = root.querySelector<HTMLElement>("nav [aria-current=page]");
      const anchor = item?.offsetWidth ? item : more;
      const bounds = anchor.getBoundingClientRect();
      const base = root.getBoundingClientRect();
      const menuBox = more.parentElement!.getBoundingClientRect();
      const menuRight = Math.max(
        10,
        Math.min(window.innerWidth - 250, window.innerWidth - menuBox.right),
      );
      document.documentElement.style.setProperty(
        "--menu-right",
        menuRight + "px",
      );
      const hadLine = visible;
      visible = bounds.width > 0;
      line.hidden = !visible;
      from = bounds.left - base.left;
      to = bounds.right - base.left;
      if (!visible || !hadLine || !animate || !motion) {
        stop();
        return;
      }
      if (!frame) {
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    move.current = measure;
    const snap = () => measure(false);
    snap();
    const observer = new ResizeObserver(snap);
    observer.observe(root);
    root
      .querySelectorAll("nav, nav a, .more, .logo")
      .forEach((el) => observer.observe(el));
    window.addEventListener("resize", snap);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", snap);
      cancelAnimationFrame(frame);
    };
  }, [motion]);
  useLayoutEffect(() => move.current(true), [route]);
  return header;
}
