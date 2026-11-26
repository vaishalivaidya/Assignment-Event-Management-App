"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { apiRequest, type ApiError } from "@/lib/api-client";

type LoginResponse = { user: { role: "ORGANIZER" | "ATTENDEE" } };

export function LoginForm({ next }: { next: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<ApiError | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsPending(true);
    setError(null);
    const result = await apiRequest<LoginResponse>("POST", "/api/auth/login", {
      email: form.get("email"),
      password: form.get("password"),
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
      <TextField id="email" label="Email" type="email" autoComplete="email" required error={error?.fields?.email?.[0]} />
      <TextField
        id="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        error={error?.fields?.password?.[0]}
      />
      <Button type="submit" isLoading={isPending} className="w-full">
        Log in
      </Button>
      <p className="text-center text-sm text-slate-600">
        New here?{" "}
        <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="font-medium text-indigo-700 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
