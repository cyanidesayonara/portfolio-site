#!/usr/bin/env node
/*
  Measures the numbers and charts of the How I build page from the projects' public git histories
  and writes them to src/data/build-stats.json. The weekly sync job runs it; never edit that file
  by hand.

    node tools/build-stats.mjs            clone into a temporary folder, measure, write
    node tools/build-stats.mjs <folder>   use (and keep) bare clones in <folder>, fetching what is new

  The clones are bare and without file contents (--filter=blob:none): commits and file names are
  all it reads. Nothing about the time of day or the weekday of a commit is kept, on purpose.
*/
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const OUT = path.join(path.resolve(import.meta.dirname, '..'), 'src', 'data', 'build-stats.json');
const MAIN = 'path-of-leash-resistance';
/** In the order of the projects page; `slug` is the page's, `repo` GitHub's. */
const PROJECTS = [
  [MAIN, MAIN], ['stemma', 'stemma'], ['coriolis', 'coriolis'], ['path-of-leash-resistance-2', 'path-of-leash-resistance-2'], ['leash-fiesta', 'polr-roblox'],
  ['check-1-2', 'check-1-2'], ['glorious-intersection', 'glorious-intersection'], ['hill-to-die-on', 'hill-to-die-on'], ['eschaton', 'eschaton-interdependence-day'],
  ['eat-prey-nap', 'eat-prey-nap'], ['dopepod', 'dop3pod'], ['website', 'portfolio-site'],
];
const WEEKS = 26, DAY = 86400000;
/** How long a change waits for its merge, in hours: where each bar ends. */
const WAITS = [0.25, 0.5, 1, 2, 4, 8, 24, Infinity];
/** What a pull request touches in the main game: the first folder or file of a path. */
const PARTS = {
  tests: /^tests\//, changelog: /^(CHANGELOG\.md|changelog\.d\/)/, code: /^(main\.gd$|main\.tscn$|(systems|world|entities|hud|autoload|intro)\/)/,
  docs: /^(docs\/|[A-Z]+\.md$)/, tooling: /^(tools\/|\.github\/)/,
};

const keep = process.argv[2], dir = keep ? path.resolve(keep) : fs.mkdtempSync(path.join(os.tmpdir(), 'build-stats-'));
const run = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'] });
const lines = (text) => text.split('\n').filter(Boolean);
const monday = (day) => { const d = new Date(`${day}T00:00:00Z`); return d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY; };
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

try {
  fs.mkdirSync(dir, { recursive: true });
  const git = {};
  for (const [slug, repo] of PROJECTS) {
    const at = path.join(dir, `${repo}.git`);
    if (!fs.existsSync(at)) run('clone', '-q', '--bare', '--filter=blob:none', `https://github.com/cyanidesayonara/${repo}.git`, at);
    else run('-C', at, 'fetch', '-q', '--tags', 'origin', '+HEAD:refs/heads/measured');
    const head = lines(run('-C', at, 'for-each-ref', '--format=%(refname)', 'refs/heads/measured')).length ? 'refs/heads/measured' : 'HEAD';
    git[slug] = (...args) => run('-C', at, ...args.map((a) => (a === 'TIP' ? head : a)));
  }

  // The last whole weeks there are, up to the newest commit anywhere.
  const days = Object.fromEntries(PROJECTS.map(([slug]) => [slug, lines(git[slug]('log', '--format=%as', 'TIP'))]));
  const asOf = Object.values(days).flat().sort().at(-1), last = monday(asOf), first = last - (WEEKS - 1) * 7 * DAY;
  const weeks = Array.from({ length: WEEKS }, (_, i) => iso(first + i * 7 * DAY));
  const projects = PROJECTS.map(([slug]) => {
    const commits = Array(WEEKS).fill(0);
    for (const day of days[slug]) { const w = Math.round((monday(day) - first) / (7 * DAY)); if (w >= 0 && w < WEEKS) commits[w]++; }
    return { slug, commits, total: days[slug].length };
  });

  const g = git[MAIN];
  // From the first commit on a branch to its merge. Squashed pull requests have lost their branch and are left out.
  const waited = lines(g('log', '--merges', '--grep=^Merge pull request', '--format=%ct %P', 'TIP')).flatMap((line) => {
    const [merged, base, tip] = line.split(' '), own = lines(g('log', '--format=%at', `${base}..${tip}`)).map(Number);
    return own.length ? [(Number(merged) - Math.min(...own)) / 3600] : [];
  }).sort((a, b) => a - b);
  const mid = waited.length >> 1, median = waited.length % 2 ? waited[mid] : (waited[mid - 1] + waited[mid]) / 2;
  const waits = WAITS.map((end, i) => ({ under: Number.isFinite(end) ? end : null, count: waited.filter((h) => h < end && h >= (WAITS[i - 1] ?? -Infinity)).length }));

  // What every pull request changed, squashed or not.
  const touched = Object.fromEntries(Object.keys(PARTS).map((k) => [k, 0]));
  let pulls = 0;
  for (const block of g('log', '--first-parent', '--diff-merges=first-parent', '--name-only', '--format=%x00%s', 'TIP').split('\0').slice(1)) {
    const [subject, ...files] = lines(block);
    if (!/^Merge pull request #|\(#\d+\)$/.test(subject ?? '')) continue;
    pulls++;
    for (const [k, part] of Object.entries(PARTS)) if (files.some((f) => part.test(f))) touched[k]++;
  }

  const tests = weeks.map((week) => {
    const at = g('rev-list', '-1', '--first-parent', `--before=${iso(Date.parse(week) + 7 * DAY)}T00:00:00Z`, 'TIP').trim();
    return at ? lines(g('ls-tree', '-r', '--name-only', at, 'tests/')).filter((f) => f.endsWith('.gd')).length : 0;
  });
  const releases = lines(g('tag')).filter((t) => /^v\d+\.\d+/.test(t)).length;

  const rounded = Math.round(median * 60);
  fs.writeFileSync(OUT, `${JSON.stringify({ source: 'tools/build-stats.mjs, from the public git histories', asOf, weeks, projects, main: { releases, pulls, touched, medianWaitMinutes: rounded, measuredWaits: waited.length, waits, tests } }, null, 2).replace(/\[\s+([\d,\s]+?)\s+\]/g, (_, body) => `[${body.replace(/\s+/g, ' ')}]`)}\n`);
  console.log(`build stats as of ${asOf}: ${PROJECTS.length} projects, ${pulls} pull requests, ${releases} releases`);
} finally {
  if (!keep) fs.rmSync(dir, { recursive: true, force: true });
}
