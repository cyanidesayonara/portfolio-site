import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  Leash,
  applyTug,
  capStretch,
  WhirlDetector,
  whirlBudget,
  YANK_TIME,
  YANK_SHORTEN,
  YANK_REACT,
  YANK_HUMAN_MASS,
  yankRest,
  yankReact,
  reelToward,
  REEL_SPEED,
  type Body,
  type Obstacle,
} from '../src/scripts/walk/leash.ts';

const DT = 1 / 60;

function settle(
  leash: Leash,
  dog: { x: number; z: number },
  hand: { x: number; z: number },
  obstacles: Obstacle[],
  frames: number,
) {
  for (let i = 0; i < frames; i++) {
    leash.step(dog, hand, obstacles, DT);
  }
}

function orbit(
  leash: Leash,
  cx: number,
  cz: number,
  fromR: number,
  toR: number,
  degs: number,
  hand: { x: number; z: number },
  obstacles: Obstacle[],
) {
  const steps = Math.max(1, Math.round(Math.abs(degs)));
  const dog = { x: cx + fromR, z: cz };
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const r = fromR + (toR - fromR) * t;
    const a = ((degs * t) * Math.PI) / 180;
    dog.x = cx + Math.cos(a) * r;
    dog.z = cz + Math.sin(a) * r;
    leash.step(dog, hand, obstacles, DT);
  }
  return dog;
}

describe('Leash rope physics (meter scale, ported from Godot suite)', () => {
  it('tracks stretched chord length and aims dog end tangent back along rope', () => {
    const pole: Obstacle = { x: 0, z: 0, r: 0.14, kind: 'pole' };
    const dog = { x: 0.9, z: 0 };
    const hand = { x: -2.9, z: 0 };
    const leash = new Leash(dog, hand);
    leash.rest = 3.82; // 260 px at 68 px/m

    dog.x = 1.5;
    dog.z = 0.25;
    settle(leash, dog, hand, [pole], 120);

    const chord = Math.hypot(dog.x - hand.x, dog.z - hand.z);
    assert.ok(
      Math.abs(leash.length - chord) < 0.25,
      `used length (${leash.length.toFixed(2)}) should track ~${chord.toFixed(2)} m chord`,
    );
    const { dog: dogDir } = leash.ends();
    // Pointing from dog back toward human (~-x)
    assert.ok(dogDir.x < -0.9, `expected dog end tangent back toward human, got x=${dogDir.x}`);
    assert.ok(leash.taut > 0.9, `expected stretched rope to register taut (got ${leash.taut})`);
  });

  it('ramps taut continuously across the onset band and scales applyTug force', () => {
    const dogPos = { x: 0, z: 0 };
    const handPos = { x: 5, z: 0 };
    const leash = new Leash(dogPos, handPos);
    leash.rest = 5;

    const samples: number[] = [];
    for (let i = 0; i <= 10; i++) {
      handPos.x = 5 * (1 + i * 0.005);
      leash.reset(dogPos, handPos);
      samples.push(leash.taut);
    }

    assert.ok(samples[0] <= 0.001, `taut at rest should be 0 (got ${samples[0]})`);
    assert.ok(samples[samples.length - 1] >= 0.99, `taut past onset should reach 1 (got ${samples[samples.length - 1]})`);
    for (let i = 1; i < samples.length; i++) {
      assert.ok(samples[i] + 1e-6 >= samples[i - 1], `taut should be monotonic at step ${i}`);
      assert.ok(samples[i] >= 0 && samples[i] <= 1, `taut must remain normalized [0, 1]`);
    }
    assert.ok(samples[5] > 0.1 && samples[5] < 0.9, `midpoint onset expected between 0.1 and 0.9 (got ${samples[5]})`);

    // Zero force at rest; positive tension once stretched
    const dogBody: Body = { x: 0, z: 0, vx: 0, vz: 0 };
    const humanBody: Body = { x: 5, z: 0, vx: 0, vz: 0 };
    leash.reset(dogBody, humanBody);
    const tRest = applyTug(leash, dogBody, humanBody, {
      dogMass: 2, humanMass: 4, dogPulling: true, planted: false, dt: DT, poles: [],
    });
    assert.equal(tRest, 0);

    humanBody.x = 5.4;
    leash.reset(dogBody, humanBody);
    const tPull = applyTug(leash, dogBody, humanBody, {
      dogMass: 2, humanMass: 4, dogPulling: true, planted: false, dt: DT, poles: [],
    });
    assert.ok(tPull > 0 && humanBody.vx < 0 && dogBody.vx > 0, 'tension should pull human and dog together');
  });

  it('winds around a pole when orbiting, cinches when pulled taut, and slips off under hard pull-away', () => {
    const pole: Obstacle = { x: 0, z: 0, r: 0.17, kind: 'pole' };
    const hand = { x: -1.2, z: 0 };
    const dog = { x: 1.8, z: 0 };
    const leash = new Leash(dog, hand);
    leash.rest = 3.82;

    settle(leash, dog, hand, [pole], 60);
    const endDog = orbit(leash, 0, 0, 1.8, 0.45, 720, hand, [pole]);
    settle(leash, endDog, hand, [pole], 30);
    assert.ok(
      Math.abs(leash.winding) > 1.0,
      `spiral wrap should build > 1.0 turn (got ${leash.winding.toFixed(2)})`,
    );

    // Pull outward to cinch the coil onto the pole
    endDog.x = 0;
    endDog.z = 1.35;
    settle(leash, endDog, hand, [pole], 90);
    assert.ok(leash.contacts >= 1, `taut coil should contact the pole (got ${leash.contacts})`);
    assert.ok(
      Math.abs(leash.staticWinding) > 0.4,
      `taut pole wrap should produce staticWinding for pulley boost (got ${leash.staticWinding.toFixed(2)})`,
    );

    const straightDx = endDog.x - hand.x;
    const straightDz = endDog.z - hand.z;
    const straightLen = Math.hypot(straightDx, straightDz) || 1;
    const { human: humanDir } = leash.ends();
    const dot = (humanDir.x * straightDx + humanDir.z * straightDz) / straightLen;
    assert.ok(dot < 0.92, `wound human pull should curve around pole rather than aim straight at dog (dot=${dot.toFixed(2)})`);

    // Pull far to the same side as the human so sustained tension slips the coil off
    endDog.x = -6.3;
    endDog.z = 4.7;
    settle(leash, endDog, hand, [pole], 900);
    const chord = Math.hypot(endDog.x - hand.x, endDog.z - hand.z);
    assert.ok(
      leash.length < chord * 1.2,
      `sustained pull should slip coil off pole (length=${leash.length.toFixed(2)}, chord=${chord.toFixed(2)})`,
    );
    assert.ok(Math.abs(leash.winding) < 0.5, `pulled-free rope should unwind (winding=${leash.winding.toFixed(2)})`);

    for (const p of leash.pts) {
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), 'all rope vertices stay finite');
    }
  });

  it('triggers WhirlDetector only after sustained wrap tension and preserves CW/CCW coil sign + cooldown', () => {
    const pole: Obstacle = { x: 0, z: 0, r: 0.17, kind: 'pole' };

    for (const dir of [1, -1] as const) {
      const detector = new WhirlDetector();
      const hand = { x: -0.75, z: 0 };
      const dog = { x: 1.6, z: 0 };
      const leash = new Leash(dog, hand);
      leash.rest = 2.6;

      settle(leash, dog, hand, [pole], 30);
      const endDog = orbit(leash, 0, 0, 1.6, 0.5, dir * 720, hand, [pole]);
      // Pull taut outward so excess > 0.12 m and pole stays within 1.03 m of human
      endDog.x = 2.2;
      endDog.z = dir * 0.4;
      settle(leash, endDog, hand, [pole], 20);

      let triggered: { pole: Obstacle; coil: number } | null = null;
      for (let i = 0; i < 40; i++) {
        leash.step(endDog, hand, [pole], DT);
        triggered = detector.update(leash, hand, DT);
        if (triggered) break;
      }
      assert.ok(triggered !== null, `expected WhirlDetector to fire for dir=${dir}`);
      assert.equal(triggered!.pole, pole);
      // game3d.ts unwinds with dir = -Math.sign(coil), so coil sign is opposite dog orbit dir
      assert.equal(Math.sign(triggered!.coil), -dir, `coil sign should oppose orbit direction dir=${dir}`);

      // Immediate second update within cooldown must not re-fire
      const immediate = detector.update(leash, hand, DT);
      assert.equal(immediate, null, 'WhirlDetector should respect cooldown immediately after firing');
    }
  });

  it('measures single-wrap CW/CCW pole coils with exact unwinding sign and bounded whirlBudget', () => {
    const pole: Obstacle = { x: 0, z: 0, r: 0.17, kind: 'pole' };
    const TAU = Math.PI * 2;
    for (const dir of [1, -1] as const) {
      const hand = { x: -0.75, z: 0 };
      const dog = { x: 1.5, z: 0 };
      const leash = new Leash(dog, hand);
      leash.rest = 3.0;
      settle(leash, dog, hand, [pole], 20);
      const endDog = orbit(leash, 0, 0, 1.5, 0.55, dir * 360, hand, [pole]);
      endDog.x = 2.4;
      endDog.z = dir * 0.3;
      settle(leash, endDog, hand, [pole], 25);

      const coil = leash.nearestPoleCoil;
      assert.equal(Math.sign(coil), -dir, `single-wrap coil sign should oppose orbit dir=${dir} (got ${coil.toFixed(2)})`);
      const turns = Math.abs(coil) / TAU;
      assert.ok(turns > 0.35 && turns < 1.5, `single wrap should measure ~0.4-1.5 turns, not inflated (got ${turns.toFixed(2)})`);
      const budgetTurns = whirlBudget(coil) / TAU;
      assert.ok(budgetTurns >= 0.75 && budgetTurns <= 1.5, `single-wrap budget should be ~0.75-1.5 turns (got ${budgetTurns.toFixed(2)})`);
    }
    assert.ok(Math.abs(whirlBudget(0.2 * TAU) / TAU - 0.75) < 1e-6, 'minimum whirl budget is 0.75 turns');
    assert.ok(Math.abs(whirlBudget(5.0 * TAU) / TAU - 2.0) < 1e-6, 'maximum whirl budget is capped at 2.0 turns');
  });

  it('caps stretch at 1.15x rest length and splits displacement by inverse mass', () => {
    const dog = { x: 0, z: 0 };
    const human = { x: 6.2, z: 0 };
    const leash = new Leash(dog, human);
    leash.rest = 5;

    const over = capStretch(leash, dog, human, 2, 4);
    assert.ok(Math.abs(over - 0.45) < 1e-6, `overshoot past 5*1.15=5.75 should be 0.45 (got ${over})`);
    assert.ok(Math.abs(dog.x - 0.3) < 1e-6, 'lighter dog moves 2/3 of overshoot');
    assert.ok(Math.abs((6.2 - human.x) - 0.15) < 1e-6, 'heavier human moves 1/3 of overshoot');
  });
});

/**
  A cut-down copy of game3d.ts physicsStep around a leash correction: Millie
  pulls away at walking pace, the human trails her, and at t = 1 s the human
  yanks. Returns the largest distance Millie moves in one 60 fps frame during
  the yank, and how far the human moves away from her (positive = back).
*/
function simulateYank(eased: boolean, dogInput: boolean) {
  const H = 1 / 120;
  const dog = { x: 0, z: 0, vx: 0, vz: 0 };
  const human = { x: 5, z: 0, vx: 0, vz: 0 };
  const leash = new Leash(dog, human);
  leash.rest = 5;
  let yank: null | { t: number; from: number; to: number } = null;
  let haulT = 0;
  let maxStep = 0, lastX = 0, lastZ = 0, humanX0 = 0, humanBack = 0;
  for (let i = 0; i < 240; i++) {
    const time = i * H;
    const input = dogInput || time < 1;
    if (time >= 1 && haulT === 0) {
      haulT = 0.5;
      humanX0 = human.x;
      if (eased) {
        yank = { t: 0, from: leash.rest, to: leash.rest * YANK_SHORTEN };
        const { dog: dd } = leash.ends();
        dog.vx += dd.x * 3; dog.vz += dd.z * 3;
      } else leash.rest *= YANK_SHORTEN;
    }
    const yanking = !!yank && yank.t < YANK_TIME;
    const acc = (input ? 12 : 9) * (yanking ? 0.2 : 1);
    dog.vx += ((input ? -3 : 0) - dog.vx) * Math.min(1, H * acc);
    dog.vz += (0 - dog.vz) * Math.min(1, H * acc);
    const dx = human.x - dog.x, dz = human.z - dog.z, d = Math.hypot(dx, dz) || 1;
    if (haulT > 0) {
      haulT -= H;
      const sp = eased ? (1.2 * Math.max(0, haulT)) / 0.5 : 3.5;
      human.vx = (dx / d) * sp; human.vz = (dz / d) * sp;
      if (haulT <= 0) haulT = -1;
    } else {
      const want = d > 2.4 ? 1.35 : 0;
      human.vx += ((-dx / d) * want - human.vx) * Math.min(1, H * 5);
      human.vz += ((-dz / d) * want - human.vz) * Math.min(1, H * 5);
    }
    if (yank) {
      const was = yank.t;
      yank.t += H;
      if (was < YANK_TIME) leash.rest = yankRest(yank.from, yank.to, yank.t);
    }
    applyTug(leash, dog, human, { dogMass: input ? 2 : 1, humanMass: 4, dogPulling: input, planted: false, dt: H, poles: [] });
    dog.x += dog.vx * H; dog.z += dog.vz * H;
    human.x += human.vx * H; human.z += human.vz * H;
    leash.step({ x: dog.x, z: dog.z }, { x: human.x - 0.3 * (dx / d), z: human.z - 0.3 * (dz / d) }, [], H);
    capStretch(leash, dog, human, 1, yank && yank.t < YANK_TIME ? YANK_HUMAN_MASS : 4);
    if (i % 2 === 1) {
      if (time >= 1 && time < 1.5) {
        maxStep = Math.max(maxStep, Math.hypot(dog.x - lastX, dog.z - lastZ));
        humanBack = Math.max(humanBack, human.x - humanX0);
      }
      lastX = dog.x; lastZ = dog.z;
    }
  }
  return { maxStep, humanBack, rest: leash.rest };
}

describe('Leash correction (yank)', () => {
  it('eases the reel from its length to YANK_SHORTEN of it over YANK_TIME, front-loaded', () => {
    assert.equal(yankRest(5, 3.25, 0), 5);
    assert.ok(Math.abs(yankRest(5, 3.25, YANK_TIME) - 3.25) < 1e-9);
    assert.ok(Math.abs(yankRest(5, 3.25, YANK_TIME * 3) - 3.25) < 1e-9, 'holds the target after the ease');
    let prev = 5;
    for (let i = 1; i <= 20; i++) {
      const r = yankRest(5, 3.25, (YANK_TIME * i) / 20);
      assert.ok(r <= prev + 1e-12, 'never lengthens during the ease');
      prev = r;
    }
    assert.ok(yankRest(5, 3.25, YANK_TIME / 2) < 5 - 1.75 / 2, 'more than half the shortening lands in the first half');
  });

  it('gives a dog reaction that flinches quickly and settles to zero', () => {
    assert.equal(yankReact(0), 0);
    assert.equal(yankReact(-1), 0);
    assert.equal(yankReact(YANK_REACT), 0);
    assert.ok(yankReact(0.1) > 0.95, 'full flinch almost at once');
    for (let t = 0; t <= YANK_REACT; t += 0.01) {
      const v = yankReact(t);
      assert.ok(v >= 0 && v <= 1, `reaction stays in 0..1 (t=${t})`);
    }
    assert.ok(yankReact(YANK_REACT - 0.02) < 0.05, 'nearly settled by the end');
  });

  it('pulls Millie back over several frames instead of teleporting her', () => {
    for (const dogInput of [true, false]) {
      const popped = simulateYank(false, dogInput);
      const eased = simulateYank(true, dogInput);
      assert.ok(popped.maxStep > 0.5, `the old one-step shorten jumps (${popped.maxStep.toFixed(3)} m)`);
      assert.ok(eased.maxStep < 0.15, `the eased yank stays under 0.15 m per frame (${eased.maxStep.toFixed(3)} m)`);
      assert.ok(Math.abs(eased.rest - 5 * YANK_SHORTEN) < 1e-9);
      assert.ok(eased.humanBack > 0.05 && eased.humanBack < 0.4, `the human takes one short step back (${eased.humanBack.toFixed(2)} m)`);
    }
  });
});

/** Total turning along the rope, in degrees: a straight rope is 0, a full coil is 360. */
function bendDeg(leash: Leash): number {
  const p = leash.pts;
  let turn = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const ax = p[i].x - p[i - 1].x, az = p[i].z - p[i - 1].z;
    const bx = p[i + 1].x - p[i].x, bz = p[i + 1].z - p[i].z;
    const den = Math.hypot(ax, az) * Math.hypot(bx, bz);
    if (den < 1e-9) continue;
    turn += Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / den)));
  }
  return (turn * 180) / Math.PI;
}

describe('Leash slack (no coils on the ground plane)', () => {
  it('stays a gentle curve after a reset with the ends close together, and reads as slack', () => {
    // A teleport or metro arrival puts the human about 1.5-2 m from Millie with a 5 m reel.
    const dog = { x: 0, z: 0 };
    const hand = { x: 0.7, z: 1.8 };
    const leash = new Leash(dog, hand);
    settle(leash, dog, hand, [], 120);
    assert.ok(bendDeg(leash) < 90, `rope coiled: ${bendDeg(leash).toFixed(0)} degrees of bend`);
    // Short of the reel on the ground plane, so the renderer hangs the rest as sag.
    assert.ok(leash.stretch < 0.6, `stretch ${leash.stretch.toFixed(2)}`);
    assert.equal(leash.taut, 0);
  });

  it('does not coil when Millie walks back to her human', () => {
    const hand = { x: 0, z: 0 };
    const dog = { x: 4.9, z: 0 };
    const leash = new Leash(dog, hand);
    settle(leash, dog, hand, [], 30);
    for (let i = 0; i < 120; i++) {
      dog.x = 4.9 - (3.4 * i) / 119;
      dog.z = Math.sin(i / 20) * 0.6;
      leash.step(dog, hand, [], DT);
    }
    settle(leash, dog, hand, [], 60);
    assert.ok(bendDeg(leash) < 120, `rope coiled: ${bendDeg(leash).toFixed(0)} degrees of bend`);
  });

  it('still lies straight and tight at full reach', () => {
    const hand = { x: 0, z: 0 };
    const dog = { x: 5, z: 0 };
    const leash = new Leash(dog, hand);
    settle(leash, dog, hand, [], 60);
    assert.ok(leash.stretch > 0.98, `stretch ${leash.stretch.toFixed(3)}`);
    assert.ok(bendDeg(leash) < 10);
  });
});

describe('goesRound', () => {
  const bent = () => {
    const l = new Leash({ x: 0, z: 0 }, { x: 2, z: 0 });
    l.pts.forEach((p, i) => { p.x = (i / (l.N - 1)) * 2; p.z = Math.sin((i / (l.N - 1)) * Math.PI); });
    return l;
  };
  const pole = (x: number, z: number): Obstacle => ({ x, z, r: 0.06, kind: 'pole' }) as Obstacle;
  it('is true with a pole between the rope and the straight line, or on the line', () => {
    assert.equal(bent().goesRound([pole(1, 0.5)]), true);
    assert.equal(bent().goesRound([pole(1, 0.05)]), true);
  });
  it('is false with poles outside', () => {
    assert.equal(bent().goesRound([pole(1, 1.4), pole(1, -0.5), pole(3, 0.2)]), false);
  });
});

describe('no flicks', () => {
  it('takes back and gives up its slack near a pole gradually', () => {
    // Walk a pole past the slack rope, close enough to switch between the two rope lengths.
    const pole: Obstacle = { x: 0.8, z: 3, r: 0.12, kind: 'pole' };
    const leash = new Leash({ x: 0, z: 0 }, { x: 1.6, z: 0 });
    leash.rest = 4.5;
    let most = 0;
    for (let i = 0; i < 400; i++) {
      pole.z = 3 - i * 0.0055 + Math.max(0, i - 200) * 0.011;
      const was = leash.pts.map((p) => ({ x: p.x, z: p.z }));
      leash.step({ x: 0, z: 0 }, { x: 1.6, z: 0 }, [pole], DT);
      leash.pts.forEach((p, k) => { most = Math.max(most, Math.hypot(p.x - was[k].x, p.z - was[k].z)); });
    }
    assert.ok(most < 0.15, `moved ${most.toFixed(2)} m in one step`);
  });
  it('runs the reel to its new length at a set speed, and stops there', () => {
    let rest = 5;
    let steps = 0;
    while (rest !== 2.6 && steps < 200) {
      const next = reelToward(rest, 2.6, DT);
      assert.ok(rest - next <= REEL_SPEED * DT + 1e-9 && next < rest);
      rest = next;
      steps++;
    }
    assert.equal(rest, 2.6);
    assert.equal(steps, Math.ceil(2.4 / (REEL_SPEED * DT)));
  });
});
