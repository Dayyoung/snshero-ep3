import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, BookOpen, Bot, Heart, Info, RotateCcw, Skull, Swords, Users, Volume2, VolumeX } from 'lucide-react';
import { loadQuestAssets } from './assets';
import { QuestAudioManager } from './audio';
import { FloatingJoystick } from './components/FloatingJoystick';
import { LiveChatPanel } from './components/LiveChatPanel';
import { OnlinePlayersModal, PkChallengeModal } from './components/OnlinePlayersModal';
import { QuestEndingCreditsOverlay } from './components/QuestEndingCreditsOverlay';
import {
  BossBottomDialogueBox,
  EpisodeStoryIntroCard,
  PrologueRecapOverlay,
  StoryNarrationBar,
} from './components/StoryCinematicOverlay';
import {
  CampaignMapModal,
  ChoicePopupModal,
  LicenseModal,
  NpcDialogueOverlay,
  RelicsModal,
  StageClearModal,
} from './components/QuestModals';
import { QuestSpriteIcon } from './components/QuestSpriteIcon';
import { BrowserQuestEngine } from './engine';
import { ITEM_LABELS } from './gameData';
import { detectInitialQuestLang, getQuestStrings } from './i18n';
import { clearQuestSave, loadQuestSettings, writeQuestSettings } from './storage';
import { PORTRAITS, STORY_RELICS } from './storyCampaign';
import type { HudSnapshot, QuestLang } from './types';

const QUEST_BACKDROP = "bg-[#201b2a] bg-[url('/quest-assets/webtoon/ui/title-backdrop.webp')] bg-cover bg-center bg-no-repeat";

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
  const [heroName, setHeroName] = useState<string>(() => (lang === 'ko' ? '카단' : 'Kadan'));
  const [activeModal, setActiveModal] = useState<'relics' | 'campaign' | 'license' | 'online' | null>(null);
  const [chatOpen, setChatOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true,
  );
  const [storyIntroEpisode, setStoryIntroEpisode] = useState<number | null>(null);
  const [showPrologueRecap, setShowPrologueRecap] = useState<boolean>(false);
  const prevStageRef = useRef<number | null>(null);
  const prologueShownRef = useRef<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BrowserQuestEngine | null>(null);
  const audioRef = useRef<QuestAudioManager | null>(null);

  const strings = useMemo(() => getQuestStrings(lang), [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'ko'
        ? 'SNSHero 퀘스트 — 카단의 여정 40화 스토리 액션 RPG'
        : 'SNSHero Quest — 40-Episode Story Action RPG';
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
          typeof savedSettings.zoom === 'number' && savedSettings.zoom >= 0.38 && savedSettings.zoom <= 4.5
            ? savedSettings.zoom
            : computeDefaultZoom();
        const engine = new BrowserQuestEngine(assets, audio, lang, initialZoom, autoPlay, (snapshot) => {
          setHud(snapshot);
          setAutoPlay((prev) => (prev === snapshot.autoPlay ? prev : snapshot.autoPlay));
        });
        engineRef.current = engine;
        const snap = engine.getHudSnapshot();
        setHeroName(snap.playerName || (lang === 'ko' ? '카단' : 'Kadan'));
        setHud(snap);

        if (canvasRef.current) {
          engine.attachCanvas(canvasRef.current);
        }

        (window as unknown as { __QUEST_DEBUG__?: unknown }).__QUEST_DEBUG__ = {
          getState: () => engine.getDebugSnapshot(),
          getHud: () => engine.getHudSnapshot(),
          setZoom: (z: number) => engine.setZoom(z),
          loadStage: (ep: number) => engine.selectAndPlayStage(ep),
          advanceSeamless: (ep: number) => engine.advanceToStageSeamless(ep),
          teleportTo: (x: number, y: number) => engine.teleportTo(x, y),
          teleportToRegion: (rid: number) => {
            const wp = assets.world.waypoints.find((w) => w.regionId === rid);
            if (wp) engine.teleportTo(wp.x, wp.y);
          },
          fastTravelRegion: (rid: number) => engine.fastTravelToRegion(rid),
          unlockAllCompanions: () => engine.unlockAllCompanionsForTest(),
          triggerBlessingChoice: () => engine.triggerBlessingChoiceForTest(),
          triggerNpcDialog: () => engine.triggerNpcDialogForTest(),
          clearCurrentStage: () => engine.clearCurrentStageForTest(),
          defeatBoss: () => engine.defeatCurrentBossForTest(),
        };
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load SNSHero Quest assets');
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
    if (!hud?.started) return;
    const cur = hud.currentStage;
    const prev = prevStageRef.current;
    if (prev !== cur) {
      if (prev === 0 && cur === 4 && !prologueShownRef.current) {
        prologueShownRef.current = true;
        setShowPrologueRecap(true);
      } else if (cur !== 4) {
        setShowPrologueRecap(false);
      }
      prevStageRef.current = cur;
      setStoryIntroEpisode(cur);
    }
  }, [hud?.started, hud?.currentStage]);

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

  const handleSelectStage = useCallback((ep: number) => {
    engineRef.current?.selectAndPlayStage(ep);
    setActiveModal(null);
  }, []);

  const handleFastTravelRegion = useCallback((regionId: number) => {
    engineRef.current?.fastTravelToRegion(regionId);
    setActiveModal(null);
  }, []);

  const handleNextStage = useCallback((nextEp: number) => {
    engineRef.current?.advanceToStageSeamless(nextEp);
  }, []);

  const handleReplayStage = useCallback((ep: number) => {
    engineRef.current?.selectAndPlayStage(ep);
  }, []);

  const handleOpenChaptersFromClear = useCallback(() => {
    engineRef.current?.dismissStageClearBanner();
    setActiveModal('campaign');
  }, []);

  const handleMoveToPeer = useCallback((peerId: string) => {
    const res = engineRef.current?.teleportToPeer(peerId);
    if (res?.ok) {
      setAutoPlay(true);
    }
    setActiveModal(null);
  }, []);

  const handleChallengePeer = useCallback((peerId: string) => {
    engineRef.current?.sendPkChallenge(peerId);
    setActiveModal(null);
  }, []);

  // Auto-revive after 2.5s during AUTO play
  useEffect(() => {
    if (!autoPlay || !hud?.isDead) return;
    const t = window.setTimeout(() => {
      engineRef.current?.respawnPlayer();
    }, 2500);
    return () => window.clearTimeout(t);
  }, [autoPlay, hud?.isDead]);

  const hpPct = hud && hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 100;
  const playfieldDisabled =
    !hud?.started ||
    Boolean(hud?.isDead) ||
    Boolean(hud?.activeChoice) ||
    Boolean(hud?.stageClearBanner) ||
    activeModal !== null;

  const coopBadgeLabel =
    hud?.coopTransport === 'LIVE_GLOBAL'
      ? strings.coopLiveGlobal
      : hud?.coopTransport === 'LIVE_LOCAL'
        ? strings.coopLiveLocal
        : strings.coopSolo;

  return (
    <div
      className="relative h-[100dvh] w-full overflow-hidden bg-[#0c0e14] text-[#f3efe2] select-none"
      onWheel={(e) => {
        if (playfieldDisabled || !engineRef.current) return;
        const cur = engineRef.current.getZoom();
        const factor = e.deltaY > 0 ? 0.9 : 1.1;
        handleZoomChange(cur * factor);
      }}
    >
      {/* Main illustrated canvas */}
      <canvas
        ref={canvasRef}
        data-testid="quest-canvas"
        className="block h-full w-full touch-none [image-rendering:auto]!"
      />

      {/* One-Handed Floating Joystick + Tap + Pinch Zoom */}
      {hud && hud.started && (
        <FloatingJoystick
          disabled={playfieldDisabled}
          getZoom={() => engineRef.current?.getZoom() ?? 2.0}
          onJoystickMove={(dx, dy) => engineRef.current?.setJoystickVector(dx, dy)}
          onTap={(cx, cy) => engineRef.current?.handleCanvasTap(cx, cy)}
          onZoomChange={handleZoomChange}
        />
      )}

      {/* Loading Screen */}
      {!hud && !loadError && (
        <div className={`${QUEST_BACKDROP} fixed inset-0 z-40 flex flex-col items-center justify-center px-4 text-center`}>
          <h1 className="bq-logo-text mb-5 text-3xl font-black tracking-tight sm:text-5xl">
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
        <div className={`${QUEST_BACKDROP} fixed inset-0 z-50 flex items-center justify-center p-4`}>
          <div className="bq-parchment-sheet max-w-sm rounded-sm p-5 text-center">
            <div className="text-base font-extrabold text-[#991b1b]">Load Error</div>
            <div className="mt-2 text-xs font-medium text-[#231f1a]">{loadError}</div>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {hud && !hud.started && (
        <div
          className={`${QUEST_BACKDROP} fixed inset-0 z-30 flex flex-col items-center justify-center p-3 sm:p-6`}
          data-testid="quest-title-screen"
        >
          <div className="mb-3 text-center sm:mb-4">
            <h1 className="bq-logo-text text-3xl font-black sm:text-5xl">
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
              <button
                type="button"
                data-testid="quest-license-btn-title"
                aria-label={strings.licenseBtn}
                onClick={() => setActiveModal('license')}
                className="bq-ribbon-tab absolute top-0 right-3 flex h-11 w-11 items-center justify-center rounded-b-md"
              >
                <Info className="h-4 w-4" />
              </button>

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
                  {hud.hasSave
                    ? strings.playContinue.replace('{ep}', String(hud.currentStage))
                    : strings.heroNameLabel}
                </div>

                {/* Kadan's official portrait and illustrated gear preview */}
                <div className="mt-3 flex items-center justify-center gap-2.5">
                  <div className="bq-npc-bust-frame h-14 w-14 overflow-hidden">
                    <img
                      src={PORTRAITS.kadan}
                      alt="Kadan"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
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

                {/* Crimson PLAY CTA */}
                <div className="bq-play-crest mt-4 w-full max-w-[250px]">
                  <button
                    type="submit"
                    data-testid="quest-play-btn"
                    className="bq-btn-red flex min-h-[48px] w-full items-center justify-center px-4 text-sm font-black tracking-wider uppercase sm:text-base"
                  >
                    {hud.hasSave
                      ? strings.playContinue.replace('{ep}', String(hud.currentStage))
                      : strings.playNew}
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="quest-title-chapters-btn"
                  onClick={() => setActiveModal('campaign')}
                  className="bq-btn-stone mt-2.5 flex min-h-[44px] w-full max-w-[250px] items-center justify-center gap-1.5 px-3 text-xs font-extrabold"
                >
                  <BookOpen className="h-4 w-4 text-amber-300" />
                  <span>{strings.openChapters}</span>
                </button>

                {hud.hasSave && (
                  <button
                    type="button"
                    data-testid="quest-reset-btn"
                    onClick={handleResetSave}
                    className="mt-2.5 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-3 text-xs font-bold text-[#7c2d12] underline hover:text-[#991b1b]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{strings.resetSave}</span>
                  </button>
                )}

                <p className="mt-2.5 text-[11px] font-medium leading-relaxed text-[#4a4337]">
                  {strings.controlsHintMobile}
                </p>
              </div>
            </div>
            <div className="bq-scroll-cylinder" />
          </form>
        </div>
      )}

      {/* In-Game Carved Stone HUD */}
      {hud && hud.started && (
        <>
          <header
            className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-1.5 px-2 pt-2 sm:px-4 sm:pt-3"
            data-testid="quest-hud"
          >
            <div className="flex flex-wrap items-start justify-between gap-1.5 sm:flex-nowrap">
              {/* Left Carved Stone Status Bar */}
              <div className="bq-stone-hud pointer-events-auto order-1 flex min-w-0 flex-1 max-w-[172px] flex-col gap-1 px-2 py-1.5 sm:max-w-[260px] sm:px-2.5 lg:max-w-xs">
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

                {/* Level, Reincarnation & XP Bar */}
                <div className="flex items-center gap-1.5 text-[9px] font-extrabold">
                  <span
                    data-testid="quest-hud-level"
                    className="rounded border border-amber-500/40 bg-amber-950/75 px-1 text-amber-300"
                  >
                    Lv.{hud.level}
                  </span>
                  {hud.reincarnation > 0 && (
                    <span
                      data-testid="quest-hud-reincarnation"
                      className="rounded border border-fuchsia-400/50 bg-fuchsia-950/75 px-1 text-fuchsia-300"
                    >
                      {lang === 'ko' ? `${hud.reincarnation}환생` : `NG+${hud.reincarnation}`}
                    </span>
                  )}
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-900/80 ring-1 ring-amber-500/25">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-150"
                      style={{
                        width: `${Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpToNext)) * 100))}%`,
                      }}
                    />
                  </div>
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
                    <div className="bq-text-gold truncate font-extrabold" data-testid="quest-hud-stage">
                      {lang === 'ko' ? hud.currentRegionNameKo : hud.currentRegionNameEn}
                    </div>
                    <div className="flex items-center gap-1 truncate font-semibold text-[#d6d3cd]">
                      <span>
                        EP {hud.currentStage} · {hud.waveIndex}/{hud.waveTotal}
                      </span>
                      <span>·</span>
                      <span
                        data-testid="quest-coop-badge"
                        className="inline-flex items-center gap-0.5 text-sky-300"
                      >
                        <Users className="h-2.5 w-2.5" />
                        {hud.coopCount} {coopBadgeLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {hud.activeCompanions.length > 0 && (
                  <div
                    data-testid="quest-hud-companions"
                    className="flex flex-wrap items-center gap-1 text-[9px] font-bold text-emerald-300"
                  >
                    <span>{strings.partyLabel}:</span>
                    {hud.activeCompanions.map((cid) => (
                      <span
                        key={cid}
                        className="rounded border border-emerald-500/40 bg-emerald-950/60 px-1 py-0.2"
                      >
                        {cid === 'celia'
                          ? strings.companionCelia
                          : cid === 'ignis'
                            ? strings.companionIgnis
                            : strings.companionGrimli}
                      </span>
                    ))}
                  </div>
                )}

                {hud.invincibleRemainingMs > 0 && (
                  <div className="text-[10px] font-extrabold text-orange-300">
                    {strings.invincible} ({Math.ceil(hud.invincibleRemainingMs / 1000)}s)
                  </div>
                )}
              </div>

              {/* Top Center Online Adventurers Counter & List Trigger Button */}
              <div className="pointer-events-none order-3 flex w-full justify-center sm:order-2 sm:w-auto sm:shrink-0">
                <button
                  type="button"
                  data-testid="quest-online-warp-btn"
                  onClick={() => setActiveModal('online')}
                  title={
                    lang === 'ko'
                      ? '클릭 시 접속 중인 모험가 목록을 열고 함께 사냥(이동) 또는 PK(전투)를 신청할 수 있습니다'
                      : 'Click to view online adventurers to hunt together or challenge to a PK duel'
                  }
                  aria-label={
                    lang === 'ko'
                      ? `현재 접속 ${hud.coopCount}명 · 클릭해 모험가 목록 열기`
                      : `${hud.coopCount} online · click to open adventurers list`
                  }
                  className="bq-btn-stone pointer-events-auto flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap px-3 py-1 text-xs font-extrabold"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      hud.coopTransport === 'LIVE_GLOBAL'
                        ? 'animate-pulse bg-emerald-400'
                        : hud.coopTransport === 'LIVE_LOCAL'
                          ? 'bg-amber-400'
                          : 'bg-stone-400'
                    }`}
                  />
                  <Users className="h-3.5 w-3.5 text-sky-300" />
                  <span className="bq-text-white tabular-nums">
                    {lang === 'ko' ? `접속 ${hud.coopCount}명` : `${hud.coopCount} Online`}
                  </span>
                  {hud.coopCount > 1 && (
                    <span className="text-[11px] font-black text-sky-300">
                      {lang === 'ko' ? '· 목록' : '· List'}
                    </span>
                  )}
                </button>
              </div>

              {/* Right Carved Stone Utility Buttons (all >= 44x44px) */}
              <div className="pointer-events-auto order-2 flex shrink-0 flex-wrap items-center justify-end gap-1 sm:order-3">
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
                  data-testid="quest-relics-btn"
                  aria-label={strings.relicsBtn}
                  onClick={() => setActiveModal('relics')}
                  className="bq-btn-stone flex h-11 w-11 items-center justify-center gap-1 sm:w-auto sm:px-2"
                >
                  <Award className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="bq-text-white hidden text-xs font-bold sm:inline">
                    {hud.collectedRelics.length}/{STORY_RELICS.length}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="quest-map-btn"
                  aria-label={strings.campaignMap}
                  onClick={() => setActiveModal('campaign')}
                  className="bq-btn-stone flex h-11 w-11 items-center justify-center text-sky-300"
                >
                  <BookOpen className="h-4 w-4" />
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

            {/* Active PK Duel Banner */}
            {hud.activePkDuel && (
              <div
                data-testid="quest-pk-hud-bar"
                className="bq-stone-hud pointer-events-auto mx-auto flex w-full max-w-sm items-center gap-2 border border-red-500/70 px-2.5 py-1.5"
              >
                <span className="inline-flex items-center gap-1 rounded bg-red-700 px-1.5 py-0.5 text-[9px] font-black text-white">
                  <Swords className="h-3 w-3" />
                  PK
                </span>
                <span className="max-w-[100px] truncate text-[11px] font-extrabold text-rose-300">
                  {hud.activePkDuel.opponentName}
                </span>
                <div className="bq-hp-track h-2.5 flex-1 overflow-hidden">
                  <div
                    className="bq-hp-fill h-full transition-all duration-150"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(
                          100,
                          (hud.activePkDuel.opponentHp / Math.max(1, hud.activePkDuel.opponentMaxHp)) * 100,
                        ),
                      )}%`,
                    }}
                  />
                </div>
                <span className="bq-text-white shrink-0 text-[10px] font-extrabold tabular-nums">
                  {hud.activePkDuel.opponentHp}
                </span>
                <button
                  type="button"
                  data-testid="quest-pk-forfeit-btn"
                  onClick={() => engineRef.current?.forfeitPkDuel()}
                  className="bq-btn-stone flex min-h-[28px] items-center px-2 text-[10px] font-bold text-stone-200"
                >
                  {lang === 'ko' ? '기권' : 'Forfeit'}
                </button>
              </div>
            )}

            {/* Active Boss HP Bar */}
            {hud.activeBoss && (
              <div
                data-testid="quest-boss-hp-bar"
                className="bq-stone-hud mx-auto flex w-full max-w-sm items-center gap-2 px-2.5 py-1"
              >
                <span className="rounded bg-[#991b1b] px-1.5 py-0.5 text-[9px] font-black text-white">
                  {strings.bossLabel}
                </span>
                <span className="bq-text-gold max-w-[110px] truncate text-[11px] font-extrabold">
                  {hud.activeBoss.name}
                </span>
                <div className="bq-hp-track h-2.5 flex-1 overflow-hidden">
                  <div
                    className="bq-hp-fill h-full transition-all duration-150"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100),
                      )}%`,
                    }}
                  />
                </div>
                <span className="bq-text-white shrink-0 text-[10px] font-extrabold tabular-nums">
                  {hud.activeBoss.hp}
                </span>
              </div>
            )}

            {hud.toastMessage && (
              <div className="bq-parchment-sheet pointer-events-none mx-auto max-w-xs rounded-sm px-3 py-1.5 text-center text-xs font-bold text-[#231f1a]">
                {hud.toastMessage}
              </div>
            )}
          </header>

          {/* Non-blocking Episode / Act Webtoon Story Intro Card */}
          {storyIntroEpisode !== null &&
            !hud.activeChoice &&
            !hud.stageClearBanner &&
            !hud.activePkDuel &&
            !showPrologueRecap && (
            <EpisodeStoryIntroCard
              lang={lang}
              episode={storyIntroEpisode}
              onClose={() => setStoryIntroEpisode(null)}
            />
          )}

          {/* Subtle bottom cinema narration subtitle while no dialogue overlay is active */}
          {!hud.activeChoice && !hud.bossCutin && !hud.stageClearBanner && !showPrologueRecap && (
            <StoryNarrationBar lang={lang} episode={hud.currentStage} />
          )}

          {/* Unified Bottom Boss Dialogue Box (Intro / Phase 70%·35% / Defeat) */}
          {hud.bossCutin && !hud.activeChoice && (
            <BossBottomDialogueBox lang={lang} bossCutin={hud.bossCutin} />
          )}

          {/* Toggleable Live WebSocket Chat Panel (auto-hidden when any bottom dialogue is open) */}
          <LiveChatPanel
            lang={lang}
            open={chatOpen}
            dialogueActive={Boolean(hud.activeChoice || hud.bossCutin || hud.stageClearBanner)}
            messages={hud.chatMessages || []}
            onToggleOpen={() => setChatOpen((prev) => !prev)}
            onSendMessage={(txt) => {
              engineRef.current?.sendLiveChat(txt);
            }}
          />

          {/* Subtle bottom carved-stone objective pill */}
          <div className="pointer-events-none fixed inset-x-0 bottom-2 z-20 flex justify-center px-3">
            <div
              data-testid="quest-bottom-pill"
              className="bq-stone-hud max-w-[calc(100vw-118px)] truncate px-3 py-1 text-[10px] font-bold text-[#f3efe2] sm:max-w-md"
            >
              {hud.autoPlay && hud.followAllyName
                ? `AUTO · ${hud.followAllyName} ${lang === 'ko' ? '동행 중' : 'Party'}`
                : hud.autoPlay && hud.autoObjective
                  ? `AUTO → ${hud.autoObjective[lang]}`
                  : !hud.storyNpcTalked
                    ? `${hud.storyNpcName}: ${strings.storyNpcHint}`
                    : `${lang === 'ko' ? hud.stageTitleKo : hud.stageTitleEn} · ${strings.storyNpcDone}`}
            </div>
          </div>
        </>
      )}

      {/* Story NPC Bust + Bottom Dialogue Box OR Blessing/Loot Choice Popup */}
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

      {/* Death / Respawn Modal */}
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

      {/* EP 40 Finale Ending Credits + Reincarnation Modal OR Standard Stage Clear Modal */}
      {hud && hud.stageClearBanner && hud.stageClearBanner.isFinaleEnding ? (
        <QuestEndingCreditsOverlay
          lang={lang}
          banner={hud.stageClearBanner}
          level={hud.level}
          autoPlay={autoPlay}
          onConfirmReincarnation={() => engineRef.current?.confirmReincarnation()}
        />
      ) : (
        hud &&
        hud.stageClearBanner && (
          <StageClearModal
            lang={lang}
            strings={strings}
            banner={hud.stageClearBanner}
            autoPlay={autoPlay}
            onNextStage={handleNextStage}
            onReplay={handleReplayStage}
            onOpenChapters={handleOpenChaptersFromClear}
          />
        )
      )}

      {/* Modals */}
      {hud && activeModal === 'relics' && (
        <RelicsModal
          lang={lang}
          strings={strings}
          hud={hud}
          onClose={() => setActiveModal(null)}
        />
      )}

      {hud && activeModal === 'campaign' && (
        <CampaignMapModal
          lang={lang}
          strings={strings}
          hud={hud}
          onSelectStage={handleSelectStage}
          onFastTravelRegion={handleFastTravelRegion}
          onClose={() => setActiveModal(null)}
        />
      )}

      {hud && activeModal === 'online' && (
        <OnlinePlayersModal
          lang={lang}
          coopCount={hud.coopCount}
          peers={hud.onlinePeers}
          onMoveToPeer={handleMoveToPeer}
          onChallengePeer={handleChallengePeer}
          onClose={() => setActiveModal(null)}
        />
      )}

      {hud && hud.incomingPkChallenge && (
        <PkChallengeModal
          lang={lang}
          challenge={hud.incomingPkChallenge}
          onAccept={() => engineRef.current?.acceptPkChallenge()}
          onDecline={() => engineRef.current?.declinePkChallenge('manual')}
        />
      )}

      {showPrologueRecap && (
        <PrologueRecapOverlay lang={lang} onComplete={() => setShowPrologueRecap(false)} />
      )}

      {activeModal === 'license' && (
        <LicenseModal strings={strings} onClose={() => setActiveModal(null)} />
      )}
    </div>
  );
};
