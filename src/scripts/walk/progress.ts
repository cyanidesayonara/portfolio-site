/*
  Phase 5: goals grouped by district, and walk progress saved in this browser.

  Each goal belongs to an area (one or more streamed districts, or "anywhere").
  The goals card shows the area Millie is in, with the others summed up, and
  finishing every goal in an area pays a bonus.

  Progress (finished goals, partial counts, bones) lives in localStorage under
  one versioned key. Storage can be blocked or empty (private windows, cleared
  site data), so every read and write is guarded and the game runs without it.
*/
import type { GoalRow } from './hud';

export interface Area {
  id: string;
  label: string;
  /** Level district ids this area covers (none for "anywhere"). */
  districts: string[];
}

export const AREAS: Area[] = [
  { id: 'seafront', label: 'Seafront and beach', districts: ['seafront'] },
  { id: 'marina', label: 'The Marina', districts: ['marina'] },
  { id: 'farcoast', label: 'Les Tres Xemeneies', districts: ['farport', 'farbeach', 'xemeneies'] },
  { id: 'gorg', label: 'Canal i Galeria', districts: ['gorg'] },
  { id: 'ronda', label: 'Palau i Parc', districts: ['tarradellas', 'ronda'] },
  { id: 'fabrica', label: 'La Fàbrica', districts: ['fabrica'] },
  { id: 'santpau', label: 'Sant Pau i Prim', districts: ['santpau', 'canmercader', 'plcasagemes', 'gavines', 'cansolei'] },
  { id: 'progres', label: 'Pep Ventura', districts: ['progres', 'gas', 'conquista', 'cotonifici', 'cervantes', 'ponentdalt', 'barodemalda', 'lichang', 'placabadalona'] },
  { id: 'town', label: 'Rambla and Carrer del Mar', districts: ['rambla', 'town'] },
  { id: 'plaza', label: 'Plaça del Mercat', districts: ['plaza', 'pompeu'] },
  { id: 'hill', label: 'Dalt de la Vila', districts: ['hill', 'santfelip', 'collipujoldalt'] },
  { id: 'any', label: 'Anywhere', districts: [] },
];

export const areaOfDistrict = (districtId: string) =>
  AREAS.find((a) => a.districts.includes(districtId))?.id ?? 'seafront';

/** Bones for finishing every goal in an area. */
export const AREA_BONUS = 5;

/** v1's save. Never rename it: players' progress lives under it. */
export const PROGRESS_KEY = 'walk3d-progress-v1';

export interface Saved {
  v: 1;
  goals: Record<string, { done: boolean; count?: number }>;
  bones: number;
  /** Completed one-off quest/collectible keys so favors and finishes are not double-counted on reload. */
  done?: string[];
  /** The best combo so far, for the card at the end of the walk. */
  best?: number;
}

export function loadProgress(key = PROGRESS_KEY): Saved | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const s = JSON.parse(raw) as Saved;
    if (s?.v !== 1 || typeof s.goals !== 'object') return null;
    return s;
  } catch {
    return null;
  }
}

export function saveProgress(goals: GoalRow[], bones: number, done?: Iterable<string>, key = PROGRESS_KEY, best = 0) {
  const s: Saved = { v: 1, goals: {}, bones };
  for (const g of goals) {
    if (g.done || g.count) s.goals[g.id] = g.target ? { done: g.done, count: g.count ?? 0 } : { done: g.done };
  }
  if (done) s.done = [...done];
  if (best > 0) s.best = best;
  try { localStorage.setItem(key, JSON.stringify(s)); } catch { /* storage blocked */ }
}

export function clearProgress(key = PROGRESS_KEY) {
  try { localStorage.removeItem(key); } catch { /* storage blocked */ }
}
