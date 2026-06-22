import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  ctdpReducer,
  getAppointmentStatus,
  validateImportedState,
} from './ctdp';

describe('ctdp reducer', () => {
  it('completes setup with default task archetypes', () => {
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
    expect(next.settings.taskTypes.map((task) => task.id)).toEqual([
      'assault',
      'scout',
      'command',
      'support',
    ]);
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
      { type: 'completeFocus', taskTypeId: 'assault', title: 'Read paper' },
      2000,
    );

    expect(next.mainChain.counts.small).toBe(0);
    expect(next.mainChain.counts.medium).toBe(1);
    expect(next.mainChain.currentStreak).toBe(3);
    expect(next.mainChain.bestStreak).toBe(3);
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
      error: 'Unsupported Momentum data file.',
    });
  });

  it('accepts a valid imported state', () => {
    const state = createInitialState(1000);

    expect(validateImportedState(state)).toEqual({ ok: true, state });
  });
});
