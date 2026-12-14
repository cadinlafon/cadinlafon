// Shared CodeForge design tokens and SVG helpers.
// Every SVG here is static markup plus CSS/SMIL animation: no scripts, no external
// fonts or images, so GitHub's image proxy renders them as-is.

export const C = {
  bg: '#050814',
  panel: '#0a1024',
  panel2: '#0d1530',
  border: '#1c2b52',
  blue: '#2f81f7',
  cyan: '#22d3ee',
  sky: '#38bdf8',
  violet: '#818cf8',
  green: '#34d399',
  amber: '#fbbf24',
  text: '#e6edf7',
  muted: '#8b9bb4',
  dim: '#55658a',
};

export const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
export const MONO = "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace";
// Monospace glyphs are ~0.6em wide in all of the fonts above.
export const MONO_W = 0.6;

export const STATUS = {
  active: { label: C.cyan, bg: '#0b2a3a' },
  released: { label: C.green, bg: '#0b2e26' },
  open: { label: C.sky, bg: '#0c2340' },
  dev: { label: C.amber, bg: '#33260a' },
  proto: { label: C.violet, bg: '#1e1f45' },
  iterating: { label: C.sky, bg: '#0c2340' },
  exploring: { label: C.violet, bg: '#1e1f45' },
};

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const r1 = (n) => Math.round(n * 10) / 10;

// Common <defs>: brand gradient, glow filter, grid pattern.
export function defs(id = 'cf') {
  return `<defs>
    <linearGradient id="${id}-brand" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.blue}"/><stop offset="1" stop-color="${C.cyan}"/>
    </linearGradient>
    <linearGradient id="${id}-panel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.panel2}"/><stop offset="1" stop-color="${C.bg}"/>
    </linearGradient>
    <pattern id="${id}-grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M24 0H0V24" fill="none" stroke="${C.border}" stroke-width="0.6" opacity="0.45"/>
    </pattern>
    <filter id="${id}-glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="6" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>`;
}

export function frame(w, h, id, body, { title, grid = true } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img"${
    title ? ` aria-label="${esc(title)}"` : ''
  }>
${title ? `<title>${esc(title)}</title>` : ''}
${defs(id)}
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="16" fill="url(#${id}-panel)" stroke="${C.border}"/>
${grid ? `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="16" fill="url(#${id}-grid)" opacity="0.5"/>` : ''}
${body}
</svg>
`;
}

// Monogram tile used for projects and the tech stack.
export function tile(x, y, size, text, color, { glow = false, id = 'cf' } = {}) {
  const fs = size * 0.4;
  return `<g transform="translate(${x} ${y})">
    <rect width="${size}" height="${size}" rx="${size * 0.24}" fill="${color}" fill-opacity="0.12" stroke="${color}" stroke-opacity="0.55"/>
    <text x="${size / 2}" y="${size / 2 + fs * 0.36}" text-anchor="middle" font-family="${MONO}" font-size="${fs}" font-weight="700" fill="${color}"${
      glow ? ` filter="url(#${id}-glow)"` : ''
    }>${esc(text)}</text>
  </g>`;
}

export function wrap(text, maxChars, maxLines = 3) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars && line) {
      lines.push(line);
      line = w;
    } else line = (line + ' ' + w).trim();
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = kept[maxLines - 1].replace(/[\s,.;:]*$/, '') + '…';
    return kept;
  }
  return lines;
}
