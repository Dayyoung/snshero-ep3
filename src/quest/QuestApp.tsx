import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Award,
  BookOpen,
  Building2,
  Castle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudRain,
  CloudSnow,
  Disc3,
  Film,
  Flame,
  Gamepad2,
  Gift,
  Heart,
  HelpCircle,
  Lock,
  Mail,
  MapPin,
  Menu,
  Moon,
  Music,
  Package,
  Settings,
  Skull,
  Smartphone,
  Sparkles,
  Store,
  Sun,
  Sunrise,
  Sunset,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { type LoadedQuestAssets, ensureQuestSpriteSheets, loadQuestAssets } from './assets';
import { QuestAudioManager } from './audio';
import {
  getCrazyGamesMuteAudio,
  initCrazyGamesSdk,
  isCrazyGamesPortal,
  portalGameplayStart,
  portalGameplayStop,
  portalHappyTime,
  portalLoadingStart,
  portalLoadingStop,
  subscribeCrazyGamesAudioMute,
} from '../hearthstone/portalBridge';
import { preloadDiaXmasAssets } from '../dia/quarterViewPatch';
import type { ArenaResultPayload } from './arenaEngine';
import {
  consumeQuestReturnSnapshot,
  navigateToStandalone,
  saveQuestReturnSnapshot,
  type QuestStandaloneSlug,
} from './standaloneBridge';
import {
  buildDeepLinkEntryToast,
  parseQuestDeepLink,
  stripQuestDeepLinkParams,
  trackQuestGrowthEvent,
} from './shareBridge';
import { FloatingJoystick } from './components/FloatingJoystick';
import { LiveChatPanel } from './components/LiveChatPanel';
import {
  QuestOverlayClose,
  QuestOverlayPanel,
  overlayPrimary,
  overlaySecondary,
  overlaySection,
  overlaySelected,
  overlaySurface,
} from './components/QuestOverlayPanel';
import { QuestTopLeftHudCard } from './components/QuestTopLeftHudCard';
import { QuestBottomHud } from './components/QuestBottomHud';
import { QuestAiAutoButton } from './components/QuestAiAutoButton';
import { QuestAdSenseShell } from './components/QuestAdSenseShell';
import { castDiaSkillBarSlot } from '../dia/diaArenaSkillsBridge';
import { getDiaUiVfxUrl } from '../dia/diaUiVfxAssets';
import { isDiaRuntimeActive } from '../dia/diaViewMode';
import { initQuestH5GamesAds, requestQuestReviveAd, syncQuestH5AdSound } from './services/h5RewardedAds';
import { ActFloralTitleBanner, ActSummaryWebtoonModal } from './components/ActSummaryTransitionModal';
import { loadColosseumState } from './colosseumStore';
import { getDiaChronicleDiscoveredSet, openDiaInventoryWindow } from '../dia/diaRpgState';
import { DIA_D2_RUNES } from '../dia/diaD2ConsumablesAndRunes';
import { ALL_DIA_SET_PIECES, DIA_D2_RUNEWORDS, DIA_D2_UNIQUES } from '../dia/diaD2UniquesSetsRunewords';
import { PwaPushSetupModal } from '../components/PwaPushSetupModal';
import { usePwaInstall } from '../lib/pwaInstall';
import { getNotificationPermissionState } from './mailboxStore';

const ElwinFacilityModal = lazy(() =>
  import('./components/ElwinFacilityModals').then((m) => ({ default: m.ElwinFacilityModal })),
);
const ElwinMailboxModal = lazy(() =>
  import('./components/ElwinMailboxModal').then((m) => ({ default: m.ElwinMailboxModal })),
);
const OstAlbumModal = lazy(() =>
  import('./components/OstAlbumModal').then((m) => ({ default: m.OstAlbumModal })),
);
const InventoryModal = lazy(() =>
  import('./components/InventoryModal').then((m) => ({ default: m.InventoryModal })),
);
const OnlinePlayersModal = lazy(() =>
  import('./components/OnlinePlayersModal').then((m) => ({ default: m.OnlinePlayersModal })),
);
const PkChallengeModal = lazy(() =>
  import('./components/OnlinePlayersModal').then((m) => ({ default: m.PkChallengeModal })),
);
const FarmAltarModal = lazy(() =>
  import('./components/FarmAltarModal').then((m) => ({ default: m.FarmAltarModal })),
);
const QuestArenaOverlay = lazy(() =>
  import('./components/QuestArenaOverlay').then((m) => ({ default: m.QuestArenaOverlay })),
);
const QuestSupplyShopModal = lazy(() =>
  import('./components/QuestSupplyShopModal').then((m) => ({ default: m.QuestSupplyShopModal })),
);
import { KingsmarchMapOverlay } from './components/KingsmarchMapOverlay';
import {
  collectDistrictReward,
  getReadyDistrictCount,
  isDistrictRewardReady,
  loadTownState,
  saveTownState,
  tickTownProduction,
  type TownDistrictId,
  type TownManagementState,
} from './townManagement';
const CharacterOthelloModal = lazy(() =>
  import('./components/CharacterOthelloModal').then((m) => ({ default: m.CharacterOthelloModal })),
);
const BoatFishingModal = lazy(() =>
  import('./components/BoatFishingModal').then((m) => ({ default: m.BoatFishingModal })),
);
const QuestEndingCreditsOverlay = lazy(() =>
  import('./components/QuestEndingCreditsOverlay').then((m) => ({
    default: m.QuestEndingCreditsOverlay,
  })),
);
import {
  SantaGoblinEventModal,
  SANTA_GOBLIN_EVENT_DISMISSED_KEY,
} from './components/SantaGoblinEventModal';
import {
  ScarecrowTutorialOverlay,
  isTutorialDone,
  resetAllTutorials,
  type TutorialMode,
} from './components/ScarecrowTutorialOverlay';
function getQuestLogoUrl(lang: QuestLang): string {
  return lang === 'ko' ? '/hs-assets/brand/logo-ko.webp' : '/hs-assets/brand/logo-en.webp';
}
import {
  buildPayPalCheckoutUrl,
  checkAndProcessGamePaymentReturn,
  ensureStarterQuestChests,
  getPaymentPopupBridgeParams,
  getPendingQuestChests,
  isHsGameAdRemoved,
  launchPayAppCheckoutInCurrentWindow,
  type GamePaymentReturnResult,
} from '../hearthstone/paymentGateway';
import { formatSiegeCountdown } from './worldSiege';
import {
  QuestUltimateFxOverlay,
  mapSkillIdToUltimateKind,
  type QuestUltimateEvent,
  type QuestUltimateKind,
} from './components/QuestUltimateFxOverlay';
import { BossBottomDialogueBox } from './components/StoryCinematicOverlay';
const CampaignMapModal = lazy(() =>
  import('./components/QuestModals').then((m) => ({ default: m.CampaignMapModal })),
);
const ChoicePopupModal = lazy(() =>
  import('./components/QuestModals').then((m) => ({ default: m.ChoicePopupModal })),
);
const LicenseModal = lazy(() =>
  import('./components/QuestModals').then((m) => ({ default: m.LicenseModal })),
);
const NpcDialogueOverlay = lazy(() =>
  import('./components/QuestModals').then((m) => ({ default: m.NpcDialogueOverlay })),
);
const QuestSettingsModal = lazy(() =>
  import('./components/QuestModals').then((m) => ({ default: m.QuestSettingsModal })),
);
const RelicsModal = lazy(() =>
  import('./components/QuestModals').then((m) => ({ default: m.RelicsModal })),
);
const StageClearModal = lazy(() =>
  import('./components/QuestModals').then((m) => ({ default: m.StageClearModal })),
);
import { QuestSpriteIcon } from './components/QuestSpriteIcon';
import { WhirlwindTransitionOverlay } from './components/WhirlwindTransitionOverlay';
import type { LibraryLibrarianDef, TavernNpcDef } from './elwinHubData';
import { QUEST_OST_TRACKS, TOWER_BOSS_OST_IDS, TOWER_WAVE_OST_IDS } from './ostCatalog';
import { STORY_STAGES, getStageTitle } from './storyCampaign';
import { NOVEL_MAP_LANDMARKS } from './novelWorldMapData';
import { BrowserQuestEngine } from './engine';
import { ITEM_LABELS } from './gameData';
import { detectInitialQuestLang, getQuestStrings } from './i18n';
import { getUnclaimedMailCount } from './mailboxStore';
import { getTimeOfDayLighting, getWeatherMeta } from './openWorldData';
import {
  EQUIP_BASE_TEMPLATES,
  QUEST_ACTIVE_SKILLS,
  QUEST_RUNES,
  getArenaConfigForEpisode,
  getFieldSkirmishArenaConfig,
  getInfiniteTowerConfig,
  getWhimsydaleArenaConfig,
} from './rpgData';
import { clearQuestSave, loadQuestSave, loadQuestSettings, writeQuestSettings } from './storage';
import { STORY_RELICS } from './storyCampaign';
import type { ArenaLaunchRequest, ElwinFacilityId, HudSnapshot, MobKind, QuestLang, TimeOfDayPhase, VehicleKind, WeatherKind } from './types';

const MAX_QUEST_ZOOM = 6.0;

function computeDefaultZoom(viewportW?: number, viewportH?: number): number {
  if (typeof window === 'undefined') return 2.2;
  const w = viewportW && viewportW > 0 ? viewportW : window.innerWidth;
  const h = viewportH && viewportH > 0 ? viewportH : window.innerHeight;

  let base: number;
  if (w <= 500) {
    base = 2.05;
  } else if (w < 768) {
    base = 2.4;
  } else if (w < 1024) {
    base = 2.8;
  } else if (w < 1280) {
    base = 3.1;
  } else if (w < 1600) {
    base = 3.45;
  } else if (w < 2200) {
    base = 3.95;
  } else if (w < 3000) {
    base = 4.6;
  } else {
    base = 5.25;
  }

  // Keep at least ~13.5 vertical tiles visible on wide-but-short desktop windows
  if (w > 500 && h > 0) {
    const maxByHeight = Math.max(2.05, h / (16 * 13.5));
    base = Math.min(base, maxByHeight);
  }

  return Number(Math.max(2.05, Math.min(MAX_QUEST_ZOOM, base)).toFixed(2));
}

export const QuestApp: React.FC = () => {
  const savedSettings = useMemo(() => loadQuestSettings(), []);
  const [popupBridge] = useState(() => getPaymentPopupBridgeParams());
  const [popupBridgeStatus, setPopupBridgeStatus] = useState<'launching' | 'ready' | 'error'>('launching');
  const [popupReturnDone, setPopupReturnDone] = useState<GamePaymentReturnResult | null>(null);
  const isPaymentPopup =
    popupBridge.isBridge ||
    Boolean(popupReturnDone) ||
    (typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).has('payapp_success') &&
      new URLSearchParams(window.location.search).get('from_popup') === '1');
  const isCrazyGames = isCrazyGamesPortal();
  const [lang, setLang] = useState<QuestLang>(() =>
    isCrazyGames ? 'en' : detectInitialQuestLang(savedSettings.lang),
  );
  const [sfxMuted, setSfxMuted] = useState<boolean>(() =>
    (isCrazyGames && getCrazyGamesMuteAudio()) ||
    (typeof savedSettings.sfxMuted === 'boolean' ? savedSettings.sfxMuted : Boolean(savedSettings.muted)),
  );
  const [bgmMuted, setBgmMuted] = useState<boolean>(() =>
    (isCrazyGames && getCrazyGamesMuteAudio()) ||
    (typeof savedSettings.bgmMuted === 'boolean' ? savedSettings.bgmMuted : Boolean(savedSettings.muted)),
  );
  const muted = sfxMuted && bgmMuted;
  // Restore persisted AUTO mode state across page reloads
  const [autoPlay, setAutoPlay] = useState<boolean>(() => Boolean(savedSettings.autoPlay));
  const autoPlayRef = useRef<boolean>(autoPlay);
  autoPlayRef.current = autoPlay;
  const [loadPct, setLoadPct] = useState<number>(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadRetryKey, setLoadRetryKey] = useState<number>(0);
  const [loadSlow, setLoadSlow] = useState<boolean>(false);
  const [loadStalled, setLoadStalled] = useState<boolean>(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [heroName, setHeroName] = useState<string>(() => (lang === 'ko' ? '카단' : 'Kadan'));
  const [activeModal, setActiveModal] = useState<
    'relics' | 'campaign' | 'license' | 'online' | 'inventory' | 'ost' | 'supply' | 'settings' | null
  >(null);
  const [townState, setTownState] = useState<TownManagementState>(() => loadTownState());
  const [selectedTownDistrictId, setSelectedTownDistrictId] = useState<TownDistrictId | null>(null);
  const [townReadyCount, setTownReadyCount] = useState<number>(() => getReadyDistrictCount(loadTownState()));
  const [supplyOpenTarget, setSupplyOpenTarget] = useState<'default' | 'ad_removal'>('default');
  const [tutorialMode, setTutorialMode] = useState<TutorialMode | null>(null);
  const autoTutFieldFiredRef = useRef(false);
  const autoTutVillageFiredRef = useRef(false);
  const worldMapStripRef = useRef<HTMLDivElement>(null);
  // Episode 0 training (field/tower tutorial or prior to clearing EP 1) forces AUTO mode ON
  const isEpisode0AutoForced = Boolean(
    hud?.started &&
      (tutorialMode === 'field' ||
        !isTutorialDone('field') ||
        !isTutorialDone('tower') ||
        ((hud.currentStage || 1) === 1 && (hud.clearedStages?.length ?? 0) === 0)),
  );
  const isEpisode0AutoForcedRef = useRef<boolean>(isEpisode0AutoForced);
  isEpisode0AutoForcedRef.current = isEpisode0AutoForced;
  const [ostPreviewing, setOstPreviewing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const pwa = usePwaInstall();
  const [showPwaGuide, setShowPwaGuide] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState(),
  );
  const handleOpenPushSetup = useCallback(() => {
    setPushPermission(getNotificationPermissionState());
    setShowPwaGuide(true);
  }, []);
  const [whirlwindReq, setWhirlwindReq] = useState<ArenaLaunchRequest | null>(null);
  const [activeArenaReq, setActiveArenaReq] = useState<ArenaLaunchRequest | null>(null);
  const [arenaBossActive, setArenaBossActive] = useState<boolean>(false);
  const [farmRepeatEpisode, setFarmRepeatEpisode] = useState<number | null>(null);
  const [farmRepeatCount, setFarmRepeatCount] = useState<number>(0);
  const [farmAltarManualOpen, setFarmAltarManualOpen] = useState<boolean>(false);
  const farmRepeatRef = useRef<number | null>(null);
  farmRepeatRef.current = farmRepeatEpisode;
  const arenaSessionIdRef = useRef<number>(0);
  const towerWaveRotRef = useRef<number>(0);
  const towerBossRotRef = useRef<number>(0);
  const lastTowerBgmKeyRef = useRef<string | null>(null);
  const [tavernNpcConfirm, setTavernNpcConfirm] = useState<TavernNpcDef | null>(null);
  const [libraryNpcModal, setLibraryNpcModal] = useState<LibraryLibrarianDef | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [actFloralBanner, setActFloralBanner] = useState<1 | 2 | 3 | 4 | null>(null);
  const [pendingActSummary, setPendingActSummary] = useState<{
    completedAct: 1 | 2 | 3;
    nextAct: 2 | 3 | 4;
    nextEp: number;
  } | null>(null);
  const [colosseumStreak, setColosseumStreak] = useState<number>(() => loadColosseumState().aiKillStreak);
  const [reviveAdStatus, setReviveAdStatus] = useState<'idle' | 'playing' | 'unavailable' | 'dismissed'>('idle');
  const reviveAdStartedRef = useRef<boolean>(false);
  const prevReincarnationRef = useRef<number | null>(null);
  const [storyIntroEpisode, setStoryIntroEpisode] = useState<number | null>(null);
  const [fieldUltFx, setFieldUltFx] = useState<QuestUltimateEvent | null>(null);
  const [fieldShakeSeq, setFieldShakeSeq] = useState<number>(0);
  const [fieldShakeActive, setFieldShakeActive] = useState<boolean>(false);
  const [siegeOpen, setSiegeOpen] = useState<boolean>(false);
  const [fishingGameOpen, setFishingGameOpen] = useState<boolean>(false);
  const [othelloOpen, setOthelloOpen] = useState<boolean>(false);
  const [showSantaEventModal, setShowSantaEventModal] = useState<boolean>(false);
  const santaEventShownThisSessionRef = useRef<boolean>(false);
  const [ep4ModalOpen, setEp4ModalOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? Boolean((window as any).__DIA_EP4_MODAL_OPEN__) : false,
  );

  useEffect(() => {
    const onEp4Changed = (e: Event) => {
      const detail = (e as CustomEvent<{ open?: boolean }>).detail;
      setEp4ModalOpen(Boolean(detail?.open));
    };
    window.addEventListener('snshero:dia-ep4-modal-changed', onEp4Changed);
    return () => window.removeEventListener('snshero:dia-ep4-modal-changed', onEp4Changed);
  }, []);

  useEffect(() => {
    if (
      menuOpen &&
      (activeModal !== null ||
        tutorialMode !== null ||
        Boolean(hud?.worldMapOverview) ||
        Boolean(hud?.pendingFacilityModal) ||
        Boolean(libraryNpcModal) ||
        Boolean(tavernNpcConfirm) ||
        siegeOpen ||
        fishingGameOpen ||
        othelloOpen)
    ) {
      setMenuOpen(false);
    }
  }, [
    menuOpen,
    activeModal,
    tutorialMode,
    hud?.worldMapOverview,
    hud?.pendingFacilityModal,
    libraryNpcModal,
    tavernNpcConfirm,
    siegeOpen,
    fishingGameOpen,
    othelloOpen,
  ]);

  useEffect(() => {
    const canShoreFish = Boolean(engineRef.current?.isShoreFishingActive?.());
    if ((hud?.activeVehicle !== 'ship' && !canShoreFish) || hud?.worldMode !== 'field' || activeArenaReq || siegeOpen) {
      engineRef.current?.setShoreFishingActive?.(false);
      setFishingGameOpen(false);
    }
  }, [hud?.activeVehicle, hud?.worldMode, activeArenaReq, siegeOpen]);
  const [ownedChestCount, setOwnedChestCount] = useState<number>(() => ensureStarterQuestChests().length);
  const fieldShakeTimerRef = useRef<number | null>(null);
  const fieldUltSeqRef = useRef<number>(0);
  const prevStageRef = useRef<number | null>(null);

  const fireFieldUltimateCutIn = useCallback((kind: QuestUltimateKind) => {
    fieldUltSeqRef.current += 1;
    setFieldUltFx({ seq: fieldUltSeqRef.current, kind });
    setFieldShakeSeq((s) => s + 1);
    setFieldShakeActive(true);
    if (fieldShakeTimerRef.current) window.clearTimeout(fieldShakeTimerRef.current);
    fieldShakeTimerRef.current = window.setTimeout(() => setFieldShakeActive(false), 950);
  }, []);

  useEffect(() => {
    const syncChests = () => setOwnedChestCount(getPendingQuestChests().length);
    window.addEventListener('snshero_supply_updated', syncChests);
    window.addEventListener('storage', syncChests);
    return () => {
      window.removeEventListener('snshero_supply_updated', syncChests);
      window.removeEventListener('storage', syncChests);
      if (fieldShakeTimerRef.current) window.clearTimeout(fieldShakeTimerRef.current);
    };
  }, []);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const assetsRef = useRef<LoadedQuestAssets | null>(null);
  const engineRef = useRef<BrowserQuestEngine | null>(null);
  const audioRef = useRef<QuestAudioManager | null>(null);
  const zoomManualRef = useRef<boolean>(Boolean(savedSettings.zoomManual));
  const [currentZoom, setCurrentZoom] = useState<number>(() =>
    savedSettings.zoomManual === true && typeof savedSettings.zoom === 'number'
      ? savedSettings.zoom
      : computeDefaultZoom(),
  );

  const getViewportDefaultZoom = useCallback(() => {
    const parent = canvasRef.current?.parentElement;
    return computeDefaultZoom(parent?.clientWidth, parent?.clientHeight);
  }, []);

  const strings = useMemo(() => getQuestStrings(lang), [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = isCrazyGames
      ? "SNSHero: Kadan's Journey"
      : lang === 'ko'
        ? 'SNSHero 퀘스트 — 카단의 여정 40화 스토리 액션 RPG'
        : 'SNSHero Quest — 40-Episode Story Action RPG';
    try {
      window.localStorage.setItem('hero_language', lang);
      window.localStorage.setItem('snshero_lang', lang);
      const url = new URL(window.location.href);
      if (url.searchParams.has('lang')) {
        url.searchParams.set('lang', lang);
        window.history.replaceState(null, '', url.toString());
      }
    } catch {
      // ignore storage / history errors
    }
  }, [lang]);

  const persistSettingsSnapshot = useCallback(
    (nextAuto: boolean, nextZoom?: number) => {
      writeQuestSettings({
        lang,
        muted: sfxMuted && bgmMuted,
        sfxMuted,
        bgmMuted,
        autoPlay: nextAuto,
        zoom:
          nextZoom ??
          engineRef.current?.getZoom() ??
          (zoomManualRef.current && typeof savedSettings.zoom === 'number'
            ? savedSettings.zoom
            : getViewportDefaultZoom()),
        zoomManual: zoomManualRef.current,
      });
    },
    [lang, sfxMuted, bgmMuted, savedSettings.zoom, getViewportDefaultZoom],
  );

  useEffect(() => {
    persistSettingsSnapshot(autoPlay);
  }, [persistSettingsSnapshot, autoPlay]);

  // CrazyGames SDK v3 lifecycle, loading state & audio mute synchronization
  useEffect(() => {
    if (!isCrazyGames) return;
    void initCrazyGamesSdk();
    portalLoadingStart();
    const unsubMute = subscribeCrazyGamesAudioMute((cgMuted) => {
      audioRef.current?.setMuted(cgMuted);
      setSfxMuted(cgMuted);
      setBgmMuted(cgMuted);
    });
    return () => {
      unsubMute();
      portalGameplayStop();
    };
  }, [isCrazyGames]);

  useEffect(() => {
    if (!isCrazyGames) return;
    const isPlaying = Boolean(hud?.started && !hud?.isDead && !activeModal);
    if (isPlaying) {
      portalGameplayStart();
    } else {
      portalGameplayStop();
    }
  }, [isCrazyGames, hud?.started, hud?.isDead, activeModal]);

  const lastHappyBannerRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isCrazyGames || !hud?.stageClearBanner) return;
    const key = `${hud.stageClearBanner.episode}:${hud.stageClearBanner.title}`;
    if (lastHappyBannerRef.current === key) return;
    lastHappyBannerRef.current = key;
    portalHappyTime();
  }, [isCrazyGames, hud?.stageClearBanner]);

  useEffect(() => {
    if (isPaymentPopup || hud || loadError) {
      setLoadSlow(false);
      setLoadStalled(false);
      return;
    }
    setLoadSlow(false);
    setLoadStalled(false);
    const slowTimer = window.setTimeout(() => setLoadSlow(true), 5000);
    const stallTimer = window.setTimeout(() => setLoadStalled(true), 12000);
    const timeoutTimer = window.setTimeout(() => {
      setLoadError(
        lang === 'ko'
          ? '네트워크 응답이 지연되어 게임 에셋을 불러오지 못했습니다. 다시 시도하거나 새로고침해 주세요.'
          : 'Game assets took too long to load. Please retry or reload the page.',
      );
    }, 25000);
    return () => {
      window.clearTimeout(slowTimer);
      window.clearTimeout(stallTimer);
      window.clearTimeout(timeoutTimer);
    };
  }, [isPaymentPopup, hud, loadError, loadRetryKey, lang]);

  useEffect(() => {
    if (isPaymentPopup) return;
    let cancelled = false;
    setLoadError(null);
    setLoadPct(0);
    const audio = new QuestAudioManager(sfxMuted, bgmMuted);
    audioRef.current = audio;

    loadQuestAssets((pct) => {
      if (!cancelled) setLoadPct(Math.min(96, pct));
    })
      .then(async (assets) => {
        if (cancelled) return;
        assetsRef.current = assets;
        const initialZoom =
          savedSettings.zoomManual === true &&
          typeof savedSettings.zoom === 'number' &&
          savedSettings.zoom >= 0.07 &&
          savedSettings.zoom <= MAX_QUEST_ZOOM
            ? savedSettings.zoom
            : getViewportDefaultZoom();
        setCurrentZoom(initialZoom);
        let suppressBootHud = true;
        const engine = new BrowserQuestEngine(assets, audio, lang, initialZoom, autoPlayRef.current, (snapshot) => {
          if (suppressBootHud) return;
          setHud(snapshot);
          if (isEpisode0AutoForcedRef.current) {
            if (!autoPlayRef.current) {
              autoPlayRef.current = true;
              setAutoPlay(true);
            }
            if (!snapshot.autoPlay) {
              engine.setAutoPlay(true);
            }
            return;
          }
          if (autoPlayRef.current !== snapshot.autoPlay) {
            autoPlayRef.current = snapshot.autoPlay;
            setAutoPlay(snapshot.autoPlay);
          }
        });
        engine.setOnTavernNpcCallback((npc) => {
          setTavernNpcConfirm(npc);
        });
        engine.setOnLibraryNpcCallback((npc) => {
          setLibraryNpcModal(npc);
        });
        engine.setOnScarecrowNpcCallback(() => {
          setTutorialMode('field');
        });
        engineRef.current = engine;

        try {
          const sp = new URLSearchParams(window.location.search);
          const retParam = sp.get('return');
          const fromParam = sp.get('from');
          const pendingTavernReturn = (() => {
            try {
              const flag = sessionStorage.getItem('snshero_quest_return_tavern') === '1';
              if (flag) sessionStorage.removeItem('snshero_quest_return_tavern');
              return flag;
            } catch {
              return false;
            }
          })();
          if (fromParam) {
            const returnSnap = consumeQuestReturnSnapshot();
            if (returnSnap) {
              engine.restoreStandaloneReturnSnapshot(returnSnap);
            }
            if (!engine.getHudSnapshot().started) engine.startGame();
            sp.delete('from');
            const qs = sp.toString();
            const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
            window.history.replaceState(null, '', cleanUrl);
          } else if (retParam === 'hub') {
            engine.unlockElwinHubForTest();
            engine.startGame();
            engine.enterElwinHub();
            sp.delete('return');
            const qs = sp.toString();
            const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
            window.history.replaceState(null, '', cleanUrl);
          } else if (retParam === 'tavern' || pendingTavernReturn) {
            engine.unlockElwinHubForTest();
            engine.startGame();
            engine.enterTavernInterior();
            if (retParam) {
              sp.delete('return');
              const qs = sp.toString();
              const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
              window.history.replaceState(null, '', cleanUrl);
            }
          } else {
            const deepLink = parseQuestDeepLink(window.location.search);
            if (!engine.getHudSnapshot().started) {
              engine.startGame();
            }
            if (deepLink) {
              if (deepLink.episode) {
                engine.unlockAndPlayEpisodeFromDeepLink(deepLink.episode);
              }
              const supply = engine.grantDeepLinkWelcomeSupply(deepLink.kind);
              const baseToast = buildDeepLinkEntryToast(deepLink, lang);
              const totalPotions = supply ? supply.hpPotions + supply.mpPotions : 0;
              const supplyTag = supply
                ? lang === 'ko'
                  ? ` (+${supply.gold}G · 포션 +${totalPotions} 보급)`
                  : ` (+${supply.gold}G & +${totalPotions} Potions)`
                : '';
              engine.showToast(`${baseToast}${supplyTag}`, 5200);
              trackQuestGrowthEvent('quest_deep_link_entry', {
                kind: deepLink.kind,
                episode: deepLink.episode,
                tower_floor: deepLink.towerFloor,
                utm_source: deepLink.utmSource,
                challenge: deepLink.challenge,
                supply_granted: Boolean(supply),
                lang,
              });
              stripQuestDeepLinkParams();
            }
          }
        } catch {
          if (!engine.getHudSnapshot().started) {
            engine.startGame();
          }
        }

        // Wait for the starting scene's 8x3 sprite sheets & festive props before dismissing loading screen
        await Promise.race([
          Promise.all([
            ensureQuestSpriteSheets(assets, engine.getCurrentSceneSpriteKeys()),
            preloadDiaXmasAssets(),
          ]),
          new Promise<void>((r) => window.setTimeout(r, 4500)),
        ]);
        if (cancelled) {
          engine.detach();
          return;
        }
        setLoadPct(100);
        if (isCrazyGames) {
          portalLoadingStop();
        }

        suppressBootHud = false;
        const snap = engine.getHudSnapshot();
        setHeroName(snap.playerName || (lang === 'ko' ? '카단' : 'Kadan'));
        if (
          snap.started &&
          snap.worldMode === 'field' &&
          !autoTutFieldFiredRef.current &&
          !isTutorialDone('field')
        ) {
          autoTutFieldFiredRef.current = true;
          setTutorialMode('field');
        }
        // Paint the first crisp 3D Quarter-View canvas frame BEFORE React unmounts the loading screen
        if (canvasRef.current) {
          engine.attachCanvas(canvasRef.current);
        }
        setHud(snap);

        (window as unknown as { __QUEST_DEBUG__?: unknown }).__QUEST_DEBUG__ = {
          getState: () => engine.getDebugSnapshot(),
          getHud: () => engine.getHudSnapshot(),
          setAutoPlay: (enabled: boolean) => {
            autoPlayRef.current = enabled;
            engine.setAutoPlay(enabled);
            setAutoPlay(enabled);
          },
          setZoom: (z: number) => {
            engine.setZoom(z);
            setCurrentZoom(engine.getZoom());
          },
          getZoom: () => engine.getZoom(),
          getFitWorldZoom: () => engine.getFitWorldZoom(),
          enterWorldMapOverview: () =>
            engine.enterWorldMapOverview(zoomManualRef.current ? undefined : getViewportDefaultZoom()),
          exitWorldMapOverview: () =>
            engine.exitWorldMapOverview(zoomManualRef.current ? undefined : getViewportDefaultZoom()),
          getWorldMapFacilityHitRects: () => engine.getWorldMapFacilityHitRects(),
          travelToHubFacility: (id: ElwinFacilityId) => engine.travelToHubFacility(id),
          testEvent2: () => engine.startTestSiegeEvent(),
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
          openFacility: (id: ElwinFacilityId) =>
            engine.openFacility(id),
          enterElwinHub: () => {
            engine.unlockElwinHubForTest();
            engine.enterElwinHub();
          },
          enterTavern: () => {
            engine.unlockElwinHubForTest();
            engine.enterTavernInterior();
          },
          enterLibrary: () => {
            engine.unlockElwinHubForTest();
            engine.enterLibraryInterior();
          },
          triggerArenaForCurrentStage: () => engine.triggerArenaForCurrentStage(),
          triggerFieldSkirmish: (mobKind?: MobKind) => engine.triggerFieldSkirmish(mobKind),
          mountVehicle: (kind: VehicleKind) => engine.mountVehicle(kind),
          setTimeOfDay: (phase: TimeOfDayPhase) => engine.setTimeOfDay(phase),
          setWeather: (weather: WeatherKind) => engine.setWeather(weather),
          getOpenWorldState: () => {
            const snap = engine.getHudSnapshot();
            return {
              activeVehicle: snap.activeVehicle,
              availableVehicles: snap.availableVehicles,
              isIndoor: snap.isIndoor,
              timeOfDay: snap.timeOfDay,
              weather: snap.weather,
              gliderWindBoost: snap.gliderWindBoost,
              unlockedGateCount: snap.unlockedGateCount,
              totalGateCount: snap.totalGateCount,
              highestUnlockedStage: snap.highestUnlockedStage,
            };
          },
          simulateDeath: () => engine.simulateDeathForTest(),
          autoUpgradeLoadout: () => engine.autoEquipAndUpgradeAtHub(),
          triggerAutoDeathRespawn: () => engine.handleAutoDeathRespawn(),
          unlockElwinHub: () => engine.unlockElwinHubForTest(),
          grantGold: (amt: number) => engine.grantGoldForTest(amt),
          triggerFieldUltimate: (kind: QuestUltimateKind) => fireFieldUltimateCutIn(kind),
          openInventory: () => {
            if (isDiaRuntimeActive()) {
              openDiaInventoryWindow('gear');
              return;
            }
            setActiveModal('inventory');
          },
          getActiveBgmTrack: () => audioRef.current?.getActiveBgmTrack() || null,
          forceSpawnWorldRaid: (kind?: 'flame_dragon' | 'iron_golem' | 'cyclops_giant') =>
            engine.forceSpawnWorldRaid(kind),
          jumpToWorldRaid: () => engine.jumpToWorldRaid(),
          debugDamageWorldRaid: (amount: number) => engine.debugDamageWorldRaid(amount),
          debugExpireWorldRaid: () => engine.debugExpireWorldRaid(),
          debugKillPlayerInRaid: () => engine.debugKillPlayerInRaid(),
          collectAllPendingRaidDrops: () => engine.collectAllPendingRaidDrops(),
          spawnRainbowGoblin: () => engine.spawnRainbowGoblinNearPlayer(),
          openWhimsyPortal: () => engine.openWhimsyPortalNearPlayer(),
          enterWhimsydale: () => engine.enterWhimsydale(),
          grantEnigmaArmor: () => engine.grantEnigmaArmorForTest(),
          openKingsmarch: () =>
            engine.enterWorldMapOverview(zoomManualRef.current ? undefined : getViewportDefaultZoom()),
          getWorldMapTownHouseHitRects: () => engine.getWorldMapTownHouseHitRects(),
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
  }, [loadRetryKey]);

  // Background & live World Map offline/real-time town production tick
  useEffect(() => {
    if (isPaymentPopup) return;
    const refreshTown = () => {
      const next = tickTownProduction(loadTownState(), Date.now());
      saveTownState(next);
      setTownState(next);
      setTownReadyCount(getReadyDistrictCount(next));
      engineRef.current?.setTownOverlayState(next, selectedTownDistrictId);
    };
    refreshTown();
    const intervalMs =
      hud?.worldMapOverview || hud?.inBaseVillage || selectedTownDistrictId !== null ? 1000 : 5000;
    const timer = window.setInterval(refreshTown, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPaymentPopup, hud?.worldMapOverview, hud?.inBaseVillage, selectedTownDistrictId]);

  // Keep engine canvas town overlay synced with React state & wire 1-click house interaction
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.setTownOverlayState(townState, selectedTownDistrictId);
    eng.setOnTownDistrictClick((districtId) => {
      if (!districtId) {
        setSelectedTownDistrictId(null);
        return;
      }
      const fresh = tickTownProduction(loadTownState(), Date.now());
      if (isDistrictRewardReady(fresh, districtId)) {
        const res = collectDistrictReward(fresh, districtId, hud?.level || 1, lang, Date.now());
        if (res.gold > 0) {
          eng.grantGold(res.gold);
          if (res.items.length > 0) {
            eng.grantSupplyChestItems(res.items);
          }
          saveTownState(res.nextState);
          setTownState(res.nextState);
          setTownReadyCount(getReadyDistrictCount(res.nextState));
          eng.setTownOverlayState(res.nextState, districtId);
          eng.spawnWorldMapTownFloatingText(
            districtId,
            `+${res.gold.toLocaleString()} Gold`,
            '#fde047',
          );
          if (res.items.length > 0 && res.toast) {
            eng.showToast(res.toast, 3200);
          }
        }
        setSelectedTownDistrictId(districtId);
        return;
      }
      setSelectedTownDistrictId((prev) => (prev === districtId ? null : districtId));
    });
    eng.setOnOpenFishingModal(() => {
      setFishingGameOpen(true);
    });
    return () => {
      eng.setOnTownDistrictClick(null);
      eng.setOnOpenFishingModal(null);
    };
  }, [hud?.ready, hud?.worldMapOverview, townState, selectedTownDistrictId, hud?.level, lang]);

  // Clear mini-bar selection when leaving field mode (e.g. entering tower or indoor arena)
  useEffect(() => {
    if (hud?.worldMode !== 'field' && selectedTownDistrictId !== null) {
      setSelectedTownDistrictId(null);
    }
  }, [hud?.worldMode, selectedTownDistrictId]);

  // Visiting Elwin's town hall building opens the World Map directly (no separate popup)
  useEffect(() => {
    if (hud?.pendingFacilityModal === 'kingsmarch') {
      engineRef.current?.clearPendingFacilityModal();
      engineRef.current?.enterWorldMapOverview(zoomManualRef.current ? undefined : getViewportDefaultZoom());
    }
  }, [hud?.pendingFacilityModal]);

  // Process PayPal / PayApp return URL or Popup Checkout Bridge on mount
  useEffect(() => {
    if (popupBridge.isBridge) {
      if (popupBridge.method === 'paypal') {
        window.location.href = buildPayPalCheckoutUrl(popupBridge.pkg);
        return;
      }
      setPopupBridgeStatus('launching');
      void launchPayAppCheckoutInCurrentWindow(popupBridge.pkg, popupBridge.method).then((ok) => {
        setPopupBridgeStatus(ok ? 'ready' : 'error');
      });
      return;
    }
    const ret = checkAndProcessGamePaymentReturn();
    if (ret.handled) {
      if (ret.closedPopup) {
        setPopupReturnDone(ret);
      } else {
        engineRef.current?.refreshKadanSkin();
      }
    }
  }, [popupBridge]);

  // Auto-trigger Scarecrow Spotlight Tutorial on first Field entry & first Elwin Base Village entry
  useEffect(() => {
    if (!hud?.started || activeArenaReq || whirlwindReq) return;
    if (hud.worldMode === 'field' && !autoTutFieldFiredRef.current && !isTutorialDone('field')) {
      autoTutFieldFiredRef.current = true;
      setTutorialMode('field');
    } else if (
      hud.worldMode === 'elwin_hub' &&
      !autoTutVillageFiredRef.current &&
      !isTutorialDone('village')
    ) {
      autoTutVillageFiredRef.current = true;
      setTutorialMode('village');
    }
  }, [hud?.started, hud?.worldMode, activeArenaReq, whirlwindReq]);

    // Auto-trigger Santa Goblin Winter Event popup once per session during quiet exploration (never colliding with Tutorial / Opening Dialogue / Act Banner)
  useEffect(() => {
    if (!hud?.started || santaEventShownThisSessionRef.current) return;
    if (
      tutorialMode !== null ||
      ep4ModalOpen ||
      showPwaGuide ||
      activeModal !== null ||
      Boolean(hud.pendingFacilityModal) ||
      Boolean(hud.activeChoice) ||
      Boolean(hud.bossCutin) ||
      Boolean(hud.stageClearBanner) ||
      Boolean(hud.worldMapOverview) ||
      Boolean(actFloralBanner) ||
      Boolean(pendingActSummary) ||
      Boolean(activeArenaReq) ||
      Boolean(whirlwindReq)
    ) {
      return;
    }
    try {
      if (window.localStorage.getItem(SANTA_GOBLIN_EVENT_DISMISSED_KEY) === '1') {
        santaEventShownThisSessionRef.current = true;
        return;
      }
    } catch {
      // ignore storage read errors
    }
    santaEventShownThisSessionRef.current = true;
    setShowSantaEventModal(true);
  }, [
    hud?.started,
    hud?.pendingFacilityModal,
    hud?.activeChoice,
    hud?.bossCutin,
    hud?.stageClearBanner,
    hud?.worldMapOverview,
    tutorialMode,
    ep4ModalOpen,
    showPwaGuide,
    activeModal,
    actFloralBanner,
    pendingActSummary,
    activeArenaReq,
    whirlwindReq,
  ]);

  useEffect(() => {
    const syncCanvasSize = () => {
      if (canvasRef.current && engineRef.current) {
        const parent = canvasRef.current.parentElement;
        const w = parent?.clientWidth || window.innerWidth;
        const h = parent?.clientHeight || window.innerHeight;
        engineRef.current.resize(w, h);
        if (!zoomManualRef.current && !engineRef.current.isWorldMapOverview()) {
          const nextDefault = computeDefaultZoom(w, h);
          if (Math.abs(engineRef.current.getZoom() - nextDefault) > 0.01) {
            engineRef.current.setZoom(nextDefault);
            setCurrentZoom(engineRef.current.getZoom());
          }
        }
      }
    };
    window.addEventListener('resize', syncCanvasSize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && canvasRef.current?.parentElement) {
      ro = new ResizeObserver(syncCanvasSize);
      ro.observe(canvasRef.current.parentElement);
    }
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncCanvasSize);
    };
  }, [hud?.ready]);

  useEffect(() => {
    if (canvasRef.current && engineRef.current) {
      engineRef.current.attachCanvas(canvasRef.current);
    }
  }, [hud?.ready]);

  useEffect(() => {
    engineRef.current?.setLanguage(lang);
  }, [lang]);

  useEffect(() => {
    audioRef.current?.setSfxMuted(sfxMuted);
  }, [sfxMuted]);

  useEffect(() => {
    audioRef.current?.setBgmMuted(bgmMuted);
  }, [bgmMuted]);

  useEffect(() => {
    initQuestH5GamesAds(!(sfxMuted && bgmMuted));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    syncQuestH5AdSound(!(sfxMuted && bgmMuted));
  }, [sfxMuted, bgmMuted]);

  // Direct returns & iOS Safari can start before a user gesture or suspend audio after backgrounding/boss transitions.
  // Keep lightweight passive listeners so first gesture unlocks synchronously and any subsequent tap recovers playback.
  useEffect(() => {
    const onGesture = () => {
      audioRef.current?.ensureBgmResumed();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        audioRef.current?.ensureBgmResumed();
      }
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('touchstart', onGesture, { passive: true });
    window.addEventListener('touchend', onGesture, { passive: true });
    window.addEventListener('click', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('touchstart', onGesture);
      window.removeEventListener('touchend', onGesture);
      window.removeEventListener('click', onGesture);
      window.removeEventListener('keydown', onGesture);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Reset Tower Battle BGM session state cleanly on arena enter/exit
  useEffect(() => {
    if (activeArenaReq) {
      arenaSessionIdRef.current += 1;
    } else {
      lastTowerBgmKeyRef.current = null;
    }
    setArenaBossActive(false);
  }, [activeArenaReq]);

  // Dynamic OST BGM Routing (Title -> Zone/Village -> Tower Wave/Boss Rotation -> Ending)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (ostPreviewing) {
      audio.setBgmMuted(true);
      return;
    }
    if (audio.isBgmMuted() !== bgmMuted) {
      audio.setBgmMuted(bgmMuted);
    }
    if (hud?.stageClearBanner?.isFinaleEnding) {
      audio.playOstTrack('ending_theme_mr');
      return;
    }
    if (activeArenaReq) {
      if (activeArenaReq.mode === 'whimsydale') {
        const key = `${arenaSessionIdRef.current}:whimsydale`;
        if (lastTowerBgmKeyRef.current !== key) {
          lastTowerBgmKeyRef.current = key;
          audio.playOstTrack('elwin_winter_carol');
        }
        return;
      }
      const phase = arenaBossActive ? 'boss' : 'wave';
      const key = `${arenaSessionIdRef.current}:${phase}`;
      if (lastTowerBgmKeyRef.current !== key) {
        lastTowerBgmKeyRef.current = key;
        if (phase === 'boss') {
          const startIdx = towerBossRotRef.current % TOWER_BOSS_OST_IDS.length;
          towerBossRotRef.current += 1;
          audio.playOstRotation(TOWER_BOSS_OST_IDS, startIdx);
        } else {
          const startIdx = towerWaveRotRef.current % TOWER_WAVE_OST_IDS.length;
          towerWaveRotRef.current += 1;
          audio.playOstRotation(TOWER_WAVE_OST_IDS, startIdx);
          // Warm the upcoming Boss OST while the wave runs so iOS Web Audio fallback crossfades with 0ms network lag
          const nextBossId = TOWER_BOSS_OST_IDS[towerBossRotRef.current % TOWER_BOSS_OST_IDS.length];
          if (nextBossId) {
            audio.warmOstTrack(nextBossId);
          }
        }
      }
      return;
    }
    if (hud && !hud.started) {
      audio.playOstTrack('main_theme_mr');
      return;
    }
    audio.playCustomTrack(null);
  }, [hud?.started, hud?.stageClearBanner?.isFinaleEnding, activeArenaReq, arenaBossActive, ostPreviewing, bgmMuted]);

  const openStandaloneContent = useCallback(
    (slug: QuestStandaloneSlug, extraParams?: Record<string, string>) => {
      if (engineRef.current) {
        const snap = engineRef.current.exportStandaloneReturnSnapshot();
        saveQuestReturnSnapshot({ ...snap, fromSlug: slug });
      }
      navigateToStandalone(slug, lang, extraParams);
    },
    [lang],
  );

  // Watch pending Siege Castle entry trigger from engine -> Launch full-screen Tower-style Siege Arena!
  useEffect(() => {
    if (engineRef.current?.consumePendingSiegeLaunch()) {
      setActiveArenaReq({
        mode: 'siege',
        episode: hud?.currentStage || 1,
      });
    }
  }, [hud]);

  // Redirect Cinema to standalone URL, and Colosseum directly into bounded Endless Colosseum Arena!
  useEffect(() => {
    const pending = hud?.pendingFacilityModal;
    if (pending === 'cinema') {
      engineRef.current?.clearPendingFacilityModal();
      openStandaloneContent('cinema');
    } else if (pending === 'colosseum') {
      engineRef.current?.clearPendingFacilityModal();
      engineRef.current?.setArenaSuspended(true);
      setActiveArenaReq({
        mode: 'colosseum',
        episode: hud?.currentStage || 1,
      });
    }
  }, [hud?.pendingFacilityModal, hud?.currentStage, openStandaloneContent]);

  useEffect(() => {
    window.__openFarmAltarModal = () => {
      setActiveModal(null);
      setFarmAltarManualOpen(true);
    };
    window.__launchTestActBossBattle = (ep: number) => {
      const safeEp = Math.max(1, Math.min(40, Math.round(Number(ep) || 38)));
      setActiveModal(null);
      setFarmAltarManualOpen(false);
      setWhirlwindReq(null);
      farmRepeatRef.current = null;
      setFarmRepeatEpisode(null);
      engineRef.current?.clearPendingFacilityModal();
      engineRef.current?.setArenaSuspended(true);
      setActiveArenaReq({
        mode: 'episode',
        episode: safeEp,
      });
    };
    window.__launchTestEpisode = (ep: number) => {
      const safeEp = Math.max(1, Math.min(40, Math.round(Number(ep) || 1)));
      setActiveArenaReq(null);
      setWhirlwindReq(null);
      setActiveModal(null);
      setFarmAltarManualOpen(false);
      farmRepeatRef.current = null;
      setFarmRepeatEpisode(null);
      engineRef.current?.clearPendingFacilityModal();
      engineRef.current?.setArenaSuspended(false);
      if (engineRef.current?.save) {
        engineRef.current.save.highestUnlockedStage = Math.max(
          engineRef.current.save.highestUnlockedStage || 1,
          safeEp,
        );
      }
      engineRef.current?.selectAndPlayStage(safeEp);
    };
    return () => {
      delete window.__openFarmAltarModal;
      delete window.__launchTestActBossBattle;
      delete window.__launchTestEpisode;
    };
  }, []);

  useEffect(() => {
    if (!activeArenaReq) {
      setColosseumStreak(loadColosseumState().aiKillStreak);
    }
  }, [activeArenaReq]);

  useEffect(() => {
    if (isEpisode0AutoForced && !autoPlayRef.current) {
      autoPlayRef.current = true;
      setAutoPlay(true);
      engineRef.current?.setAutoPlay(true);
    }
  }, [isEpisode0AutoForced, autoPlay]);

  useEffect(() => {
    engineRef.current?.setAutoPlay(autoPlay);
  }, [autoPlay]);

  useEffect(() => {
    if (!hud?.started) return;
    prevStageRef.current = hud.currentStage;
  }, [hud?.started, hud?.currentStage]);

  useEffect(() => {
    if (hud?.isDead) {
      if (whirlwindReq) setWhirlwindReq(null);
      return;
    }
    if (!hud?.pendingArenaRequest) return;
    if (whirlwindReq || activeArenaReq) return;
    const req = hud.pendingArenaRequest;
    engineRef.current?.clearPendingArenaRequest();
    audioRef.current?.play('firefox');
    setWhirlwindReq(req);
  }, [hud?.isDead, hud?.pendingArenaRequest, whirlwindReq, activeArenaReq]);

  const inArenaOverlay = Boolean(whirlwindReq || activeArenaReq);
  useEffect(() => {
    engineRef.current?.setArenaSuspended(inArenaOverlay);
    if (!inArenaOverlay && engineRef.current) {
      const parent = canvasRef.current?.parentElement;
      const w = parent?.clientWidth || canvasRef.current?.clientWidth || window.innerWidth;
      const h = parent?.clientHeight || canvasRef.current?.clientHeight || window.innerHeight;
      engineRef.current.resize(w, h);
    }
  }, [inArenaOverlay]);

  const arenaInitialSave = useMemo(() => {
    if (!activeArenaReq) return null;
    return (
      loadQuestSave() || {
        version: 2,
        playerName: hud?.activeHeroName || 'Kadan',
        reincarnation: hud?.reincarnation || 0,
        weapon: hud?.weapon || 'sword1',
        armor: hud?.armor || 'clotharmor',
        currentStage: hud?.currentStage || 1,
        highestUnlockedStage: hud?.highestUnlockedStage || 1,
        clearedStages: hud?.clearedStages || [],
        unlockedChronicles: hud?.unlockedChronicles || [],
        collectedRelics: hud?.collectedRelics || [],
        hp: hud?.hp || 100,
        killsByKind: {},
        totalKills: hud?.totalKills || 0,
        totalDamageTaken: hud?.totalDamageTaken || 0,
        totalRevives: hud?.totalRevives || 0,
        updatedAt: Date.now(),
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeArenaReq]);

  const spaceUiStateRef = useRef({
    activeArenaReq,
    whirlwindReq,
    storyIntroEpisode,
    hud,
    tavernNpcConfirm,
    libraryNpcModal,
    activeModal,
    menuOpen,
    farmAltarManualOpen,
    othelloOpen,
    fishingGameOpen,
    selectedTownDistrictId,
    showSantaEventModal,
    showPwaGuide,
    pendingActSummary,
    actFloralBanner,
    tutorialMode,
    ep4ModalOpen,
  });
  spaceUiStateRef.current = {
    activeArenaReq,
    whirlwindReq,
    storyIntroEpisode,
    hud,
    tavernNpcConfirm,
    libraryNpcModal,
    activeModal,
    menuOpen,
    farmAltarManualOpen,
    othelloOpen,
    fishingGameOpen,
    selectedTownDistrictId,
    showSantaEventModal,
    showPwaGuide,
    pendingActSummary,
    actFloralBanner,
    tutorialMode,
    ep4ModalOpen,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (spaceUiStateRef.current.activeArenaReq) return;
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        return;
      }
      if (e.code === 'Escape') {
        const st = spaceUiStateRef.current;
        if (st.showSantaEventModal) {
          e.preventDefault();
          setShowSantaEventModal(false);
          return;
        }
        if (st.showPwaGuide) {
          e.preventDefault();
          setShowPwaGuide(false);
          return;
        }
        if (st.othelloOpen) {
          e.preventDefault();
          setOthelloOpen(false);
          return;
        }
        if (st.fishingGameOpen) {
          e.preventDefault();
          setFishingGameOpen(false);
          return;
        }
        if (st.tavernNpcConfirm) {
          e.preventDefault();
          setTavernNpcConfirm(null);
          return;
        }
        if (st.libraryNpcModal) {
          e.preventDefault();
          setLibraryNpcModal(null);
          return;
        }
        if (st.farmAltarManualOpen) {
          e.preventDefault();
          setFarmAltarManualOpen(false);
          if (st.hud?.pendingFacilityModal === 'farm_altar') {
            engineRef.current?.clearPendingFacilityModal();
          }
          return;
        }
        if (st.hud?.pendingFacilityModal) {
          e.preventDefault();
          engineRef.current?.clearPendingFacilityModal();
          return;
        }
        if (st.selectedTownDistrictId !== null) {
          e.preventDefault();
          setSelectedTownDistrictId(null);
          return;
        }
        if (st.menuOpen) {
          e.preventDefault();
          setMenuOpen(false);
          return;
        }
        if (st.activeModal !== null) {
          e.preventDefault();
          setActiveModal(null);
          return;
        }
        if (st.hud?.activeChoice?.kind === 'npc') {
          e.preventDefault();
          engineRef.current?.resolveChoice('close');
          return;
        }
        if (st.hud?.bossCutin) {
          e.preventDefault();
          engineRef.current?.dismissBossCutin();
          return;
        }
        if (engineRef.current?.isWorldMapOverview()) {
          e.preventDefault();
          engineRef.current.exitWorldMapOverview(zoomManualRef.current ? undefined : getViewportDefaultZoom());
          return;
        }
      }
      if (e.code === 'Space') {
        e.preventDefault();
        const st = spaceUiStateRef.current;
        if (st.whirlwindReq) {
          const req = st.whirlwindReq;
          setWhirlwindReq(null);
          setActiveArenaReq(req);
          return;
        }
        if (st.activeModal !== null) {
          if (st.activeModal === 'campaign') {
            setActiveModal(null);
            const pendingNextEp = pendingNextStageAfterCampaignRef.current;
            pendingNextStageAfterCampaignRef.current = null;
            if (pendingNextEp && pendingNextEp > 0) {
              engineRef.current?.advanceToStageSeamless(pendingNextEp);
            }
          } else {
            setActiveModal(null);
          }
          return;
        }
        if (st.hud?.pendingFacilityModal) {
          engineRef.current?.clearPendingFacilityModal();
          return;
        }
        if (st.tavernNpcConfirm) {
          setTavernNpcConfirm(null);
          return;
        }
        if (st.libraryNpcModal) {
          setLibraryNpcModal(null);
          return;
        }
        if (st.menuOpen) {
          setMenuOpen(false);
          return;
        }
        if (st.hud?.isDead) {
          if ((st.hud.consecutiveAutoDeaths || 0) >= 2) {
            engineRef.current?.handleAutoDeathRespawn();
          } else {
            engineRef.current?.respawnAndUpgradeInHub(true);
          }
          return;
        }
        if (st.hud?.stageClearBanner && !st.hud.stageClearBanner.isFinaleEnding) {
          const clearedEp = st.hud.stageClearBanner.episode;
          const nextEp = st.hud.stageClearBanner.nextStage;
          if ((clearedEp === 10 || clearedEp === 20 || clearedEp === 30) && nextEp) {
            const completedAct = (clearedEp / 10) as 1 | 2 | 3;
            const nextAct = (completedAct + 1) as 2 | 3 | 4;
            engineRef.current?.setUiOverlayPaused(true);
            engineRef.current?.dismissStageClearBanner();
            setPendingActSummary({ completedAct, nextAct, nextEp });
          } else if (nextEp) {
            engineRef.current?.advanceToStageSeamless(nextEp);
          } else {
            engineRef.current?.dismissStageClearBanner();
          }
          return;
        }
        if (st.pendingActSummary || st.actFloralBanner) {
          if (st.actFloralBanner) setActFloralBanner(null);
          return;
        }
        if (st.hud?.activeChoice && st.hud.activeChoice.kind !== 'blessing') {
          const firstOpt = st.hud.activeChoice.options?.[0];
          if (firstOpt) {
            engineRef.current?.resolveChoice(firstOpt.id);
          }
          return;
        }
        if (st.storyIntroEpisode !== null) {
          setStoryIntroEpisode(null);
          return;
        }
        if (st.hud?.bossCutin) {
          engineRef.current?.dismissBossCutin();
          return;
        }
        engineRef.current?.triggerDash();
        return;
      }
      if (
        e.code === 'Digit1' ||
        e.code === 'Digit2' ||
        e.code === 'Digit3' ||
        e.code === 'Digit4' ||
        e.code === 'Numpad1' ||
        e.code === 'Numpad2' ||
        e.code === 'Numpad3' ||
        e.code === 'Numpad4'
      ) {
        const st = spaceUiStateRef.current;
        if (
          st.activeModal !== null ||
          st.menuOpen ||
          st.pendingActSummary !== null ||
          st.actFloralBanner !== null ||
          st.tutorialMode !== null ||
          st.showSantaEventModal ||
          st.ep4ModalOpen ||
          st.showPwaGuide ||
          st.hud?.worldMapOverview ||
          st.hud?.activeChoice ||
          st.hud?.isDead
        ) {
          return;
        }
        const slotIdx = (Number(e.code.slice(-1)) - 1) as 0 | 1 | 2 | 3;
        if (isDiaRuntimeActive()) {
          e.preventDefault();
          castDiaSkillBarSlot(slotIdx);
          return;
        }
        const activeMap = st.hud?.activeSkills || {};
        const learned = QUEST_ACTIVE_SKILLS.filter((sk) => (activeMap[sk.id] || 0) > 0).slice(0, 4);
        const targetSkill = learned[slotIdx];
        if (targetSkill) {
          e.preventDefault();
          engineRef.current?.castFieldSkill(targetSkill.id);
        }
        return;
      }
      if (e.code === 'KeyQ') {
        engineRef.current?.useHpPotion();
        return;
      }
      if (e.code === 'KeyE') {
        engineRef.current?.useMpPotion();
        return;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        engineRef.current?.triggerDash();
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

  const handleSaveNickname = (nextName: string) => {
    const cleaned = nextName.trim().slice(0, 16);
    if (!cleaned) return;
    const updated = engineRef.current?.setPlayerName(cleaned);
    if (updated) {
      setHeroName(updated);
    }
  };

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'ko' ? 'en' : 'ko'));
  };

  const handleToggleSfx = () => {
    audioRef.current?.unlock();
    setSfxMuted((prev) => !prev);
  };

  const handleToggleBgm = () => {
    audioRef.current?.unlock();
    setBgmMuted((prev) => !prev);
  };

  const toggleAutoPlay = useCallback(() => {
    if (isEpisode0AutoForcedRef.current) {
      if (!autoPlayRef.current) {
        autoPlayRef.current = true;
        setAutoPlay(true);
        engineRef.current?.setAutoPlay(true);
      }
      engineRef.current?.showToast(
        lang === 'ko'
          ? '에피소드 0 특훈 중에는 AUTO 모드가 자동 고정됩니다! (EP 1 클리어 후 자유 전환)'
          : 'AUTO mode is locked ON during Episode 0 training! (Unlocks after EP 1)',
      );
      return;
    }
    const next = !autoPlayRef.current;
    autoPlayRef.current = next;
    engineRef.current?.setAutoPlay(next);
    setAutoPlay(next);
    persistSettingsSnapshot(next);
  }, [lang, persistSettingsSnapshot]);

  const handleZoomChange = (nextZoom: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    zoomManualRef.current = true;
    engine.setZoom(nextZoom);
    const actualZoom = engine.getZoom();
    setCurrentZoom(actualZoom);
    persistSettingsSnapshot(autoPlayRef.current, actualZoom);
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    engineRef.current?.startGame(heroName);
  };

  const handleResetSave = () => {
    clearQuestSave();
    resetAllTutorials();
    autoTutFieldFiredRef.current = false;
    autoTutVillageFiredRef.current = false;
    setHeroName(lang === 'ko' ? '카단' : 'Kadan');
    setActiveArenaReq(null);
    setWhirlwindReq(null);
    engineRef.current?.resetProgress();
    autoPlayRef.current = true;
    setAutoPlay(true);
    engineRef.current?.setAutoPlay(true);
    if (hud?.started) {
      autoTutFieldFiredRef.current = true;
      setTutorialMode('field');
    } else {
      setTutorialMode(null);
    }
  };

  const handleResolveChoice = useCallback((optId: string) => {
    engineRef.current?.resolveChoice(optId);
  }, []);

  const pendingNextStageAfterCampaignRef = useRef<number | null>(null);

  const handleSelectStage = useCallback((ep: number) => {
    pendingNextStageAfterCampaignRef.current = null;
    engineRef.current?.selectAndPlayStage(ep);
    setActiveModal(null);
  }, []);

  const handleFastTravelRegion = useCallback((regionId: number) => {
    pendingNextStageAfterCampaignRef.current = null;
    engineRef.current?.fastTravelToRegion(regionId);
    setActiveModal(null);
  }, []);

  const handleNextStage = useCallback((nextEp: number) => {
    pendingNextStageAfterCampaignRef.current = null;
    const clearedEp = spaceUiStateRef.current.hud?.stageClearBanner?.episode;
    if (clearedEp === 10 || clearedEp === 20 || clearedEp === 30) {
      const completedAct = (clearedEp / 10) as 1 | 2 | 3;
      const nextAct = (completedAct + 1) as 2 | 3 | 4;
      // Pause engine synchronously BEFORE clearing stageClearBanner so AUTO mode cannot tick 0-frame movement/combat behind Webtoon slides
      engineRef.current?.setUiOverlayPaused(true);
      engineRef.current?.dismissStageClearBanner();
      setPendingActSummary({ completedAct, nextAct, nextEp });
      return;
    }
    engineRef.current?.advanceToStageSeamless(nextEp);
  }, []);

  const handleCompleteActSummary = useCallback(() => {
    const cur = pendingActSummary;
    if (!cur) return;
    setPendingActSummary(null);
    engineRef.current?.advanceToStageSeamless(cur.nextEp);
    setActFloralBanner(cur.nextAct);
  }, [pendingActSummary]);

  // Show Act 1 centered floral ornamental start banner once on initial EP 1 start (and on Reincarnation reset)
  useEffect(() => {
    if (!hud?.started) return;
    if (prevReincarnationRef.current !== null && hud.reincarnation > prevReincarnationRef.current) {
      try {
        window.localStorage.removeItem('snshero_act1_banner_seen_v1');
      } catch {
        // ignore
      }
    }
    prevReincarnationRef.current = hud.reincarnation;

    if (
      hud.currentStage === 1 &&
      !tutorialMode &&
      !activeModal &&
      !activeArenaReq &&
      !whirlwindReq &&
      !hud.worldMapOverview &&
      !hud.activeChoice &&
      !hud.isDead &&
      !hud.stageClearBanner &&
      !pendingActSummary &&
      !actFloralBanner
    ) {
      try {
        if (window.localStorage.getItem('snshero_act1_banner_seen_v1') !== '1') {
          window.localStorage.setItem('snshero_act1_banner_seen_v1', '1');
          setActFloralBanner(1);
        }
      } catch {
        // ignore
      }
    }
  }, [
    hud?.started,
    hud?.reincarnation,
    hud?.currentStage,
    hud?.worldMapOverview,
    hud?.activeChoice,
    hud?.isDead,
    hud?.stageClearBanner,
    tutorialMode,
    activeModal,
    activeArenaReq,
    whirlwindReq,
    pendingActSummary,
    actFloralBanner,
  ]);

  // Clear actFloralBanner if player enters Arena, World Map, or indoor scenes so it never lingers invisibly
  useEffect(() => {
    if (!actFloralBanner) return;
    if (
      activeArenaReq ||
      whirlwindReq ||
      hud?.worldMapOverview ||
      hud?.worldMode === 'tavern_interior' ||
      hud?.worldMode === 'library_interior'
    ) {
      setActFloralBanner(null);
    }
  }, [actFloralBanner, activeArenaReq, whirlwindReq, hud?.worldMapOverview, hud?.worldMode]);

  const handleTriggerReviveAd = useCallback(() => {
    if (reviveAdStartedRef.current) return;
    reviveAdStartedRef.current = true;
    if (isHsGameAdRemoved()) {
      engineRef.current?.revivePlayerInPlaceFromAd();
      return;
    }
    setReviveAdStatus('playing');
    requestQuestReviveAd({
      getAudioManager: () => audioRef.current,
      onAdShowing: () => setReviveAdStatus('playing'),
      onReviveGranted: () => {
        setReviveAdStatus('idle');
        engineRef.current?.revivePlayerInPlaceFromAd();
      },
      onDismissed: () => {
        reviveAdStartedRef.current = false;
        setReviveAdStatus('dismissed');
      },
      onUnavailable: () => {
        reviveAdStartedRef.current = false;
        setReviveAdStatus('unavailable');
      },
    });
  }, []);

  // Death Revive prompt state (strictly opt-in: never auto-launch fullscreen ad without explicit user tap)
  const isManualDeathRevivePrompt = Boolean(
    hud?.isDead &&
      !(hud.raidAutoRespawnMs && hud.raidAutoRespawnMs > 0) &&
      !autoPlay &&
      (hud.consecutiveAutoDeaths || 0) < 2,
  );

  useEffect(() => {
    reviveAdStartedRef.current = false;
    setReviveAdStatus('idle');
  }, [hud?.isDead, isManualDeathRevivePrompt]);

  const handleReplayStage = useCallback((ep: number) => {
    pendingNextStageAfterCampaignRef.current = null;
    engineRef.current?.selectAndPlayStage(ep);
  }, []);

  const handleOpenChaptersFromClear = useCallback(() => {
    const banner = spaceUiStateRef.current.hud?.stageClearBanner;
    const nextEp = banner && !banner.isFinaleEnding ? banner.nextStage : null;
    pendingNextStageAfterCampaignRef.current = typeof nextEp === 'number' && nextEp > 0 ? nextEp : null;
    engineRef.current?.dismissStageClearBanner();
    setActiveModal('campaign');
  }, []);

  const handleCloseCampaignModal = useCallback(() => {
    setActiveModal(null);
    const pendingNextEp = pendingNextStageAfterCampaignRef.current;
    pendingNextStageAfterCampaignRef.current = null;
    if (pendingNextEp && pendingNextEp > 0) {
      engineRef.current?.advanceToStageSeamless(pendingNextEp);
    }
  }, []);

  const handleMoveToPeer = useCallback((peerId: string) => {
    const res = engineRef.current?.teleportToPeer(peerId);
    if (res?.ok) {
      // Pure move to realtime user — do NOT force AUTO or trigger episodes!
      autoPlayRef.current = false;
      setAutoPlay(false);
    }
    setActiveModal(null);
  }, []);

  const handleChallengePeer = useCallback((peerId: string) => {
    engineRef.current?.sendPkChallenge(peerId);
    setActiveModal(null);
  }, []);

  // Auto-revive after 2.2s during AUTO play OR on 2+ consecutive deaths (moves to Elwin Village, optimizes gear & upgrades Star Altar!)
  useEffect(() => {
    const twoDeaths = (hud?.consecutiveAutoDeaths || 0) >= 2;
    if (!hud?.isDead || (!autoPlay && !twoDeaths)) return;
    const t = window.setTimeout(() => {
      engineRef.current?.handleAutoDeathRespawn();
    }, 2200);
    return () => window.clearTimeout(t);
  }, [autoPlay, hud?.isDead, hud?.consecutiveAutoDeaths]);

  const isActFloralBannerVisible = Boolean(
    actFloralBanner &&
      !pendingActSummary &&
      !activeArenaReq &&
      !tutorialMode &&
      !activeModal &&
      !menuOpen &&
      !chatOpen &&
      !showSantaEventModal &&
      !hud?.activeChoice &&
      !hud?.stageClearBanner &&
      !hud?.pendingFacilityModal &&
      !farmAltarManualOpen &&
      !hud?.worldMapOverview &&
      !whirlwindReq &&
      hud?.worldMode !== 'tavern_interior' &&
      hud?.worldMode !== 'library_interior',
  );

  const uiOverlayPaused = Boolean(
    hud?.started &&
      (Boolean(hud?.pendingFacilityModal) ||
        Boolean(hud?.worldMapOverview) ||
        Boolean(tavernNpcConfirm) ||
        Boolean(libraryNpcModal) ||
        Boolean(hud?.activeChoice) ||
        Boolean(hud?.stageClearBanner) ||
        Boolean(pendingActSummary) ||
        Boolean(isActFloralBannerVisible) ||
        Boolean(whirlwindReq) ||
        menuOpen ||
        activeModal !== null ||
        tutorialMode !== null ||
        siegeOpen ||
        fishingGameOpen ||
        othelloOpen ||
        ep4ModalOpen ||
        showSantaEventModal ||
        showPwaGuide),
  );

  useEffect(() => {
    engineRef.current?.setUiOverlayPaused(uiOverlayPaused);
  }, [uiOverlayPaused]);

  const hpPct = hud && hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 100;
  const playfieldDisabled =
    !hud?.started ||
    Boolean(hud?.isDead) ||
    (!hud?.worldMapOverview && Boolean(hud?.activeChoice)) ||
    (!hud?.worldMapOverview && Boolean(hud?.stageClearBanner)) ||
    Boolean(pendingActSummary) ||
    Boolean(isActFloralBannerVisible) ||
    Boolean(hud?.pendingFacilityModal) ||
    Boolean(whirlwindReq) ||
    Boolean(activeArenaReq) ||
    Boolean(tavernNpcConfirm) ||
    menuOpen ||
    activeModal !== null ||
    tutorialMode !== null ||
    ep4ModalOpen ||
    showSantaEventModal ||
    showPwaGuide;

  const coopBadgeLabel =
    hud?.coopTransport === 'LIVE_GLOBAL'
      ? strings.coopLiveGlobal
      : hud?.coopTransport === 'LIVE_LOCAL'
        ? strings.coopLiveLocal
        : strings.coopSolo;

  const isNpcDialogueVisible = Boolean(
    hud?.started &&
      !tutorialMode &&
      !menuOpen &&
      !activeModal &&
      !showSantaEventModal &&
      !isActFloralBannerVisible &&
      !pendingActSummary &&
      !hud.pendingFacilityModal &&
      !activeArenaReq &&
      !whirlwindReq &&
      !hud.worldMapOverview &&
      !hud.isDead &&
      !hud.stageClearBanner &&
      hud.activeChoice?.kind === 'npc',
  );

  const isBossDialogueVisible = Boolean(
    hud?.started &&
      hud.worldMode === 'field' &&
      hud.bossCutin &&
      !isActFloralBannerVisible &&
      !pendingActSummary &&
      !hud.worldMapOverview &&
      !activeModal &&
      !hud.pendingFacilityModal &&
      !menuOpen &&
      !tutorialMode &&
      !hud.activeChoice &&
      !hud.isDead &&
      !hud.stageClearBanner &&
      !activeArenaReq &&
      !whirlwindReq &&
      !showSantaEventModal,
  );

  const isDialogueFocusActive = isNpcDialogueVisible || isBossDialogueVisible;

  // Hide background field HUD/AUTO/vehicle controls whenever a blocking facility, NPC/Boss dialogue, or system modal is open
  // (tutorialMode stays excluded so Scarecrow spotlight coachmarks can highlight header/AUTO buttons).
  const hasBlockingOverlay =
    activeModal !== null ||
    chatOpen ||
    isDialogueFocusActive ||
    Boolean(hud?.pendingFacilityModal) ||
    othelloOpen ||
    Boolean(libraryNpcModal) ||
    Boolean(tavernNpcConfirm) ||
    Boolean(hud?.isDead) ||
    Boolean(hud?.stageClearBanner) ||
    isActFloralBannerVisible ||
    Boolean(pendingActSummary) ||
    Boolean(whirlwindReq) ||
    Boolean(hud?.incomingPkChallenge) ||
    showSantaEventModal;

  const companionKey = (hud?.activeCompanions || []).join(',');
  const hudCompanionNames = useMemo(() => {
    const ids = companionKey ? companionKey.split(',') : [];
    return ids.map((cid) =>
      cid === 'celia'
        ? strings.companionCelia
        : cid === 'ignis'
          ? strings.companionIgnis
          : strings.companionGrimli,
    );
  }, [companionKey, strings.companionCelia, strings.companionIgnis, strings.companionGrimli]);

  const handleOpenInventoryFromHud = useCallback(() => {
    setMenuOpen(false);
    if (isDiaRuntimeActive()) {
      openDiaInventoryWindow('gear');
      return;
    }
    setActiveModal('inventory');
  }, []);
  const handleOpenSupplyShop = useCallback(() => {
    setSupplyOpenTarget('ad_removal');
    setActiveModal('supply');
  }, []);
  const handleToggleChatOpen = useCallback(() => {
    setChatOpen((prev) => !prev);
  }, []);
  const handleSendChatMessage = useCallback((txt: string) => {
    engineRef.current?.sendLiveChat(txt);
  }, []);
  const handleUseHpPotion = useCallback(() => engineRef.current?.useHpPotion(), []);
  const handleUseMpPotion = useCallback(() => engineRef.current?.useMpPotion(), []);
  const handleTriggerDash = useCallback(() => engineRef.current?.triggerDash(), []);
  const handleCastFieldSkill = useCallback((id: string) => {
    engineRef.current?.castFieldSkill(id);
  }, []);

  if (popupReturnDone) {
    return (
      <div className="min-h-screen w-full bg-[#e9dfc9] text-[#2b2218] flex items-center justify-center p-5">
        <div className="w-full max-w-md rounded-xl border-2 border-[#9b886d] bg-[#faf7f0] p-6 shadow-xl text-center space-y-4">
          <img
            src={getQuestLogoUrl(lang)}
            alt="SNSHero"
            className="mx-auto h-10 w-auto object-contain"
          />
          <h1 className="text-lg font-extrabold tracking-tight text-[#2b2218]">
            {lang === 'ko' ? '결제 완료 및 지급 확인' : 'Payment Confirmed'}
          </h1>
          <p className="text-sm leading-relaxed text-[#4f4232]">
            {lang === 'ko' ? popupReturnDone.messageKo : popupReturnDone.messageEn}
          </p>
          <button
            type="button"
            onClick={() => window.close()}
            className="w-full rounded-lg bg-[#8a5d22] hover:bg-[#704a19] text-[#fffaf0] font-bold py-2.5 text-sm transition-colors cursor-pointer"
          >
            {lang === 'ko' ? '창 닫기' : 'Close Window'}
          </button>
        </div>
      </div>
    );
  }

  if (popupBridge.isBridge) {
    const pkg = popupBridge.pkg;
    const priceText =
      lang === 'ko'
        ? `${pkg.priceKrw.toLocaleString()}원 ($${pkg.priceUsd.toFixed(2)})`
        : `$${pkg.priceUsd.toFixed(2)} (${pkg.priceKrw.toLocaleString()} KRW)`;
    const handleRetryPayApp = () => {
      if (popupBridge.method === 'paypal') {
        window.location.href = buildPayPalCheckoutUrl(pkg);
        return;
      }
      setPopupBridgeStatus('launching');
      void launchPayAppCheckoutInCurrentWindow(pkg, popupBridge.method).then((ok) => {
        setPopupBridgeStatus(ok ? 'ready' : 'error');
      });
    };
    return (
      <div className="min-h-screen w-full bg-[#e9dfc9] text-[#2b2218] flex items-center justify-center p-5">
        <div className="w-full max-w-md rounded-xl border-2 border-[#9b886d] bg-[#faf7f0] p-6 shadow-xl text-center space-y-4">
          <img
            src={getQuestLogoUrl(lang)}
            alt="SNSHero"
            className="mx-auto h-10 w-auto object-contain"
          />
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[#8a5d22]">
              {lang === 'ko' ? '보급소 안전 결제 연결' : 'Supply Depot Secure Checkout'}
            </p>
            <h1 className="text-lg font-extrabold text-[#2b2218]">
              {lang === 'ko' ? pkg.titleKo : pkg.titleEn}
            </h1>
            <p className="text-sm font-bold text-[#6b4b22]">{priceText}</p>
          </div>
          <div className="rounded-lg border border-[#d6c8ae] bg-[#f3ecdd] px-4 py-3 text-xs leading-relaxed text-[#4f4232]">
            {popupBridgeStatus === 'error' ? (
              lang === 'ko' ? (
                '결제창 자동 연결에 실패했습니다. 아래 버튼을 눌러 PayApp 결제창을 다시 열어 주세요.'
              ) : (
                'Automatic checkout redirect failed. Click below to open the PayApp checkout window again.'
              )
            ) : popupBridgeStatus === 'ready' ? (
              lang === 'ko' ? (
                'PayApp 결제 페이지로 이동 중입니다. 잠시 후에도 화면이 바뀌지 않으면 아래 버튼을 눌러 주세요.'
              ) : (
                'Redirecting to PayApp checkout. If the page does not open automatically, click below.'
              )
            ) : lang === 'ko' ? (
              'PayApp 결제 모듈을 불러오는 중입니다. 잠시만 기다려 주세요...'
            ) : (
              'Loading PayApp checkout module. Please wait...'
            )}
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={handleRetryPayApp}
              className="w-full rounded-lg bg-[#8a5d22] hover:bg-[#704a19] text-[#fffaf0] font-bold py-2.5 text-sm transition-colors cursor-pointer"
            >
              {lang === 'ko' ? '결제창 다시 열기' : 'Open Checkout Window'}
            </button>
            <button
              type="button"
              onClick={() => window.close()}
              className="w-full rounded-lg border border-[#b8a68a] bg-transparent hover:bg-[#efe6d4] text-[#5c4c38] font-semibold py-2 text-xs transition-colors cursor-pointer"
            >
              {lang === 'ko' ? '결제 취소 및 창 닫기' : 'Cancel & Close Window'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <QuestAdSenseShell
      pageKey="quest"
      lang={lang}
      onOpenSupplyShop={handleOpenSupplyShop}
    >
    <div
      data-testid="quest-root-viewport"
      data-screen-shaking={fieldShakeActive ? 'true' : 'false'}
      className={`relative h-full w-full overflow-hidden bg-[#e9dfc9] text-[#f3efe2] select-none ${
        fieldShakeActive ? (fieldShakeSeq % 2 === 0 ? 'quest-ult-shake-a' : 'quest-ult-shake-b') : ''
      }`}
      onWheel={(e) => {
        if (playfieldDisabled || !engineRef.current) return;
        const cur = engineRef.current.getZoom();
        const factor = e.deltaY > 0 ? 0.88 : 1.12;
        handleZoomChange(cur * factor);
      }}
    >
      {/* Main illustrated canvas */}
      <canvas
        ref={canvasRef}
        data-testid="quest-canvas"
        className={
          activeArenaReq
            ? 'hidden'
            : 'block h-full w-full touch-none [image-rendering:auto]!'
        }
      />

      {/* One-Handed Floating Joystick (disabled during World Map & active dialogues; switches to drag-to-pan + tap-to-travel) */}
      {hud && hud.started && !activeArenaReq && (
        <FloatingJoystick
          disabled={playfieldDisabled || isDialogueFocusActive}
          mapPanMode={Boolean(hud.worldMapOverview)}
          getZoom={() => engineRef.current?.getZoom() ?? 2.0}
          onJoystickMove={(dx, dy) => engineRef.current?.setJoystickVector(dx, dy)}
          onMapPan={(dx, dy) => engineRef.current?.panWorldMap(dx, dy)}
          onTap={(cx, cy) => engineRef.current?.handleCanvasTap(cx, cy)}
          onZoomChange={handleZoomChange}
        />
      )}

      {!hud && !loadError && (
        <div
          data-testid="quest-loading-screen"
          className="quest-entry fixed inset-0 z-40 grid place-items-center overflow-hidden bg-[#e9dfc9] px-4 py-6 text-[#241c17]"
        >
          <div className="relative z-10 w-full max-w-sm rounded-sm border border-[#9b886d] bg-[#faf7f0] p-6 shadow-[0_12px_28px_rgba(36,28,23,0.12),inset_0_0_0_1px_#cfc3b5] sm:p-8">
            <img
              data-testid="quest-loading-logo"
              src={getQuestLogoUrl(lang)}
              alt={strings.gameTitle}
              width={lang === 'ko' ? 1154 : 1194}
              height={lang === 'ko' ? 581 : 646}
              className="mx-auto mb-3 h-auto w-44 drop-shadow-[0_3px_8px_rgba(36,28,23,0.18)]"
            />
            <img
              src={getDiaUiVfxUrl('ui_act_divider_gold')}
              alt=""
              aria-hidden="true"
              decoding="async"
              className="mx-auto mb-4 h-3 w-44 max-w-[82%] object-contain opacity-85"
            />
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#241c17]">
              <label htmlFor="quest-load-progress">
                {loadPct < 35
                  ? lang === 'ko'
                    ? '엘윈 대륙 지형 구성 중…'
                    : 'Shaping Elwin Continent…'
                  : loadPct < 70
                    ? lang === 'ko'
                      ? '영웅·몬스터 아트 불러오는 중…'
                      : 'Loading hero & monster art…'
                    : loadPct < 95
                      ? lang === 'ko'
                        ? '사운드·대기 효과 준비 중…'
                        : 'Preparing audio & atmosphere…'
                      : lang === 'ko'
                        ? '모험 시작 준비 완료'
                        : 'Ready to enter world'}
              </label>
              <span data-testid="quest-loading-pct" className="min-w-[3.4ch] text-right tabular-nums text-[#704c24]">{loadPct}%</span>
            </div>
            <div className="relative mt-2.5 h-2.5 w-full overflow-hidden rounded-[2px] border border-[#cfc3b5] bg-[#e6dac4]">
              <div
                className="relative h-full bg-gradient-to-r from-[#365f4d] via-[#4a7c66] to-[#c79333] transition-[width] duration-150 motion-reduce:transition-none"
                style={{ width: `${Math.max(2, Math.min(100, loadPct))}%` }}
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-white/45" />
              </div>
              <progress id="quest-load-progress" max={100} value={loadPct} className="sr-only" />
            </div>
            {loadSlow && (
              <p className="mt-3 text-center text-xs font-medium text-[#6c5e50]">
                {lang === 'ko'
                  ? '에셋을 불러오는 데 시간이 조금 더 걸리고 있습니다…'
                  : 'Loading is taking a little longer than usual…'}
              </p>
            )}
            {loadStalled && (
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  type="button"
                  className="bq-btn-red min-h-11 px-4 text-xs font-bold"
                  onClick={() => setLoadRetryKey((k) => k + 1)}
                >
                  {lang === 'ko' ? '다시 시도' : 'Retry'}
                </button>
                <button
                  type="button"
                  className="min-h-11 cursor-pointer rounded-sm border border-[#9b886d] bg-[#efe6d4] px-3.5 text-xs font-bold text-[#241c17] transition-colors hover:bg-[#e5d9c2]"
                  onClick={() => window.location.reload()}
                >
                  {lang === 'ko' ? '새로고침' : 'Reload'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Load Error Fallback */}
      {loadError && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#e9dfc9] p-4">
          <div className="bq-parchment-sheet w-full max-w-sm p-5 text-center" role="alert">
            <h1 className="text-base font-extrabold text-[#991b1b]">{lang === 'ko' ? '게임을 불러오지 못했습니다' : 'Could not load the game'}</h1>
            <div className="mt-2 break-words text-xs font-medium text-[#231f1a]">{loadError}</div>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                className="bq-btn-red min-h-11 px-4 text-sm font-bold"
                onClick={() => setLoadRetryKey((k) => k + 1)}
              >
                {lang === 'ko' ? '다시 시도' : 'Try again'}
              </button>
              <button
                type="button"
                className="min-h-11 border border-[#9b886d] bg-[#efe6d4] px-4 text-sm font-bold text-[#241c17] hover:bg-[#e5d9c2]"
                onClick={() => window.location.reload()}
              >
                {lang === 'ko' ? '새로고침' : 'Reload'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Login / Title Screen removed: immediately auto-enter game */}

      {/* In-Game Carved Stone HUD */}
      {hud && hud.started && !activeArenaReq && (
        <>
          {menuOpen && !hasBlockingOverlay && (
            <div
              className="fixed inset-0 z-[105]"
              aria-hidden="true"
              onClick={() => setMenuOpen(false)}
            />
          )}
          {!hud.worldMapOverview && !activeArenaReq && !hasBlockingOverlay && (
          <header
            className={`pointer-events-none fixed inset-x-0 top-0 ${menuOpen && !hasBlockingOverlay ? 'z-[110]' : 'z-30'} flex flex-col gap-1 px-2 pt-1.5 sm:gap-1.5 sm:px-4 sm:pt-3`}
            data-testid="quest-hud"
          >
            <div className="relative">
            {(() => {
              const tod = getTimeOfDayLighting(hud.worldClockHour);
              const TodIcon =
                tod.phase === 'morning'
                  ? Sunrise
                  : tod.phase === 'noon'
                    ? Sun
                    : tod.phase === 'evening'
                      ? Sunset
                      : Moon;
              const WeatherIcon =
                hud.weather === 'rain'
                  ? CloudRain
                  : hud.weather === 'wind'
                    ? Wind
                    : hud.weather === 'snow'
                      ? CloudSnow
                      : Sparkles;
              const weatherLabel = hud.isIndoor
                ? lang === 'ko'
                  ? '실내'
                  : 'Indoor'
                : lang === 'ko'
                  ? getWeatherMeta(hud.weather).labelKo
                  : getWeatherMeta(hud.weather).labelEn;
              const weatherSummaryText = `${lang === 'ko' ? tod.labelKo : tod.labelEn} · ${weatherLabel}`;
              const mobileStatusBadges: Array<{ id: string; label: string; tone?: 'amber' | 'rose' | 'emerald' | 'sky' }> = [];
              if (hud.reincarnation > 0) {
                mobileStatusBadges.push({
                  id: 'reincarnation',
                  label:
                    lang === 'ko'
                      ? `${hud.reincarnationTierKo || `환생 ${hud.reincarnation}`} · 저항 ${hud.effectiveAllRes ?? hud.reincarnationResPenalty ?? 0}%`
                      : `${hud.reincarnationTierEn || `NG+${hud.reincarnation}`} · Res ${hud.effectiveAllRes ?? hud.reincarnationResPenalty ?? 0}%`,
                  tone: 'rose',
                });
              }
              if (colosseumStreak > 0) {
                mobileStatusBadges.push({
                  id: 'colosseum',
                  label:
                    lang === 'ko'
                      ? `콜로세움 ${colosseumStreak}연킬`
                      : `Arena ${colosseumStreak} Kill Streak`,
                  tone: 'amber',
                });
              }
              if (hud.invincibleRemainingMs > 0) {
                mobileStatusBadges.push({
                  id: 'invincible',
                  label: `${strings.invincible} (${Math.ceil(hud.invincibleRemainingMs / 1000)}s)`,
                  tone: 'amber',
                });
              }
              if (Boolean(hud.santaDropBoostUntil && hud.santaDropBoostUntil > Date.now())) {
                mobileStatusBadges.push({
                  id: 'santa',
                  label:
                    lang === 'ko'
                      ? `산타 축복 · 드랍 ×2 (${Math.max(1, Math.ceil(((hud.santaDropBoostUntil || 0) - Date.now()) / 60000))}m)`
                      : `Santa Blessing · 2x Drop (${Math.max(1, Math.ceil(((hud.santaDropBoostUntil || 0) - Date.now()) / 60000))}m)`,
                  tone: 'rose',
                });
              }

              return (
            <div className="flex flex-nowrap items-center justify-between gap-1.5 sm:items-start">
              {/* Unified Top-Left Status Panel (Mobile: ultra-compact 1-line pill -> tap to expand details · Desktop: full 2-row card) */}
              <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                <QuestTopLeftHudCard
                  lang={lang}
                  reincarnation={hud.reincarnation}
                  episodeLabel={
                    lang === 'ko'
                      ? `EP ${hud.currentStage} · ${hud.currentRegionNameKo}`
                      : `EP ${hud.currentStage} · ${hud.currentRegionNameEn}`
                  }
                  level={hud.level}
                  companionNames={hudCompanionNames}
                  gold={hud.gold}
                  currentHp={hud.hp}
                  maxHp={hud.maxHp}
                  currentMp={hud.mp}
                  maxMp={hud.maxMp}
                  zoom={currentZoom}
                  weatherSummary={weatherSummaryText}
                  statusBadges={mobileStatusBadges}
                  onClickInventory={handleOpenInventoryFromHud}
                />
                {hud.reincarnation > 0 && (
                  <div
                    data-testid="quest-reincarnation-res-badge"
                    title={
                      lang === 'ko'
                        ? `${hud.reincarnationTierKo || ''} · 환생 기본 저항 패널티 ${hud.reincarnationResPenalty ?? 0}%`
                        : `${hud.reincarnationTierEn || ''} · Base Res Penalty ${hud.reincarnationResPenalty ?? 0}%`
                    }
                    className="hidden items-center gap-1 rounded-sm border border-[#a12f35] bg-[#faf7f0]/95 px-2 py-0.5 text-[10px] font-black text-[#a12f35] tabular-nums shadow-sm sm:inline-flex"
                  >
                    <Flame className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
                    <span>
                      {lang === 'ko'
                        ? `${hud.reincarnationTierKo || `환생 ${hud.reincarnation}`} · 저항 ${hud.effectiveAllRes ?? hud.reincarnationResPenalty ?? 0}%`
                        : `${hud.reincarnationTierEn || `NG+${hud.reincarnation}`} · Res ${hud.effectiveAllRes ?? hud.reincarnationResPenalty ?? 0}%`}
                    </span>
                  </div>
                )}
                {colosseumStreak > 0 && (
                  <div
                    data-testid="quest-colosseum-streak-badge"
                    className="hidden items-center gap-1 rounded-sm border border-[#9c7432] bg-[#faf7f0]/95 px-2 py-0.5 text-[10px] font-black text-[#704c24] tabular-nums shadow-sm sm:inline-flex"
                  >
                    <Swords className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>
                      {lang === 'ko'
                        ? `콜로세움 ${colosseumStreak}연킬`
                        : `Arena ${colosseumStreak} Kill Streak`}
                    </span>
                  </div>
                )}
                {hud.invincibleRemainingMs > 0 && (
                  <div className="hidden rounded-sm border border-[#9c7432] bg-[#faf7f0]/95 px-2 py-0.5 text-[10px] font-extrabold text-[#704c24] shadow-sm sm:block">
                    {strings.invincible} ({Math.ceil(hud.invincibleRemainingMs / 1000)}s)
                  </div>
                )}
                {Boolean(hud.santaDropBoostUntil && hud.santaDropBoostUntil > Date.now()) && (
                  <div
                    data-testid="quest-santa-drop-boost-badge"
                    className="hidden items-center gap-1 rounded-sm border border-[#a12f35] bg-[#faf7f0]/95 px-2 py-0.5 text-[10px] font-black text-[#a12f35] shadow-sm tabular-nums sm:inline-flex"
                  >
                    <Gift className="h-3 w-3 shrink-0 text-rose-300" aria-hidden="true" />
                    <span>
                      {lang === 'ko'
                        ? `산타 축복 · 드랍 ×2 (${Math.max(1, Math.ceil(((hud.santaDropBoostUntil || 0) - Date.now()) / 60000))}m)`
                        : `Santa Blessing · 2x Drop (${Math.max(1, Math.ceil(((hud.santaDropBoostUntil || 0) - Date.now()) / 60000))}m)`}
                    </span>
                  </div>
                )}
              </div>

              {/* Right Utility Cluster: Single slim 44px row on Mobile (Online compact pill + Hamburger), Full Online + Weather + Hamburger on Desktop */}
              <div className="pointer-events-auto flex shrink-0 items-center justify-end gap-1.5">
                <button
                  type="button"
                  data-testid="quest-online-warp-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    setActiveModal('online');
                  }}
                  title={
                    lang === 'ko'
                      ? '터치 시 접속 중인 모험가 목록을 열고 함께 사냥(이동) 또는 PK(전투)를 신청할 수 있습니다'
                      : 'Tap to view online adventurers to hunt together or challenge to a PK duel'
                  }
                  aria-label={
                    lang === 'ko'
                      ? `현재 접속 ${hud.coopCount}명 · 터치해 모험가 목록 열기`
                      : `${hud.coopCount} online · tap to open adventurers list`
                  }
                  className="quest-obsidian-btn pointer-events-auto flex h-11 min-h-[44px] min-w-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-sm px-2 py-1 text-[11px] font-extrabold text-[#241c17] sm:gap-1.5 sm:px-3 sm:text-xs"
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      hud.coopTransport === 'LIVE_GLOBAL'
                         ? 'bg-[#059669]'
                        : hud.coopTransport === 'LIVE_LOCAL'
                          ? 'bg-[#d97706]'
                          : 'bg-[#9b886d]'
                    }`}
                  />
                  <Users className="h-3.5 w-3.5 shrink-0 text-[#0369a1]" aria-hidden="true" />
                  <span className="tabular-nums sm:hidden">{hud.coopCount}</span>
                  <span className="hidden tabular-nums sm:inline">
                    {lang === 'ko' ? `접속 ${hud.coopCount}명` : `${hud.coopCount} Online`}
                  </span>
                </button>

                <div
                  className="quest-obsidian-hud pointer-events-auto hidden h-11 shrink-0 items-center gap-1.5 rounded-sm px-2.5 text-[11px] font-bold text-[#241c17] sm:flex"
                  title={lang === 'ko' ? '시간대 · 날씨' : 'Time & Weather'}
                  aria-label={`${lang === 'ko' ? '시간대 · 날씨' : 'Time & Weather'}: ${weatherSummaryText}`}
                  data-testid="quest-time-weather-badge"
                >
                  <TodIcon className="h-3.5 w-3.5 shrink-0 text-[#9c7432]" aria-hidden="true" />
                  <span className="hidden lg:inline">
                    {lang === 'ko' ? tod.labelKo : tod.labelEn}
                  </span>
                  <span className="text-[#9b886d]">·</span>
                  {hud.isIndoor ? (
                    <>
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-[#704c24]" aria-hidden="true" />
                      <span className="hidden lg:inline">
                        {lang === 'ko' ? '실내' : 'Indoor'}
                      </span>
                    </>
                  ) : (
                    <>
                      <WeatherIcon className="h-3.5 w-3.5 shrink-0 text-[#0369a1]" aria-hidden="true" />
                      <span className="hidden lg:inline">{weatherLabel}</span>
                    </>
                  )}
                </div>

                <div className="relative shrink-0">
                  <button
                    type="button"
                    data-testid="quest-hamburger-btn"
                    aria-label={menuOpen ? (lang === 'ko' ? '메뉴 닫기' : 'Close Menu') : (lang === 'ko' ? '메뉴 열기' : 'Open Menu')}
                    aria-expanded={menuOpen}
                    aria-controls={menuOpen ? 'quest-game-menu' : undefined}
                    onClick={() => {
                      if (tutorialMode !== null) return;
                      setMenuOpen((p) => !p);
                    }}
                    className="quest-obsidian-btn flex h-11 w-11 items-center justify-center rounded-sm text-[#704c24]"
                  >
                    {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                  </button>
                  {!menuOpen && ownedChestCount > 0 && (
                    <span
                      data-testid="hamburger-chest-badge"
                      className="pointer-events-none absolute -top-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-[#231e19] bg-amber-400 px-1 text-[10px] font-black text-[#231f1a] shadow"
                      title={lang === 'ko' ? `보유 상자 ${ownedChestCount}개` : `${ownedChestCount} Chests Owned`}
                    >
                      {ownedChestCount}
                    </span>
                  )}
                </div>
              </div>
            </div>
              );
            })()}

            {/* Right Hamburger Drawer — Minimalist: 인벤토리 / 전체 지도 / 보급소 / 연대기 / 설정 / 튜토리얼 */}
            {menuOpen && (() => {
              const totalChronicleItems =
                DIA_D2_UNIQUES.length +
                ALL_DIA_SET_PIECES.length +
                DIA_D2_RUNES.length +
                DIA_D2_RUNEWORDS.length;
              const discoveredCount = getDiaChronicleDiscoveredSet().size;
              const chroniclePct =
                totalChronicleItems > 0
                  ? ((Math.min(discoveredCount, totalChronicleItems) / totalChronicleItems) * 100).toFixed(1)
                  : '0.0';
              return (
              <div className="pointer-events-auto fixed right-2 top-2 z-[120] sm:right-3 sm:top-3">
              <nav
                id="quest-game-menu"
                aria-label={lang === 'ko' ? '게임 메뉴' : 'Game menu'}
                data-testid="quest-hamburger-drawer"
                className="bq-parchment-sheet flex max-h-[calc(100dvh-16px)] w-64 max-w-[calc(100vw-16px)] touch-pan-y flex-col gap-1.5 overflow-y-auto overscroll-contain p-2 font-mono text-[#231f1a] shadow-lg [&>button]:shrink-0"
              >
                <div
                  style={{ order: 0 }}
                  className="flex shrink-0 items-center justify-between border-b border-[#cfc3b5] pb-1.5 px-1"
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="text-xs font-black text-[#231f1a]">
                      {lang === 'ko' ? '메뉴' : 'Menu'}
                    </span>
                    <span
                      data-testid="quest-menu-version"
                      className="rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#704c24]"
                    >
                      {typeof __BUILD_VERSION__ !== 'undefined' ? __BUILD_VERSION__ : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="quest-hamburger-close-btn"
                    onClick={() => setMenuOpen(false)}
                    aria-label={lang === 'ko' ? '메뉴 닫기' : 'Close menu'}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#faf7f0] text-[#231f1a] hover:bg-[#f1eadf]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <button
                  type="button"
                  data-testid="menu-inventory-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    setActiveModal('inventory');
                  }}
                  className="bq-row flex min-h-[44px] items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95"
                >
                  <span className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-[#8c6b22]" />
                    <span>{lang === 'ko' ? '인벤토리' : 'Inventory'}</span>
                  </span>
                  <span className="text-[10px] font-black text-[#524b3e]">{hud.inventory.length}</span>
                </button>
                <button
                  type="button"
                  data-testid="quest-map-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    engineRef.current?.enterWorldMapOverview(
                      zoomManualRef.current ? undefined : getViewportDefaultZoom(),
                    );
                  }}
                  className="bq-row flex min-h-[44px] items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95"
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[#8c6b22]" />
                    <span>{lang === 'ko' ? '전체 지도' : 'World Map'}</span>
                  </span>
                  {townReadyCount > 0 && (
                    <span
                      data-testid="menu-map-ready-badge"
                      className="inline-flex items-center gap-0.5 rounded-sm bg-[#365f4d] px-1.5 py-0.5 text-[10px] font-black text-white tabular-nums"
                    >
                      <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{townReadyCount}</span>
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="menu-ost-album-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    setActiveModal('ost');
                  }}
                  className="bq-row flex min-h-[44px] items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95"
                >
                  <span className="flex min-w-0 items-center gap-2 text-left">
                    <Music className="h-4 w-4 shrink-0 text-[#a12f35]" aria-hidden="true" />
                    <span className="truncate">{lang === 'ko' ? `OST 앨범 (${QUEST_OST_TRACKS.length}곡)` : `OST Album (${QUEST_OST_TRACKS.length})`}</span>
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="menu-supply-shop-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    setSupplyOpenTarget('default');
                    setActiveModal('supply');
                  }}
                  className="bq-row-active flex min-h-[44px] items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95"
                >
                  <span className="flex items-center gap-2">
                    <Store className="h-4 w-4 text-amber-800" />
                    <span>{lang === 'ko' ? '보급소 (상자)' : 'Supply Depot'}</span>
                  </span>
                  <span
                    data-testid="drawer-chest-count"
                    className="rounded-sm border border-[#9c7432] bg-[#efe3ce] px-1.5 py-0.5 text-[10px] font-black text-[#704c24]"
                  >
                    {lang === 'ko' ? `상자 ${ownedChestCount}` : `Chest ${ownedChestCount}`}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="quest-relics-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    setActiveModal('relics');
                  }}
                  className="bq-row flex min-h-[44px] items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95"
                >
                  <span className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-[#8c6b22]" />
                    <span>{strings.relicsBtn}</span>
                  </span>
                  <span className="text-[10px] font-black text-amber-800">
                    {chroniclePct}%
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="quest-settings-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    setActiveModal('settings');
                  }}
                  className="bq-row flex min-h-[44px] items-center justify-between px-3 text-xs font-black text-[#231f1a] hover:brightness-95"
                >
                  <span className="flex items-center gap-2">
                    <Settings className="h-4 w-4 text-[#8c6b22]" />
                    <span>{lang === 'ko' ? '설정' : 'Settings'}</span>
                  </span>
                  <span className="text-[10px] text-[#524b3e]">{lang.toUpperCase()}</span>
                </button>
                {hud.worldMode === 'tavern_interior' && (
                  <button
                    type="button"
                    data-testid="menu-exit-tavern-btn"
                    onClick={() => {
                      setMenuOpen(false);
                      engineRef.current?.exitTavernToHub();
                    }}
                    className="bq-btn-stone flex min-h-[44px] items-center gap-2 px-3 text-xs font-black text-[#241c17]"
                  >
                    <span>← {lang === 'ko' ? '선술집 나가기' : 'Exit Tavern'}</span>
                  </button>
                )}
                {hud.worldMode === 'library_interior' && (
                  <button
                    type="button"
                    data-testid="menu-exit-library-btn"
                    onClick={() => {
                      setMenuOpen(false);
                      engineRef.current?.exitLibraryToHub();
                    }}
                    className="bq-btn-stone flex min-h-[44px] items-center gap-2 px-3 text-xs font-black text-[#241c17]"
                  >
                    <span>← {lang === 'ko' ? '도서관 나가기' : 'Exit Library'}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="quest-tutorial-help-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    setTutorialMode(hud.inBaseVillage ? 'village' : 'field');
                  }}
                  title={lang === 'ko' ? '허수아비 튜토리얼 다시 보기' : 'Replay Scarecrow Tutorial'}
                  aria-label={lang === 'ko' ? '허수아비 튜토리얼 도움말' : 'Scarecrow Tutorial Help'}
                  className="bq-row flex min-h-[44px] items-center justify-start gap-2 px-3 text-left text-xs font-black text-[#524b3e] hover:brightness-95"
                >
                  <HelpCircle className="h-4 w-4" />
                  <span>{lang === 'ko' ? '튜토리얼 다시 보기' : 'Replay Tutorial'}</span>
                </button>
              </nav>
              </div>
              );
            })()}
            </div>

            {/* Active PK Duel Banner with Live Manual PvP Score */}
            {hud.activePkDuel && (
              <div
                data-testid="quest-pk-hud-bar"
                className="quest-obsidian-hud pointer-events-auto mx-auto flex w-full max-w-md items-center gap-2 rounded-sm border-[#a12f35] px-2.5 py-1.5 font-mono text-[#241c17]"
              >
                <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-[#a12f35] px-1.5 py-0.5 text-[10px] font-bold text-[#faf7f0]">
                  <Swords className="h-3 w-3" aria-hidden="true" />
                  PK
                </span>
                <span
                  data-testid="quest-pk-score"
                  className="shrink-0 rounded-sm border border-[#9c7432] bg-[#f5eee3] px-1.5 py-0.5 text-[11px] font-black text-[#704c24] tabular-nums"
                >
                  {hud.activePkDuel.myScore} : {hud.activePkDuel.opponentScore}
                </span>
                <span className="max-w-[92px] truncate text-[11px] font-bold text-[#a12f35]">
                  {hud.activePkDuel.opponentName}
                </span>
                <div className="h-2.5 flex-1 overflow-hidden border border-[#cfc3b5] bg-[#e9dfc9]">
                  <div
                    className="h-full bg-[#a12f35] transition-all duration-150 motion-reduce:transition-none"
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
                <span className="shrink-0 text-[10px] font-bold text-[#241c17] tabular-nums">
                  {hud.activePkDuel.opponentHp}
                </span>
                <button
                  type="button"
                  data-testid="quest-pk-forfeit-btn"
                  onClick={() => engineRef.current?.forfeitPkDuel()}
                  className="quest-obsidian-btn flex min-h-[44px] shrink-0 items-center justify-center rounded-sm px-2.5 text-[11px] font-bold text-[#241c17]"
                >
                  {lang === 'ko' ? '기권' : 'Forfeit'}
                </button>
              </div>
            )}

            {/* World Siege Banner (Live 30-min Siege Event or Active Victory Buff) */}
            {hud.worldSiege && (hud.worldSiege.active || (hud.siegeBuffRemainingSec || 0) > 0) && (
              <div className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-2 font-mono">
                {hud.worldSiege.active && (
                  <button
                    type="button"
                    data-testid="quest-siege-banner-btn"
                    onClick={() => {
                      engineRef.current?.jumpToSiegeCastle();
                      setActiveArenaReq({
                        mode: 'siege',
                        episode: hud?.currentStage || 1,
                      });
                    }}
                    className="quest-obsidian-hud flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm border-[#a12f35] px-3 py-1.5 text-xs font-bold text-[#241c17] transition-colors hover:border-[#704c24]"
                  >
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        hud.worldSiege.owner === 'user' ? 'bg-[#059669]' : 'bg-[#a12f35]'
                      }`}
                    />
                    <span className="inline-flex items-center gap-1.5">
                      <Castle className="h-3.5 w-3.5 shrink-0 text-[#704c24]" aria-hidden="true" />
                      <span className="whitespace-nowrap sm:hidden">
                        {lang === 'ko'
                          ? `공성전 ${hud.worldSiege.phase}페이즈 (${formatSiegeCountdown(hud.worldSiege.remainingSec)}) · 입장`
                          : `SIEGE P${hud.worldSiege.phase}/3 (${formatSiegeCountdown(hud.worldSiege.remainingSec)}) · Enter`}
                      </span>
                      <span className="hidden sm:inline">
                        {lang === 'ko'
                          ? `공성전 ${hud.worldSiege.phase}페이즈 진행중! (${formatSiegeCountdown(hud.worldSiege.remainingSec)}) — 터치 입장`
                          : `SIEGE PHASE ${hud.worldSiege.phase}/3 LIVE! (${formatSiegeCountdown(hud.worldSiege.remainingSec)}) — Tap to Enter`}
                      </span>
                    </span>
                  </button>
                )}
                {(hud.siegeBuffRemainingSec || 0) > 0 && (
                  <span
                    data-testid="quest-siege-buff-badge"
                    className="inline-flex items-center gap-1 rounded-sm border border-[#365f4d] bg-[#e8f3ee] px-2.5 py-1.5 text-[11px] font-bold text-[#365f4d] shadow-sm"
                  >
                    <Swords className="h-3.5 w-3.5 shrink-0 text-[#365f4d]" aria-hidden="true" />
                    <span>
                      {lang === 'ko'
                        ? `공성 승리 버프 ATK+25% (${formatSiegeCountdown(hud.siegeBuffRemainingSec || 0)})`
                        : `Siege Buff ATK+25% (${formatSiegeCountdown(hud.siegeBuffRemainingSec || 0)})`}
                    </span>
                  </span>
                )}
              </div>
            )}

            {/* World Raid Boss HP is rendered directly overhead on the boss sprite in engine.ts */}

            {/* Active Field Boss HP Bar (Warm Parchment + Brass + Crimson Meter) */}
            {hud.worldMode === 'field' && hud.activeBoss && !menuOpen && (() => {
              const fieldBossHpPct = Math.max(
                0,
                Math.min(100, (hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100),
              );
              return (
                <div
                  data-testid="quest-boss-hp-bar"
                  className="quest-obsidian-hud mx-auto flex w-full max-w-md items-center gap-2 rounded-sm border-[#a12f35] px-2.5 py-1.5 font-mono text-[#241c17]"
                >
                  <img
                    src={getDiaUiVfxUrl('ui_boss_skull_crest')}
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="h-6 w-6 shrink-0 object-contain drop-shadow-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="mb-0.5 flex items-center justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="shrink-0 rounded-sm bg-[#a12f35] px-1.5 py-0.5 text-[9px] font-black tracking-wider text-[#faf7f0] uppercase">
                          {strings.bossLabel}
                        </span>
                        <span className="min-w-0 truncate text-[11px] font-extrabold text-[#241c17] sm:text-xs">
                          {hud.activeBoss.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-[10px] font-black text-[#704c24] tabular-nums sm:text-[11px]">
                        <span className="sm:hidden">{hud.activeBoss.hp.toLocaleString()}</span>
                        <span className="hidden sm:inline">
                          {hud.activeBoss.hp.toLocaleString()} / {hud.activeBoss.maxHp.toLocaleString()}
                        </span>
                      </span>
                    </div>
                    <div
                      role="meter"
                      aria-label={`${hud.activeBoss.name} ${lang === 'ko' ? '체력' : 'HP'}`}
                      aria-valuemin={0}
                      aria-valuemax={Math.max(1, hud.activeBoss.maxHp)}
                      aria-valuenow={Math.max(0, Math.min(hud.activeBoss.hp, hud.activeBoss.maxHp))}
                      className="relative h-2.5 w-full overflow-hidden border border-[#cfc3b5] bg-[#e9dfc9]"
                    >
                      {/* Ghost-Damage Trailing Bar */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 bg-[#f4d483] transition-[width] duration-500 delay-150 ease-out motion-reduce:transition-none"
                        style={{ width: `${fieldBossHpPct}%` }}
                      />
                      {/* Live Crimson Boss HP Fill */}
                      <div
                        className="relative z-[1] h-full bg-gradient-to-r from-[#a12f35] via-[#dc2626] to-[#f43f5e] transition-[width] duration-100 motion-reduce:transition-none"
                        style={{ width: `${fieldBossHpPct}%` }}
                      />
                      <div className="pointer-events-none absolute inset-y-0 left-1/4 z-[2] w-px bg-[#9c7432]/40" />
                      <div className="pointer-events-none absolute inset-y-0 left-1/2 z-[2] w-px bg-[#9c7432]/40" />
                      <div className="pointer-events-none absolute inset-y-0 left-3/4 z-[2] w-px bg-black/45" />
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Paraglider 10-Second Flight Gauge (HP-Bar Style so player sees exact drop moment!) */}
            {hud.worldMode === 'field' && hud.activeVehicle === 'paraglider' && (
              <div
                data-testid="quest-glider-flight-bar"
                className={`${overlaySurface} mx-auto flex w-full max-w-sm items-center gap-2 px-2.5 py-1.5 font-mono`}
              >
                <span
                  className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-bold text-[#faf7f0] ${
                    (hud.gliderRemainingMs ?? 10000) <= 3000 ? 'bg-[#a12f35]' : 'bg-[#365f4d]'
                  }`}
                >
                  {(hud.gliderRemainingMs ?? 10000) <= 3000
                    ? lang === 'ko'
                      ? '착지 임박!'
                      : 'DROP!'
                    : lang === 'ko'
                      ? '활공'
                      : 'GLIDE'}
                </span>
                <div className="h-3 flex-1 overflow-hidden border border-[#cfc3b5] bg-[#f5eee3]">
                  <div
                    data-testid="quest-glider-flight-fill"
                    className={`h-full transition-all duration-100 motion-reduce:transition-none ${
                      (hud.gliderRemainingMs ?? 10000) <= 3000
                        ? 'bg-[#a12f35]'
                        : (hud.gliderRemainingMs ?? 10000) <= 5500
                          ? 'bg-[#704c24]'
                          : 'bg-[#365f4d]'
                    }`}
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, ((hud.gliderRemainingMs ?? 0) / 10000) * 100),
                      )}%`,
                    }}
                  />
                </div>
                <span className="shrink-0 font-mono text-[11px] font-bold text-[#241c17] tabular-nums">
                  {((hud.gliderRemainingMs ?? 0) / 1000).toFixed(1)}s
                </span>
              </div>
            )}

            {!tutorialMode && !activeModal && !menuOpen && !fishingGameOpen && hud.toastMessage && (
              <div className="pointer-events-none mx-auto max-w-[calc(100%-1rem)] bg-transparent px-3 py-1 text-center font-mono text-xs font-extrabold leading-snug text-[#faf7f0] [text-shadow:0_2px_8px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,0.98)] sm:max-w-sm sm:text-[13px]">
                {hud.toastMessage}
              </div>
            )}
          </header>
          )}

          {/* Episode Webtoon Story Intro Card removed for uninterrupted gameplay */}

          {/* Boat Fishing Button — positioned cleanly above quest-vehicle-bar on both mobile and desktop */}
          {hud.worldMode === 'field' &&
            hud.activeVehicle === 'ship' &&
            !hud.worldMapOverview &&
            !hasBlockingOverlay &&
            !activeModal &&
            !hud.pendingFacilityModal &&
            !isActFloralBannerVisible &&
            !hud.isDead &&
            !activeArenaReq &&
            !siegeOpen &&
            !fishingGameOpen && (
            <div className="pointer-events-none fixed inset-x-0 bottom-[198px] z-30 flex justify-center px-3 sm:bottom-[164px]">
              <button
                type="button"
                data-testid="quest-boat-fish-btn"
                onClick={() => setFishingGameOpen(true)}
                className={`${overlaySurface} pointer-events-auto flex min-h-[48px] cursor-pointer items-center gap-2 rounded-sm border-[#95877a] px-5 py-2 font-mono text-sm font-bold text-[#241c17] transition-colors hover:bg-[#efe5d8]`}
              >
                <Anchor className="h-4 w-4 shrink-0 text-[#704c24]" aria-hidden="true" />
                <span>{lang === 'ko' ? '낚시하기' : 'Go Fishing'}</span>
              </button>
            </div>
          )}

          {hud.worldMode === 'field' &&
            !hud.worldMapOverview &&
            !activeModal &&
            !hud.pendingFacilityModal &&
            !hud.isDead &&
            !activeArenaReq &&
            !siegeOpen &&
            fishingGameOpen && (
            <Suspense fallback={null}>
              <BoatFishingModal
                lang={lang}
                onAttempt={(quality, streak) =>
                  engineRef.current?.castBoatFishing(quality, streak) ?? {
                    quality: 'miss',
                    labelKo: '낚시 실패',
                    labelEn: 'Missed',
                  }
                }
                onClose={() => {
                  engineRef.current?.setShoreFishingActive?.(false);
                  setFishingGameOpen(false);
                }}
              />
            </Suspense>
          )}

          {/* Unified Bottom Boss Dialogue Box (Intro / Phase 70%·35% / Defeat) */}
          {isBossDialogueVisible && hud.bossCutin && (
            <BossBottomDialogueBox
              lang={lang}
              bossCutin={hud.bossCutin}
              onDismiss={() => engineRef.current?.dismissBossCutin()}
            />
          )}

          {/* Toggleable Live WebSocket Chat Panel (hidden when modals, world map, menu, tutorial, or bottom dialogue is open) */}
          {!hud.worldMapOverview &&
            !isDialogueFocusActive &&
            !activeModal &&
            !hud.pendingFacilityModal &&
            !menuOpen &&
            !tutorialMode &&
            !hud.isDead && !isActFloralBannerVisible && !fishingGameOpen && (
              <LiveChatPanel
                lang={lang}
                open={chatOpen}
                dialogueActive={Boolean(hud.activeChoice || hud.bossCutin || hud.stageClearBanner)}
                messages={hud.chatMessages || []}
                coopCount={hud.coopCount}
                onToggleOpen={handleToggleChatOpen}
                onSendMessage={handleSendChatMessage}
              />
            )}

          {/* Compact World Raid Boss Alert Strip (docked directly above the bottom skill bar; hidden indoors) */}
          {hud.worldRaid &&
            hud.worldRaid.status === 'active' &&
            hud.worldMode !== 'library_interior' &&
            hud.worldMode !== 'tavern_interior' &&
            !(
              hud.worldMode === 'field' &&
              (hud.worldRaid.playerNearBoss || hud.currentRegionId === hud.worldRaid.regionId)
            ) &&
            !hud.worldMapOverview &&
            !activeModal &&
            !hud.pendingFacilityModal &&
            !menuOpen &&
            !tutorialMode &&
            !hud.bossCutin &&
            !hud.activeChoice &&
            !activeArenaReq &&
            !whirlwindReq &&
            !hud.stageClearBanner &&
            !isActFloralBannerVisible &&
            !hud.isDead &&
            !chatOpen && (
              <div
                className={`pointer-events-none fixed inset-x-0 z-30 flex justify-center px-2.5 ${
                  hud.activeVehicle === 'ship'
                    ? 'bottom-[calc(max(12px,env(safe-area-inset-bottom))+194px)] sm:bottom-[216px]'
                    : hud.activeVehicle !== 'none'
                      ? 'bottom-[calc(max(12px,env(safe-area-inset-bottom))+134px)] sm:bottom-[156px]'
                      : 'bottom-[calc(max(12px,env(safe-area-inset-bottom))+76px)] sm:bottom-[102px]'
                }`}
              >
                <button
                  type="button"
                  data-testid="quest-world-raid-banner"
                  onClick={() => engineRef.current?.jumpToWorldRaid()}
                  className={`${overlaySurface} pointer-events-auto flex min-h-[44px] w-full max-w-[340px] items-center gap-2 rounded-sm border-[#a12f35] px-2 py-1 text-left font-mono transition-colors hover:bg-[#f5eee3] sm:max-w-[400px] sm:px-2.5`}
                >
                  <img
                    src={`/quest-assets/raid-bosses/${hud.worldRaid.bossKind}_idle.webp`}
                    alt=""
                    className="h-8 w-8 shrink-0 border border-[#ded3c7] bg-[#f5eee3] object-contain p-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="shrink-0 rounded-sm bg-[#a12f35] px-1.5 py-0.5 text-[9px] font-bold text-[#faf7f0]">
                        {strings.worldRaidBadge}
                      </span>
                      <span className="truncate text-[11px] font-extrabold leading-tight text-[#241c17]">
                        {lang === 'ko' ? hud.worldRaid.nameKo : hud.worldRaid.nameEn}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[#574b42] tabular-nums">
                      <span className="inline-flex items-center gap-0.5 leading-snug">
                        <MapPin className="h-3 w-3 shrink-0 text-[#a12f35]" aria-hidden="true" />
                        <span>{lang === 'ko' ? hud.worldRaid.regionNameKo : hud.worldRaid.regionNameEn}</span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#704c24]" data-testid="quest-world-raid-timer">
                        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {String(Math.floor(hud.worldRaid.remainingSec / 60)).padStart(2, '0')}:
                        {String(hud.worldRaid.remainingSec % 60).padStart(2, '0')}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#365f4d]">
                        <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {hud.worldRaid.participantCount}
                      </span>
                    </div>
                  </div>
                  <span
                    data-testid="quest-world-raid-join-label"
                    className={`flex min-h-[36px] shrink-0 items-center justify-center gap-1 rounded-sm border px-2.5 text-[11px] font-bold ${
                      (hud.level || 1) < 10
                        ? 'border-[#cfc3b5] bg-[#efe7da] text-[#6c5e50]'
                        : 'border-[#a12f35] bg-[#a12f35] text-[#faf7f0]'
                    }`}
                  >
                    {(hud.level || 1) < 10 ? (
                      <>
                        <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Lv.10+</span>
                      </>
                    ) : (
                      strings.worldRaidJoinBtn
                    )}
                  </span>
                </button>
              </div>
            )}

          {/* Keep field AUTO & Town Portal at HUD z-20 (matching Arena) so modals and Scarecrow Tutorial render cleanly above them */}
          {!hud.worldMapOverview && !activeArenaReq && !hasBlockingOverlay && (
            <>
              <QuestAiAutoButton
                active={autoPlay}
                locked={isEpisode0AutoForced}
                onClick={toggleAutoPlay}
                ariaLabel={
                  autoPlay
                    ? lang === 'ko'
                      ? 'AI Auto 켜짐'
                      : 'AI Auto ON'
                    : lang === 'ko'
                      ? 'AI Auto 꺼짐'
                      : 'AI Auto OFF'
                }
                testId="quest-auto-toggle"
                spinRingTestId="quest-auto-spin-ring"
              />

              <button
                type="button"
                data-testid="quest-portal-btn"
                onClick={() => engineRef.current?.toggleTownPortal()}
                aria-label={
                  !hud.elwinHubUnlocked
                    ? lang === 'ko'
                      ? 'EP 1 클리어 후 엘윈 기지마을 포털 개방'
                      : 'Clear EP 1 to unlock Elwin Hub Portal'
                    : hud.portalActive
                      ? lang === 'ko'
                        ? '붉은 포털로 전장 귀환'
                        : 'Return to Battle Field'
                      : lang === 'ko'
                        ? '푸른 포털로 기지귀환'
                        : 'Return to Elwin Base'
                }
                title={
                  !hud.elwinHubUnlocked
                    ? lang === 'ko'
                      ? 'EP 1 클리어 후 엘윈 기지마을 포털 개방'
                      : 'Clear EP 1 to unlock Elwin Hub Portal'
                    : hud.portalActive
                      ? lang === 'ko'
                        ? '붉은 포털로 전장 귀환'
                        : 'Return to Battle Field'
                      : lang === 'ko'
                        ? '기지귀환 (엘윈 마을)'
                        : 'Return to Base (Elwin Hub)'
                }
                className={`pointer-events-auto fixed right-3 top-1/2 z-20 flex h-[54px] w-[54px] -translate-y-1/2 flex-col items-center justify-center gap-0.5 rounded-sm border px-0 shadow-lg transition ${
                  !hud.elwinHubUnlocked
                    ? 'border-[#9c7432] bg-[#faf7f0]/95 text-[#241c17] hover:bg-[#efe3ce]'
                    : hud.portalActive
                      ? 'border-[#a12f35] bg-[#faf7f0]/96 text-[#a12f35] hover:bg-[#f8ebe7]'
                      : 'border-[#0369a1] bg-[#faf7f0]/96 text-[#0369a1] hover:bg-[#eff6ff]'
                }`}
              >
                <div className="relative flex items-center justify-center">
                  <img
                    src={
                      hud.portalActive
                        ? '/dia-assets/ui-vfx/vfx_portal_red.webp'
                        : '/dia-assets/ui-vfx/vfx_portal_blue.webp'
                    }
                    alt=""
                    decoding="async"
                    className={`h-6 w-5 object-contain ${
                      !hud.elwinHubUnlocked
                        ? 'opacity-80 brightness-115 contrast-110 grayscale-[35%]'
                        : hud.portalActive
                          ? 'brightness-115 drop-shadow-[0_0_6px_rgba(251,113,133,0.8)]'
                          : 'brightness-115 drop-shadow-[0_0_6px_rgba(56,189,248,0.75)]'
                    }`}
                  />
                  {!hud.elwinHubUnlocked && (
                    <Lock className="absolute -right-2 -top-0.5 h-2.5 w-2.5 text-amber-300" aria-hidden="true" />
                  )}
                </div>
                <span className="whitespace-nowrap text-[9px] font-black tracking-tighter leading-none">
                  {hud.portalActive
                    ? lang === 'ko'
                      ? '전장복귀'
                      : 'Field'
                    : lang === 'ko'
                      ? '기지귀환'
                      : 'Base'}
                </span>
              </button>
            </>
          )}

          {/* Clean Fullscreen 2D World Map Control Bar (Zoom + Close) + Mobile Quick-Travel Atlas Dock */}
          {hud.worldMapOverview && !hud.isDead && (
            <>
            <div
              data-testid="quest-world-map-overview-bar"
              className="pointer-events-none fixed inset-x-0 top-2 z-40 flex justify-center px-3 sm:top-3"
            >
              <div className={`${overlaySurface} pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 font-mono text-xs shadow-lg`}>
                <span className="hidden px-1 font-bold text-[#241c17] sm:inline">
                  {lang === 'ko' ? '전체 지도' : 'World Map'}
                </span>
                <button
                  type="button"
                  data-testid="quest-world-map-zoom-out"
                  aria-label={lang === 'ko' ? '지도 축소' : 'Zoom out'}
                  onClick={() => engineRef.current?.adjustWorldMapZoom(0.75)}
                  className={`${overlaySecondary} flex h-11 w-11 items-center justify-center px-0 text-base font-black`}
                >
                  −
                </button>
                <button
                  type="button"
                  data-testid="quest-world-map-zoom-in"
                  aria-label={lang === 'ko' ? '지도 확대' : 'Zoom in'}
                  onClick={() => engineRef.current?.adjustWorldMapZoom(1.35)}
                  className={`${overlaySecondary} flex h-11 w-11 items-center justify-center px-0 text-base font-black`}
                >
                  +
                </button>
                <button
                  type="button"
                  data-testid="quest-world-map-zoom-reset"
                  aria-label={lang === 'ko' ? '전체 보기' : 'Fit map'}
                  onClick={() => engineRef.current?.resetWorldMapZoom()}
                  className={`${overlaySecondary} flex h-11 items-center justify-center px-2.5 text-[11px] font-black`}
                >
                  1:1
                </button>
                <button
                  type="button"
                  data-testid="quest-world-map-close-btn"
                  onClick={() =>
                    engineRef.current?.exitWorldMapOverview(
                      zoomManualRef.current ? undefined : getViewportDefaultZoom(),
                    )
                  }
                  className={`${overlayPrimary} flex shrink-0 items-center justify-center gap-1`}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'ko' ? '닫기' : 'Close'}</span>
                </button>
              </div>
            </div>

            {/* Mobile-First Bottom Quick-Travel Region Atlas Strip (1-Tap Instant Fast Travel) */}
            <div
              data-testid="quest-world-map-quick-travel"
              className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-2 pt-1 pb-[max(10px,env(safe-area-inset-bottom))] font-mono sm:px-4 sm:pb-3"
            >
              <div className="pointer-events-auto mx-auto flex max-w-4xl flex-col gap-1 rounded-sm border border-[#cfc3b5] bg-[#faf7f0]/95 p-2 shadow-2xl">
                <div className="flex items-center justify-between px-1 text-[10px] font-black text-[#704c24]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0 text-[#a12f35]" aria-hidden="true" />
                    <span>{lang === 'ko' ? '빠른 이동' : 'Quick Travel'}</span>
                  </span>
                  <span className="text-[#574b42] tabular-nums">{NOVEL_MAP_LANDMARKS.length}</span>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 touch-pan-x">
                  {NOVEL_MAP_LANDMARKS.map((lm) => {
                    const isHere = lm.worldRegionId === hud.currentRegionId;
                    const shortName = (lang === 'ko' ? lm.nameKo : lm.nameEn)
                      .replace(/\s*\([^)]*\)/g, '')
                      .replace(/\s*·.*$/, '')
                      .trim();
                    return (
                      <button
                        key={lm.id}
                        type="button"
                        data-testid={`world-map-travel-${lm.id}`}
                        onClick={() => engineRef.current?.travelToLandmark(lm.id)}
                        className={`flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border px-2.5 text-[11px] font-black transition ${
                          isHere
                            ? 'border-[#a12f35] bg-[#a12f35] text-[#faf7f0]'
                            : 'border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:border-[#704c24] hover:bg-[#efe6d8]'
                        }`}
                      >
                        <span
                          className={`rounded-sm px-1 py-0.5 text-[9px] font-black tabular-nums ${
                            isHere ? 'bg-black/25 text-[#fde68a]' : 'bg-[#e7decb] text-[#704c24]'
                          }`}
                        >
                          {lm.epBadge}
                        </span>
                        <span>{shortName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            </>
          )}

          {/* Compact Semi-Transparent Bottom-Corner Mini Control Bar (only in Base Village district inspection, NOT fullscreen map) */}
          {!hud.worldMapOverview && selectedTownDistrictId !== null && !hud.isDead && !isDialogueFocusActive && (
            <KingsmarchMapOverlay
              lang={lang}
              heroGold={hud.gold || 0}
              heroLevel={hud.level || 1}
              variant="overview"
              controlledTown={townState}
              controlledSelectedId={selectedTownDistrictId}
              onControlledSelect={setSelectedTownDistrictId}
              onSpendGold={(amt) => engineRef.current?.spendGold(amt) ?? false}
              onGrantGold={(amt) => engineRef.current?.grantGold(amt)}
              onGrantItems={(items) => engineRef.current?.grantSupplyChestItems(items)}
              onNotify={(msg) => engineRef.current?.showToast(msg, 3200)}
              onTownStateChange={(next) => {
                setTownState(next);
                setTownReadyCount(getReadyDistrictCount(next));
                engineRef.current?.setTownOverlayState(next, selectedTownDistrictId);
              }}
            />
          )}

          {/* Dismount-Only Vehicle Control (shown ONLY while mounted; mount by approaching vehicle spots on the map) */}
          {hud.worldMode === 'field' &&
            hud.activeVehicle !== 'none' &&
            !hud.worldMapOverview &&
            !hasBlockingOverlay &&
            !hud.activeChoice &&
            !activeArenaReq &&
            !chatOpen &&
            !fishingGameOpen && (
              <div
                data-testid="quest-vehicle-bar"
                className={`${overlaySurface} pointer-events-auto fixed bottom-[136px] left-1/2 z-30 flex -translate-x-1/2 flex-row items-center gap-1.5 p-1 font-mono sm:bottom-[102px]`}
              >
                {hud.activeVehicle === 'paraglider' && (hud.gliderRemainingSec ?? 0) > 0 && (
                  <span
                    data-testid="quest-glider-countdown"
                    className={`flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-sm px-2 text-xs font-bold text-[#faf7f0] tabular-nums ${
                      (hud.gliderRemainingSec ?? 10) <= 3 ? 'bg-[#a12f35]' : 'bg-[#704c24]'
                    }`}
                  >
                    <Wind className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{hud.gliderRemainingSec}s</span>
                    {hud.gliderWindBoost && <Sparkles className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />}
                  </span>
                )}
                <button
                  type="button"
                  data-testid="quest-vehicle-dismount-btn"
                  onClick={() => engineRef.current?.mountVehicle('none')}
                  title={strings.vehicleDismount}
                  className={`${overlayPrimary} flex min-w-[76px] flex-row items-center justify-center gap-1.5`}
                >
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="leading-none">
                    {hud.activeVehicle === 'ship'
                      ? lang === 'ko'
                        ? '하선'
                        : 'Land'
                      : lang === 'ko'
                        ? '내리기'
                        : 'Dismount'}
                  </span>
                </button>
              </div>
            )}

          {/* Combat meters, skills, and consumables (keep visible during Tutorial so Step 2 spotlights #quest-bottom-hud). */}
          {!hud.worldMapOverview &&
            (!hud.activeChoice || Boolean(tutorialMode)) &&
            !activeArenaReq &&
            !hasBlockingOverlay && (
            <QuestBottomHud
              lang={lang}
              hp={hud.hp}
              maxHp={hud.maxHp}
              mp={hud.mp}
              maxMp={hud.maxMp}
              xp={hud.xp}
              xpToNext={hud.xpToNext}
              level={hud.level}
              gold={hud.gold}
              hpPotions={hud.hpPotions}
              mpPotions={hud.mpPotions}
              dashCooldownPct={hud.dashCooldownPct}
              activeSkills={hud.activeSkills}
              skillCooldowns={hud.skillCooldowns}
              onUseHpPotion={handleUseHpPotion}
              onUseMpPotion={handleUseMpPotion}
              onTriggerDash={handleTriggerDash}
              onCastSkill={handleCastFieldSkill}
            />
          )}
        </>
      )}

      <Suspense fallback={null}>
      {/* Story NPC Bust + Bottom Dialogue Box OR Loot Choice Popup (suppressed while Scarecrow Tutorial, modal, Arena, or World Map Overview is active) */}
      {!tutorialMode && !menuOpen && !activeModal && !showSantaEventModal && !isActFloralBannerVisible && !pendingActSummary && !hud?.pendingFacilityModal && !activeArenaReq && !hud?.worldMapOverview && hud && hud.activeChoice && hud.activeChoice.kind !== 'blessing' && (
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

      {/* Death / Respawn Modal (Dynamic Character Name + Dropped Gold Notice) */}
      {hud && hud.isDead && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/55 p-3 font-mono sm:p-5"
          data-testid="quest-death-modal"
        >
          <QuestOverlayPanel
            labelledBy="quest-death-modal-heading"
            onDismiss={() => engineRef.current?.respawnAndUpgradeInHub(true)}
            className="max-w-sm overflow-y-auto p-5 text-center"
          >
            <QuestOverlayClose
              testId="quest-death-close"
              onClick={() => engineRef.current?.respawnAndUpgradeInHub(true)}
              label={lang === 'ko' ? '닫기 및 부활' : 'Close & Respawn'}
            />
            <img
              src={getDiaUiVfxUrl('ui_defeat_crest')}
              alt=""
              aria-hidden="true"
              className="mx-auto h-16 w-16 object-contain drop-shadow-md"
            />
            <h2
              id="quest-death-modal-heading"
              className="mt-2 text-lg font-extrabold text-[#241c17]"
              data-testid="quest-death-title"
            >
              {strings.deathTitle}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#574b42]">
              {strings.deathDesc}
            </p>
            {hud.droppedGoldOnDeath > 0 && (
              <div
                data-testid="quest-death-dropped-gold"
                className="mt-2.5 border border-[#d7a9a6] bg-[#f8ebe7] px-3 py-1.5 text-xs font-bold text-[#852229]"
              >
                {lang === 'ko'
                  ? `미예치 골드 ${hud.droppedGoldOnDeath.toLocaleString()}G를 바닥에 떨어뜨렸습니다!`
                  : `Dropped ${hud.droppedGoldOnDeath.toLocaleString()}G unbanked gold!`}
              </div>
            )}
            {(autoPlay || (hud.consecutiveAutoDeaths || 0) >= 2) && (
              <div
                data-testid="quest-death-auto-notice"
                className={`${overlaySection} mt-2.5 px-3 py-1.5 text-[11px] font-bold leading-snug text-[#704c24]`}
              >
                {(hud.consecutiveAutoDeaths || 0) >= 2
                  ? lang === 'ko'
                    ? `${hud.consecutiveAutoDeaths}회 연속 사망 — 엘윈 마을로 이동해 장비 최적화 & 성진의 제단 강화를 진행합니다!`
                    : `${hud.consecutiveAutoDeaths} consecutive deaths — Returning to Elwin Village to optimize gear & upgrade Star Altar!`
                  : lang === 'ko'
                    ? '자동모드 부활 대기 중… (2회 연속 사망 시 엘윈 마을 이동 · 장비 최적화 + 제단 강화 진행)'
                    : 'AUTO Mode reviving… (2 consecutive deaths moves to Elwin Village for gear & Star Altar upgrade)'}
              </div>
            )}
            {(hud.raidAutoRespawnMs ?? 0) > 0 && (
              <div
                data-testid="quest-raid-respawn-notice"
                className="mt-2.5 border border-[#d7a9a6] bg-[#f8ebe7] px-3 py-2 text-xs font-bold text-[#852229]"
              >
                {strings.worldRaidRespawnSoon.replace(
                  '{s}',
                  ((hud.raidAutoRespawnMs ?? 0) / 1000).toFixed(1),
                )}
              </div>
            )}
            <div className="mt-4 flex flex-col gap-2">
              {(hud.raidAutoRespawnMs ?? 0) > 0 ? (
                <button
                  type="button"
                  data-testid="quest-raid-respawn-now-btn"
                  onClick={() => engineRef.current?.respawnPlayerInRaid()}
                  className={`${overlayPrimary} flex min-h-[48px] w-full items-center justify-center text-sm uppercase`}
                >
                  {lang === 'ko' ? '레이드 전장 즉시 부활' : 'Instant Raid Respawn'}
                </button>
              ) : (
                <>
                  {!isCrazyGames && (
                    <button
                      type="button"
                      data-testid="quest-death-ad-revive-btn"
                      disabled={reviveAdStatus === 'playing'}
                      onClick={handleTriggerReviveAd}
                      className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-sm border border-[#365f4d] bg-[#365f4d] px-3 text-xs font-black text-[#faf7f0] transition-colors hover:bg-[#284b3c] disabled:opacity-65"
                    >
                      <Sparkles className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                      {reviveAdStatus === 'playing' ? (
                        <span>
                          {lang === 'ko' ? '광고 재생 중… 종료 후 자동 부활' : 'Ad Playing… Auto-Revive after completion'}
                        </span>
                      ) : isHsGameAdRemoved() ? (
                        <span>
                          {lang === 'ko' ? '광고 제거 특전 · 즉시 제자리 부활' : 'Ad-Free Perk · Instant Revive Here'}
                        </span>
                      ) : (
                        <span>
                          {lang === 'ko' ? '보상형 광고 시청 & 제자리 즉시 부활' : 'Watch Rewarded Ad & Revive Here'}
                        </span>
                      )}
                    </button>
                  )}
                  {(reviveAdStatus === 'unavailable' || reviveAdStatus === 'dismissed') && (
                    <div
                      data-testid="quest-death-ad-fallback-msg"
                      className="border border-[#c5a882] bg-[#f7efe0] px-2.5 py-1.5 text-[11px] font-bold text-[#704c24]"
                    >
                      {reviveAdStatus === 'dismissed'
                        ? lang === 'ko'
                          ? '광고를 끝까지 시청하지 않아 부활이 취소되었습니다. 다시 시도하거나 일반 부활을 이용하세요.'
                          : 'Ad was closed early. Retry the ad or use normal respawn below.'
                        : lang === 'ko'
                          ? '현재 보상형 광고를 불러올 수 없습니다. 아래 버튼으로 즉시 부활할 수 있습니다.'
                          : 'Rewarded Ad unavailable right now. Use normal respawn below.'}
                    </div>
                  )}
                  {hud.elwinHubUnlocked && (
                    <button
                      type="button"
                      data-testid="quest-death-hub-btn"
                      onClick={() => engineRef.current?.respawnAndUpgradeInHub(false)}
                      className={`${overlaySecondary} flex min-h-[48px] w-full items-center justify-center`}
                    >
                      {lang === 'ko'
                        ? '엘윈 마을 이동 · 최신 장비/제단 자동 강화'
                        : 'Elwin Village · Auto-Upgrade Gear'}
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="quest-respawn-btn"
                    onClick={() => engineRef.current?.respawnAndUpgradeInHub(true)}
                    className={`${overlayPrimary} flex min-h-[48px] w-full items-center justify-center text-sm uppercase`}
                  >
                    {strings.respawn}
                  </button>
                </>
              )}
            </div>
          </QuestOverlayPanel>
        </div>
      )}

      {/* EP 40 Finale Ending Credits + Reincarnation Modal OR Standard Stage Clear Modal */}
      {hud && hud.stageClearBanner && hud.stageClearBanner.isFinaleEnding ? (
        <QuestEndingCreditsOverlay
          lang={lang}
          banner={hud.stageClearBanner}
          level={hud.level}
          playerName={hud.playerName}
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
            playerName={hud.activeHeroName || hud.playerName || heroName}
            reincarnation={hud.reincarnation}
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
          onEnterSiegeCastle={() => {
            pendingNextStageAfterCampaignRef.current = null;
            engineRef.current?.jumpToSiegeCastle();
            setActiveArenaReq({
              mode: 'siege',
              episode: hud?.currentStage || 1,
            });
          }}
          onEnterBaseVillage={() => {
            pendingNextStageAfterCampaignRef.current = null;
            engineRef.current?.enterElwinHub();
          }}
          onSpendGold={(amt) => engineRef.current?.spendGold(amt) ?? false}
          onGrantGold={(amt) => engineRef.current?.grantGold(amt)}
          onGrantItems={(items) => engineRef.current?.grantSupplyChestItems(items)}
          onNotify={(msg) => engineRef.current?.showToast(msg, 3200)}
          onTownStateChange={(next) => setTownReadyCount(getReadyDistrictCount(next))}
          onClose={handleCloseCampaignModal}
        />
      )}

      {hud && activeModal === 'online' && (
        <OnlinePlayersModal
          lang={lang}
          coopCount={hud.coopCount}
          peers={hud.onlinePeers}
          heroName={hud.activeHeroName || hud.playerName || heroName}
          currentStage={hud.currentStage}
          onMoveToPeer={handleMoveToPeer}
          onChallengePeer={handleChallengePeer}
          onClose={() => setActiveModal(null)}
        />
      )}

      {hud && hud.incomingPkChallenge && (
        <PkChallengeModal
          lang={lang}
          challenge={hud.incomingPkChallenge}
          onAccept={() => {
            // If player was inside Tower/Arena mode, cleanly exit back to field before starting manual PvP!
            if (whirlwindReq || activeArenaReq) {
              setWhirlwindReq(null);
              setActiveArenaReq(null);
              engineRef.current?.setArenaSuspended(false);
            }
            autoPlayRef.current = false;
            setAutoPlay(false);
            engineRef.current?.acceptPkChallenge();
          }}
          onDecline={() => engineRef.current?.declinePkChallenge('manual')}
        />
      )}

      {activeModal === 'license' && (
        <LicenseModal strings={strings} onClose={() => setActiveModal(null)} />
      )}

      {hud && activeModal === 'settings' && (
        <QuestSettingsModal
          lang={lang}
          strings={strings}
          playerName={hud.playerName}
          sfxMuted={sfxMuted}
          bgmMuted={bgmMuted}
          onToggleSfx={handleToggleSfx}
          onToggleBgm={handleToggleBgm}
          onSelectLang={(nextLang) => setLang(nextLang)}
          onSaveNickname={handleSaveNickname}
          onResetSave={handleResetSave}
          isPwaInstalled={pwa.isInstalled}
          pushPermission={pushPermission}
          onInstallPwa={handleOpenPushSetup}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'ost' && (
        <OstAlbumModal
          lang={lang}
          onPreviewActiveChange={(active) => setOstPreviewing(active)}
          onClose={() => {
            setOstPreviewing(false);
            setActiveModal(null);
          }}
        />
      )}

      {hud && activeModal === 'inventory' && (
        <InventoryModal
          lang={lang}
          hud={hud}
          onClose={() => setActiveModal(null)}
          onEquipItem={(uid) => engineRef.current?.equipInventoryItem(uid)}
          onUnequipSlot={(slot) => engineRef.current?.unequipSlot(slot)}
          onEnhanceItem={(uid) => engineRef.current?.enhanceInventoryItem(uid)}
          onSocketRune={(uid, rId) => engineRef.current?.socketRuneIntoItem(uid, rId)}
          onSortInventory={(mode) => engineRef.current?.sortInventory(mode)}
          onAutoOptimize={() =>
            engineRef.current?.autoOptimizeInventoryEquipment() || {
              equippedUpgrades: 0,
              runesSocketed: 0,
            }
          }
          onBulkDismantle={(maxRarity) =>
            engineRef.current?.bulkDismantle(maxRarity) || {
              dismantledCount: 0,
              goldGained: 0,
              dustGained: 0,
            }
          }
        />
      )}

      {hud &&
        hud.pendingFacilityModal &&
        hud.pendingFacilityModal !== 'tavern' &&
        hud.pendingFacilityModal !== 'arcade' &&
        hud.pendingFacilityModal !== 'mailbox' &&
        hud.pendingFacilityModal !== 'library' &&
        hud.pendingFacilityModal !== 'cinema' &&
        hud.pendingFacilityModal !== 'concert_hall' &&
        hud.pendingFacilityModal !== 'supply_shop' &&
        hud.pendingFacilityModal !== 'colosseum' &&
        hud.pendingFacilityModal !== 'class_sanctuary' &&
        hud.pendingFacilityModal !== 'farm_altar' && (
          <ElwinFacilityModal
            facility={hud.pendingFacilityModal}
            lang={lang}
            hud={hud}
            onClose={() => engineRef.current?.clearPendingFacilityModal()}
            onDepositGold={(amt) => engineRef.current?.depositBankGold(amt)}
            onWithdrawGold={(amt) => engineRef.current?.withdrawBankGold(amt)}
            onSelectHero={(hId) => engineRef.current?.setSelectedHero(hId)}
            onUpgradeTrait={(tId) => engineRef.current?.upgradeHeroTrait(tId)}
            onUpgradeAltar={(aId) => engineRef.current?.upgradeAltar(aId)}
            onBuyShopItem={(item, price) => engineRef.current?.buyShopItem(item, price)}
            onBuyPotion={(kind, qty) => engineRef.current?.buyPotion(kind, qty)}
            onSellItem={(uid) => engineRef.current?.sellInventoryItem(uid)}
            onLaunchInfiniteTower={(floor) => engineRef.current?.launchInfiniteTower(floor)}
          />
        )}

      {/* 앵벌 제단 (Farm Altar) Repeat Episode Farming Modal */}
      {(farmAltarManualOpen || hud?.pendingFacilityModal === 'farm_altar') &&
        !activeArenaReq &&
        !activeModal &&
        (!hud?.pendingFacilityModal || hud.pendingFacilityModal === 'farm_altar') && (
        <Suspense fallback={null}>
          <FarmAltarModal
            lang={lang}
            highestUnlockedStage={hud?.highestUnlockedStage || 1}
            activeRepeatEpisode={farmRepeatEpisode}
            repeatCount={farmRepeatCount}
            onStartRepeatFarm={(ep: number) => {
              const safeEp = Math.max(1, Math.min(40, Math.round(ep)));
              farmRepeatRef.current = safeEp;
              setFarmRepeatEpisode(safeEp);
              setFarmRepeatCount(0);
              setFarmAltarManualOpen(false);
              setActiveModal(null);
              setWhirlwindReq(null);
              engineRef.current?.clearPendingFacilityModal();
              engineRef.current?.setArenaSuspended(true);
              setActiveArenaReq({ mode: 'episode', episode: safeEp });
            }}
            onStopRepeatFarm={() => {
              farmRepeatRef.current = null;
              setFarmRepeatEpisode(null);
            }}
            onClose={() => {
              setFarmAltarManualOpen(false);
              if (hud?.pendingFacilityModal === 'farm_altar') {
                engineRef.current?.clearPendingFacilityModal();
              }
            }}
          />
        </Suspense>
      )}

      {/* Endless Colosseum Arena launches immediately from facility interaction (no choice dialog) */}

      {/* 10-Episode Act Summary Webtoon & Floral Act Title Transition */}
      {pendingActSummary && (
        <ActSummaryWebtoonModal
          completedAct={pendingActSummary.completedAct}
          nextAct={pendingActSummary.nextAct}
          lang={lang}
          autoPlay={autoPlay}
          onProceed={handleCompleteActSummary}
        />
      )}
      {isActFloralBannerVisible && actFloralBanner && (
        <ActFloralTitleBanner
          actNumber={actFloralBanner}
          lang={lang}
          autoPlay={autoPlay}
          onComplete={() => setActFloralBanner(null)}
        />
      )}

      {/* Elwin Concert Hall NPC Song Picker Popup */}
      {hud && hud.pendingFacilityModal === 'concert_hall' && (
        <div
          data-testid="quest-concert-picker-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/55 p-3 font-mono sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) engineRef.current?.clearPendingFacilityModal();
          }}
        >
          <QuestOverlayPanel
            labelledBy="quest-concert-picker-heading"
            onDismiss={() => engineRef.current?.clearPendingFacilityModal()}
            className="flex max-h-[86dvh] max-w-xl flex-col"
          >
            <QuestOverlayClose
              testId="concert-picker-close"
              onClick={() => engineRef.current?.clearPendingFacilityModal()}
              label={strings.close}
            />
            <div className="flex shrink-0 items-center justify-between border-b border-[#ded3c7] px-4 py-3 pr-14 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Disc3 className="h-5 w-5 shrink-0 text-[#704c24]" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 id="quest-concert-picker-heading" className="text-sm font-extrabold leading-snug text-[#241c17] sm:text-base">
                    {lang === 'ko' ? '엘윈 음악연주장' : 'Elwin Concert Hall'}
                  </h2>
                  <p className="text-[11px] text-[#574b42]">
                    {lang === 'ko'
                      ? '음유시인 릭 · 카단 OST를 골라 3D 음악연주장에서 감상하세요'
                      : 'Bard Rick · Select a Kadan OST track for the 3D Concert Hall'}
                  </p>
                </div>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-1 gap-2 overflow-y-auto overscroll-contain p-4 sm:grid-cols-2 sm:p-5">
              {QUEST_OST_TRACKS.map((tr, idx) => (
                <button
                  key={tr.id}
                  type="button"
                  data-testid={`concert-pick-track-${idx}`}
                  onClick={() => {
                    engineRef.current?.clearPendingFacilityModal();
                    openStandaloneContent('cinema', { mode: 'concert', track: tr.id });
                  }}
                  className={`${overlaySection} flex min-h-[58px] cursor-pointer flex-col justify-between rounded-sm p-2.5 text-left transition-colors hover:bg-[#efe5d8]`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0 flex-1 text-xs font-bold leading-snug break-words text-[#241c17]">
                      {String(idx + 1).padStart(2, '0')}. {lang === 'ko' ? tr.titleKo : tr.titleEn}
                    </span>
                    <span className="shrink-0 text-[10px] font-bold text-[#704c24] tabular-nums">
                      {`${Math.floor(tr.durationSec / 60)}:${String(tr.durationSec % 60).padStart(2, '0')}`}
                    </span>
                  </div>
                  <div className="mt-1 line-clamp-2 text-[10px] leading-snug text-[#574b42]">
                    {lang === 'ko' ? tr.cueKo : tr.cueEn}
                  </div>
                </button>
              ))}
            </div>
          </QuestOverlayPanel>
        </div>
      )}

      {/* Elwin Library Librarian Episode Picker Popup */}
      {libraryNpcModal && (
        <div
          data-testid="library-episode-picker-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/55 p-3 font-mono sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLibraryNpcModal(null);
          }}
        >
          <QuestOverlayPanel
            labelledBy="library-picker-heading"
            onDismiss={() => setLibraryNpcModal(null)}
            className="flex max-h-[86dvh] max-w-2xl flex-col"
          >
            <QuestOverlayClose
              testId="library-picker-close"
              onClick={() => setLibraryNpcModal(null)}
              label={strings.close}
            />
            <div className="flex shrink-0 items-center justify-between border-b border-[#ded3c7] px-4 py-3 pr-14 sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <img
                  src={libraryNpcModal.portraitUrl}
                  alt={lang === 'ko' ? libraryNpcModal.nameKo : libraryNpcModal.nameEn}
                  className="h-12 w-12 shrink-0 rounded-sm border border-[#95877a] object-cover object-top"
                />
                <div className="min-w-0">
                  <h2 id="library-picker-heading" className="text-sm font-extrabold leading-snug break-words text-[#241c17] sm:text-base">
                    {lang === 'ko'
                      ? `${libraryNpcModal.nameKo} · ${libraryNpcModal.roleKo}`
                      : `${libraryNpcModal.nameEn} · ${libraryNpcModal.roleEn}`}
                  </h2>
                  <p className="text-[11px] text-[#574b42]">
                    {lang === 'ko'
                      ? '읽을 회차를 터치하면 3D 하드커버 도서관으로 바로 펼쳐집니다'
                      : 'Tap any episode to open it in the 3D Hardcover Library'}
                  </p>
                </div>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-2 gap-1.5 overflow-y-auto overscroll-contain p-4 sm:grid-cols-4 sm:p-5">
              {STORY_STAGES.map((st) => (
                <button
                  key={st.episode}
                  type="button"
                  data-testid={`library-pick-ep-${st.episode}`}
                  onClick={() => {
                    const shelf = libraryNpcModal.shelf;
                    setLibraryNpcModal(null);
                    openStandaloneContent('library', { shelf, ep: String(st.episode) });
                  }}
                  className={`${overlaySection} flex min-h-[54px] cursor-pointer flex-col justify-between rounded-sm p-2 text-left transition-colors hover:bg-[#efe5d8]`}
                >
                  <span className="text-[10px] font-bold text-[#704c24]">EP {st.episode}</span>
                  <span className="line-clamp-2 text-[10px] font-bold leading-tight text-[#241c17]">
                    {getStageTitle(st.episode, lang === 'ko')}
                  </span>
                </button>
              ))}
            </div>
          </QuestOverlayPanel>
        </div>
      )}

      {/* Elwin Arcade Launcher */}
      {hud && hud.pendingFacilityModal === 'arcade' && (
        <div
          data-testid="elwin-arcade-launcher"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/55 p-3 font-mono sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) engineRef.current?.clearPendingFacilityModal();
          }}
        >
          <QuestOverlayPanel
            labelledBy="elwin-arcade-launcher-heading"
            onDismiss={() => engineRef.current?.clearPendingFacilityModal()}
            className="flex max-h-[88dvh] max-w-lg flex-col"
          >
            <QuestOverlayClose
              testId="arcade-launcher-close"
              onClick={() => engineRef.current?.clearPendingFacilityModal()}
              label={strings.close}
            />
            <div className="flex shrink-0 items-center justify-between border-b border-[#ded3c7] px-4 py-3 pr-14 sm:px-5">
              <div className="flex min-w-0 items-center gap-2">
                <Gamepad2 className="h-5 w-5 shrink-0 text-[#704c24]" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 id="elwin-arcade-launcher-heading" className="text-sm font-extrabold leading-snug break-words text-[#241c17] sm:text-base">
                    {lang === 'ko' ? '엘윈 오락실 · 아케이드 4종' : 'Elwin Arcade · 4 Mini-Games'}
                  </h2>
                  <p className="text-[11px] text-[#574b42]">
                    {lang === 'ko'
                      ? '캐릭터 AI 오델로 및 3종 아케이드 — 골드 실시간 연동'
                      : 'Character AI Othello & 3 Arcade Games — Gold synced live'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto overscroll-contain p-4 sm:p-5">
              {/* NEW: Character AI Othello */}
              <button
                type="button"
                data-testid="arcade-launch-othello"
                onClick={() => {
                  engineRef.current?.clearPendingFacilityModal();
                  setOthelloOpen(true);
                }}
                className="flex min-h-[76px] cursor-pointer items-center gap-3 rounded-sm border border-[#a12f35] bg-[#f8ebe7] p-2.5 text-left transition-colors hover:bg-[#efe5d8]"
              >
                <img
                  src="/quest-assets/minigames/slot/sym_kadan.webp"
                  alt="Character Othello"
                  className="h-14 w-14 shrink-0 rounded-full border border-[#95877a] bg-[#faf7f0] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#241c17]">
                    <span>{lang === 'ko' ? '캐릭터 AI 오델로 (Othello)' : 'Character AI Othello'}</span>
                    <span className="rounded-sm bg-[#a12f35] px-1.5 py-0.5 text-[9px] font-bold text-[#faf7f0]">NEW</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#574b42]">
                    {lang === 'ko'
                      ? '카단·실리아·이그니스·그림리 캐릭터 돌로 AI 루시안과 8×8 전략 대전!'
                      : 'Battle AI Lucian on an 8×8 board using Kadan, Celia, Ignis & Grimli discs!'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="arcade-launch-slot"
                onClick={() => {
                  engineRef.current?.clearPendingFacilityModal();
                  openStandaloneContent('slot');
                }}
                className={`${overlaySection} flex min-h-[76px] cursor-pointer items-center gap-3 rounded-sm p-2.5 text-left transition-colors hover:bg-[#efe5d8]`}
              >
                <img
                  src="/quest-assets/minigames/slot/sym_wild.webp"
                  alt="Royal Slots"
                  className="h-14 w-14 shrink-0 rounded-sm border border-[#95877a] bg-[#faf7f0] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-[#241c17]">
                    {lang === 'ko' ? '로열 5릴 슬롯머신' : 'Royal 5-Reel Slots'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#574b42]">
                    {lang === 'ko'
                      ? '물리 릴 드럼 · 9 페이라인 · 티징 슬로우다운 · 피버 잭팟'
                      : 'Physics Reel Drums · 9 Paylines · Tease Tension · Fever Jackpot'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="arcade-launch-lastwar"
                onClick={() => {
                  engineRef.current?.clearPendingFacilityModal();
                  openStandaloneContent('lastwar');
                }}
                className={`${overlaySection} flex min-h-[76px] cursor-pointer items-center gap-3 rounded-sm p-2.5 text-left transition-colors hover:bg-[#efe5d8]`}
              >
                <img
                  src="/quest-assets/minigames/lastwar/lw_soldier_blue.webp"
                  alt="Last War"
                  className="h-14 w-14 shrink-0 rounded-sm border border-[#95877a] bg-[#faf7f0] object-contain p-1"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-[#241c17]">
                    {lang === 'ko' ? '라스트 워: 서바이벌' : 'Last War: Survival'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#574b42]">
                    {lang === 'ko'
                      ? '2.5D 원근 도로 · 분대 증식 게이트 · 무기 진화 · 5단계 타이탄 보스전'
                      : '2.5D Highway · Math Gates · Weapon Evolution · 5-Stage Titan Boss'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="arcade-launch-slime"
                onClick={() => {
                  engineRef.current?.clearPendingFacilityModal();
                  openStandaloneContent('slime-race');
                }}
                className={`${overlaySection} flex min-h-[76px] cursor-pointer items-center gap-3 rounded-sm p-2.5 text-left transition-colors hover:bg-[#efe5d8]`}
              >
                <img
                  src="/quest-assets/minigames/slime/slime_gale.webp"
                  alt="Slime Race"
                  className="h-14 w-14 shrink-0 rounded-sm border border-[#95877a] bg-[#faf7f0] object-contain p-1"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-[#241c17]">
                    {lang === 'ko' ? '슬라임 그랑프리' : 'Slime Grand Prix'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#574b42]">
                    {lang === 'ko'
                      ? '3대 서킷 · 부스트/장애물 기믹 · 추적 카메라 · 포토피니시 역전극'
                      : '3 Circuits · Boost/Hazard Gimmicks · Tracking Cam · Photo Finish'}
                  </div>
                </div>
              </button>
            </div>
          </QuestOverlayPanel>
        </div>
      )}

      {/* Character AI Othello Modal */}
      {othelloOpen && (
        <CharacterOthelloModal
          lang={lang}
          onRewardGold={(amt, msg) => engineRef.current?.adjustGold(amt, msg)}
          onClose={() => setOthelloOpen(false)}
        />
      )}

      {/* Old QuestSiegeOverlay removed: all siege triggers now launch the full-screen Tower-style Siege Arena */}

      {hud && hud.pendingFacilityModal === 'mailbox' && (
        <ElwinMailboxModal
          lang={lang}
          hud={hud}
          onClose={() => engineRef.current?.clearPendingFacilityModal()}
          onClaimRewards={(g, hpPots, mpPots, msg) => {
            if (g > 0) engineRef.current?.adjustGold(g, msg);
            if (hpPots > 0 || mpPots > 0) engineRef.current?.addPotions(hpPots, mpPots);
          }}
        />
      )}

      {/* Tavern Christmas (Home) NPC Interaction Modal */}
      {tavernNpcConfirm && (
        <div
          data-testid={`tavern-npc-modal-${tavernNpcConfirm.action}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/55 p-3 font-mono sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTavernNpcConfirm(null);
          }}
        >
          <QuestOverlayPanel
            labelledBy="tavern-npc-modal-heading"
            onDismiss={() => setTavernNpcConfirm(null)}
            className="max-w-sm p-5"
          >
            <QuestOverlayClose
              testId="tavern-npc-close"
              onClick={() => setTavernNpcConfirm(null)}
              label={strings.close}
            />
            <div className="flex items-center gap-3 pr-12">
              <img
                src={tavernNpcConfirm.portraitUrl}
                alt={lang === 'ko' ? tavernNpcConfirm.nameKo : tavernNpcConfirm.nameEn}
                className="h-14 w-14 shrink-0 rounded-sm border border-[#95877a] object-cover object-top"
              />
              <div className="min-w-0">
                <h2 id="tavern-npc-modal-heading" className="truncate text-base font-extrabold text-[#241c17]">
                  {lang === 'ko' ? tavernNpcConfirm.nameKo : tavernNpcConfirm.nameEn}
                </h2>
                <div className="text-xs font-bold text-[#365f4d]">
                  {lang === 'ko' ? tavernNpcConfirm.roleKo : tavernNpcConfirm.roleEn}
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#574b42]">
              {lang === 'ko' ? tavernNpcConfirm.descKo : tavernNpcConfirm.descEn}
            </p>
            <div className="mt-4 flex gap-2">
              {tavernNpcConfirm.action === 'heal' && (
                <button
                  type="button"
                  data-testid="tavern-npc-heal-btn"
                  onClick={() => {
                    engineRef.current?.restAtTavernHearth?.();
                    setTavernNpcConfirm(null);
                  }}
                  className={`${overlayPrimary} flex-1`}
                >
                  {lang === 'ko' ? '만찬 휴식 (생명·마나 100% 회복)' : 'Holiday Feast (Full HP/MP)'}
                </button>
              )}
              {tavernNpcConfirm.action === 'concert' && (
                <button
                  type="button"
                  data-testid="tavern-npc-concert-btn"
                  onClick={() => {
                    setTavernNpcConfirm(null);
                    setActiveModal('concert_hall');
                  }}
                  className={`${overlayPrimary} flex-1`}
                >
                  {lang === 'ko' ? '음악연주장 (OST 전체 듣기)' : 'Open Concert Hall (OST)'}
                </button>
              )}
              {tavernNpcConfirm.action !== 'heal' && tavernNpcConfirm.action !== 'concert' && (
                <button
                  type="button"
                  data-testid="tavern-npc-cancel-btn"
                  onClick={() => setTavernNpcConfirm(null)}
                  className={`${overlayPrimary} flex-1`}
                >
                  {strings.close}
                </button>
              )}
            </div>
          </QuestOverlayPanel>
        </div>
      )}

      {/* Final Fantasy Style Whirlwind Transition */}
      {whirlwindReq && (
        <WhirlwindTransitionOverlay
          lang={lang}
          title={
            whirlwindReq.mode === 'whimsydale'
              ? lang === 'ko'
                ? getWhimsydaleArenaConfig(hud?.level || 1, hud?.reincarnation || 0).titleKo
                : getWhimsydaleArenaConfig(hud?.level || 1, hud?.reincarnation || 0).titleEn
              : whirlwindReq.mode === 'infinite_tower'
              ? lang === 'ko'
                ? getInfiniteTowerConfig(whirlwindReq.towerFloor || 1, hud?.reincarnation || 0).titleKo
                : getInfiniteTowerConfig(whirlwindReq.towerFloor || 1, hud?.reincarnation || 0).titleEn
              : whirlwindReq.mode === 'field_skirmish'
                ? lang === 'ko'
                  ? getFieldSkirmishArenaConfig({
                      episode: whirlwindReq.episode,
                      regionId: whirlwindReq.regionId,
                      mobId: whirlwindReq.mobId,
                      mobKind: whirlwindReq.mobKind,
                      mobNameKo: whirlwindReq.mobNameKo,
                      mobNameEn: whirlwindReq.mobNameEn,
                      isElite: whirlwindReq.isElite,
                      reincarnation: hud?.reincarnation || 0,
                    }).titleKo
                  : getFieldSkirmishArenaConfig({
                      episode: whirlwindReq.episode,
                      regionId: whirlwindReq.regionId,
                      mobId: whirlwindReq.mobId,
                      mobKind: whirlwindReq.mobKind,
                      mobNameKo: whirlwindReq.mobNameKo,
                      mobNameEn: whirlwindReq.mobNameEn,
                      isElite: whirlwindReq.isElite,
                      reincarnation: hud?.reincarnation || 0,
                    }).titleEn
                : lang === 'ko'
                  ? getArenaConfigForEpisode(whirlwindReq.episode, hud?.reincarnation || 0).titleKo
                  : getArenaConfigForEpisode(whirlwindReq.episode, hud?.reincarnation || 0).titleEn
          }
          onComplete={() => {
            const req = whirlwindReq;
            setWhirlwindReq(null);
            setActiveArenaReq(req);
          }}
        />
      )}

      {/* SNSHero 40-Episode & Infinite Tower Arena Overlay */}
      {activeArenaReq && arenaInitialSave && assetsRef.current && audioRef.current && (
        <QuestArenaOverlay
          key={`${activeArenaReq.mode}-${activeArenaReq.episode}-${activeArenaReq.towerFloor ?? 0}-${farmRepeatCount}`}
          request={activeArenaReq}
          assets={assetsRef.current}
          audio={audioRef.current}
          save={arenaInitialSave}
          lang={lang}
          autoPlay={autoPlay}
          autoLocked={isEpisode0AutoForced}
          activeCompanionIds={hud?.activeCompanions}
          onlinePeers={hud?.onlinePeers}
          inventoryOpen={activeModal === 'inventory'}
          farmRepeatEpisode={farmRepeatEpisode}
          farmRepeatCount={farmRepeatCount}
          onStopFarmRepeat={() => {
            farmRepeatRef.current = null;
            setFarmRepeatEpisode(null);
          }}
          onOpenInventory={handleOpenInventoryFromHud}
          onToggleAutoPlay={toggleAutoPlay}
          onEnableAutoPlay={() => {
            autoPlayRef.current = true;
            setAutoPlay(true);
            engineRef.current?.setAutoPlay(true);
          }}
          onVictory={(payload: ArenaResultPayload) => {
            const repeatEp = farmRepeatRef.current;
            if (repeatEp !== null && payload.mode === 'episode') {
              engineRef.current?.completeArenaBattle({ ...payload, isFarmRepeat: true });
              setFarmRepeatCount((c) => c + 1);
              setActiveArenaReq(null);
              window.setTimeout(() => {
                if (farmRepeatRef.current === repeatEp) {
                  engineRef.current?.setArenaSuspended(true);
                  setActiveArenaReq({ mode: 'episode', episode: repeatEp });
                }
              }, 260);
              return;
            }
            setActiveArenaReq(null);
            if (payload.mode === 'siege') {
              engineRef.current?.completeSiegeVictory(payload.itemsEarned, payload.goldEarned);
            } else {
              engineRef.current?.completeArenaBattle(payload);
            }
          }}
          onBossActiveChange={setArenaBossActive}
          onDefeat={(hpLost: number, progress) => {
            farmRepeatRef.current = null;
            setFarmRepeatEpisode(null);
            const failedMode = activeArenaReq?.mode;
            setActiveArenaReq(null);
            if (failedMode === 'siege') {
              engineRef.current?.recordSiegeDefeat();
            }
            engineRef.current?.failArenaBattle(hpLost, progress);
          }}
          onRetreat={(progress) => {
            farmRepeatRef.current = null;
            setFarmRepeatEpisode(null);
            setWhirlwindReq(null);
            setActiveArenaReq(null);
            autoPlayRef.current = false;
            engineRef.current?.setAutoPlay(false);
            setAutoPlay(false);
            engineRef.current?.retreatFromArena(progress);
          }}
        />
      )}
      {/* Supply Shop Modal (from Hamburger Menu, Ad-Removal Shortcut, or Base Village Building) */}
      {(activeModal === 'supply' || hud?.pendingFacilityModal === 'supply_shop') && (
        <QuestSupplyShopModal
          key={supplyOpenTarget}
          lang={lang}
          heroLevel={hud?.level || 1}
          initialStep={supplyOpenTarget === 'ad_removal' ? 'BUY_CATALOG' : 'HOME'}
          initialCatalogTab={supplyOpenTarget === 'ad_removal' ? 'SKINS' : 'CHESTS'}
          onClose={() => {
            if (activeModal === 'supply') setActiveModal(null);
            setSupplyOpenTarget('default');
            if (hud?.pendingFacilityModal === 'supply_shop') {
              engineRef.current?.clearPendingFacilityModal();
            }
          }}
          onSkinOrPurchaseChanged={() => {
            engineRef.current?.refreshKadanSkin();
          }}
          onGrantChestItems={(items) => {
            engineRef.current?.grantSupplyChestItems(items);
          }}
          getAudioManager={() => audioRef.current}
          onRewardGold={(amt, msg) => {
            engineRef.current?.adjustGold(amt, msg);
          }}
        />
      )}
      </Suspense>

      {/* Starter Scarecrow Spotlight Coachmark Tutorial (Field / Village) — must NOT wait on hud.bossCutin or circular deadlock freezes fresh sessions */}
      {tutorialMode &&
        !activeArenaReq &&
        !hud?.worldMapOverview &&
        !activeModal &&
        !hud?.pendingFacilityModal &&
        !showSantaEventModal &&
        !siegeOpen &&
        !fishingGameOpen &&
        !othelloOpen &&
        !ep4ModalOpen &&
        !hud?.stageClearBanner && (
        <ScarecrowTutorialOverlay
          mode={tutorialMode}
          lang={lang}
          onFocusFacility={(facId) => engineRef.current?.focusCameraOnElwinFacility(facId)}
          onGetFacilityRect={(facId) => engineRef.current?.getElwinFacilityScreenRect(facId) ?? null}
          onFinish={({ launchTower, enableAuto }) => {
            engineRef.current?.focusCameraOnElwinFacility(null);
            setTutorialMode(null);
            if (enableAuto) {
              autoPlayRef.current = true;
              setAutoPlay(true);
              engineRef.current?.setAutoPlay(true);
            }
            if (launchTower) {
              engineRef.current?.triggerArenaForCurrentStage();
            }
          }}
        />
      )}

      {/* Open-World Full-Screen Hero Ultimate Cut-In & Screen Shake */}
      <QuestUltimateFxOverlay
        event={fieldUltFx}
        lang={lang}
        onDone={() => setFieldUltFx(null)}
      />

      {showPwaGuide && (
        <PwaPushSetupModal
          lang={lang}
          playerName={hud?.activeHeroName || hud?.playerName || (lang === 'ko' ? '카단' : 'Kadan')}
          onSubscribed={({ permission, isVapid }) => {
            setPushPermission(permission);
            if (permission === 'granted') {
              engineRef.current?.showToast(
                lang === 'ko'
                  ? `푸시 알림 등록 완료 (${isVapid ? 'VAPID' : '토큰'})`
                  : `Push notifications enabled (${isVapid ? 'VAPID' : 'Token'})`,
                3200,
              );
            }
          }}
          onClose={() => {
            setPushPermission(getNotificationPermissionState());
            setShowPwaGuide(false);
          }}
        />
      )}

      {showSantaEventModal &&
        !activeArenaReq &&
        !siegeOpen &&
        !fishingGameOpen &&
        !othelloOpen &&
        !ep4ModalOpen &&
        !hud?.worldMapOverview &&
        !activeModal &&
        !hud?.pendingFacilityModal && (
        <SantaGoblinEventModal
          lang={lang}
          onClose={(dontShowAgain) => {
            if (dontShowAgain) {
              try {
                window.localStorage.setItem(SANTA_GOBLIN_EVENT_DISMISSED_KEY, '1');
              } catch {
                // ignore storage write errors
              }
            }
            setShowSantaEventModal(false);
          }}
        />
      )}
    </div>
    </QuestAdSenseShell>
  );
};
