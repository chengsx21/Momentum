import {
  Barbell,
  CalendarCheck,
  CaretLeft,
  CaretRight,
  Check,
  ForkKnife,
  GameController,
  ImageSquare,
  ListChecks,
  NotePencil,
  Timer,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';
import { type ChangeEvent, type CSSProperties, useMemo, useRef, useState } from 'react';
import {
  createEmptyDailyLog,
  getLocalDateKey,
  type DailyImage,
  type DailyLog,
  type DailyLogUpdate,
  type Todo,
} from './domain/ctdp';

const MAX_IMAGES_PER_DAY = 4;
const MAX_SOURCE_IMAGE_BYTES = 20 * 1024 * 1024;
const weekdays = ['一', '二', '三', '四', '五', '六', '日'];

type CheckInCalendarProps = {
  dailyLogs: Record<string, DailyLog>;
  todos: Todo[];
  onUpdate: (date: string, updates: DailyLogUpdate) => void;
  onToggleTodo: (id: string) => void;
  onOpenTodos: () => void;
};

type CalendarDay = {
  date: Date;
  dateKey: string;
  inCurrentMonth: boolean;
};

export function CheckInCalendar({
  dailyLogs,
  todos,
  onUpdate,
  onToggleTodo,
  onOpenTodos,
}: CheckInCalendarProps) {
  const todayKey = getLocalDateKey();
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(parseDateKey(todayKey)));
  const [imageError, setImageError] = useState('');
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const calendarDays = useMemo(() => buildCalendarDays(visibleMonth), [visibleMonth]);
  const selectedLog = dailyLogs[selectedDate] ?? createEmptyDailyLog(selectedDate, 0);
  const monthPrefix = getLocalDateKey(visibleMonth.getTime()).slice(0, 7);
  const monthLogs = Object.values(dailyLogs).filter((log) => log.date.startsWith(monthPrefix));
  const monthFocusMinutes = monthLogs.reduce((total, log) => total + log.focusMinutes, 0);
  const activeDays = monthLogs.filter(hasDailyContent).length;
  const tickCount = countTicks(selectedLog);
  const selectedTodos = todos.filter((todo) => todo.dueDate === selectedDate);
  const selectedCompletedTodos = selectedTodos.filter((todo) => todo.completedAt).length;

  function selectDate(day: CalendarDay) {
    setSelectedDate(day.dateKey);
    setImageError('');
    if (!day.inCurrentMonth) {
      setVisibleMonth(startOfMonth(day.date));
    }
  }

  function moveMonth(offset: number) {
    setVisibleMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() + offset, 1),
    );
  }

  function goToToday() {
    const today = parseDateKey(todayKey);
    setSelectedDate(todayKey);
    setVisibleMonth(startOfMonth(today));
    setImageError('');
  }

  async function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;

    const availableSlots = MAX_IMAGES_PER_DAY - selectedLog.images.length;
    if (availableSlots <= 0) {
      setImageError(`每天最多保存 ${MAX_IMAGES_PER_DAY} 张图片。`);
      return;
    }

    const targetDate = selectedDate;
    const existingImages = selectedLog.images;
    const selectedFiles = files.slice(0, availableSlots);
    setImageError(
      files.length > availableSlots
        ? `每天最多保存 ${MAX_IMAGES_PER_DAY} 张图片，本次只处理前 ${availableSlots} 张。`
        : '',
    );
    setIsProcessingImages(true);

    try {
      const images = await Promise.all(selectedFiles.map(createDailyImage));
      onUpdate(targetDate, { images: [...existingImages, ...images] });
    } catch (error) {
      setImageError(error instanceof Error ? error.message : '图片处理失败，请换一张重试。');
    } finally {
      setIsProcessingImages(false);
    }
  }

  return (
    <section className="calendar-page" aria-labelledby="calendar-title">
      <div className="page-heading calendar-heading">
        <div>
          <p className="eyebrow">Daily check-in</p>
          <h1 id="calendar-title">把一天留下来</h1>
          <p>专注完成会自动计时；生活状态、照片和日结按日期独立保存。</p>
        </div>
        <div className="month-stats" aria-label="本月概览">
          <span>
            <strong>{formatDuration(monthFocusMinutes)}</strong>
            本月专注
          </span>
          <span>
            <strong>{activeDays}</strong>
            有记录的天数
          </span>
        </div>
      </div>

      <div className="calendar-workspace">
        <section className="month-panel" aria-label="月历">
          <div className="month-toolbar">
            <div>
              <p className="eyebrow">Month</p>
              <h2>{formatMonth(visibleMonth)}</h2>
            </div>
            <div className="month-controls">
              <button
                className="icon-button"
                type="button"
                aria-label="上一个月"
                onClick={() => moveMonth(-1)}
              >
                <CaretLeft size={18} weight="bold" />
              </button>
              <button className="today-button" type="button" onClick={goToToday}>
                今天
              </button>
              <button
                className="icon-button"
                type="button"
                aria-label="下一个月"
                onClick={() => moveMonth(1)}
              >
                <CaretRight size={18} weight="bold" />
              </button>
            </div>
          </div>

          <div className="weekday-row" aria-hidden="true">
            {weekdays.map((weekday) => (
              <span key={weekday}>周{weekday}</span>
            ))}
          </div>

          <div className="calendar-grid">
            {calendarDays.map((day) => {
              const log = dailyLogs[day.dateKey];
              const dayTodos = todos.filter((todo) => todo.dueDate === day.dateKey);
              const completedDayTodos = dayTodos.filter((todo) => todo.completedAt).length;
              const score = log ? countTicks(log) : 0;
              const intensity = log
                ? Math.min(1, (score + Math.min(2, log.focusMinutes / 60)) / 10)
                : 0;
              const isSelected = day.dateKey === selectedDate;
              const isToday = day.dateKey === todayKey;

              return (
                <button
                  className={`calendar-day${day.inCurrentMonth ? '' : ' is-outside'}${
                    isSelected ? ' is-selected' : ''
                  }${isToday ? ' is-today' : ''}${log && hasDailyContent(log) ? ' has-data' : ''}${
                    dayTodos.length ? ' has-todos' : ''
                  }`}
                  type="button"
                  key={day.dateKey}
                  aria-pressed={isSelected}
                  aria-label={formatDayAriaLabel(day.date, log, dayTodos)}
                  style={{ '--day-intensity': intensity } as CSSProperties}
                  onClick={() => selectDate(day)}
                >
                  <span className="calendar-day__number">{day.date.getDate()}</span>
                  <span className="calendar-day__detail">
                    {log?.focusMinutes
                      ? formatDurationCompact(log.focusMinutes)
                      : dayTodos.length
                        ? `${completedDayTodos}/${dayTodos.length} 待办`
                        : '—'}
                  </span>
                  <span className="calendar-day__ticks" aria-hidden="true">
                    {Array.from({ length: 8 }).map((_, index) => (
                      <i className={index < score ? 'is-filled' : ''} key={index} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <aside className="daily-editor" aria-label={`${formatSelectedDate(selectedDate)} 日记录`}>
          <div className="daily-editor__heading">
            <div>
              <p className="eyebrow">Selected day</p>
              <h2>{formatSelectedDate(selectedDate)}</h2>
            </div>
            <div
              className="daily-score"
              style={{ '--score-angle': `${(tickCount / 8) * 360}deg` } as CSSProperties}
              aria-label={`今日完成 ${tickCount} / 8 项`}
            >
              <span className="daily-score__dial" aria-hidden="true">
                <span>
                  <strong>{tickCount}</strong>
                  <small>/8</small>
                </span>
              </span>
              <small>DAILY SIGNAL</small>
            </div>
          </div>

          <section className="daily-section calendar-todo-section">
            <div className="daily-section__title">
              <ListChecks size={19} weight="regular" />
              <div>
                <strong>当天待办</strong>
                <span>{selectedCompletedTodos} / {selectedTodos.length} 已完成</span>
              </div>
            </div>
            {selectedTodos.length ? (
              <div className="calendar-todo-list">
                {selectedTodos.slice(0, 5).map((todo) => (
                  <button
                    className={todo.completedAt ? 'is-completed' : ''}
                    type="button"
                    aria-pressed={Boolean(todo.completedAt)}
                    key={todo.id}
                    onClick={() => onToggleTodo(todo.id)}
                  >
                    <span className="tick-box">
                      {todo.completedAt ? <Check size={14} weight="bold" /> : null}
                    </span>
                    <span>{todo.title}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="calendar-todo-empty">这一天还没有安排待办。</p>
            )}
            <button className="quiet-link calendar-todo-manage" type="button" onClick={onOpenTodos}>
              <ListChecks size={16} weight="regular" />
              管理全部待办
            </button>
          </section>

          <section className="daily-section focus-entry">
            <div className="daily-section__title">
              <Timer size={19} weight="regular" />
              <div>
                <strong>专注时间</strong>
                <span>完成专注后自动累加，也可以手动修正</span>
              </div>
            </div>
            <label className="minutes-input">
              分钟
              <input
                type="number"
                min={0}
                max={1440}
                step={5}
                value={selectedLog.focusMinutes}
                onChange={(event) =>
                  onUpdate(selectedDate, { focusMinutes: Number(event.target.value) })
                }
              />
            </label>
            <span className="focus-readable">{formatDuration(selectedLog.focusMinutes)}</span>
          </section>

          <DailyTickGroup
            icon={<ForkKnife size={19} weight="regular" />}
            title="三餐"
            caption={`${countTrue(selectedLog.meals)} / 3`}
          >
            <TickItem
              label="早餐"
              checked={selectedLog.meals.breakfast}
              onChange={() =>
                onUpdate(selectedDate, {
                  meals: { ...selectedLog.meals, breakfast: !selectedLog.meals.breakfast },
                })
              }
            />
            <TickItem
              label="午餐"
              checked={selectedLog.meals.lunch}
              onChange={() =>
                onUpdate(selectedDate, {
                  meals: { ...selectedLog.meals, lunch: !selectedLog.meals.lunch },
                })
              }
            />
            <TickItem
              label="晚餐"
              checked={selectedLog.meals.dinner}
              onChange={() =>
                onUpdate(selectedDate, {
                  meals: { ...selectedLog.meals, dinner: !selectedLog.meals.dinner },
                })
              }
            />
          </DailyTickGroup>

          <DailyTickGroup
            icon={<CalendarCheck size={19} weight="regular" />}
            title="沉浸"
            caption={`${countTrue(selectedLog.immersion)} / 3`}
          >
            <TickItem
              label="上午"
              checked={selectedLog.immersion.morning}
              onChange={() =>
                onUpdate(selectedDate, {
                  immersion: {
                    ...selectedLog.immersion,
                    morning: !selectedLog.immersion.morning,
                  },
                })
              }
            />
            <TickItem
              label="下午"
              checked={selectedLog.immersion.afternoon}
              onChange={() =>
                onUpdate(selectedDate, {
                  immersion: {
                    ...selectedLog.immersion,
                    afternoon: !selectedLog.immersion.afternoon,
                  },
                })
              }
            />
            <TickItem
              label="晚上"
              checked={selectedLog.immersion.evening}
              onChange={() =>
                onUpdate(selectedDate, {
                  immersion: {
                    ...selectedLog.immersion,
                    evening: !selectedLog.immersion.evening,
                  },
                })
              }
            />
          </DailyTickGroup>

          <DailyTickGroup
            icon={<Barbell size={19} weight="regular" />}
            title="身体与娱乐"
            caption={`${Number(selectedLog.workout) + Number(selectedLog.gaming)} / 2`}
          >
            <TickItem
              label="健身"
              checked={selectedLog.workout}
              onChange={() => onUpdate(selectedDate, { workout: !selectedLog.workout })}
            />
            <TickItem
              label="打游戏"
              icon={<GameController size={16} weight="regular" />}
              checked={selectedLog.gaming}
              onChange={() => onUpdate(selectedDate, { gaming: !selectedLog.gaming })}
            />
          </DailyTickGroup>

          <section className="daily-section photo-section">
            <div className="daily-section__title">
              <ImageSquare size={19} weight="regular" />
              <div>
                <strong>当天照片</strong>
                <span>自动压缩后保存在当前浏览器，最多 {MAX_IMAGES_PER_DAY} 张</span>
              </div>
            </div>
            <button
              className="soft-button upload-photo-button"
              type="button"
              disabled={
                isProcessingImages || selectedLog.images.length >= MAX_IMAGES_PER_DAY
              }
              onClick={() => imageInputRef.current?.click()}
            >
              <UploadSimple size={17} weight="bold" />
              {isProcessingImages ? '正在处理图片' : '上传图片'}
            </button>
            <input
              ref={imageInputRef}
              className="sr-only"
              type="file"
              accept="image/*"
              aria-label="选择当天照片"
              multiple
              onChange={handleImageUpload}
            />
            {imageError ? (
              <p className="form-error photo-error" role="alert">
                {imageError}
              </p>
            ) : null}
            {selectedLog.images.length ? (
              <div className="photo-grid">
                {selectedLog.images.map((image) => (
                  <figure key={image.id}>
                    <img src={image.dataUrl} alt={`${formatSelectedDate(selectedDate)} · ${image.name}`} />
                    <button
                      type="button"
                      aria-label={`删除图片 ${image.name}`}
                      onClick={() =>
                        onUpdate(selectedDate, {
                          images: selectedLog.images.filter((item) => item.id !== image.id),
                        })
                      }
                    >
                      <Trash size={15} weight="bold" />
                    </button>
                    <figcaption>{image.name}</figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <div className="photo-empty">
                <ImageSquare size={22} weight="regular" />
                <span>这一天还没有照片</span>
              </div>
            )}
          </section>

          <section className="daily-section notes-section">
            <div className="daily-section__title">
              <NotePencil size={19} weight="regular" />
              <div>
                <strong>日结</strong>
                <span>只属于这一天的文字备注</span>
              </div>
            </div>
            <label>
              今天想留下什么
              <textarea
                rows={6}
                value={selectedLog.notes}
                placeholder="今天在哪一刻进入了状态？什么值得明天继续？"
                onChange={(event) => onUpdate(selectedDate, { notes: event.target.value })}
              />
            </label>
          </section>

          <p className="autosave-note" aria-live="polite">
            <span />
            自动保存到本机，并包含在 JSON 备份中
          </p>
        </aside>
      </div>
    </section>
  );
}

function DailyTickGroup({
  icon,
  title,
  caption,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  caption: string;
  children: React.ReactNode;
}) {
  return (
    <section className="daily-section tick-section">
      <div className="daily-section__title">
        {icon}
        <div>
          <strong>{title}</strong>
          <span>{caption}</span>
        </div>
      </div>
      <div className="tick-grid">{children}</div>
    </section>
  );
}

function TickItem({
  label,
  checked,
  onChange,
  icon,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <button
      className={`tick-item${checked ? ' is-checked' : ''}`}
      type="button"
      aria-pressed={checked}
      onClick={onChange}
    >
      <span className="tick-box">
        {checked ? <Check size={15} weight="bold" /> : null}
      </span>
      <span>{label}</span>
      {icon ? <span className="tick-item__icon">{icon}</span> : null}
    </button>
  );
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function buildCalendarDays(month: Date): CalendarDay[] {
  const firstDay = startOfMonth(month);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(firstDay.getFullYear(), firstDay.getMonth(), 1 - mondayOffset);

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index);
    return {
      date,
      dateKey: getLocalDateKey(date.getTime()),
      inCurrentMonth: date.getMonth() === month.getMonth(),
    };
  });
}

function countTicks(log: DailyLog): number {
  return (
    countTrue(log.meals) +
    countTrue(log.immersion) +
    Number(log.workout) +
    Number(log.gaming)
  );
}

function countTrue(values: Record<string, boolean>): number {
  return Object.values(values).filter(Boolean).length;
}

function hasDailyContent(log: DailyLog): boolean {
  return (
    log.focusMinutes > 0 ||
    countTicks(log) > 0 ||
    Boolean(log.notes.trim()) ||
    log.images.length > 0
  );
}

function formatMonth(date: Date): string {
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long' }).format(date);
}

function formatSelectedDate(dateKey: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(parseDateKey(dateKey));
}

function formatDayAriaLabel(date: Date, log: DailyLog | undefined, todos: Todo[]): string {
  const dateLabel = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(date);

  const todoSummary = todos.length
    ? `，待办 ${todos.filter((todo) => todo.completedAt).length} / ${todos.length}`
    : '';

  if (!log || !hasDailyContent(log)) {
    return `${dateLabel}，没有打卡记录${todoSummary}`;
  }

  return `${dateLabel}，专注 ${formatDuration(log.focusMinutes)}，完成 ${countTicks(log)} 个 tick${todoSummary}`;
}

function formatDuration(minutes: number): string {
  const safeMinutes = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safeMinutes / 60);
  const remainder = safeMinutes % 60;
  if (!hours) return `${remainder} 分钟`;
  if (!remainder) return `${hours} 小时`;
  return `${hours} 小时 ${remainder} 分钟`;
}

function formatDurationCompact(minutes: number): string {
  const safeMinutes = Math.max(0, Math.round(minutes));
  if (safeMinutes < 60) return `${safeMinutes}m`;
  const hours = Math.floor(safeMinutes / 60);
  const remainder = safeMinutes % 60;
  return remainder ? `${hours}h${remainder}` : `${hours}h`;
}

async function createDailyImage(file: File): Promise<DailyImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`${file.name} 不是可识别的图片文件。`);
  }
  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    throw new Error(`${file.name} 超过 20 MB，请先缩小后再上传。`);
  }

  const image = await loadImage(file);
  const maxSide = 1024;
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('当前浏览器无法处理图片。');
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  let quality = 0.82;
  let dataUrl = canvas.toDataURL('image/webp', quality);
  while (dataUrl.length > 320_000 && quality > 0.42) {
    quality -= 0.08;
    dataUrl = canvas.toDataURL('image/webp', quality);
  }

  if (dataUrl.length > 480_000) {
    throw new Error(`${file.name} 压缩后仍然过大，请换一张尺寸更小的图片。`);
  }

  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `image-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    dataUrl,
    createdAt: Date.now(),
  };
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`${file.name} 无法读取，请换一张图片。`));
    };
    image.src = url;
  });
}
