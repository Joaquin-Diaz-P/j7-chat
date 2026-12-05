import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter } from 'node:events';

let cursorDisplayId = 101;
const registeredShortcuts = new Map<string, () => void>();
const ipcHandlers = new Map<string, (...args: unknown[]) => unknown>();

vi.mock('electron', () => ({
  app: { isPackaged: false, getAppPath: () => '/tmp' },
  globalShortcut: {
    register: vi.fn((acc: string, cb: () => void) => {
      registeredShortcuts.set(acc, cb);
      return true;
    }),
  },
  ipcMain: {
    handle: vi.fn((channel: string, handler: (...args: unknown[]) => unknown) => {
      ipcHandlers.set(channel, handler);
    }),
  },
  screen: {
    getCursorScreenPoint: vi.fn(() => ({ x: 50, y: 50 })),
    getDisplayNearestPoint: vi.fn(() => ({ id: cursorDisplayId })),
  },
  shell: { openExternal: vi.fn() },
}));

vi.mock('../../src/main/voice/hex.js', () => ({
  Hex: class {
    installed() { return true; }
    restoreIndicator() { return Promise.resolve(); }
    begin() { return Promise.resolve({ code: 0, text: '' }); }
    start() { return Promise.resolve({ code: 0, text: '' }); }
    stop() { return Promise.resolve({ code: 0, text: '' }); }
    recoverSince() { return Promise.resolve(''); }
    hotkey() { return Promise.resolve(''); }
  },
  hotkeyConflicts: () => false,
  modifierCodes: { 'right-option': 61 },
}));

import { setupCapture } from '../../src/main/capture/setup.js';
import type { Panel } from '../../src/main/window.js';
import type { AttachmentStore } from '../../src/main/attachments/index.js';
import type { SettingsStore } from '../../src/main/settings.js';
import type { NativeHelper } from '../../src/main/native/helper.js';

class FakeHelper extends EventEmitter {
  start = vi.fn();
  watch = vi.fn(async () => ({ ok: true }));
  watchPointerDown = vi.fn(async (_enabled: boolean) => ({ ok: true }));
  dispose = vi.fn();
  request = vi.fn(async (command: string, _args?: Record<string, unknown>) => {
    if (command === 'permissions') return { ok: true, screen: true, input: true };
    if (command === 'captureDisplayUnderMouse') return { ok: true, path: '/tmp/x.png', displayId: cursorDisplayId };
    return { ok: true };
  });
}

function makeFixture() {
  const sent: unknown[] = [];
  const panel = {
    suppressHide: false,
    show: vi.fn(),
    hide: vi.fn(),
    pointerDown: vi.fn(),
    setPointerWatch: vi.fn(),
    spaceChanged: vi.fn(),
    beginShortcut: vi.fn(() => true),
    endShortcut: vi.fn(),
    window: {
      isVisible: vi.fn(() => true),
      isDestroyed: vi.fn(() => false),
      webContents: { send: vi.fn((_ch: string, payload: unknown) => sent.push(payload)) },
    },
  } as unknown as Panel;
  const attachments = {
    ingest: vi.fn(async () => [{ id: 'shot', kind: 'image', path: '/tmp/shot.png', name: 'shot.png', mime: 'image/png' }]),
  } as unknown as AttachmentStore;
  const settings = {
    value: {
      shortcut: 'Option+Space',
      captureShortcut: 'Option+Shift+J',
      voiceModifier: 'right-option',
      hexIndicatorRestore: null,
    },
    update: vi.fn(),
  } as unknown as SettingsStore;
  const helper = new FakeHelper();
  const handle = setupCapture(panel, attachments, settings, helper as unknown as NativeHelper);
  return { panel, attachments, settings, helper, handle, sent };
}

beforeEach(() => {
  cursorDisplayId = 101;
  registeredShortcuts.clear();
  ipcHandlers.clear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('setupCapture Q3', () => {
  it('captures without hiding panel or waiting 180ms, and freezes displayId at shortcut time', async () => {
    const f = makeFixture();
    let releasePermissions!: (v: { ok: boolean; screen: boolean; input: boolean }) => void;
    f.helper.request.mockImplementation((command: string) => {
      if (command === 'permissions') return new Promise(r => { releasePermissions = r; });
      return Promise.resolve({ ok: true, path: '/tmp/x.png', displayId: 202 });
    });

    cursorDisplayId = 202;
    const shortcut = registeredShortcuts.get('Option+Shift+J');
    expect(shortcut).toBeDefined();
    shortcut!();

    // Even if the mouse moves to another monitor before permissions resolves, displayId stays 202.
    cursorDisplayId = 303;
    releasePermissions({ ok: true, screen: true, input: true });
    await vi.waitFor(() => {
      expect(f.helper.request).toHaveBeenCalledWith(
        'captureDisplayUnderMouse',
        expect.objectContaining({ pid: process.pid, displayId: 202 }),
      );
    });
    expect(f.panel.hide).not.toHaveBeenCalled();
    await f.handle.dispose();
  });

  it('passes displayId captured at holdStart and doubleTap instants', async () => {
    const f = makeFixture();
    cursorDisplayId = 404;
    f.helper.emit('holdStart');
    await vi.waitFor(() => {
      expect(f.helper.request).toHaveBeenCalledWith(
        'captureDisplayUnderMouse',
        expect.objectContaining({ displayId: 404 }),
      );
    });
    expect(f.panel.hide).not.toHaveBeenCalled();
    f.helper.emit('holdCancel');
    await vi.waitFor(() => {
      expect(f.sent.some(e => (e as { state?: { phase?: string } }).state?.phase === 'cancelled')).toBe(true);
    });

    cursorDisplayId = 505;
    f.helper.emit('doubleTap');
    await vi.waitFor(() => {
      expect(f.helper.request).toHaveBeenCalledWith(
        'captureDisplayUnderMouse',
        expect.objectContaining({ displayId: 505 }),
      );
    });
    expect(f.panel.hide).not.toHaveBeenCalled();
    await f.handle.dispose();
  });

  it('does not clobber listening phase when parallel screen permission check returns false', async () => {
    const f = makeFixture();
    let releasePermissions!: (v: { ok: boolean; screen: boolean; input: boolean }) => void;
    f.helper.request.mockImplementation((command: string) => {
      if (command === 'permissions') return new Promise(r => { releasePermissions = r; });
      return Promise.resolve({ ok: true });
    });

    f.helper.emit('doubleTap');
    await vi.waitFor(() => {
      expect(f.sent.some(e => (e as { state?: { phase?: string } }).state?.phase === 'listening')).toBe(true);
    });
    releasePermissions({ ok: true, screen: false, input: true });
    await vi.waitFor(() => {
      expect(f.sent.some(e => (e as { state?: { permission?: string } }).state?.permission === 'screen')).toBe(true);
    });
    const last = f.sent.at(-1) as { state: { phase: string; permission?: string } };
    expect(last.state.phase).toBe('listening');
    expect(last.state.permission).toBe('screen');
    await f.handle.dispose();
  });

  it('wires panel visibility pointer watch to helper.watchPointerDown (Q14)', async () => {
    const f = makeFixture();
    const setWatch = vi.mocked(f.panel.setPointerWatch);
    expect(setWatch).toHaveBeenCalledOnce();
    const callback = setWatch.mock.calls[0]![0];
    await callback(true);
    await callback(false);
    expect(f.helper.watchPointerDown).toHaveBeenNthCalledWith(1, true);
    expect(f.helper.watchPointerDown).toHaveBeenNthCalledWith(2, false);
    await f.handle.dispose();
  });
});
