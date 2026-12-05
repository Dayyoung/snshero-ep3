import React from 'react';
import { Coins } from 'lucide-react';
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

  return (
    <div
      data-testid="quest-bottom-hud"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center px-2 pb-1.5 font-mono sm:pb-2.5"
    >
      <div className="pointer-events-auto flex w-full max-w-xl items-end justify-between gap-1.5 sm:gap-3">
        {/* Left Ornate Glossy HP Orb */}
        <div
          data-testid="hud-hp-orb"
          className="relative flex h-14 w-14 shrink-0 flex-col items-center justify-center overflow-hidden rounded-full border-2 border-amber-300/90 bg-[#140709] shadow-[0_0_20px_rgba(225,29,72,0.45),inset_0_2px_8px_rgba(0,0,0,0.9)] sm:h-16 sm:w-16"
        >
          <div
            className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-red-800 via-rose-600 to-rose-400 transition-all duration-150"
            style={{ height: `${hpPct}%` }}
          >
            <div className="h-[2px] w-full bg-rose-200/80" />
          </div>
          {/* Specular Glass Highlight */}
          <div className="pointer-events-none absolute top-1 left-2 h-3.5 w-6 rotate-[-22deg] rounded-full bg-white/25 blur-[1px]" />
          <div className="relative z-10 text-center leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            <div className="text-[9px] font-black text-rose-100">HP</div>
            <div className="text-[10px] font-black tabular-nums text-white sm:text-[11px]">
              {Math.round(hp)}
            </div>
          </div>
        </div>

        {/* Center Skill Bar + Illustrated Icons + Potions + Dash + XP/Gold */}
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <div className="flex items-center justify-center gap-1 border border-amber-400/50 bg-[#14100d]/95 px-1.5 py-1 shadow-[0_6px_22px_rgba(0,0,0,0.85)] sm:gap-1.5 sm:px-2">
            {/* Active Skill Slots (up to 4) */}
            {[0, 1, 2, 3].map((idx) => {
              const sk = learnedSkills[idx];
              if (!sk) {
                return (
                  <div
                    key={idx}
                    className="flex h-11 w-10 items-center justify-center border border-stone-700/80 bg-[#0f0c0a] text-[9px] font-bold text-stone-600 sm:w-11"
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
                  className="relative flex h-11 w-10 items-center justify-center overflow-hidden border border-amber-400/75 bg-[#1c1510] hover:border-amber-200 sm:w-11"
                >
                  <img src={sk.iconUrl} alt={isKo ? sk.nameKo : sk.nameEn} className="h-full w-full object-cover" />
                  <span className="absolute right-0.5 bottom-0 bg-black/80 px-1 text-[8px] font-black text-amber-200">
                    {activeSkills[sk.id]}
                  </span>
                  <span className="absolute top-0 left-0.5 text-[8px] font-black text-stone-200 drop-shadow-[0_1px_1px_rgba(0,0,0,1)]">
                    {idx + 1}
                  </span>
                  {onCd && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/72 text-[11px] font-black text-white">
                      {cdSec}
                    </div>
                  )}
                </button>
              );
            })}

            <div className="mx-0.5 h-7 w-[1px] bg-amber-500/30" />

            {/* HP Potion (Q) */}
            <button
              type="button"
              data-testid="hud-hp-potion-btn"
              onClick={onUseHpPotion}
              title={isKo ? '생명력 물약 (Q)' : 'HP Potion (Q)'}
              className="relative flex h-11 w-10 flex-col items-center justify-center border border-rose-500/75 bg-rose-950/80 hover:bg-rose-900/80 sm:w-11"
            >
              <img src="/quest-assets/img/1/item-flask.png" alt="HP" className="h-5 w-5 object-contain" />
              <span className="text-[9px] font-black text-rose-200">{hpPotions}</span>
              <span className="absolute top-0 left-0.5 text-[8px] font-black text-rose-200/80">Q</span>
            </button>

            {/* MP Potion (E) */}
            <button
              type="button"
              data-testid="hud-mp-potion-btn"
              onClick={onUseMpPotion}
              title={isKo ? '마나 물약 (E)' : 'MP Potion (E)'}
              className="relative flex h-11 w-10 flex-col items-center justify-center border border-sky-500/75 bg-sky-950/80 hover:bg-sky-900/80 sm:w-11"
            >
              <img src="/quest-assets/img/1/item-firepotion.png" alt="MP" className="h-5 w-5 object-contain" />
              <span className="text-[9px] font-black text-sky-200">{mpPotions}</span>
              <span className="absolute top-0 left-0.5 text-[8px] font-black text-sky-200/80">E</span>
            </button>

            {/* Dash (Shift) */}
            <button
              type="button"
              data-testid="hud-dash-btn"
              onClick={onTriggerDash}
              title={isKo ? '회피 질주 (Shift)' : 'Dash (Shift)'}
              className="relative flex h-11 w-10 flex-col items-center justify-center border border-emerald-400/75 bg-emerald-950/80 text-[9px] font-black text-emerald-200 hover:bg-emerald-900/80 sm:w-11"
            >
              <span>DASH</span>
              {dashCooldownPct > 0.05 && (
                <div
                  className="absolute inset-x-0 bottom-0 bg-black/68"
                  style={{ height: `${Math.round(dashCooldownPct * 100)}%` }}
                />
              )}
            </button>
          </div>

          {/* Slim EXP + Gold Bar */}
          <div className="flex w-full max-w-[390px] items-center gap-2 border border-amber-500/35 bg-[#120f0c]/95 px-2.5 py-0.5 text-[10px]">
            <span className="font-black text-amber-300">Lv.{level}</span>
            <div className="h-1.5 flex-1 overflow-hidden border border-stone-700 bg-stone-900">
              <div className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-150" style={{ width: `${xpPct}%` }} />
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

        {/* Right Ornate Glossy MP Orb */}
        <div
          data-testid="hud-mp-orb"
          className="relative flex h-14 w-14 shrink-0 flex-col items-center justify-center overflow-hidden rounded-full border-2 border-sky-300/90 bg-[#06101c] shadow-[0_0_20px_rgba(56,189,248,0.45),inset_0_2px_8px_rgba(0,0,0,0.9)] sm:h-16 sm:w-16"
        >
          <div
            className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-blue-900 via-sky-600 to-cyan-300 transition-all duration-150"
            style={{ height: `${mpPct}%` }}
          >
            <div className="h-[2px] w-full bg-cyan-100/80" />
          </div>
          <div className="pointer-events-none absolute top-1 left-2 h-3.5 w-6 rotate-[-22deg] rounded-full bg-white/25 blur-[1px]" />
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
