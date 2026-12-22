import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NOTICES, SHOP_SIGNS, SIGN_LIST, TRADES, decode, encode, signIndex, tradeAt } from '../src/scripts/walk/shopTrades.ts';

describe('shop fronts', () => {
  it('read every sign number back from its instance scale, with the scale close to 1', () => {
    for (let k = 0; k < SIGN_LIST.length; k++) {
      assert.equal(decode(encode(k)), k);
      assert.ok(encode(k) < 1.7);
    }
  });
  it('never put the same trade twice in twelve bays', () => {
    for (const seed of [0, 0.31, 0.77, 0.999]) {
      assert.equal(new Set(Array.from({ length: 12 }, (_, i) => tradeAt(seed, i))).size, 12);
    }
  });
  it('never repeat a hand-placed shop on its block, nor put a trade next to itself', () => {
    for (const taken of TRADES) {
      const row = Array.from({ length: 12 }, (_, i) => tradeAt(0.4, i, [taken]));
      assert.ok(!row.includes(TRADES.indexOf(taken)));
      row.forEach((t, i) => assert.notEqual(t, row[i + 1]));
    }
  });
  it('index the signs by trade, with the shutter notices last', () => {
    TRADES.forEach((t, i) => SHOP_SIGNS[t].forEach((s, v) => assert.equal(SIGN_LIST[signIndex(i, v)], s)));
    assert.deepEqual(SIGN_LIST.slice(-NOTICES.length), NOTICES);
  });
});
