// Display formatting. Event times are always shown in the event's own time
// zone, with the zone named, so "6:00 PM" is never ambiguous.

const LOCALE = "en-GB";

export function formatEventDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(new Date(iso));
}

function formatTime(iso: string, timeZone: string, withZone: boolean): string {
  return new Intl.DateTimeFormat(LOCALE, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
    ...(withZone && { timeZoneName: "short" }),
  }).format(new Date(iso));
}

/** "Sat 6 Dec 2026, 6:00 pm – 9:00 pm GMT+5:30" (end optional). */
export function formatEventSchedule(startsAt: string, endsAt: string | null, timeZone: string): string {
  const date = formatEventDate(startsAt, timeZone);
  if (!endsAt) return `${date}, ${formatTime(startsAt, timeZone, true)}`;
  const isSameDay = formatEventDate(endsAt, timeZone) === date;
  const end = isSameDay
    ? formatTime(endsAt, timeZone, true)
    : `${formatEventDate(endsAt, timeZone)}, ${formatTime(endsAt, timeZone, true)}`;
  return `${date}, ${formatTime(startsAt, timeZone, false)} – ${end}`;
}

/** A moment such as a registration time, shown in a given zone. */
export function formatDateTime(iso: string, timeZone: string): string {
  return `${formatEventDate(iso, timeZone)}, ${formatTime(iso, timeZone, true)}`;
}

/** Month and day of an event in its own zone, for the date tile on cards: { month: "Dec", day: "3" }. */
export function formatDateTile(iso: string, timeZone: string): { month: string; day: string } {
  const parts = new Intl.DateTimeFormat(LOCALE, { month: "short", day: "numeric", timeZone }).formatToParts(new Date(iso));
  return {
    month: parts.find((part) => part.type === "month")?.value ?? "",
    day: parts.find((part) => part.type === "day")?.value ?? "",
  };
}

/** "Asia/Kolkata" → "Asia / Kolkata" for readable labels. */
export function formatTimeZone(timeZone: string): string {
  return timeZone.replaceAll("_", " ").replaceAll("/", " / ");
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
}
