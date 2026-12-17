// Run as the last step of the refresh workflow: fails the run (and so emails you) if any data source is stale.
//   node scripts/check-freshness.mjs [limitHours]
import { readFile } from 'node:fs/promises';
import { SOURCES, DEFAULT_LIMIT_HOURS, staleSources, ageHours, annotation, describeAge } from './status.mjs';

const limit = Number(process.argv[2] ?? process.env.FRESHNESS_HOURS ?? DEFAULT_LIMIT_HOURS);
const now = new Date();
let status;
try {
  status = JSON.parse(await readFile(new URL('../profile/data-status.json', import.meta.url), 'utf8'));
} catch (e) {
  console.log(annotation('error', `profile/data-status.json is missing or unreadable (${e.message})`));
  process.exit(1);
}

for (const name of SOURCES) {
  const e = status[name];
  console.log(`${name.padEnd(10)} ${e?.ok ? 'ok  ' : 'FAIL'} last success ${describeAge(ageHours(e?.lastSuccess, now))}${e?.error ? `  (${e.error})` : ''}`);
}
const stale = staleSources(status, now, limit);
for (const s of stale) {
  console.log(annotation('error', `Stale data: ${s.name} last updated ${describeAge(s.age)} (limit ${limit}h)${s.error ? `. Last error: ${s.error}` : ''}`));
}
process.exit(stale.length ? 1 : 0);
