import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
const require = createRequire(import.meta.url);
interface Mode {
  profile: string;
  session: string;
  data: string;
  local: string;
}
const { allyMode, initializeAlly, disabledOptions, validateOutput, DISABLED } = require('../../desktop/allyMode.cjs') as {
  allyMode: (input: { argv: string[]; repoRoot: string }) => Mode | null;
  initializeAlly: (mode: Mode, app: { setPath: (key: string, value: string) => void }, env: Record<string, string>) => void;
  disabledOptions: () => unknown;
  validateOutput: (mode: Mode, output: string) => string;
  DISABLED: string;
};
type Handler = (...args: unknown[]) => unknown;
let root = '';
const fresh = () => (root = mkdtempSync(join(tmpdir(), 'u5-ally-')));
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = '';
});

describe('Ally checkout isolation', () => {
  it('leaves ordinary launches alone', () => {
    expect(allyMode({ argv: [], repoRoot: '/absent' })).toBeNull();
  });
  it('sets distinct userData and Chromium session paths, clearing only its environment', () => {
    const repo = fresh();
    const mode = allyMode({ argv: ['--ally-playtest'], repoRoot: repo })!;
    const setPath = vi.fn();
    const env = { SteamAppId: '123', SteamGameId: '123', SteamOverlayGameId: '123', KEEP: 'yes' };
    initializeAlly(mode, { setPath }, env);
    expect(setPath.mock.calls).toEqual([
      ['userData', join(repo, '.local', 'ally-profile')],
      ['sessionData', join(repo, '.local', 'ally-profile', 'session')],
    ]);
    expect(env).toEqual({ KEEP: 'yes' });
    expect(disabledOptions()).toMatchObject({ macSync: false, cloudDefault: false, cloud: {}, account: null });
  });
  it('rejects missing, relative, escaping, duplicate arguments and live game data', () => {
    const repo = fresh();
    for (const args of [
      ['--ally-profile'],
      ['--ally-profile', 'relative'],
      ['--ally-profile', repo],
      ['--ally-profile', join(repo, '.locality', 'bad')],
      ['--ally-data', tmpdir()],
      ['--ally-profile', join(repo, '.local', 'ok'), '--ally-profile', join(repo, '.local', 'other')],
    ])
      expect(() => allyMode({ argv: ['--ally-playtest', ...args], repoRoot: repo })).toThrow();
  });
  it('rejects a junction escaping the profile root', () => {
    const repo = fresh();
    mkdirSync(join(repo, '.local'));
    mkdirSync(join(repo, 'outside'));
    symlinkSync(join(repo, 'outside'), join(repo, '.local', 'linked'), process.platform === 'win32' ? 'junction' : 'dir');
    expect(() =>
      allyMode({ argv: ['--ally-playtest', '--ally-profile', join(repo, '.local', 'linked', 'profile')], repoRoot: repo }),
    ).toThrow();
  });
  it('refuses linked profile files and escaped smoke output before touching Electron', () => {
    const repo = fresh();
    const mode = allyMode({ argv: ['--ally-playtest'], repoRoot: repo })!;
    const setPath = vi.fn();
    expect(() => initializeAlly(mode, { setPath }, { ULTIMA5_SMOKE: join(repo, 'outside.png') })).toThrow();
    mkdirSync(mode.profile, { recursive: true });
    mkdirSync(join(repo, 'outside'));
    symlinkSync(join(repo, 'outside'), join(mode.profile, 'cache'), process.platform === 'win32' ? 'junction' : 'dir');
    expect(() => initializeAlly(mode, { setPath }, {})).toThrow(/links/);
    expect(setPath).not.toHaveBeenCalled();
    expect(() => validateOutput(mode, join(mode.profile, 'cache', 'escape.png'))).toThrow();
    expect(validateOutput(mode, join(repo, '.local', 'shot.png'))).toBe(join(repo, '.local', 'shot.png'));
  });
  it('runs real main entry and blocks Steam/save mutations, startup updates, news and browser actions', async () => {
    const repo = fresh();
    const desktop = fileURLToPath(new URL('../../desktop/', import.meta.url));
    const handlers = new Map<string, Handler>();
    const events = new Map<string, Handler>();
    const timers: (() => void)[] = [];
    const forbidden = vi.fn(() => {
      throw new Error('External capability invoked');
    });
    const paths: Record<string, string> = {};
    let opened: ((details: { url: string }) => unknown) | undefined;
    const win = {
      on: vi.fn(),
      setMenuBarVisibility: vi.fn(),
      removeMenu: vi.fn(),
      loadURL: vi.fn(),
      webContents: {
        on: vi.fn(),
        setWindowOpenHandler: (fn: (details: { url: string }) => unknown) => {
          opened = fn;
        },
      },
    };
    const app = {
      setPath: (key: string, value: string) => {
        paths[key] = value;
      },
      getPath: (key: string) => paths[key],
      getName: () => 'Ultima V',
      getVersion: () => '1.1.0',
      isPackaged: false,
      requestSingleInstanceLock: () => true,
      on: vi.fn(),
      whenReady: () => ({ then: (fn: () => void) => fn() }),
    };
    let windowOptions: { minWidth: number; minHeight: number; webPreferences: Record<string, unknown> } | undefined;
    const electron = {
      app,
      BrowserWindow: function (options: { minWidth: number; minHeight: number; webPreferences: Record<string, unknown> }) {
        windowOptions = options;
        return win;
      },
      dialog: {},
      screen: { getDisplayMatching: () => ({ workArea: { x: 0, y: 0, width: 634, height: 345 } }) },
      net: {},
      shell: { openExternal: forbidden },
      protocol: { registerSchemesAsPrivileged: vi.fn(), handle: vi.fn() },
      session: { defaultSession: { setPermissionRequestHandler: vi.fn() } },
      ipcMain: { on: (name: string, fn: Handler) => events.set(name, fn), handle: (name: string, fn: Handler) => handlers.set(name, fn) },
    };
    const readCopy = vi.fn(() => []);
    const load = (name: string) => {
      if (name === 'electron') return electron;
      if (name === './scan.cjs') return { readCopy, scanForGameFiles: forbidden };
      if (['./steamSetup.cjs', './steamArt.cjs', './steamSaves.cjs', './updates.cjs', './portable.cjs'].includes(name))
        return new Proxy({}, { get: () => forbidden });
      if (name === './instanceMode.cjs') return { noteMode: vi.fn() };
      if (name === './steamOptions.cjs') return { readOptions: forbidden, switchAndKeep: forbidden };
      return require(name.startsWith('./') ? join(desktop, name) : name) as unknown;
    };
    runInNewContext(readFileSync(join(desktop, 'main.cjs'), 'utf8'), {
      require: load,
      __dirname: join(repo, 'desktop'),
      console,
      URL,
      URLSearchParams,
      process: { argv: ['electron', '--ally-playtest'], env: { SteamAppId: '657820' }, platform: 'win32', execPath: 'electron.exe' },
      setTimeout: (fn: () => void) => timers.push(fn),
    });
    const event = { senderFrame: { url: 'app://ultima5/index.html' }, returnValue: undefined };
    expect(await handlers.get('steam-option')!(event, 'playLine', true)).toEqual({ on: false, message: DISABLED });
    expect(await handlers.get('steam-fix-cloud')!(event)).toBe(DISABLED);
    for (const name of ['steam-saves-all', 'steam-saves-set', 'steam-saves-remove', 'steam-launch', 'steam-sync'])
      events.get(name)!(event, 'key', 'value');
    for (const name of [
      'update-offer',
      'update-apply',
      'update-told',
      'update-news',
      'update-news-seen',
      'update-notes',
      'steam-launch-line',
      'steam-line-state',
    ])
      handlers.get(name)!(event, '1.2.3');
    expect(handlers.get('steam-game-files')!(event, [])).toBeNull();
    handlers.get('scan-game-files')!(event, ['DATA.OVL']);
    expect(readCopy).toHaveBeenCalledWith(join(repo, 'gamedata', 'ultima5'), ['DATA.OVL'], undefined);
    opened!({ url: 'https://example.com' });
    for (const timer of timers) timer();
    expect(forbidden).not.toHaveBeenCalled();
    expect(windowOptions!.webPreferences).toMatchObject({
      autoplayPolicy: 'no-user-gesture-required',
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    });
    expect(windowOptions).toMatchObject({ minWidth: 634, minHeight: 345 });
    expect(win.loadURL).toHaveBeenCalledWith('app://ultima5/index.html?autoscan=true&ally-playtest=true');
  });
});
