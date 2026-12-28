import { formatNumber } from './contributors.mjs';
import { shareLinks } from '../../site/templates/contributor.mjs';

/** Hidden marker: a pull request with a comment containing it is not thanked again. */
export const THANKS_MARKER = '<!-- thank-contributors -->';

/**
 * Comment that thanks a contributor and shows their card with share links.
 * @param {{ login: string, card: { slug: string, number: number } | null, project: object, intro: string }} input
 *   `card` comes from the site's contributors.json; without one the comment links the ladder instead.
 */
export function thanksComment({ login, card, project, intro }) {
  const lines = [`🎉 Thanks for contributing, @${login}! ${intro}`, ''];
  if (card) {
    const numberLabel = formatNumber(card.number);
    const share = shareLinks({ slug: card.slug, numberLabel }, project);
    const image = new URL(`cards/${card.slug}.png`, project.siteUrl).href;
    lines.push(
      `<a href="${share.pageUrl}"><img src="${image}" alt="Contributor card of @${login}, ${numberLabel}" width="600"></a>`,
      '',
      `You're **contributor ${numberLabel}** on the [contributors ladder](${project.siteUrl}#contributors), and this card is yours to share:`,
      `**[Post it on X](${share.x})** · [Share on LinkedIn](${share.linkedin}) · [Open your card page](${share.pageUrl})`,
    );
  } else {
    lines.push(`You'll show up on the [contributors ladder](${project.siteUrl}#contributors) after the next deploy.`);
  }
  lines.push('', 'If this list helps you, a ⭐ on the repo helps others find it. Thank you!', '', THANKS_MARKER);
  return lines.join('\n');
}
