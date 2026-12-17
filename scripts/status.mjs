// Tracks when each data source (LeetCode, GitHub languages, contribution calendar) last updated successfully, so a
// silent fallback to cached data can never go unnoticed. The status file is committed with every refresh.

export const SOURCES = ['leetcode', 'languages', 'calendar'];
export const DEFAULT_LIMIT_HOURS = 36; // two runs a day, plus GitHub's habit of delaying scheduled jobs by hours

export const entryOk = (now, at = now) => ({ ok: true, lastSuccess: at.toISOString(), lastAttempt: now.toISOString() });

/** A failed attempt keeps the last known success so the age keeps growing. */
export const entryFail = (prev, now, error) => ({
  ok: false,
  lastSuccess: prev?.lastSuccess ?? null,
  lastAttempt: now.toISOString(),
  error: String(error?.message ?? error).slice(0, 200),
});

export const ageHours = (iso, now) => (iso ? Math.max(0, (now.getTime() - new Date(iso).getTime()) / 3_600_000) : Infinity);

/** Sources whose last success is older than `limitHours` (or that never succeeded). */
export function staleSources(status, now = new Date(), limitHours = DEFAULT_LIMIT_HOURS) {
  return SOURCES
    .map(name => ({ name, entry: status?.[name] }))
    .map(({ name, entry }) => ({ name, ok: entry?.ok ?? false, error: entry?.error, age: ageHours(entry?.lastSuccess, now) }))
    .filter(s => s.age > limitHours);
}

/** GitHub Actions annotation (shows on the run summary and in the failure email); plain text elsewhere. */
export const annotation = (level, message) => (process.env.GITHUB_ACTIONS ? `::${level}::${message}` : `[${level}] ${message}`);

export const describeAge = hours => (hours === Infinity ? 'never' : hours < 1 ? 'under an hour ago' : `${hours.toFixed(1)} hours ago`);
