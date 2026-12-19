import { subset } from './font.mjs';
import { esc, shades7 } from './util.mjs';
import { getIcon } from './icons.mjs';

const FONT = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

// How each kind of animation looks at its hidden / peak / finished / cleared state.
const KINDS = {
  pop: { hidden: 'opacity:0;transform:scale(.3)', peak: 'opacity:1;transform:scale(1.18)', full: 'opacity:1;transform:scale(1)', gone: 'opacity:0;transform:scale(.3)', rise: 0.3, settle: 0.55 },
  drop: { hidden: 'opacity:0;transform:translateY(-80px)', peak: 'opacity:1;transform:translateY(3px)', full: 'opacity:1;transform:translateY(0)', gone: 'opacity:0;transform:translateY(0)', rise: 0.3, settle: 0.5 },
  flip: { hidden: 'opacity:0;transform:scale(0,1)', peak: 'opacity:1;transform:scale(1.06,1)', full: 'opacity:1;transform:scale(1,1)', gone: 'opacity:0;transform:scale(0,1)', rise: 0.3, settle: 0.5 },
  fade: { hidden: 'opacity:0', peak: null, full: 'opacity:1', gone: 'opacity:0', rise: 0.4, settle: 0.4 },
  light: { hidden: 'opacity:0', peak: null, full: 'opacity:1', gone: 'opacity:0', rise: 0.2, settle: 0.2 },
  grow: { hidden: 'opacity:0;transform:scaleY(0)', peak: null, full: 'opacity:1;transform:scaleY(1)', gone: 'opacity:0;transform:scaleY(1)', rise: null, settle: null, origin: '50% 0%' }
};

/** One animated SVG card in a single theme. Collects shapes, text, CSS keyframes and the font subset. */
export class Card {
  constructor({ id, w, h, theme, pal, period, label }) {
    Object.assign(this, { id, w, h, theme, pal, period, label });
    this.parts = [];
    this.defs = [];
    this.keyframes = new Map();
    this.chars = { 400: new Set(), 700: new Set() };
    this.uid = 0;
    this.shade7 = shades7(pal.ramp);
  }

  /* ---------- animation ---------- */

  /** Registers (once) and returns the CSS class for an animation that starts `delay` seconds into the loop. */
  anim(kind, delay = 0, len = 0.6) {
    const d = Math.max(0, Math.round(delay * 25) / 25);
    const key = `${kind}${Math.round(d * 100)}${kind === 'grow' ? `l${Math.round(len * 100)}` : ''}`;
    if (!this.keyframes.has(key)) this.keyframes.set(key, this.buildKeyframes(key, kind, d, len));
    return `s ${key}`;
  }

  buildKeyframes(key, kind, d, len) {
    const K = KINDS[kind];
    const P = this.period;
    const pct = (t) => `${Math.min(100, Math.max(0, +((t / P) * 100).toFixed(3)))}%`;
    const clearAt = 0.86 * P + 0.2 * d; // when this square starts to clear
    const rise = K.rise ?? len;
    const settle = K.settle ?? len;
    const frames = [`0%,${pct(d)}{${K.hidden}}`];
    if (K.peak) frames.push(`${pct(d + rise)}{${K.peak}}`);
    frames.push(`${pct(d + settle)}{${K.full}}`);
    frames.push(`${pct(clearAt)}{${K.full}}`);
    frames.push(`${pct(clearAt + 0.4)},100%{${K.gone}}`);
    const origin = K.origin ? `transform-origin:${K.origin};` : '';
    return `@keyframes ${key}{${frames.join('')}}.${key}{${origin}animation:${key} ${P}s ease-out infinite}`;
  }

  /** A band of light that moves across `dist` pixels once per loop, starting at `start` seconds. */
  sweepClass(start, dur, dist) {
    const key = `sw${Math.round(start * 100)}`;
    if (!this.keyframes.has(key)) {
      const P = this.period;
      const pct = (t) => `${+((t / P) * 100).toFixed(3)}%`;
      this.keyframes.set(
        key,
        `@keyframes ${key}{0%,${pct(start)}{transform:translateX(0)}${pct(start + dur)},100%{transform:translateX(${dist}px)}}.${key}{animation:${key} ${P}s ease-in-out infinite}`
      );
    }
    return key;
  }

  /* ---------- shapes ---------- */

  add(markup) {
    this.parts.push(markup);
    return this;
  }

  nextId(prefix) {
    return `${this.id}-${prefix}${++this.uid}`;
  }

  /** Square with a fill from the ramp (`l0`..`l4`) or the seven face shades (`f1`..`f7`), or any colour. */
  rect(x, y, w, h, { fill, rx = 0, stroke, sw = 1, anim, cls = '', opacity, extra = '' } = {}) {
    const classes = [anim ? this.anim(...anim) : '', cls].filter(Boolean).join(' ');
    const attrs = [
      `x="${+x.toFixed(2)}"`,
      `y="${+y.toFixed(2)}"`,
      `width="${+w.toFixed(2)}"`,
      `height="${+h.toFixed(2)}"`,
      rx ? `rx="${rx}"` : '',
      fill ? `fill="${fill}"` : '',
      stroke ? `stroke="${stroke}" stroke-width="${sw}"` : '',
      opacity != null ? `opacity="${opacity}"` : '',
      classes ? `class="${classes}"` : '',
      extra
    ].filter(Boolean);
    return this.add(`<rect ${attrs.join(' ')}/>`);
  }

  /** A whole grid of empty rounded squares as one pattern, so it costs one element. */
  emptyGrid(x, y, cols, rows, pitch, size, rx, fill) {
    const id = this.nextId('grid');
    this.defs.push(
      `<pattern id="${id}" x="${x}" y="${y}" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" rx="${rx}" fill="${fill}"/></pattern>`
    );
    return this.add(`<rect x="${x}" y="${y}" width="${+(cols * pitch - (pitch - size)).toFixed(2)}" height="${+(rows * pitch - (pitch - size)).toFixed(2)}" fill="url(#${id})"/>`);
  }

  text(x, y, str, { size = 16, fill, weight = 400, anchor, anim, ls } = {}) {
    for (const ch of String(str)) this.chars[weight === 700 ? 700 : 400].add(ch);
    const classes = anim ? ` class="${this.anim(...anim)}"` : '';
    return this.add(
      `<text x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" font-size="${size}" fill="${fill || this.pal.text}"${weight === 700 ? ' font-weight="700"' : ''}${anchor ? ` text-anchor="${anchor}"` : ''}${ls ? ` letter-spacing="${ls}"` : ''}${classes}>${esc(str)}</text>`
    );
  }

  /** Brand logo or line icon inside a 24x24 box scaled to `size`. */
  icon(spec, x, y, size, { fill, anim } = {}) {
    const ic = getIcon(spec);
    const color = fill || this.pal.text;
    const scale = +(size / 24).toFixed(4);
    const body =
      ic.kind === 'fill'
        ? `<path d="${ic.d}" fill="${color}"/>`
        : `<g fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${ic.d}"/></g>`;
    const classes = anim ? ` class="${this.anim(...anim)}"` : '';
    // The animated wrapper has no size of its own, so the transform box is the icon itself.
    return this.add(`<g${classes}><g transform="translate(${+x.toFixed(2)} ${+y.toFixed(2)}) scale(${scale})">${body}</g></g>`);
  }

  /** Small "Sample data" badge for cards that are not using fetched numbers. */
  sampleBadge(rightX, y = 34) {
    const w = 96;
    this.rect(rightX - w, y - 15, w, 22, { fill: 'none', stroke: this.pal.border, sw: 1.5, rx: 4 });
    return this.text(rightX - w / 2, y, 'Sample data', { size: 12, fill: this.pal.muted, anchor: 'middle' });
  }

  /* ---------- output ---------- */

  async toSvg() {
    const p = this.pal;
    let fontCss = '';
    for (const weight of [400, 700]) {
      if (!this.chars[weight].size) continue;
      const f = await subset(weight, this.chars[weight]);
      fontCss += `@font-face{font-family:'JetBrains Mono';font-weight:${weight};src:url(data:${f.mime};base64,${f.data.toString('base64')}) format('${f.format}')}`;
    }
    const ramp = p.ramp.map((c, i) => `.l${i}{fill:${c}}`).join('');
    const faces = this.shade7.map((c, i) => `.f${i + 1}{fill:${c}}`).join('');
    const css = [
      fontCss,
      `text{font-family:${FONT}}`,
      '.s{transform-box:fill-box;transform-origin:50% 50%}',
      ramp,
      faces,
      [...this.keyframes.values()].join(''),
      '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
    ].join('');
    const label = esc(this.label);
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}" role="img" aria-label="${label}">` +
      `<title>${label}</title><defs><style>${css}</style>${this.defs.join('')}</defs>` +
      `<rect x="1" y="1" width="${this.w - 2}" height="${this.h - 2}" rx="14" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>` +
      this.parts.join('') +
      `</svg>\n`
    );
  }
}
