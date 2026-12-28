import React, { useEffect, useState } from 'react';
import {
  Backpack,
  ChevronDown,
  ChevronUp,
  Coins,
  GitBranch,
  MapPin,
  Shield,
  Sparkles,
  Swords,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import type { QuestLang } from '../types';
import {
  getDiaRpgState,
  openDiaSkillTreeWindow,
  subscribeDiaRpg,
  type DiaRuntimeUiState,
} from '../../dia/diaRpgState';
import { DIA_CLASS_MAP } from '../../dia/diaSkillsData';
import { getDiaClassPortraitUrl } from '../../dia/diaSkillSpriteMap';
import { isDiaRuntimeActive } from '../../dia/diaViewMode';

export interface QuestHudStatusBadge {
  id: string;
  label: string;
  tone?: 'amber' | 'rose' | 'emerald' | 'sky';
}

export interface QuestTopLeftHudCardProps {
  lang: QuestLang;
  reincarnation: number;
  episodeLabel: string;
  level: number;
  companionNames: string[];
  gold: number;
  currentHp?: number;
  maxHp?: number;
  currentMp?: number;
  maxMp?: number;
  zoom?: number;
  slotAtkBuffSec?: number;
  /** Optional time/weather summary displayed inside mobile expanded details */
  weatherSummary?: string;
  /** Optional extra field/buff badges tucked into mobile expanded details */
  statusBadges?: QuestHudStatusBadge[];
  onClickInventory: () => void;
  testId?: string;
}

function getShortStageLabel(cleanLabel: string): string {
  const epMatch = cleanLabel.match(/\bEP\s*\d+\b/i);
  if (epMatch) {
    return epMatch[0].replace(/\s+/g, ' ').toUpperCase();
  }
  const firstPart = cleanLabel.split('·')[0]?.trim() || cleanLabel;
  return firstPart;
}

function formatCompactGold(gold: number): string {
  const safe = Math.max(0, Math.floor(gold));
  if (safe >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(1).replace(/\.0$/, '')}mG`;
  }
  if (safe >= 10_000) {
    return `${(safe / 1_000).toFixed(1).replace(/\.0$/, '')}kG`;
  }
  return `${safe.toLocaleString()}G`;
}

function getResColorClass(val: number): string {
  if (val < 0) return 'text-rose-300';
  if (val >= 50) return 'text-emerald-300';
  return 'text-amber-200';
}

export const QuestTopLeftHudCard: React.FC<QuestTopLeftHudCardProps> = React.memo(({
  lang,
  reincarnation,
  episodeLabel,
  level,
  companionNames,
  gold,
  currentHp,
  maxHp,
  currentMp,
  maxMp,
  zoom,
  slotAtkBuffSec = 0,
  weatherSummary,
  statusBadges = [],
  onClickInventory,
  testId = 'quest-unified-topleft-hud',
}) => {
  const isKo = lang === 'ko';
  const isDiaMode = isDiaRuntimeActive();
  const [diaState, setDiaState] = useState<DiaRuntimeUiState | null>(() =>
    isDiaMode ? getDiaRpgState() : null,
  );
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    if (!isDiaMode) return;
    setDiaState(getDiaRpgState());
    return subscribeDiaRpg((next) => setDiaState(next));
  }, [isDiaMode]);

  // Close mobile detail popover cleanly on Escape or when resizing up to desktop (>= 640px)
  useEffect(() => {
    if (!detailsOpen || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDetailsOpen(false);
      }
    };
    const mql = window.matchMedia('(min-width: 640px)');
    const onViewportChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) setDetailsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    mql.addEventListener?.('change', onViewportChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      mql.removeEventListener?.('change', onViewportChange);
    };
  }, [detailsOpen]);

  const diaClass = isDiaMode && diaState?.profile.classId ? DIA_CLASS_MAP[diaState.profile.classId] : null;
  const heroNickname = diaState?.profile.nickname?.trim() || (isKo ? '카단' : 'Kadan');
  const unspentStats = diaState?.profile.unspentStatPoints ?? 0;
  const unspentSkills = diaState?.profile.unspentSkillPoints ?? 0;
  const hasUnspentPoints = unspentStats > 0 || unspentSkills > 0;

  const fullPartyText =
    companionNames.length > 0
      ? companionNames.join('·')
      : isKo
        ? '단독'
        : 'Solo';
  const shownCompanions =
    companionNames.length > 2 ? companionNames.slice(0, 2) : companionNames;
  const overflowCount = Math.max(0, companionNames.length - 2);
  const primaryPartyText =
    shownCompanions.length > 0
      ? shownCompanions.join('·')
      : isKo
        ? '단독'
        : 'Solo';

  const cleanEpisodeLabel = episodeLabel.replace(/\[(?:0환생|\d+환생|NG\+\d+)\]\s*/gi, '').trim();
  const shortStageLabel = getShortStageLabel(cleanEpisodeLabel);
  const hasActiveMobileAlert =
    hasUnspentPoints || slotAtkBuffSec > 0 || statusBadges.length > 0 || Boolean(diaState && diaState.derived.resPenalty < 0);

  const handleCardClick = () => {
    const isMobileViewport =
      typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches;
    if (isMobileViewport) {
      setDetailsOpen((prev) => !prev);
      return;
    }
    onClickInventory();
  };

  return (
    <div className="relative min-w-0 max-w-full sm:w-full sm:max-w-[420px]">
      <button
        type="button"
        data-testid={testId}
        data-mobile-details-open={detailsOpen ? 'true' : 'false'}
        aria-expanded={detailsOpen}
        onClick={handleCardClick}
        title={isKo ? '터치하여 캐릭터 상세정보 보기' : 'Tap for Hero Details'}
        aria-label={
          isKo
            ? `영웅 요약 Lv.${level} ${shortStageLabel} · 터치하여 상세정보 열기`
            : `Hero Summary Lv.${level} ${shortStageLabel} · Tap for details`
        }
        className="pointer-events-auto flex h-11 min-h-[44px] w-fit max-w-full items-center rounded-sm border border-amber-500/55 bg-[#15110e]/92 px-2 py-1 text-left font-mono text-[#f6eee0] shadow-[0_6px_18px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(251,191,36,0.22)] backdrop-blur-[2px] transition-colors motion-reduce:transition-none hover:border-amber-400/80 hover:bg-[#1d1713]/95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 sm:h-auto sm:min-h-[48px] sm:w-full sm:max-w-[420px] sm:flex-col sm:items-stretch sm:justify-center sm:gap-1.5 sm:px-3 sm:py-1.5"
      >
        {/* Mobile Ultra-Compact 1-Line Summary Pill (< 640px) */}
        <div
          data-testid="quest-hud-mobile-compact"
          className="flex min-w-0 items-center gap-1.5 sm:hidden"
        >
          {diaClass && (
            <div className="relative h-6 w-6 shrink-0 overflow-hidden rounded-sm border border-amber-400/75 bg-[#0e0b09] shadow-sm">
              <img
                src={getDiaClassPortraitUrl(diaClass.id)}
                alt={isKo ? diaClass.nameKo : diaClass.nameEn}
                decoding="async"
                className="h-full w-full object-cover object-top"
              />
            </div>
          )}
          <span
            data-testid="quest-hud-mobile-level"
            className="shrink-0 text-[11px] font-black leading-none text-amber-200 tabular-nums"
          >
            Lv.{level}
          </span>
          <span className="shrink-0 text-[10px] text-amber-400/45" aria-hidden="true">
            ·
          </span>
          <span
            data-testid="quest-hud-mobile-stage"
            className="min-w-0 max-w-[78px] truncate text-[11px] font-extrabold leading-none text-[#faf5ea]"
          >
            {shortStageLabel}
          </span>
          <span className="shrink-0 text-[10px] text-amber-400/45" aria-hidden="true">
            ·
          </span>
          <span
            data-testid="quest-hud-mobile-gold"
            className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-extrabold leading-none text-amber-300 tabular-nums"
          >
            <Coins className="h-3 w-3 shrink-0 text-amber-400" aria-hidden="true" />
            {formatCompactGold(gold)}
          </span>
          {hasActiveMobileAlert && (
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]"
            />
          )}
          {detailsOpen ? (
            <ChevronUp className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-amber-300/85" aria-hidden="true" />
          )}
        </div>

        {/* Desktop Full Row 1: Class Portrait + Reincarnation + Full Episode + Zoom + Bag Icon */}
        <div className="hidden w-full items-center gap-1.5 sm:flex">
          {diaClass && (
            <div
              data-testid="quest-hud-dia-class"
              className="flex shrink-0 items-center gap-1.5"
            >
              <div className="h-6 w-6 shrink-0 overflow-hidden rounded-sm border border-amber-400/75 bg-[#0e0b09] shadow-sm">
                <img
                  src={getDiaClassPortraitUrl(diaClass.id)}
                  alt={isKo ? diaClass.nameKo : diaClass.nameEn}
                  decoding="async"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <span className="text-[11px] font-black text-amber-300">
                {isKo ? diaClass.nameKo : diaClass.nameEn}
              </span>
            </div>
          )}
          <span
            data-testid="quest-hud-reincarnation"
            className="shrink-0 rounded-sm border border-amber-500/40 bg-amber-950/75 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-200 tabular-nums"
          >
            {isKo ? `${reincarnation}환생` : `NG+${reincarnation}`}
          </span>
          <span
            data-testid="quest-hud-stage"
            className="min-w-0 flex-1 truncate break-keep text-xs font-extrabold leading-tight text-[#faf5ea]"
            title={cleanEpisodeLabel}
          >
            {cleanEpisodeLabel}
          </span>
          {typeof zoom === 'number' && Number.isFinite(zoom) && (
            <span
              data-testid="quest-hud-zoom"
              title={isKo ? `현재 화면 배율 ${zoom.toFixed(2)}x` : `Current Screen Zoom ${zoom.toFixed(2)}x`}
              className="hidden shrink-0 items-center gap-0.5 rounded-sm border border-amber-500/30 bg-black/50 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-200/85 tabular-nums lg:inline-flex"
            >
              <ZoomIn className="h-2.5 w-2.5 shrink-0 opacity-80" aria-hidden="true" />
              {zoom.toFixed(2)}x
            </span>
          )}
          <Backpack className="h-4 w-4 shrink-0 text-amber-300/85" aria-hidden="true" />
        </div>

        {/* Desktop Full Row 2: Level + Companions + Res Penalty + Gold (+ optional Slot Buff) */}
        <div className="hidden w-full flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-amber-500/20 pt-1.5 text-[10px] font-semibold leading-none sm:flex">
          <span
            data-testid="quest-hud-level"
            className="shrink-0 font-extrabold text-amber-200 tabular-nums"
          >
            Lv.{level}
          </span>
          <span
            data-testid="quest-hud-companions"
            title={fullPartyText}
            className="inline-flex min-w-0 flex-1 items-center gap-x-1 text-emerald-300/90"
          >
            <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate break-keep leading-tight">{primaryPartyText}</span>
            {overflowCount > 0 && (
              <span
                data-testid="quest-hud-companions-overflow"
                className="shrink-0 rounded-sm border border-emerald-400/35 bg-emerald-950/75 px-1 py-px text-[9px] font-extrabold text-emerald-200 tabular-nums"
              >
                +{overflowCount}
              </span>
            )}
          </span>
          {diaState && diaState.derived.resPenalty < 0 && (
            <span className="shrink-0 rounded-sm border border-rose-400/50 bg-rose-950/80 px-1 py-px text-[9px] font-black text-rose-200 tabular-nums">
              {isKo ? `저항 ${diaState.derived.resPenalty}%` : `Res ${diaState.derived.resPenalty}%`}
            </span>
          )}
          <span
            data-testid="quest-hud-gold"
            className="ml-auto inline-flex shrink-0 items-center gap-1 font-extrabold text-amber-300 tabular-nums"
          >
            <Coins className="h-3 w-3 text-amber-400" aria-hidden="true" />
            {Math.max(0, Math.floor(gold)).toLocaleString()}G
          </span>
          {slotAtkBuffSec > 0 && (
            <span
              data-testid="arena-slot-atk-buff"
              className="inline-flex items-center rounded-sm border border-amber-400/45 bg-amber-950/80 px-1 py-0.5 text-[10px] font-bold text-amber-200 tabular-nums"
            >
              ATK +45% ({slotAtkBuffSec}s)
            </span>
          )}
        </div>
      </button>

      {/* Mobile Tap-to-Expand Detailed Character Info Popover (< 640px) */}
      {detailsOpen && (
        <>
          <div
            aria-hidden="true"
            data-testid="quest-hud-detail-backdrop"
            onClick={() => setDetailsOpen(false)}
            className="pointer-events-auto fixed inset-0 z-40 bg-black/30 sm:hidden"
          />
          <div
            role="dialog"
            aria-label={isKo ? '캐릭터 상세 정보' : 'Hero Detailed Status'}
            data-testid="quest-hud-detail-popover"
            className="pointer-events-auto fixed inset-x-2 top-[54px] z-50 mx-auto flex max-h-[calc(100dvh-74px)] max-w-[360px] flex-col gap-2.5 overflow-y-auto overscroll-contain rounded-sm border border-amber-500/75 bg-[#15110e]/97 p-3 font-mono text-[#faf5ea] shadow-[0_14px_38px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(251,191,36,0.28)] sm:hidden"
          >
            {/* Header: Portrait + Name/Class + Level/Reincarnation + 44x44 Close */}
            <div className="flex items-center justify-between gap-2 border-b border-amber-500/25 pb-2">
              <div className="flex min-w-0 items-center gap-2">
                {diaClass && (
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-sm border border-amber-400/80 bg-[#0e0b09] shadow">
                    <img
                      src={getDiaClassPortraitUrl(diaClass.id)}
                      alt={isKo ? diaClass.nameKo : diaClass.nameEn}
                      decoding="async"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-xs font-black text-[#faf5ea]">
                      {heroNickname}
                    </span>
                    {diaClass && (
                      <span className="rounded-sm border border-amber-400/45 bg-amber-950/75 px-1.5 py-0.5 text-[10px] font-black leading-none text-amber-300">
                        {isKo ? diaClass.nameKo : diaClass.nameEn}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span className="font-black text-amber-200 tabular-nums">Lv.{level}</span>
                    <span className="rounded-sm border border-amber-500/40 bg-amber-950/75 px-1.5 py-0.5 text-[10px] leading-none text-amber-200 tabular-nums">
                      {isKo ? `${reincarnation}환생` : `NG+${reincarnation}`}
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-extrabold text-amber-300 tabular-nums">
                      <Coins className="h-3 w-3 text-amber-400" aria-hidden="true" />
                      {Math.max(0, Math.floor(gold)).toLocaleString()}G
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-testid="quest-hud-detail-close"
                onClick={() => setDetailsOpen(false)}
                aria-label={isKo ? '상세 정보 닫기' : 'Close details'}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-amber-500/45 bg-[#221a14] text-amber-200 hover:border-amber-300 hover:bg-[#2d231b]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Location, Companions & Weather */}
            <div className="flex flex-col gap-1.5 rounded-sm border border-amber-500/20 bg-black/35 px-2.5 py-2 text-[11px]">
              <div className="flex items-start gap-1.5">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                <span className="min-w-0 break-keep font-extrabold leading-snug text-[#faf5ea]">
                  {cleanEpisodeLabel}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[10.5px]">
                <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                  <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{isKo ? '파티' : 'Party'}: {fullPartyText}</span>
                </span>
                {weatherSummary && (
                  <span className="inline-flex items-center gap-1 font-bold text-sky-200/90">
                    <Sparkles className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
                    <span>{weatherSummary}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Live Dia RPG Combat Stats & Elemental Resistances */}
            {diaState && (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                  <div className="rounded-sm border border-rose-500/30 bg-rose-950/30 px-2 py-1.5">
                    <div className="text-[9px] font-bold text-rose-200/80">HP</div>
                    <div className="mt-0.5 truncate font-black text-rose-100 tabular-nums">
                      {typeof maxHp === 'number' && maxHp > 0
                        ? `${Math.max(0, Math.round(currentHp ?? maxHp)).toLocaleString()}/${Math.round(maxHp).toLocaleString()}`
                        : Math.max(1, Math.round(diaState.derived.maxHp)).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-sm border border-sky-500/30 bg-sky-950/30 px-2 py-1.5">
                    <div className="text-[9px] font-bold text-sky-200/80">MP</div>
                    <div className="mt-0.5 truncate font-black text-sky-100 tabular-nums">
                      {typeof maxMp === 'number' && maxMp > 0
                        ? `${Math.max(0, Math.round(currentMp ?? maxMp)).toLocaleString()}/${Math.round(maxMp).toLocaleString()}`
                        : Math.max(1, Math.round(diaState.derived.maxMp)).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-sm border border-amber-500/30 bg-amber-950/30 px-2 py-1.5">
                    <div className="flex items-center gap-0.5 text-[9px] font-bold text-amber-200/80">
                      <Swords className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>{isKo ? '공격력' : 'ATK'}</span>
                    </div>
                    <div className="mt-0.5 font-black text-amber-100 tabular-nums">
                      {Math.max(1, Math.round(Math.max(diaState.derived.meleeAtk, diaState.derived.rangedAtk))).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-sm border border-stone-500/35 bg-stone-900/60 px-2 py-1.5">
                    <div className="flex items-center gap-0.5 text-[9px] font-bold text-stone-300/85">
                      <Shield className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>{isKo ? '방어력' : 'DEF'}</span>
                    </div>
                    <div className="mt-0.5 font-black text-[#faf5ea] tabular-nums">
                      {Math.max(0, Math.round(diaState.derived.defense)).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-sm border border-amber-500/25 bg-black/40 px-2 py-1.5">
                    <div className="text-[9px] font-bold text-amber-200/80">
                      {isKo ? '치명타' : 'CRIT'}
                    </div>
                    <div className="mt-0.5 font-black text-amber-200 tabular-nums">
                      {Math.round(diaState.derived.critChance)}%
                    </div>
                  </div>
                  <div className="rounded-sm border border-emerald-500/25 bg-black/40 px-2 py-1.5">
                    <div className="text-[9px] font-bold text-emerald-200/80">
                      {isKo ? '매찬 MF' : 'Magic Find'}
                    </div>
                    <div className="mt-0.5 font-black text-emerald-200 tabular-nums">
                      {Math.round(diaState.derived.magicFind)}%
                    </div>
                  </div>
                </div>

                {/* 4-Element Resistances */}
                <div className="rounded-sm border border-amber-500/20 bg-black/35 px-2.5 py-1.5 text-[10px]">
                  <div className="mb-1 flex items-center justify-between font-bold text-stone-300">
                    <span>{isKo ? '원소 저항력' : 'Elemental Resistances'}</span>
                    {diaState.derived.resPenalty < 0 && (
                      <span className="font-black text-rose-300 tabular-nums">
                        {isKo ? `패널티 ${diaState.derived.resPenalty}%` : `Penalty ${diaState.derived.resPenalty}%`}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-center font-black tabular-nums">
                    <div className="rounded-sm bg-white/5 py-1">
                      <div className="text-[9px] font-bold text-rose-300/85">{isKo ? '화염' : 'Fire'}</div>
                      <div className={getResColorClass(diaState.derived.fireRes)}>{Math.round(diaState.derived.fireRes)}%</div>
                    </div>
                    <div className="rounded-sm bg-white/5 py-1">
                      <div className="text-[9px] font-bold text-sky-300/85">{isKo ? '냉기' : 'Cold'}</div>
                      <div className={getResColorClass(diaState.derived.coldRes)}>{Math.round(diaState.derived.coldRes)}%</div>
                    </div>
                    <div className="rounded-sm bg-white/5 py-1">
                      <div className="text-[9px] font-bold text-amber-300/85">{isKo ? '번개' : 'Light'}</div>
                      <div className={getResColorClass(diaState.derived.lightRes)}>{Math.round(diaState.derived.lightRes)}%</div>
                    </div>
                    <div className="rounded-sm bg-white/5 py-1">
                      <div className="text-[9px] font-bold text-emerald-300/85">{isKo ? '독' : 'Pois'}</div>
                      <div className={getResColorClass(diaState.derived.poisonRes)}>{Math.round(diaState.derived.poisonRes)}%</div>
                    </div>
                  </div>
                </div>

                {hasUnspentPoints && (
                  <div className="rounded-sm border border-amber-400/60 bg-amber-950/60 px-2.5 py-1.5 text-[10.5px] font-black text-amber-200 tabular-nums">
                    {isKo
                      ? `미투자 포인트: 스탯 ${unspentStats} · 스킬 ${unspentSkills}`
                      : `Unspent Points: Stat ${unspentStats} · Skill ${unspentSkills}`}
                  </div>
                )}
              </div>
            )}

            {/* Active Buffs & Status Pills */}
            {(slotAtkBuffSec > 0 || statusBadges.length > 0) && (
              <div className="flex flex-wrap gap-1.5">
                {slotAtkBuffSec > 0 && (
                  <span
                    data-testid="arena-slot-atk-buff"
                    className="inline-flex items-center rounded-sm border border-amber-400/55 bg-amber-950/80 px-2 py-0.5 text-[10px] font-bold text-amber-200 tabular-nums"
                  >
                    ATK +45% ({slotAtkBuffSec}s)
                  </span>
                )}
                {statusBadges.map((b) => (
                  <span
                    key={b.id}
                    className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[10px] font-black tabular-nums ${
                      b.tone === 'rose'
                        ? 'border-rose-400/65 bg-rose-950/80 text-rose-200'
                        : b.tone === 'emerald'
                          ? 'border-emerald-400/60 bg-emerald-950/80 text-emerald-200'
                          : b.tone === 'sky'
                            ? 'border-sky-400/60 bg-sky-950/80 text-sky-200'
                            : 'border-amber-400/60 bg-amber-950/80 text-amber-200'
                    }`}
                  >
                    {b.label}
                  </span>
                ))}
              </div>
            )}

            {/* Quick Action Buttons (44px+ touch targets) */}
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                data-testid="quest-hud-detail-inventory-btn"
                onClick={() => {
                  setDetailsOpen(false);
                  onClickInventory();
                }}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-sm border border-amber-400/70 bg-amber-900/55 px-3 text-xs font-black text-[#faf5ea] transition-colors hover:bg-amber-800/70"
              >
                <Backpack className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span>{isKo ? '인벤토리 · 장비' : 'Inventory & Gear'}</span>
              </button>
              {isDiaMode && diaClass && (
                <button
                  type="button"
                  data-testid="quest-hud-detail-skills-btn"
                  onClick={() => {
                    setDetailsOpen(false);
                    openDiaSkillTreeWindow();
                  }}
                  className="flex min-h-[44px] shrink-0 items-center justify-center gap-1 rounded-sm border border-sky-400/55 bg-sky-950/65 px-3 text-xs font-black text-sky-100 transition-colors hover:bg-sky-900/75"
                >
                  <GitBranch className="h-3.5 w-3.5 shrink-0 text-sky-300" aria-hidden="true" />
                  <span>{isKo ? '스킬' : 'Skills'}</span>
                  {unspentSkills > 0 && (
                    <span className="rounded-sm bg-amber-400 px-1 py-px text-[9px] font-black text-[#18120e] tabular-nums">
                      +{unspentSkills}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
});

QuestTopLeftHudCard.displayName = 'QuestTopLeftHudCard';
