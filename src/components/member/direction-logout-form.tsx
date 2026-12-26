"use client";

export function DirectionLogoutForm({
  label = "Quitter",
  className = "lien",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <form action="/api/auth/direction/logout" method="post">
      <button type="submit" className={className}>
        {label}
      </button>
    </form>
  );
}
