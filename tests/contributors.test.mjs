import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankContributors } from '../scripts/lib/contributors.mjs';

const user = (login, type = 'User') => ({ login, type, avatar_url: `https://avatars.githubusercontent.com/u/1?v=4`, html_url: `https://github.com/${login}` });
const pr = (login, merged_at, type) => ({ user: user(login, type), merged_at });
const issue = (login, created_at, extra = {}) => ({ user: user(login), created_at, ...extra });

test('counts merged pull requests and issues, skipping maintainers, bots and unmerged PRs', () => {
  const ranked = rankContributors({
    pulls: [
      pr('alice', '2024-01-01T00:00:00Z'),
      pr('alice', '2024-06-01T00:00:00Z'),
      pr('bob', null),
      pr('Guilyx', '2024-02-01T00:00:00Z'),
      pr('dependabot[bot]', '2024-03-01T00:00:00Z', 'Bot'),
      pr('renovate', '2024-03-01T00:00:00Z', 'Bot'),
    ],
    issues: [
      issue('carol', '2023-05-01T00:00:00Z'),
      issue('alice', '2024-02-01T00:00:00Z'),
      issue('dave', '2024-02-01T00:00:00Z', { pull_request: {} }),
    ],
    exclude: ['guilyx'],
  });
  assert.deepEqual(
    ranked.map(({ login, pulls, issues }) => [login, pulls, issues]),
    [
      ['alice', 2, 1],
      ['carol', 0, 1],
    ],
  );
  assert.equal(ranked[0].firstAt, '2024-01-01T00:00:00Z');
  assert.equal(ranked[0].lastAt, '2024-06-01T00:00:00Z');
});

test('ranks by merged PRs, then issues, then who contributed first', () => {
  const ranked = rankContributors({
    pulls: [pr('late', '2025-01-01T00:00:00Z'), pr('early', '2020-01-01T00:00:00Z'), pr('both', '2024-01-01T00:00:00Z')],
    issues: [issue('both', '2024-02-01T00:00:00Z'), issue('reporter', '2019-01-01T00:00:00Z')],
  });
  assert.deepEqual(ranked.map((c) => c.login), ['both', 'early', 'late', 'reporter']);
});

test('treats logins case-insensitively', () => {
  const ranked = rankContributors({ pulls: [pr('Alice', '2024-01-01T00:00:00Z')], issues: [issue('alice', '2024-02-01T00:00:00Z')] });
  assert.equal(ranked.length, 1);
  assert.deepEqual([ranked[0].pulls, ranked[0].issues], [1, 1]);
});

import {
  avatarUrl,
  contributionLabel,
  contributorTitle,
  describeContributors,
  numberContributors,
  pendingContributors,
} from '../scripts/lib/contributors.mjs';
import { THANKS_MARKER, thanksComment } from '../scripts/lib/thanks.mjs';
import { shareLinks } from '../site/templates/contributor.mjs';

const open = (login, created_at, type) => ({ user: user(login, type), created_at });
const project = {
  shortTitle: 'Awesome Lists',
  siteUrl: 'https://example.github.io/list/',
  repoUrl: 'https://github.com/me/list',
  xHandle: 'maintainer',
};

test('keeps the latest merged pull requests of each contributor', () => {
  const [alice] = rankContributors({
    pulls: [
      { ...pr('alice', '2024-01-01T00:00:00Z'), number: 1, title: 'First' },
      { ...pr('alice', '2024-03-01T00:00:00Z'), number: 2, title: 'Second' },
    ],
    issues: [],
  });
  assert.deepEqual(alice.merged.map((p) => p.number), [2, 1]);
});

test('authors of open pull requests are pending until their first merge', () => {
  const contributors = rankContributors({ pulls: [pr('alice', '2024-01-01T00:00:00Z')], issues: [] });
  const pending = pendingContributors({
    openPulls: [open('newbie', '2024-05-02T00:00:00Z'), open('alice', '2024-05-01T00:00:00Z'), open('newbie', '2024-05-03T00:00:00Z'), open('me', '2024-05-01T00:00:00Z'), open('bot[bot]', '2024-05-01T00:00:00Z', 'Bot')],
    contributors,
    exclude: ['me'],
  });
  assert.deepEqual(pending.map((p) => [p.login, p.openPulls, p.firstAt]), [['newbie', 2, '2024-05-02T00:00:00Z']]);
});

test('numbers are permanent: by first contribution, then pending people in the order they opened', () => {
  const numbers = numberContributors(
    [{ login: 'late', firstAt: '2024-05-01' }, { login: 'Early', firstAt: '2020-01-01' }],
    [{ login: 'next', firstAt: '2024-06-01' }],
  );
  assert.deepEqual([...numbers], [['early', 1], ['late', 2], ['next', 3]]);
});

test('titles', () => {
  assert.equal(contributorTitle({ rank: 1, firstAt: '2024-01-01', pulls: 1 }), 'Top Contributor');
  assert.equal(contributorTitle({ rank: 5, firstAt: '2020-08-01', pulls: 1 }), 'Pioneer');
  assert.equal(contributorTitle({ rank: 5, firstAt: '2024-01-01', pulls: 3 }), 'Regular');
  assert.equal(contributorTitle({ rank: 5, firstAt: '2024-01-01', pulls: 0, issues: 2 }), 'Scout');
  assert.equal(contributorTitle({ rank: 5, firstAt: '2024-01-01', pulls: 1 }), 'Curator');
  assert.equal(contributorTitle({ rank: null, firstAt: '2024-01-01', pending: true }), 'Curator');
});

test('describeContributors links portfolios, numbers people and labels contributions', () => {
  const people = describeContributors({
    contributors: rankContributors({ pulls: [pr('Alice', '2024-01-01T00:00:00Z')], issues: [issue('alice', '2024-02-01T00:00:00Z')] }),
    pending: [{ login: 'newbie', avatarUrl: 'https://evil.example/x.png', openPulls: 1, firstAt: '2024-05-02T00:00:00Z' }],
    portfolios: [{ slug: 'alice-site', name: 'Alice', repo: 'ALICE/alice.github.io' }],
    newSince: '2024-04-01',
    formatMonth: (d) => d.slice(0, 7),
  });
  assert.deepEqual(
    people.map((p) => [p.slug, p.rank, p.numberLabel, p.pending, p.portfolio?.slug ?? null, contributionLabel(p)]),
    [
      ['alice', 1, 'No. 001', false, 'alice-site', '1 merged PR · 1 issue'],
      ['newbie', null, 'No. 002', true, null, '1 open pull request'],
    ],
  );
  assert.equal(people[1].isNew, true);
  assert.equal(avatarUrl(people[1], 64), 'https://avatars.githubusercontent.com/newbie?s=64');
});

test('share links tag the maintainer and point at the card page', () => {
  const links = shareLinks({ slug: 'alice', numberLabel: 'No. 007' }, project);
  assert.equal(links.pageUrl, 'https://example.github.io/list/c/alice/');
  const x = new URL(links.x);
  assert.equal(x.searchParams.get('via'), 'maintainer');
  assert.equal(x.searchParams.get('url'), links.pageUrl);
  assert.match(x.searchParams.get('text'), /contributor No\. 007 to Awesome Lists/);
  assert.doesNotMatch(links.x, /\+/);
});

test('thank-you comment shows the card when there is one, and always carries the marker', () => {
  const withCard = thanksComment({ login: 'alice', card: { slug: 'alice', number: 7 }, project, intro: 'Merged.' });
  assert.match(withCard, /<img src="https:\/\/example\.github\.io\/list\/cards\/alice\.png"/);
  assert.match(withCard, /contributor No\. 007/);
  assert.match(withCard, /via=maintainer/);
  assert.ok(withCard.endsWith(THANKS_MARKER));
  const without = thanksComment({ login: 'bob', card: null, project, intro: 'Merged.' });
  assert.doesNotMatch(without, /<img/);
  assert.ok(without.includes(THANKS_MARKER));
});
