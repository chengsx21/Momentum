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
      title: focusForm.title || 'CTDP 主链节点',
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
        : '未被允许的偏离行为',
      decision: 'violation',
      notes: '按下必为例处理，清空当前主链。',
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
            <strong>CTDP Stage</strong>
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

        <div className="phase-rail" aria-label="CTDP phase">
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
                节点
                <input
                  value={focusForm.title}
                  onChange={(event) =>
                    setFocusForm((current) => ({ ...current, title: event.target.value }))
                  }
                  placeholder="给这次节点一个短标题"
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
                {appointmentStatus === 'due' ? '到点开链' : '直接开链'}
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
                完成节点
              </button>
              <button
                className="danger-link"
                type="button"
                disabled={!state.focusSession && state.mainChain.currentStreak === 0}
                onClick={prepareViolation}
              >
                <AlertTriangle size={17} strokeWidth={1.8} />
                违规判定
              </button>
            </div>
          </section>
        )}
      </section>

      <section className="signal-row" aria-label="Protocol summary">
        <Metric label="当前主链" value={state.mainChain.currentStreak} icon={Flame} />
        <Metric label="历史最佳" value={state.mainChain.bestStreak} icon={Flag} />
        <Metric label="折算节点" value={completionTotal} icon={Layers3} />
        <Metric label="判例" value={state.precedents.length} icon={Scale} />
      </section>

      <section className="drawer-stack">
        <details className="drawer" open>
          <summary>
            <span>
              <Layers3 size={18} strokeWidth={1.8} />
              链条层级
            </span>
            <small>#{state.mainChain.counts.small} / ##{state.mainChain.counts.medium} / ###{state.mainChain.counts.large}</small>
          </summary>
          <div className="drawer-content">
            <div className="chain-path" aria-label="主链路径">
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
              判例法
            </span>
            <small>{allowedCount} 允许 / {violationCount} 清链</small>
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
                  清空主链
                </button>
              </div>
              <label>
                判例备注
                <textarea
                  value={precedentForm.notes}
                  onChange={(event) =>
                    setPrecedentForm((current) => ({ ...current, notes: event.target.value }))
                  }
                  placeholder="写清楚边界，避免下次重新谈判"
                  rows={3}
                />
              </label>
              <button className="primary-button wide" type="submit">
                <Scale size={17} strokeWidth={1.8} />
                固化判例
              </button>
            </form>

            {state.precedents.length ? (
              <div className="rules">
                {state.precedents.slice(0, 5).map((rule) => (
                  <div className={`rule rule--${rule.decision}`} key={rule.id}>
                    <strong>{rule.title}</strong>
                    <span>{rule.decision === 'allowed' ? '永久允许' : '违规清链'}</span>
                    {rule.notes ? <p>{rule.notes}</p> : null}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="还没有判例" text="第一次模糊行为出现时，把它固化成规则。" />
            )}
          </div>
        </details>

        <details className="drawer">
          <summary>
            <span>
              <BookOpen size={18} strokeWidth={1.8} />
              历史与备份
            </span>
            <small>{latestEvents.length ? '最近记录' : '暂无事件'}</small>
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
              <EmptyState title="事件流为空" text="完成设置、预约、专注和判例后，这里会形成可复盘记录。" />
            )}

            <div className="data-note">
              <Database size={20} strokeWidth={1.8} />
              <div>
                <strong>本地数据</strong>
                <p>所有记录只保存在当前浏览器。换设备或清理浏览器前，请先导出 JSON。</p>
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
        神圣座位提示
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
        启用协议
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
      kicker: 'First ritual',
      title: '先把启动动作固定下来',
      description: '只设置三个参数：神圣座位、专注时长、预约延迟。后面的流程会自动围绕它们运行。',
      timerLabel: '默认节点',
      time: formatRemainingTime(state.settings.defaultFocusMinutes * 60_000),
      caption: '启用后进入今日舞台',
    };
  }

  if (phase === 'scheduled') {
    return {
      kicker: 'Auxiliary chain',
      title: '预约已经发出，先不要重新谈判',
      description: '到点前只需要保持可进入状态。辅助链的作用是把启动压力变成一个具体时刻。',
      timerLabel: '距离开链',
      time: appointmentRemaining,
      caption: '到点后启动主链',
    };
  }

  if (phase === 'due') {
    return {
      kicker: 'Moment of truth',
      title: '到点了，现在进神圣座位',
      description: '这一步不再讨论愿不愿意，只执行：坐下、开灯、启动主链节点。',
      timerLabel: '预约到点',
      time: '00:00',
      caption: '现在开链',
    };
  }

  if (phase === 'focus') {
    return {
      kicker: 'Main chain active',
      title: state.focusSession?.title || '主链节点执行中',
      description: '保持在神圣座位内。完成就进链；偏离就进入判例法，不临时谈判。',
      timerLabel: '剩余时间',
      time: focusRemaining,
      caption: `第 ${state.mainChain.currentStreak + 1} 个节点`,
    };
  }

  if (phase === 'review') {
    return {
      kicker: 'Ready again',
      title: '上一轮已经记录，下一轮只要开链',
      description: '历史和判例都收在下方。现在的首要选择只有两个：直接开始，或预约 15 分钟后开始。',
      timerLabel: '默认节点',
      time: focusRemaining,
      caption: `${state.mainChain.currentStreak} 连续节点`,
    };
  }

  return {
    kicker: 'Idle stage',
    title: '现在只需要选一个启动方式',
    description: '直接开链适合阻力低的时候；预约链适合先把压力放到 15 分钟后的明确时刻。',
    timerLabel: '默认节点',
    time: focusRemaining,
    caption: '等待开链',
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
