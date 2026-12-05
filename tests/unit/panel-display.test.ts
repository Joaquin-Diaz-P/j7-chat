import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const display1 = { id: 1, workArea: { x: 0, y: 25, width: 1440, height: 875 } };
const display2 = { id: 2, workArea: { x: 1440, y: 25, width: 1920, height: 1055 } };

const state = vi.hoisted(() => ({
  cursor: { x: 500, y: 400 },
  focusedWindow: null as unknown,
  createdWindows: [] as Array<ReturnType<typeof makeWindow>>,
}));

function makeWindow() {
  let visible = false;
  let focused = false;
  let bounds = { x: 0, y: 0, width: 828, height: 728 };
  const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
  const win = {
    isVisible: vi.fn(() => visible),
    isFocused: vi.fn(() => focused),
    isDestroyed: vi.fn(() => false),
    show: vi.fn(() => { visible = true; }),
    hide: vi.fn(() => { visible = false; focused = false; }),
    focus: vi.fn(() => { focused = true; state.focusedWindow = win; }),
    getBounds: vi.fn(() => ({ ...bounds })),
    setBounds: vi.fn((next: typeof bounds) => { bounds = { ...next }; }),
    setIgnoreMouseEvents: vi.fn(),
    setAlwaysOnTop: vi.fn(),
    setVisibleOnAllWorkspaces: vi.fn(),
    on: vi.fn((event: string, listener: (...args: unknown[]) => void) => {
      const list = listeners.get(event) ?? [];
      list.push(listener);
      listeners.set(event, list);
    }),
    once: vi.fn(),
    loadURL: vi.fn(async () => {}),
    loadFile: vi.fn(async () => {}),
    webContents: {
      send: vi.fn(),
      focus: vi.fn(),
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
      mainFrame: {},
    },
    _setFocused(value: boolean) {
      focused = value;
      state.focusedWindow = value ? win : null;
    },
    _emit(event: string, ...args: unknown[]) {
      for (const listener of listeners.get(event) ?? []) listener(...args);
    },
  };
  return win;
}

vi.mock('electron', () => ({
  app: { hide: vi.fn(), isPackaged: false, getAppPath: () => '/unused' },
  BrowserWindow: Object.assign(
    class {
      constructor() {
        const win = makeWindow();
        state.createdWindows.push(win);
        return win;
      }
    },
    {
      getFocusedWindow: vi.fn(() => state.focusedWindow),
      getAllWindows: vi.fn(() => state.createdWindows),
    },
  ),
  screen: {
    getCursorScreenPoint: vi.fn(() => state.cursor),
    getDisplayNearestPoint: vi.fn((point: { x: number; y: number }) =>
      point.x >= display2.workArea.x ? display2 : display1,
    ),
  },
  nativeTheme: {
    themeSource: 'system',
    shouldUseDarkColors: false,
    on: vi.fn(),
    removeListener: vi.fn(),
  },
}));

vi.mock('../../src/main/native/glass.js', () => ({ updateGlass: vi.fn() }));

import { Panel } from '../../src/main/window.js';
import { defaultAnchor, cardLayout } from '../../src/main/window-geometry.js';
import type { SettingsStore } from '../../src/main/settings.js';
import type { ChatService } from '../../src/main/chat/service.js';

function createPanel(options: {
  positions?: Record<string, { x: number; y: number }>;
  sizes?: Record<string, { width: number; height: number }>;
  pinned?: boolean;
  historyOpen?: boolean;
  messages?: Array<{ id: string; role: string; text: string }>;
} = {}) {
  const settingsValue = {
    theme: 'system' as const,
    pinned: options.pinned ?? false,
    historyOpen: options.historyOpen ?? false,
    voiceModifier: 'right-option',
    positions: { ...(options.positions ?? {}) },
    sizes: { ...(options.sizes ?? {}) },
  };
  const settings = {
    value: settingsValue,
    update: vi.fn((patch: Record<string, unknown>) => Object.assign(settingsValue, patch)),
  };
  const chat = {
    snapshot: vi.fn(() => ({
      chatId: options.messages?.length ? 'chat-1' : null,
      messages: options.messages ?? [],
    })),
    newChat: vi.fn(),
  };
  const panel = new Panel(
    settings as unknown as SettingsStore,
    chat as unknown as ChatService,
  );
  panel.rendererReady();
  const win = state.createdWindows.at(-1)!;
  return { panel, win, settings, chat };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  state.cursor = { x: 500, y: 400 };
  state.focusedWindow = null;
  state.createdWindows = [];
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('Panel workspace configuration (Q1)', () => {
  it('sets fullscreen workspace visibility with skipTransformProcessType', () => {
    const { win } = createPanel();
    expect(win.setAlwaysOnTop).toHaveBeenCalledWith(true, 'floating');
    expect(win.setVisibleOnAllWorkspaces).toHaveBeenCalledWith(true, {
      visibleOnFullScreen: true,
      skipTransformProcessType: true,
    });
  });
});

describe('Panel multi-display recall when already visible (Q2)', () => {
  it('keeps the panel in place and focuses it when already visible on the same display', () => {
    const { panel, win, chat } = createPanel({
      pinned: true,
      messages: [{ id: 'm1', role: 'user', text: 'hola' }],
    });
    panel.show();
    const boundsAfterFirstShow = win.getBounds();
    win.setBounds.mockClear();
    win.focus.mockClear();
    win.webContents.send.mockClear();
    chat.newChat.mockClear();

    win._setFocused(false);
    state.cursor = { x: 200, y: 300 }; // Still on display 1
    panel.show();

    expect(win.setBounds).not.toHaveBeenCalled();
    expect(win.getBounds()).toEqual(boundsAfterFirstShow);
    expect(win.focus).toHaveBeenCalledOnce();
    expect(chat.newChat).not.toHaveBeenCalled();
    expect(win.webContents.send).toHaveBeenLastCalledWith(
      'window:state',
      expect.objectContaining({ resume: true, appeared: false }),
    );
  });

  it('moves an already-visible expanded panel to another display default position while preserving chat and state', () => {
    const { panel, win, chat } = createPanel({
      pinned: true,
      messages: [{ id: 'm1', role: 'user', text: 'hola' }],
    });
    panel.show();
    panel.toggleFill(); // Filled on display 1
    expect(win.webContents.send).toHaveBeenLastCalledWith(
      'window:state',
      expect.objectContaining({ filled: true }),
    );

    win.focus.mockClear();
    win.webContents.send.mockClear();
    chat.newChat.mockClear();
    win._setFocused(false);

    // Move cursor to display 2 and summon panel
    state.cursor = { x: 2000, y: 500 };
    panel.show();

    const expected = cardLayout(display2.workArea, defaultAnchor(display2.workArea), 680, false, { width: 520, height: 680 });
    expect(win.getBounds()).toEqual(expected.canvas);
    expect(win.focus).toHaveBeenCalledOnce();
    expect(chat.newChat).not.toHaveBeenCalled();
    expect(win.webContents.send).toHaveBeenLastCalledWith(
      'window:state',
      expect.objectContaining({
        resume: true,
        filled: false,
        cardWidth: 520,
        offset: expected.offset,
      }),
    );
  });

  it('moves an already-visible panel to another display using its saved position and size', () => {
    const savedOnDisplay2 = { x: 1520, y: 820 };
    const { panel, win, chat } = createPanel({
      pinned: true,
      positions: { '2': savedOnDisplay2 },
      sizes: { '1': { width: 1100, height: 700 }, '2': { width: 640, height: 720 } },
      messages: [{ id: 'm1', role: 'user', text: 'hola' }],
    });
    panel.show();
    chat.newChat.mockClear();
    win._setFocused(false);

    state.cursor = { x: 1800, y: 400 };
    panel.show();

    const expected = cardLayout(display2.workArea, savedOnDisplay2, 680, false, { width: 640, height: 720 });
    expect(win.getBounds()).toEqual(expected.canvas);
    expect(chat.newChat).not.toHaveBeenCalled();
    expect(win.webContents.send).toHaveBeenLastCalledWith(
      'window:state',
      expect.objectContaining({ resume: true, cardWidth: 640, offset: expected.offset }),
    );
  });

  it('preserves compact mode and compactHeight when moving a compact panel to another display', () => {
    const { panel, win, chat } = createPanel();
    panel.show();
    panel.layout(154, false); // e.g. multi-line draft or attachment chips
    chat.newChat.mockClear();
    win._setFocused(false);

    state.cursor = { x: 2100, y: 500 };
    panel.show();

    const expected = cardLayout(display2.workArea, defaultAnchor(display2.workArea), 154, false, undefined);
    expect(win.getBounds()).toEqual(expected.canvas);
    expect(chat.newChat).not.toHaveBeenCalled();
    expect(win.webContents.send).toHaveBeenLastCalledWith(
      'window:state',
      expect.objectContaining({ resume: true, cardWidth: 520, offset: expected.offset }),
    );
  });

  it('shortcut tap moves a visible focused panel to the cursor display instead of hiding it, and hides on the same display', () => {
    const { panel, win } = createPanel({
      messages: [{ id: 'm1', role: 'user', text: 'hola' }],
    });
    panel.show();
    expect(win.isVisible()).toBe(true);
    expect(win.isFocused()).toBe(true);

    // Move mouse to display 2 while panel is still focused on display 1 -> shortcut brings it to display 2.
    state.cursor = { x: 2200, y: 500 };
    expect(panel.beginShortcut()).toBe(true);
    vi.advanceTimersByTime(80);
    panel.endShortcut();
    vi.advanceTimersByTime(200);
    expect(win.isVisible()).toBe(true);
    expect(win.getBounds().x).toBeGreaterThanOrEqual(display2.workArea.x);

    // Now cursor is on display 2 where the panel lives -> short tap hides it.
    expect(panel.beginShortcut()).toBe(true);
    vi.advanceTimersByTime(80);
    panel.endShortcut();
    vi.advanceTimersByTime(200);
    expect(win.isVisible()).toBe(false);
  });
});

describe('Panel focus notifications (Q5)', () => {
  it('notifies renderer of focus and blur changes, ignoring blur during hide fade-out', () => {
    const { panel, win } = createPanel();
    panel.show();
    expect(win.webContents.send).toHaveBeenLastCalledWith(
      'window:state',
      expect.objectContaining({ focused: true }),
    );

    win.webContents.send.mockClear();
    win._setFocused(false);
    win._emit('blur');
    expect(win.webContents.send).toHaveBeenLastCalledWith(
      'window:state',
      expect.objectContaining({ focused: false }),
    );

    win.webContents.send.mockClear();
    win._setFocused(true);
    win._emit('focus');
    expect(win.webContents.send).toHaveBeenLastCalledWith(
      'window:state',
      expect.objectContaining({ focused: true }),
    );

    win.webContents.send.mockClear();
    panel.hide();
    win._setFocused(false);
    win._emit('blur');
    expect(win.webContents.send).not.toHaveBeenCalledWith('window:state', expect.anything());
  });
});
