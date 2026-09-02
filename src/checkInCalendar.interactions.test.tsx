// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CheckInCalendar } from './checkInCalendar';
import { createEmptyDailyLog, getLocalDateKey, type DailyLog, type Todo } from './domain/ctdp';

function renderCalendar(
  dailyLogs: Record<string, DailyLog>,
  onUpdate = vi.fn(),
  options: { todos?: Todo[]; onToggleTodo?: (id: string) => void; onOpenTodos?: () => void } = {},
) {
  return render(
    <CheckInCalendar
      dailyLogs={dailyLogs}
      todos={options.todos ?? []}
      onUpdate={onUpdate}
      onToggleTodo={options.onToggleTodo ?? vi.fn()}
      onOpenTodos={options.onOpenTodos ?? vi.fn()}
    />,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('CheckInCalendar interactions', () => {
  it('emits tick, focus-minute, and daily-note updates for the selected day', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    renderCalendar({}, onUpdate);

    await user.click(screen.getByRole('button', { name: '早餐' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: '分钟' }), {
      target: { value: '85' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: '今天想留下什么' }), {
      target: { value: '专注信号稳定。' },
    });

    expect(onUpdate).toHaveBeenCalledWith(getLocalDateKey(), {
      meals: { breakfast: true, lunch: false, dinner: false },
    });
    expect(onUpdate).toHaveBeenCalledWith(getLocalDateKey(), { focusMinutes: 85 });
    expect(onUpdate).toHaveBeenCalledWith(getLocalDateKey(), { notes: '专注信号稳定。' });
  });

  it('rejects a non-image upload and exposes the error accessibly', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const { container } = renderCalendar({});
    const input = container.querySelector<HTMLInputElement>('input[type="file"][accept="image/*"]');
    expect(input).not.toBeNull();

    await user.upload(
      input as HTMLInputElement,
      new File(['not an image'], 'notes.txt', { type: 'text/plain' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('不是可识别的图片文件');
  });

  it('rejects an oversized source before allocating an image surface', async () => {
    const user = userEvent.setup();
    const source = new File(['tiny fixture'], 'oversized.png', { type: 'image/png' });
    Object.defineProperty(source, 'size', { value: 21 * 1024 * 1024 });
    const { container } = renderCalendar({});
    const input = container.querySelector<HTMLInputElement>('input[type="file"][accept="image/*"]');

    await user.upload(input as HTMLInputElement, source);

    expect(await screen.findByRole('alert')).toHaveTextContent('超过 20 MB');
  });

  it('compresses an image before emitting it to the daily record', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    const drawImage = vi.fn();

    class MockImage {
      naturalWidth = 1600;
      naturalHeight = 800;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }

    vi.stubGlobal('Image', MockImage);
    vi.stubGlobal('crypto', { randomUUID: () => 'image-test-id' });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:preview'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/webp;base64,c21hbGw=',
    );

    const { container } = renderCalendar({}, onUpdate);
    const input = container.querySelector<HTMLInputElement>('input[type="file"][accept="image/*"]');
    await user.upload(
      input as HTMLInputElement,
      new File([new Uint8Array([137, 80, 78, 71])], 'signal.png', { type: 'image/png' }),
    );

    await waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(1));
    expect(drawImage).toHaveBeenCalled();
    expect(onUpdate).toHaveBeenCalledWith(getLocalDateKey(), {
      images: [
        expect.objectContaining({
          id: 'image-test-id',
          name: 'signal.png',
          dataUrl: 'data:image/webp;base64,c21hbGw=',
        }),
      ],
    });
  });

  it('disables uploads at four images and can delete an existing image', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    const today = getLocalDateKey();
    const images = Array.from({ length: 4 }, (_, index) => ({
      id: `image-${index}`,
      name: `shot-${index}.webp`,
      dataUrl: 'data:image/webp;base64,c21hbGw=',
      createdAt: index,
    }));
    const log: DailyLog = { ...createEmptyDailyLog(today, 0), images };

    renderCalendar({ [today]: log }, onUpdate);

    expect(screen.getByRole('button', { name: '上传图片' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '删除图片 shot-0.webp' }));
    expect(onUpdate).toHaveBeenCalledWith(today, { images: images.slice(1) });
  });

  it('shows and toggles todos for the selected calendar day', async () => {
    const user = userEvent.setup();
    const today = getLocalDateKey();
    const onToggleTodo = vi.fn();
    const onOpenTodos = vi.fn();
    const todos: Todo[] = [
      {
        id: 'todo-calendar',
        title: '整理实验记录',
        dueDate: today,
        completedAt: null,
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    renderCalendar({}, vi.fn(), { todos, onToggleTodo, onOpenTodos });

    await user.click(screen.getByRole('button', { name: '整理实验记录' }));
    expect(onToggleTodo).toHaveBeenCalledWith('todo-calendar');
    await user.click(screen.getByRole('button', { name: '管理全部待办' }));
    expect(onOpenTodos).toHaveBeenCalledTimes(1);
  });
});
