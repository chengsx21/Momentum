export const MOMENTUM_STATE_VERSION = 4;
export const MIN_FOCUS_MINUTES = 30;
export const MAX_FOCUS_MINUTES = 240;
export const MAX_APPOINTMENT_DELAY_MINUTES = 60;

export type ChainCounts = {
  small: number;
  medium: number;
  large: number;
};

export type Settings = {
  setupComplete: boolean;
  sacredSeat: string;
  defaultFocusMinutes: number;
  appointmentDelayMinutes: number;
  rollupRatio: number;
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
  startedAt: number;
  plannedMinutes: number;
  status: 'active' | 'completed' | 'violated';
  todoId?: string;
};

export type Todo = {
  id: string;
  title: string;
  dueDate: string | null;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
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

export type DailyImage = {
  id: string;
  name: string;
  dataUrl: string;
  createdAt: number;
};

export type DailyLog = {
  date: string;
  focusMinutes: number;
  meals: {
    breakfast: boolean;
    lunch: boolean;
    dinner: boolean;
  };
  workout: boolean;
  immersion: {
    morning: boolean;
    afternoon: boolean;
    evening: boolean;
  };
  gaming: boolean;
  notes: string;
  images: DailyImage[];
  updatedAt: number;
};

export type DailyLogUpdate = Partial<
  Pick<
    DailyLog,
    'focusMinutes' | 'meals' | 'workout' | 'immersion' | 'gaming' | 'notes' | 'images'
  >
>;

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
  dailyLogs: Record<string, DailyLog>;
  todos: Todo[];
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
  | { type: 'startFocus'; title: string; todoId?: string }
  | { type: 'completeFocus'; title?: string; completeTodo?: boolean }
  | {
      type: 'decidePrecedent';
      title: string;
      decision: PrecedentDecision;
      notes: string;
    }
  | { type: 'updateDailyLog'; date: string; updates: DailyLogUpdate }
  | { type: 'addTodo'; title: string; dueDate?: string | null }
  | { type: 'toggleTodo'; id: string }
  | { type: 'updateTodo'; id: string; title: string; dueDate?: string | null }
  | { type: 'deleteTodo'; id: string }
  | { type: 'renameFocusFragment'; eventId: string; focusId?: string; title: string }
  | { type: 'migrateLegacyData' }
  | { type: 'setTheme'; theme: Settings['theme'] };

export type AppointmentStatus = 'none' | 'scheduled' | 'due' | 'started' | 'missed' | 'cancelled';

export type ImportValidation =
  | { ok: true; state: MomentumState }
  | { ok: false; error: string };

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
    dailyLogs: {},
    todos: [],
  };
}

export function createEmptyDailyLog(date: string, now = Date.now()): DailyLog {
  return {
    date,
    focusMinutes: 0,
    meals: {
      breakfast: false,
      lunch: false,
      dinner: false,
    },
    workout: false,
    immersion: {
      morning: false,
      afternoon: false,
      evening: false,
    },
    gaming: false,
    notes: '',
    images: [],
    updatedAt: now,
  };
}

export function getLocalDateKey(timestamp = Date.now()): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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
          defaultFocusMinutes: clampFocusMinutes(action.defaultFocusMinutes),
          appointmentDelayMinutes: clampAppointmentMinutes(action.appointmentDelayMinutes),
        },
        events: [
          event('setupCompleted', '已完成初始设置', now),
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
          event('appointmentScheduled', '已预约下一段专注', now, {
            dueAt,
          }),
          ...next.events,
        ],
      };
    }

    case 'missAppointment':
      return updateAppointmentStatus(state, 'missed', now, 'appointmentMissed', '预约时间已错过');

    case 'cancelAppointment':
      return updateAppointmentStatus(state, 'cancelled', now);

    case 'startFocus': {
      const next = touch(state, now);
      const focusSession: FocusSession = {
        id: createId('focus', now),
        title: action.title.trim() || '未命名片段',
        startedAt: now,
        plannedMinutes: next.settings.defaultFocusMinutes,
        status: 'active',
        ...(action.todoId ? { todoId: action.todoId } : {}),
      };

      return {
        ...next,
        appointment: next.appointment
          ? { ...next.appointment, status: 'started' }
          : next.appointment,
        focusSession,
        events: [
          event('focusStarted', focusSession.title, now, {
            focusId: focusSession.id,
          }),
          ...next.events,
        ],
      };
    }

    case 'completeFocus': {
      const next = touch(state, now);
      const title = action.title ?? next.focusSession?.title ?? '未命名片段';
      const focusId = next.focusSession?.id;
      const chain = incrementMainChain(next.mainChain, next.settings.rollupRatio);
      const actualMinutes = next.focusSession
        ? Math.max(1, Math.round((now - next.focusSession.startedAt) / 60_000))
        : 0;
      const dateKey = getLocalDateKey(now);
      const currentDailyLog =
        next.dailyLogs?.[dateKey] ?? createEmptyDailyLog(dateKey, now);
      const dailyLogs = actualMinutes
        ? {
            ...(next.dailyLogs ?? {}),
            [dateKey]: {
              ...currentDailyLog,
              focusMinutes: currentDailyLog.focusMinutes + actualMinutes,
              updatedAt: now,
            },
          }
        : (next.dailyLogs ?? {});
      const linkedTodoId = next.focusSession?.todoId;
      const todos =
        action.completeTodo && linkedTodoId
          ? next.todos.map((todo) =>
              todo.id === linkedTodoId
                ? { ...todo, completedAt: now, updatedAt: now }
                : todo,
            )
          : next.todos;

      return {
        ...next,
        mainChain: chain,
        appointment: null,
        focusSession: null,
        dailyLogs,
        todos,
        events: [
          event('focusCompleted', title, now, {
            streak: chain.currentStreak,
            actualMinutes,
            ...(focusId ? { focusId } : {}),
          }),
          ...next.events,
        ],
      };
    }

    case 'addTodo': {
      const title = action.title.trim();
      if (!title) return state;
      const next = touch(state, now);
      const todo: Todo = {
        id: createId('todo', now),
        title: title.slice(0, 160),
        dueDate: normalizeTodoDate(action.dueDate),
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      return { ...next, todos: [todo, ...next.todos] };
    }

    case 'toggleTodo': {
      const target = state.todos.find((todo) => todo.id === action.id);
      if (!target) return state;
      const next = touch(state, now);
      return {
        ...next,
        todos: next.todos.map((todo) =>
          todo.id === action.id
            ? { ...todo, completedAt: todo.completedAt ? null : now, updatedAt: now }
            : todo,
        ),
      };
    }

    case 'updateTodo': {
      const title = action.title.trim();
      if (!title || !state.todos.some((todo) => todo.id === action.id)) return state;
      const next = touch(state, now);
      return {
        ...next,
        todos: next.todos.map((todo) =>
          todo.id === action.id
            ? {
                ...todo,
                title: title.slice(0, 160),
                dueDate: normalizeTodoDate(action.dueDate),
                updatedAt: now,
              }
            : todo,
        ),
      };
    }

    case 'deleteTodo': {
      if (!state.todos.some((todo) => todo.id === action.id)) return state;
      const next = touch(state, now);
      return { ...next, todos: next.todos.filter((todo) => todo.id !== action.id) };
    }

    case 'decidePrecedent': {
      const next = touch(state, now);
      const precedent: Precedent = {
        id: createId('precedent', now),
        title: action.title.trim() || '未命名规则',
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

    case 'updateDailyLog': {
      const next = touch(state, now);
      const current =
        next.dailyLogs?.[action.date] ?? createEmptyDailyLog(action.date, now);
      const updated: DailyLog = {
        ...current,
        ...action.updates,
        date: action.date,
        focusMinutes: clampDailyMinutes(
          action.updates.focusMinutes ?? current.focusMinutes,
        ),
        updatedAt: now,
      };

      return {
        ...next,
        dailyLogs: {
          ...(next.dailyLogs ?? {}),
          [action.date]: updated,
        },
      };
    }

    case 'renameFocusFragment': {
      const title = action.title.trim();
      if (!title) {
        return state;
      }

      const next = touch(state, now);
      return {
        ...next,
        focusSession:
          action.focusId && next.focusSession?.id === action.focusId
            ? { ...next.focusSession, title }
            : next.focusSession,
        events: next.events.map((entry) => {
          const isFocusEvent =
            entry.type === 'focusStarted' || entry.type === 'focusCompleted';
          const isSameFragment = action.focusId
            ? entry.meta?.focusId === action.focusId
            : entry.id === action.eventId;
          return isFocusEvent && isSameFragment ? { ...entry, title } : entry;
        }),
      };
    }

    case 'migrateLegacyData':
      if (Number(state.version) >= MOMENTUM_STATE_VERSION) {
        return state;
      }
      return {
        ...touch(state, now),
        version: MOMENTUM_STATE_VERSION,
        settings: normalizeSettings(state.settings),
        focusSession: normalizeFocusSession(state.focusSession),
        events: Number(state.version) === 1 ? [] : normalizeEvents(state.events),
        todos: normalizeTodos((state as MomentumState & { todos?: unknown }).todos),
      };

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
  if (
    !isRecord(value) ||
    (value.version !== 1 &&
      value.version !== 2 &&
      value.version !== 3 &&
      value.version !== MOMENTUM_STATE_VERSION)
  ) {
    return { ok: false, error: '不支持的 Momentum 数据文件。' };
  }

  if (
    !isRecord(value.settings) ||
    !isRecord(value.mainChain) ||
    !isRecord(value.mainChain.counts) ||
    !Array.isArray(value.precedents) ||
    !Array.isArray(value.events)
  ) {
    return { ok: false, error: '这不是有效的 Momentum 备份文件。' };
  }

  const state: MomentumState = {
    version: MOMENTUM_STATE_VERSION,
    createdAt: normalizeTimestamp(value.createdAt),
    updatedAt: normalizeTimestamp(value.updatedAt),
    settings: normalizeSettings(value.settings),
    mainChain: normalizeMainChain(value.mainChain),
    appointment: normalizeAppointment(value.appointment),
    focusSession: normalizeFocusSession(value.focusSession),
    precedents: normalizePrecedents(value.precedents),
    events: value.version === 1 ? [] : normalizeEvents(value.events),
    dailyLogs: normalizeDailyLogs(value.dailyLogs),
    todos: normalizeTodos(value.todos),
  };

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

function clampFocusMinutes(value: number): number {
  if (!Number.isFinite(value)) {
    return 50;
  }
  return Math.min(MAX_FOCUS_MINUTES, Math.max(MIN_FOCUS_MINUTES, Math.round(value)));
}

function clampAppointmentMinutes(value: number): number {
  if (!Number.isFinite(value)) {
    return 15;
  }
  return Math.min(MAX_APPOINTMENT_DELAY_MINUTES, Math.max(1, Math.round(value)));
}

function clampDailyMinutes(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1440, Math.max(0, Math.round(value)));
}

function normalizeTimestamp(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

function normalizeNonNegativeInteger(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.round(value))
    : 0;
}

function normalizeMainChain(value: unknown): MainChain {
  const raw = isRecord(value) ? value : {};
  const counts = isRecord(raw.counts) ? raw.counts : {};
  return {
    counts: {
      small: normalizeNonNegativeInteger(counts.small),
      medium: normalizeNonNegativeInteger(counts.medium),
      large: normalizeNonNegativeInteger(counts.large),
    },
    currentStreak: normalizeNonNegativeInteger(raw.currentStreak),
    bestStreak: normalizeNonNegativeInteger(raw.bestStreak),
    brokenCount: normalizeNonNegativeInteger(raw.brokenCount),
  };
}

const appointmentStatuses: Appointment['status'][] = [
  'scheduled',
  'started',
  'missed',
  'cancelled',
];

function normalizeAppointment(value: unknown): Appointment | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !appointmentStatuses.includes(value.status as Appointment['status'])
  ) {
    return null;
  }

  return {
    id: value.id,
    createdAt: normalizeTimestamp(value.createdAt),
    dueAt: normalizeTimestamp(value.dueAt),
    status: value.status as Appointment['status'],
  };
}

function normalizePrecedents(value: unknown[]): Precedent[] {
  return value.flatMap((raw): Precedent[] => {
    if (
      !isRecord(raw) ||
      typeof raw.id !== 'string' ||
      typeof raw.title !== 'string' ||
      (raw.decision !== 'allowed' && raw.decision !== 'violation')
    ) {
      return [];
    }

    return [
      {
        id: raw.id,
        title: raw.title,
        decision: raw.decision,
        notes: typeof raw.notes === 'string' ? raw.notes : '',
        createdAt: normalizeTimestamp(raw.createdAt),
        updatedAt: normalizeTimestamp(raw.updatedAt),
        usageCount: normalizeNonNegativeInteger(raw.usageCount),
      },
    ];
  });
}

function normalizeDailyLogs(value: unknown): Record<string, DailyLog> {
  if (!isRecord(value)) {
    return {};
  }

  return Object.entries(value).reduce<Record<string, DailyLog>>((logs, [date, raw]) => {
    if (!isValidDateKey(date) || !isRecord(raw)) {
      return logs;
    }

    const meals = isRecord(raw.meals) ? raw.meals : {};
    const immersion = isRecord(raw.immersion) ? raw.immersion : {};
    const images = Array.isArray(raw.images)
      ? raw.images.slice(0, 4).flatMap((image, index): DailyImage[] => {
          if (
            !isRecord(image) ||
            typeof image.dataUrl !== 'string' ||
            !isSafeDailyImageDataUrl(image.dataUrl)
          ) {
            return [];
          }

          return [
            {
              id: typeof image.id === 'string' ? image.id : `${date}-image-${index}`,
              name: typeof image.name === 'string' ? image.name : '日记图片',
              dataUrl: image.dataUrl,
              createdAt: normalizeTimestamp(image.createdAt),
            },
          ];
        })
      : [];

    logs[date] = {
      date,
      focusMinutes: clampDailyMinutes(
        typeof raw.focusMinutes === 'number' ? raw.focusMinutes : 0,
      ),
      meals: {
        breakfast: meals.breakfast === true,
        lunch: meals.lunch === true,
        dinner: meals.dinner === true,
      },
      workout: raw.workout === true,
      immersion: {
        morning: immersion.morning === true,
        afternoon: immersion.afternoon === true,
        evening: immersion.evening === true,
      },
      gaming: raw.gaming === true,
      notes: typeof raw.notes === 'string' ? raw.notes : '',
      images,
      updatedAt: normalizeTimestamp(raw.updatedAt),
    };

    return logs;
  }, {});
}

function normalizeSettings(value: unknown): Settings {
  const raw = isRecord(value) ? value : {};
  const defaultFocusMinutes =
    typeof raw.defaultFocusMinutes === 'number' ? raw.defaultFocusMinutes : 50;
  const appointmentDelayMinutes =
    typeof raw.appointmentDelayMinutes === 'number' ? raw.appointmentDelayMinutes : 15;
  return {
    setupComplete: raw.setupComplete === true,
    sacredSeat: typeof raw.sacredSeat === 'string' ? raw.sacredSeat : '',
    defaultFocusMinutes: clampFocusMinutes(defaultFocusMinutes),
    appointmentDelayMinutes: clampAppointmentMinutes(appointmentDelayMinutes),
    rollupRatio: Math.max(
      2,
      Math.round(typeof raw.rollupRatio === 'number' && Number.isFinite(raw.rollupRatio) ? raw.rollupRatio : 3),
    ),
    theme: raw.theme === 'dark' ? 'dark' : 'light',
  };
}

function normalizeFocusSession(value: unknown): FocusSession | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.title !== 'string' ||
    typeof value.startedAt !== 'number' ||
    typeof value.plannedMinutes !== 'number' ||
    value.status !== 'active'
  ) {
    return null;
  }

  return {
    id: value.id,
    title: value.title,
    startedAt: normalizeTimestamp(value.startedAt),
    plannedMinutes: clampFocusMinutes(value.plannedMinutes),
    status: value.status,
    ...(typeof value.todoId === 'string' ? { todoId: value.todoId } : {}),
  };
}

function normalizeTodos(value: unknown): Todo[] {
  if (!Array.isArray(value)) return [];

  return value.slice(0, 2000).flatMap((raw): Todo[] => {
    if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.title !== 'string') {
      return [];
    }
    const title = raw.title.trim().slice(0, 160);
    if (!title) return [];

    return [
      {
        id: raw.id,
        title,
        dueDate: normalizeTodoDate(raw.dueDate),
        completedAt:
          typeof raw.completedAt === 'number' ? normalizeTimestamp(raw.completedAt) : null,
        createdAt: normalizeTimestamp(raw.createdAt),
        updatedAt: normalizeTimestamp(raw.updatedAt),
      },
    ];
  });
}

function normalizeTodoDate(value: unknown): string | null {
  return typeof value === 'string' && isValidDateKey(value) ? value : null;
}

function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function isSafeDailyImageDataUrl(value: string): boolean {
  return /^data:image\/(?:avif|gif|jpeg|png|webp);base64,/i.test(value);
}

const momentumEventTypes: MomentumEvent['type'][] = [
  'setupCompleted',
  'appointmentScheduled',
  'appointmentMissed',
  'focusStarted',
  'focusCompleted',
  'precedentDecided',
  'chainCleared',
];
const momentumEventMetaKeys = new Set([
  'dueAt',
  'focusId',
  'streak',
  'actualMinutes',
  'decision',
]);

function normalizeEvents(value: unknown[]): MomentumEvent[] {
  return value.flatMap((raw): MomentumEvent[] => {
    if (
      !isRecord(raw) ||
      typeof raw.id !== 'string' ||
      typeof raw.title !== 'string' ||
      typeof raw.createdAt !== 'number' ||
      !momentumEventTypes.includes(raw.type as MomentumEvent['type'])
    ) {
      return [];
    }

    const meta = isRecord(raw.meta)
      ? Object.entries(raw.meta).reduce<Record<string, string | number | boolean>>(
          (result, [key, item]) => {
            if (
              momentumEventMetaKeys.has(key) &&
              (typeof item === 'string' ||
                typeof item === 'number' ||
                typeof item === 'boolean')
            ) {
              result[key] = item;
            }
            return result;
          },
          {},
        )
      : undefined;

    return [
      {
        id: raw.id,
        type: raw.type as MomentumEvent['type'],
        title: raw.title,
        createdAt: raw.createdAt,
        ...(meta && Object.keys(meta).length ? { meta } : {}),
      },
    ];
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
