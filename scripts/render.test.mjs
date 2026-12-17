import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchLeetCode, buildView } from './render.mjs';
import { leetcodeSvg } from './svg.mjs';

test('fetchLeetCode maps GraphQL response', async () => {
  const fake = async () => ({
    ok: true,
    json: async () => ({ data: { matchedUser: {
      profile: { ranking: 10 },
      submitStatsGlobal: { acSubmissionNum: [
        { difficulty: 'All', count: 9 }, { difficulty: 'Easy', count: 4 },
        { difficulty: 'Medium', count: 3 }, { difficulty: 'Hard', count: 2 } ] },
      userCalendar: { submissionCalendar: JSON.stringify({ 86400: 1, 172800: 2, 259200: 1, 518400: 3, 604800: 0 }) },
      badges: [{ displayName: 'B' }],
    } } }),
  });
  const r = await fetchLeetCode('x', fake);
  assert.deepEqual(r, { total: 9, easy: 4, medium: 3, hard: 2, ranking: 10, maxStreak: 3, badge: 'B', activeDays: [1, 2, 3, 6] });
});

test('fetchLeetCode throws on HTTP error', async () => {
  await assert.rejects(fetchLeetCode('x', async () => ({ ok: false, status: 403 })), /403/);
});

test('buildView encodes the typing lines and formats the refresh date in the configured timezone', () => {
  const v = buildView({ timezone: 'Asia/Kolkata', tagline_lines: ['a b', 'c'] }, { total: 1 }, new Date('2026-12-08T12:00:00Z'));
  assert.equal(v.typingLines, 'a%20b;c');
  assert.match(v.refreshDate, /8 Dec 2026, 5:30 pm \(Asia\/Kolkata\)/);
  assert.equal(v.leetcode.total, 1);
});

test('typing box is wide enough for the longest tagline line, within sane bounds', () => {
  const mk = lines => buildView({ timezone: 'UTC', tagline_lines: lines }, {}).typingWidth;
  assert.equal(mk(['a']), 480);
  assert.ok(mk(['x'.repeat(51)]) >= 51 * 12);
  assert.equal(mk(['x'.repeat(200)]), 900);
});

test('leetcodeSvg escapes and renders', () => {
  const svg = leetcodeSvg({ total: 1, easy: 1, medium: 0, hard: 0, ranking: 1000, maxStreak: 2, badge: '<b>' }, 'u', 'light');
  assert.match(svg, /&lt;b&gt;/);
  assert.match(svg, /1 solved/);
});
