import React, { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';

export interface DiaLootAcquiredDetail {
  id: string;
  nameKo: string;
  nameEn: string;
  rarity: string;
  iconUrl: string;
  statsKo: string[];
  statsEn: string[];
  kind: 'equip' | 'charm' | 'jewel' | 'rune' | 'gem';
}

interface ActiveLootToast extends DiaLootAcquiredDetail {
  instanceKey: string;
}

interface DiaLootToastStackProps {
  lang: 'ko' | 'en';
}

const LOOT_TOAST_TTL_MS = 3400;
const MAX_VISIBLE_TOASTS = 2;

interface RarityVisualMeta {
  labelKo: string;
  labelEn: string;
  borderColor: string;
  accentBar: string;
  badgeBg: string;
  badgeText: string;
  titleColor: string;
  wellRarity: string;
}

function getRarityVisualMeta(rarity: string, kind: DiaLootAcquiredDetail['kind']): RarityVisualMeta {
  if (kind === 'rune' || rarity === 'rune') {
    return {
      labelKo: '룬',
      labelEn: 'RUNE',
      borderColor: 'rgba(251, 146, 60, 0.85)',
      accentBar: '#fb923c',
      badgeBg: 'rgba(154, 52, 18, 0.72)',
      badgeText: '#ffedd5',
      titleColor: '#fdba74',
      wellRarity: 'rune',
    };
  }
  if (kind === 'gem' || rarity === 'gem') {
    return {
      labelKo: '보석',
      labelEn: 'GEM',
      borderColor: 'rgba(192, 132, 252, 0.82)',
      accentBar: '#c084fc',
      badgeBg: 'rgba(88, 28, 135, 0.72)',
      badgeText: '#f3e8ff',
      titleColor: '#e9d5ff',
      wellRarity: 'gem',
    };
  }
  if (rarity === 'runeword') {
    return {
      labelKo: '룬워드',
      labelEn: 'RUNEWORD',
      borderColor: 'rgba(212, 175, 55, 0.92)',
      accentBar: '#d4af37',
      badgeBg: 'rgba(120, 80, 28, 0.78)',
      badgeText: '#fef08a',
      titleColor: '#fde047',
      wellRarity: 'runeword',
    };
  }
  if (rarity === 'unique') {
    return {
      labelKo: '유니크',
      labelEn: 'UNIQUE',
      borderColor: 'rgba(212, 175, 55, 0.92)',
      accentBar: '#d4af37',
      badgeBg: 'rgba(120, 80, 28, 0.78)',
      badgeText: '#fef08a',
      titleColor: '#f5d061',
      wellRarity: 'unique',
    };
  }
  if (rarity === 'set') {
    return {
      labelKo: '세트',
      labelEn: 'SET',
      borderColor: 'rgba(74, 222, 128, 0.85)',
      accentBar: '#4ade80',
      badgeBg: 'rgba(20, 83, 45, 0.78)',
      badgeText: '#dcfce7',
      titleColor: '#86efac',
      wellRarity: 'set',
    };
  }
  if (rarity === 'crafted') {
    return {
      labelKo: '제작',
      labelEn: 'CRAFTED',
      borderColor: 'rgba(251, 146, 60, 0.85)',
      accentBar: '#fb923c',
      badgeBg: 'rgba(124, 45, 18, 0.76)',
      badgeText: '#ffedd5',
      titleColor: '#fdba74',
      wellRarity: 'crafted',
    };
  }
  if (rarity === 'rare') {
    return {
      labelKo: '희귀',
      labelEn: 'RARE',
      borderColor: 'rgba(250, 204, 21, 0.82)',
      accentBar: '#facc15',
      badgeBg: 'rgba(113, 63, 18, 0.75)',
      badgeText: '#fef9c3',
      titleColor: '#fde047',
      wellRarity: 'rare',
    };
  }
  return {
    labelKo: kind === 'charm' ? '부적' : kind === 'jewel' ? '주얼' : '매직',
    labelEn: kind === 'charm' ? 'CHARM' : kind === 'jewel' ? 'JEWEL' : 'MAGIC',
    borderColor: 'rgba(96, 165, 250, 0.8)',
    accentBar: '#60a5fa',
    badgeBg: 'rgba(30, 58, 138, 0.75)',
    badgeText: '#dbeafe',
    titleColor: '#93c5fd',
    wellRarity: 'magic',
  };
}

export const DiaLootToastStack: React.FC<DiaLootToastStackProps> = React.memo(({ lang }) => {
  const isKo = lang === 'ko';
  const [toasts, setToasts] = useState<ActiveLootToast[]>([]);
  const [stageLeftPx, setStageLeftPx] = useState<number>(0);
  const timersRef = useRef<Map<string, number>>(new Map());
  const seqRef = useRef(0);

  useEffect(() => {
    const syncStageLeft = () => {
      const vp = document.getElementById('quest-game-viewport');
      const rect = vp?.getBoundingClientRect();
      setStageLeftPx(rect && rect.left > 0 ? Math.round(rect.left) : 0);
    };
    syncStageLeft();
    window.addEventListener('resize', syncStageLeft);
    window.addEventListener('snshero_ad_removed_updated', syncStageLeft);
    return () => {
      window.removeEventListener('resize', syncStageLeft);
      window.removeEventListener('snshero_ad_removed_updated', syncStageLeft);
    };
  }, []);

  useEffect(() => {
    const timers = timersRef.current;

    const handleLootAcquired = (event: Event) => {
      const detail = (event as CustomEvent<DiaLootAcquiredDetail | undefined>).detail;
      if (!detail || (!detail.nameKo && !detail.nameEn)) return;

      seqRef.current += 1;
      const instanceKey = `${detail.id || 'loot'}_${seqRef.current}`;
      const nextToast: ActiveLootToast = {
        ...detail,
        statsKo: Array.isArray(detail.statsKo) ? detail.statsKo.slice(0, 2) : [],
        statsEn: Array.isArray(detail.statsEn) ? detail.statsEn.slice(0, 2) : [],
        instanceKey,
      };

      setToasts((prev) => {
        const merged = [...prev, nextToast];
        if (merged.length > MAX_VISIBLE_TOASTS) {
          const evicted = merged.slice(0, merged.length - MAX_VISIBLE_TOASTS);
          for (const item of evicted) {
            const oldTimer = timers.get(item.instanceKey);
            if (oldTimer !== undefined) {
              window.clearTimeout(oldTimer);
              timers.delete(item.instanceKey);
            }
          }
          return merged.slice(-MAX_VISIBLE_TOASTS);
        }
        return merged;
      });

      const timerId = window.setTimeout(() => {
        timers.delete(instanceKey);
        setToasts((prev) => prev.filter((t) => t.instanceKey !== instanceKey));
      }, LOOT_TOAST_TTL_MS);
      timers.set(instanceKey, timerId);
    };

    window.addEventListener('snshero:dia-loot-acquired', handleLootAcquired);
    return () => {
      window.removeEventListener('snshero:dia-loot-acquired', handleLootAcquired);
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      data-testid="dia-loot-toast-stack"
      aria-live="polite"
      aria-label={isKo ? '희귀 전리품 획득 알림' : 'Notable loot acquired notifications'}
      className="pointer-events-none fixed bottom-[102px] z-[26] flex w-[224px] flex-col gap-1.5 font-mono sm:bottom-[108px] sm:w-[276px]"
      style={{ left: `${stageLeftPx + 10}px` }}
    >
      {toasts.map((toast) => {
        const meta = getRarityVisualMeta(toast.rarity, toast.kind);
        const title = isKo ? toast.nameKo : toast.nameEn;
        const stats = (isKo ? toast.statsKo : toast.statsEn).slice(0, 2);

        return (
          <div
            key={toast.instanceKey}
            data-testid="dia-loot-toast-card"
            data-loot-rarity={toast.rarity}
            data-loot-kind={toast.kind}
            className="dia-loot-toast-card relative flex items-center gap-2 overflow-hidden rounded-sm border p-1.5 sm:gap-2.5 sm:p-2"
            style={{ borderColor: meta.borderColor }}
          >
            {/* Left Rarity Accent Bar */}
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-[3px]"
              style={{ backgroundColor: meta.accentBar }}
            />

            {/* Prestige Icon Well */}
            <div
              className="dia-d2-icon-well ml-0.5 h-10 w-10 sm:h-11 sm:w-11"
              data-rarity={meta.wellRarity}
            >
              {toast.iconUrl ? (
                <img
                  src={toast.iconUrl}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  className="dia-d2-icon-img"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              ) : (
                <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
              )}
            </div>

            {/* Rarity Tag + Item Name + Up to 2 Compact Stat Pills */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span
                  className="inline-flex shrink-0 items-center rounded-sm px-1 py-px text-[9px] font-black leading-none tracking-wider uppercase"
                  style={{
                    backgroundColor: meta.badgeBg,
                    color: meta.badgeText,
                  }}
                >
                  {isKo ? meta.labelKo : meta.labelEn}
                </span>
                {toast.kind === 'charm' && toast.rarity !== 'magic' && (
                  <span className="shrink-0 rounded-sm bg-white/10 px-1 py-px text-[8px] font-bold leading-none text-stone-200">
                    {isKo ? '부적' : 'CHARM'}
                  </span>
                )}
                <span className="ml-auto shrink-0 text-[8px] font-bold tracking-tight text-stone-400">
                  {isKo ? '획득' : 'LOOT'}
                </span>
              </div>

              <div
                className="mt-0.5 truncate text-[11px] font-black leading-tight sm:text-xs"
                style={{ color: meta.titleColor }}
              >
                {title}
              </div>

              {stats.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {stats.map((stat, idx) => (
                    <span
                      key={idx}
                      className="max-w-full truncate rounded-sm border border-white/12 bg-black/55 px-1 py-px text-[9px] font-bold leading-tight text-[#f3ece0] tabular-nums"
                    >
                      {stat}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Auto-Dismiss Progress Hairline */}
            <div
              aria-hidden="true"
              className="dia-loot-toast-bar pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
              style={{ backgroundColor: meta.accentBar, opacity: 0.78 }}
            />
          </div>
        );
      })}
    </div>
  );
});

DiaLootToastStack.displayName = 'DiaLootToastStack';
