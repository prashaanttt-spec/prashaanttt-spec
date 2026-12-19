import { Card } from './svg.mjs';
import { layoutText } from './pixelfont.mjs';
import { faceLevels } from './face.mjs';
import { rng, shortHash, wrap, fmt, fmtDate, dayOfWeek, MONTHS } from './util.mjs';

const W = 1280; // full width cards
const H = 630; // half width cards

function make(ctx, id, w, h, label, periodKey = id) {
  const period = ctx.cfg.periods[periodKey] ?? 12;
  return new Card({ id, w, h, theme: ctx.theme, pal: ctx.pal, period, label });
}

const accentText = (ctx) => (ctx.theme === 'dark' ? ctx.pal.ramp[4] : ctx.pal.ramp[3]);
const charW = (size) => size * 0.6; // JetBrains Mono advance width

/* ------------------------------------------------------------------ 1. header */

export function header(ctx) {
  const { cfg, pal, theme } = ctx;
  const c = make(ctx, 'header', W, 420, `${cfg.name}. ${cfg.role} ${cfg.location}`);
  const rand = rng('header');

  // Left: the photo as a 40x40 grid of squares in seven shades.
  const N = 40;
  const gx = 40;
  const gy = 40;
  const pitch = 8.5;
  const size = 7.2;
  c.emptyGrid(gx, gy, N, N, pitch, size, 1.8, pal.ramp[0]);
  faceLevels(ctx.face, theme === 'dark').forEach((level, i) => {
    if (!level) return;
    const x = i % N;
    const y = Math.floor(i / N);
    const delay = ((x + y) / (2 * N - 2)) * 1.7 + rand() * 0.25;
    c.rect(gx + x * pitch, gy + y * pitch, size, size, { rx: 1.8, cls: `f${level}`, anim: ['pop', delay] });
  });

  // Right: the name on a grid that starts out as a random contribution graph.
  const text = layoutText(cfg.name);
  const x0 = 436;
  const y0 = 48;
  const availW = W - x0 - 44;
  const base = Math.min(17, availW / Math.max(1, text.cols));
  const cols = Math.floor(availW / base);
  const p = availW / cols;
  const sq = +(p * 0.84).toFixed(2);
  const rows = 11;
  const rowOff = 2;
  const colOff = 0;
  c.emptyGrid(x0, y0, cols, rows, p, sq, 2.4, pal.ramp[0]);

  const lit = new Set(text.cells.map(([col, row]) => `${col + colOff},${row + rowOff}`));
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const r = rand();
      const level = r < 0.52 ? 0 : r < 0.8 ? 1 : 2; // keep the backdrop quiet so the name stands out
      if (!level) continue;
      c.rect(x0 + col * p, y0 + row * p, sq, sq, { rx: 2.4, cls: `l${level}`, anim: ['pop', rand() * 0.8] });
    }
  }

  const clipRects = [];
  for (const [col, row] of text.cells) {
    const cx = x0 + (col + colOff) * p;
    const cy = y0 + (row + rowOff) * p;
    clipRects.push(`<rect x="${+cx.toFixed(2)}" y="${+cy.toFixed(2)}" width="${sq}" height="${sq}" rx="2.4"/>`);
    c.rect(cx, cy, sq, sq, { rx: 2.4, cls: 'l4', anim: ['light', 0.9 + (col + colOff) * 0.035] });
  }

  // A soft band of light that sweeps across the lit name squares.
  c.defs.push(
    '<linearGradient id="hd-sheen" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>',
    `<clipPath id="hd-name">${clipRects.join('')}</clipPath>`
  );
  const nameW = text.cols * p;
  const sweepStart = 0.9 + text.cols * 0.035 + 0.1;
  const sweep = c.sweepClass(sweepStart, 1.3, nameW + 340);
  c.add(
    `<g clip-path="url(#hd-name)"><rect class="${sweep}" x="${+(x0 - 170).toFixed(1)}" y="${+(y0 + rowOff * p).toFixed(1)}" width="150" height="${+(7 * p).toFixed(1)}" fill="url(#hd-sheen)"/></g>`
  );

  // Role and location underneath.
  const gridBottom = y0 + rows * p;
  wrap(cfg.role, 58).forEach((line, i) => {
    c.text(x0, gridBottom + 48 + i * 30, line, { size: 20, anim: ['fade', 2.2 + i * 0.15] });
  });
  const locY = gridBottom + 48 + wrap(cfg.role, 58).length * 30 + 22;
  c.rect(x0, locY - 14, 14, 14, { rx: 3, cls: 'l4', anim: ['pop', 2.6] });
  c.text(x0 + 26, locY, cfg.location, { size: 18, weight: 700, fill: accentText(ctx), ls: 1, anim: ['fade', 2.7] });

  // A "Less ... More" legend, like the contribution graph.
  const lx = W - 44;
  c.text(lx, 394, 'More', { size: 12, fill: pal.muted, anchor: 'end' });
  for (let i = 4; i >= 0; i--) c.rect(lx - 46 - (4 - i) * 17 - 8, 383, 12, 12, { rx: 3, cls: `l${i}` });
  c.text(lx - 46 - 5 * 17 - 6, 394, 'Less', { size: 12, fill: pal.muted, anchor: 'end' });
  return c;
}

/* ------------------------------------------------------------------ 2. about */

export function about(ctx) {
  const { cfg, pal } = ctx;
  const items = cfg.about;
  const rowH = 58;
  const first = 122;
  const h = first + (items.length - 1) * rowH + 54;
  const c = make(ctx, 'about', W, h, `About, as a git log: ${items.map((i) => i.message).join(' ')}`);
  const hot = accentText(ctx);
  const now = new Date();
  const autoDate = `${MONTHS[now.getUTCMonth()]} ${now.getUTCFullYear()}`;

  // Window dots, as squares, and the command being "run".
  [4, 3, 2].forEach((lv, i) => c.rect(36 + i * 22, 30, 12, 12, { rx: 3, cls: `l${lv}` }));
  c.text(124, 42, '$', { size: 17, weight: 700, fill: hot, anim: ['fade', 0.1] });
  c.text(146, 42, 'git log --graph --decorate', { size: 17, fill: pal.muted, anim: ['fade', 0.2] });

  const step = 0.5;
  const t0 = 0.5;
  const lineX = 62;
  // The branch line draws down as the commits appear.
  c.rect(lineX - 1.5, first - 8, 3, (items.length - 1) * rowH + 8, { cls: 'l2', anim: ['grow', t0, (items.length - 1) * step + 0.1] });

  items.forEach((item, i) => {
    const y = first + i * rowH;
    const d = t0 + i * step;
    const head = i === 0;
    c.rect(lineX - 8, y - 14, 16, 16, { rx: 3, cls: head ? 'l4' : 'l3', anim: ['pop', d] });
    c.text(100, y, shortHash(item.message), { size: 15, weight: 700, fill: hot, anim: ['fade', d + 0.1] });
    let msgX = 100 + 7 * charW(15) + 14;
    if (head) {
      c.text(msgX, y, '(HEAD -> main)', { size: 15, weight: 700, fill: hot, anim: ['fade', d + 0.15] });
      msgX += 14 * charW(15) + 14;
    }
    const date = item.date === 'auto' ? autoDate : item.date;
    const dateW = date ? date.length * charW(14) + 24 : 0;
    const avail = W - 40 - msgX - dateW;
    const size = Math.min(15, Math.max(11, avail / (item.message.length * 0.6)));
    c.text(msgX, y, item.message, { size, anim: ['fade', d + 0.2] });
    if (date) c.text(W - 40, y, date, { size: 14, fill: pal.muted, anchor: 'end', anim: ['fade', d + 0.2] });
  });
  return c;
}

/* ------------------------------------------------------------------ 3. stack */

export function stack(ctx) {
  const { cfg, pal } = ctx;
  const items = cfg.stack;
  const perRow = 8;
  const tile = 138;
  const gap = 14;
  const rowsN = Math.ceil(items.length / perRow);
  const x0 = (W - (perRow * tile + (perRow - 1) * gap)) / 2;
  const top = 84;
  const h = top + rowsN * tile + (rowsN - 1) * gap + 40;
  const c = make(ctx, 'stack', W, h, `Tech stack: ${items.map((i) => i.name).join(', ')}`);

  c.text(x0, 50, 'Stack', { size: 24, weight: 700, anim: ['fade', 0] });
  c.text(x0 + 5 * charW(24) + 14, 50, `${items.length} tools`, { size: 15, fill: pal.muted, anim: ['fade', 0.1] });

  items.forEach((item, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const x = x0 + col * (tile + gap);
    const y = top + row * (tile + gap);
    const flip = c.anim('flip', 0.25 + i * 0.12);
    const hot = accentText(ctx);
    // The whole tile is one group so it flips as a unit.
    c.add(`<g class="${flip}">`);
    c.rect(x, y, tile, tile, { rx: 14, fill: pal.ramp[0], stroke: pal.border, sw: 1.5 });
    c.icon(item.icon, x + tile / 2 - 30, y + 24, 60, { fill: hot });
    const lines = item.name.length > 12 ? wrap(item.name, 10) : [item.name];
    lines.forEach((line, li) => {
      c.text(x + tile / 2, y + 104 + li * 16 - (lines.length - 1) * 8, line, { size: 13.5, weight: 700, anchor: 'middle' });
    });
    c.add('</g>');
  });
  return c;
}

/* ------------------------------------------------------------------ 4. stats */

export function stats(ctx) {
  const { pal } = ctx;
  const t = ctx.data.totals;
  const c = make(ctx, 'stats', H, 380, 'GitHub stats: commits, pull requests, issues, stars and repositories');
  const items = [
    ['commits', 'COMMITS'],
    ['prs', 'PRS'],
    ['issues', 'ISSUES'],
    ['stars', 'STARS'],
    ['repos', 'REPOS']
  ];
  const rowsMax = 11;
  const ref = Math.max(1000, ...items.map(([k]) => t[k] || 0));
  const pitch = 19;
  const base = 322;

  c.text(30, 46, 'Stats', { size: 24, weight: 700, anim: ['fade', 0] });
  c.text(30, 68, 'commits: last 12 months. tower height is log scale', { size: 12, fill: pal.muted, anim: ['fade', 0.1] });
  if (ctx.data.sample) c.sampleBadge(H - 30, 34);

  const slot = (H - 60) / items.length;
  items.forEach(([key, label], i) => {
    const n = t[key] || 0;
    const blocks = n <= 0 ? 0 : Math.max(1, Math.round((rowsMax * Math.log(1 + n)) / Math.log(1 + ref)));
    const cx = 30 + (i + 0.5) * slot;
    const x0 = cx - 27;
    c.emptyGrid(x0, base - (rowsMax * pitch - 3), 3, rowsMax, pitch, 16, 3, pal.ramp[0]);
    for (let r = 0; r < blocks; r++) {
      const lv = r < 4 ? 2 : r < 8 ? 3 : 4;
      for (let k = 0; k < 3; k++) {
        c.rect(x0 + k * pitch, base - 16 - r * pitch, 16, 16, { rx: 3, cls: `l${lv}`, anim: ['drop', i * 0.22 + r * 0.07 + k * 0.03] });
      }
    }
    const topY = base - Math.max(blocks, 0) * pitch;
    const nd = i * 0.22 + blocks * 0.07 + 0.3;
    c.rect(cx - 30, topY - 34, 60, 27, { rx: 5, fill: pal.card, anim: ['fade', nd] });
    c.text(cx, topY - 12, fmt(n), { size: 20, weight: 700, anchor: 'middle', fill: accentText(ctx), anim: ['fade', nd] });
    c.text(cx, base + 28, label, { size: 12, weight: 700, anchor: 'middle', fill: pal.muted, ls: 1, anim: ['fade', i * 0.22] });
  });
  return c;
}

/* ------------------------------------------------------------------ 5. languages */

function allocate(parts) {
  const total = parts.reduce((n, p) => n + p.size, 0);
  if (!total) return parts.map((p) => ({ ...p, pct: 0, squares: 0 }));
  const exact = parts.map((p) => (p.size / total) * 100);
  const squares = exact.map(Math.floor);
  let left = 100 - squares.reduce((a, b) => a + b, 0);
  exact
    .map((v, i) => [v - Math.floor(v), i])
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (left > 0) {
        squares[i]++;
        left--;
      }
    });
  return parts.map((p, i) => ({ ...p, pct: exact[i], squares: squares[i] }));
}

export function languages(ctx) {
  const { pal } = ctx;
  const sorted = [...ctx.data.languages].filter((l) => l.size > 0).sort((a, b) => b.size - a.size);
  const top = sorted.slice(0, 5);
  const rest = sorted.slice(5).reduce((n, l) => n + l.size, 0);
  const parts = allocate(rest > 0 ? [...top, { name: 'Other', size: rest }] : top);
  const c = make(ctx, 'languages', H, 380, `Languages by code size: ${parts.map((p) => `${p.name} ${p.pct.toFixed(1)}%`).join(', ')}`);

  c.text(30, 46, 'Languages', { size: 24, weight: 700, anim: ['fade', 0] });
  c.text(30, 68, 'each square is 1% of code', { size: 12, fill: pal.muted, anim: ['fade', 0.1] });
  if (ctx.data.sample) c.sampleBadge(H - 30, 34);

  const gx = 30;
  const gy = 92;
  const gp = 25.5;
  const gs = 22;
  c.emptyGrid(gx, gy, 10, 10, gp, gs, 4, pal.ramp[0]);
  const colors = [pal.ramp[4], pal.ramp[3], pal.ramp[2], pal.ramp[1]];
  const colorFor = (i, p) => (p.name === 'Other' ? pal.muted : colors[Math.min(i, 3)]);
  let n = 0;
  parts.forEach((p, pi) => {
    for (let k = 0; k < p.squares; k++, n++) {
      c.rect(gx + (n % 10) * gp, gy + Math.floor(n / 10) * gp, gs, gs, { rx: 4, fill: colorFor(pi, p), anim: ['pop', n * 0.018] });
    }
  });

  // Legend
  parts.forEach((p, i) => {
    const y = 112 + i * 38;
    const d = 0.3 + i * 0.2;
    c.rect(330, y - 14, 18, 18, { rx: 4, fill: colorFor(i, p), anim: ['pop', d] });
    c.text(358, y, p.name, { size: 16, weight: 700, anim: ['fade', d] });
    c.text(H - 30, y, `${p.pct.toFixed(1)}%`, { size: 16, fill: pal.muted, anchor: 'end', anim: ['fade', d] });
  });
  if (!parts.length) c.text(330, 120, 'No language data yet', { size: 15, fill: pal.muted });
  return c;
}

/* ------------------------------------------------------------------ 6. streak */

export function computeStreaks(weeks) {
  const days = weeks.flat();
  let best = { len: 0, start: 0, end: -1 };
  let run = 0;
  days.forEach((d, i) => {
    run = d.count > 0 ? run + 1 : 0;
    if (run > best.len) best = { len: run, start: i - run + 1, end: i };
  });
  // Current streak: today may still be empty, so count back from yesterday in that case.
  let end = days.length - 1;
  if (end >= 0 && days[end].count === 0) end--;
  let len = 0;
  for (let i = end; i >= 0 && days[i].count > 0; i--) len++;
  return { days, best, current: { len, start: end - len + 1, end } };
}

export function streak(ctx) {
  const { pal } = ctx;
  const weeks = ctx.data.calendar.weeks;
  const total = ctx.data.calendar.total;
  const { days, best, current } = computeStreaks(weeks);
  const c = make(ctx, 'streak', W, 296, `Contribution graph for the last year: ${fmt(total)} contributions, current streak ${current.len} days, longest streak ${best.len} days`);

  c.text(40, 46, 'Contributions', { size: 24, weight: 700, anim: ['fade', 0] });
  c.text(40 + 14 * charW(24) + 14, 46, 'last 12 months', { size: 15, fill: pal.muted, anim: ['fade', 0.1] });
  if (ctx.data.sample) c.sampleBadge(W - 40, 34);

  const gx = 80;
  const gy = 100;
  const pitch = 14;
  const size = 11.4;
  const cols = weeks.length;
  c.emptyGrid(gx, gy, cols, 7, pitch, size, 2.6, pal.ramp[0]);
  ['Mon', 'Wed', 'Fri'].forEach((d, i) => c.text(40, gy + (1 + i * 2) * pitch + 9.5, d, { size: 10, fill: pal.muted }));

  // Month labels
  let lastMonth = -1;
  let lastCol = -10;
  weeks.forEach((wk, col) => {
    const m = Number(wk[0].date.slice(5, 7)) - 1;
    if (m !== lastMonth && col - lastCol >= 3) {
      c.text(gx + col * pitch, gy - 12, MONTHS[m], { size: 11, fill: pal.muted });
      lastCol = col;
    }
    lastMonth = m;
  });

  const pos = new Map();
  weeks.forEach((wk, col) =>
    wk.forEach((d) => {
      const row = dayOfWeek(d.date);
      pos.set(d.date, [gx + col * pitch, gy + row * pitch, col]);
      if (d.count > 0) c.rect(gx + col * pitch, gy + row * pitch, size, size, { rx: 2.6, cls: `l${Math.max(1, Math.min(4, d.level))}`, anim: ['pop', col * 0.028] });
    })
  );

  // The longest streak lights up one day at a time.
  if (best.len > 0) {
    const spread = Math.min(2.6, best.len * 0.06);
    for (let k = 0; k < best.len; k++) {
      const d = days[best.start + k];
      const [x, y] = pos.get(d.date);
      c.rect(x, y, size, size, { rx: 2.6, cls: 'l4', stroke: pal.text, sw: 1.3, anim: ['light', 1.9 + (k / best.len) * spread] });
    }
  }

  // Legend and caption under the graph
  const ly = gy + 7 * pitch + 30;
  c.text(gx, ly + 10, 'Less', { size: 11, fill: pal.muted });
  for (let i = 0; i < 5; i++) c.rect(gx + 38 + i * 16, ly, 12, 12, { rx: 3, cls: `l${i}` });
  c.text(gx + 38 + 5 * 16 + 4, ly + 10, 'More', { size: 11, fill: pal.muted });
  c.rect(gx + 250, ly, 12, 12, { rx: 3, cls: 'l4', stroke: pal.text, sw: 1.3 });
  c.text(gx + 270, ly + 10, 'longest streak', { size: 11, fill: pal.muted });

  // Numbers beside the graph
  const first = days[0].date;
  const last = days[days.length - 1].date;
  const hot = accentText(ctx);
  const rangeText = (a, b) => (a === b ? fmtDate(a) : `${fmtDate(a)} - ${fmtDate(b)}`);
  const blocks = [
    ['TOTAL CONTRIBUTIONS', fmt(total), rangeText(first, last)],
    ['CURRENT STREAK', `${current.len} ${current.len === 1 ? 'day' : 'days'}`, current.len ? rangeText(days[current.start].date, days[current.end].date) : 'No active streak'],
    ['LONGEST STREAK', `${best.len} ${best.len === 1 ? 'day' : 'days'}`, best.len ? rangeText(days[best.start].date, days[best.end].date) : 'No streak yet']
  ];
  const bx = 900;
  blocks.forEach(([label, value, dates], i) => {
    const y = 94 + i * 66;
    const d = 0.6 + i * 0.35;
    c.rect(bx - 22, y - 12, 4, 56, { rx: 2, cls: i === 2 ? 'l4' : i === 1 ? 'l3' : 'l2', anim: ['fade', d] });
    c.text(bx, y, label, { size: 12, weight: 700, fill: pal.muted, ls: 1, anim: ['fade', d] });
    c.text(bx, y + 28, value, { size: 28, weight: 700, fill: hot, anim: ['fade', d + 0.1] });
    c.text(bx, y + 46, dates, { size: 13, fill: pal.muted, anim: ['fade', d + 0.2] });
  });
  return c;
}

/* ------------------------------------------------------------------ 7. projects */

export function projectsHeading(ctx) {
  const { cfg, pal } = ctx;
  const c = make(ctx, 'projects-heading', W, 112, 'Projects', 'projects-heading');
  c.text(40, 60, 'Projects', { size: 36, weight: 700, anim: ['fade', 0] });
  c.text(40, 88, '$ ls ~/projects', { size: 16, fill: pal.muted, anim: ['fade', 0.15] });
  const n = cfg.projects.length;
  for (let i = 0; i < n; i++) {
    c.rect(W - 40 - (n - i) * 34 + 6, 40, 26, 26, { rx: 5, cls: `l${Math.min(4, i + 1)}`, anim: ['pop', 0.2 + i * 0.15] });
  }
  c.text(W - 40, 92, `${n} repositories`, { size: 14, fill: pal.muted, anchor: 'end', anim: ['fade', 0.5] });
  return c;
}

export function project(ctx, p, index) {
  const { cfg, pal } = ctx;
  const id = `project-${index + 1}`;
  const c = make(ctx, id, H, 240, `${p.name}. ${p.description} Language: ${p.language}. Tags: ${p.tags.join(', ')}`, 'project');
  const rand = rng(`project-${index}`);

  // Mini contribution-style grid in the corner
  for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 4; k++) {
      const lv = 1 + Math.floor(rand() * 4);
      c.rect(H - 36 - (4 - k) * 14, 28 + r * 14, 11, 11, { rx: 2.6, cls: `l${lv}`, anim: ['pop', 0.1 + (k + r) * 0.08] });
    }
  }

  const nameSize = Math.min(22, 440 / (p.name.length * 0.6));
  c.text(30, 58, p.name, { size: nameSize, weight: 700, anim: ['fade', 0.1] });
  wrap(p.description, 56).slice(0, 3).forEach((line, i) => c.text(30, 98 + i * 24, line, { size: 15, fill: pal.text, anim: ['fade', 0.3 + i * 0.12] }));

  // Tags
  let x = 30;
  p.tags.forEach((tag, i) => {
    const w = tag.length * charW(12.5) + 22;
    const d = 0.7 + i * 0.12;
    c.rect(x, 160, w, 28, { rx: 5, fill: pal.ramp[0], stroke: pal.border, sw: 1.2, anim: ['pop', d] });
    c.text(x + w / 2, 179, tag, { size: 12.5, weight: 700, anchor: 'middle', fill: accentText(ctx), anim: ['fade', d + 0.05] });
    x += w + 10;
  });

  // Language dot (a square, like everything else)
  const color = cfg.languageColors?.[p.language] || pal.ramp[3];
  c.rect(30, 208, 13, 13, { rx: 3, fill: color, anim: ['pop', 1.0] });
  c.text(52, 220, p.language, { size: 14, fill: pal.muted, anim: ['fade', 1.05] });
  return c;
}

/* ------------------------------------------------------------------ 8. links */

export function linkButton(ctx, link, index) {
  const { pal } = ctx;
  const c = make(ctx, `link-${index + 1}`, 300, 92, `${link.label}: ${link.handle}`, 'link');
  c.rect(18, 18, 56, 56, { rx: 10, fill: pal.ramp[0], stroke: pal.border, sw: 1.5, anim: ['pop', 0.05 + index * 0.1] });
  c.icon(link.icon, 32, 32, 28, { fill: accentText(ctx), anim: ['pop', 0.2 + index * 0.1] });
  c.text(92, 42, link.label, { size: 22, weight: 700, anim: ['fade', 0.2 + index * 0.1] });
  const size = Math.min(13, 175 / (link.handle.length * 0.6));
  c.text(92, 64, link.handle, { size, fill: pal.muted, anim: ['fade', 0.3 + index * 0.1] });
  for (let k = 0; k < 3; k++) c.rect(300 - 30, 20 + k * 20, 11, 11, { rx: 2.4, cls: `l${k + 2}`, anim: ['pop', 0.4 + k * 0.1 + index * 0.1] });
  return c;
}

/* ------------------------------------------------------------------ 9. footer */

export function footer(ctx) {
  const { cfg, pal } = ctx;
  const c = make(ctx, 'footer', W, 168, 'git push origin main. Everything up-to-date.');
  const hot = accentText(ctx);
  c.text(40, 52, '$', { size: 22, weight: 700, fill: hot, anim: ['fade', 0.1] });
  [...'git push origin main'].forEach((ch, i) => {
    c.text(40 + (2 + i) * charW(22), 52, ch, { size: 22, anim: ['fade', 0.3 + i * 0.05] });
  });

  const n = 50;
  const start = 1.5;
  c.emptyGrid(40, 80, n, 1, 18, 14, 3, pal.ramp[0]);
  for (let i = 0; i < n; i++) {
    const lv = 1 + Math.min(3, Math.floor((i / n) * 4));
    c.rect(40 + i * 18, 80, 14, 14, { rx: 3, cls: `l${lv}`, anim: ['pop', start + i * 0.035] });
  }
  c.text(40 + n * 18 + 4, 92, '100%', { size: 15, weight: 700, fill: pal.muted, anim: ['fade', start + n * 0.035] });

  c.text(40, 138, 'Everything up-to-date', { size: 22, weight: 700, fill: hot, anim: ['fade', start + n * 0.035 + 0.2] });
  if (cfg.credit) c.text(W - 40, 138, cfg.credit, { size: 13, fill: pal.muted, anchor: 'end', anim: ['fade', start + n * 0.035 + 0.4] });
  return c;
}
