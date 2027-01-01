import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const at = (path: string) => new URL(`../${path}`, import.meta.url);
const stats = JSON.parse(fs.readFileSync(at('src/data/build-stats.json'), 'utf8'));

test('the charts on How I build have a whole, consistent measurement to draw', () => {
  const { weeks, projects, main } = stats as { weeks: string[]; projects: { slug: string; commits: number[]; total: number }[]; main: { pulls: number; touched: Record<string, number>; measuredWaits: number; waits: { count: number }[]; tests: number[] } };
  weeks.forEach((w, i) => assert.ok(new Date(w).getUTCDay() === 1 && (!i || Date.parse(w) - Date.parse(weeks[i - 1]) === 7 * 86400000), `${w} is not the next Monday`));
  for (const p of projects) {
    assert.ok(p.slug === 'website' || fs.existsSync(at(`src/content/projects/${p.slug}.md`)), `${p.slug} has no page`);
    assert.ok(p.commits.length === weeks.length && p.commits.reduce((a, b) => a + b, 0) <= p.total, `${p.slug} does not add up`);
  }
  assert.equal(projects[0].slug, 'path-of-leash-resistance');
  assert.equal(main.waits.reduce((a, w) => a + w.count, 0), main.measuredWaits);
  for (const [part, n] of Object.entries(main.touched)) assert.ok(n > 0 && n <= main.pulls, part);
  assert.equal(main.tests.length, weeks.length);
});
