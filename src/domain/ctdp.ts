export const MOMENTUM_STATE_VERSION = 1;

export type ChainCounts = {
  small: number;
  medium: number;
  large: number;
};

export type TaskType = {
  id: string;
  name: string;
  description: string;
  accent: string;
};

export type Settings = {
  setupComplete: boolean;
  sacredSeat: string;
  defaultFocusMinutes: number;
  appointmentDelayMinutes: number;
  rollupRatio: number;
  taskTypes: TaskType[];
  theme: 'light' | 'dark';
};

export type MainChain = {
  counts: ChainCounts;
  currentStreak: number;
  bestStreak: number;
  brokenCount: number;
};

export type Appointment = {
  id: string;
  createdAt: number;
  dueAt: number;
  status: 'scheduled' | 'started' | 'missed' | 'cancelled';
};

export type FocusSession = {
  id: string;
  title: string;
  taskTypeId: string;
  startedAt: number;
  plannedMinutes: number;
  status: 'active' | 'completed' | 'violated';
};

export type PrecedentDecision = 'allowed' | 'violation';

export type Precedent = {
  id: string;
  title: string;
  decision: PrecedentDecision;
  notes: string;
  createdAt: number;
  updatedAt: number;
  usageCount: number;
};

export type MomentumEvent = {
  id: string;
  type:
    | 'setupCompleted'
    | 'appointmentScheduled'
    | 'appointmentMissed'
    | 'focusStarted'
    | 'focusCompleted'
    | 'precedentDecided'
    | 'chainCleared';
  title: string;
  createdAt: number;
  meta?: Record<string, string | number | boolean>;
};

export type MomentumState = {
  version: typeof MOMENTUM_STATE_VERSION;
  createdAt: number;
  updatedAt: number;
  settings: Settings;
  mainChain: MainChain;
  appointment: Appointment | null;
  focusSession: FocusSession | null;
  precedents: Precedent[];
  events: MomentumEvent[];
};

export type CtdpAction =
  | {
      type: 'completeSetup';
      sacredSeat: string;
      defaultFocusMinutes: number;
      appointmentDelayMinutes: number;
    }
  | { type: 'scheduleAppointment' }
  | { type: 'missAppointment' }
  | { type: 'cancelAppointment' }
  | { type: 'startFocus'; title: string; taskTypeId: string }
  | { type: 'completeFocus'; title?: string; taskTypeId?: string }
  | {
      type: 'decidePrecedent';
      title: string;
      decision: PrecedentDecision;
      notes: string;
    }
  | { type: 'setTheme'; theme: Settings['theme'] };

export type AppointmentStatus = 'none' | 'scheduled' | 'due' | 'started' | 'missed' | 'cancelled';

export type ImportValidation =
  | { ok: true; state: MomentumState }
  | { ok: false; error: string };

export const defaultTaskTypes: TaskType[] = [
  {
    id: 'assault',
    name: '突击',
    description: '高阻力任务，适合主链节点。',
    accent: '#1f78a8',
  },
  {
    id: 'scout',
    name: '侦查',
    description: '阅读、收集、理解问题。',
    accent: '#4f8b5f',
  },
  {
    id: 'command',
    name: '指挥',
    description: '计划、拆解、决策。',
    accent: '#9b6b2f',
  },
  {
    id: 'support',
    name: '特勤',
    description: '维护环境和恢复秩序。',
    accent: '#7c6b99',
  },
];

export function createInitialState(now = Date.now()): MomentumState {
  return {
    version: MOMENTUM_STATE_VERSION,
    createdAt: now,
    updatedAt: now,
    settings: {
      setupComplete: false,
      sacredSeat: '',
      defaultFocusMinutes: 50,
      appointmentDelayMinutes: 15,
      rollupRatio: 3,
      taskTypes: defaultTaskTypes,
      theme: 'light',
    },
    mainChain: {
      counts: { small: 0, medium: 0, large: 0 },
      currentStreak: 0,
      bestStreak: 0,
      brokenCount: 0,
    },
    appointment: null,
    focusSession: null,
    precedents: [],
    events: [],
  };
}

export function ctdpReducer(
  state: MomentumState,
  action: CtdpAction,
  now = Date.now(),
): MomentumState {
  switch (action.type) {
    case 'completeSetup': {
      const next = touch(state, now);
      return {
        ...next,
        settings: {
          ...next.settings,
          setupComplete: true,
          sacredSeat: action.sacredSeat.trim(),
          defaultFocusMinutes: clampMinutes(action.defaultFocusMinutes),
          appointmentDelayMinutes: clampMinutes(action.appointmentDelayMinutes),
          taskTypes: defaultTaskTypes,
        },
        events: [
          event('setupCompleted', 'CTDP protocol configured', now),
          ...next.events,
        ],
      };
    }

    case 'scheduleAppointment': {
      const next = touch(state, now);
      const dueAt = now + next.settings.appointmentDelayMinutes * 60_000;
      return {
        ...next,
        appointment: {
          id: createId('appointment', now),
          createdAt: now,
          dueAt,
          status: 'scheduled',
        },
        events: [
          event('appointmentScheduled', 'Auxiliary chain appointment scheduled', now, {
            dueAt,
          }),
          ...next.events,
        ],
      };
    }

    case 'missAppointment':
      return updateAppointmentStatus(state, 'missed', now, 'appointmentMissed', 'Appointment missed');

    case 'cancelAppointment':
      return updateAppointmentStatus(state, 'cancelled', now);

    case 'startFocus': {
      const next = touch(state, now);
      const focusSession: FocusSession = {
        id: createId('focus', now),
        title: action.title.trim() || '未命名节点',
        taskTypeId: action.taskTypeId || next.settings.taskTypes[0].id,
        startedAt: now,
        plannedMinutes: next.settings.defaultFocusMinutes,
        status: 'active',
      };

      return {
        ...next,
        appointment: next.appointment
          ? { ...next.appointment, status: 'started' }
          : next.appointment,
        focusSession,
        events: [
          event('focusStarted', focusSession.title, now, {
            taskTypeId: focusSession.taskTypeId,
          }),
          ...next.events,
        ],
      };
    }

    case 'completeFocus': {
      const next = touch(state, now);
      const taskTypeId =
        action.taskTypeId ?? next.focusSession?.taskTypeId ?? next.settings.taskTypes[0].id;
      const title = action.title ?? next.focusSession?.title ?? 'Completed CTDP node';
      const chain = incrementMainChain(next.mainChain, next.settings.rollupRatio);

      return {
        ...next,
        mainChain: chain,
        appointment: null,
        focusSession: null,
        events: [
          event('focusCompleted', title, now, { taskTypeId, streak: chain.currentStreak }),
          ...next.events,
        ],
      };
    }

    case 'decidePrecedent': {
      const next = touch(state, now);
      const precedent: Precedent = {
        id: createId('precedent', now),
        title: action.title.trim() || '未命名判例',
        decision: action.decision,
        notes: action.notes.trim(),
        createdAt: now,
        updatedAt: now,
        usageCount: 0,
      };
      const clearsChain = action.decision === 'violation';

      return {
        ...next,
        mainChain: clearsChain ? clearMainChain(next.mainChain) : next.mainChain,
        focusSession: clearsChain ? null : next.focusSession,
        appointment: clearsChain ? null : next.appointment,
        precedents: [precedent, ...next.precedents],
        events: [
          ...(clearsChain ? [event('chainCleared', precedent.title, now)] : []),
          event('precedentDecided', precedent.title, now, {
            decision: precedent.decision,
          }),
          ...next.events,
        ],
      };
    }

    case 'setTheme':
      return {
        ...touch(state, now),
        settings: { ...state.settings, theme: action.theme },
      };

    default:
      return state;
  }
}

export function getAppointmentStatus(state: MomentumState, now = Date.now()): AppointmentStatus {
  if (!state.appointment) {
    return 'none';
  }

  if (state.appointment.status !== 'scheduled') {
    return state.appointment.status;
  }

  return now >= state.appointment.dueAt ? 'due' : 'scheduled';
}

export function validateImportedState(value: unknown): ImportValidation {
  if (!isRecord(value) || value.version !== MOMENTUM_STATE_VERSION) {
    return { ok: false, error: 'Unsupported Momentum data file.' };
  }

  if (
    !isRecord(value.settings) ||
    !isRecord(value.mainChain) ||
    !Array.isArray(value.precedents) ||
    !Array.isArray(value.events)
  ) {
    return { ok: false, error: 'This file is not a valid Momentum backup.' };
  }

  const state = value as MomentumState;
  if (
    typeof state.settings.sacredSeat !== 'string' ||
    typeof state.settings.defaultFocusMinutes !== 'number' ||
    typeof state.settings.appointmentDelayMinutes !== 'number' ||
    !isRecord(state.mainChain.counts)
  ) {
    return { ok: false, error: 'This file is not a valid Momentum backup.' };
  }

  return { ok: true, state };
}

export function formatRemainingTime(milliseconds: number): string {
  const safeMs = Math.max(0, milliseconds);
  const totalSeconds = Math.ceil(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function incrementMainChain(mainChain: MainChain, ratio: number): MainChain {
  const counts = { ...mainChain.counts, small: mainChain.counts.small + 1 };
  const rollupRatio = Math.max(2, Math.floor(ratio));

  while (counts.small >= rollupRatio) {
    counts.small -= rollupRatio;
    counts.medium += 1;
  }

  while (counts.medium >= rollupRatio) {
    counts.medium -= rollupRatio;
    counts.large += 1;
  }

  const currentStreak = mainChain.currentStreak + 1;

  return {
    ...mainChain,
    counts,
    currentStreak,
    bestStreak: Math.max(mainChain.bestStreak, currentStreak),
  };
}

function clearMainChain(mainChain: MainChain): MainChain {
  return {
    counts: { small: 0, medium: 0, large: 0 },
    currentStreak: 0,
    bestStreak: mainChain.bestStreak,
    brokenCount: mainChain.brokenCount + 1,
  };
}

function updateAppointmentStatus(
  state: MomentumState,
  status: Appointment['status'],
  now: number,
  eventType?: MomentumEvent['type'],
  eventTitle?: string,
): MomentumState {
  const next = touch(state, now);
  return {
    ...next,
    appointment: next.appointment ? { ...next.appointment, status } : null,
    events:
      eventType && eventTitle
        ? [event(eventType, eventTitle, now), ...next.events]
        : next.events,
  };
}

function touch(state: MomentumState, now: number): MomentumState {
  return { ...state, updatedAt: now };
}

function event(
  type: MomentumEvent['type'],
  title: string,
  createdAt: number,
  meta?: MomentumEvent['meta'],
): MomentumEvent {
  return {
    id: createId(type, createdAt),
    type,
    title,
    createdAt,
    meta,
  };
}

function createId(prefix: string, now: number): string {
  return `${prefix}-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function clampMinutes(value: number): number {
  if (!Number.isFinite(value)) {
    return 15;
  }
  return Math.min(240, Math.max(1, Math.round(value)));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
