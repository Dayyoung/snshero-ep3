import React, { useEffect, useRef, useState } from 'react';
import {
  Flame,
  Hand,
  HelpCircle,
  Home,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { useHeroLanguage } from '../i18n/heroLang';
import { HudSnapshot, RoundEngine } from './RoundEngine';
import { roundSoundFx } from './soundFx';

const LOW_SPEC_STORAGE_KEY = 'snshero_round_low_spec';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  kadanStocks: 3,
  ignisStocks: 3,
  kadanHeat: 0,
  ignisHeat: 0,
  kadanUlt: 0,
  ignisUlt: 0,
  kadanCharge: 0,
  dragonShieldRemaining: 0,
  comboCount: 0,
  maxCombo: 0,
  matchSeconds: 0,
  bannerText: null,
  bannerTone: 'neutral',
  touchVisual: {
    active: false,
    originX: 0,
    originY: 0,
    currX: 0,
    currY: 0,
    mode: 'none',
    chargeRatio: 0,
  },
  usedGestures: {
    move: false,
    tap: false,
    charge: false,
    swipe: false,
    ultimate: false,
  },
};

function heatColorClass(heat: number): string {
  if (heat >= 130) return 'text-rose-400 drop-shadow-[0_0_10px_rgba(251,113,133,0.85)]';
  if (heat >= 70) return 'text-amber-300 drop-shadow-[0_0_8px_rgba(252,211,77,0.7)]';
  return 'text-stone-100';
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const RoundApp: React.FC = () => {
  const { lang, isKo, setLang, tr } = useHeroLanguage();
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RoundEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [lowSpecMode, setLowSpecMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LOW_SPEC_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showBottomGuide, setShowBottomGuide] = useState(true);

  useEffect(() => {
    document.title = isKo
      ? '붉은궁정 3D: 카단 vs 이그니스 | SNSHero'
      : 'Red Court 3D: Kadan vs Ignis | SNSHero';
  }, [isKo]);

  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return;
    const engine = new RoundEngine(el, lowSpecMode, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleToggleLowSpec = () => {
    const next = !lowSpecMode;
    setLowSpecMode(next);
    engineRef.current?.setLowSpecMode(next);
    try {
      localStorage.setItem(LOW_SPEC_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage error
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    roundSoundFx.muted = next;
  };

  const handleToggleLang = () => {
    setLang(isKo ? 'en' : 'ko');
  };

  const handleStart = () => {
    setShowHelpModal(false);
    engineRef.current?.startMatch();
  };

  const handleUltimate = (e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
    engineRef.current?.triggerUltimate();
  };

  const gestureItems = [
    {
      key: 'move' as const,
      icon: Hand,
      title: tr('드래그', 'Drag'),
      desc: tr('화면 어디서나 끌어 이동', 'Drag anywhere to move'),
      short: tr('드래그: 이동', 'Drag: Move'),
      accent: 'text-sky-300 border-sky-400/35 bg-sky-500/15',
    },
    {
      key: 'tap' as const,
      icon: Swords,
      title: tr('짧게 탭', 'Quick Tap'),
      desc: tr('빠른 3연타 검격 콤보', 'Fast 3-hit sword combo'),
      short: tr('탭: 3연타', 'Tap: Combo'),
      accent: 'text-cyan-200 border-cyan-400/35 bg-cyan-500/15',
    },
    {
      key: 'charge' as const,
      icon: Zap,
      title: tr('길게 눌렀다 떼기', 'Hold & Release'),
      desc: tr('이지스 돌진 차지 스매시', 'Aegis Charge heavy smash'),
      short: tr('홀드: 이지스 돌진', 'Hold: Aegis Charge'),
      accent: 'text-amber-300 border-amber-400/40 bg-amber-500/15',
    },
    {
      key: 'swipe' as const,
      icon: Wind,
      title: tr('빠르게 스와이프', 'Quick Swipe'),
      desc: tr('회피 대시 (직전 회피 시 필살기 +25%)', 'Dodge Dash (Perfect Dodge +25% Ult)'),
      short: tr('스와이프: 회피', 'Swipe: Dodge'),
      accent: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/15',
    },
  ];

  const localizeBanner = (raw: string | null): string | null => {
    if (!raw) return null;
    if (raw === 'FIGHT!') return tr('전투 시작!', 'FIGHT!');
    if (raw === 'DODGE!') return tr('회피!', 'DODGE!');
    if (raw === 'PERFECT DODGE! +25% ULT') return tr('퍼펙트 회피! 필살기 +25%', 'PERFECT DODGE! +25% ULT');
    if (raw === 'AEGIS CHARGE!') return tr('이지스 돌진!', 'AEGIS CHARGE!');
    if (raw === 'SHIELD BLOCKED!') return tr('용의 숨결 무적 방어!', 'SHIELD BLOCKED!');
    if (raw === "DRAGON'S BREATH!") return tr('카단 · 용의 숨결 (무적 보호막!)', "KADAN · DRAGON'S BREATH!");
    if (raw === 'IGNIS: METEOR SUMMON!') return tr('이그니스 · 운석 소환!', 'IGNIS · METEOR SUMMON!');
    if (raw === 'INFERNO HIT!') return tr('화염 강타!', 'INFERNO HIT!');
    if (raw === 'RING OUT! IGNIS KO!') return tr('링아웃! 이그니스 격파!', 'RING OUT! IGNIS KO!');
    if (raw === 'RING OUT! KADAN KO!') return tr('링아웃! 카단 추락!', 'RING OUT! KADAN KO!');
    if (raw.startsWith('SMASH!')) return tr(raw.replace('SMASH!', '스매시!'), raw);
    if (raw.endsWith('HIT COMBO!')) {
      const n = raw.split(' ')[0];
      return tr(`${n}연타 콤보!`, raw);
    }
    return raw;
  };

  const localizedBanner = localizeBanner(hud.bannerText);
  const ultReady = hud.kadanUlt >= 100;

  return (
    <div
      className="relative w-full h-[100dvh] overflow-hidden bg-[#0d0507] text-stone-100 select-none"
      data-lang={lang}
      data-phase={hud.phase}
    >
      {/* Live 3D Three.js Canvas */}
      <div
        ref={canvasWrapRef}
        id="round-3d-canvas"
        className="absolute inset-0 w-full h-full"
        aria-label={tr('붉은궁정 3D 투기장', 'Red Court 3D Arena')}
      />

      {/* Subtle Touch Visual Feedback (only appears right under finger while dragging or charging) */}
      {hud.touchVisual.active && (hud.touchVisual.mode === 'drag' || hud.touchVisual.mode === 'charge') && (
        <div className="pointer-events-none fixed inset-0 z-10">
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-transform"
            style={{
              left: hud.touchVisual.originX,
              top: hud.touchVisual.originY,
              width: hud.touchVisual.mode === 'charge' ? 92 : 76,
              height: hud.touchVisual.mode === 'charge' ? 92 : 76,
              borderColor:
                hud.touchVisual.mode === 'charge'
                  ? 'rgba(124, 238, 255, 0.92)'
                  : 'rgba(255, 224, 170, 0.45)',
              background:
                hud.touchVisual.mode === 'charge'
                  ? `radial-gradient(circle, rgba(76,216,255,${0.2 + hud.touchVisual.chargeRatio * 0.45}) 0%, rgba(15,23,42,0.08) 70%)`
                  : 'rgba(15, 10, 14, 0.16)',
            }}
          />
          {hud.touchVisual.mode === 'drag' && (
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-sky-300/65 border border-white/80 shadow-[0_0_12px_rgba(124,238,255,0.8)]"
              style={{
                left: hud.touchVisual.currX,
                top: hud.touchVisual.currY,
              }}
            />
          )}
        </div>
      )}

      {/* Top Navigation & Match HUD */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 px-2.5 pt-2.5 sm:px-4 sm:pt-3">
        <div className="max-w-5xl mx-auto flex flex-col gap-2">
          {/* Utility Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="pointer-events-auto flex items-center gap-1.5">
              <a
                href={`/game?lang=${lang}`}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-black/55 hover:bg-black/75 border border-amber-400/30 backdrop-blur-md flex items-center justify-center gap-1.5 text-xs font-bold text-amber-100 transition"
                aria-label={tr('게임으로 돌아가기', 'Back to Game')}
              >
                <Home className="w-4 h-4 text-amber-300" />
                <span className="hidden sm:inline">{tr('홈', 'Home')}</span>
              </a>
              <button
                type="button"
                onClick={handleToggleLang}
                className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-black/55 hover:bg-black/75 border border-white/20 backdrop-blur-md text-xs font-extrabold text-stone-100 transition"
                aria-label={tr('언어 전환', 'Switch Language')}
              >
                {isKo ? 'EN' : '한국어'}
              </button>
            </div>

            {hud.phase === 'playing' && (
              <div className="flex items-center gap-1.5">
                <div className="px-3 py-1 rounded-full bg-black/55 border border-amber-400/30 backdrop-blur-md text-xs font-bold tracking-wider text-amber-200">
                  {formatTime(hud.matchSeconds)}
                </div>
                {hud.dragonShieldRemaining > 0 && (
                  <div className="px-2.5 py-1 rounded-full bg-sky-950/85 border border-cyan-300/70 backdrop-blur-md text-[11px] font-black text-cyan-200 shadow-[0_0_12px_rgba(56,189,248,0.55)]">
                    {tr(`무적 보호막 ${hud.dragonShieldRemaining.toFixed(1)}초`, `SHIELD ${hud.dragonShieldRemaining.toFixed(1)}s`)}
                  </div>
                )}
              </div>
            )}

            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleLowSpec}
                className={`min-w-[44px] min-h-[44px] px-2.5 rounded-xl border backdrop-blur-md text-[11px] font-extrabold transition ${
                  lowSpecMode
                    ? 'bg-emerald-950/75 border-emerald-400/45 text-emerald-200'
                    : 'bg-black/55 border-amber-400/30 text-amber-200'
                }`}
                title={tr('저사양/고화질 전환', 'Toggle Low-Spec / High Bokeh')}
              >
                {lowSpecMode ? tr('경량', 'LITE') : 'DoF'}
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-black/55 hover:bg-black/75 border border-white/20 backdrop-blur-md flex items-center justify-center text-stone-100 transition"
                aria-label={muted ? tr('소리 켜기', 'Unmute') : tr('소리 끄기', 'Mute')}
              >
                {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-amber-200" />}
              </button>
              <button
                type="button"
                onClick={() => setShowHelpModal(true)}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-black/55 hover:bg-black/75 border border-sky-400/35 backdrop-blur-md flex items-center justify-center text-sky-200 transition"
                aria-label={tr('조작법 안내', 'Controls Guide')}
              >
                <HelpCircle className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Active Combat Fighter HUD (Kadan vs Ignis Stocks + Heat % + Ult Gauge) */}
          {hud.phase === 'playing' && (
            <div className="grid grid-cols-2 gap-2 sm:gap-4">
              {/* Kadan (Player) */}
              <div className="rounded-2xl bg-gradient-to-r from-slate-950/85 via-slate-900/75 to-sky-950/60 border border-sky-400/40 backdrop-blur-md px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-lg">
                <div className="flex items-center gap-2">
                  <img
                    src="/hs-assets/upper-hd/041_Kadan.webp"
                    alt="Kadan"
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl object-cover border-2 border-sky-400/80 bg-slate-900 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs sm:text-sm font-black text-sky-200 truncate">
                        {tr('카단', 'KADAN')}
                      </span>
                      <span className={`text-lg sm:text-2xl font-black tabular-nums leading-none ${heatColorClass(hud.kadanHeat)}`}>
                        {hud.kadanHeat}%
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1" aria-label={tr('카단 스톡', 'Kadan Stocks')}>
                        {[0, 1, 2].map((i) => (
                          <Shield
                            key={i}
                            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition ${
                              i < hud.kadanStocks
                                ? 'text-sky-300 fill-sky-400/80 drop-shadow-[0_0_6px_rgba(56,189,248,0.85)]'
                                : 'text-stone-600'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex-1 max-w-[96px] h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-150 ${
                            ultReady ? 'bg-cyan-300 shadow-[0_0_10px_#67e8f9]' : 'bg-sky-500'
                          }`}
                          style={{ width: `${hud.kadanUlt}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Ignis (CPU) */}
              <div className="rounded-2xl bg-gradient-to-l from-stone-950/85 via-rose-950/75 to-orange-950/60 border border-orange-500/45 backdrop-blur-md px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-lg">
                <div className="flex items-center flex-row-reverse gap-2">
                  <img
                    src="/hs-assets/upper-hd/011_Ignis.webp"
                    alt="Ignis"
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl object-cover border-2 border-orange-400/80 bg-stone-900 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between flex-row-reverse gap-1">
                      <span className="text-xs sm:text-sm font-black text-orange-200 truncate">
                        {tr('이그니스', 'IGNIS')}
                      </span>
                      <span className={`text-lg sm:text-2xl font-black tabular-nums leading-none ${heatColorClass(hud.ignisHeat)}`}>
                        {hud.ignisHeat}%
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between flex-row-reverse gap-1.5">
                      <div className="flex items-center gap-1" aria-label={tr('이그니스 스톡', 'Ignis Stocks')}>
                        {[0, 1, 2].map((i) => (
                          <Flame
                            key={i}
                            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition ${
                              i < hud.ignisStocks
                                ? 'text-orange-300 fill-orange-500/85 drop-shadow-[0_0_6px_rgba(249,115,22,0.85)]'
                                : 'text-stone-600'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex-1 max-w-[96px] h-1.5 rounded-full bg-stone-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all duration-150"
                          style={{ width: `${hud.ignisUlt}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Center Action Callout Banner */}
      {hud.phase === 'playing' && localizedBanner && (
        <div className="pointer-events-none fixed top-[132px] sm:top-[142px] left-1/2 -translate-x-1/2 z-20">
          <div
            className={`px-4 py-1.5 rounded-full border backdrop-blur-md text-sm sm:text-base font-black tracking-wide shadow-2xl whitespace-nowrap ${
              hud.bannerTone === 'kadan'
                ? 'bg-sky-950/85 border-cyan-300/70 text-cyan-200'
                : hud.bannerTone === 'ignis'
                  ? 'bg-rose-950/85 border-orange-400/70 text-orange-200'
                  : 'bg-amber-950/85 border-amber-300/70 text-amber-200'
            }`}
          >
            {localizedBanner}
          </div>
        </div>
      )}

      {/* In-Game Bottom Gesture Coach + Ultimate Crest Button */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-none fixed bottom-3 left-2.5 right-2.5 sm:bottom-4 sm:left-4 sm:right-4 z-20">
          <div className="max-w-5xl mx-auto flex items-end justify-between gap-2">
            {/* Collapsible Compact Gesture Strip */}
            <div className="pointer-events-auto flex flex-col items-start gap-1.5 max-w-[calc(100%-84px)]">
              <button
                type="button"
                onClick={() => setShowBottomGuide((v) => !v)}
                className="min-h-[36px] px-2.5 py-1 rounded-full bg-black/55 border border-white/20 backdrop-blur-md text-[11px] font-bold text-stone-200 hover:bg-black/75 transition"
              >
                {showBottomGuide ? tr('조작 가이드 숨기기', 'Hide Hints') : tr('터치 조작 보기', 'Show Hints')}
              </button>
              {showBottomGuide && (
                <div className="flex flex-wrap gap-1.5">
                  {gestureItems.map((g) => {
                    const done = hud.usedGestures[g.key];
                    const Icon = g.icon;
                    return (
                      <div
                        key={g.key}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border backdrop-blur-md text-[11px] font-bold transition ${
                          done
                            ? 'bg-black/45 border-white/15 text-stone-400'
                            : 'bg-black/70 border-amber-300/35 text-stone-100'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                        <span>{g.short}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Ultimate Crest Button (>= 64px x 64px mobile thumb target) */}
            <button
              type="button"
              onPointerDown={handleUltimate}
              disabled={!ultReady}
              className={`pointer-events-auto shrink-0 w-[68px] h-[68px] sm:w-[76px] sm:h-[76px] rounded-full border-2 flex flex-col items-center justify-center transition ${
                ultReady
                  ? 'bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-700 border-cyan-100 text-white cursor-pointer ult-ready-pulse'
                  : 'bg-black/65 border-white/20 text-stone-400 backdrop-blur-md cursor-default'
              }`}
              aria-label={tr('필살기: 용의 숨결', "Ultimate: Dragon's Breath")}
            >
              <Sparkles className={`w-5 h-5 sm:w-6 sm:h-6 ${ultReady ? 'text-white' : 'text-sky-400/60'}`} />
              <span className="text-[10px] sm:text-[11px] font-black leading-tight mt-0.5">
                {ultReady ? tr('용의숨결', 'ULT!') : `${hud.kadanUlt}%`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* First-Entry Title & Touch Gesture Onboarding Overlay */}
      {hud.phase === 'title' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-gradient-to-b from-black/55 via-black/30 to-black/75">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#14070b]/86 border border-amber-400/35 backdrop-blur-xl p-4 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
            {/* Title Header */}
            <div className="text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-950/80 border border-amber-400/40 text-[11px] font-extrabold tracking-widest text-amber-200 uppercase">
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                {tr('붉은궁정 3D 링아웃 배틀', 'RED COURT 3D RING-OUT ARENA')}
              </div>
              <h1 className="font-display-royal mt-2 text-2xl sm:text-3xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-sky-200 via-amber-200 to-orange-300">
                {tr('카단 vs 이그니스', 'KADAN vs IGNIS')}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-stone-300">
                {tr(
                  '열기(%)가 높을수록 더 멀리 날아갑니다. 원형 무대 밖으로 3번 링아웃시키세요!',
                  'Higher Heat (%) means bigger knockback. Ring-out your rival 3 times to win!'
                )}
              </p>
            </div>

            {/* Character Portraits Matchup Strip */}
            <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
              <div className="flex flex-col items-center rounded-2xl bg-sky-950/45 border border-sky-400/35 p-2.5">
                <img
                  src="/hs-assets/upper-hd/041_Kadan.webp"
                  alt="Kadan"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-sky-400 shadow-[0_0_18px_rgba(56,189,248,0.45)]"
                />
                <span className="mt-1.5 text-xs sm:text-sm font-black text-sky-200">{tr('카단 (나)', 'KADAN (YOU)')}</span>
                <span className="text-[10px] text-sky-300/80">{tr('룬 대검 · 눈꽃 방패', 'Rune Sword · Frost Shield')}</span>
              </div>

              <div className="font-display-royal text-lg sm:text-xl font-black text-amber-300">VS</div>

              <div className="flex flex-col items-center rounded-2xl bg-rose-950/45 border border-orange-400/35 p-2.5">
                <img
                  src="/hs-assets/upper-hd/011_Ignis.webp"
                  alt="Ignis"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-orange-400 shadow-[0_0_18px_rgba(249,115,22,0.45)]"
                />
                <span className="mt-1.5 text-xs sm:text-sm font-black text-orange-200">{tr('이그니스 (CPU)', 'IGNIS (CPU)')}</span>
                <span className="text-[10px] text-orange-300/80">{tr('흑요석 화염 대검', 'Obsidian Flame Blade')}</span>
              </div>
            </div>

            {/* Crystal-Clear Pure Touch Gesture Guide */}
            <div className="mt-4 rounded-2xl bg-black/45 border border-white/10 p-3">
              <div className="text-xs font-extrabold text-amber-200 mb-2 flex items-center gap-1.5">
                <Hand className="w-4 h-4 text-amber-300" />
                {tr('순수 터치 제스처 조작법 (마우스 동일)', 'Pure Touch Gesture Controls (Mouse Compatible)')}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {gestureItems.map((g) => {
                  const Icon = g.icon;
                  return (
                    <div
                      key={g.key}
                      className={`rounded-xl border p-2 flex items-start gap-2 ${g.accent}`}
                    >
                      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-black leading-tight">{g.title}</div>
                        <div className="text-[10px] text-stone-200/90 leading-snug mt-0.5">{g.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 rounded-xl border border-cyan-300/30 bg-cyan-950/35 px-2.5 py-1.5 flex items-center gap-2 text-[11px] text-cyan-100">
                <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />
                <span>
                  {tr(
                    '우하단 필살기 100% 충전 시 탭하여 「용의 숨결」(거대 방패 꽂기 + 3.8초 무적 보호막)을 발동하세요!',
                    "At 100% gauge, tap the bottom-right Crest for Dragon's Breath (Giant Shield Plant + 3.8s Barrier Dome)!"
                  )}
                </span>
              </div>
            </div>

            {/* Primary Play CTA (>= 52px height) */}
            <button
              type="button"
              onClick={handleStart}
              className="mt-4 w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 active:scale-[0.98] text-white font-black text-base sm:text-lg tracking-wide shadow-[0_10px_30px_rgba(244,63,94,0.45)] border border-amber-200/50 transition cursor-pointer"
            >
              {tr('붉은궁정 결투 시작', 'ENTER THE RED COURT')}
            </button>
          </div>
        </div>
      )}

      {/* Victory / Defeat Result Overlay */}
      {(hud.phase === 'victory' || hud.phase === 'defeat') && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#16070c]/92 border border-amber-400/45 p-5 sm:p-6 text-center shadow-2xl">
            <img
              src={
                hud.phase === 'victory'
                  ? '/hs-assets/upper-hd/041_Kadan.webp'
                  : '/hs-assets/upper-hd/011_Ignis.webp'
              }
              alt={hud.phase === 'victory' ? 'Kadan' : 'Ignis'}
              className={`w-24 h-24 mx-auto rounded-2xl object-cover border-2 ${
                hud.phase === 'victory'
                  ? 'border-cyan-300 shadow-[0_0_24px_rgba(56,189,248,0.6)]'
                  : 'border-orange-400 shadow-[0_0_24px_rgba(249,115,22,0.6)]'
              }`}
            />
            <h2
              className={`font-display-royal mt-3 text-3xl font-black ${
                hud.phase === 'victory' ? 'text-cyan-300' : 'text-rose-400'
              }`}
            >
              {hud.phase === 'victory' ? tr('승리! 이그니스 격파', 'VICTORY!') : tr('패배... 링아웃', 'DEFEAT')}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-stone-300">
              {hud.phase === 'victory'
                ? tr('카단이 붉은궁정 투기장의 지배자가 되었습니다.', 'Kadan conquered the Red Court circular arena!')
                : tr('이그니스의 화염 대검에 밀려났습니다. 다시 도전하세요!', 'Ignis knocked you out of the Red Court. Try again!')}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-black/45 border border-white/10 p-2.5">
                <div className="text-[10px] text-stone-400">{tr('전투 시간', 'TIME')}</div>
                <div className="text-base font-black text-amber-200 mt-0.5">{formatTime(hud.matchSeconds)}</div>
              </div>
              <div className="rounded-xl bg-black/45 border border-white/10 p-2.5">
                <div className="text-[10px] text-stone-400">{tr('최대 콤보', 'MAX COMBO')}</div>
                <div className="text-base font-black text-sky-300 mt-0.5">{hud.maxCombo}</div>
              </div>
              <div className="rounded-xl bg-black/45 border border-white/10 p-2.5">
                <div className="text-[10px] text-stone-400">{tr('남은 스톡', 'STOCKS')}</div>
                <div className="text-base font-black text-emerald-300 mt-0.5">{hud.kadanStocks} / 3</div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleStart}
                className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 text-white font-black text-base flex items-center justify-center gap-2 shadow-lg border border-amber-200/40 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {tr('즉시 재도전', 'REMATCH')}
              </button>
              <a
                href={`/game?lang=${lang}`}
                className="w-full min-h-[46px] rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-stone-200 font-bold text-sm flex items-center justify-center gap-2"
              >
                <Home className="w-4 h-4" />
                {tr('SNSHero 본편으로', 'Back to SNSHero')}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* In-Game Help / Gesture Guide Modal */}
      {showHelpModal && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => setShowHelpModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl bg-[#16080d] border border-amber-400/40 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-amber-200 flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-sky-300" />
                {tr('붉은궁정 터치 조작법', 'Red Court Touch Controls')}
              </h3>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-stone-200"
                aria-label={tr('닫기', 'Close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-3 space-y-2">
              {gestureItems.map((g) => {
                const Icon = g.icon;
                return (
                  <div key={g.key} className={`rounded-xl border p-3 flex items-center gap-3 ${g.accent}`}>
                    <Icon className="w-5 h-5 shrink-0" />
                    <div>
                      <div className="text-sm font-black">{g.title}</div>
                      <div className="text-xs text-stone-200/90">{g.desc}</div>
                    </div>
                  </div>
                );
              })}
              <div className="rounded-xl border border-cyan-400/40 bg-cyan-950/40 p-3 flex items-center gap-3 text-cyan-100">
                <Sparkles className="w-5 h-5 text-cyan-300 shrink-0" />
                <div>
                  <div className="text-sm font-black">{tr('용의 숨결 (원작 카단 필살기)', "Dragon's Breath (Kadan Ultimate)")}</div>
                  <div className="text-xs text-cyan-100/85">
                    {tr('100% 충전 후 탭하면 방패를 꽂아 3.8초 무적 보호막과 충격파를 발동합니다.', 'Tap at 100% to plant your shield, unleashing a shockwave and 3.8s invulnerability dome.')}
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowHelpModal(false)}
              className="mt-4 w-full min-h-[48px] rounded-2xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm cursor-pointer"
            >
              {tr('확인', 'Got it')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
