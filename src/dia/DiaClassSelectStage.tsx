import React, { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { DIA_CLASSES, type DiaClassId } from './diaSkillsData';
import {
  DIA_CLASS_ANIM_META,
  getDiaClassAnimSheetUrl,
  getDiaClassPortraitUrl,
} from './diaSkillSpriteMap';
import { getDiaZeldaVfxImage, preloadDiaZeldaWorldAssets, type DiaZeldaVfxKey } from './diaZeldaWorldAssets';

export type DiaClassSelectAnimPhase = 'walking' | 'action' | 'idle_front';

interface DiaClassSelectStageProps {
  lang: 'ko' | 'en';
  selectedClassId: DiaClassId;
  onSelectClass: (classId: DiaClassId) => void;
}

const CLASS_VFX_MAP: Record<DiaClassId, DiaZeldaVfxKey> = {
  amazon: 'vfx_loot_sparkle',
  assassin: 'vfx_lightning_orb',
  necromancer: 'vfx_poison_nova',
  barbarian: 'vfx_whirlwind_arc',
  paladin: 'vfx_holy_wave',
  sorceress: 'vfx_fire_burst',
  druid: 'vfx_frost_nova',
  warlock: 'vfx_arcane_rune',
};

const CLASS_RING_COLOR: Record<DiaClassId, string> = {
  amazon: '#365f4d',
  assassin: '#7c3aed',
  necromancer: '#0d9488',
  barbarian: '#a12f35',
  paladin: '#704c24',
  sorceress: '#1d4ed8',
  druid: '#15803d',
  warlock: '#9333ea',
};

// Semicircle slots from left to right around the Elwin campfire (normalized x, y within diorama stage)
const ARC_OFFSETS: ReadonlyArray<{ xNorm: number; yNorm: number }> = [
  { xNorm: 0.11, yNorm: 0.44 },
  { xNorm: 0.21, yNorm: 0.35 },
  { xNorm: 0.32, yNorm: 0.29 },
  { xNorm: 0.44, yNorm: 0.26 },
  { xNorm: 0.56, yNorm: 0.26 },
  { xNorm: 0.68, yNorm: 0.29 },
  { xNorm: 0.79, yNorm: 0.35 },
  { xNorm: 0.89, yNorm: 0.44 },
];

const WALK_DURATION_MS = 540;
const ACTION_DURATION_MS = 880;

export const DiaClassSelectStage: React.FC<DiaClassSelectStageProps> = ({
  lang,
  selectedClassId,
  onSelectClass,
}) => {
  const isKo = lang === 'ko';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const selectedRef = useRef<DiaClassId>(selectedClassId);
  const phaseStartedAtRef = useRef<number>(typeof performance !== 'undefined' ? performance.now() : Date.now());
  const prevArcPosRef = useRef<{ xNorm: number; yNorm: number }>({ xNorm: 0.56, yNorm: 0.26 });
  const [animPhase, setAnimPhase] = useState<DiaClassSelectAnimPhase>('walking');
  const animPhaseRef = useRef<DiaClassSelectAnimPhase>('walking');

  const sheetsRef = useRef<Partial<Record<DiaClassId, HTMLImageElement>>>({});
  const tileImgRef = useRef<HTMLImageElement | null>(null);
  const campfireImgRef = useRef<HTMLImageElement | null>(null);
  const propImgsRef = useRef<Record<string, HTMLImageElement>>({});
  const hitBoxesRef = useRef<Array<{ id: DiaClassId; x: number; y: number; r: number }>>([]);
  const dustRef = useRef<Array<{ x: number; y: number; life: number; maxLife: number; r: number }>>([]);
  const lastDustAtRef = useRef<number>(0);

  const triggerSelectionSequence = (nextId: DiaClassId) => {
    const idx = Math.max(0, DIA_CLASSES.findIndex((c) => c.id === nextId));
    prevArcPosRef.current = ARC_OFFSETS[idx] || { xNorm: 0.5, yNorm: 0.3 };
    selectedRef.current = nextId;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    phaseStartedAtRef.current = now;
    animPhaseRef.current = 'walking';
    setAnimPhase('walking');
    dustRef.current = [];
  };

  // Trigger Diablo 2 walk -> action -> idle_front sequence when selectedClassId changes
  useEffect(() => {
    triggerSelectionSequence(selectedClassId);
  }, [selectedClassId]);

  // Preload 8 dependent 6x3 sheets + bright Zelda meadow backdrop & campfire prop
  useEffect(() => {
    preloadDiaZeldaWorldAssets();
    for (const c of DIA_CLASSES) {
      if (!sheetsRef.current[c.id]) {
        const img = new Image();
        img.decoding = 'async';
        img.src = getDiaClassAnimSheetUrl(c.id);
        sheetsRef.current[c.id] = img;
      }
    }
    if (!tileImgRef.current) {
      const tImg = new Image();
      tImg.decoding = 'async';
      tImg.src = '/dia-assets/world/tiles/meadow_grass.webp';
      tileImgRef.current = tImg;
    }
    if (!campfireImgRef.current) {
      const cImg = new Image();
      cImg.decoding = 'async';
      cImg.src = '/dia-assets/world/props/prop_campfire.webp';
      campfireImgRef.current = cImg;
    }
    const propPaths: Record<string, string> = {
      lantern: '/dia-assets/world/props/prop_lantern.webp',
      bush: '/dia-assets/world/props/prop_flower_bush.webp',
      rocks: '/dia-assets/world/props/prop_moss_rocks.webp',
    };
    for (const [k, src] of Object.entries(propPaths)) {
      if (!propImgsRef.current[k]) {
        const pImg = new Image();
        pImg.decoding = 'async';
        pImg.src = src;
        propImgsRef.current[k] = pImg;
      }
    }
  }, []);

  // Live 60fps canvas diorama render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.max(300, Math.round(rect.width));
      const ch = Math.max(200, Math.round(rect.height));
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }
      return { w: cw, h: ch, dpr };
    };

    const drawSpriteFrame = (
      classId: DiaClassId,
      row: number,
      col: number,
      cx: number,
      footY: number,
      drawSize: number,
      alpha: number,
      flipLeft: boolean,
      isSelectedHero: boolean,
    ) => {
      const sheet = sheetsRef.current[classId];
      if (!sheet || !sheet.complete || sheet.naturalWidth <= 0) return;

      const { frameW, frameH } = DIA_CLASS_ANIM_META;
      const sx = col * frameW;
      const sy = row * frameH;

      ctx.save();
      ctx.globalAlpha = alpha;

      // Ground contact shadow
      ctx.fillStyle = isSelectedHero ? 'rgba(36, 28, 23, 0.34)' : 'rgba(36, 28, 23, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, footY - 2, drawSize * 0.28, drawSize * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isSelectedHero) {
        ctx.save();
        ctx.translate(cx, footY - 2);
        ctx.scale(1, 0.36);
        const selGlow = ctx.createRadialGradient(0, 0, drawSize * 0.06, 0, 0, drawSize * 0.42);
        selGlow.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
        selGlow.addColorStop(0.55, `${CLASS_RING_COLOR[classId]}44`);
        selGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = selGlow;
        ctx.beginPath();
        ctx.arc(0, 0, drawSize * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.translate(cx, footY);
      if (flipLeft) ctx.scale(-1, 1);
      ctx.drawImage(sheet, sx, sy, frameW, frameH, -drawSize * 0.5, -drawSize * 0.94, drawSize, drawSize);
      ctx.restore();
    };

    const drawClassNameLabel = (
      classId: DiaClassId,
      cx: number,
      footY: number,
      compact: boolean,
      isSelectedHero: boolean,
    ) => {
      const clsDef = DIA_CLASSES.find((item) => item.id === classId);
      if (!clsDef) return;
      const label = isKo ? clsDef.nameKo : clsDef.nameEn;
      ctx.save();
      const fontSize = isSelectedHero ? (compact ? 11 : 12) : compact ? 9.5 : 10.5;
      ctx.font = `900 ${fontSize}px "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;
      const textW = Math.ceil(ctx.measureText(label).width);
      const padX = isSelectedHero ? 8 : 6;
      const boxW = textW + padX * 2;
      const boxH = isSelectedHero ? 20 : 17;
      const bx = Math.round(cx - boxW * 0.5);
      const by = Math.round(footY + 4);

      ctx.fillStyle = isSelectedHero ? '#a12f35' : 'rgba(250, 247, 240, 0.94)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = isSelectedHero ? '#704c24' : '#bfb4a7';
      ctx.lineWidth = isSelectedHero ? 1.5 : 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);

      ctx.fillStyle = isSelectedHero ? '#faf7f0' : '#241c17';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, by + boxH * 0.5 + 0.5);
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const { w, h, dpr } = syncCanvasSize();
      const isCompact = w < 640;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Bright SNSHero Elwin Meadow Clearing Backdrop (warm parchment border integration)
      ctx.fillStyle = '#e7dfc9';
      ctx.fillRect(0, 0, w, h);

      const tileImg = tileImgRef.current;
      if (tileImg && tileImg.complete && tileImg.naturalWidth > 0) {
        ctx.save();
        const pat = ctx.createPattern(tileImg, 'repeat');
        if (pat) {
          // Subtle 2:1 isometric ground feel matching /dia field & tower
          ctx.translate(w * 0.5, h * 0.55);
          ctx.transform(0.95, 0.28, -0.95, 0.28, 0, 0);
          ctx.scale(0.55, 0.55);
          ctx.fillStyle = pat;
          ctx.fillRect(-w * 5, -h * 5, w * 10, h * 10);
        }
        ctx.restore();
      }

      // Soft warm daylight & parchment edge fade so meadow merges seamlessly into SNSHero paper UI
      const edgeGrad = ctx.createRadialGradient(w * 0.5, h * 0.54, Math.min(w, h) * 0.18, w * 0.5, h * 0.52, Math.max(w, h) * 0.72);
      edgeGrad.addColorStop(0, 'rgba(255, 249, 232, 0.1)');
      edgeGrad.addColorStop(0.7, 'rgba(245, 238, 227, 0.24)');
      edgeGrad.addColorStop(1, 'rgba(245, 238, 227, 0.56)');
      ctx.fillStyle = edgeGrad;
      ctx.fillRect(0, 0, w, h);

      // Dirt campfire clearing pad (campfire burns clearly on the foreground-left, stepped hero on spotlight-right)
      const fireX = isCompact ? w * 0.34 : w * 0.39;
      const fireY = isCompact ? h * 0.77 : h * 0.79;
      const padGrad = ctx.createRadialGradient(w * 0.5, h * 0.7, 12, w * 0.5, h * 0.7, w * (isCompact ? 0.44 : 0.36));
      padGrad.addColorStop(0, 'rgba(218, 187, 134, 0.72)');
      padGrad.addColorStop(0.65, 'rgba(186, 152, 102, 0.38)');
      padGrad.addColorStop(1, 'rgba(186, 152, 102, 0)');
      ctx.fillStyle = padGrad;
      ctx.beginPath();
      ctx.ellipse(fireX, fireY - h * 0.08, w * (isCompact ? 0.46 : 0.38), h * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Framing Zelda meadow props (bushes/lanterns/rocks)
      const drawProp = (key: string, px: number, py: number, sz: number) => {
        const pImg = propImgsRef.current[key];
        if (!pImg || !pImg.complete || pImg.naturalWidth <= 0) return;
        ctx.fillStyle = 'rgba(36, 28, 23, 0.18)';
        ctx.beginPath();
        ctx.ellipse(px, py - 2, sz * 0.34, sz * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(pImg, px - sz * 0.5, py - sz * 0.9, sz, sz);
      };
      const propBaseSz = isCompact ? 46 : 64;
      drawProp('bush', w * 0.07, h * 0.34, propBaseSz);
      drawProp('lantern', w * 0.14, h * 0.74, propBaseSz * 0.95);
      drawProp('rocks', w * 0.93, h * 0.35, propBaseSz * 0.9);
      drawProp('lantern', w * 0.86, h * 0.74, propBaseSz * 0.95);

      // Compute current phase for selected hero
      const elapsed = Math.max(0, now - phaseStartedAtRef.current);
      let nextPhase: DiaClassSelectAnimPhase = 'idle_front';
      if (!reduceMotion) {
        if (elapsed < WALK_DURATION_MS) nextPhase = 'walking';
        else if (elapsed < WALK_DURATION_MS + ACTION_DURATION_MS) nextPhase = 'action';
        else nextPhase = 'idle_front';
      }
      if (nextPhase !== animPhaseRef.current) {
        animPhaseRef.current = nextPhase;
        setAnimPhase(nextPhase);
      }

      const activeId = selectedRef.current;
      const baseHeroSz = isCompact ? Math.min(92, h * 0.38) : Math.min(126, h * 0.44);
      const nextHitBoxes: Array<{ id: DiaClassId; x: number; y: number; r: number }> = [];

      // 2. Render background semicircle heroes (skip selected, who steps forward!)
      for (let i = 0; i < DIA_CLASSES.length; i++) {
        const c = DIA_CLASSES[i];
        const arc = ARC_OFFSETS[i];
        // On compact mobile, tighten side spacing slightly so flank heroes frame the stage cleanly
        const xNorm = isCompact ? 0.5 + (arc.xNorm - 0.5) * 0.92 : arc.xNorm;
        const yNorm = isCompact ? 0.3 + (arc.yNorm - 0.26) * 0.72 : arc.yNorm;
        const hx = w * xNorm;
        const hy = h * yNorm + baseHeroSz * 0.45;
        const bgSize = baseHeroSz * (isCompact ? 0.58 : 0.82);

        if (c.id === activeId) continue;

        const idleCol = reduceMotion
          ? 0
          : Math.floor((now / 155 + i * 1.7) % DIA_CLASS_ANIM_META.idleFrames);
        const flipLeft = xNorm > 0.56;
        nextHitBoxes.push({ id: c.id, x: hx, y: hy - bgSize * 0.34, r: bgSize * 0.54 });
        drawSpriteFrame(
          c.id,
          DIA_CLASS_ANIM_META.idleRow,
          idleCol,
          hx,
          hy,
          bgSize,
          isCompact ? 0.68 : 0.86,
          flipLeft,
          false,
        );
        // On narrow mobile viewports, skip overlapping background arc text labels (handled cleanly by the 4x2 touch grid below)
        if (!isCompact) {
          drawClassNameLabel(c.id, hx, hy, isCompact, false);
        }
      }

      // 3. Render Elwin Campfire in middle-foreground (steady fixed size, zero scaling pulse)
      const fireSz = isCompact ? 54 : 76;
      const warmGlow = ctx.createRadialGradient(fireX, fireY - fireSz * 0.35, 4, fireX, fireY - fireSz * 0.35, fireSz * 1.35);
      warmGlow.addColorStop(0, 'rgba(251, 146, 60, 0.34)');
      warmGlow.addColorStop(0.55, 'rgba(245, 158, 11, 0.14)');
      warmGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = warmGlow;
      ctx.beginPath();
      ctx.arc(fireX, fireY - fireSz * 0.35, fireSz * 1.35, 0, Math.PI * 2);
      ctx.fill();

      const cfImg = campfireImgRef.current;
      if (cfImg && cfImg.complete && cfImg.naturalWidth > 0) {
        ctx.drawImage(cfImg, fireX - fireSz * 0.5, fireY - fireSz * 0.82, fireSz, fireSz);
      }

      // Gentle rising campfire embers
      if (!reduceMotion) {
        for (let e = 0; e < 7; e++) {
          const cycle = ((now * 0.00055 + e * 0.143) % 1);
          const ex = fireX + Math.sin(now * 0.003 + e * 2.1) * 14;
          const ey = fireY - fireSz * 0.4 - cycle * 42;
          ctx.fillStyle = e % 2 === 0 ? `rgba(251, 146, 60, ${(1 - cycle) * 0.72})` : `rgba(253, 224, 71, ${(1 - cycle) * 0.65})`;
          ctx.beginPath();
          ctx.arc(ex, ey, 1.8 * (1 - cycle * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Tick & draw footstep dust puffs for walking Kadan
      if (!reduceMotion && dustRef.current.length > 0) {
        for (let i = dustRef.current.length - 1; i >= 0; i--) {
          const p = dustRef.current[i];
          p.life -= dt;
          if (p.life <= 0) {
            dustRef.current.splice(i, 1);
            continue;
          }
          const frac = 1 - p.life / p.maxLife;
          ctx.fillStyle = `rgba(245, 238, 227, ${((1 - frac) * 0.65).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y - frac * 8, p.r * (0.8 + frac * 0.7), p.r * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Render the Selected Kadan (walking forward -> signature D2 flourish -> foreground idle)
      const activeIdx = Math.max(0, DIA_CLASSES.findIndex((c) => c.id === activeId));
      const arcRaw = ARC_OFFSETS[activeIdx] || { xNorm: 0.5, yNorm: 0.28 };
      const startXNorm = isCompact ? 0.5 + (arcRaw.xNorm - 0.5) * 0.92 : arcRaw.xNorm;
      const startYNorm = isCompact ? 0.3 + (arcRaw.yNorm - 0.26) * 0.72 : arcRaw.yNorm;
      const startX = w * startXNorm;
      const startY = h * startYNorm + baseHeroSz * 0.45;
      const spotX = isCompact ? w * 0.56 : w * 0.55;
      const spotY = isCompact ? h * 0.81 : h * 0.83;
      const startSz = baseHeroSz * (isCompact ? 0.62 : 0.84);
      const spotSz = baseHeroSz * (isCompact ? 1.32 : 1.24);

      let drawX = spotX;
      let drawY = spotY;
      let drawSz = spotSz;
      let drawRow: number = DIA_CLASS_ANIM_META.idleRow;
      let drawCol = 0;

      if (nextPhase === 'walking') {
        const rawT = Math.min(1, elapsed / WALK_DURATION_MS);
        const ease = 1 - Math.pow(1 - rawT, 3);
        drawX = startX + (spotX - startX) * ease;
        drawY = startY + (spotY - startY) * ease;
        drawSz = startSz + (spotSz - startSz) * ease;
        drawRow = DIA_CLASS_ANIM_META.walkRow;
        drawCol = Math.floor(rawT * DIA_CLASS_ANIM_META.walkFrames * 1.4) % DIA_CLASS_ANIM_META.walkFrames;

        if (!reduceMotion && now - lastDustAtRef.current > 95) {
          lastDustAtRef.current = now;
          dustRef.current.push({ x: drawX, y: drawY - 3, life: 0.36, maxLife: 0.36, r: 7 });
        }
      } else if (nextPhase === 'action') {
        const actFrac = Math.min(1, (elapsed - WALK_DURATION_MS) / ACTION_DURATION_MS);
        drawRow = DIA_CLASS_ANIM_META.actionRow;
        drawCol = Math.min(
          DIA_CLASS_ANIM_META.actionFrames - 1,
          Math.floor(actFrac * DIA_CLASS_ANIM_META.actionFrames),
        );

        // Layer bright Zelda class VFX behind the hero during the flourish climax
        const vfxImg = getDiaZeldaVfxImage(CLASS_VFX_MAP[activeId]);
        if (vfxImg && actFrac > 0.15 && actFrac < 0.92) {
          const vfxStrength = Math.sin(((actFrac - 0.15) / 0.77) * Math.PI);
          const vSz = drawSz * (0.95 + vfxStrength * 0.25);
          ctx.save();
          ctx.globalAlpha = 0.72 * vfxStrength;
          ctx.drawImage(vfxImg, drawX - vSz * 0.5, drawY - drawSz * 0.52 - vSz * 0.48, vSz, vSz);
          ctx.restore();
        }
      } else {
        drawRow = DIA_CLASS_ANIM_META.idleRow;
        drawCol = reduceMotion
          ? 0
          : Math.floor((now / 160) % DIA_CLASS_ANIM_META.idleFrames);
      }

      // Warm spotlight aura under selected hero in foreground
      const spotAura = ctx.createRadialGradient(drawX, drawY - drawSz * 0.36, 8, drawX, drawY - drawSz * 0.36, drawSz * 0.65);
      spotAura.addColorStop(0, 'rgba(255, 245, 210, 0.44)');
      spotAura.addColorStop(1, 'rgba(255, 245, 210, 0)');
      ctx.fillStyle = spotAura;
      ctx.beginPath();
      ctx.arc(drawX, drawY - drawSz * 0.36, drawSz * 0.65, 0, Math.PI * 2);
      ctx.fill();

      drawSpriteFrame(activeId, drawRow, drawCol, drawX, drawY, drawSz, 1, false, true);
      drawClassNameLabel(activeId, drawX, drawY, isCompact, true);
      nextHitBoxes.push({ id: activeId, x: drawX, y: drawY - drawSz * 0.38, r: drawSz * 0.54 });
      hitBoxesRef.current = nextHitBoxes;

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    // Check foreground hero first (reverse order so frontmost hero wins)
    const boxes = hitBoxesRef.current;
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      if (Math.hypot(cx - b.x, cy - b.y) <= b.r) {
        if (b.id === selectedRef.current) {
          // Clicking the active hero replays his Diablo 2 signature flourish
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          phaseStartedAtRef.current = now - WALK_DURATION_MS;
          animPhaseRef.current = 'action';
          setAnimPhase('action');
        } else {
          onSelectClass(b.id);
        }
        return;
      }
    }
  };

  return (
    <div
      data-testid="dia-class-select-stage"
      data-selected-class={selectedClassId}
      data-anim-phase={animPhase}
      className="flex flex-col gap-2.5"
    >
      {/* Live Diablo 2 Style Campfire Diorama Stage (Click standing characters/labels to select) */}
      <div className="relative overflow-hidden rounded-sm border border-[#cfc3b5] bg-[#f5eee3]">
        <canvas
          ref={canvasRef}
          data-testid="dia-class-select-canvas"
          onClick={handleCanvasClick}
          className="block h-[265px] w-full cursor-pointer sm:h-[360px]"
          aria-label={isKo ? '카단 8직업 라이브 모닥불 선택 무대 (캐릭터 클릭 선택)' : 'Kadan 8-Class Live Campfire Stage (Tap Hero to Select)'}
        />

        {/* Subtle SNSHero Paper Phase Pill (Top-Left) */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-sm border border-[#cfc3b5] bg-[#faf7f0]/95 px-2 py-1 text-[10px] font-bold text-[#241c17]">
          <Sparkles size={12} color="#a12f35" aria-hidden="true" />
          <span>
            {animPhase === 'walking'
              ? isKo
                ? '전진 중...'
                : 'Stepping Forward...'
              : animPhase === 'action'
                ? isKo
                  ? '직업 고유 동작'
                  : 'Signature Flourish'
                : isKo
                  ? '아래 직업 버튼 또는 캐릭터 터치로 선택'
                  : 'Tap Any Class Below or on Stage'}
          </span>
        </div>
      </div>

      {/* Touch-Friendly 8-Class Quick-Select Grid (Zero label overlap on 360px–430px phones!) */}
      <div
        data-testid="dia-class-quick-grid"
        role="radiogroup"
        aria-label={isKo ? '8직업 빠른 선택' : 'Select hero class'}
        className="grid grid-cols-4 gap-1.5 sm:grid-cols-8"
      >
        {DIA_CLASSES.map((cls) => {
          const active = cls.id === selectedClassId;
          return (
            <button
              key={cls.id}
              type="button"
              role="radio"
              aria-checked={active}
              data-testid={`dia-class-pick-${cls.id}`}
              onClick={() => {
                if (active) {
                  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
                  phaseStartedAtRef.current = now - WALK_DURATION_MS;
                  animPhaseRef.current = 'action';
                  setAnimPhase('action');
                } else {
                  onSelectClass(cls.id);
                }
              }}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-sm border px-1 py-1.5 text-center transition ${
                active
                  ? 'border-[#a12f35] bg-[#f8ebe7] text-[#a12f35] ring-1 ring-[#a12f35]/40'
                  : 'border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] hover:border-[#704c24]'
              }`}
            >
              <div className="h-7 w-7 shrink-0 overflow-hidden rounded-sm border border-[#9a7849]/70 bg-[#16110d]">
                <img
                  src={getDiaClassPortraitUrl(cls.id)}
                  alt=""
                  decoding="async"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <span className="w-full truncate text-[10px] font-black leading-none">
                {isKo ? cls.nameKo : cls.nameEn}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
