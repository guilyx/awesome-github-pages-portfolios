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
