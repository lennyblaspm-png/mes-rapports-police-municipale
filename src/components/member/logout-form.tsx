"use client";

import { clearAllDrafts } from "@/lib/draft";

export function LogoutForm({ label = "Quitter", className = "lien" }: { label?: string; className?: string }) {
  return (
    <form action="/api/auth/logout" method="post" onSubmit={clearAllDrafts}>
      <button type="submit" className={className}>
        {label}
      </button>
    </form>
  );
}
