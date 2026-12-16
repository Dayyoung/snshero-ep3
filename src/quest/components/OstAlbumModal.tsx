import React, { useEffect, useId, useRef, useState } from 'react';
import { Disc3, Music2, Pause, Play, ShieldCheck, Volume2 } from 'lucide-react';
import { type OstTrackMeta, SNSHERO_OST_ALBUM } from '../ostCatalog';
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
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = new Audio();
    el.volume = volume;
    audioElRef.current = el;

    const onTime = () => setCurrentTime(el.currentTime || 0);
    const onDur = () => setDuration(el.duration || 0);
    const onEnded = () => {
      setPlayingId((cur) => {
        if (!cur) return null;
        const idx = SNSHERO_OST_ALBUM.findIndex((t) => t.id === cur);
        const next = SNSHERO_OST_ALBUM[(idx + 1) % SNSHERO_OST_ALBUM.length];
        if (next) {
          el.src = next.url;
          el.play().catch(() => {});
          return next.id;
        }
        return null;
      });
    };

    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onDur);
    el.addEventListener('ended', onEnded);

    return () => {
      el.pause();
      el.src = '';
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onDur);
      el.removeEventListener('ended', onEnded);
      onPreviewActiveChange?.(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.volume = volume;
    }
  }, [volume]);

  const handleToggleTrack = (track: OstTrackMeta) => {
    const el = audioElRef.current;
    if (!el) return;
    if (playingId === track.id) {
      el.pause();
      setPlayingId(null);
      onPreviewActiveChange?.(false);
      return;
    }
    el.src = track.url;
    el.currentTime = 0;
    onPreviewActiveChange?.(true);
    setPlayingId(track.id);
    el.play().catch(() => {});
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
                  ? '게임 BGM + 메인/엔딩 MR + 겨울 스페셜 보컬 캐롤 2곡 · 로컬 앨범'
                  : 'Game BGM + Main/Ending MRs + 2 Winter Special Vocal Carols'}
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
                ? '전 곡 게임 내 BGM 전면 적용 완료 (로컬 감상 전용)'
                : 'Applied across all zones & bosses (Local preview)'}
            </span>
          </span>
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
              className="w-24 accent-[#a12f35]"
            />
          </label>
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
                    onClick={() => handleToggleTrack(t)}
                    className={`${isPlaying ? overlayPrimary : overlaySecondary} grid h-11 w-11 shrink-0 place-items-center px-0`}
                    aria-label={isPlaying ? (isKo ? '일시정지' : 'Pause') : isKo ? '재생' : 'Play'}
                  >
                    {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold text-[#704c24] tabular-nums">#{t.trackNo}</span>
                      <span className="truncate text-xs font-extrabold text-[#241c17]">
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
                            ? '🎄 FLOW MUSIC (캐롤 보컬)'
                            : '🎄 FLOW MUSIC (Vocal Carol)'
                          : t.source === 'vocal_removed_mr'
                            ? isKo
                              ? '보컬 제거 MR'
                              : 'Vocal Removed MR'
                            : 'FLOW MUSIC (Inst.)'}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[#574b42]">
                      <span className="font-bold text-[#241c17]">
                        {isKo ? `${t.characterKo} (${t.roleKo})` : `${t.characterEn} (${t.roleEn})`}
                      </span>
                      <span>·</span>
                      <span>{isKo ? t.cueKo : t.cueEn}</span>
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
        <div className="flex items-center justify-between gap-2 border-t border-[#ded3c7] bg-[#f5eee3] px-4 py-2.5 text-[11px] text-[#574b42] sm:px-5">
          <div className="flex min-w-0 items-center gap-2 truncate">
            <Music2 className="h-4 w-4 shrink-0 text-[#a12f35]" aria-hidden="true" />
            <span className="truncate font-bold text-[#241c17]">
              {activeMeta
                ? `${isKo ? activeMeta.titleKo : activeMeta.titleEn} (${fmtSec(currentTime)} / ${fmtSec(duration || activeMeta.durationSec)})`
                : isKo
                  ? `트랙을 선택해 사전 청취하세요 (${SNSHERO_OST_ALBUM.length}곡 수록)`
                  : `Select any of the ${SNSHERO_OST_ALBUM.length} tracks to preview`}
            </span>
          </div>
          <span className="shrink-0 text-[10px] text-[#574b42]">OST · {SNSHERO_OST_ALBUM.length}</span>
        </div>
      </QuestOverlayPanel>
    </div>
  );
};
