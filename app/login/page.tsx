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
      <p className="mt-1 mb-6 text-sm text-slate-600">Welcome back. Log in to register for events or manage your own.</p>
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <LoginForm next={nextPath || null} />
      </div>
      {process.env.NODE_ENV !== "production" && (
        <details className="mt-6 rounded-lg border border-slate-200 bg-white p-4 text-sm">
          <summary className="cursor-pointer font-medium text-slate-700">Demo accounts (local seed data)</summary>
          <p className="mt-2 text-slate-600">
            Password for all: <code className="rounded bg-slate-100 px-1">Password123!</code>
          </p>
          <ul className="mt-2 space-y-1 text-slate-700">
            {DEMO_ACCOUNTS.map(([email, role]) => (
              <li key={email}>
                <code className="rounded bg-slate-100 px-1">{email}</code> · {role}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
