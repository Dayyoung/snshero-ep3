import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Disc3, Music2, Pause, Play, Share2, ShieldCheck, SkipBack, SkipForward, Volume2 } from 'lucide-react';
import { type OstTrackMeta, SNSHERO_OST_ALBUM } from '../ostCatalog';
import { shareOstAlbumTrack } from '../shareBridge';
import type { QuestLang } from '../types';
import {
  QuestOverlayClose,
  QuestOverlayPanel,
  overlayPrimary,
  overlaySecondary,
  overlaySection,
} from './QuestOverlayPanel';

interface OstAlbumModalProps {
  lang: QuestLang;
  onClose: () => void;
  onPreviewActiveChange?: (active: boolean) => void;
}

function fmtSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const OstAlbumModal: React.FC<OstAlbumModalProps> = ({
  lang,
  onClose,
  onPreviewActiveChange,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.7);
  const [shareStatus, setShareStatus] = useState<'idle' | 'shared' | 'copied'>('idle');
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const playingIdRef = useRef<string | null>(playingId);
  playingIdRef.current = playingId;
  const onPreviewActiveChangeRef = useRef(onPreviewActiveChange);
  onPreviewActiveChangeRef.current = onPreviewActiveChange;

  useEffect(() => {
    const el = new Audio();
    el.volume = volume;
    audioElRef.current = el;

    const onTime = () => setCurrentTime(Number.isFinite(el.currentTime) ? el.currentTime : 0);
    const onDur = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    };
    const onError = () => {
      playingIdRef.current = null;
      setPlayingId(null);
      onPreviewActiveChangeRef.current?.(false);
    };
    const onEnded = () => {
      const cur = playingIdRef.current;
      if (!cur) return;
      const idx = SNSHERO_OST_ALBUM.findIndex((t) => t.id === cur);
      const next = SNSHERO_OST_ALBUM[(idx + 1) % SNSHERO_OST_ALBUM.length];
      if (!next) {
        playingIdRef.current = null;
        setPlayingId(null);
        onPreviewActiveChangeRef.current?.(false);
        return;
      }
      playingIdRef.current = next.id;
      setPlayingId(next.id);
      el.src = next.url;
      el.currentTime = 0;
      setCurrentTime(0);
      setDuration(next.durationSec);
      el.play().catch(() => {
        playingIdRef.current = null;
        setPlayingId(null);
        onPreviewActiveChangeRef.current?.(false);
      });
    };

    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onDur);
    el.addEventListener('error', onError);
    el.addEventListener('ended', onEnded);

    return () => {
      el.pause();
      el.src = '';
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onDur);
      el.removeEventListener('error', onError);
      el.removeEventListener('ended', onEnded);
      onPreviewActiveChangeRef.current?.(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.volume = volume;
    }
  }, [volume]);

  const playTrack = (track: OstTrackMeta) => {
    const el = audioElRef.current;
    if (!el) return;
    el.src = track.url;
    el.currentTime = 0;
    setCurrentTime(0);
    setDuration(track.durationSec);
    onPreviewActiveChange?.(true);
    setPlayingId(track.id);
    el.play().catch(() => {
      setPlayingId(null);
      onPreviewActiveChange?.(false);
    });
  };

  const handleToggleTrack = (track: OstTrackMeta) => {
    const el = audioElRef.current;
    if (!el) return;
    if (playingId === track.id) {
      el.pause();
      setPlayingId(null);
      onPreviewActiveChange?.(false);
      return;
    }
    playTrack(track);
  };

  const handleStepTrack = (delta: -1 | 1) => {
    if (SNSHERO_OST_ALBUM.length === 0) return;
    const curIdx = playingId ? SNSHERO_OST_ALBUM.findIndex((t) => t.id === playingId) : -1;
    const nextIdx = curIdx < 0 ? 0 : (curIdx + delta + SNSHERO_OST_ALBUM.length) % SNSHERO_OST_ALBUM.length;
    const nextTrack = SNSHERO_OST_ALBUM[nextIdx];
    if (nextTrack) playTrack(nextTrack);
  };

  const handleSeek = (sec: number) => {
    const el = audioElRef.current;
    if (!el || !Number.isFinite(sec)) return;
    el.currentTime = sec;
    setCurrentTime(sec);
  };

  const activeMeta = SNSHERO_OST_ALBUM.find((t) => t.id === playingId) || null;

  return (
    <div
      data-testid="ost-album-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/55 p-3 font-mono sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <QuestOverlayPanel
        labelledBy={titleId}
        onDismiss={onClose}
        className="flex max-h-[90dvh] max-w-2xl flex-col"
      >
        <QuestOverlayClose
          testId="ost-close-btn"
          onClick={onClose}
          label={isKo ? '닫기' : 'Close'}
        />
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ded3c7] px-4 py-3 pr-14 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Disc3
              className={`h-6 w-6 shrink-0 text-[#704c24] ${playingId ? 'animate-spin motion-reduce:animate-none' : ''}`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 id={titleId} className="text-sm leading-snug font-extrabold text-[#241c17] sm:text-base">
                {isKo
                  ? `SNSHero 공식 오리지널 사운드트랙 (${SNSHERO_OST_ALBUM.length} Tracks)`
                  : `SNSHero Official Original Soundtrack (${SNSHERO_OST_ALBUM.length} Tracks)`}
              </h2>
              <p className="text-[11px] text-[#574b42]">
                {isKo
                  ? '게임 BGM + 메인/엔딩 MR + 캐롤 2곡 + 타워 전투 OST 4곡'
                  : 'Game BGM + Main/Ending MRs + 2 Carols + 4 Tower Battle OSTs'}
              </p>
            </div>
          </div>
        </div>

        {/* Review Notice + Volume Control */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ded3c7] bg-[#f5eee3] px-4 py-2 text-[11px] sm:px-5">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#286044]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isKo
                ? '전 지역·보스전 인게임 사운드트랙 적용 완료'
                : 'Applied across all zones & bosses in-game'}
            </span>
          </span>
          <div className="flex items-center gap-2">
            <label className="flex min-h-[44px] items-center gap-2 text-[#574b42]">
              <Volume2 className="h-4 w-4 text-[#704c24]" aria-hidden="true" />
              <input
                type="range"
                aria-label={isKo ? '음량 조절' : 'Volume'}
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-24 accent-[#a12f35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35]"
              />
            </label>
            <button
              type="button"
              data-testid="ost-share-btn"
              onClick={async () => {
                const activeTrack = playingId
                  ? SNSHERO_OST_ALBUM.find((t) => t.id === playingId) || null
                  : null;
                const res = await shareOstAlbumTrack({
                  trackTitle: activeTrack ? (isKo ? activeTrack.titleKo : activeTrack.titleEn) : null,
                  trackId: activeTrack?.id || null,
                  lang,
                });
                if (res === 'shared' || res === 'copied') {
                  setShareStatus(res);
                  window.setTimeout(() => setShareStatus('idle'), 2600);
                }
              }}
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 rounded-sm border border-[#9c7432] bg-[#efe3ce] px-2.5 text-[11px] font-extrabold text-[#704c24] hover:bg-[#e6d5b8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c7432]"
            >
              {shareStatus === 'idle' ? (
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5 text-[#365f4d]" aria-hidden="true" />
              )}
              <span>
                {shareStatus === 'copied'
                  ? isKo
                    ? '복사됨'
                    : 'Copied'
                  : shareStatus === 'shared'
                    ? isKo
                      ? '공유됨'
                      : 'Shared'
                    : isKo
                      ? '공유'
                      : 'Share'}
              </span>
            </button>
          </div>
        </div>

        {/* Tracklist */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
          <div className="flex flex-col gap-2">
            {SNSHERO_OST_ALBUM.map((t) => {
              const isPlaying = playingId === t.id;
              return (
                <div
                  key={t.id}
                  data-testid={`ost-track-${t.trackNo}`}
                  className={`flex items-center justify-between gap-3 border p-2.5 transition-colors ${
                    isPlaying
                      ? 'border-[#a12f35] bg-[#f8ebe7]'
                      : `${overlaySection} hover:bg-[#efe5d8]`
                  }`}
                >
                  <button
                    type="button"
                    data-testid={`ost-play-${t.trackNo}`}
                    aria-pressed={isPlaying}
                    onClick={() => handleToggleTrack(t)}
                    className={`${isPlaying ? overlayPrimary : overlaySecondary} grid h-11 w-11 shrink-0 place-items-center px-0`}
                    aria-label={isPlaying ? (isKo ? `${t.titleKo} 일시정지` : `Pause ${t.titleEn}`) : isKo ? `${t.titleKo} 재생` : `Play ${t.titleEn}`}
                  >
                    {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold text-[#704c24] tabular-nums">#{t.trackNo}</span>
                      <span className="line-clamp-2 text-xs leading-snug font-extrabold text-[#241c17]">
                        {isKo ? t.titleKo : t.titleEn}
                      </span>
                      <span
                        className={`rounded-sm border px-1.5 py-0.5 text-[9px] font-bold ${
                          t.source === 'flow_music_vocal'
                            ? 'border-[#a12f35] bg-[#fceae9] text-[#8e282d]'
                            : t.source === 'vocal_removed_mr'
                              ? 'border-[#365f4d] bg-[#eaf3ee] text-[#286044]'
                              : 'border-[#cfc3b5] bg-[#faf7f0] text-[#704c24]'
                        }`}
                      >
                        {t.source === 'flow_music_vocal'
                          ? isKo
                            ? '캐롤 보컬'
                            : 'VOCAL CAROL'
                          : t.source === 'vocal_removed_mr'
                            ? isKo
                              ? '인스트루멘탈 MR'
                              : 'INSTRUMENTAL MR'
                            : isKo
                              ? '오리지널 BGM'
                              : 'ORIGINAL BGM'}
                      </span>
                    </div>
                    <div className="mt-1 space-y-0.5 text-[10px] leading-snug text-[#574b42]">
                      <div className="font-bold text-[#241c17]">
                        {isKo ? `${t.characterKo} (${t.roleKo})` : `${t.characterEn} (${t.roleEn})`}
                      </div>
                      <div className="text-[#66574a]">{isKo ? t.cueKo : t.cueEn}</div>
                    </div>
                    {(t.lyricsKo || t.lyricsEn) && isPlaying && (
                      <div className="mt-2 whitespace-pre-line rounded-sm border border-[#ded3c7] bg-[#fdfaf2] p-2 text-[10px] leading-relaxed text-[#3a3128]">
                        {isKo ? t.lyricsKo : t.lyricsEn}
                      </div>
                    )}
                  </div>

                  <div className="shrink-0 text-right text-[11px] font-bold text-[#574b42] tabular-nums">
                    {fmtSec(t.durationSec)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Now Playing Footer */}
        <div className="flex flex-col gap-2 border-t border-[#ded3c7] bg-[#f5eee3] px-4 py-2.5 text-[11px] text-[#574b42] sm:px-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 truncate" role="status" aria-live="polite">
              <Music2 className="h-4 w-4 shrink-0 text-[#a12f35]" aria-hidden="true" />
              <span className="truncate font-bold tabular-nums text-[#241c17]">
                {activeMeta
                  ? `${isKo ? activeMeta.titleKo : activeMeta.titleEn} (${fmtSec(currentTime)} / ${fmtSec(duration || activeMeta.durationSec)})`
                  : isKo
                    ? `트랙을 터치해 감상하세요 (${SNSHERO_OST_ALBUM.length}곡)`
                    : `Tap a track to preview (${SNSHERO_OST_ALBUM.length} tracks)`}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {activeMeta ? (
                <>
                  <button
                    type="button"
                    data-testid="ost-prev-btn"
                    onClick={() => handleStepTrack(-1)}
                    aria-label={isKo ? '이전 곡' : 'Previous track'}
                    className={`${overlaySecondary} grid h-11 w-11 place-items-center px-0`}
                  >
                    <SkipBack className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid="ost-next-btn"
                    onClick={() => handleStepTrack(1)}
                    aria-label={isKo ? '다음 곡' : 'Next track'}
                    className={`${overlaySecondary} grid h-11 w-11 place-items-center px-0`}
                  >
                    <SkipForward className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <span className="text-[10px] tabular-nums text-[#574b42]">OST · {SNSHERO_OST_ALBUM.length}</span>
              )}
            </div>
          </div>
          {activeMeta && (
            <input
              type="range"
              data-testid="ost-seek-slider"
              aria-label={isKo ? '재생 위치 조절' : 'Seek position'}
              min={0}
              max={Math.max(1, duration || activeMeta.durationSec)}
              step={1}
              value={Math.min(currentTime, Math.max(1, duration || activeMeta.durationSec))}
              onChange={(e) => handleSeek(Number(e.target.value))}
              className="h-6 w-full cursor-pointer accent-[#a12f35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35]"
            />
          )}
        </div>
      </QuestOverlayPanel>
    </div>
  );
};

OstAlbumModal.displayName = 'OstAlbumModal';
