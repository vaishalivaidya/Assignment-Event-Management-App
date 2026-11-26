"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";

export function LogoutButton() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function logout() {
    setIsPending(true);
    await apiRequest("POST", "/api/auth/logout");
    router.push("/");
    router.refresh();
  }

  return (
    <Button variant="secondary" size="sm" onClick={logout} isLoading={isPending}>
      Log out
    </Button>
  );
}
