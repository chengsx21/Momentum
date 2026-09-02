// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { createInitialState, getLocalDateKey } from './domain/ctdp';

const storageKey = 'momentum.ctdp.state.v4';

beforeEach(() => {
  const values = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      get length() {
        return values.size;
      },
      clear: () => values.clear(),
      getItem: (key: string) => values.get(key) ?? null,
      key: (index: number) => Array.from(values.keys())[index] ?? null,
      removeItem: (key: string) => values.delete(key),
      setItem: (key: string, value: string) => values.set(key, String(value)),
    } satisfies Storage,
  });
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });

  const initial = createInitialState(Date.now());
  window.localStorage.setItem(
    storageKey,
    JSON.stringify({
      ...initial,
      settings: {
        ...initial.settings,
        setupComplete: true,
        sacredSeat: 'Desk ready',
      },
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete document.documentElement.dataset.theme;
  document.title = '';
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    value: undefined,
  });
});

describe('Momentum interactions', () => {
  it('completes first-run setup and uses the configured appointment delay', async () => {
    window.localStorage.setItem(storageKey, JSON.stringify(createInitialState(Date.now())));
    const user = userEvent.setup();
    render(<App />);

    const seat = screen.getByRole('textbox', { name: '起点' });
    const focusMinutes = screen.getByRole('spinbutton', { name: '专注分钟' });
    const appointmentMinutes = screen.getByRole('spinbutton', { name: '预约分钟' });
    expect(focusMinutes).toHaveAttribute('min', '30');
    await user.clear(seat);
    await user.type(seat, '书桌清空，手机离开视线');
    await user.clear(focusMinutes);
    await user.type(focusMinutes, '45');
    await user.clear(appointmentMinutes);
    await user.type(appointmentMinutes, '27');
    await user.click(screen.getByRole('button', { name: '保存设置' }));

    const schedule = screen.getByRole('button', { name: '27 分钟后开始' });
    expect(schedule).toBeEnabled();
    await user.click(schedule);
    expect(screen.getByRole('heading', { name: '已经约好了' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: '记录' }));
    expect(screen.getByText('已完成初始设置')).toBeInTheDocument();
    expect(screen.getByText('已预约下一段专注')).toBeInTheDocument();
    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) ?? '{}');
      expect(stored.settings).toMatchObject({
        sacredSeat: '书桌清空，手机离开视线',
        defaultFocusMinutes: 45,
        appointmentDelayMinutes: 27,
      });
    });
  });

  it('switches tabs with clicks, arrow keys, and Alt-number shortcuts', async () => {
    const user = userEvent.setup();
    render(<App />);

    const focusTab = screen.getByRole('tab', { name: '专注' });
    const calendarTab = screen.getByRole('tab', { name: '打卡日历' });
    expect(focusTab).toHaveAttribute('aria-selected', 'true');

    await user.click(calendarTab);
    expect(calendarTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: '打卡日历' })).not.toHaveAttribute('hidden');
    expect(document.title).toBe('打卡日历 — Momentum');

    calendarTab.focus();
    await user.keyboard('{ArrowRight}');
    const rulesTab = screen.getByRole('tab', { name: '规则' });
    expect(rulesTab).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: '记录' })).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Home}');
    expect(focusTab).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(window, { key: '5', altKey: true });
    expect(screen.getByRole('tab', { name: '音乐' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps rapid tab changes synchronous when native view transitions exist', async () => {
    const user = userEvent.setup();
    const startViewTransition = vi.fn((update: () => void) => update());
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: startViewTransition,
    });
    render(<App />);

    for (const name of ['待办', '打卡日历', '规则', '音乐', '记录', '专注']) {
      await user.click(screen.getByRole('tab', { name }));
      expect(screen.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
    }

    expect(startViewTransition).not.toHaveBeenCalled();
    expect(document.title).toBe('专注 — Momentum');
  });

  it('keeps reduced-motion tab changes synchronous', async () => {
    const user = userEvent.setup();
    const startViewTransition = vi.fn((update: () => void) => update());
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: true }),
    });
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: startViewTransition,
    });
    render(<App />);

    await user.click(screen.getByRole('tab', { name: '打卡日历' }));

    expect(startViewTransition).not.toHaveBeenCalled();
    expect(screen.getByRole('tab', { name: '打卡日历' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('coalesces pointer atmosphere updates into one animation frame', () => {
    let scheduledFrame: FrameRequestCallback | undefined;
    const readBounds = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({
        x: 10,
        y: 20,
        top: 20,
        right: 410,
        bottom: 320,
        left: 10,
        width: 400,
        height: 300,
        toJSON: () => ({}),
      });
    const requestFrame = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        scheduledFrame = callback;
        return 17;
      });
    const { container } = render(<App />);
    const shell = container.querySelector<HTMLElement>('.app-shell');

    fireEvent.pointerMove(shell as HTMLElement, { clientX: 40, clientY: 50 });
    fireEvent.pointerMove(shell as HTMLElement, { clientX: 90, clientY: 110 });

    expect(requestFrame).toHaveBeenCalledTimes(1);
    expect(readBounds).not.toHaveBeenCalled();
    scheduledFrame?.(performance.now());
    expect(readBounds).toHaveBeenCalledTimes(1);
    expect(shell?.style.getPropertyValue('--pointer-x')).toBe('80px');
    expect(shell?.style.getPropertyValue('--pointer-y')).toBe('90px');
  });

  it('opens, searches, executes, and closes the command palette', async () => {
    const user = userEvent.setup();
    render(<App />);

    const trigger = screen.getByRole('button', { name: /快捷操作/ });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Momentum 快捷操作' });
    expect(dialog).toBeInTheDocument();
    const search = screen.getByPlaceholderText('搜索页面或操作…');

    const options = screen.getAllByRole('option');
    options[options.length - 1].focus();
    fireEvent.keyDown(options[options.length - 1], { key: 'Tab' });
    expect(search).toHaveFocus();
    fireEvent.keyDown(search, { key: 'Tab', shiftKey: true });
    expect(options[options.length - 1]).toHaveFocus();
    search.focus();

    await user.type(search, '日历');
    expect(screen.getByRole('option', { name: /前往打卡日历/ })).toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '打卡日历' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByPlaceholderText('搜索页面或操作…')).toHaveFocus());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('preserves native Enter behavior for command buttons', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /快捷操作/ }));
    await waitFor(() => expect(screen.getByPlaceholderText('搜索页面或操作…')).toHaveFocus());
    const backupOption = screen.getByRole('option', { name: /前往备份/ });
    backupOption.focus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: '把数据带走' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /快捷操作/ }));
    expect(screen.getByRole('region', { name: '把数据带走' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByPlaceholderText('搜索页面或操作…')).toHaveFocus());
    const close = screen.getByRole('button', { name: '关闭快捷操作' });
    close.focus();
    expect(close).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: '把数据带走' })).toBeInTheDocument();
  });

  it('persists the selected visual theme', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '切换主题' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) ?? '{}');
      expect(stored.settings.theme).toBe('dark');
    });
  });

  it('persists daily ticks and the daily note', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: '打卡日历' }));
    const breakfast = screen.getByRole('button', { name: '早餐' });
    const workout = screen.getByRole('button', { name: '健身' });
    const note = screen.getByRole('textbox', { name: '今天想留下什么' });

    await user.click(breakfast);
    await user.click(workout);
    await user.type(note, '上午进入了深度状态。');

    expect(breakfast).toHaveAttribute('aria-pressed', 'true');
    expect(workout).toHaveAttribute('aria-pressed', 'true');

    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) ?? '{}');
      expect(stored.dailyLogs[getLocalDateKey()]).toMatchObject({
        meals: { breakfast: true, lunch: false, dinner: false },
        workout: true,
        notes: '上午进入了深度状态。',
      });
    });
  });

  it('starts a linked focus from a todo and can complete both together', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: '待办' }));
    await user.type(screen.getByRole('textbox', { name: '要做的事' }), '整理本周实验结果');
    await user.click(screen.getByRole('button', { name: '添加待办' }));
    await user.click(screen.getByRole('button', { name: '开始专注' }));

    expect(screen.getByRole('tab', { name: '专注' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: '整理本周实验结果' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /完成专注时同时勾选待办/ })).toBeChecked();

    await user.click(screen.getByRole('button', { name: '完成这一段' }));
    await user.click(screen.getByRole('tab', { name: '待办' }));
    expect(screen.getByRole('button', { name: '恢复待办：整理本周实验结果' })).toBeInTheDocument();

    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) ?? '{}');
      expect(stored.todos).toEqual([
        expect.objectContaining({ title: '整理本周实验结果', completedAt: expect.any(Number) }),
      ]);
    });
  });

  it('records a rule decision and clears the chain through the visible form', async () => {
    const seeded = createInitialState(Date.now());
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        ...seeded,
        settings: { ...seeded.settings, setupComplete: true, sacredSeat: 'Desk ready' },
        mainChain: {
          counts: { small: 2, medium: 1, large: 0 },
          currentStreak: 5,
          bestStreak: 5,
          brokenCount: 0,
        },
      }),
    );
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: '规则' }));
    await user.type(screen.getByRole('textbox', { name: '行为标签' }), '刷短视频');
    await user.click(screen.getByRole('button', { name: '清空进度' }));
    await user.type(screen.getByRole('textbox', { name: '备注' }), '偏离当前片段。');
    await user.click(screen.getByRole('button', { name: '保存这条规则' }));

    const rulesPanel = screen.getByRole('tabpanel', { name: '规则' });
    expect(within(rulesPanel).getByText('刷短视频')).toBeInTheDocument();
    expect(within(rulesPanel).getByText('以后清空')).toBeInTheDocument();
    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) ?? '{}');
      expect(stored.mainChain.currentStreak).toBe(0);
      expect(stored.mainChain.brokenCount).toBe(1);
      expect(stored.events.slice(0, 2).map((event: { type: string }) => event.type)).toEqual([
        'chainCleared',
        'precedentDecided',
      ]);
    });
  });

  it('records a focus fragment, completes it, and renames both events', async () => {
    const user = userEvent.setup();
    render(<App />);

    const titleInput = screen.getByRole('textbox', { name: '这一段' });
    await user.type(titleInput, '调试信号场');
    await user.click(screen.getByRole('button', { name: '现在开始' }));
    expect(screen.getByRole('heading', { name: '调试信号场' })).toBeInTheDocument();
    expect(document.title).toMatch(/^\d{2}:\d{2} · 调试信号场 — Momentum$/);

    await user.click(screen.getByRole('button', { name: '完成这一段' }));
    await user.click(screen.getByRole('tab', { name: '记录' }));
    expect(screen.getAllByText('调试信号场')).toHaveLength(2);

    const editButtons = screen.getAllByRole('button', { name: '修改名称' });
    await user.click(editButtons[0]);
    const editInput = screen.getByRole('textbox', { name: '修改片段名称' });
    await user.clear(editInput);
    await user.type(editInput, '校准信号场');
    await user.click(screen.getByRole('button', { name: '保存' }));

    expect(screen.getAllByText('校准信号场')).toHaveLength(2);
    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) ?? '{}');
      expect(stored.events.slice(0, 2).map((event: { title: string }) => event.title)).toEqual([
        '校准信号场',
        '校准信号场',
      ]);
    });
  });

  it('exports a dated JSON backup and releases the temporary URL', async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn(() => 'blob:momentum-backup');
    const revokeObjectURL = vi.fn();
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectURL,
    });
    render(<App />);

    await user.click(screen.getByRole('button', { name: /快捷操作/ }));
    await user.click(screen.getByRole('option', { name: /前往备份/ }));
    await user.click(screen.getByRole('button', { name: '导出备份' }));

    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(anchorClick).toHaveBeenCalledTimes(1);
    expect(anchorClick.mock.instances[0].download).toMatch(
      /^momentum-backup-\d{4}-\d{2}-\d{2}\.json$/,
    );
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:momentum-backup');
  });

  it('reports an invalid backup without replacing local data', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await user.click(screen.getByRole('button', { name: /快捷操作/ }));
    await user.click(screen.getByRole('option', { name: /前往备份/ }));
    const input = container.querySelector<HTMLInputElement>(
      'input[type="file"][accept="application/json"]',
    );

    await user.upload(
      input as HTMLInputElement,
      new File(['{"version":99}'], 'unsupported.json', { type: 'application/json' }),
    );

    expect(await screen.findByText('不支持的 Momentum 数据文件。')).toBeInTheDocument();
    const stored = JSON.parse(window.localStorage.getItem(storageKey) ?? '{}');
    expect(stored.version).toBe(4);
  });
});
