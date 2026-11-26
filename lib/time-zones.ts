// Time zone list for the event form. ICU (used by Node and browsers) still
// reports some zones by their old names, e.g. "Asia/Calcutta" instead of
// "Asia/Kolkata". We show the modern names so a stored "Asia/Kolkata" always
// matches an option in the dropdown.

const MODERN_NAMES: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Rangoon": "Asia/Yangon",
  "Europe/Kiev": "Europe/Kyiv",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "America/Godthab": "America/Nuuk",
  "Pacific/Enderbury": "Pacific/Kanton",
};

export function modernTimeZoneName(zone: string): string {
  return MODERN_NAMES[zone] ?? zone;
}

/** All IANA zones the runtime supports, with modern names, plus any zone passed in. */
export function listTimeZones(...include: string[]): string[] {
  const zones = new Set(Intl.supportedValuesOf("timeZone").map(modernTimeZoneName));
  zones.add("UTC");
  for (const zone of include) zones.add(zone);
  return [...zones].sort();
}
