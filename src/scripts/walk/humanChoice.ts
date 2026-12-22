/*
  Which human Millie takes out, picked with the toolbar button and remembered in this browser.
  New players get "him", the series' default look. Storage can be blocked, so every read and
  write is guarded.
*/
export type HumanId = 'him' | 'her';

export const HUMAN_KEY = 'walk3d-human';

export function loadHuman(): HumanId {
  try { return localStorage.getItem(HUMAN_KEY) === 'her' ? 'her' : 'him'; } catch { return 'him'; }
}

export function saveHuman(id: HumanId): void {
  try { localStorage.setItem(HUMAN_KEY, id); } catch { /* storage blocked */ }
}

export const otherHuman = (id: HumanId): HumanId => (id === 'him' ? 'her' : 'him');
