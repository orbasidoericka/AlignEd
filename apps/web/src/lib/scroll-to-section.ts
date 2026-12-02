// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

// How long a flashed target stays lit, and how long we wait for a smooth
// scroll to settle when the browser cannot tell us (no `scrollend`, or the
// target was already in view so no scroll happens at all).
const FLASH_HOLD_MS = 2600;
const SCROLL_SETTLE_FALLBACK_MS = 1000;

const pending = new WeakMap<HTMLElement, () => void>();

/**
 * Lights a `data-flash` target: sets `data-flashing` (the CSS fades a wash in)
 * and clears it after the hold. A repeat call restarts the cycle.
 */
function flash(target: HTMLElement, smooth: boolean) {
  pending.get(target)?.();
  target.removeAttribute("data-flashing");

  let started = false;
  const timers: {
    hold?: ReturnType<typeof setTimeout>;
    fallback?: ReturnType<typeof setTimeout>;
  } = {};

  const cleanup = () => {
    window.removeEventListener("scrollend", start);
    clearTimeout(timers.fallback);
    clearTimeout(timers.hold);
    pending.delete(target);
  };

  function start() {
    if (started) return;
    started = true;
    window.removeEventListener("scrollend", start);
    clearTimeout(timers.fallback);
    // Force a reflow so a restart re-runs the fade-in from zero.
    void target.offsetWidth;
    target.setAttribute("data-flashing", "true");
    timers.hold = setTimeout(() => {
      target.removeAttribute("data-flashing");
      pending.delete(target);
    }, FLASH_HOLD_MS);
  }

  pending.set(target, () => {
    cleanup();
    target.removeAttribute("data-flashing");
  });

  if (!smooth) {
    start();
    return;
  }
  window.addEventListener("scrollend", start, { once: true });
  timers.fallback = setTimeout(start, SCROLL_SETTLE_FALLBACK_MS);
}

/**
 * Scrolls to an in-page section and returns whether it handled the click.
 *
 * A plain `#hash` link only scrolls when the hash actually changes, so a
 * second click on the same link (or any click once the URL already ends in
 * that hash) does nothing. Anchor links call this instead.
 *
 * A target that carries `data-flash` also glows once the scroll lands, so the
 * visitor can see which row they asked for. Other targets are untouched.
 */
export function scrollToSection(hash: string, smooth: boolean): boolean {
  const id = hash.replace(/^#/, "");
  const target = document.getElementById(id);
  if (!target) return false;

  target.scrollIntoView({
    behavior: smooth ? "smooth" : "auto",
    block: "start",
  });

  // Keep the URL shareable without adding a history entry per click, and move
  // focus so keyboard and screen reader users land in the section too.
  window.history.replaceState(null, "", `#${id}`);
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });

  if (target.hasAttribute("data-flash")) flash(target, smooth);
  return true;
}
