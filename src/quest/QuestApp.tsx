import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Bot,
  Disc3,
  Film,
  Gamepad2,
  Heart,
  HelpCircle,
  Info,
  Mail,
  Menu,
  Package,
  RotateCcw,
  Settings,
  Skull,
  Sparkles,
  Store,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { type LoadedQuestAssets, loadQuestAssets } from './assets';
import { QuestAudioManager } from './audio';
import type { ArenaResultPayload } from './arenaEngine';
import { ElwinFacilityModal } from './components/ElwinFacilityModals';
import { ElwinMailboxModal } from './components/ElwinMailboxModal';
import { OstAlbumModal } from './components/OstAlbumModal';
import {
  consumeQuestReturnSnapshot,
  navigateToStandalone,
  saveQuestReturnSnapshot,
  type QuestStandaloneSlug,
} from './standaloneBridge';
import { FloatingJoystick } from './components/FloatingJoystick';
import { InventoryModal } from './components/InventoryModal';
import { LiveChatPanel } from './components/LiveChatPanel';
import { OnlinePlayersModal, PkChallengeModal } from './components/OnlinePlayersModal';
import { QuestArenaOverlay } from './components/QuestArenaOverlay';
import { QuestTopLeftHudCard } from './components/QuestTopLeftHudCard';
import { QuestBottomHud } from './components/QuestBottomHud';
import { QuestAdSenseShell } from './components/QuestAdSenseShell';
import { QuestSupplyShopModal } from './components/QuestSupplyShopModal';
import { QuestSiegeOverlay } from './components/QuestSiegeOverlay';
import { CharacterOthelloModal } from './components/CharacterOthelloModal';
import { RedModalCloseButton } from './components/RedModalCloseButton';
import {
  ScarecrowTutorialOverlay,
  isTutorialDone,
  type TutorialMode,
} from './components/ScarecrowTutorialOverlay';
import { getSnsLogoUrl } from '../hearthstone/components/SnsHeroArtKit';
import {
  checkAndProcessGamePaymentReturn,
  ensureStarterQuestChests,
  getPaymentPopupBridgeParams,
  getPendingQuestChests,
  launchPayAppCheckoutInCurrentWindow,
} from '../hearthstone/paymentGateway';
import { formatSiegeCountdown } from './worldSiege';
import { QuestEndingCreditsOverlay } from './components/QuestEndingCreditsOverlay';
import {
  QuestUltimateFxOverlay,
  mapSkillIdToUltimateKind,
  type QuestUltimateEvent,
  type QuestUltimateKind,
} from './components/QuestUltimateFxOverlay';
import {
  BossBottomDialogueBox,
  EpisodeStoryIntroCard,
  StoryNarrationBar,
} from './components/StoryCinematicOverlay';
import {
  CampaignMapModal,
  ChoicePopupModal,
  LicenseModal,
  NpcDialogueOverlay,
  QuestSettingsModal,
  RelicsModal,
  StageClearModal,
} from './components/QuestModals';
import { QuestSpriteIcon } from './components/QuestSpriteIcon';
import { WhirlwindTransitionOverlay } from './components/WhirlwindTransitionOverlay';
import type { LibraryLibrarianDef, TavernNpcDef } from './elwinHubData';
import { QUEST_OST_TRACKS } from './ostCatalog';
import { STORY_STAGES } from './storyCampaign';
import { BrowserQuestEngine } from './engine';
import { ITEM_LABELS } from './gameData';
import { detectInitialQuestLang, getQuestStrings } from './i18n';
import { getUnclaimedMailCount } from './mailboxStore';
import { getTimeOfDayLighting, getWeatherMeta } from './openWorldData';
import {
  EQUIP_BASE_TEMPLATES,
  QUEST_RUNES,
  getArenaConfigForEpisode,
  getFieldSkirmishArenaConfig,
  getInfiniteTowerConfig,
} from './rpgData';
import { clearQuestSave, loadQuestSave, loadQuestSettings, writeQuestSettings } from './storage';
import { PORTRAITS, STORY_RELICS } from './storyCampaign';
import type { ArenaLaunchRequest, ElwinFacilityId, HudSnapshot, MobKind, QuestLang, TimeOfDayPhase, VehicleKind, WeatherKind } from './types';

const QUEST_BACKDROP = "bg-[#201b2a] bg-[url('/quest-assets/webtoon/ui/title-backdrop.webp')] bg-cover bg-center bg-no-repeat";

function computeDefaultZoom(): number {
  if (typeof window === 'undefined') return 2.2;
  return window.innerWidth <= 500 ? 2.05 : 2.48;
}

export const QuestApp: React.FC = () => {
  const savedSettings = useMemo(() => loadQuestSettings(), []);
  const [lang, setLang] = useState<QuestLang>(() => detectInitialQuestLang(savedSettings.lang));
  const [sfxMuted, setSfxMuted] = useState<boolean>(() =>
    typeof savedSettings.sfxMuted === 'boolean' ? savedSettings.sfxMuted : Boolean(savedSettings.muted),
  );
  const [bgmMuted, setBgmMuted] = useState<boolean>(() =>
    typeof savedSettings.bgmMuted === 'boolean' ? savedSettings.bgmMuted : Boolean(savedSettings.muted),
  );
  const muted = sfxMuted && bgmMuted;
  // AUTO mode always resets to OFF on page refresh
  const [autoPlay, setAutoPlay] = useState<boolean>(false);
  const autoPlayRef = useRef<boolean>(autoPlay);
  autoPlayRef.current = autoPlay;
  const [loadPct, setLoadPct] = useState<number>(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [heroName, setHeroName] = useState<string>(() => (lang === 'ko' ? '카단' : 'Kadan'));
  const [activeModal, setActiveModal] = useState<
    'relics' | 'campaign' | 'license' | 'online' | 'inventory' | 'ost' | 'supply' | 'settings' | null
  >(null);
  const [tutorialMode, setTutorialMode] = useState<TutorialMode | null>(null);
  const autoTutFieldFiredRef = useRef(false);
  const autoTutVillageFiredRef = useRef(false);
  const [ostPreviewing, setOstPreviewing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [whirlwindReq, setWhirlwindReq] = useState<ArenaLaunchRequest | null>(null);
  const [activeArenaReq, setActiveArenaReq] = useState<ArenaLaunchRequest | null>(null);
  const [tavernNpcConfirm, setTavernNpcConfirm] = useState<TavernNpcDef | null>(null);
  const [libraryNpcModal, setLibraryNpcModal] = useState<LibraryLibrarianDef | null>(null);
  const [chatOpen, setChatOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true,
  );
  const [storyIntroEpisode, setStoryIntroEpisode] = useState<number | null>(null);
  const [fieldUltFx, setFieldUltFx] = useState<QuestUltimateEvent | null>(null);
  const [fieldShakeSeq, setFieldShakeSeq] = useState<number>(0);
  const [fieldShakeActive, setFieldShakeActive] = useState<boolean>(false);
  const [siegeOpen, setSiegeOpen] = useState<boolean>(false);
  const [othelloOpen, setOthelloOpen] = useState<boolean>(false);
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
      muted: sfxMuted && bgmMuted,
      sfxMuted,
      bgmMuted,
      autoPlay: false,
      zoom: engineRef.current?.getZoom() ?? savedSettings.zoom ?? computeDefaultZoom(),
    });
  }, [lang, sfxMuted, bgmMuted, savedSettings.zoom]);

  useEffect(() => {
    let cancelled = false;
    const audio = new QuestAudioManager(sfxMuted, bgmMuted);
    audioRef.current = audio;

    loadQuestAssets((pct) => {
      if (!cancelled) setLoadPct(pct);
    })
      .then((assets) => {
        if (cancelled) return;
        assetsRef.current = assets;
        const initialZoom =
          typeof savedSettings.zoom === 'number' && savedSettings.zoom >= 0.07 && savedSettings.zoom <= 4.5
            ? savedSettings.zoom
            : computeDefaultZoom();
        const engine = new BrowserQuestEngine(assets, audio, lang, initialZoom, autoPlayRef.current, (snapshot) => {
          setHud(snapshot);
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
          }
        } catch {
          // ignore
        }

        // Skip login/title screen and enter the field immediately
        if (!engine.getHudSnapshot().started) {
          engine.startGame();
        }

        const snap = engine.getHudSnapshot();
        setHeroName(snap.playerName || (lang === 'ko' ? '카단' : 'Kadan'));
        setHud(snap);

        if (canvasRef.current) {
          engine.attachCanvas(canvasRef.current);
        }

        (window as unknown as { __QUEST_DEBUG__?: unknown }).__QUEST_DEBUG__ = {
          getState: () => engine.getDebugSnapshot(),
          getHud: () => engine.getHudSnapshot(),
          setAutoPlay: (enabled: boolean) => {
            autoPlayRef.current = enabled;
            engine.setAutoPlay(enabled);
            setAutoPlay(enabled);
          },
          setZoom: (z: number) => engine.setZoom(z),
          getZoom: () => engine.getZoom(),
          getFitWorldZoom: () => engine.getFitWorldZoom(),
          enterWorldMapOverview: () => engine.enterWorldMapOverview(computeDefaultZoom()),
          exitWorldMapOverview: () => engine.exitWorldMapOverview(computeDefaultZoom()),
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
          openInventory: () => setActiveModal('inventory'),
          forceSpawnWorldRaid: (kind?: 'flame_dragon' | 'iron_golem' | 'cyclops_giant') =>
            engine.forceSpawnWorldRaid(kind),
          jumpToWorldRaid: () => engine.jumpToWorldRaid(),
          debugDamageWorldRaid: (amount: number) => engine.debugDamageWorldRaid(amount),
          debugExpireWorldRaid: () => engine.debugExpireWorldRaid(),
          debugKillPlayerInRaid: () => engine.debugKillPlayerInRaid(),
          collectAllPendingRaidDrops: () => engine.collectAllPendingRaidDrops(),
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

  // Process PayPal / PayApp return URL or Popup Checkout Bridge on mount
  useEffect(() => {
    const bridge = getPaymentPopupBridgeParams();
    if (bridge.isBridge && bridge.method !== 'paypal') {
      void launchPayAppCheckoutInCurrentWindow(bridge.pkg, bridge.method);
      return;
    }
    const ret = checkAndProcessGamePaymentReturn();
    if (ret.handled) {
      engineRef.current?.refreshKadanSkin();
    }
  }, []);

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

  useEffect(() => {
    const syncCanvasSize = () => {
      if (canvasRef.current && engineRef.current) {
        const parent = canvasRef.current.parentElement;
        const w = parent?.clientWidth || window.innerWidth;
        const h = parent?.clientHeight || window.innerHeight;
        engineRef.current.resize(w, h);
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

  // Unlock WebAudio on first user interaction since we enter the field immediately without a login click
  useEffect(() => {
    const unlockOnce = () => {
      audioRef.current?.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Dynamic 10-Track OST BGM Routing (Title -> Zone/Village -> Character Boss -> Ending)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (ostPreviewing) {
      audio.setBgmMuted(true);
      return;
    }
    audio.setBgmMuted(bgmMuted);
    if (hud?.stageClearBanner?.isFinaleEnding) {
      audio.playOstTrack('ending_theme_mr');
      return;
    }
    if (activeArenaReq) {
      if (activeArenaReq.mode === 'infinite_tower') {
        audio.playOstTrack('abyss_lucian');
      } else {
        const ep = activeArenaReq.episode || 1;
        if (ep <= 9) audio.playOstTrack('hercul');
        else if (ep <= 21) audio.playOstTrack('balian');
        else if (ep <= 34) audio.playOstTrack('leonar');
        else audio.playOstTrack('abyss_lucian');
      }
      return;
    }
    if (hud && !hud.started) {
      audio.playOstTrack('main_theme_mr');
      return;
    }
    audio.playCustomTrack(null);
  }, [hud?.started, hud?.stageClearBanner?.isFinaleEnding, activeArenaReq, ostPreviewing, bgmMuted]);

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

  // Redirect Cinema facility directly to its standalone full-screen URL (Library enters tile interior first!)
  useEffect(() => {
    const pending = hud?.pendingFacilityModal;
    if (pending === 'cinema') {
      engineRef.current?.clearPendingFacilityModal();
      openStandaloneContent('cinema');
    }
  }, [hud?.pendingFacilityModal, openStandaloneContent]);

  useEffect(() => {
    engineRef.current?.setAutoPlay(autoPlay);
  }, [autoPlay]);

  useEffect(() => {
    if (!hud?.started) return;
    const cur = hud.currentStage;
    const prev = prevStageRef.current;
    if (prev !== cur) {
      prevStageRef.current = cur;
      setStoryIntroEpisode(cur);
    }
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
    whirlwindReq,
    storyIntroEpisode,
    hud,
    tavernNpcConfirm,
    libraryNpcModal,
    activeModal,
    menuOpen,
  });
  spaceUiStateRef.current = {
    whirlwindReq,
    storyIntroEpisode,
    hud,
    tavernNpcConfirm,
    libraryNpcModal,
    activeModal,
    menuOpen,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeArenaReq) return;
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        return;
      }
      if (e.code === 'Escape' && engineRef.current?.isWorldMapOverview()) {
        e.preventDefault();
        engineRef.current.exitWorldMapOverview(computeDefaultZoom());
        return;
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
          setActiveModal(null);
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
          if (st.hud.stageClearBanner.nextEpisode) {
            engineRef.current?.advanceToStageSeamless(st.hud.stageClearBanner.nextEpisode);
          } else {
            engineRef.current?.dismissStageClearBanner();
          }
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
    const next = !autoPlayRef.current;
    autoPlayRef.current = next;
    engineRef.current?.setAutoPlay(next);
    setAutoPlay(next);
  }, []);

  const handleZoomChange = (nextZoom: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setZoom(nextZoom);
    writeQuestSettings({ lang, muted, sfxMuted, bgmMuted, autoPlay, zoom: engine.getZoom() });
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

  const hpPct = hud && hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 100;
  const playfieldDisabled =
    !hud?.started ||
    Boolean(hud?.isDead) ||
    Boolean(hud?.activeChoice) ||
    Boolean(hud?.stageClearBanner) ||
    Boolean(hud?.pendingFacilityModal) ||
    Boolean(whirlwindReq) ||
    Boolean(activeArenaReq) ||
    Boolean(tavernNpcConfirm) ||
    menuOpen ||
    activeModal !== null ||
    tutorialMode !== null;

  const coopBadgeLabel =
    hud?.coopTransport === 'LIVE_GLOBAL'
      ? strings.coopLiveGlobal
      : hud?.coopTransport === 'LIVE_LOCAL'
        ? strings.coopLiveLocal
        : strings.coopSolo;

  return (
    <QuestAdSenseShell
      pageKey="quest"
      lang={lang}
      onOpenSupplyShop={() => setActiveModal('supply')}
    >
    <div
      data-testid="quest-root-viewport"
      data-screen-shaking={fieldShakeActive ? 'true' : 'false'}
      className={`relative h-full w-full overflow-hidden bg-[#0c0e14] text-[#f3efe2] select-none ${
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

      {/* One-Handed Floating Joystick + Tap + Pinch Zoom */}
      {hud && hud.started && !activeArenaReq && (
        <FloatingJoystick
          disabled={playfieldDisabled}
          getZoom={() => engineRef.current?.getZoom() ?? 2.0}
          onJoystickMove={(dx, dy) => engineRef.current?.setJoystickVector(dx, dy)}
          onTap={(cx, cy) => engineRef.current?.handleCanvasTap(cx, cy)}
          onZoomChange={handleZoomChange}
        />
      )}

      {/* Loading Screen (Promotion Hero Logo & Cinematic Tavern Vault Style) */}
      {!hud && !loadError && (
        <div
          data-testid="quest-loading-screen"
          className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-[#100a06] px-4 py-6 text-center"
        >
          {/* Cinematic Radial Golden Starlight Backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 34%, rgba(217,119,6,0.34) 0%, rgba(120,53,15,0.22) 34%, rgba(16,10,6,0.96) 76%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'radial-gradient(rgba(253,224,71,0.55) 1px, transparent 1px), radial-gradient(rgba(251,146,60,0.35) 1px, transparent 1px)',
              backgroundSize: '42px 42px, 68px 68px',
              backgroundPosition: '0 0, 21px 21px',
            }}
          />

          {/* Hero Cutout Silhouettes (Desktop/Tablet) */}
          <img
            src="/hs-assets/characters/cutouts/001_Kadan.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -left-14 bottom-0 hidden h-[280px] w-auto object-contain opacity-45 drop-shadow-[0_12px_28px_rgba(0,0,0,0.95)] sm:block lg:left-2 lg:h-[380px] lg:opacity-80"
          />
          <img
            src="/hs-assets/characters/cutouts/062_Celia.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 bottom-0 hidden h-[280px] w-auto object-contain opacity-45 drop-shadow-[0_12px_28px_rgba(0,0,0,0.95)] sm:block lg:right-2 lg:h-[380px] lg:opacity-80"
          />

          <div className="relative z-10 flex w-full max-w-md flex-col items-center">
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#dfc07b]/70 bg-amber-950/85 px-3.5 py-1 text-[10px] font-black tracking-widest text-amber-200 uppercase shadow sm:text-xs">
              <Sparkles className="h-3.5 w-3.5 text-yellow-300" />
              <span>{lang === 'ko' ? '오리지널 오픈월드 액션 RPG' : 'ORIGINAL OPEN-WORLD ACTION RPG'}</span>
            </span>

            {/* Official Promotion Game Logo */}
            <img
              data-testid="quest-loading-logo"
              src={getSnsLogoUrl(lang)}
              alt={strings.gameTitle}
              className="mb-2 w-[250px] max-w-[78vw] drop-shadow-[0_16px_32px_rgba(0,0,0,0.95)] sm:w-[340px]"
            />

            <p className="mb-5 text-xs font-extrabold tracking-wide text-amber-200/90 drop-shadow sm:text-sm">
              {lang === 'ko' ? '엘윈마을과 카단의 여정 · 40화 대서사시' : "Elwin Village & Kadan's 40-Episode Journey"}
            </p>

            {/* Brass & Wood Loading Progress Card */}
            <div className="w-full rounded-2xl border-2 border-[#dfc07b]/80 bg-gradient-to-b from-[#2b1a0f]/95 via-[#1b1009]/95 to-[#120a05]/95 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.85)] sm:p-5">
              <div className="flex items-center justify-between text-xs font-black text-amber-100">
                <span className="truncate">{strings.loadingAssets}</span>
                <span data-testid="quest-loading-pct" className="tabular-nums text-yellow-300">
                  {loadPct}%
                </span>
              </div>
              <div className="mt-2.5 h-4 w-full overflow-hidden rounded-full border-2 border-[#c8a158]/80 bg-stone-950 p-0.5 shadow-inner">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-orange-400 shadow-[0_0_14px_rgba(250,204,21,0.85)] transition-all duration-150"
                  style={{ width: `${Math.max(4, loadPct)}%` }}
                />
              </div>
              <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-amber-200/80">
                <span>✦</span>
                <span>
                  {lang === 'ko'
                    ? 'TIP: 전설·신화 장비를 장착하면 불멸·50% 회피·5초 은신이 발동합니다.'
                    : 'TIP: Equip Mythic gear to unlock Immortal Aegis, 50% Evasion & 5s Stealth.'}
                </span>
              </div>
            </div>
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
          <div className="mb-3 flex flex-col items-center text-center sm:mb-4">
            <img
              src={getSnsLogoUrl(lang)}
              alt={strings.gameTitle}
              className="w-[220px] max-w-[70vw] drop-shadow-[0_12px_24px_rgba(0,0,0,0.9)] sm:w-[300px]"
            />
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
      {hud && hud.started && !activeArenaReq && (
        <>
          <header
            className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-1.5 px-2 pt-2 sm:px-4 sm:pt-3"
            data-testid="quest-hud"
          >
            <div className="flex flex-wrap items-start justify-between gap-1.5 sm:flex-nowrap">
              {/* Unified Top-Left Status Panel (Reincarnation / Episode / Level / Companions / Gold -> Click to open Inventory) */}
              <div className="order-1 flex min-w-0 flex-1 flex-col items-start gap-1">
                <QuestTopLeftHudCard
                  lang={lang}
                  reincarnation={hud.reincarnation}
                  episodeLabel={
                    lang === 'ko'
                      ? `EP ${hud.currentStage} · ${hud.currentRegionNameKo}`
                      : `EP ${hud.currentStage} · ${hud.currentRegionNameEn}`
                  }
                  level={hud.level}
                  companionNames={hud.activeCompanions.map((cid) =>
                    cid === 'celia'
                      ? strings.companionCelia
                      : cid === 'ignis'
                        ? strings.companionIgnis
                        : strings.companionGrimli,
                  )}
                  gold={hud.gold}
                  onClickInventory={() => setActiveModal('inventory')}
                />
                {hud.invincibleRemainingMs > 0 && (
                  <div className="border border-orange-400/50 bg-[#1a1009]/90 px-2 py-0.5 text-[10px] font-extrabold text-orange-300">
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

              {/* Right Carved Stone Utility Buttons: Time/Weather + AUTO + Diablo Portal + Hamburger Menu */}
              <div className="pointer-events-auto order-2 flex shrink-0 items-center justify-end gap-1.5 sm:order-3">
                <div
                  className="flex h-11 items-center gap-1 border border-stone-600/80 bg-[#1a1511]/90 px-2 text-[11px] font-black text-amber-200"
                  title={lang === 'ko' ? '시간대 · 날씨' : 'Time & Weather'}
                  data-testid="quest-time-weather-badge"
                >
                  <span>{getTimeOfDayLighting(hud.worldClockHour).icon}</span>
                  <span className="hidden sm:inline">
                    {lang === 'ko'
                      ? getTimeOfDayLighting(hud.worldClockHour).labelKo
                      : getTimeOfDayLighting(hud.worldClockHour).labelEn}
                  </span>
                  <span className="text-stone-400">·</span>
                  {hud.isIndoor ? (
                    <>
                      <span>🏛️</span>
                      <span className="hidden sm:inline">
                        {lang === 'ko' ? '실내' : 'Indoor'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>{getWeatherMeta(hud.weather).icon}</span>
                      <span className="hidden sm:inline">
                        {lang === 'ko'
                          ? getWeatherMeta(hud.weather).labelKo
                          : getWeatherMeta(hud.weather).labelEn}
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  data-testid="quest-portal-btn"
                  onClick={() => engineRef.current?.toggleTownPortal()}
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
                          ? '푸른 포털로 엘윈 기지마을 이동'
                          : 'Portal to Elwin Base Village'
                  }
                  className={`flex h-11 min-w-[44px] items-center justify-center gap-1.5 border px-2.5 text-xs font-black transition ${
                    !hud.elwinHubUnlocked
                      ? 'border-stone-600 bg-stone-800/80 text-stone-400'
                      : hud.portalActive
                        ? 'border-rose-400 bg-rose-950/90 text-rose-100 hover:bg-rose-900 shadow-[0_0_12px_rgba(244,63,94,0.45)]'
                        : 'border-sky-400 bg-sky-950/90 text-sky-100 hover:bg-sky-900 shadow-[0_0_12px_rgba(56,189,248,0.45)]'
                  }`}
                >
                  <img
                    src={
                      hud.portalActive
                        ? '/quest-assets/webtoon/vfx/d2_portal_red.webp'
                        : '/quest-assets/webtoon/vfx/d2_portal_blue.webp'
                    }
                    alt=""
                    className={`h-7 w-5 object-contain ${hud.elwinHubUnlocked ? 'animate-pulse' : 'opacity-45 grayscale'}`}
                  />
                  <span className="hidden sm:inline">
                    {hud.portalActive
                      ? strings.worldRaidReturnBtn
                      : lang === 'ko'
                        ? '기지마을'
                        : 'Elwin Hub'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="quest-hamburger-btn"
                  aria-label={lang === 'ko' ? '메뉴 열기' : 'Open Menu'}
                  onClick={() => setMenuOpen((p) => !p)}
                  className="bq-btn-stone relative flex h-11 w-11 items-center justify-center text-amber-200"
                >
                  {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                  {ownedChestCount > 0 && (
                    <span
                      data-testid="hamburger-chest-badge"
                      className="absolute -top-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-[#231e19] bg-amber-400 px-1 text-[10px] font-black text-[#231f1a] shadow"
                      title={lang === 'ko' ? `보유 상자 ${ownedChestCount}개` : `${ownedChestCount} Chests Owned`}
                    >
                      {ownedChestCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Left-Center Circular Spinning AUTO Toggle Button */}
            <button
              type="button"
              data-testid="quest-auto-toggle"
              aria-pressed={autoPlay}
              aria-label={autoPlay ? strings.autoOn : strings.autoOff}
              onClick={toggleAutoPlay}
              className={`pointer-events-auto fixed left-2.5 top-1/2 z-30 -translate-y-1/2 flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 font-mono text-[10px] font-black shadow-2xl transition sm:left-4 sm:h-16 sm:w-16 ${
                autoPlay
                  ? 'border-emerald-300 bg-[#062e23]/95 text-emerald-100 shadow-[0_0_22px_rgba(16,185,129,0.6)]'
                  : 'border-stone-500/80 bg-[#141720]/90 text-stone-300 hover:border-amber-300/70'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-1 rounded-full border-2 border-dashed ${
                  autoPlay ? 'border-emerald-400/90 animate-spin' : 'border-stone-500/35'
                }`}
                style={autoPlay ? { animationDuration: '2.4s' } : undefined}
              />
              <Bot
                className={`h-5 w-5 ${
                  autoPlay ? 'text-emerald-300 animate-spin' : 'text-stone-400'
                }`}
                style={autoPlay ? { animationDuration: '3.2s' } : undefined}
              />
              <span className="mt-0.5 leading-none tracking-wider">AUTO</span>
            </button>

            {/* Right Hamburger Drawer — Minimalist: 인벤토리 / 전체 지도 / 보급소 / 연대기 / 설정 / 튜토리얼 */}
            {menuOpen && (() => {
              const totalChronicleItems =
                EQUIP_BASE_TEMPLATES.length + QUEST_RUNES.length + STORY_RELICS.length;
              const discoveredCount = (hud.discoveredItemIds || []).length;
              const chroniclePct =
                totalChronicleItems > 0
                  ? ((Math.min(discoveredCount, totalChronicleItems) / totalChronicleItems) * 100).toFixed(1)
                  : '0.0';
              return (
              <div
                data-testid="quest-hamburger-drawer"
                className="bq-parchment-sheet pointer-events-auto ml-auto mt-1 flex w-64 max-w-[calc(100vw-24px)] flex-col gap-1.5 rounded-sm p-2 font-mono text-[#231f1a] shadow-2xl"
              >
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
                    engineRef.current?.enterWorldMapOverview(computeDefaultZoom());
                  }}
                  className="bq-row flex min-h-[44px] items-center gap-2 px-3 text-xs font-black text-[#231f1a] hover:brightness-95"
                >
                  <BookOpen className="h-4 w-4 text-[#8c6b22]" />
                  <span>{lang === 'ko' ? '전체 지도' : 'World Map'}</span>
                </button>
                <button
                  type="button"
                  data-testid="menu-supply-shop-btn"
                  onClick={() => {
                    setMenuOpen(false);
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
                    className="rounded-sm bg-[#231e19] px-1.5 py-0.5 text-[10px] font-black text-[#f5d042]"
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
                    className="bq-btn-stone flex min-h-[44px] items-center gap-2 px-3 text-xs font-black text-white"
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
                    className="bq-btn-stone flex min-h-[44px] items-center gap-2 px-3 text-xs font-black text-white"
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
                  className="bq-row flex min-h-[44px] items-center justify-center gap-2 px-3 text-xs font-black text-[#524b3e] hover:brightness-95"
                >
                  <HelpCircle className="h-4 w-4" />
                  <span>{lang === 'ko' ? '튜토리얼 다시 보기' : 'Replay Tutorial'}</span>
                </button>
              </div>
              );
            })()}

            {/* Active PK Duel Banner with Live Manual PvP Score */}
            {hud.activePkDuel && (
              <div
                data-testid="quest-pk-hud-bar"
                className="bq-stone-hud pointer-events-auto mx-auto flex w-full max-w-md items-center gap-2 border border-red-500/70 px-2.5 py-1.5"
              >
                <span className="inline-flex items-center gap-1 rounded bg-red-700 px-1.5 py-0.5 text-[9px] font-black text-white">
                  <Swords className="h-3 w-3" />
                  PK
                </span>
                <span
                  data-testid="quest-pk-score"
                  className="shrink-0 rounded bg-amber-400 px-1.5 py-0.5 text-[11px] font-black text-[#231f1a] tabular-nums"
                >
                  {hud.activePkDuel.myScore} : {hud.activePkDuel.opponentScore}
                </span>
                <span className="max-w-[92px] truncate text-[11px] font-extrabold text-rose-300">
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

            {/* World Siege Banner (Live 30-min Siege Event or Active Victory Buff) */}
            {hud.worldSiege && (hud.worldSiege.active || (hud.siegeBuffRemainingSec || 0) > 0) && (
              <div className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-2">
                {hud.worldSiege.active && (
                  <button
                    type="button"
                    data-testid="quest-siege-banner-btn"
                    onClick={() => {
                      engineRef.current?.jumpToSiegeCastle();
                      setSiegeOpen(true);
                    }}
                    className="bq-parchment-sheet flex min-h-[38px] cursor-pointer items-center gap-2 rounded-sm px-3 py-1 text-xs font-black text-[#231f1a] hover:brightness-95"
                  >
                    <span
                      className={`h-3 w-3 rounded-full ${
                        hud.worldSiege.owner === 'user' ? 'bg-blue-600' : 'bg-red-600'
                      }`}
                    />
                    <span>
                      {lang === 'ko'
                        ? `🏰 공성전 진행중! (${formatSiegeCountdown(hud.worldSiege.remainingSec)}) — 클릭 입장`
                        : `🏰 SIEGE LIVE! (${formatSiegeCountdown(hud.worldSiege.remainingSec)}) — Click to Enter`}
                    </span>
                  </button>
                )}
                {(hud.siegeBuffRemainingSec || 0) > 0 && (
                  <span
                    data-testid="quest-siege-buff-badge"
                    className="bq-row-active px-2.5 py-1 text-[11px] font-black text-blue-900"
                  >
                    {lang === 'ko'
                      ? `⚔️ 공성 승리 버프 ATK+25% (${formatSiegeCountdown(hud.siegeBuffRemainingSec || 0)})`
                      : `⚔️ Siege Buff ATK+25% (${formatSiegeCountdown(hud.siegeBuffRemainingSec || 0)})`}
                  </span>
                )}
              </div>
            )}

            {/* Active World Raid Boss Top HP Bar (when fighting near the Giant Boss) */}
            {hud.worldMode === 'field' && hud.worldRaid && hud.worldRaid.playerNearBoss && (
              <div
                data-testid="quest-world-raid-hp-bar"
                className="bq-stone-hud mx-auto flex w-full max-w-md flex-col gap-1 border border-amber-400/80 bg-[#1a0b0b]/95 px-2.5 py-1.5 shadow-xl"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-black">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="shrink-0 rounded-sm bg-rose-700 px-1.5 py-0.5 text-[9px] text-white">
                      {strings.worldRaidBadge}
                    </span>
                    <span className="truncate text-amber-200">
                      {lang === 'ko' ? hud.worldRaid.nameKo : hud.worldRaid.nameEn}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] tabular-nums">
                    <span className="text-sky-300">
                      👥 {hud.worldRaid.participantCount}
                    </span>
                    <span className="text-amber-300">
                      ⏱ {String(Math.floor(hud.worldRaid.remainingSec / 60)).padStart(2, '0')}:
                      {String(hud.worldRaid.remainingSec % 60).padStart(2, '0')}
                    </span>
                  </div>
                </div>
                <div className="relative h-3 w-full overflow-hidden border border-amber-500/40 bg-black/85">
                  <div
                    className="h-full bg-red-600 transition-all duration-150"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (hud.worldRaid.hp / Math.max(1, hud.worldRaid.maxHp)) * 100),
                      )}%`,
                    }}
                  />
                  <span className="absolute inset-0 flex items-center justify-center font-mono text-[9px] font-black text-white tabular-nums drop-shadow">
                    {hud.worldRaid.hp.toLocaleString()} / {hud.worldRaid.maxHp.toLocaleString()}
                  </span>
                </div>
                {hud.worldRaid.isAoeCharging && (
                  <div className="animate-pulse bg-rose-900/90 px-2 py-0.5 text-center font-mono text-[10px] font-black text-amber-200">
                    ⚠️ {strings.worldRaidAoeWarning}{' '}
                    {lang === 'ko' ? hud.worldRaid.aoeNameKo : hud.worldRaid.aoeNameEn}
                  </div>
                )}
              </div>
            )}

            {/* Active Boss HP Bar */}
            {hud.worldMode === 'field' && hud.activeBoss && (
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

            {/* Paraglider 10-Second Flight Gauge (HP-Bar Style so player sees exact drop moment!) */}
            {hud.worldMode === 'field' && hud.activeVehicle === 'paraglider' && (
              <div
                data-testid="quest-glider-flight-bar"
                className="bq-stone-hud mx-auto flex w-full max-w-sm items-center gap-2 border border-sky-400/70 bg-[#0c1420]/95 px-2.5 py-1.5 shadow-xl"
              >
                <span
                  className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[9px] font-black text-white ${
                    (hud.gliderRemainingMs ?? 10000) <= 3000
                      ? 'animate-pulse bg-rose-600'
                      : 'bg-sky-600'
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
                <div className="h-3 flex-1 overflow-hidden border border-white/20 bg-slate-950/90">
                  <div
                    data-testid="quest-glider-flight-fill"
                    className={`h-full transition-all duration-100 ${
                      (hud.gliderRemainingMs ?? 10000) <= 3000
                        ? 'bg-rose-500'
                        : (hud.gliderRemainingMs ?? 10000) <= 5500
                          ? 'bg-amber-400'
                          : 'bg-sky-400'
                    }`}
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, ((hud.gliderRemainingMs ?? 0) / 10000) * 100),
                      )}%`,
                    }}
                  />
                </div>
                <span className="shrink-0 font-mono text-[11px] font-black text-sky-100 tabular-nums">
                  {((hud.gliderRemainingMs ?? 0) / 1000).toFixed(1)}s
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
          {hud.worldMode === 'field' &&
            storyIntroEpisode !== null &&
            !hud.activeChoice &&
            !hud.stageClearBanner &&
            !hud.activePkDuel && (
            <EpisodeStoryIntroCard
              lang={lang}
              episode={storyIntroEpisode}
              onClose={() => setStoryIntroEpisode(null)}
            />
          )}

          {/* Boat Fishing Button — activated whenever riding a Ship on the ocean! */}
          {hud.worldMode === 'field' && hud.activeVehicle === 'ship' && !activeArenaReq && !siegeOpen && (
            <div className="pointer-events-none fixed inset-x-0 bottom-[112px] z-30 flex justify-center px-3 sm:bottom-[120px]">
              <button
                type="button"
                data-testid="quest-boat-fish-btn"
                onClick={() => engineRef.current?.castBoatFishing()}
                className="bq-parchment-sheet pointer-events-auto flex min-h-[48px] cursor-pointer items-center gap-2 rounded-sm px-5 py-2 font-mono text-sm font-black text-[#231f1a] shadow-2xl transition hover:brightness-95 active:scale-95"
              >
                <span className="text-lg">🎣</span>
                <span>{lang === 'ko' ? '낚시하기 (물고기 · 보물 인양)' : 'Go Fishing (Fish & Treasure)'}</span>
              </button>
            </div>
          )}

          {/* Subtle bottom cinema narration subtitle while no dialogue overlay is active */}
          {hud.worldMode === 'field' && !hud.activeChoice && !hud.bossCutin && !hud.stageClearBanner && (
            <StoryNarrationBar lang={lang} episode={hud.currentStage} />
          )}

          {/* Unified Bottom Boss Dialogue Box (Intro / Phase 70%·35% / Defeat) */}
          {hud.worldMode === 'field' && hud.bossCutin && !hud.activeChoice && (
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

          {/* Bottom World Raid Boss Alert Banner (10-min cycle — click to teleport straight to raid field!) */}
          {hud.worldRaid &&
            hud.worldRaid.status === 'active' &&
            !(
              hud.worldMode === 'field' &&
              (hud.worldRaid.playerNearBoss || hud.currentRegionId === hud.worldRaid.regionId)
            ) &&
            !hud.activeChoice &&
            !activeArenaReq &&
            !whirlwindReq &&
            !hud.stageClearBanner &&
            !hud.isDead && (
              <div className="pointer-events-none fixed inset-x-0 bottom-[56px] z-30 flex justify-center px-2.5 sm:bottom-[62px]">
                <button
                  type="button"
                  data-testid="quest-world-raid-banner"
                  onClick={() => engineRef.current?.jumpToWorldRaid()}
                  className="pointer-events-auto flex min-h-[48px] w-full max-w-md items-center gap-2 border border-amber-400 bg-[#1e0b0b]/95 px-2.5 py-1.5 text-left shadow-2xl transition hover:border-amber-200 hover:bg-[#2c1010]"
                >
                  <img
                    src={`/quest-assets/raid-bosses/${hud.worldRaid.bossKind}_idle.webp`}
                    alt=""
                    className="h-10 w-10 shrink-0 border border-amber-400/50 bg-black/50 object-contain p-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="shrink-0 rounded-sm bg-rose-600 px-1 py-0.5 font-mono text-[9px] font-black text-white">
                        {strings.worldRaidBadge}
                      </span>
                      <span className="truncate font-mono text-[11px] font-black text-amber-200">
                        {lang === 'ko' ? hud.worldRaid.nameKo : hud.worldRaid.nameEn}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-stone-200 tabular-nums">
                      <span className="truncate text-stone-300">
                        📍 {lang === 'ko' ? hud.worldRaid.regionNameKo : hud.worldRaid.regionNameEn}
                      </span>
                      <span className="shrink-0 font-black text-amber-300" data-testid="quest-world-raid-timer">
                        ⏱ {String(Math.floor(hud.worldRaid.remainingSec / 60)).padStart(2, '0')}:
                        {String(hud.worldRaid.remainingSec % 60).padStart(2, '0')}
                      </span>
                      <span className="shrink-0 text-sky-300">
                        👥 {hud.worldRaid.participantCount}
                      </span>
                    </div>
                  </div>
                  <span className="flex min-h-[36px] shrink-0 items-center justify-center rounded-sm border border-amber-300 bg-rose-700 px-2.5 font-mono text-[10px] font-black text-white">
                    {strings.worldRaidJoinBtn}
                  </span>
                </button>
              </div>
            )}

          {/* In-Game 100% Full World Map Overview Banner */}
          {hud.worldMapOverview && (
            <div
              data-testid="quest-world-map-overview-bar"
              className="pointer-events-none fixed inset-x-0 top-14 z-40 flex justify-center px-3 sm:top-16"
            >
              <div className="pointer-events-auto flex items-center gap-2 border-2 border-amber-400/90 bg-[#14100d]/95 px-3 py-1.5 font-mono text-xs text-amber-100 shadow-2xl">
                <span className="font-extrabold">
                  {lang === 'ko'
                    ? '🗺️ 전체 지도 — 이동할 지역을 클릭하세요'
                    : '🗺️ World Map — Tap any region to travel'}
                </span>
                <button
                  type="button"
                  data-testid="quest-world-map-close-btn"
                  onClick={() => engineRef.current?.exitWorldMapOverview(computeDefaultZoom())}
                  className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 border border-rose-400/80 bg-rose-800 px-2.5 text-xs font-black text-white hover:bg-rose-700"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>{lang === 'ko' ? '닫기' : 'Close'}</span>
                </button>
              </div>
            </div>
          )}

          {/* 4-Vehicle Quick-Mount Bar (Horse / Carriage / Ship / Paraglider) */}
          {hud.worldMode === 'field' &&
            !hud.worldMapOverview &&
            !hud.activeChoice &&
            !activeArenaReq &&
            !whirlwindReq &&
            !hud.stageClearBanner &&
            !hud.isDead && (
              <div
                data-testid="quest-vehicle-bar"
                className="pointer-events-auto fixed bottom-[84px] left-1/2 z-30 flex -translate-x-1/2 flex-row items-center gap-1 border border-amber-400/60 bg-[#14100d]/95 p-1 shadow-2xl sm:bottom-[94px] sm:gap-1.5"
              >
                {(
                  [
                    { kind: 'horse', icon: '/quest-assets/vehicles/horse.webp', label: strings.vehicleHorse },
                    { kind: 'carriage', icon: '/quest-assets/vehicles/carriage.webp', label: strings.vehicleCarriage },
                    { kind: 'ship', icon: '/quest-assets/vehicles/ship.webp', label: strings.vehicleShip },
                    { kind: 'paraglider', icon: '/quest-assets/vehicles/paraglider.webp', label: strings.vehicleParaglider },
                  ] as const
                ).map((v) => {
                  const isActive = hud.activeVehicle === v.kind;
                  const canMount = hud.availableVehicles?.[v.kind] ?? (v.kind === 'horse');
                  return (
                    <button
                      key={v.kind}
                      type="button"
                      data-testid={`quest-vehicle-btn-${v.kind}`}
                      data-available={String(canMount)}
                      aria-pressed={isActive}
                      onClick={() => engineRef.current?.toggleVehicle(v.kind)}
                      title={
                        isActive
                          ? `${v.label} (${strings.vehicleDismount})`
                          : canMount
                            ? v.label
                            : lang === 'ko'
                              ? `${v.label} (지정 위치에서 탑승 가능)`
                              : `${v.label} (Board at designated station)`
                      }
                      className={`relative flex h-11 min-w-[44px] flex-col items-center justify-center border px-1 transition ${
                        isActive
                          ? 'border-amber-300 bg-amber-800/90 text-white'
                          : canMount
                            ? 'border-stone-700 bg-[#1e1812] text-stone-200 hover:border-amber-400/60'
                            : 'border-stone-800 bg-[#130f0b] text-stone-500 opacity-55'
                      }`}
                    >
                      <img src={v.icon} alt={v.label} className="h-6 w-6 object-contain" />
                      <span className="text-[9px] font-black leading-none">{v.label}</span>
                      {v.kind === 'paraglider' && hud.activeVehicle === 'paraglider' && (hud.gliderRemainingSec ?? 0) > 0 && (
                        <span
                          data-testid="quest-glider-countdown"
                          className={`absolute -top-2 -left-1 rounded-sm px-1 text-[9px] font-black text-white tabular-nums ${
                            (hud.gliderRemainingSec ?? 10) <= 3 ? 'bg-rose-600' : 'bg-amber-600'
                          }`}
                        >
                          {hud.gliderRemainingSec}s
                        </span>
                      )}
                      {v.kind === 'paraglider' && hud.gliderWindBoost && (
                        <span
                          data-testid="quest-glider-wind-boost"
                          className="absolute -top-1.5 -right-1 rounded-sm bg-sky-500 px-1 text-[8px] font-black text-white"
                        >
                          ⚡
                        </span>
                      )}
                    </button>
                  );
                })}
                {hud.activeVehicle !== 'none' && (
                  <button
                    type="button"
                    data-testid="quest-vehicle-dismount-btn"
                    onClick={() => engineRef.current?.mountVehicle('none')}
                    title={strings.vehicleDismount}
                    className="flex h-11 min-w-[56px] flex-col items-center justify-center border-2 border-rose-300 bg-rose-700 px-2.5 text-white shadow-[0_0_12px_rgba(244,63,94,0.55)] transition hover:bg-rose-600 active:scale-[0.97]"
                  >
                    <span className="text-xs font-black leading-none">✕</span>
                    <span className="mt-0.5 text-[10px] font-black leading-none">
                      {hud.activeVehicle === 'ship'
                        ? lang === 'ko'
                          ? '하선'
                          : 'Land'
                        : lang === 'ko'
                          ? '내리기'
                          : 'Dismount'}
                    </span>
                  </button>
                )}
              </div>
            )}

          {/* SNSHero Bottom RPG HUD (Left HP Orb / Right MP Orb / Center Skills & Potions) */}
          {!hud.worldMapOverview && !hud.activeChoice && !activeArenaReq && (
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
              onUseHpPotion={() => engineRef.current?.useHpPotion()}
              onUseMpPotion={() => engineRef.current?.useMpPotion()}
              onTriggerDash={() => engineRef.current?.triggerDash()}
              onCastSkill={(id) => {
                const fired = engineRef.current?.castFieldSkill(id);
                if (fired) {
                  fireFieldUltimateCutIn(mapSkillIdToUltimateKind(id));
                }
              }}
            />
          )}
        </>
      )}

      {/* Story NPC Bust + Bottom Dialogue Box OR Loot Choice Popup (Field Blessing Popup Removed) */}
      {hud && hud.activeChoice && hud.activeChoice.kind !== 'blessing' && (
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
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
          data-testid="quest-death-modal"
        >
          <div className="bq-parchment-sheet relative w-full max-w-sm rounded-sm p-5 text-center">
            <RedModalCloseButton
              testId="quest-death-close"
              onClick={() => engineRef.current?.respawnAndUpgradeInHub(true)}
              ariaLabel={lang === 'ko' ? '닫기 및 부활' : 'Close & Respawn'}
              className="absolute top-2.5 right-2.5"
            />
            <Skull className="mx-auto h-10 w-10 text-[#991b1b]" />
            <h2 className="bq-text-gold mt-2 text-lg font-extrabold" data-testid="quest-death-title">
              {strings.deathTitle}
            </h2>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#231f1a]">
              {strings.deathDesc}
            </p>
            {hud.droppedGoldOnDeath > 0 && (
              <div
                data-testid="quest-death-dropped-gold"
                className="mt-2.5 border border-[#991b1b]/50 bg-[#fee2e2] px-3 py-1.5 text-xs font-black text-[#991b1b]"
              >
                {lang === 'ko'
                  ? `미예치 골드 ${hud.droppedGoldOnDeath.toLocaleString()}G를 바닥에 떨어뜨렸습니다!`
                  : `Dropped ${hud.droppedGoldOnDeath.toLocaleString()}G unbanked gold!`}
              </div>
            )}
            {(autoPlay || (hud.consecutiveAutoDeaths || 0) >= 2) && (
              <div
                data-testid="quest-death-auto-notice"
                className="mt-2.5 border border-amber-700/60 bg-amber-100/90 px-3 py-1.5 text-[11px] font-bold leading-snug text-amber-950"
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
                className="mt-2.5 border border-rose-500/70 bg-rose-950/90 px-3 py-2 font-mono text-xs font-black text-amber-200"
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
                  className="bq-btn-red flex min-h-[48px] w-full items-center justify-center px-4 text-sm font-black uppercase"
                >
                  {lang === 'ko' ? '레이드 전장 즉시 부활' : 'Instant Raid Respawn'}
                </button>
              ) : (
                <>
                  {hud.elwinHubUnlocked && (
                    <button
                      type="button"
                      data-testid="quest-death-hub-btn"
                      onClick={() => engineRef.current?.respawnAndUpgradeInHub(false)}
                      className="min-h-[48px] w-full border border-amber-400 bg-amber-800 px-4 text-xs font-black text-amber-100 hover:bg-amber-700"
                    >
                      {lang === 'ko'
                        ? '엘윈 마을 이동 · 최신 장비/제단 자동 강화'
                        : 'Return to Elwin Hub & Auto-Upgrade Gear'}
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="quest-respawn-btn"
                    onClick={() => engineRef.current?.respawnAndUpgradeInHub(true)}
                    className="bq-btn-red flex min-h-[48px] w-full items-center justify-center px-4 text-sm font-black uppercase"
                  >
                    {strings.respawn}
                  </button>
                </>
              )}
            </div>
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
          onEnterSiegeCastle={() => {
            engineRef.current?.jumpToSiegeCastle();
            setSiegeOpen(true);
          }}
          onEnterBaseVillage={() => {
            engineRef.current?.enterElwinHub();
          }}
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
        hud.pendingFacilityModal !== 'supply_shop' && (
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

      {/* Elwin Concert Hall NPC Song Picker Popup -> Unified Parchment Design */}
      {hud && hud.pendingFacilityModal === 'concert_hall' && (
        <div
          data-testid="quest-concert-picker-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 font-mono"
          onClick={(e) => {
            if (e.target === e.currentTarget) engineRef.current?.clearPendingFacilityModal();
          }}
        >
          <div className="bq-parchment-sheet relative flex max-h-[86dvh] w-full max-w-xl flex-col rounded-sm p-4 text-[#231f1a] sm:p-5">
            <RedModalCloseButton
              testId="concert-picker-close"
              onClick={() => engineRef.current?.clearPendingFacilityModal()}
              className="absolute -top-3.5 -right-3.5 z-10"
            />
            <div className="flex shrink-0 items-center justify-between border-b-2 border-[#b5ad94] pb-3 pr-8">
              <div className="flex items-center gap-2.5">
                <Disc3 className="h-5 w-5 text-[#8c6b22] animate-spin" style={{ animationDuration: '4s' }} />
                <div>
                  <h2 className="bq-text-gold text-base font-extrabold">
                    {lang === 'ko' ? '엘윈 음악연주장 · 음유시인 릭 선곡' : 'Elwin Concert Hall · Bard Rick'}
                  </h2>
                  <p className="text-[11px] font-bold text-[#524b3e]">
                    {lang === 'ko'
                      ? '연주할 카단 OST 곡을 선택하면 3D 음악연주장에서 감상합니다'
                      : 'Select a Kadan OST track to enjoy inside the 3D Concert Hall'}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-3 grid flex-1 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
              {QUEST_OST_TRACKS.map((tr, idx) => (
                <button
                  key={tr.id}
                  type="button"
                  data-testid={`concert-pick-track-${idx}`}
                  onClick={() => {
                    engineRef.current?.clearPendingFacilityModal();
                    openStandaloneContent('cinema', { mode: 'concert', track: tr.id });
                  }}
                  className="bq-row flex min-h-[58px] cursor-pointer flex-col justify-between p-2.5 text-left transition hover:brightness-95"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-black text-[#231f1a]">
                      {String(idx + 1).padStart(2, '0')}. {lang === 'ko' ? tr.titleKo : tr.titleEn}
                    </span>
                    <span className="shrink-0 text-[10px] font-black text-amber-800">
                      {`${Math.floor(tr.durationSec / 60)}:${String(tr.durationSec % 60).padStart(2, '0')}`}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-[10px] font-bold text-[#524b3e]">
                    {lang === 'ko' ? tr.cueKo : tr.cueEn}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Elwin Library Librarian Episode Picker Popup -> Unified Parchment Design */}
      {libraryNpcModal && (
        <div
          data-testid="library-episode-picker-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 font-mono"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLibraryNpcModal(null);
          }}
        >
          <div className="bq-parchment-sheet relative flex max-h-[86dvh] w-full max-w-2xl flex-col rounded-sm p-4 text-[#231f1a] sm:p-5">
            <RedModalCloseButton
              testId="library-picker-close"
              onClick={() => setLibraryNpcModal(null)}
              className="absolute -top-3.5 -right-3.5 z-10"
            />
            <div className="flex shrink-0 items-center justify-between border-b-2 border-[#b5ad94] pb-3 pr-8">
              <div className="flex items-center gap-3">
                <img
                  src={libraryNpcModal.portraitUrl}
                  alt={lang === 'ko' ? libraryNpcModal.nameKo : libraryNpcModal.nameEn}
                  className="h-12 w-12 rounded-sm border-2 border-[#231e19] object-cover object-top"
                />
                <div>
                  <h2 className="bq-text-gold text-base font-extrabold">
                    {lang === 'ko'
                      ? `${libraryNpcModal.nameKo} · ${libraryNpcModal.roleKo}`
                      : `${libraryNpcModal.nameEn} · ${libraryNpcModal.roleEn}`}
                  </h2>
                  <p className="text-[11px] font-bold text-[#524b3e]">
                    {lang === 'ko'
                      ? '읽을 회차를 클릭하면 3D 하드커버 도서관으로 바로 펼쳐집니다'
                      : 'Click any episode to open it in the 3D Hardcover Library'}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-3 grid flex-1 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-4">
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
                  className="bq-row flex min-h-[54px] cursor-pointer flex-col justify-between p-2 text-left transition hover:brightness-95"
                >
                  <span className="text-[10px] font-black text-amber-800">EP {st.episode}</span>
                  <span className="line-clamp-2 text-[10px] font-bold leading-tight text-[#231f1a]">
                    {lang === 'ko' ? st.titleKo : st.titleEn}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Elwin Arcade Launcher (Unified Parchment + Character AI Othello + 3 Fixed Games) */}
      {hud && hud.pendingFacilityModal === 'arcade' && (
        <div
          data-testid="elwin-arcade-launcher"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 font-mono"
          onClick={(e) => {
            if (e.target === e.currentTarget) engineRef.current?.clearPendingFacilityModal();
          }}
        >
          <div className="bq-parchment-sheet relative flex max-h-[88dvh] w-full max-w-lg flex-col rounded-sm p-4 text-[#231f1a] sm:p-5">
            <RedModalCloseButton
              testId="arcade-launcher-close"
              onClick={() => engineRef.current?.clearPendingFacilityModal()}
              className="absolute -top-3.5 -right-3.5 z-10"
            />
            <div className="flex items-center justify-between border-b-2 border-[#b5ad94] pb-3 pr-8">
              <div className="flex items-center gap-2">
                <Gamepad2 className="h-5 w-5 text-[#8c6b22]" />
                <div>
                  <h2 className="bq-text-gold text-base font-extrabold">
                    {lang === 'ko' ? '엘윈 오락실 · 아케이드 4종' : 'Elwin Arcade · 4 Mini-Games'}
                  </h2>
                  <p className="text-[11px] font-bold text-[#524b3e]">
                    {lang === 'ko'
                      ? '캐릭터 AI 오델로 및 3종 아케이드 — 골드 실시간 연동'
                      : 'Character AI Othello & 3 Arcade Games — Gold synced live'}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-3 grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto">
              {/* NEW: Character AI Othello */}
              <button
                type="button"
                data-testid="arcade-launch-othello"
                onClick={() => {
                  engineRef.current?.clearPendingFacilityModal();
                  setOthelloOpen(true);
                }}
                className="bq-row-active flex min-h-[76px] cursor-pointer items-center gap-3 p-2.5 text-left transition hover:brightness-95"
              >
                <img
                  src="/quest-assets/minigames/slot/sym_kadan.webp"
                  alt="Character Othello"
                  className="h-14 w-14 shrink-0 rounded-full border-2 border-[#231e19] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#231f1a]">
                    <span>{lang === 'ko' ? '캐릭터 AI 오델로 (Othello)' : 'Character AI Othello'}</span>
                    <span className="rounded-sm bg-red-700 px-1.5 py-0.5 text-[9px] text-white">NEW</span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-bold text-[#524b3e]">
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
                className="bq-row flex min-h-[76px] cursor-pointer items-center gap-3 p-2.5 text-left transition hover:brightness-95"
              >
                <img
                  src="/quest-assets/minigames/slot/sym_wild.webp"
                  alt="Royal Slots"
                  className="h-14 w-14 shrink-0 rounded-sm border-2 border-[#231e19] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-[#231f1a]">
                    {lang === 'ko' ? '로열 5릴 슬롯머신' : 'Royal 5-Reel Slots'}
                  </div>
                  <div className="mt-0.5 text-[11px] font-bold text-[#524b3e]">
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
                className="bq-row flex min-h-[76px] cursor-pointer items-center gap-3 p-2.5 text-left transition hover:brightness-95"
              >
                <img
                  src="/quest-assets/minigames/lastwar/lw_soldier_blue.webp"
                  alt="Last War"
                  className="h-14 w-14 shrink-0 rounded-sm border-2 border-[#231e19] bg-[#1e293b] object-contain p-1"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-[#231f1a]">
                    {lang === 'ko' ? '라스트 워: 서바이벌' : 'Last War: Survival'}
                  </div>
                  <div className="mt-0.5 text-[11px] font-bold text-[#524b3e]">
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
                className="bq-row flex min-h-[76px] cursor-pointer items-center gap-3 p-2.5 text-left transition hover:brightness-95"
              >
                <img
                  src="/quest-assets/minigames/slime/slime_gale.webp"
                  alt="Slime Race"
                  className="h-14 w-14 shrink-0 rounded-sm border-2 border-[#231e19] bg-[#14532d] object-contain p-1"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-[#231f1a]">
                    {lang === 'ko' ? '슬라임 그랑프리' : 'Slime Grand Prix'}
                  </div>
                  <div className="mt-0.5 text-[11px] font-bold text-[#524b3e]">
                    {lang === 'ko'
                      ? '3대 서킷 · 부스트/장애물 기믹 · 추적 카메라 · 포토피니시 역전극'
                      : '3 Circuits · Boost/Hazard Gimmicks · Tracking Cam · Photo Finish'}
                  </div>
                </div>
              </button>
            </div>
          </div>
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

      {/* Central Citadel Siege Instance Overlay */}
      {siegeOpen && hud && (
        <QuestSiegeOverlay
          lang={lang}
          playerName={hud.playerName}
          playerLevel={hud.level}
          playerAtk={Math.max(45, 35 + hud.level * 8)}
          playerMaxHp={hud.maxHp}
          onlinePeers={hud.onlinePeers}
          initialRemainingSec={hud.worldSiege?.remainingSec || 600}
          onVictory={(items, gold) => {
            engineRef.current?.completeSiegeVictory(items, gold);
          }}
          onClose={() => setSiegeOpen(false)}
        />
      )}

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

      {/* Tavern NPC /game Sub-Game Portal Modal */}
      {tavernNpcConfirm && (
        <div
          data-testid={`tavern-npc-modal-${tavernNpcConfirm.action}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 font-mono"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTavernNpcConfirm(null);
          }}
        >
          <div className="bq-parchment-sheet relative w-full max-w-sm rounded-sm p-5 text-[#231f1a]">
            <RedModalCloseButton
              testId="tavern-npc-close"
              onClick={() => setTavernNpcConfirm(null)}
              className="absolute -top-3.5 -right-3.5 z-10"
            />
            <div className="flex items-center gap-3 pr-8">
              <img
                src={tavernNpcConfirm.portraitUrl}
                alt={lang === 'ko' ? tavernNpcConfirm.nameKo : tavernNpcConfirm.nameEn}
                className="h-14 w-14 rounded-sm border-2 border-[#231e19] object-cover object-top"
              />
              <div>
                <div className="bq-text-gold text-base font-extrabold">
                  {lang === 'ko' ? tavernNpcConfirm.nameKo : tavernNpcConfirm.nameEn}
                </div>
                <div className="text-xs font-black text-emerald-800">
                  {lang === 'ko' ? tavernNpcConfirm.roleKo : tavernNpcConfirm.roleEn}
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs font-bold leading-relaxed text-[#44403c]">
              {lang === 'ko' ? tavernNpcConfirm.descKo : tavernNpcConfirm.descEn}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                data-testid="tavern-npc-go-game-btn"
                onClick={() => {
                  try {
                    sessionStorage.setItem('snshero_quest_return_tavern', '1');
                  } catch {
                    // ignore
                  }
                  window.location.href = tavernNpcConfirm.gameUrl;
                }}
                className="bq-btn-red min-h-[44px] flex-1 px-3 text-xs font-black text-white"
              >
                {lang === 'ko' ? '입장하기 (/card)' : 'Enter (/card)'}
              </button>
              <button
                type="button"
                data-testid="tavern-npc-cancel-btn"
                onClick={() => setTavernNpcConfirm(null)}
                className="bq-btn-stone min-h-[44px] px-4 text-xs font-black text-white"
              >
                {strings.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Final Fantasy Style Whirlwind Transition */}
      {whirlwindReq && (
        <WhirlwindTransitionOverlay
          lang={lang}
          title={
            whirlwindReq.mode === 'infinite_tower'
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
          request={activeArenaReq}
          assets={assetsRef.current}
          audio={audioRef.current}
          save={arenaInitialSave}
          lang={lang}
          autoPlay={autoPlay}
          activeCompanionIds={hud?.activeCompanions}
          onlinePeers={hud?.onlinePeers}
          inventoryOpen={activeModal === 'inventory'}
          onOpenInventory={() => setActiveModal('inventory')}
          onToggleAutoPlay={toggleAutoPlay}
          onEnableAutoPlay={() => {
            autoPlayRef.current = true;
            setAutoPlay(true);
            engineRef.current?.setAutoPlay(true);
          }}
          onVictory={(payload: ArenaResultPayload) => {
            setActiveArenaReq(null);
            if (payload.mode === 'siege') {
              engineRef.current?.completeSiegeVictory(payload.itemsEarned, payload.goldEarned);
            } else {
              engineRef.current?.completeArenaBattle(payload);
            }
          }}
          onDefeat={(hpLost: number, progress) => {
            setActiveArenaReq(null);
            engineRef.current?.failArenaBattle(hpLost, progress);
          }}
          onRetreat={(progress) => {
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
          lang={lang}
          heroLevel={hud?.level || 1}
          onClose={() => {
            if (activeModal === 'supply') setActiveModal(null);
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
        />
      )}

      {/* Episode 0 Scarecrow Spotlight Coachmark Tutorial (Field / Village) */}
      {tutorialMode && !activeArenaReq && (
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
    </div>
    </QuestAdSenseShell>
  );
};
