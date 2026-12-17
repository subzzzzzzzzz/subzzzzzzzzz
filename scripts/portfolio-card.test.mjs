import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import YAML from 'yaml';
import { ctaSvg, badgeSvg } from './portfolio-card.mjs';
import { toolkitSvg, loadIcon } from './toolkit.mjs';
import { LINKEDIN, LEETCODE, BRAND } from './icons.mjs';

const cfg = YAML.parse(readFileSync(new URL('../config.yml', import.meta.url), 'utf8'));
const balanced = svg => (svg.match(/<g[ >]/g) || []).length === (svg.match(/<\/g>/g) || []).length;
const noExternal = svg => !/(?:href|src)="https?:/.test(svg) && !/url\(https?:/.test(svg);

test('portfolio card renders in both themes, self-contained, with the host name and the button', () => {
  const opts = { url: cfg.links.portfolio, name: `${cfg.name}.`, ...cfg.portfolio };
  for (const theme of ['dark', 'light']) {
    const svg = ctaSvg(opts, theme);
    assert.ok(svg.startsWith('<svg') && svg.trimEnd().endsWith('</svg>'));
    assert.ok(balanced(svg), theme);
    assert.ok(!/undefined|NaN/.test(svg));
    assert.match(svg, /width="900" height="170"/);
    assert.match(svg, />subrahmanya-bhat\.web\.app</);
    assert.match(svg, /Open my portfolio/);
    assert.match(svg, /font\/woff2;base64,/);   // the hand-drawn font is embedded
    assert.match(svg, /data:image\/jpeg;base64,/); // so is the small profile photo
    assert.ok(noExternal(svg), 'no external resources (they would not load inside an <img>)');
  }
});

test('portfolio card escapes the text it is given', () => {
  const svg = ctaSvg({ url: 'https://x.dev/', name: 'A <b>&', headline: 'H "q"', sub: '<s>', button: 'B&C' }, 'dark');
  assert.ok(!svg.includes('<b>') && !svg.includes('<s>'));
  assert.match(svg, /B&amp;C/);
});

test('badges use the official brand colours and the real marks', () => {
  assert.equal(BRAND.linkedin, '#0A66C2');
  assert.equal(BRAND.leetcode, '#FFA116');
  const li = badgeSvg('LinkedIn', LINKEDIN, BRAND.linkedin);
  const lc = badgeSvg('LeetCode', LEETCODE, BRAND.leetcode);
  assert.match(li, /fill="#0A66C2"/);
  assert.match(lc, /fill="#FFA116"/);
  assert.ok(li.includes(LINKEDIN.slice(0, 40)) && lc.includes(LEETCODE.slice(0, 40)));
  assert.match(li, />LINKEDIN</);
});

test('every icon in config.yml has artwork for both themes', () => {
  for (const theme of ['dark', 'light']) {
    const have = new Set(readdirSync(new URL(`../art/icons/${theme}/`, import.meta.url)).map(f => f.replace(/\.svg$/, '')));
    for (const g of cfg.stack) for (const id of g.icons) assert.ok(have.has(id), `missing ${theme} icon "${id}" (run node scripts/fetch-icons.mjs)`);
  }
});

test('toolkit card: valid, unique ids across embedded icons, one column per group, no external resources', () => {
  for (const theme of ['dark', 'light']) {
    const svg = toolkitSvg(cfg.stack, theme);
    assert.ok(svg.startsWith('<svg') && svg.trimEnd().endsWith('</svg>'));
    assert.ok(balanced(svg));
    assert.ok(noExternal(svg));
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(ids.length, new Set(ids).size, 'duplicate ids would make icons render with each other\'s gradients');
    for (const g of cfg.stack) assert.match(svg, new RegExp(g.group.toUpperCase().replace(/&/g, '&amp;')));
    const n = cfg.stack.flatMap(g => g.icons).length;
    assert.equal((svg.match(/<title>/g) || []).length, n);
  }
});

test('loadIcon prefixes ids, urls and hrefs consistently', () => {
  const { inner } = loadIcon('angular', 'dark', 'zz-');
  for (const m of inner.matchAll(/\bid="([^"]+)"/g)) assert.ok(m[1].startsWith('zz-'));
  for (const m of inner.matchAll(/url\(#([^)]+)\)/g)) assert.ok(m[1].startsWith('zz-'), `unprefixed url(#${m[1]})`);
  assert.throws(() => loadIcon('does-not-exist', 'dark', 'x-'));
});

test('config no longer carries the sections that were removed from the profile', () => {
  for (const key of ['now', 'ai', 'projects', 'featured_repos']) assert.equal(cfg[key], undefined, key);
  assert.ok(cfg.bio && cfg.location && cfg.portfolio.headline && cfg.portfolio.button);
});
