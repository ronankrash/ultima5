import { afterEach, describe, expect, it, vi } from 'vitest';
import { TouchPad, type TouchPadOptions } from '../src/ui/touch.ts';

function page() {
  const pointers: (() => void)[] = [];
  const appendChild = vi.fn();
  const element = () => ({
    style: { cssText: '', display: '', setProperty: vi.fn() },
    appendChild: vi.fn(),
    setAttribute: vi.fn(),
    getAttribute: () => null,
    addEventListener: vi.fn(),
  });
  vi.stubGlobal('document', { createElement: element, createElementNS: element, body: { appendChild }, addEventListener: vi.fn() });
  vi.stubGlobal('window', {
    addEventListener: (name: string, fn: () => void) => {
      if (name === 'pointerdown') pointers.push(fn);
    },
  });
  return { appendChild, pointers };
}
const options = (): TouchPadOptions => ({
  send: vi.fn(),
  holds: { hold: vi.fn(), letGo: vi.fn() },
  onPress: vi.fn(),
  onToggle: vi.fn(),
  shown: false,
  fullScreen: null,
});
afterEach(() => vi.unstubAllGlobals());

describe('Ally touch overlay suppression', () => {
  it('ignores saved visibility and later show requests without installing overlay or pointer handlers', () => {
    const dom = page();
    const opts = { ...options(), shown: true, disabled: true };
    const pad = new TouchPad(opts);
    pad.show(true);
    expect(pad.shown).toBe(false);
    expect(dom.appendChild).not.toHaveBeenCalled();
    expect(dom.pointers).toHaveLength(0);
    expect(opts.onToggle).not.toHaveBeenCalled();
    expect(opts.send).not.toHaveBeenCalled();
  });
  it('keeps ordinary web and mobile tap-to-show behavior', () => {
    const dom = page();
    const opts = options();
    const pad = new TouchPad(opts);
    expect(pad.shown).toBe(false);
    expect(dom.appendChild).toHaveBeenCalledOnce();
    dom.pointers[0]();
    expect(pad.shown).toBe(true);
    expect(opts.onToggle).toHaveBeenCalledWith(true);
    pad.show(false);
    expect(pad.shown).toBe(false);
  });
});
