#!/usr/bin/env node
// Builds the CodeForge SVGs that come from data/profile.json (no network needed):
//   assets/typing.svg, assets/terminal.svg, assets/stack.svg, assets/journey.svg,
//   assets/projects/<slug>.svg, and the PROJECTS block in README.md.
// Run: node scripts/build-static.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { C, SANS, MONO, MONO_W, STATUS, esc, r1, frame, tile, wrap } from './lib/svg.mjs';
import { replaceBlock } from './lib/readme.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(ROOT, 'data/profile.json'), 'utf8'));
const out = (p, s) => {
  mkdirSync(dirname(join(ROOT, p)), { recursive: true });
  writeFileSync(join(ROOT, p), s);
  console.log('wrote', p);
};

// ---------- typing.svg ----------------------------------------------------
function typing(phrases) {
  const W = 880, H = 64, fs = 28, cw = fs * MONO_W;
  const TYPE = 0.075, HOLD = 1.9, DEL = 0.035, GAP = 0.4;
  let t = 0;
  const slots = phrases.map((p) => {
    const n = p.length, x0 = r1((W - n * cw) / 2);
    const s = { p, n, x0, start: t };
    t += n * TYPE + HOLD + n * DEL + GAP;
    return s;
  });
  const T = t;
  const kt = (frames) => {
    // frames: [[time, value]] -> SMIL discrete values/keyTimes over [0,T]
    const f = [[0, frames[0][0] === 0 ? frames[0][1] : 0], ...frames.filter(([tt]) => tt > 0)];
    return {
      values: f.map(([, v]) => v).join(';'),
      keyTimes: f.map(([tt]) => (tt / T).toFixed(5)).join(';'),
    };
  };
  const cursorFrames = [];
  const texts = slots.map((s, i) => {
    const fr = [];
    for (let k = 0; k <= s.n; k++) fr.push([s.start + k * TYPE, r1(k * cw)]);
    const delStart = s.start + s.n * TYPE + HOLD;
    for (let k = 1; k <= s.n; k++) fr.push([delStart + k * DEL, r1((s.n - k) * cw)]);
    fr.forEach(([tt, w]) => cursorFrames.push([tt, r1(s.x0 + w)]));
    const { values, keyTimes } = kt(fr);
    const xs = Array.from({ length: s.n }, (_, k) => r1(s.x0 + k * cw)).join(' ');
    return `<clipPath id="c${i}"><rect x="${s.x0}" y="0" height="${H}" width="0">
      <animate attributeName="width" dur="${T.toFixed(2)}s" repeatCount="indefinite" calcMode="discrete" values="${values}" keyTimes="${keyTimes}"/>
    </rect></clipPath>
    <text clip-path="url(#c${i})" x="${xs}" y="42" font-family="${MONO}" font-size="${fs}" font-weight="600" fill="url(#tg)">${esc(s.p)}</text>`;
  });
  cursorFrames.sort((a, b) => a[0] - b[0]);
  const { values, keyTimes } = kt(cursorFrames);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(
    phrases.join(' · ')
  )}">
<title>${esc(phrases.join(' · '))}</title>
<defs><linearGradient id="tg" gradientUnits="userSpaceOnUse" x1="200" y1="0" x2="680" y2="0">
  <stop offset="0" stop-color="${C.blue}"/><stop offset="1" stop-color="${C.cyan}"/></linearGradient></defs>
${texts.join('\n')}
<rect y="16" width="3" height="34" rx="1.5" fill="${C.cyan}" x="${slots[0].x0}">
  <animate attributeName="x" dur="${T.toFixed(2)}s" repeatCount="indefinite" calcMode="discrete" values="${values}" keyTimes="${keyTimes}"/>
  <animate attributeName="opacity" dur="1s" repeatCount="indefinite" calcMode="discrete" values="1;0" keyTimes="0;0.5"/>
</rect>
</svg>
`;
}

// ---------- project cards -------------------------------------------------
const ACCENTS = [C.cyan, C.sky, C.blue, C.violet];
function card(p, i) {
  const W = 480, H = 250, id = 'p';
  const accent = ACCENTS[i % ACCENTS.length];
  const st = STATUS[p.statusKind] || STATUS.active;
  const pillW = r1(p.status.length * 12 * MONO_W + 24);
  const pillX = W - 28 - pillW;
  const avail = pillX - 100 - 14;
  const nameFs = Math.min(26, r1(avail / (p.name.length * 0.6)));
  const desc = wrap(p.description, 50, 3)
    .map((l, k) => `<text x="28" y="${128 + k * 23}" font-family="${SANS}" font-size="15.5" fill="#c3cee0">${esc(l)}</text>`)
    .join('\n');
  let cx = 28;
  const chips = [];
  for (const s of p.stack) {
    const w = r1(s.length * 12.5 * MONO_W + 20);
    if (cx + w > W - 28) break;
    chips.push(`<g transform="translate(${cx} 196)"><rect width="${w}" height="26" rx="13" fill="${C.panel}" stroke="${C.border}"/>
      <text x="${w / 2}" y="17.5" text-anchor="middle" font-family="${MONO}" font-size="12.5" fill="${C.muted}">${esc(s)}</text></g>`);
    cx += w + 8;
  }
  const delay = (i * 0.9).toFixed(1);
  const body = `
<style>
  .sweep{animation:sweep 7s ease-in-out ${delay}s infinite}
  @keyframes sweep{0%{transform:translateX(-160px);opacity:0}10%{opacity:1}60%{transform:translateX(${W}px);opacity:1}61%,100%{opacity:0}}
  .pulse{animation:pulse 3.2s ease-in-out infinite}
  @keyframes pulse{0%,100%{opacity:.35}50%{opacity:.9}}
</style>
<clipPath id="pc"><rect width="${W}" height="${H}" rx="16"/></clipPath>
<g clip-path="url(#pc)"><rect class="sweep" x="0" y="0" width="160" height="2" fill="url(#${id}-brand)"/></g>
<circle class="pulse" cx="56" cy="56" r="34" fill="${accent}" opacity="0.4" filter="url(#${id}-glow)" fill-opacity="0.18"/>
${tile(28, 28, 56, p.mark, accent, { id })}
<text x="100" y="58" font-family="${SANS}" font-size="${nameFs}" font-weight="700" fill="${C.text}">${esc(p.name)}</text>
<text x="100" y="80" font-family="${MONO}" font-size="12.5" fill="${C.dim}">${esc(data.username + '/' + p.repo)}</text>
<g transform="translate(${pillX} 34)"><rect width="${pillW}" height="24" rx="12" fill="${st.bg}" stroke="${st.label}" stroke-opacity="0.5"/>
  <circle cx="13" cy="12" r="3.5" fill="${st.label}" class="pulse"/>
  <text x="${r1(pillW / 2 + 5)}" y="16.5" text-anchor="middle" font-family="${MONO}" font-size="12" fill="${st.label}">${esc(p.status)}</text></g>
${desc}
${chips.join('\n')}`;
  return frame(W, H, id, body, { title: `${p.name}: ${p.description}` });
}

// ---------- terminal.svg ($ currently_building) ---------------------------
function terminal(rows) {
  const W = 880, top = 92, lh = 36, H = top + rows.length * lh + 70, id = 't';
  const lines = rows
    .map((r, i) => {
      const st = STATUS[r.status] || STATUS.active;
      const y = top + i * lh;
      const begin = (0.9 + i * 0.35).toFixed(2);
      return `<g opacity="0"><animate attributeName="opacity" from="0" to="1" begin="${begin}s" dur="0.3s" fill="freeze"/>
  <text x="36" y="${y}" font-family="${MONO}" font-size="15" fill="${C.cyan}">▸</text>
  <text x="60" y="${y}" font-family="${MONO}" font-size="15" font-weight="700" fill="${C.text}">${esc(r.name)}</text>
  <text x="300" y="${y}" font-family="${MONO}" font-size="14" fill="${C.muted}">${esc(r.note)}</text>
  <text x="${W - 36}" y="${y}" text-anchor="end" font-family="${MONO}" font-size="13.5" fill="${st.label}">[${esc(r.status)}]</text></g>`;
    })
    .join('\n');
  const endY = top + rows.length * lh + 18;
  const cmd = '$ currently_building';
  const body = `
<rect x="0.5" y="0.5" width="${W - 1}" height="40" rx="16" fill="${C.panel}"/>
<rect x="0.5" y="24" width="${W - 1}" height="17" fill="${C.panel}"/>
<line x1="0" y1="40.5" x2="${W}" y2="40.5" stroke="${C.border}"/>
<circle cx="26" cy="20" r="6" fill="#ff5f57"/><circle cx="46" cy="20" r="6" fill="#febc2e"/><circle cx="66" cy="20" r="6" fill="#28c840"/>
<text x="${W / 2}" y="25" text-anchor="middle" font-family="${MONO}" font-size="12.5" fill="${C.dim}">cadin@codeforge: ~</text>
<clipPath id="tc"><rect x="34" y="40" height="40" width="0"><animate attributeName="width" from="0" to="${r1(
    cmd.length * 15 * MONO_W + 4
  )}" dur="0.7s" fill="freeze" calcMode="discrete" values="${Array.from({ length: cmd.length + 1 }, (_, k) => r1(k * 15 * MONO_W)).join(';')}"/></rect></clipPath>
<text clip-path="url(#tc)" x="36" y="66" font-family="${MONO}" font-size="15" fill="${C.green}">${esc(cmd)}</text>
${lines}
<g opacity="0"><animate attributeName="opacity" to="1" begin="${(1 + rows.length * 0.35).toFixed(2)}s" dur="0.2s" fill="freeze"/>
  <text x="36" y="${endY}" font-family="${MONO}" font-size="15" fill="${C.green}">$</text>
  <rect x="52" y="${endY - 14}" width="9" height="18" fill="${C.cyan}">
    <animate attributeName="opacity" dur="1s" repeatCount="indefinite" calcMode="discrete" values="1;0" keyTimes="0;0.5"/></rect></g>`;
  return frame(W, H, id, body, {
    title: '$ currently_building — ' + rows.map((r) => `${r.name}: ${r.note} (${r.status})`).join('; '),
    grid: false,
  });
}

// ---------- stack.svg ------------------------------------------------------
function stack(groups) {
  const W = 880, colW = (W - 40) / groups.length, rowH = 44, id = 's';
  const maxItems = Math.max(...groups.map((g) => g.items.length));
  const H = 78 + maxItems * rowH + 16;
  const cols = groups
    .map((g, gi) => {
      const x = 20 + gi * colW;
      const items = g.items
        .map(([label, mark, color], k) => {
          const y = 66 + k * rowH;
          return `<g opacity="0"><animate attributeName="opacity" to="1" begin="${(0.15 * gi + 0.07 * k).toFixed(2)}s" dur="0.4s" fill="freeze"/>
    ${tile(x + 14, y, 32, mark, color, { id })}
    <text x="${x + 56}" y="${y + 21}" font-family="${SANS}" font-size="14.5" fill="${C.text}">${esc(label)}</text></g>`;
        })
        .join('\n');
      return `<text x="${x + 14}" y="44" font-family="${MONO}" font-size="12.5" font-weight="700" letter-spacing="1.5" fill="${C.cyan}">${esc(
        g.group.toUpperCase()
      )}</text>
  <rect x="${x + 14}" y="52" width="${colW - 28}" height="1.5" fill="url(#${id}-brand)" opacity="0.6"/>
  ${gi ? `<line x1="${x}" y1="28" x2="${x}" y2="${H - 20}" stroke="${C.border}"/>` : ''}
  ${items}`;
    })
    .join('\n');
  return frame(W, H, id, cols, {
    title: 'Tech stack — ' + groups.map((g) => `${g.group}: ${g.items.map((i) => i[0]).join(', ')}`).join('; '),
  });
}

// ---------- journey.svg ----------------------------------------------------
function journey(items) {
  const W = 880, top = 46, step = 62, H = top + items.length * step, id = 'j', lx = 156;
  const rows = items
    .map((it, i) => {
      const y = top + i * step;
      const last = i === items.length - 1;
      return `<g opacity="0"><animate attributeName="opacity" to="1" begin="${(0.12 * i).toFixed(2)}s" dur="0.4s" fill="freeze"/>
  <text x="${lx - 26}" y="${y + 5}" text-anchor="end" font-family="${MONO}" font-size="13.5" fill="${C.muted}">${esc(it.date)}</text>
  ${last ? `<circle cx="${lx}" cy="${y}" r="12" fill="${C.cyan}" opacity="0.25"><animate attributeName="r" values="7;14;7" dur="2.4s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.45;0;0.45" dur="2.4s" repeatCount="indefinite"/></circle>` : ''}
  <circle cx="${lx}" cy="${y}" r="6.5" fill="${C.bg}" stroke="${last ? C.cyan : C.blue}" stroke-width="2.5"/>
  <text x="${lx + 26}" y="${y + 1}" font-family="${SANS}" font-size="16.5" font-weight="700" fill="${C.text}">${esc(it.title)}</text>
  <text x="${lx + 26}" y="${y + 22}" font-family="${SANS}" font-size="13.5" fill="${C.muted}">${esc(it.detail)}</text></g>`;
    })
    .join('\n');
  const body = `<rect x="${lx - 1}" y="${top}" width="2" height="${(items.length - 1) * step}" fill="url(#jl)"/>
<defs><linearGradient id="jl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.blue}" stop-opacity="0.3"/><stop offset="1" stop-color="${C.cyan}"/></linearGradient></defs>
${rows}`;
  return frame(W, H + 10, id, body, {
    title: 'Developer journey — ' + items.map((i) => `${i.date}: ${i.title}`).join('; '),
    grid: false,
  });
}

// ---------- write everything ----------------------------------------------
out('assets/typing.svg', typing(data.typing));
out('assets/terminal.svg', terminal(data.building));
out('assets/stack.svg', stack(data.stack));
out('assets/journey.svg', journey(data.journey));

const slugs = new Set(data.projects.map((p) => p.slug + '.svg'));
mkdirSync(join(ROOT, 'assets/projects'), { recursive: true });
for (const f of readdirSync(join(ROOT, 'assets/projects')))
  if (f.endsWith('.svg') && !slugs.has(f)) unlinkSync(join(ROOT, 'assets/projects', f)); // drop removed projects
data.projects.forEach((p, i) => out(`assets/projects/${p.slug}.svg`, card(p, i)));

const gh = (r) => `https://github.com/${data.username}/${r}`;
const cards = data.projects
  .map((p) => `<a href="${gh(p.repo)}"><img src="assets/projects/${p.slug}.svg" width="49%" alt="${esc(p.name)}: ${esc(p.description)}"></a>`)
  .join('\n');
const live = data.projects
  .filter((p) => p.demo)
  .map((p) => `<a href="${p.demo}">${esc(p.demoLabel ? `${p.name} (${p.demoLabel})` : p.name)}</a>`)
  .join(' · ');
const block = `<p align="center">
${cards}
</p>

<p align="center"><sub><b>LIVE</b> &nbsp; ${live}</sub></p>`;
replaceBlock(join(ROOT, 'README.md'), 'PROJECTS', block);
