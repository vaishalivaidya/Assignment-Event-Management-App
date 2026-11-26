"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { apiRequest, type ApiError } from "@/lib/api-client";

type SignupResponse = { user: { role: "ORGANIZER" | "ATTENDEE" } };

const roles = [
  { value: "ATTENDEE", label: "Attendee", hint: "Discover events and register" },
  { value: "ORGANIZER", label: "Organizer", hint: "Create events and see who's coming" },
] as const;

export function SignupForm({ next }: { next: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<ApiError | null>(null);
  const [isPending, setIsPending] = useState(false);
  const fieldError = (name: string) => error?.fields?.[name]?.[0];

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsPending(true);
    setError(null);
    const result = await apiRequest<SignupResponse>("POST", "/api/auth/signup", {
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
      role: form.get("role"),
    });
    if (!result.ok) {
      setError(result.error);
      setIsPending(false);
      return;
    }
    router.push(next ?? (result.data.user.role === "ORGANIZER" ? "/organizer" : "/"));
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {error && <Alert tone="error">{error.message}</Alert>}
      <TextField id="name" label="Full name" autoComplete="name" required error={fieldError("name")} />
      <TextField id="email" label="Email" type="email" autoComplete="email" required error={fieldError("email")} />
      <TextField
        id="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        required
        hint="At least 8 characters."
        error={fieldError("password")}
      />
      <fieldset aria-describedby={fieldError("role") ? "role-error" : undefined}>
        <legend className="text-sm font-medium text-ink">I want to</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {roles.map((role) => (
            <label
              key={role.value}
              className="flex cursor-pointer gap-3 rounded-lg border border-line-strong bg-surface p-3 transition-colors hover:border-white/25 has-checked:border-brand has-checked:bg-brand/10 has-checked:ring-1 has-checked:ring-brand"
            >
              <input
                type="radio"
                name="role"
                value={role.value}
                defaultChecked={role.value === "ATTENDEE"}
                className="mt-0.5 accent-violet-500"
              />
              <span>
                <span className="block text-sm font-medium text-ink">{role.label}</span>
                <span className="block text-xs text-ink-subtle">{role.hint}</span>
              </span>
            </label>
          ))}
        </div>
        {fieldError("role") && (
          <p id="role-error" className="mt-1.5 text-xs font-medium text-rose-400">
            {fieldError("role")}
          </p>
        )}
      </fieldset>
      <Button type="submit" isLoading={isPending} className="w-full">
        Create account
      </Button>
      <p className="text-center text-sm text-ink-muted">
        Already have an account?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-medium text-brand-soft hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
