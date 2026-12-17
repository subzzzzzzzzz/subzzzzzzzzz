import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { entryOk, entryFail, ageHours, staleSources, annotation, describeAge, SOURCES } from './status.mjs';

const T = new Date('2026-12-17T12:00:00Z');
const hoursAgo = h => new Date(T.getTime() - h * 3_600_000);

test('entryOk records the success time (which may differ from the attempt time)', () => {
  const e = entryOk(T, hoursAgo(5));
  assert.equal(e.ok, true);
  assert.equal(e.lastAttempt, T.toISOString());
  assert.equal(e.lastSuccess, hoursAgo(5).toISOString());
});

test('entryFail keeps the previous success so the age keeps growing, and truncates long errors', () => {
  const prev = entryOk(hoursAgo(30));
  const e = entryFail(prev, T, new Error('x'.repeat(500)));
  assert.equal(e.ok, false);
  assert.equal(e.lastSuccess, prev.lastSuccess);
  assert.equal(e.error.length, 200);
  assert.equal(entryFail(undefined, T, 'boom').lastSuccess, null);
});

test('ageHours handles missing timestamps and clock skew', () => {
  assert.equal(ageHours(null, T), Infinity);
  assert.equal(ageHours(hoursAgo(3).toISOString(), T), 3);
  assert.equal(ageHours(new Date(T.getTime() + 60_000).toISOString(), T), 0);
});

test('staleSources flags old, failed-for-too-long and never-succeeded sources only', () => {
  const status = {
    leetcode: entryOk(T),                                             // fresh
    languages: entryFail(entryOk(hoursAgo(40)), T, 'rate limited'),   // failing, last success 40h ago
    // calendar missing entirely
  };
  const stale = staleSources(status, T, 36);
  assert.deepEqual(stale.map(s => s.name).sort(), ['calendar', 'languages']);
  assert.equal(stale.find(s => s.name === 'languages').error, 'rate limited');
  // a single failed attempt right after a recent success is NOT stale (twice-a-day schedule tolerates it)
  assert.deepEqual(staleSources({ leetcode: entryFail(entryOk(hoursAgo(10)), T, 'x'), languages: entryOk(T), calendar: entryOk(T) }, T, 36), []);
  assert.deepEqual(staleSources(null, T).map(s => s.name), SOURCES);
});

test('annotation uses GitHub syntax only inside Actions; describeAge is readable', () => {
  const saved = process.env.GITHUB_ACTIONS;
  process.env.GITHUB_ACTIONS = 'true';
  assert.equal(annotation('warning', 'hi'), '::warning::hi');
  delete process.env.GITHUB_ACTIONS;
  assert.equal(annotation('error', 'hi'), '[error] hi');
  if (saved !== undefined) process.env.GITHUB_ACTIONS = saved;
  assert.equal(describeAge(Infinity), 'never');
  assert.equal(describeAge(0.2), 'under an hour ago');
  assert.equal(describeAge(7.34), '7.3 hours ago');
});

test('the refresh workflow runs twice a day and verifies freshness last', () => {
  const wf = YAML.parse(readFileSync(new URL('../.github/workflows/update-readme.yml', import.meta.url), 'utf8'));
  const [cron] = wf.on.schedule.map(s => s.cron);
  assert.equal(wf.on.schedule.length, 1);
  const [min, hours] = cron.split(' ');
  assert.equal(hours.split(',').length, 2, 'two runs a day');
  assert.notEqual(min, '0', 'avoid the :00 slot, which GitHub delays the most');
  const steps = wf.jobs.refresh.steps;
  const last = steps[steps.length - 1];
  assert.match(last.run, /check-freshness/);
  assert.equal(last.if, 'always()');
  // the calendar data step is skipped on pushes but runs on schedule/manual runs
  const data = steps.find(s => /Contribution data \(/.test(s.name ?? ''));
  assert.equal(data.if, "github.event_name != 'push'");
  assert.equal(data['continue-on-error'], true);
});

test('there is a single scheduled workflow (the old stats workflow is gone)', () => {
  const dir = new URL('../.github/workflows/', import.meta.url);
  const files = ['update-readme.yml'];
  for (const f of files) assert.ok(readFileSync(new URL(f, dir), 'utf8').includes('schedule'));
  assert.throws(() => readFileSync(new URL('generate-stats.yml', dir)), /ENOENT/);
});
