import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Circle,
  Database,
  Download,
  Flame,
  Flag,
  Layers3,
  Moon,
  Play,
  Scale,
  Settings2,
  ShieldCheck,
  Sun,
  Upload,
} from 'lucide-react';
import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  ctdpReducer,
  formatRemainingTime,
  getAppointmentStatus,
  type MomentumEvent,
  type MomentumState,
  type PrecedentDecision,
} from './domain/ctdp';
import { downloadState, loadStoredState, readImportFile, saveStoredState } from './storage';

type SetupForm = {
  sacredSeat: string;
  defaultFocusMinutes: number;
  appointmentDelayMinutes: number;
};

type FocusForm = {
  title: string;
  taskTypeId: string;
};

type PrecedentForm = {
  title: string;
  decision: PrecedentDecision;
  notes: string;
};

type PhaseKey = 'setup' | 'idle' | 'scheduled' | 'due' | 'focus' | 'review';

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
  const [setupForm, setSetupForm] = useState<SetupForm>(() => ({
    sacredSeat: state.settings.sacredSeat || '书桌清空，台灯开启，手机放到看不见的位置',
    defaultFocusMinutes: state.settings.defaultFocusMinutes,
    appointmentDelayMinutes: state.settings.appointmentDelayMinutes,
  }));
  const [focusForm, setFocusForm] = useState<FocusForm>(() => ({
    title: '',
    taskTypeId: state.settings.taskTypes[0]?.id ?? 'assault',
  }));
  const [precedentForm, setPrecedentForm] = useState<PrecedentForm>({
    title: '',
    decision: 'allowed',
    notes: '',
  });
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    saveStoredState(state);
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
  const completionTotal =
    state.mainChain.counts.small +
    state.mainChain.counts.medium * state.settings.rollupRatio +
    state.mainChain.counts.large * state.settings.rollupRatio * state.settings.rollupRatio;
  const allowedCount = state.precedents.filter((rule) => rule.decision === 'allowed').length;
  const violationCount = state.precedents.length - allowedCount;
  const latestEvents = state.events.slice(0, 6);

  const phase = useMemo<PhaseKey>(() => {
    if (!state.settings.setupComplete) return 'setup';
    if (state.focusSession) return 'focus';
    if (appointmentStatus === 'due') return 'due';
    if (appointmentStatus === 'scheduled') return 'scheduled';
    if (state.events.length > 0) return 'review';
    return 'idle';
  }, [appointmentStatus, state.events.length, state.focusSession, state.settings.setupComplete]);

  const stage = getStageCopy(phase, state, appointmentRemaining, focusRemaining);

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
    dispatch({
      type: 'startFocus',
      title: focusForm.title || '这一段',
      taskTypeId: focusForm.taskTypeId,
    });
  }

  function completeFocus() {
    dispatch({
      type: 'completeFocus',
      title: state.focusSession?.title ?? focusForm.title,
      taskTypeId: state.focusSession?.taskTypeId ?? focusForm.taskTypeId,
    });
    setFocusForm((current) => ({ ...current, title: '' }));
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
    window.location.hash = 'precedent';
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

  return (
    <main className="app-shell">
      <header className="command-bar">
        <div className="brand-lockup" aria-label="Momentum">
          <div className="brand-mark">M</div>
          <div>
            <p className="eyebrow">Momentum</p>
            <strong>今天先做这一段</strong>
          </div>
        </div>

        <div className="command-actions">
          <button className="quiet-button" type="button" onClick={() => downloadState(state)}>
            <Download size={16} strokeWidth={1.8} />
            备份
          </button>
          <button
            className="quiet-button"
            type="button"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} strokeWidth={1.8} />
            恢复
          </button>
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
              <Moon size={18} strokeWidth={1.8} />
            ) : (
              <Sun size={18} strokeWidth={1.8} />
            )}
          </button>
          <input
            ref={fileInputRef}
            className="sr-only"
            type="file"
            accept="application/json"
            onChange={handleImport}
          />
        </div>
      </header>

      {importError ? <p className="form-error top-error">{importError}</p> : null}

      <section className={`stage stage--${phase}`}>
        <div className="stage-orbit" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        <div className="phase-rail" aria-label="Current phase">
          {phases.map((item) => (
            <span
              className={`phase-dot${item.key === phase ? ' phase-dot--active' : ''}${
                phaseReached(item.key, phase) ? ' phase-dot--reached' : ''
              }`}
              key={item.key}
            >
              {item.label}
            </span>
          ))}
        </div>

        <div className="stage-main">
          <div className="stage-copy">
            <p className="eyebrow">{stage.kicker}</p>
            <h1>{stage.title}</h1>
            <p>{stage.description}</p>
          </div>

          <div className="timer-vessel">
            <span className="timer-kicker">{stage.timerLabel}</span>
            <strong>{stage.time}</strong>
            <span className="timer-caption">{stage.caption}</span>
          </div>
        </div>

        {state.settings.setupComplete ? (
          <div className="ritual-strip">
            <ShieldCheck size={18} strokeWidth={1.8} />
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
          <section className="action-deck" aria-label="Current action">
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
                />
              </label>
              <label>
                类型
                <select
                  value={focusForm.taskTypeId}
                  onChange={(event) =>
                    setFocusForm((current) => ({ ...current, taskTypeId: event.target.value }))
                  }
                  disabled={Boolean(state.focusSession)}
                >
                  {state.settings.taskTypes.map((task) => (
                    <option value={task.id} key={task.id}>
                      {task.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="primary-button"
                type="submit"
                disabled={Boolean(state.focusSession)}
              >
                <Play size={18} strokeWidth={1.8} />
                {appointmentStatus === 'due' ? '开始吧' : '现在开始'}
              </button>
            </form>

            <div className="stage-actions">
              <button
                className="soft-button"
                type="button"
                disabled={Boolean(state.focusSession)}
                onClick={() => dispatch({ type: 'scheduleAppointment' })}
              >
                <CalendarClock size={18} strokeWidth={1.8} />
                15 分钟后开始
              </button>
              <button
                className="primary-button"
                type="button"
                disabled={!state.focusSession}
                onClick={completeFocus}
              >
                <CheckCircle2 size={18} strokeWidth={1.8} />
                完成这一段
              </button>
              <button
                className="danger-link"
                type="button"
                disabled={!state.focusSession && state.mainChain.currentStreak === 0}
                onClick={prepareViolation}
              >
                <AlertTriangle size={17} strokeWidth={1.8} />
                处理偏离
              </button>
            </div>
          </section>
        )}
      </section>

      <section className="signal-row" aria-label="Protocol summary">
        <Metric label="当前连续" value={state.mainChain.currentStreak} icon={Flame} />
        <Metric label="历史最佳" value={state.mainChain.bestStreak} icon={Flag} />
        <Metric label="累计进度" value={completionTotal} icon={Layers3} />
        <Metric label="规则" value={state.precedents.length} icon={Scale} />
      </section>

      <section className="drawer-stack">
        <details className="drawer" open>
          <summary>
            <span>
              <Layers3 size={18} strokeWidth={1.8} />
              进度
            </span>
            <small>#{state.mainChain.counts.small} / ##{state.mainChain.counts.medium} / ###{state.mainChain.counts.large}</small>
          </summary>
          <div className="drawer-content">
            <div className="chain-path" aria-label="Progress path">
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

        <details className="drawer" id="precedent">
          <summary>
            <span>
              <Scale size={18} strokeWidth={1.8} />
              规则
            </span>
            <small>{allowedCount} 条允许 / {violationCount} 条清空</small>
          </summary>
          <div className="drawer-content two-column">
            <form className="precedent-form" onSubmit={submitPrecedent}>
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
                  rows={3}
                />
              </label>
              <button className="primary-button wide" type="submit">
                <Scale size={17} strokeWidth={1.8} />
                保存这条规则
              </button>
            </form>

            {state.precedents.length ? (
              <div className="rules">
                {state.precedents.slice(0, 5).map((rule) => (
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
        </details>

        <details className="drawer">
          <summary>
            <span>
              <BookOpen size={18} strokeWidth={1.8} />
              记录和备份
            </span>
            <small>{latestEvents.length ? '最近几次' : '还没有记录'}</small>
          </summary>
          <div className="drawer-content two-column">
            {latestEvents.length ? (
              <ol className="event-list">
                {latestEvents.map((entry) => (
                  <li key={entry.id}>
                    <EventIcon event={entry} />
                    <div>
                      <strong>{entry.title}</strong>
                      <span>{formatDateTime(entry.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState title="还没有记录" text="开始之后，这里会安静地记下来。" />
            )}

            <div className="data-note">
              <Database size={20} strokeWidth={1.8} />
              <div>
                <strong>本机保存</strong>
                <p>记录只在这个浏览器里。换设备之前，先导出一份。</p>
              </div>
              <div className="data-actions">
                <button className="quiet-button" type="button" onClick={() => downloadState(state)}>
                  <Download size={16} strokeWidth={1.8} />
                  导出 JSON
                </button>
                <button
                  className="quiet-button"
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={16} strokeWidth={1.8} />
                  导入 JSON
                </button>
              </div>
            </div>
          </div>
        </details>
      </section>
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
          min={1}
          max={240}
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
        <Settings2 size={17} strokeWidth={1.8} />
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
  icon: typeof Flame;
}) {
  return (
    <article className="metric-card">
      <Icon size={17} strokeWidth={1.8} />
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
      <Circle size={18} strokeWidth={1.8} />
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}

function EventIcon({ event }: { event: MomentumEvent }) {
  if (event.type === 'focusCompleted') return <CheckCircle2 size={17} strokeWidth={1.8} />;
  if (event.type === 'chainCleared' || event.type === 'appointmentMissed') {
    return <AlertTriangle size={17} strokeWidth={1.8} />;
  }
  if (event.type === 'appointmentScheduled') return <CalendarClock size={17} strokeWidth={1.8} />;
  if (event.type === 'precedentDecided') return <Scale size={17} strokeWidth={1.8} />;
  return <Flag size={17} strokeWidth={1.8} />;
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
