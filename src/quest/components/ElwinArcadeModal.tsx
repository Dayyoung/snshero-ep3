import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Coins,
  Crown,
  Flag,
  Flame,
  Gamepad2,
  Heart,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Swords,
  Trophy,
  Wind,
  X,
} from 'lucide-react';
import type { QuestLang } from '../types';

interface ElwinArcadeModalProps {
  lang: QuestLang;
  gold: number;
  onClose: () => void;
  onAdjustGold: (delta: number, toastMsg?: string) => number;
}

type ArcadeTab = 'slot' | 'lastwar' | 'slime';
type SlotSym = 'silia' | 'kadan' | 'ignis' | 'heal' | 'atk' | 'miss';

const SLOT_SYMS: SlotSym[] = ['silia', 'kadan', 'ignis', 'heal', 'atk', 'miss'];

function randSym(): SlotSym {
  return SLOT_SYMS[Math.floor(Math.random() * SLOT_SYMS.length)] || 'silia';
}

function renderArcadeSlotCell(sym: SlotSym, isKo: boolean) {
  if (sym === 'silia') {
    return (
      <div className="flex flex-col items-center gap-0.5">
        <img
          src="/quest-assets/arena/icon_skill_celia_gale.webp"
          alt={isKo ? '실리아' : 'Celia'}
          className="h-8 w-8 rounded-sm border border-cyan-400/70 object-cover"
        />
        <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-cyan-300">
          <Wind className="h-2.5 w-2.5" aria-hidden="true" />
          {isKo ? '실리아' : 'CELIA'}
        </span>
      </div>
    );
  }
  if (sym === 'kadan') {
    return (
      <div className="flex flex-col items-center gap-0.5">
        <img
          src="/quest-assets/arena/icon_skill_frost_seal.webp"
          alt={isKo ? '카단' : 'Kadan'}
          className="h-8 w-8 rounded-sm border border-sky-400/70 object-cover"
        />
        <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-[#1d4ed8]">
          <Snowflake className="h-2.5 w-2.5" aria-hidden="true" />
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
          alt={isKo ? '이그니스' : 'Ignis'}
          className="h-8 w-8 rounded-sm border border-amber-300/70 object-cover"
        />
        <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-[#704c24]">
          <Flame className="h-2.5 w-2.5" aria-hidden="true" />
          {isKo ? '이그니스' : 'IGNIS'}
        </span>
      </div>
    );
  }
  if (sym === 'heal') {
    return (
      <div className="flex flex-col items-center gap-0.5">
        <Heart className="h-6 w-6 text-emerald-400" aria-hidden="true" />
        <span className="text-[9px] font-black text-[#365f4d]">{isKo ? '회복' : 'HEAL'}</span>
      </div>
    );
  }
  if (sym === 'atk') {
    return (
      <div className="flex flex-col items-center gap-0.5">
        <Swords className="h-6 w-6 text-[#9c7432]" aria-hidden="true" />
        <span className="text-[9px] font-black text-[#704c24]">{isKo ? '공격' : 'ATK'}</span>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-0.5">
      <ShieldAlert className="h-6 w-6 text-[#6c5e50]" aria-hidden="true" />
      <span className="text-[9px] font-black text-[#6c5e50]">{isKo ? '꽝' : 'MISS'}</span>
    </div>
  );
}

interface SlimeRacer {
  id: number;
  nameKo: string;
  nameEn: string;
  color: string;
  odds: number;
  condKo: string;
  condEn: string;
  baseSpeed: number;
}

const SLIME_ROSTER: SlimeRacer[] = [
  { id: 0, nameKo: '1번 바람슬라임', nameEn: '#1 Gale Slime', color: '#22d3ee', odds: 2.3, condKo: '쾌조', condEn: 'Peak', baseSpeed: 21.5 },
  { id: 1, nameKo: '2번 서리슬라임', nameEn: '#2 Frost Slime', color: '#60a5fa', odds: 3.1, condKo: '안정', condEn: 'Steady', baseSpeed: 19.8 },
  { id: 2, nameKo: '3번 화염슬라임', nameEn: '#3 Blaze Slime', color: '#f97316', odds: 3.8, condKo: '도박', condEn: 'Wild', baseSpeed: 19.2 },
  { id: 3, nameKo: '4번 철벽슬라임', nameEn: '#4 Iron Slime', color: '#a3e635', odds: 4.9, condKo: '무거움', condEn: 'Heavy', baseSpeed: 18.0 },
  { id: 4, nameKo: '5번 심연슬라임', nameEn: '#5 Abyss Slime', color: '#c084fc', odds: 6.4, condKo: '변수', condEn: 'Chaos', baseSpeed: 17.5 },
];

export const ElwinArcadeModal: React.FC<ElwinArcadeModalProps> = ({
  lang,
  gold,
  onClose,
  onAdjustGold,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onAdjustGoldRef = useRef(onAdjustGold);
  onAdjustGoldRef.current = onAdjustGold;
  const [tab, setTab] = useState<ArcadeTab>('slot');

  // --- 1. Slot Practice State ---
  const [slotBet, setSlotBet] = useState<number>(50);
  const [slotSpinning, setSlotSpinning] = useState(false);
  const [slotGrid, setSlotGrid] = useState<SlotSym[][]>([
    ['silia', 'kadan', 'ignis'],
    ['kadan', 'silia', 'heal'],
    ['ignis', 'atk', 'kadan'],
  ]);
  const [slotMessage, setSlotMessage] = useState<string>(
    isKo
      ? '타워모드 3×3 슬롯을 골드로 연습해보세요! (캐릭터 3연속 5배!)'
      : 'Practice Tower 3×3 Slots with Gold! (Triple Hero = 5×!)',
  );
  const slotTimerRef = useRef<number | null>(null);

  // --- 2. Last War Survival State ---
  const [lwHero, setLwHero] = useState<'kadan' | 'celia'>('kadan');
  const [lwRunning, setLwRunning] = useState(false);
  const [lwResult, setLwResult] = useState<string | null>(null);
  const lwCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lwStateRef = useRef<{
    playerX: number;
    squad: number;
    score: number;
    timeLeft: number;
    keys: Set<string>;
    dragging: boolean;
    bullets: Array<{ x: number; y: number }>;
    enemies: Array<{ x: number; y: number; hp: number; maxHp: number; speed: number; label: string; color: string; isBoss?: boolean }>;
    gates: Array<{ x: number; y: number; w: number; op: 'add' | 'mul' | 'sub'; val: number; hit: boolean }>;
    spawnAcc: number;
    gateAcc: number;
    fireAcc: number;
    bossSpawned: boolean;
  } | null>(null);

  // --- 3. Lineage Slime Race State ---
  const [slimePick, setSlimePick] = useState<number>(0);
  const [slimeBet, setSlimeBet] = useState<number>(50);
  const [slimeRacing, setSlimeRacing] = useState(false);
  const [slimeProgress, setSlimeProgress] = useState<number[]>([0, 0, 0, 0, 0]);
  const [slimeWinner, setSlimeWinner] = useState<number | null>(null);
  const [slimeMsg, setSlimeMsg] = useState<string | null>(null);
  const slimeRafRef = useRef<number | null>(null);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.repeat) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('keydown', onEsc);
      if (slotTimerRef.current) window.clearInterval(slotTimerRef.current);
      if (slimeRafRef.current) cancelAnimationFrame(slimeRafRef.current);
    };
  }, []);

  // --- Slot Practice Handler ---
  const handleSpinPractice = () => {
    if (slotSpinning) return;
    if (gold < slotBet) {
      setSlotMessage(isKo ? '보유 골드가 부족합니다!' : 'Not enough Gold!');
      return;
    }
    onAdjustGold(-slotBet);
    setSlotSpinning(true);
    setSlotMessage(isKo ? '릴 회전 중...' : 'Spinning reels...');

    // Roll weighted result
    const r = Math.random();
    let finalMid: [SlotSym, SlotSym, SlotSym];
    let mult = 0;
    let labelKo = '아쉽다! 꽝입니다.';
    let labelEn = 'Missed! Try again.';

    if (r < 0.08) {
      finalMid = ['silia', 'silia', 'silia'];
      mult = 5;
      labelKo = '실리아 3연속 당첨! (+5배)';
      labelEn = 'Celia Triple Jackpot! (5×)';
    } else if (r < 0.16) {
      finalMid = ['kadan', 'kadan', 'kadan'];
      mult = 5;
      labelKo = '카단 3연속 당첨! (+5배)';
      labelEn = 'Kadan Triple Jackpot! (5×)';
    } else if (r < 0.24) {
      finalMid = ['ignis', 'ignis', 'ignis'];
      mult = 5;
      labelKo = '이그니스 3연속 당첨! (+5배)';
      labelEn = 'Ignis Triple Jackpot! (5×)';
    } else if (r < 0.36) {
      finalMid = ['atk', 'atk', 'atk'];
      mult = 3;
      labelKo = '공격 강화 3연속! (+3배)';
      labelEn = 'ATK Surge Triple! (3×)';
    } else if (r < 0.50) {
      finalMid = ['heal', 'heal', 'heal'];
      mult = 2;
      labelKo = '회복제 3연속! (+2배)';
      labelEn = 'Potion Triple! (2×)';
    } else if (r < 0.72) {
      const hero: SlotSym = Math.random() < 0.5 ? 'silia' : 'kadan';
      finalMid = [hero, hero, 'atk'];
      mult = 1.4;
      labelKo = '페어 적중! (+1.4배)';
      labelEn = 'Pair Match! (1.4×)';
    } else {
      finalMid = ['silia', 'kadan', 'miss'];
      mult = 0;
    }

    const finalCols: SlotSym[][] = [0, 1, 2].map((col) => [randSym(), finalMid[col], randSym()]);
    let elapsed = 0;
    let lastTick = Date.now();
    slotTimerRef.current = window.setInterval(() => {
      const now = Date.now();
      if (document.hidden) {
        lastTick = now;
        return;
      }
      elapsed += now - lastTick;
      lastTick = now;
      const done0 = elapsed > 380;
      const done1 = elapsed > 680;
      const done2 = elapsed > 980;
      setSlotGrid([
        done0 ? finalCols[0] : [randSym(), randSym(), randSym()],
        done1 ? finalCols[1] : [randSym(), randSym(), randSym()],
        done2 ? finalCols[2] : [randSym(), randSym(), randSym()],
      ]);
      if (done2) {
        if (slotTimerRef.current) window.clearInterval(slotTimerRef.current);
        slotTimerRef.current = null;
        setSlotSpinning(false);
        const payout = Math.round(slotBet * mult);
        if (payout > 0) {
          onAdjustGoldRef.current(payout, isKo ? `슬롯 당첨 +${payout}G!` : `Slot Win +${payout}G!`);
        }
        setSlotMessage(
          payout > 0
            ? `${isKo ? labelKo : labelEn} → +${payout}G`
            : isKo
              ? labelKo
              : labelEn,
        );
      }
    }, 75);
  };

  // --- Last War Survival Loop ---
  const startLastWarGame = () => {
    setLwResult(null);
    lwStateRef.current = {
      playerX: 160,
      squad: 3,
      score: 0,
      timeLeft: 16,
      keys: new Set<string>(),
      dragging: false,
      bullets: [],
      enemies: [],
      gates: [],
      spawnAcc: 0,
      gateAcc: 1.5,
      fireAcc: 0,
      bossSpawned: false,
    };
    setLwRunning(true);
  };

  useEffect(() => {
    if (tab !== 'lastwar' || !lwRunning) return;
    const canvas = lwCanvasRef.current;
    const st = lwStateRef.current;
    if (!canvas || !st) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(320 * dpr);
    const targetH = Math.round(380 * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
        st.keys.add(e.code);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      st.keys.delete(e.code);
    };
    const onBlur = () => {
      st.keys.clear();
      st.dragging = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      if (document.hidden) {
        last = now;
        rafId = requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      st.timeLeft = Math.max(0, st.timeLeft - dt);

      // Player steering
      if (st.keys.has('ArrowLeft') || st.keys.has('KeyA')) st.playerX -= 190 * dt;
      if (st.keys.has('ArrowRight') || st.keys.has('KeyD')) st.playerX += 190 * dt;
      st.playerX = Math.max(26, Math.min(294, st.playerX));

      // Auto fire matching squad count
      st.fireAcc += dt;
      if (st.fireAcc >= 0.22) {
        st.fireAcc = 0;
        const shots = Math.min(6, Math.max(1, Math.ceil(st.squad / 2)));
        for (let i = 0; i < shots; i++) {
          const offset = (i - (shots - 1) / 2) * 9;
          st.bullets.push({ x: st.playerX + offset, y: 318 });
        }
      }

      // Spawn quest monsters & buff gates
      st.spawnAcc += dt;
      if (st.spawnAcc >= 0.72 && st.timeLeft > 1.5) {
        st.spawnAcc = 0;
        const pool = [
          { label: isKo ? '약탈자' : 'Raider', color: '#ef4444', hp: 2, speed: 78 },
          { label: isKo ? '경비병' : 'Guard', color: '#f97316', hp: 3, speed: 68 },
          { label: isKo ? '심연기사' : 'Abyss', color: '#a855f7', hp: 4, speed: 62 },
        ];
        const pick = pool[Math.floor(Math.random() * pool.length)];
        st.enemies.push({
          x: 28 + Math.random() * 264,
          y: -16,
          hp: pick.hp,
          maxHp: pick.hp,
          speed: pick.speed,
          label: pick.label,
          color: pick.color,
        });
      }

      if (!st.bossSpawned && st.timeLeft <= 6.0) {
        st.bossSpawned = true;
        st.enemies.push({
          x: 160,
          y: -26,
          hp: 26,
          maxHp: 26,
          speed: 34,
          label: isKo ? '레오나르 보스' : 'Leonar Boss',
          color: '#f43f5e',
          isBoss: true,
        });
      }

      st.gateAcc += dt;
      if (st.gateAcc >= 3.4 && st.timeLeft > 2.5) {
        st.gateAcc = 0;
        const leftBuff = Math.random() < 0.7;
        st.gates.push(
          { x: 18, y: -24, w: 132, op: leftBuff ? 'add' : 'sub', val: leftBuff ? 3 : 2, hit: false },
          { x: 170, y: -24, w: 132, op: !leftBuff ? 'mul' : 'sub', val: !leftBuff ? 2 : 2, hit: false },
        );
      }

      // Move bullets
      for (const b of st.bullets) b.y -= 340 * dt;
      st.bullets = st.bullets.filter((b) => b.y > -10);

      // Move gates & check squad pickup
      for (const g of st.gates) {
        g.y += 88 * dt;
        if (!g.hit && g.y + 24 >= 316 && g.y <= 346 && st.playerX >= g.x && st.playerX <= g.x + g.w) {
          g.hit = true;
          if (g.op === 'add') st.squad += g.val;
          else if (g.op === 'mul') st.squad = Math.min(24, st.squad * g.val);
          else st.squad = Math.max(0, st.squad - g.val);
        }
      }
      st.gates = st.gates.filter((g) => !g.hit && g.y < 395);

      // Move enemies & collisions
      for (const en of st.enemies) {
        en.y += en.speed * dt;
        for (const b of st.bullets) {
          const hitR = en.isBoss ? 26 : 16;
          if (Math.abs(b.x - en.x) < hitR && Math.abs(b.y - en.y) < hitR) {
            en.hp -= 1;
            b.y = -999;
            if (en.hp <= 0) {
              st.score += en.isBoss ? 120 : 20;
            }
          }
        }
        if (en.hp > 0 && Math.abs(en.y - 332) < 20 && Math.abs(en.x - st.playerX) < 24) {
          en.hp = 0;
          st.squad = Math.max(0, st.squad - (en.isBoss ? 4 : 2));
        }
      }
      st.enemies = st.enemies.filter((en) => en.hp > 0 && en.y < 390);

      // Render canvas
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 320, 380);
      // Road lanes
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.setLineDash([12, 12]);
      ctx.beginPath();
      ctx.moveTo(160, 0);
      ctx.lineTo(160, 380);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw gates
      for (const g of st.gates) {
        const isPos = g.op !== 'sub';
        ctx.fillStyle = isPos ? 'rgba(14, 165, 233, 0.35)' : 'rgba(239, 68, 68, 0.35)';
        ctx.fillRect(g.x, g.y, g.w, 24);
        ctx.strokeStyle = isPos ? '#38bdf8' : '#f87171';
        ctx.strokeRect(g.x, g.y, g.w, 24);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          g.op === 'mul' ? `×${g.val}` : g.op === 'add' ? `+${g.val}` : `-${g.val}`,
          g.x + g.w / 2,
          g.y + 16,
        );
      }

      // Draw enemies
      for (const en of st.enemies) {
        const r = en.isBoss ? 22 : 12;
        ctx.fillStyle = en.color;
        ctx.fillRect(en.x - r, en.y - r, r * 2, r * 2);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${en.label} (${en.hp})`, en.x, en.y - r - 4);
      }

      // Draw bullets
      ctx.fillStyle = lwHero === 'kadan' ? '#38bdf8' : '#22d3ee';
      for (const b of st.bullets) {
        ctx.fillRect(b.x - 2, b.y - 6, 4, 10);
      }

      // Draw hero squad
      const heroColor = lwHero === 'kadan' ? '#60a5fa' : '#22d3ee';
      const drawCount = Math.min(8, st.squad);
      for (let i = 0; i < drawCount; i++) {
        const ox = ((i % 4) - 1.5) * 11;
        const oy = Math.floor(i / 4) * 12;
        ctx.fillStyle = heroColor;
        ctx.beginPath();
        ctx.arc(st.playerX + ox, 336 + oy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${lwHero === 'kadan' ? (isKo ? '카단' : 'Kadan') : isKo ? '실리아' : 'Celia'} ×${st.squad}`,
        st.playerX,
        320,
      );

      // Top bar
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(0, 0, 320, 26);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`SCORE: ${st.score}`, 10, 17);
      ctx.textAlign = 'right';
      ctx.fillText(`${st.timeLeft.toFixed(1)}s`, 310, 17);

      if (st.squad <= 0) {
        setLwRunning(false);
        const reward = Math.max(20, Math.round(st.score * 0.5));
        onAdjustGold(reward);
        setLwResult(
          isKo ? `분대 전멸! 참가 보상 +${reward}G` : `Squad Defeated! Reward +${reward}G`,
        );
        return;
      }
      if (st.timeLeft <= 0) {
        setLwRunning(false);
        const reward = Math.max(120, Math.round(st.score + st.squad * 20));
        onAdjustGold(reward, isKo ? `서바이벌 승리 +${reward}G!` : `Last War Clear +${reward}G!`);
        setLwResult(
          isKo ? `웨이브 생존 성공! 보상 +${reward}G` : `Wave Cleared! Reward +${reward}G`,
        );
        return;
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [tab, lwRunning, lwHero, isKo, onAdjustGold]);

  // --- Lineage Slime Race Handler ---
  const handleStartSlimeRace = () => {
    if (slimeRacing) return;
    if (gold < slimeBet) {
      setSlimeMsg(isKo ? '보유 골드가 부족합니다!' : 'Not enough Gold!');
      return;
    }
    onAdjustGold(-slimeBet);
    setSlimeWinner(null);
    setSlimeMsg(isKo ? '슬라임들이 출발했습니다!' : 'Slimes are off!');
    setSlimeRacing(true);

    const pos = [0, 0, 0, 0, 0];
    let last = performance.now();
    const tick = (now: number) => {
      if (document.hidden) {
        last = now;
        slimeRafRef.current = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      let winner: number | null = null;
      for (let i = 0; i < 5; i++) {
        const burst = Math.random() < 0.14 ? 1.55 : Math.random() < 0.08 ? 0.5 : 1.0;
        pos[i] = Math.min(100, pos[i] + SLIME_ROSTER[i].baseSpeed * burst * (0.75 + Math.random() * 0.5) * dt);
        if (pos[i] >= 100 && winner === null) {
          winner = i;
        }
      }
      setSlimeProgress([...pos]);
      if (winner !== null) {
        setSlimeRacing(false);
        setSlimeWinner(winner);
        const w = SLIME_ROSTER[winner];
        if (winner === slimePick) {
          const prize = Math.round(slimeBet * w.odds);
          onAdjustGold(prize, isKo ? `슬라임 경주 적중 +${prize}G!` : `Slime Race Win +${prize}G!`);
          setSlimeMsg(
            isKo
              ? `적중! ${w.nameKo} 1위! (+${prize}G 획득)`
              : `WIN! ${w.nameEn} placed 1st! (+${prize}G)`,
          );
        } else {
          setSlimeMsg(
            isKo
              ? `1위: ${w.nameKo} — 아쉽지만 다음 경주에 도전하세요!`
              : `1st: ${w.nameEn} — Better luck next race!`,
          );
        }
        return;
      }
      slimeRafRef.current = requestAnimationFrame(tick);
    };
    slimeRafRef.current = requestAnimationFrame(tick);
  };

  return (
    <div
      data-testid="elwin-arcade-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/60 p-2.5 font-mono text-[#241c17]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col rounded-sm border-2 border-[#9c7432] bg-[#faf7f0] shadow-[0_18px_40px_rgba(36,28,23,0.3)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ded3c7] bg-[#f5eee3] px-4 py-3">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-5 w-5 text-pink-300" aria-hidden="true" />
            <div>
              <h2 id={titleId} className="text-sm font-black text-pink-200">
                {isKo ? '엘윈 마을 오락실' : 'Elwin Village Arcade'}
              </h2>
              <p className="text-[10px] font-bold text-[#704c24] tabular-nums">
                <Coins className="mr-1 inline h-3 w-3" aria-hidden="true" />
                {isKo ? '보유 골드' : 'Pocket Gold'}: {gold.toLocaleString()} G
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="arcade-close-btn"
            aria-label={isKo ? '오락실 닫기' : 'Close Arcade'}
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border-2 border-red-300/90 bg-red-600 text-white shadow-lg transition hover:bg-red-500 active:scale-95 active:bg-red-700"
          >
            <X className="h-5 w-5 stroke-[2.75]" aria-hidden="true" />
          </button>
        </div>

        {/* 3 Game Machine Tabs */}
        <div
          role="tablist"
          aria-label={isKo ? '오락실 게임 선택' : 'Arcade game tabs'}
          className="grid grid-cols-3 border-b border-[#ded3c7] bg-[#e9dfc9]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'slot'}
            data-testid="arcade-tab-slot"
            onClick={() => setTab('slot')}
            className={`flex min-h-[44px] items-center justify-center gap-1 border-b-2 px-2 text-[11px] font-black ${
              tab === 'slot'
                ? 'border-[#9c7432] bg-[#faf7f0] text-[#704c24]'
                : 'border-transparent text-[#574b42] hover:text-[#241c17]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isKo ? '슬롯 연습' : 'Slots'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'lastwar'}
            data-testid="arcade-tab-lastwar"
            onClick={() => setTab('lastwar')}
            className={`flex min-h-[44px] items-center justify-center gap-1 border-b-2 px-2 text-[11px] font-black ${
              tab === 'lastwar'
                ? 'border-[#2563eb] bg-[#faf7f0] text-[#1d4ed8]'
                : 'border-transparent text-[#574b42] hover:text-[#241c17]'
            }`}
          >
            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isKo ? '라스트 워' : 'Last War'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'slime'}
            data-testid="arcade-tab-slime"
            onClick={() => setTab('slime')}
            className={`flex min-h-[44px] items-center justify-center gap-1 border-b-2 px-2 text-[11px] font-black ${
              tab === 'slime'
                ? 'border-[#365f4d] bg-[#faf7f0] text-[#365f4d]'
                : 'border-transparent text-[#574b42] hover:text-[#241c17]'
            }`}
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isKo ? '슬라임 경주' : 'Slime Race'}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {tab === 'slot' && (
            <div className="flex flex-col items-center gap-3">
              <div className="w-full max-w-[340px] rounded-sm border-2 border-[#9c7432] bg-[#f5eee3] p-3">
                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((col) => (
                    <div key={col} className="flex flex-col gap-1.5 rounded-sm border border-[#cfc3b5] bg-[#e9dfc9] p-1">
                      {[0, 1, 2].map((row) => (
                        <div
                          key={row}
                          className={`flex h-14 items-center justify-center rounded-sm border ${
                            row === 1
                              ? 'border-[#9c7432] bg-[#faf7f0]'
                              : 'border-[#ded3c7] bg-[#f5eee3] opacity-70'
                          }`}
                        >
                          {renderArcadeSlotCell(slotGrid[col][row], isKo)}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {[50, 100, 500].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    aria-pressed={slotBet === amt}
                    onClick={() => setSlotBet(amt)}
                    className={`min-h-[44px] rounded-sm border px-3 text-xs font-black tabular-nums ${
                      slotBet === amt
                        ? 'border-[#9c7432] bg-[#f4d483] text-[#241c17]'
                        : 'border-[#cfc3b5] bg-[#f5eee3] text-[#574b42] hover:bg-[#e9dfc9]'
                    }`}
                  >
                    {amt}G
                  </button>
                ))}
              </div>

              <div
                data-testid="arcade-slot-message"
                role="status"
                aria-live="polite"
                className="w-full max-w-[340px] rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-3 py-2 text-center text-xs font-bold text-[#704c24]"
              >
                {slotMessage}
              </div>

              <button
                type="button"
                data-testid="arcade-slot-spin-btn"
                disabled={slotSpinning}
                onClick={handleSpinPractice}
                className="flex min-h-[48px] w-full max-w-[340px] items-center justify-center rounded-sm border border-[#7b2328] bg-[#a12f35] text-xs font-black text-[#faf7f0] hover:bg-[#8a262c] disabled:opacity-50"
              >
                {slotSpinning
                  ? isKo
                    ? '회전 중...'
                    : 'SPINNING...'
                  : isKo
                    ? `${slotBet}G 베팅 스핀`
                    : `SPIN FOR ${slotBet}G`}
              </button>
            </div>
          )}

          {tab === 'lastwar' && (
            <div className="flex flex-col items-center gap-2.5">
              <div className="flex w-full max-w-[340px] items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="lastwar-hero-kadan"
                  aria-pressed={lwHero === 'kadan'}
                  onClick={() => setLwHero('kadan')}
                  disabled={lwRunning}
                  className={`min-h-[44px] flex-1 rounded-sm border text-xs font-black ${
                    lwHero === 'kadan'
                      ? 'border-[#2563eb] bg-[#2563eb] text-[#faf7f0]'
                      : 'border-[#cfc3b5] bg-[#f5eee3] text-[#574b42] hover:bg-[#e9dfc9]'
                  }`}
                >
                  {isKo ? '주인공: 카단' : 'Hero: Kadan'}
                </button>
                <button
                  type="button"
                  data-testid="lastwar-hero-celia"
                  aria-pressed={lwHero === 'celia'}
                  onClick={() => setLwHero('celia')}
                  disabled={lwRunning}
                  className={`min-h-[44px] flex-1 rounded-sm border text-xs font-black ${
                    lwHero === 'celia'
                      ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                      : 'border-[#cfc3b5] bg-[#f5eee3] text-[#574b42] hover:bg-[#e9dfc9]'
                  }`}
                >
                  {isKo ? '주인공: 실리아' : 'Hero: Celia'}
                </button>
              </div>

              <canvas
                ref={lwCanvasRef}
                width={320}
                height={380}
                data-testid="lastwar-canvas"
                aria-label={isKo ? '라스트 워 서바이벌 게임 화면' : 'Last War survival game canvas'}
                className="h-[380px] w-[320px] touch-none border border-sky-400/50 bg-[#0f172a]"
                onPointerDown={(e) => {
                  if (!lwStateRef.current) return;
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  lwStateRef.current.dragging = true;
                  const rect = e.currentTarget.getBoundingClientRect();
                  lwStateRef.current.playerX = ((e.clientX - rect.left) / rect.width) * 320;
                }}
                onPointerMove={(e) => {
                  if (!lwStateRef.current?.dragging) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  lwStateRef.current.playerX = ((e.clientX - rect.left) / rect.width) * 320;
                }}
                onPointerUp={() => {
                  if (lwStateRef.current) lwStateRef.current.dragging = false;
                }}
                onPointerCancel={() => {
                  if (lwStateRef.current) lwStateRef.current.dragging = false;
                }}
                onLostPointerCapture={() => {
                  if (lwStateRef.current) lwStateRef.current.dragging = false;
                }}
              />

              {lwResult && (
                <div
                  role="status"
                  aria-live="polite"
                  className="w-full max-w-[320px] rounded-sm border border-[#365f4d] bg-[#e6efe8] px-3 py-1.5 text-center text-xs font-black text-[#2f5846]"
                >
                  {lwResult}
                </div>
              )}

              <button
                type="button"
                data-testid="lastwar-start-btn"
                disabled={lwRunning}
                onClick={startLastWarGame}
                className="flex min-h-[44px] w-full max-w-[320px] items-center justify-center rounded-sm border border-sky-400 bg-sky-800 text-xs font-black text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {lwRunning
                  ? isKo
                    ? '좌우 드래그 / ← → 이동 중...'
                    : 'DRAG OR USE ← → TO STEER'
                  : isKo
                    ? '라스트 워: 서바이벌 시작 (무료 · 골드 보상)'
                    : 'START LAST WAR SURVIVAL (FREE · GOLD REWARD)'}
              </button>
            </div>
          )}

          {tab === 'slime' && (
            <div className="flex flex-col gap-3">
              {/* Race Track */}
              <div className="rounded-sm border border-[#cfc3b5] bg-[#f5eee3] p-3">
                <div className="mb-2 flex items-center justify-between text-[10px] font-bold text-[#365f4d]">
                  <span>{isKo ? '리니지 클래식 슬라임 경기장' : 'Classic Slime Derby Track'}</span>
                  <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-2">
                  {SLIME_ROSTER.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      data-testid={`slime-lane-${idx}`}
                      aria-pressed={slimePick === idx}
                      disabled={slimeRacing}
                      onClick={() => setSlimePick(idx)}
                      className={`relative flex min-h-[44px] flex-col justify-center border px-2.5 py-1 text-left transition ${
                        slimePick === idx
                          ? 'border-[#9c7432] bg-[#efe3ce]'
                          : 'border-[#cfc3b5] bg-[#faf7f0]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-black">
                        <span className="inline-flex items-center" style={{ color: s.color }}>
                          {isKo ? s.nameKo : s.nameEn}
                          {slimeWinner === idx && (
                            <Crown className="ml-1 inline h-3.5 w-3.5 text-[#9c7432]" aria-hidden="true" />
                          )}
                        </span>
                        <span className="text-[10px] font-bold tabular-nums text-[#704c24]">
                          ×{s.odds.toFixed(1)} · {isKo ? s.condKo : s.condEn}
                        </span>
                      </div>
                      <div className="relative mt-1 h-2.5 w-full rounded-sm bg-[#e9dfc9]">
                        <div
                          className="h-full transition-all duration-75"
                          style={{
                            width: `${Math.max(4, slimeProgress[idx])}%`,
                            backgroundColor: s.color,
                          }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {[50, 100, 300, 500].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    aria-pressed={slimeBet === amt}
                    disabled={slimeRacing}
                    onClick={() => setSlimeBet(amt)}
                    className={`min-h-[44px] rounded-sm border px-3 text-xs font-black tabular-nums ${
                      slimeBet === amt
                        ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                        : 'border-[#cfc3b5] bg-[#f5eee3] text-[#574b42] hover:bg-[#e9dfc9]'
                    }`}
                  >
                    {amt}G
                  </button>
                ))}
              </div>

              {slimeMsg && (
                <div
                  data-testid="slime-race-result"
                  role="status"
                  aria-live="polite"
                  className="rounded-sm border border-[#9c7432] bg-[#efe3ce] px-3 py-2 text-center text-xs font-bold text-[#704c24]"
                >
                  {slimeMsg}
                </div>
              )}

              <button
                type="button"
                data-testid="slime-race-start-btn"
                disabled={slimeRacing}
                onClick={handleStartSlimeRace}
                className="flex min-h-[48px] w-full items-center justify-center rounded-sm border border-[#365f4d] bg-[#365f4d] text-xs font-black text-[#faf7f0] hover:bg-[#2c4f40] disabled:opacity-50"
              >
                {slimeRacing
                  ? isKo
                    ? '경주 진행 중...'
                    : 'RACE IN PROGRESS...'
                  : isKo
                    ? `${slimeBet}G 베팅 · 슬라임 경주 시작`
                    : `BET ${slimeBet}G · START SLIME RACE`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
