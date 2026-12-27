import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { BookOpen, Sparkles, X } from 'lucide-react';
import type { EpisodeStoryBrief, PrologueRecapSlide } from '../storyNarrative';
import type { BossCutinBanner, QuestLang } from '../types';

let narrativeModPromise: Promise<typeof import('../storyNarrative')> | null = null;
function loadNarrativeModule(): Promise<typeof import('../storyNarrative')> {
  if (!narrativeModPromise) {
    narrativeModPromise = import('../storyNarrative').catch((err) => {
      narrativeModPromise = null;
      throw err;
    });
  }
  return narrativeModPromise;
}

export interface EpisodeStoryIntroCardProps {
  lang: QuestLang;
  episode: number;
  onClose: () => void;
}

export const EpisodeStoryIntroCard: React.FC<EpisodeStoryIntroCardProps> = ({
  lang,
  episode,
  onClose,
}) => {
  const isKo = lang === 'ko';
  const [brief, setBrief] = useState<EpisodeStoryBrief | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    let cancelled = false;
    void loadNarrativeModule()
      .then((mod) => {
        if (!cancelled) setBrief(mod.getEpisodeStoryBrief(episode, lang));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [episode, lang]);

  useEffect(() => {
    if (!brief) return;
    const duration = brief.isActStart ? 3800 : 2800;
    let remaining = duration;
    let startedAt = 0;
    let timer: number | undefined;
    const start = () => {
      if (document.hidden) return;
      startedAt = performance.now();
      timer = window.setTimeout(() => onCloseRef.current(), remaining);
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (timer !== undefined) {
          window.clearTimeout(timer);
          timer = undefined;
          remaining = Math.max(0, remaining - (performance.now() - startedAt));
        }
      } else if (timer === undefined) {
        if (remaining <= 0) {
          onCloseRef.current();
        } else {
          start();
        }
      }
    };
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [brief]);

  if (!brief) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="quest-story-intro"
      className="pointer-events-none fixed inset-x-0 top-24 z-20 flex justify-center px-3 sm:top-28"
    >
      <div
        className={`pointer-events-none relative flex w-full max-w-lg items-center gap-3 rounded-sm border px-3 py-2.5 font-mono shadow-2xl backdrop-blur-md transition ${
          brief.isActStart
            ? 'border-amber-400/75 bg-[#120e1e]/92'
            : 'border-amber-500/40 bg-[#141219]/88'
        }`}
      >
        <img
          src={brief.coverUrl}
          alt={brief.title}
          className="h-14 w-24 shrink-0 rounded-sm border border-amber-400/40 object-cover sm:h-16 sm:w-28"
        />
        <div className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-sm px-1.5 py-0.5 text-[10px] font-black ${
                brief.isActStart
                  ? 'bg-amber-500 text-[#1b1408]'
                  : 'border border-amber-400/40 bg-amber-950/80 text-amber-300'
              }`}
            >
              {brief.actTitle}
            </span>
            <span className="truncate text-[10px] font-bold text-stone-300">
              {brief.location}
            </span>
          </div>
          <div className="mt-0.5 truncate text-xs font-black text-amber-100 sm:text-sm">
            {episode > 0 ? `EP ${episode} · ${brief.title}` : brief.title}
          </div>
          <p className="mt-0.5 line-clamp-2 text-[11px] font-medium leading-snug text-stone-200">
            {brief.oneLine}
          </p>
        </div>
        <button
          type="button"
          data-testid="quest-story-intro-skip"
          onClick={onClose}
          aria-label={isKo ? '닫기' : 'Dismiss'}
          className="pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded border border-stone-500/40 bg-black/40 text-stone-300 hover:bg-stone-800 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export interface PrologueRecapOverlayProps {
  lang: QuestLang;
  onComplete: () => void;
}

export const PrologueRecapOverlay: React.FC<PrologueRecapOverlayProps> = ({
  lang,
  onComplete,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const [slides, setSlides] = useState<PrologueRecapSlide[]>([]);
  const [idx, setIdx] = useState(0);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const finishOnce = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current();
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadNarrativeModule()
      .then((mod) => {
        if (!cancelled) setSlides(mod.getPrologueRecapSlides(lang));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [lang]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishOnce();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finishOnce]);

  const slideMs = React.useMemo(() => {
    if (typeof window === 'undefined') return 2200;
    const raw = new URLSearchParams(window.location.search).get('prologueSlideMs');
    const n = raw ? Number(raw) : NaN;
    if (!Number.isNaN(n) && n >= 150 && n <= 10000) return n;
    return 2200;
  }, []);

  useEffect(() => {
    if (slides.length === 0) return;
    let current = 0;
    setIdx(0);
    const id = window.setInterval(() => {
      if (document.hidden) return;
      current += 1;
      if (current >= slides.length) {
        window.clearInterval(id);
        finishOnce();
        return;
      }
      setIdx(current);
    }, slideMs);
    return () => window.clearInterval(id);
  }, [slideMs, slides.length, finishOnce]);

  const active = slides[idx] || slides[0];
  if (!active) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="quest-prologue-recap"
      className="fixed inset-0 z-45 flex items-center justify-center bg-[#080a14]/94 p-4 font-mono"
    >
      <div className="relative flex w-full max-w-xl flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div
            id={titleId}
            className="inline-flex items-center gap-1.5 rounded-sm border border-amber-400/50 bg-amber-950/80 px-3 py-1.5 text-xs font-black text-amber-200"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isKo ? '서장 요약 · 제1화~제3화 (비극의 시작)' : 'Prologue Recap · Episodes 1–3'}
            </span>
          </div>
          <button
            type="button"
            data-testid="quest-prologue-skip"
            onClick={finishOnce}
            aria-label={isKo ? '닫기' : 'Close'}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-sm border border-red-300/80 bg-[#a12f35] px-3.5 py-1.5 text-xs font-black text-white transition hover:bg-[#8b262b] active:scale-95"
          >
            <X className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
            <span>{isKo ? '닫기' : 'Close'}</span>
          </button>
        </div>

        <div className="w-full overflow-hidden rounded-sm border-2 border-amber-400/55 bg-[#0c0e17] shadow-2xl">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-black">
            <img
              src={active.coverUrl}
              alt={active.title}
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/55 to-transparent" />
            <div className="absolute right-3 top-3 rounded-sm border border-amber-400/40 bg-black/80 px-2.5 py-1 text-[11px] font-bold tabular-nums text-amber-300">
              EP {active.episode} · {idx + 1}/{slides.length}
            </div>
          </div>
          <div className="border-t border-amber-400/35 bg-[#0c0e17] px-4 py-3 text-left sm:px-5 sm:py-3.5">
            <div className="text-[11px] font-bold text-amber-300">{active.location}</div>
            <div className="mt-0.5 text-base font-black text-white sm:text-xl">
              EP {active.episode} · {active.title}
            </div>
            <p className="mt-1 text-xs font-medium leading-relaxed text-slate-200 sm:text-sm">
              {active.summary}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface BossBottomDialogueBoxProps {
  lang: QuestLang;
  bossCutin: BossCutinBanner;
}

export const BossBottomDialogueBox: React.FC<BossBottomDialogueBoxProps> = React.memo(({
  lang,
  bossCutin,
}) => {
  const variant = bossCutin.variant || 'intro';
  const badgeText =
    bossCutin.title ||
    (variant === 'defeat'
      ? lang === 'ko'
        ? '보스 패배'
        : 'BOSS DEFEATED'
      : variant === 'phase'
        ? lang === 'ko'
          ? '원작 대결 대사'
          : 'STORY CLASH'
        : lang === 'ko'
          ? '보스 출현'
          : 'BOSS APPEARANCE');

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[138px] z-35 flex justify-center px-2.5 sm:bottom-[104px] sm:px-6"
      data-testid="quest-boss-cutin"
      data-variant={variant}
    >
      <div className="relative w-full max-w-xl">
        <div
          className={`bq-npc-bust-frame absolute -top-8 left-3 z-10 size-16 overflow-hidden sm:-top-10 sm:left-4 sm:size-20 ${
            variant === 'defeat' ? 'grayscale-[45%] brightness-90' : ''
          }`}
        >
          <img
            src={bossCutin.cutoutUrl}
            alt={bossCutin.name}
            loading="eager"
            decoding="sync"
            className="h-full w-full object-cover object-top"
          />
        </div>

        <div
          className={`bq-parchment-sheet relative p-3 sm:p-3.5 ${
            variant === 'defeat'
              ? 'border-amber-700/80'
              : variant === 'phase'
                ? 'border-indigo-700/80'
                : 'border-red-800/85'
          }`}
        >
          <div className="flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 pl-[72px] sm:pl-[88px]">
              <span className="min-w-0 text-xs font-extrabold break-words sm:text-sm">{bossCutin.name}</span>
              <span
                className={`max-w-full rounded-sm px-1.5 py-0.5 text-[10px] font-bold break-words uppercase ${
                  variant === 'defeat'
                    ? 'bg-amber-800 text-amber-100'
                    : variant === 'phase'
                      ? 'bg-indigo-800 text-indigo-100'
                      : 'bg-red-800 text-red-100'
                }`}
              >
                {badgeText}
              </span>
          </div>

          <div className="mt-2 border-t border-[#cfc3b5] pt-2 text-xs font-bold leading-relaxed text-[#241c17] sm:text-sm">
            “{bossCutin.quote}”
          </div>
        </div>
      </div>
    </div>
  );
});

export interface StoryNarrationBarProps {
  lang: QuestLang;
  episode: number;
}

export const StoryNarrationBar: React.FC<StoryNarrationBarProps> = React.memo(({ lang, episode }) => {
  const [brief, setBrief] = useState<EpisodeStoryBrief | null>(null);
  const [lineIdx, setLineIdx] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLineIdx(0);
    void loadNarrativeModule()
      .then((mod) => {
        if (!cancelled) setBrief(mod.getEpisodeStoryBrief(episode, lang));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [episode, lang]);

  const lines = brief?.synopsisLines ?? [];

  useEffect(() => {
    setLineIdx(0);
    if (lines.length <= 1) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setLineIdx((prev) => (prev + 1) % lines.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, [episode, lines.length]);

  if (!brief) return null;
  const currentLine = lines[lineIdx] || brief.oneLine;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[98px] z-15 flex justify-center px-3 sm:bottom-[110px]">
      <div
        data-testid="quest-story-narration"
        className="flex max-w-[calc(100vw-24px)] items-center gap-1.5 rounded-sm border border-amber-500/35 bg-[#12101a]/85 px-2.5 py-1 text-[11px] font-semibold text-amber-100/95 shadow-lg backdrop-blur-xs sm:max-w-lg sm:px-3"
      >
        <Sparkles className="h-3 w-3 shrink-0 text-amber-400" aria-hidden="true" />
        <span className="line-clamp-2 text-center leading-snug sm:line-clamp-3">{currentLine}</span>
      </div>
    </div>
  );
});
