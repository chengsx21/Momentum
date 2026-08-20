// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { createInitialState } from './domain/ctdp';

const storageKey = 'momentum.ctdp.state.v3';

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
    value: vi.fn().mockReturnValue({ matches: false }),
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
      settings: { ...initial.settings, setupComplete: true, sacredSeat: 'Desk ready' },
    }),
  );
});

afterEach(() => cleanup());

describe('Momentum accessibility', () => {
  it('has no automatically detectable violations in the main workspace', async () => {
    render(<App />);

    const results = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(formatViolations(results.violations)).toEqual([]);
  });

  it('keeps the command palette labelled, focusable, and violation-free', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /快捷操作/ }));
    await waitFor(() => expect(screen.getByPlaceholderText('搜索页面或操作…')).toHaveFocus());

    const results = await axe.run(screen.getByRole('dialog'), {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(formatViolations(results.violations)).toEqual([]);
  });
});

function formatViolations(violations: axe.Result[]) {
  return violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.map((node) => node.target.join(' ')),
  }));
}
