/*
  Gamepad input, laid out as in PoLR 2: the left stick walks, the right stick turns the camera,
  A plants and digs, Y marks, RB or RT runs. X barks, B uses what is in front of her, and Start
  goes in where the walk leaves the page. Buttons arrive as the key codes game3d.ts already
  handles; padButton() is the same table the other way round, for the prompts.
*/
export type PadMode = 'walk' | 'panel' | 'wall' | 'metro';

/** Standard mapping (w3.org/TR/gamepad): the key each button stands for. */
const WALK: Record<number, string> = {
  0: 'Space', 1: 'KeyX', 2: 'KeyE', 3: 'KeyQ', 4: 'KeyG', 5: 'ShiftLeft', 6: 'KeyV', 7: 'ShiftLeft', 8: 'KeyM', 9: 'Enter',
  10: 'ShiftLeft', 11: 'KeyC', 12: 'Tab', 13: 'KeyN', 14: 'Minus', 15: 'Equal',
};
const PANEL: Record<number, string> = { 0: 'Space', 1: 'KeyX', 9: 'KeyX' };
/** The LED wall: a remote with arrows and a select button. */
const WALL: Record<number, string> = { 0: 'Enter', 1: 'KeyX', 3: 'KeyM', 9: 'KeyX', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
/** At the metro's menu the pad's cross picks an entrance. */
const METRO: Record<number, string> = { ...WALK, 14: 'Digit1', 12: 'Digit2', 15: 'Digit3' };
const TABLES = { walk: WALK, panel: PANEL, wall: WALL, metro: METRO };

export const codeFor = (button: number, mode: PadMode): string | undefined => TABLES[mode][button];

const NAMES: Record<string, [string, string]> = {
  X: ['B', '○'], E: ['X', '□'], G: ['LB', 'L1'], Q: ['Y', '△'], Space: ['A', '✕'], Enter: ['Start', 'Options'], M: ['Y', '△'],
  1: ['←', '←'], 2: ['↑', '↑'], 3: ['→', '→'],
};
/** What the pad calls a prompt's key. */
export const padButton = (key: string, playstation: boolean): string => NAMES[key]?.[playstation ? 1 : 0] ?? key;
export const isPlaystation = (id: string) => /dualshock|dualsense|playstation|054c|wireless controller/i.test(id) && !/xbox/i.test(id);

const DEAD = 0.18;
/** A stick with its dead zone taken out, so it starts from nothing and still reaches 1. */
export function stick(x: number, y: number): { x: number; y: number } {
  const l = Math.hypot(x, y);
  if (l < DEAD) return { x: 0, y: 0 };
  const k = Math.min(1, (l - DEAD) / (0.95 - DEAD)) / l;
  return { x: x * k, y: y * k };
}

export interface PadState { axes: readonly number[]; buttons: readonly { pressed: boolean; value: number }[]; id: string }
export interface PadInput { move: { x: number; y: number }; look: { x: number; y: number }; down: string[]; up: string[]; any: boolean }

export class PadReader {
  /** What each held button was pressed as: it is let go as the same key, whatever has opened since. */
  private held = new Map<number, string>();
  read(pad: PadState, mode: PadMode): PadInput {
    const down: string[] = [], up: string[] = [];
    let any = false;
    pad.buttons.forEach((b, i) => {
      const on = b.pressed || b.value > 0.5;
      any ||= on;
      const was = this.held.get(i);
      if (on && was === undefined) {
        const code = codeFor(i, mode) ?? '';
        if (code && ![...this.held.values()].includes(code)) down.push(code);
        this.held.set(i, code);
      } else if (!on && was !== undefined) {
        this.held.delete(i);
        if (was && ![...this.held.values()].includes(was)) up.push(was);
      }
    });
    const move = stick(pad.axes[0] ?? 0, pad.axes[1] ?? 0), look = stick(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
    return { move, look, down, up, any: any || !!(move.x || move.y || look.x || look.y) };
  }
}
