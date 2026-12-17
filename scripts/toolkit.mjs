// The Toolkit card: groups in a two-column grid that uses the full card width. Icons (skillicons.dev, MIT) are
// embedded from art/icons so the card is drawn offline. Pure function apart from reading the icon files.
import { readFileSync } from 'node:fs';
import { THEMES, esc } from './svg.mjs';

const FONT = `font-family="'Segoe UI',Roboto,Arial,sans-serif"`;
const ACCENTS = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24'];
const iconDir = theme => new URL(`../art/icons/${theme}/`, import.meta.url);

/** Reads one icon, namespaces its ids so several icons can share one document, returns { inner, viewBox }. */
export function loadIcon(id, theme, prefix) {
  const svg = readFileSync(new URL(`${id}.svg`, iconDir(theme)), 'utf8');
  const open = /<svg\b[^>]*>/.exec(svg);
  if (!open) throw new Error(`icon "${id}" is not an SVG`);
  const viewBox = /\bviewBox="([^"]+)"/.exec(open[0])?.[1] ?? '0 0 256 256';
  let inner = svg.slice(open.index + open[0].length, svg.lastIndexOf('</svg>'));
  const ids = [...new Set([...inner.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]))];
  for (const name of ids) {
    const rx = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    inner = inner
      .replace(new RegExp(`id="${rx.source}"`, 'g'), `id="${prefix}${name}"`)
      .replace(new RegExp(`url\\(#${rx.source}\\)`, 'g'), `url(#${prefix}${name})`)
      .replace(new RegExp(`((?:xlink:)?href)="#${rx.source}"`, 'g'), `$1="#${prefix}${name}"`);
  }
  return { inner, viewBox };
}

/**
 * @param {{group:string, icons:string[]}[]} stack  groups in display order, one column each (up to 4; extra groups stack below)
 * @param {'dark'|'light'} theme
 */
export function toolkitSvg(stack, theme = 'dark') {
  const c = THEMES[theme];
  const W = 900, PAD = 24, GAP = 22;
  const COLS = Math.max(1, Math.min(4, stack.length));
  const COLW = (W - PAD * 2 - GAP * (COLS - 1)) / COLS;
  const ICON = 32, IGAP = 8, PER = Math.floor((COLW + IGAP) / (ICON + IGAP));
  const LABEL = 14, BLOCK_TOP = 52, ROW_GAP = 20;

  const blockHeight = g => LABEL + 10 + Math.ceil(g.icons.length / PER) * (ICON + IGAP) - IGAP;
  const placed = [];
  const colY = Array(COLS).fill(BLOCK_TOP);
  stack.forEach((g, i) => {
    const col = i % COLS;
    placed.push({ g, i, x: PAD + col * (COLW + GAP), y: colY[col] });
    colY[col] += blockHeight(g) + ROW_GAP;
  });
  const H = Math.round(Math.max(...colY) - ROW_GAP + 24);

  let n = 0;
  const blocks = placed.map(({ g, i, x, y }) => {
    const col = ACCENTS[i % ACCENTS.length];
    const begin0 = 0.15 + i * 0.12;
    const icons = g.icons.map((id, k) => {
      const ix = x + (k % PER) * (ICON + IGAP), iy = y + LABEL + 10 + Math.floor(k / PER) * (ICON + IGAP);
      const { inner, viewBox } = loadIcon(id, theme, `i${n++}-`);
      const b = (begin0 + k * 0.05).toFixed(2);
      return `<g opacity="0"><animate attributeName="opacity" from="0" to="1" dur="0.35s" begin="${b}s" fill="freeze"/>
        <animateTransform attributeName="transform" type="translate" from="0 6" to="0 0" dur="0.35s" begin="${b}s" fill="freeze"/>
        <svg x="${ix}" y="${iy}" width="${ICON}" height="${ICON}" viewBox="${viewBox}"><title>${esc(id)}</title>${inner}</svg></g>`;
    }).join('\n    ');
    return `<g>
    <rect x="${x}" y="${y + 1}" width="3" height="${LABEL - 3}" rx="1.5" fill="${col}"/>
    <text x="${x + 10}" y="${y + LABEL - 2}" font-size="10.5" font-weight="700" letter-spacing="1.4" fill="${c.text}">${esc(g.group.toUpperCase())}</text>
    ${icons}
  </g>`;
  }).join('\n  ');

  const names = stack.flatMap(g => g.icons).join(', ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" ${FONT} role="img" aria-label="Toolkit: ${esc(names)}">
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${c.bg}" stroke="${c.border}"/>
  <text x="24" y="30" font-size="15" font-weight="700" fill="${c.title}">Toolkit</text>
  ${blocks}
</svg>
`;
}
