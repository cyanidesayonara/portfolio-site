import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HUMAN_KEY, loadHuman, otherHuman, saveHuman } from '../src/scripts/walk/humanChoice.ts';

const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const put = (v: unknown) => Object.defineProperty(globalThis, 'localStorage', { value: v, configurable: true });

describe('choosing the human', () => {
  afterEach(() => { if (real) Object.defineProperty(globalThis, 'localStorage', real); else delete (globalThis as Record<string, unknown>).localStorage; });
  it('starts with him, and remembers a choice', () => {
    const m = new Map<string, string>();
    put({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) });
    assert.equal(loadHuman(), 'him');
    saveHuman(otherHuman('him'));
    assert.equal(loadHuman(), 'her');
    m.set(HUMAN_KEY, 'nonsense');
    assert.equal(loadHuman(), 'him');
  });
  it('works with storage blocked', () => {
    const no = () => { throw new Error('blocked'); };
    put({ getItem: no, setItem: no });
    saveHuman('her');
    assert.equal(loadHuman(), 'him');
  });
});
