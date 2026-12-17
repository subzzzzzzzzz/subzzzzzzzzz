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

test('buildView joins icons and tags', () => {
  const v = buildView({ timezone: 'Asia/Kolkata', tagline_lines: ['a b', 'c'], stack: [{ group: 'g', icons: ['ts', 'js'] }], projects: [{ tags: ['x', 'y'] }] }, {}, []);
  assert.equal(v.typingLines, 'a%20b;c');
  assert.equal(v.stack[0].iconsCsv, 'ts,js');
  assert.equal(v.projects[0].tagsText, '`x` `y`');
  assert.equal(v.hasFeaturedRepos, false);
});

test('leetcodeSvg escapes and renders', () => {
  const svg = leetcodeSvg({ total: 1, easy: 1, medium: 0, hard: 0, ranking: 1000, maxStreak: 2, badge: '<b>' }, 'u', 'light');
  assert.match(svg, /&lt;b&gt;/);
  assert.match(svg, /1 solved/);
});
