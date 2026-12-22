import { describe, expect, it } from 'vitest';
import { SCENARIOS } from './scenarios';
import { parseSize, parseSteps } from './steps';

describe('parseSteps', () => {
  it('reads every kind of step', () => {
    expect(
      parseSteps(
        'wait:2500, click,key:Space,key:Left:300,down:Up,up:Up,shot:game,expectQuit,security,' +
          'touch:320:230,touchDown:1:-48.5:426,touchUp:1,pad:b0+b13+a6=-1+a1=0.5,pad:rest,' +
          'size:540x1170,reload'
      )
    ).toEqual([
      { kind: 'wait', ms: 2500 },
      { kind: 'click' },
      { kind: 'key', key: 'Space', ms: 100 },
      { kind: 'key', key: 'Left', ms: 300 },
      { kind: 'down', key: 'Up' },
      { kind: 'up', key: 'Up' },
      { kind: 'shot', name: 'game' },
      { kind: 'expectQuit' },
      { kind: 'security' },
      { kind: 'touch', x: 320, y: 230 },
      { kind: 'touchDown', id: 1, x: -48.5, y: 426 },
      { kind: 'touchUp', id: 1 },
      { kind: 'pad', buttons: [0, 13], axes: [0, 0.5, 0, 0, 0, 0, -1, 0] },
      { kind: 'pad', buttons: [], axes: [0, 0, 0, 0, 0, 0, 0, 0] },
      { kind: 'size', width: 540, height: 1170 },
      { kind: 'reload' }
    ]);
  });

  it('rejects unknown steps, bad durations and missing arguments', () => {
    expect(() => parseSteps('jump')).toThrow(/Unknown step "jump"/);
    expect(() => parseSteps('wait:soon')).toThrow(/Invalid duration/);
    expect(() => parseSteps('shot')).toThrow(/Missing argument/);
  });

  it('rejects pad inputs that are misspelt or that the simulated pad does not have', () => {
    expect(() => parseSteps('pad')).toThrow(/Missing argument/);
    for (const input of ['x1', 'b', 'b14', 'a6', 'a6=left', 'a6=-2', 'a8=1', 'b0+', 'b0+rest']) {
      expect(() => parseSteps(`pad:${input}`)).toThrow(/Invalid pad input/);
    }
  });
});

describe('parseSize', () => {
  it('reads WIDTHxHEIGHT', () => {
    expect(parseSize('1920x1080')).toEqual({ width: 1920, height: 1080 });
    expect(() => parseSize('1920')).toThrow(/Invalid size/);
  });
});

describe('SCENARIOS', () => {
  it('captures the game at three aspect ratios in the review', () => {
    expect(SCENARIOS.review?.map((run) => run.name)).toEqual(['16x9', '4x3', '19.5x9']);
  });

  it('only has valid sizes and steps', () => {
    for (const run of Object.values(SCENARIOS).flat()) {
      expect(() => parseSize(run.size)).not.toThrow();
      expect(() => parseSteps(run.steps)).not.toThrow();
    }
  });
});
