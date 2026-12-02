import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { StreetSound, STREET_STEMS } from '../src/scripts/street/audio.ts';

describe('2D street audio stems', () => {
  it('starts with all 4 stems unmuted and toggles cleanly', () => {
    const sound = new StreetSound();
    assert.deepEqual(STREET_STEMS, ['vox', 'drums', 'bass', 'keys']);
    for (const s of STREET_STEMS) {
      assert.equal(sound.muted[s], false);
      assert.equal(sound.stemLevel(s), 0);
    }

    assert.equal(sound.toggleStem('vox'), true);
    assert.equal(sound.muted.vox, true);
    assert.equal(sound.toggleStem('vox'), false);
    assert.equal(sound.muted.vox, false);

    sound.setStemMuted('drums', true);
    assert.equal(sound.muted.drums, true);
    assert.equal(sound.stemLevel('drums'), 0);
  });
});
