/* The card at the end of the walk (ending.ts): what Millie got up to, and where to go from here. */
import { t } from '../../i18n/game';
import { verdict } from './ending';

export interface WalkTally { goals: number; goalsTotal: number; bones: number; marks: number; cats: number; combo: number }

export function createEndingCard(host: HTMLElement, withLocale: (href: string) => string, onKeepWalking: () => void) {
  const card = document.createElement('section');
  card.className = 'end-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-labelledby', 'end-card-title');
  card.hidden = true;
  host.appendChild(card);
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text: string, parent: HTMLElement = card) => {
    const e = document.createElement(tag);
    e.textContent = text;
    parent.appendChild(e);
    return e;
  };
  return {
    get open() { return !card.hidden; },
    show(w: WalkTally) {
      card.replaceChildren();
      const v = verdict(w.goals, w.goalsTotal);
      // Two halves side by side where there is width for it, one over the other on a phone.
      const words = el('div', ''), list = el('dl', '');
      el('h2', t(v.title), words).id = 'end-card-title';
      el('p', t(v.line), words);
      const rows: [string, string][] = [
        ['Goals', `${w.goals} / ${w.goalsTotal}`],
        ['Bones', String(w.bones)],
        ['Spots marked', String(w.marks)],
        ['Cats sent running', String(w.cats)],
        ['Best combo', w.combo ? String(w.combo) : '0'],
      ];
      for (const [name, value] of rows) { const row = el('div', '', list); el('dt', t(name), row); el('dd', value, row); }
      const keep = el('button', t('Keep walking'), words);
      keep.type = 'button';
      keep.addEventListener('click', onKeepWalking);
      const nav = el('nav', '', words);
      for (const [name, href] of [
        ['Play the original game', '/projects/path-of-leash-resistance'],
        ['Read about the sequel', '/projects/path-of-leash-resistance-2'],
        ['See the other projects', '/projects'],
      ]) el('a', t(name), nav).href = withLocale(href);
      card.hidden = false;
      // The next frame, so the card has a closed state to come in from.
      requestAnimationFrame(() => { card.classList.add('open'); keep.focus({ preventScroll: true }); });
    },
    hide() { card.classList.remove('open'); card.hidden = true; },
  };
}
