import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { keyed } from '../src/scripts/walk/keycaps.ts';

const plain = (html: string) => html.replace(/<[^>]+>/g, '');
const onTouch = (html: string) => html.replace(/<span class="gk">.*?<\/span>/g, '');

describe('keys named in messages', () => {
  it('become keycaps, or the gamepad button they stand for', () => {
    assert.equal(plain(keyed('Then bark [E] to cheer!')), 'Then bark E to cheer!');
    assert.equal(plain(keyed('Then bark [E] to cheer!', () => 'X')), 'Then bark X to cheer!');
  });
  it('can be left out on touch screens without leaving a gap', () => {
    assert.equal(onTouch(keyed('Bark [E] in goal, or bark [E], now')), 'Bark in goal, or bark, now');
    assert.equal(onTouch(keyed('Tira’m la pilota [E]!')), 'Tira’m la pilota!');
  });
  it('leave the rest of the text as text', () => assert.equal(keyed('<b> & co'), '&lt;b&gt; &amp; co'));
});
