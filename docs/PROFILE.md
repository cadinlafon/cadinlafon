# How this profile works

Everything on the profile page is either hand-made SVG, generated from
`data/profile.json`, or generated from live GitHub data. Nothing needs a paid
service or a secret.

```
README.md                      the page (generated blocks sit between START/END marker comments)
data/profile.json              projects, currently building, tech stack, journey, quotes
assets/hero.svg                hand-made hero (name, tagline, animated background)
assets/codeforge-logo.svg      hand-made CodeForge mark + wordmark (footer)
assets/separators/divider.svg  section divider
assets/typing.svg              ┐
assets/terminal.svg            │ built from data/profile.json
assets/stack.svg               │ by scripts/build-static.mjs
assets/journey.svg             │
assets/projects/*.svg          ┘
assets/generated/*.svg         stats, languages, activity: scripts/update-live.mjs
output/snake*.svg              contribution snake: Platane/snk in the workflow
scripts/                       the two generators (Node 18+, no npm dependencies)
.github/workflows/profile-update.yml   runs all of the above daily
```

## Common edits

All of these are edits to `data/profile.json`. Pushing the change to `main`
starts the workflow, which rebuilds the SVGs and the README for you. You can
also run the generators locally:

```bash
node scripts/build-static.mjs   # no network needed
node scripts/update-live.mjs    # needs GITHUB_TOKEN or a signed-in gh CLI
```

| To change | Edit in `data/profile.json` |
| --- | --- |
| Add / remove / reorder a project card | `projects` (keep an even number so the 2-column grid stays balanced) |
| Card status pill | `status` (text) and `statusKind`: `active`, `released`, `open`, `dev`, `proto` |
| Live-demo link under the cards | `demo` (and optional `demoLabel`); leave it out if there is no live site |
| `$ currently_building` terminal | `building`: `name`, `note`, `status` (`active`, `iterating`, `exploring`, …) |
| Typing animation lines | `typing` |
| Tech stack | `stack`: `[label, 2-letter mark, hex color]` per item |
| Timeline | `journey` (only add dated milestones you can point to) |
| Footer quote rotation | `quotes` |

The About, Achievements and Connect sections are plain Markdown in `README.md`:
edit them directly.

## The workflow

`.github/workflows/profile-update.yml` runs every day at 07:17 UTC, when you
push changes to `data/`, `scripts/` or the workflow, and on demand
(**Actions → Profile update → Run workflow**).

- **Permissions:** `contents: write` only, using the built-in `GITHUB_TOKEN`.
  No repository secrets are needed.
- **Repository setting to check:** *Settings → Actions → General → Workflow
  permissions* must allow **Read and write permissions** (or at least not
  force read-only), otherwise the commit step can't push.
- **No commit loops:** commits pushed with `GITHUB_TOKEN` don't trigger
  workflows, and the commit message carries `[skip ci]` as well.
- **No empty commits:** it only commits when a file actually changed.
- **Failures are safe:** if the GitHub API call fails, the last good stats stay
  in place; if the snake step fails, yesterday's snake stays.
- **Scheduled runs pause** if the repository has no activity for 60 days
  (a GitHub rule). Any push, or a manual run, turns them back on.

Actions are pinned to commit SHAs (version noted in a comment). To update one,
replace the SHA with the one for the new release tag.

## What the numbers mean

- **Stars:** total stars on your public, non-fork repositories.
- **Public repos:** all public repositories you own (forks included), as on your profile.
- **Contributions / commits · 1Y:** from GitHub's contribution calendar for the
  last year. Private work only counts if *Private contributions* is turned on
  in your profile settings.
- **Streak:** consecutive days with at least one contribution, from that same
  calendar (UTC days). Today doesn't break the streak until it's over.
- **Languages:** bytes of code per language across your public, non-fork
  repositories (excluding this one). HTML/CSS-heavy projects weigh more.

## Limits of a GitHub README

GitHub strips JavaScript and custom CSS from READMEs and serves images through
its own proxy, so:

- Animations are CSS/SMIL inside the SVG files. They play when the image loads
  (some, like the terminal, play once per page view).
- There is no **live clock**: the Connect section shows your time zone instead.
- **"Random project"** isn't possible without a server, so the workflow picks a
  *Project of the day* (and a quote) from `data/profile.json` each day.
- GitHub **achievement badges** aren't in the API, so the README links to your
  achievements tab instead of copying them.
- The **profile views** counter is the one external image
  (komarev.com). If it is ever down, only that small badge disappears.
- The proxy may cache images for a few minutes after a refresh.
