import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  KickaboutState, KICK_AREA, KICK_GOAL, KICK_SHOTS, KICK_SAVES_TO_WIN,
} from '../src/scripts/walk/kickaboutLogic.ts';
import { WakeChaseState } from '../src/scripts/walk/wakeLogic.ts';

const GOAL_MID = (KICK_GOAL.z0 + KICK_GOAL.z1) / 2;

/** Run one shot to its result with a keeper policy; returns the events seen. */
function playShot(k: KickaboutState, keeper: (k: KickaboutState) => { x: number; z: number; y?: number }) {
  const seen = { saved: false, scored: false, won: false, lost: false, feinted: false };
  for (let i = 0; i < 400; i++) {
    const ev = k.step(0.02, keeper(k));
    if (ev.saved) seen.saved = true;
    if (ev.scored) seen.scored = true;
    if (ev.won) seen.won = true;
    if (ev.lost) seen.lost = true;
    if (ev.feinted) seen.feinted = true;
    if (seen.won || seen.lost) break;
    if ((seen.saved || seen.scored) && k.state === 'setup') break;
  }
  return seen;
}

/** A keeper who reads the shot: on the goal line where the ball is headed. */
const reader = (k: KickaboutState) => ({ x: KICK_GOAL.x - 0.3, z: k.state === 'flight' ? k.aimZ : GOAL_MID });
/** A keeper who never moves off the near post. */
const statue = () => ({ x: KICK_GOAL.x - 0.3, z: KICK_GOAL.z0 - 2 });

describe('Port kickabout state machine', () => {
  it('starts idle, then a round begins with the first shot being set up', () => {
    const k = new KickaboutState(1);
    assert.equal(k.state, 'idle');
    assert.equal(k.active, false);
    k.start();
    assert.equal(k.state, 'setup');
    assert.equal(k.shot, 1);
  });

  it('aims every shot inside the goal mouth', () => {
    for (let seed = 1; seed < 30; seed++) {
      const k = new KickaboutState(seed);
      k.start();
      for (let i = 0; i < 200 && k.state !== 'flight'; i++) k.step(0.02, { x: KICK_GOAL.x - 0.3, z: GOAL_MID + (seed % 5) - 2 });
      assert.equal(k.state, 'flight');
      assert.ok(k.aimZ > KICK_GOAL.z0 && k.aimZ < KICK_GOAL.z1, `aim ${k.aimZ} inside the mouth`);
    }
  });

  it('wins the round with three saves when Millie gets in front of the ball', () => {
    const k = new KickaboutState(7);
    k.start();
    let saves = 0, won = false;
    for (let s = 0; s < KICK_SHOTS && !won; s++) {
      const r = playShot(k, reader);
      if (r.saved) saves++;
      won = r.won;
    }
    assert.equal(won, true);
    assert.equal(saves, KICK_SAVES_TO_WIN);
    assert.equal(k.wonOnce, true);
    assert.equal(k.state, 'won');
  });

  it('loses the round after four goals when Millie stands aside', () => {
    const k = new KickaboutState(3);
    k.start();
    let goals = 0, lost = false;
    for (let s = 0; s < KICK_SHOTS && !lost; s++) {
      const r = playShot(k, statue);
      if (r.scored) goals++;
      lost = r.lost;
    }
    assert.equal(lost, true);
    assert.equal(goals, KICK_SHOTS - KICK_SAVES_TO_WIN + 1);
    assert.equal(k.wonOnce, false);
  });

  it('switches corners on a feint shot', () => {
    const k = new KickaboutState(11);
    k.start();
    for (let s = 0; s < 3; s++) playShot(k, statue); // concede three; the fourth shot is a feint
    assert.equal(k.shot, 4);
    assert.equal(k.kind, 'feint');
    let feinted = false, shown = 0;
    for (let i = 0; i < 400 && !feinted; i++) {
      if (k.state === 'windup') shown = k.shownZ;
      feinted = !!k.step(0.02, statue()).feinted;
    }
    assert.equal(feinted, true);
    assert.notEqual(Math.sign(k.aimZ - GOAL_MID), Math.sign(shown - GOAL_MID), 'the feint goes to the other corner');
  });

  it('only counts a lob as saved when it is low enough to reach', () => {
    const k = new KickaboutState(5);
    k.start();
    playShot(k, reader); // shot 1: ground
    assert.equal(k.kind, 'lob');
    // Rushing out to the middle of the lob's path: the ball sails over.
    const r = playShot(k, (kk) => {
      if (kk.state !== 'flight') return { x: KICK_GOAL.x - 0.3, z: GOAL_MID };
      return { x: kk.ball.x, z: kk.ball.z, y: 0 };
    });
    assert.equal(r.saved, true, 'a keeper glued to the ball catches it as it comes down');
    const k2 = new KickaboutState(5);
    k2.start();
    playShot(k2, reader);
    let over = false;
    for (let i = 0; i < 400; i++) {
      const midX = (KICK_GOAL.x + -198) / 2;
      const ev = k2.step(0.02, { x: midX, z: -12 });
      if (k2.state === 'flight' && Math.abs(k2.ball.x - midX) < 0.2) over = k2.ball.y > 1.3;
      if (ev.saved || ev.scored) break;
    }
    assert.equal(over, true, 'mid-flight the lob is out of reach');
  });

  it('calls the game off when Millie leaves the quay', () => {
    const k = new KickaboutState(2);
    k.start();
    const ev = k.step(0.05, { x: KICK_AREA.x1 + KICK_AREA.slack + 1, z: -6 });
    assert.equal(ev.quit, true);
    assert.equal(k.state, 'idle');
  });
});

describe('Harbor Boat Wake Surge state machine', () => {
  it('triggers only mid-pontoon, hits stragglers on the pontoon, and escapes at the stone quay', () => {
    const wake = new WakeChaseState();
    assert.equal(wake.canTrigger(-124, -20, false, false), null, 'quay ramp edge should not trigger yet');
    assert.equal(wake.canTrigger(-124, -40, true, false), null, 'must not overlap another threat');
    assert.equal(wake.canTrigger(-124, -40, false, false), 'A');

    wake.start('A');
    assert.equal(wake.active, true);
    assert.equal(wake.pontoon, 'A');

    // Escaping to quay before wave arrives wins cleanly.
    const esc = wake.step(0.5, { x: -124, z: -17.5 }, { x: -124, z: -18.5 });
    assert.equal(esc, 'escaped');
    assert.equal(wake.active, false);

    // Waiting halfway down Pontoon B until wave reaches dog scores a hit.
    wake.reset();
    wake.start('B');
    let result = 'active';
    for (let i = 0; i < 120; i++) {
      result = wake.step(0.1, { x: -150, z: -38 }, { x: -150, z: -36 });
      if (result !== 'active') break;
    }
    assert.equal(result, 'hit');
    assert.equal(wake.active, false);
  });
});
