import { describe, expect, it } from 'vitest';
import {
  createEmptyDailyLog,
  createInitialState,
  ctdpReducer,
  getAppointmentStatus,
  getLocalDateKey,
  validateImportedState,
} from './ctdp';

describe('ctdp reducer', () => {
  it('completes setup with the chosen focus preferences', () => {
    const state = createInitialState(1000);
    const next = ctdpReducer(
      state,
      {
        type: 'completeSetup',
        sacredSeat: 'Desk lamp on',
        defaultFocusMinutes: 50,
        appointmentDelayMinutes: 15,
      },
      1000,
    );

    expect(next.settings.setupComplete).toBe(true);
    expect(next.settings.sacredSeat).toBe('Desk lamp on');
    expect(next.settings.defaultFocusMinutes).toBe(50);
  });

  it('keeps focus sessions at least 30 minutes and caps appointment delay separately', () => {
    const state = createInitialState(1000);
    const next = ctdpReducer(
      state,
      {
        type: 'completeSetup',
        sacredSeat: 'Desk',
        defaultFocusMinutes: 5,
        appointmentDelayMinutes: 99,
      },
      1000,
    );

    expect(next.settings.defaultFocusMinutes).toBe(30);
    expect(next.settings.appointmentDelayMinutes).toBe(60);
  });

  it('schedules a delayed appointment and reports due status', () => {
    const state = createInitialState(1000);
    const scheduled = ctdpReducer(state, { type: 'scheduleAppointment' }, 1000);

    expect(scheduled.appointment?.dueAt).toBe(901000);
    expect(getAppointmentStatus(scheduled, 900000)).toBe('scheduled');
    expect(getAppointmentStatus(scheduled, 901000)).toBe('due');
  });

  it('completes a focus node and rolls small nodes into higher levels', () => {
    const state = {
      ...createInitialState(1000),
      mainChain: {
        counts: { small: 2, medium: 0, large: 0 },
        currentStreak: 2,
        bestStreak: 2,
        brokenCount: 0,
      },
    };

    const next = ctdpReducer(
      state,
      { type: 'completeFocus', title: 'Read paper' },
      2000,
    );

    expect(next.mainChain.counts.small).toBe(0);
    expect(next.mainChain.counts.medium).toBe(1);
    expect(next.mainChain.currentStreak).toBe(3);
    expect(next.mainChain.bestStreak).toBe(3);
  });

  it('adds the elapsed focus time to the completion date', () => {
    const startedAt = new Date(2026, 7, 18, 9, 0).getTime();
    const completedAt = startedAt + 45 * 60_000;
    const started = ctdpReducer(
      createInitialState(startedAt),
      { type: 'startFocus', title: 'Draft results' },
      startedAt,
    );
    const completed = ctdpReducer(started, { type: 'completeFocus' }, completedAt);

    expect(completed.dailyLogs[getLocalDateKey(completedAt)].focusMinutes).toBe(45);
    expect(completed.events[0].meta?.actualMinutes).toBe(45);
  });

  it('updates one daily check-in without changing other days', () => {
    const first = ctdpReducer(
      createInitialState(1000),
      {
        type: 'updateDailyLog',
        date: '2026-08-18',
        updates: {
          focusMinutes: 95,
          meals: { breakfast: true, lunch: true, dinner: false },
          workout: true,
          notes: '下午进入了状态。',
        },
      },
      2000,
    );
    const second = ctdpReducer(
      first,
      {
        type: 'updateDailyLog',
        date: '2026-08-19',
        updates: { gaming: true },
      },
      3000,
    );

    expect(second.dailyLogs['2026-08-18'].focusMinutes).toBe(95);
    expect(second.dailyLogs['2026-08-18'].workout).toBe(true);
    expect(second.dailyLogs['2026-08-18'].gaming).toBe(false);
    expect(second.dailyLogs['2026-08-19'].gaming).toBe(true);
  });

  it('records an allowed precedent without clearing the chain', () => {
    const state = {
      ...createInitialState(1000),
      mainChain: {
        counts: { small: 2, medium: 1, large: 0 },
        currentStreak: 5,
        bestStreak: 5,
        brokenCount: 0,
      },
    };

    const next = ctdpReducer(
      state,
      {
        type: 'decidePrecedent',
        title: 'Drink water without leaving seat',
        decision: 'allowed',
        notes: 'Allowed during focus.',
      },
      2000,
    );

    expect(next.precedents[0].decision).toBe('allowed');
    expect(next.mainChain.currentStreak).toBe(5);
  });

  it('records a violation precedent and clears the active chain', () => {
    const state = {
      ...createInitialState(1000),
      mainChain: {
        counts: { small: 2, medium: 1, large: 0 },
        currentStreak: 5,
        bestStreak: 5,
        brokenCount: 0,
      },
    };

    const next = ctdpReducer(
      state,
      {
        type: 'decidePrecedent',
        title: 'Short video scrolling',
        decision: 'violation',
        notes: 'Clears chain.',
      },
      2000,
    );

    expect(next.precedents[0].decision).toBe('violation');
    expect(next.mainChain.counts).toEqual({ small: 0, medium: 0, large: 0 });
    expect(next.mainChain.currentStreak).toBe(0);
    expect(next.mainChain.brokenCount).toBe(1);
  });

  it('rejects malformed imported state', () => {
    expect(validateImportedState({ version: 99 })).toEqual({
      ok: false,
      error: '不支持的 Momentum 数据文件。',
    });
  });

  it('accepts a valid imported state', () => {
    const state = createInitialState(1000);

    expect(validateImportedState(state)).toEqual({ ok: true, state });
  });

  it('normalizes short focus durations in imported settings and active sessions', () => {
    const state = createInitialState(1000);
    const validation = validateImportedState({
      ...state,
      settings: {
        ...state.settings,
        defaultFocusMinutes: 10,
        appointmentDelayMinutes: 90,
      },
      focusSession: {
        id: 'focus-short',
        title: 'Short legacy fragment',
        startedAt: 1000,
        plannedMinutes: 5,
        status: 'active',
      },
    });

    expect(validation.ok).toBe(true);
    if (validation.ok) {
      expect(validation.state.settings.defaultFocusMinutes).toBe(30);
      expect(validation.state.settings.appointmentDelayMinutes).toBe(60);
      expect(validation.state.focusSession?.plannedMinutes).toBe(30);
    }
  });

  it('adds an empty daily log collection when importing a legacy backup', () => {
    const { dailyLogs: _dailyLogs, ...legacyState } = createInitialState(1000);
    const validation = validateImportedState({ ...legacyState, version: 1 });

    expect(validation.ok).toBe(true);
    if (validation.ok) {
      expect(validation.state.dailyLogs).toEqual({});
    }
  });

  it('removes every legacy category field from imported data', () => {
    const state = createInitialState(1000);
    const legacyState = {
      ...state,
      version: 2,
      taskTypes: [{ id: 'top-level-legacy', name: '旧顶层分类' }],
      settings: {
        ...state.settings,
        taskTypes: [
          { id: 'legacy-a', name: '旧分类一', description: '旧分类', accent: '#1f78a8' },
        ],
      },
      focusSession: {
        id: 'focus-legacy',
        title: 'Write draft',
        taskTypeId: 'legacy-a',
        startedAt: 1000,
        plannedMinutes: 50,
        status: 'active',
      },
      events: [
        {
          id: 'event-legacy',
          type: 'focusCompleted',
          title: 'Old fragment',
          createdAt: 2000,
          meta: { taskTypeId: 'legacy-a', actualMinutes: 30 },
        },
      ],
    };
    const validation = validateImportedState(legacyState);

    expect(validation.ok).toBe(true);
    if (validation.ok) {
      expect(validation.state).not.toHaveProperty('taskTypes');
      expect(validation.state.settings).not.toHaveProperty('taskTypes');
      expect(validation.state.focusSession).not.toHaveProperty('taskTypeId');
      expect(validation.state.events[0].meta).not.toHaveProperty('taskTypeId');
    }
  });

  it('canonicalizes imported records and keeps calendar images local-only', () => {
    const state = createInitialState(1000);
    const validation = validateImportedState({
      ...state,
      rogueField: 'drop me',
      mainChain: {
        counts: { small: -4, medium: 1.6, large: 2 },
        currentStreak: -2,
        bestStreak: 6.4,
        brokenCount: 1,
      },
      precedents: [
        ...state.precedents,
        { id: 'invalid-rule', title: 'Invalid', decision: 'maybe' },
      ],
      dailyLogs: {
        '2026-02-30': createEmptyDailyLog('2026-02-30', 1000),
        '2026-08-20': {
          ...createEmptyDailyLog('2026-08-20', 1000),
          images: [
            {
              id: 'remote',
              name: 'remote.png',
              dataUrl: 'https://tracker.example/image.png',
              createdAt: 1000,
            },
            {
              id: 'local',
              name: 'local.png',
              dataUrl: 'data:image/png;base64,AA==',
              createdAt: 1000,
            },
          ],
        },
      },
    });

    expect(validation.ok).toBe(true);
    if (validation.ok) {
      expect(validation.state).not.toHaveProperty('rogueField');
      expect(validation.state.mainChain).toEqual({
        counts: { small: 0, medium: 2, large: 2 },
        currentStreak: 0,
        bestStreak: 6,
        brokenCount: 1,
      });
      expect(validation.state.precedents).toEqual([]);
      expect(validation.state.dailyLogs).not.toHaveProperty('2026-02-30');
      expect(validation.state.dailyLogs['2026-08-20'].images).toHaveLength(1);
      expect(validation.state.dailyLogs['2026-08-20'].images[0].id).toBe('local');
    }
  });

  it('deletes every historical event when migrating a version 1 state', () => {
    const stateWithEvents = ctdpReducer(
      createInitialState(1000),
      { type: 'scheduleAppointment' },
      2000,
    );
    const validation = validateImportedState({ ...stateWithEvents, version: 1 });

    expect(validation.ok).toBe(true);
    if (validation.ok) {
      expect(validation.state.version).toBe(4);
      expect(validation.state.events).toEqual([]);
    }
  });

  it('keeps events created after the history reset', () => {
    const stateWithEvents = ctdpReducer(
      createInitialState(1000),
      { type: 'scheduleAppointment' },
      2000,
    );
    const validation = validateImportedState(stateWithEvents);

    expect(validation.ok).toBe(true);
    if (validation.ok) {
      expect(validation.state.events).toHaveLength(1);
    }
  });

  it('renames every event that belongs to the same focus fragment', () => {
    const started = ctdpReducer(
      createInitialState(1000),
      { type: 'startFocus', title: 'First name' },
      1000,
    );
    const completed = ctdpReducer(started, { type: 'completeFocus' }, 61_000);
    const completedEvent = completed.events.find((entry) => entry.type === 'focusCompleted');
    const focusId = completedEvent?.meta?.focusId;

    const renamed = ctdpReducer(
      completed,
      {
        type: 'renameFocusFragment',
        eventId: completedEvent?.id ?? '',
        focusId: typeof focusId === 'string' ? focusId : undefined,
        title: 'Revised name',
      },
      62_000,
    );

    expect(
      renamed.events
        .filter((entry) => entry.type === 'focusStarted' || entry.type === 'focusCompleted')
        .map((entry) => entry.title),
    ).toEqual(['Revised name', 'Revised name']);
  });

  it('adds, edits, completes, and restores a todo', () => {
    const added = ctdpReducer(
      createInitialState(1_000),
      { type: 'addTodo', title: '  整理实验结果  ', dueDate: '2026-09-02' },
      2_000,
    );
    const todoId = added.todos[0].id;
    expect(added.todos[0]).toMatchObject({ title: '整理实验结果', dueDate: '2026-09-02' });

    const edited = ctdpReducer(
      added,
      { type: 'updateTodo', id: todoId, title: '整理完整实验结果', dueDate: null },
      3_000,
    );
    expect(edited.todos[0]).toMatchObject({ title: '整理完整实验结果', dueDate: null });

    const completed = ctdpReducer(edited, { type: 'toggleTodo', id: todoId }, 4_000);
    expect(completed.todos[0].completedAt).toBe(4_000);

    const restored = ctdpReducer(completed, { type: 'toggleTodo', id: todoId }, 5_000);
    expect(restored.todos[0].completedAt).toBeNull();
  });

  it('can complete the linked todo with its focus session', () => {
    const withTodo = ctdpReducer(
      createInitialState(1_000),
      { type: 'addTodo', title: '校准信号场', dueDate: '2026-09-02' },
      2_000,
    );
    const todoId = withTodo.todos[0].id;
    const focused = ctdpReducer(
      withTodo,
      { type: 'startFocus', title: withTodo.todos[0].title, todoId },
      3_000,
    );
    const completed = ctdpReducer(
      focused,
      { type: 'completeFocus', completeTodo: true },
      33 * 60_000,
    );

    expect(completed.todos[0].completedAt).toBe(33 * 60_000);
    expect(completed.focusSession).toBeNull();
  });
});
