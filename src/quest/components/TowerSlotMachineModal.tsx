import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Flame, Heart, ShieldAlert, Snowflake, Sparkles, Swords, Wind } from 'lucide-react';
import type { TowerSlotOutcomeId } from '../arenaEngine';
import type { QuestLang } from '../types';
import { arcadeAudio } from '../standalone/arcadeAudio';
import {
  QuestOverlayClose,
  QuestOverlayPanel,
  overlayPrimary,
  overlaySection,
} from './QuestOverlayPanel';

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
  isUltimate?: boolean;
}

interface SymVisual {
  img: string | null;
  labelKo: string;
  labelEn: string;
  border: string;
  text: string;
  glow: string;
}

const SYMBOL_VISUALS: Record<SymbolId, SymVisual> = {
  silia: {
    img: '/quest-assets/minigames/slot/sym_celia.webp?v=2',
    labelKo: '실리아',
    labelEn: 'SILIA',
    border: 'border-[#365f4d]',
    text: 'text-[#244c3c]',
    glow: 'rgba(54,95,77,0.18)',
  },
  kadan: {
    img: '/quest-assets/minigames/slot/sym_kadan.webp?v=2',
    labelKo: '카단',
    labelEn: 'KADAN',
    border: 'border-[#255d87]',
    text: 'text-[#1e4d73]',
    glow: 'rgba(30,77,115,0.18)',
  },
  ignis: {
    img: '/quest-assets/minigames/slot/sym_ignis.webp?v=2',
    labelKo: '이그니스',
    labelEn: 'IGNIS',
    border: 'border-[#a12f35]',
    text: 'text-[#8e282d]',
    glow: 'rgba(161,47,53,0.18)',
  },
  heal: {
    img: '/quest-assets/minigames/slot/sym_potion.webp',
    labelKo: '생명비약',
    labelEn: 'ELIXIR',
    border: 'border-[#365f4d]',
    text: 'text-[#2b5742]',
    glow: 'rgba(46,107,78,0.18)',
  },
  atk: {
    img: '/quest-assets/minigames/slot/sym_sword.webp',
    labelKo: '공격+45%',
    labelEn: 'ATK+45%',
    border: 'border-[#704c24]',
    text: 'text-[#704c24]',
    glow: 'rgba(112,76,36,0.18)',
  },
  miss: {
    img: null,
    labelKo: '꽝',
    labelEn: 'MISS',
    border: 'border-[#b8aa98]',
    text: 'text-[#6c5e50]',
    glow: 'rgba(108,94,80,0.12)',
  },
};

const OUTCOMES: OutcomeSpec[] = [
  {
    id: 'silia_wind',
    symbol: 'silia',
    weight: 18,
    titleKo: '실리아 3연속! 녹풍 대폭풍 필살기',
    titleEn: 'Silia Triple! Emerald Gale Ultimate',
    descKo: '화면 전체를 가르는 폭풍 바람 필살기로 모든 적을 휩씁니다!',
    descEn: 'Unleashes full-screen Emerald Gale Ultimate across every enemy!',
    accent: '#285947',
    isUltimate: true,
  },
  {
    id: 'kadan_ice',
    symbol: 'kadan',
    weight: 18,
    titleKo: '카단 3연속! 절대영도 눈보라 필살기',
    titleEn: 'Kadan Triple! Glacial Blizzard Ultimate',
    descKo: '화면 전체가 얼어붙는 절대영도 필살기 + 모든 적 6초간 55% 둔화!',
    descEn: 'Full-screen Glacial Blizzard freezes & chills all foes (-55% SPD, 6s)!',
    accent: '#1e4d73',
    isUltimate: true,
  },
  {
    id: 'ignis_flame',
    symbol: 'ignis',
    weight: 18,
    titleKo: '이그니스 3연속! 백색화염 심판 필살기',
    titleEn: 'Ignis Triple! White Flame Judgment',
    descKo: '하늘을 불태우는 백색화염 필살기 + 모든 적 6초간 화상 도트!',
    descEn: 'Ignites the battlefield with White Flame Ultimate + 6s burn DoT!',
    accent: '#a12f35',
    isUltimate: true,
  },
  {
    id: 'heal_potion',
    symbol: 'heal',
    weight: 16,
    titleKo: '생명의 비약 3연속 당첨!',
    titleEn: 'Vitality Elixir Triple!',
    descKo: '최대 체력의 35%를 즉시 회복합니다.',
    descEn: 'Immediately restores 35% of your Max HP.',
    accent: '#2e6b4e',
  },
  {
    id: 'atk_surge',
    symbol: 'atk',
    weight: 16,
    titleKo: '성검 각성! 공격력 +45% (10초)',
    titleEn: 'Starblade Surge! ATK +45% (10s)',
    descKo: '10초 동안 모든 공격과 동료 피해가 45% 증가합니다!',
    descEn: 'Boosts all hero & companion damage by +45% for 10 seconds!',
    accent: '#704c24',
  },
  {
    id: 'miss',
    symbol: 'miss',
    weight: 14,
    titleKo: '아쉽다! 꽝 (MISS)',
    titleEn: 'Near Miss! Try Again',
    descKo: '이번 회전은 아깝게 빗나갔습니다. 10초 후 무료 재도전!',
    descEn: 'Missed by a hair! Free retry unlocks in 10 seconds!',
    accent: '#6c5e50',
  },
];

const ALL_SYMBOLS: SymbolId[] = ['silia', 'kadan', 'ignis', 'heal', 'atk', 'miss'];
const STRIP_LENGTH = 20;
const VISIBLE_ROWS = 3;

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
  const midRow: [SymbolId, SymbolId, SymbolId] =
    outcome.id === 'miss'
      ? (() => {
          const hero = (['silia', 'kadan', 'ignis'] as SymbolId[])[Math.floor(Math.random() * 3)];
          // 50% near-miss tension on 2 matching hero symbols before reel 2 lands on miss!
          return Math.random() < 0.55
            ? [hero, hero, 'miss']
            : [hero, randomSymbolExcept([hero, 'miss']), 'miss'];
        })()
      : [outcome.symbol, outcome.symbol, outcome.symbol];

  return [0, 1, 2].map((col) => [
    randomSymbolExcept([midRow[col]]),
    midRow[col],
    randomSymbolExcept([midRow[col]]),
  ]);
}

function buildReelStrips(finalGrid: SymbolId[][]): SymbolId[][] {
  return [0, 1, 2].map((col) => {
    const filler = Array.from({ length: STRIP_LENGTH - VISIBLE_ROWS }, () => randomSymbolExcept(['miss']));
    return [...filler, ...finalGrid[col]];
  });
}

function renderMedallionCell(sym: SymbolId, isKo: boolean, isHighlighted: boolean) {
  const vis = SYMBOL_VISUALS[sym];
  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-sm border px-1 py-0.5 transition-transform duration-200 ${
        isHighlighted
          ? `scale-[1.03] border-2 ${vis.border} bg-[#f6ecd6]`
          : 'border-[#ded3c7] bg-[#faf7f0]'
      }`}
    >
      {vis.img ? (
        <img
          src={vis.img}
          alt={isKo ? vis.labelKo : vis.labelEn}
          className="h-[52px] w-[52px] object-contain sm:h-[58px] sm:w-[58px]"
          draggable={false}
        />
      ) : (
        <div className="flex h-[48px] w-[48px] items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#efe7da]">
          <ShieldAlert className="h-6 w-6 text-[#6c5e50]" />
        </div>
      )}
      <span
        className={`mt-0.5 inline-flex items-center gap-0.5 text-[9px] font-black leading-none tracking-tight ${vis.text}`}
      >
        {sym === 'silia' && <Wind className="h-2.5 w-2.5" />}
        {sym === 'kadan' && <Snowflake className="h-2.5 w-2.5" />}
        {sym === 'ignis' && <Flame className="h-2.5 w-2.5" />}
        {sym === 'heal' && <Heart className="h-2.5 w-2.5" />}
        {sym === 'atk' && <Swords className="h-2.5 w-2.5" />}
        <span>{isKo ? vis.labelKo : vis.labelEn}</span>
      </span>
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
  const strips = useMemo(() => buildReelStrips(finalGrid), [finalGrid]);

  const [reelOffsets, setReelOffsets] = useState<[number, number, number]>([0, 0, 0]);
  const [reelBlurs, setReelBlurs] = useState<[number, number, number]>([0, 0, 0]);
  const [stoppedCols, setStoppedCols] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [teasingCol2, setTeasingCol2] = useState<boolean>(false);
  const [cabinetShake, setCabinetShake] = useState<boolean>(false);
  const [spinDone, setSpinDone] = useState<boolean>(false);

  const completedRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const triggerFinish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    onComplete(outcome.id);
  };

  useEffect(() => {
    arcadeAudio.unlock();
    arcadeAudio.playSlotLever();

    const targetShift = STRIP_LENGTH - VISIBLE_ROWS;
    const isNearMissOrMatch = finalGrid[0][1] === finalGrid[1][1] && finalGrid[0][1] !== 'miss';
    const stopTimes = [580, 940, isNearMissOrMatch ? 1680 : 1280];
    const bounceDur = 200;
    const stopped: [boolean, boolean, boolean] = [false, false, false];
    let teaseFired = false;
    let lastTick = 0;
    const startMs = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startMs;
      const nextOffsets: [number, number, number] = [0, 0, 0];
      const nextBlurs: [number, number, number] = [0, 0, 0];
      let allDone = true;

      if (isNearMissOrMatch && !teaseFired && stopped[1]) {
        teaseFired = true;
        setTeasingCol2(true);
        arcadeAudio.playTeaseTension();
      }

      if (elapsed - lastTick > 78 && !stopped[2]) {
        lastTick = elapsed;
        arcadeAudio.playReelTick();
      }

      for (let col = 0; col < 3; col++) {
        const stopAt = stopTimes[col];
        if (elapsed < stopAt) {
          allDone = false;
          const p = elapsed / stopAt;
          if (p < 0.08) {
            const k = p / 0.08;
            nextOffsets[col] = -0.32 * Math.sin(k * Math.PI);
            nextBlurs[col] = 0.5;
          } else {
            const sp = (p - 0.08) / 0.92;
            const eased = 1 - Math.pow(1 - sp, 2.3);
            nextOffsets[col] = eased * targetShift;
            nextBlurs[col] = Math.min(5.0, (1 - sp) * 6.0);
          }
        } else if (elapsed < stopAt + bounceDur) {
          allDone = false;
          if (!stopped[col]) {
            stopped[col] = true;
            setStoppedCols([stopped[0], stopped[1], stopped[2]]);
            arcadeAudio.playReelStop(col, finalGrid[col][1] !== 'miss');
            if (col === 2) setTeasingCol2(false);
          }
          const bp = (elapsed - stopAt) / bounceDur;
          const overshoot = Math.sin(bp * Math.PI) * 0.3 * (1 - bp * 0.45);
          nextOffsets[col] = targetShift + overshoot;
          nextBlurs[col] = 0;
        } else {
          if (!stopped[col]) {
            stopped[col] = true;
            setStoppedCols([stopped[0], stopped[1], stopped[2]]);
            arcadeAudio.playReelStop(col, finalGrid[col][1] !== 'miss');
            if (col === 2) setTeasingCol2(false);
          }
          nextOffsets[col] = targetShift;
          nextBlurs[col] = 0;
        }
      }

      setReelOffsets(nextOffsets);
      setReelBlurs(nextBlurs);

      if (!allDone) {
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      rafRef.current = null;
      setTeasingCol2(false);
      setSpinDone(true);
      if (outcome.id !== 'miss') {
        arcadeAudio.playSlotWin(outcome.isUltimate ? 'mega' : 'big');
        setCabinetShake(true);
        window.setTimeout(() => setCabinetShake(false), 420);
      }
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [finalGrid, outcome]);

  // Auto-activate immediately once reels lock in (no button press needed!)
  useEffect(() => {
    if (!spinDone) return;
    const autoResume = window.setTimeout(() => {
      triggerFinish();
    }, outcome.id !== 'miss' ? 420 : 560);
    return () => window.clearTimeout(autoResume);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinDone, outcome.id]);

  const isWin = spinDone && outcome.id !== 'miss';

  return (
    <div
      data-testid="tower-slot-modal"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#241c17]/55 p-3 font-mono"
    >
      <style>{`
        @keyframes towerSlotShake {
          0%, 100% { transform: translate(0, 0); }
          20% { transform: translate(-6px, 4px); }
          40% { transform: translate(6px, -4px); }
          60% { transform: translate(-4px, -3px); }
          80% { transform: translate(4px, 3px); }
        }
        .tower-slot-shake { animation: towerSlotShake 0.38s ease-in-out; }
        @media (prefers-reduced-motion: reduce) {
          .tower-slot-shake { animation: none; }
        }
      `}</style>

      <QuestOverlayPanel
        labelledBy="tower-slot-title"
        onDismiss={() => onComplete(outcome.id)}
        className={`max-w-[404px] p-4 ${cabinetShake ? 'tower-slot-shake' : ''}`}
      >
        <QuestOverlayClose
          onClick={() => onComplete(outcome.id)}
          label={isKo ? '닫기' : 'Close'}
          testId="tower-slot-close-btn"
        />

        {/* Light Paper Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#cfc3b5] pb-2.5 pr-12">
          <div className="flex min-w-0 items-center gap-2">
            <Crown className="h-4 w-4 shrink-0 text-[#704c24]" aria-hidden="true" />
            <h3 id="tower-slot-title" className="text-xs font-black tracking-wide text-[#241c17] sm:text-sm">
              {isKo ? '타워 로열 3×3 필살기 슬롯' : 'ROYAL TOWER 3×3 ULTIMATE SLOT'}
            </h3>
          </div>
          <span className="rounded-sm border border-[#365f4d] bg-[#365f4d] px-2 py-0.5 text-[10px] font-bold text-[#faf7f0]">
            {isKo ? '무료 · 10초 쿨' : 'FREE · 10s'}
          </span>
        </div>

        {/* 3-Reel Drum Viewport (Light Inset Paper) */}
        <div
          data-testid="tower-slot-reels-viewport"
          className="relative mt-3 overflow-hidden border border-[#cfc3b5] bg-[#f5eee3] p-2"
        >
          {/* Center Payline Highlight & Side Pointer Triangles */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-[82px] -translate-y-1/2 border-y-2 transition-colors duration-200"
            style={{
              borderColor: isWin ? outcome.accent : '#a12f35',
              backgroundColor: isWin ? 'rgba(112, 76, 36, 0.12)' : 'rgba(161, 47, 53, 0.06)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-0.5 z-30 -translate-y-1/2 text-[11px] font-black text-[#a12f35]"
          >
            ▶
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-0.5 z-30 -translate-y-1/2 text-[11px] font-black text-[#a12f35]"
          >
            ◀
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-2">
            {[0, 1, 2].map((col) => {
              const isTease = col === 2 && teasingCol2;
              const offset = reelOffsets[col];
              const blurPx = reelBlurs[col];
              return (
                <div
                  key={col}
                  data-testid={`tower-slot-reel-${col}`}
                  className={`relative h-[240px] overflow-hidden border ${
                    isTease
                      ? 'border-2 border-[#a12f35] bg-[#fdf4ea]'
                      : stoppedCols[col]
                        ? 'border-[#95877a] bg-[#faf7f0]'
                        : 'border-[#ded3c7] bg-[#faf7f0]'
                  }`}
                >
                  {/* Moving physics strip (exact STRIP_LENGTH percent shift!) */}
                  <div
                    className="absolute inset-x-0 top-0 flex flex-col will-change-transform"
                    style={{
                      transform: `translate3d(0, -${(offset / STRIP_LENGTH) * 100}%, 0)`,
                      height: `${(STRIP_LENGTH / VISIBLE_ROWS) * 100}%`,
                      filter: blurPx > 0.35 ? `blur(${blurPx.toFixed(1)}px)` : undefined,
                    }}
                  >
                    {strips[col].map((sym, rowIdx) => {
                      const isFinalPaylineRow =
                        spinDone && rowIdx === STRIP_LENGTH - VISIBLE_ROWS + 1;
                      return (
                        <div
                          key={`${col}-${rowIdx}`}
                          className="p-1"
                          style={{ height: `${100 / STRIP_LENGTH}%` }}
                        >
                          {renderMedallionCell(sym, isKo, isWin && isFinalPaylineRow)}
                        </div>
                      );
                    })}
                  </div>

                  {/* Subtle top & bottom paper drum fades */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 z-10 h-8 bg-gradient-to-b from-[#f5eee3]/90 to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-8 bg-gradient-to-t from-[#f5eee3]/90 to-transparent"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Outcome Marquee Box */}
        <div
          data-testid="tower-slot-result-banner"
          className={`${overlaySection} mt-3 min-h-[62px] px-3 py-2 text-center`}
        >
          {!spinDone ? (
            <div className="flex h-full flex-col items-center justify-center">
              <div className="flex items-center gap-1.5 text-xs font-black text-[#704c24]">
                <Sparkles className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                <span>
                  {teasingCol2
                    ? isKo
                      ? '3연속 필살기 찬스! 마지막 릴 감속 중...'
                      : 'TRIPLE ULTIMATE CHANCE! FINAL REEL...'
                    : isKo
                      ? '로열 3릴 물리 드럼 고속 회전 중...'
                      : 'SPINNING ROYAL PHYSICS DRUMS...'}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-[#6c5e50]">
                {isKo ? '전투가 잠시 일시정지되었습니다' : 'Tower battle paused while spinning'}
              </div>
            </div>
          ) : (
            <div>
              <div className="text-xs font-black sm:text-sm" style={{ color: outcome.accent }}>
                {isKo ? outcome.titleKo : outcome.titleEn}
              </div>
              <div className="mt-0.5 text-[10.5px] leading-snug text-[#241c17]">
                {isKo ? outcome.descKo : outcome.descEn}
              </div>
            </div>
          )}
        </div>

        {/* Auto-Activate Footer (44px+ touch targets) */}
        {spinDone ? (
          <div
            data-testid="tower-slot-auto-activating"
            className={`mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-sm border px-4 text-xs font-black ${
              isWin
                ? 'border-[#365f4d] bg-[#e7f1eb] text-[#244335]'
                : 'border-[#cfc3b5] bg-[#f5eee3] text-[#5b4f43]'
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>
              {isWin
                ? isKo
                  ? '당첨! 버튼 없이 자동 발동 중...'
                  : 'MATCHED! AUTO-ACTIVATING...'
                : isKo
                  ? '전투로 자동 복귀 중...'
                  : 'RETURNING TO BATTLE...'}
            </span>
          </div>
        ) : (
          <button
            type="button"
            data-testid="tower-slot-resume-btn"
            onClick={triggerFinish}
            className={`${overlayPrimary} mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isKo ? '회전 건너뛰기 (즉시 발동)' : 'SKIP SPIN (INSTANT APPLY)'}</span>
          </button>
        )}
      </QuestOverlayPanel>
    </div>
  );
};
