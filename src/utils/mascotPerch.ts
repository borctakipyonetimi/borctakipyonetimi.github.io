/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useId, type RefObject } from "react";

export interface MascotPerchRect {
  top: number;
  right: number;
  left: number;
  bottom: number;
  width: number;
  height: number;
}

export interface MascotPerchDetail {
  id: string;
  rect: MascotPerchRect;
  anchorRect?: MascotPerchRect;
  moodNote?: string;
}

interface StackEntry {
  id: string;
  el: HTMLElement;
  moodNote?: string;
}

export const MASCOT_PERCH_EVENT = "butcem-mascot-perch";
export const MASCOT_CELEBRATE_EVENT = "butcem-mascot-celebrate";

export interface MascotCelebrateDetail {
  debtName: string;
  kind?: "debt" | "installment" | "partial";
  amount?: number;
}

export function emitMascotCelebrate(detail: MascotCelebrateDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<MascotCelebrateDetail>(MASCOT_CELEBRATE_EVENT, {
      detail
    })
  );
}

const perchStack: StackEntry[] = [];

function getRectSnapshot(el: HTMLElement): MascotPerchRect | null {
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  return {
    top: r.top,
    right: r.right,
    left: r.left,
    bottom: r.bottom,
    width: r.width,
    height: r.height
  };
}

function getAnchorRect(modalEl: HTMLElement): MascotPerchRect | undefined {
  const anchorEl =
    modalEl.querySelector<HTMLElement>('[data-mascot-anchor="true"]') ||
    modalEl.querySelector<HTMLElement>("h4, h3");
  if (!anchorEl) return undefined;
  const r = anchorEl.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return undefined;

  // Measure the tight visual edge of the text/children if the heading stretched full width
  const modalRect = modalEl.getBoundingClientRect();
  let tightRight = r.right;
  if (r.width > modalRect.width * 0.65 && typeof document.createRange === "function") {
    try {
      const range = document.createRange();
      range.selectNodeContents(anchorEl);
      const rangeRect = range.getBoundingClientRect();
      if (rangeRect.width > 0 && rangeRect.right < r.right) {
        tightRight = rangeRect.right;
      }
    } catch {}
  }

  return {
    top: r.top,
    right: tightRight,
    left: r.left,
    bottom: r.bottom,
    width: Math.max(0, tightRight - r.left),
    height: r.height
  };
}

export function emitCurrentMascotPerch(): void {
  if (typeof window === "undefined") return;
  for (let i = perchStack.length - 1; i >= 0; i--) {
    const entry = perchStack[i];
    if (!entry.el.isConnected) {
      perchStack.splice(i, 1);
      continue;
    }
    const rect = getRectSnapshot(entry.el);
    if (rect) {
      window.dispatchEvent(
        new CustomEvent<MascotPerchDetail | null>(MASCOT_PERCH_EVENT, {
          detail: {
            id: entry.id,
            rect,
            anchorRect: getAnchorRect(entry.el),
            moodNote: entry.moodNote
          }
        })
      );
      return;
    }
  }
  window.dispatchEvent(new CustomEvent<MascotPerchDetail | null>(MASCOT_PERCH_EVENT, { detail: null }));
}

export function getActiveMascotPerch(): MascotPerchDetail | null {
  if (typeof window === "undefined") return null;
  for (let i = perchStack.length - 1; i >= 0; i--) {
    const entry = perchStack[i];
    if (!entry.el.isConnected) continue;
    const rect = getRectSnapshot(entry.el);
    if (rect) {
      return {
        id: entry.id,
        rect,
        anchorRect: getAnchorRect(entry.el),
        moodNote: entry.moodNote
      };
    }
  }
  return null;
}

/**
 * Registers an open modal/sheet card so the floating companion mascot
 * automatically perches on its top-right rim while open and returns
 * smoothly to its resting spot when closed or saved.
 */
export function useMascotPerch(
  isOpen: boolean,
  targetRef: RefObject<HTMLElement | null>,
  moodNote?: string
): void {
  const uniqueId = useId();

  useEffect(() => {
    if (!isOpen) return;

    let rafId: number | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let settleTimers: number[] = [];

    const register = () => {
      const el = targetRef.current;
      if (!el) return;

      const existingIdx = perchStack.findIndex((item) => item.id === uniqueId);
      if (existingIdx !== -1) {
        perchStack.splice(existingIdx, 1);
      }
      perchStack.push({ id: uniqueId, el, moodNote });
      emitCurrentMascotPerch();

      if (typeof ResizeObserver !== "undefined" && !resizeObserver) {
        resizeObserver = new ResizeObserver(() => {
          emitCurrentMascotPerch();
        });
        resizeObserver.observe(el);
      }
    };

    rafId = window.requestAnimationFrame(() => {
      register();
      // Re-measure after modal entrance spring animation settles
      settleTimers.push(window.setTimeout(register, 90));
      settleTimers.push(window.setTimeout(register, 260));
      settleTimers.push(window.setTimeout(register, 440));
    });

    const handleViewportChange = () => emitCurrentMascotPerch();
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    window.visualViewport?.addEventListener("resize", handleViewportChange);
    window.visualViewport?.addEventListener("scroll", handleViewportChange);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      settleTimers.forEach((t) => window.clearTimeout(t));
      resizeObserver?.disconnect();
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
      window.visualViewport?.removeEventListener("resize", handleViewportChange);
      window.visualViewport?.removeEventListener("scroll", handleViewportChange);

      const idx = perchStack.findIndex((item) => item.id === uniqueId);
      if (idx !== -1) {
        perchStack.splice(idx, 1);
      }
      emitCurrentMascotPerch();
    };
  }, [isOpen, targetRef, uniqueId, moodNote]);
}
