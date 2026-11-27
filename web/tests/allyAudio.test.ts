import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameCore } from '../src/game/gameCore.ts';
import type { Platform } from '../src/game/io.ts';
import { installPageHooks } from '../src/ui/pageHooks.ts';
import { anything } from './pageHarness.ts';

class Game extends GameCore {}

afterEach(() => vi.unstubAllGlobals());

describe('Ally audio startup', () => {
  it.each([
    ['?ally-playtest=true', 1],
    ['', 0],
    ['?ally-playtest=false', 0],
  ])('starts audio without a virtual-pad gesture only for %s', (search, calls) => {
    vi.stubGlobal('window', anything);
    vi.stubGlobal('document', anything);
    vi.stubGlobal('localStorage', anything);
    vi.stubGlobal('ResizeObserver', anything);
    vi.stubGlobal('requestAnimationFrame', vi.fn());
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    vi.stubGlobal('location', { search });
    const unlock = vi.fn();
    const sound = new Proxy({}, { get: (_target, key) => (key === 'unlock' ? unlock : anything) });
    installPageHooks(new Game(anything as Platform), anything as never, anything as never, sound as never);
    expect(unlock).toHaveBeenCalledTimes(calls);
  });
});
