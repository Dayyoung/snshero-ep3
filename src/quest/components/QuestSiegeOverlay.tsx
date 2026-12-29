import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Clock, Flame, Share2, Sparkles, Swords, X } from 'lucide-react';
import { rollDiaSupplyChestDrops } from '../../dia/diaDropEngine';
import { getDiaRpgState } from '../../dia/diaRpgState';
import { makeFakeArenaEquipFromD2 } from '../../dia/diaArenaSkillsBridge';
import { getDiaUiVfxUrl } from '../../dia/diaUiVfxAssets';
import { QuestAudioManager } from '../audio';
import { shareQuestVictory } from '../shareBridge';
import type { OnlinePeerSummary, QuestEquipItem, QuestLang } from '../types';
import { SIEGE_DURATION_MS, formatSiegeCountdown, getCachedSiegeConquerorSummary } from '../worldSiege';

interface QuestSiegeOverlayProps {
  lang: QuestLang;
  playerName: string;
  playerLevel: number;
  playerAtk: number;
  playerMaxHp: number;
  onlinePeers: OnlinePeerSummary[];
  initialRemainingSec: number;
  onVictory: (items: QuestEquipItem[], gold: number) => void;
  onClose: () => void;
}

interface SiegeWall {
  index: number;
  x: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  nameKo: string;
  nameEn: string;
}

interface SiegeDefender {
  id: string;
  role: 'engineer' | 'archer' | 'guard';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  wallIndex: number;
  cooldown: number;
}

interface SiegeAlly {
  id: string;
  name: string;
  isKadan?: boolean;
  isRealtimePeer?: boolean;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  cooldown: number;
  color: string;
}

interface SiegeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface SiegeRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface SiegeProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromDefender: boolean;
  damage: number;
  color: string;
}

interface SiegeFloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  bold?: boolean;
  size?: number;
}

const WORLD_W = 920;
const WORLD_H = 480;

export const QuestSiegeOverlay: React.FC<QuestSiegeOverlayProps> = ({
  lang,
  playerName,
  playerLevel,
  playerAtk,
  playerMaxHp,
  onlinePeers,
  initialRemainingSec,
  onVictory,
  onClose,
}) => {
  const headingId = useId();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<QuestAudioManager | null>(null);
  const initializedRef = useRef(false);

  const getAudio = () => {
    if (!audioRef.current) {
      audioRef.current = new QuestAudioManager();
    }
    return audioRef.current;
  };

  const pulseHaptic = (pattern: number | number[]) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // ignore unsupported vibrate environments
    }
  };
  const langRef = useRef(lang);
  langRef.current = lang;
  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;
  const playerLevelRef = useRef(playerLevel);
  playerLevelRef.current = playerLevel;
  const playerAtkRef = useRef(playerAtk);
  playerAtkRef.current = playerAtk;
  const onVictoryRef = useRef(onVictory);
  onVictoryRef.current = onVictory;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [phase, setPhase] = useState<'fighting' | 'victory' | 'defeat'>('fighting');
  const [shareState, setShareState] = useState<'idle' | 'done'>('idle');
  const [hudState, setHudState] = useState({
    hp: Math.max(220, playerMaxHp),
    maxHp: Math.max(220, playerMaxHp),
    remainingSec: initialRemainingSec > 0 ? initialRemainingSec : Math.floor(SIEGE_DURATION_MS / 1000),
    wallsDestroyed: 0,
    activeWallHpPct: 100,
    activeWallName: lang === 'ko' ? '제1 외성벽' : '1st Outer Wall',
    allyCount: 1 + Math.min(4, onlinePeers.length) + 2,
    defenderCount: 9,
    potionsUsed: 0,
  });
  const [rewardSummary, setRewardSummary] = useState<{ items: QuestEquipItem[]; gold: number } | null>(null);

  const stateRef = useRef<{
    player: { x: number; y: number; hp: number; maxHp: number; atkCd: number; redFlash: number; targetX: number | null; targetY: number | null };
    walls: SiegeWall[];
    defenders: SiegeDefender[];
    allies: SiegeAlly[];
    particles: SiegeParticle[];
    rings: SiegeRing[];
    projectiles: SiegeProjectile[];
    floats: SiegeFloatText[];
    keys: Set<string>;
    shake: number;
    hitstop: number;
    comboStep: number;
    comboResetTimer: number;
    remainingSec: number;
    potionsUsed: number;
    done: boolean;
  } | null>(null);

  // Initialize Siege Instance State once per mount (do not reset mid-battle on peer updates)
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    const maxHp = Math.max(240, playerMaxHp);
    const scale = 1 + Math.max(0, playerLevel - 1) * 0.14;
    const walls: SiegeWall[] = [
      { index: 0, x: 340, hp: Math.round(1400 * scale), maxHp: Math.round(1400 * scale), destroyed: false, nameKo: '제1 외성벽', nameEn: '1st Outer Wall' },
      { index: 1, x: 560, hp: Math.round(1800 * scale), maxHp: Math.round(1800 * scale), destroyed: false, nameKo: '제2 중성벽', nameEn: '2nd Inner Wall' },
      { index: 2, x: 780, hp: Math.round(2300 * scale), maxHp: Math.round(2300 * scale), destroyed: false, nameKo: '제3 내성벽 · 성문', nameEn: '3rd Citadel Gate' },
    ];

    const defenders: SiegeDefender[] = [];
    walls.forEach((w, wi) => {
      // Engineer (repairs wall / throws bombs)
      defenders.push({ id: `eng-${wi}`, role: 'engineer', x: w.x + 26, y: 150 + wi * 15, hp: Math.round(240 * scale), maxHp: Math.round(240 * scale), wallIndex: wi, cooldown: 1.8 });
      // Archer (ranged arrows from ramparts)
      defenders.push({ id: `arc-${wi}`, role: 'archer', x: w.x + 14, y: 240, hp: Math.round(200 * scale), maxHp: Math.round(200 * scale), wallIndex: wi, cooldown: 1.4 });
      // Royal Guard (melee vanguard in front of wall)
      defenders.push({ id: `grd-${wi}`, role: 'guard', x: w.x - 26, y: 310 - wi * 15, hp: Math.round(320 * scale), maxHp: Math.round(320 * scale), wallIndex: wi, cooldown: 1.1 });
    });

    const allies: SiegeAlly[] = [
      {
        id: 'kadan-ai',
        name: lang === 'ko' ? '카단 AI' : 'Kadan AI',
        isKadan: true,
        x: 110,
        y: 200,
        hp: Math.round(maxHp * 1.4),
        maxHp: Math.round(maxHp * 1.4),
        cooldown: 0.4,
        color: '#38bdf8',
      },
      {
        id: 'siege-vanguard-1',
        name: lang === 'ko' ? '공성 선봉대' : 'Siege Vanguard',
        x: 95,
        y: 310,
        hp: Math.round(maxHp * 1.1),
        maxHp: Math.round(maxHp * 1.1),
        cooldown: 0.6,
        color: '#60a5fa',
      },
    ];

    // Add real-time connected players to the siege attacking force!
    onlinePeers.slice(0, 4).forEach((peer, idx) => {
      allies.push({
        id: `peer-${peer.peerId}`,
        name: peer.name,
        isRealtimePeer: true,
        x: 75 + (idx % 2) * 30,
        y: 130 + idx * 75,
        hp: Math.round(maxHp * 1.2),
        maxHp: Math.round(maxHp * 1.2),
        cooldown: 0.5 + idx * 0.15,
        color: '#34d399',
      });
    });

    stateRef.current = {
      player: { x: 120, y: 240, hp: maxHp, maxHp, atkCd: 0, redFlash: 0, targetX: null, targetY: null },
      walls,
      defenders,
      allies,
      particles: [],
      rings: [],
      projectiles: [],
      floats: [],
      keys: new Set<string>(),
      shake: 0,
      hitstop: 0,
      comboStep: 0,
      comboResetTimer: 0,
      remainingSec: initialRemainingSec > 0 ? initialRemainingSec : Math.floor(SIEGE_DURATION_MS / 1000),
      potionsUsed: 0,
      done: false,
    };
  }, [lang, onlinePeers, playerLevel, playerMaxHp, initialRemainingSec]);

  const handleWallBreach = (st: NonNullable<typeof stateRef.current>, wall: SiegeWall) => {
    wall.destroyed = true;
    st.shake = Math.max(st.shake, 15);
    st.hitstop = Math.max(st.hitstop, 0.075);
    const audio = getAudio();
    audio.playCombatFoley('stagger_break', 1.0);
    pulseHaptic(32);
    // Clear remaining defenders on the collapsed wall
    for (const def of st.defenders) {
      if (def.wallIndex === wall.index && def.hp > 0) {
        def.hp = 0;
      }
    }
    st.rings.push(
      { x: wall.x, y: WORLD_H / 2, r: 20, maxR: 165, life: 0.62, maxLife: 0.62, color: '#f59e0b' },
      { x: wall.x, y: WORLD_H / 2, r: 12, maxR: 115, life: 0.44, maxLife: 0.44, color: '#ef4444' },
    );
    for (let i = 0; i < 28; i++) {
      const ang = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.25;
      const spd = 80 + Math.random() * 190;
      st.particles.push({
        x: wall.x + (Math.random() - 0.5) * 20,
        y: WORLD_H * 0.2 + Math.random() * WORLD_H * 0.6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#f97316' : '#a8a29e',
        size: 3.5 + Math.random() * 4,
      });
    }
    st.floats.push({
      x: wall.x,
      y: WORLD_H * 0.42,
      vy: -36,
      text: langRef.current === 'ko' ? `${wall.nameKo} 붕괴!` : `${wall.nameEn.toUpperCase()} BREACHED!`,
      color: '#fde047',
      life: 1.35,
      maxLife: 1.35,
      bold: true,
      size: 16,
    });
  };

  const triggerInfinitePotion = () => {
    const st = stateRef.current;
    if (!st || st.done) return;
    st.player.hp = st.player.maxHp;
    st.player.redFlash = 0.65;
    st.potionsUsed += 1;
    st.shake = Math.max(st.shake, 9);
    const audio = getAudio();
    audio.play('heal');
    audio.playCombatFoley('skill_flame', 0.76);
    pulseHaptic(18);
    st.floats.push({
      x: st.player.x,
      y: st.player.y - 26,
      vy: -42,
      text: '+FULL HP',
      color: '#fca5a5',
      life: 0.9,
      maxLife: 0.9,
      bold: true,
      size: 13,
    });
    // Red Energy Burst Effect: 3 expanding crimson shockwave rings + 36 red energy particles!
    st.rings.push(
      { x: st.player.x, y: st.player.y, r: 10, maxR: 86, life: 0.45, maxLife: 0.45, color: '#ef4444' },
      { x: st.player.x, y: st.player.y, r: 6, maxR: 58, life: 0.35, maxLife: 0.35, color: '#fca5a5' },
      { x: st.player.x, y: st.player.y, r: 14, maxR: 112, life: 0.55, maxLife: 0.55, color: '#dc2626' },
    );
    for (let i = 0; i < 36; i++) {
      const ang = (Math.PI * 2 * i) / 36 + (Math.random() - 0.5) * 0.2;
      const spd = 70 + Math.random() * 170;
      st.particles.push({
        x: st.player.x,
        y: st.player.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.42 + Math.random() * 0.28,
        maxLife: 0.7,
        color: i % 3 === 0 ? '#fecaca' : i % 2 === 0 ? '#ef4444' : '#b91c1c',
        size: 3 + Math.random() * 4,
      });
    }
  };

  const triggerPlayerAttack = () => {
    const st = stateRef.current;
    if (!st || st.done || st.player.atkCd > 0) return;
    st.player.atkCd = 0.28;
    // AAA-037: 3-Hit Siege Breaker Combo + Critical Strikes + Procedural Foley & Hitstop
    const isBreaker = st.comboStep === 2;
    st.comboStep = (st.comboStep + 1) % 3;
    st.comboResetTimer = 1.6;
    const isCrit = isBreaker || Math.random() < 0.22;
    const baseDmg = Math.max(48, Math.round(playerAtkRef.current * 1.45));
    const dmg = Math.round(baseDmg * (isBreaker ? 1.65 : isCrit ? 1.55 : 1));
    const cleaveRange = isBreaker ? 104 : 82;
    const audio = getAudio();
    audio.playCombatFoley(isBreaker || isCrit ? 'crit' : 'slash', isBreaker ? 0.96 : 0.76);
    if (isBreaker) {
      st.hitstop = Math.max(st.hitstop, 0.045);
      st.shake = Math.max(st.shake, 8);
      pulseHaptic(14);
      st.rings.push(
        { x: st.player.x + 24, y: st.player.y, r: 10, maxR: 78, life: 0.3, maxLife: 0.3, color: '#f97316' },
        { x: st.player.x + 24, y: st.player.y, r: 6, maxR: 54, life: 0.24, maxLife: 0.24, color: '#fde047' },
      );
      st.floats.push({
        x: st.player.x + 22,
        y: st.player.y - 34,
        vy: -46,
        text: langRef.current === 'ko' ? '파쇄 일격!' : 'BREAKER!',
        color: '#fb923c',
        life: 0.78,
        maxLife: 0.78,
        bold: true,
        size: 13,
      });
    } else {
      if (isCrit) {
        st.hitstop = Math.max(st.hitstop, 0.022);
        pulseHaptic(8);
      }
      st.rings.push({
        x: st.player.x + 22,
        y: st.player.y,
        r: 8,
        maxR: isCrit ? 58 : 48,
        life: 0.22,
        maxLife: 0.22,
        color: isCrit ? '#fb923c' : '#fde047',
      });
    }

    // Hit nearby defenders
    let killedAny = false;
    for (const def of st.defenders) {
      if (def.hp <= 0) continue;
      if (Math.hypot(def.x - st.player.x, def.y - st.player.y) <= cleaveRange) {
        def.hp = Math.max(0, def.hp - dmg);
        if (def.hp <= 0) killedAny = true;
        st.floats.push({
          x: def.x + (Math.random() - 0.5) * 14,
          y: def.y - 16,
          vy: -48,
          text: isCrit ? `${dmg}!` : `${dmg}`,
          color: isBreaker ? '#fb923c' : isCrit ? '#fde047' : '#ffffff',
          life: 0.65,
          maxLife: 0.65,
          bold: isCrit,
          size: isCrit ? 14 : 11,
        });
        for (let i = 0; i < (isCrit ? 9 : 6); i++) {
          st.particles.push({
            x: def.x,
            y: def.y,
            vx: (Math.random() - 0.5) * 130,
            vy: (Math.random() - 0.5) * 130,
            life: 0.28,
            maxLife: 0.28,
            color: isBreaker ? '#f97316' : '#fbbf24',
            size: isCrit ? 3.5 : 3,
          });
        }
      }
    }
    if (killedAny) {
      audio.playCombatFoley('kill', 0.84);
      pulseHaptic(10);
    }

    // Hit active wall if within siege strike range
    const activeWall = st.walls.find((w) => !w.destroyed);
    if (activeWall && Math.abs(activeWall.x - st.player.x) <= (isBreaker ? 86 : 72)) {
      activeWall.hp = Math.max(0, activeWall.hp - dmg);
      st.shake = Math.max(st.shake, isBreaker ? 8 : isCrit ? 5.5 : 4);
      st.floats.push({
        x: activeWall.x - 10 + (Math.random() - 0.5) * 16,
        y: st.player.y - 18,
        vy: -52,
        text: isCrit ? `${dmg}!` : `${dmg}`,
        color: isBreaker ? '#fb923c' : isCrit ? '#fde047' : '#fef3c7',
        life: 0.7,
        maxLife: 0.7,
        bold: isCrit,
        size: isBreaker ? 15 : isCrit ? 14 : 12,
      });
      for (let i = 0; i < (isBreaker ? 16 : 10); i++) {
        st.particles.push({
          x: activeWall.x - 8,
          y: st.player.y + (Math.random() - 0.5) * 40,
          vx: -40 - Math.random() * 110,
          vy: (Math.random() - 0.5) * 120,
          life: 0.35,
          maxLife: 0.35,
          color: isBreaker && i % 2 === 0 ? '#fde047' : '#f97316',
          size: isBreaker ? 4.5 : 4,
        });
      }
      if (activeWall.hp <= 0) {
        handleWallBreach(st, activeWall);
      }
    }
  };

  // Keyboard controls (with Escape close, e.repeat guard, and blur key release)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      const st = stateRef.current;
      if (!st) return;
      const k = e.key.toLowerCase();
      st.keys.add(k);
      if (k === 'q' && !e.repeat) {
        e.preventDefault();
        triggerInfinitePotion();
      } else if (k === ' ' && !e.repeat) {
        e.preventDefault();
        triggerPlayerAttack();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      stateRef.current?.keys.delete(e.key.toLowerCase());
    };
    const onWindowBlur = () => {
      stateRef.current?.keys.clear();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, []);

  // Main Simulation & Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      if (document.hidden) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const st = stateRef.current;
      const canvas = canvasRef.current;
      if (!st || !canvas) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (!st.done) {
        st.remainingSec = Math.max(0, st.remainingSec - dt);
        if (st.remainingSec <= 0) {
          st.done = true;
          setPhase('defeat');
        }

        const activeWall = st.walls.find((w) => !w.destroyed);
        const maxPlayerX = activeWall ? activeWall.x - 28 : WORLD_W - 40;

        // Player movement (WASD / Arrow / Tap-to-move)
        let vx = 0;
        let vy = 0;
        if (st.keys.has('w') || st.keys.has('arrowup')) vy -= 1;
        if (st.keys.has('s') || st.keys.has('arrowdown')) vy += 1;
        if (st.keys.has('a') || st.keys.has('arrowleft')) vx -= 1;
        if (st.keys.has('d') || st.keys.has('arrowright')) vx += 1;
        if (vx !== 0 || vy !== 0) {
          st.player.targetX = null;
          st.player.targetY = null;
          const len = Math.hypot(vx, vy) || 1;
          st.player.x += (vx / len) * 210 * dt;
          st.player.y += (vy / len) * 210 * dt;
        } else if (st.player.targetX !== null && st.player.targetY !== null) {
          const dx = st.player.targetX - st.player.x;
          const dy = st.player.targetY - st.player.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 8) {
            st.player.x += (dx / dist) * 215 * dt;
            st.player.y += (dy / dist) * 215 * dt;
          } else {
            st.player.targetX = null;
            st.player.targetY = null;
          }
        }
        st.player.x = Math.max(24, Math.min(maxPlayerX, st.player.x));
        st.player.y = Math.max(52, Math.min(WORLD_H - 42, st.player.y));
        st.player.atkCd = Math.max(0, st.player.atkCd - dt);
        st.player.redFlash = Math.max(0, st.player.redFlash - dt);
        st.shake = Math.max(0, st.shake - dt * 24);
        if (st.comboResetTimer > 0) {
          st.comboResetTimer = Math.max(0, st.comboResetTimer - dt);
          if (st.comboResetTimer === 0) st.comboStep = 0;
        }
        const simDt = st.hitstop > 0 ? dt * 0.14 : dt;
        if (st.hitstop > 0) st.hitstop = Math.max(0, st.hitstop - dt);

        // Allies (Kadan AI + Realtime Peers + Siege Vanguard) attack active wall & defenders
        for (const ally of st.allies) {
          if (ally.hp <= 0) {
            ally.hp = ally.maxHp;
            ally.x = 70;
          }
          const targetX = activeWall ? activeWall.x - 36 : WORLD_W - 60;
          const dx = targetX - ally.x;
          if (Math.abs(dx) > 12) {
            ally.x += Math.sign(dx) * (ally.isKadan ? 135 : 105) * simDt;
          }
          ally.cooldown -= simDt;
          if (ally.cooldown <= 0 && activeWall && !activeWall.destroyed) {
            ally.cooldown = ally.isKadan ? 0.65 : 0.95;
            const allyDmg = Math.max(22, Math.round(playerAtkRef.current * (ally.isKadan ? 0.72 : 0.42)));
            activeWall.hp = Math.max(0, activeWall.hp - allyDmg);
            st.particles.push({
              x: activeWall.x - 6,
              y: ally.y,
              vx: -50 - Math.random() * 50,
              vy: (Math.random() - 0.5) * 60,
              life: 0.25,
              maxLife: 0.25,
              color: ally.color,
              size: 3,
            });
            if (activeWall.hp <= 0) {
              handleWallBreach(st, activeWall);
            }
          }
        }

        // Defenders (AI Engineer / Archer / Guard)
        for (const def of st.defenders) {
          if (def.hp <= 0) continue;
          const wall = st.walls[def.wallIndex];
          if (!wall || wall.destroyed) continue;
          def.cooldown -= dt;
          if (def.cooldown <= 0) {
            if (def.role === 'engineer') {
              // Repairs the wall slightly if damaged
              def.cooldown = 2.6;
              if (wall.hp > 0 && wall.hp < wall.maxHp) {
                wall.hp = Math.min(wall.maxHp, wall.hp + Math.round(wall.maxHp * 0.015));
                st.particles.push({ x: wall.x, y: def.y, vx: 0, vy: -35, life: 0.4, maxLife: 0.4, color: '#4ade80', size: 3.5 });
              }
            } else if (def.role === 'archer') {
              def.cooldown = 1.65;
              const ang = Math.atan2(st.player.y - def.y, st.player.x - def.x);
              st.projectiles.push({
                x: def.x,
                y: def.y,
                vx: Math.cos(ang) * 260,
                vy: Math.sin(ang) * 260,
                fromDefender: true,
                damage: Math.max(16, Math.round(st.player.maxHp * 0.08)),
                color: '#f87171',
              });
            } else {
              // Guard melee rush
              def.cooldown = 1.25;
              if (Math.hypot(st.player.x - def.x, st.player.y - def.y) <= 78) {
                st.player.hp = Math.max(1, st.player.hp - Math.max(20, Math.round(st.player.maxHp * 0.11)));
                st.shake = Math.max(st.shake, 4);
              }
            }
          }
        }

        // Projectiles update
        for (let i = st.projectiles.length - 1; i >= 0; i--) {
          const p = st.projectiles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.x < 0 || p.x > WORLD_W || p.y < 0 || p.y > WORLD_H) {
            st.projectiles.splice(i, 1);
            continue;
          }
          if (p.fromDefender && Math.hypot(p.x - st.player.x, p.y - st.player.y) < 18) {
            st.player.hp = Math.max(1, st.player.hp - p.damage);
            st.projectiles.splice(i, 1);
          }
        }

        // Check Victory (all 3 walls destroyed!)
        if (st.walls.every((w) => w.destroyed)) {
          st.done = true;
          const audio = getAudio();
          audio.play('achievement');
          audio.playCombatFoley('level_up', 1.0);
          pulseHaptic([24, 40, 36]);
          const lvl = playerLevelRef.current;
          const diaState = getDiaRpgState();
          const reinc = diaState.profile.reincarnation || 0;
          const mlvl = Math.max(18, Math.min(99, lvl + 8 + reinc * 15));
          const lootItems: QuestEquipItem[] = rollDiaSupplyChestDrops(
            'silver',
            mlvl,
            reinc,
            diaState.derived.magicFind,
          )
            .slice(0, 2)
            .map((d) => makeFakeArenaEquipFromD2(d, mlvl));
          const gold = 850 + lvl * 45;
          setRewardSummary({ items: lootItems, gold });
          setPhase('victory');
          onVictoryRef.current(lootItems, gold);
        }
      }

      // Update Particles, Rings & Floating Combat Text
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const pt = st.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) st.particles.splice(i, 1);
      }
      for (let i = st.rings.length - 1; i >= 0; i--) {
        const rg = st.rings[i];
        rg.life -= dt;
        const p = 1 - Math.max(0, rg.life / rg.maxLife);
        rg.r = rg.maxR * p;
        if (rg.life <= 0) st.rings.splice(i, 1);
      }
      for (let i = st.floats.length - 1; i >= 0; i--) {
        const fl = st.floats[i];
        fl.y += fl.vy * dt;
        fl.vy *= 0.94;
        fl.life -= dt;
        if (fl.life <= 0) st.floats.splice(i, 1);
      }

      // Render Siege Canvas (HiDPI up to 2x)
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(WORLD_W * dpr);
      const targetH = Math.round(WORLD_H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.save();
        if (st.shake > 0.2) {
          ctx.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);
        }
        // Stone Siege Battlefield Background
        ctx.fillStyle = '#292524';
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx < WORLD_W; gx += 40) {
          ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, WORLD_H); ctx.stroke();
        }
        for (let gy = 0; gy < WORLD_H; gy += 40) {
          ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(WORLD_W, gy); ctx.stroke();
        }

        // Draw 3 Siege Walls
        for (const w of st.walls) {
          if (w.destroyed) {
            ctx.fillStyle = 'rgba(120, 113, 108, 0.22)';
            ctx.fillRect(w.x - 10, 24, 20, WORLD_H - 48);
            continue;
          }
          ctx.fillStyle = '#57534e';
          ctx.fillRect(w.x - 16, 20, 32, WORLD_H - 40);
          ctx.strokeStyle = '#1c1917';
          ctx.lineWidth = 3;
          ctx.strokeRect(w.x - 16, 20, 32, WORLD_H - 40);
          // Battlements
          ctx.fillStyle = '#78716c';
          for (let by = 28; by < WORLD_H - 36; by += 34) {
            ctx.fillRect(w.x - 18, by, 36, 16);
          }
          // Wall HP Bar
          const pct = Math.max(0, w.hp / Math.max(1, w.maxHp));
          ctx.fillStyle = '#1c1917';
          ctx.fillRect(w.x - 36, 6, 72, 10);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(w.x - 34, 8, 68 * pct, 6);
        }

        // Draw Defenders (AI Engineer / Archer / Guard)
        for (const def of st.defenders) {
          if (def.hp <= 0) continue;
          const wall = st.walls[def.wallIndex];
          if (wall?.destroyed) continue;
          ctx.fillStyle = def.role === 'engineer' ? '#f59e0b' : def.role === 'archer' ? '#ef4444' : '#991b1b';
          ctx.beginPath();
          ctx.arc(def.x, def.y, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fef2f2';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.font = 'bold 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fef08a';
          const isKoNow = langRef.current === 'ko';
          const tag = def.role === 'engineer' ? (isKoNow ? '공병' : 'ENG') : def.role === 'archer' ? (isKoNow ? '궁수' : 'ARC') : (isKoNow ? '호위대' : 'GRD');
          ctx.fillText(tag, def.x, def.y - 16);
        }

        // Draw Attacking Allies (Kadan AI + Realtime Peers + Vanguard)
        for (const ally of st.allies) {
          ctx.fillStyle = ally.color;
          ctx.beginPath();
          ctx.arc(ally.x, ally.y, ally.isKadan ? 14 : 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.font = 'bold 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#e0f2fe';
          ctx.fillText(ally.name, ally.x, ally.y - 17);
        }

        // Draw Player + Red Energy Aura Flash when using Infinite Potion
        if (st.player.redFlash > 0) {
          const grad = ctx.createRadialGradient(st.player.x, st.player.y, 4, st.player.x, st.player.y, 46);
          grad.addColorStop(0, `rgba(239, 68, 68, ${Math.min(0.85, st.player.redFlash * 1.4)})`);
          grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(st.player.x, st.player.y, 46, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = st.player.redFlash > 0 ? '#ef4444' : '#facc15';
        ctx.beginPath();
        ctx.arc(st.player.x, st.player.y, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#231e19';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef08a';
        ctx.fillText(playerNameRef.current, st.player.x, st.player.y - 20);

        // Draw Projectiles
        for (const p of st.projectiles) {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Draw Expanding Energy Rings
        for (const rg of st.rings) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, rg.life / rg.maxLife);
          ctx.strokeStyle = rg.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Draw Particles
        for (const pt of st.particles) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
          ctx.restore();
        }

        // Draw Floating Combat Numbers & Wall-Breach Callouts (AAA-037)
        for (const fl of st.floats) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, (fl.life / fl.maxLife) * 1.4));
          ctx.font = `${fl.bold ? '900' : '700'} ${fl.size || 12}px ui-monospace, monospace`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(24, 18, 14, 0.88)';
          ctx.strokeText(fl.text, fl.x, fl.y);
          ctx.fillStyle = fl.color;
          ctx.fillText(fl.text, fl.x, fl.y);
          ctx.restore();
        }
        ctx.restore();
      }

      hudTimer += dt;
      if (hudTimer >= 0.15) {
        hudTimer = 0;
        const activeWall = st.walls.find((w) => !w.destroyed);
        const destroyedCount = st.walls.filter((w) => w.destroyed).length;
        setHudState({
          hp: Math.round(st.player.hp),
          maxHp: Math.round(st.player.maxHp),
          remainingSec: Math.ceil(st.remainingSec),
          wallsDestroyed: destroyedCount,
          activeWallHpPct: activeWall ? Math.round((activeWall.hp / Math.max(1, activeWall.maxHp)) * 100) : 0,
          activeWallName: activeWall ? (langRef.current === 'ko' ? activeWall.nameKo : activeWall.nameEn) : (langRef.current === 'ko' ? '함락 완료!' : 'Breached!'),
          allyCount: 1 + st.allies.length,
          defenderCount: st.defenders.filter((d) => d.hp > 0 && !st.walls[d.wallIndex]?.destroyed).length,
          potionsUsed: st.potionsUsed,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stateRef.current;
    const canvas = canvasRef.current;
    if (!st || !canvas || st.done) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WORLD_W;
    const y = ((e.clientY - rect.top) / rect.height) * WORLD_H;
    st.player.targetX = x;
    st.player.targetY = y;
    triggerPlayerAttack();
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#241c17]/65 p-2 sm:p-4 font-mono"
      data-testid="quest-siege-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
    >
      <div className="bq-parchment-sheet relative flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-y-auto overscroll-contain rounded-sm p-3 sm:p-4 text-[#231f1a]">
        <button
          type="button"
          onClick={onClose}
          className="bq-close-btn absolute top-2.5 right-2.5 z-10 flex h-11 w-11 items-center justify-center"
          aria-label={lang === 'ko' ? '공성전 닫기' : 'Close Siege'}
          data-testid="siege-close-btn"
        >
          <X className="h-5 w-5 stroke-[3]" aria-hidden="true" />
        </button>

        {/* Top Siege Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#b5ad94] pb-2.5 pr-12">
          <div>
            <h2 id={headingId} className="bq-text-gold text-base font-black sm:text-lg flex items-center gap-1.5">
              <Swords className="h-4 w-4 text-red-700" aria-hidden="true" />
              {lang === 'ko' ? '중앙 성채 공성전 인스턴스' : 'Central Citadel Siege Instance'}
            </h2>
            <p className="text-[11px] font-bold text-[#524b3e]">
              {(() => {
                const conq = getCachedSiegeConquerorSummary();
                const masteryText = conq.activeTier
                  ? lang === 'ko'
                    ? ` · ${conq.activeTier.nameKo} (${conq.totalVictories}승)`
                    : ` · ${conq.activeTier.nameEn} (${conq.totalVictories}W)`
                  : conq.nextTier
                    ? lang === 'ko'
                      ? ` · 정복 마스터리 ${conq.totalVictories}/${conq.nextTier.minVictories}`
                      : ` · Conqueror ${conq.totalVictories}/${conq.nextTier.minVictories}`
                    : '';
                return lang === 'ko'
                  ? `3중 성벽 돌파 (${hudState.wallsDestroyed}/3) · 공성대 ${hudState.allyCount}명 vs 수비군 ${hudState.defenderCount}명${masteryText}`
                  : `Breach 3 Walls (${hudState.wallsDestroyed}/3) · Attackers ${hudState.allyCount} vs Defenders ${hudState.defenderCount}${masteryText}`;
              })()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              role="timer"
              className="bq-row inline-flex items-center gap-1 px-2.5 py-1 text-xs font-black text-red-800 tabular-nums"
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {formatSiegeCountdown(hudState.remainingSec)}
            </span>
            <span className="bq-row px-2.5 py-1 text-xs font-black text-[#231f1a] tabular-nums">
              {hudState.activeWallName}: {hudState.activeWallHpPct}%
            </span>
          </div>
        </div>

        {/* Siege Canvas Arena */}
        <div className="relative mt-2.5 overflow-hidden rounded border-2 border-[#9c7432] bg-[#292524]">
          <canvas
            ref={canvasRef}
            width={WORLD_W}
            height={WORLD_H}
            onPointerDown={handleCanvasPointer}
            aria-label={lang === 'ko' ? '중앙 성채 공성전 전투 화면' : 'Central Citadel Siege battlefield'}
            className="block h-auto w-full cursor-crosshair touch-none"
            data-testid="siege-battle-canvas"
          />

          {/* Victory / Defeat Result Overlay */}
          {phase !== 'fighting' && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#241c17]/60 p-4">
              <div className="bq-parchment-sheet max-w-md w-full p-4 text-center">
                <img
                  src={getDiaUiVfxUrl(phase === 'victory' ? 'ui_victory_crest' : 'ui_defeat_crest')}
                  alt=""
                  aria-hidden="true"
                  className="mx-auto mb-2 h-14 w-14 object-contain drop-shadow-md"
                />
                <h3 className="bq-text-gold text-lg font-black">
                  {phase === 'victory'
                    ? (lang === 'ko' ? '공성전 함락 승리!' : 'SIEGE VICTORY!')
                    : (lang === 'ko' ? '제한 시간 초과' : 'TIME EXPIRED')}
                </h3>
                <p className="mt-1.5 text-xs font-bold text-[#44403c]">
                  {phase === 'victory'
                    ? (lang === 'ko'
                        ? '성채가 파란 깃발(유저 소유)로 전환되었습니다! 20분 전투 버프(ATK +25% · DEF +15%)와 전리품을 획득했습니다.'
                        : 'Blue Flag raised (Player Owned)! Granted 20m Combat Buff (ATK +25% · DEF +15%) & Siege Loot.')
                    : (lang === 'ko'
                        ? '10분 내에 3중 성벽을 모두 함락하지 못했습니다. 다음 공성전에서 다시 도전하세요!'
                        : 'Failed to breach all 3 walls within 10 minutes. Challenge again in the next Siege!')}
                </p>
                {rewardSummary && (
                  <div className="bq-row mt-3 p-2 text-left text-xs">
                    <div className="font-black tabular-nums text-amber-800">+{rewardSummary.gold.toLocaleString()} GOLD</div>
                    {rewardSummary.items.map((it) => (
                      <div key={it.uid} className="mt-0.5 font-bold text-[#231f1a]">
                        • [{it.rarity.toUpperCase()}] {lang === 'ko' ? it.nameKo : it.nameEn}
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  {phase === 'victory' && (
                    <button
                      type="button"
                      data-testid="siege-share-victory-btn"
                      onClick={async () => {
                        const conq = getCachedSiegeConquerorSummary();
                        const res = await shareQuestVictory({
                          lang,
                          mode: 'siege',
                          episode: 1,
                          stageTitle: lang === 'ko' ? '중앙 성채 공성전' : 'Central Citadel Siege',
                          heroName: playerName,
                          level: playerLevel,
                          streak: Math.max(1, conq.totalVictories),
                        });
                        if (res === 'shared' || res === 'copied') {
                          setShareState('done');
                          window.setTimeout(() => setShareState('idle'), 2400);
                        }
                      }}
                      className="bq-btn-stone flex min-h-[44px] flex-1 items-center justify-center gap-1.5 px-3 py-2 text-xs font-black"
                    >
                      {shareState === 'done' ? (
                        <Check className="h-4 w-4 text-[#365f4d]" aria-hidden="true" />
                      ) : (
                        <Share2 className="h-4 w-4 text-[#704c24]" aria-hidden="true" />
                      )}
                      {shareState === 'done'
                        ? (lang === 'ko' ? '공성 기록 공유 완료' : 'Siege Victory Shared')
                        : (lang === 'ko' ? '함락 도전장 공유' : 'Share Siege Victory')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="bq-btn-red min-h-[44px] flex-1 px-4 py-2 text-sm font-black text-white"
                  >
                    {lang === 'ko' ? '대륙으로 귀환' : 'Return to Continent'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Controls: HP Bar + Attack + Infinite Red-Burst Potion */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex-1 min-w-[160px]">
            <div className="flex items-center justify-between text-[11px] font-black">
              <span className="tabular-nums">HP {hudState.hp}/{hudState.maxHp}</span>
              <span className="text-[#524b3e]">
                <span className="sm:hidden">
                  {lang === 'ko' ? '화면 터치 이동 · 하단 공격/물약' : 'Tap to Move · Strike / Potion'}
                </span>
                <span className="hidden sm:inline">
                  {lang === 'ko' ? 'WASD/탭 이동 · Space 공격 · Q 무한물약' : 'WASD/Tap Move · Space Strike · Q Inf. Potion'}
                </span>
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={lang === 'ko' ? '공성전 체력' : 'Siege HP'}
              aria-valuemin={0}
              aria-valuemax={hudState.maxHp}
              aria-valuenow={hudState.hp}
              className="mt-1 h-3 w-full overflow-hidden rounded-sm border border-[#cfc3b5] bg-[#e9dfc9]"
            >
              <div
                className="h-full bg-red-600 transition-all"
                style={{ width: `${Math.max(0, Math.min(100, (hudState.hp / Math.max(1, hudState.maxHp)) * 100))}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={triggerPlayerAttack}
              className="bq-btn-stone flex min-h-[44px] items-center gap-1.5 px-4 py-2 text-xs font-black text-[#241c17]"
              data-testid="siege-attack-btn"
            >
              <Swords className="h-4 w-4" aria-hidden="true" />
              {lang === 'ko' ? '공성 공격' : 'Siege Strike'}
            </button>
            <button
              type="button"
              onClick={triggerInfinitePotion}
              className="bq-btn-red flex min-h-[44px] items-center gap-1.5 px-4 py-2 text-xs font-black text-white"
              data-testid="siege-infinite-potion-btn"
            >
              <Flame className="h-4 w-4 text-amber-300" aria-hidden="true" />
              {lang === 'ko' ? '무한 물약 ∞' : 'Inf. Potion ∞'}
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
