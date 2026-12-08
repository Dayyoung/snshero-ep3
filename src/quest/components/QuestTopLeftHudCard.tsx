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

export const QuestTopLeftHudCard: React.FC<QuestTopLeftHudCardProps> = ({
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
  const partyText =
    companionNames.length > 0
      ? companionNames.join('·')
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
      className="pointer-events-auto group flex min-h-[48px] max-w-[235px] flex-col gap-1 border border-amber-400/55 bg-[#120e0b]/92 px-2.5 py-1.5 text-left font-mono shadow-xl transition hover:border-amber-300 hover:bg-[#1c1611]/95 active:scale-[0.99] sm:max-w-[330px] sm:px-3"
    >
      {/* Row 1: Reincarnation + Episode + Inventory indicator */}
      <div className="flex w-full items-center gap-1.5">
        <span
          data-testid="quest-hud-reincarnation"
          className="shrink-0 rounded-sm border border-fuchsia-400/55 bg-fuchsia-950/80 px-1.5 py-0.5 text-[10px] font-black leading-none text-fuchsia-200 tabular-nums"
        >
          {isKo ? `${reincarnation}환생` : `NG+${reincarnation}`}
        </span>
        <span
          data-testid="quest-hud-stage"
          className="min-w-0 flex-1 truncate text-[11px] font-black leading-tight text-amber-200 sm:text-xs"
        >
          {episodeLabel}
        </span>
        <Backpack className="h-3.5 w-3.5 shrink-0 text-amber-300/80 transition group-hover:text-amber-200" />
      </div>

      {/* Row 2: Level + Companions + Gold (+ optional Slot Buff) */}
      <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-bold leading-none">
        <span
          data-testid="quest-hud-level"
          className="shrink-0 rounded-sm border border-amber-500/45 bg-amber-950/80 px-1.5 py-0.5 font-black text-amber-300 tabular-nums"
        >
          Lv.{level}
        </span>
        <span
          data-testid="quest-hud-companions"
          className="inline-flex min-w-0 max-w-[110px] items-center gap-1 truncate text-emerald-300 sm:max-w-[140px]"
        >
          <Users className="h-3 w-3 shrink-0 text-emerald-400" />
          <span className="truncate">{partyText}</span>
        </span>
        <span
          data-testid="quest-hud-gold"
          className="ml-auto inline-flex shrink-0 items-center gap-0.5 font-black text-yellow-300 tabular-nums"
        >
          <Coins className="h-3 w-3 text-amber-400" />
          {Math.max(0, Math.floor(gold)).toLocaleString()}G
        </span>
        {slotAtkBuffSec > 0 && (
          <span
            data-testid="arena-slot-atk-buff"
            className="inline-flex items-center border border-amber-400/70 bg-amber-950/90 px-1 py-0.5 text-[9px] font-black text-amber-200 tabular-nums"
          >
            ATK +45% ({slotAtkBuffSec}s)
          </span>
        )}
      </div>
    </button>
  );
};
