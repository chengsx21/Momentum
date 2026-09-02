import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, ctdpReducer } from './domain/ctdp';
import {
  getStateFingerprint,
  loadStoredState,
  readImportFile,
  saveStoredState,
  serializeState,
} from './storage';

const currentKey = 'momentum.ctdp.state.v4';
const previousKey = 'momentum.ctdp.state.v3';
const legacyKey = 'momentum.ctdp.state.v2';

class MemoryStorage implements Storage {
  private values = new Map<string, string>();

  get length() {
    return this.values.size;
  }

  clear() {
    this.values.clear();
  }

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  key(index: number) {
    return Array.from(this.values.keys())[index] ?? null;
  }

  removeItem(key: string) {
    this.values.delete(key);
  }

  setItem(key: string, value: string) {
    this.values.set(key, String(value));
  }
}

let localStorage: MemoryStorage;

beforeEach(() => {
  localStorage = new MemoryStorage();
  vi.stubGlobal('window', { localStorage });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('local Momentum persistence', () => {
  it('round-trips focus events and daily logs through local storage', () => {
    const started = ctdpReducer(
      createInitialState(1_000),
      { type: 'startFocus', title: 'Trace rendering pipeline' },
      1_000,
    );
    const completed = ctdpReducer(started, { type: 'completeFocus' }, 31 * 60_000);
    const withCheckIn = ctdpReducer(
      completed,
      {
        type: 'updateDailyLog',
        date: '2026-08-20',
        updates: {
          meals: { breakfast: true, lunch: false, dinner: true },
          workout: true,
          notes: '命令面板和动效都完成了。',
        },
      },
      32 * 60_000,
    );

    saveStoredState(withCheckIn);
    const loaded = loadStoredState();

    expect(loaded.events.map((entry) => entry.type)).toEqual([
      'focusCompleted',
      'focusStarted',
    ]);
    expect(loaded.events[0].title).toBe('Trace rendering pipeline');
    expect(loaded.dailyLogs['2026-08-20']).toMatchObject({
      workout: true,
      notes: '命令面板和动效都完成了。',
      meals: { breakfast: true, lunch: false, dinner: true },
    });
  });

  it('writes only the current key and removes legacy storage keys', () => {
    localStorage.setItem(legacyKey, JSON.stringify(createInitialState(500)));

    const state = createInitialState(1_000);
    const savedFingerprint = saveStoredState(state);

    expect(localStorage.getItem(currentKey)).not.toBeNull();
    expect(localStorage.getItem(legacyKey)).toBeNull();
    expect(savedFingerprint).toBe(getStateFingerprint(state));
  });

  it('loads and migrates a valid legacy backup when the current key is absent', () => {
    const legacy = {
      ...createInitialState(1_000),
      version: 2,
      settings: {
        ...createInitialState(1_000).settings,
        taskTypes: [{ id: 'old', name: '旧分类' }],
      },
      events: [
        {
          id: 'event-old',
          type: 'focusCompleted',
          title: 'Legacy fragment',
          createdAt: 2_000,
          meta: { taskTypeId: 'old', actualMinutes: 10 },
        },
      ],
    };
    localStorage.setItem(legacyKey, JSON.stringify(legacy));

    const loaded = loadStoredState();

    expect(loaded.version).toBe(4);
    expect(loaded.settings).not.toHaveProperty('taskTypes');
    expect(loaded.events[0].meta).not.toHaveProperty('taskTypeId');
  });

  it('falls back safely when stored JSON is corrupt', () => {
    localStorage.setItem(currentKey, '{ definitely-not-json');

    const loaded = loadStoredState();

    expect(loaded.version).toBe(4);
    expect(loaded.events).toEqual([]);
    expect(loaded.dailyLogs).toEqual({});
  });

  it('serializes a readable, validated backup', () => {
    const serialized = serializeState(createInitialState(1_000));
    const parsed = JSON.parse(serialized) as { version: number; events: unknown[] };

    expect(serialized).toContain('\n  "version": 4');
    expect(parsed.version).toBe(4);
    expect(parsed.events).toEqual([]);
  });

  it('creates a deterministic fingerprint that changes with recorded data', () => {
    const initial = createInitialState(1_000);
    const changed = ctdpReducer(initial, { type: 'scheduleAppointment' }, 2_000);

    expect(getStateFingerprint(initial)).toMatch(/^[0-9A-F]{8}$/);
    expect(getStateFingerprint(initial)).toBe(getStateFingerprint(initial));
    expect(getStateFingerprint(changed)).not.toBe(getStateFingerprint(initial));
  });

  it('accepts a valid file and rejects an unsupported file', async () => {
    const validFile = {
      text: async () => serializeState(createInitialState(1_000)),
    } as File;
    const invalidFile = {
      text: async () => JSON.stringify({ version: 99 }),
    } as File;

    await expect(readImportFile(validFile)).resolves.toMatchObject({ version: 4 });
    await expect(readImportFile(invalidFile)).rejects.toThrow('不支持的 Momentum 数据文件。');
  });

  it('migrates version 3 browser data without dropping existing information', () => {
    const current = createInitialState(1_000);
    const { todos: _todos, ...versionThree } = current;
    localStorage.setItem(
      previousKey,
      JSON.stringify({
        ...versionThree,
        version: 3,
        events: [{ id: 'kept', type: 'focusCompleted', title: '保留记录', createdAt: 2_000 }],
      }),
    );

    const loaded = loadStoredState();

    expect(loaded.version).toBe(4);
    expect(loaded.events[0].title).toBe('保留记录');
    expect(loaded.todos).toEqual([]);
  });
});
