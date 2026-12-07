import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Coins,
  Flag,
  Flame,
  Globe,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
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

type CircuitId = 'meadow' | 'glacier' | 'volcano';

interface CircuitDef {
  id: CircuitId;
  nameKo: string;
  nameEn: string;
  bgImg: string;
  turfA: string;
  turfB: string;
  railColor: string;
  hazardColor: string;
  hazardLabelKo: string;
  hazardLabelEn: string;
  gimmickSpeedBias: number;
}

const CIRCUITS: CircuitDef[] = [
  {
    id: 'meadow',
    nameKo: '엘윈 초원 그랑프리',
    nameEn: 'Elwin Meadow Grand Prix',
    bgImg: '/quest-assets/minigames/slime/track_meadow.webp',
    turfA: '#1d4d2c',
    turfB: '#173f24',
    railColor: '#f5e6c8',
    hazardColor: '#713f12',
    hazardLabelKo: '진흙 웅덩이',
    hazardLabelEn: 'Mud Pit',
    gimmickSpeedBias: 1.0,
  },
  {
    id: 'glacier',
    nameKo: '오로라 빙원 서킷',
    nameEn: 'Aurora Glacier Circuit',
    bgImg: '/quest-assets/minigames/slime/track_glacier.webp',
    turfA: '#153b59',
    turfB: '#102e47',
    railColor: '#bae6fd',
    hazardColor: '#0284c7',
    hazardLabelKo: '빙결 균열',
    hazardLabelEn: 'Frost Crack',
    gimmickSpeedBias: 1.08,
  },
  {
    id: 'volcano',
    nameKo: '흑요석 화산 콜로세움',
    nameEn: 'Obsidian Volcano Colosseum',
    bgImg: '/quest-assets/minigames/slime/track_volcano.webp',
    turfA: '#3d1d17',
    turfB: '#2e1510',
    railColor: '#fdba74',
    hazardColor: '#dc2626',
    hazardLabelKo: '용암 지대',
    hazardLabelEn: 'Magma Pool',
    gimmickSpeedBias: 1.14,
  },
];

interface SlimeRacerDef {
  id: number;
  code: string;
  nameKo: string;
  nameEn: string;
  img: string;
  color: string;
  skillKo: string;
  skillEn: string;
  spd: number; // 1..10
  sta: number; // 1..10
  comeback: number; // 1..10
  baseOdds: number;
}

const RACERS: SlimeRacerDef[] = [
  { id: 0, code: 'gale', nameKo: '1번 질풍 슬라임', nameEn: '#1 Gale Slime', img: '/quest-assets/minigames/slime/slime_gale.webp', color: '#22d3ee', skillKo: '돌풍 슬립스트림', skillEn: 'Gale Slipstream', spd: 9, sta: 7, comeback: 6, baseOdds: 2.3 },
  { id: 1, code: 'frost', nameKo: '2번 빙결 슬라임', nameEn: '#2 Frost Slime', img: '/quest-assets/minigames/slime/slime_frost.webp', color: '#60a5fa', skillKo: '빙판 가속 활주', skillEn: 'Glacier Glide', spd: 8, sta: 9, comeback: 7, baseOdds: 3.1 },
  { id: 2, code: 'blaze', nameKo: '3번 화염 슬라임', nameEn: '#3 Blaze Slime', img: '/quest-assets/minigames/slime/slime_blaze.webp', color: '#fb923c', skillKo: '폭염 부스터', skillEn: 'Flame Overdrive', spd: 8, sta: 6, comeback: 9, baseOdds: 3.9 },
  { id: 3, code: 'iron', nameKo: '4번 강철 슬라임', nameEn: '#4 Iron Slime', img: '/quest-assets/minigames/slime/slime_iron.webp', color: '#a3e635', skillKo: '철벽 저거너트', skillEn: 'Iron Juggernaut', spd: 7, sta: 10, comeback: 8, baseOdds: 4.8 },
  { id: 4, code: 'abyss', nameKo: '5번 심연 슬라임', nameEn: '#5 Abyss Slime', img: '/quest-assets/minigames/slime/slime_abyss.webp', color: '#c084fc', skillKo: '막판 차원도약', skillEn: 'Abyssal Warp', spd: 7, sta: 6, comeback: 10, baseOdds: 6.5 },
];

interface TrackGimmick {
  lane: number;
  xMeters: number; // 160..1080
  kind: 'boost' | 'hazard';
  triggered: boolean;
}

interface LiveSlime {
  id: number;
  x: number; // meters 0..1200
  v: number; // m/s
  hopPhase: number;
  boostTimer: number;
  slowTimer: number;
  skillUsed: boolean;
  skillFlash: number;
  finishedAt: number | null;
}

const TRACK_METERS = 1200;
const BET_STEPS = [25, 50, 100, 250];

function rollConditions(): Array<{ labelKo: string; labelEn: string; mult: number; oddsAdj: number }> {
  const pool = [
    { labelKo: '🔥 최상', labelEn: '🔥 Peak', mult: 1.045, oddsAdj: -0.3 },
    { labelKo: '⚡ 양호', labelEn: '⚡ Good', mult: 1.015, oddsAdj: 0 },
    { labelKo: '☁ 보통', labelEn: '☁ Steady', mult: 0.99, oddsAdj: 0.2 },
    { labelKo: '🌪 변수', labelEn: '🌪 Wild', mult: 1.0, oddsAdj: 0.5 },
  ];
  return RACERS.map(() => pool[Math.floor(Math.random() * pool.length)]);
}

export const QuestSlimeRacePage: React.FC = () => {
  const [lang, setLang] = useState<QuestLang>(() => getStandaloneLang());
  const isKo = lang === 'ko';
  const [muted, setMuted] = useState(false);
  const [gold, setGold] = useState<number>(() => readQuestGold());

  const [circuitId, setCircuitId] = useState<CircuitId>('meadow');
  const [selectedSlime, setSelectedSlime] = useState<number>(0);
  const [bet, setBet] = useState<number>(50);
  const [cameraMode, setCameraMode] = useState<'leader' | 'pick'>('leader');
  const [conditions, setConditions] = useState(() => rollConditions());

  const [racePhase, setRacePhase] = useState<'betting' | 'racing' | 'finished'>('betting');
  const [commentary, setCommentary] = useState<string>('');
  const [liveOrder, setLiveOrder] = useState<number[]>([0, 1, 2, 3, 4]);
  const [photoFinish, setPhotoFinish] = useState<boolean>(false);
  const [resultInfo, setResultInfo] = useState<{
    winnerId: number;
    won: boolean;
    payout: number;
    odds: number;
    order: number[];
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const imgsRef = useRef<Record<string, HTMLImageElement>>({});
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;

  const circuit = useMemo(
    () => CIRCUITS.find((c) => c.id === circuitId) || CIRCUITS[0],
    [circuitId],
  );

  const liveOdds = useMemo(
    () =>
      RACERS.map((r, i) =>
        Math.max(1.7, Number((r.baseOdds + (conditions[i]?.oddsAdj || 0)).toFixed(1))),
      ),
    [conditions],
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = isKo
      ? '엘윈 슬라임 그랑프리 — 3대 서킷 레이싱 | SNSHero'
      : 'Elwin Slime Grand Prix — 3-Circuit Racing | SNSHero';
    persistStandaloneLang(lang);
  }, [lang, isKo]);

  useEffect(() => {
    arcadeAudio.setMuted(muted);
  }, [muted]);

  // Preload custom track & slime WebP assets
  useEffect(() => {
    const map: Record<string, string> = {
      bg_meadow: '/quest-assets/minigames/slime/track_meadow.webp',
      bg_glacier: '/quest-assets/minigames/slime/track_glacier.webp',
      bg_volcano: '/quest-assets/minigames/slime/track_volcano.webp',
      slime_0: '/quest-assets/minigames/slime/slime_gale.webp',
      slime_1: '/quest-assets/minigames/slime/slime_frost.webp',
      slime_2: '/quest-assets/minigames/slime/slime_blaze.webp',
      slime_3: '/quest-assets/minigames/slime/slime_iron.webp',
      slime_4: '/quest-assets/minigames/slime/slime_abyss.webp',
    };
    Object.entries(map).forEach(([k, src]) => {
      const img = new Image();
      img.src = src;
      imgsRef.current[k] = img;
    });
  }, []);

  // Active simulation ref
  const raceRef = useRef<{
    slimes: LiveSlime[];
    gimmicks: TrackGimmick[];
    cameraX: number;
    elapsed: number;
    circuit: CircuitDef;
    pickId: number;
    betAmt: number;
    pickOdds: number;
    particles: Array<{ x: number; y: number; vx: number; vy: number; color: string; life: number; r: number }>;
    finished: boolean;
  } | null>(null);

  const drawScene = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      W: number,
      H: number,
      slimes: LiveSlime[],
      gimmicks: TrackGimmick[],
      camMeters: number,
      circ: CircuitDef,
      pickId: number,
      particles: Array<{ x: number; y: number; color: string; life: number; r: number }>,
      inSlowMo: boolean,
    ) => {
      const metersPerPx = W < 500 ? 0.95 : 0.62;
      const toScreenX = (m: number) => W * 0.28 + (m - camMeters) / metersPerPx;

      const skyH = Math.round(H * 0.34);
      const trackY = skyH;
      const trackH = H - skyH;
      const laneH = trackH / 5;

      // 1. Parallax Stadium Backdrop Image
      const bgImg = imgsRef.current[`bg_${circ.id}`];
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        const parallax = ((camMeters * 0.35) % W + W) % W;
        ctx.drawImage(bgImg, -parallax, 0, W, skyH + 10);
        ctx.drawImage(bgImg, W - parallax, 0, W, skyH + 10);
      } else {
        ctx.fillStyle = '#0f291e';
        ctx.fillRect(0, 0, W, skyH);
      }

      // Stadium wooden/stone fence rail separating grandstand and track
      ctx.fillStyle = circ.railColor;
      ctx.fillRect(0, trackY - 6, W, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(0, trackY, W, 5);

      // 2. 5 Racing Lanes
      for (let l = 0; l < 5; l++) {
        const ly = trackY + l * laneH;
        ctx.fillStyle = l % 2 === 0 ? circ.turfA : circ.turfB;
        ctx.fillRect(0, ly, W, laneH);
        if (l === pickId) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
          ctx.fillRect(0, ly, W, laneH);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(W, ly);
        ctx.stroke();

        // Lane number watermark on left
        ctx.fillStyle = l === pickId ? '#fde047' : 'rgba(255,255,255,0.4)';
        ctx.font = '900 12px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`L${l + 1}`, 8, ly + 17);
      }

      // 3. Distance Markers (Every 200m) + Start Gate + Checkered Finish Line
      for (let m = 0; m <= TRACK_METERS; m += 200) {
        const sx = toScreenX(m);
        if (sx < -60 || sx > W + 60) continue;
        ctx.strokeStyle = m === TRACK_METERS ? '#facc15' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = m === 0 || m === TRACK_METERS ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(sx, trackY);
        ctx.lineTo(sx, H);
        ctx.stroke();

        if (m === TRACK_METERS) {
          // Checkered finish strip
          const sq = 12;
          for (let y = trackY; y < H; y += sq) {
            const odd = Math.floor((y - trackY) / sq) % 2 === 0;
            ctx.fillStyle = odd ? '#ffffff' : '#111827';
            ctx.fillRect(sx - sq, y, sq, sq);
            ctx.fillStyle = odd ? '#111827' : '#ffffff';
            ctx.fillRect(sx, y, sq, sq);
          }
          ctx.fillStyle = '#fde047';
          ctx.font = '900 13px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('FINISH', sx, trackY - 12);
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
          ctx.font = '700 11px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${m}m`, sx, trackY - 12);
        }
      }

      // 4. Track Gimmicks (Boost Pads & Mud/Hazard Pools)
      for (const gm of gimmicks) {
        const gx = toScreenX(gm.xMeters);
        if (gx < -60 || gx > W + 60) continue;
        const gy = trackY + gm.lane * laneH + laneH * 0.5;
        ctx.save();
        if (gm.kind === 'boost') {
          ctx.fillStyle = 'rgba(34, 211, 238, 0.34)';
          ctx.strokeStyle = '#67e8f9';
          ctx.lineWidth = 2;
          ctx.fillRect(gx - 26, gy - 12, 52, 24);
          ctx.strokeRect(gx - 26, gy - 12, 52, 24);
          ctx.fillStyle = '#e0f2fe';
          ctx.font = '900 14px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('>>>', gx, gy + 1);
        } else {
          ctx.fillStyle = circ.hazardColor;
          ctx.beginPath();
          ctx.ellipse(gx, gy + 4, 28, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. Particles (Dust / Boost Sparks)
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.8));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(toScreenX(p.x), p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 6. Custom Glossy Slime Sprites with Squash-and-Stretch Hop Physics
      for (const sl of slimes) {
        const def = RACERS[sl.id];
        const sx = toScreenX(sl.x);
        const laneMidY = trackY + sl.id * laneH + laneH * 0.56;
        const hopSin = Math.abs(Math.sin(sl.hopPhase));
        const hopY = hopSin * Math.min(18, laneH * 0.28);
        const stretchX = 1 + (0.5 - hopSin) * 0.22;
        const stretchY = 1 - (0.5 - hopSin) * 0.18;
        const spriteSize = Math.min(68, Math.max(44, laneH * 0.88));

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(sx, laneMidY + spriteSize * 0.22, spriteSize * 0.36 * (1 - hopSin * 0.2), 7, 0, 0, Math.PI * 2);
        ctx.fill();

        // Skill / Boost Glow Ring
        if (sl.skillFlash > 0 || sl.boostTimer > 0) {
          ctx.save();
          ctx.strokeStyle = sl.skillFlash > 0 ? '#fde047' : '#22d3ee';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(sx, laneMidY - hopY, spriteSize * 0.56, spriteSize * 0.44, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const img = imgsRef.current[`slime_${sl.id}`];
        ctx.save();
        ctx.translate(sx, laneMidY - hopY);
        ctx.scale(stretchX, stretchY);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, -spriteSize * 0.5, -spriteSize * 0.55, spriteSize, spriteSize);
        } else {
          ctx.fillStyle = def.color;
          ctx.beginPath();
          ctx.arc(0, 0, 20, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Player's Pick Marker Arrow
        if (sl.id === pickId) {
          ctx.fillStyle = '#fde047';
          ctx.font = '900 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('▼ MY PICK', sx, laneMidY - spriteSize * 0.62 - hopY);
        }
      }

      // 7. Photo-Finish Cinematic Letterbox & Banner
      if (inSlowMo) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, 0, W, 24);
        ctx.fillRect(0, H - 24, W, 24);
        ctx.fillStyle = '#fde047';
        ctx.font = '900 12px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('📸 PHOTO FINISH SLOW-MOTION', W * 0.5, 16);
      }
    },
    [],
  );

  // Idle preview render when in betting phase
  useEffect(() => {
    if (racePhase !== 'betting') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let raf = 0;
    const renderPreview = (now: number) => {
      const cw = canvas.clientWidth || 720;
      const ch = canvas.clientHeight || 360;
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const previewSlimes: LiveSlime[] = RACERS.map((r, i) => ({
          id: r.id,
          x: 24,
          v: 0,
          hopPhase: now * 0.0045 + i * 1.1,
          boostTimer: 0,
          slowTimer: 0,
          skillUsed: false,
          skillFlash: 0,
          finishedAt: null,
        }));
        drawScene(ctx, cw, ch, previewSlimes, [], 20, circuit, selectedSlime, [], false);
      }
      raf = requestAnimationFrame(renderPreview);
    };
    raf = requestAnimationFrame(renderPreview);
    return () => cancelAnimationFrame(raf);
  }, [racePhase, circuit, selectedSlime, drawScene]);

  const startRace = () => {
    if (racePhase === 'racing') return;
    arcadeAudio.unlock();
    if (gold < bet) {
      setCommentary(
        isKo ? '보유 골드가 부족합니다! 무료 충전을 받거나 베팅액을 낮추세요.' : 'Not enough Gold! Claim Free Refill or lower bet.',
      );
      return;
    }
    const afterBet = adjustQuestGold(-bet);
    setGold(afterBet);
    arcadeAudio.playRaceStartHorn();

    // Generate balanced, exciting track gimmicks across all 5 lanes
    const gimmicks: TrackGimmick[] = [];
    for (let lane = 0; lane < 5; lane++) {
      gimmicks.push({
        lane,
        xMeters: 220 + Math.random() * 240,
        kind: Math.random() < 0.55 ? 'boost' : 'hazard',
        triggered: false,
      });
      gimmicks.push({
        lane,
        xMeters: 540 + Math.random() * 250,
        kind: Math.random() < 0.5 ? 'boost' : 'hazard',
        triggered: false,
      });
      gimmicks.push({
        lane,
        xMeters: 860 + Math.random() * 200,
        kind: Math.random() < 0.65 ? 'boost' : 'hazard',
        triggered: false,
      });
    }

    const slimes: LiveSlime[] = RACERS.map((r) => ({
      id: r.id,
      x: 15,
      v: 52 + r.spd * 2.5,
      hopPhase: Math.random() * Math.PI,
      boostTimer: 0,
      slowTimer: 0,
      skillUsed: false,
      skillFlash: 0,
      finishedAt: null,
    }));

    raceRef.current = {
      slimes,
      gimmicks,
      cameraX: 15,
      elapsed: 0,
      circuit,
      pickId: selectedSlime,
      betAmt: bet,
      pickOdds: liveOdds[selectedSlime],
      particles: [],
      finished: false,
    };

    setResultInfo(null);
    setPhotoFinish(false);
    setRacePhase('racing');
    setCommentary(
      isKo
        ? `🏁 ${circuit.nameKo} 출발! 5마리 슬라임 일제히 도약!`
        : `🏁 ${circuit.nameEn} START! All 5 slimes launch off the gate!`,
    );
  };

  // Live Race Simulation Loop
  useEffect(() => {
    if (racePhase !== 'racing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let prevMs = performance.now();
    let orderSyncAcc = 0;

    const tick = (now: number) => {
      const r = raceRef.current;
      if (!r || r.finished) return;
      const rawDt = Math.min(0.05, (now - prevMs) / 1000);
      prevMs = now;

      const cw = canvas.clientWidth || 720;
      const ch = canvas.clientHeight || 360;
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      // Check Photo-Finish Slow Motion when leader enters 93%..100%
      const maxM = Math.max(...r.slimes.map((s) => s.x));
      const inSlowMo = maxM >= TRACK_METERS * 0.935 && maxM < TRACK_METERS + 35;
      setPhotoFinish(inSlowMo);
      const dt = rawDt * (inSlowMo ? 0.34 : 1.0);
      r.elapsed += dt;

      const sortedIds = [...r.slimes].sort((a, b) => b.x - a.x).map((s) => s.id);
      const leaderX = Math.max(...r.slimes.map((s) => s.x));

      for (const sl of r.slimes) {
        const def = RACERS[sl.id];
        const condMult = conditions[sl.id]?.mult || 1.0;
        const progress = sl.x / TRACK_METERS;
        const behindRatio = Math.max(0, (leaderX - sl.x) / 180);

        // Base cruise + stamina retention + comeback drama in final third
        const fatigue = progress > 0.65 ? Math.max(0.84, 1 - (10 - def.sta) * 0.025 * (progress - 0.65)) : 1.0;
        const comebackSurge = progress > 0.58 ? 1 + def.comeback * 0.018 * behindRatio : 1.0;

        // Unique signature skill trigger!
        if (!sl.skillUsed && progress > 0.52 + (sl.id % 3) * 0.08 && Math.random() < dt * (0.55 + def.comeback * 0.08)) {
          sl.skillUsed = true;
          sl.skillFlash = 1.6;
          sl.boostTimer = Math.max(sl.boostTimer, 1.5);
          arcadeAudio.playSlimeSkill();
          setCommentary(
            isKo
              ? `⚡ ${def.nameKo} 고유 스킬 「${def.skillKo}」 발동!!`
              : `⚡ ${def.nameEn} triggers "${def.skillEn}"!!`,
          );
        }

        // Track gimmicks collision
        for (const gm of r.gimmicks) {
          if (gm.lane === sl.id && !gm.triggered && Math.abs(sl.x - gm.xMeters) < 18) {
            gm.triggered = true;
            if (gm.kind === 'boost') {
              sl.boostTimer = 1.15;
              arcadeAudio.playSlimeBoost();
              setCommentary(
                isKo ? `💨 ${def.nameKo}, 부스트 패드 통과! 급가속!` : `💨 ${def.nameEn} hits a BOOST PAD!`,
              );
            } else {
              sl.slowTimer = 0.95;
              arcadeAudio.playSlimeMud();
              setCommentary(
                isKo
                  ? `💦 ${def.nameKo}, ${r.circuit.hazardLabelKo}에 빠졌다!`
                  : `💦 ${def.nameEn} slows down in ${r.circuit.hazardLabelEn}!`,
              );
            }
          }
        }

        sl.boostTimer = Math.max(0, sl.boostTimer - dt);
        sl.slowTimer = Math.max(0, sl.slowTimer - dt);
        sl.skillFlash = Math.max(0, sl.skillFlash - dt);

        const targetSpeed =
          (72 + def.spd * 2.4 + (Math.random() - 0.48) * 26) *
          condMult *
          fatigue *
          comebackSurge *
          r.circuit.gimmickSpeedBias *
          (sl.boostTimer > 0 ? 1.38 : 1.0) *
          (sl.slowTimer > 0 ? 0.68 : 1.0);

        sl.v += (targetSpeed - sl.v) * Math.min(1, dt * 4.5);
        sl.x += sl.v * dt;
        sl.hopPhase += dt * (7 + sl.v * 0.085);

        if (sl.finishedAt === null && sl.x >= TRACK_METERS) {
          sl.finishedAt = r.elapsed + (TRACK_METERS - sl.x) / Math.max(1, sl.v);
        }

        // Emit trail particles
        if (Math.random() < (sl.boostTimer > 0 ? 0.7 : 0.25)) {
          const laneH = (ch * 0.66) / 5;
          r.particles.push({
            x: sl.x - 10,
            y: ch * 0.34 + sl.id * laneH + laneH * 0.68 + (Math.random() - 0.5) * 6,
            vx: -25,
            vy: -12 - Math.random() * 18,
            color: sl.skillFlash > 0 ? '#fde047' : sl.boostTimer > 0 ? '#22d3ee' : def.color,
            life: 0.45,
            r: sl.boostTimer > 0 ? 4.5 : 3,
          });
        }
      }

      // Smooth Tracking Camera (Leader OR My Pick)
      const camTarget =
        cameraModeRef.current === 'pick'
          ? Math.min(TRACK_METERS - 90, Math.max(15, r.slimes[r.pickId].x + 25))
          : Math.min(TRACK_METERS - 90, Math.max(15, leaderX + 10));
      r.cameraX += (camTarget - r.cameraX) * Math.min(1, rawDt * 6.5);

      r.particles = r.particles.filter((p) => {
        p.life -= rawDt;
        p.x += p.vx * rawDt;
        p.y += p.vy * rawDt;
        return p.life > 0;
      });

      drawScene(ctx, cw, ch, r.slimes, r.gimmicks, r.cameraX, r.circuit, r.pickId, r.particles, inSlowMo);

      orderSyncAcc += rawDt;
      if (orderSyncAcc >= 0.14) {
        orderSyncAcc = 0;
        setLiveOrder(sortedIds);
      }

      // Race completes once first slime crosses + all top contenders cross (or 0.7s after winner)
      const finishedSlimes = r.slimes.filter((s) => s.finishedAt !== null);
      if (finishedSlimes.length >= 1 && leaderX >= TRACK_METERS + 38) {
        r.finished = true;
        const finalOrder = [...r.slimes]
          .sort((a, b) => {
            if (a.finishedAt !== null && b.finishedAt !== null) return a.finishedAt - b.finishedAt;
            if (a.finishedAt !== null) return -1;
            if (b.finishedAt !== null) return 1;
            return b.x - a.x;
          })
          .map((s) => s.id);

        const winnerId = finalOrder[0];
        const won = winnerId === r.pickId;
        const payout = won ? Math.round(r.betAmt * r.pickOdds) : 0;
        if (payout > 0) {
          const nextG = adjustQuestGold(payout);
          setGold(nextG);
        }
        arcadeAudio.playFanfare(won);
        setPhotoFinish(false);
        setLiveOrder(finalOrder);
        setResultInfo({
          winnerId,
          won,
          payout,
          odds: r.pickOdds,
          order: finalOrder,
        });
        setRacePhase('finished');
        setCommentary(
          won
            ? isKo
              ? `🏆 우승 적중!! ${RACERS[winnerId].nameKo} 1착! +${payout.toLocaleString()}G 획득!`
              : `🏆 WINNER!! ${RACERS[winnerId].nameEn} takes 1st! +${payout.toLocaleString()}G!`
            : isKo
              ? `🏁 ${RACERS[winnerId].nameKo} 우승! 아쉽지만 다음 경기에 역전하세요!`
              : `🏁 ${RACERS[winnerId].nameEn} wins! Try the next circuit!`,
        );
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [racePhase, conditions, drawScene, isKo]);

  return (
    <div
      data-testid="standalone-slime-race-page"
      className="fixed inset-0 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#08120c] font-mono text-[#fdfcfc]"
    >
      {/* Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-emerald-400/25 bg-[#0c1a12] px-2.5 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Flag className="h-5 w-5 shrink-0 text-emerald-400" />
          <div className="min-w-0">
            <h1 className="truncate text-xs font-black text-emerald-200 sm:text-sm">
              {isKo ? '엘윈 슬라임 그랑프리 · 3대 서킷' : 'ELWIN SLIME GRAND PRIX · 3 CIRCUITS'}
            </h1>
            <p className="truncate text-[10px] text-slate-400">
              {isKo ? circuit.nameKo : circuit.nameEn}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div
            data-testid="slime-gold-display"
            className="flex h-11 items-center gap-1.5 rounded-sm border border-amber-400/60 bg-amber-950/75 px-2.5 text-xs font-black text-amber-200 tabular-nums"
          >
            <Coins className="h-4 w-4 text-amber-300" />
            <span>{gold.toLocaleString()}G</span>
          </div>
          <button
            type="button"
            data-testid="standalone-lang-toggle"
            onClick={() => setLang((p) => (p === 'ko' ? 'en' : 'ko'))}
            className="flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-sm border border-white/15 bg-[#12261a] px-2 text-[11px] font-black text-amber-200"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang.toUpperCase()}</span>
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#12261a]"
            aria-label="Sound"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
          </button>
          <button
            type="button"
            data-testid="standalone-close-btn"
            onClick={() => returnToQuestFromStandalone('slime-race', lang)}
            className="flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-sm border border-rose-400/70 bg-rose-950/90 px-2.5 text-xs font-black text-rose-100 hover:bg-rose-800"
          >
            <X className="h-5 w-5" />
            <span className="hidden sm:inline">{isKo ? '닫기' : 'Close'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2 sm:p-3">
        {/* Top Track Canvas + Live Rank Bar + Camera Toggle */}
        <div className="relative mx-auto w-full max-w-5xl shrink-0 overflow-hidden rounded-sm border-2 border-emerald-400/45 bg-black shadow-2xl">
          <canvas
            ref={canvasRef}
            data-testid="slime-race-canvas"
            className="block h-[250px] w-full sm:h-[340px]"
          />

          {/* Top-Left Live Rank Ticker */}
          <div className="pointer-events-none absolute top-2 left-2 flex flex-wrap items-center gap-1">
            {liveOrder.slice(0, 3).map((id, rankIdx) => (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-sm border border-white/20 bg-black/75 px-2 py-0.5 text-[10px] font-black"
                style={{ color: RACERS[id].color }}
              >
                <span>{rankIdx + 1}st</span>
                <span>#{id + 1}</span>
              </span>
            ))}
          </div>

          {/* Top-Right Camera Follow Toggle */}
          <button
            type="button"
            data-testid="slime-camera-toggle"
            onClick={() => setCameraMode((m) => (m === 'leader' ? 'pick' : 'leader'))}
            className="absolute top-2 right-2 flex h-9 items-center gap-1 rounded-sm border border-amber-300/60 bg-black/80 px-2.5 text-[10px] font-black text-amber-200 hover:bg-black"
          >
            <Camera className="h-3.5 w-3.5" />
            <span>
              {cameraMode === 'leader'
                ? isKo
                  ? '카메라: 선두 추적'
                  : 'CAM: LEADER'
                : isKo
                  ? '카메라: 내 픽 고정'
                  : 'CAM: MY PICK'}
            </span>
          </button>

          {photoFinish && (
            <div className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs font-black text-yellow-300">
              {isKo ? '📸 막판 포토피니시 슬로우모션!' : '📸 PHOTO FINISH SLOW MOTION!'}
            </div>
          )}
        </div>

        {/* Live Commentary Ticker */}
        <div
          data-testid="slime-commentary"
          className="mx-auto flex w-full max-w-5xl shrink-0 items-center justify-between gap-2 rounded-sm border border-emerald-400/30 bg-[#0d1f15] px-3 py-1.5 text-xs font-bold text-emerald-100"
        >
          <span className="truncate">
            {commentary ||
              (isKo
                ? '코스·우승 예상 슬라임·베팅 골드를 선택한 뒤 레이스 출발을 누르세요!'
                : 'Select circuit, pick your champion slime & wager, then hit START RACE!')}
          </span>
          {gold < BET_STEPS[0] && racePhase !== 'racing' && (
            <button
              type="button"
              data-testid="slime-free-refill-btn"
              onClick={() => {
                const g = adjustQuestGold(100);
                setGold(g);
                setCommentary(isKo ? '🎁 무료 체험 100G 충전 완료!' : '🎁 Free 100G Refill claimed!');
              }}
              className="shrink-0 rounded-sm border border-emerald-400 bg-emerald-800 px-2.5 py-1 text-[10px] font-black text-white"
            >
              {isKo ? '+100G 충전' : '+100G Refill'}
            </button>
          )}
        </div>

        {/* Result Banner (When Finished) */}
        {racePhase === 'finished' && resultInfo && (
          <div
            data-testid="slime-result-banner"
            className={`mx-auto flex w-full max-w-5xl shrink-0 flex-wrap items-center justify-between gap-3 rounded-sm border-2 p-3 ${
              resultInfo.won
                ? 'border-amber-300 bg-gradient-to-r from-amber-950/90 to-emerald-950/90'
                : 'border-rose-400/70 bg-[#231015]'
            }`}
          >
            <div className="flex items-center gap-3">
              <Trophy className={`h-8 w-8 shrink-0 ${resultInfo.won ? 'text-amber-300' : 'text-slate-400'}`} />
              <div>
                <div className="text-sm font-black text-white">
                  {resultInfo.won
                    ? isKo
                      ? `우승 적중! ${RACERS[resultInfo.winnerId].nameKo} (+${resultInfo.payout.toLocaleString()}G)`
                      : `WINNER! ${RACERS[resultInfo.winnerId].nameEn} (+${resultInfo.payout.toLocaleString()}G)`
                    : isKo
                      ? `우승: ${RACERS[resultInfo.winnerId].nameKo} (다음 경기 도전!)`
                      : `Winner: ${RACERS[resultInfo.winnerId].nameEn} (Try Next Race!)`}
                </div>
                <div className="text-[11px] text-slate-300">
                  {isKo ? '최종 순위: ' : 'Final Order: '}
                  {resultInfo.order.map((id, i) => `${i + 1}.#${id + 1}`).join(' · ')}
                </div>
              </div>
            </div>
            <button
              type="button"
              data-testid="slime-next-race-btn"
              onClick={() => {
                setConditions(rollConditions());
                setRacePhase('betting');
                setResultInfo(null);
              }}
              className="flex min-h-[44px] items-center gap-1.5 rounded-sm border border-emerald-300 bg-emerald-700 px-4 text-xs font-black text-white hover:bg-emerald-600"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{isKo ? '새 경기 준비' : 'Next Race'}</span>
            </button>
          </div>
        )}

        {/* Circuit Selector + 5-Slime Roster Cards */}
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-2">
          {/* 3 Circuits Bar */}
          <div className="grid grid-cols-3 gap-1.5">
            {CIRCUITS.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={racePhase === 'racing'}
                data-testid={`slime-circuit-${c.id}`}
                onClick={() => setCircuitId(c.id)}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border px-2 text-xs font-black transition disabled:opacity-50 ${
                  circuitId === c.id
                    ? 'border-amber-300 bg-amber-600 text-black'
                    : 'border-white/15 bg-[#102418] text-emerald-100 hover:bg-[#173322]'
                }`}
              >
                {c.id === 'volcano' ? <Flame className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span className="truncate">{isKo ? c.nameKo : c.nameEn}</span>
              </button>
            ))}
          </div>

          {/* 5 Slime Racer Roster */}
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-5">
            {RACERS.map((r, idx) => {
              const cond = conditions[idx];
              const odds = liveOdds[idx];
              const isPicked = selectedSlime === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={racePhase === 'racing'}
                  data-testid={`slime-pick-${r.id}`}
                  onClick={() => setSelectedSlime(r.id)}
                  className={`flex items-center gap-2.5 rounded-sm border p-2 text-left transition sm:flex-col sm:items-stretch ${
                    isPicked
                      ? 'border-2 border-amber-300 bg-amber-950/55 shadow-[0_0_20px_rgba(251,191,36,0.28)]'
                      : 'border-white/15 bg-[#0e1f15] hover:border-emerald-400/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <img src={r.img} alt={r.nameEn} className="h-12 w-12 shrink-0 object-contain" />
                    <div className="text-right">
                      <div className="text-sm font-black text-amber-300">{odds}×</div>
                      <div className="text-[10px] font-bold text-slate-300">
                        {isKo ? cond.labelKo : cond.labelEn}
                      </div>
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-black" style={{ color: r.color }}>
                      {isKo ? r.nameKo : r.nameEn}
                    </div>
                    <div className="mt-1 grid grid-cols-3 gap-1 text-[9px] text-slate-300">
                      <span>SPD {r.spd}</span>
                      <span>STA {r.sta}</span>
                      <span>REV {r.comeback}</span>
                    </div>
                    <div className="mt-0.5 truncate text-[9px] text-amber-200/80">
                      <Zap className="mr-0.5 inline h-2.5 w-2.5" />
                      {isKo ? r.skillKo : r.skillEn}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Bottom Bet & Race Launch Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-emerald-400/35 bg-[#0c1c13] p-2">
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 text-[10px] font-black text-amber-300">{isKo ? '베팅' : 'WAGER'}</span>
              {BET_STEPS.map((b) => (
                <button
                  key={b}
                  type="button"
                  disabled={racePhase === 'racing'}
                  onClick={() => setBet(b)}
                  className={`min-h-[44px] min-w-[48px] rounded-sm border px-2 text-xs font-black ${
                    bet === b
                      ? 'border-amber-300 bg-amber-600 text-black'
                      : 'border-white/15 bg-[#12291c] text-emerald-100'
                  }`}
                >
                  {b}G
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="slime-start-race-btn"
              disabled={racePhase === 'racing'}
              onClick={startRace}
              className="flex min-h-[48px] min-w-[180px] flex-1 items-center justify-center gap-2 rounded-sm border-2 border-emerald-300 bg-gradient-to-b from-emerald-500 to-emerald-800 px-5 text-sm font-black text-white shadow-lg hover:from-emerald-400 disabled:opacity-50 sm:flex-none"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>
                {racePhase === 'racing'
                  ? isKo
                    ? '경주 진행 중...'
                    : 'RACING...'
                  : isKo
                    ? `출발! (예상 +${Math.round(bet * liveOdds[selectedSlime])}G)`
                    : `START! (Win +${Math.round(bet * liveOdds[selectedSlime])}G)`}
              </span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
