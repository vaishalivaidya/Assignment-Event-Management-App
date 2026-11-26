"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";

/** Cancel with an inline confirmation step, then refresh the list from the server. */
export function CancelRegistrationButton({ registrationId, eventTitle }: { registrationId: string; eventTitle: string }) {
  const router = useRouter();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setIsPending(true);
    setError(null);
    const result = await apiRequest("DELETE", `/api/registrations/${registrationId}`);
    setIsPending(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    router.refresh();
  }

  if (!isConfirming) {
    return (
      <Button variant="danger" size="sm" onClick={() => setIsConfirming(true)}>
        Cancel registration
      </Button>
    );
  }

  return (
    <div className="space-y-2">
      {error && <Alert tone="error">{error}</Alert>}
      <p className="text-sm text-slate-700">Cancel your place at {eventTitle}?</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" size="sm" onClick={cancel} isLoading={isPending}>
          Yes, cancel
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setIsConfirming(false)} disabled={isPending}>
          Keep my place
        </Button>
      </div>
    </div>
  );
}
