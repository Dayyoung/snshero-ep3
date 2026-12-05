import React from 'react';
import { Coins, Flame, Sparkles, Wind, Zap } from 'lucide-react';
import { QUEST_ACTIVE_SKILLS } from '../rpgData';
import type { QuestLang } from '../types';

interface QuestBottomHudProps {
  lang: QuestLang;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  xp: number;
  xpToNext: number;
  level: number;
  gold: number;
  hpPotions: number;
  mpPotions: number;
  dashCooldownPct: number;
  activeSkills: Record<string, number>;
  skillCooldowns: Record<string, number>;
  onUseHpPotion: () => void;
  onUseMpPotion: () => void;
  onTriggerDash: () => void;
  onCastSkill: (skillId: string) => void;
}

export const QuestBottomHud: React.FC<QuestBottomHudProps> = ({
  lang,
  hp,
  maxHp,
  mp,
  maxMp,
  xp,
  xpToNext,
  level,
  gold,
  hpPotions,
  mpPotions,
  dashCooldownPct,
  activeSkills,
  skillCooldowns,
  onUseHpPotion,
  onUseMpPotion,
  onTriggerDash,
  onCastSkill,
}) => {
  const isKo = lang === 'ko';
  const hpPct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (mp / Math.max(1, maxMp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (xp / Math.max(1, xpToNext)) * 100));
  const now = Date.now();

  const learnedSkills = QUEST_ACTIVE_SKILLS.filter((sk) => (activeSkills[sk.id] || 0) > 0).slice(0, 4);

  const renderSkillIcon = (el: string, color: string) => {
    if (el === 'fire') return <Flame className="h-4 w-4" style={{ color }} />;
    if (el === 'wind') return <Wind className="h-4 w-4" style={{ color }} />;
    if (el === 'frost') return <Sparkles className="h-4 w-4" style={{ color }} />;
    return <Zap className="h-4 w-4" style={{ color }} />;
  };

  return (
    <div
      data-testid="quest-bottom-hud"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center px-2 pb-1.5 font-mono sm:pb-2.5"
    >
      <div className="pointer-events-auto flex w-full max-w-xl items-end justify-between gap-1.5 sm:gap-3">
        {/* Left Circular HP Orb */}
        <div
          data-testid="hud-hp-orb"
          className="relative flex h-14 w-14 shrink-0 flex-col items-center justify-center overflow-hidden rounded-full border-2 border-amber-300/80 bg-[#1a0a0d] shadow-xl sm:h-16 sm:w-16"
        >
          <div
            className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-red-700 via-rose-600 to-rose-400 transition-all duration-150"
            style={{ height: `${hpPct}%` }}
          />
          <div className="relative z-10 text-center leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            <div className="text-[9px] font-black text-rose-100">HP</div>
            <div className="text-[10px] font-black tabular-nums text-white sm:text-[11px]">
              {Math.round(hp)}
            </div>
          </div>
        </div>

        {/* Center Skill Bar + Potions + Dash + XP/Gold Strip */}
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <div className="flex items-center justify-center gap-1 border border-amber-500/35 bg-[#161310]/90 px-1.5 py-1 shadow-lg sm:gap-1.5 sm:px-2">
            {/* Active Skill Slots (up to 4) */}
            {[0, 1, 2, 3].map((idx) => {
              const sk = learnedSkills[idx];
              if (!sk) {
                return (
                  <div
                    key={idx}
                    className="flex h-11 w-10 items-center justify-center border border-stone-700/80 bg-stone-900/70 text-[9px] text-stone-600 sm:w-11"
                  >
                    {idx + 1}
                  </div>
                );
              }
              const readyAt = skillCooldowns[sk.id] || 0;
              const onCd = readyAt > now;
              const cdSec = onCd ? Math.ceil((readyAt - now) / 1000) : 0;
              return (
                <button
                  key={sk.id}
                  type="button"
                  data-testid={`hud-skill-slot-${idx}`}
                  onClick={() => onCastSkill(sk.id)}
                  title={`${isKo ? sk.nameKo : sk.nameEn} (MP ${sk.mpCost})`}
                  className="relative flex h-11 w-10 flex-col items-center justify-center border border-amber-400/60 bg-[#231d17] hover:bg-[#312820] sm:w-11"
                >
                  {renderSkillIcon(sk.element, sk.color)}
                  <span className="mt-0.5 text-[8px] font-black text-amber-200">
                    Lv.{activeSkills[sk.id]}
                  </span>
                  {onCd && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-[11px] font-black text-white">
                      {cdSec}
                    </div>
                  )}
                </button>
              );
            })}

            <div className="mx-0.5 h-7 w-[1px] bg-stone-700" />

            {/* HP Potion (Q) */}
            <button
              type="button"
              data-testid="hud-hp-potion-btn"
              onClick={onUseHpPotion}
              title={isKo ? '생명력 물약 (Q)' : 'HP Potion (Q)'}
              className="relative flex h-11 w-10 flex-col items-center justify-center border border-rose-500/70 bg-rose-950/75 hover:bg-rose-900/80 sm:w-11"
            >
              <img src="/quest-assets/img/1/item-flask.png" alt="HP" className="h-5 w-5 object-contain" />
              <span className="text-[9px] font-black text-rose-200">{hpPotions}</span>
            </button>

            {/* MP Potion (E) */}
            <button
              type="button"
              data-testid="hud-mp-potion-btn"
              onClick={onUseMpPotion}
              title={isKo ? '마나 물약 (E)' : 'MP Potion (E)'}
              className="relative flex h-11 w-10 flex-col items-center justify-center border border-sky-500/70 bg-sky-950/75 hover:bg-sky-900/80 sm:w-11"
            >
              <img src="/quest-assets/img/1/item-firepotion.png" alt="MP" className="h-5 w-5 object-contain" />
              <span className="text-[9px] font-black text-sky-200">{mpPotions}</span>
            </button>

            {/* Dash (Shift) */}
            <button
              type="button"
              data-testid="hud-dash-btn"
              onClick={onTriggerDash}
              title={isKo ? '회피 질주 (Shift)' : 'Dash (Shift)'}
              className="relative flex h-11 w-10 flex-col items-center justify-center border border-emerald-500/70 bg-emerald-950/75 text-[9px] font-black text-emerald-200 hover:bg-emerald-900/80 sm:w-11"
            >
              <span>DASH</span>
              {dashCooldownPct > 0.05 && (
                <div
                  className="absolute inset-x-0 bottom-0 bg-black/65"
                  style={{ height: `${Math.round(dashCooldownPct * 100)}%` }}
                />
              )}
            </button>
          </div>

          {/* Slim EXP + Gold Bar */}
          <div className="flex w-full max-w-[380px] items-center gap-2 border border-stone-700/80 bg-[#14110e]/90 px-2 py-0.5 text-[10px]">
            <span className="font-black text-amber-300">Lv.{level}</span>
            <div className="h-1.5 flex-1 overflow-hidden bg-stone-800">
              <div className="h-full bg-amber-400 transition-all duration-150" style={{ width: `${xpPct}%` }} />
            </div>
            <span
              data-testid="hud-gold-value"
              className="inline-flex items-center gap-1 font-black text-yellow-300 tabular-nums"
            >
              <Coins className="h-3 w-3" />
              {gold.toLocaleString()}G
            </span>
          </div>
        </div>

        {/* Right Circular MP Orb */}
        <div
          data-testid="hud-mp-orb"
          className="relative flex h-14 w-14 shrink-0 flex-col items-center justify-center overflow-hidden rounded-full border-2 border-sky-300/80 bg-[#081320] shadow-xl sm:h-16 sm:w-16"
        >
          <div
            className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-blue-800 via-sky-600 to-cyan-400 transition-all duration-150"
            style={{ height: `${mpPct}%` }}
          />
          <div className="relative z-10 text-center leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            <div className="text-[9px] font-black text-sky-100">MP</div>
            <div className="text-[10px] font-black tabular-nums text-white sm:text-[11px]">
              {Math.round(mp)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
