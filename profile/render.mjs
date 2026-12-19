// Draws every card twice (light and dark) into profile/cards/ and writes README.md.
import fs from 'node:fs';
import path from 'node:path';
import { loadFace } from './lib/face.mjs';
import { sampleData } from './lib/sample.mjs';
import * as cards from './lib/cards.mjs';
import { readme } from './lib/readme.mjs';
import { iconSource } from './lib/icons.mjs';

const cfg = JSON.parse(fs.readFileSync('profile/config.json', 'utf8'));
const dataFile = 'profile/data/github.json';
const fetched = fs.existsSync(dataFile);
const data = fetched ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : sampleData(cfg);
console.log(fetched ? `Using fetched data from ${dataFile}` : 'No fetched data found: using sample data (cards are labelled "Sample data").');

const face = await loadFace(cfg);
const outDir = 'profile/cards';
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(outDir)) if (f.endsWith('.svg')) fs.rmSync(path.join(outDir, f));

const alts = {};
let bytes = 0;
let count = 0;
for (const theme of ['light', 'dark']) {
  const ctx = { cfg, theme, pal: cfg.theme[theme], data, face };
  const list = [
    cards.header(ctx),
    cards.about(ctx),
    cards.stack(ctx),
    cards.stats(ctx),
    cards.languages(ctx),
    cards.streak(ctx),
    cards.projectsHeading(ctx),
    ...cfg.projects.map((p, i) => cards.project(ctx, p, i)),
    ...cfg.links.map((l, i) => cards.linkButton(ctx, l, i)),
    cards.footer(ctx)
  ];
  for (const card of list) {
    const svg = await card.toSvg();
    fs.writeFileSync(path.join(outDir, `${card.id}-${theme}.svg`), svg);
    alts[card.id] = card.label;
    bytes += svg.length;
    count++;
  }
}

fs.writeFileSync('README.md', readme(cfg, alts));
console.log(`Wrote ${count} cards (${(bytes / 1024).toFixed(0)} KB) and README.md. Logos: ${iconSource}.`);
