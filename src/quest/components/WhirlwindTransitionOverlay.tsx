import React, { useEffect, useRef } from 'react';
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

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const start = performance.now();
    const duration = 1050;
    let raf = 0;

    const draw = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.hypot(cx, cy) * 1.2;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = `rgba(6, 9, 18, ${(0.35 + p * 0.65).toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);

      // Final Fantasy style swirling whirlwind spiral arms
      const arms = 10;
      const spin = p * Math.PI * 6;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(spin);
      for (let i = 0; i < arms; i++) {
        const baseAng = (i / arms) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const r = maxR * (0.3 + p * 0.9);
        const a1 = baseAng;
        const a2 = baseAng + 0.35 + p * 0.55;
        ctx.quadraticCurveTo(
          Math.cos(a1 + 0.45) * r * 0.55,
          Math.sin(a1 + 0.45) * r * 0.55,
          Math.cos(a2) * r,
          Math.sin(a2) * r,
        );
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(186, 230, 253, 0.78)' : 'rgba(250, 204, 21, 0.65)';
        ctx.lineWidth = Math.max(2, 10 * (1 - p * 0.4));
        ctx.stroke();
      }

      // Concentric vortex rings
      for (let ring = 1; ring <= 4; ring++) {
        const rr = maxR * ((ring * 0.22 + p * 0.8) % 1);
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.55 - p * 0.3).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      if (p > 0.78) {
        const flashAlpha = ((p - 0.78) / 0.22) * 0.9;
        ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(2)})`;
        ctx.fillRect(0, 0, w, h);
      }

      if (p < 1) {
        raf = requestAnimationFrame(draw);
      } else if (!completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current();
      }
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

  return (
    <div
      data-testid="whirlwind-transition-overlay"
      className="fixed inset-0 z-[70] flex items-center justify-center pointer-events-auto"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute inset-x-4 text-center font-mono">
        <div className="inline-block border border-amber-300/80 bg-[#0b101d]/90 px-4 py-2 text-xs font-black tracking-widest text-amber-200 uppercase shadow-2xl sm:text-sm">
          {lang === 'ko' ? `보스 조우 · ${title}` : `BOSS ENCOUNTER · ${title}`}
        </div>
      </div>
    </div>
  );
};
