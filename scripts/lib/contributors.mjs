/**
 * Who contributed to the list, and how they appear in the ladder and on cards.
 * A contribution is a merged pull request or an opened issue. Maintainers and
 * bots are left out.
 */

const MAX_LISTED_PULLS = 10;

const isExcluded = (user, skip) =>
  !user?.login || user.type === 'Bot' || user.login.endsWith('[bot]') || skip.has(user.login.toLowerCase());

/**
 * Rank contributors from GitHub API objects: most merged pull requests, then
 * most issues, then whoever contributed first.
 *
 * @param {{ pulls: object[], issues: object[], exclude?: string[] }} input
 *   `pulls` from GET /repos/{repo}/pulls?state=closed, `issues` from
 *   GET /repos/{repo}/issues?state=all (pull requests in it are ignored).
 */
export function rankContributors({ pulls, issues, exclude = [] }) {
  const skip = new Set(exclude.map((login) => login.toLowerCase()));
  const people = new Map();

  const add = (user, at, kind, pull) => {
    if (isExcluded(user, skip)) return;
    const key = user.login.toLowerCase();
    const person = people.get(key) ?? {
      login: user.login,
      avatarUrl: user.avatar_url,
      pulls: 0,
      issues: 0,
      firstAt: at,
      lastAt: at,
      merged: [],
    };
    person[kind] += 1;
    if (at < person.firstAt) person.firstAt = at;
    if (at > person.lastAt) person.lastAt = at;
    if (pull) person.merged.push({ number: pull.number, title: pull.title, mergedAt: at });
    people.set(key, person);
  };

  for (const pull of pulls) if (pull.merged_at) add(pull.user, pull.merged_at, 'pulls', pull);
  for (const issue of issues) if (!issue.pull_request) add(issue.user, issue.created_at, 'issues');

  return [...people.values()]
    .map((person) => ({
      ...person,
      merged: person.merged.sort((a, b) => b.mergedAt.localeCompare(a.mergedAt)).slice(0, MAX_LISTED_PULLS),
    }))
    .sort(
      (a, b) =>
        b.pulls - a.pulls ||
        b.issues - a.issues ||
        a.firstAt.localeCompare(b.firstAt) ||
        a.login.localeCompare(b.login),
    );
}

/**
 * Authors of open pull requests who are not contributors yet. They get a card
 * before their first merge, so it can be shown to them when it is approved.
 */
export function pendingContributors({ openPulls, contributors, exclude = [] }) {
  const skip = new Set(exclude.map((login) => login.toLowerCase()));
  const known = new Set(contributors.map((c) => c.login.toLowerCase()));
  const people = new Map();
  for (const pull of [...openPulls].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    if (isExcluded(pull.user, skip) || known.has(pull.user.login.toLowerCase())) continue;
    const key = pull.user.login.toLowerCase();
    const person = people.get(key) ?? {
      login: pull.user.login,
      avatarUrl: pull.user.avatar_url,
      openPulls: 0,
      firstAt: pull.created_at,
    };
    person.openPulls += 1;
    people.set(key, person);
  }
  return [...people.values()];
}

/**
 * Permanent contributor numbers, in order of first contribution. People with
 * only open pull requests are numbered after everyone else, in the order they
 * opened them, so the number on their card stays the same once merged in order.
 * @returns {Map<string, number>} lowercase login -> number
 */
export function numberContributors(contributors, pending = []) {
  const byFirst = (a, b) => a.firstAt.localeCompare(b.firstAt) || a.login.localeCompare(b.login);
  const numbers = new Map();
  for (const person of [...contributors].sort(byFirst)) numbers.set(person.login.toLowerCase(), numbers.size + 1);
  for (const person of [...pending].sort(byFirst)) {
    if (!numbers.has(person.login.toLowerCase())) numbers.set(person.login.toLowerCase(), numbers.size + 1);
  }
  return numbers;
}

/** A short role for the card. */
export function contributorTitle({ rank, firstAt, pulls = 0, issues = 0, pending = false }) {
  if (!pending && rank === 1) return 'Top Contributor';
  if (firstAt.slice(0, 4) <= '2021') return 'Pioneer';
  if (pulls >= 3) return 'Regular';
  if (!pending && pulls === 0 && issues > 0) return 'Scout';
  return 'Curator';
}

export const formatNumber = (number) => `No. ${String(number).padStart(3, '0')}`;

const AVATAR_HOST = 'https://avatars.githubusercontent.com/';

/** Avatar URL at a given pixel size, only ever on GitHub's avatar host. */
export function avatarUrl(person, size) {
  const base = person.avatarUrl?.startsWith(AVATAR_HOST)
    ? person.avatarUrl
    : `${AVATAR_HOST}${encodeURIComponent(person.login)}`;
  return `${base}${base.includes('?') ? '&' : '?'}s=${size}`;
}

/**
 * Everything the ladder, the cards and the card pages show about each person,
 * ranked contributors first, then people with only open pull requests.
 *
 * @param {{ contributors: object[], pending?: object[], portfolios: {slug: string, name: string, repo: string}[],
 *   newSince: string, formatMonth: (isoDate: string) => string }} input
 */
export function describeContributors({ contributors, pending = [], portfolios, newSince, formatMonth }) {
  const numbers = numberContributors(contributors, pending);
  const portfolioByOwner = new Map();
  for (const p of [...portfolios].sort((a, b) => a.name.localeCompare(b.name))) {
    const owner = p.repo.split('/')[0].toLowerCase();
    if (!portfolioByOwner.has(owner)) portfolioByOwner.set(owner, { slug: p.slug, name: p.name });
  }
  const describe = (person, rank, isPending) => {
    const slug = person.login.toLowerCase();
    const number = numbers.get(slug);
    return {
      login: person.login,
      slug,
      rank,
      number,
      numberLabel: formatNumber(number),
      pending: isPending,
      title: contributorTitle({ ...person, rank, pending: isPending }),
      pulls: person.pulls ?? 0,
      issues: person.issues ?? 0,
      openPulls: person.openPulls ?? 0,
      merged: person.merged ?? [],
      avatarUrl: person.avatarUrl,
      profileUrl: `https://github.com/${encodeURIComponent(person.login)}`,
      firstAt: person.firstAt,
      sinceLabel: formatMonth(person.firstAt.slice(0, 10)),
      isNew: person.firstAt.slice(0, 10) >= newSince,
      portfolio: portfolioByOwner.get(slug) ?? null,
    };
  };
  return [
    ...contributors.map((person, index) => describe(person, index + 1, false)),
    ...pending.map((person) => describe(person, null, true)),
  ];
}

/** "2 merged PRs · 1 issue", or "1 open pull request" before a first merge. */
export function contributionLabel(person) {
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (person.pending) return plural(person.openPulls, 'open pull request');
  return [person.pulls && plural(person.pulls, 'merged PR'), person.issues && plural(person.issues, 'issue')]
    .filter(Boolean)
    .join(' · ');
}
