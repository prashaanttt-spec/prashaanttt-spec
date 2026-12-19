import crypto from 'node:crypto';

export function hashInt(s) {
  let h = 2166136261;
  for (const c of String(s)) {
    h ^= c.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small seeded random number generator so every build looks the same. */
export function rng(seed) {
  let a = typeof seed === 'string' ? hashInt(seed) : seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const shortHash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 7);

export function wrap(text, max) {
  const lines = [];
  let cur = '';
  for (const word of String(text).split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word;
    if (next.length > max && cur) {
      lines.push(cur);
      cur = word;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export const fmt = (n) => new Intl.NumberFormat('en-US').format(n);

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

export const dayOfWeek = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function lerpHex(a, b, t) {
  const A = hex(a);
  const B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** Seven shades built from the four filled steps of the ramp. */
export function shades7(ramp) {
  const stops = ramp.slice(1);
  return Array.from({ length: 7 }, (_, i) => {
    const p = (i / 6) * (stops.length - 1);
    const lo = Math.floor(p);
    const hi = Math.min(stops.length - 1, lo + 1);
    return lerpHex(stops[lo], stops[hi], p - lo);
  });
}

export const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
