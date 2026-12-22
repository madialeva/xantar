import { describe, expect, it } from 'vitest';
import type { PadState } from '../../input/padLayouts';
import { GamepadSource } from './GamepadSource';

type PadChanges = Partial<PadState> & { readonly pressed?: readonly number[] };

const pad = ({ pressed = [], ...changes }: PadChanges = {}): PadState => ({
  id: 'pad',
  index: 0,
  connected: true,
  mapping: 'standard',
  axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, (_unused, index) => ({ pressed: pressed.includes(index) })),
  ...changes
});

/** An arcade stick, which the browser delivers without the standard mapping. */
const stick = (changes: PadChanges = {}): PadState =>
  pad({ id: 'stick', mapping: '', axes: [0, 0, 0, 0, 0, 0], ...changes });

const held = (source: GamepadSource): string[] => [...source.poll().held].sort();

describe('GamepadSource', () => {
  it('plays with a standard pad and with an arcade stick', () => {
    let pads = [pad({ pressed: [1], axes: [1, 0, 0, 0] })];
    const source = new GamepadSource(() => pads);
    expect(held(source)).toEqual(['back', 'right']);
    pads = [stick({ pressed: [1], axes: [0, 0, 0, 0, -1, 0] })];
    expect(held(source)).toEqual(['confirm', 'left', 'pepper']);
  });

  it('reads every pad connected, each with its own layout', () => {
    // The last axes of the first stick turn out to be a trigger; those of the second, a d-pad.
    let last = 0.4;
    const source = new GamepadSource(() => [
      stick({ index: 0, axes: [0, 0, 0, 0, 0, last] }),
      stick({ index: 1, axes: [0, 0, 0, 0, 1, 0] }),
      pad({ index: 2, pressed: [9] })
    ]);
    expect(held(source)).toEqual(['pause', 'right']);
    last = -1;
    expect(held(source)).toEqual(['pause', 'right']);
  });

  it('ignores empty slots and pads that are no longer connected', () => {
    const source = new GamepadSource(() => [null, pad({ connected: false, pressed: [0] })]);
    expect(held(source)).toEqual([]);
  });

  it.each([
    ['gamepad', pad({ axes: [1, 0, 0, 0] })],
    ['arcade stick', stick({ axes: [0, 0, 0, 0, 1, 0] })]
  ])('reports a disconnected %s once and lets its actions go', (_name, connected) => {
    let pads: (PadState | null)[] = [connected];
    const source = new GamepadSource(() => pads);
    let lost = 0;
    source.onDisconnect(() => lost++);
    expect(held(source)).toEqual(['right']);
    expect(lost).toBe(0);
    pads = [null];
    expect(held(source)).toEqual([]);
    expect(lost).toBe(1);
    expect(held(source)).toEqual([]);
    expect(lost).toBe(1);
  });

  it('starts afresh with a pad plugged in again or in the place of another', () => {
    const trigger = stick({ axes: [0, 0, 0, 0, 0, 0.4] });
    const left = { axes: [0, 0, 0, 0, -1, 0] };
    let pads: (PadState | null)[] = [trigger];
    const source = new GamepadSource(() => pads);
    let lost = 0;
    source.onDisconnect(() => lost++);
    held(source);
    pads = [stick(left)];
    expect(held(source)).toEqual([]);
    pads = [stick({ ...left, id: 'another stick' })];
    expect(held(source)).toEqual(['left']);
    expect(lost).toBe(1);

    pads = [trigger];
    held(source);
    pads = [null];
    held(source);
    pads = [stick(left)];
    expect(held(source)).toEqual(['left']);
  });

  it('survives a browser that refuses to list the pads', () => {
    const source = new GamepadSource(() => {
      throw new Error('not allowed');
    });
    expect(held(source)).toEqual([]);
  });
});
