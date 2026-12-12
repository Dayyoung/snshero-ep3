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

export const QuestBottomHud: React.FC<QuestBottomHudProps> = React.memo(({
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
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center px-1.5 pb-1.5 font-mono sm:px-3 sm:pb-2.5"
    >
      <div className="pointer-events-auto flex w-full max-w-[540px] items-end justify-center gap-1.5 sm:gap-2.5">
        {/* Left Diablo 2 / PoE 2 3D Sculpted Blood-Red Glass HP Orb */}
        <div
          data-testid="hud-hp-orb"
          title={`HP ${Math.round(hp)} / ${Math.round(maxHp)}`}
          className="relative flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full border-[2.5px] border-amber-400/85 bg-[#120406] shadow-[0_6px_18px_rgba(0,0,0,0.85),0_0_12px_rgba(220,38,38,0.35)] sm:h-[74px] sm:w-[74px]"
        >
          {/* Inner Recessed Glass Sphere */}
          <div className="relative h-full w-full overflow-hidden rounded-full bg-[radial-gradient(circle_at_35%_30%,#2d0a10_0%,#140407_65%,#070102_100%)]">
            {/* 3D Liquid Fill */}
            <div
              className="absolute inset-x-0 bottom-0 transition-[height] duration-150 motion-reduce:transition-none"
              style={{
                height: `${hpPct}%`,
                background:
                  hpPct <= 30
                    ? 'radial-gradient(circle at 32% 28%, #fda4af 0%, #e11d48 42%, #881337 82%, #3b0712 100%)'
                    : 'radial-gradient(circle at 32% 28%, #ff7b89 0%, #dc2626 42%, #7f1d1d 82%, #38060a 100%)',
              }}
            >
              {/* Luminous Liquid Meniscus Surface */}
              {hpPct > 3 && hpPct < 99 && (
                <div className="h-[3px] w-full bg-gradient-to-r from-rose-300/20 via-rose-100/95 to-rose-300/20 shadow-[0_0_6px_rgba(254,205,211,0.9)]" />
              )}
            </div>

            {/* 3D Spherical Depth Shadow (vignette around inner glass rim) */}
            <div
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                boxShadow:
                  'inset 0 4px 10px rgba(255,255,255,0.22), inset 0 -10px 16px rgba(0,0,0,0.82), inset -6px -4px 12px rgba(0,0,0,0.55)',
              }}
            />

            {/* Top-Left Curved Specular Glass Highlight */}
            <div
              className="pointer-events-none absolute top-[10%] left-[15%] h-[28%] w-[44%] -rotate-[26deg] rounded-full"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.12) 68%, rgba(255,255,255,0) 100%)',
              }}
            />
            {/* Secondary Small Specular Glint */}
            <div className="pointer-events-none absolute top-[22%] right-[18%] h-[10%] w-[10%] rounded-full bg-white/45 blur-[0.5px]" />
            {/* Bottom Rim Bounce Light */}
            <div className="pointer-events-none absolute inset-x-[22%] bottom-[6%] h-[10%] rounded-full bg-rose-300/25 blur-[2px]" />

            {/* Crisp Value Overlay */}
            <div className="relative z-10 flex h-full w-full flex-col items-center justify-center text-center leading-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              <span className="text-[8px] font-black tracking-wider text-rose-100/90 sm:text-[9px]">HP</span>
              <span className="text-[11px] font-black tabular-nums text-white sm:text-xs">
                {Math.round(hp)}
              </span>
            </div>
          </div>
        </div>

        {/* Center Ornate Action Bar (4 Skills + Q/E Potions + Dash) + Diablo 2 / PoE 2 10-Segment EXP Bar */}
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <div className="flex flex-col items-center justify-center gap-1 border border-amber-500/55 bg-[#15110d]/95 p-1 shadow-[0_6px_16px_rgba(0,0,0,0.8)] sm:flex-row sm:gap-1.5 sm:px-2">
            {/* Active Skill Slots (up to 4) */}
            <div className="flex items-center justify-center gap-1 sm:gap-1.5">
              {[0, 1, 2, 3].map((idx) => {
                const sk = learnedSkills[idx];
                if (!sk) {
                  return (
                    <div
                      key={idx}
                      className="flex h-11 w-11 shrink-0 items-center justify-center border border-stone-700/80 bg-[#0d0a08] text-[10px] font-bold text-stone-600"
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
                    className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border border-amber-400/75 bg-[#1c1510] hover:border-amber-200"
                  >
                    <img src={sk.iconUrl} alt={isKo ? sk.nameKo : sk.nameEn} className="h-full w-full object-cover" />
                    <span className="absolute right-0 bottom-0 bg-black/80 px-0.5 text-[9px] font-black text-amber-200">
                      {activeSkills[sk.id]}
                    </span>
                    <span className="absolute top-0 left-0 bg-black/65 px-0.5 text-[9px] font-black text-stone-200">
                      {idx + 1}
                    </span>
                    {onCd && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/75 text-xs font-black text-white tabular-nums">
                        {cdSec}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="hidden h-7 w-px shrink-0 bg-amber-500/35 sm:block" aria-hidden="true" />

            {/* HP/MP Potions & Dash — 44px+ touch targets on mobile */}
            <div className="flex w-full items-center justify-center gap-1 sm:w-auto sm:gap-1.5">
              {/* HP Potion (Q) */}
              <button
                type="button"
                data-testid="hud-hp-potion-btn"
                onClick={onUseHpPotion}
                title={isKo ? '생명력 물약 (Q)' : 'HP Potion (Q)'}
                aria-label={isKo ? '생명력 물약 (Q)' : 'HP Potion (Q)'}
                className="relative flex h-11 min-w-[44px] flex-1 flex-col items-center justify-center border border-rose-500/75 bg-rose-950/85 hover:bg-rose-900/85 sm:w-11 sm:flex-none"
              >
                <span
                  role="img"
                  aria-label="HP"
                  className="h-5 w-5 shrink-0 bg-no-repeat"
                  style={{
                    backgroundImage: "url('/quest-assets/img/1/item-flask.png')",
                    backgroundSize: '600% 100%',
                    backgroundPosition: '0% 0%',
                    imageRendering: 'pixelated',
                  }}
                />
                <span className="text-[9px] font-black leading-none text-rose-200 tabular-nums">{hpPotions}</span>
                <span className="absolute top-0 left-0.5 text-[8px] font-black text-rose-200/80">Q</span>
              </button>

              {/* MP Potion (E) */}
              <button
                type="button"
                data-testid="hud-mp-potion-btn"
                onClick={onUseMpPotion}
                title={isKo ? '마나 물약 (E)' : 'MP Potion (E)'}
                aria-label={isKo ? '마나 물약 (E)' : 'MP Potion (E)'}
                className="relative flex h-11 min-w-[44px] flex-1 flex-col items-center justify-center border border-sky-500/75 bg-sky-950/85 hover:bg-sky-900/85 sm:w-11 sm:flex-none"
              >
                <span
                  role="img"
                  aria-label="MP"
                  className="h-5 w-5 shrink-0 bg-no-repeat"
                  style={{
                    backgroundImage: "url('/quest-assets/img/1/item-firepotion.png')",
                    backgroundSize: '600% 100%',
                    backgroundPosition: '0% 0%',
                    imageRendering: 'pixelated',
                  }}
                />
                <span className="text-[9px] font-black leading-none text-sky-200 tabular-nums">{mpPotions}</span>
                <span className="absolute top-0 left-0.5 text-[8px] font-black text-sky-200/80">E</span>
              </button>

              {/* Dash (Space / Shift) */}
              <button
                type="button"
                data-testid="hud-dash-btn"
                onClick={onTriggerDash}
                title={isKo ? '회피 질주 (Space / Shift)' : 'Dash (Space / Shift)'}
                aria-label={isKo ? '회피 질주 (Space / Shift)' : 'Dash (Space / Shift)'}
                className="relative flex h-11 min-w-[54px] flex-1 flex-col items-center justify-center overflow-hidden border border-emerald-400/75 bg-emerald-950/85 px-1 text-[9px] font-black text-emerald-200 hover:bg-emerald-900/85 sm:w-11 sm:min-w-[44px] sm:flex-none sm:px-0"
              >
                <span>DASH</span>
                {dashCooldownPct > 0.05 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70"
                    style={{ height: `${Math.round(dashCooldownPct * 100)}%` }}
                  />
                )}
              </button>
            </div>
          </div>

          {/* Diablo 2 / PoE 2 Style 10-Segment Ornate EXP Bar + Gold */}
          <div className="flex w-full max-w-[360px] items-center gap-1.5 border border-amber-500/45 bg-[#120e0b]/95 px-2 py-0.5 text-[10px] shadow-md">
            <span className="shrink-0 font-black text-amber-300 tabular-nums">Lv.{level}</span>
            <div
              data-testid="hud-exp-bar"
              className="relative h-2 flex-1 overflow-hidden border border-amber-700/70 bg-[#080605]"
            >
              <div
                className="h-full bg-gradient-to-r from-amber-700 via-amber-400 to-yellow-200 shadow-[0_0_8px_rgba(251,191,36,0.6)] transition-[width] duration-150 motion-reduce:transition-none"
                style={{ width: `${xpPct}%` }}
              />
              {/* 10-Segment Diablo 2 / PoE 2 Tick Dividers */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-10">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={idx < 9 ? 'border-r border-black/60' : ''}
                  />
                ))}
              </div>
            </div>
            <span
              data-testid="hud-gold-value"
              className="inline-flex shrink-0 items-center gap-0.5 font-extrabold text-amber-200 tabular-nums"
            >
              <Coins className="h-3 w-3 text-amber-400" aria-hidden="true" />
              {gold.toLocaleString()}G
            </span>
          </div>
        </div>

        {/* Right Diablo 2 / PoE 2 3D Sculpted Sapphire-Blue Glass MP Orb */}
        <div
          data-testid="hud-mp-orb"
          title={`MP ${Math.round(mp)} / ${Math.round(maxMp)}`}
          className="relative flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full border-[2.5px] border-amber-400/85 bg-[#040a18] shadow-[0_6px_18px_rgba(0,0,0,0.85),0_0_12px_rgba(37,99,235,0.35)] sm:h-[74px] sm:w-[74px]"
        >
          {/* Inner Recessed Glass Sphere */}
          <div className="relative h-full w-full overflow-hidden rounded-full bg-[radial-gradient(circle_at_35%_30%,#0c1f44_0%,#050d20_65%,#02050d_100%)]">
            {/* 3D Liquid Fill */}
            <div
              className="absolute inset-x-0 bottom-0 transition-[height] duration-150 motion-reduce:transition-none"
              style={{
                height: `${mpPct}%`,
                background:
                  'radial-gradient(circle at 32% 28%, #7dd3fc 0%, #2563eb 42%, #1e3a8a 82%, #091335 100%)',
              }}
            >
              {/* Luminous Liquid Meniscus Surface */}
              {mpPct > 3 && mpPct < 99 && (
                <div className="h-[3px] w-full bg-gradient-to-r from-sky-300/20 via-sky-100/95 to-sky-300/20 shadow-[0_0_6px_rgba(186,230,253,0.9)]" />
              )}
            </div>

            {/* 3D Spherical Depth Shadow */}
            <div
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                boxShadow:
                  'inset 0 4px 10px rgba(255,255,255,0.22), inset 0 -10px 16px rgba(0,0,0,0.82), inset -6px -4px 12px rgba(0,0,0,0.55)',
              }}
            />

            {/* Top-Left Curved Specular Glass Highlight */}
            <div
              className="pointer-events-none absolute top-[10%] left-[15%] h-[28%] w-[44%] -rotate-[26deg] rounded-full"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.12) 68%, rgba(255,255,255,0) 100%)',
              }}
            />
            {/* Secondary Small Specular Glint */}
            <div className="pointer-events-none absolute top-[22%] right-[18%] h-[10%] w-[10%] rounded-full bg-white/45 blur-[0.5px]" />
            {/* Bottom Rim Bounce Light */}
            <div className="pointer-events-none absolute inset-x-[22%] bottom-[6%] h-[10%] rounded-full bg-sky-300/25 blur-[2px]" />

            {/* Crisp Value Overlay */}
            <div className="relative z-10 flex h-full w-full flex-col items-center justify-center text-center leading-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              <span className="text-[8px] font-black tracking-wider text-sky-100/90 sm:text-[9px]">MP</span>
              <span className="text-[11px] font-black tabular-nums text-white sm:text-xs">
                {Math.round(mp)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
