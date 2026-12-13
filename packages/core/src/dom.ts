import type { TargetResolver } from "./types";

export const isBrowser = (): boolean =>
  typeof window !== "undefined" && typeof document !== "undefined";

let counter = 0;
export const uid = (prefix = "st"): string => `${prefix}-${++counter}`;

export function resolveTarget(target: TargetResolver | undefined): Element | null {
  if (!target || !isBrowser()) return null;
  if (typeof target === "string") return document.querySelector(target);
  if (typeof target === "function") return target() ?? null;
  return target;
}

export function waitForElement(target: TargetResolver, timeout: number): Promise<Element | null> {
  const found = resolveTarget(target);
  if (found || timeout <= 0 || typeof MutationObserver === "undefined") {
    return Promise.resolve(found);
  }
  return new Promise((resolve) => {
    const finish = (el: Element | null) => {
      observer.disconnect();
      clearTimeout(timer);
      resolve(el);
    };
    const observer = new MutationObserver(() => {
      const el = resolveTarget(target);
      if (el) finish(el);
    });
    const timer = setTimeout(() => finish(null), timeout);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
  });
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function isInViewport(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  return (
    rect.top >= 0 &&
    rect.left >= 0 &&
    rect.bottom <= window.innerHeight &&
    rect.right <= window.innerWidth
  );
}

export function scrollToTarget(
  el: Element,
  options: boolean | ScrollIntoViewOptions | undefined,
): Promise<void> {
  if (options === false || typeof el.scrollIntoView !== "function" || isInViewport(el)) {
    return Promise.resolve();
  }
  const custom = typeof options === "object" ? options : {};
  el.scrollIntoView({
    block: "center",
    inline: "nearest",
    behavior: prefersReducedMotion() ? "auto" : "smooth",
    ...custom,
  });
  return new Promise((resolve) => {
    let last = el.getBoundingClientRect().top;
    let stableFrames = 0;
    const started = performance.now();
    const tick = () => {
      const top = el.getBoundingClientRect().top;
      stableFrames = top === last ? stableFrames + 1 : 0;
      last = top;
      if (stableFrames >= 3 || performance.now() - started > 1000) {
        resolve();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE));
}

export function trapFocus(event: KeyboardEvent, container: HTMLElement): void {
  const items = getFocusable(container);
  if (items.length === 0) {
    event.preventDefault();
    container.focus();
    return;
  }
  const first = items[0] as HTMLElement;
  const last = items[items.length - 1] as HTMLElement;
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !container.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || !container.contains(active))) {
    event.preventDefault();
    first.focus();
  }
}

export function isEditable(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    (el as HTMLElement).isContentEditable
  );
}
