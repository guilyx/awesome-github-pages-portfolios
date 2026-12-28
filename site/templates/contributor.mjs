import { html, raw } from './html.mjs';
import { icons } from './icons.mjs';
import { layout } from './layout.mjs';
import { contributionLabel } from '../../scripts/lib/contributors.mjs';
import { formatMonth } from '../../scripts/lib/format.mjs';

const ext = raw('target="_blank" rel="noopener"');

/** "Find your card" form, enhanced by app.js (it looks the login up in contributors.json). */
export function cardFinder(base, { label = 'Find your card', id = 'card-login' } = {}) {
  return html`<form class="card-finder" data-card-finder data-base="${base}">
            <label for="${id}">${label}</label>
            <div class="card-finder-row">
              <span class="card-finder-at" aria-hidden="true">@</span>
              <input id="${id}" name="login" placeholder="your GitHub username" autocomplete="off" autocapitalize="off" spellcheck="false" required>
              <button class="btn btn-primary btn-sm" type="submit">Get my card ${icons.arrow}</button>
            </div>
            <p class="card-finder-message muted" data-finder-message aria-live="polite"></p>
          </form>`;
}

/** Share links: the post text is written as the contributor, and tags the maintainer with "via". */
export function shareLinks(person, project) {
  const pageUrl = new URL(`c/${person.slug}/`, project.siteUrl).href;
  const text = `I'm contributor ${person.numberLabel} to ${project.shortTitle} 🎉 A curated gallery of portfolio sites hosted on GitHub Pages. Get your own card:`;
  const query = Object.entries({ text, url: pageUrl, ...(project.xHandle && { via: project.xHandle }) })
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  return {
    pageUrl,
    x: `https://x.com/intent/post?${query}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(pageUrl)}`,
  };
}

export function renderContributorPage(ctx, person) {
  const { project } = ctx;
  const share = shareLinks(person, project);
  const cardUrl = new URL(person.card.split('?')[0], project.siteUrl).href;
  const alt = `Contributor card: @${person.login}, ${person.title}, contributor ${person.numberLabel} to ${project.shortTitle}`;
  const issuesUrl = `${project.repoUrl}/issues?q=${encodeURIComponent(`is:issue author:${person.login}`)}`;

  const body = html`
    <section class="page-hero card-hero">
      <div class="container">
        <p class="eyebrow">Contributor ${person.numberLabel}</p>
        <h1>${person.pending ? 'Welcome aboard' : 'Thank you'}, <span class="gradient-text">@${person.login}</span></h1>
        <p class="lead">${person.pending
          ? html`@${person.login} has a first pull request open to ${project.shortTitle}, a curated gallery of portfolio sites hosted on GitHub Pages. This card is ready to share as soon as it is merged.`
          : html`@${person.login} helped grow ${project.shortTitle}, a curated gallery of ${ctx.portfolios.length} portfolio sites hosted on GitHub Pages. Thank you!`}</p>
      </div>
    </section>

    <div class="container card-page">
      <figure class="share-card">
        <img src="${ctx.base}${person.card}" alt="${alt}" width="1200" height="630">
      </figure>
      <div class="share-actions">
        <a class="btn btn-primary" href="${share.x}" ${ext}>${icons.x} Share on X</a>
        <a class="btn btn-ghost" href="${share.linkedin}" ${ext}>${icons.linkedin} Share on LinkedIn</a>
        <a class="btn btn-ghost" href="${ctx.base}${person.card}" download="contributor-${person.slug}.png">${icons.download} Save image</a>
        <button class="btn btn-ghost" type="button" data-copy="${share.pageUrl}" data-copied-text="Link copied!">${icons.copy} <span>Copy link</span></button>
      </div>

      <div class="card-details">
        <section>
          <h2>Contributions</h2>
          ${person.merged.length > 0
            ? html`<ul class="contribution-list">${person.merged.map(
                (pr) => html`
            <li><a href="${project.repoUrl}/pull/${pr.number}" ${ext}><span class="muted">#${pr.number}</span> ${pr.title}</a><span class="muted">${formatMonth(pr.mergedAt.slice(0, 10))}</span></li>`,
              )}
          </ul>`
            : html`<p class="muted">${person.pending ? 'First pull request under review.' : 'No merged pull requests yet.'}</p>`}
          ${person.issues > 0 && html`<p><a href="${issuesUrl}" ${ext}>${person.issues} issue${person.issues === 1 ? '' : 's'} opened</a></p>`}
        </section>
        <section>
          <h2>At a glance</h2>
          <dl class="glance">
            <div><dt>Number</dt><dd>${person.numberLabel}</dd></div>
            <div><dt>Role</dt><dd>${person.title}</dd></div>
            ${person.rank && html`<div><dt>Ladder</dt><dd><a href="${ctx.base}#contributors">#${person.rank}</a></dd></div>`}
            <div><dt>Contributions</dt><dd>${contributionLabel(person)}</dd></div>
            <div><dt>Since</dt><dd>${person.sinceLabel}</dd></div>
          </dl>
          <p class="glance-links">
            <a href="${person.profileUrl}" ${ext}>${icons.github} GitHub profile</a>
            ${person.portfolio && html`<a href="${ctx.base}#${person.portfolio.slug}">Featured portfolio: ${person.portfolio.name}</a>`}
          </p>
        </section>
      </div>

      <div class="cta-band card-cta">
        <div class="cta-copy">
          <h2>Want your own card?</h2>
          <p class="muted">Every contributor gets a numbered card. Add your portfolio with one small YAML file and yours is ready minutes after it is merged.</p>
          <div class="cta-row">
            <a class="btn btn-primary" href="${ctx.newEntryUrl}" ${ext}>Add my portfolio ${icons.external}</a>
            <a class="btn btn-ghost" href="${ctx.base}#gallery">Browse the gallery</a>
          </div>
        </div>
        ${cardFinder(ctx.base, { label: 'Already contributed? Find your card' })}
      </div>
    </div>`;

  return layout(ctx, {
    page: 'card',
    path: `c/${person.slug}/`,
    title: `@${person.login} · Contributor ${person.numberLabel}`,
    description: `@${person.login} is contributor ${person.numberLabel} to ${project.shortTitle}, a curated gallery of portfolio sites hosted on GitHub Pages.`,
    image: cardUrl,
    imageAlt: alt,
    body,
  });
}
