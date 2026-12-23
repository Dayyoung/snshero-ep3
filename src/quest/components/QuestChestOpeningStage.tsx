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

export const QuestChestOpeningStage: React.FC<QuestChestOpeningStageProps> = ({
  lang,
  tier,
  items,
  onDone,
}) => {
  const isKo = lang === 'ko';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxTriggerRef = useRef<((primaryHex: string, secondaryHex: string, power: number) => void) | null>(null);

  const [stage, setStage] = useState<'ready' | 'bursting' | 'dealt'>('ready');
  const [revealed, setRevealed] = useState<boolean[]>(() => items.map(() => false));
  const revealedRef = useRef<boolean[]>(items.map(() => false));
  const timersRef = useRef<Set<number>>(new Set());
  const [shakeSeq, setShakeSeq] = useState(0);
  const [flashColor, setFlashColor] = useState<string | null>(null);
  const [bannerText, setBannerText] = useState<{ ko: string; en: string } | null>(null);
  const [ringIdx, setRingIdx] = useState<number | null>(null);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
  };

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current.clear();
    };
  }, []);

  const meta = TIER_META[tier];
  const allRevealed = revealed.length > 0 && revealed.every(Boolean);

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
    setStage('bursting');
    arcadeAudio.unlock();
    arcadeAudio.playUltimateImpact('star');

    // 0.65s Implosion Charge & Detonation -> Impact Flash -> Dealt Cards!
    schedule(() => {
      fireUltimateBurst(meta.primary, meta.secondary, 1.45);
    }, 650);
    schedule(() => {
      setStage('dealt');
    }, 1020);
  };

  const revealCardAt = (idx: number) => {
    if (stage !== 'dealt' || revealedRef.current[idx]) return;
    revealedRef.current[idx] = true;
    const item = items[idx];
    setRevealed((prev) => prev.map((v, i) => (i === idx ? true : v)));
    setRingIdx(idx);
    if (item && (item.rarity === 'legendary' || item.rarity === 'mythic')) {
      arcadeAudio.unlock();
      arcadeAudio.playUltimateImpact(item.rarity === 'mythic' ? 'fire' : 'star');
      fireUltimateBurst(RARITY_HEX[item.rarity], '#fef08a', item.rarity === 'mythic' ? 1.45 : 1.1);
      setBannerText(
        item.rarity === 'mythic'
          ? {
              ko: `신화 장비 강림! ${item.nameKo}`,
              en: `MYTHIC AWAKENED! ${item.nameEn}`,
            }
          : {
              ko: `전설 장비 획득! ${item.nameKo}`,
              en: `LEGENDARY! ${item.nameEn}`,
            },
      );
      schedule(() => setBannerText(null), 1700);
    } else if (item) {
      fxTriggerRef.current?.(RARITY_HEX[item.rarity], '#ffffff', 0.55);
    }
    schedule(() => setRingIdx((cur) => (cur === idx ? null : cur)), 560);
  };

  const revealAll = () => {
    if (stage !== 'dealt') return;
    items.forEach((_, idx) => {
      if (revealedRef.current[idx]) return;
      schedule(() => {
        revealCardAt(idx);
      }, idx * 145);
    });
  };

  const actionsRef = useRef({ handleOpenChest, revealAll, onDone });
  actionsRef.current = { handleOpenChest, revealAll, onDone };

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
        else if (stage === 'dealt' && !allRevealed) actionsRef.current.revealAll();
        else if (allRevealed) actionsRef.current.onDone();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        actionsRef.current.onDone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, allRevealed]);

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

      {/* STAGE 1 & 2: Full-Screen Altar Chest -> Ultimate Charge & Detonation */}
      {stage !== 'dealt' && (
        <div className="relative z-20 flex flex-col items-center justify-center text-center">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-sm border border-amber-300/60 bg-black/60 px-4 py-1 text-xs font-black tracking-widest uppercase text-amber-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
            <span>{isKo ? `${meta.ko} 봉인 해방 제단` : `${meta.en} Awakening Altar`}</span>
          </div>

          <button
            type="button"
            onClick={handleOpenChest}
            data-testid="quest-chest-burst-trigger"
            className={`relative flex h-48 w-48 sm:h-56 sm:w-56 cursor-pointer flex-col items-center justify-center rounded-full border-4 border-amber-300/90 bg-radial from-amber-500/35 via-[#1c130a]/90 to-black/95 transition-transform ${
              stage === 'bursting' ? 'quest-chest-tremble' : 'quest-chest-float hover:scale-105'
            }`}
            style={{
              boxShadow:
                stage === 'bursting'
                  ? `0 0 140px 52px ${meta.primary}`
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
                stage === 'bursting' ? 'scale-90 animate-spin' : 'quest-rays-spin'
              } transition-transform duration-500`}
              style={{ animationDuration: stage === 'bursting' ? '1.1s' : '16s' }}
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
              <QuestChestArt tier={tier} size={142} />
            </div>
            <span className="relative z-10 mt-2 rounded-sm border border-amber-300 bg-[#1c1917]/95 px-3 py-0.5 text-xs font-black text-amber-200">
              {isKo ? meta.ko : meta.en}
            </span>
          </button>

          <p className="mt-6 text-sm font-black text-amber-100 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
            {stage === 'bursting'
              ? (isKo ? '엄청난 마력이 폭발합니다!!' : 'MASSIVE ARCANE ENERGY UNLEASHED!!')
              : (isKo ? '상자를 클릭(또는 스페이스바)해 봉인을 폭발시키세요!' : 'Click the chest (or press Space) to unleash!')}
          </p>
        </div>
      )}

      {/* STAGE 3: Full-Screen Revealed Loot Cards with REAL Item Artwork (QuestItemArt) */}
      {stage === 'dealt' && (
        <div className="relative z-20 flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-y-auto overscroll-contain px-1">
          <div className="mb-4 flex flex-col items-center justify-center gap-2 text-center">
            <div>
              <h2 className="bq-text-gold flex items-center justify-center gap-2 text-lg font-black sm:text-2xl">
                <Sparkles className="h-5 w-5 text-amber-300" aria-hidden="true" />
                {isKo ? `${meta.ko} 획득 전리품 (${items.length}개)` : `${meta.en} Spoils (${items.length})`}
              </h2>
              <p className="mt-0.5 text-xs font-bold text-amber-100/85">
                {allRevealed
                  ? (isKo ? '모든 장비가 인벤토리에 안전하게 지급되었습니다!' : 'All equipment has been delivered to your inventory!')
                  : (isKo ? '각 카드를 터치해 실제 획득한 장비 이미지를 확인하세요!' : 'Tap each card to reveal your actual acquired gear!')}
              </p>
            </div>
            {!allRevealed && (
              <button
                type="button"
                onClick={revealAll}
                data-testid="quest-chest-reveal-all-btn"
                className="bq-btn-stone mt-1 min-h-[46px] px-6 py-2 text-xs font-black text-white"
              >
                {isKo ? '모두 공개' : 'Reveal All'}
              </button>
            )}
          </div>

          <div
            className="mx-auto flex w-full flex-wrap items-stretch justify-center gap-3"
            data-testid="quest-chest-loot-grid"
          >
            {items.map((item, idx) => {
              const isOpen = revealed[idx];
              const isHighRarity = item.rarity === 'legendary' || item.rarity === 'mythic';
              const hex = RARITY_HEX[item.rarity] || RARITY_HEX.common;
              const rc = RARITY_COLORS[item.rarity];
              return (
                <button
                  key={item.uid}
                  type="button"
                  onClick={() => revealCardAt(idx)}
                  data-testid={`quest-chest-card-${idx}`}
                  aria-expanded={isOpen}
                  aria-label={
                    isOpen
                      ? `${isKo ? item.nameKo : item.nameEn} (${rc?.[lang] ?? item.rarity}, Lv.${item.level})`
                      : isKo
                        ? `${idx + 1}번 전리품 카드 공개하기`
                        : `Reveal loot card ${idx + 1}`
                  }
                  className="group relative min-h-[196px] w-[calc(50%-0.375rem)] max-w-[208px] cursor-pointer rounded-sm text-left [perspective:1150px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:w-[196px] md:w-[204px]"
                >
                  {ringIdx === idx && (
                    <span
                      className="quest-flip-ring pointer-events-none absolute inset-0 z-20 rounded-sm border-4"
                      style={{ borderColor: hex }}
                    />
                  )}

                  <div
                    className="relative h-full w-full transition-transform duration-500 motion-reduce:transition-none [transform-style:preserve-3d]"
                    style={{
                      transform: isOpen ? 'rotateY(180deg) translateY(-6px)' : 'rotateY(0deg)',
                    }}
                  >
                    {/* Pre-flip Rarity Light Pillar Halo */}
                    {!isOpen && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-4 -top-4 bottom-2 rounded-sm opacity-45 blur-md"
                        style={{
                          background: `linear-gradient(to top, ${hex}aa 0%, transparent 90%)`,
                        }}
                      />
                    )}
                    {/* Card Back with Rarity Preview Aura */}
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center rounded-sm border-2 border-amber-300/80 bg-gradient-to-b from-[#2f2317] to-[#17110b] p-3 text-center [backface-visibility:hidden] transition-transform group-hover:scale-[1.03]"
                      style={{ boxShadow: `0 0 26px ${hex}88` }}
                    >
                      <QuestChestArt tier={tier} size={44} />
                      <span className="mt-2.5 text-xs font-black text-amber-200">
                        {isKo ? '터치하여 공개' : 'TAP TO REVEAL'}
                      </span>
                    </div>

                    {/* Card Front: ACTUAL ACQUIRED ITEM ARTWORK (QuestItemArt) */}
                    <div
                      className="relative flex h-full min-h-[192px] flex-col items-center justify-between overflow-hidden rounded-sm border-2 bg-[#ddd7c2] p-3 text-center text-[#231f1a] [backface-visibility:hidden] [transform:rotateY(180deg)]"
                      style={{
                        borderColor: hex,
                        boxShadow: isHighRarity ? `0 0 34px ${hex}` : `0 0 14px ${hex}55`,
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
                  </div>
                </button>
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
              {isKo ? '인벤토리 수령 완료' : 'Collect to Inventory'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
