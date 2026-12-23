import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DimoniState, DIMONI_POS, DIMONI_MAX_PLAYER_HITS } from '../src/scripts/walk/dimoniLogic.ts';
import { CastellersState, CASTELLERS_POS, CASTELLERS_NEAR } from '../src/scripts/walk/castellersLogic.ts';
import { TabalersState, TABALERS_BEAT_DUR } from '../src/scripts/walk/tabalersLogic.ts';

describe('El Dimoni Gegant boss state machine', () => {
  it('supports douse hits when wet, devil counter hits, phase 3 victory, and flee reset', () => {
    const dimoni = new DimoniState();
    assert.equal(dimoni.state, 'dormant');
    dimoni.start();
    assert.equal(dimoni.state, 'active');
    assert.equal(dimoni.phase, 1);

    // Dry dog cannot douse the bonfire.
    assert.equal(dimoni.tryDouse(DIMONI_POS.x + 2, DIMONI_POS.z, 0.0), 'dry');
    // Soaked dog deals Phase 1 -> Phase 2 hit.
    assert.equal(dimoni.tryDouse(DIMONI_POS.x + 2, DIMONI_POS.z, 1.0), 'hit');
    assert.equal(dimoni.hp, 2);
    assert.equal(dimoni.phase, 2);

    // Advance past counterCooldown and trigger a devil counter-bark for Phase 2 -> 3.
    const devils = [{ x: DIMONI_POS.x + 4.5, z: DIMONI_POS.z }];
    dimoni.step(1.2, { x: DIMONI_POS.x + 4, z: DIMONI_POS.z }, []);
    assert.equal(dimoni.tryDevilCounter(DIMONI_POS.x + 3.5, DIMONI_POS.z, devils), 'hit');
    assert.equal(dimoni.hp, 1);
    assert.equal(dimoni.phase, 3);

    // Final soak douse defeats El Dimoni Gegant.
    assert.equal(dimoni.tryDouse(DIMONI_POS.x, DIMONI_POS.z + 5, 0.8), 'defeated');
    assert.equal(dimoni.hp, 0);
    assert.equal(dimoni.state, 'defeated');
    assert.equal(dimoni.defeatedOnce, true);

    // Fleeing onto boardwalk/town resets dormant.
    dimoni.start();
    const fledEv = dimoni.step(0.05, { x: 24, z: -14 }, []);
    assert.equal(fledEv.fled, true);
    assert.equal(dimoni.state, 'dormant');
  });

  it('launches cinders & fanned lanes in phase 3 and claims victory after 3 hits', () => {
    const dimoni = new DimoniState();
    dimoni.start();
    dimoni.hp = 1; // Phase 3
    dimoni.attackT = 0;
    const ev1 = dimoni.step(0.05, { x: 24, z: -28 }, []);
    assert.equal(ev1.cinderVolley, 4);
    dimoni.attackT = 0;
    const ev2 = dimoni.step(0.05, { x: 24, z: -28 }, []);
    assert.equal(ev2.laneVolley, 2);

    // 3 devil hits put Dimoni in victory state.
    const dm = new DimoniState();
    dm.start();
    for (let h = 1; h <= DIMONI_MAX_PLAYER_HITS; h++) {
      dm.hitsCooldown = 0;
      const ev = dm.step(0.02, { x: 24, z: -28 }, [{ x: 24, z: -28 }]);
      assert.equal(ev.playerHit, 'devil');
      if (h === DIMONI_MAX_PLAYER_HITS) assert.equal(ev.bossWon, true);
    }
    assert.equal(dm.state, 'victory');
  });
});

describe('Plaça Castellers state machine', () => {
  const near = { x: CASTELLERS_POS.x - 4, z: CASTELLERS_POS.z };
  const far = { x: CASTELLERS_POS.x - CASTELLERS_NEAR - 5, z: CASTELLERS_POS.z };
  const runUntil = (t: CastellersState, cond: () => boolean, dog = near, max = 400) => {
    for (let i = 0; i < max && !cond(); i++) t.step(0.05, dog);
    return cond();
  };

  it('only builds with Millie nearby, then rises tier by tier to the aleta', () => {
    const t = new CastellersState();
    assert.equal(t.state, 'pinya');
    for (let i = 0; i < 100; i++) t.step(0.05, far);
    assert.equal(t.state, 'pinya', 'nobody to show off to');
    assert.ok(runUntil(t, () => t.state === 'rising'));
    assert.ok(runUntil(t, () => t.state === 'aleta'));
    assert.equal(t.built, 5);
  });

  it('a bark in the aleta window is the cheer (the goal); then the tower comes down', () => {
    const t = new CastellersState();
    runUntil(t, () => t.state === 'aleta');
    assert.equal(t.bark(far.x, far.z), 'ignored', 'too far to count');
    assert.equal(t.bark(near.x, near.z), 'cheer');
    assert.equal(t.crownedOnce, true);
    assert.equal(t.bark(near.x, near.z), 'ignored', 'one cheer per castell');
    assert.ok(runUntil(t, () => t.state === 'pinya'));
    assert.equal(t.lastResult, 'cheered');
  });

  it('offers the cheer only while a bark would count as one', () => {
    const t = new CastellersState();
    const near = { x: CASTELLERS_POS.x + 2, z: CASTELLERS_POS.z };
    assert.equal(t.canCheer(near.x, near.z), false);
    for (let i = 0; i < 60 * 120 && t.state !== 'aleta'; i++) t.step(1 / 60, near);
    assert.equal(t.canCheer(CASTELLERS_POS.x + CASTELLERS_NEAR + 1, CASTELLERS_POS.z), false);
    assert.equal(t.canCheer(near.x, near.z), true);
    assert.equal(t.bark(near.x, near.z), 'cheer');
    assert.equal(t.canCheer(near.x, near.z), false);
  });

  it('missing the aleta just lets the tower down, without the goal', () => {
    const t = new CastellersState();
    runUntil(t, () => t.state === 'aleta');
    assert.ok(runUntil(t, () => t.state === 'descending'));
    assert.equal(t.lastResult, 'missed');
    assert.equal(t.crownedOnce, false);
  });

  it('a bark while it rises makes it sway; two in quick succession bring it down, and it rebuilds', () => {
    const t = new CastellersState();
    runUntil(t, () => t.state === 'rising');
    assert.equal(t.bark(near.x, near.z), 'wobble');
    for (let i = 0; i < 30; i++) t.step(0.05, near); // 1.5 s later
    assert.equal(t.bark(near.x, near.z), 'toppled');
    assert.equal(t.state, 'toppled');
    assert.equal(t.lastResult, 'fell');
    assert.equal(t.crownedOnce, false);
    assert.ok(runUntil(t, () => t.state === 'rebuilding'));
    assert.ok(runUntil(t, () => t.state === 'pinya'));
    assert.equal(t.instability, 0);
  });

  it('one bark early on is forgiven by the time it reaches the top', () => {
    const t = new CastellersState();
    runUntil(t, () => t.state === 'rising');
    assert.equal(t.bark(near.x, near.z), 'wobble');
    assert.ok(runUntil(t, () => t.state === 'aleta'));
  });
});

describe('Rambla Tabalers squad state machine', () => {
  it('spooks Millie on close downbeats unless braved by a nearby bark', () => {
    const squad = new TabalersState();
    const x0 = squad.x;
    let spooked = false;
    for (let i = 0; i < 30; i++) {
      const ev = squad.step(TABALERS_BEAT_DUR / 10, { x: squad.x, z: squad.z }, false);
      if (ev.spooked) spooked = true;
    }
    assert.notEqual(squad.x, x0, 'squad should march east along the Rambla');
    assert.ok(spooked, 'expected downbeat near squad to spook un-braved Millie');

    assert.equal(squad.tryBarkBrave(squad.x + 20, squad.z), 'none');
    assert.equal(squad.tryBarkBrave(squad.x + 2, squad.z), 'calmed');
    assert.equal(squad.bravedOnce, true);

    // While calmed, downbeats never spook even right beside them.
    for (let i = 0; i < 30; i++) {
      const ev = squad.step(TABALERS_BEAT_DUR / 10, { x: squad.x, z: squad.z }, false);
      assert.equal(ev.spooked, false);
    }
  });
});
