import React, { useEffect, useRef } from 'react';
import { getDiaUiVfxImage } from '../../dia/diaUiVfxAssets';
import type { QuestLang } from '../types';

interface WhirlwindTransitionOverlayProps {
  lang: QuestLang;
  title: string;
  onComplete: () => void;
}

export const WhirlwindTransitionOverlay: React.FC<WhirlwindTransitionOverlayProps> = ({
  lang,
  title,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let viewW = 1;
    let viewH = 1;
    const resize = () => {
      const parent = canvas.parentElement;
      const w = Math.max(1, Math.round(parent?.clientWidth || canvas.clientWidth || window.innerWidth));
      const h = Math.max(1, Math.round(parent?.clientHeight || canvas.clientHeight || window.innerHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = w;
      viewH = h;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const start = performance.now();
    const duration = reducedMotion ? 450 : 1050;
    let raf = 0;

    // Seeded stardust particles streaming inward toward the dimensional rift
    const embers = Array.from({ length: 36 }, (_, i) => ({
      angle: (i / 36) * Math.PI * 2 + (i % 3) * 0.25,
      distMult: 0.35 + ((i * 37) % 100) / 100,
      size: 1.5 + (i % 3) * 0.9,
      gold: i % 2 === 0,
    }));

    const draw = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      if (p >= 1) {
        if (!completedRef.current) {
          completedRef.current = true;
          onCompleteRef.current();
        }
        return;
      }
      if (document.hidden) {
        raf = requestAnimationFrame(draw);
        return;
      }
      const motionP = reducedMotion ? 0.35 : p;
      const easeOut = 1 - Math.pow(1 - motionP, 2.2);
      const w = viewW;
      const h = viewH;
      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.hypot(cx, cy) * 1.15;

      ctx.clearRect(0, 0, w, h);

      // Deep midnight-obsidian dimensional vignette backdrop
      const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, maxR);
      bg.addColorStop(0, `rgba(14, 24, 46, ${(0.72 + p * 0.25).toFixed(2)})`);
      bg.addColorStop(0.45, `rgba(7, 10, 20, ${(0.82 + p * 0.16).toFixed(2)})`);
      bg.addColorStop(1, `rgba(2, 4, 10, ${(0.9 + p * 0.1).toFixed(2)})`);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(cx, cy);

      // Bespoke Google Flow Nano Banana 3 Celestial Astrolabe Dimensional Rift Ring
      const outerR = Math.min(w, h) * (0.42 - easeOut * 0.14);
      const coreR = Math.min(w, h) * (0.13 + Math.sin(p * Math.PI) * 0.04);
      const astrolabeImg = getDiaUiVfxImage('vfx_rift_astrolabe');
      if (astrolabeImg) {
        const ringDia = Math.min(w, h) * (0.86 - easeOut * 0.18);
        ctx.save();
        ctx.rotate(motionP * 0.85);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(0.95, 0.35 + Math.sin(p * Math.PI) * 0.65);
        ctx.drawImage(astrolabeImg, -ringDia * 0.5, -ringDia * 0.5, ringDia, ringDia);
        ctx.restore();

        ctx.save();
        ctx.rotate(-motionP * 1.35);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(0.45, 0.12 + Math.sin(p * Math.PI) * 0.32);
        const innerDia = ringDia * 0.62;
        ctx.drawImage(astrolabeImg, -innerDia * 0.5, -innerDia * 0.5, innerDia, innerDia);
        ctx.restore();
      } else {
        const midR = Math.min(w, h) * (0.28 - easeOut * 0.08);
        const drawSegmentedArc = (r: number, segs: number, rot: number, color: string, width: number) => {
          ctx.save();
          ctx.rotate(rot);
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          const arcSpan = (Math.PI * 2) / segs;
          for (let i = 0; i < segs; i++) {
            ctx.beginPath();
            ctx.arc(0, 0, Math.max(8, r), i * arcSpan, i * arcSpan + arcSpan * 0.62);
            ctx.stroke();
          }
          ctx.restore();
        };
        drawSegmentedArc(outerR, 6, motionP * 1.35, 'rgba(217, 170, 56, 0.42)', 2.0);
        drawSegmentedArc(midR, 4, -motionP * 1.9, 'rgba(56, 189, 248, 0.45)', 2.0);
        drawSegmentedArc(coreR, 3, motionP * 2.4, 'rgba(253, 224, 130, 0.48)', 2.2);
      }

      // Soft starlight dust converging into the center rift
      for (const em of embers) {
        const travel = 1 - ((motionP * 1.15 + em.distMult) % 1);
        const r = maxR * 0.65 * travel;
        const ang = em.angle + (1 - travel) * 0.9;
        const ex = Math.cos(ang) * r;
        const ey = Math.sin(ang) * r;
        ctx.fillStyle = em.gold
          ? `rgba(253, 224, 130, ${(0.52 * Math.sin(travel * Math.PI)).toFixed(2)})`
          : `rgba(125, 211, 252, ${(0.55 * Math.sin(travel * Math.PI)).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, em.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Calm sapphire-gold mist core glow (no harsh white glare)
      const coreGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(24, coreR * 1.45));
      coreGlow.addColorStop(0, 'rgba(147, 197, 253, 0.30)');
      coreGlow.addColorStop(0.5, 'rgba(251, 191, 36, 0.12)');
      coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(24, coreR * 1.45), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Smooth midnight-obsidian veil & subtle muted gold ring shimmer (zero blinding white flash)
      if (p > 0.72) {
        const cleaveP = (p - 0.72) / 0.28;
        ctx.save();
        ctx.strokeStyle = `rgba(217, 170, 56, ${((1 - cleaveP) * 0.28).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, coreR * (1 + cleaveP * 1.8), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(7, 10, 18, ${(cleaveP * 0.94).toFixed(2)})`;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    const fallbackTimer = window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current();
      }
    }, duration + 180);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const cleanTitle = title
    .replace(/^\[[^\]]+\]\s*/gi, '')
    .replace(/필드\s*타워\s*소탕전/gi, '필드 소탕전')
    .replace(/Field\s*Tower\s*Skirmish/gi, 'Field Skirmish')
    .trim();
  const isSkirmish = /소탕전|skirmish/i.test(cleanTitle);
  const bannerLabel = isSkirmish
    ? cleanTitle
    : lang === 'ko'
      ? `보스 조우 · ${cleanTitle}`
      : `BOSS ENCOUNTER · ${cleanTitle}`;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="whirlwind-transition-overlay"
      className="fixed inset-0 z-[70] flex items-center justify-center pointer-events-auto"
    >
      <canvas ref={canvasRef} aria-hidden="true" className="block h-full w-full" />
      <div className="pointer-events-none absolute inset-x-4 text-center font-mono">
        <div className="inline-block rounded-sm border border-[#9c7432] bg-[#faf7f0]/95 px-4 py-2 text-xs font-black tracking-widest text-[#241c17] uppercase shadow-[0_12px_28px_rgba(36,28,23,0.34),inset_0_0_0_1px_#ded3c7] sm:text-sm">
          {bannerLabel}
        </div>
      </div>
    </div>
  );
};
