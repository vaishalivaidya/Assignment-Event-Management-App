import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentActor } from "@/lib/auth/guards";
import { safeNextPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Log in" };

const DEMO_ACCOUNTS = [
  ["organizer1@demo.test", "Organizer"],
  ["organizer2@demo.test", "Organizer"],
  ["attendee1@demo.test", "Attendee"],
  ["attendee2@demo.test", "Attendee"],
  ["attendee3@demo.test", "Attendee"],
] as const;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(next, "");
  if (await getCurrentActor()) redirect(nextPath || "/");

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-semibold tracking-tight">Log in</h1>
      <p className="mt-1 mb-6 text-sm text-ink-muted">Welcome back. Log in to register for events or manage your own.</p>
      <div className="rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-6">
        <LoginForm next={nextPath || null} />
      </div>
      {process.env.NODE_ENV !== "production" && (
        <details className="mt-6 rounded-lg border border-line bg-surface p-4 text-sm">
          <summary className="cursor-pointer font-medium text-ink-soft">Demo accounts (local seed data)</summary>
          <p className="mt-2 text-ink-muted">
            Password for all: <code className="rounded bg-surface-3 px-1">Password123!</code>
          </p>
          <ul className="mt-2 space-y-1 text-ink-soft">
            {DEMO_ACCOUNTS.map(([email, role]) => (
              <li key={email}>
                <code className="rounded bg-surface-3 px-1">{email}</code> · {role}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
