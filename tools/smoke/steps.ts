/** The simulated arcade stick is as large as a Qanba Titan in Chromium on Linux. */
export const PAD_SIZE = { axes: 8, buttons: 14 } as const;

/** What the player holds on the simulated arcade stick. */
export interface PadHold {
  /** The numbers of the buttons held. */
  readonly buttons: readonly number[];
  /** Every axis, from -1 to 1; 0 is its centre. */
  readonly axes: readonly number[];
}

export type Step =
  | { readonly kind: 'wait'; readonly ms: number }
  | { readonly kind: 'click' }
  | { readonly kind: 'key'; readonly key: string; readonly ms: number }
  | { readonly kind: 'down'; readonly key: string }
  | { readonly kind: 'up'; readonly key: string }
  | { readonly kind: 'shot'; readonly name: string }
  | { readonly kind: 'expectQuit' }
  | { readonly kind: 'security' }
  | { readonly kind: 'touch'; readonly x: number; readonly y: number }
  | { readonly kind: 'touchDown'; readonly id: number; readonly x: number; readonly y: number }
  | { readonly kind: 'touchUp'; readonly id: number }
  | ({ readonly kind: 'pad' } & PadHold)
  | { readonly kind: 'size'; readonly width: number; readonly height: number }
  | { readonly kind: 'reload' };

const DEFAULT_KEY_MS = 100;

const positive = (text: string | undefined, step: string): number => {
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) throw new Error(`Invalid duration in step "${step}"`);
  return value;
};

const coordinate = (text: string | undefined, step: string): number => {
  const value = Number(text);
  if (text === undefined || text === '' || !Number.isFinite(value)) {
    throw new Error(`Invalid coordinate in step "${step}"`);
  }
  return value;
};

const required = (text: string | undefined, step: string): string => {
  if (!text) throw new Error(`Missing argument in step "${step}"`);
  return text;
};

/**
 * Reads a comma-separated list of steps such as
 * `wait:2500,click,down:Right,wait:900,up:Right,shot:game`. `expectQuit` checks that the
 * game asked the desktop app to close; `security` checks that the page cannot reach Node,
 * open windows or navigate away. Touch steps take board coordinates (logical units, the
 * board from 0 to 858; the left panel is negative): `touch:x:y` taps, `touchDown:id:x:y` puts
 * finger `id` down (or slides it) and `touchUp:id` lifts it. `pad:b0+a6=-1` holds button 0 and
 * axis 6 of a simulated arcade stick, letting go of the rest, and `pad:rest` lets go of
 * everything. `size:WxH` resizes the window, for example to turn a phone upright, and `reload`
 * reloads the page (settings persist).
 */
export function parseSteps(text: string): readonly Step[] {
  return text
    .split(',')
    .map((step) => step.trim())
    .filter(Boolean)
    .map((step): Step => {
      const [kind, first, second, third] = step.split(':');
      switch (kind) {
        case 'wait':
          return { kind, ms: positive(first, step) };
        case 'click':
          return { kind };
        case 'key':
          return {
            kind,
            key: required(first, step),
            ms: second === undefined ? DEFAULT_KEY_MS : positive(second, step)
          };
        case 'down':
        case 'up':
          return { kind, key: required(first, step) };
        case 'shot':
          return { kind, name: required(first, step) };
        case 'expectQuit':
        case 'security':
        case 'reload':
          return { kind };
        case 'touch':
          return { kind, x: coordinate(first, step), y: coordinate(second, step) };
        case 'touchDown':
          return {
            kind,
            id: positive(first, step),
            x: coordinate(second, step),
            y: coordinate(third, step)
          };
        case 'touchUp':
          return { kind, id: positive(first, step) };
        case 'pad':
          return { kind, ...parsePad(required(first, step), step) };
        case 'size':
          return { kind, ...parseSize(required(first, step)) };
        default:
          throw new Error(`Unknown step "${step}"`);
      }
    });
}

/** Reads what the simulated pad holds: `rest`, or buttons and axes such as `b0+a6=-1`. */
function parsePad(text: string, step: string): PadHold {
  const buttons: number[] = [];
  const axes = Array.from({ length: PAD_SIZE.axes }, () => 0);
  for (const input of text === 'rest' ? [] : text.split('+')) {
    const button = /^b(\d+)$/.exec(input);
    const axis = /^a(\d+)=(-?\d+(?:\.\d+)?)$/.exec(input);
    if (button && Number(button[1]) < PAD_SIZE.buttons) {
      buttons.push(Number(button[1]));
    } else if (axis && Number(axis[1]) < PAD_SIZE.axes && Math.abs(Number(axis[2])) <= 1) {
      axes[Number(axis[1])] = Number(axis[2]);
    } else {
      throw new Error(`Invalid pad input "${input}" in step "${step}"`);
    }
  }
  return { buttons, axes };
}

export function parseSize(text: string): { readonly width: number; readonly height: number } {
  const match = /^(\d+)x(\d+)$/.exec(text);
  if (!match) throw new Error(`Invalid size "${text}" (expected WIDTHxHEIGHT)`);
  return { width: Number(match[1]), height: Number(match[2]) };
}
