import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

describe('visual token contrast', () => {
  it('keeps small light-theme telemetry colors at WCAG AA contrast', () => {
    const tokens = parseTokens(extractBlock(':root'));

    for (const name of ['--muted', '--faint', '--spark', '--accent-ink', '--danger']) {
      expect(contrast(tokens[name], tokens['--bg']), name).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps small dark-theme telemetry colors at WCAG AA contrast', () => {
    const tokens = {
      ...parseTokens(extractBlock(':root')),
      ...parseTokens(extractBlock(':root[data-theme="dark"]')),
    };

    for (const name of ['--muted', '--faint', '--spark', '--accent', '--accent-ink', '--danger']) {
      expect(contrast(tokens[name], tokens['--bg']), name).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the tab focus indicator inside the fixed tab bounds', () => {
    const focusRule = extractBlock('.primary-tabs button:focus-visible');

    expect(focusRule).toMatch(/outline:\s*0;/);
    expect(focusRule).toMatch(/box-shadow:\s*inset\b/);
  });
});

function extractBlock(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\n\\}`));
  if (!match) throw new Error(`Missing CSS block: ${selector}`);
  return match[1];
}

function parseTokens(block: string) {
  return Object.fromEntries(
    Array.from(block.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/gi), (match) => [
      match[1],
      match[2],
    ]),
  );
}

function contrast(foreground: string, background: string) {
  const foregroundLuminosity = luminosity(foreground);
  const backgroundLuminosity = luminosity(background);
  const lighter = Math.max(foregroundLuminosity, backgroundLuminosity);
  const darker = Math.min(foregroundLuminosity, backgroundLuminosity);
  return (lighter + 0.05) / (darker + 0.05);
}

function luminosity(hex: string) {
  if (!hex) throw new Error('Missing color token');
  const channels = [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16) / 255);
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
