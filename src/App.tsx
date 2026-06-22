import {
  Activity,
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

const navItems = [
  { label: '今日驾驶舱', icon: Activity },
  { label: '主链协议', icon: Flame },
  { label: '预约链', icon: CalendarClock },
  { label: '判例法', icon: Scale },
  { label: '历史', icon: BookOpen },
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
  const latestEvents = state.events.slice(0, 7);

  const statusLabel = useMemo(() => {
    if (!state.settings.setupComplete) return '等待配置';
    if (state.focusSession) return '专注中';
    if (appointmentStatus === 'due') return '预约到点';
    if (appointmentStatus === 'scheduled') return '预约链运行';
    return '可启动';
  }, [appointmentStatus, state.focusSession, state.settings.setupComplete]);

  function handleSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    dispatch({
      type: 'completeSetup',
      sacredSeat: setupForm.sacredSeat,
      defaultFocusMinutes: setupForm.defaultFocusMinutes,
      appointmentDelayMinutes: setupForm.appointmentDelayMinutes,
    });
  }

  function startFocus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    window.location.hash = 'precedents';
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
      <aside className="side-rail" aria-label="Momentum navigation">
        <div className="brand-lockup">
          <div className="brand-mark">M</div>
          <div>
            <p className="eyebrow">Momentum</p>
            <strong>CTDP Console</strong>
          </div>
        </div>

        <nav className="nav-stack">
          {navItems.map((item) => (
            <a href={`#${item.label}`} className="nav-item" key={item.label}>
              <item.icon size={18} strokeWidth={1.8} />
              <span>{item.label}</span>
            </a>
          ))}
        </nav>

        <section className="rail-card">
          <div className="rail-card__header">
            <Database size={18} strokeWidth={1.8} />
            <span>本地数据</span>
          </div>
          <p>数据只保存在当前浏览器。定期导出 JSON，换设备前先备份。</p>
          <div className="rail-actions">
            <button className="icon-button" type="button" onClick={() => downloadState(state)}>
              <Download size={16} strokeWidth={1.8} />
              导出
            </button>
            <button
              className="icon-button secondary"
              type="button"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={16} strokeWidth={1.8} />
              导入
            </button>
          </div>
          <input
            ref={fileInputRef}
            className="sr-only"
            type="file"
            accept="application/json"
            onChange={handleImport}
          />
          {importError ? <p className="form-error">{importError}</p> : null}
        </section>
      </aside>

      <section className="workspace">
        <header className="top-bar">
          <div>
            <p className="eyebrow">今日协议状态</p>
            <h1>让承诺进入可执行轨道</h1>
          </div>
          <div className="top-actions">
            <span className={`status-pill status-pill--${state.settings.theme}`}>
              <Circle size={10} fill="currentColor" />
              {statusLabel}
            </span>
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
          </div>
        </header>

        {!state.settings.setupComplete ? (
          <SetupPanel
            setupForm={setupForm}
            setSetupForm={setSetupForm}
            onSubmit={handleSetup}
          />
        ) : null}

        <section className="dashboard-grid" id="今日驾驶舱">
          <article className="panel hero-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Main Chain</p>
                <h2>主链节点 #{state.mainChain.currentStreak + 1}</h2>
              </div>
              <Flame size={22} strokeWidth={1.8} />
            </div>

            <div className="chain-meter" aria-label="主链进度">
              {Array.from({ length: 18 }).map((_, index) => {
                const filled = index < Math.min(18, state.mainChain.currentStreak);
                const active = index === Math.min(17, state.mainChain.currentStreak);
                return (
                  <span
                    className={`chain-cell${filled ? ' chain-cell--filled' : ''}${
                      active ? ' chain-cell--active' : ''
                    }`}
                    key={index}
                  />
                );
              })}
            </div>

            <div className="streak-row">
              <div>
                <span className="metric-value">{state.mainChain.currentStreak}</span>
                <span className="metric-label">当前连续节点</span>
              </div>
              <div>
                <span className="metric-value">{state.mainChain.bestStreak}</span>
                <span className="metric-label">历史最佳</span>
              </div>
              <div>
                <span className="metric-value">{state.mainChain.brokenCount}</span>
                <span className="metric-label">清链次数</span>
              </div>
            </div>

            <div className="sacred-seat">
              <ShieldCheck size={18} strokeWidth={1.8} />
              <span>{state.settings.sacredSeat || '尚未配置神圣座位'}</span>
            </div>
          </article>

          <article className={`panel timer-panel timer-panel--${appointmentStatus}`} id="预约链">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Auxiliary Chain</p>
                <h2>15 分钟预约链</h2>
              </div>
              <CalendarClock size={22} strokeWidth={1.8} />
            </div>

            <div className="timer-display">{appointmentRemaining}</div>
            <p className="panel-copy">
              {appointmentStatus === 'due'
                ? '预约已经到点。现在进入神圣座位，启动主链节点。'
                : appointmentStatus === 'scheduled'
                  ? '预约链正在运行。到点后必须给出启动或判例决定。'
                  : '用辅助链把启动压力推迟到一个明确时间点。'}
            </p>
            <div className="button-row">
              <button
                className="primary-button"
                type="button"
                onClick={() => dispatch({ type: 'scheduleAppointment' })}
              >
                <CalendarClock size={17} strokeWidth={1.8} />
                预约开始
              </button>
              <button
                className="ghost-button"
                type="button"
                disabled={!state.appointment}
                onClick={() => dispatch({ type: 'missAppointment' })}
              >
                <AlertTriangle size={17} strokeWidth={1.8} />
                记为漏约
              </button>
            </div>
          </article>

          <article className="panel focus-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Focus Node</p>
                <h2>{state.focusSession ? state.focusSession.title : '启动一个节点'}</h2>
              </div>
              <Flag size={22} strokeWidth={1.8} />
            </div>

            <div className="focus-time">{focusRemaining}</div>

            <form className="focus-form" onSubmit={startFocus}>
              <label>
                节点标题
                <input
                  value={focusForm.title}
                  onChange={(event) =>
                    setFocusForm((current) => ({ ...current, title: event.target.value }))
                  }
                  placeholder="例如：阅读论文第三节"
                  disabled={Boolean(state.focusSession)}
                />
              </label>
              <label>
                任务兵种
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

              <div className="button-row">
                <button className="primary-button" type="submit" disabled={Boolean(state.focusSession)}>
                  <Play size={17} strokeWidth={1.8} />
                  开始专注
                </button>
                <button
                  className="success-button"
                  type="button"
                  disabled={!state.focusSession}
                  onClick={completeFocus}
                >
                  <CheckCircle2 size={17} strokeWidth={1.8} />
                  完成节点
                </button>
                <button
                  className="danger-button"
                  type="button"
                  disabled={!state.focusSession && state.mainChain.currentStreak === 0}
                  onClick={prepareViolation}
                >
                  <AlertTriangle size={17} strokeWidth={1.8} />
                  违规判定
                </button>
              </div>
            </form>
          </article>

          <article className="panel hierarchy-panel" id="主链协议">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Hierarchy</p>
                <h2>层级任务链</h2>
              </div>
              <Layers3 size={22} strokeWidth={1.8} />
            </div>
            <div className="tier-stack">
              <Tier label="#" value={state.mainChain.counts.small} max={state.settings.rollupRatio} />
              <Tier label="##" value={state.mainChain.counts.medium} max={state.settings.rollupRatio} />
              <Tier label="###" value={state.mainChain.counts.large} max={9} />
            </div>
            <p className="panel-copy">
              已折算 {completionTotal} 个基础节点。每 {state.settings.rollupRatio} 个低阶节点自动合成一个高阶节点。
            </p>
          </article>
        </section>

        <section className="lower-grid">
          <article className="panel precedent-panel" id="判例法">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Case Law</p>
                <h2>下必为例</h2>
              </div>
              <Scale size={22} strokeWidth={1.8} />
            </div>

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
          </article>

          <article className="panel rule-list">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Rules</p>
                <h2>当前判例库</h2>
              </div>
              <span className="count-badge">{state.precedents.length}</span>
            </div>
            <div className="rule-summary">
              <span>{allowedCount} 允许</span>
              <span>{violationCount} 清链</span>
            </div>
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
          </article>

          <article className="panel history-panel" id="历史">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">History</p>
                <h2>事件流</h2>
              </div>
              <BookOpen size={22} strokeWidth={1.8} />
            </div>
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
          </article>
        </section>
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
    <section className="setup-panel">
      <div>
        <p className="eyebrow">First Launch</p>
        <h2>先定义你的神圣座位</h2>
        <p>
          CTDP 的关键不是热血启动，而是把启动动作压缩成一个可重复环境。这里的配置会成为每天的第一条提示。
        </p>
      </div>
      <form className="setup-form" onSubmit={onSubmit}>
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
          默认专注分钟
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
          预约延迟分钟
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
    </section>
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

function formatDateTime(timestamp: number) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp);
}
