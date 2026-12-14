#!/usr/bin/env node
// Pulls real numbers from the GitHub GraphQL API and renders:
//   assets/generated/stats.svg      stars, repos, followers, contributions, commits, streaks
//   assets/generated/languages.svg  most-used languages (bytes, own public non-fork repos)
//   assets/generated/activity.svg   weekly contribution graph for the last year
// and refreshes the LATEST, SPOTLIGHT and QUOTE blocks in README.md.
//
// Token: GITHUB_TOKEN (the Actions token is enough), else `gh auth token` locally.
// If the API call fails, nothing is overwritten: the last good files stay in place.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { C, SANS, MONO, esc, r1, frame } from './lib/svg.mjs';
import { replaceBlock } from './lib/readme.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(ROOT, 'data/profile.json'), 'utf8'));
const USER = data.username;
const README = join(ROOT, 'README.md');
const out = (p, s) => {
  mkdirSync(dirname(join(ROOT, p)), { recursive: true });
  writeFileSync(join(ROOT, p), s);
  console.log('wrote', p);
};

// ---------- daily rotation (no API needed) --------------------------------
const now = new Date();
const day = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 864e5);
const pick = data.projects[day % data.projects.length];
const quote = data.quotes[day % data.quotes.length];
replaceBlock(
  README,
  'SPOTLIGHT',
  `<p align="center"><sub><b>PROJECT OF THE DAY</b></sub><br><a href="https://github.com/${USER}/${pick.repo}"><b>${esc(pick.name)}</b></a> — ${esc(
    pick.description
  )}</p>`
);
replaceBlock(README, 'QUOTE', `<p align="center"><i>“${esc(quote)}”</i></p>`);

// ---------- GitHub data ----------------------------------------------------
function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  try {
    return execSync('gh auth token', { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

const QUERY = `query($login:String!){
  user(login:$login){
    followers{totalCount}
    publicRepos: repositories(privacy:PUBLIC, ownerAffiliations:OWNER){totalCount}
    repos: repositories(first:100, privacy:PUBLIC, ownerAffiliations:OWNER, isFork:false, orderBy:{field:PUSHED_AT, direction:DESC}){
      nodes{
        name url stargazerCount
        languages(first:10, orderBy:{field:SIZE, direction:DESC}){edges{size node{name color}}}
        latestRelease{name tagName publishedAt url}
        defaultBranchRef{target{... on Commit{history(first:5){nodes{messageHeadline committedDate url author{user{login}}}}}}}
      }
    }
    contributionsCollection{
      totalCommitContributions
      contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}
    }
  }
}`;

async function fetchUser() {
  const t = token();
  if (!t) throw new Error('no GitHub token (set GITHUB_TOKEN or sign in with gh)');
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${t}`, 'content-type': 'application/json', 'user-agent': 'codeforge-profile' },
    body: JSON.stringify({ query: QUERY, variables: { login: USER } }),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const j = await res.json();
  if (j.errors) throw new Error(j.errors.map((e) => e.message).join('; '));
  return j.data.user;
}

const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: data.timezone });
const stamp = () => `Updated ${fmtDate(now)} · live data from the GitHub API`;

// ---------- stats.svg ------------------------------------------------------
function streaks(days) {
  const counts = days.map((d) => d.contributionCount);
  let longest = 0, run = 0;
  for (const c of counts) {
    run = c > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let i = counts.length - 1;
  if (counts[i] === 0) i--; // today may simply not have started yet
  let current = 0;
  while (i >= 0 && counts[i] > 0) current++, i--;
  return { current, longest };
}

function statsSvg(s) {
  const W = 880, H = 270, id = 'st';
  const tiles = [
    ['STARS EARNED', s.stars],
    ['PUBLIC REPOS', s.repos],
    ['FOLLOWERS', s.followers],
    ['CONTRIBUTIONS · 1Y', s.contributions],
    ['COMMITS · 1Y', s.commits],
    ['STREAK · DAYS', s.streak.current, `best ${s.streak.longest}`],
  ];
  const tw = (W - 40 - 2 * 16) / 3, th = 92;
  const body = tiles
    .map(([label, val, sub], i) => {
      const x = 20 + (i % 3) * (tw + 16), y = 22 + Math.floor(i / 3) * (th + 16);
      return `<g opacity="0"><animate attributeName="opacity" to="1" begin="${(i * 0.1).toFixed(1)}s" dur="0.5s" fill="freeze"/>
  <rect x="${x}" y="${y}" width="${r1(tw)}" height="${th}" rx="12" fill="${C.panel}" stroke="${C.border}"/>
  <rect x="${x}" y="${y + 18}" width="3" height="${th - 36}" rx="1.5" fill="url(#${id}-brand)"/>
  <text x="${x + 22}" y="${y + 52}" font-family="${SANS}" font-size="36" font-weight="800" fill="url(#${id}-brand)">${esc(
        Number(val).toLocaleString('en-US')
      )}</text>
  ${sub ? `<text x="${r1(x + tw - 18)}" y="${y + 50}" text-anchor="end" font-family="${MONO}" font-size="12.5" fill="${C.muted}">${esc(sub)}</text>` : ''}
  <text x="${x + 22}" y="${y + 76}" font-family="${MONO}" font-size="12" letter-spacing="1.2" fill="${C.muted}">${esc(label)}</text></g>`;
    })
    .join('\n');
  const foot = `<text x="${W / 2}" y="${H - 18}" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${C.dim}">${esc(stamp())}</text>`;
  return frame(W, H, id, body + foot, {
    title: `GitHub stats: ${s.stars} stars, ${s.repos} public repos, ${s.followers} followers, ${s.contributions} contributions and ${s.commits} commits in the last year, current streak ${s.streak.current} days (best ${s.streak.longest})`,
  });
}

// ---------- languages.svg --------------------------------------------------
function languagesSvg(repos) {
  const totals = new Map();
  for (const r of repos)
    for (const e of r.languages.edges) {
      const cur = totals.get(e.node.name) || { size: 0, color: e.node.color || C.muted };
      cur.size += e.size;
      totals.set(e.node.name, cur);
    }
  const sum = [...totals.values()].reduce((a, b) => a + b.size, 0) || 1;
  let langs = [...totals.entries()].map(([name, v]) => ({ name, ...v, pct: (v.size / sum) * 100 })).sort((a, b) => b.size - a.size);
  if (langs.length > 6) {
    const rest = langs.slice(6).reduce((a, b) => a + b.pct, 0);
    langs = [...langs.slice(0, 6), { name: 'Other', color: C.dim, pct: rest }];
  }
  const W = 880, id = 'lg', bx = 28, bw = W - 56;
  let x = bx;
  const bar = langs
    .map((l) => {
      const w = Math.max((l.pct / 100) * bw, 2);
      const seg = `<rect x="${r1(x)}" y="58" width="${r1(w)}" height="14" fill="${l.color}"/>`;
      x += w;
      return seg;
    })
    .join('');
  const rows = Math.ceil(langs.length / 2);
  const legend = langs
    .map((l, i) => {
      const lx = bx + (i % 2) * (bw / 2 + 6), ly = 108 + Math.floor(i / 2) * 32;
      return `<circle cx="${lx + 6}" cy="${ly - 5}" r="6" fill="${l.color}"/>
  <text x="${lx + 22}" y="${ly}" font-family="${SANS}" font-size="15" fill="${C.text}">${esc(l.name)}</text>
  <text x="${r1(lx + bw / 2 - 20)}" y="${ly}" text-anchor="end" font-family="${MONO}" font-size="13.5" fill="${C.muted}">${l.pct.toFixed(1)}%</text>`;
    })
    .join('\n');
  const H = 108 + rows * 32 + 24;
  const body = `<text x="${bx}" y="40" font-family="${MONO}" font-size="12.5" font-weight="700" letter-spacing="1.5" fill="${C.cyan}">MOST-USED LANGUAGES</text>
<text x="${W - 28}" y="40" text-anchor="end" font-family="${MONO}" font-size="11.5" fill="${C.dim}">by code size · public repos</text>
<clipPath id="lgc"><rect x="${bx}" y="58" width="0" height="14" rx="7"><animate attributeName="width" to="${bw}" dur="1.2s" fill="freeze" calcMode="spline" keySplines="0.2 0.8 0.2 1" keyTimes="0;1" values="0;${bw}"/></rect></clipPath>
<rect x="${bx}" y="58" width="${bw}" height="14" rx="7" fill="${C.panel}"/>
<g clip-path="url(#lgc)">${bar}</g>
${legend}`;
  return frame(W, H, id, body, {
    title: 'Most-used languages: ' + langs.map((l) => `${l.name} ${l.pct.toFixed(1)}%`).join(', '),
  });
}

// ---------- activity.svg ---------------------------------------------------
function activitySvg(cal) {
  const weeks = cal.weeks.map((w) => ({
    start: w.contributionDays[0].date,
    total: w.contributionDays.reduce((a, d) => a + d.contributionCount, 0),
  }));
  const W = 880, H = 290, id = 'ac', px = 52, pr = 24, pt = 70, pb = 46;
  const cw = W - px - pr, ch = H - pt - pb;
  const max = Math.max(...weeks.map((w) => w.total), 1);
  const nice = Math.max(4, Math.ceil(max / 4) * 4);
  const X = (i) => px + (i / (weeks.length - 1)) * cw;
  const Y = (v) => pt + ch - (v / nice) * ch;
  // Smooth line through the weekly points (Catmull-Rom → cubic Bézier).
  const pts = weeks.map((w, i) => [X(i), Y(w.total)]);
  let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, Math.min(pt + ch, p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, Math.min(pt + ch, p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  const area = `${d} L${r1(X(weeks.length - 1))} ${pt + ch} L${px} ${pt + ch} Z`;
  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const v = Math.round(nice * f), y = r1(Y(v));
      return `<line x1="${px}" y1="${y}" x2="${W - pr}" y2="${y}" stroke="${C.border}" stroke-dasharray="${f ? '3 5' : ''}"/>
  <text x="${px - 10}" y="${y + 4}" text-anchor="end" font-family="${MONO}" font-size="11" fill="${C.dim}">${v}</text>`;
    })
    .join('\n');
  let prev = null;
  const months = weeks
    .map((w, i) => {
      const m = new Date(w.start + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
      const show = prev !== null && m !== prev && i < weeks.length - 2; // label each month where it starts
      prev = m;
      return show ? `<text x="${r1(X(i))}" y="${H - 22}" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${C.muted}">${m}</text>` : '';
    })
    .join('');
  const peak = weeks.reduce((a, w, i) => (w.total > weeks[a].total ? i : a), 0);
  const body = `<defs><linearGradient id="acf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.cyan}" stop-opacity="0.35"/><stop offset="1" stop-color="${C.blue}" stop-opacity="0"/></linearGradient></defs>
<style>
  .line{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 2.2s ease-out forwards}
  .fill{opacity:0;animation:fade 1s ease-out 1.2s forwards}
  @keyframes draw{to{stroke-dashoffset:0}} @keyframes fade{to{opacity:1}}
</style>
<text x="28" y="38" font-family="${MONO}" font-size="12.5" font-weight="700" letter-spacing="1.5" fill="${C.cyan}">CONTRIBUTION ACTIVITY</text>
<text x="${W - 28}" y="38" text-anchor="end" font-family="${SANS}" font-size="14" fill="${C.text}"><tspan font-weight="800" fill="${C.cyan}">${cal.totalContributions.toLocaleString(
    'en-US'
  )}</tspan> contributions in the last year · weekly</text>
${grid}
<path class="fill" d="${area}" fill="url(#acf)"/>
<path class="line" d="${d}" pathLength="1" fill="none" stroke="url(#${id}-brand)" stroke-width="2.5" stroke-linecap="round" filter="url(#${id}-glow)"/>
<circle cx="${r1(pts[peak][0])}" cy="${r1(pts[peak][1])}" r="4.5" fill="${C.cyan}" class="fill"/>
<text x="${r1(Math.min(pts[peak][0], W - 140))}" y="${r1(pts[peak][1] - 12)}" font-family="${MONO}" font-size="11" fill="${C.cyan}" class="fill">peak ${weeks[peak].total}/wk</text>
${months}
<text x="${W / 2}" y="${H - 4}" text-anchor="middle" font-family="${MONO}" font-size="10.5" fill="${C.dim}">${esc(stamp())}</text>`;
  return frame(W, H, id, body, {
    title: `Contribution activity: ${cal.totalContributions} contributions in the last year, peak ${weeks[peak].total} in one week`,
  });
}

// ---------- latest commits & releases --------------------------------------
function latestBlock(repos) {
  const commits = [];
  for (const r of repos) {
    if (r.name.toLowerCase() === USER.toLowerCase()) continue; // skip this profile repo's own bot commits
    const c = r.defaultBranchRef?.target?.history?.nodes?.find((n) => n.author?.user?.login?.toLowerCase() === USER.toLowerCase());
    if (c) commits.push({ repo: r.name, ...c });
  }
  commits.sort((a, b) => b.committedDate.localeCompare(a.committedDate));
  const releases = repos
    .filter((r) => r.latestRelease)
    .map((r) => ({ repo: r.name, ...r.latestRelease }))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const c = commits
    .slice(0, 5)
    .map((x) => `<li><a href="${x.url}"><code>${esc(x.repo)}</code></a> ${esc(x.messageHeadline.slice(0, 72))} <sub>· ${fmtDate(x.committedDate)}</sub></li>`)
    .join('\n');
  const rel = releases
    .slice(0, 3)
    .map((x) => `<li><a href="${x.url}"><b>${esc(x.repo)} ${esc(x.tagName)}</b></a> ${x.name && x.name !== x.tagName ? esc(x.name) : ''} <sub>· ${fmtDate(x.publishedAt)}</sub></li>`)
    .join('\n');
  return `<table><tr>
<td valign="top" width="62%"><b>Latest public commits</b>
<ul>
${c || '<li>No public commits yet.</li>'}
</ul></td>
<td valign="top" width="38%"><b>Latest releases</b>
<ul>
${rel || '<li>No releases yet.</li>'}
</ul></td>
</tr></table>
<p align="right"><sub>Refreshed ${fmtDate(now)} by GitHub Actions</sub></p>`;
}

// ---------- run --------------------------------------------------------------
try {
  const u = await fetchUser();
  const repos = u.repos.nodes;
  const days = u.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
  out(
    'assets/generated/stats.svg',
    statsSvg({
      stars: repos.reduce((a, r) => a + r.stargazerCount, 0),
      repos: u.publicRepos.totalCount,
      followers: u.followers.totalCount,
      contributions: u.contributionsCollection.contributionCalendar.totalContributions,
      commits: u.contributionsCollection.totalCommitContributions,
      streak: streaks(days),
    })
  );
  out('assets/generated/languages.svg', languagesSvg(repos.filter((r) => r.name.toLowerCase() !== USER.toLowerCase())));
  out('assets/generated/activity.svg', activitySvg(u.contributionsCollection.contributionCalendar));
  replaceBlock(README, 'LATEST', latestBlock(repos));
} catch (e) {
  // Keep the last good files; a failed refresh should never break the profile.
  console.warn(`::warning::GitHub data refresh skipped: ${e.message}`);
}
