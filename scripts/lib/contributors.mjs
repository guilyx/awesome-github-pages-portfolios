/**
 * Rank the people who contributed to the list, from GitHub API objects.
 *
 * A contribution is a merged pull request or an opened issue. Maintainers and
 * bots are left out. Order: most merged pull requests, then most issues, then
 * whoever contributed first.
 *
 * @param {{ pulls: object[], issues: object[], exclude?: string[] }} input
 *   `pulls` from GET /repos/{repo}/pulls?state=closed, `issues` from
 *   GET /repos/{repo}/issues?state=all (pull requests in it are ignored).
 */
export function rankContributors({ pulls, issues, exclude = [] }) {
  const skip = new Set(exclude.map((login) => login.toLowerCase()));
  const people = new Map();

  const add = (user, at, kind) => {
    if (!user?.login || user.type === 'Bot' || user.login.endsWith('[bot]') || skip.has(user.login.toLowerCase())) return;
    const key = user.login.toLowerCase();
    const person = people.get(key) ?? {
      login: user.login,
      avatarUrl: user.avatar_url,
      profileUrl: user.html_url,
      pulls: 0,
      issues: 0,
      firstAt: at,
      lastAt: at,
    };
    person[kind] += 1;
    if (at < person.firstAt) person.firstAt = at;
    if (at > person.lastAt) person.lastAt = at;
    people.set(key, person);
  };

  for (const pull of pulls) if (pull.merged_at) add(pull.user, pull.merged_at, 'pulls');
  for (const issue of issues) if (!issue.pull_request) add(issue.user, issue.created_at, 'issues');

  return [...people.values()].sort(
    (a, b) =>
      b.pulls - a.pulls ||
      b.issues - a.issues ||
      a.firstAt.localeCompare(b.firstAt) ||
      a.login.localeCompare(b.login),
  );
}
