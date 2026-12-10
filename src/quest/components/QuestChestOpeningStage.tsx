import React, { useEffect, useState } from 'react';
import { Sparkles, CheckCircle2, PackageOpen } from 'lucide-react';
import type { PaidQuestChestTier } from '../../hearthstone/paymentGateway';
import { EQUIP_SLOT_LABELS, RARITY_COLORS, formatStatLabel } from '../rpgData';
import type { ItemRarity, QuestEquipItem, QuestLang } from '../types';

interface QuestChestOpeningStageProps {
  lang: QuestLang;
  tier: PaidQuestChestTier;
  items: QuestEquipItem[];
  onDone: () => void;
}

const RARITY_GLOW: Record<ItemRarity, string> = {
  common: 'rgba(148,163,184,0.45)',
  magic: 'rgba(56,189,248,0.72)',
  rare: 'rgba(168,85,247,0.82)',
  legendary: 'rgba(250,204,21,0.95)',
  mythic: 'rgba(239,68,68,0.98)',
};

const TIER_META: Record<PaidQuestChestTier, { ko: string; en: string; color: string; bg: string }> = {
  bronze: { ko: '동상자', en: 'Bronze Chest', color: '#d97706', bg: 'linear-gradient(135deg, #92400e, #b45309, #f59e0b)' },
  silver: { ko: '은상자', en: 'Silver Chest', color: '#cbd5e1', bg: 'linear-gradient(135deg, #475569, #94a3b8, #e2e8f0)' },
  gold: { ko: '황금상자', en: 'Golden Chest', color: '#facc15', bg: 'linear-gradient(135deg, #a16207, #eab308, #fef08a)' },
};

export const QuestChestOpeningStage: React.FC<QuestChestOpeningStageProps> = ({
  lang,
  tier,
  items,
  onDone,
}) => {
  const isKo = lang === 'ko';
  const [stage, setStage] = useState<'ready' | 'bursting' | 'dealt'>('ready');
  const [revealed, setRevealed] = useState<boolean[]>(() => items.map(() => false));
  const [burstFlash, setBurstFlash] = useState(false);
  const [shake, setShake] = useState(false);
  const [ringIdx, setRingIdx] = useState<number | null>(null);

  const meta = TIER_META[tier];
  const allRevealed = revealed.length > 0 && revealed.every(Boolean);

  const handleOpenChest = () => {
    if (stage !== 'ready') return;
    setStage('bursting');
    setShake(true);
    window.setTimeout(() => {
      setBurstFlash(true);
    }, 360);
    window.setTimeout(() => {
      setStage('dealt');
      setShake(false);
    }, 560);
    window.setTimeout(() => {
      setBurstFlash(false);
    }, 820);
  };

  const revealCardAt = (idx: number) => {
    if (stage !== 'dealt' || revealed[idx]) return;
    const item = items[idx];
    setRevealed((prev) => prev.map((v, i) => (i === idx ? true : v)));
    setRingIdx(idx);
    if (item && (item.rarity === 'legendary' || item.rarity === 'mythic')) {
      setShake(true);
      window.setTimeout(() => setShake(false), 380);
    }
    window.setTimeout(() => setRingIdx((cur) => (cur === idx ? null : cur)), 560);
  };

  const revealAll = () => {
    if (stage !== 'dealt') return;
    items.forEach((_, idx) => {
      window.setTimeout(() => {
        revealCardAt(idx);
      }, idx * 140);
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (stage === 'ready') handleOpenChest();
        else if (stage === 'dealt' && !allRevealed) revealAll();
        else if (allRevealed) onDone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, allRevealed]);

  return (
    <div
      className={`relative overflow-hidden rounded-sm border-2 border-[#231e19] bg-[#181410] p-4 sm:p-5 text-white ${
        shake ? 'quest-chest-shake' : ''
      }`}
      data-testid="quest-chest-opening-stage"
    >
      {/* Rising Ember Motes */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 14 }).map((_, i) => (
          <span
            key={i}
            className="quest-chest-ember absolute rounded-full"
            style={{
              left: `${6 + ((i * 7) % 88)}%`,
              bottom: '-8px',
              width: `${4 + (i % 3) * 2}px`,
              height: `${4 + (i % 3) * 2}px`,
              background: meta.color,
              animationDelay: `${(i * 0.27) % 2.4}s`,
              animationDuration: `${2.2 + (i % 4) * 0.5}s`,
            }}
          />
        ))}
      </div>

      {/* Golden Explosion Flash */}
      {burstFlash && (
        <div
          className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
          style={{ background: 'radial-gradient(circle, rgba(254,240,138,0.95) 0%, rgba(245,158,11,0.55) 45%, transparent 78%)' }}
        />
      )}

      {/* Stage 1 & 2: Floating Altar Chest -> Tremble & Burst */}
      {stage !== 'dealt' && (
        <div className="relative z-10 flex min-h-[260px] flex-col items-center justify-center py-4 text-center">
          <div className="mb-2 text-xs font-black tracking-widest uppercase text-amber-300">
            {isKo ? `${meta.ko} 개봉 제단` : `${meta.en} Altar`}
          </div>
          <button
            type="button"
            onClick={handleOpenChest}
            data-testid="quest-chest-burst-trigger"
            className={`relative flex h-36 w-36 cursor-pointer flex-col items-center justify-center rounded-sm border-[3px] border-[#fef08a] shadow-2xl transition-transform ${
              stage === 'bursting' ? 'quest-chest-tremble' : 'quest-chest-float hover:scale-105'
            }`}
            style={{
              background: meta.bg,
              boxShadow:
                stage === 'bursting'
                  ? `0 0 85px 28px ${meta.color}`
                  : `0 0 36px 8px rgba(250, 204, 21, 0.35)`,
            }}
          >
            <PackageOpen className="h-14 w-14 text-[#1c1917] drop-shadow" />
            <span className="mt-1 rounded-sm bg-[#1c1917]/85 px-2.5 py-0.5 text-xs font-black text-amber-200">
              {isKo ? meta.ko : meta.en}
            </span>
          </button>
          <p className="mt-4 text-xs font-bold text-amber-100/90">
            {stage === 'bursting'
              ? (isKo ? '봉인이 해제되고 있습니다...!' : 'Breaking the seal...!')
              : (isKo ? '상자를 클릭(또는 스페이스바)하여 개봉하세요!' : 'Click the chest (or press Space) to open!')}
          </p>
        </div>
      )}

      {/* Stage 3 & 4: Radial Card Fan -> 3D Lift Flip + Rarity Shockwave Ring */}
      {stage === 'dealt' && (
        <div className="relative z-10">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-black text-amber-300 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4" />
                {isKo ? `${meta.ko} 전리품 (${items.length}개)` : `${meta.en} Spoils (${items.length})`}
              </div>
              <div className="text-[11px] font-bold text-stone-300">
                {allRevealed
                  ? (isKo ? '모든 장비가 인벤토리에 지급되었습니다!' : 'All equipment added to your inventory!')
                  : (isKo ? '카드를 클릭해 3D 뒤집기로 장비를 공개하세요!' : 'Tap each card to flip & reveal!')}
              </div>
            </div>
            {!allRevealed && (
              <button
                type="button"
                onClick={revealAll}
                data-testid="quest-chest-reveal-all-btn"
                className="bq-btn-stone min-h-[44px] px-3.5 py-2 text-xs font-black text-white"
              >
                {isKo ? '모두 공개' : 'Reveal All'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {items.map((item, idx) => {
              const isOpen = revealed[idx];
              const isHighRarity = item.rarity === 'legendary' || item.rarity === 'mythic';
              const glow = RARITY_GLOW[item.rarity] || RARITY_GLOW.common;
              return (
                <button
                  key={item.uid}
                  type="button"
                  onClick={() => revealCardAt(idx)}
                  data-testid={`quest-chest-card-${idx}`}
                  className="group relative min-h-[138px] cursor-pointer text-left [perspective:1100px]"
                >
                  {/* Shockwave Burst Ring on Reveal */}
                  {ringIdx === idx && (
                    <span
                      className="quest-flip-ring pointer-events-none absolute inset-0 z-20 rounded-sm border-4"
                      style={{ borderColor: glow }}
                    />
                  )}

                  <div
                    className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d]"
                    style={{
                      transform: isOpen ? 'rotateY(180deg) translateY(-4px)' : 'rotateY(0deg)',
                    }}
                  >
                    {/* Card Back (Hover previews rarity aura!) */}
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center rounded-sm border-2 border-amber-400/70 bg-[#2a2219] p-3 text-center [backface-visibility:hidden] transition-shadow group-hover:scale-[1.03]"
                      style={{
                        boxShadow: `0 0 18px ${glow}`,
                      }}
                    >
                      <Sparkles className="h-7 w-7 text-amber-300" />
                      <span className="mt-1.5 text-[11px] font-black text-amber-200">
                        {isKo ? '터치하여 공개' : 'TAP TO REVEAL'}
                      </span>
                    </div>

                    {/* Card Front */}
                    <div
                      className="relative flex h-full min-h-[138px] flex-col justify-between overflow-hidden rounded-sm border-2 bg-[#ddd7c2] p-2.5 text-[#231f1a] [backface-visibility:hidden] [transform:rotateY(180deg)]"
                      style={{
                        borderColor: RARITY_COLORS[item.rarity],
                        boxShadow: isHighRarity ? `0 0 24px ${glow}` : 'none',
                      }}
                    >
                      {isHighRarity && (
                        <div
                          className="quest-rays-spin pointer-events-none absolute -inset-8 opacity-25"
                          style={{
                            background: `conic-gradient(from 0deg, transparent, ${RARITY_COLORS[item.rarity]}, transparent, ${RARITY_COLORS[item.rarity]}, transparent)`,
                          }}
                        />
                      )}
                      <div className="relative z-10">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="rounded-sm px-1.5 py-0.5 text-[9px] font-black uppercase text-white"
                            style={{ backgroundColor: RARITY_COLORS[item.rarity] }}
                          >
                            {item.rarity}
                          </span>
                          <span className="text-[10px] font-bold text-[#524b3e]">
                            {isKo ? EQUIP_SLOT_LABELS[item.slot].ko : EQUIP_SLOT_LABELS[item.slot].en}
                          </span>
                        </div>
                        <div className="mt-1.5 text-xs font-black leading-tight text-[#231f1a]">
                          {isKo ? item.nameKo : item.nameEn}
                        </div>
                      </div>
                      <div className="relative z-10 mt-2 border-t border-[#b5ad94] pt-1 text-[10px] font-bold text-[#3f382d]">
                        <div>
                          {formatStatLabel(item.baseStat.stat, lang)} +{item.baseStat.value}
                        </div>
                        <div className="text-[#6b6252]">Lv.{item.level}</div>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={onDone}
              data-testid="quest-chest-finish-btn"
              className="bq-btn-red flex min-h-[44px] items-center gap-1.5 px-5 py-2 text-xs font-black text-white"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isKo ? '인벤토리 수령 완료' : 'Collect to Inventory'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
