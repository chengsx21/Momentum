import { describe, expect, it, vi } from 'vitest';
import { House, Moon } from '@phosphor-icons/react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CommandPalette, filterCommandItems, type CommandItem } from './commandPalette';

const items: CommandItem[] = [
  {
    id: 'focus',
    label: '前往专注',
    detail: '打开计时与片段入口',
    section: '页面',
    keywords: 'timer focus',
    icon: House,
    action: vi.fn(),
  },
  {
    id: 'theme',
    label: '切换深色模式',
    detail: '改变当前界面主题',
    section: '系统',
    keywords: 'dark appearance',
    icon: Moon,
    action: vi.fn(),
  },
];

describe('filterCommandItems', () => {
  it('returns every command for an empty query', () => {
    expect(filterCommandItems(items, '')).toEqual(items);
  });

  it('matches labels, descriptions, sections, and hidden keywords', () => {
    expect(filterCommandItems(items, '专注')).toEqual([items[0]]);
    expect(filterCommandItems(items, '系统')).toEqual([items[1]]);
    expect(filterCommandItems(items, 'dark')).toEqual([items[1]]);
  });

  it('normalizes whitespace and case', () => {
    expect(filterCommandItems(items, '  TIMER  ')).toEqual([items[0]]);
  });

  it('renders an accessible dialog and listbox when open', () => {
    const html = renderToStaticMarkup(
      createElement(CommandPalette, { open: true, items, onClose: vi.fn() }),
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('role="listbox"');
    expect(html).toContain('前往专注');
  });
});
