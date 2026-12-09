import React, { useEffect, useState } from 'react';
import { Check, CreditCard, Crown, Flame, Gift, ShieldCheck, Sparkles, Store } from 'lucide-react';
import { RedModalCloseButton } from './RedModalCloseButton';
import { QuestChestArt, QuestItemArt } from './QuestItemArt';
import {
  CHECKOUT_COUNTRIES,
  KADAN_SKIN_PACKAGES,
  QUEST_CHEST_PACKAGES,
  QUEST_SUPPLY_PACKAGES,
  consumePendingQuestChest,
  getEquippedKadanSkin,
  getOwnedKadanSkins,
  getPendingQuestChests,
  isHsGameAdRemoved,
  openGameCheckoutPopup,
  setEquippedKadanSkin,
  type CheckoutPopupMethod,
  type GameShopPackage,
  type KadanSkinId,
  type PaidQuestChestTier,
} from '../../hearthstone/paymentGateway';
import {
  EQUIP_SLOT_LABELS,
  MYTHIC_EFFECT_DEFS,
  QUEST_CHEST_ODDS,
  RARITY_COLORS,
  computeEquipmentPower,
  formatStatLabel,
  rollSupplyChestItems,
} from '../rpgData';
import type { QuestEquipItem, QuestLang } from '../types';

export interface QuestSupplyShopModalProps {
  lang: QuestLang;
  heroLevel?: number;
  onClose: () => void;
  onSkinOrPurchaseChanged?: () => void;
  onGrantChestItems?: (items: QuestEquipItem[]) => void;
}

const SKIN_PREVIEW_BADGES: Record<string, { emoji: string; accent: string; subKo: string; subEn: string }> = {
  ad_removal: {
    emoji: '🛡️',
    accent: 'border-emerald-400/70 bg-emerald-950/60 text-emerald-200',
    subKo: '광고 영구 제거',
    subEn: 'No Ads Forever',
  },
  skin_santa: {
    emoji: '🎅',
    accent: 'border-rose-400/70 bg-rose-950/60 text-rose-200',
    subKo: '산타 모자 · 눈꽃 오라',
    subEn: 'Santa Hat · Snow Aura',
  },
  skin_alexander: {
    emoji: '👑',
    accent: 'border-amber-400/70 bg-amber-950/60 text-amber-200',
    subKo: '알렉산더 갑주 · 황금 왕관',
    subEn: 'Alexander Armor · Royal Crown',
  },
  skin_panda: {
    emoji: '🐼',
    accent: 'border-emerald-300/70 bg-teal-950/60 text-teal-100',
    subKo: '팬더 후드 · 대나무 오라',
    subEn: 'Panda Hood · Bamboo Aura',
  },
};

const CHEST_THEME: Record<
  PaidQuestChestTier,
  {
    cardBg: string;
    border: string;
    selectedRing: string;
    badgeBg: string;
    titleColor: string;
    tagKo: string;
    tagEn: string;
  }
> = {
  bronze: {
    cardBg: 'bg-gradient-to-b from-[#3b2213] via-[#24150c] to-[#170d08]',
    border: 'border-amber-700/80',
    selectedRing: 'border-amber-300 ring-2 ring-amber-400/70 shadow-[0_0_24px_rgba(217,119,6,0.45)]',
    badgeBg: 'bg-amber-900/90 text-amber-200 border-amber-500/50',
    titleColor: 'text-amber-200',
    tagKo: '장비 3개 · 전설/신화 찬스',
    tagEn: '3 Gear · Legendary/Mythic Chance',
  },
  silver: {
    cardBg: 'bg-gradient-to-b from-[#253142] via-[#17202c] to-[#0f141c]',
    border: 'border-slate-400/80',
    selectedRing: 'border-sky-300 ring-2 ring-sky-400/70 shadow-[0_0_26px_rgba(56,189,248,0.45)]',
    badgeBg: 'bg-sky-900/90 text-sky-100 border-sky-400/60',
    titleColor: 'text-sky-100',
    tagKo: '장비 5개 · 희귀 1개 확정',
    tagEn: '5 Gear · 1+ Rare Guaranteed',
  },
  gold: {
    cardBg: 'bg-gradient-to-b from-[#4d2f0c] via-[#2e1a07] to-[#1a0d04]',
    border: 'border-yellow-400/90',
    selectedRing: 'border-yellow-200 ring-2 ring-yellow-300 shadow-[0_0_32px_rgba(250,204,21,0.62)]',
    badgeBg: 'bg-gradient-to-r from-yellow-400 to-amber-500 text-stone-950 border-yellow-200',
    titleColor: 'text-yellow-200',
    tagKo: '장비 8개 · 전설 확정 · 신화 8%',
    tagEn: '8 Gear · 1+ Legendary · 8% Mythic',
  },
};

export const QuestSupplyShopModal: React.FC<QuestSupplyShopModalProps> = ({
  lang,
  heroLevel = 1,
  onClose,
  onSkinOrPurchaseChanged,
  onGrantChestItems,
}) => {
  const isKo = lang === 'ko';
  const [shopTab, setShopTab] = useState<'CHESTS' | 'SKINS'>('CHESTS');
  const [adRemoved, setAdRemoved] = useState<boolean>(() => isHsGameAdRemoved());
  const [ownedSkins, setOwnedSkins] = useState<string[]>(() => getOwnedKadanSkins());
  const [equippedSkin, setEquippedSkin] = useState<KadanSkinId>(() => getEquippedKadanSkin());
  const [pendingChests, setPendingChests] = useState<PaidQuestChestTier[]>(() => getPendingQuestChests());
  const [selectedPkg, setSelectedPkg] = useState<GameShopPackage>(QUEST_CHEST_PACKAGES[2]); // Default highlight Gold Chest!
  const [countryCode, setCountryCode] = useState<string>(() => (isKo ? 'ko' : 'en'));
  const [notice, setNotice] = useState<string | null>(null);
  const [openedLoot, setOpenedLoot] = useState<{ tier: PaidQuestChestTier; items: QuestEquipItem[] } | null>(null);

  const skinPackages: GameShopPackage[] = [
    QUEST_SUPPLY_PACKAGES.find((p) => p.id === 'ad_removal')!,
    ...KADAN_SKIN_PACKAGES,
  ];

  const openPendingChest = (tier?: PaidQuestChestTier) => {
    const consumed = consumePendingQuestChest(tier);
    if (!consumed) return;
    const rolled = rollSupplyChestItems(consumed, Math.max(1, heroLevel));
    setPendingChests(getPendingQuestChests());
    setOpenedLoot({ tier: consumed, items: rolled });
    onGrantChestItems?.(rolled);
    const hasMythic = rolled.some((i) => i.rarity === 'mythic');
    const hasLeg = rolled.some((i) => i.rarity === 'legendary');
    setNotice(
      hasMythic
        ? isKo
          ? '★ 초대박! 신화 등급 장비가 출현했습니다! 인벤토리에서 바로 장착하세요!'
          : '★ JACKPOT! MYTHIC GEAR UNBOXED! Equip it in Inventory now!'
        : hasLeg
          ? isKo
            ? '★ 전설 등급 장비 획득! 모든 아이템이 인벤토리에 즉시 지급되었습니다.'
            : '★ LEGENDARY GEAR UNBOXED! All items added to your Inventory.'
          : isKo
            ? '보물상자 개봉 완료! 획득한 장비가 인벤토리에 지급되었습니다.'
            : 'Treasure Chest unboxed! All items added to your Inventory.',
    );
  };

  const refreshState = () => {
    setAdRemoved(isHsGameAdRemoved());
    setOwnedSkins(getOwnedKadanSkins());
    setEquippedSkin(getEquippedKadanSkin());
    setPendingChests(getPendingQuestChests());
    onSkinOrPurchaseChanged?.();
  };

  useEffect(() => {
    const onUpdate = () => refreshState();
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data && e.data.type === 'SNSHERO_GAME_PAYMENT_COMPLETE') {
        refreshState();
        const latestPending = getPendingQuestChests();
        if (latestPending.length > 0) {
          openPendingChest(latestPending[latestPending.length - 1]);
        } else {
          setNotice(
            isKo
              ? '결제가 완료되어 즉시 적용되었습니다! (/game · /card 통합 반영)'
              : 'Payment complete and applied immediately! (Synced across /game & /card)',
          );
        }
      }
    };
    window.addEventListener('storage', onUpdate);
    window.addEventListener('snshero_ad_removed_updated', onUpdate);
    window.addEventListener('snshero_supply_updated', onUpdate);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('storage', onUpdate);
      window.removeEventListener('snshero_ad_removed_updated', onUpdate);
      window.removeEventListener('snshero_supply_updated', onUpdate);
      window.removeEventListener('message', onMessage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isKo, heroLevel]);

  const isOwned = (pkg: GameShopPackage): boolean => {
    if (pkg.questChestTier) return false; // Chests are infinitely repeatable purchases!
    if (pkg.isAdRemoval) return adRemoved;
    if (pkg.kadanSkinId) return ownedSkins.includes(pkg.kadanSkinId);
    return false;
  };

  const handleEquip = (skinId: KadanSkinId) => {
    setEquippedKadanSkin(skinId);
    refreshState();
    setNotice(
      skinId === 'default'
        ? isKo
          ? '카단 기본 외형으로 변경했습니다.'
          : 'Switched back to Default Kadan appearance.'
        : isKo
          ? '카단 스킨이 필드·타워 외형에 즉시 적용되었습니다!'
          : 'Kadan skin equipped for Field & Tower appearance!',
    );
  };

  const handleCheckout = (method: CheckoutPopupMethod) => {
    if (isOwned(selectedPkg)) return;
    const popup = openGameCheckoutPopup(selectedPkg, method);
    if (!popup) {
      setNotice(
        isKo
          ? '팝업이 차단되었습니다. 브라우저 팝업 허용 후 다시 시도해 주세요.'
          : 'Checkout popup was blocked. Please allow popups and try again.',
      );
      return;
    }
    setNotice(
      isKo
        ? '결제 창을 열었습니다. 완료 즉시 보물상자 개봉 및 상품이 자동 지급됩니다.'
        : 'Checkout window opened. Chests & items unlock immediately upon completion.',
    );
  };

  const activeCountry =
    CHECKOUT_COUNTRIES.find((c) => c.code === countryCode) || CHECKOUT_COUNTRIES[0];
  const isKrw = activeCountry.currency === 'KRW';
  const selectedOwned = isOwned(selectedPkg);

  return (
    <div
      data-testid="quest-supply-shop-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2.5 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-2 border-[#dfc07b] bg-gradient-to-b from-[#2e1c10] via-[#1d120a] to-[#110a06] text-amber-100 shadow-[0_24px_80px_rgba(0,0,0,0.92)]">
        {/* Tavern Brass Header (/card Supply Shop Style) */}
        <div className="flex shrink-0 items-center justify-between border-b-2 border-[#c8a158]/50 bg-gradient-to-r from-[#3a2313] via-[#29180d] to-[#3a2313] px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#dfc07b] bg-gradient-to-b from-amber-500/30 to-stone-950 shadow-[0_0_16px_rgba(250,204,21,0.35)]">
              <Store className="h-5 w-5 text-yellow-300" />
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight text-amber-100 sm:text-xl">
                {isKo ? '눈히어로 보급소 · 황금 보물고' : 'SNSHero Supply Shop · Royal Vault'}
              </h2>
              <p className="text-[11px] font-semibold text-amber-300/85">
                {isKo
                  ? '동·은·황금 보물상자 즉시 개봉 · 신화 장비(불멸/50%회피/5초은신) 출현!'
                  : 'Instant Bronze/Silver/Gold Chests · Mythic Gear (Immortal / 50% Evade / 5s Stealth)!'}
              </p>
            </div>
          </div>
          <RedModalCloseButton
            testId="quest-supply-shop-close"
            onClick={onClose}
            ariaLabel={isKo ? '닫기' : 'Close'}
          />
        </div>

        {/* Top Category Tabs (/card Style Brass Pills) */}
        <div className="shrink-0 px-3 pt-3 sm:px-5">
          <div className="grid grid-cols-2 gap-2 rounded-2xl border-2 border-[#c8a158]/60 bg-stone-950/90 p-1.5 text-xs font-extrabold sm:text-sm">
            <button
              type="button"
              data-testid="supply-tab-chests"
              onClick={() => {
                setShopTab('CHESTS');
                if (!selectedPkg.questChestTier) setSelectedPkg(QUEST_CHEST_PACKAGES[2]);
              }}
              className={`min-h-[44px] rounded-xl px-3 py-2 transition ${
                shopTab === 'CHESTS'
                  ? 'bg-gradient-to-b from-yellow-400 to-amber-700 text-stone-950 shadow-[0_0_18px_rgba(250,204,21,0.5)]'
                  : 'text-amber-200/80 hover:text-white'
              }`}
            >
              🎁 {isKo ? '보물상자 (동 · 은 · 금)' : 'Treasure Chests (Bronze / Silver / Gold)'}
            </button>
            <button
              type="button"
              data-testid="supply-tab-skins"
              onClick={() => {
                setShopTab('SKINS');
                if (selectedPkg.questChestTier) setSelectedPkg(skinPackages[0]);
              }}
              className={`min-h-[44px] rounded-xl px-3 py-2 transition ${
                shopTab === 'SKINS'
                  ? 'bg-gradient-to-b from-sky-400 to-blue-800 text-white shadow-[0_0_16px_rgba(56,189,248,0.45)]'
                  : 'text-amber-200/80 hover:text-white'
              }`}
            >
              👑 {isKo ? '카단 스킨 · 광고 제거' : 'Kadan Skins & No-Ads'}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto p-3 sm:p-5">
          {/* Unopened Paid Chests Claim Strip */}
          {pendingChests.length > 0 && (
            <div
              data-testid="supply-pending-chests-banner"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-yellow-300 bg-gradient-to-r from-amber-950/95 via-yellow-900/70 to-amber-950/95 p-3 shadow-[0_0_24px_rgba(250,204,21,0.45)]"
            >
              <div className="flex items-center gap-2.5">
                <Gift className="h-6 w-6 animate-bounce text-yellow-300" />
                <div>
                  <div className="text-xs font-black text-yellow-200 sm:text-sm">
                    {isKo
                      ? `미개봉 유료 보물상자 ${pendingChests.length}개 보유 중!`
                      : `${pendingChests.length} Unopened Paid Treasure Chest(s)!`}
                  </div>
                  <div className="text-[11px] text-amber-200/90">
                    {isKo ? '지금 열어 전설·신화 장비를 확인하세요!' : 'Open now to reveal Legendary & Mythic gear!'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-testid="supply-open-pending-chest-btn"
                onClick={() => openPendingChest()}
                className="min-h-[44px] rounded-xl border-2 border-yellow-200 bg-gradient-to-b from-yellow-300 to-amber-600 px-4 text-xs font-black text-stone-950 shadow-lg transition hover:brightness-110"
              >
                ✨ {isKo ? '지금 상자 개봉하기!' : 'Open Chest Now!'}
              </button>
            </div>
          )}

          {/* Opened Chest Diablo-Style Loot Reveal Showcase */}
          {openedLoot && (
            <div
              data-testid="supply-chest-reveal-panel"
              className="rounded-2xl border-2 border-rose-400/90 bg-gradient-to-b from-[#2b1019] via-[#1c0c14] to-[#12070d] p-3.5 shadow-[0_0_32px_rgba(244,63,94,0.42)]"
            >
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <QuestChestArt tier={openedLoot.tier} size={34} />
                  <span className="text-sm font-black text-yellow-200">
                    ✨ {isKo ? '보물상자 개봉 결과 (인벤토리 즉시 지급!)' : 'Chest Unboxed! (Added to Inventory)'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenedLoot(null)}
                  className="rounded-lg border border-amber-300/40 bg-black/50 px-2.5 py-1 text-xs font-bold text-amber-200 hover:bg-black/75"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {openedLoot.items.map((item) => {
                  const rc = RARITY_COLORS[item.rarity];
                  const mDef = item.mythicEffect ? MYTHIC_EFFECT_DEFS[item.mythicEffect] : null;
                  return (
                    <div
                      key={item.uid}
                      data-testid={`chest-loot-item-${item.rarity}`}
                      className={`flex items-center gap-2.5 rounded-xl border-2 p-2.5 ${rc.border} ${rc.bg} ${rc.glow}`}
                    >
                      <QuestItemArt item={item} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className={`rounded px-1.5 py-0.5 text-[9px] font-black ${item.rarity === 'mythic' ? 'bg-rose-600 text-white' : item.rarity === 'legendary' ? 'bg-orange-600 text-white' : 'bg-black/60 text-amber-200'}`}>
                            {rc[lang]}
                          </span>
                          <span className="text-[10px] font-bold text-amber-300">⚡{computeEquipmentPower(item)}</span>
                        </div>
                        <div className={`mt-0.5 truncate text-xs font-black ${rc.text}`}>
                          {isKo ? item.nameKo : item.nameEn}
                        </div>
                        <div className="truncate text-[10px] text-stone-300">
                          {EQUIP_SLOT_LABELS[item.slot][lang]} · {formatStatLabel(item.baseStat.stat, item.baseStat.value, lang)}
                        </div>
                        {mDef && (
                          <div className="mt-1 truncate rounded bg-rose-950/90 px-1.5 py-0.5 text-[9px] font-black text-rose-200">
                            ⚜ {isKo ? mDef.titleKo : mDef.titleEn}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {notice && (
            <div
              data-testid="supply-shop-notice"
              className="rounded-xl border border-amber-300/80 bg-amber-950/85 px-3.5 py-2.5 text-center text-xs font-extrabold text-yellow-200 shadow-lg"
            >
              {notice}
            </div>
          )}

          {/* TAB 1: BRONZE / SILVER / GOLD TREASURE CHESTS */}
          {shopTab === 'CHESTS' && (
            <div className="space-y-3.5">
              {/* Mythic Tier Hype Banner */}
              <div className="rounded-2xl border border-rose-400/70 bg-gradient-to-r from-[#3a0d1e] via-[#2b0c2e] to-[#3a0d1e] p-3 shadow-[0_0_24px_rgba(244,63,94,0.28)]">
                <div className="flex items-center gap-2 text-xs font-black text-rose-200 sm:text-sm">
                  <Flame className="h-4 w-4 text-rose-400" />
                  <span>
                    {isKo
                      ? '신규 초월 등급 [신화(MYTHIC)] 장비 전용 사기 효과 3종!'
                      : 'NEW [MYTHIC] TIER — 3 Game-Changing Passive Powers!'}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-3">
                  {(['death_prevent', 'evasion_50', 'stealth_5s'] as const).map((effId) => {
                    const def = MYTHIC_EFFECT_DEFS[effId];
                    return (
                      <div key={effId} className="rounded-xl border border-rose-400/35 bg-black/45 px-2.5 py-2">
                        <div className="font-black text-rose-200">{isKo ? def.badgeKo : def.badgeEn}</div>
                        <div className="mt-0.5 text-[10px] leading-snug text-stone-200">
                          {isKo ? def.titleKo : def.titleEn}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3 Chest Cards (Bronze / Silver / Gold) */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {QUEST_CHEST_PACKAGES.map((pkg) => {
                  const tier = pkg.questChestTier!;
                  const theme = CHEST_THEME[tier];
                  const odds = QUEST_CHEST_ODDS[tier];
                  const isSelected = selectedPkg.id === pkg.id;
                  return (
                    <div
                      key={pkg.id}
                      data-testid={`supply-item-${pkg.id}`}
                      onClick={() => setSelectedPkg(pkg)}
                      className={`relative flex cursor-pointer flex-col justify-between rounded-2xl border-2 p-3.5 transition hover:brightness-110 ${theme.cardBg} ${
                        isSelected ? theme.selectedRing : theme.border
                      }`}
                    >
                      {tier === 'gold' && (
                        <span className="absolute -top-2.5 right-3 rounded-full border border-yellow-200 bg-gradient-to-r from-rose-600 to-amber-500 px-2.5 py-0.5 text-[10px] font-black text-white shadow">
                          🔥 {isKo ? '최고 인기' : 'BEST VALUE'}
                        </span>
                      )}

                      <div>
                        <div className="flex flex-col items-center text-center">
                          <QuestChestArt tier={tier} size={74} />
                          <span className={`mt-1.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-black ${theme.badgeBg}`}>
                            {isKo ? pkg.badge : pkg.badgeEn}
                          </span>
                          <h3 className={`mt-1.5 text-sm font-black ${theme.titleColor}`}>
                            {isKo ? pkg.name : pkg.nameEn}
                          </h3>
                          <div className="mt-1 text-lg font-black text-yellow-300 tabular-nums">
                            {isKrw ? `${pkg.priceKrw.toLocaleString()}원` : `$${pkg.priceUsd.toFixed(2)}`}
                          </div>
                          <div className="text-[10px] text-amber-200/70 tabular-nums">
                            {isKrw ? `$${pkg.priceUsd.toFixed(2)}` : `₩${pkg.priceKrw.toLocaleString()}`}
                          </div>
                        </div>

                        {/* Drop Rates Breakdown */}
                        <div className="mt-3 space-y-1 rounded-xl border border-white/10 bg-black/45 p-2 text-[10px]">
                          <div className="flex justify-between font-black text-rose-300">
                            <span>★ {isKo ? '신화' : 'Mythic'}</span>
                            <span>{odds.rates.mythic}%</span>
                          </div>
                          <div className="flex justify-between font-bold text-orange-300">
                            <span>◆ {isKo ? '전설' : 'Legendary'}</span>
                            <span>{odds.rates.legendary}%</span>
                          </div>
                          <div className="flex justify-between text-amber-200">
                            <span>● {isKo ? '희귀' : 'Rare'}</span>
                            <span>{odds.rates.rare}%</span>
                          </div>
                          <div className="flex justify-between text-sky-300">
                            <span>● {isKo ? '마법' : 'Magic'}</span>
                            <span>{odds.rates.magic}%</span>
                          </div>
                          {odds.rates.common > 0 && (
                            <div className="flex justify-between text-stone-400">
                              <span>● {isKo ? '일반' : 'Common'}</span>
                              <span>{odds.rates.common}%</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 text-center text-[11px] font-black text-yellow-200">
                        {isSelected
                          ? isKo
                            ? '✓ 선택됨 · 아래에서 결제'
                            : '✓ Selected · Pay Below'
                          : isKo
                            ? '상자 선택하기'
                            : 'Select Chest'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: KADAN SKINS & AD REMOVAL */}
          {shopTab === 'SKINS' && (
            <div className="space-y-3">
              {/* Equipped Skin Quick Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c8a158]/50 bg-stone-950/80 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-1.5">
                  <Crown className="h-4 w-4 text-yellow-300" />
                  <span className="font-bold text-stone-300">
                    {isKo ? '현재 카단 외형:' : 'Active Kadan Skin:'}
                  </span>
                  <span data-testid="supply-active-skin-label" className="font-black text-amber-300">
                    {equippedSkin === 'default'
                      ? isKo
                        ? '기본 카단'
                        : 'Default Kadan'
                      : equippedSkin === 'santa'
                        ? isKo
                          ? '🎅 산타 스킨'
                          : '🎅 Santa Skin'
                        : equippedSkin === 'alexander'
                          ? isKo
                            ? '👑 알렉산더 스킨'
                            : '👑 Alexander Skin'
                          : isKo
                            ? '🐼 팬더 스킨'
                            : '🐼 Panda Skin'}
                  </span>
                </div>
                {equippedSkin !== 'default' && (
                  <button
                    type="button"
                    data-testid="supply-equip-default-btn"
                    onClick={() => handleEquip('default')}
                    className="min-h-[36px] rounded-lg border border-stone-600 bg-stone-800 px-3 text-[11px] font-bold text-stone-200 hover:bg-stone-700"
                  >
                    {isKo ? '기본 외형 복귀' : 'Reset to Default'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {skinPackages.map((pkg) => {
                  const owned = isOwned(pkg);
                  const isSelected = selectedPkg.id === pkg.id;
                  const isEquipped = pkg.kadanSkinId && equippedSkin === pkg.kadanSkinId;
                  const meta = SKIN_PREVIEW_BADGES[pkg.id] || SKIN_PREVIEW_BADGES.ad_removal;
                  const displayName = isKo ? pkg.name : pkg.nameEn || pkg.name;
                  const displayBadge = isKo ? pkg.badge : pkg.badgeEn || pkg.badge;
                  const displayDesc = isKo ? pkg.description : pkg.descriptionEn || pkg.description;

                  return (
                    <div
                      key={pkg.id}
                      data-testid={`supply-item-${pkg.id}`}
                      onClick={() => setSelectedPkg(pkg)}
                      className={`flex cursor-pointer flex-col justify-between rounded-2xl border-2 p-3.5 transition ${
                        isSelected
                          ? 'border-yellow-300 bg-gradient-to-b from-[#3b2513] to-[#1f130a] shadow-[0_0_20px_rgba(250,204,21,0.35)]'
                          : 'border-[#c8a158]/40 bg-stone-950/75 hover:border-amber-400/70'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-2xl ${meta.accent}`}
                            >
                              {meta.emoji}
                            </span>
                            <div>
                              <span className="inline-block rounded-full border border-amber-500/50 bg-amber-950/80 px-2 py-0.5 text-[9px] font-black text-amber-300">
                                {displayBadge}
                              </span>
                              <h3 className="mt-0.5 text-sm font-black text-amber-100">{displayName}</h3>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-black text-yellow-300 tabular-nums">
                              {isKrw ? `${pkg.priceKrw.toLocaleString()}원` : `$${pkg.priceUsd.toFixed(2)}`}
                            </div>
                            <div className="text-[10px] text-stone-400 tabular-nums">
                              {isKrw ? `$${pkg.priceUsd.toFixed(2)}` : `₩${pkg.priceKrw.toLocaleString()}`}
                            </div>
                          </div>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-stone-300">{displayDesc}</p>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                        <span className="text-[10px] font-bold text-amber-200/80">
                          {isKo ? meta.subKo : meta.subEn}
                        </span>
                        {owned ? (
                          pkg.kadanSkinId ? (
                            <button
                              type="button"
                              data-testid={`supply-equip-${pkg.kadanSkinId}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEquip(isEquipped ? 'default' : pkg.kadanSkinId!);
                              }}
                              className={`min-h-[38px] rounded-xl border px-3 text-xs font-black ${
                                isEquipped
                                  ? 'border-emerald-400 bg-emerald-900/80 text-emerald-100'
                                  : 'border-amber-400 bg-amber-700/90 text-white hover:bg-amber-600'
                              }`}
                            >
                              {isEquipped
                                ? isKo
                                  ? '✓ 장착 중'
                                  : '✓ Equipped'
                                : isKo
                                  ? '장착하기'
                                  : 'Equip'}
                            </button>
                          ) : (
                            <span
                              data-testid="supply-ad-removed-owned-badge"
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-emerald-400/60 bg-emerald-950/80 px-2.5 text-xs font-black text-emerald-200"
                            >
                              <Check className="h-3.5 w-3.5" />
                              {isKo ? '적용 완료' : 'Active'}
                            </span>
                          )
                        ) : (
                          <span className="text-[11px] font-black text-amber-300">
                            {isSelected ? (isKo ? '▼ 아래에서 결제' : '▼ Checkout Below') : isKo ? '선택하기' : 'Select'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tavern Brass Checkout Panel */}
          <div className="rounded-2xl border-2 border-[#dfc07b]/70 bg-gradient-to-b from-[#2b1a0e] to-[#160d07] p-3.5 shadow-inner sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c8a158]/30 pb-3">
              <div>
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-amber-300/90 uppercase">
                  <Sparkles className="h-3.5 w-3.5 text-yellow-300" />
                  <span>{isKo ? '선택 상품 즉시 결제' : 'Instant Secure Checkout'}</span>
                </div>
                <div className="mt-0.5 text-sm font-black text-amber-50 sm:text-base">
                  {isKo ? selectedPkg.name : selectedPkg.nameEn || selectedPkg.name}{' '}
                  <span className="text-yellow-300">
                    ({isKrw ? `${selectedPkg.priceKrw.toLocaleString()}원` : `$${selectedPkg.priceUsd.toFixed(2)}`})
                  </span>
                </div>
              </div>
              <select
                aria-label={isKo ? '결제 국가 선택' : 'Select billing region'}
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="min-h-[42px] rounded-xl border border-[#c8a158]/70 bg-stone-950 px-3 text-xs font-bold text-amber-100"
              >
                {CHECKOUT_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedOwned ? (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/60 px-3.5 py-3 text-xs font-bold text-emerald-200">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>
                  {isKo
                    ? '이미 보유 중인 상품입니다. (/game 및 /card 양쪽에 영구 적용됨)'
                    : 'You already own this item. (Permanently active on both /game & /card)'}
                </span>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  data-testid="supply-pay-paypal-btn"
                  onClick={() => handleCheckout('paypal')}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-sky-300/80 bg-gradient-to-b from-sky-600 to-blue-900 px-4 text-xs font-black text-white shadow-lg transition hover:brightness-110"
                >
                  <span>PayPal</span>
                  <span className="text-sky-100">(${selectedPkg.priceUsd.toFixed(2)})</span>
                </button>
                <button
                  type="button"
                  data-testid="supply-pay-card-btn"
                  onClick={() => handleCheckout('card')}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-yellow-300/90 bg-gradient-to-b from-amber-500 to-amber-800 px-4 text-xs font-black text-stone-950 shadow-lg transition hover:brightness-110"
                >
                  <CreditCard className="h-4 w-4" />
                  <span>
                    {isKo
                      ? `신용/체크카드 (${selectedPkg.priceKrw.toLocaleString()}원)`
                      : `Credit / Debit Card`}
                  </span>
                </button>
                {isKrw && (
                  <>
                    <button
                      type="button"
                      data-testid="supply-pay-kakaopay-btn"
                      onClick={() => handleCheckout('kakaopay')}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-2 border-yellow-300/80 bg-gradient-to-b from-yellow-400 to-yellow-600 px-4 text-xs font-black text-stone-950 shadow transition hover:brightness-110"
                    >
                      <span>{isKo ? '카카오페이 즉시결제' : 'KakaoPay'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="supply-pay-naverpay-btn"
                      onClick={() => handleCheckout('naverpay')}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-2 border-emerald-300/80 bg-gradient-to-b from-emerald-500 to-emerald-800 px-4 text-xs font-black text-white shadow transition hover:brightness-110"
                    >
                      <span>{isKo ? '네이버페이 즉시결제' : 'NaverPay'}</span>
                    </button>
                  </>
                )}
              </div>
            )}

            <p className="mt-2.5 text-[10px] leading-relaxed text-amber-200/70">
              {isKo
                ? '※ 결제는 안전한 전용 팝업 창에서 진행되며, 보물상자 결제 완료 즉시 개봉 연출과 함께 인벤토리에 영구 보관됩니다.'
                : '※ Checkout opens in a secure popup. Treasure Chests unbox immediately into your permanent inventory upon completion.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
