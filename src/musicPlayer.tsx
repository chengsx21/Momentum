import { ArrowSquareOut, Disc, Link, MusicNotes, Pause, Play } from '@phosphor-icons/react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';

const PLAYER_STORAGE_KEY = 'momentum.music.playlistUrl.v1';
const PLAYLIST_ERROR = '请输入网易云歌单链接或歌单 ID。';

export type PlaylistParseResult =
  | {
      ok: true;
      playlistId: string;
    }
  | {
      ok: false;
      error: string;
    };

export function parseNetEasePlaylistUrl(value: string): PlaylistParseResult {
  const input = value.trim();

  if (/^\d+$/.test(input)) {
    return { ok: true, playlistId: input };
  }

  let parsed: URL;

  try {
    parsed = new URL(input);
  } catch {
    return { ok: false, error: PLAYLIST_ERROR };
  }

  if (!parsed.hostname.endsWith('music.163.com')) {
    return { ok: false, error: PLAYLIST_ERROR };
  }

  const hashQuery = parsed.hash.includes('?') ? parsed.hash.slice(parsed.hash.indexOf('?') + 1) : '';
  const hashParams = new URLSearchParams(hashQuery);
  const id = parsed.searchParams.get('id') ?? hashParams.get('id');
  const isPlaylist =
    parsed.pathname.includes('/playlist') ||
    parsed.pathname.includes('/outchain/player') ||
    parsed.hash.includes('/playlist');

  if (!isPlaylist || !id || !/^\d+$/.test(id)) {
    return { ok: false, error: PLAYLIST_ERROR };
  }

  return { ok: true, playlistId: id };
}

function loadStoredPlaylistUrl(): string {
  if (typeof window === 'undefined') {
    return '';
  }

  return window.localStorage.getItem(PLAYER_STORAGE_KEY) ?? '';
}

function savePlaylistUrl(value: string): void {
  if (typeof window === 'undefined') {
    return;
  }

  if (value) {
    window.localStorage.setItem(PLAYER_STORAGE_KEY, value);
  } else {
    window.localStorage.removeItem(PLAYER_STORAGE_KEY);
  }
}

export function MusicPlayer() {
  const [playlistUrl, setPlaylistUrl] = useState(loadStoredPlaylistUrl);
  const [draftUrl, setDraftUrl] = useState(() => playlistUrl);
  const [isLoaded, setIsLoaded] = useState(Boolean(playlistUrl));
  const [formError, setFormError] = useState('');
  const parsed = useMemo(() => parseNetEasePlaylistUrl(playlistUrl), [playlistUrl]);
  const playerUrl = parsed.ok
    ? `https://music.163.com/outchain/player?type=0&id=${parsed.playlistId}&auto=0&height=430`
    : '';

  useEffect(() => {
    savePlaylistUrl(playlistUrl);
  }, [playlistUrl]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validation = parseNetEasePlaylistUrl(draftUrl);
    if (!validation.ok) {
      setFormError(validation.error);
      return;
    }

    setFormError('');
    setPlaylistUrl(draftUrl.trim());
    setIsLoaded(true);
  }

  function clearPlaylist() {
    setPlaylistUrl('');
    setDraftUrl('');
    setIsLoaded(false);
    setFormError('');
  }

  return (
    <section className="music-panel" aria-label="音乐播放器">
      <div className="music-panel__header">
        <span className="music-panel__icon">
          <MusicNotes size={18} weight="regular" />
        </span>
        <div>
          <p className="eyebrow">Music</p>
          <strong>专注歌单</strong>
        </div>
      </div>

      <form className="music-form" onSubmit={handleSubmit}>
        <label>
          网易云歌单 URL
          <input
            value={draftUrl}
            onChange={(event) => {
              setDraftUrl(event.target.value);
              if (formError) setFormError('');
            }}
            placeholder="粘贴 playlist 链接或歌单 ID"
            inputMode="url"
          />
        </label>
        <button className="soft-button" type="submit">
          <Link size={17} weight="regular" />
          载入
        </button>
      </form>

      {formError ? <p className="form-error">{formError}</p> : null}

      {parsed.ok && isLoaded ? (
        <div className="music-frame">
          <iframe
            title="网易云音乐歌单播放器"
            src={playerUrl}
            width="100%"
            height="450"
            frameBorder="0"
            allow="autoplay; encrypted-media"
          />
        </div>
      ) : (
        <div className="music-empty">
          <Disc size={22} weight="regular" />
          <strong>还没有歌单</strong>
          <p>粘贴网易云歌单链接后，会在这里播放外链播放器。</p>
        </div>
      )}

      <div className="music-actions">
        <button
          className="quiet-button"
          type="button"
          disabled={!parsed.ok}
          onClick={() => setIsLoaded((current) => !current)}
        >
          {isLoaded ? <Pause size={16} weight="fill" /> : <Play size={16} weight="fill" />}
          {isLoaded ? '收起' : '显示'}
        </button>
        {parsed.ok ? (
          <a
            className="quiet-link"
            href={`https://music.163.com/#/playlist?id=${parsed.playlistId}`}
            target="_blank"
            rel="noreferrer"
          >
            <ArrowSquareOut size={16} weight="regular" />
            打开网易云
          </a>
        ) : null}
        <button className="danger-link" type="button" disabled={!playlistUrl} onClick={clearPlaylist}>
          清除
        </button>
      </div>
    </section>
  );
}
