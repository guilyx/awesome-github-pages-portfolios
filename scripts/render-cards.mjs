#!/usr/bin/env node
// Renders a 1200×630 PNG card for every contributor, and for authors of open
// pull requests, into .cache/cards/. A card is only re-rendered when what it
// shows changes. Run after `npm run metadata`.
//
// Needs a Playwright Chromium, like `npm run previews` (CHROMIUM_PATH works too).
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { ROOT, project } from './lib/project.mjs';
import { loadDataOrExit } from './lib/data.mjs';
import { mapLimit } from './lib/concurrency.mjs';
import { describeContributors } from './lib/contributors.mjs';
import { formatMonth, today } from './lib/format.mjs';
import { renderCardDocument } from '../site/templates/card.mjs';

const DIR = join(ROOT, '.cache/cards');
const MANIFEST = join(DIR, 'manifest.json');

const data = await loadDataOrExit();
const metadata = await readFile(join(ROOT, '.cache/metadata.json'), 'utf8').then(JSON.parse, () => ({}));
const people = describeContributors({
  contributors: metadata.contributors ?? [],
  pending: metadata.pending ?? [],
  portfolios: data.portfolios,
  newSince: today(),
  formatMonth,
});
if (!people.length) {
  console.log('No contributors in .cache/metadata.json: run `npm run metadata` first. No cards rendered.');
  process.exit(0);
}

await mkdir(DIR, { recursive: true });
const manifest = await readFile(MANIFEST, 'utf8').then(JSON.parse, () => ({}));
const logo = `data:image/svg+xml;base64,${(await readFile(join(ROOT, 'site/assets/favicon.svg'))).toString('base64')}`;
const exists = (path) => access(path).then(() => true, () => false);

const jobs = [];
for (const person of people) {
  const document = renderCardDocument(person, { project, logo, portfolioCount: data.portfolios.length });
  const hash = createHash('sha256').update(document).digest('hex').slice(0, 16);
  const file = join(DIR, `${person.slug}.png`);
  if (manifest[person.slug] !== hash || !(await exists(file))) jobs.push({ person, document, hash, file });
}

// Forget cards of people who are no longer listed (e.g. a closed pull request).
const slugs = new Set(people.map((p) => p.slug));
for (const name of await readdir(DIR)) {
  if (name.endsWith('.png') && !slugs.has(name.slice(0, -4))) {
    await rm(join(DIR, name));
    delete manifest[name.slice(0, -4)];
  }
}

console.log(`Rendering ${jobs.length} of ${people.length} cards (others are up to date)…`);
if (jobs.length) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    await mapLimit(jobs, 4, async ({ person, document, hash, file }) => {
      const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
      try {
        await page.setContent(document, { waitUntil: 'load', timeout: 20_000 }).catch(() => {});
        await page.screenshot({ path: file });
        manifest[person.slug] = hash;
        console.log(`✔ ${person.numberLabel} @${person.login}`);
      } catch (error) {
        console.warn(`✖ @${person.login}: ${error.message.split('\n')[0]}`);
      } finally {
        await page.close();
      }
    });
  } finally {
    await browser.close();
  }
}

const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(MANIFEST, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`✔ ${Object.keys(sorted).length} contributor cards in .cache/cards/`);
