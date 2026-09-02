import {
  CalendarBlank,
  Check,
  CheckCircle,
  Circle,
  ListChecks,
  PencilSimple,
  Play,
  Plus,
  Trash,
  X,
} from '@phosphor-icons/react';
import { type FormEvent, useMemo, useState } from 'react';
import type { Todo } from './domain/ctdp';

type TodoPageProps = {
  todos: Todo[];
  todayKey: string;
  canStartFocus: boolean;
  onAdd: (title: string, dueDate: string | null) => void;
  onToggle: (id: string) => void;
  onUpdate: (id: string, title: string, dueDate: string | null) => void;
  onDelete: (id: string) => void;
  onStartFocus: (todo: Todo) => void;
};

type TodoGroup = {
  key: 'today' | 'unscheduled' | 'later';
  title: string;
  caption: string;
  todos: Todo[];
};

export function TodoPage({
  todos,
  todayKey,
  canStartFocus,
  onAdd,
  onToggle,
  onUpdate,
  onDelete,
  onStartFocus,
}: TodoPageProps) {
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(todayKey);
  const [editing, setEditing] = useState<{
    id: string;
    title: string;
    dueDate: string;
  } | null>(null);
  const openTodos = useMemo(() => todos.filter((todo) => !todo.completedAt), [todos]);
  const completedTodos = useMemo(
    () =>
      todos
        .filter((todo) => todo.completedAt)
        .sort((left, right) => (right.completedAt ?? 0) - (left.completedAt ?? 0)),
    [todos],
  );
  const groups = useMemo<TodoGroup[]>(() => {
    const byCreatedAt = (left: Todo, right: Todo) => right.createdAt - left.createdAt;
    const byDueDate = (left: Todo, right: Todo) =>
      (left.dueDate ?? '').localeCompare(right.dueDate ?? '') || byCreatedAt(left, right);

    return [
      {
        key: 'today',
        title: '今天',
        caption: '包括已经到期、但还没有完成的事',
        todos: openTodos
          .filter((todo) => todo.dueDate !== null && todo.dueDate <= todayKey)
          .sort(byDueDate),
      },
      {
        key: 'unscheduled',
        title: '未安排',
        caption: '先记下来，日期可以稍后再定',
        todos: openTodos.filter((todo) => todo.dueDate === null).sort(byCreatedAt),
      },
      {
        key: 'later',
        title: '之后',
        caption: '已经放到未来某一天的事',
        todos: openTodos
          .filter((todo) => todo.dueDate !== null && todo.dueDate > todayKey)
          .sort(byDueDate),
      },
    ];
  }, [openTodos, todayKey]);
  const completedToday = completedTodos.filter(
    (todo) => todo.completedAt && formatDateKey(todo.completedAt) === todayKey,
  ).length;

  function submitTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    onAdd(title, dueDate || null);
    setTitle('');
  }

  function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing?.title.trim()) return;
    onUpdate(editing.id, editing.title, editing.dueDate || null);
    setEditing(null);
  }

  return (
    <section className="section-page todo-page" aria-labelledby="todo-title">
      <div className="page-heading todo-heading">
        <div>
          <p className="eyebrow">Next actions</p>
          <h1 id="todo-title">把下一步写清楚</h1>
          <p>先确定要做什么；真正开始时，把它直接交给专注计时。</p>
        </div>
        <div className="todo-totals" aria-label="待办概览">
          <span><strong>{openTodos.length}</strong> 未完成</span>
          <span><strong>{completedToday}</strong> 今日完成</span>
        </div>
      </div>

      <div className="todo-workspace">
        <aside className="todo-capture section-surface" aria-label="新建待办">
          <div>
            <p className="eyebrow">Capture</p>
            <h2>先记下一件事</h2>
            <p>不需要分类，也不要求马上安排。</p>
          </div>
          <form onSubmit={submitTodo}>
            <label>
              要做的事
              <input
                value={title}
                maxLength={160}
                placeholder="例如：整理下一节实验结果"
                autoComplete="off"
                required
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <label>
              日期（可选）
              <input
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
            </label>
            <button className="primary-button wide" type="submit">
              <Plus size={17} weight="bold" />
              添加待办
            </button>
          </form>
          <button className="quiet-link todo-clear-date" type="button" onClick={() => setDueDate('')}>
            <CalendarBlank size={16} weight="regular" />
            暂时不定日期
          </button>
        </aside>

        <div className="todo-board">
          {openTodos.length ? (
            groups.map((group) => (
              <TodoSection
                key={group.key}
                group={group}
                todayKey={todayKey}
                canStartFocus={canStartFocus}
                editing={editing}
                onEdit={setEditing}
                onCancelEdit={() => setEditing(null)}
                onSubmitEdit={submitEdit}
                onToggle={onToggle}
                onDelete={onDelete}
                onStartFocus={onStartFocus}
              />
            ))
          ) : (
            <div className="todo-empty section-surface">
              <ListChecks size={28} weight="regular" />
              <strong>现在没有未完成的待办</strong>
              <p>写下一件真正需要推进的事，或者让今天保持空白。</p>
            </div>
          )}

          <section className="todo-completed section-surface" aria-labelledby="completed-todos-title">
            <div className="todo-section-heading">
              <div>
                <p className="eyebrow">Archive</p>
                <h2 id="completed-todos-title">已完成</h2>
              </div>
              <span>{completedTodos.length}</span>
            </div>
            {completedTodos.length ? (
              <div className="todo-list">
                {completedTodos.slice(0, 12).map((todo) => (
                  <TodoRow
                    key={todo.id}
                    todo={todo}
                    todayKey={todayKey}
                    canStartFocus={canStartFocus}
                    editing={editing}
                    onEdit={setEditing}
                    onCancelEdit={() => setEditing(null)}
                    onSubmitEdit={submitEdit}
                    onToggle={onToggle}
                    onDelete={onDelete}
                    onStartFocus={onStartFocus}
                  />
                ))}
              </div>
            ) : (
              <p className="todo-section-empty">完成的待办会留在这里。</p>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}

function TodoSection({
  group,
  todayKey,
  canStartFocus,
  editing,
  onEdit,
  onCancelEdit,
  onSubmitEdit,
  onToggle,
  onDelete,
  onStartFocus,
}: {
  group: TodoGroup;
  todayKey: string;
  canStartFocus: boolean;
  editing: { id: string; title: string; dueDate: string } | null;
  onEdit: (todo: { id: string; title: string; dueDate: string }) => void;
  onCancelEdit: () => void;
  onSubmitEdit: (event: FormEvent<HTMLFormElement>) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onStartFocus: (todo: Todo) => void;
}) {
  return (
    <section className="todo-section section-surface" aria-labelledby={`todo-group-${group.key}`}>
      <div className="todo-section-heading">
        <div>
          <p className="eyebrow">{group.key}</p>
          <h2 id={`todo-group-${group.key}`}>{group.title}</h2>
          <p>{group.caption}</p>
        </div>
        <span>{group.todos.length}</span>
      </div>
      {group.todos.length ? (
        <div className="todo-list">
          {group.todos.map((todo) => (
            <TodoRow
              key={todo.id}
              todo={todo}
              todayKey={todayKey}
              canStartFocus={canStartFocus}
              editing={editing}
              onEdit={onEdit}
              onCancelEdit={onCancelEdit}
              onSubmitEdit={onSubmitEdit}
              onToggle={onToggle}
              onDelete={onDelete}
              onStartFocus={onStartFocus}
            />
          ))}
        </div>
      ) : (
        <p className="todo-section-empty">这一组暂时是空的。</p>
      )}
    </section>
  );
}

function TodoRow({
  todo,
  todayKey,
  canStartFocus,
  editing,
  onEdit,
  onCancelEdit,
  onSubmitEdit,
  onToggle,
  onDelete,
  onStartFocus,
}: {
  todo: Todo;
  todayKey: string;
  canStartFocus: boolean;
  editing: { id: string; title: string; dueDate: string } | null;
  onEdit: (todo: { id: string; title: string; dueDate: string }) => void;
  onCancelEdit: () => void;
  onSubmitEdit: (event: FormEvent<HTMLFormElement>) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onStartFocus: (todo: Todo) => void;
}) {
  const isEditing = editing?.id === todo.id;
  const isCompleted = Boolean(todo.completedAt);
  const isOverdue = !isCompleted && todo.dueDate !== null && todo.dueDate < todayKey;

  if (isEditing && editing) {
    return (
      <form className="todo-edit-form" onSubmit={onSubmitEdit}>
        <label>
          待办名称
          <input
            value={editing.title}
            maxLength={160}
            autoFocus
            required
            onChange={(event) => onEdit({ ...editing, title: event.target.value })}
          />
        </label>
        <label>
          日期（可选）
          <input
            type="date"
            value={editing.dueDate}
            onChange={(event) => onEdit({ ...editing, dueDate: event.target.value })}
          />
        </label>
        <div className="todo-edit-actions">
          <button className="event-save-button" type="submit">
            <Check size={15} weight="bold" />
            保存
          </button>
          <button className="event-cancel-button" type="button" onClick={onCancelEdit}>
            <X size={15} weight="bold" />
            取消
          </button>
        </div>
      </form>
    );
  }

  return (
    <article className={`todo-row${isCompleted ? ' is-completed' : ''}`}>
      <button
        className="todo-toggle"
        type="button"
        aria-label={isCompleted ? `恢复待办：${todo.title}` : `完成待办：${todo.title}`}
        onClick={() => onToggle(todo.id)}
      >
        {isCompleted ? <CheckCircle size={21} weight="fill" /> : <Circle size={21} weight="regular" />}
      </button>
      <div className="todo-copy">
        <strong>{todo.title}</strong>
        <span className={isOverdue ? 'is-overdue' : ''}>
          {todo.dueDate ? formatTodoDate(todo.dueDate, todayKey) : '未安排日期'}
        </span>
      </div>
      <div className="todo-row-actions">
        {!isCompleted ? (
          <button
            className="todo-focus-button"
            type="button"
            disabled={!canStartFocus}
            title={canStartFocus ? '用这个待办开始专注' : '已有专注正在进行，或尚未完成初始设置'}
            onClick={() => onStartFocus(todo)}
          >
            <Play size={15} weight="fill" />
            开始专注
          </button>
        ) : null}
        <button
          className="todo-icon-button"
          type="button"
          aria-label={`修改待办：${todo.title}`}
          onClick={() => onEdit({ id: todo.id, title: todo.title, dueDate: todo.dueDate ?? '' })}
        >
          <PencilSimple size={15} weight="regular" />
        </button>
        <button
          className="todo-icon-button is-danger"
          type="button"
          aria-label={`删除待办：${todo.title}`}
          onClick={() => onDelete(todo.id)}
        >
          <Trash size={15} weight="regular" />
        </button>
      </div>
    </article>
  );
}

function formatTodoDate(dateKey: string, todayKey: string) {
  if (dateKey === todayKey) return '今天';
  if (dateKey < todayKey) return `已到期 · ${formatShortDate(dateKey)}`;
  return formatShortDate(dateKey);
}

function formatShortDate(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric', weekday: 'short' }).format(
    new Date(year, month - 1, day),
  );
}

function formatDateKey(timestamp: number) {
  const date = new Date(timestamp);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
