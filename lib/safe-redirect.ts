/**
 * Only allow redirects to paths on this site ("/events/1"), never to another
 * origin ("//evil.example" or "https://..."), so ?next= can't be abused.
 */
export function safeNextPath(next: unknown, fallback = "/"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
