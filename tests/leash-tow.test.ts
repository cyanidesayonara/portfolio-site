import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TOW_SPECS,
  createTowBody,
  nearestTowable,
  stepTowBody,
} from '../src/scripts/walk/leashTow.ts';

describe('leash towing (2c)', () => {
  it('pulls a hooked prop forward and applies proportional resistance to Millie', () => {
    const cart = createTowBody('cart', 'cart', 0, 0);
    cart.hooked = true;
    const dog = { x: TOW_SPECS.cart.ropeLen + 0.5, z: 0, vx: 3.5, vz: 0 };

    stepTowBody(cart, dog, false, 0.05);
    assert.ok(cart.vx > 0, 'cart should accelerate toward Millie');
    assert.ok(dog.vx < 3.5, 'Millie should feel resistance from the cart');
    assert.ok(cart.tension > 0.5);
  });

  it('gives heavier props more resistance than lighter props', () => {
    const chair = createTowBody('chair', 'chair', 0, 0);
    const boat = createTowBody('boat', 'boat', 0, 0);
    chair.hooked = true;
    boat.hooked = true;

    const dogChair = { x: TOW_SPECS.chair.ropeLen + 0.4, z: 0, vx: 3.0, vz: 0 };
    const dogBoat = { x: TOW_SPECS.boat.ropeLen + 0.4, z: 0, vx: 3.0, vz: 0 };

    stepTowBody(chair, dogChair, false, 0.05);
    stepTowBody(boat, dogBoat, false, 0.05);

    assert.ok(dogBoat.vx < dogChair.vx, 'boat should resist Millie more than the chair');
    assert.ok(chair.vx > boat.vx, 'chair should accelerate faster than the boat');
  });

  it('lets a boat glide much farther in water than on dry sand', () => {
    const onSand = createTowBody('b1', 'boat', 0, 0);
    const inSea = createTowBody('b2', 'boat', 0, 0);
    onSand.vx = 3.0;
    inSea.vx = 3.0;
    const dog = { x: 0, z: 0, vx: 0, vz: 0 };

    for (let i = 0; i < 20; i++) {
      stepTowBody(onSand, dog, false, 0.05);
      stepTowBody(inSea, dog, true, 0.05);
    }
    assert.ok(inSea.x > onSand.x * 2, 'boat should glide farther in water than on sand');
  });

  it('finds the nearest towable within hook range', () => {
    const items = [
      createTowBody('chair', 'chair', 10, 0),
      createTowBody('cart', 'cart', 1.2, 0),
    ];
    assert.equal(nearestTowable(items, 0, 0)?.id, 'cart');
    assert.equal(nearestTowable(items, -5, 0), null);
  });
});
