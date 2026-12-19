/** Refresh untouched copy from an older seed while preserving CMS edits. */
export function mergeContentDefaults<T extends object>(
  current: T,
  stored: Partial<T> | null | undefined,
  previous: Partial<Record<keyof T, unknown>>,
): T {
  const merged = { ...current, ...stored };
  for (const key of Object.keys(previous) as (keyof T)[]) {
    if (merged[key] === previous[key]) merged[key] = current[key];
  }
  return merged;
}

// The founder is no longer named on the public site. CMS copy saved before
// that change still carries these sentences; rewrite them where they appear.
const FOUNDER_MENTIONS: [string, string][] = [
  ["The studio was founded by developer Victor Abah and builds on", "The studio builds on"],
  ["The studio was founded by developer Victor Abah, who brings 6+ years", "The team brings 6+ years"],
];

export function withoutFounder(text: string): string {
  return FOUNDER_MENTIONS.reduce(
    (out, [from, to]) => out.split(from).join(to),
    text,
  );
}
