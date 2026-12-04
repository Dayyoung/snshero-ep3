import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Bot, Heart, Info, Map as MapIcon, RotateCcw, Skull, Trophy, Volume2, VolumeX } from 'lucide-react';
import { loadQuestAssets } from './assets';
import { QuestAudioManager } from './audio';
import { FloatingJoystick } from './components/FloatingJoystick';
import { AchievementsModal, ChoicePopupModal, LicenseModal, NpcDialogueOverlay, WorldMapModal } from './components/QuestModals';
import { QuestSpriteIcon } from './components/QuestSpriteIcon';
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
          triggerNpcDialog: () => engine.triggerNpcDialogForTest(),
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
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#0c0e14] text-[#f3efe2] select-none">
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

      {/* Loading Screen (Original Wood Plank + Rolled Parchment) */}
      {!hud && !loadError && (
        <div className="bq-wood-bg fixed inset-0 z-40 flex flex-col items-center justify-center px-4 text-center">
          <h1 className="bq-logo-text mb-5 text-4xl font-black tracking-tight sm:text-5xl">
            {strings.gameTitle}
          </h1>
          <div className="bq-scroll-modal w-full max-w-sm">
            <div className="bq-scroll-cylinder" />
            <div className="bq-scroll-body p-5">
              <p className="text-xs font-bold text-[#231f1a]">{strings.loadingAssets}</p>
              <div className="mt-3 h-3.5 w-full overflow-hidden rounded border-2 border-[#231e19] bg-[#b8b099]">
                <div
                  className="bq-hp-fill h-full transition-all duration-150"
                  style={{ width: `${loadPct}%` }}
                />
              </div>
              <div className="mt-1.5 text-xs font-extrabold text-[#231f1a]">{loadPct}%</div>
            </div>
            <div className="bq-scroll-cylinder" />
          </div>
        </div>
      )}

      {/* Load Error Fallback */}
      {loadError && (
        <div className="bq-wood-bg fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="bq-parchment-sheet max-w-sm rounded-sm p-5 text-center">
            <div className="text-base font-extrabold text-[#991b1b]">Load Error</div>
            <div className="mt-2 text-xs font-medium text-[#231f1a]">{loadError}</div>
          </div>
        </div>
      )}

      {/* Original Wood Plank + Rolled Parchment Title Screen */}
      {hud && !hud.started && (
        <div
          className="bq-wood-bg fixed inset-0 z-30 flex flex-col items-center justify-center p-3 sm:p-6"
          data-testid="quest-title-screen"
        >
          <div className="mb-3 text-center sm:mb-5">
            <h1 className="bq-logo-text text-4xl font-black sm:text-6xl">
              {strings.gameTitle}
            </h1>
            <p className="bq-text-white mt-1.5 text-[11px] font-bold sm:text-xs">
              {strings.subtitle}
            </p>
          </div>

          <form
            onSubmit={handleStart}
            className="bq-scroll-modal max-h-[78dvh] w-full max-w-lg"
          >
            <div className="bq-scroll-cylinder" />
            <div className="bq-scroll-body flex max-h-[78dvh] flex-col overflow-y-auto px-4 py-5 sm:px-8 sm:py-6">
              {/* Classic top-right crimson ribbon tab (Credits / Info) */}
              <button
                type="button"
                data-testid="quest-license-btn-title"
                aria-label={strings.licenseBtn}
                onClick={() => setActiveModal('license')}
                className="bq-ribbon-tab absolute top-0 right-3 flex h-11 w-11 items-center justify-center rounded-b-md"
              >
                <Info className="h-4 w-4" />
              </button>

              {/* Top-left Language Toggle on scroll */}
              <button
                type="button"
                data-testid="quest-lang-toggle-title"
                onClick={toggleLanguage}
                className="bq-btn-stone absolute top-2 left-3 flex h-11 min-w-[46px] items-center justify-center px-2.5 text-xs font-extrabold"
              >
                {lang === 'ko' ? 'EN' : 'KO'}
              </button>

              <div className="mt-8 flex flex-col items-center text-center sm:mt-4">
                <div className="text-sm font-extrabold text-[#231f1a]">
                  {hud.hasSave ? strings.playContinue : strings.heroNameLabel}
                </div>

                {/* Live character gear preview */}
                <div className="mt-3 flex items-center justify-center gap-2">
                  <div className="bq-stone-slot flex h-12 w-12 items-center justify-center p-1.5">
                    <QuestSpriteIcon sprite={`item-${hud.weapon}`} className="h-8 w-8" />
                  </div>
                  <div className="bq-stone-slot flex h-12 w-12 items-center justify-center p-1.5">
                    <QuestSpriteIcon sprite={`item-${hud.armor}`} className="h-8 w-8" />
                  </div>
                </div>

                <input
                  id="quest-hero-name"
                  data-testid="quest-name-input"
                  type="text"
                  maxLength={16}
                  value={heroName}
                  onChange={(e) => setHeroName(e.target.value)}
                  placeholder={strings.heroNamePlaceholder}
                  className="bq-row mt-3 h-11 w-full max-w-[230px] px-3 text-center text-sm font-extrabold text-[#231f1a] outline-none focus:border-[#231e19]"
                />

                {/* Iconic Crimson Beveled PLAY CTA framed by Gold Crest */}
                <div className="bq-play-crest mt-4 w-full max-w-[240px]">
                  <button
                    type="submit"
                    data-testid="quest-play-btn"
                    className="bq-btn-red flex min-h-[48px] w-full items-center justify-center px-4 text-base font-black tracking-wider uppercase"
                  >
                    {hud.hasSave ? strings.playContinue : strings.playNew}
                  </button>
                </div>

                {hud.hasSave && (
                  <button
                    type="button"
                    data-testid="quest-reset-btn"
                    onClick={handleResetSave}
                    className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-3 text-xs font-bold text-[#7c2d12] underline hover:text-[#991b1b]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{strings.resetSave}</span>
                  </button>
                )}

                <p className="mt-3 text-[11px] font-medium leading-relaxed text-[#4a4337]">
                  {strings.controlsHintMobile}
                </p>
              </div>
            </div>
            <div className="bq-scroll-cylinder" />
          </form>
        </div>
      )}

      {/* In-Game HUD (Authentic Carved Stone Bar + Recessed Slots + Beveled HP) */}
      {hud && hud.started && (
        <>
          <header
            className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-1.5 px-2 pt-2 sm:px-4 sm:pt-3"
            data-testid="quest-hud"
          >
            <div className="flex items-start justify-between gap-1.5">
              {/* Left Carved Stone Status Bar */}
              <div className="bq-stone-hud pointer-events-auto flex min-w-0 flex-1 max-w-[144px] flex-col gap-1 px-2 py-1.5 sm:max-w-xs sm:px-2.5">
                <div className="flex items-center gap-1.5">
                  <Heart className="h-3.5 w-3.5 shrink-0 fill-rose-500 text-[#181715]" />
                  <div className="bq-hp-track h-3 flex-1 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${
                        hud.invincibleRemainingMs > 0 ? 'bq-hp-fill-firefox' : 'bq-hp-fill'
                      }`}
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                  <span className="bq-text-white shrink-0 text-[10px] font-extrabold tabular-nums">
                    {hud.hp}/{hud.maxHp}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <div
                    className="bq-stone-slot flex h-6 w-6 shrink-0 items-center justify-center p-0.5"
                    title={ITEM_LABELS[hud.weapon][lang]}
                  >
                    <QuestSpriteIcon sprite={`item-${hud.weapon}`} className="h-4 w-4" />
                  </div>
                  <div
                    className="bq-stone-slot hidden h-6 w-6 shrink-0 items-center justify-center p-0.5 sm:flex"
                    title={ITEM_LABELS[hud.armor][lang]}
                  >
                    <QuestSpriteIcon sprite={`item-${hud.armor}`} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1 text-[10px] leading-tight">
                    <div className="bq-text-gold truncate font-extrabold">{hud.playerName}</div>
                    <div className="truncate font-semibold text-[#d6d3cd]">
                      {ZONE_LABELS[hud.zone][lang]} · AI:{hud.botCount}
                    </div>
                  </div>
                </div>

                {hud.invincibleRemainingMs > 0 && (
                  <div className="text-[10px] font-extrabold text-orange-300">
                    {strings.invincible} ({Math.ceil(hud.invincibleRemainingMs / 1000)}s)
                  </div>
                )}
              </div>

              {/* Right Carved Stone Utility Buttons + AUTO Toggle (all >= 44x44px) */}
              <div className="pointer-events-auto flex shrink-0 flex-wrap items-center justify-end gap-1">
                <button
                  type="button"
                  data-testid="quest-auto-toggle"
                  aria-pressed={autoPlay}
                  aria-label={autoPlay ? strings.autoOn : strings.autoOff}
                  onClick={toggleAutoPlay}
                  className={`flex h-11 min-w-[64px] items-center justify-center gap-1 px-2 text-xs font-black transition ${
                    autoPlay ? 'bq-btn-emerald' : 'bq-btn-stone'
                  }`}
                >
                  <Bot className={`h-4 w-4 ${autoPlay ? 'text-emerald-200 animate-pulse' : 'text-stone-300'}`} />
                  <span>AUTO</span>
                </button>
                <button
                  type="button"
                  data-testid="quest-achievements-btn"
                  aria-label={strings.achievements}
                  onClick={() => setActiveModal('achievements')}
                  className="bq-btn-stone flex h-11 w-11 items-center justify-center gap-1 sm:w-auto sm:px-2"
                >
                  <Trophy className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="bq-text-white hidden text-xs font-bold sm:inline">
                    {hud.unlockedAchievements.length}/{ACHIEVEMENTS.length}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="quest-map-btn"
                  aria-label={strings.worldMap}
                  onClick={() => setActiveModal('map')}
                  className="bq-btn-stone flex h-11 w-11 items-center justify-center text-sky-300"
                >
                  <MapIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  data-testid="quest-mute-btn"
                  aria-label={muted ? strings.soundOff : strings.soundOn}
                  onClick={toggleMuted}
                  className="bq-btn-stone hidden h-11 w-11 items-center justify-center sm:flex"
                >
                  {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
                </button>
                <button
                  type="button"
                  data-testid="quest-lang-toggle"
                  onClick={toggleLanguage}
                  className="bq-btn-stone flex h-11 w-11 items-center justify-center text-[11px] font-extrabold text-amber-200"
                >
                  {lang === 'ko' ? 'EN' : 'KO'}
                </button>
                <button
                  type="button"
                  data-testid="quest-license-btn"
                  aria-label={strings.licenseBtn}
                  onClick={() => setActiveModal('license')}
                  className="bq-btn-stone hidden h-11 w-11 items-center justify-center sm:flex"
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>
            </div>

            {hud.achievementToast && (
              <div className="bq-parchment-sheet pointer-events-none mx-auto flex max-w-xs items-center gap-2 rounded-sm px-3 py-2 text-xs">
                <Award className="h-5 w-5 shrink-0 text-[#b6841c]" />
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#7c2d12]">
                    {strings.achievementUnlocked}
                  </div>
                  <div className="bq-text-gold truncate text-sm font-extrabold">
                    {lang === 'ko' ? hud.achievementToast.nameKo : hud.achievementToast.nameEn}
                  </div>
                </div>
              </div>
            )}

            {hud.toastMessage && (
              <div className="bq-parchment-sheet pointer-events-none mx-auto max-w-xs rounded-sm px-3 py-1.5 text-center text-xs font-bold text-[#231f1a]">
                {hud.toastMessage}
              </div>
            )}
          </header>

          {/* Subtle bottom carved-stone objective pill (zero touch obstruction) */}
          <div className="pointer-events-none fixed inset-x-0 bottom-2 z-20 flex justify-center px-3">
            <div
              data-testid="quest-bottom-pill"
              className="bq-stone-hud max-w-[92vw] truncate px-3 py-1 text-[10px] font-bold text-[#f3efe2]"
            >
              {hud.autoPlay && hud.autoObjective
                ? `AUTO → ${hud.autoObjective[lang]}`
                : strings.oneHandHint}
            </div>
          </div>
        </>
      )}

      {/* NPC Bust + Bottom Dialogue Box OR Choice Popup Modal (Original Parchment Sheet) */}
      {hud && hud.activeChoice && (
        hud.activeChoice.kind === 'npc' ? (
          <NpcDialogueOverlay
            lang={lang}
            strings={strings}
            choice={hud.activeChoice}
            autoPlay={autoPlay}
            onSelect={handleResolveChoice}
          />
        ) : (
          <ChoicePopupModal
            lang={lang}
            strings={strings}
            choice={hud.activeChoice}
            autoPlay={autoPlay}
            onSelect={handleResolveChoice}
          />
        )
      )}

      {/* Death / Respawn Modal (Original Parchment Sheet) */}
      {hud && hud.isDead && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
          data-testid="quest-death-modal"
        >
          <div className="bq-parchment-sheet w-full max-w-sm rounded-sm p-5 text-center">
            <Skull className="mx-auto h-10 w-10 text-[#991b1b]" />
            <h2 className="bq-text-gold mt-2 text-lg font-extrabold">{strings.deathTitle}</h2>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#231f1a]">
              {strings.deathDesc}
            </p>
            <button
              type="button"
              data-testid="quest-respawn-btn"
              onClick={() => engineRef.current?.respawnPlayer()}
              className="bq-btn-red mt-4 flex min-h-[48px] w-full items-center justify-center px-4 text-sm font-black uppercase"
            >
              {strings.respawn}
            </button>
          </div>
        </div>
      )}

      {/* Skeleton King Victory Banner (Original Parchment Sheet) */}
      {hud && hud.bossDefeatedBanner && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
          data-testid="quest-victory-modal"
        >
          <div className="bq-parchment-sheet w-full max-w-sm rounded-sm p-5 text-center">
            <Trophy className="mx-auto h-12 w-12 text-[#b6841c]" />
            <h2 className="bq-text-gold mt-2 text-xl font-extrabold">{strings.victoryTitle}</h2>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#231f1a]">
              {strings.victoryDesc}
            </p>
            <div className="bq-play-crest mt-4">
              <button
                type="button"
                onClick={() => engineRef.current?.dismissBossBanner()}
                className="bq-btn-red flex min-h-[48px] w-full items-center justify-center px-4 text-sm font-black uppercase"
              >
                {strings.continueExploring}
              </button>
            </div>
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
          onNavigate={(wx, wy) => {
            engineRef.current?.navigateToWorldTile(wx, wy);
            setActiveModal(null);
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'license' && (
        <LicenseModal strings={strings} onClose={() => setActiveModal(null)} />
      )}
    </div>
  );
};
