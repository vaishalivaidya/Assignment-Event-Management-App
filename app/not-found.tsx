import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";

export default function NotFound() {
  return (
    <EmptyState title="Page not found" action={<LinkButton href="/">Browse events</LinkButton>}>
      This page doesn&apos;t exist, or you don&apos;t have access to it.
    </EmptyState>
  );
}
