import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

describe('viewport layout', () => {
  it('does not stretch the header when the active panel is shorter than the viewport', () => {
    const appShell = extractBlock('.app-shell');

    expect(appShell).toMatch(/display:\s*grid;/);
    expect(appShell).toMatch(/align-content:\s*start;/);
  });
});

function extractBlock(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\n\\}`));
  if (!match) throw new Error(`Missing CSS block: ${selector}`);
  return match[1];
}
