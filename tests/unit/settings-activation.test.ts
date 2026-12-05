import { expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  request: vi.fn(async () => ({ ok: true })),
  activate: vi.fn(async () => true),
  appFocus: vi.fn(),
  windows: [] as Array<{ show: ReturnType<typeof vi.fn>; focus: ReturnType<typeof vi.fn>; isDestroyed: () => boolean }>,
}));
vi.mock('electron', () => ({
  app: { getAppPath: () => '/unused', on: vi.fn(), focus: mocks.appFocus },
  ipcMain: { handle: vi.fn() },
  nativeTheme: { shouldUseDarkColors: false },
  BrowserWindow: class {
    show = vi.fn();
    focus = vi.fn();
    isDestroyed = () => false;
    on = vi.fn();
    loadURL = vi.fn(async () => {});
    loadFile = vi.fn(async () => {});
    webContents = {
      setWindowOpenHandler: vi.fn(),
      on: vi.fn(),
      isLoading: () => false,
      isDestroyed: () => false,
      once: vi.fn(),
      send: vi.fn(),
    };
    constructor() { mocks.windows.push(this); }
  },
}));
vi.mock('../../src/main/native/helper.js', () => ({ NativeHelper: vi.fn(class {
  request = mocks.request;
  activatePreviousApp = mocks.activate;
}) }));
import { NativeHelper } from '../../src/main/native/helper.js';
import { createSettingsRefresher, openSettings, setupSettings, SETTINGS_FOCUS_REFRESH_MS } from '../../src/main/settings-window.js';

it('shares the existing Settings helper between permissions and previous application activation', async () => {
  const access = setupSettings(
    { value: { theme: 'light' } } as Parameters<typeof setupSettings>[0],
    {} as Parameters<typeof setupSettings>[1],
    { catalog: {} } as Parameters<typeof setupSettings>[2],
    {} as Parameters<typeof setupSettings>[3],
    vi.fn(),
  );
  await access.permissions();
  expect(await access.activatePreviousApp()).toBe(true);
  expect(NativeHelper).toHaveBeenCalledOnce();
  expect(mocks.request).toHaveBeenCalledExactlyOnceWith('permissions');
  expect(mocks.activate).toHaveBeenCalledOnce();

  openSettings('programs');
  expect(mocks.windows).toHaveLength(1);
  expect(mocks.appFocus).toHaveBeenCalledWith({ steal: true });
  expect(mocks.windows[0]!.show).toHaveBeenCalledOnce();
  expect(mocks.windows[0]!.focus).toHaveBeenCalledOnce();

  openSettings('permissions');
  expect(mocks.windows).toHaveLength(1);
  expect(mocks.appFocus).toHaveBeenCalledTimes(2);
  expect(mocks.windows[0]!.show).toHaveBeenCalledTimes(2);
  expect(mocks.windows[0]!.focus).toHaveBeenCalledTimes(2);
});

it('throttles focus refreshes to at most once every 30 s, never in parallel, while explicit refresh still forces (Q12)', async () => {
  let time = 1_000;
  let release!: () => void;
  let calls = 0;
  const refresh = createSettingsRefresher(() => {
    calls++;
    return new Promise<void>(resolve => { release = resolve; });
  }, () => time);

  // First focus refresh runs immediately.
  const first = refresh(false);
  expect(calls).toBe(1);

  // Overlapping focus refresh while first is in flight is skipped (never parallel).
  await refresh(false);
  expect(calls).toBe(1);

  // Even an explicit refresh while first is in flight shares the in-flight run.
  const forcedWhileBusy = refresh(true);
  expect(calls).toBe(1);

  time = 2_000;
  release();
  await Promise.all([first, forcedWhileBusy]);

  // Focus refresh within 30 s is skipped.
  time = 2_000 + SETTINGS_FOCUS_REFRESH_MS - 1;
  await refresh(false);
  expect(calls).toBe(1);

  // Explicit refresh still forces immediately even inside the 30 s window.
  const explicit = refresh(true);
  expect(calls).toBe(2);
  time = 10_000;
  release();
  await explicit;

  // Focus refresh stays throttled for 30 s after the explicit refresh completed.
  time = 10_000 + SETTINGS_FOCUS_REFRESH_MS - 1;
  await refresh(false);
  expect(calls).toBe(2);

  // Once 30 s elapse, focus refresh runs again.
  time = 10_000 + SETTINGS_FOCUS_REFRESH_MS;
  const afterCooldown = refresh(false);
  expect(calls).toBe(3);
  release();
  await afterCooldown;
});
