import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const FILES = {
  400: 'profile/assets/fonts/JetBrainsMono-Regular.ttf',
  700: 'profile/assets/fonts/JetBrainsMono-Bold.ttf'
};

// Preferred: the subset-font package. If it is not installed (for example an
// offline sandbox), fall back to fontTools' pyftsubset so the build still works.
let subsetFont = null;
try {
  subsetFont = (await import('subset-font')).default;
} catch {
  subsetFont = null;
}

const cache = new Map();

export async function subset(weight, chars) {
  const text = [...chars].sort().join('') || ' ';
  const key = `${weight}:${text}`;
  if (cache.has(key)) return cache.get(key);
  const source = fs.readFileSync(FILES[weight]);
  let result;
  if (subsetFont) {
    const out = await subsetFont(source, text, { targetFormat: 'woff2' });
    result = { data: Buffer.from(out), mime: 'font/woff2', format: 'woff2' };
  } else {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'subset-'));
    const textFile = path.join(dir, 'text.txt');
    fs.writeFileSync(textFile, text);
    let done = null;
    for (const flavor of ['woff2', 'woff']) {
      const out = path.join(dir, `font.${flavor}`);
      try {
        execFileSync(
          'pyftsubset',
          [FILES[weight], `--text-file=${textFile}`, `--output-file=${out}`, `--flavor=${flavor}`, '--layout-features=', '--no-hinting'],
          { stdio: 'pipe' }
        );
        done = { data: fs.readFileSync(out), mime: `font/${flavor}`, format: flavor };
        break;
      } catch {
        /* try the next format */
      }
    }
    fs.rmSync(dir, { recursive: true, force: true });
    if (!done) throw new Error('Could not subset the font: install subset-font (npm install) or fontTools.');
    result = done;
  }
  cache.set(key, result);
  return result;
}
