// Small SVG generators (no external services).
export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function bannerSvg(cfg) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="220" viewBox="0 0 1000 220" role="img" aria-label="${esc(cfg.name)} - ${esc(cfg.role)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0f172a"/><stop offset="1" stop-color="#1e1b4b"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#a78bfa"/>
    </linearGradient>
  </defs>
  <rect width="1000" height="220" rx="16" fill="url(#bg)"/>
  <g opacity="0.15" stroke="#38bdf8" stroke-width="1">
    ${Array.from({ length: 11 }, (_, i) => `<line x1="${i * 100}" y1="0" x2="${i * 100}" y2="220"/>`).join('')}
    ${Array.from({ length: 5 }, (_, i) => `<line x1="0" y1="${i * 55}" x2="1000" y2="${i * 55}"/>`).join('')}
  </g>
  <text x="500" y="98" text-anchor="middle" font-family="'Segoe UI',Roboto,Arial,sans-serif" font-size="46" font-weight="800" fill="url(#accent)">${esc(cfg.name)}</text>
  <text x="500" y="140" text-anchor="middle" font-family="'Segoe UI',Roboto,Arial,sans-serif" font-size="20" fill="#e2e8f0">${esc(cfg.role)}</text>
  <text x="500" y="172" text-anchor="middle" font-family="monospace" font-size="14" fill="#94a3b8">${esc(cfg.location)}</text>
  <rect x="0" y="212" width="1000" height="8" fill="url(#accent)">
    <animate attributeName="opacity" values="0.4;1;0.4" dur="4s" repeatCount="indefinite"/>
  </rect>
</svg>
`;
}

export const THEMES = {
  dark: { bg: '#0d1117', border: '#30363d', title: '#e6edf3', text: '#9da7b3', easy: '#2cbb5d', med: '#ffb800', hard: '#ef4743' },
  light: { bg: '#ffffff', border: '#d0d7de', title: '#1f2328', text: '#59636e', easy: '#00a35c', med: '#d99a00', hard: '#d12f2b' },
};

// `panel` (optional) is a left-hand pixel mascot: { markup, label, width }. `width` is the full card width.
export function leetcodeSvg(s, username, theme = 'dark', panel = null, width = null) {
  const c = THEMES[theme];
  const offset = panel ? panel.width : 0;
  const total = width ?? 420 + offset;
  const cw = total - offset;           // width of the stats area
  const barX = 90, barW = cw - barX - 70;
  const bar = (label, count, color, y, max) => {
    const w = Math.max(4, Math.round((count / max) * barW));
    return `<text x="24" y="${y + 11}" font-size="13" fill="${c.text}">${label}</text>
    <rect x="${barX}" y="${y}" width="${barW}" height="14" rx="7" fill="${c.border}"/>
    <rect x="${barX}" y="${y}" width="${w}" height="14" rx="7" fill="${color}"/>
    <text x="${barX + barW + 12}" y="${y + 11}" font-size="13" fill="${c.title}">${count}</text>`;
  };
  const max = Math.max(s.easy, s.medium, s.hard, 1);
  const label = `LeetCode ${esc(username)}: ${s.total} solved${panel ? `. ${esc(panel.label)}` : ''}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="200" viewBox="0 0 ${total} 200" font-family="'Segoe UI',Roboto,Arial,sans-serif" role="img" aria-label="${label}">
  <rect x="0.5" y="0.5" width="${total - 1}" height="199" rx="10" fill="${c.bg}" stroke="${c.border}"/>
  ${panel ? `<g shape-rendering="crispEdges">${panel.markup}</g>
  <line x1="${offset}" y1="24" x2="${offset}" y2="176" stroke="${c.border}"/>` : ''}
  <g transform="translate(${offset} 0)">
    <text x="24" y="34" font-size="16" font-weight="700" fill="${c.title}">LeetCode · ${esc(username)}</text>
    <text x="${cw - 24}" y="34" text-anchor="end" font-size="22" font-weight="800" fill="${c.med}">${s.total} solved</text>
    ${bar('Easy', s.easy, c.easy, 62, max)}
    ${bar('Medium', s.medium, c.med, 88, max)}
    ${bar('Hard', s.hard, c.hard, 114, max)}
    <text x="24" y="156" font-size="12" fill="${c.text}">Rank ${Number(s.ranking).toLocaleString('en-US')} · Max streak ${s.maxStreak} days</text>
    ${s.badge ? `<text x="24" y="178" font-size="12" fill="${c.text}">Badge: ${esc(s.badge)}</text>` : ''}
  </g>
</svg>
`;
}
