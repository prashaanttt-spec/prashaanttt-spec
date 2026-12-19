// Checks that every SVG in profile/cards is well-formed XML and that README.md points at files that exist.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const dir = 'profile/cards';
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.svg'));
let bad = 0;

const PY = `
import sys, xml.etree.ElementTree as ET
bad = 0
for f in sys.argv[1:]:
    try:
        ET.parse(f)
    except Exception as e:
        bad += 1
        print("INVALID", f, e)
sys.exit(1 if bad else 0)
`;
try {
  execFileSync('python3', ['-c', PY, ...files.map((f) => path.join(dir, f))], { stdio: 'inherit' });
} catch {
  bad++;
}

for (const f of files) {
  const svg = fs.readFileSync(path.join(dir, f), 'utf8');
  if (/<script|onload=|onclick=|href="http|xlink:href|url\(http|@import/i.test(svg)) {
    console.log(`UNSAFE for GitHub (script or outside file): ${f}`);
    bad++;
  }
  if (!svg.includes('data:font/') || !svg.includes('prefers-reduced-motion')) {
    console.log(`Missing embedded font or reduced-motion rule: ${f}`);
    bad++;
  }
}

const readme = fs.readFileSync('README.md', 'utf8');
for (const m of readme.matchAll(/(?:src|srcset)="([^"]+)"/g)) {
  if (!fs.existsSync(m[1])) {
    console.log(`README points at a missing file: ${m[1]}`);
    bad++;
  }
}
const noAlt = [...readme.matchAll(/<img [^>]*>/g)].filter((m) => !/alt="[^"]+"/.test(m[0])).length;
if (noAlt) {
  console.log(`${noAlt} images have no alt text`);
  bad++;
}

console.log(bad ? `Check failed (${bad} problems).` : `OK: ${files.length} SVGs are valid, self-contained and have alt text in README.md.`);
process.exit(bad ? 1 : 0);
