import fs from 'node:fs';

// Brand logos come from simple-icons. If the package is missing, fall back to
// the copies of the same SVGs kept in profile/assets/icons.
let simple = null;
try {
  simple = await import('simple-icons');
} catch {
  simple = null;
}

const ALIASES = { css: ['css', 'css3'], nodedotjs: ['nodedotjs', 'nodejs'], googlegemini: ['googlegemini', 'googlebard'] };

function fromPackage(slug) {
  if (!simple) return null;
  for (const value of Object.values(simple)) {
    if (value && typeof value === 'object' && value.slug === slug && value.path) return value.path;
  }
  return null;
}

function fromVendored(slug) {
  const file = `profile/assets/icons/${slug}.svg`;
  if (!fs.existsSync(file)) return null;
  const match = fs.readFileSync(file, 'utf8').match(/\sd="([^"]+)"/);
  return match ? match[1] : null;
}

// Simple 24x24 line icons for things simple-icons does not have (or no longer has).
const LINE = {
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M5 11v1a7 7 0 0 0 14 0v-1 M12 19v3 M8 22h8',
  api: 'M4 8h14 M14 4l4 4-4 4 M20 16H6 M10 12l-4 4 4 4',
  linkedin: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z M8 10.5V17 M8 7.5v.01 M12 17v-6.5 M12 13.5a3 3 0 0 1 6 0V17',
  mail: 'M3 6h18v12H3z M3 7l9 7 9-7'
};

/** Returns { kind: 'fill' | 'line', d } or a placeholder square when nothing is found. */
export function getIcon(spec) {
  if (spec.startsWith('line:')) return { kind: 'line', d: LINE[spec.slice(5)] };
  for (const slug of ALIASES[spec] || [spec]) {
    const d = fromPackage(slug) || fromVendored(slug);
    if (d) return { kind: 'fill', d };
  }
  return { kind: 'line', d: 'M4 4h16v16H4z' };
}

export const iconSource = simple ? 'simple-icons package' : 'vendored simple-icons copies';
