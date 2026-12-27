import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  KickaboutState, KICK_AREA, KICK_GOAL, KICK_SHOTS, KICK_SAVES_TO_WIN,
} from '../src/scripts/walk/kickaboutLogic.ts';
import {
  SwellChaseState, swellS, swellPoint, SWELL_CORNER_S, SWELL_END_S, SWELL_FAR_S, SWELL_TRIGGER_S, SWELL_SPAN,
} from '../src/scripts/walk/swellLogic.ts';
import { BREAKWATER, onBreakwater } from '../src/scripts/walk/marinaGeom.ts';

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

describe('Llevant swell on the breakwater', () => {
  const STEM_X = (BREAKWATER.x0 + BREAKWATER.x1) / 2;
  /** Walk Millie (and her human 1.5 m behind) inbound along the walkway from s0, at speed v. */
  const inbound = (sw: SwellChaseState, s0: number, v: number, maxT = 40) => {
    let s = s0, res = 'active';
    for (let t = 0; t < maxT && res === 'active'; t += 0.05) {
      s -= v * 0.05;
      const d = s >= 0 ? swellPoint(s) : { x: STEM_X, z: BREAKWATER.rampZ1 - s };
      const hs = s + 1.5;
      const h = hs >= 0 ? swellPoint(hs) : { x: STEM_X, z: BREAKWATER.rampZ1 - hs };
      res = sw.step(0.05, d, h);
    }
    return res;
  };

  it('maps the walkway from the root ramp, round the corner, to the lighthouse end', () => {
    assert.equal(swellS(STEM_X, BREAKWATER.rampZ1), 0);
    const corner = swellPoint(SWELL_CORNER_S);
    assert.ok(onBreakwater(corner.x, corner.z));
    const end = swellPoint(SWELL_END_S);
    assert.ok(onBreakwater(end.x - 0.5, end.z));
    for (const s of [5, 30, SWELL_CORNER_S + 10, SWELL_END_S - 5]) {
      const p = swellPoint(s);
      assert.ok(Math.abs(swellS(p.x, p.z) - s) < 1e-9, `round trip at ${s}`);
    }
  });

  it('starts only well out on the breakwater, once Millie heads back, and never during another threat', () => {
    const sw = new SwellChaseState();
    const out = swellPoint(SWELL_TRIGGER_S + 10);
    assert.equal(sw.canTrigger(out.x, out.z, false, false), false, 'standing still does not start a set');
    // Walking further out does not start it either.
    for (let s = SWELL_TRIGGER_S + 10; s < SWELL_TRIGGER_S + 20; s += 0.5) {
      const p = swellPoint(s);
      assert.equal(sw.canTrigger(p.x, p.z, false, false), false);
    }
    // Near the root it never starts.
    const near = new SwellChaseState();
    for (let s = 20; s > 10; s -= 0.5) { const p = swellPoint(s); assert.equal(near.canTrigger(p.x, p.z, false, false), false); }
    // Nor out by the lighthouse, from where the way back would be a long one.
    const far = new SwellChaseState();
    for (let s = SWELL_END_S - 2; s > SWELL_FAR_S; s -= 0.5) { const p = swellPoint(s); assert.equal(far.canTrigger(p.x, p.z, false, false), false); }
    // Heading back from far out does, unless something else is going on.
    const busy = new SwellChaseState();
    let started = false, startedBusy = false;
    for (let s = SWELL_TRIGGER_S + 20; s > SWELL_TRIGGER_S; s -= 0.5) {
      const p = swellPoint(s);
      startedBusy ||= busy.canTrigger(p.x, p.z, true, false);
      started ||= sw.canTrigger(p.x, p.z, false, false);
    }
    assert.equal(startedBusy, false);
    assert.equal(started, true);
  });

  it('lets the pair hurrying back (the human at 3.4 m/s) reach the quay ahead of the set, even from the lighthouse end', () => {
    for (const s0 of [SWELL_TRIGGER_S, 60, SWELL_END_S - 2]) {
      const sw = new SwellChaseState();
      const p = swellPoint(s0);
      sw.start(p.x, p.z);
      assert.ok(sw.front > s0);
      assert.equal(inbound(sw, s0, 3.4, 80), 'escaped', `from ${s0}`);
      assert.equal(sw.active, false);
    }
  });

  it('catches Millie if she dawdles, with the breaker landing on her stretch of walkway', () => {
    const sw = new SwellChaseState();
    const p = swellPoint(60);
    sw.start(p.x, p.z);
    assert.equal(inbound(sw, 60, 0.5), 'hit');
    assert.ok(sw.lastHit && Math.abs(sw.lastHit.s - 60) <= SWELL_SPAN + 20);
    assert.ok(sw.cooldown > 0);
  });

  it('shows every breaker before it crashes', () => {
    const sw = new SwellChaseState();
    const p = swellPoint(70);
    sw.start(p.x, p.z);
    let seenIncoming = false;
    for (let i = 0; i < 20; i++) {
      sw.step(0.05, { x: STEM_X, z: BREAKWATER.rampZ1 + 5 }, { x: STEM_X, z: BREAKWATER.rampZ1 - 3 });
      if (sw.incoming.length) seenIncoming = true;
    }
    assert.equal(seenIncoming, true);
  });
});
