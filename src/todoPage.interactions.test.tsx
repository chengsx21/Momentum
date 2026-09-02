// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Todo } from './domain/ctdp';
import { TodoPage } from './todoPage';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const today = '2026-09-02';
const todo: Todo = {
  id: 'todo-1',
  title: '整理实验记录',
  dueDate: today,
  completedAt: null,
  createdAt: 1,
  updatedAt: 1,
};

function renderTodoPage(todos: Todo[] = []) {
  const handlers = {
    onAdd: vi.fn(),
    onToggle: vi.fn(),
    onUpdate: vi.fn(),
    onDelete: vi.fn(),
    onStartFocus: vi.fn(),
  };
  render(
    <TodoPage
      todos={todos}
      todayKey={today}
      canStartFocus
      {...handlers}
    />,
  );
  return handlers;
}

describe('TodoPage interactions', () => {
  it('adds a dated todo from the capture form', async () => {
    const user = userEvent.setup();
    const { onAdd } = renderTodoPage();

    await user.type(screen.getByRole('textbox', { name: '要做的事' }), '整理下一节结果');
    await user.click(screen.getByRole('button', { name: '添加待办' }));

    expect(onAdd).toHaveBeenCalledWith('整理下一节结果', today);
  });

  it('toggles, edits, and starts focus from a todo', async () => {
    const user = userEvent.setup();
    const { onToggle, onUpdate, onStartFocus } = renderTodoPage([todo]);

    await user.click(screen.getByRole('button', { name: '完成待办：整理实验记录' }));
    expect(onToggle).toHaveBeenCalledWith('todo-1');

    await user.click(screen.getByRole('button', { name: '开始专注' }));
    expect(onStartFocus).toHaveBeenCalledWith(todo);

    await user.click(screen.getByRole('button', { name: '修改待办：整理实验记录' }));
    const title = screen.getByRole('textbox', { name: '待办名称' });
    await user.clear(title);
    await user.type(title, '整理完整实验记录');
    await user.click(screen.getByRole('button', { name: '保存' }));

    expect(onUpdate).toHaveBeenCalledWith('todo-1', '整理完整实验记录', today);
  });
});
