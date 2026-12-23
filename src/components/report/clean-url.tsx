"use client";

import { useEffect } from "react";

/** Retire « ?depose=1 » pour que le lien copié vers Discord soit propre. */
export function CleanUrl() {
  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  return null;
}
