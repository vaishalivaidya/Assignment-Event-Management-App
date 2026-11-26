import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/signup-form";
import { getCurrentActor } from "@/lib/auth/guards";
import { safeNextPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(next, "");
  if (await getCurrentActor()) redirect(nextPath || "/");

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-1 mb-6 text-sm text-ink-muted">It takes less than a minute.</p>
      <div className="rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-6">
        <SignupForm next={nextPath || null} />
      </div>
    </div>
  );
}
