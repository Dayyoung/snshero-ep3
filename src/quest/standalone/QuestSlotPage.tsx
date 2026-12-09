import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Coins,
  Crown,
  Flame,
  Globe,
  Info,
  Play,
  Repeat,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { QuestLang } from '../types';
import {
  adjustQuestGold,
  getStandaloneLang,
  persistStandaloneLang,
  readQuestGold,
  returnToQuestFromStandalone,
} from '../standaloneBridge';
import { arcadeAudio } from './arcadeAudio';

type SlotSymId =
  | 'wild'
  | 'scatter'
  | 'kadan'
  | 'celia'
  | 'ignis'
  | 'grimli'
  | 'ruby'
  | 'sword'
  | 'potion';

interface SlotSymDef {
  id: SlotSymId;
  img: string;
  nameKo: string;
  nameEn: string;
  accent: string;
  weight: number;
  pay3: number;
  pay4: number;
  pay5: number;
  isWild?: boolean;
  isScatter?: boolean;
}

const SYMBOLS: SlotSymDef[] = [
  { id: 'wild', img: '/quest-assets/minigames/slot/sym_wild.webp', nameKo: '드래곤 와일드', nameEn: 'DRAGON WILD', accent: '#fde047', weight: 5, pay3: 4.0, pay4: 12.0, pay5: 35.0, isWild: true },
  { id: 'scatter', img: '/quest-assets/minigames/slot/sym_scatter.webp', nameKo: '보물 스캐터', nameEn: 'SCATTER CHEST', accent: '#c084fc', weight: 6, pay3: 2.5, pay4: 8.0, pay5: 25.0, isScatter: true },
  { id: 'kadan', img: '/quest-assets/minigames/slot/sym_kadan.webp', nameKo: '카단', nameEn: 'KADAN', accent: '#38bdf8', weight: 9, pay3: 2.2, pay4: 6.5, pay5: 20.0 },
  { id: 'celia', img: '/quest-assets/minigames/slot/sym_celia.webp', nameKo: '실리아', nameEn: 'CELIA', accent: '#2dd4bf', weight: 10, pay3: 2.0, pay4: 5.5, pay5: 16.0 },
  { id: 'ignis', img: '/quest-assets/minigames/slot/sym_ignis.webp', nameKo: '이그니스', nameEn: 'IGNIS', accent: '#fb923c', weight: 11, pay3: 1.8, pay4: 4.5, pay5: 14.0 },
  { id: 'grimli', img: '/quest-assets/minigames/slot/sym_grimli.webp', nameKo: '그림리', nameEn: 'GRIMLI', accent: '#a78bfa', weight: 13, pay3: 1.4, pay4: 3.5, pay5: 10.0 },
  { id: 'ruby', img: '/quest-assets/minigames/slot/sym_ruby.webp', nameKo: '루비', nameEn: 'RUBY', accent: '#fb7185', weight: 15, pay3: 1.0, pay4: 2.5, pay5: 7.5 },
  { id: 'sword', img: '/quest-assets/minigames/slot/sym_sword.webp', nameKo: '성검', nameEn: 'BLADE', accent: '#60a5fa', weight: 16, pay3: 0.8, pay4: 2.0, pay5: 6.0 },
  { id: 'potion', img: '/quest-assets/minigames/slot/sym_potion.webp', nameKo: '비약', nameEn: 'ELIXIR', accent: '#34d399', weight: 18, pay3: 0.6, pay4: 1.5, pay5: 4.5 },
];

const SYM_MAP: Record<SlotSymId, SlotSymDef> = Object.fromEntries(
  SYMBOLS.map((s) => [s.id, s]),
) as Record<SlotSymId, SlotSymDef>;

const TOTAL_WEIGHT = SYMBOLS.reduce((acc, s) => acc + s.weight, 0);

function pickWeightedSym(feverBoost = false): SlotSymId {
  let r = Math.random() * TOTAL_WEIGHT;
  if (feverBoost && Math.random() < 0.14) {
    return Math.random() < 0.45 ? 'wild' : 'kadan';
  }
  for (const s of SYMBOLS) {
    r -= s.weight;
    if (r <= 0) return s.id;
  }
  return 'potion';
}

// 9 Commercial Casino Paylines across 5 reels × 3 rows (row indices 0, 1, 2)
const PAYLINES: Array<{ id: number; rows: [number, number, number, number, number]; color: string }> = [
  { id: 1, rows: [1, 1, 1, 1, 1], color: '#facc15' },
  { id: 2, rows: [0, 0, 0, 0, 0], color: '#38bdf8' },
  { id: 3, rows: [2, 2, 2, 2, 2], color: '#34d399' },
  { id: 4, rows: [0, 1, 2, 1, 0], color: '#f472b6' },
  { id: 5, rows: [2, 1, 0, 1, 2], color: '#c084fc' },
  { id: 6, rows: [0, 0, 1, 2, 2], color: '#fb923c' },
  { id: 7, rows: [2, 2, 1, 0, 0], color: '#22d3ee' },
  { id: 8, rows: [1, 0, 1, 2, 1], color: '#a3e635' },
  { id: 9, rows: [1, 2, 1, 0, 1], color: '#fb7185' },
];

interface WinningLine {
  lineId: number;
  color: string;
  rows: [number, number, number, number, number];
  count: number;
  sym: SlotSymId;
  payout: number;
}

interface CoinParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  size: number;
  life: number;
}

const BET_STEPS = [10, 25, 50, 100, 250];
const STRIP_LENGTH = 26;
const VISIBLE_ROWS = 3;

function buildStrip(top3: SlotSymId[], fever: boolean): SlotSymId[] {
  const arr: SlotSymId[] = [...top3];
  while (arr.length < STRIP_LENGTH) {
    arr.push(pickWeightedSym(fever));
  }
  return arr;
}

function evaluateGrid(
  grid: SlotSymId[][], // 5 cols × 3 rows
  bet: number,
  feverMult: number,
): {
  lines: WinningLine[];
  scatterCount: number;
  scatterCells: Array<[number, number]>;
  totalPayout: number;
  freeSpinsWon: number;
} {
  const lines: WinningLine[] = [];
  let totalPayout = 0;

  for (const pl of PAYLINES) {
    const seq = pl.rows.map((r, c) => grid[c][r]);
    let baseSym: SlotSymId | null = null;
    for (const s of seq) {
      if (s === 'scatter') break;
      if (s !== 'wild') {
        baseSym = s;
        break;
      }
    }
    const targetSym: SlotSymId = baseSym ?? 'wild';
    if (targetSym === 'scatter') continue;

    let matchCount = 0;
    for (const s of seq) {
      if (s === targetSym || s === 'wild') {
        matchCount += 1;
      } else {
        break;
      }
    }

    if (matchCount >= 3) {
      const def = SYM_MAP[targetSym];
      const mult = matchCount === 5 ? def.pay5 : matchCount === 4 ? def.pay4 : def.pay3;
      const lineWin = Math.round(bet * mult * feverMult);
      totalPayout += lineWin;
      lines.push({
        lineId: pl.id,
        color: pl.color,
        rows: pl.rows,
        count: matchCount,
        sym: targetSym,
        payout: lineWin,
      });
    }
  }

  // Scatter anywhere bonus
  const scatterCells: Array<[number, number]> = [];
  for (let c = 0; c < 5; c++) {
    for (let r = 0; r < 3; r++) {
      if (grid[c][r] === 'scatter') scatterCells.push([c, r]);
    }
  }
  let freeSpinsWon = 0;
  if (scatterCells.length >= 3) {
    const scDef = SYM_MAP.scatter;
    const scMult =
      scatterCells.length >= 5 ? scDef.pay5 : scatterCells.length === 4 ? scDef.pay4 : scDef.pay3;
    totalPayout += Math.round(bet * scMult * feverMult);
    freeSpinsWon = scatterCells.length >= 5 ? 10 : scatterCells.length === 4 ? 7 : 5;
  }

  return {
    lines,
    scatterCount: scatterCells.length,
    scatterCells,
    totalPayout,
    freeSpinsWon,
  };
}

export const QuestSlotPage: React.FC = () => {
  const [lang, setLang] = useState<QuestLang>(() => getStandaloneLang());
  const isKo = lang === 'ko';
  const [muted, setMuted] = useState(false);
  const [gold, setGold] = useState<number>(() => readQuestGold());
  const [bet, setBet] = useState<number>(25);
  const [autoSpin, setAutoSpin] = useState<boolean>(false);
  const [turbo, setTurbo] = useState<boolean>(false);
  const [showPaytable, setShowPaytable] = useState<boolean>(false);

  // Fever / Free-Spin & Jackpot progressive state
  const [freeSpins, setFreeSpins] = useState<number>(0);
  const [feverGauge, setFeverGauge] = useState<number>(25); // 0..100
  const [jackpotPool, setJackpotPool] = useState<number>(12850);

  // Reel strips & physics state (5 reels)
  const [reelStrips, setReelStrips] = useState<SlotSymId[][]>(() => [
    buildStrip(['kadan', 'wild', 'ruby'], false),
    buildStrip(['celia', 'kadan', 'sword'], false),
    buildStrip(['ignis', 'scatter', 'potion'], false),
    buildStrip(['grimli', 'celia', 'ruby'], false),
    buildStrip(['wild', 'ignis', 'sword'], false),
  ]);
  const [reelOffsets, setReelOffsets] = useState<number[]>([0, 0, 0, 0, 0]); // normalized cell units
  const [reelBlurs, setReelBlurs] = useState<number[]>([0, 0, 0, 0, 0]);
  const [teasingReel, setTeasingReel] = useState<number | null>(null);
  const [spinning, setSpinning] = useState<boolean>(false);
  const [cabinetShake, setCabinetShake] = useState<boolean>(false);

  // Results & Win Banner
  const [winLines, setWinLines] = useState<WinningLine[]>([]);
  const [scatterHighlights, setScatterHighlights] = useState<Array<[number, number]>>([]);
  const [lastWin, setLastWin] = useState<number>(0);
  const [displayWin, setDisplayWin] = useState<number>(0);
  const [banner, setBanner] = useState<{
    tier: 'small' | 'big' | 'mega' | 'fever';
    title: string;
    amount: number;
  } | null>(null);
  const [statusText, setStatusText] = useState<string>('');

  const rafRef = useRef<number | null>(null);
  const coinCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const coinsRef = useRef<CoinParticle[]>([]);
  const coinRafRef = useRef<number | null>(null);
  const autoSpinRef = useRef<boolean>(autoSpin);
  const goldRef = useRef<number>(gold);
  const freeSpinsRef = useRef<number>(freeSpins);
  const betRef = useRef<number>(bet);
  const turboRef = useRef<boolean>(turbo);
  const spinningRef = useRef<boolean>(spinning);

  autoSpinRef.current = autoSpin;
  goldRef.current = gold;
  freeSpinsRef.current = freeSpins;
  betRef.current = bet;
  turboRef.current = turbo;
  spinningRef.current = spinning;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = isKo
      ? '엘윈 로열 슬롯머신 — 5릴 피버 잭팟 | SNSHero'
      : 'Elwin Royal Slot Machine — 5-Reel Fever Jackpot | SNSHero';
    persistStandaloneLang(lang);
  }, [lang, isKo]);

  useEffect(() => {
    arcadeAudio.setMuted(muted);
  }, [muted]);

  // Progressive jackpot slow ticker
  useEffect(() => {
    const id = window.setInterval(() => {
      setJackpotPool((v) => v + Math.floor(Math.random() * 5) + 1);
    }, 1800);
    return () => window.clearInterval(id);
  }, []);

  // Coin cascade particle renderer
  const launchCoins = useCallback((count: number) => {
    const canvas = coinCanvasRef.current;
    if (!canvas) return;
    canvas.width = canvas.clientWidth || window.innerWidth;
    canvas.height = canvas.clientHeight || window.innerHeight;
    const cx = canvas.width * 0.5;
    const cy = canvas.height * 0.44;

    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.45;
      const spd = 280 + Math.random() * 520;
      coinsRef.current.push({
        x: cx + (Math.random() - 0.5) * 160,
        y: cy + (Math.random() - 0.5) * 40,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 120,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
        size: 11 + Math.random() * 9,
        life: 1.8 + Math.random() * 1.2,
      });
      if (i < 10) arcadeAudio.playCoinDrop(i * 0.045);
    }

    if (coinRafRef.current !== null) return;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        coinRafRef.current = null;
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const next: CoinParticle[] = [];
      for (const p of coinsRef.current) {
        p.life -= dt;
        if (p.life <= 0) continue;
        p.vy += 980 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
        if (p.y > canvas.height + 40) continue;
        next.push(p);

        ctx.save();
        ctx.translate(p.x, p.y);
        const scaleX = Math.max(0.2, Math.abs(Math.cos(p.rot)));
        ctx.scale(scaleX, 1);
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, p.size);
        g.addColorStop(0, '#fef9c3');
        g.addColorStop(0.55, '#f59e0b');
        g.addColorStop(1, '#92400e');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#fef08a';
        ctx.stroke();
        ctx.restore();
      }
      coinsRef.current = next;
      if (next.length > 0) {
        coinRafRef.current = requestAnimationFrame(tick);
      } else {
        coinRafRef.current = null;
      }
    };
    coinRafRef.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (coinRafRef.current) cancelAnimationFrame(coinRafRef.current);
    };
  }, []);

  // Rolling win count-up animation
  useEffect(() => {
    if (lastWin <= 0) {
      setDisplayWin(0);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const dur = Math.min(950, 320 + lastWin * 0.6);
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayWin(Math.round(lastWin * eased));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [lastWin]);

  const spinReels = useCallback(() => {
    if (spinningRef.current) return;
    arcadeAudio.unlock();

    const isFree = freeSpinsRef.current > 0;
    const curBet = betRef.current;
    if (!isFree && goldRef.current < curBet) {
      setAutoSpin(false);
      setStatusText(
        isKo ? '보유 골드가 부족합니다! 하단 무료 충전을 이용하거나 베팅을 낮추세요.' : 'Not enough Gold! Lower bet or claim Free Refill.',
      );
      return;
    }

    if (isFree) {
      setFreeSpins((f) => Math.max(0, f - 1));
    } else {
      const nextG = adjustQuestGold(-curBet);
      setGold(nextG);
    }

    arcadeAudio.playSlotLever();
    setSpinning(true);
    spinningRef.current = true;
    setWinLines([]);
    setScatterHighlights([]);
    setBanner(null);
    setLastWin(0);
    setTeasingReel(null);
    setStatusText(
      isFree
        ? isKo
          ? '🔥 피버 프리스핀 (배당 2×) 회전 중...'
          : '🔥 FEVER FREE SPIN (2× PAYOUT) SPINNING...'
        : isKo
          ? '5개 물리 릴 드럼 고속 회전 중...'
          : 'Spinning 5-reel physics drums...',
    );

    // Pre-generate final 5×3 outcome with engaging casino hit rate
    const finalGrid: SlotSymId[][] = Array.from({ length: 5 }, () => [
      pickWeightedSym(isFree),
      pickWeightedSym(isFree),
      pickWeightedSym(isFree),
    ]);

    // Slightly boost thrilling hero combos / near-miss scatters for commercial excitement
    const luckRoll = Math.random();
    if (luckRoll < 0.14) {
      // Guarantee an exciting middle-line hero 3-4 match
      const heroPool: SlotSymId[] = ['kadan', 'celia', 'ignis', 'grimli', 'ruby'];
      const chosen = heroPool[Math.floor(Math.random() * heroPool.length)];
      const len = Math.random() < 0.3 ? 4 : 3;
      for (let c = 0; c < len; c++) finalGrid[c][1] = chosen;
    } else if (luckRoll < 0.21) {
      // Guarantee 2 scatters on reels 0 & 1 for near-miss tease excitement (and 35% chance of 3rd scatter!)
      finalGrid[0][Math.floor(Math.random() * 3)] = 'scatter';
      finalGrid[1][Math.floor(Math.random() * 3)] = 'scatter';
      if (Math.random() < 0.35) {
        finalGrid[2][Math.floor(Math.random() * 3)] = 'scatter';
      }
    }

    // Build fresh vertical strips where index 0..2 are the PREVIOUS visible symbols
    // and indices (STRIP_LENGTH - 3 .. STRIP_LENGTH - 1) are the FINAL landing symbols!
    const targetShift = STRIP_LENGTH - VISIBLE_ROWS;
    const nextStrips: SlotSymId[][] = reelStrips.map((oldStrip, colIdx) => {
      const prevVisible = oldStrip.slice(oldStrip.length - VISIBLE_ROWS);
      const midFiller = Array.from({ length: STRIP_LENGTH - VISIBLE_ROWS * 2 }, () =>
        pickWeightedSym(isFree),
      );
      return [...prevVisible, ...midFiller, ...finalGrid[colIdx]];
    });

    // Check if near-miss teasing slowdown should activate on reel 2 or 4
    const earlyScatters =
      (finalGrid[0].includes('scatter') ? 1 : 0) + (finalGrid[1].includes('scatter') ? 1 : 0);
    const earlyHeroMatch =
      finalGrid[0][1] === finalGrid[1][1] && finalGrid[0][1] !== 'potion' && finalGrid[0][1] !== 'sword';
    const teaseCol = !turboRef.current && earlyScatters >= 2 ? 2 : !turboRef.current && earlyHeroMatch ? 2 : -1;

    setReelStrips(nextStrips);
    setReelOffsets([0, 0, 0, 0, 0]);

    const speedScale = turboRef.current ? 0.55 : 1.0;
    const stopTimes = [0, 1, 2, 3, 4].map((col) => {
      let base = (720 + col * 240) * speedScale;
      if (teaseCol >= 0 && col >= teaseCol) {
        base += 680;
      }
      return base;
    });

    const stopped = [false, false, false, false, false];
    let teaseStarted = false;
    let lastTickSound = 0;
    const startMs = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startMs;
      const newOffsets = [0, 0, 0, 0, 0];
      const newBlurs = [0, 0, 0, 0, 0];
      let allDone = true;

      if (teaseCol >= 0 && !teaseStarted && stopped[teaseCol - 1]) {
        teaseStarted = true;
        setTeasingReel(teaseCol);
        arcadeAudio.playTeaseTension();
      }

      if (elapsed - lastTickSound > 85 && !stopped[4]) {
        lastTickSound = elapsed;
        arcadeAudio.playReelTick();
      }

      for (let col = 0; col < 5; col++) {
        const stopAt = stopTimes[col];
        const bounceDur = 210;
        if (elapsed < stopAt) {
          allDone = false;
          const p = elapsed / stopAt;
          // Launch anticipation kick-back for first 8%, then high-speed spin, then smooth decel
          if (p < 0.08) {
            const k = p / 0.08;
            newOffsets[col] = -0.35 * Math.sin(k * Math.PI);
            newBlurs[col] = 0.5;
          } else {
            const sp = (p - 0.08) / 0.92;
            const eased = 1 - Math.pow(1 - sp, 2.35);
            newOffsets[col] = eased * targetShift;
            const vel = 1 - sp;
            newBlurs[col] = Math.min(5.5, vel * 6.5);
          }
        } else if (elapsed < stopAt + bounceDur) {
          allDone = false;
          if (!stopped[col]) {
            stopped[col] = true;
            const hasSpecial = finalGrid[col].includes('wild') || finalGrid[col].includes('scatter');
            arcadeAudio.playReelStop(col, hasSpecial);
            if (col === teaseCol) setTeasingReel(null);
          }
          const bp = (elapsed - stopAt) / bounceDur;
          // Damped elastic overshoot landing
          const overshoot = Math.sin(bp * Math.PI) * 0.34 * (1 - bp * 0.5);
          newOffsets[col] = targetShift + overshoot;
          newBlurs[col] = 0;
        } else {
          if (!stopped[col]) {
            stopped[col] = true;
            const hasSpecial = finalGrid[col].includes('wild') || finalGrid[col].includes('scatter');
            arcadeAudio.playReelStop(col, hasSpecial);
            if (col === teaseCol) setTeasingReel(null);
          }
          newOffsets[col] = targetShift;
          newBlurs[col] = 0;
        }
      }

      setReelOffsets(newOffsets);
      setReelBlurs(newBlurs);

      if (!allDone) {
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      // Spin settled — evaluate 9 paylines + scatters + fever!
      rafRef.current = null;
      setTeasingReel(null);
      setSpinning(false);
      spinningRef.current = false;

      const feverMult = isFree ? 2 : 1;
      const result = evaluateGrid(finalGrid, curBet, feverMult);

      setWinLines(result.lines);
      setScatterHighlights(result.scatterCells);

      if (result.freeSpinsWon > 0) {
        setFreeSpins((f) => f + result.freeSpinsWon);
      }

      // Advance Fever Gauge on every spin
      setFeverGauge((g) => {
        const next = g + (result.totalPayout > 0 ? 18 : 10);
        if (next >= 100) {
          setFreeSpins((f) => f + 3);
          return 0;
        }
        return next;
      });

      if (result.totalPayout > 0) {
        const updatedGold = adjustQuestGold(result.totalPayout);
        setGold(updatedGold);
        setLastWin(result.totalPayout);

        const ratio = result.totalPayout / Math.max(1, curBet);
        if (ratio >= 12) {
          arcadeAudio.playSlotWin('mega');
          launchCoins(65);
          setCabinetShake(true);
          window.setTimeout(() => setCabinetShake(false), 620);
          setBanner({
            tier: 'mega',
            title: isKo ? '👑 메가 잭팟 대폭발!' : '👑 MEGA JACKPOT!',
            amount: result.totalPayout,
          });
        } else if (ratio >= 4 || result.freeSpinsWon > 0) {
          arcadeAudio.playSlotWin('big');
          launchCoins(36);
          setCabinetShake(true);
          window.setTimeout(() => setCabinetShake(false), 380);
          setBanner({
            tier: result.freeSpinsWon > 0 ? 'fever' : 'big',
            title:
              result.freeSpinsWon > 0
                ? isKo
                  ? `🔥 피버 프리스핀 +${result.freeSpinsWon}회!`
                  : `🔥 +${result.freeSpinsWon} FREE SPINS!`
                : isKo
                  ? '✨ 빅 윈 당첨!'
                  : '✨ BIG WIN!',
            amount: result.totalPayout,
          });
        } else {
          arcadeAudio.playSlotWin('small');
          launchCoins(14);
        }

        setStatusText(
          isKo
            ? `${result.lines.length}개 페이라인 적중! +${result.totalPayout.toLocaleString()}G 획득!`
            : `${result.lines.length} Payline(s) Hit! Won +${result.totalPayout.toLocaleString()}G!`,
        );
      } else {
        setStatusText(
          isKo
            ? '아쉽습니다! 다시 돌려서 피버 게이지를 채워보세요.'
            : 'No hit this spin — keep filling the Fever Meter!',
        );
      }
    };

    rafRef.current = requestAnimationFrame(animate);
  }, [isKo, launchCoins, reelStrips]);

  // Auto-Spin loop
  useEffect(() => {
    if (!autoSpin || spinning) return;
    const t = window.setTimeout(() => {
      if (autoSpinRef.current && !spinningRef.current) {
        spinReels();
      }
    }, turbo ? 520 : 1050);
    return () => window.clearTimeout(t);
  }, [autoSpin, spinning, turbo, spinReels]);

  // Spacebar spin shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !showPaytable) {
        e.preventDefault();
        spinReels();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [spinReels, showPaytable]);

  // Winning cell lookup for glow pulse
  const winCellSet = useMemo(() => {
    const set = new Set<string>();
    for (const wl of winLines) {
      for (let c = 0; c < wl.count; c++) {
        set.add(`${c}-${wl.rows[c]}`);
      }
    }
    for (const [c, r] of scatterHighlights) {
      set.add(`${c}-${r}`);
    }
    return set;
  }, [winLines, scatterHighlights]);

  return (
    <div
      data-testid="standalone-slot-page"
      className="fixed inset-0 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#0a0614] font-mono text-[#fdfcfc]"
      style={{
        backgroundImage: 'url(/quest-assets/minigames/slot/slot_bg.webp)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <style>{`
        @keyframes slotShake {
          0%, 100% { transform: translate(0, 0); }
          20% { transform: translate(-5px, 3px); }
          40% { transform: translate(5px, -3px); }
          60% { transform: translate(-4px, -2px); }
          80% { transform: translate(4px, 2px); }
        }
        .slot-shake { animation: slotShake 0.36s ease-in-out; }
      `}</style>

      {/* Dark ambient backdrop vignette */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0b0616]/85 via-[#0d081a]/65 to-[#080410]/92" />

      {/* Coin Cascade Canvas Overlay */}
      <canvas
        ref={coinCanvasRef}
        className="pointer-events-none fixed inset-0 z-40 h-full w-full"
      />

      {/* Top Fullscreen Navigation Header */}
      <header className="relative z-20 flex shrink-0 items-center justify-between gap-2 border-b border-amber-400/30 bg-[#120b20]/90 px-2.5 py-2 backdrop-blur-sm sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Crown className="h-5 w-5 shrink-0 text-amber-300" />
          <div className="min-w-0">
            <h1 className="truncate text-xs font-black text-amber-200 sm:text-sm">
              {isKo ? '엘윈 로열 5릴 슬롯머신' : 'ELWIN ROYAL 5-REEL SLOTS'}
            </h1>
            <p className="truncate text-[10px] text-amber-100/70">
              {isKo ? '9 페이라인 · 물리 릴 드럼 · 피버 프리스핀' : '9 Paylines · Physics Drum · Fever Free Spins'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div
            data-testid="slot-gold-display"
            className="flex h-11 items-center gap-1.5 rounded-sm border border-amber-400/60 bg-amber-950/75 px-2.5 text-xs font-black text-amber-200 tabular-nums"
          >
            <Coins className="h-4 w-4 text-amber-300" />
            <span>{gold.toLocaleString()}G</span>
          </div>
          <button
            type="button"
            onClick={() => setShowPaytable((v) => !v)}
            className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#1e1530] text-amber-200 hover:bg-[#2d2048]"
            aria-label="Paytable"
          >
            <Info className="h-4 w-4" />
          </button>
          <button
            type="button"
            data-testid="standalone-lang-toggle"
            onClick={() => setLang((p) => (p === 'ko' ? 'en' : 'ko'))}
            className="flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-sm border border-white/15 bg-[#1e1530] px-2 text-[11px] font-black text-amber-200"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang.toUpperCase()}</span>
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#1e1530]"
            aria-label="Toggle Sound"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
          </button>
          <button
            type="button"
            data-testid="standalone-close-btn"
            onClick={() => returnToQuestFromStandalone('slot', lang)}
            className="flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-sm border border-rose-400/70 bg-rose-950/90 px-2.5 text-xs font-black text-rose-100 hover:bg-rose-800"
          >
            <X className="h-5 w-5" />
            <span className="hidden sm:inline">{isKo ? '닫기' : 'Close'}</span>
          </button>
        </div>
      </header>

      {/* Main Cabinet Stage */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-between gap-2 overflow-y-auto px-2 py-2 sm:px-6 sm:py-3">
        {/* Top Jackpot Marquee + Fever Meter */}
        <div className="grid w-full max-w-4xl shrink-0 grid-cols-3 gap-1.5 sm:gap-3">
          <div className="flex flex-col items-center justify-center rounded-sm border border-amber-300/60 bg-gradient-to-b from-[#3d1c0c]/90 to-[#1f0d06]/95 px-2 py-1.5 shadow-[0_0_24px_rgba(245,158,11,0.28)]">
            <span className="text-[9px] font-black tracking-widest text-amber-300">GRAND JACKPOT</span>
            <span className="text-sm font-black tabular-nums text-yellow-200 sm:text-lg">
              {jackpotPool.toLocaleString()}G
            </span>
          </div>
          <div className="flex flex-col items-center justify-center rounded-sm border border-purple-400/60 bg-gradient-to-b from-[#2b1045]/90 to-[#150824]/95 px-2 py-1.5">
            <span className="flex items-center gap-1 text-[9px] font-black tracking-wider text-purple-200">
              <Flame className="h-3 w-3 text-orange-400" />
              {freeSpins > 0
                ? isKo
                  ? `피버 프리스핀 ×2`
                  : `FEVER FREE ×2`
                : isKo
                  ? `피버 게이지 ${feverGauge}%`
                  : `FEVER ${feverGauge}%`}
            </span>
            {freeSpins > 0 ? (
              <span className="text-sm font-black text-amber-300 sm:text-base">
                {freeSpins} {isKo ? '회 남음' : 'LEFT'}
              </span>
            ) : (
              <div className="mt-1 h-2.5 w-full max-w-[140px] overflow-hidden rounded-sm border border-purple-300/40 bg-black/60">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-fuchsia-500 transition-all duration-300"
                  style={{ width: `${feverGauge}%` }}
                />
              </div>
            )}
          </div>
          <div className="flex flex-col items-center justify-center rounded-sm border border-emerald-400/50 bg-gradient-to-b from-[#0b2f27]/90 to-[#061814]/95 px-2 py-1.5">
            <span className="text-[9px] font-black tracking-widest text-emerald-300">
              {isKo ? '당첨 획득' : 'LAST WIN'}
            </span>
            <span data-testid="slot-last-win" className="text-sm font-black tabular-nums text-emerald-200 sm:text-lg">
              +{displayWin.toLocaleString()}G
            </span>
          </div>
        </div>

        {/* ORNATE 5-REEL PHYSICAL CABINET */}
        <div
          className={`relative flex w-full max-w-4xl flex-1 flex-col justify-center ${
            cabinetShake ? 'slot-shake' : ''
          }`}
        >
          <div
            className={`relative mx-auto w-full rounded-[6px] border-[4px] p-2 shadow-[0_24px_65px_rgba(0,0,0,0.85)] sm:p-3.5 ${
              freeSpins > 0
                ? 'border-fuchsia-400 bg-gradient-to-b from-[#3b0b4a] via-[#1c0829] to-[#12051c] shadow-[0_0_50px_rgba(217,70,239,0.4)]'
                : 'border-amber-400/85 bg-gradient-to-b from-[#3d2511] via-[#1c1125] to-[#120b1a]'
            }`}
          >
            {/* Top LED Chaser Dots */}
            <div className="mb-1.5 flex items-center justify-between px-2">
              {Array.from({ length: 11 }, (_, idx) => (
                <span
                  key={idx}
                  className={`h-2 w-2 rounded-full ${
                    spinning
                      ? idx % 2 === 0
                        ? 'bg-amber-300 shadow-[0_0_8px_#fde047]'
                        : 'bg-fuchsia-400 shadow-[0_0_8px_#e879f9]'
                      : 'bg-amber-500/75'
                  }`}
                />
              ))}
            </div>

            {/* 5-Reel Cylindrical Drum Viewport */}
            <div
              data-testid="slot-reels-viewport"
              className="relative grid grid-cols-5 gap-1.5 overflow-hidden rounded-[4px] border-2 border-amber-500/50 bg-[#080510] p-1.5 sm:gap-2.5 sm:p-2.5"
            >
              {[0, 1, 2, 3, 4].map((col) => {
                const isTease = teasingReel === col;
                const strip = reelStrips[col];
                const offsetCells = reelOffsets[col];
                const blurPx = reelBlurs[col];
                return (
                  <div
                    key={col}
                    data-testid={`slot-reel-${col}`}
                    className={`relative h-[228px] overflow-hidden rounded-[4px] border bg-[#120d1f] sm:h-[324px] ${
                      isTease
                        ? 'border-2 border-yellow-300 shadow-[0_0_28px_rgba(250,204,21,0.85)]'
                        : 'border-amber-500/30'
                    }`}
                  >
                    {/* Teasing spotlight beam */}
                    {isTease && (
                      <div className="pointer-events-none absolute inset-0 z-20 animate-pulse bg-gradient-to-b from-amber-300/30 via-transparent to-amber-300/30" />
                    )}

                    {/* Moving vertical drum strip (each cell = 100 / STRIP_LENGTH % of strip height) */}
                    <div
                      className="absolute inset-x-0 top-0 flex flex-col will-change-transform"
                      style={{
                        transform: `translate3d(0, -${(offsetCells / STRIP_LENGTH) * 100}%, 0)`,
                        height: `${(STRIP_LENGTH / VISIBLE_ROWS) * 100}%`,
                        filter: blurPx > 0.35 ? `blur(${blurPx.toFixed(1)}px)` : undefined,
                      }}
                    >
                      {strip.map((symId, rowIdx) => {
                        const def = SYM_MAP[symId];
                        // Check if this cell is one of the 3 landed visible cells when stopped
                        const landedRow = rowIdx - (STRIP_LENGTH - VISIBLE_ROWS);
                        const isWinning =
                          !spinning && landedRow >= 0 && landedRow < 3 && winCellSet.has(`${col}-${landedRow}`);
                        return (
                          <div
                            key={`${col}-${rowIdx}`}
                            className="flex items-center justify-center p-1 sm:p-1.5"
                            style={{ height: `${100 / STRIP_LENGTH}%` }}
                          >
                            <div
                              className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-[6px] border transition-transform ${
                                isWinning
                                  ? 'scale-105 border-2 border-yellow-300 bg-amber-500/20 shadow-[0_0_20px_rgba(250,204,21,0.85)]'
                                  : 'border-white/10 bg-[#1a132c]/80'
                              }`}
                            >
                              <img
                                src={def.img}
                                alt={isKo ? def.nameKo : def.nameEn}
                                className="h-[88%] w-[88%] object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
                                draggable={false}
                              />
                              {def.isWild && (
                                <span className="absolute bottom-0.5 rounded-[2px] bg-amber-500/95 px-1 text-[8px] font-black text-black">
                                  WILD
                                </span>
                              )}
                              {def.isScatter && (
                                <span className="absolute bottom-0.5 rounded-[2px] bg-purple-600/95 px-1 text-[8px] font-black text-white">
                                  BONUS
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Top & bottom curved cylindrical drum shading */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 z-10 h-9 bg-gradient-to-b from-black/75 to-transparent"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-9 bg-gradient-to-t from-black/75 to-transparent"
                    />
                  </div>
                );
              })}

              {/* SVG Animated Payline Laser Overlay */}
              {!spinning && winLines.length > 0 && (
                <svg
                  viewBox="0 0 500 300"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 z-30 h-full w-full"
                >
                  {winLines.map((wl) => {
                    const pts = wl.rows
                      .slice(0, wl.count)
                      .map((r, c) => `${c * 100 + 50},${r * 100 + 50}`)
                      .join(' ');
                    return (
                      <g key={wl.lineId}>
                        <polyline
                          points={pts}
                          fill="none"
                          stroke={wl.color}
                          strokeWidth="10"
                          strokeOpacity="0.32"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <polyline
                          points={pts}
                          fill="none"
                          stroke={wl.color}
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    );
                  })}
                </svg>
              )}

              {/* Big Win / Mega Jackpot / Fever Overlay Banner */}
              {banner && !spinning && (
                <div
                  data-testid="slot-win-banner"
                  className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-3"
                >
                  <div className="border-2 border-yellow-300 bg-gradient-to-b from-[#3d1707]/95 to-[#1b0904]/95 px-6 py-4 text-center shadow-[0_0_50px_rgba(250,204,21,0.7)]">
                    <div className="text-base font-black text-yellow-200 sm:text-2xl">{banner.title}</div>
                    <div className="mt-1 text-2xl font-black tabular-nums text-amber-300 sm:text-4xl">
                      +{banner.amount.toLocaleString()}G
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Status Ribbon */}
            <div
              data-testid="slot-status-text"
              className="mt-1.5 flex items-center justify-between gap-2 rounded-sm border border-white/10 bg-[#0b0716]/90 px-3 py-1.5 text-[11px] font-bold text-amber-100"
            >
              <span className="truncate">
                {statusText ||
                  (isKo
                    ? '스핀 버튼을 눌러 5릴 드럼을 돌려보세요! (스페이스바 지원)'
                    : 'Press SPIN to roll the 5-reel physics drums! (Spacebar ready)')}
              </span>
              {gold < BET_STEPS[0] && freeSpins === 0 && (
                <button
                  type="button"
                  data-testid="slot-free-refill-btn"
                  onClick={() => {
                    const g = adjustQuestGold(100);
                    setGold(g);
                    setStatusText(isKo ? '🎁 무료 체험 100G 충전 완료!' : '🎁 Free 100G Arcade Refill claimed!');
                  }}
                  className="shrink-0 rounded-sm border border-emerald-400 bg-emerald-800 px-2.5 py-1 text-[10px] font-black text-white"
                >
                  {isKo ? '+100G 무료충전' : '+100G Refill'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Arcade Control Deck (44px+ Mobile & Desktop Touch Controls) */}
        <div className="w-full max-w-4xl shrink-0 rounded-sm border border-amber-400/35 bg-[#120b20]/95 p-2 sm:p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Bet Selector */}
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 text-[10px] font-black text-amber-300">
                {isKo ? '베팅' : 'BET'}
              </span>
              {BET_STEPS.map((b) => (
                <button
                  key={b}
                  type="button"
                  disabled={spinning}
                  onClick={() => setBet(b)}
                  className={`min-h-[44px] min-w-[44px] rounded-sm border px-2 text-xs font-black transition ${
                    bet === b
                      ? 'border-amber-300 bg-amber-600 text-black'
                      : 'border-white/15 bg-[#1d1430] text-amber-100 hover:bg-[#2b1e47]'
                  }`}
                >
                  {b}G
                </button>
              ))}
            </div>

            {/* Action Buttons: Turbo / Auto / Primary SPIN */}
            <div className="flex flex-1 items-center justify-end gap-1.5 sm:flex-none">
              <button
                type="button"
                data-testid="slot-turbo-btn"
                onClick={() => setTurbo((t) => !t)}
                className={`flex min-h-[48px] items-center justify-center gap-1 rounded-sm border px-3 text-xs font-black ${
                  turbo
                    ? 'border-cyan-300 bg-cyan-800 text-white'
                    : 'border-white/15 bg-[#1d1430] text-slate-300'
                }`}
              >
                <Zap className="h-4 w-4" />
                <span className="hidden sm:inline">TURBO</span>
              </button>
              <button
                type="button"
                data-testid="slot-auto-btn"
                onClick={() => setAutoSpin((a) => !a)}
                className={`flex min-h-[48px] items-center justify-center gap-1 rounded-sm border px-3 text-xs font-black ${
                  autoSpin
                    ? 'border-emerald-300 bg-emerald-800 text-white'
                    : 'border-white/15 bg-[#1d1430] text-slate-300'
                }`}
              >
                <Repeat className="h-4 w-4" />
                <span>{autoSpin ? 'STOP' : 'AUTO'}</span>
              </button>
              <button
                type="button"
                data-testid="slot-spin-btn"
                disabled={spinning}
                onClick={spinReels}
                className={`flex min-h-[50px] min-w-[126px] items-center justify-center gap-2 rounded-sm border-2 px-5 text-sm font-black shadow-lg transition active:scale-95 disabled:opacity-55 ${
                  freeSpins > 0
                    ? 'border-fuchsia-300 bg-gradient-to-b from-fuchsia-500 to-purple-800 text-white'
                    : 'border-yellow-200 bg-gradient-to-b from-amber-400 to-amber-700 text-black hover:from-amber-300'
                }`}
              >
                {freeSpins > 0 ? <Sparkles className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
                <span>
                  {spinning
                    ? isKo
                      ? '회전중'
                      : 'SPIN...'
                    : freeSpins > 0
                      ? isKo
                        ? '무료 스핀!'
                        : 'FREE SPIN!'
                      : isKo
                        ? '스핀'
                        : 'SPIN'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Paytable Modal */}
      {showPaytable && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPaytable(false);
          }}
        >
          <div className="max-h-[85dvh] w-full max-w-2xl overflow-y-auto border-2 border-amber-400/70 bg-[#140d22] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
              <h2 className="text-sm font-black text-amber-200">
                {isKo ? '9 페이라인 심볼 배당표' : '9-Payline Symbol Payout Table'}
              </h2>
              <button
                type="button"
                onClick={() => setShowPaytable(false)}
                aria-label={isKo ? '닫기' : 'Close'}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border-2 border-red-300/90 bg-red-600 text-white shadow-lg transition hover:bg-red-500 active:scale-95"
              >
                <X className="h-5 w-5 stroke-[2.75]" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {SYMBOLS.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-2.5 rounded-sm border border-white/10 bg-[#1c1330] p-2"
                >
                  <img src={s.img} alt={s.nameEn} className="h-12 w-12 shrink-0 object-contain" />
                  <div className="min-w-0 text-[11px]">
                    <div className="truncate font-black" style={{ color: s.accent }}>
                      {isKo ? s.nameKo : s.nameEn}
                    </div>
                    <div className="text-slate-300">
                      3×: {s.pay3}x · 4×: {s.pay4}x · 5×: {s.pay5}x
                    </div>
                    {s.isWild && (
                      <div className="text-[10px] text-amber-300">
                        {isKo ? '모든 일반 심볼 대체' : 'Substitutes any regular symbol'}
                      </div>
                    )}
                    {s.isScatter && (
                      <div className="text-[10px] text-purple-300">
                        {isKo ? '3개 이상 피버 프리스핀!' : '3+ triggers Fever Free Spins!'}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
