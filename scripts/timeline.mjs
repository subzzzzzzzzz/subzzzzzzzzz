// Animated horizontal career timeline (roles as growing bars, awards as stars).
import { THEMES, esc } from './svg.mjs';

const FONT = `font-family="'Segoe UI',Roboto,Arial,sans-serif"`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "YYYY-MM" -> { y, m } */
export function parseYm(str) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(str));
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw new Error(`Invalid year-month "${str}" (expected YYYY-MM)`);
  return { y: Number(m[1]), m: Number(m[2]) };
}
export const fmtYm = str => { const { y, m } = parseYm(str); return `${MONTHS[m - 1]} ${y}`; };

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};

/**
 * @param {{roles:{title,org,from,to?,color}[], awards:{label,org,date,anchor?,row?}[]}} career
 * @param {'dark'|'light'} theme
 * @param {Date} now
 */
export function timelineSvg(career, theme = 'dark', now = new Date()) {
  const c = THEMES[theme];
  const dark = theme === 'dark';
  const roles = career.roles
    .map(r => ({ ...r, a: parseYm(r.from), b: r.to ? parseYm(r.to) : null }))
    .sort((p, q) => p.a.y * 12 + p.a.m - (q.a.y * 12 + q.a.m));
  if (roles.length === 0) throw new Error('career.roles is empty');
  const start = roles.reduce((min, r) => (r.a.y * 12 + r.a.m < min.y * 12 + min.m ? r.a : min), roles[0].a);
  // months since the start, fractional; "end of month" for an end date so bars touch the next role
  const mi = ({ y, m }, endOfMonth = false) => (y - start.y) * 12 + (m - start.m) + (endOfMonth ? 1 : 0);
  const endM = (now.getFullYear() - start.y) * 12 + (now.getMonth() + 1 - start.m) + now.getDate() / 31;

  const W = 900, X0 = 50, X1 = 850, AX = 190;
  const x = m => X0 + (m / endM) * (X1 - X0);
  const parts = [];

  for (let y = start.y + (start.m > 1 ? 1 : 0); y <= now.getFullYear(); y++) {
    const px = x(mi({ y, m: 1 }));
    parts.push(`<line x1="${px}" y1="${AX + 20}" x2="${px}" y2="${AX + 26}" stroke="${c.border}"/>
    <text x="${px}" y="${AX + 40}" text-anchor="middle" font-size="10" fill="${c.text}">${y}</text>`);
  }
  parts.push(`<line x1="${X0}" y1="${AX + 23}" x2="${X1 + 20}" y2="${AX + 23}" stroke="${c.border}"/>`);

  roles.forEach((r, i) => {
    const a = x(mi(r.a));
    const next = roles[i + 1];
    // end of the end-month, but never past the start of the next role (they may share a month)
    const endIdx = r.b ? Math.min(mi(r.b, true), next ? mi(next.a) : Infinity) : endM;
    const b = r.b ? x(endIdx) : X1;
    const w = Math.max(b - a - 2, 4);
    const mid = a + w / 2;
    const ly = AX - 66 - (i % 2) * 54;
    const accent = dark ? r.color : shade(r.color, 0.72); // darker text on white for contrast
    const dates = `${fmtYm(r.from)} - ${r.to ? fmtYm(r.to) : 'Present'}`;
    parts.push(`
    <rect x="${a.toFixed(1)}" y="${AX - 14}" width="0" height="28" rx="6" fill="${r.color}">
      <animate attributeName="width" from="0" to="${w.toFixed(1)}" dur="0.8s" begin="${(i * 0.8).toFixed(1)}s" fill="freeze"/>
    </rect>
    <g opacity="0">
      <animate attributeName="opacity" from="0" to="1" dur="0.4s" begin="${(i * 0.8 + 0.3).toFixed(1)}s" fill="freeze"/>
      <line x1="${mid.toFixed(1)}" y1="${AX - 14}" x2="${mid.toFixed(1)}" y2="${ly + 32}" stroke="${r.color}" stroke-dasharray="2 3"/>
      <text x="${mid.toFixed(1)}" y="${ly}" text-anchor="middle" font-size="13" font-weight="700" fill="${c.title}">${esc(r.title)}</text>
      <text x="${mid.toFixed(1)}" y="${ly + 15}" text-anchor="middle" font-size="11" fill="${accent}">${esc(r.org)}</text>
      <text x="${mid.toFixed(1)}" y="${ly + 28}" text-anchor="middle" font-size="10" fill="${c.text}">${esc(dates)}</text>
    </g>`);
  });

  const awards = (career.awards ?? []).map(a => ({ ...a, d: parseYm(a.date) })).sort((p, q) => mi(p.d) - mi(q.d));
  awards.forEach((a, i) => {
    const m = mi(a.d);
    const ax = x(m);
    const anchor = a.anchor ?? 'start';
    const row = a.row ?? 0;
    const ty = AX + 70 + row * 36;
    const tx = ax + (anchor === 'end' ? -10 : anchor === 'start' ? 10 : 0);
    const ri = Math.max(0, roles.findIndex(r => m >= mi(r.a) && (!r.b || m <= mi(r.b, true))));
    const begin = (0.8 * ri + 0.5 + (ax / W) * 0.6 + i * 0.02).toFixed(2);
    parts.push(`
    <g opacity="0">
      <animate attributeName="opacity" from="0" to="1" dur="0.4s" begin="${begin}s" fill="freeze"/>
      <line x1="${ax.toFixed(1)}" y1="${AX + 14}" x2="${ax.toFixed(1)}" y2="${ty - 9}" stroke="#fbbf24" stroke-opacity="0.5"/>
      <path transform="translate(${ax.toFixed(1)} ${ty}) scale(1.2)" d="M0-7 2.1-2.2 7.3-1.8 3.4 1.6 4.5 6.6 0 4 -4.5 6.6 -3.4 1.6 -7.3-1.8 -2.1-2.2Z" fill="#fbbf24"/>
      <text x="${tx.toFixed(1)}" y="${ty - 2}" text-anchor="${anchor}" font-size="11" font-weight="600" fill="${c.title}">${esc(a.label)}</text>
      <text x="${tx.toFixed(1)}" y="${ty + 11}" text-anchor="${anchor}" font-size="9.5" fill="${c.text}">${esc(a.org)} · ${esc(fmtYm(a.date))}</text>
    </g>`);
  });

  parts.push(`
    <circle cx="${X1}" cy="${AX}" r="5" fill="${dark ? '#fff' : '#0f172a'}"/>
    <circle cx="${X1}" cy="${AX}" r="5" fill="none" stroke="#38bdf8" stroke-width="2">
      <animate attributeName="r" values="5;14" dur="1.8s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.9;0" dur="1.8s" repeatCount="indefinite"/>
    </circle>`);

  const maxRow = Math.max(0, ...awards.map(a => a.row ?? 0));
  const H = AX + 70 + maxRow * 36 + 40;
  const years = Math.floor(endM / 12);
  const roleNames = roles.map(r => r.title).join(', ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" ${FONT} role="img" aria-label="Career timeline from ${esc(fmtYm(`${start.y}-${String(start.m).padStart(2, '0')}`))} to today: ${esc(roleNames)}, with ${awards.length} awards.">
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${c.bg}" stroke="${c.border}"/>
  <text x="24" y="30" font-size="15" font-weight="700" fill="${c.title}">Career timeline</text>
  <text x="${W - 24}" y="30" text-anchor="end" font-size="11" fill="${c.text}">${years}+ years · ${esc(fmtYm(`${start.y}-${String(start.m).padStart(2, '0')}`))} - today</text>
  ${parts.join('\n')}
</svg>
`;
}
