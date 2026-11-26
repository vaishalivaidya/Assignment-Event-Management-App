import type { Prisma } from "@/lib/generated/prisma/client";

type Tx = Prisma.TransactionClient;

/**
 * Takes a row lock on one event for the rest of the transaction
 * (SELECT ... FOR UPDATE). Any other transaction that tries to lock the same
 * event waits until this one commits or rolls back. Registrations, cancels
 * and capacity edits all take this lock first, so for a single event they
 * run one at a time and always see each other's committed changes.
 *
 * With `organizerId`, only the owner's event matches. Returns false when no
 * row matched (missing, or not theirs).
 */
export async function lockEventRow(tx: Tx, eventId: string, organizerId?: string): Promise<boolean> {
  const rows = organizerId
    ? await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM events
        WHERE id = ${eventId}::uuid AND organizer_id = ${organizerId}::uuid
        FOR UPDATE`
    : await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE`;
  return rows.length > 0;
}
