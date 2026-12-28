import { html } from './html.mjs';
import { avatarUrl, contributionLabel } from '../../scripts/lib/contributors.mjs';

const MEDALS = { 1: '#f5c542', 2: '#c0c7d1', 3: '#d08b5b' };

/**
 * The 1200×630 contributor card (the size social networks use for link
 * previews), as a standalone HTML document that scripts/render-cards.mjs
 * screenshots.
 * @param {object} person  one entry from describeContributors()
 * @param {{ project: object, logo: string, portfolioCount: number }} options  logo: SVG data URI
 */
export function renderCardDocument(person, { project, logo, portfolioCount }) {
  const ring = MEDALS[person.rank] ?? null;
  // GitHub logins go up to 39 characters: shrink long ones to fit the card.
  const length = person.login.length + 1;
  const nameSize = length <= 15 ? 76 : length <= 20 ? 62 : length <= 26 ? 48 : 38;
  const site = new URL(project.siteUrl);
  const chips = [
    person.rank && `#${person.rank} on the contributors ladder`,
    contributionLabel(person),
    `Since ${person.sinceLabel}`,
  ].filter(Boolean);

  return String(html`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  body {
    width: 1200px; height: 630px; overflow: hidden; position: relative;
    font-family: Inter, "Segoe UI", system-ui, -apple-system, Roboto, sans-serif; color: #eceef5;
    background:
      radial-gradient(55% 75% at 0% 0%, rgb(124 92 255 / 0.55), transparent 70%),
      radial-gradient(45% 70% at 100% 100%, rgb(34 211 238 / 0.35), transparent 70%),
      #07080c;
  }
  body::before {
    content: ""; position: absolute; inset: 0;
    background-image: linear-gradient(rgb(255 255 255 / 0.045) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.045) 1px, transparent 1px);
    background-size: 48px 48px;
  }
  .frame { position: absolute; inset: 28px; border: 1px solid rgb(255 255 255 / 0.12); border-radius: 32px;
    background: rgb(12 14 20 / 0.55); padding: 44px 56px; display: flex; flex-direction: column; }
  header { display: flex; align-items: center; justify-content: space-between; }
  .brand { display: flex; align-items: center; gap: 14px; font-size: 24px; font-weight: 750; letter-spacing: -0.01em; }
  .brand img { width: 44px; height: 44px; }
  .number { font: 700 22px/1 ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: 0.08em;
    padding: 12px 18px; border-radius: 999px; border: 1px solid rgb(139 114 255 / 0.6); color: #c9bcff; background: rgb(139 114 255 / 0.14); }
  main { flex: 1; display: flex; align-items: center; gap: 56px; }
  .avatar { width: 250px; height: 250px; border-radius: 50%; flex: none; object-fit: cover; background: #161a23;
    box-shadow: 0 0 0 8px #0c0e14, 0 0 0 16px var(--ring), 0 30px 80px -20px rgb(0 0 0 / 0.8); }
  .who { min-width: 0; }
  .label { font-size: 22px; font-weight: 600; color: #a3a9bf; text-transform: uppercase; letter-spacing: 0.14em; }
  h1 { margin-top: 8px; padding-bottom: 8px; font-size: var(--name-size); line-height: 1.08; font-weight: 800; letter-spacing: -0.035em;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .title { margin-top: 12px; font-size: 40px; font-weight: 750; letter-spacing: -0.02em;
    background: linear-gradient(100deg, #a993ff, #22d3ee); -webkit-background-clip: text; color: transparent; }
  .chips { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 26px; }
  .chip { font-size: 22px; font-weight: 600; padding: 10px 18px; border-radius: 999px;
    background: rgb(255 255 255 / 0.07); border: 1px solid rgb(255 255 255 / 0.12); color: #dfe2ee; }
  .featured { margin-top: 20px; font-size: 22px; color: #a3a9bf; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .featured b { color: #eceef5; }
  footer { display: flex; justify-content: space-between; align-items: end; gap: 24px; font-size: 20px; color: #8a90a6; white-space: nowrap; }
  footer .url { font: 600 19px ui-monospace, "SF Mono", Menlo, Consolas, monospace; color: #a993ff; }
</style></head>
<body style="--ring:${ring ?? '#8b72ff'}; --name-size:${nameSize}px">
  <div class="frame">
    <header>
      <div class="brand"><img src="${logo}" alt="">${project.shortTitle}</div>
      <div class="number">CONTRIBUTOR ${person.numberLabel.toUpperCase()}</div>
    </header>
    <main>
      <img class="avatar" src="${avatarUrl(person, 400)}" alt="">
      <div class="who">
        <p class="label">${person.pending ? 'Welcome aboard' : 'Thank you'}</p>
        <h1>@${person.login}</h1>
        <p class="title">${person.title}</p>
        <div class="chips">${chips.map((chip) => html`<span class="chip">${chip}</span>`)}</div>
        ${person.portfolio && html`<p class="featured">Featured portfolio · <b>${person.portfolio.name}</b></p>`}
      </div>
    </main>
    <footer>
      <span>${portfolioCount} portfolios, all hosted on GitHub Pages</span>
      <span class="url">${`${site.host}${site.pathname}`.replace(/\/$/, '')}</span>
    </footer>
  </div>
</body></html>`);
}
