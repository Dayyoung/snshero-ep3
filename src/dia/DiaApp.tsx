import React, { useEffect, useRef, useState } from 'react';
import {
  Backpack,
  Compass,
  Crown,
  Flame,
  Heart,
  Map as MapIcon,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Sword,
  User,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  DIA_ACTS,
  DIA_ACT_ORDER,
  DIA_HEROES,
  DIA_RARITY_COLORS,
  DIA_RARITY_LABELS,
  DIA_SLOT_LABELS,
} from './data';
import { DiaIsoEngine } from './isoEngine';
import type { DiaEquipSlot, DiaHeroClass, DiaHudSnapshot, DiaSkillKey } from './types';

const EQUIP_SLOTS: DiaEquipSlot[] = ['weapon', 'offhand', 'helmet', 'armor', 'ring', 'amulet'];
const SKILL_KEYS: DiaSkillKey[] = ['Q', 'W', 'E', 'R'];
const HERO_ORDER: DiaHeroClass[] = ['kadan', 'celia', 'ignis', 'grimli'];

export const DiaApp: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DiaIsoEngine | null>(null);
  const [hud, setHud] = useState<DiaHudSnapshot | null>(null);

  const [showChar, setShowChar] = useState(false);
  const [showInv, setShowInv] = useState(false);
  const [showWaypoint, setShowWaypoint] = useState(false);
  const [showHeroPicker, setShowHeroPicker] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new DiaIsoEngine(canvas, (snap) => setHud(snap));
    engineRef.current = engine;
    engine.start();

    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyC') setShowChar((v) => !v);
      else if (e.code === 'KeyI') setShowInv((v) => !v);
      else if (e.code === 'KeyM') setShowWaypoint((v) => !v);
      else if (e.code === 'Escape') {
        setShowChar(false);
        setShowInv(false);
        setShowWaypoint(false);
        setShowHeroPicker(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const heroDef = hud ? DIA_HEROES[hud.heroClass] : DIA_HEROES.kadan;
  const hpPct = hud ? Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100)) : 100;
  const mpPct = hud ? Math.max(0, Math.min(100, (hud.mp / Math.max(1, hud.maxMp)) * 100)) : 100;
  const xpPct = hud ? Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100)) : 0;

  const activeEnemy = hud?.targetMonster || (hud?.bossAlert
    ? {
        name: hud.bossAlert.name,
        title: hud.bossAlert.title,
        affixTag: '액트 보스',
        tier: 'boss' as const,
        hp: hud.bossAlert.hp,
        maxHp: hud.bossAlert.maxHp,
      }
    : null);

  return (
    <div className="d2-root">
      <canvas ref={canvasRef} className="d2-canvas" />

      {/* Top-Left Zone & Status Banner */}
      {hud && (
        <div className="pointer-events-none fixed left-3 top-3 z-20 flex flex-col gap-1.5">
          <div className="d2-gothic-panel pointer-events-auto flex items-center gap-2.5 px-3 py-1.5">
            <Crown className="h-4 w-4 text-[#d4af37]" />
            <div>
              <div className="text-xs font-bold tracking-wide text-[#f3dfb8]">{hud.actName}</div>
              <div className="flex items-center gap-2 text-[10px] text-[#a5967e]">
                <span>{hud.inCamp ? '안전 구역 (야영지 회복)' : hud.actSubtitle}</span>
                <span className="d2-tabular text-[#d4af37]">처치 {hud.kills}</span>
              </div>
            </div>
          </div>
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => engineRef.current?.setAutoHunt(!hud.autoHunt)}
              className={`d2-btn flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold ${hud.autoHunt ? 'd2-btn-active' : ''}`}
            >
              <Zap className="h-3.5 w-3.5" />
              AUTO {hud.autoHunt ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.toggleAutomap()}
              className={`d2-btn flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold ${hud.showAutomap ? 'd2-btn-active' : ''}`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              지도 (Tab)
            </button>
            <button
              type="button"
              onClick={() => setShowWaypoint((v) => !v)}
              className={`d2-btn flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold ${showWaypoint ? 'd2-btn-active' : ''}`}
            >
              <Compass className="h-3.5 w-3.5" />
              웨이포인트 (M)
            </button>
          </div>
        </div>
      )}

      {/* Top-Center Classic Diablo 2 Enemy Target Bar */}
      {activeEnemy && (
        <div className="pointer-events-none fixed left-1/2 top-3 z-20 w-[min(360px,82vw)] -translate-x-1/2">
          <div className="d2-gothic-panel px-3 py-1.5 text-center">
            <div
              className="text-xs font-bold tracking-wide"
              style={{
                color:
                  activeEnemy.tier === 'boss' || activeEnemy.tier === 'unique'
                    ? '#d4af37'
                    : activeEnemy.tier === 'champion'
                      ? '#60a5fa'
                      : '#e8dcc4',
              }}
            >
              {activeEnemy.name}
            </div>
            {activeEnemy.affixTag && (
              <div className="text-[10px] text-[#b7a78e]">{activeEnemy.affixTag}</div>
            )}
            <div className="mt-1 h-2.5 w-full overflow-hidden border border-[#5e472a] bg-[#140909]">
              <div
                className="h-full transition-[width] duration-75"
                style={{
                  width: `${Math.max(0, Math.min(100, (activeEnemy.hp / Math.max(1, activeEnemy.maxHp)) * 100))}%`,
                  background:
                    activeEnemy.tier === 'boss'
                      ? 'linear-gradient(90deg, #991b1b 0%, #dc2626 70%, #d4af37 100%)'
                      : 'linear-gradient(90deg, #7f1d1d 0%, #dc2626 100%)',
                }}
              />
            </div>
            <div className="d2-tabular mt-0.5 text-[10px] text-[#c7b89f]">
              {activeEnemy.hp} / {activeEnemy.maxHp}
            </div>
          </div>
        </div>
      )}

      {/* Top-Right Controls & Link back to /game */}
      {hud && (
        <div className="fixed right-3 top-3 z-20 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowHeroPicker((v) => !v)}
            className="d2-btn flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold"
            title="영웅 클래스 변경"
          >
            <Users className="h-3.5 w-3.5 text-[#d4af37]" />
            <span>{hud.heroName}</span>
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.toggleMute()}
            className="d2-btn p-1.5"
            aria-label="사운드 토글"
          >
            {hud.muted ? <VolumeX className="h-4 w-4 text-[#9e8f78]" /> : <Volume2 className="h-4 w-4 text-[#d4af37]" />}
          </button>
          <a
            href="/game"
            className="d2-btn px-2.5 py-1.5 text-[11px] font-bold no-underline"
          >
            기존 /game
          </a>
        </div>
      )}

      {/* Toast Banner */}
      {hud?.toast && (
        <div className="pointer-events-none fixed left-1/2 top-24 z-30 -translate-x-1/2">
          <div
            className="d2-gothic-panel px-4 py-1.5 text-xs font-bold tracking-wide"
            style={{ color: hud.toast.color }}
          >
            {hud.toast.text}
          </div>
        </div>
      )}

      {/* Left Side Drawer: Diablo 2 Character Sheet (C) */}
      {hud && showChar && (
        <div className="d2-gothic-panel fixed left-3 top-24 z-30 w-[min(320px,90vw)] max-h-[62dvh] overflow-y-auto p-3.5">
          <div className="flex items-center justify-between border-b border-[#5e472a] pb-2">
            <div>
              <div className="text-sm font-bold text-[#d4af37]">{hud.heroName} · Lv.{hud.level}</div>
              <div className="text-[11px] text-[#9e8f78]">{hud.heroTitle}</div>
            </div>
            <button type="button" onClick={() => setShowChar(false)} className="d2-btn px-2 py-0.5 text-xs">
              닫기
            </button>
          </div>

          <div className="mt-3 space-y-2 text-xs">
            <div className="flex items-center justify-between text-[#d4af37]">
              <span>남은 스탯 포인트</span>
              <span className="d2-tabular font-bold">{hud.stats.statPoints}</span>
            </div>

            {([
              ['str', '힘 (STR)', '근접 공격력 · 방어'],
              ['dex', '민첩 (DEX)', '치명타 · 방어력'],
              ['vit', '활력 (VIT)', '최대 생명력'],
              ['ene', '마력 (ENE)', '원거리 공격력 · 최대 마나'],
            ] as const).map(([key, label, hint]) => (
              <div key={key} className="flex items-center justify-between border border-[#3a2d1e] bg-[#120e0c] px-2.5 py-1.5">
                <div>
                  <div className="font-bold text-[#e8dcc4]">{label}</div>
                  <div className="text-[10px] text-[#8d7d67]">{hint}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="d2-tabular text-sm font-bold text-[#f3dfb8]">{hud.stats[key]}</span>
                  <button
                    type="button"
                    disabled={hud.stats.statPoints <= 0}
                    onClick={() => engineRef.current?.allocateStat(key)}
                    className="d2-btn px-2 py-0.5 text-xs font-bold disabled:opacity-35"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}

            <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-[#4b3a25] pt-2 text-[11px]">
              <div className="flex justify-between bg-[#120e0c] px-2 py-1">
                <span className="text-[#9e8f78]">공격력</span>
                <span className="d2-tabular font-bold text-[#facc15]">{hud.computed.attackPower}</span>
              </div>
              <div className="flex justify-between bg-[#120e0c] px-2 py-1">
                <span className="text-[#9e8f78]">방어력</span>
                <span className="d2-tabular font-bold text-[#cbd5e1]">{hud.computed.armor}</span>
              </div>
              <div className="flex justify-between bg-[#120e0c] px-2 py-1">
                <span className="text-[#9e8f78]">치명타율</span>
                <span className="d2-tabular font-bold text-[#fb923c]">{hud.computed.critChance}%</span>
              </div>
              <div className="flex justify-between bg-[#120e0c] px-2 py-1">
                <span className="text-[#9e8f78]">생명력 흡수</span>
                <span className="d2-tabular font-bold text-[#f87171]">{hud.computed.lifesteal}%</span>
              </div>
              <div className="flex justify-between bg-[#120e0c] px-2 py-1">
                <span className="text-[#9e8f78]">매직 찬스</span>
                <span className="d2-tabular font-bold text-[#60a5fa]">{hud.computed.magicFind}%</span>
              </div>
              <div className="flex justify-between bg-[#120e0c] px-2 py-1">
                <span className="text-[#9e8f78]">이동 속도</span>
                <span className="d2-tabular font-bold text-[#4ade80]">{hud.computed.moveSpeed}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Right Side Drawer: Diablo 2 Inventory & Equipment (I) */}
      {hud && showInv && (
        <div className="d2-gothic-panel fixed right-3 top-24 z-30 w-[min(360px,92vw)] max-h-[64dvh] overflow-y-auto p-3.5">
          <div className="flex items-center justify-between border-b border-[#5e472a] pb-2">
            <div>
              <div className="text-sm font-bold text-[#d4af37]">장비 &amp; 소지품 ({hud.inventory.length}/24)</div>
              <div className="d2-tabular text-[11px] text-[#facc15]">보유 골드: {hud.gold.toLocaleString()} G</div>
            </div>
            <button type="button" onClick={() => setShowInv(false)} className="d2-btn px-2 py-0.5 text-xs">
              닫기
            </button>
          </div>

          <div className="mt-2.5 flex gap-1.5">
            <button
              type="button"
              onClick={() => engineRef.current?.sellTrashItems()}
              className="d2-btn flex-1 py-1 text-[11px] font-bold"
            >
              일반/매직 일괄 판매
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.buyPotionPack()}
              className="d2-btn flex-1 py-1 text-[11px] font-bold text-[#4ade80]"
            >
              물약 보급 (60G)
            </button>
          </div>

          {/* Equipped 6 slots */}
          <div className="mt-3">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#9e8f78]">장착 중인 장비</div>
            <div className="grid grid-cols-2 gap-1.5">
              {EQUIP_SLOTS.map((slot) => {
                const eq = hud.equipped[slot];
                return (
                  <div key={slot} className="border border-[#433322] bg-[#120e0c] p-2 text-[11px]">
                    <div className="text-[10px] text-[#8d7d67]">{DIA_SLOT_LABELS[slot]}</div>
                    {eq ? (
                      <>
                        <div className="truncate font-bold" style={{ color: DIA_RARITY_COLORS[eq.rarity] }}>
                          {eq.name}
                        </div>
                        <div className="text-[10px] text-[#cfc2ab]">
                          {eq.baseStatLabel} +{eq.baseStatValue}
                        </div>
                      </>
                    ) : (
                      <div className="text-[10px] text-[#5e5244]">비어 있음</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bag items */}
          <div className="mt-3">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#9e8f78]">가방</div>
            {hud.inventory.length === 0 ? (
              <div className="border border-[#33271a] bg-[#100c0a] py-4 text-center text-xs text-[#7c6d59]">
                몬스터를 처치하고 바닥 전리품을 클릭해 획득하세요.
              </div>
            ) : (
              <div className="space-y-1.5">
                {hud.inventory.map((item) => (
                  <div
                    key={item.uid}
                    className="flex items-center justify-between gap-2 border border-[#433322] bg-[#130f0d] p-2 text-[11px]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-bold" style={{ color: DIA_RARITY_COLORS[item.rarity] }}>
                          {item.name}
                        </span>
                        <span className="text-[9px] text-[#8d7d67]">[{DIA_RARITY_LABELS[item.rarity]}]</span>
                      </div>
                      <div className="text-[10px] text-[#cfc2ab]">
                        {DIA_SLOT_LABELS[item.slot]} · {item.baseStatLabel} +{item.baseStatValue}
                        {item.affixes.map((a) => ` · ${a.label} +${a.value}`).join('')}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => engineRef.current?.equipItem(item.uid)}
                        className="d2-btn px-2 py-1 text-[10px] font-bold text-[#facc15]"
                      >
                        장착
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.sellItem(item.uid)}
                        className="d2-btn px-2 py-1 text-[10px]"
                      >
                        {item.sellValue}G
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Waypoint Modal (M) */}
      {hud && showWaypoint && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/65 p-4">
          <div className="d2-gothic-panel w-full max-w-md p-4">
            <div className="flex items-center justify-between border-b border-[#5e472a] pb-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#d4af37]">
                <Compass className="h-4 w-4 text-[#38bdf8]" />
                성역 웨이포인트 (Act 이동)
              </div>
              <button type="button" onClick={() => setShowWaypoint(false)} className="d2-btn px-2 py-0.5 text-xs">
                닫기
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {DIA_ACT_ORDER.map((actId) => {
                const act = DIA_ACTS[actId];
                const isCurrent = hud.actId === actId;
                const cleared = hud.defeatedBosses.includes(actId);
                return (
                  <button
                    key={actId}
                    type="button"
                    onClick={() => {
                      engineRef.current?.travelToAct(actId);
                      setShowWaypoint(false);
                    }}
                    className={`d2-btn flex w-full items-center justify-between p-2.5 text-left ${isCurrent ? 'd2-btn-active' : ''}`}
                  >
                    <div>
                      <div className="text-xs font-bold text-[#f3dfb8]">{act.name}</div>
                      <div className="text-[10px] text-[#9e8f78]">
                        보스: {act.bossName} · 권장 Lv.{act.recommendedLevel}
                      </div>
                    </div>
                    <div className="text-[10px] font-bold">
                      {isCurrent ? (
                        <span className="text-[#38bdf8]">현재 위치</span>
                      ) : cleared ? (
                        <span className="text-[#4ade80]">토벌 완료</span>
                      ) : (
                        <span className="text-[#d4af37]">이동</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Hero Class Picker Modal */}
      {hud && showHeroPicker && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/65 p-4">
          <div className="d2-gothic-panel w-full max-w-lg p-4">
            <div className="flex items-center justify-between border-b border-[#5e472a] pb-2">
              <div className="text-sm font-bold text-[#d4af37]">영웅 클래스 전환 (SNSHero 4인 파티)</div>
              <button type="button" onClick={() => setShowHeroPicker(false)} className="d2-btn px-2 py-0.5 text-xs">
                닫기
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {HERO_ORDER.map((cid) => {
                const h = DIA_HEROES[cid];
                const active = hud.heroClass === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => {
                      engineRef.current?.switchHeroClass(cid);
                      setShowHeroPicker(false);
                    }}
                    className={`d2-btn p-3 text-left ${active ? 'd2-btn-active' : ''}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold" style={{ color: h.primaryColor }}>{h.name}</span>
                      <span className="text-[10px] text-[#9e8f78]">{h.isRanged ? '원거리' : '근접'}</span>
                    </div>
                    <div className="text-[11px] text-[#cfc2ab]">{h.title}</div>
                    <div className="mt-1.5 text-[10px] text-[#9e8f78]">
                      Q: {h.skills.Q.name} · W: {h.skills.W.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Death Overlay */}
      {hud?.dead && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/75 p-4">
          <div className="d2-gothic-panel max-w-sm p-6 text-center">
            <Skull className="mx-auto h-10 w-10 text-[#dc2626]" />
            <div className="mt-2 text-lg font-bold tracking-widest text-[#dc2626]">YOU HAVE DIED</div>
            <p className="mt-1.5 text-xs text-[#b7a78e]">
              영웅이 쓰러졌습니다. 야영지에서 생명력과 마나를 완전히 회복하고 다시 도전하세요.
            </p>
            <button
              type="button"
              onClick={() => engineRef.current?.respawnInCamp()}
              className="d2-btn d2-btn-active mt-4 inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              야영지에서 부활
            </button>
          </div>
        </div>
      )}

      {/* Bottom Classic Diablo 2 HUD Bar (Life Orb + Skills/Belt/EXP + Mana Orb) */}
      {hud && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-center px-2 pb-2">
          <div className="pointer-events-auto flex items-end gap-2">
            {/* Left Crimson Life Orb */}
            <div
              className="d2-orb-wrap cursor-pointer"
              onClick={() => engineRef.current?.usePotion('hp')}
              title="클릭 또는 1키: 생명력 물약"
            >
              <div className="d2-orb-glass">
                <div className="d2-orb-fill d2-orb-fill-hp" style={{ height: `${hpPct}%` }} />
                <div className="d2-orb-gloss" />
                <div className="d2-orb-text d2-tabular">
                  <span className="text-[10px] text-[#fecaca]">HP</span>
                  <span>{hud.hp}</span>
                </div>
              </div>
            </div>

            {/* Center Gothic Action Bar */}
            <div className="d2-gothic-panel flex flex-col gap-1.5 px-2.5 py-2">
              <div className="flex items-center gap-2">
                {/* Q / W / E / R Skill Slots */}
                <div className="flex items-center gap-1">
                  {SKILL_KEYS.map((sk) => {
                    const def = heroDef.skills[sk];
                    const cd = hud.cooldowns[sk];
                    const total = Math.max(1, hud.cooldownTotals[sk]);
                    const cdPct = Math.min(100, (cd / total) * 100);
                    const noMana = hud.mp < def.manaCost;
                    return (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => engineRef.current?.castSkill(sk)}
                        className="d2-skill-slot"
                        title={`${def.name} (${sk}) — 마나 ${def.manaCost} · ${def.desc}`}
                      >
                        <div className="absolute left-1 top-0.5 text-[9px] font-bold text-[#d4af37]">{sk}</div>
                        <div className="absolute right-1 top-0.5 text-[8px] text-[#60a5fa]">{def.manaCost}</div>
                        {sk === 'Q' && <Sword className="h-4 w-4" style={{ color: def.color }} />}
                        {sk === 'W' && <Flame className="h-4 w-4" style={{ color: def.color }} />}
                        {sk === 'E' && <Zap className="h-4 w-4" style={{ color: def.color }} />}
                        {sk === 'R' && <Sparkles className="h-4 w-4" style={{ color: def.color }} />}
                        <span className="mt-0.5 max-w-[44px] truncate text-[8px] text-[#cfc2ab]">
                          {def.name.slice(0, 4)}
                        </span>
                        {(cd > 0 || noMana) && (
                          <div
                            className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-black/70 text-[10px] font-bold text-white"
                            style={{ height: cd > 0 ? `${cdPct}%` : '100%' }}
                          >
                            {cd > 0 ? (cd / 1000).toFixed(1) : ''}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* 4-Slot Potion & Portal Belt */}
                <div className="hidden items-center gap-1 border-l border-[#4b3a25] pl-2 sm:flex">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.usePotion('hp')}
                    className="d2-belt-slot"
                    title="생명력 물약 (1)"
                  >
                    <span className="absolute left-0.5 top-0 text-[8px] text-[#9e8f78]">1</span>
                    <Heart className="h-4 w-4 text-[#ef4444]" />
                    <span className="d2-tabular absolute bottom-0 right-0.5 text-[9px] font-bold text-[#fecaca]">
                      {hud.potions.hp}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.usePotion('mp')}
                    className="d2-belt-slot"
                    title="마나 물약 (2)"
                  >
                    <span className="absolute left-0.5 top-0 text-[8px] text-[#9e8f78]">2</span>
                    <Sparkles className="h-4 w-4 text-[#3b82f6]" />
                    <span className="d2-tabular absolute bottom-0 right-0.5 text-[9px] font-bold text-[#bfdbfe]">
                      {hud.potions.mp}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.usePotion('rejuv')}
                    className="d2-belt-slot"
                    title="활력 물약 (3)"
                  >
                    <span className="absolute left-0.5 top-0 text-[8px] text-[#9e8f78]">3</span>
                    <Shield className="h-4 w-4 text-[#c084fc]" />
                    <span className="d2-tabular absolute bottom-0 right-0.5 text-[9px] font-bold text-[#e9d5ff]">
                      {hud.potions.rejuv}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleTownPortal()}
                    className="d2-belt-slot"
                    title="마을 차원문 (4 또는 T)"
                  >
                    <span className="absolute left-0.5 top-0 text-[8px] text-[#9e8f78]">4</span>
                    <Compass className={`h-4 w-4 ${hud.portalActive ? 'text-[#38bdf8]' : 'text-[#94a3b8]'}`} />
                    <span className="absolute bottom-0 right-0.5 text-[8px] font-bold text-[#bae6fd]">TP</span>
                  </button>
                </div>

                {/* Quick Panel Buttons (C / I) */}
                <div className="flex items-center gap-1 border-l border-[#4b3a25] pl-2">
                  <button
                    type="button"
                    onClick={() => setShowChar((v) => !v)}
                    className={`d2-btn relative flex h-10 w-10 flex-col items-center justify-center text-[9px] font-bold ${showChar ? 'd2-btn-active' : ''}`}
                    title="캐릭터 스탯 (C)"
                  >
                    <User className="h-3.5 w-3.5 text-[#d4af37]" />
                    <span>스탯</span>
                    {hud.stats.statPoints > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#dc2626] px-1 text-[9px] text-white">
                        +{hud.stats.statPoints}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInv((v) => !v)}
                    className={`d2-btn flex h-10 w-10 flex-col items-center justify-center text-[9px] font-bold ${showInv ? 'd2-btn-active' : ''}`}
                    title="인벤토리 & 장비 (I)"
                  >
                    <Backpack className="h-3.5 w-3.5 text-[#d4af37]" />
                    <span>가방</span>
                  </button>
                </div>
              </div>

              {/* EXP Bar & Level */}
              <div className="flex items-center gap-2">
                <span className="d2-tabular text-[10px] font-bold text-[#d4af37]">Lv.{hud.level}</span>
                <div className="h-1.5 flex-1 overflow-hidden border border-[#4b3a25] bg-[#120d0a]">
                  <div
                    className="h-full bg-gradient-to-r from-[#a16207] via-[#eab308] to-[#fef08a] transition-[width] duration-150"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <span className="d2-tabular text-[10px] text-[#a5967e]">{hud.gold.toLocaleString()}G</span>
              </div>
            </div>

            {/* Right Sapphire Mana Orb */}
            <div
              className="d2-orb-wrap cursor-pointer"
              onClick={() => engineRef.current?.usePotion('mp')}
              title="클릭 또는 2키: 마나 물약"
            >
              <div className="d2-orb-glass">
                <div className="d2-orb-fill d2-orb-fill-mp" style={{ height: `${mpPct}%` }} />
                <div className="d2-orb-gloss" />
                <div className="d2-orb-text d2-tabular">
                  <span className="text-[10px] text-[#bfdbfe]">MP</span>
                  <span>{hud.mp}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
