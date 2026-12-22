import { type InputSnapshot, type InputSource, NO_ACTIONS } from '../../input/actions';
import { type PadLayout, type PadState, createPadLayout } from '../../input/padLayouts';

/** Reads the pads connected now, like `navigator.getGamepads()`. */
export type PadReader = () => readonly (PadState | null)[];

type Listener = () => void;

/** Tells a pad from another one plugged into its place while the page was not looking. */
const padKey = ({ index, id }: PadState): string => `${index}:${id}`;

/**
 * Every gamepad and arcade stick connected as one input source, read on every poll, each with
 * its own layout. Tells its listeners when a pad that was in use is disconnected (Observer), so
 * the game can pause.
 */
export class GamepadSource implements InputSource {
  readonly #read: PadReader;
  readonly #listeners = new Set<Listener>();
  #layouts: ReadonlyMap<string, PadLayout> = new Map();

  constructor(read: PadReader) {
    this.#read = read;
  }

  poll(): InputSnapshot {
    const pads = this.#pads().map((pad) => {
      const key = padKey(pad);
      return { key, pad, layout: this.#layouts.get(key) ?? createPadLayout(pad) };
    });
    const layouts = new Map(pads.map(({ key, layout }) => [key, layout]));
    const lost = [...this.#layouts.keys()].some((key) => !layouts.has(key));
    this.#layouts = layouts;
    if (lost) for (const listener of [...this.#listeners]) listener();
    const held = new Set(pads.flatMap(({ pad, layout }) => layout.actions(pad)));
    return { held, pressed: NO_ACTIONS };
  }

  release(): void {
    // Pads are read afresh on every poll: no action is kept between frames.
  }

  onDisconnect(listener: Listener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #pads(): PadState[] {
    try {
      return this.#read().filter((pad): pad is PadState => pad !== null && pad.connected);
    } catch {
      return [];
    }
  }
}
