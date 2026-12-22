import { describe, expect, it } from 'vitest';
import { type PadLayout, type PadState, RawPadLayout, StandardPadLayout } from './padLayouts';

const buttons = (count: number, pressed: readonly number[]): PadState['buttons'] =>
  Array.from({ length: count }, (_unused, index) => ({ pressed: pressed.includes(index) }));

const held = (layout: PadLayout, pad: PadState): string[] => [...layout.actions(pad)].sort();

describe('StandardPadLayout', () => {
  const pad = (changes: { axes?: number[]; pressed?: number[] }): PadState => ({
    id: 'standard pad',
    index: 0,
    connected: true,
    mapping: 'standard',
    axes: changes.axes ?? [0, 0, 0, 0],
    buttons: buttons(17, changes.pressed ?? [])
  });

  it('maps the standard buttons to actions', () => {
    const layout = new StandardPadLayout();
    expect(held(layout, pad({ pressed: [0] }))).toEqual(['confirm', 'pepper']);
    expect(held(layout, pad({ pressed: [1, 9, 12] }))).toEqual(['back', 'pause', 'up']);
    expect(held(layout, pad({ pressed: [2, 15] }))).toEqual(['pepper', 'right']);
  });

  it('moves with each side of the D-pad', () => {
    const layout = new StandardPadLayout();
    const sides = [12, 13, 14, 15].map((button) => held(layout, pad({ pressed: [button] })));
    expect(sides).toEqual([['up'], ['down'], ['left'], ['right']]);
  });

  it('moves with the left stick beyond the dead zone only', () => {
    const layout = new StandardPadLayout();
    expect(held(layout, pad({ axes: [0.2, -0.3, 0, 0] }))).toEqual([]);
    expect(held(layout, pad({ axes: [-0.9, 0.7, 0, 0] }))).toEqual(['down', 'left']);
  });
});

describe('RawPadLayout', () => {
  /** The eight axes of a Qanba Titan on Linux: X, Y, Z, RX, RY, RZ and the hat. */
  const QANBA_AT_REST = [0, 0, 0, -1, -1, 0, 0, 0];
  const RELEASED_SINGLE_HAT = 9 / 7;

  const pad = (axes: readonly number[], pressed: readonly number[] = []): PadState => ({
    id: 'arcade stick',
    index: 0,
    connected: true,
    mapping: '',
    axes,
    buttons: buttons(14, pressed)
  });
  /** What a pad just connected holds with these axes. */
  const directions = (...axes: number[]): string[] => held(new RawPadLayout(), pad(axes));
  const withAxes = (axes: readonly number[], changes: Readonly<Record<number, number>>): number[] =>
    axes.map((value, index) => changes[index] ?? value);
  /** What a pad holds in each of the frames in which one of its axes takes these values. */
  const sweep = (length: number, axis: number, values: readonly number[]): string[][] => {
    const layout = new RawPadLayout();
    const rest = Array.from({ length }, () => 0);
    return values.map((value) => held(layout, pad(withAxes(rest, { [axis]: value }))));
  };

  it('throws pepper and confirms with any of the eight main buttons', () => {
    for (let button = 0; button < 8; button++) {
      expect(held(new RawPadLayout(), pad(QANBA_AT_REST, [button]))).toEqual(['confirm', 'pepper']);
    }
  });

  it('goes back with Select, pauses with Start and ignores the buttons after them', () => {
    expect(held(new RawPadLayout(), pad(QANBA_AT_REST, [8]))).toEqual(['back']);
    expect(held(new RawPadLayout(), pad(QANBA_AT_REST, [9]))).toEqual(['pause']);
    expect(held(new RawPadLayout(), pad(QANBA_AT_REST, [10, 11, 12, 13]))).toEqual([]);
  });

  it('does nothing while nobody touches it, even with triggers that rest at one end', () => {
    expect(directions(...QANBA_AT_REST)).toEqual([]);
    expect(directions(0, 0, 0, 0, 0, 0, 0, 0)).toEqual([]);
  });

  it('moves with a lever sent as a d-pad or as the left stick', () => {
    for (const [horizontal, vertical] of [
      [6, 7],
      [0, 1]
    ]) {
      const push = (x: number, y: number): string[] =>
        directions(...withAxes(QANBA_AT_REST, { [horizontal]: x, [vertical]: y }));
      expect(push(-1, 0)).toEqual(['left']);
      expect(push(1, 0)).toEqual(['right']);
      expect(push(0, -1)).toEqual(['up']);
      expect(push(0, 1)).toEqual(['down']);
      expect(push(1, -1)).toEqual(['right', 'up']);
    }
  });

  it('finds the d-pad on the last two axes, whatever their number', () => {
    expect(directions(0, 0, -1, 0)).toEqual(['left']);
    expect(directions(0, 0, 0, 0, 1, 0)).toEqual(['right']);
    expect(directions(0, 0, 0, 0, 0, 0, -1)).toEqual(['up']);
  });

  it('only reads the stick of a pad with two or three axes', () => {
    expect(directions(-1, 1)).toEqual(['down', 'left']);
    expect(directions(1, 0, -1)).toEqual(['right']);
    expect(directions()).toEqual([]);
  });

  it('reads the eight positions of a d-pad on a single axis', () => {
    const hat = (value: number): string[] => directions(0, 0, 0, 0, 0, 0, 0, 0, 0, value);
    // As Chromium computes them, with the rounding of single precision numbers.
    const position = (step: number): number => Math.fround(Math.fround((step * 2) / 7) - 1);
    expect(Array.from({ length: 8 }, (_unused, step) => hat(position(step)))).toEqual([
      ['up'],
      ['right', 'up'],
      ['right'],
      ['down', 'right'],
      ['down'],
      ['down', 'left'],
      ['left'],
      ['left', 'up']
    ]);
    expect(hat(position(8))).toEqual([]);
    expect(hat(0)).toEqual([]);
  });

  it('keeps reading a d-pad on a single axis after it is let go', () => {
    expect(sweep(10, 9, [0, -1, RELEASED_SINGLE_HAT, -1])).toEqual([[], ['up'], [], ['up']]);
  });

  it('holds no direction after an analog trigger is pressed and let go', () => {
    // The browser gives 0 until the trigger passes near its centre; then it rests at -1.
    const pressAndRelease = [0, 0.04, 0.7, 1, 0.3, -0.6, -1, -1];
    const nothing = pressAndRelease.map(() => []);
    expect(sweep(6, 4, pressAndRelease)).toEqual(nothing);
    expect(sweep(6, 5, pressAndRelease)).toEqual(nothing);
    expect(sweep(10, 9, pressAndRelease)).toEqual(nothing);
  });

  it('keeps the stick of a pad whose last axes are not a d-pad', () => {
    const layout = new RawPadLayout();
    held(layout, pad([0, 0, 0, 0, 0, 0.4]));
    expect(held(layout, pad([1, 0, 0, 0, 0, -1]))).toEqual(['right']);
  });
});
