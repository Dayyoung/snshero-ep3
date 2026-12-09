import React, { useEffect, useRef } from 'react';
import type { QuestLang } from '../types';
import { arcadeAudio } from '../standalone/arcadeAudio';

export type QuestUltimateKind =
  | 'kadan_ice'
  | 'silia_wind'
  | 'ignis_flame'
  | 'grimli_whirl'
  | 'star_surge';

export interface QuestUltimateEvent {
  seq: number;
  kind: QuestUltimateKind;
  customTitleKo?: string;
  customTitleEn?: string;
  customEffectKo?: string;
  customEffectEn?: string;
}

interface UltimatePreset {
  heroKo: string;
  heroEn: string;
  titleKo: string;
  titleEn: string;
  quoteKo: string;
  quoteEn: string;
  effectKo: string;
  effectEn: string;
  portraitUrl: string;
  element: 'ice' | 'wind' | 'fire' | 'iron' | 'star';
  primaryHex: string;
  secondaryHex: string;
  bgGradient: string;
  borderClass: string;
  badgeClass: string;
  glowShadow: string;
  icon: string;
}

const ULTIMATE_PRESETS: Record<QuestUltimateKind, UltimatePreset> = {
  kadan_ice: {
    heroKo: '카단',
    heroEn: 'KADAN',
    titleKo: '절대영도 대눈보라',
    titleEn: 'GLACIAL BLIZZARD',
    quoteKo: '카단의 기세 해방! 혹한의 눈보라로 전장을 얼려버려라!!',
    quoteEn: "Kadan's Spirit Unleashed! Freeze the battlefield in Glacial Blizzard!!",
    effectKo: '❄️ 화면 전체 빙결 폭풍 · 광역 극딜 & 55% 둔화',
    effectEn: '❄️ Full-Screen Frost Storm · Massive AoE & 55% Chill',
    portraitUrl: '/hs-assets/bosses/kadan_upper.webp',
    element: 'ice',
    primaryHex: '#38bdf8',
    secondaryHex: '#e0f2fe',
    bgGradient: 'linear-gradient(102deg, rgba(4,24,48,0.96) 0%, rgba(7,48,86,0.92) 52%, rgba(2,14,32,0.96) 100%)',
    borderClass: 'border-cyan-300',
    badgeClass: 'from-sky-500 to-cyan-600 border-cyan-100',
    glowShadow: '0 0 60px rgba(56,189,248,0.85), inset 0 0 36px rgba(186,230,253,0.35)',
    icon: '❄️',
  },
  silia_wind: {
    heroKo: '실리아',
    heroEn: 'SILIA',
    titleKo: '녹풍 대폭풍 참격',
    titleEn: 'EMERALD GALE TEMPEST',
    quoteKo: '바람의 정령이여, 모든 적을 베어가르는 폭풍이 되어라!!',
    quoteEn: 'Spirits of the Gale, tear through every enemy as an Emerald Tempest!!',
    effectKo: '🌪 화면 전체 회오리 참격 · 전장 광역 초고화력',
    effectEn: '🌪 Full-Screen Cyclone Slash · Sweeping AoE Burst',
    portraitUrl: '/hs-assets/upper-hd/062_Celia.webp',
    element: 'wind',
    primaryHex: '#2dd4bf',
    secondaryHex: '#a7f3d0',
    bgGradient: 'linear-gradient(102deg, rgba(4,34,26,0.96) 0%, rgba(6,68,52,0.92) 52%, rgba(2,22,18,0.96) 100%)',
    borderClass: 'border-emerald-300',
    badgeClass: 'from-emerald-500 to-teal-600 border-emerald-100',
    glowShadow: '0 0 60px rgba(45,212,191,0.85), inset 0 0 36px rgba(167,243,208,0.35)',
    icon: '🌪',
  },
  ignis_flame: {
    heroKo: '이그니스',
    heroEn: 'IGNIS',
    titleKo: '백색화염 메테오 심판',
    titleEn: 'WHITE FLAME JUDGMENT',
    quoteKo: '태양보다 뜨거운 백색화염이여, 어둠을 남김없이 태워라!!',
    quoteEn: 'White Flame hotter than the sun, incinerate all darkness!!',
    effectKo: '🔥 화면 전체 백색화염 작렬 · 광역 폭발 & 6초 극화상',
    effectEn: '🔥 Full-Screen White Flame Nova · AoE Blast & 6s Burn',
    portraitUrl: '/hs-assets/upper-hd/011_Ignis.webp',
    element: 'fire',
    primaryHex: '#fb923c',
    secondaryHex: '#fef08a',
    bgGradient: 'linear-gradient(102deg, rgba(48,12,6,0.96) 0%, rgba(92,26,8,0.92) 52%, rgba(30,8,4,0.96) 100%)',
    borderClass: 'border-amber-300',
    badgeClass: 'from-orange-500 to-red-600 border-amber-100',
    glowShadow: '0 0 60px rgba(251,146,60,0.9), inset 0 0 36px rgba(254,240,138,0.38)',
    icon: '🔥',
  },
  grimli_whirl: {
    heroKo: '그림리',
    heroEn: 'GRIMLI',
    titleKo: '흑철 천둥 대지분쇄',
    titleEn: 'IRON THUNDER CLEAVE',
    quoteKo: '대지가 갈라질 때까지! 내 강철 도끼의 일격을 받아라!!',
    quoteEn: 'Shatter the earth! Taste the wrath of my Iron Thunder Axe!!',
    effectKo: '⚡ 화면 전체 지진 낙뢰 · 광역 분쇄 충격파',
    effectEn: '⚡ Full-Screen Seismic Lightning · Shattering Shockwave',
    portraitUrl: '/hs-assets/upper-hd/074_Grimli.webp',
    element: 'iron',
    primaryHex: '#c084fc',
    secondaryHex: '#fde047',
    bgGradient: 'linear-gradient(102deg, rgba(28,10,48,0.96) 0%, rgba(58,20,86,0.92) 52%, rgba(18,8,32,0.96) 100%)',
    borderClass: 'border-purple-300',
    badgeClass: 'from-purple-600 to-amber-600 border-purple-100',
    glowShadow: '0 0 60px rgba(192,132,252,0.85), inset 0 0 36px rgba(253,224,71,0.32)',
    icon: '⚡',
  },
  star_surge: {
    heroKo: '성진 각성',
    heroEn: 'STARLIGHT',
    titleKo: '창성 성진 대폭발',
    titleEn: 'STARLIGHT OVERDRIVE',
    quoteKo: '별빛의 힘을 모아 전장을 뒤흔드는 결정타를 내린다!!',
    quoteEn: 'Channel the stars and shatter the battlefield!!',
    effectKo: '✨ 전장 성진 충격파 · 전투력 극대화 각성',
    effectEn: '✨ Full-Screen Starlight Nova · Maximum Battle Surge',
    portraitUrl: '/hs-assets/bosses/kadan_upper.webp',
    element: 'star',
    primaryHex: '#facc15',
    secondaryHex: '#fef9c3',
    bgGradient: 'linear-gradient(102deg, rgba(38,24,4,0.96) 0%, rgba(74,44,8,0.92) 52%, rgba(24,14,4,0.96) 100%)',
    borderClass: 'border-yellow-300',
    badgeClass: 'from-amber-500 to-yellow-600 border-yellow-100',
    glowShadow: '0 0 60px rgba(250,204,21,0.88), inset 0 0 36px rgba(254,249,195,0.35)',
    icon: '✨',
  },
};

export function mapSkillIdToUltimateKind(skillId: string): QuestUltimateKind {
  if (skillId === 'skill_celia_gale') return 'silia_wind';
  if (skillId === 'skill_ignis_meteor' || skillId === 'skill_ember_wave') return 'ignis_flame';
  if (skillId === 'skill_grimli_whirl' || skillId === 'skill_thunder_chain') return 'grimli_whirl';
  if (skillId === 'skill_frost_seal') return 'kadan_ice';
  if (skillId === 'skill_star_beam') return 'star_surge';
  return 'kadan_ice';
}

export function mapHeroIdToUltimateKind(heroId?: string): QuestUltimateKind {
  if (heroId === 'celia') return 'silia_wind';
  if (heroId === 'ignis') return 'ignis_flame';
  if (heroId === 'grimli') return 'grimli_whirl';
  return 'kadan_ice';
}

interface QuestUltimateFxOverlayProps {
  event: QuestUltimateEvent | null;
  lang: QuestLang;
  onDone: () => void;
}

export const QuestUltimateFxOverlay: React.FC<QuestUltimateFxOverlayProps> = ({
  event,
  lang,
  onDone,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const isKo = lang === 'ko';

  useEffect(() => {
    if (!event) return;
    const preset = ULTIMATE_PRESETS[event.kind];
    arcadeAudio.unlock();
    arcadeAudio.playUltimateImpact(preset.element);

    const canvas = canvasRef.current;
    let rafId = 0;
    const durationMs = 1650;
    const startMs = performance.now();

    interface StormParticle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      len: number;
      alpha: number;
      color: string;
    }

    const W0 = canvas?.parentElement?.clientWidth || canvas?.clientWidth || window.innerWidth || 1280;
    const H0 = canvas?.parentElement?.clientHeight || canvas?.clientHeight || window.innerHeight || 800;
    const particles: StormParticle[] = Array.from({ length: 85 }, () => {
      const isSecondary = Math.random() < 0.45;
      const color = isSecondary ? preset.secondaryHex : preset.primaryHex;
      if (preset.element === 'ice') {
        return {
          x: Math.random() * W0 * 1.3,
          y: Math.random() * H0,
          vx: -950 - Math.random() * 900,
          vy: 380 + Math.random() * 480,
          size: 3 + Math.random() * 6,
          len: 36 + Math.random() * 64,
          alpha: 0.55 + Math.random() * 0.45,
          color,
        };
      }
      if (preset.element === 'wind') {
        return {
          x: -Math.random() * W0 * 0.4,
          y: Math.random() * H0,
          vx: 1200 + Math.random() * 1100,
          vy: -260 + (Math.random() - 0.5) * 420,
          size: 3 + Math.random() * 5,
          len: 75 + Math.random() * 120,
          alpha: 0.5 + Math.random() * 0.5,
          color,
        };
      }
      if (preset.element === 'fire') {
        return {
          x: Math.random() * W0,
          y: H0 + Math.random() * H0 * 0.35,
          vx: (Math.random() - 0.5) * 340,
          vy: -760 - Math.random() * 880,
          size: 4 + Math.random() * 8,
          len: 32 + Math.random() * 55,
          alpha: 0.6 + Math.random() * 0.4,
          color,
        };
      }
      // iron / star radial explosion
      const ang = Math.random() * Math.PI * 2;
      const spd = 650 + Math.random() * 1100;
      return {
        x: W0 * 0.5,
        y: H0 * 0.5,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 6,
        len: 44 + Math.random() * 82,
        alpha: 0.65 + Math.random() * 0.35,
        color,
      };
    });

    let lastMs = startMs;
    const render = (now: number) => {
      const elapsed = now - startMs;
      const progress = Math.min(1, elapsed / durationMs);
      const dt = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;

      if (canvas) {
        const W = Math.max(1, Math.round(canvas.parentElement?.clientWidth || canvas.clientWidth || window.innerWidth || 1280));
        const H = Math.max(1, Math.round(canvas.parentElement?.clientHeight || canvas.clientHeight || window.innerHeight || 800));
        if (canvas.width !== W || canvas.height !== H) {
          canvas.width = W;
          canvas.height = H;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, W, H);
          const fadeOut = progress > 0.72 ? Math.max(0, 1 - (progress - 0.72) / 0.28) : 1;

          // 1. Full-screen elemental vignette & initial blinding impact flash
          const flashAlpha = Math.max(0, 1 - elapsed / 220) * 0.62;
          if (flashAlpha > 0.01) {
            ctx.fillStyle = preset.secondaryHex;
            ctx.globalAlpha = flashAlpha;
            ctx.fillRect(0, 0, W, H);
          }

          ctx.globalAlpha = 0.48 * fadeOut;
          const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.14, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
          vig.addColorStop(0, 'rgba(0,0,0,0)');
          vig.addColorStop(0.62, `${preset.primaryHex}55`);
          vig.addColorStop(1, `${preset.primaryHex}cc`);
          ctx.fillStyle = vig;
          ctx.fillRect(0, 0, W, H);

          // 2. Expanding Dual Elemental Shockwave Rings covering whole screen
          for (let rIdx = 0; rIdx < 2; rIdx++) {
            const rp = Math.min(1, Math.max(0, (progress - rIdx * 0.1) * 1.45));
            if (rp > 0 && rp < 1) {
              const rad = rp * Math.hypot(W, H) * 0.72;
              ctx.save();
              ctx.globalAlpha = (1 - rp) * 0.85 * fadeOut;
              ctx.strokeStyle = rIdx === 0 ? preset.secondaryHex : preset.primaryHex;
              ctx.lineWidth = Math.max(2, (1 - rp) * 26);
              ctx.beginPath();
              ctx.arc(W * 0.5, H * 0.5, rad, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }

          // 3. Full-Screen Diagonal Anime Speed Lines / Elemental Slashes
          ctx.save();
          ctx.lineCap = 'round';
          for (const p of particles) {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.x < -140) p.x = W + 100;
            if (p.x > W + 140) p.x = -100;
            if (p.y < -140) p.y = H + 100;
            if (p.y > H + 140) p.y = -100;

            const mag = Math.hypot(p.vx, p.vy) || 1;
            const dx = (p.vx / mag) * p.len;
            const dy = (p.vy / mag) * p.len;

            ctx.globalAlpha = p.alpha * fadeOut;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = p.size;
            ctx.beginPath();
            ctx.moveTo(p.x - dx, p.y - dy);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();

            if (preset.element === 'ice') {
              // Sparkling crystal star tip
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size * 0.75, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();

          // 4. Lightning jagged bolts for Grimli / Star
          if ((preset.element === 'iron' || preset.element === 'star') && progress < 0.7) {
            ctx.save();
            ctx.globalAlpha = 0.75 * fadeOut;
            ctx.strokeStyle = preset.secondaryHex;
            ctx.lineWidth = 4;
            for (let b = 0; b < 3; b++) {
              ctx.beginPath();
              let bx = (W * (b + 1)) / 4 + (Math.random() - 0.5) * 90;
              let by = 0;
              ctx.moveTo(bx, by);
              for (let seg = 0; seg < 7; seg++) {
                bx += (Math.random() - 0.5) * 95;
                by += H / 7;
                ctx.lineTo(bx, by);
              }
              ctx.stroke();
            }
            ctx.restore();
          }
          ctx.globalAlpha = 1;
        }
      }

      if (elapsed < durationMs) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    const doneTimer = window.setTimeout(() => {
      onDoneRef.current();
    }, durationMs);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(doneTimer);
    };
  }, [event]);

  if (!event) return null;
  const preset = ULTIMATE_PRESETS[event.kind];
  const titleText = isKo
    ? event.customTitleKo || preset.titleKo
    : event.customTitleEn || preset.titleEn;
  const effectText = isKo
    ? event.customEffectKo || preset.effectKo
    : event.customEffectEn || preset.effectEn;

  return (
    <div
      key={event.seq}
      data-testid="quest-ultimate-fx-overlay"
      data-ultimate-kind={event.kind}
      className="pointer-events-none fixed inset-0 z-[92] overflow-hidden select-none"
    >
      <style>{`
        @keyframes questUltBandIn {
          0%   { opacity: 0; transform: translate3d(-24%, -50%, 0) skewY(-3deg) scaleY(0.75); }
          14%  { opacity: 1; transform: translate3d(0%, -50%, 0) skewY(-3deg) scaleY(1.04); }
          22%  { opacity: 1; transform: translate3d(0%, -50%, 0) skewY(-3deg) scaleY(1); }
          80%  { opacity: 1; transform: translate3d(0%, -50%, 0) skewY(-3deg) scaleY(1); }
          100% { opacity: 0; transform: translate3d(18%, -50%, 0) skewY(-3deg) scaleY(0.92); }
        }
        @keyframes questUltPortraitPop {
          0%   { opacity: 0; transform: translateX(-48px) scale(0.82); }
          18%  { opacity: 1; transform: translateX(0px) scale(1.06); }
          28%  { opacity: 1; transform: translateX(0px) scale(1); }
          100% { opacity: 1; transform: translateX(10px) scale(1.03); }
        }
        .quest-ult-band {
          animation: questUltBandIn 1650ms cubic-bezier(0.16, 0.88, 0.3, 1) forwards;
        }
        .quest-ult-portrait {
          animation: questUltPortraitPop 1650ms cubic-bezier(0.16, 0.88, 0.3, 1) forwards;
        }
      `}</style>

      {/* Full-Screen Elemental Storm & Speed-Lines Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="quest-ultimate-storm-canvas"
        className="absolute inset-0 h-full w-full"
      />

      {/* Full-Width Dramatic Diagonal Hero Cut-In Ribbon (Covering Center Screen!) */}
      <div
        className={`quest-ult-band absolute inset-x-[-4%] top-[46%] flex items-center justify-center border-y-[4px] px-6 py-3 sm:py-5 ${preset.borderClass}`}
        style={{
          background: preset.bgGradient,
          boxShadow: preset.glowShadow,
        }}
      >
        <div className="flex w-full max-w-3xl items-center gap-3 sm:gap-6">
          {/* Giant Pop-Out HD Character Portrait */}
          <div className="quest-ult-portrait relative shrink-0">
            <div
              className="absolute -inset-2 rounded-xl opacity-75 blur-md"
              style={{ background: preset.primaryHex }}
            />
            <img
              data-testid="quest-ultimate-portrait"
              src={preset.portraitUrl}
              alt={isKo ? preset.heroKo : preset.heroEn}
              className={`relative h-24 w-24 rounded-lg border-2 object-cover object-top shadow-2xl sm:h-36 sm:w-36 ${preset.borderClass}`}
              draggable={false}
            />
          </div>

          {/* Ultimate Title, Quote & Impact Badge */}
          <div className="min-w-0 flex-1 text-left font-mono">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-sm border bg-gradient-to-r px-2.5 py-0.5 text-[10px] font-black tracking-wider text-white shadow sm:text-xs ${preset.badgeClass}`}
              >
                <span>{preset.icon}</span>
                <span>
                  {isKo ? `${preset.heroKo} 필살기` : `${preset.heroEn} ULTIMATE`}
                </span>
              </span>
              <span className="text-[10px] font-black text-amber-200 sm:text-xs">
                {effectText}
              </span>
            </div>

            <div
              className="mt-1.5 text-xl font-black tracking-tight text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)] sm:text-4xl"
              style={{ color: preset.secondaryHex }}
            >
              {titleText}!!
            </div>

            <p className="mt-1 line-clamp-2 text-xs font-extrabold leading-snug text-white/95 drop-shadow sm:text-base">
              “{isKo ? preset.quoteKo : preset.quoteEn}”
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
