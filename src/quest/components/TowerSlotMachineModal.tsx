import React, { useEffect, useRef, useState } from 'react';
import { Flame, Heart, ShieldAlert, Snowflake, Sparkles, Swords, Wind } from 'lucide-react';
import type { TowerSlotOutcomeId } from '../arenaEngine';
import type { QuestLang } from '../types';

type SymbolId = 'silia' | 'kadan' | 'ignis' | 'heal' | 'atk' | 'miss';

interface OutcomeSpec {
  id: TowerSlotOutcomeId;
  symbol: SymbolId;
  weight: number;
  titleKo: string;
  titleEn: string;
  descKo: string;
  descEn: string;
  accent: string;
}

const OUTCOMES: OutcomeSpec[] = [
  {
    id: 'silia_wind',
    symbol: 'silia',
    weight: 16,
    titleKo: '실리아 3연속! 폭풍 바람 필살기',
    titleEn: 'Silia Triple! Gale Storm Ultimate',
    descKo: '전장의 모든 적에게 강력한 광역 바람 데미지를 입힙니다!',
    descEn: 'Unleashes sweeping wind AoE damage to all enemies!',
    accent: '#22d3ee',
  },
  {
    id: 'kadan_ice',
    symbol: 'kadan',
    weight: 16,
    titleKo: '카단 3연속! 절대영도 얼음 필살기',
    titleEn: 'Kadan Triple! Frost Nova Ultimate',
    descKo: '광역 얼음기가 시전되어 모든 적을 6초간 55% 둔화시킵니다!',
    descEn: 'Chills all enemies for 6s (-55% speed) with frost AoE!',
    accent: '#60a5fa',
  },
  {
    id: 'ignis_flame',
    symbol: 'ignis',
    weight: 16,
    titleKo: '이그니스 3연속! 백색화염 필살기',
    titleEn: 'Ignis Triple! White Flame DoT',
    descKo: '백색화염이 작렬하며 모든 적에게 6초간 지속 화상 도트 데미지!',
    descEn: 'Ignites all foes with White Flame burn DoT for 6 seconds!',
    accent: '#fde047',
  },
  {
    id: 'heal_potion',
    symbol: 'heal',
    weight: 16,
    titleKo: '생명의 회복제 당첨!',
    titleEn: 'Vitality Potion Won!',
    descKo: '최대 체력의 35%를 즉시 회복합니다.',
    descEn: 'Immediately restores 35% of your Max HP.',
    accent: '#4ade80',
  },
  {
    id: 'atk_surge',
    symbol: 'atk',
    weight: 16,
    titleKo: '전투 각성! 공격력 +45% (10초)',
    titleEn: 'Battle Surge! ATK +45% (10s)',
    descKo: '10초 동안 모든 공격과 동료 피해가 45% 증가합니다!',
    descEn: 'Boosts all hero & companion damage by +45% for 10 seconds!',
    accent: '#f59e0b',
  },
  {
    id: 'miss',
    symbol: 'miss',
    weight: 20,
    titleKo: '아쉽다! 꽝 (MISS)',
    titleEn: 'Bad Luck! MISS',
    descKo: '이번 회전은 보상 없이 지나갑니다. 10초 후 다시 무료 도전!',
    descEn: 'No reward this spin. Free retry unlocks in 10 seconds!',
    accent: '#94a3b8',
  },
];

const ALL_SYMBOLS: SymbolId[] = ['silia', 'kadan', 'ignis', 'heal', 'atk', 'miss'];

function rollWeightedOutcome(): OutcomeSpec {
  const total = OUTCOMES.reduce((s, o) => s + o.weight, 0);
  let r = Math.random() * total;
  for (const o of OUTCOMES) {
    r -= o.weight;
    if (r <= 0) return o;
  }
  return OUTCOMES[0];
}

function randomSymbolExcept(excluded?: SymbolId[]): SymbolId {
  const pool = ALL_SYMBOLS.filter((s) => !excluded?.includes(s));
  return pool[Math.floor(Math.random() * pool.length)] || 'silia';
}

function buildFinalGrid(outcome: OutcomeSpec): SymbolId[][] {
  // 3 columns × 3 rows; middle row (row index 1) is the active payline
  const midRow: [SymbolId, SymbolId, SymbolId] =
    outcome.id === 'miss'
      ? (() => {
          const a = randomSymbolExcept(['miss']);
          const b = randomSymbolExcept([a]);
          const c = 'miss';
          return [a, b, c];
        })()
      : [outcome.symbol, outcome.symbol, outcome.symbol];

  return [0, 1, 2].map((col) => [
    randomSymbolExcept([midRow[col]]),
    midRow[col],
    randomSymbolExcept([midRow[col]]),
  ]);
}

function renderSymbolCell(sym: SymbolId, isKo: boolean) {
  if (sym === 'silia') {
    return (
      <div className="flex flex-col items-center gap-0.5">
        <img
          src="/quest-assets/arena/icon_skill_celia_gale.webp"
          alt="Silia"
          className="h-9 w-9 rounded-sm border border-cyan-400/70 object-cover"
        />
        <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-cyan-300">
          <Wind className="h-2.5 w-2.5" />
          {isKo ? '실리아' : 'SILIA'}
        </span>
      </div>
    );
  }
  if (sym === 'kadan') {
    return (
      <div className="flex flex-col items-center gap-0.5">
        <img
          src="/quest-assets/arena/icon_skill_frost_seal.webp"
          alt="Kadan"
          className="h-9 w-9 rounded-sm border border-sky-400/70 object-cover"
        />
        <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-sky-300">
          <Snowflake className="h-2.5 w-2.5" />
          {isKo ? '카단' : 'KADAN'}
        </span>
      </div>
    );
  }
  if (sym === 'ignis') {
    return (
      <div className="flex flex-col items-center gap-0.5">
        <img
          src="/quest-assets/arena/icon_skill_ignis_meteor.webp"
          alt="Ignis"
          className="h-9 w-9 rounded-sm border border-amber-300/70 object-cover"
        />
        <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-amber-200">
          <Flame className="h-2.5 w-2.5" />
          {isKo ? '이그니스' : 'IGNIS'}
        </span>
      </div>
    );
  }
  if (sym === 'heal') {
    return (
      <div className="flex flex-col items-center gap-0.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-emerald-400/70 bg-emerald-950/90">
          <Heart className="h-5 w-5 text-emerald-400" />
        </div>
        <span className="text-[9px] font-black text-emerald-300">
          {isKo ? '회복제' : 'POTION'}
        </span>
      </div>
    );
  }
  if (sym === 'atk') {
    return (
      <div className="flex flex-col items-center gap-0.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-amber-400/70 bg-amber-950/90">
          <Swords className="h-5 w-5 text-amber-300" />
        </div>
        <span className="text-[9px] font-black text-amber-300">
          {isKo ? '공격+45%' : 'ATK+45%'}
        </span>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-0.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-slate-500/70 bg-slate-900">
        <ShieldAlert className="h-5 w-5 text-slate-400" />
      </div>
      <span className="text-[9px] font-black text-slate-400">{isKo ? '꽝' : 'MISS'}</span>
    </div>
  );
}

interface TowerSlotMachineModalProps {
  lang: QuestLang;
  onComplete: (outcome: TowerSlotOutcomeId) => void;
}

export const TowerSlotMachineModal: React.FC<TowerSlotMachineModalProps> = ({ lang, onComplete }) => {
  const isKo = lang === 'ko';
  const [outcome] = useState<OutcomeSpec>(() => rollWeightedOutcome());
  const [finalGrid] = useState<SymbolId[][]>(() => buildFinalGrid(outcome));
  const [displayGrid, setDisplayGrid] = useState<SymbolId[][]>(() => [
    ['silia', 'kadan', 'ignis'],
    ['kadan', 'ignis', 'heal'],
    ['ignis', 'heal', 'atk'],
  ]);
  const [stoppedCols, setStoppedCols] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [spinDone, setSpinDone] = useState(false);
  const completedRef = useRef(false);

  const triggerFinish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete(outcome.id);
  };

  useEffect(() => {
    const start = Date.now();
    const spinInterval = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const col0Done = elapsed >= 450;
      const col1Done = elapsed >= 780;
      const col2Done = elapsed >= 1100;
      setStoppedCols([col0Done, col1Done, col2Done]);
      setDisplayGrid([
        col0Done
          ? finalGrid[0]
          : [randomSymbolExcept(), randomSymbolExcept(), randomSymbolExcept()],
        col1Done
          ? finalGrid[1]
          : [randomSymbolExcept(), randomSymbolExcept(), randomSymbolExcept()],
        col2Done
          ? finalGrid[2]
          : [randomSymbolExcept(), randomSymbolExcept(), randomSymbolExcept()],
      ]);
      if (col2Done) {
        window.clearInterval(spinInterval);
        setSpinDone(true);
      }
    }, 85);

    return () => window.clearInterval(spinInterval);
  }, [finalGrid]);

  useEffect(() => {
    if (!spinDone) return;
    const autoResume = window.setTimeout(() => {
      triggerFinish();
    }, 950);
    return () => window.clearTimeout(autoResume);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinDone]);

  const isWin = spinDone && outcome.id !== 'miss';

  return (
    <div
      data-testid="tower-slot-modal"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-3 font-mono text-[#fdfcfc]"
    >
      <div className="w-full max-w-[360px] border border-amber-400/70 bg-[#090d16] p-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#fcd34d]" />
            <h3 className="text-sm font-black tracking-wide text-[#fcd34d]">
              {isKo ? '타워 전장 3×3 슬롯머신' : 'TOWER BATTLE 3×3 SLOT'}
            </h3>
          </div>
          <span className="rounded-sm border border-emerald-400/60 bg-emerald-950 px-1.5 py-0.5 text-[10px] font-black text-emerald-300">
            {isKo ? '무료 · 10초 쿨' : 'FREE · 10s CD'}
          </span>
        </div>

        {/* 3×3 Reels Frame */}
        <div className="relative mt-3 border border-amber-500/40 bg-[#111622] p-2.5">
          {/* Center Payline Marker */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-1 top-1/2 h-[64px] -translate-y-1/2 border-y-2 border-dashed transition-opacity duration-200"
            style={{
              borderColor: isWin ? outcome.accent : 'rgba(252, 211, 77, 0.45)',
              backgroundColor: isWin ? `${outcome.accent}18` : 'rgba(252, 211, 77, 0.04)',
            }}
          />

          <div className="relative z-10 grid grid-cols-3 gap-2">
            {[0, 1, 2].map((colIdx) => (
              <div
                key={colIdx}
                className={`flex flex-col gap-1.5 border p-1 transition ${
                  stoppedCols[colIdx]
                    ? 'border-amber-400/55 bg-[#0c111d]'
                    : 'border-white/15 bg-[#090d16]'
                }`}
              >
                {[0, 1, 2].map((rowIdx) => {
                  const isPayline = rowIdx === 1;
                  return (
                    <div
                      key={rowIdx}
                      className={`flex h-[60px] items-center justify-center rounded-sm border transition ${
                        isPayline
                          ? isWin
                            ? 'border-amber-300 bg-[#192033]'
                            : 'border-amber-400/45 bg-[#141a29]'
                          : 'border-white/5 bg-[#0a0f18] opacity-55'
                      }`}
                    >
                      {renderSymbolCell(displayGrid[colIdx][rowIdx], isKo)}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Outcome / Spin Status */}
        <div
          data-testid="tower-slot-result-banner"
          className="mt-3 min-h-[58px] border border-white/15 bg-[#111622] px-3 py-2 text-center"
        >
          {!spinDone ? (
            <div className="flex h-full flex-col items-center justify-center">
              <div className="text-xs font-black text-amber-300">
                {isKo ? '운명의 릴 회전 중...' : 'SPINNING BATTLE REELS...'}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                {isKo ? '전투가 잠시 일시정지되었습니다' : 'Tower battle paused'}
              </div>
            </div>
          ) : (
            <div>
              <div className="text-xs font-black" style={{ color: outcome.accent }}>
                {isKo ? outcome.titleKo : outcome.titleEn}
              </div>
              <div className="mt-0.5 text-[10px] leading-snug text-slate-300">
                {isKo ? outcome.descKo : outcome.descEn}
              </div>
            </div>
          )}
        </div>

        {/* Resume Action */}
        <button
          type="button"
          data-testid="tower-slot-resume-btn"
          onClick={triggerFinish}
          className="mt-3 flex min-h-[44px] w-full items-center justify-center rounded-sm border border-amber-400/80 bg-[#201d1d] px-4 text-xs font-black text-[#fcd34d] hover:bg-[#2c2727]"
        >
          {spinDone
            ? isKo
              ? '전투 즉시 복귀'
              : 'RESUME BATTLE'
            : isKo
              ? '결과 즉시 확정'
              : 'SKIP SPIN & APPLY'}
        </button>
      </div>
    </div>
  );
};
