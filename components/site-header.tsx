import Link from "next/link";
import { Suspense } from "react";
import { getCurrentActor } from "@/lib/auth/guards";
import { LinkButton } from "@/components/ui/button";
import { LogoutButton } from "@/components/auth/logout-button";
import { Skeleton } from "@/components/ui/states";

const navLink = "rounded-md px-2 py-1 text-sm font-medium text-ink-soft hover:bg-surface-3 hover:text-ink";

/**
 * The static part (logo, Events) renders immediately; the part that depends on
 * the session cookie streams in inside <Suspense> so it never blocks the page.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <span
            aria-hidden="true"
            className="grid size-7 place-items-center rounded-lg bg-linear-to-br from-brand-2 to-brand text-sm font-bold text-white shadow-md shadow-brand/30"
          >
            G
          </span>
          <span className="bg-linear-to-r from-white to-brand-soft bg-clip-text text-transparent">Gather</span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-1 sm:gap-2">
          <Link href="/" className={navLink}>
            Events
          </Link>
          <Suspense fallback={<Skeleton className="h-8 w-40" />}>
            <AccountLinks />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

/** Links depend on the role, but this is only convenience: the API enforces every rule. */
async function AccountLinks() {
  const actor = await getCurrentActor();
  if (!actor) {
    return (
      <>
        <Link href="/login" className={navLink}>
          Log in
        </Link>
        <LinkButton href="/signup" size="sm">
          Sign up
        </LinkButton>
      </>
    );
  }
  return (
    <>
      {actor.role === "ATTENDEE" ? (
        <Link href="/me/registrations" className={navLink}>
          My registrations
        </Link>
      ) : (
        <Link href="/organizer" className={navLink}>
          Dashboard
        </Link>
      )}
      <span className="hidden px-2 text-sm text-ink-subtle md:inline">
        {actor.name} · {actor.role === "ORGANIZER" ? "Organizer" : "Attendee"}
      </span>
      <LogoutButton />
    </>
  );
}
