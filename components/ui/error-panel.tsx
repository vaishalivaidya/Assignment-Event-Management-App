"use client";

import { useEffect } from "react";
import { Button } from "./button";

/** Body of every error.tsx boundary: plain message, retry, no internal details. */
export function ErrorPanel({ error, retry, title }: { error: unknown; retry: () => void; title: string }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="rounded-xl border border-rose-500/30 bg-surface px-6 py-12 text-center">
      <p className="text-base font-semibold text-ink">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
        Something went wrong on our side. Please try again in a moment.
      </p>
      <Button className="mt-5" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}
