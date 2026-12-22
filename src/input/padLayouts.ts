import type { Action, Direction } from './actions';

/** The part of a Gamepad API pad the game reads, so tests can pass plain objects. */
export interface PadState {
  readonly id: string;
  readonly index: number;
  readonly connected: boolean;
  readonly mapping: string;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean }[];
}

/** How to read a pad: the actions its buttons and axes hold now (Strategy). */
export interface PadLayout {
  actions(pad: PadState): readonly Action[];
}

/** What each button does, by its number. */
type ButtonActions = ReadonlyMap<number, readonly Action[]>;

/** How far a stick must be pushed to count, so a resting stick with drift does nothing. */
const STICK_DEAD_ZONE = 0.5;

/** A pepper and confirm, X pepper, B back, Start pause, D-pad. */
const STANDARD_BUTTONS: ButtonActions = new Map([
  [0, ['pepper', 'confirm']],
  [1, ['back']],
  [2, ['pepper']],
  [9, ['pause']],
  [12, ['up']],
  [13, ['down']],
  [14, ['left']],
  [15, ['right']]
]);

/** Eight main buttons that do the same, as nobody knows which is which; Select back, Start pause. */
const RAW_BUTTONS: ButtonActions = new Map<number, readonly Action[]>([
  ...Array.from({ length: 8 }, (_unused, index) => [index, ['pepper', 'confirm']] as const),
  [8, ['back']],
  [9, ['pause']]
]);

/** A pad with two axes only has a stick, and with three, a stick and a throttle. */
const MIN_AXES_WITH_HAT = 4;

/** The axis Chromium gives to the hat on Windows and macOS, after its HID usage. */
const SINGLE_HAT_AXIS = 9;

/** The positions of a hat on a single axis, clockwise and evenly spaced from -1 to 1. */
const HAT_POSITIONS: readonly (readonly Direction[])[] = [
  ['up'],
  ['up', 'right'],
  ['right'],
  ['down', 'right'],
  ['down'],
  ['down', 'left'],
  ['left'],
  ['up', 'left']
];

/** How far from a position, in steps between two of them, a value still counts as that position. */
const HAT_TOLERANCE = 0.1;

/** Pads the browser knows: the `standard` mapping says which button is each number. */
export class StandardPadLayout implements PadLayout {
  actions({ axes, buttons }: PadState): readonly Action[] {
    return [...buttonActions(buttons, STANDARD_BUTTONS), ...stickDirections(axes[0], axes[1])];
  }
}

/**
 * Pads the browser does not know, such as most arcade sticks: only the usual numbering to go by.
 * Their lever comes as the first stick or as a hat. It remembers whether the axes of the hat
 * turned out to be something else, so each pad needs its own.
 */
export class RawPadLayout implements PadLayout {
  #hasHat = true;

  actions({ axes, buttons }: PadState): readonly Action[] {
    const hat = this.#hasHat ? hatDirections(axes) : null;
    this.#hasHat = hat !== null;
    return [
      ...buttonActions(buttons, RAW_BUTTONS),
      ...stickDirections(axes[0], axes[1]),
      ...(hat ?? [])
    ];
  }
}

/** The layout a pad needs, by whether the browser knows its buttons. */
export const createPadLayout = ({ mapping }: PadState): PadLayout =>
  mapping === 'standard' ? new StandardPadLayout() : new RawPadLayout();

const buttonActions = (buttons: PadState['buttons'], table: ButtonActions): readonly Action[] =>
  buttons.flatMap(({ pressed }, index) => (pressed ? (table.get(index) ?? []) : []));

/** Where a stick points beyond the dead zone; y grows downwards. */
function stickDirections(x = 0, y = 0): readonly Direction[] {
  const directions: Direction[] = [];
  if (x <= -STICK_DEAD_ZONE) directions.push('left');
  if (x >= STICK_DEAD_ZONE) directions.push('right');
  if (y <= -STICK_DEAD_ZONE) directions.push('up');
  if (y >= STICK_DEAD_ZONE) directions.push('down');
  return directions;
}

/**
 * Where the hat points, or `null` when its axes give a value no hat gives: they belong to a
 * stick or a trigger, which may rest at -1 and would hold a direction forever. A hat comes on
 * the last two axes (-1, 0 or 1 each) on Linux and on one in Chromium for Windows and macOS.
 */
function hatDirections(axes: readonly number[]): readonly Direction[] | null {
  if (axes.length > SINGLE_HAT_AXIS) return singleHatDirections(axes[SINGLE_HAT_AXIS]);
  if (axes.length < MIN_AXES_WITH_HAT) return null;
  const [x, y] = axes.slice(-2);
  return Number.isInteger(x) && Number.isInteger(y) ? stickDirections(x, y) : null;
}

/** A hat on a single axis gives 0 until its first report and a value beyond 1 when let go. */
function singleHatDirections(value: number): readonly Direction[] | null {
  const last = HAT_POSITIONS.length - 1;
  const step = ((value + 1) / 2) * last;
  if (value === 0 || step < -HAT_TOLERANCE || step > last + HAT_TOLERANCE) return [];
  const position = Math.round(step);
  return Math.abs(step - position) <= HAT_TOLERANCE ? HAT_POSITIONS[position] : null;
}
