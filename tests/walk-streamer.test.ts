/*
  Streaming of follower districts (world.ts): resident groups such as the metro
  entrances that must show and hide in step with the streamable district they
  sit in, without ever being torn down with it.
*/
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ColliderGrid, Streamer, makeFollowerDistrict, type District } from '../src/scripts/walk/world.ts';

function makeHost(): District & { builds: number; unloads: number } {
  const d = {
    id: 'host', label: 'Host', bounds: { x0: 0, x1: 20, z0: 0, z1: 20 }, root: new THREE.Group(),
    floor: () => 0, surface: () => 'paving' as const,
    built: false, baked: false, state: 'standin' as const,
    builds: 0, unloads: 0,
    *build() { d.builds++; yield; },
    unload() { d.unloads++; d.root.clear(); },
  };
  return d as unknown as District & { builds: number; unloads: number };
}

function setup() {
  const host = makeHost();
  const group = new THREE.Group();
  group.add(new THREE.Object3D());
  let bakes = 0;
  const follower = makeFollowerDistrict('metro-test', host, group, function* () { bakes++; yield; });
  const streamer = new Streamer([host, follower], new ColliderGrid(8));
  streamer.budgetMs = 1000;
  return { host, group, follower, streamer, bakes: () => bakes };
}

describe('follower districts', () => {
  it('copy the host bounds and starting state', () => {
    const { host, follower } = setup();
    assert.equal(follower.bounds, host.bounds);
    assert.equal(follower.state, host.state);
    assert.equal(follower.built, false);
    assert.equal(follower.build, undefined);
    assert.equal(follower.unload, undefined);
  });

  it('stay hidden until the host is built, then show with it', () => {
    const { host, group, streamer } = setup();
    streamer.update(10, 10);
    // The first frame turns both live; the host builds within the budget.
    assert.equal(host.built, true);
    streamer.update(10, 10);
    assert.equal(host.root.visible, true);
    assert.equal(group.visible, true);
  });

  it('are baked only after the host is built, and only once', () => {
    const { streamer, bakes } = setup();
    streamer.update(500, 500);
    assert.equal(bakes(), 0);
    for (let i = 0; i < 4; i++) streamer.update(10, 10);
    assert.equal(bakes(), 1);
  });

  it('reports every district once built and again once baked, when streaming and when warming', () => {
    for (const warm of [false, true]) {
      const { host, follower, streamer } = setup();
      const seen: string[] = [];
      streamer.onReady = (d) => { assert.equal(d.built, true); seen.push(d.id); };
      if (warm) for (const _ of streamer.warm(10, 10)) { /* run it all */ }
      else for (let i = 0; i < 4; i++) streamer.update(10, 10);
      assert.ok(seen.includes(host.id) && seen.includes(follower.id), seen.join());
    }
  });

  it('hide and show in step with the host across the hysteresis band', () => {
    const { host, group, streamer } = setup();
    streamer.update(10, 10);
    streamer.update(10, 10);
    // Inside the 80..100 m band from far away: both stay stand-ins.
    streamer.update(120, 10); // 100 m from the bounds
    streamer.update(150, 10); // 130 m: stand-in
    assert.equal(host.root.visible, false);
    assert.equal(group.visible, false);
    streamer.update(110, 10); // 90 m: still in the band
    assert.equal(host.root.visible, false);
    assert.equal(group.visible, false);
    streamer.update(95, 10); // 75 m: live again
    assert.equal(host.root.visible, true);
    assert.equal(group.visible, true);
  });

  it('survive the host unloading and show again after it rebuilds', () => {
    const { host, group, follower, streamer } = setup();
    streamer.update(10, 10);
    streamer.update(10, 10);
    streamer.update(400, 10); // well past unloadAt
    assert.equal(host.unloads, 1);
    assert.equal(host.built, false);
    assert.equal(follower.built, false);
    assert.equal(group.children.length, 1, 'the follower group is never cleared');
    assert.equal(group.visible, false);
    streamer.update(10, 10);
    streamer.update(10, 10);
    assert.equal(host.builds, 2);
    assert.equal(group.visible, true);
  });

  it('warm() builds the host without writing to the follower', () => {
    const { host, follower, streamer } = setup();
    const g = streamer.warm(10, 10);
    while (!g.next().done) { /* drain */ }
    assert.equal(host.built, true);
    assert.equal(follower.built, true);
    assert.equal(follower.baked, true);
  });
});
