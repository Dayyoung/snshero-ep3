import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import type { PaidQuestChestTier } from '../../hearthstone/paymentGateway';
import { arcadeAudio } from '../standalone/arcadeAudio';
import { EQUIP_SLOT_LABELS, RARITY_COLORS, formatStatLabel } from '../rpgData';
import type { ItemRarity, QuestEquipItem, QuestLang } from '../types';
import { QuestChestArt, QuestItemArt } from './QuestItemArt';

interface QuestChestOpeningStageProps {
  lang: QuestLang;
  tier: PaidQuestChestTier;
  items: QuestEquipItem[];
  onDone: () => void;
}

const RARITY_HEX: Record<ItemRarity, string> = {
  common: '#94a3b8',
  magic: '#38bdf8',
  rare: '#fbbf24',
  legendary: '#fb923c',
  mythic: '#f43f5e',
};

const TIER_META: Record<PaidQuestChestTier, { ko: string; en: string; primary: string; secondary: string }> = {
  bronze: { ko: '동상자', en: 'Bronze Chest', primary: '#f59e0b', secondary: '#fde68a' },
  silver: { ko: '은상자', en: 'Silver Chest', primary: '#38bdf8', secondary: '#e0f2fe' },
  gold: { ko: '황금상자', en: 'Golden Chest', primary: '#facc15', secondary: '#fef9c3' },
};

const ChestSpriteFrame: React.FC<{
  tier: PaidQuestChestTier;
  frame: number;
  size: number;
  spriteReady: boolean;
  className?: string;
}> = ({ tier, frame, size, spriteReady, className = '' }) => {
  if (!spriteReady) {
    return <QuestChestArt tier={tier} size={size} className={className} />;
  }
  const safeFrame = Math.max(0, Math.min(7, Math.floor(frame)));
  const col = safeFrame % 4;
  const row = Math.floor(safeFrame / 4);
  const meta = TIER_META[tier];
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const src = `${base}/quest-assets/chests/chest_anim_${tier}.webp?v=20261223b`;

  return (
    <div
      role="img"
      aria-label={`${meta.en} animation frame ${safeFrame + 1}`}
      className={`shrink-0 select-none ${className}`}
      style={{
        width: size,
        height: size,
        backgroundImage: `url('${src}')`,
        backgroundSize: '400% 200%',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: `${(col * 100) / 3}% ${row * 100}%`,
        filter: `drop-shadow(0 6px 14px rgba(0,0,0,0.68)) drop-shadow(0 0 18px ${meta.primary}88)`,
      }}
    />
  );
};

export const QuestChestOpeningStage: React.FC<QuestChestOpeningStageProps> = ({
  lang,
  tier,
  items,
  onDone,
}) => {
  const isKo = lang === 'ko';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxTriggerRef = useRef<((primaryHex: string, secondaryHex: string, power: number) => void) | null>(null);

  const [stage, setStage] = useState<'ready' | 'spinning' | 'opening' | 'dealt'>('ready');
  const [frameIdx, setFrameIdx] = useState<number>(0);
  const [spriteReady, setSpriteReady] = useState<boolean>(false);
  const timersRef = useRef<Set<number>>(new Set());
  const [shakeSeq, setShakeSeq] = useState(0);
  const [flashColor, setFlashColor] = useState<string | null>(null);
  const [bannerText, setBannerText] = useState<{ ko: string; en: string } | null>(null);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
  };

  useEffect(() => {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0) setSpriteReady(true);
    };
    img.onerror = () => setSpriteReady(false);
    img.src = `${base}/quest-assets/chests/chest_anim_${tier}.webp?v=20261223b`;
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current.clear();
    };
  }, [tier]);

  const meta = TIER_META[tier];

  // Full-Screen Ultimate-Grade Canvas Particle / Shockwave / God-Ray Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let rafId = 0;
    let viewW = Math.max(1, window.innerWidth);
    let viewH = Math.max(1, window.innerHeight);
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = Math.max(1, window.innerWidth);
      viewH = Math.max(1, window.innerHeight);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    type Spark = { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; size: number; color: string };
    type ShockRing = { x: number; y: number; r: number; maxR: number; life: number; maxLife: number; color: string; lw: number };
    type BurstRay = { angle: number; width: number; life: number; maxLife: number; color: string };

    const sparks: Spark[] = [];
    const rings: ShockRing[] = [];
    const rays: BurstRay[] = [];
    // Ambient rising starlight motes
    const motes = Array.from({ length: 42 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vy: 22 + Math.random() * 48,
      size: 1.8 + Math.random() * 3.2,
      alpha: 0.25 + Math.random() * 0.55,
    }));

    fxTriggerRef.current = (primaryHex: string, secondaryHex: string, power: number) => {
      const cx = viewW / 2;
      const cy = viewH / 2;
      const maxDim = Math.hypot(viewW, viewH) * 0.68;
      // 3 Massive Full-Screen Shockwave Rings
      rings.push(
        { x: cx, y: cy, r: 24, maxR: maxDim, life: 0.72, maxLife: 0.72, color: primaryHex, lw: 10 * power },
        { x: cx, y: cy, r: 12, maxR: maxDim * 0.8, life: 0.55, maxLife: 0.55, color: secondaryHex, lw: 7 * power },
        { x: cx, y: cy, r: 30, maxR: maxDim * 1.12, life: 0.9, maxLife: 0.9, color: '#ffffff', lw: 4 * power },
      );
      // 24 Full-Screen Radiant God-Rays
      const rayCount = Math.round(18 * power);
      for (let i = 0; i < rayCount; i++) {
        rays.push({
          angle: (Math.PI * 2 * i) / rayCount + (Math.random() - 0.5) * 0.14,
          width: 0.04 + Math.random() * 0.06,
          life: 0.68 + Math.random() * 0.25,
          maxLife: 0.93,
          color: i % 2 === 0 ? primaryHex : secondaryHex,
        });
      }
      // Explosive Full-Screen Sparks (scaled down for reduced-motion)
      const sparkCount = reducedMotion ? Math.round(14 * power) : Math.round(75 * power);
      for (let i = 0; i < sparkCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (180 + Math.random() * 680) * power;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.55 + Math.random() * 0.55,
          maxLife: 1.1,
          size: 3 + Math.random() * 6,
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? primaryHex : secondaryHex,
        });
      }
    };

    let last = performance.now();
    const loop = (now: number) => {
      if (document.hidden) {
        last = now;
        rafId = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      ctx.clearRect(0, 0, viewW, viewH);

      // Ambient motes
      for (const m of motes) {
        m.y -= m.vy * dt;
        if (m.y < -10) {
          m.y = viewH + 10;
          m.x = Math.random() * viewW;
        }
        ctx.fillStyle = meta.primary;
        ctx.globalAlpha = m.alpha;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // God-Rays
      const cx = viewW / 2;
      const cy = viewH / 2;
      const rayLen = Math.hypot(viewW, viewH);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = rays.length - 1; i >= 0; i--) {
        const r = rays[i];
        r.life -= dt;
        if (r.life <= 0) {
          rays.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, (r.life / r.maxLife) * 0.42);
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, rayLen, r.angle - r.width / 2, r.angle + r.width / 2);
        ctx.closePath();
        ctx.fill();
      }

      // Shockwave Rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.life -= dt;
        if (rg.life <= 0) {
          rings.splice(i, 1);
          continue;
        }
        const t = 1 - rg.life / rg.maxLife;
        const ease = 1 - Math.pow(1 - t, 3);
        rg.r = rg.maxR * ease;
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.92);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = Math.max(1.5, rg.lw * (1 - t * 0.7));
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.96;
        s.vy *= 0.96;
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
      }
      ctx.restore();

      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [meta.primary]);

  const fireUltimateBurst = (primary: string, secondary: string, power = 1.2) => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (!reducedMotion) {
      setShakeSeq((s) => s + 1);
      // Crisp 70ms white-hot impact flash followed by tier-tinted afterglow
      setFlashColor('#ffffff');
      schedule(() => setFlashColor(primary), 70);
      schedule(() => setFlashColor(null), 460);
    }
    fxTriggerRef.current?.(primary, secondary, reducedMotion ? Math.min(power, 0.5) : power);
  };

  const handleOpenChest = () => {
    if (stage !== 'ready') return;
    setStage('spinning');
    arcadeAudio.unlock();
    arcadeAudio.playUltimateImpact('star');

    // Phase A: 360-degree turntable spin frames (0 -> 1 -> 2 -> 3 -> 0 -> 1 -> 2 -> 3 -> 0)
    const spinTimeline: Array<[number, number]> = [
      [0, 0],
      [115, 1],
      [220, 2],
      [315, 3],
      [400, 0],
      [475, 1],
      [545, 2],
      [610, 3],
      [670, 0],
    ];
    for (const [delayMs, f] of spinTimeline) {
      schedule(() => setFrameIdx(f), delayMs);
    }

    // Phase B: Lid bursts open across frames 4 -> 5 -> 6 -> 7 with explosive burst!
    schedule(() => {
      setStage('opening');
      setFrameIdx(4);
    }, 740);
    schedule(() => {
      setFrameIdx(5);
    }, 860);
    schedule(() => {
      setFrameIdx(6);
      fireUltimateBurst(meta.primary, meta.secondary, 1.55);
    }, 980);
    schedule(() => {
      setFrameIdx(7);
    }, 1110);

    // Phase C: Present opened chest + ALL items immediately face-up!
    schedule(() => {
      setStage('dealt');
      setFrameIdx(7);
      const topItem =
        items.find((it) => it.rarity === 'mythic') ||
        items.find((it) => it.rarity === 'legendary');
      if (topItem) {
        arcadeAudio.playUltimateImpact(topItem.rarity === 'mythic' ? 'fire' : 'star');
        setBannerText(
          topItem.rarity === 'mythic'
            ? {
                ko: `신화 장비 강림! ${topItem.nameKo}`,
                en: `MYTHIC AWAKENED! ${topItem.nameEn}`,
              }
            : {
                ko: `전설 장비 획득! ${topItem.nameKo}`,
                en: `LEGENDARY! ${topItem.nameEn}`,
              },
        );
        schedule(() => setBannerText(null), 2000);
      }
    }, 1280);
  };

  const actionsRef = useRef({ handleOpenChest, onDone });
  actionsRef.current = { handleOpenChest, onDone };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'BUTTON' ||
            target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        if (stage === 'ready') actionsRef.current.handleOpenChest();
        else if (stage === 'dealt') actionsRef.current.onDone();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        actionsRef.current.onDone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage]);

  const shakeClass = shakeSeq === 0 ? '' : shakeSeq % 2 === 1 ? 'quest-ult-shake-a' : 'quest-ult-shake-b';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isKo ? `${meta.ko} 개봉 의식` : `${meta.en} Opening Ritual`}
      className={`fixed inset-0 z-[95] flex flex-col items-center justify-center overflow-hidden bg-[#0b0806]/95 p-3 sm:p-6 font-mono text-white ${shakeClass}`}
      data-testid="quest-chest-opening-stage"
    >
      {/* Full-Screen Ultimate Canvas VFX Layer */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 h-full w-full"
      />

      {/* Full-Screen Detonation Flash */}
      {flashColor && (
        <div
          className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle, #ffffff 0%, ${flashColor}cc 38%, transparent 78%)`,
          }}
        />
      )}

      {/* Legendary / Mythic Full-Screen Cut-In Banner */}
      {bannerText && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-14 z-40 flex justify-center px-4"
        >
          <div className="inline-flex items-center gap-2 rounded-sm border-2 border-yellow-300 bg-[#1a0b06]/95 px-6 py-2.5 text-center text-sm font-black tracking-wider text-yellow-200 shadow-[0_0_45px_rgba(250,204,21,0.9)] sm:text-lg">
            <Sparkles className="h-4 w-4 shrink-0 text-yellow-300" aria-hidden="true" />
            <span>{isKo ? bannerText.ko : bannerText.en}</span>
          </div>
        </div>
      )}

      {/* Close Button */}
      <button
        type="button"
        onClick={onDone}
        aria-label={isKo ? '닫기' : 'Close'}
        className="bq-close-btn fixed top-4 right-4 z-40 flex h-11 w-11 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
      >
        <X className="h-5 w-5 stroke-[3]" aria-hidden="true" />
      </button>

      {/* STAGE 1 & 2: Full-Screen Altar Chest -> 360° Sprite Spin & Lid-Open Detonation */}
      {stage !== 'dealt' && (
        <div className="relative z-20 flex flex-col items-center justify-center text-center">
          <div className="mb-8 inline-flex items-center gap-1.5 rounded-sm border border-amber-300/60 bg-black/60 px-4 py-1 text-xs font-black tracking-widest uppercase text-amber-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
            <span>{isKo ? `${meta.ko} 봉인 해방 제단` : `${meta.en} Awakening Altar`}</span>
          </div>

          <button
            type="button"
            onClick={handleOpenChest}
            data-testid="quest-chest-burst-trigger"
            className={`relative flex h-52 w-52 sm:h-60 sm:w-60 cursor-pointer flex-col items-center justify-center rounded-full border-4 border-amber-300/90 bg-radial from-amber-500/35 via-[#1c130a]/90 to-black/95 transition-transform ${
              stage === 'opening'
                ? 'quest-chest-tremble scale-105'
                : stage === 'spinning'
                  ? 'scale-105'
                  : 'quest-chest-float hover:scale-105'
            }`}
            style={{
              boxShadow:
                stage === 'opening'
                  ? `0 0 150px 58px ${meta.primary}`
                  : stage === 'spinning'
                    ? `0 0 100px 32px ${meta.primary}`
                    : `0 0 65px 18px rgba(250, 204, 21, 0.45)`,
            }}
          >
            <div
              className="quest-rays-spin pointer-events-none absolute -inset-8 rounded-full opacity-55"
              style={{
                background: `conic-gradient(from 0deg, transparent, ${meta.primary}, transparent, ${meta.secondary}, transparent)`,
              }}
            />
            {/* AAA Rotating Ancient Magic Rune SVG Circle */}
            <svg
              viewBox="0 0 220 220"
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-10 h-[calc(100%+5rem)] w-[calc(100%+5rem)] ${
                stage !== 'ready' ? 'animate-spin' : 'quest-rays-spin'
              } transition-transform duration-500`}
              style={{ animationDuration: stage === 'opening' ? '0.9s' : stage === 'spinning' ? '1.8s' : '16s' }}
            >
              <circle
                cx="110"
                cy="110"
                r="102"
                fill="none"
                stroke={meta.primary}
                strokeWidth="1.5"
                strokeDasharray="6 6"
                opacity="0.72"
              />
              <circle
                cx="110"
                cy="110"
                r="88"
                fill="none"
                stroke={meta.secondary}
                strokeWidth="1.2"
                strokeDasharray="16 8"
                opacity="0.55"
              />
              <polygon
                points="110,12 195,158 25,158"
                fill="none"
                stroke={meta.primary}
                strokeWidth="1"
                opacity="0.32"
              />
              <polygon
                points="110,208 25,62 195,62"
                fill="none"
                stroke={meta.secondary}
                strokeWidth="1"
                opacity="0.32"
              />
            </svg>
            <div className="relative z-10">
              <ChestSpriteFrame
                tier={tier}
                frame={frameIdx}
                size={168}
                spriteReady={spriteReady}
              />
            </div>
            <span className="relative z-10 mt-1 rounded-sm border border-amber-300 bg-[#1c1917]/95 px-3 py-0.5 text-xs font-black text-amber-200">
              {isKo ? meta.ko : meta.en}
            </span>
          </button>

          <p className="mt-7 px-4 text-center text-sm font-black text-amber-100 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
            {stage === 'spinning' ? (
              isKo ? '상자가 고속 회전하며 봉인을 풀고 있습니다!' : 'CHEST SPINNING — UNLOCKING SEAL!'
            ) : stage === 'opening' ? (
              isKo ? '뚜껑이 열리며 고대 보물이 폭발합니다!!' : 'TREASURE BURSTING OPEN!!'
            ) : (
              <>
                <span className="sm:hidden">
                  {isKo ? '보물상자를 터치해 개봉하세요!' : 'Tap the chest to open!'}
                </span>
                <span className="hidden sm:inline">
                  {isKo ? '상자를 클릭(또는 스페이스바)해 개봉하세요!' : 'Click the chest (or press Space) to open!'}
                </span>
              </>
            )}
          </p>
        </div>
      )}

      {/* STAGE 3: Opened Chest Sprite + ALL Items Immediately Revealed Face-Up! */}
      {stage === 'dealt' && (
        <div className="relative z-20 flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-y-auto overscroll-contain px-1">
          <div className="mb-3 flex flex-col items-center justify-center gap-1 text-center">
            <div className="quest-chest-float mb-1">
              <ChestSpriteFrame
                tier={tier}
                frame={7}
                size={112}
                spriteReady={spriteReady}
              />
            </div>
            <h2 className="bq-text-gold flex items-center justify-center gap-2 text-lg font-black sm:text-2xl">
              <Sparkles className="h-5 w-5 text-amber-300" aria-hidden="true" />
              {isKo ? `${meta.ko} 개봉! 획득 전리품 (${items.length}개)` : `${meta.en} Opened! (${items.length} Items)`}
            </h2>
            <p className="text-xs font-bold text-amber-100/90">
              {isKo
                ? '디아블로 II 전리품이 D2 가방에 즉시 지급되었습니다!'
                : 'All Diablo II spoils have been added to your D2 Bag!'}
            </p>
          </div>

          <div
            className="mx-auto flex w-full flex-wrap items-stretch justify-center gap-3"
            data-testid="quest-chest-loot-grid"
          >
            {items.map((item, idx) => {
              const isHighRarity = item.rarity === 'legendary' || item.rarity === 'mythic';
              const hex = RARITY_HEX[item.rarity] || RARITY_HEX.common;
              const rc = RARITY_COLORS[item.rarity];
              return (
                <div
                  key={item.uid}
                  data-testid={`quest-chest-card-${idx}`}
                  data-chest-item-revealed="true"
                  aria-label={`${isKo ? item.nameKo : item.nameEn} (${rc?.[lang] ?? item.rarity}, Lv.${item.level})`}
                  className="relative flex min-h-[192px] w-[calc(50%-0.375rem)] max-w-[208px] flex-col items-center justify-between overflow-hidden rounded-sm border-2 bg-[#ddd7c2] p-3 text-center text-[#231f1a] sm:w-[196px] md:w-[204px]"
                  style={{
                    borderColor: hex,
                    boxShadow: isHighRarity ? `0 0 34px ${hex}` : `0 0 16px ${hex}66`,
                  }}
                >
                  {isHighRarity && (
                    <div
                      className="quest-rays-spin pointer-events-none absolute -inset-10 opacity-30"
                      style={{
                        background: `conic-gradient(from 0deg, transparent, ${hex}, transparent, ${hex}, transparent)`,
                      }}
                    />
                  )}
                  <div className="relative z-10 flex w-full items-center justify-between gap-1">
                    <span
                      className="rounded-sm px-1.5 py-0.5 text-[9px] font-black uppercase text-white"
                      style={{ backgroundColor: hex }}
                    >
                      {rc?.[lang] ?? item.rarity}
                    </span>
                    <span className="text-[10px] font-black text-[#4a4134]">
                      {isKo ? EQUIP_SLOT_LABELS[item.slot].ko : EQUIP_SLOT_LABELS[item.slot].en}
                    </span>
                  </div>

                  {/* Actual Acquired Item Artwork */}
                  <div className="relative z-10 my-1.5 flex items-center justify-center">
                    <QuestItemArt item={item} size="lg" />
                  </div>

                  <div className="relative z-10 w-full">
                    <div className="truncate text-xs font-black text-[#231f1a]">
                      {isKo ? item.nameKo : item.nameEn}
                    </div>
                    <div className="mt-1 border-t border-[#b5ad94] pt-1 text-[10px] font-black text-[#4a4134] tabular-nums">
                      {formatStatLabel(item.baseStat.stat, item.baseStat.value, lang)} · Lv.{item.level}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={onDone}
              data-testid="quest-chest-finish-btn"
              className="bq-btn-red flex min-h-[48px] items-center gap-2 px-8 py-2.5 text-sm font-black text-white shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              {isKo ? '가방 수령 완료' : 'Collect to Bag'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
