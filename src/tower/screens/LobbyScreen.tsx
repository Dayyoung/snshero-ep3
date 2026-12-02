import React, { useEffect, useMemo, useState } from 'react';
import {
  Flame,
  Shield,
  Sparkles,
  Store,
  Swords,
  Volume2,
  VolumeX,
  Globe,
  Lock,
  Check,
  Hammer,
  Trash2,
  RefreshCw,
  Gem,
  Crown,
  HelpCircle,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Bot,
} from 'lucide-react';
import { AutoPitStopState } from '../TowerApp';
import { TowerIcon } from '../components/TowerIcon';
import { FLOORS, getChaosFloorDef, getFloorDef } from '../data/floors';
import { HEROES, getHeroDef } from '../data/heroes';
import { ELEMENT_LABELS, RARITY_LABELS, SLOT_LABELS, formatAffixText, tr } from '../data/i18n';
import { ALTAR_UPGRADES, RUNES, RUNEWORD_SETS, findActiveRuneword, generateEquipment, getAltarUpgradeCost, getRuneDef } from '../data/items';
import { computeHeroStats, createShopStock } from '../storage';
import { towerAudio } from '../audio';
import {
  AltarStatKey,
  EquipItem,
  EquipSlot,
  HeroId,
  RuneId,
  TowerLang,
  TowerSaveData,
} from '../types';

type LobbyTab = 'portal' | 'hero' | 'inventory' | 'altar' | 'shop';

interface LobbyScreenProps {
  lang: TowerLang;
  onToggleLang: () => void;
  save: TowerSaveData;
  onUpdateSave: (updater: (prev: TowerSaveData) => TowerSaveData) => void;
  onToggleMute: () => void;
  onStartRun: (floorNum: number, isChaos?: boolean) => void;
  onBackToTitle: () => void;
  autoPitStop?: AutoPitStopState | null;
  onCancelAutoPitStop?: () => void;
  onLaunchFromPitStop?: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  lang,
  onToggleLang,
  save,
  onUpdateSave,
  onToggleMute,
  onStartRun,
  onBackToTitle,
  autoPitStop,
  onCancelAutoPitStop,
  onLaunchFromPitStop,
}) => {
  const [tab, setTab] = useState<LobbyTab>(() => (autoPitStop ? 'inventory' : 'portal'));
  const [pitStopRemainMs, setPitStopRemainMs] = useState(2200);
  const [inspectItem, setInspectItem] = useState<{ item: EquipItem; isEquipped: boolean } | null>(null);
  const [portalDetailOpen, setPortalDetailOpen] = useState(false);
  const [heroStatsOpen, setHeroStatsOpen] = useState(false);
  const [hearthPopupOpen, setHearthPopupOpen] = useState(false);
  const [altarInfoId, setAltarInfoId] = useState<AltarStatKey | null>(null);
  const [shopInspectItem, setShopInspectItem] = useState<EquipItem | null>(null);
  const [chestInfoOpen, setChestInfoOpen] = useState(false);
  const [bagPage, setBagPage] = useState(0);
  const [bagSlotFilter, setBagSlotFilter] = useState<EquipSlot | 'all'>('all');
  const [bagSortMode, setBagSortMode] = useState<'rarity' | 'level'>('rarity');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!autoPitStop) return;
    setTab('inventory');
    setPitStopRemainMs(2200);
    const id = window.setInterval(() => {
      setPitStopRemainMs((prev) => {
        if (prev <= 100) {
          window.clearInterval(id);
          onLaunchFromPitStop?.();
          return 0;
        }
        return prev - 100;
      });
    }, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPitStop]);

  const stats = useMemo(() => computeHeroStats(save), [save]);
  const heroDef = getHeroDef(save.selectedHero);
  const maxUnlockedFloor = Math.min(18, save.highestClearedFloor + 1);
  const selectedFloorDef = getFloorDef(Math.min(save.selectedFloor, maxUnlockedFloor));

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  const handleSelectHero = (id: HeroId) => {
    const def = getHeroDef(id);
    if (save.unlockedHeroes.includes(id)) {
      towerAudio.playSfx('UI_Confirm');
      onUpdateSave((prev) => ({ ...prev, selectedHero: id }));
      return;
    }
    if (save.highestClearedFloor < def.unlockFloor) {
      notify(tr(lang, `${def.unlockFloor}층 클리어 시 해금 조건 충족`, `Requires Floor ${def.unlockFloor} clear`));
      return;
    }
    if (save.souls < def.unlockSouls) {
      notify(tr(lang, `망자의 영혼 ${def.unlockSouls}개가 필요합니다`, `Needs ${def.unlockSouls} Souls`));
      return;
    }
    towerAudio.playSfx('UpgradeBig');
    onUpdateSave((prev) => ({
      ...prev,
      souls: prev.souls - def.unlockSouls,
      unlockedHeroes: [...prev.unlockedHeroes, id],
      selectedHero: id,
    }));
    notify(tr(lang, `${def.nameKo} 영웅 해금!`, `${def.nameEn} Unlocked!`));
  };

  const handleUpgradeHearth = (nodeId: string, cost: number, maxLv: number) => {
    const curLv = save.hearthLevels[save.selectedHero]?.[nodeId] || 0;
    if (curLv >= maxLv) return;
    if (save.souls < cost) {
      notify(tr(lang, '망자의 영혼이 부족합니다', 'Not enough Souls'));
      return;
    }
    towerAudio.playSfx('UpgradeSmall');
    onUpdateSave((prev) => ({
      ...prev,
      souls: prev.souls - cost,
      hearthLevels: {
        ...prev.hearthLevels,
        [prev.selectedHero]: {
          ...(prev.hearthLevels[prev.selectedHero] || {}),
          [nodeId]: curLv + 1,
        },
      },
    }));
  };

  const handleUpgradeAltar = (id: AltarStatKey) => {
    const def = ALTAR_UPGRADES.find((a) => a.id === id)!;
    const curLv = save.altarLevels[id] || 0;
    if (curLv >= def.maxLevel) return;
    const cost = getAltarUpgradeCost(def, curLv);
    if (save.gold < cost) {
      notify(tr(lang, '골드가 부족합니다', 'Not enough Gold'));
      return;
    }
    towerAudio.playSfx('UpgradeSmall');
    onUpdateSave((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      altarLevels: { ...prev.altarLevels, [id]: curLv + 1 },
    }));
  };

  const handleEquipItem = (item: EquipItem) => {
    towerAudio.playSfx('UI_ItemChange');
    onUpdateSave((prev) => {
      const old = prev.equipped[item.slot];
      const nextInv = prev.inventory.filter((x) => x.uid !== item.uid);
      if (old) nextInv.unshift(old);
      return {
        ...prev,
        equipped: { ...prev.equipped, [item.slot]: item },
        inventory: nextInv,
      };
    });
    setInspectItem(null);
  };

  const handleUnequipSlot = (slot: EquipSlot) => {
    const old = save.equipped[slot];
    if (!old) return;
    towerAudio.playSfx('UI_ItemChange');
    onUpdateSave((prev) => {
      const nextEq = { ...prev.equipped };
      delete nextEq[slot];
      return {
        ...prev,
        equipped: nextEq,
        inventory: [old, ...prev.inventory],
      };
    });
    setInspectItem(null);
  };

  const handleSalvageItem = (item: EquipItem) => {
    towerAudio.playSfx('Sell');
    const dustGain = item.rarity === 'legendary' ? 12 : item.rarity === 'rare' ? 5 : item.rarity === 'magic' ? 2 : 1;
    onUpdateSave((prev) => ({
      ...prev,
      gold: prev.gold + item.sellValue,
      gemDust: prev.gemDust + dustGain,
      inventory: prev.inventory.filter((x) => x.uid !== item.uid),
    }));
    setInspectItem(null);
    notify(tr(lang, `+${item.sellValue} 골드, +${dustGain} 보석 가루`, `+${item.sellValue} Gold, +${dustGain} Gem Dust`));
  };

  const handleSalvageAllLow = () => {
    const targets = save.inventory.filter((x) => x.rarity === 'common' || x.rarity === 'magic');
    if (targets.length === 0) {
      notify(tr(lang, '분해할 일반/매직 장비가 없습니다', 'No Common/Magic items to salvage'));
      return;
    }
    const goldGain = targets.reduce((s, x) => s + x.sellValue, 0);
    const dustGain = targets.reduce((s, x) => s + (x.rarity === 'magic' ? 2 : 1), 0);
    towerAudio.playSfx('Sell');
    onUpdateSave((prev) => ({
      ...prev,
      gold: prev.gold + goldGain,
      gemDust: prev.gemDust + dustGain,
      inventory: prev.inventory.filter((x) => x.rarity !== 'common' && x.rarity !== 'magic'),
    }));
    notify(tr(lang, `${targets.length}개 일괄 분해 (+${goldGain}G)`, `Salvaged ${targets.length} items (+${goldGain}G)`));
  };

  const handleEnhanceItem = (item: EquipItem, isEquipped: boolean) => {
    if (item.enhanceLevel >= 10) return;
    const goldCost = Math.round(90 * Math.pow(1.42, item.enhanceLevel));
    const dustCost = 2 + item.enhanceLevel * 2;
    if (save.gold < goldCost || save.gemDust < dustCost) {
      notify(tr(lang, `필요: ${goldCost} 골드 + ${dustCost} 보석 가루`, `Needs ${goldCost} Gold + ${dustCost} Gem Dust`));
      return;
    }
    towerAudio.playSfx('Blacksmith');
    const updated: EquipItem = { ...item, enhanceLevel: item.enhanceLevel + 1 };
    onUpdateSave((prev) => ({
      ...prev,
      gold: prev.gold - goldCost,
      gemDust: prev.gemDust - dustCost,
      equipped: isEquipped ? { ...prev.equipped, [updated.slot]: updated } : prev.equipped,
      inventory: isEquipped ? prev.inventory : prev.inventory.map((x) => (x.uid === updated.uid ? updated : x)),
    }));
    setInspectItem({ item: updated, isEquipped });
    notify(tr(lang, `강화 성공! +${updated.enhanceLevel}`, `Enhanced to +${updated.enhanceLevel}!`));
  };

  const handleSocketRune = (item: EquipItem, isEquipped: boolean, runeId: RuneId) => {
    if (item.socketedRunes.length >= item.sockets) {
      notify(tr(lang, '빈 소켓이 없습니다', 'No empty sockets'));
      return;
    }
    if ((save.runes[runeId] || 0) <= 0) return;
    towerAudio.playSfx('RuneDrop');
    const updated: EquipItem = { ...item, socketedRunes: [...item.socketedRunes, runeId] };
    onUpdateSave((prev) => ({
      ...prev,
      runes: { ...prev.runes, [runeId]: prev.runes[runeId] - 1 },
      equipped: isEquipped ? { ...prev.equipped, [updated.slot]: updated } : prev.equipped,
      inventory: isEquipped ? prev.inventory : prev.inventory.map((x) => (x.uid === updated.uid ? updated : x)),
    }));
    setInspectItem({ item: updated, isEquipped });
  };

  const handleBuyShopItem = (item: EquipItem) => {
    const price = item.sellValue * 3;
    if (save.gold < price) {
      notify(tr(lang, '골드가 부족합니다', 'Not enough Gold'));
      return;
    }
    towerAudio.playSfx('UI_Confirm');
    onUpdateSave((prev) => ({
      ...prev,
      gold: prev.gold - price,
      inventory: [item, ...prev.inventory],
      shopItems: prev.shopItems.filter((x) => x.uid !== item.uid),
    }));
    notify(tr(lang, `${item.nameKo} 구매 완료!`, `Purchased ${item.nameEn}!`));
  };

  const handleRefreshShop = () => {
    const cost = 120;
    if (save.gold < cost) {
      notify(tr(lang, '골드가 부족합니다', 'Not enough Gold'));
      return;
    }
    towerAudio.playSfx('UI_Button');
    onUpdateSave((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      shopRefreshCount: prev.shopRefreshCount + 1,
      shopItems: createShopStock(Math.max(2, prev.highestClearedFloor + 2), prev.selectedHero),
    }));
  };

  const handleGambleChest = () => {
    const cost = 450;
    if (save.gold < cost) {
      notify(tr(lang, '골드가 부족합니다 (450G 필요)', 'Not enough Gold (450G needed)'));
      return;
    }
    const rarity = Math.random() < 0.28 ? 'legendary' : 'rare';
    const item = generateEquipment(Math.max(3, save.highestClearedFloor + 2), rarity, undefined, save.selectedHero, stats.magicFind);
    if (rarity === 'legendary') towerAudio.playLegendaryDrop();
    else towerAudio.playSfx('UpgradeBig');
    onUpdateSave((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      inventory: [item, ...prev.inventory],
      stats: {
        ...prev.stats,
        totalLegendaries: prev.stats.totalLegendaries + (rarity === 'legendary' ? 1 : 0),
      },
    }));
    setInspectItem({ item, isEquipped: false });
  };

  const navItems: { id: LobbyTab; labelKo: string; labelEn: string; icon: React.ReactNode }[] = [
    { id: 'portal', labelKo: '바벨탑', labelEn: 'Tower', icon: <Swords className="w-4 h-4" /> },
    { id: 'hero', labelKo: '영웅·벽난로', labelEn: 'Hero', icon: <Flame className="w-4 h-4" /> },
    { id: 'inventory', labelKo: '장비·룬', labelEn: 'Gear', icon: <Shield className="w-4 h-4" /> },
    { id: 'altar', labelKo: '제단', labelEn: 'Altar', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'shop', labelKo: '상점·대장간', labelEn: 'Shop', icon: <Store className="w-4 h-4" /> },
  ];

  return (
    <div className="relative w-full h-full flex flex-col tower-camp-bg text-stone-100 overflow-hidden">
      {/* Ambient Camp Firelight */}
      <img
        src="/tower-assets/scenes/fire_deco.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed right-0 bottom-0 w-72 opacity-20 mix-blend-screen"
      />
      {/* Top Camp Header */}
      <header className="shrink-0 border-b border-[#3d2e24] bg-[#120d10]/95 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackToTitle}
            className="tower-btn-ghost px-2.5 py-1.5 rounded text-xs font-bold shrink-0 cursor-pointer"
          >
            ← {tr(lang, '타이틀', 'Title')}
          </button>
          <div className="hidden sm:flex items-center gap-2">
            <TowerIcon kind="ui" iconKey={heroDef.iconKey} className="w-8 h-8 object-contain" />
            <div>
              <div className="text-xs font-bold text-amber-300 leading-none">
                {lang === 'ko' ? heroDef.nameKo : heroDef.nameEn}
              </div>
              <div className="text-[11px] text-stone-400">
                {tr(lang, '전투력', 'Power')} <span className="text-amber-200 font-bold">{stats.combatPower.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Currencies */}
        <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto text-xs font-bold">
          <div className="flex items-center gap-1 px-2.5 py-1 rounded bg-black/50 border border-amber-800/50 text-amber-300 shrink-0">
            <TowerIcon kind="ui" iconKey="Gold" className="w-4 h-4 object-contain" />
            <span>{save.gold.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-1 px-2.5 py-1 rounded bg-black/50 border border-purple-800/50 text-purple-300 shrink-0">
            <TowerIcon kind="ui" iconKey="SoulStone" className="w-4 h-4 object-contain" />
            <span>{save.souls.toLocaleString()}</span>
          </div>
          <div className="hidden xs:flex sm:flex items-center gap-1 px-2.5 py-1 rounded bg-black/50 border border-cyan-800/50 text-cyan-300 shrink-0">
            <Gem className="w-3.5 h-3.5" />
            <span>{save.gemDust.toLocaleString()}</span>
          </div>
        </div>

        {/* Language & Audio */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              towerAudio.playSfx('UI_Button');
              onToggleLang();
            }}
            className="tower-btn-ghost px-2.5 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-amber-400" />
            {lang.toUpperCase()}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label="Audio toggle"
            className="tower-btn-ghost px-2.5 py-1.5 rounded text-xs flex items-center cursor-pointer"
          >
            {save.settings.muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-amber-300" />}
          </button>
        </div>
      </header>

      {/* Desktop Top Sub-Nav */}
      <nav className="hidden sm:flex shrink-0 border-b border-[#2e221a] bg-[#0e0a0c] px-5 gap-2">
        {navItems.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => {
              towerAudio.playSfx('UI_Button');
              setTab(n.id);
            }}
            className={`px-4 py-3 text-xs font-bold flex items-center gap-2 border-b-2 transition cursor-pointer ${
              tab === n.id
                ? 'border-amber-400 text-amber-300 bg-amber-950/20'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            {n.icon}
            {lang === 'ko' ? n.labelKo : n.labelEn}
          </button>
        ))}
      </nav>

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded tower-panel-gold text-amber-200 text-xs font-bold shadow-lg">
          {toast}
        </div>
      )}

      {/* Main Content (Zero vertical scroll on mobile via compact grid + popups) */}
      <main data-testid="lobby-main" className="flex-1 overflow-y-auto tower-scroll p-2.5 sm:p-5">
        <div className="max-w-6xl mx-auto">
          {/* TAB 1: TOWER PORTAL */}
          {tab === 'portal' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-4">
              {/* Floor Selection Grid */}
              <div className="lg:col-span-7 tower-panel rounded p-3 sm:p-4">
                <div className="flex items-center justify-between mb-2 sm:mb-3">
                  <h2 className="tower-display text-sm sm:text-lg font-bold text-amber-300">
                    {tr(lang, '바벨탑 층수 선택', 'Select Tower Floor')}
                  </h2>
                  <span className="text-[11px] sm:text-xs text-stone-400">
                    {tr(lang, '최고 기록', 'Cleared')}: <strong className="text-amber-300">{save.highestClearedFloor}F / 18F</strong>
                  </span>
                </div>

                <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
                  {FLOORS.map((f) => {
                    const unlocked = f.floor <= maxUnlockedFloor;
                    const cleared = f.floor <= save.highestClearedFloor;
                    const active = save.selectedFloor === f.floor;
                    return (
                      <button
                        key={f.floor}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          towerAudio.playSfx('UI_Button');
                          onUpdateSave((prev) => ({ ...prev, selectedFloor: f.floor }));
                        }}
                        className={`relative py-1.5 sm:p-2.5 rounded border text-center transition min-h-[44px] sm:min-h-[58px] flex flex-col items-center justify-center cursor-pointer ${
                          active
                            ? 'border-amber-400 bg-amber-900/35 text-amber-100 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                            : unlocked
                              ? 'border-[#3d2e24] bg-black/40 hover:border-amber-700 text-stone-200'
                              : 'border-[#221915] bg-black/20 text-stone-600 cursor-not-allowed'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-black">
                          {f.floor}F
                        </div>
                        <div className="text-[9px] sm:text-[10px] mt-0.5 flex items-center gap-0.5">
                          {!unlocked ? (
                            <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                          ) : f.boss ? (
                            <span className="text-red-400 font-bold">BOSS</span>
                          ) : cleared ? (
                            <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-400" />
                          ) : (
                            <span className="text-amber-300">NEW</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Chaos Dungeon Unlock Banner */}
                <div className="mt-2.5 sm:mt-4 p-2 sm:p-3 rounded border border-rose-900/60 bg-rose-950/20 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-rose-300">
                      <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400 shrink-0" />
                      <span className="truncate">{tr(lang, `카오스 던전 (Lv.${save.chaosLevel})`, `Chaos Dungeon (Lv.${save.chaosLevel})`)}</span>
                    </div>
                    <p className="hidden sm:block text-xs text-stone-400 mt-0.5">
                      {save.highestClearedFloor >= 12 || save.chaosUnlocked
                        ? tr(lang, '고밀도 악마 웨이브와 최고 등급 전설 파밍이 펼쳐지는 엔드 콘텐츠!', 'Endgame abyss with dense monster hordes & peak legendary drops!')
                        : tr(lang, '12층(악몽의 군주) 클리어 시 해금됩니다.', 'Unlocks after clearing Floor 12 (Lord of Nightmares).')}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={save.highestClearedFloor < 12 && !save.chaosUnlocked}
                    onClick={() => onStartRun(save.chaosLevel, true)}
                    className="tower-btn-primary px-3 sm:px-4 py-2 sm:py-2.5 rounded text-[11px] sm:text-xs font-bold shrink-0 cursor-pointer"
                  >
                    {tr(lang, '카오스 진입', 'Enter Chaos')}
                  </button>
                </div>
              </div>

              {/* Selected Floor Briefing + Enter CTA */}
              <div className="lg:col-span-5 tower-panel-gold rounded p-3 sm:p-4 flex flex-col justify-between relative overflow-hidden">
                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] sm:text-xs font-bold text-amber-400/90 uppercase tracking-wider truncate">
                        {lang === 'ko' ? selectedFloorDef.actNameKo : selectedFloorDef.actNameEn}
                      </div>
                      <h3 className="tower-display text-base sm:text-xl font-black text-amber-100 mt-0.5 truncate">
                        {lang === 'ko' ? selectedFloorDef.nameKo : selectedFloorDef.nameEn}
                      </h3>
                    </div>
                    <button
                      type="button"
                      aria-label={tr(lang, '층 상세 정보', 'Floor details')}
                      onClick={() => setPortalDetailOpen(true)}
                      className="sm:hidden tower-btn-ghost w-9 h-9 rounded flex items-center justify-center text-amber-300 shrink-0 cursor-pointer"
                    >
                      <HelpCircle className="w-4 h-4" />
                    </button>
                    <div className="relative w-12 h-14 sm:w-16 sm:h-20 rounded border border-amber-700/50 bg-black/60 overflow-hidden shrink-0 flex items-center justify-center">
                      <img src="/tower-assets/scenes/elevator_bg.webp" alt="" className="absolute inset-0 w-full h-full object-cover opacity-70" />
                      <img src="/tower-assets/scenes/tower_door.webp" alt="" className="relative z-10 h-11 sm:h-16 object-contain" />
                    </div>
                  </div>

                  <div className="mt-2.5 sm:mt-4 grid grid-cols-4 sm:grid-cols-2 gap-1.5 sm:gap-2 text-[10px] sm:text-xs">
                    <div className="p-1.5 sm:p-2.5 rounded bg-black/45 border border-[#32251d]">
                      <div className="text-stone-400 truncate">{tr(lang, '권장', 'Rec.')}</div>
                      <div
                        className={`text-xs sm:text-sm font-black mt-0.5 ${
                          stats.combatPower >= selectedFloorDef.recommendedPower ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {selectedFloorDef.recommendedPower.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-1.5 sm:p-2.5 rounded bg-black/45 border border-[#32251d]">
                      <div className="text-stone-400 truncate">{tr(lang, '전투력', 'Power')}</div>
                      <div className="text-xs sm:text-sm font-black text-amber-300 mt-0.5">{stats.combatPower.toLocaleString()}</div>
                    </div>
                    <div className="p-1.5 sm:p-2.5 rounded bg-black/45 border border-[#32251d]">
                      <div className="text-stone-400 truncate">{tr(lang, '장비 Lv', 'Loot Lv')}</div>
                      <div className="text-xs sm:text-sm font-bold text-stone-200 mt-0.5">
                        {selectedFloorDef.dropLvMin}~{selectedFloorDef.dropLvMax}
                      </div>
                    </div>
                    <div className="p-1.5 sm:p-2.5 rounded bg-black/45 border border-[#32251d]">
                      <div className="text-stone-400 truncate">{tr(lang, '골드 배율', 'Gold')}</div>
                      <div className="text-xs sm:text-sm font-bold text-amber-300 mt-0.5">×{selectedFloorDef.goldMult.toFixed(1)}</div>
                    </div>
                  </div>

                  {selectedFloorDef.boss ? (
                    <div className="mt-2 sm:mt-4 p-2 sm:p-3 rounded border border-red-800/70 bg-red-950/30 flex items-center gap-2.5 sm:gap-3">
                      <img
                        src={`/tower-assets/monsters/boss_${selectedFloorDef.boss.id}.webp`}
                        alt={lang === 'ko' ? selectedFloorDef.boss.nameKo : selectedFloorDef.boss.nameEn}
                        className="w-10 h-10 sm:w-16 sm:h-16 object-contain shrink-0 drop-shadow-[0_0_12px_rgba(239,68,68,0.6)]"
                      />
                      <div className="min-w-0">
                        <div className="text-[10px] sm:text-[11px] font-bold text-red-400 uppercase">
                          {tr(lang, '수호 보스', 'Boss Encounter')}
                        </div>
                        <div className="text-xs sm:text-sm font-black text-red-200 mt-0.5 truncate">
                          {lang === 'ko' ? selectedFloorDef.boss.nameKo : selectedFloorDef.boss.nameEn}
                        </div>
                        <div className="hidden sm:block text-xs text-stone-300 mt-0.5">
                          {lang === 'ko' ? selectedFloorDef.boss.titleKo : selectedFloorDef.boss.titleEn}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 sm:mt-4 p-2 sm:p-3 rounded border border-[#32251d] bg-black/35 text-[11px] sm:text-xs text-stone-300 truncate sm:whitespace-normal">
                      {tr(
                        lang,
                        `${selectedFloorDef.durationSec}초 생존 · 정예 처치 시 다음 층 개방`,
                        `Survive ${selectedFloorDef.durationSec}s & slay elites to unlock next floor.`,
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-3 sm:mt-5">
                  <button
                    type="button"
                    onClick={() => onStartRun(selectedFloorDef.floor, false)}
                    className="tower-btn-primary w-full py-3 sm:py-4 rounded font-black text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Swords className="w-4 h-4 sm:w-5 sm:h-5" />
                    {tr(lang, `${selectedFloorDef.floor}층 바벨탑 출격`, `Enter Floor ${selectedFloorDef.floor}`)}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: HERO & SOUL HEARTH */}
          {tab === 'hero' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
              <div className="lg:col-span-5 space-y-2.5 sm:space-y-3">
                <div className="tower-panel rounded p-3 sm:p-4">
                  <h2 className="tower-display text-sm sm:text-base font-bold text-amber-300 mb-2 sm:mb-3">
                    {tr(lang, '직업 선택', 'Choose Hero')}
                  </h2>
                  <div className="grid grid-cols-4 sm:grid-cols-2 gap-1.5 sm:gap-2.5">
                    {HEROES.map((h) => {
                      const unlocked = save.unlockedHeroes.includes(h.id);
                      const active = save.selectedHero === h.id;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => handleSelectHero(h.id)}
                          className={`p-2 sm:p-3 rounded border text-center sm:text-left transition cursor-pointer ${
                            active
                              ? 'border-amber-400 bg-amber-900/30'
                              : unlocked
                                ? 'border-[#3d2e24] bg-black/40 hover:border-amber-700'
                                : 'border-[#2b2019] bg-black/25 opacity-80'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2">
                            <img
                              src={`/tower-assets/characters/hero_${h.id}.webp`}
                              alt={lang === 'ko' ? h.nameKo : h.nameEn}
                              className="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0"
                            />
                            <div className="min-w-0 w-full">
                              <div className="text-[11px] sm:text-xs font-black text-amber-200 truncate">
                                {lang === 'ko' ? h.nameKo : h.nameEn}
                              </div>
                              <div className="hidden sm:block text-[10px] text-stone-400 truncate">
                                {unlocked
                                  ? lang === 'ko'
                                    ? h.titleKo
                                    : h.titleEn
                                  : tr(lang, `${h.unlockSouls} 영혼`, `${h.unlockSouls} Souls`)}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 sm:mt-3 flex items-center gap-2.5 sm:gap-3 p-2 sm:p-2.5 rounded bg-black/45 border border-[#3a2a1e]">
                    <div className="relative w-14 h-14 sm:w-20 sm:h-20 rounded bg-[#0c0809] border border-amber-700/50 flex items-center justify-center shrink-0 overflow-hidden p-1">
                      <img
                        src={`/tower-assets/characters/hero_${save.selectedHero}.webp`}
                        alt={lang === 'ko' ? heroDef.nameKo : heroDef.nameEn}
                        className="w-full h-full object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black text-amber-200">
                        {lang === 'ko' ? heroDef.nameKo : heroDef.nameEn} · {lang === 'ko' ? heroDef.titleKo : heroDef.titleEn}
                      </div>
                      <p className="text-[11px] sm:text-xs text-stone-300 leading-snug line-clamp-2 sm:line-clamp-none mt-0.5">
                        {lang === 'ko' ? heroDef.descKo : heroDef.descEn}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Mobile Zero-Scroll Quick Stats + Popup Buttons */}
                <div className="lg:hidden space-y-2">
                  <div className="tower-panel rounded p-2.5 grid grid-cols-4 gap-1.5 text-center text-[10px]">
                    <div className="p-1.5 rounded bg-black/45 border border-[#32251d]">
                      <div className="text-stone-400">{tr(lang, '공격', 'ATK')}</div>
                      <div className="text-xs font-black text-amber-300">{stats.attackPower}</div>
                    </div>
                    <div className="p-1.5 rounded bg-black/45 border border-[#32251d]">
                      <div className="text-stone-400">{tr(lang, '생명', 'HP')}</div>
                      <div className="text-xs font-black text-red-300">{stats.maxHp}</div>
                    </div>
                    <div className="p-1.5 rounded bg-black/45 border border-[#32251d]">
                      <div className="text-stone-400">{tr(lang, '방어', 'DEF')}</div>
                      <div className="text-xs font-black text-stone-200">{stats.armor}</div>
                    </div>
                    <div className="p-1.5 rounded bg-black/45 border border-[#32251d]">
                      <div className="text-stone-400">{tr(lang, '치명%', 'CRIT')}</div>
                      <div className="text-xs font-black text-sky-300">{stats.critChance}%</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setHeroStatsOpen(true)}
                      className="tower-btn-ghost py-2.5 px-3 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
                      {tr(lang, '전체 능력치 보기', 'All Attributes')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setHearthPopupOpen(true)}
                      className="tower-btn-primary py-2.5 px-3 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5 text-orange-300" />
                      {tr(lang, `벽난로 각성 (${save.souls})`, `Soul Hearth (${save.souls})`)}
                    </button>
                  </div>
                </div>

                {/* Desktop Live Computed Stats */}
                <div className="hidden lg:block tower-panel rounded p-4">
                  <h3 className="text-sm font-bold text-amber-300 mb-2.5">{tr(lang, '영웅 상세 능력치', 'Hero Attributes')}</h3>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                    <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '생명력', 'Max HP')}</span><strong>{stats.maxHp}</strong></div>
                    <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '마나', 'Max MP')}</span><strong>{stats.maxMp}</strong></div>
                    <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '공격력', 'Attack')}</span><strong className="text-amber-300">{stats.attackPower}</strong></div>
                    <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '공격 속도', 'Atk Spd')}</span><strong>+{stats.attackSpeedPct}%</strong></div>
                    <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '치명타 확률', 'Crit %')}</span><strong>{stats.critChance}%</strong></div>
                    <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '치명타 피해', 'Crit Dmg')}</span><strong>{stats.critDamage}%</strong></div>
                    <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '방어력', 'Armor')}</span><strong>{stats.armor}</strong></div>
                    <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '이동 속도', 'Speed')}</span><strong>{stats.moveSpeed}</strong></div>
                    <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '쿨타임 감소', 'CDR')}</span><strong>{stats.cooldownReduction}%</strong></div>
                    <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '생명력 흡수', 'Lifesteal')}</span><strong>{stats.lifesteal}%</strong></div>
                  </div>
                </div>
              </div>

              {/* Desktop Soul Hearth Skill Tree (Mobile uses popup via button above) */}
              <div className="hidden lg:block lg:col-span-7 tower-panel-gold rounded p-4 relative overflow-hidden">
                <img
                  src="/tower-assets/scenes/hearth_up.webp"
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2 top-0 w-44 opacity-25 object-contain"
                />
                <div className="relative z-10 flex items-center justify-between mb-3">
                  <div>
                    <h2 className="tower-display text-base sm:text-lg font-bold text-amber-300 flex items-center gap-2">
                      <Flame className="w-5 h-5 text-orange-400" />
                      {tr(lang, '영혼의 벽난로', 'Soul Hearth')}
                    </h2>
                    <p className="text-xs text-stone-400">
                      {tr(lang, '망자의 영혼을 불태워 직업 전용 특성을 영구 각성합니다.', 'Burn Souls to permanently awaken class-specific traits.')}
                    </p>
                  </div>
                  <div className="px-3 py-1.5 rounded bg-purple-950/50 border border-purple-700/60 text-xs font-bold text-purple-200">
                    {tr(lang, '영혼', 'Souls')}: {save.souls}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {heroDef.hearthNodes.map((node) => {
                    const lv = save.hearthLevels[save.selectedHero]?.[node.id] || 0;
                    const reqOk = !node.requires || (save.hearthLevels[save.selectedHero]?.[node.requires] || 0) > 0;
                    const maxed = lv >= node.maxLevel;
                    const cost = node.costBase + lv * Math.round(node.costBase * 0.6);
                    return (
                      <div
                        key={node.id}
                        className={`p-3 rounded border flex items-center justify-between gap-3 ${
                          reqOk ? 'border-[#4a3728] bg-black/45' : 'border-[#251b15] bg-black/20 opacity-60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-900/50 text-amber-300 font-bold">
                              T{node.tier}
                            </span>
                            <span className="text-sm font-bold text-amber-100">
                              {lang === 'ko' ? node.nameKo : node.nameEn}
                            </span>
                            <span className="text-xs text-amber-400 font-bold">
                              Lv.{lv}/{node.maxLevel}
                            </span>
                          </div>
                          <div className="text-xs text-stone-400 mt-1">
                            {lang === 'ko' ? node.descKo : node.descEn} (
                            {formatAffixText(node.stat, node.valuePerLevel, node.isPercent, lang)} / Lv)
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!reqOk || maxed || save.souls < cost}
                          onClick={() => handleUpgradeHearth(node.id, cost, node.maxLevel)}
                          className="tower-btn-primary px-3.5 py-2 rounded text-xs font-bold shrink-0 cursor-pointer"
                        >
                          {maxed ? 'MAX' : `${cost} ${tr(lang, '영혼', 'Soul')}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: INVENTORY & RUNES (Zero-scroll compact grids on mobile + Slot Filters & Rarity Auto-Sort) */}
          {tab === 'inventory' && (() => {
            const RARITY_RANK: Record<EquipItem['rarity'], number> = {
              legendary: 4,
              rare: 3,
              magic: 2,
              common: 1,
            };
            const slotCounts: Partial<Record<EquipSlot, number>> = {};
            for (const eq of save.inventory) {
              slotCounts[eq.slot] = (slotCounts[eq.slot] || 0) + 1;
            }
            const filteredSortedBag = save.inventory
              .filter((eq) => bagSlotFilter === 'all' || eq.slot === bagSlotFilter)
              .slice()
              .sort((a, b) => {
                if (bagSortMode === 'rarity') {
                  return (
                    RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] ||
                    b.level - a.level ||
                    b.enhanceLevel - a.enhanceLevel
                  );
                }
                return (
                  b.level - a.level ||
                  RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] ||
                  b.enhanceLevel - a.enhanceLevel
                );
              });

            const pageSize = 8;
            const totalPages = Math.max(1, Math.ceil(filteredSortedBag.length / pageSize));
            const safePage = Math.min(bagPage, totalPages - 1);
            const pagedItems = filteredSortedBag.slice(safePage * pageSize, (safePage + 1) * pageSize);

            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-4">
                {/* 8 Equipped Slots */}
                <div className="lg:col-span-5 tower-panel rounded p-3 sm:p-4">
                  <div className="flex items-center justify-between mb-2 sm:mb-3">
                    <h2 className="tower-display text-sm sm:text-base font-bold text-amber-300">
                      {tr(lang, '장착 중인 장비', 'Equipped Gear')}
                    </h2>
                    <span className="text-[10px] text-stone-400 sm:hidden">
                      {tr(lang, '터치: 상세 / 빈칸: 필터', 'Tap: Info / Empty: Filter')}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-2 gap-1.5 sm:gap-2">
                    {(Object.keys(SLOT_LABELS) as EquipSlot[]).map((slot) => {
                      const eq = save.equipped[slot];
                      const rStyle = eq ? RARITY_LABELS[eq.rarity] : null;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => {
                            if (eq) {
                              setInspectItem({ item: eq, isEquipped: true });
                            } else {
                              setBagSlotFilter(slot);
                              setBagPage(0);
                            }
                          }}
                          className="p-1.5 sm:p-2.5 rounded border text-center sm:text-left min-h-[58px] sm:min-h-[68px] flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 transition cursor-pointer relative"
                          style={{
                            borderColor: rStyle ? rStyle.color + '88' : bagSlotFilter === slot ? '#f59e0b' : '#2d221b',
                            background: rStyle ? rStyle.bg : 'rgba(0,0,0,0.3)',
                          }}
                        >
                          <div
                            className="w-9 h-9 sm:w-11 sm:h-11 rounded flex items-center justify-center shrink-0 p-1 sm:p-1.5"
                            style={{
                              backgroundImage: eq
                                ? `url('/tower-assets/ui/${eq.rarity === 'legendary' ? 'EquipLegendary' : eq.rarity === 'rare' ? 'EquipRare' : eq.rarity === 'magic' ? 'EquipMagic' : 'EquipNormal'}.webp')`
                                : `url('/tower-assets/ui/EquipEmpty.webp')`,
                              backgroundSize: '100% 100%',
                            }}
                          >
                            {eq ? (
                              <TowerIcon kind="equip" iconKey={eq.iconKey} className="w-full h-full object-contain" />
                            ) : (
                              <span className="text-[8px] sm:text-[9px] text-stone-500">{SLOT_LABELS[slot][lang]}</span>
                            )}
                          </div>
                          {eq && eq.enhanceLevel > 0 && (
                            <span className="sm:hidden absolute top-0.5 right-1 text-[9px] font-black text-amber-300">
                              +{eq.enhanceLevel}
                            </span>
                          )}
                          <div className="min-w-0 w-full">
                            <div className="text-[9px] sm:text-[10px] text-stone-400 truncate">{SLOT_LABELS[slot][lang]}</div>
                            <div className="hidden sm:block">
                              {eq ? (
                                <>
                                  <div className="text-xs font-bold truncate" style={{ color: rStyle!.color }}>
                                    {eq.enhanceLevel > 0 ? `+${eq.enhanceLevel} ` : ''}
                                    {lang === 'ko' ? eq.nameKo : eq.nameEn}
                                  </div>
                                  <div className="text-[10px] text-stone-300 truncate">
                                    {formatAffixText(
                                      eq.baseStat.stat,
                                      eq.baseStat.isPercent
                                        ? eq.baseStat.value * (1 + eq.enhanceLevel * 0.05)
                                        : eq.baseStat.value * Math.pow(1.14, eq.enhanceLevel),
                                      eq.baseStat.isPercent,
                                      lang,
                                    )}
                                  </div>
                                </>
                              ) : (
                                <div className="text-xs text-stone-600">{tr(lang, '비어 있음', 'Empty')}</div>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Owned Runes */}
                  <div className="mt-2.5 sm:mt-4 flex items-center justify-between gap-2">
                    <span className="text-[11px] sm:text-xs font-bold text-amber-300 shrink-0">{tr(lang, '보유 룬', 'Runes')}</span>
                    <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
                      {RUNES.map((r) => (
                        <div
                          key={r.id}
                          className="px-1.5 sm:px-2 py-0.5 sm:py-1 rounded bg-black/50 border border-[#3d2e24] flex items-center gap-1 text-[10px] sm:text-xs shrink-0"
                        >
                          <TowerIcon kind="rune" iconKey={r.iconKey} className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain" />
                          <span style={{ color: r.color }} className="font-bold">
                            {save.runes[r.id] || 0}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bag Grid (Slot Filter Tabs + Rarity Auto-Sort + Paginated 4x2 on Mobile) */}
                <div className="lg:col-span-7 tower-panel rounded p-3 sm:p-4">
                  <div className="flex items-center justify-between gap-1.5 mb-2">
                    <h2 className="tower-display text-sm sm:text-base font-bold text-amber-300 truncate">
                      {bagSlotFilter === 'all'
                        ? tr(lang, `가방 (${save.inventory.length})`, `Bag (${save.inventory.length})`)
                        : tr(
                            lang,
                            `가방 (${filteredSortedBag.length}/${save.inventory.length})`,
                            `Bag (${filteredSortedBag.length}/${save.inventory.length})`,
                          )}
                    </h2>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid="bag-sort-btn"
                        onClick={() => {
                          towerAudio.playSfx('UI_Button');
                          setBagSortMode((m) => (m === 'rarity' ? 'level' : 'rarity'));
                          setBagPage(0);
                        }}
                        className="tower-btn-ghost px-2 sm:px-2.5 py-1.5 rounded text-[10px] sm:text-xs font-bold flex items-center gap-1 text-sky-300 cursor-pointer"
                      >
                        <ArrowUpDown className="w-3 h-3" />
                        {bagSortMode === 'rarity' ? tr(lang, '등급순', 'Grade') : tr(lang, '레벨순', 'Lv')}
                      </button>
                      <button
                        type="button"
                        onClick={handleSalvageAllLow}
                        className="tower-btn-ghost px-2 sm:px-3 py-1.5 rounded text-[10px] sm:text-xs font-bold flex items-center gap-1 text-amber-200 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3 text-red-400" />
                        {tr(lang, '일괄 분해', 'Salvage')}
                      </button>
                    </div>
                  </div>

                  {/* Equipment Slot Filter Tabs */}
                  <div data-testid="bag-slot-filters" className="flex items-center gap-1 overflow-x-auto pb-1.5 mb-2 tower-scroll">
                    <button
                      type="button"
                      onClick={() => {
                        setBagSlotFilter('all');
                        setBagPage(0);
                      }}
                      className={`px-2 py-1 rounded border text-[10px] sm:text-[11px] font-bold shrink-0 cursor-pointer transition ${
                        bagSlotFilter === 'all'
                          ? 'border-amber-400 bg-amber-900/45 text-amber-200'
                          : 'border-[#3d2e24] bg-black/40 text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      {tr(lang, '전체', 'All')} ({save.inventory.length})
                    </button>
                    {(Object.keys(SLOT_LABELS) as EquipSlot[]).map((slot) => {
                      const cnt = slotCounts[slot] || 0;
                      const active = bagSlotFilter === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => {
                            setBagSlotFilter(slot);
                            setBagPage(0);
                          }}
                          className={`px-2 py-1 rounded border text-[10px] sm:text-[11px] font-bold shrink-0 cursor-pointer transition ${
                            active
                              ? 'border-amber-400 bg-amber-900/45 text-amber-200'
                              : cnt > 0
                                ? 'border-[#3d2e24] bg-black/40 text-stone-300 hover:border-amber-700'
                                : 'border-[#251c17] bg-black/25 text-stone-600'
                          }`}
                        >
                          {SLOT_LABELS[slot][lang]}
                          {cnt > 0 ? ` ${cnt}` : ''}
                        </button>
                      );
                    })}
                  </div>

                  {filteredSortedBag.length === 0 ? (
                    <div className="py-5 sm:py-10 text-center text-xs text-stone-500">
                      {bagSlotFilter === 'all'
                        ? tr(lang, '가방이 비어 있습니다. 바벨탑을 등정하거나 상점에서 장비를 구해보세요!', 'Your bag is empty. Slay monsters in the Tower or visit the Shop!')
                        : tr(lang, `${SLOT_LABELS[bagSlotFilter][lang]} 부위 장비가 없습니다.`, `No ${SLOT_LABELS[bagSlotFilter][lang]} items in bag.`)}
                    </div>
                  ) : (
                    <>
                      {/* Mobile Paginated 4x2 Icon Grid */}
                      <div className="sm:hidden">
                        <div className="grid grid-cols-4 gap-1.5">
                          {pagedItems.map((eq) => {
                            const rStyle = RARITY_LABELS[eq.rarity];
                            return (
                              <button
                                key={eq.uid}
                                type="button"
                                onClick={() => setInspectItem({ item: eq, isEquipped: false })}
                                className="p-1.5 rounded border flex flex-col items-center gap-0.5 min-h-[60px] cursor-pointer relative"
                                style={{ borderColor: rStyle.color + '88', background: rStyle.bg }}
                              >
                                <div
                                  className="w-9 h-9 rounded flex items-center justify-center p-1"
                                  style={{
                                    backgroundImage: `url('/tower-assets/ui/${eq.rarity === 'legendary' ? 'EquipLegendary' : eq.rarity === 'rare' ? 'EquipRare' : eq.rarity === 'magic' ? 'EquipMagic' : 'EquipNormal'}.webp')`,
                                    backgroundSize: '100% 100%',
                                  }}
                                >
                                  <TowerIcon kind="equip" iconKey={eq.iconKey} className="w-full h-full object-contain" />
                                </div>
                                <span className="text-[9px] font-bold truncate w-full text-center" style={{ color: rStyle.color }}>
                                  {RARITY_LABELS[eq.rarity][lang]} · {eq.level}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        {totalPages > 1 && (
                          <div className="mt-2 flex items-center justify-center gap-3 text-xs">
                            <button
                              type="button"
                              disabled={safePage <= 0}
                              onClick={() => setBagPage((p) => Math.max(0, p - 1))}
                              className="tower-btn-ghost w-8 h-8 rounded flex items-center justify-center cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <span className="text-stone-300 font-bold">
                              {safePage + 1} / {totalPages}
                            </span>
                            <button
                              type="button"
                              disabled={safePage >= totalPages - 1}
                              onClick={() => setBagPage((p) => Math.min(totalPages - 1, p + 1))}
                              className="tower-btn-ghost w-8 h-8 rounded flex items-center justify-center cursor-pointer"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Desktop Full Grid */}
                      <div className="hidden sm:grid sm:grid-cols-2 gap-2 max-h-[430px] overflow-y-auto tower-scroll pr-1">
                        {filteredSortedBag.map((eq) => {
                          const rStyle = RARITY_LABELS[eq.rarity];
                          return (
                            <button
                              key={eq.uid}
                              type="button"
                              onClick={() => setInspectItem({ item: eq, isEquipped: false })}
                              className="p-2.5 rounded border text-left flex items-center gap-2.5 hover:brightness-110 transition cursor-pointer"
                              style={{ borderColor: rStyle.color + '88', background: rStyle.bg }}
                            >
                              <div
                                className="w-11 h-11 rounded flex items-center justify-center shrink-0 p-1.5"
                                style={{
                                  backgroundImage: `url('/tower-assets/ui/${eq.rarity === 'legendary' ? 'EquipLegendary' : eq.rarity === 'rare' ? 'EquipRare' : eq.rarity === 'magic' ? 'EquipMagic' : 'EquipNormal'}.webp')`,
                                  backgroundSize: '100% 100%',
                                }}
                              >
                                <TowerIcon kind="equip" iconKey={eq.iconKey} className="w-full h-full object-contain" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold truncate" style={{ color: rStyle.color }}>
                                  [{RARITY_LABELS[eq.rarity][lang]}]{' '}
                                  {eq.enhanceLevel > 0 ? `+${eq.enhanceLevel} ` : ''}
                                  {lang === 'ko' ? eq.nameKo : eq.nameEn}
                                </div>
                                <div className="text-[11px] text-stone-300 truncate">
                                  Lv.{eq.level} · {SLOT_LABELS[eq.slot][lang]} ·{' '}
                                  {formatAffixText(
                                    eq.baseStat.stat,
                                    eq.baseStat.isPercent
                                      ? eq.baseStat.value * (1 + eq.enhanceLevel * 0.05)
                                      : eq.baseStat.value * Math.pow(1.14, eq.enhanceLevel),
                                    eq.baseStat.isPercent,
                                    lang,
                                  )}
                                </div>
                                {eq.sockets > 0 && (
                                  <div className="text-[10px] text-purple-300 truncate">
                                    {tr(lang, '소켓', 'Sockets')}: {eq.socketedRunes.length}/{eq.sockets}
                                    {(() => {
                                      const rw = findActiveRuneword(eq.socketedRunes);
                                      return rw ? (
                                        <span className="ml-1.5 text-amber-300 font-bold">
                                          ✦ {lang === 'ko' ? rw.nameKo : rw.nameEn}
                                        </span>
                                      ) : null;
                                    })()}
                                  </div>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          {/* TAB 4: ALTAR (2x4 Zero-Scroll Grid on Mobile + ? Popup) */}
          {tab === 'altar' && (
            <div className="tower-panel rounded p-3 sm:p-4 relative overflow-hidden">
              <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative w-11 h-11 sm:w-16 sm:h-16 rounded border border-amber-700/60 bg-black/60 flex items-center justify-center shrink-0 overflow-hidden">
                    <img src="/tower-assets/scenes/carpet_altar.webp" alt="" className="absolute bottom-0 w-full opacity-75" />
                    <img src="/tower-assets/scenes/altar_statue.webp" alt="" className="relative z-10 h-9 sm:h-14 object-contain" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="tower-display text-sm sm:text-lg font-bold text-amber-300 truncate">
                      {tr(lang, '고대의 제단', 'Altar of Babel')}
                    </h2>
                    <p className="hidden sm:block text-xs text-stone-400">
                      {tr(lang, '골드를 봉헌하여 모든 영웅에게 적용되는 영구 능력치를 강화합니다.', 'Offer Gold to permanently empower all heroes.')}
                    </p>
                    <p className="sm:hidden text-[10px] text-stone-400 truncate">
                      {tr(lang, '영구 능력치 강화 (? 설명)', 'Permanent buffs (? info)')}
                    </p>
                  </div>
                </div>
                <div className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded bg-black/50 border border-amber-700/50 text-[11px] sm:text-xs font-bold text-amber-300 shrink-0">
                  {tr(lang, '골드', 'Gold')}: {save.gold.toLocaleString()}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                {ALTAR_UPGRADES.map((u) => {
                  const lv = save.altarLevels[u.id] || 0;
                  const maxed = lv >= u.maxLevel;
                  const cost = getAltarUpgradeCost(u, lv);
                  return (
                    <div
                      key={u.id}
                      className="p-2 sm:p-3 rounded border border-[#3d2e24] bg-black/40 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <div className="min-w-0 flex items-center gap-1.5">
                            <span className="text-xs sm:text-sm font-bold text-amber-200 truncate">{lang === 'ko' ? u.nameKo : u.nameEn}</span>
                            <span className="text-[10px] sm:text-xs font-bold text-amber-400 shrink-0">
                              Lv.{lv}/{u.maxLevel}
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label={tr(lang, `${u.nameKo} 설명`, `Info for ${u.nameEn}`)}
                            onClick={() => setAltarInfoId(u.id)}
                            className="sm:hidden text-amber-300/80 hover:text-amber-200 p-1 shrink-0 cursor-pointer"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="hidden sm:block text-xs text-stone-400 mt-0.5">
                          {lang === 'ko' ? u.descKo : u.descEn} ({formatAffixText(u.stat, u.perLevel * lv, u.isPercent, lang)})
                        </div>
                        <div className="mt-1 sm:mt-1.5 h-1.5 w-full bg-stone-900 rounded overflow-hidden">
                          <div
                            className="h-full bg-amber-500"
                            style={{ width: `${(lv / u.maxLevel) * 100}%` }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={maxed || save.gold < cost}
                        onClick={() => handleUpgradeAltar(u.id)}
                        className="tower-btn-primary w-full sm:w-auto px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded text-[11px] sm:text-xs font-bold shrink-0 cursor-pointer"
                      >
                        {maxed ? 'MAX' : `${cost.toLocaleString()} G`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: SHOP & BLACKSMITH (2x2 Zero-Scroll Grid on Mobile + ? Popup) */}
          {tab === 'shop' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-4">
              <div className="lg:col-span-8 tower-panel rounded p-3 sm:p-4">
                <div className="flex items-center justify-between mb-2 sm:mb-3">
                  <h2 className="tower-display text-sm sm:text-lg font-bold text-amber-300">
                    {tr(lang, '방랑 상인의 장비 상점', 'Traveling Merchant')}
                  </h2>
                  <button
                    type="button"
                    onClick={handleRefreshShop}
                    className="tower-btn-ghost px-2.5 sm:px-3 py-1.5 sm:py-2 rounded text-[11px] sm:text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                    {tr(lang, '새로고침 (120G)', 'Refresh (120G)')}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                  {save.shopItems.slice(0, 4).map((item) => {
                    const rStyle = RARITY_LABELS[item.rarity];
                    const price = item.sellValue * 3;
                    return (
                      <div
                        key={item.uid}
                        className="p-2 sm:p-3 rounded border flex flex-col justify-between gap-2 sm:gap-3"
                        style={{ borderColor: rStyle.color + '88', background: rStyle.bg }}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded bg-black/60 border border-stone-700/60 flex items-center justify-center p-1 shrink-0">
                                <TowerIcon kind="equip" iconKey={item.iconKey} className="w-full h-full object-contain" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[11px] sm:text-xs font-bold truncate" style={{ color: rStyle.color }}>
                                  {lang === 'ko' ? item.nameKo : item.nameEn}
                                </div>
                                <div className="text-[10px] sm:text-[11px] text-stone-300 truncate">
                                  {formatAffixText(item.baseStat.stat, item.baseStat.value, item.baseStat.isPercent, lang)}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label={tr(lang, `${item.nameKo} 상세`, `Inspect ${item.nameEn}`)}
                              onClick={() => setShopInspectItem(item)}
                              className="sm:hidden text-amber-300/80 hover:text-amber-200 p-0.5 shrink-0 cursor-pointer"
                            >
                              <HelpCircle className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="hidden sm:block mt-1">
                            {item.affixes.map((af, idx) => (
                              <div key={idx} className="text-[10px] text-sky-300">
                                {formatAffixText(af.stat, af.value, af.isPercent, lang)}
                              </div>
                            ))}
                            {item.legendaryPower && (
                              <div className="text-[10px] text-orange-300 mt-1">
                                ★ {lang === 'ko' ? item.legendaryPower.descKo : item.legendaryPower.descEn}
                              </div>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={save.gold < price}
                          onClick={() => handleBuyShopItem(item)}
                          className="tower-btn-primary w-full py-1.5 sm:py-2 rounded text-[11px] sm:text-xs font-bold cursor-pointer"
                        >
                          {tr(lang, '구매', 'Buy')} · {price.toLocaleString()} G
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-4 tower-panel-gold rounded p-3 sm:p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <TowerIcon kind="ui" iconKey="BlackSmith" className="w-8 h-8 sm:w-10 sm:h-10 object-contain shrink-0" />
                      <div className="min-w-0">
                        <h3 className="tower-display text-sm sm:text-base font-bold text-amber-300 truncate">
                          {tr(lang, '고대 유물 도박 상자', 'Ancient Mystery Chest')}
                        </h3>
                        <p className="text-[10px] sm:text-[11px] text-stone-400 truncate">
                          {tr(lang, '레어 또는 전설 100% 보장', 'Guaranteed Rare or Legendary')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={tr(lang, '도박 상자 설명', 'Mystery chest info')}
                      onClick={() => setChestInfoOpen(true)}
                      className="sm:hidden tower-btn-ghost w-8 h-8 rounded flex items-center justify-center text-amber-300 shrink-0 cursor-pointer"
                    >
                      <HelpCircle className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="hidden sm:block text-xs text-stone-300 leading-relaxed mt-2">
                    {tr(
                      lang,
                      '28% 확률로 강력한 고유 효과를 지닌 전설(Legendary) 장비가 출현합니다. 장비 강화 및 룬 장착은 [장비·룬] 탭에서 진행할 수 있습니다.',
                      '28% chance to roll a build-defining Legendary item! You can also enhance gear and socket runes in the Gear tab.',
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={save.gold < 450}
                  onClick={handleGambleChest}
                  className="tower-btn-primary w-full py-2.5 sm:py-3.5 rounded font-bold text-xs sm:text-sm mt-2.5 sm:mt-4 cursor-pointer"
                >
                  {tr(lang, '신비의 상자 개봉 (450G)', 'Open Mystery Chest (450G)')}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Mobile Bottom Nav (shrink-0 inside flex layout so main never overlaps or scrolls unnecessarily) */}
      <nav className="sm:hidden shrink-0 z-30 border-t border-[#3d2e24] bg-[#120d10]/98 grid grid-cols-5">
        {navItems.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => {
              towerAudio.playSfx('UI_Button');
              setTab(n.id);
            }}
            className={`py-2 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer ${
              tab === n.id ? 'text-amber-300 bg-amber-950/30' : 'text-stone-400'
            }`}
          >
            {n.icon}
            <span>{lang === 'ko' ? n.labelKo : n.labelEn}</span>
          </button>
        ))}
      </nav>

      {/* Mobile Info & Hearth Popups */}
      {portalDetailOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setPortalDetailOpen(false)}>
          <div className="tower-panel-gold rounded w-full max-w-sm p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-black text-amber-200">{lang === 'ko' ? selectedFloorDef.nameKo : selectedFloorDef.nameEn}</h3>
              <button type="button" onClick={() => setPortalDetailOpen(false)} className="tower-btn-ghost w-8 h-8 rounded flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-stone-300 leading-relaxed space-y-2">
              {selectedFloorDef.boss ? (
                <p>
                  <strong className="text-red-300">{lang === 'ko' ? selectedFloorDef.boss.nameKo : selectedFloorDef.boss.nameEn}</strong> —{' '}
                  {lang === 'ko' ? selectedFloorDef.boss.titleKo : selectedFloorDef.boss.titleEn}
                </p>
              ) : (
                <p>
                  {tr(
                    lang,
                    `${selectedFloorDef.durationSec}초 동안 악마의 공세를 버텨내고 정예 몬스터를 처치해 다음 층 관문을 여십시오.`,
                    `Survive the demonic onslaught for ${selectedFloorDef.durationSec}s and slay elites to open the portal upward.`,
                  )}
                </p>
              )}
              <p className="text-rose-300">
                {tr(
                  lang,
                  '카오스 던전은 12층(악몽의 군주) 클리어 시 해금되는 고밀도 전설 파밍 모드입니다.',
                  'Chaos Dungeon unlocks after clearing Floor 12 (Lord of Nightmares).',
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {heroStatsOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setHeroStatsOpen(false)}>
          <div className="tower-panel-gold rounded w-full max-w-sm p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-black text-amber-200">{tr(lang, '영웅 상세 능력치', 'Hero Attributes')}</h3>
              <button type="button" onClick={() => setHeroStatsOpen(false)} className="tower-btn-ghost w-8 h-8 rounded flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '생명력', 'Max HP')}</span><strong>{stats.maxHp}</strong></div>
              <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '마나', 'Max MP')}</span><strong>{stats.maxMp}</strong></div>
              <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '공격력', 'Attack')}</span><strong className="text-amber-300">{stats.attackPower}</strong></div>
              <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '공격 속도', 'Atk Spd')}</span><strong>+{stats.attackSpeedPct}%</strong></div>
              <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '치명타 확률', 'Crit %')}</span><strong>{stats.critChance}%</strong></div>
              <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '치명타 피해', 'Crit Dmg')}</span><strong>{stats.critDamage}%</strong></div>
              <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '방어력', 'Armor')}</span><strong>{stats.armor}</strong></div>
              <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '이동 속도', 'Speed')}</span><strong>{stats.moveSpeed}</strong></div>
              <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '쿨타임 감소', 'CDR')}</span><strong>{stats.cooldownReduction}%</strong></div>
              <div className="flex justify-between"><span className="text-stone-400">{tr(lang, '생명력 흡수', 'Lifesteal')}</span><strong>{stats.lifesteal}%</strong></div>
            </div>
          </div>
        </div>
      )}

      {hearthPopupOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3" onClick={() => setHearthPopupOpen(false)}>
          <div className="tower-panel-gold rounded w-full max-w-md p-3.5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-400" />
                <h3 className="text-sm font-black text-amber-200">{tr(lang, '영혼의 벽난로', 'Soul Hearth')}</h3>
                <span className="px-2 py-0.5 rounded bg-purple-950/60 border border-purple-700/60 text-[11px] font-bold text-purple-200">
                  {save.souls}
                </span>
              </div>
              <button type="button" onClick={() => setHearthPopupOpen(false)} className="tower-btn-ghost w-8 h-8 rounded flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {heroDef.hearthNodes.map((node) => {
                const lv = save.hearthLevels[save.selectedHero]?.[node.id] || 0;
                const reqOk = !node.requires || (save.hearthLevels[save.selectedHero]?.[node.requires] || 0) > 0;
                const maxed = lv >= node.maxLevel;
                const cost = node.costBase + lv * Math.round(node.costBase * 0.6);
                return (
                  <div
                    key={node.id}
                    className={`p-2.5 rounded border flex items-center justify-between gap-2 ${
                      reqOk ? 'border-[#4a3728] bg-black/45' : 'border-[#251b15] bg-black/20 opacity-60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] px-1 py-0.5 rounded bg-amber-900/50 text-amber-300 font-bold">T{node.tier}</span>
                        <span className="text-xs font-bold text-amber-100 truncate">{lang === 'ko' ? node.nameKo : node.nameEn}</span>
                        <span className="text-[11px] text-amber-400 font-bold shrink-0">Lv.{lv}/{node.maxLevel}</span>
                      </div>
                      <div className="text-[10px] text-stone-400 mt-0.5 truncate">
                        {formatAffixText(node.stat, node.valuePerLevel, node.isPercent, lang)} / Lv
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!reqOk || maxed || save.souls < cost}
                      onClick={() => handleUpgradeHearth(node.id, cost, node.maxLevel)}
                      className="tower-btn-primary px-3 py-1.5 rounded text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      {maxed ? 'MAX' : `${cost} ${tr(lang, '영혼', 'Soul')}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {altarInfoId && (() => {
        const u = ALTAR_UPGRADES.find((a) => a.id === altarInfoId);
        if (!u) return null;
        const lv = save.altarLevels[u.id] || 0;
        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setAltarInfoId(null)}>
            <div className="tower-panel-gold rounded w-full max-w-sm p-4" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-black text-amber-200">{lang === 'ko' ? u.nameKo : u.nameEn} (Lv.{lv}/{u.maxLevel})</h3>
                <button type="button" onClick={() => setAltarInfoId(null)} className="tower-btn-ghost w-8 h-8 rounded flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">{lang === 'ko' ? u.descKo : u.descEn}</p>
              <div className="mt-2 p-2 rounded bg-black/45 border border-[#32251d] text-xs text-amber-300 font-bold">
                {tr(lang, '현재 누적 효과', 'Current Bonus')}: {formatAffixText(u.stat, u.perLevel * lv, u.isPercent, lang)}
              </div>
            </div>
          </div>
        );
      })()}

      {shopInspectItem && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setShopInspectItem(null)}>
          <div className="tower-panel-gold rounded w-full max-w-sm p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-2.5">
                <div className="w-11 h-11 rounded bg-black/60 border border-stone-700 p-1.5 flex items-center justify-center">
                  <TowerIcon kind="equip" iconKey={shopInspectItem.iconKey} className="w-full h-full object-contain" />
                </div>
                <div>
                  <div className="text-[10px] text-stone-400">
                    {RARITY_LABELS[shopInspectItem.rarity][lang]} · {SLOT_LABELS[shopInspectItem.slot][lang]} · Lv.{shopInspectItem.level}
                  </div>
                  <h3 className="text-sm font-black" style={{ color: RARITY_LABELS[shopInspectItem.rarity].color }}>
                    {lang === 'ko' ? shopInspectItem.nameKo : shopInspectItem.nameEn}
                  </h3>
                </div>
              </div>
              <button type="button" onClick={() => setShopInspectItem(null)} className="tower-btn-ghost w-8 h-8 rounded flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2.5 rounded bg-black/45 border border-[#32251d] space-y-1 text-xs">
              <div className="font-bold text-amber-200">
                {formatAffixText(shopInspectItem.baseStat.stat, shopInspectItem.baseStat.value, shopInspectItem.baseStat.isPercent, lang)}
              </div>
              {shopInspectItem.affixes.map((af, idx) => (
                <div key={idx} className="text-sky-300">• {formatAffixText(af.stat, af.value, af.isPercent, lang)}</div>
              ))}
              {shopInspectItem.legendaryPower && (
                <div className="pt-1 border-t border-orange-900/50 text-orange-300 font-bold">
                  ★ {lang === 'ko' ? shopInspectItem.legendaryPower.descKo : shopInspectItem.legendaryPower.descEn}
                </div>
              )}
            </div>
            <button
              type="button"
              disabled={save.gold < shopInspectItem.sellValue * 3}
              onClick={() => {
                handleBuyShopItem(shopInspectItem);
                setShopInspectItem(null);
              }}
              className="tower-btn-primary w-full mt-3 py-2.5 rounded text-xs font-bold cursor-pointer"
            >
              {tr(lang, '구매', 'Buy')} · {(shopInspectItem.sellValue * 3).toLocaleString()} G
            </button>
          </div>
        </div>
      )}

      {chestInfoOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setChestInfoOpen(false)}>
          <div className="tower-panel-gold rounded w-full max-w-sm p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-black text-amber-200">{tr(lang, '고대 유물 도박 상자', 'Ancient Mystery Chest')}</h3>
              <button type="button" onClick={() => setChestInfoOpen(false)} className="tower-btn-ghost w-8 h-8 rounded flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              {tr(
                lang,
                '28% 확률로 강력한 고유 효과를 지닌 전설(Legendary) 장비가 출현합니다. 장비 강화 및 룬 장착은 [장비·룬] 탭에서 진행할 수 있습니다.',
                '28% chance to roll a build-defining Legendary item! You can also enhance gear and socket runes in the Gear tab.',
              )}
            </p>
          </div>
        </div>
      )}

      {/* Item Inspector Modal */}
      {inspectItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setInspectItem(null)}
        >
          <div
            className="tower-panel-gold rounded w-full max-w-md p-4 max-h-[88dvh] overflow-y-auto tower-scroll"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded bg-black/65 border border-stone-700 flex items-center justify-center p-1.5">
                  <TowerIcon kind="equip" iconKey={inspectItem.item.iconKey} className="w-full h-full object-contain" />
                </div>
                <div>
                  <div className="text-xs text-stone-400">
                    {RARITY_LABELS[inspectItem.item.rarity][lang]} · {SLOT_LABELS[inspectItem.item.slot][lang]} · Lv.{inspectItem.item.level}
                  </div>
                  <h3 className="text-base font-black" style={{ color: RARITY_LABELS[inspectItem.item.rarity].color }}>
                    {inspectItem.item.enhanceLevel > 0 ? `+${inspectItem.item.enhanceLevel} ` : ''}
                    {lang === 'ko' ? inspectItem.item.nameKo : inspectItem.item.nameEn}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectItem(null)}
                className="tower-btn-ghost px-2.5 py-1 rounded text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="mt-3 p-3 rounded bg-black/45 border border-[#32251d] space-y-1.5 text-xs">
              <div className="font-bold text-amber-200">
                {formatAffixText(
                  inspectItem.item.baseStat.stat,
                  inspectItem.item.baseStat.isPercent
                    ? inspectItem.item.baseStat.value * (1 + inspectItem.item.enhanceLevel * 0.05)
                    : inspectItem.item.baseStat.value * Math.pow(1.14, inspectItem.item.enhanceLevel),
                  inspectItem.item.baseStat.isPercent,
                  lang,
                )}
              </div>
              {inspectItem.item.affixes.map((af, idx) => (
                <div key={idx} className="text-sky-300">
                  • {formatAffixText(af.stat, af.isPercent ? af.value : af.value * (1 + inspectItem.item.enhanceLevel * 0.06), af.isPercent, lang)}
                </div>
              ))}
              {inspectItem.item.legendaryPower && (
                <div className="pt-1.5 border-t border-orange-900/50 text-orange-300 font-bold">
                  ★ {lang === 'ko' ? inspectItem.item.legendaryPower.descKo : inspectItem.item.legendaryPower.descEn}
                </div>
              )}
            </div>

            {/* Sockets & Runes */}
            {inspectItem.item.sockets > 0 && (
              <div className="mt-3 p-3 rounded bg-black/40 border border-purple-900/40">
                <div className="text-xs font-bold text-purple-300 mb-2">
                  {tr(lang, '룬 소켓', 'Rune Sockets')} ({inspectItem.item.socketedRunes.length}/{inspectItem.item.sockets})
                </div>
                {(() => {
                  const activeRw = findActiveRuneword(inspectItem.item.socketedRunes);
                  if (!activeRw) return null;
                  return (
                    <div className="mb-2 px-2.5 py-1.5 rounded bg-amber-950/60 border border-amber-500/60 text-xs">
                      <div className="font-black text-amber-300">
                        ✦ {tr(lang, '룬워드 발동', 'Runeword Active')}: {lang === 'ko' ? activeRw.nameKo : activeRw.nameEn}
                      </div>
                      <div className="text-[11px] text-amber-100 mt-0.5">
                        {lang === 'ko' ? activeRw.descKo : activeRw.descEn}
                      </div>
                    </div>
                  );
                })()}
                <div className="flex flex-wrap gap-2 mb-2">
                  {inspectItem.item.socketedRunes.map((rid, i) => {
                    const r = getRuneDef(rid);
                    return (
                      <span key={i} className="px-2 py-1 rounded bg-purple-950/50 border border-purple-700/50 text-[11px] flex items-center gap-1">
                        <TowerIcon kind="rune" iconKey={r.iconKey} className="w-3.5 h-3.5" />
                        {lang === 'ko' ? r.descKo : r.descEn}
                      </span>
                    );
                  })}
                </div>
                {inspectItem.item.socketedRunes.length < inspectItem.item.sockets && (
                  <div className="flex flex-wrap gap-1.5">
                    {RUNES.filter((r) => (save.runes[r.id] || 0) > 0).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handleSocketRune(inspectItem.item, inspectItem.isEquipped, r.id)}
                        className="tower-btn-ghost px-2 py-1 rounded text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <TowerIcon kind="rune" iconKey={r.iconKey} className="w-3.5 h-3.5" />
                        <span>+{lang === 'ko' ? r.nameKo : r.nameEn}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="mt-4 flex flex-wrap gap-2">
              {inspectItem.isEquipped ? (
                <button
                  type="button"
                  onClick={() => handleUnequipSlot(inspectItem.item.slot)}
                  className="tower-btn-ghost flex-1 py-2.5 rounded text-xs font-bold cursor-pointer"
                >
                  {tr(lang, '장착 해제', 'Unequip')}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleEquipItem(inspectItem.item)}
                    className="tower-btn-primary flex-1 py-2.5 rounded text-xs font-bold cursor-pointer"
                  >
                    {tr(lang, '장착하기', 'Equip')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSalvageItem(inspectItem.item)}
                    className="tower-btn-ghost px-3.5 py-2.5 rounded text-xs font-bold text-red-300 cursor-pointer"
                  >
                    {tr(lang, `분해 (+${inspectItem.item.sellValue}G)`, `Salvage (+${inspectItem.item.sellValue}G)`)}
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={inspectItem.item.enhanceLevel >= 10}
                onClick={() => handleEnhanceItem(inspectItem.item, inspectItem.isEquipped)}
                className="tower-btn-ghost w-full py-2.5 rounded text-xs font-bold text-amber-300 border-amber-700/60 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Hammer className="w-3.5 h-3.5" />
                {inspectItem.item.enhanceLevel >= 10
                  ? tr(lang, '최대 강화 도달 (+10)', 'Max Enhanced (+10)')
                  : tr(
                      lang,
                      `대장간 강화 (+${inspectItem.item.enhanceLevel + 1}) · ${Math.round(90 * Math.pow(1.42, inspectItem.item.enhanceLevel))}G + ${2 + inspectItem.item.enhanceLevel * 2}가루`,
                      `Enhance (+${inspectItem.item.enhanceLevel + 1}) · ${Math.round(90 * Math.pow(1.42, inspectItem.item.enhanceLevel))}G + ${2 + inspectItem.item.enhanceLevel * 2} Dust`,
                    )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AUTO-PLAY CAMP UPGRADE PIT-STOP MODAL */}
      {autoPitStop && (
        <div data-testid="auto-pitstop-modal" className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3">
          <div className="tower-panel-gold rounded w-full max-w-md p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded bg-emerald-950/80 border border-emerald-500/60 flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5 text-emerald-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-black text-emerald-300 uppercase tracking-wider truncate">
                    {tr(lang, 'AUTO 야영지 자동 정비', 'AUTO Camp Upgrades')}
                  </div>
                  <div className="text-sm font-black text-amber-100 truncate">
                    {autoPitStop.nextIsChaos
                      ? tr(
                          lang,
                          `다음 출격: 카오스 던전 Lv.${autoPitStop.nextNum}${autoPitStop.isRetry ? ' (재도전)' : ''}`,
                          `Next: Chaos Dungeon Lv.${autoPitStop.nextNum}${autoPitStop.isRetry ? ' (Retry)' : ''}`,
                        )
                      : tr(
                          lang,
                          `다음 출격: 바벨탑 ${autoPitStop.nextNum}층${autoPitStop.isRetry ? ' (재도전)' : ''}`,
                          `Next: Floor ${autoPitStop.nextNum}${autoPitStop.isRetry ? ' (Retry)' : ''}`,
                        )}
                  </div>
                </div>
              </div>
              <div className="px-2.5 py-1 rounded bg-emerald-950/70 border border-emerald-500/50 text-xs font-black text-emerald-200 tabular-nums shrink-0">
                {(pitStopRemainMs / 1000).toFixed(1)}s
              </div>
            </div>

            <div className="h-1.5 w-full bg-black/70 rounded overflow-hidden border border-emerald-900/60">
              <div
                className="h-full bg-emerald-400 transition-all duration-100"
                style={{ width: `${Math.max(0, Math.min(100, (pitStopRemainMs / 2200) * 100))}%` }}
              />
            </div>

            {/* Combat Power Delta */}
            <div className="p-2.5 rounded bg-black/50 border border-amber-800/40 flex items-center justify-between text-xs">
              <span className="text-stone-300 font-bold">{tr(lang, '전투력 변화', 'Combat Power')}</span>
              <div className="font-black tabular-nums">
                <span className="text-stone-400">{autoPitStop.report.powerBefore.toLocaleString()}</span>
                <span className="mx-1.5 text-amber-400">→</span>
                <span className={autoPitStop.report.powerAfter > autoPitStop.report.powerBefore ? 'text-emerald-300' : 'text-amber-200'}>
                  {autoPitStop.report.powerAfter.toLocaleString()}
                </span>
                {autoPitStop.report.powerAfter > autoPitStop.report.powerBefore && (
                  <span className="ml-1.5 text-[11px] text-emerald-400">
                    (+{(autoPitStop.report.powerAfter - autoPitStop.report.powerBefore).toLocaleString()})
                  </span>
                )}
              </div>
            </div>

            {/* Upgrade Summary Grid */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded bg-black/45 border border-[#32251d] flex items-center justify-between">
                <span className="text-stone-400">{tr(lang, '장비 교체', 'Equipped')}</span>
                <span className="font-black text-amber-200">+{autoPitStop.report.equippedCount}</span>
              </div>
              <div className="p-2 rounded bg-black/45 border border-[#32251d] flex items-center justify-between">
                <span className="text-stone-400">{tr(lang, '하위 분해', 'Salvaged')}</span>
                <span className="font-black text-sky-300">+{autoPitStop.report.salvagedCount}</span>
              </div>
              <div className="p-2 rounded bg-black/45 border border-[#32251d] flex items-center justify-between">
                <span className="text-stone-400">{tr(lang, '대장간 강화', 'Enhanced')}</span>
                <span className="font-black text-orange-300">+{autoPitStop.report.enhancedCount}</span>
              </div>
              <div className="p-2 rounded bg-black/45 border border-[#32251d] flex items-center justify-between">
                <span className="text-stone-400">{tr(lang, '제단·룬 장착', 'Altar / Runes')}</span>
                <span className="font-black text-purple-300">
                  +{autoPitStop.report.altarUpgrades} / +{autoPitStop.report.runesSocketed}
                </span>
              </div>
            </div>

            {autoPitStop.report.runewordsActivated.length > 0 && (
              <div className="p-2 rounded bg-amber-950/60 border border-amber-500/60 text-xs text-amber-200 font-bold">
                ✦ {tr(lang, '룬워드 발동', 'Runeword Activated')}:{' '}
                {autoPitStop.report.runewordsActivated
                  .map((rwId) => {
                    const def = RUNEWORD_SETS.find((r) => r.id === rwId);
                    return def ? (lang === 'ko' ? def.nameKo : def.nameEn) : rwId;
                  })
                  .join(', ')}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onCancelAutoPitStop}
                className="tower-btn-ghost flex-1 min-h-[44px] py-2.5 rounded text-xs font-bold cursor-pointer"
              >
                {tr(lang, '야영지에 머무르기', 'Stay in Camp')}
              </button>
              <button
                type="button"
                onClick={onLaunchFromPitStop}
                className="tower-btn-primary flex-1 min-h-[44px] py-2.5 rounded text-xs font-bold cursor-pointer"
              >
                {tr(lang, '지금 출격', 'Launch Now')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
