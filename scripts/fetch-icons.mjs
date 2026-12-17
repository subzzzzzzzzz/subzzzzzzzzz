// One-off helper: downloads the skill icons listed in config.yml (skillicons.dev, MIT) into art/icons/<theme>/<id>.svg
// so the toolkit card is drawn offline. Run `node scripts/fetch-icons.mjs` after changing the stack in config.yml.
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import YAML from 'yaml';

const cfg = YAML.parse(await readFile(new URL('../config.yml', import.meta.url), 'utf8'));
const ids = [...new Set(cfg.stack.flatMap(g => g.icons))];
let fetched = 0;
for (const theme of ['dark', 'light']) {
  const dir = new URL(`../art/icons/${theme}/`, import.meta.url);
  await mkdir(dir, { recursive: true });
  for (const id of ids) {
    const file = new URL(`${id}.svg`, dir);
    if (await access(file).then(() => true, () => false)) continue;
    const res = await fetch(`https://skillicons.dev/icons?i=${id}&theme=${theme}`);
    const svg = await res.text();
    if (!res.ok || !svg.includes('<svg') || svg.length < 400) throw new Error(`No icon for "${id}" (${theme}): HTTP ${res.status}, ${svg.length} bytes`);
    await writeFile(file, svg);
    fetched++;
  }
}
console.log(`icons: ${ids.length} ids x 2 themes, ${fetched} downloaded`);
