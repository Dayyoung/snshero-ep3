import React, { useEffect, useState } from 'react';
import { Backpack, Coins, Users, ZoomIn } from 'lucide-react';
import type { QuestLang } from '../types';
import { getDiaRpgState, subscribeDiaRpg, type DiaRuntimeUiState } from '../../dia/diaRpgState';
import { DIA_CLASS_MAP } from '../../dia/diaSkillsData';
import { getDiaClassPortraitUrl } from '../../dia/diaSkillSpriteMap';
import { isDiaRuntimeActive } from '../../dia/diaViewMode';

export interface QuestTopLeftHudCardProps {
  lang: QuestLang;
  reincarnation: number;
  episodeLabel: string;
  level: number;
  companionNames: string[];
  gold: number;
  zoom?: number;
  slotAtkBuffSec?: number;
  onClickInventory: () => void;
  testId?: string;
}

export const QuestTopLeftHudCard: React.FC<QuestTopLeftHudCardProps> = React.memo(({
  lang,
  reincarnation,
  episodeLabel,
  level,
  companionNames,
  gold,
  zoom,
  slotAtkBuffSec = 0,
  onClickInventory,
  testId = 'quest-unified-topleft-hud',
}) => {
  const isKo = lang === 'ko';
  const isDiaMode = isDiaRuntimeActive();
  const [diaState, setDiaState] = useState<DiaRuntimeUiState | null>(() =>
    isDiaMode ? getDiaRpgState() : null,
  );
  useEffect(() => {
    if (!isDiaMode) return;
    setDiaState(getDiaRpgState());
    return subscribeDiaRpg((next) => setDiaState(next));
  }, [isDiaMode]);
  const diaClass = isDiaMode && diaState?.profile.classId ? DIA_CLASS_MAP[diaState.profile.classId] : null;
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

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClickInventory}
      title={isKo ? '터치하여 인벤토리 열기' : 'Tap to open Inventory'}
      aria-label={isKo ? '영웅 상태 요약 · 터치하여 인벤토리 열기' : 'Hero Status · Tap to open Inventory'}
      className="pointer-events-auto flex min-h-[48px] w-full max-w-none flex-col justify-center gap-1 rounded-sm border border-[#241c17]/20 bg-[#faf7f0]/96 px-2 py-1.5 text-left font-mono text-[#241c17] shadow-sm transition-colors motion-reduce:transition-none hover:bg-[#f1eadf] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a7849] sm:max-w-[420px] sm:gap-1.5 sm:px-3"
    >
      {/* Row 1: Class Portrait (if Dia) + Reincarnation + Episode + Bag Icon */}
      <div className="flex w-full items-center gap-1.5">
        {diaClass && (
          <div
            data-testid="quest-hud-dia-class"
            className="flex shrink-0 items-center gap-1.5"
          >
            <div className="h-6 w-6 shrink-0 overflow-hidden rounded-sm border border-[#9a7849] bg-[#16110d] shadow-sm">
              <img
                src={getDiaClassPortraitUrl(diaClass.id)}
                alt={isKo ? diaClass.nameKo : diaClass.nameEn}
                decoding="async"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <span className="hidden text-[11px] font-black text-[#704c24] sm:inline">
              {isKo ? diaClass.nameKo : diaClass.nameEn}
            </span>
          </div>
        )}
        <span
          data-testid="quest-hud-reincarnation"
          className="shrink-0 rounded-sm bg-[#eee3d1] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#74572f] tabular-nums"
        >
          {isKo ? `${reincarnation}환생` : `NG+${reincarnation}`}
        </span>
        <span
          data-testid="quest-hud-stage"
          className="min-w-0 flex-1 truncate break-keep text-[11px] font-extrabold leading-tight sm:text-xs"
          title={cleanEpisodeLabel}
        >
          {cleanEpisodeLabel}
        </span>
        {typeof zoom === 'number' && Number.isFinite(zoom) && (
          <span
            data-testid="quest-hud-zoom"
            title={isKo ? `현재 화면 배율 ${zoom.toFixed(2)}x` : `Current Screen Zoom ${zoom.toFixed(2)}x`}
            className="hidden shrink-0 items-center gap-0.5 rounded-sm border border-[#241c17]/15 bg-[#eee3d1] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#5d4628] tabular-nums sm:inline-flex"
          >
            <ZoomIn className="h-2.5 w-2.5 shrink-0 opacity-75" aria-hidden="true" />
            {zoom.toFixed(2)}x
          </span>
        )}
        <Backpack className="h-4 w-4 shrink-0 text-[#66574a]" aria-hidden="true" />
      </div>

      {/* Row 2: Class (mobile compact) + Level + Companions + Res Penalty + Gold (+ optional Slot Buff) */}
      <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-[#241c17]/12 pt-1 text-[10px] font-semibold leading-none sm:pt-1.5">
        {diaClass && (
          <span className="shrink-0 font-black text-[#704c24] sm:hidden">
            {isKo ? diaClass.nameKo : diaClass.nameEn}
          </span>
        )}
        <span
          data-testid="quest-hud-level"
          className="shrink-0 font-extrabold tabular-nums"
        >
          Lv.{level}
        </span>
        <span
          data-testid="quest-hud-companions"
          title={fullPartyText}
          className="inline-flex min-w-0 flex-1 items-center gap-x-1 text-[#4e654f]"
        >
          <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap leading-tight sm:hidden">
            {companionNames.length > 0
              ? isKo
                ? `동료 ${companionNames.length}`
                : `Party ${companionNames.length}`
              : isKo
                ? '단독'
                : 'Solo'}
          </span>
          <span className="hidden min-w-0 truncate break-keep leading-tight sm:inline">{primaryPartyText}</span>
          {overflowCount > 0 && (
            <span
              data-testid="quest-hud-companions-overflow"
              className="hidden shrink-0 rounded-sm bg-[#e7e2d6] px-1 py-px text-[9px] font-extrabold text-[#3f5540] tabular-nums sm:inline"
            >
              +{overflowCount}
            </span>
          )}
        </span>
        {diaState && diaState.derived.resPenalty < 0 && (
          <span className="shrink-0 rounded-sm border border-[#dc2626]/40 bg-[#fef2f2] px-1 py-px text-[9px] font-black text-[#b91c1c] tabular-nums">
            {isKo ? `저항 ${diaState.derived.resPenalty}%` : `Res ${diaState.derived.resPenalty}%`}
          </span>
        )}
        <span
          data-testid="quest-hud-gold"
          className="ml-auto inline-flex shrink-0 items-center gap-1 font-extrabold text-[#74572f] tabular-nums"
        >
          <Coins className="h-3 w-3" aria-hidden="true" />
          {Math.max(0, Math.floor(gold)).toLocaleString()}G
        </span>
        {slotAtkBuffSec > 0 && (
          <span
            data-testid="arena-slot-atk-buff"
            className="inline-flex items-center rounded-sm bg-[#eee3d1] px-1 py-0.5 text-[10px] text-[#74572f] tabular-nums"
          >
            ATK +45% ({slotAtkBuffSec}s)
          </span>
        )}
      </div>
    </button>
  );
});

QuestTopLeftHudCard.displayName = 'QuestTopLeftHudCard';
