// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MusicPlayer } from './musicPlayer';

const playlistKey = 'momentum.music.playlistUrl.v1';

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
});

afterEach(() => cleanup());

describe('MusicPlayer interactions', () => {
  it('loads, persists, collapses, restores, and clears a playlist', async () => {
    const user = userEvent.setup();
    render(<MusicPlayer />);

    const input = screen.getByRole('textbox', { name: '网易云歌单 URL' });
    await user.type(input, '13579');
    await user.click(screen.getByRole('button', { name: '载入' }));

    const frame = screen.getByTitle('网易云音乐歌单播放器');
    expect(frame).toHaveAttribute(
      'src',
      'https://music.163.com/outchain/player?type=0&id=13579&auto=0&height=430',
    );
    await waitFor(() => expect(window.localStorage.getItem(playlistKey)).toBe('13579'));

    await user.click(screen.getByRole('button', { name: '收起' }));
    expect(screen.queryByTitle('网易云音乐歌单播放器')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '显示' }));
    expect(screen.getByTitle('网易云音乐歌单播放器')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '清除' }));
    expect(screen.queryByTitle('网易云音乐歌单播放器')).not.toBeInTheDocument();
    expect(input).toHaveValue('');
    await waitFor(() => expect(window.localStorage.getItem(playlistKey)).toBeNull());
  });

  it('shows a useful error and clears it when editing resumes', async () => {
    const user = userEvent.setup();
    render(<MusicPlayer />);

    const input = screen.getByRole('textbox', { name: '网易云歌单 URL' });
    await user.type(input, 'https://example.com/not-a-playlist');
    await user.click(screen.getByRole('button', { name: '载入' }));
    expect(screen.getByText('请输入网易云歌单链接或歌单 ID。')).toBeInTheDocument();

    await user.type(input, '1');
    expect(screen.queryByText('请输入网易云歌单链接或歌单 ID。')).not.toBeInTheDocument();
  });
});
