import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
const require = createRequire(import.meta.url);
const { fitAllyWindow } = require('../../desktop/allyWindow.cjs') as {
  fitAllyWindow: (saved: Partial<Rect>, display: { workArea: Rect; bounds?: Rect }) => Rect & { minWidth: number; minHeight: number };
};

describe('Ally window bounds at Windows display scaling', () => {
  it('does not impose a minimum larger than a 1080p display at 303 percent scaling', () => {
    const fitted = fitAllyWindow(
      { width: 641, height: 400, x: 0, y: 0 },
      {
        bounds: { x: 0, y: 0, width: 634, height: 357 },
        workArea: { x: 0, y: 0, width: 634, height: 345 },
      },
    );
    expect(fitted).toEqual({ x: 0, y: 0, width: 634, height: 345, minWidth: 634, minHeight: 345 });
    expect(fitted.minHeight).toBeLessThan(357);
  });
  it('retains the normal minimum and fits an oversized saved window to the available desktop', () => {
    expect(
      fitAllyWindow(
        { width: 1800, height: 1200, x: 5000, y: -500 },
        {
          workArea: { x: 100, y: 50, width: 1280, height: 680 },
        },
      ),
    ).toEqual({ x: 100, y: 50, width: 1280, height: 680, minWidth: 640, minHeight: 400 });
  });
  it('keeps an existing fitting window in place and centers a fresh one', () => {
    const display = { workArea: { x: -1920, y: 0, width: 1920, height: 1040 } };
    expect(fitAllyWindow({ x: -1800, y: 80, width: 900, height: 600 }, display)).toMatchObject({
      x: -1800,
      y: 80,
      width: 900,
      height: 600,
    });
    expect(fitAllyWindow({}, display)).toMatchObject({ x: -1600, y: 120, width: 1280, height: 800 });
  });
});
