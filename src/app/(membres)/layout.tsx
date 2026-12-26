import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { DirectionLogoutForm } from "@/components/member/direction-logout-form";
import { LogoutForm } from "@/components/member/logout-form";
import { NavLinks } from "@/components/member/nav-links";
import { initialsOf } from "@/lib/names";
import { countToReview } from "@/lib/reports/store";
import { getCurrentUser, type CurrentUser } from "@/lib/session";

export default async function MembersLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  // Chaque page contrôle elle-même l'accès ; ici on n'affiche que l'en-tête.
  if (!user?.hasRole) return children;

  return (
    <>
      <header className="hors-impression">
        {user.isDemo && <DemoBar user={user} />}
        <div className="mx-auto flex max-w-6xl items-center gap-5 px-4 py-4 sm:gap-10 sm:px-8">
          <Link
            href={user.isDirection ? "/rapports" : "/deposer"}
            aria-label="Registre, accueil"
            className="max-sm:[&_.titre]:sr-only"
          >
            <Brand />
          </Link>
          <NavLinks
            toReview={user.isReviewer ? await countToReview(user) : 0}
            isReviewer={user.isReviewer}
            isDirection={user.isDirection}
          />
          <div className="ml-auto flex items-center gap-4">
            {!user.isDirection && <Avatar user={user} />}
            {user.isDirection ? (
              <DirectionLogoutForm />
            ) : (
              <LogoutForm />
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl pt-2 pb-16 sm:px-8 print:p-0">{children}</main>
    </>
  );
}

function Avatar({ user }: { user: CurrentUser }) {
  return (
    <span className="flex items-center gap-2.5 max-sm:hidden">
      {user.avatarUrl ? (
        <Image
          src={user.avatarUrl}
          alt=""
          width={36}
          height={36}
          unoptimized
          className="h-9 w-9 rounded-full"
        />
      ) : (
        <span
          aria-hidden
          className="grid h-9 w-9 place-items-center rounded-full bg-nuit-clair text-base font-bold"
        >
          {initialsOf(user.displayName)}
        </span>
      )}
      <span className="max-w-48 truncate">{user.displayName}</span>
    </span>
  );
}

function DemoBar({ user }: { user: CurrentUser }) {
  const other = user.isReviewer
    ? { role: "agent", label: "Voir côté agent" }
    : { role: "chef", label: "Voir côté responsable" };
  return (
    <form
      action="/api/auth/demo"
      method="post"
      className="bg-nuit-clair py-2.5"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 sm:px-8">
        <p>
          Démonstration côté {user.isReviewer ? "responsable" : "agent"}, rapports fictifs.
        </p>
        <button name="role" value={other.role} className="lien">
          {other.label}
        </button>
      </div>
    </form>
  );
}
