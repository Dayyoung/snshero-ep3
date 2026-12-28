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

  const durationMs = brief.isActStart ? 3800 : 2800;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="quest-story-intro"
      className="pointer-events-none fixed inset-x-0 top-24 z-20 flex justify-center px-3 sm:top-28"
    >
      <div className="quest-parchment-enter pointer-events-none relative flex w-full max-w-lg items-center gap-3 bg-transparent px-2 py-2 font-mono text-[#faf7f0] transition">
        <img
          src={brief.coverUrl}
          alt={brief.title}
          className="h-14 w-24 shrink-0 rounded-sm border border-[#f5c879]/90 object-cover drop-shadow-[0_4px_12px_rgba(0,0,0,0.92)] sm:h-16 sm:w-28"
        />
        <div className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`text-[10px] font-black tracking-[0.08em] uppercase [text-shadow:0_2px_8px_rgba(0,0,0,0.98),0_0_3px_rgba(0,0,0,0.98)] ${
                brief.isActStart ? 'text-[#ff9c9e]' : 'text-[#f5c879]'
              }`}
            >
              {brief.actTitle}
            </span>
            <span className="truncate text-[10px] font-bold text-[#e6dac6] [text-shadow:0_2px_8px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,0.98)]">
              · {brief.location}
            </span>
          </div>
          <div className="mt-0.5 truncate text-xs font-black tracking-tight text-[#faf7f0] [text-shadow:0_2px_10px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,0.98)] sm:text-sm">
            {episode > 0 ? `EP ${episode} · ${brief.title}` : brief.title}
          </div>
          <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-snug text-[#f2e8d5] [text-shadow:0_2px_8px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,0.98)]">
            {brief.oneLine}
          </p>
        </div>
        <button
          type="button"
          data-testid="quest-story-intro-skip"
          onClick={onClose}
          aria-label={isKo ? '닫기' : 'Dismiss'}
          className="pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-transparent text-[#faf7f0] drop-shadow-[0_2px_6px_rgba(0,0,0,0.98)] transition-colors hover:text-[#f5c879] active:scale-95"
        >
          <X className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
        </button>
        <div
          aria-hidden="true"
          key={`${episode}-${lang}`}
          className={`quest-progress-drain pointer-events-none absolute inset-x-2 bottom-0 h-[2px] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${brief.isActStart ? 'bg-[#ff7b7e]' : 'bg-[#f5c879]'}`}
          style={{ animationDuration: `${durationMs}ms` }}
        />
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
      className="fixed inset-0 z-45 flex items-center justify-center bg-[#241c17]/75 p-4 font-mono"
    >
      <div className="relative flex w-full max-w-xl flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div
            id={titleId}
            className="inline-flex items-center gap-1.5 rounded-sm border border-[#9c7432] bg-[#faf7f0] px-3 py-1.5 text-xs font-black text-[#704c24]"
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
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-sm border border-[#85262c] bg-[#a12f35] px-3.5 py-1.5 text-xs font-black text-[#faf7f0] transition hover:bg-[#8b262b] active:scale-95"
          >
            <X className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
            <span>{isKo ? '닫기' : 'Close'}</span>
          </button>
        </div>

        <div className="quest-parchment-enter relative w-full overflow-hidden rounded-sm border-2 border-[#9c7432] bg-[#faf7f0] shadow-[0_22px_50px_-14px_rgba(36,28,23,0.55)]">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#241c17]">
            <img
              src={active.coverUrl}
              alt={active.title}
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#241c17]/45 to-transparent" />
            <div className="absolute right-3 top-3 rounded-sm border border-[#9c7432] bg-[#faf7f0]/95 px-2.5 py-1 text-[11px] font-bold tabular-nums text-[#704c24] shadow-sm">
              EP {active.episode} · {idx + 1}/{slides.length}
            </div>
          </div>
          <div className="border-t border-[#cfc3b5] bg-[#faf7f0] px-4 py-3 text-left sm:px-5 sm:py-3.5">
            <div className="text-[11px] font-bold text-[#704c24]">{active.location}</div>
            <div className="mt-0.5 text-base font-black tracking-tight text-[#241c17] sm:text-xl">
              EP {active.episode} · {active.title}
            </div>
            <p className="mt-1 text-xs font-medium leading-relaxed text-[#574b42] sm:text-sm">
              {active.summary}
            </p>
          </div>
          <div
            aria-hidden="true"
            key={`slide-${idx}-${active.episode}`}
            className="quest-progress-drain pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-[#9c7432]"
            style={{ animationDuration: `${slideMs}ms` }}
          />
        </div>
      </div>
    </div>
  );
};

export interface BossBottomDialogueBoxProps {
  lang: QuestLang;
  bossCutin: BossCutinBanner;
  onDismiss?: () => void;
}

export const BossBottomDialogueBox: React.FC<BossBottomDialogueBoxProps> = React.memo(({
  lang,
  bossCutin,
  onDismiss,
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
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-2.5 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-12 sm:px-6 sm:pb-6"
      data-testid="quest-boss-cutin"
      data-variant={variant}
    >
      <div className="quest-parchment-enter pointer-events-auto relative w-full max-w-xl">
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

        <div className="quest-ocarina-dialog relative rounded-sm p-3 font-mono text-[#241c17] sm:p-3.5">
          {onDismiss && (
            <button
              type="button"
              data-testid="quest-boss-cutin-close"
              onClick={onDismiss}
              aria-label={lang === 'ko' ? '대화 닫기' : 'Close dialogue'}
              className="absolute right-2.5 top-2.5 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] transition-colors hover:bg-[#efe3ce] active:scale-95"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <div
            className={`flex min-h-[44px] flex-wrap items-center gap-x-2 gap-y-1 pl-[72px] sm:pl-[88px] ${
              onDismiss ? 'pr-12' : ''
            }`}
          >
            <span className="min-w-0 rounded-sm border border-[#c5a882] bg-[#efe3ce] px-2 py-0.5 text-xs font-extrabold break-words text-[#704c24] sm:text-sm">
              {bossCutin.name}
            </span>
            <span
              className={`max-w-full rounded-sm border px-1.5 py-0.5 text-[10px] font-bold break-words uppercase ${
                variant === 'defeat'
                  ? 'border-[#c5a882] bg-[#efe3ce] text-[#704c24]'
                  : variant === 'phase'
                    ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                    : 'border-[#85262c] bg-[#a12f35] text-[#faf7f0]'
              }`}
            >
              {badgeText}
            </span>
          </div>

          <div className="mt-2 rounded-sm border border-[#ded3c7] bg-[#f5eee3] px-2.5 py-2 text-xs font-bold leading-relaxed text-[#241c17] sm:text-sm">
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
        className="flex max-w-[calc(100vw-24px)] items-center gap-1.5 bg-transparent px-2 py-1 font-mono text-[11px] font-bold text-[#faf7f0] [text-shadow:0_2px_10px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,0.98)] sm:max-w-lg sm:px-3"
      >
        <Sparkles className="h-3 w-3 shrink-0 text-[#f5c879] drop-shadow-[0_1px_4px_rgba(0,0,0,0.98)]" aria-hidden="true" />
        <span className="line-clamp-2 text-center leading-snug sm:line-clamp-3">{currentLine}</span>
      </div>
    </div>
  );
});
