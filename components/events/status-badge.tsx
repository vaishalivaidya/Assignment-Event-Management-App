import { Badge, type BadgeTone } from "@/components/ui/badge";

const STATUS: Record<"DRAFT" | "PUBLISHED" | "CANCELED", { tone: BadgeTone; label: string }> = {
  DRAFT: { tone: "slate", label: "Draft" },
  PUBLISHED: { tone: "green", label: "Published" },
  CANCELED: { tone: "red", label: "Canceled" },
};

export function StatusBadge({ status }: { status: keyof typeof STATUS }) {
  const { tone, label } = STATUS[status];
  return <Badge tone={tone}>{label}</Badge>;
}
