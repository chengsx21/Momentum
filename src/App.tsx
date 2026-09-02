import {
  Warning,
  CalendarBlank,
  CalendarCheck,
  CheckCircle,
  Circle,
  ClockCounterClockwise,
  Command as CommandIcon,
  Database,
  DownloadSimple,
  Fire,
  Flag,
  House,
  ListChecks,
  Stack,
  Moon,
  MusicNotes,
  PencilSimple,
  Play,
  Pulse,
  Scales,
  SlidersHorizontal,
  ShieldCheck,
  Sun,
  UploadSimple,
  X,
} from '@phosphor-icons/react';
import {
  type ChangeEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { CheckInCalendar } from './checkInCalendar';
import { CommandPalette, type CommandItem } from './commandPalette';
import {
  ctdpReducer,
  formatRemainingTime,
  getAppointmentStatus,
  MAX_FOCUS_MINUTES,
  MIN_FOCUS_MINUTES,
  MOMENTUM_STATE_VERSION,
  type MomentumEvent,
  type MomentumState,
  type PrecedentDecision,
  type Todo,
} from './domain/ctdp';
import { MusicPlayer } from './musicPlayer';
import { APP_RELEASE } from './release';
import { TodoPage } from './todoPage';
import {
  downloadState,
  getStateFingerprint,
  loadStoredState,
  readImportFile,
  saveStoredState,
} from './storage';

type SetupForm = {
  sacredSeat: string;
  defaultFocusMinutes: number;
  appointmentDelayMinutes: number;
};

type FocusForm = {
  title: string;
};

type PrecedentForm = {
  title: string;
  decision: PrecedentDecision;
  notes: string;
};

type PhaseKey = 'setup' | 'idle' | 'scheduled' | 'due' | 'focus' | 'review';
type AppTab = 'focus' | 'todos' | 'calendar' | 'rules' | 'music' | 'records' | 'backup';
type PrimaryTab = Exclude<AppTab, 'backup'>;

const appTabs: Array<{ key: PrimaryTab; label: string; icon: typeof House }> = [
  { key: 'focus', label: '专注', icon: House },
  { key: 'todos', label: '待办', icon: ListChecks },
  { key: 'calendar', label: '打卡日历', icon: CalendarCheck },
  { key: 'rules', label: '规则', icon: Scales },
  { key: 'music', label: '音乐', icon: MusicNotes },
  { key: 'records', label: '记录', icon: ClockCounterClockwise },
];

const tabDetails: Record<AppTab, string> = {
  focus: '计时、预约与连续进度',
  todos: '安排下一步并直接开始专注',
  calendar: '每日打卡、照片与日结',
  rules: '查看并记录行为边界',
  music: '载入固定的专注声音',
  records: '检查事件并修改片段名',
  backup: '导出或恢复本地数据',
};

const pageLabels: Record<AppTab, string> = {
  focus: '专注',
  todos: '待办',
  calendar: '打卡日历',
  rules: '规则',
  music: '音乐',
  records: '记录',
  backup: '备份',
};

const phases: Array<{ key: PhaseKey; label: string }> = [
  { key: 'setup', label: '设定' },
  { key: 'idle', label: '候场' },
  { key: 'scheduled', label: '预约' },
  { key: 'due', label: '到点' },
  { key: 'focus', label: '执行' },
  { key: 'review', label: '复盘' },
];

function reducer(state: MomentumState, action: Parameters<typeof ctdpReducer>[1]) {
  return ctdpReducer(state, action);
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, loadStoredState);
  const [now, setNow] = useState(() => Date.now());
  const [activeTab, setActiveTab] = useState<AppTab>('focus');
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [completeLinkedTodo, setCompleteLinkedTodo] = useState(true);
  const [setupForm, setSetupForm] = useState<SetupForm>(() => ({
    sacredSeat: state.settings.sacredSeat || '书桌清空，台灯开启，手机放到看不见的位置',
    defaultFocusMinutes: state.settings.defaultFocusMinutes,
    appointmentDelayMinutes: state.settings.appointmentDelayMinutes,
  }));
  const [focusForm, setFocusForm] = useState<FocusForm>(() => ({
    title: '',
  }));
  const [precedentForm, setPrecedentForm] = useState<PrecedentForm>({
    title: '',
    decision: 'allowed',
    notes: '',
  });
  const [importError, setImportError] = useState('');
  const [storageError, setStorageError] = useState('');
  const [stateFingerprint, setStateFingerprint] = useState(() => getStateFingerprint(state));
  const [eventEdit, setEventEdit] = useState<{ id: string; title: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const atmosphereFrameRef = useRef<number | null>(null);
  const atmosphereTargetRef = useRef<{
    element: HTMLElement;
    clientX: number;
    clientY: number;
  } | null>(null);
  const stageFrameRef = useRef<number | null>(null);
  const stageTargetRef = useRef<{
    element: HTMLElement;
    clientX: number;
    clientY: number;
  } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(
    () => () => {
      if (atmosphereFrameRef.current !== null) {
        window.cancelAnimationFrame(atmosphereFrameRef.current);
      }
      if (stageFrameRef.current !== null) {
        window.cancelAnimationFrame(stageFrameRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (Number(state.version) < MOMENTUM_STATE_VERSION) {
      dispatch({ type: 'migrateLegacyData' });
    }
  }, [state.version]);

  useEffect(() => {
    try {
      setStateFingerprint(saveStoredState(state));
      setStorageError('');
    } catch {
      setStorageError('本机存储空间不足，最近的图片或日结可能尚未写入。请先导出备份并删减图片。');
    }
    document.documentElement.dataset.theme = state.settings.theme;
  }, [state]);

  const appointmentStatus = getAppointmentStatus(state, now);
  const appointmentRemaining =
    state.appointment && appointmentStatus === 'scheduled'
      ? formatRemainingTime(state.appointment.dueAt - now)
      : '00:00';
  const focusRemaining = state.focusSession
    ? formatRemainingTime(
        state.focusSession.startedAt + state.focusSession.plannedMinutes * 60_000 - now,
      )
    : formatRemainingTime(state.settings.defaultFocusMinutes * 60_000);

  useEffect(() => {
    const tabLabel = pageLabels[activeTab];
    document.title = state.focusSession
      ? `${focusRemaining} · ${state.focusSession.title} — Momentum`
      : `${tabLabel} — Momentum`;
  }, [activeTab, focusRemaining, state.focusSession]);
  const completionTotal =
    state.mainChain.counts.small +
    state.mainChain.counts.medium * state.settings.rollupRatio +
    state.mainChain.counts.large * state.settings.rollupRatio * state.settings.rollupRatio;
  const allowedCount = state.precedents.filter((rule) => rule.decision === 'allowed').length;
  const violationCount = state.precedents.length - allowedCount;
  const latestEvents = state.events.slice(0, 50);
  const linkedFocusTodo = state.focusSession?.todoId
    ? state.todos.find((todo) => todo.id === state.focusSession?.todoId)
    : undefined;

  const phase = useMemo<PhaseKey>(() => {
    if (!state.settings.setupComplete) return 'setup';
    if (state.focusSession) return 'focus';
    if (appointmentStatus === 'due') return 'due';
    if (appointmentStatus === 'scheduled') return 'scheduled';
    if (state.events.length > 0) return 'review';
    return 'idle';
  }, [appointmentStatus, state.events.length, state.focusSession, state.settings.setupComplete]);

  const stage = getStageCopy(phase, state, appointmentRemaining, focusRemaining);

  const selectTab = useCallback((tab: AppTab) => {
    setActiveTab((current) => (current === tab ? current : tab));
  }, []);

  useEffect(() => {
    function handleGlobalShortcut(event: KeyboardEvent) {
      const target = event.target;
      const isTyping =
        target instanceof Element &&
        Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandPaletteOpen((current) => !current);
        return;
      }

      if (!isTyping && event.altKey && /^[1-6]$/.test(event.key)) {
        event.preventDefault();
        const tab = appTabs[Number(event.key) - 1];
        if (tab) selectTab(tab.key);
      }
    }

    window.addEventListener('keydown', handleGlobalShortcut);
    return () => window.removeEventListener('keydown', handleGlobalShortcut);
  }, [selectTab]);

  function moveAtmosphere(event: React.PointerEvent<HTMLElement>) {
    atmosphereTargetRef.current = {
      element: event.currentTarget,
      clientX: event.clientX,
      clientY: event.clientY,
    };
    if (atmosphereFrameRef.current !== null) return;

    atmosphereFrameRef.current = window.requestAnimationFrame(() => {
      const target = atmosphereTargetRef.current;
      if (target) {
        const bounds = target.element.getBoundingClientRect();
        target.element.style.setProperty('--pointer-x', `${target.clientX - bounds.left}px`);
        target.element.style.setProperty('--pointer-y', `${target.clientY - bounds.top}px`);
      }
      atmosphereFrameRef.current = null;
    });
  }

  function moveStageField(event: React.PointerEvent<HTMLElement>) {
    stageTargetRef.current = {
      element: event.currentTarget,
      clientX: event.clientX,
      clientY: event.clientY,
    };
    if (stageFrameRef.current !== null) return;

    stageFrameRef.current = window.requestAnimationFrame(() => {
      const target = stageTargetRef.current;
      if (target) {
        const bounds = target.element.getBoundingClientRect();
        const x = ((target.clientX - bounds.left) / Math.max(1, bounds.width)) * 100;
        const y = ((target.clientY - bounds.top) / Math.max(1, bounds.height)) * 100;
        target.element.style.setProperty('--stage-x', `${x}%`);
        target.element.style.setProperty('--stage-y', `${y}%`);
      }
      stageFrameRef.current = null;
    });
  }

  function handleSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    dispatch({
      type: 'completeSetup',
      sacredSeat: setupForm.sacredSeat,
      defaultFocusMinutes: setupForm.defaultFocusMinutes,
      appointmentDelayMinutes: setupForm.appointmentDelayMinutes,
    });
  }

  function startFocus(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!focusForm.title.trim()) return;
    dispatch({
      type: 'startFocus',
      title: focusForm.title,
    });
    setCompleteLinkedTodo(true);
  }

  function completeFocus() {
    dispatch({
      type: 'completeFocus',
      title: state.focusSession?.title ?? focusForm.title,
      completeTodo: Boolean(state.focusSession?.todoId) && completeLinkedTodo,
    });
    setFocusForm({ title: '' });
    setCompleteLinkedTodo(true);
  }

  function startTodoFocus(todo: Todo) {
    if (!state.settings.setupComplete || state.focusSession) return;
    dispatch({ type: 'startFocus', title: todo.title, todoId: todo.id });
    setFocusForm({ title: todo.title });
    setCompleteLinkedTodo(true);
    selectTab('focus');
  }

  function renameFocusFragment(event: FormEvent<HTMLFormElement>, entry: MomentumEvent) {
    event.preventDefault();
    const title = eventEdit?.title.trim();
    if (!title) return;

    dispatch({
      type: 'renameFocusFragment',
      eventId: entry.id,
      focusId: typeof entry.meta?.focusId === 'string' ? entry.meta.focusId : undefined,
      title,
    });
    setEventEdit(null);
  }

  function submitPrecedent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    dispatch({
      type: 'decidePrecedent',
      title: precedentForm.title,
      decision: precedentForm.decision,
      notes: precedentForm.notes,
    });
    setPrecedentForm({ title: '', decision: 'allowed', notes: '' });
  }

  function prepareViolation() {
    setPrecedentForm({
      title: state.focusSession?.title
        ? `${state.focusSession.title} 中断`
        : '偏离了原来的安排',
      decision: 'violation',
      notes: '按规则处理，清空当前进度。',
    });
    selectTab('rules');
  }

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const nextIndex =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? appTabs.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + appTabs.length) %
            appTabs.length;
    const nextTab = appTabs[nextIndex];
    selectTab(nextTab.key);
    document.getElementById(`tab-${nextTab.key}`)?.focus();
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const imported = await readImportFile(file);
      saveStoredState(imported);
      window.location.reload();
    } catch (error) {
      setImportError(error instanceof Error ? error.message : '导入文件无法读取。');
    } finally {
      event.target.value = '';
    }
  }

  const commandItems: CommandItem[] = [
    ...appTabs.map((tab, index) => ({
      id: `command-tab-${tab.key}`,
      label: `前往${tab.label}`,
      detail: tabDetails[tab.key],
      section: '页面',
      shortcut: `⌥${index + 1}`,
      keywords: `${tab.key} navigation`,
      icon: tab.icon,
      action: () => selectTab(tab.key),
    })),
    {
      id: 'command-page-backup',
      label: '前往备份',
      detail: tabDetails.backup,
      section: '系统',
      keywords: 'backup import export json local',
      icon: Database,
      action: () => selectTab('backup'),
    },
    ...(state.focusSession
      ? [
          {
            id: 'command-complete-focus',
            label: '完成当前片段',
            detail: state.focusSession.title,
            section: '专注',
            keywords: 'finish complete session',
            icon: CheckCircle,
            action: completeFocus,
          },
        ]
      : [
          {
            id: 'command-schedule-focus',
            label: '预约下一段专注',
            detail: `${state.settings.appointmentDelayMinutes} 分钟后提醒开始`,
            section: '专注',
            keywords: 'schedule appointment timer',
            icon: CalendarBlank,
            action: () => {
              selectTab('focus');
              dispatch({ type: 'scheduleAppointment' });
            },
          },
        ]),
    {
      id: 'command-toggle-theme',
      label: state.settings.theme === 'light' ? '切换到深色主题' : '切换到浅色主题',
      detail: '改变整个工作台的显示模式',
      section: '系统',
      keywords: 'theme dark light appearance',
      icon: state.settings.theme === 'light' ? Moon : Sun,
      action: () =>
        dispatch({
          type: 'setTheme',
          theme: state.settings.theme === 'light' ? 'dark' : 'light',
        }),
    },
    {
      id: 'command-export',
      label: '导出完整备份',
      detail: '把事件、日历、图片与日结保存为 JSON',
      section: '系统',
      keywords: 'backup export json local',
      icon: DownloadSimple,
      action: () => downloadState(state),
    },
  ];

  return (
    <main className="app-shell" data-active-tab={activeTab} onPointerMove={moveAtmosphere}>
      <header className="command-bar">
        <div className="brand-lockup" aria-label="Momentum">
          <div className="brand-mark">M</div>
          <div>
            <p className="eyebrow">Momentum</p>
            <strong>今天先做这一段</strong>
          </div>
        </div>

        <nav className="primary-tabs" role="tablist" aria-label="主要页面">
          {appTabs.map((tab, index) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            return (
              <button
                id={`tab-${tab.key}`}
                className={selected ? 'is-active' : ''}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`panel-${tab.key}`}
                data-index={String(index + 1).padStart(2, '0')}
                tabIndex={selected ? 0 : -1}
                key={tab.key}
                onClick={() => selectTab(tab.key)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                <Icon size={17} weight={selected ? 'bold' : 'regular'} />
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="command-actions">
          <button
            className="command-trigger"
            type="button"
            aria-label="快捷操作"
            aria-haspopup="dialog"
            aria-expanded={commandPaletteOpen}
            aria-controls="momentum-command-palette"
            onClick={() => setCommandPaletteOpen(true)}
          >
            <CommandIcon size={15} weight="bold" />
            <span>快捷操作</span>
            <kbd>⌘ K</kbd>
          </button>
          <time className="command-date" dateTime={formatDateKey(now)}>
            {formatHeaderDate(now)}
          </time>
          <button
            className="theme-toggle"
            type="button"
            aria-label="切换主题"
            onClick={() =>
              dispatch({
                type: 'setTheme',
                theme: state.settings.theme === 'light' ? 'dark' : 'light',
              })
            }
          >
            {state.settings.theme === 'light' ? (
              <Moon size={18} weight="regular" />
            ) : (
              <Sun size={18} weight="regular" />
            )}
          </button>
        </div>
      </header>

      <input
        ref={fileInputRef}
        className="sr-only"
        type="file"
        accept="application/json"
        aria-label="选择 Momentum 备份文件"
        onChange={handleImport}
      />
      {importError ? <p className="form-error top-error">{importError}</p> : null}
      {storageError ? <p className="form-error top-error">{storageError}</p> : null}

      <section
        id="panel-focus"
        className="tab-panel focus-page"
        role="tabpanel"
        aria-labelledby="tab-focus"
        hidden={activeTab !== 'focus'}
      >
        <section className={`stage stage--${phase}`} onPointerMove={moveStageField}>
          <div className="stage-grid" aria-hidden="true">
            <span />
          </div>
          <div className="stage-orbit" aria-hidden="true">
            <span />
            <span />
            <span />
            <i />
          </div>

          <div className="phase-rail" aria-label="当前阶段">
            {phases.map((item, index) => (
              <span
                className={`phase-dot${item.key === phase ? ' phase-dot--active' : ''}${
                  phaseReached(item.key, phase) ? ' phase-dot--reached' : ''
                }`}
                key={item.key}
              >
                <small>{String(index + 1).padStart(2, '0')}</small>
                <b>{item.label}</b>
              </span>
            ))}
          </div>

          <div className="stage-main">
            <div className="stage-copy">
              <p className="eyebrow">{stage.kicker}</p>
              <h1>{stage.title}</h1>
              <p>{stage.description}</p>
              <div className="stage-telemetry" aria-label="当前专注遥测">
                <span><i aria-hidden="true" /> LIVE {formatClock(now)}</span>
                <span>MODE {phase.toUpperCase()}</span>
                <span>CHAIN {String(state.mainChain.currentStreak).padStart(2, '0')}</span>
                <span>TARGET {state.settings.defaultFocusMinutes}M</span>
              </div>
            </div>

            <div className="timer-vessel">
              <span className="timer-kicker">{stage.timerLabel}</span>
              <strong>{stage.time}</strong>
              <span className="timer-caption">{stage.caption}</span>
              <span className="timer-signal" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </div>
          </div>

          {state.settings.setupComplete ? (
            <div className="ritual-strip">
              <ShieldCheck size={18} weight="regular" />
              <span>{state.settings.sacredSeat}</span>
            </div>
          ) : null}

          {!state.settings.setupComplete ? (
            <SetupPanel
              setupForm={setupForm}
              setSetupForm={setSetupForm}
              onSubmit={handleSetup}
            />
          ) : (
            <section className="action-deck" aria-label="当前操作">
              <form className="focus-compose" onSubmit={startFocus}>
                <label>
                  这一段
                  <input
                    value={focusForm.title}
                    onChange={(event) =>
                      setFocusForm((current) => ({ ...current, title: event.target.value }))
                    }
                    placeholder="给它起个短名字"
                    disabled={Boolean(state.focusSession)}
                    maxLength={120}
                    required
                  />
                </label>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={Boolean(state.focusSession)}
                >
                  <Play size={18} weight="fill" />
                  {appointmentStatus === 'due' ? '开始吧' : '现在开始'}
                </button>
              </form>

              {linkedFocusTodo ? (
                <label className="linked-todo-option">
                  <input
                    type="checkbox"
                    checked={completeLinkedTodo}
                    onChange={(event) => setCompleteLinkedTodo(event.target.checked)}
                  />
                  <span>
                    完成专注时同时勾选待办
                    <small>{linkedFocusTodo.title}</small>
                  </span>
                </label>
              ) : null}

              <div className="stage-actions">
                <button
                  className="soft-button"
                  type="button"
                  disabled={Boolean(state.focusSession)}
                  onClick={() => dispatch({ type: 'scheduleAppointment' })}
                >
                  <CalendarBlank size={18} weight="regular" />
                  {state.settings.appointmentDelayMinutes} 分钟后开始
                </button>
                <button
                  className="primary-button"
                  type="button"
                  disabled={!state.focusSession}
                  onClick={completeFocus}
                >
                  <CheckCircle size={18} weight="fill" />
                  完成这一段
                </button>
                <button
                  className="danger-link"
                  type="button"
                  disabled={!state.focusSession && state.mainChain.currentStreak === 0}
                  onClick={prepareViolation}
                >
                  <Warning size={17} weight="regular" />
                  处理偏离
                </button>
              </div>
            </section>
          )}
        </section>

        <section className="signal-row" aria-label="专注概览">
          <Metric label="当前连续" value={state.mainChain.currentStreak} icon={Fire} />
          <Metric label="历史最佳" value={state.mainChain.bestStreak} icon={Flag} />
          <Metric label="累计进度" value={completionTotal} icon={Stack} />
          <Metric label="规则" value={state.precedents.length} icon={Scales} />
        </section>

        <details className="drawer progress-drawer" open>
          <summary>
            <span>
              <Stack size={18} weight="regular" />
              进度
            </span>
            <small>#{state.mainChain.counts.small} / ##{state.mainChain.counts.medium} / ###{state.mainChain.counts.large}</small>
          </summary>
          <div className="drawer-content">
            <div
              className="chain-path"
              role="progressbar"
              aria-label="连续进度"
              aria-valuemin={0}
              aria-valuemax={21}
              aria-valuenow={Math.min(21, state.mainChain.currentStreak)}
            >
              {Array.from({ length: 21 }).map((_, index) => {
                const filled = index < Math.min(21, state.mainChain.currentStreak);
                const active = index === Math.min(20, state.mainChain.currentStreak);
                return (
                  <span
                    className={`path-node${filled ? ' path-node--filled' : ''}${
                      active ? ' path-node--active' : ''
                    }`}
                    key={index}
                  />
                );
              })}
            </div>
            <div className="tier-stack">
              <Tier label="#" value={state.mainChain.counts.small} max={state.settings.rollupRatio} />
              <Tier label="##" value={state.mainChain.counts.medium} max={state.settings.rollupRatio} />
              <Tier label="###" value={state.mainChain.counts.large} max={9} />
            </div>
          </div>
        </details>
      </section>

      <section
        id="panel-todos"
        className="tab-panel"
        role="tabpanel"
        aria-labelledby="tab-todos"
        hidden={activeTab !== 'todos'}
      >
        <TodoPage
          todos={state.todos}
          todayKey={formatDateKey(now)}
          canStartFocus={state.settings.setupComplete && !state.focusSession}
          onAdd={(title, dueDate) => dispatch({ type: 'addTodo', title, dueDate })}
          onToggle={(id) => dispatch({ type: 'toggleTodo', id })}
          onUpdate={(id, title, dueDate) =>
            dispatch({ type: 'updateTodo', id, title, dueDate })
          }
          onDelete={(id) => dispatch({ type: 'deleteTodo', id })}
          onStartFocus={startTodoFocus}
        />
      </section>

      <section
        id="panel-calendar"
        className="tab-panel"
        role="tabpanel"
        aria-labelledby="tab-calendar"
        hidden={activeTab !== 'calendar'}
      >
        <CheckInCalendar
          dailyLogs={state.dailyLogs}
          todos={state.todos}
          onUpdate={(date, updates) => dispatch({ type: 'updateDailyLog', date, updates })}
          onToggleTodo={(id) => dispatch({ type: 'toggleTodo', id })}
          onOpenTodos={() => selectTab('todos')}
        />
      </section>

      <section
        id="panel-rules"
        className="tab-panel section-page"
        role="tabpanel"
        aria-labelledby="tab-rules"
        hidden={activeTab !== 'rules'}
      >
        <div className="page-heading">
          <div>
            <p className="eyebrow">Precedents</p>
            <h1>规则写在犹豫之前</h1>
            <p>把模糊边界变成下次可以直接照做的决定。</p>
          </div>
          <p className="page-count"><strong>{allowedCount}</strong> 允许 · <strong>{violationCount}</strong> 清空</p>
        </div>

        <div className="rules-workspace" id="precedent">
          <form className="precedent-form section-surface" onSubmit={submitPrecedent}>
            <label>
              行为标签
              <input
                value={precedentForm.title}
                onChange={(event) =>
                  setPrecedentForm((current) => ({ ...current, title: event.target.value }))
                }
                placeholder="例如：查词典超过两分钟"
                required
              />
            </label>
            <div className="segmented-control">
              <button
                type="button"
                className={precedentForm.decision === 'allowed' ? 'is-selected' : ''}
                onClick={() =>
                  setPrecedentForm((current) => ({ ...current, decision: 'allowed' }))
                }
              >
                永久允许
              </button>
              <button
                type="button"
                className={precedentForm.decision === 'violation' ? 'is-selected danger' : ''}
                onClick={() =>
                  setPrecedentForm((current) => ({ ...current, decision: 'violation' }))
                }
              >
                清空进度
              </button>
            </div>
            <label>
              备注
              <textarea
                value={precedentForm.notes}
                onChange={(event) =>
                  setPrecedentForm((current) => ({ ...current, notes: event.target.value }))
                }
                placeholder="写清楚边界，下次照着做"
                rows={4}
              />
            </label>
            <button className="primary-button wide" type="submit">
              <Scales size={17} weight="regular" />
              保存这条规则
            </button>
          </form>

          {state.precedents.length ? (
            <div className="rules rule-list-surface">
              {state.precedents.map((rule) => (
                <div className={`rule rule--${rule.decision}`} key={rule.id}>
                  <strong>{rule.title}</strong>
                  <span>{rule.decision === 'allowed' ? '以后允许' : '以后清空'}</span>
                  {rule.notes ? <p>{rule.notes}</p> : null}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="还没有规则" text="遇到模糊的事，再把边界写下来。" />
          )}
        </div>
      </section>

      <section
        id="panel-music"
        className="tab-panel section-page"
        role="tabpanel"
        aria-labelledby="tab-music"
        hidden={activeTab !== 'music'}
      >
        <div className="page-heading">
          <div>
            <p className="eyebrow">Focus soundtrack</p>
            <h1>让声音留在工作之外</h1>
            <p>载入一个固定歌单，减少每次开始前重新挑选的摩擦。</p>
          </div>
        </div>
        <div className="section-surface music-surface">
          <MusicPlayer />
        </div>
      </section>

      <section
        id="panel-records"
        className="tab-panel section-page"
        role="tabpanel"
        aria-labelledby="tab-records"
        hidden={activeTab !== 'records'}
      >
        <div className="page-heading">
          <div>
            <p className="eyebrow">Activity log</p>
            <h1>发生过的事</h1>
            <p>专注、预约和规则判断会按时间留在这里。</p>
          </div>
          <p className="page-count"><strong>{state.events.length}</strong> 条记录</p>
        </div>
        <div className="records-surface">
          {latestEvents.length ? (
            <ol className="event-list event-list--full">
              {latestEvents.map((entry, index) => {
                const canRename =
                  entry.type === 'focusStarted' || entry.type === 'focusCompleted';
                const isEditing = eventEdit?.id === entry.id;

                return (
                  <li
                    className={isEditing ? 'is-editing' : ''}
                    data-sequence={String(index + 1).padStart(2, '0')}
                    key={entry.id}
                  >
                    <EventIcon event={entry} />
                    {isEditing ? (
                      <form
                        className="event-edit-form"
                        onSubmit={(event) => renameFocusFragment(event, entry)}
                      >
                        <label className="sr-only" htmlFor={`event-title-${entry.id}`}>
                          修改片段名称
                        </label>
                        <input
                          id={`event-title-${entry.id}`}
                          value={eventEdit.title}
                          maxLength={120}
                          required
                          autoFocus
                          onChange={(event) =>
                            setEventEdit({ id: entry.id, title: event.target.value })
                          }
                        />
                        <button className="event-save-button" type="submit">
                          <CheckCircle size={16} weight="fill" />
                          保存
                        </button>
                        <button
                          className="event-cancel-button"
                          type="button"
                          onClick={() => setEventEdit(null)}
                        >
                          <X size={16} weight="bold" />
                          取消
                        </button>
                      </form>
                    ) : (
                      <>
                        <div className="event-copy">
                          <strong>{entry.title}</strong>
                          <span>
                            {formatDateTime(entry.createdAt)}
                            {typeof entry.meta?.actualMinutes === 'number' && entry.meta.actualMinutes > 0
                              ? ` · ${entry.meta.actualMinutes} 分钟`
                              : ''}
                          </span>
                        </div>
                        {canRename ? (
                          <button
                            className="event-edit-button"
                            type="button"
                            onClick={() => setEventEdit({ id: entry.id, title: entry.title })}
                          >
                            <PencilSimple size={15} weight="regular" />
                            修改名称
                          </button>
                        ) : null}
                      </>
                    )}
                  </li>
                );
              })}
            </ol>
          ) : (
            <EmptyState title="还没有记录" text="开始之后，这里会安静地记下来。" />
          )}
        </div>
      </section>

      <section
        id="panel-backup"
        className="tab-panel section-page"
        role="region"
        aria-labelledby="backup-title"
        hidden={activeTab !== 'backup'}
      >
        <div className="page-heading">
          <div>
            <p className="eyebrow">Local data</p>
            <h1 id="backup-title">把数据带走</h1>
            <p>专注、待办、规则、日历、图片和日结都会一起进入备份。</p>
          </div>
        </div>

        <div className="backup-workspace">
          <div className="backup-note section-surface">
            <Database size={24} weight="regular" />
            <div>
              <strong>当前数据</strong>
              <p>最后更新于 {formatDateTime(state.updatedAt)}。换设备或清理浏览器之前，请先导出。</p>
            </div>
            <dl className="backup-facts">
              <div>
                <dt>事件</dt>
                <dd>{state.events.length}</dd>
              </div>
              <div>
                <dt>日历天数</dt>
                <dd>{Object.keys(state.dailyLogs).length}</dd>
              </div>
              <div>
                <dt>规则</dt>
                <dd>{state.precedents.length}</dd>
              </div>
              <div>
                <dt>待办</dt>
                <dd>{state.todos.length}</dd>
              </div>
              <div>
                <dt>数据指纹</dt>
                <dd className="backup-fingerprint">{stateFingerprint}</dd>
              </div>
            </dl>
          </div>

          <div className="backup-actions-panel section-surface">
            <div>
              <p className="eyebrow">Export</p>
              <h2>导出完整 JSON</h2>
              <p>文件可以离线保存，图片已经包含在其中。</p>
            </div>
            <button className="primary-button" type="button" onClick={() => downloadState(state)}>
              <DownloadSimple size={18} weight="bold" />
              导出备份
            </button>
            <div className="backup-divider" />
            <div>
              <p className="eyebrow">Import</p>
              <h2>从 JSON 恢复</h2>
              <p>导入会替换当前浏览器里的全部 Momentum 数据。</p>
            </div>
            <button
              className="quiet-button"
              type="button"
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadSimple size={18} weight="bold" />
              选择备份文件
            </button>
          </div>
        </div>
      </section>

      <footer className="system-rail" aria-label="Momentum 系统状态">
        <span className={`system-state${storageError ? ' has-error' : ''}`}>
          <i aria-hidden="true" />
          {storageError ? 'LOCAL WRITE ERROR' : 'LOCAL / SYNCED'}
        </span>
        <span>
          <Pulse size={14} weight="bold" />
          {state.focusSession ? 'FOCUS ACTIVE' : appointmentStatus === 'scheduled' ? 'FOCUS QUEUED' : 'SYSTEM READY'}
        </span>
        <span>EVENTS {String(state.events.length).padStart(3, '0')}</span>
        <span>DAYS {String(Object.keys(state.dailyLogs).length).padStart(3, '0')}</span>
        <span>HASH {stateFingerprint}</span>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-controls="momentum-command-palette"
          onClick={() => setCommandPaletteOpen(true)}
        >
          COMMAND <kbd>⌘K</kbd>
        </button>
        <span className="system-version">
          v{APP_RELEASE.version} / {APP_RELEASE.codename.toUpperCase()}
        </span>
      </footer>

      <CommandPalette
        open={commandPaletteOpen}
        items={commandItems}
        onClose={() => setCommandPaletteOpen(false)}
      />
    </main>
  );
}

function SetupPanel({
  setupForm,
  setSetupForm,
  onSubmit,
}: {
  setupForm: SetupForm;
  setSetupForm: React.Dispatch<React.SetStateAction<SetupForm>>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form className="setup-panel" onSubmit={onSubmit}>
      <label>
        起点
        <input
          value={setupForm.sacredSeat}
          onChange={(event) =>
            setSetupForm((current) => ({ ...current, sacredSeat: event.target.value }))
          }
          required
        />
      </label>
      <label>
        专注分钟
        <input
          type="number"
          min={MIN_FOCUS_MINUTES}
          max={MAX_FOCUS_MINUTES}
          value={setupForm.defaultFocusMinutes}
          onChange={(event) =>
            setSetupForm((current) => ({
              ...current,
              defaultFocusMinutes: Number(event.target.value),
            }))
          }
          required
        />
      </label>
      <label>
        预约分钟
        <input
          type="number"
          min={1}
          max={60}
          value={setupForm.appointmentDelayMinutes}
          onChange={(event) =>
            setSetupForm((current) => ({
              ...current,
              appointmentDelayMinutes: Number(event.target.value),
            }))
          }
          required
        />
      </label>
      <button className="primary-button" type="submit">
        <SlidersHorizontal size={17} weight="regular" />
        保存设置
      </button>
    </form>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof Fire;
}) {
  return (
    <article className="metric-card">
      <Icon size={17} weight="regular" />
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function Tier({ label, value, max }: { label: string; value: number; max: number }) {
  const width = `${Math.min(100, (value / max) * 100)}%`;
  return (
    <div className="tier">
      <div className="tier__label">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <div className="tier__track">
        <span style={{ width }} />
      </div>
    </div>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty-state">
      <Circle size={18} weight="regular" />
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}

function EventIcon({ event }: { event: MomentumEvent }) {
  if (event.type === 'focusCompleted') return <CheckCircle size={17} weight="fill" />;
  if (event.type === 'chainCleared' || event.type === 'appointmentMissed') {
    return <Warning size={17} weight="regular" />;
  }
  if (event.type === 'appointmentScheduled') return <CalendarBlank size={17} weight="regular" />;
  if (event.type === 'precedentDecided') return <Scales size={17} weight="regular" />;
  return <Flag size={17} weight="regular" />;
}

function getStageCopy(
  phase: PhaseKey,
  state: MomentumState,
  appointmentRemaining: string,
  focusRemaining: string,
) {
  if (phase === 'setup') {
    return {
      kicker: '设置',
      title: '先定下来',
      description: '以后就按这个来。',
      timerLabel: '一段时间',
      time: formatRemainingTime(state.settings.defaultFocusMinutes * 60_000),
      caption: '保存后开始',
    };
  }

  if (phase === 'scheduled') {
    return {
      kicker: '预约',
      title: '已经约好了',
      description: '到点就坐下，不再重新想一遍。',
      timerLabel: '还剩',
      time: appointmentRemaining,
      caption: '到点后开始',
    };
  }

  if (phase === 'due') {
    return {
      kicker: '到点',
      title: '时间到了',
      description: '开始吧。',
      timerLabel: '到点',
      time: '00:00',
      caption: '现在开始',
    };
  }

  if (phase === 'focus') {
    return {
      kicker: '进行中',
      title: state.focusSession?.title || '先做完这一段',
      description: '完成就记上；偏了就按规则处理。',
      timerLabel: '还剩',
      time: focusRemaining,
      caption: `第 ${state.mainChain.currentStreak + 1} 段`,
    };
  }

  if (phase === 'review') {
    return {
      kicker: '已记录',
      title: '已经记下来了',
      description: '下一次继续。',
      timerLabel: '一段时间',
      time: focusRemaining,
      caption: `${state.mainChain.currentStreak} 段连续`,
    };
  }

  return {
    kicker: '待开始',
    title: '现在可以开始',
    description: '也可以约一个马上会到的时间。',
    timerLabel: '一段时间',
    time: focusRemaining,
    caption: '等你开始',
  };
}

function phaseReached(item: PhaseKey, current: PhaseKey) {
  const order: PhaseKey[] = ['setup', 'idle', 'scheduled', 'due', 'focus', 'review'];
  return order.indexOf(item) <= order.indexOf(current);
}

function formatDateTime(timestamp: number) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp);
}

function formatHeaderDate(timestamp: number) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    weekday: 'short',
  }).format(timestamp);
}

function formatClock(timestamp: number) {
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(timestamp);
}

function formatDateKey(timestamp: number) {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
