import { type InputSnapshot, type InputSource, NO_ACTIONS } from '../../input/actions';
import { type PadLayout, type PadState, StandardPadLayout } from '../../input/padLayouts';

/** Reads the pads connected now, like `navigator.getGamepads()`. */
export type PadReader = () => readonly (PadState | null)[];

type Listener = () => void;

/**
 * Gamepads with the standard mapping as an input source, read on every poll. Tells its
 * listeners when a pad that was in use is disconnected (Observer), so the game can pause.
 */
export class GamepadSource implements InputSource {
  readonly #read: PadReader;
  readonly #listeners = new Set<Listener>();
  readonly #layout: PadLayout = new StandardPadLayout();
  #connected = new Set<number>();

  constructor(read: PadReader) {
    this.#read = read;
  }

  poll(): InputSnapshot {
    const pads = this.#pads();
    const connected = new Set(pads.map((pad) => pad.index));
    const lost = [...this.#connected].some((index) => !connected.has(index));
    this.#connected = connected;
    if (lost) for (const listener of [...this.#listeners]) listener();
    const held = new Set(pads.flatMap((pad) => this.#layout.actions(pad)));
    return { held, pressed: NO_ACTIONS };
  }

  release(): void {
    // Pads are read afresh on every poll: nothing is kept between frames.
  }

  onDisconnect(listener: Listener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #pads(): PadState[] {
    try {
      return this.#read().filter(
        (pad): pad is PadState => pad !== null && pad.connected && pad.mapping === 'standard'
      );
    } catch {
      return [];
    }
  }
}
