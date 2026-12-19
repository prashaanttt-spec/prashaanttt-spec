// Renders the cards, writes profile/preview/index.html (light and dark side by side at README width)
// and serves the project folder locally. Nothing is pushed anywhere.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { previewPage } from './lib/readme.mjs';

if (!process.argv.includes('--no-render')) {
  const r = spawnSync(process.execPath, ['profile/render.mjs'], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const cfg = JSON.parse(fs.readFileSync('profile/config.json', 'utf8'));
const alts = {};
for (const f of fs.readdirSync('profile/cards')) {
  if (!f.endsWith('-light.svg')) continue;
  const label = fs.readFileSync(path.join('profile/cards', f), 'utf8').match(/aria-label="([^"]*)"/)?.[1] ?? f;
  alts[f.replace('-light.svg', '')] = label;
}
fs.mkdirSync('profile/preview', { recursive: true });
fs.writeFileSync('profile/preview/index.html', previewPage(cfg, alts));

const types = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8' };
const port = Number(process.env.PORT || 4173);
const root = path.resolve('.');
http
  .createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, '0.0.0.0', () => console.log(`Preview: http://localhost:${port}/profile/preview/index.html`));
