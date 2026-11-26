"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button, LinkButton } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { apiRequest, type ApiError } from "@/lib/api-client";
import { formatTimeZone } from "@/lib/format";
import { modernTimeZoneName } from "@/lib/time-zones";

export type EventFormValues = {
  title: string;
  description: string;
  venue: string;
  startsLocal: string; // "YYYY-MM-DDTHH:mm" in `timezone`
  endsLocal: string;
  timezone: string;
  capacity: string;
};

type Props =
  | { mode: "create"; timeZones: string[]; initial?: undefined; eventId?: undefined; activeRegistrations?: undefined }
  | { mode: "edit"; timeZones: string[]; initial: EventFormValues; eventId: string; activeRegistrations: number };

const FALLBACK_ZONE = "UTC";
const noSubscribe = () => () => {};
const readBrowserZone = () => modernTimeZoneName(Intl.DateTimeFormat().resolvedOptions().timeZone);

const EMPTY: EventFormValues = {
  title: "",
  description: "",
  venue: "",
  startsLocal: "",
  endsLocal: "",
  timezone: "", // "" = not chosen yet: use the browser's zone
  capacity: "50",
};

/**
 * Create and edit form. Validation runs on the server (same Zod schema);
 * its per-field messages are shown next to each field.
 */
export function EventForm({ mode, timeZones, initial, eventId, activeRegistrations }: Props) {
  const router = useRouter();
  const [values, setValues] = useState<EventFormValues>(initial ?? EMPTY);
  const [error, setError] = useState<ApiError | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  // Until the organizer picks one, new events use their own time zone. It is
  // only known in the browser; the server render uses the fallback.
  const browserZone = useSyncExternalStore(noSubscribe, readBrowserZone, () => FALLBACK_ZONE);
  const timezone = values.timezone || (timeZones.includes(browserZone) ? browserZone : FALLBACK_ZONE);

  const set = (field: keyof EventFormValues) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));
  const fieldError = (field: string) => error?.fields?.[field]?.[0];

  async function submit(status?: "DRAFT" | "PUBLISHED") {
    setPendingAction(status ?? "SAVE");
    setError(null);
    setSuccess(null);
    const body = { ...values, timezone, ...(status && { status }) };
    const result =
      mode === "create"
        ? await apiRequest<{ event: { id: string } }>("POST", "/api/events", body)
        : await apiRequest<{ event: { id: string } }>("PATCH", `/api/events/${eventId}`, body);
    setPendingAction(null);

    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (mode === "create") {
      // Images need an event id, so continue on the edit page where they can be added.
      router.push(`/organizer/events/${result.data.event.id}/edit?created=1`);
      router.refresh();
      return;
    }
    setSuccess("Changes saved.");
    router.refresh();
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(mode === "create" ? "DRAFT" : undefined);
  }

  const isBusy = pendingAction !== null;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div aria-live="polite" className="space-y-2">
        {error && (
          <Alert tone="error" title={error.fields ? "Please fix the highlighted fields." : undefined}>
            {error.fields && !error.fields._form ? null : error.message}
          </Alert>
        )}
        {success && <Alert tone="success">{success}</Alert>}
      </div>

      <TextField id="title" label="Title" value={values.title} onChange={set("title")} maxLength={120} required error={fieldError("title")} />
      <TextAreaField
        id="description"
        label="Description"
        rows={5}
        value={values.description}
        onChange={set("description")}
        maxLength={5000}
        required
        error={fieldError("description")}
      />
      <TextField
        id="venue"
        label="Venue or location"
        value={values.venue}
        onChange={set("venue")}
        placeholder="Address, or 'Online'"
        required
        error={fieldError("venue")}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          id="startsLocal"
          label="Starts"
          type="datetime-local"
          value={values.startsLocal}
          onChange={set("startsLocal")}
          required
          error={fieldError("startsLocal")}
        />
        <TextField
          id="endsLocal"
          label="Ends (optional)"
          type="datetime-local"
          value={values.endsLocal}
          onChange={set("endsLocal")}
          error={fieldError("endsLocal")}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          id="timezone"
          label="Time zone"
          value={timezone}
          onChange={set("timezone")}
          hint="Start and end are in this time zone."
          error={fieldError("timezone")}
        >
          {timeZones.map((zone) => (
            <option key={zone} value={zone}>
              {formatTimeZone(zone)}
            </option>
          ))}
        </SelectField>
        <TextField
          id="capacity"
          label="Capacity"
          type="number"
          inputMode="numeric"
          min={Math.max(1, activeRegistrations ?? 1)}
          step={1}
          value={values.capacity}
          onChange={set("capacity")}
          required
          hint={
            activeRegistrations
              ? `At least ${activeRegistrations}: that many people are registered.`
              : "Maximum number of attendees."
          }
          error={fieldError("capacity")}
        />
      </div>

      <div className="flex flex-wrap gap-2 border-t border-line pt-5">
        {mode === "create" ? (
          <>
            <Button type="button" onClick={() => submit("PUBLISHED")} isLoading={pendingAction === "PUBLISHED"} disabled={isBusy}>
              Create and publish
            </Button>
            <Button type="submit" variant="secondary" isLoading={pendingAction === "DRAFT"} disabled={isBusy}>
              Save as draft
            </Button>
          </>
        ) : (
          <Button type="submit" isLoading={pendingAction === "SAVE"} disabled={isBusy}>
            Save changes
          </Button>
        )}
        <LinkButton href="/organizer" variant="ghost">
          Back to dashboard
        </LinkButton>
      </div>
    </form>
  );
}
