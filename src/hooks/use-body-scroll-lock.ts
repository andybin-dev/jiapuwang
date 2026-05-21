"use client";

import { useEffect } from "react";

/**
 * Locks body scroll when the component is mounted, restores on unmount.
 * Prevents background page scrolling behind modals/dialogs.
 */
export function useBodyScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;

    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = original;
    };
  }, [active]);
}
