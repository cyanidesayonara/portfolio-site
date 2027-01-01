import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GAME_TEXT, gameTextMisses, setGameLocale, t } from '../src/i18n/game.ts';

/*
  Every English string the 3D walk hands its HUD (toasts, banners, shouts, combos, boss bars,
  prompt and goal labels, quest rewards) must have a Spanish and Catalan entry. This scans the
  source the way the strings reach the HUD; text with no letters, ids and the names below are
  left out on purpose.
*/
const UNTRANSLATED = new Set([
  // Dog and kid names, proper names, brands and booth names stay as they are.
  'Coco', 'Lola', 'Rocky', 'Bimba', 'Estació', 'Metro', 'Tofu', 'Fruiteria', 'Mural', 'Mirador', 'Tramvia',
  'Streetball', 'Esmolet', 'La Neteja', 'Correfoc', 'Dimoni', 'Tabalers', 'Pipicà', 'Mercat', 'Carrer del Mar',
  'Museu', 'Torre Vella', 'Església', 'Port', 'Far del Port', 'Canal', 'Galeria', "Palau d'Esports", 'Canal i Galeria', 'Palau i Parc',
  'La Fàbrica', 'Sant Pau i Prim', 'Plaça del Mercat', 'Plaça de Pompeu Fabra', "Avinguda d'en Martí Pujol", 'Dalt de la Vila',
  'Path of Leash Resistance', 'Path of Leash Resistance 2', 'Leash Fiesta', 'Glorious Intersection', 'Hill to Die On', 'Eschaton: Interdependence Day', 'La Rambla', 'Montgat', 'Sant Adrià', 'Les Tres Xemeneies',
  // Lens sizes on the Eat Prey Nap panel, and the off-map test district.
  '28 mm', '40 mm', '55 mm', 'Test district',
]);

const WALK = path.join(import.meta.dirname, '..', 'src', 'scripts', 'walk');
const lit = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
const litsIn = (code: string) => [...code.matchAll(lit)].map((m) => (m[1] ?? m[2] ?? m[3]).replace(/\\'/g, "'"));
function argsAt(src: string, open: number): string {
  let depth = 0;
  let q: string | null = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return src.slice(open + 1, i);
  }
  return '';
}

function hudStrings(): Map<string, string> {
  const out = new Map<string, string>();
  const add = (raw: string, where: string) => {
    const s = raw.replace(/\$\{[^}]*\}/g, '{}').trim();
    if (!/[A-Za-z]{2}/.test(s) || /^(#|\.|\/|[a-z_]+:|[a-z0-9_-]+$)/.test(s)) return;
    if (!out.has(s)) out.set(s, where);
  };
  for (const f of fs.readdirSync(WALK).filter((n) => n.endsWith('.ts'))) {
    const src = fs.readFileSync(path.join(WALK, f), 'utf8').replace(/\r\n/g, '\n');
    for (const m of src.matchAll(/(?:hud\.(?:toast|banner|shout|combo|setBoss)|\b(?:finishQuest|addBones|addCombo))\(/g)) {
      for (const s of litsIn(argsAt(src, m.index! + m[0].length - 1))) add(s, f);
    }
    for (const m of src.matchAll(/\blabel: /g)) {
      for (const s of litsIn(src.slice(m.index! + 7, m.index! + 400).split(/[,}\n]/)[0])) add(s, f);
    }
    for (const m of src.matchAll(/(?:const|function)\s+(?:prompt|barkPrompt|banner|bannerText)\b/g)) {
      const end = src.indexOf('\n  };', m.index!);
      const body = src.slice(m.index!, end > 0 ? end : m.index! + 2000);
      for (const s of litsIn(body)) if (/\s/.test(s) || /^[A-Z]/.test(s)) add(s, f);
    }
  }
  return out;
}

/** What Millie and her human say (the townsfolk keep their Catalan). */
function ownLines(): Map<string, string> {
  const out = new Map<string, string>();
  for (const f of fs.readdirSync(WALK).filter((n) => n.endsWith('.ts'))) {
    const src = fs.readFileSync(path.join(WALK, f), 'utf8').replace(/\r\n/g, '\n');
    for (const m of src.matchAll(/\b(humanSay\(|hud\.say\('(?:human|dog)',|\bsay\((?:'human'|'dog'|human|dog),)/g)) {
      const a = argsAt(src, src.indexOf('(', m.index!));
      const first = m[1].startsWith('humanSay') ? a : a.slice(a.indexOf(',') + 1);
      for (const s of litsIn(first.split(/,\s*[\d.]+\s*(?:,|$)/)[0])) {
        const k = s.replace(/\$\{[^}]*\}/g, '{}');
        if (/[A-Za-z]{2}/.test(k) && !/^(paper|win|loud|walk)$/.test(k) && !out.has(k)) out.set(k, f);
      }
    }
  }
  return out;
}

/** Text the 2D street draws: bubbles, toasts, goals, banner prompts, touch buttons, signs. */
function streetStrings(): Map<string, string> {
  const out = new Map<string, string>();
  const dir = path.join(WALK, '..', 'street');
  const add = (raw: string, where: string) => {
    const s = raw.replace(/\$\{[^}]*\}/g, '{}').trim();
    // A fragment cut from a nested template (`${a ? '' : ...}`) is not a real string.
    if (s.includes('${')) return;
    if (/[A-Za-z]{2}/.test(s) && !/^[a-z0-9_-]+$/.test(s) && !out.has(s)) out.set(s, where);
  };
  for (const f of ['game.ts', 'world.ts']) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n');
    for (const m of src.matchAll(/\b(say|complete|drawRidePill|fillText)\(/g)) {
      const a = argsAt(src, m.index! + m[0].length - 1);
      // say(who, text, ...) and complete(key, label): skip the first argument.
      const body = m[1] === 'say' || m[1] === 'complete' ? a.slice(a.indexOf(',') + 1) : a.split(/,\s*[\w.]+\s*[+-]?/)[0];
      for (const s of litsIn(body)) if (m[1] !== 'fillText' || /^[A-Z]/.test(s)) add(s, f);
    }
    for (const m of src.matchAll(/toast = \{ text: |\blabel: /g)) {
      for (const s of litsIn(src.slice(m.index! + m[0].length, m.index! + 300).split(/[,}\n]/)[0])) add(s, f);
    }
    for (const fn of ['bannerText', 'goalItems', 'sayCaption']) {
      const at = src.indexOf(`function ${fn}(`);
      if (at < 0) continue;
      for (const s of litsIn(src.slice(at, src.indexOf('\n  }\n', at)))) add(s, f);
    }
  }
  return out;
}

const STREET_UNTRANSLATED = new Set([
  'TAB', 'L2', 'R1', 'M', 'VOX', 'DRM', 'BAS', 'KEY', 'GELATERIA', 'FORN', 'FLORS', 'BAR', 'Estació', 'Metro',
]);

describe('game UI text', () => {
  afterEach(() => setGameLocale('en'));

  it('translates every HUD string in the 3D walk', () => {
    setGameLocale('es');
    const missing: string[] = [];
    for (const [s, where] of hudStrings()) {
      if (UNTRANSLATED.has(s)) continue;
      // Templates with {} are checked by shape: the key itself must exist or match a template.
      gameTextMisses.clear();
      t(s);
      if (gameTextMisses.size) missing.push(`${where}: ${s}`);
    }
    assert.deepEqual(missing, []);
  });

  it('translates every line Millie and her human say', () => {
    setGameLocale('ca');
    const missing: string[] = [];
    for (const [s, where] of ownLines()) {
      gameTextMisses.clear();
      t(s);
      if (gameTextMisses.size) missing.push(`${where}: ${s}`);
    }
    assert.deepEqual(missing, []);
  });

  it('translates everything the 2D street draws', () => {
    setGameLocale('es');
    const missing: string[] = [];
    for (const [s, where] of streetStrings()) {
      if (STREET_UNTRANSLATED.has(s)) continue;
      gameTextMisses.clear();
      t(s);
      if (gameTextMisses.size) missing.push(`${where}: ${s}`);
    }
    assert.deepEqual(missing, []);
  });

  it('gives every entry both a Spanish and a Catalan text with matching placeholders', () => {
    for (const [en, [es, ca]] of Object.entries(GAME_TEXT)) {
      assert.ok(es && ca, `empty translation for ${en}`);
      const holes = (s: string) => s.split('{}').length;
      assert.equal(holes(es), holes(en), `es placeholders for ${en}`);
      assert.equal(holes(ca), holes(en), `ca placeholders for ${en}`);
      const keys = (s: string) => (s.match(/\[[^\]]+\]/g) ?? []).join();
      assert.equal(keys(es), keys(en), `es keycaps for ${en}`);
      assert.equal(keys(ca), keys(en), `ca keycaps for ${en}`);
    }
  });

  it('translates the 2D goal rows with their counters', () => {
    setGameLocale('ca');
    assert.equal(t('Mark 5 spots (3/5)'), 'Marca 5 llocs (3/5)');
    assert.equal(t('Goal done: find 5 bones'), 'Objectiu complert: troba 5 ossos');
  });

  it('leaves English alone and falls back to it', () => {
    setGameLocale('en');
    assert.equal(t('OFF LEASH!'), 'OFF LEASH!');
    setGameLocale('es');
    assert.equal(t('Something nobody wrote'), 'Something nobody wrote');
  });

  it('fills templates, translating the parts and passing numbers through', () => {
    setGameLocale('es');
    assert.equal(t('BREAD RETURNED +4'), 'PAN DEVUELTO +4');
    assert.equal(t('GOALS 3/39'), 'OBJETIVOS 3/39');
    setGameLocale('ca');
    assert.equal(t('Delivery rush (1/2): duck into the tree line!'), 'Allau de repartiments (1/2): fica’t entre els arbres!');
    assert.equal(t('Visit About'), 'Visita Sobre mi');
  });

  it('matches all-caps shouts of sentence-case keys', () => {
    setGameLocale('es');
    assert.equal(t('SEAFRONT AND BEACH DONE +5'), 'PASEO MARÍTIMO Y PLAYA COMPLETADO +5');
  });
});
