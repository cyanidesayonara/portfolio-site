/*
  Millie and her human are solid to each other, so the two of them can wedge her against a wall: it
  pushes her back into them, they push her back into it, and no way she turns gets her out. After a
  moment of trying she squeezes past their legs, until she is clear of them again.
*/
const WEDGED_FOR = 0.35;

export class Squeeze {
  /** Her human doesn't block her while this is true. */
  on = false;
  private t = 0;

  /**
   * After each step: `pressed` is whether she is still well inside her human once the walls have
   * had their say, `touching` whether she touches them at all, `trying` whether she wants to move.
   */
  step(dt: number, trying: boolean, pressed: boolean, touching: boolean) {
    if (this.on) { this.on = touching; this.t = 0; return; }
    this.t = trying && pressed ? this.t + dt : 0;
    this.on = this.t > WEDGED_FOR;
  }
}
