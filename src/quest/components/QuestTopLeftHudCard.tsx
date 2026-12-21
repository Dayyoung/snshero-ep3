import React from 'react';
import { Backpack, Coins, Users } from 'lucide-react';
import type { QuestLang } from '../types';

export interface QuestTopLeftHudCardProps {
  lang: QuestLang;
  reincarnation: number;
  episodeLabel: string;
  level: number;
  companionNames: string[];
  gold: number;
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
  slotAtkBuffSec = 0,
  onClickInventory,
  testId = 'quest-unified-topleft-hud',
}) => {
  const isKo = lang === 'ko';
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

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClickInventory}
      title={isKo ? '클릭하여 인벤토리 열기' : 'Click to open Inventory'}
      aria-label={isKo ? '영웅 상태 요약 · 클릭하여 인벤토리 열기' : 'Hero Status · Click to open Inventory'}
      className="pointer-events-auto flex min-h-[48px] w-full max-w-none flex-col justify-center gap-1.5 rounded-sm border border-[#241c17]/20 bg-[#faf7f0] px-2.5 py-1.5 text-left font-mono text-[#241c17] transition-colors motion-reduce:transition-none hover:bg-[#f1eadf] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a7849] sm:max-w-[420px] sm:px-3"
    >
      {/* Row 1: Reincarnation + Episode + Inventory indicator */}
      <div className="flex w-full items-center gap-1.5">
        <span
          data-testid="quest-hud-reincarnation"
          className="shrink-0 rounded-sm bg-[#eee3d1] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#74572f] tabular-nums"
        >
          {isKo ? `${reincarnation}환생` : `NG+${reincarnation}`}
        </span>
        <span
          data-testid="quest-hud-stage"
          className="min-w-0 flex-1 line-clamp-2 break-keep text-[11px] font-bold leading-tight sm:text-xs"
        >
          {episodeLabel}
        </span>
        <Backpack className="h-4 w-4 shrink-0 text-[#66574a]" aria-hidden="true" />
      </div>

      {/* Row 2: Level + Companions + Gold (+ optional Slot Buff) */}
      <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 border-t border-[#241c17]/12 pt-1.5 text-[10px] font-semibold leading-none">
        <span
          data-testid="quest-hud-level"
          className="shrink-0 tabular-nums"
        >
          Lv.{level}
        </span>
        <span
          data-testid="quest-hud-companions"
          title={fullPartyText}
          className="inline-flex min-w-0 flex-1 flex-wrap items-center gap-x-1 gap-y-0.5 text-[#4e654f]"
        >
          <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="min-w-0 whitespace-normal break-keep leading-tight">{primaryPartyText}</span>
          {overflowCount > 0 && (
            <span
              data-testid="quest-hud-companions-overflow"
              className="shrink-0 rounded-sm bg-[#e7e2d6] px-1 py-px text-[9px] font-extrabold text-[#3f5540] tabular-nums"
            >
              +{overflowCount}
            </span>
          )}
        </span>
        <span
          data-testid="quest-hud-gold"
          className="ml-auto inline-flex shrink-0 items-center gap-1 text-[#74572f] tabular-nums"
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
