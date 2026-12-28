#!/usr/bin/env node
// Thanks the authors of recently merged pull requests with a comment that
// shows their contributor card and how to share it. Runs as the last job of
// the deploy workflow, so the card is already live.
//
//   GITHUB_TOKEN=… npm run thank             comment on PRs merged in the last 6 hours
//   npm run thank -- --dry-run               print the comments instead
//   npm run thank -- --dry-run --pr 37       one pull request, whatever its age
//
// Skips maintainers (awesome.config.json), bots, and pull requests that were
// already thanked (by this script or by hand, see THANKS_MARKER).
import { parseArgs } from 'node:util';
import { project } from './lib/project.mjs';
import { THANKS_MARKER, thanksComment } from './lib/thanks.mjs';

const { values: args } = parseArgs({
  options: {
    'dry-run': { type: 'boolean', default: false },
    pr: { type: 'string' },
    hours: { type: 'string', default: '6' },
  },
});

const API = process.env.GITHUB_API_URL || 'https://api.github.com';
const token = process.env.GITHUB_TOKEN;
const headers = {
  accept: 'application/vnd.github+json',
  'user-agent': `${project.repo} thank-you bot`,
  ...(token && { authorization: `Bearer ${token}` }),
};
const github = async (path, init = {}) => {
  const res = await fetch(`${API}${path}`, { ...init, headers: { ...headers, ...init.headers } });
  if (!res.ok) throw new Error(`GitHub API ${init.method ?? 'GET'} ${path} answered HTTP ${res.status}`);
  return res.status === 204 ? null : res.json();
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const maintainers = new Set((project.maintainers ?? []).map((login) => login.toLowerCase()));
const since = new Date(Date.now() - Number(args.hours) * 3_600_000).toISOString();

const candidates = args.pr
  ? [await github(`/repos/${project.repo}/pulls/${args.pr}`)]
  : (await github(`/repos/${project.repo}/pulls?state=closed&sort=updated&direction=desc&per_page=50`)).filter(
      (pr) => pr.merged_at && pr.merged_at >= since,
    );

/** The live list of cards. GitHub Pages can take a moment to serve a fresh deploy. */
async function findCard(slug) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      const list = await fetch(new URL('contributors.json', project.siteUrl), { cache: 'no-store' }).then((r) => r.json());
      const person = list.find((p) => p.slug === slug && !p.pending);
      if (person) return person;
    } catch {
      // Not reachable yet: retry.
    }
    if (args['dry-run']) return null;
    await sleep(10_000);
  }
  return null;
}

let posted = 0;
for (const pr of candidates) {
  const login = pr.user.login;
  if (!pr.merged_at) continue;
  if (pr.user.type === 'Bot' || login.endsWith('[bot]') || maintainers.has(login.toLowerCase())) {
    console.log(`#${pr.number}: by ${login}, no thank-you needed.`);
    continue;
  }
  const comments = await github(`/repos/${project.repo}/issues/${pr.number}/comments?per_page=100`);
  if (comments.some((comment) => comment.body?.includes(THANKS_MARKER))) {
    console.log(`#${pr.number}: @${login} was already thanked.`);
    continue;
  }
  const card = await findCard(login.toLowerCase());
  const body = thanksComment({
    login,
    card,
    project,
    intro: 'Your pull request is merged.',
  });
  if (args['dry-run']) {
    console.log(`#${pr.number}: would comment:\n${body}\n`);
    continue;
  }
  await github(`/repos/${project.repo}/issues/${pr.number}/comments`, {
    method: 'POST',
    body: JSON.stringify({ body }),
    headers: { 'content-type': 'application/json' },
  });
  posted += 1;
  console.log(`#${pr.number}: thanked @${login}${card ? ` with card ${card.number}` : ''}.`);
}
console.log(`✔ ${posted} thank-you comment(s) posted, ${candidates.length} merged pull request(s) checked.`);
