// Wraps a third-party SVG (snake, 3D calendar) in the same rounded, bordered card as the cards we draw ourselves,
// so every section of the profile shares one width, border, radius and title style.
import { THEMES, esc } from './svg.mjs';

export const CARD_WIDTH = 900;

/**
 * The calendar generator ignores its theme option and always emits GitHub's light palette. For dark mode, empty days
 * become visible slate tiles with a thin outline (so the "grid of boxes" reads clearly) and activity levels use a
 * brighter green ramp than GitHub's own, so low-activity buildings stay visible against the dark card.
 */
const DARK_LEVELS = { '#9be9a8': '#196c2e', '#40c463': '#2ea043', '#30a14e': '#3fb950', '#216e39': '#56d364' };
export const DARK_EMPTY = '#2d333b';
export const recolorForDark = svg => svg
  .replace(/fill="#ebedf0"/gi, `fill="${DARK_EMPTY}" stroke="#0d1117" stroke-width="0.12"`)
  .replace(/#(?:ebedf0|9be9a8|40c463|30a14e|216e39)\b/gi, m => DARK_LEVELS[m.toLowerCase()] ?? DARK_EMPTY);

/** Splits an <svg> document into its root attributes and inner markup. */
export function parseSvg(source) {
  const m = /<svg\b([^>]*)>/i.exec(source);
  if (!m) throw new Error('not an SVG document');
  const end = source.lastIndexOf('</svg>');
  if (end < m.index) throw new Error('unterminated SVG document');
  const attrs = m[1];
  const num = name => { const a = new RegExp(`\\b${name}="([\\d.\\-]+)(?:px)?"`).exec(attrs); return a ? Number(a[1]) : null; };
  const vb = /\bviewBox="([^"]+)"/.exec(attrs)?.[1].trim().split(/[\s,]+/).map(Number) ?? null;
  const width = num('width') ?? (vb ? vb[2] : null);
  const height = num('height') ?? (vb ? vb[3] : null);
  if (!width || !height) throw new Error('SVG has no usable size');
  return { width, height, viewBox: vb ?? [0, 0, width, height], inner: source.slice(m.index + m[0].length, end) };
}

/** The calendar generator prints its own blue "Contributions calendar" heading; our card already has a title. */
export const stripCalendarTitle = svg => svg.replace(/<h2 class="field">[\s\S]*?<\/h2>/, '');

export const outlineEmptyForLight = svg => svg.replace(/fill="#ebedf0"/gi, 'fill="#ebedf0" stroke="#d0d7de" stroke-width="0.12"');

export function frameSvg(source, { title, subtitle, theme = 'dark', recolor = false, maxScale = 1, prepare = x => x, cropBottom = 0 }) {
  const c = THEMES[theme];
  const prepared = prepare(source);
  const raw = !recolor ? prepared : theme === 'dark' ? recolorForDark(prepared) : outlineEmptyForLight(prepared);
  const parsed = parseSvg(raw);
  const { width, inner } = parsed;
  // Optionally drop empty space at the bottom of the source (in source units) by shrinking its viewBox.
  const height = parsed.height - cropBottom;
  const viewBox = [parsed.viewBox[0], parsed.viewBox[1], parsed.viewBox[2], parsed.viewBox[3] - cropBottom];
  const pad = 24;
  const scale = Math.min(maxScale, (CARD_WIDTH - pad * 2) / width);
  const w = width * scale, h = height * scale;
  const top = 56;
  const H = Math.round(top + h + 22);
  const x = (CARD_WIDTH - w) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${H}" viewBox="0 0 ${CARD_WIDTH} ${H}" font-family="'Segoe UI',Roboto,Arial,sans-serif" role="img" aria-label="${esc(title)}${subtitle ? `: ${esc(subtitle)}` : ''}">
  <rect x="0.5" y="0.5" width="${CARD_WIDTH - 1}" height="${H - 1}" rx="10" fill="${c.bg}" stroke="${c.border}"/>
  <text x="24" y="30" font-size="15" font-weight="700" fill="${c.title}">${esc(title)}</text>
  ${subtitle ? `<text x="24" y="46" font-size="11" fill="${c.text}">${esc(subtitle)}</text>` : ''}
  <svg x="${x.toFixed(1)}" y="${top}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" viewBox="${viewBox.join(' ')}">${inner}</svg>
</svg>
`;
}
