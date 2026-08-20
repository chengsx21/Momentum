import { describe, expect, it } from 'vitest';
import { parseNetEasePlaylistUrl } from './musicPlayer';

describe('parseNetEasePlaylistUrl', () => {
  it('extracts playlist ids from common NetEase playlist URLs', () => {
    expect(parseNetEasePlaylistUrl('https://music.163.com/#/playlist?id=123456789')).toEqual({
      ok: true,
      playlistId: '123456789',
    });
    expect(parseNetEasePlaylistUrl('https://music.163.com/playlist?id=987654321&userid=12')).toEqual({
      ok: true,
      playlistId: '987654321',
    });
    expect(
      parseNetEasePlaylistUrl('https://music.163.com/outchain/player?type=0&id=24680&auto=0'),
    ).toEqual({
      ok: true,
      playlistId: '24680',
    });
  });

  it('accepts a raw numeric playlist id', () => {
    expect(parseNetEasePlaylistUrl('  13579  ')).toEqual({
      ok: true,
      playlistId: '13579',
    });
  });

  it('rejects non-playlist NetEase URLs', () => {
    expect(parseNetEasePlaylistUrl('https://music.163.com/#/song?id=123456')).toEqual({
      ok: false,
      error: '请输入网易云歌单链接或歌单 ID。',
    });
  });
});
