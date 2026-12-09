import React, { useEffect, useRef, useState } from 'react';
import { Disc3, Music2, Pause, Play, ShieldCheck, Volume2, X } from 'lucide-react';
import { type OstTrackMeta, SNSHERO_OST_ALBUM } from '../ostCatalog';
import type { QuestLang } from '../types';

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 font-mono text-[#fdfcfc]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col border border-amber-400/65 bg-[#090d16] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#111622] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Disc3 className={`h-6 w-6 text-amber-300 ${playingId ? 'animate-spin' : ''}`} />
            <div>
              <h2 className="text-sm font-black text-amber-200">
                {isKo
                  ? 'SNSHero 공식 오리지널 사운드트랙 (10 Tracks · Instrumental)'
                  : 'SNSHero Official Original Soundtrack (10 Instrumental Tracks)'}
              </h2>
              <p className="text-[10px] text-slate-400">
                {isKo
                  ? '가사 없는 게임 BGM + 메인/엔딩 MR · 사전 검토용 로컬 앨범 (유튜브 업로드 미실행)'
                  : 'Instrumental Game BGM + Main/Ending MRs · Local Review Album'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="ost-close-btn"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border-2 border-red-300/90 bg-red-600 text-white shadow-lg transition hover:bg-red-500 active:scale-95 active:bg-red-700"
          >
            <X className="h-5 w-5 stroke-[2.75]" />
          </button>
        </div>

        {/* Review Notice + Active Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0d121d] px-4 py-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            <span>
              {isKo
                ? '전 곡 게임 내 BGM 전면 적용 완료 (유튜브 비공개/업로드 금지 준수)'
                : 'Applied across all zones & bosses (Local review only, not on YouTube)'}
            </span>
          </span>
          <label className="flex items-center gap-2 text-slate-300">
            <Volume2 className="h-3.5 w-3.5 text-amber-300" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-20 accent-amber-400"
            />
          </label>
        </div>

        {/* Tracklist */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          <div className="flex flex-col gap-2">
            {SNSHERO_OST_ALBUM.map((t) => {
              const isPlaying = playingId === t.id;
              return (
                <div
                  key={t.id}
                  data-testid={`ost-track-${t.trackNo}`}
                  className={`flex items-center justify-between gap-3 border p-2.5 transition ${
                    isPlaying
                      ? 'border-amber-400 bg-[#1a1811]'
                      : 'border-white/10 bg-[#111622] hover:border-white/25'
                  }`}
                >
                  <button
                    type="button"
                    data-testid={`ost-play-${t.trackNo}`}
                    onClick={() => handleToggleTrack(t)}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border ${
                      isPlaying
                        ? 'border-amber-300 bg-amber-600 text-white'
                        : 'border-white/20 bg-[#090d16] text-amber-200 hover:bg-[#192132]'
                    }`}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-black text-amber-300">#{t.trackNo}</span>
                      <span className="truncate text-xs font-black text-white">
                        {isKo ? t.titleKo : t.titleEn}
                      </span>
                      <span
                        className={`rounded-sm border px-1.5 py-0.5 text-[9px] font-bold ${
                          t.source === 'vocal_removed_mr'
                            ? 'border-sky-400/50 bg-sky-950 text-sky-200'
                            : 'border-violet-400/50 bg-violet-950 text-violet-200'
                        }`}
                      >
                        {t.source === 'vocal_removed_mr'
                          ? isKo
                            ? '보컬 제거 MR'
                            : 'Vocal Removed MR'
                          : 'FLOW MUSIC (Inst.)'}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                      <span className="font-bold text-slate-300">
                        {isKo ? `${t.characterKo} (${t.roleKo})` : `${t.characterEn} (${t.roleEn})`}
                      </span>
                      <span>·</span>
                      <span>{isKo ? t.cueKo : t.cueEn}</span>
                    </div>
                  </div>

                  <div className="shrink-0 text-right text-[11px] font-bold tabular-nums text-slate-300">
                    {fmtSec(t.durationSec)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Now Playing Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#111622] px-4 py-2 text-[11px] text-slate-300">
          <div className="flex items-center gap-2 truncate">
            <Music2 className="h-4 w-4 shrink-0 text-amber-300" />
            <span className="truncate">
              {activeMeta
                ? `${isKo ? activeMeta.titleKo : activeMeta.titleEn} (${fmtSec(currentTime)} / ${fmtSec(duration || activeMeta.durationSec)})`
                : isKo
                  ? '트랙을 선택해 사전 청취하세요 (10곡 수록)'
                  : 'Select any of the 10 tracks to preview'}
            </span>
          </div>
          <span className="text-[10px] text-slate-400">docs/ost-album</span>
        </div>
      </div>
    </div>
  );
};
