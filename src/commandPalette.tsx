import {
  ArrowRight,
  Command as CommandIcon,
  MagnifyingGlass,
  X,
} from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';

export type CommandItem = {
  id: string;
  label: string;
  detail: string;
  section: string;
  shortcut?: string;
  keywords?: string;
  icon: typeof CommandIcon;
  action: () => void;
};

type CommandPaletteProps = {
  open: boolean;
  items: CommandItem[];
  onClose: () => void;
};

export function filterCommandItems(items: CommandItem[], query: string) {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) return items;

  return items.filter((item) =>
    normalize(`${item.label} ${item.detail} ${item.section} ${item.keywords ?? ''}`).includes(
      normalizedQuery,
    ),
  );
}

export function CommandPalette({ open, items, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const paletteRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const filteredItems = useMemo(() => filterCommandItems(items, query), [items, query]);

  useEffect(() => {
    if (!open) return;

    setQuery('');
    setActiveIndex(0);
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    document.documentElement.dataset.commandPalette = 'open';
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());

    return () => {
      window.cancelAnimationFrame(frame);
      delete document.documentElement.dataset.commandPalette;
      previousFocusRef.current?.focus();
    };
  }, [open]);

  useEffect(() => {
    setActiveIndex((current) => Math.min(current, Math.max(0, filteredItems.length - 1)));
  }, [filteredItems.length]);

  useEffect(() => {
    if (!open) return;
    document.getElementById(filteredItems[activeIndex]?.id ?? '')?.scrollIntoView({
      block: 'nearest',
    });
  }, [activeIndex, filteredItems, open]);

  if (!open) return null;

  function runCommand(item: CommandItem) {
    item.action();
    onClose();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key === 'Tab') {
      const focusable = Array.from(
        paletteRef.current?.querySelectorAll<HTMLElement>('input, button, [tabindex]:not([tabindex="-1"])') ?? [],
      );
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function handleSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && filteredItems.length) {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % filteredItems.length);
      return;
    }

    if (event.key === 'ArrowUp' && filteredItems.length) {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + filteredItems.length) % filteredItems.length);
      return;
    }

    if (event.key === 'Enter' && filteredItems[activeIndex]) {
      event.preventDefault();
      runCommand(filteredItems[activeIndex]);
    }
  }

  return (
    <div
      className="command-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={paletteRef}
        id="momentum-command-palette"
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-labelledby="command-palette-title"
        onKeyDown={handleKeyDown}
      >
        <div className="command-palette__topline" aria-hidden="true">
          <span>MN / COMMAND BUS</span>
          <span>READY</span>
        </div>

        <div className="command-search">
          <MagnifyingGlass size={20} weight="regular" />
          <span className="sr-only" id="command-palette-title">
            Momentum 快捷操作
          </span>
          <input
            ref={inputRef}
            id="command-search-input"
            value={query}
            type="search"
            aria-label="搜索快捷操作"
            autoComplete="off"
            spellCheck={false}
            placeholder="搜索页面或操作…"
            aria-controls="command-results"
            aria-activedescendant={filteredItems[activeIndex]?.id}
            onKeyDown={handleSearchKeyDown}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
          />
          <button
            type="button"
            aria-label="关闭快捷操作"
            onClick={onClose}
          >
            <X size={17} weight="bold" />
          </button>
        </div>

        <div
          className="command-results"
          id="command-results"
          role="listbox"
          aria-label="快捷操作结果"
        >
          {filteredItems.length ? (
            filteredItems.map((item, index) => {
              const Icon = item.icon;
              const selected = index === activeIndex;
              return (
                <button
                  id={item.id}
                  className={selected ? 'is-selected' : ''}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  key={item.id}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => runCommand(item)}
                >
                  <span className="command-result__icon">
                    <Icon size={18} weight={selected ? 'fill' : 'regular'} />
                  </span>
                  <span className="command-result__copy">
                    <strong>{item.label}</strong>
                    <small>{item.detail}</small>
                  </span>
                  <span className="command-result__meta">
                    <small>{item.section}</small>
                    {item.shortcut ? <kbd>{item.shortcut}</kbd> : <ArrowRight size={15} />}
                  </span>
                </button>
              );
            })
          ) : (
            <div className="command-empty">
              <CommandIcon size={21} weight="regular" />
              <strong>没有匹配的操作</strong>
              <span>换一个关键词试试</span>
            </div>
          )}
        </div>

        <div className="command-palette__footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
          <span><kbd>↵</kbd> 执行</span>
          <span><kbd>esc</kbd> 关闭</span>
        </div>
      </div>
    </div>
  );
}

function normalize(value: string) {
  return value.toLocaleLowerCase('zh-CN').replace(/\s+/g, ' ').trim();
}
