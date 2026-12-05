import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Clock, Skull, Swords, X } from 'lucide-react';
import { type ArenaHudState, type ArenaResultPayload, QuestArenaEngine } from '../arenaEngine';
import type { LoadedQuestAssets } from '../assets';
import type { QuestAudioManager } from '../audio';
import { getArenaConfigForEpisode, getInfiniteTowerConfig } from '../rpgData';
import type { ArenaLaunchRequest, QuestLang, QuestSaveData } from '../types';
import { FloatingJoystick } from './FloatingJoystick';
import { QuestBottomHud } from './QuestBottomHud';

interface QuestArenaOverlayProps {
  request: ArenaLaunchRequest;
  assets: LoadedQuestAssets;
  audio: QuestAudioManager;
  save: QuestSaveData;
  lang: QuestLang;
  autoPlay: boolean;
  onToggleAutoPlay: () => void;
  onVictory: (payload: ArenaResultPayload) => void;
  onDefeat: (hpLost: number) => void;
  onRetreat: () => void;
}

export const QuestArenaOverlay: React.FC<QuestArenaOverlayProps> = ({
  request,
  assets,
  audio,
  save,
  lang,
  autoPlay,
  onToggleAutoPlay,
  onVictory,
  onDefeat,
  onRetreat,
}) => {
  const isKo = lang === 'ko';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<QuestArenaEngine | null>(null);

  const config = useMemo(() => {
    if (request.mode === 'infinite_tower') {
      return getInfiniteTowerConfig(request.towerFloor || 1);
    }
    return getArenaConfigForEpisode(request.episode, save.reincarnation || 0);
  }, [request, save.reincarnation]);

  const [arenaHud, setArenaHud] = useState<ArenaHudState | null>(null);

  useEffect(() => {
    const engine = new QuestArenaEngine({
      assets,
      audio,
      config,
      save,
      lang,
      autoPlay,
      onHudUpdate: (s) => setArenaHud(s),
      onVictory,
      onDefeat,
    });
    engineRef.current = engine;
    if (canvasRef.current) {
      engine.attachCanvas(canvasRef.current);
    }

    (window as unknown as { __QUEST_ARENA_DEBUG__?: unknown }).__QUEST_ARENA_DEBUG__ = {
      skipToBoss: () => engine.skipToBoss(),
      defeatArenaBoss: () => engine.defeatArenaBoss(),
      getArenaState: () => engine.getHudState(),
    };

    const onResize = () => {
      engine.resize(window.innerWidth, window.innerHeight);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyQ') {
        engine.useHpPotion();
        return;
      }
      if (e.code === 'KeyE') {
        engine.useMpPotion();
        return;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        engine.triggerDash();
        return;
      }
      engine.setKeyDown(e.code, true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      engine.setKeyDown(e.code, false);
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      delete (window as unknown as { __QUEST_ARENA_DEBUG__?: unknown }).__QUEST_ARENA_DEBUG__;
      engine.detach();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  useEffect(() => {
    engineRef.current?.setAutoPlay(autoPlay);
  }, [autoPlay]);

  return (
    <div
      data-testid="quest-arena-overlay"
      className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-[#0c0e14] font-mono text-[#f3efe2] select-none"
    >
      <canvas ref={canvasRef} data-testid="quest-arena-canvas" className="block h-full w-full touch-none" />

      <FloatingJoystick
        disabled={Boolean(arenaHud?.levelUpChoices)}
        getZoom={() => 1}
        onJoystickMove={(dx, dy) => engineRef.current?.setJoystickVector(dx, dy)}
        onTap={() => {}}
        onZoomChange={() => {}}
      />

      {/* Top Arena Header: Timer, Boss HP, AUTO, Retreat */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-2 p-2.5 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="pointer-events-auto border border-amber-400/50 bg-[#161310]/90 px-3 py-1.5 shadow-lg">
            <div className="text-[11px] font-black text-amber-200 sm:text-xs">
              {isKo ? config.titleKo : config.titleEn}
            </div>
            <div className="mt-0.5 flex items-center gap-3 text-[10px] text-stone-300">
              <span className="inline-flex items-center gap-1 text-sky-300">
                <Swords className="h-3 w-3" />
                {arenaHud?.kills || 0} {isKo ? '처치' : 'Kills'}
              </span>
              <span className="inline-flex items-center gap-1 text-yellow-300">
                +{arenaHud?.goldEarned || 0}G
              </span>
            </div>
          </div>

          {/* Center Countdown / Boss Alert */}
          <div className="border border-amber-300/60 bg-[#1a1410]/95 px-3 py-1.5 text-center shadow-lg">
            {arenaHud?.bossActive ? (
              <div className="flex items-center gap-1.5 text-xs font-black text-rose-300">
                <Skull className="h-4 w-4 animate-pulse" />
                <span>{isKo ? '보스 출현!' : 'BOSS ENGAGED!'}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-200 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-amber-300" />
                <span>
                  {isKo ? '보스 등장까지 ' : 'Boss in '}
                  {arenaHud?.timeRemainingSec ?? config.durationSec}s
                </span>
              </div>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              data-testid="arena-auto-btn"
              onClick={onToggleAutoPlay}
              className={`flex h-11 items-center gap-1 border px-2.5 text-xs font-black ${
                autoPlay
                  ? 'border-emerald-400 bg-emerald-800 text-white'
                  : 'border-stone-600 bg-stone-800 text-stone-200'
              }`}
            >
              <Bot className="h-4 w-4" />
              <span>AUTO</span>
            </button>
            <button
              type="button"
              data-testid="arena-retreat-btn"
              onClick={onRetreat}
              className="flex h-11 w-11 items-center justify-center border border-stone-600 bg-stone-800 text-stone-200 hover:bg-stone-700"
              title={isKo ? '아레나 퇴각' : 'Retreat'}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Boss HP Bar */}
        {arenaHud?.bossActive && (
          <div
            data-testid="arena-boss-hp-bar"
            className="mx-auto flex w-full max-w-md items-center gap-2 border border-rose-500/70 bg-[#1a0d10]/95 px-3 py-1.5 shadow-xl"
          >
            <img
              src={arenaHud.bossCutoutUrl}
              alt={arenaHud.bossName}
              className="h-7 w-7 border border-rose-400/60 object-cover object-top"
            />
            <span className="max-w-[120px] truncate text-xs font-black text-rose-200">
              {arenaHud.bossName}
            </span>
            <div className="h-3 flex-1 overflow-hidden bg-stone-900">
              <div
                className="h-full bg-rose-500 transition-all duration-100"
                style={{ width: `${Math.max(0, Math.min(100, (arenaHud.bossHp / Math.max(1, arenaHud.bossMaxHp)) * 100))}%` }}
              />
            </div>
            <span className="text-[10px] font-black tabular-nums text-white">
              {arenaHud.bossHp}
            </span>
          </div>
        )}
      </div>

      {/* Bottom RPG HUD */}
      {arenaHud && (
        <QuestBottomHud
          lang={lang}
          hp={arenaHud.hp}
          maxHp={arenaHud.maxHp}
          mp={arenaHud.mp}
          maxMp={arenaHud.maxMp}
          xp={arenaHud.xp}
          xpToNext={arenaHud.xpToNext}
          level={arenaHud.level}
          gold={(save.gold || 0) + arenaHud.goldEarned}
          hpPotions={arenaHud.hpPotions}
          mpPotions={arenaHud.mpPotions}
          dashCooldownPct={arenaHud.dashCooldownPct}
          activeSkills={arenaHud.activeSkills}
          skillCooldowns={arenaHud.skillCooldowns}
          onUseHpPotion={() => engineRef.current?.useHpPotion()}
          onUseMpPotion={() => engineRef.current?.useMpPotion()}
          onTriggerDash={() => engineRef.current?.triggerDash()}
          onCastSkill={(id) => engineRef.current?.castSkillManual(id)}
        />
      )}

      {/* Level-Up 3-Skill Choice Overlay */}
      {arenaHud?.levelUpChoices && (
        <div
          data-testid="arena-levelup-modal"
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-lg border border-amber-400 bg-[#191511] p-4 shadow-2xl">
            <div className="text-center text-sm font-black text-amber-300">
              {isKo ? `레벨 업! Lv.${arenaHud.level} · 스킬 선택` : `LEVEL UP! Lv.${arenaHud.level} · Choose Skill`}
            </div>
            <div className="mt-3 space-y-2">
              {arenaHud.levelUpChoices.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => engineRef.current?.resolveLevelUpChoice(opt.id)}
                  className="flex min-h-[54px] w-full flex-col border border-amber-500/40 bg-[#251f19] p-3 text-left hover:border-amber-300 hover:bg-[#312820]"
                >
                  <div className="flex items-center justify-between text-xs font-black text-amber-200">
                    <span>{isKo ? opt.titleKo : opt.titleEn}</span>
                    <span className="border border-amber-400/50 bg-amber-950 px-1.5 py-0.5 text-[10px]">
                      {isKo ? opt.badgeKo : opt.badgeEn}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-stone-300">
                    {isKo ? opt.descKo : opt.descEn}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
