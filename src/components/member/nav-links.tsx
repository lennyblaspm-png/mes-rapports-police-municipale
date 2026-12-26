"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({
  toReview,
  isReviewer,
  isDirection,
}: {
  toReview: number;
  isReviewer: boolean;
  isDirection: boolean;
}) {
  const pathname = usePathname();

  const links = isDirection
    ? [{ href: "/rapports", label: "Rapports", badge: 0 }]
    : [
        { href: "/deposer", label: "Déposer", badge: 0 },
        { href: "/rapports", label: "Rapports", badge: isReviewer ? toReview : 0 },
        ...(isReviewer
          ? [
              { href: "/statistiques", label: "Statistiques", badge: 0 },
              { href: "/webhooks", label: "Webhooks", badge: 0 },
            ]
          : []),
      ];

  return (
    <nav className="flex gap-5 sm:gap-7" aria-label="Navigation principale">
      {links.map((link) => {
        const active = pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2 border-b-4 py-2 font-bold ${
              active ? "border-white" : "border-transparent text-brume hover:text-white"
            }`}
          >
            {link.label}
            {link.badge > 0 && (
              <span className="grid h-6 min-w-6 place-items-center rounded-full bg-jaune px-1.5 text-base leading-none font-bold text-encre tabular-nums">
                {link.badge}
                <span className="sr-only"> à relire</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
