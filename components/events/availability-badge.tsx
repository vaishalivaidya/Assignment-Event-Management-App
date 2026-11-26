import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { Availability } from "@/lib/services/event-dto";
import { pluralize } from "@/lib/format";

const LABELS: Record<Availability, { tone: BadgeTone; label: string }> = {
  OPEN: { tone: "green", label: "Open" },
  FULL: { tone: "amber", label: "Full" },
  STARTED: { tone: "slate", label: "Started" },
  CANCELED: { tone: "red", label: "Canceled" },
  DRAFT: { tone: "slate", label: "Draft" },
};

/** "Open · 12 places left", "Full", "Canceled"... Few places left is highlighted. */
export function AvailabilityBadge({ availability, placesLeft }: { availability: Availability; placesLeft: number }) {
  const { tone, label } = LABELS[availability];
  if (availability !== "OPEN") return <Badge tone={tone}>{label}</Badge>;
  const isLow = placesLeft <= 3;
  return <Badge tone={isLow ? "amber" : tone}>{`${pluralize(placesLeft, "place")} left`}</Badge>;
}
