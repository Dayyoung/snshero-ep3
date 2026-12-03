import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Bot, Info, Map as MapIcon, RotateCcw, Shield, Skull, Sword, Trophy, Volume2, VolumeX } from 'lucide-react';
import { loadQuestAssets } from './assets';
import { QuestAudioManager } from './audio';
import { FloatingJoystick } from './components/FloatingJoystick';
import { AchievementsModal, ChoicePopupModal, LicenseModal, WorldMapModal } from './components/QuestModals';
import { BrowserQuestEngine } from './engine';
import { ACHIEVEMENTS, ITEM_LABELS, ZONE_LABELS } from './gameData';
import { detectInitialQuestLang, getQuestStrings } from './i18n';
import { clearQuestSave, loadQuestSettings, writeQuestSettings } from './storage';
import type { HudSnapshot, QuestLang } from './types';

function computeDefaultZoom(): number {
  if (typeof window === 'undefined') return 2.0;
  return window.innerWidth <= 500 ? 1.85 : 2.25;
}

export const QuestApp: React.FC = () => {
  const savedSettings = useMemo(() => loadQuestSettings(), []);
  const [lang, setLang] = useState<QuestLang>(() => detectInitialQuestLang(savedSettings.lang));
  const [muted, setMuted] = useState<boolean>(() => Boolean(savedSettings.muted));
  const [autoPlay, setAutoPlay] = useState<boolean>(() => Boolean(savedSettings.autoPlay));
  const [loadPct, setLoadPct] = useState<number>(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [heroName, setHeroName] = useState<string>('Hero');
  const [activeModal, setActiveModal] = useState<'achievements' | 'map' | 'license' | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BrowserQuestEngine | null>(null);
  const audioRef = useRef<QuestAudioManager | null>(null);

  const strings = useMemo(() => getQuestStrings(lang), [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'ko'
        ? 'BrowserQuest — 한 손 자동전투 RPG'
        : 'BrowserQuest — One-Handed Auto-Combat RPG';
  }, [lang]);

  useEffect(() => {
    writeQuestSettings({
      lang,
      muted,
      autoPlay,
      zoom: engineRef.current?.getZoom() ?? savedSettings.zoom ?? computeDefaultZoom(),
    });
  }, [lang, muted, autoPlay, savedSettings.zoom]);

  useEffect(() => {
    let cancelled = false;
    const audio = new QuestAudioManager(muted);
    audioRef.current = audio;

    loadQuestAssets((pct) => {
      if (!cancelled) setLoadPct(pct);
    })
      .then((assets) => {
        if (cancelled) return;
        const initialZoom =
          typeof savedSettings.zoom === 'number' && savedSettings.zoom >= 0.75 && savedSettings.zoom <= 2.25
            ? savedSettings.zoom
            : computeDefaultZoom();
        const engine = new BrowserQuestEngine(assets, audio, lang, initialZoom, autoPlay, (snapshot) => {
          setHud(snapshot);
        });
        engineRef.current = engine;
        const snap = engine.getHudSnapshot();
        setHeroName(snap.playerName || 'Hero');
        setHud(snap);

        if (canvasRef.current) {
          engine.attachCanvas(canvasRef.current);
        }

        (window as unknown as { __QUEST_DEBUG__?: unknown }).__QUEST_DEBUG__ = {
          getState: () => engine.getDebugSnapshot(),
          getHud: () => engine.getHudSnapshot(),
          setZoom: (z: number) => engine.setZoom(z),
          triggerBlessingChoice: () => engine.triggerBlessingChoiceForTest(),
          teleport: (x: number, y: number) => engine.teleportForTest(x, y),
        };
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load BrowserQuest assets');
        }
      });

    return () => {
      cancelled = true;
      engineRef.current?.detach();
      engineRef.current = null;
      audioRef.current?.dispose();
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onResize = () => {
      if (canvasRef.current && engineRef.current) {
        engineRef.current.resize(window.innerWidth, window.innerHeight);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (canvasRef.current && engineRef.current) {
      engineRef.current.attachCanvas(canvasRef.current);
    }
  }, [hud?.ready]);

  useEffect(() => {
    engineRef.current?.setLanguage(lang);
  }, [lang]);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    engineRef.current?.setAutoPlay(autoPlay);
  }, [autoPlay]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        engineRef.current?.triggerPrimaryAction();
        return;
      }
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      engineRef.current?.setKeyDown(e.code, true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.setKeyDown(e.code, false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'ko' ? 'en' : 'ko'));
  };

  const toggleMuted = () => {
    audioRef.current?.unlock();
    setMuted((prev) => !prev);
  };

  const toggleAutoPlay = () => {
    setAutoPlay((prev) => !prev);
  };

  const handleZoomChange = (nextZoom: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setZoom(nextZoom);
    writeQuestSettings({ lang, muted, autoPlay, zoom: engine.getZoom() });
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    engineRef.current?.startGame(heroName);
  };

  const handleResetSave = () => {
    clearQuestSave();
    engineRef.current?.resetProgress();
  };

  const handleResolveChoice = useCallback((optId: string) => {
    engineRef.current?.resolveChoice(optId);
  }, []);

  // Auto-revive after 3s during AUTO play
  useEffect(() => {
    if (!autoPlay || !hud?.isDead) return;
    const t = window.setTimeout(() => {
      engineRef.current?.respawnPlayer();
    }, 3000);
    return () => window.clearTimeout(t);
  }, [autoPlay, hud?.isDead]);

  const hpPct = hud && hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 100;
  const playfieldDisabled =
    !hud?.started || Boolean(hud?.isDead) || Boolean(hud?.activeChoice) || activeModal !== null;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#0c0e14] text-slate-100 select-none">
      {/* Main Pixel-Art Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="quest-canvas"
        className="quest-pixel block h-full w-full touch-none"
      />

      {/* Tower-style One-Handed Floating Joystick + Tap + Pinch Zoom */}
      {hud && hud.started && (
        <FloatingJoystick
          disabled={playfieldDisabled}
          getZoom={() => engineRef.current?.getZoom() ?? 2.0}
          onJoystickMove={(dx, dy) => engineRef.current?.setJoystickVector(dx, dy)}
          onTap={(cx, cy) => engineRef.current?.handleCanvasTap(cx, cy)}
          onZoomChange={handleZoomChange}
        />
      )}

      {/* Loading Overlay */}
      {!hud && !loadError && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#0c0e14] px-4 text-center">
          <div className="quest-panel w-full max-w-sm rounded-lg p-6">
            <h1 className="text-2xl font-extrabold tracking-wide text-amber-300">{strings.gameTitle}</h1>
            <p className="mt-2 text-xs text-slate-300">{strings.loadingAssets}</p>
            <div className="mt-4 h-3 w-full overflow-hidden rounded border border-slate-700 bg-slate-900">
              <div
                className="h-full bg-amber-400 transition-all duration-150"
                style={{ width: `${loadPct}%` }}
              />
            </div>
            <div className="mt-1.5 text-xs font-bold text-amber-200">{loadPct}%</div>
          </div>
        </div>
      )}

      {/* Load Error Fallback */}
      {loadError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0e14] p-4">
          <div className="quest-panel max-w-sm rounded-lg p-5 text-center">
            <div className="text-base font-bold text-rose-400">Load Error</div>
            <div className="mt-2 text-xs text-slate-300">{loadError}</div>
          </div>
        </div>
      )}

      {/* Title Screen Overlay */}
      {hud && !hud.started && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3"
          data-testid="quest-title-screen"
        >
          <form
            onSubmit={handleStart}
            className="quest-panel flex max-h-[90dvh] w-full max-w-md flex-col gap-3.5 overflow-y-auto rounded-lg p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h1 className="text-2xl font-extrabold tracking-wide text-amber-300 sm:text-3xl">
                  {strings.gameTitle}
                </h1>
                <p className="mt-1 text-[11px] leading-snug text-slate-300">{strings.subtitle}</p>
              </div>
              <button
                type="button"
                data-testid="quest-lang-toggle-title"
                onClick={toggleLanguage}
                className="flex h-11 min-w-[52px] shrink-0 items-center justify-center rounded-md border border-amber-400/50 bg-slate-800 px-2.5 text-xs font-bold text-amber-200 hover:bg-slate-700"
              >
                {lang === 'ko' ? 'EN' : 'KO'}
              </button>
            </div>

            <div className="flex items-center gap-3 rounded-md border border-slate-700/80 bg-slate-900/75 p-3">
              <img
                src="/quest-assets/img/1/item-goldensword.png"
                alt=""
                className="quest-pixel h-10 w-10 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <label htmlFor="quest-hero-name" className="block text-[11px] font-bold text-slate-300">
                  {strings.heroNameLabel}
                </label>
                <input
                  id="quest-hero-name"
                  data-testid="quest-name-input"
                  type="text"
                  maxLength={16}
                  value={heroName}
                  onChange={(e) => setHeroName(e.target.value)}
                  placeholder={strings.heroNamePlaceholder}
                  className="mt-1 h-11 w-full rounded border border-slate-600 bg-slate-950 px-3 text-sm font-bold text-amber-100 outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <button
              type="submit"
              data-testid="quest-play-btn"
              className="flex min-h-[48px] w-full items-center justify-center rounded-md border border-amber-300 bg-amber-500 px-4 text-base font-extrabold text-slate-950 shadow-lg hover:bg-amber-400 active:scale-[0.99]"
            >
              {hud.hasSave ? strings.playContinue : strings.playNew}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                data-testid="quest-license-btn-title"
                onClick={() => setActiveModal('license')}
                className="flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-600 bg-slate-800/80 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <Info className="h-4 w-4 text-sky-400" />
                <span>{strings.licenseBtn}</span>
              </button>

              {hud.hasSave && (
                <button
                  type="button"
                  data-testid="quest-reset-btn"
                  onClick={handleResetSave}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-md border border-rose-500/40 bg-rose-950/50 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-900/60"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{strings.resetSave}</span>
                </button>
              )}
            </div>

            <div className="rounded border border-slate-800 bg-slate-950/75 p-2.5 text-[11px] leading-relaxed text-slate-400">
              <div>{strings.controlsHintMobile}</div>
            </div>
          </form>
        </div>
      )}

      {/* In-Game HUD (Clean, One-Handed, Zero Clutter at Rest) */}
      {hud && hud.started && (
        <>
          <header
            className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-1.5 px-2 pt-2 sm:px-4 sm:pt-3"
            data-testid="quest-hud"
          >
            <div className="flex items-start justify-between gap-1.5">
              {/* Left Status Block (HP, Gear, Zone, Blessing progress) */}
              <div className="pointer-events-auto min-w-0 max-w-[162px] rounded-md border border-amber-500/40 bg-slate-950/85 px-2 py-1.5 shadow-lg sm:max-w-xs sm:px-2.5">
                <div className="flex items-center justify-between gap-1.5 text-[11px]">
                  <span className="truncate font-extrabold text-amber-300">{hud.playerName}</span>
                  <span className="shrink-0 font-bold text-rose-300">
                    {hud.hp}/{hud.maxHp}
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-sm bg-slate-800">
                  <div
                    className={`h-full transition-all duration-150 ${
                      hud.invincibleRemainingMs > 0 ? 'bg-orange-400' : 'bg-rose-500'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-300">
                  <span className="flex items-center gap-0.5 truncate">
                    <Sword className="h-3 w-3 shrink-0 text-amber-300" />
                    <span className="truncate">{ITEM_LABELS[hud.weapon][lang]}</span>
                  </span>
                  <span className="hidden sm:flex items-center gap-0.5 truncate">
                    <Shield className="h-3 w-3 shrink-0 text-sky-300" />
                    <span className="truncate">{ITEM_LABELS[hud.armor][lang]}</span>
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-1.5 text-[10px] text-emerald-300">
                  <span className="truncate">{ZONE_LABELS[hud.zone][lang]}</span>
                  <span className="shrink-0 text-sky-300">AI:{hud.botCount}</span>
                </div>
                {hud.invincibleRemainingMs > 0 && (
                  <div className="mt-0.5 text-[10px] font-extrabold text-orange-300">
                    {strings.invincible} ({Math.ceil(hud.invincibleRemainingMs / 1000)}s)
                  </div>
                )}
              </div>

              {/* Right Utility Buttons + Prominent AUTO Toggle (all >= 44x44px) */}
              <div className="pointer-events-auto flex shrink-0 flex-wrap items-center justify-end gap-1">
                <button
                  type="button"
                  data-testid="quest-auto-toggle"
                  aria-pressed={autoPlay}
                  aria-label={autoPlay ? strings.autoOn : strings.autoOff}
                  onClick={toggleAutoPlay}
                  className={`flex h-11 min-w-[64px] items-center justify-center gap-1 rounded-md border px-2 text-xs font-black transition ${
                    autoPlay
                      ? 'border-emerald-400 bg-emerald-950/90 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.45)]'
                      : 'border-slate-500/50 bg-slate-950/85 text-slate-200 hover:border-amber-400'
                  }`}
                >
                  <Bot className={`h-4 w-4 ${autoPlay ? 'text-emerald-300 animate-pulse' : 'text-slate-400'}`} />
                  <span>AUTO</span>
                </button>
                <button
                  type="button"
                  data-testid="quest-achievements-btn"
                  aria-label={strings.achievements}
                  onClick={() => setActiveModal('achievements')}
                  className="flex h-11 w-11 items-center justify-center gap-1 rounded-md border border-amber-400/50 bg-slate-950/85 text-amber-200 hover:bg-slate-800 sm:w-auto sm:px-2"
                >
                  <Trophy className="h-4 w-4 shrink-0 text-amber-400" />
                  <span className="hidden text-xs font-bold sm:inline">
                    {hud.unlockedAchievements.length}/{ACHIEVEMENTS.length}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="quest-map-btn"
                  aria-label={strings.worldMap}
                  onClick={() => setActiveModal('map')}
                  className="flex h-11 w-11 items-center justify-center rounded-md border border-slate-500/50 bg-slate-950/85 text-sky-300 hover:bg-slate-800"
                >
                  <MapIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  data-testid="quest-mute-btn"
                  aria-label={muted ? strings.soundOff : strings.soundOn}
                  onClick={toggleMuted}
                  className="hidden h-11 w-11 items-center justify-center rounded-md border border-slate-500/50 bg-slate-950/85 text-slate-200 hover:bg-slate-800 sm:flex"
                >
                  {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
                </button>
                <button
                  type="button"
                  data-testid="quest-lang-toggle"
                  onClick={toggleLanguage}
                  className="flex h-11 w-11 items-center justify-center rounded-md border border-slate-500/50 bg-slate-950/85 text-[11px] font-extrabold text-amber-200 hover:bg-slate-800"
                >
                  {lang === 'ko' ? 'EN' : 'KO'}
                </button>
                <button
                  type="button"
                  data-testid="quest-license-btn"
                  aria-label={strings.licenseBtn}
                  onClick={() => setActiveModal('license')}
                  className="hidden h-11 w-11 items-center justify-center rounded-md border border-slate-500/50 bg-slate-950/85 text-slate-300 hover:bg-slate-800 sm:flex"
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>
            </div>

            {hud.achievementToast && (
              <div className="pointer-events-none mx-auto flex max-w-xs items-center gap-2 rounded-md border border-amber-300 bg-amber-950/95 px-3 py-2 text-xs text-amber-100 shadow-xl">
                <Award className="h-5 w-5 shrink-0 text-amber-300" />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    {strings.achievementUnlocked}
                  </div>
                  <div className="truncate font-bold">
                    {lang === 'ko' ? hud.achievementToast.nameKo : hud.achievementToast.nameEn}
                  </div>
                </div>
              </div>
            )}

            {hud.toastMessage && (
              <div className="pointer-events-none mx-auto max-w-xs rounded-md border border-emerald-400/60 bg-slate-950/90 px-3 py-1.5 text-center text-xs font-semibold text-emerald-200 shadow-lg">
                {hud.toastMessage}
              </div>
            )}
          </header>

          {/* Subtle bottom one-hand / AUTO objective pill (zero touch obstruction) */}
          <div className="pointer-events-none fixed inset-x-0 bottom-2 z-20 flex justify-center px-3">
            <div
              data-testid="quest-bottom-pill"
              className="max-w-[92vw] truncate rounded-full border border-slate-700/70 bg-slate-950/80 px-3 py-1 text-[10px] font-semibold text-slate-200 shadow"
            >
              {hud.autoPlay && hud.autoObjective
                ? `AUTO → ${hud.autoObjective[lang]}`
                : strings.oneHandHint}
            </div>
          </div>
        </>
      )}

      {/* Tower-style Choice Popup Modal (Blessings / Loot / NPC) */}
      {hud && hud.activeChoice && (
        <ChoicePopupModal
          lang={lang}
          strings={strings}
          choice={hud.activeChoice}
          autoPlay={autoPlay}
          onSelect={handleResolveChoice}
        />
      )}

      {/* Death / Respawn Modal */}
      {hud && hud.isDead && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
          data-testid="quest-death-modal"
        >
          <div className="quest-panel w-full max-w-sm rounded-lg p-5 text-center">
            <Skull className="mx-auto h-10 w-10 text-rose-400" />
            <h2 className="mt-2 text-lg font-extrabold text-rose-300">{strings.deathTitle}</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">{strings.deathDesc}</p>
            <button
              type="button"
              data-testid="quest-respawn-btn"
              onClick={() => engineRef.current?.respawnPlayer()}
              className="mt-4 flex min-h-[48px] w-full items-center justify-center rounded-md border border-amber-300 bg-amber-500 px-4 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
            >
              {strings.respawn}
            </button>
          </div>
        </div>
      )}

      {/* Skeleton King Victory Banner */}
      {hud && hud.bossDefeatedBanner && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
          data-testid="quest-victory-modal"
        >
          <div className="quest-panel w-full max-w-sm rounded-lg p-5 text-center">
            <Trophy className="mx-auto h-12 w-12 text-amber-300" />
            <h2 className="mt-2 text-xl font-extrabold text-amber-300">{strings.victoryTitle}</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-200">{strings.victoryDesc}</p>
            <button
              type="button"
              onClick={() => engineRef.current?.dismissBossBanner()}
              className="mt-4 flex min-h-[48px] w-full items-center justify-center rounded-md border border-amber-300 bg-amber-500 px-4 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
            >
              {strings.continueExploring}
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      {hud && activeModal === 'achievements' && (
        <AchievementsModal
          lang={lang}
          strings={strings}
          hud={hud}
          onClose={() => setActiveModal(null)}
        />
      )}

      {hud && activeModal === 'map' && engineRef.current && (
        <WorldMapModal
          lang={lang}
          strings={strings}
          minimap={engineRef.current.getMinimapData()}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'license' && (
        <LicenseModal strings={strings} onClose={() => setActiveModal(null)} />
      )}
    </div>
  );
};
