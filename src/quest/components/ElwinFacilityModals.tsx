import React, { useMemo, useState } from 'react';
import {
  Coins,
  Crown,
  Flame,
  Hammer,
  Landmark,
  Lock,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import { QuestItemArt } from './QuestItemArt';
import { getEpisodeRankings } from '../rankingStore';
import {
  ELWIN_ALTAR_UPGRADES,
  QUEST_HEROES,
  RARITY_COLORS,
  formatStatLabel,
  generateShopStock,
  getQuestHeroDef,
} from '../rpgData';
import { PORTRAITS } from '../storyCampaign';
import type {
  ElwinFacilityId,
  HudSnapshot,
  QuestEquipItem,
  QuestHeroId,
  QuestLang,
} from '../types';

interface ElwinFacilityModalProps {
  facility: Exclude<ElwinFacilityId, 'tavern' | 'arcade' | 'mailbox' | 'library' | 'cinema'>;
  lang: QuestLang;
  hud: HudSnapshot;
  onClose: () => void;
  onDepositGold: (amount: number) => void;
  onWithdrawGold: (amount: number) => void;
  onSelectHero: (heroId: QuestHeroId) => void;
  onUpgradeTrait: (traitId: string) => void;
  onUpgradeAltar: (altarId: string) => void;
  onBuyShopItem: (item: QuestEquipItem, price: number) => void;
  onBuyPotion: (kind: 'hp' | 'mp', qty: number) => void;
  onSellItem: (uid: string) => void;
  onLaunchInfiniteTower: (floor: number) => void;
}

export const ElwinFacilityModal: React.FC<ElwinFacilityModalProps> = ({
  facility,
  lang,
  hud,
  onClose,
  onDepositGold,
  onWithdrawGold,
  onSelectHero,
  onUpgradeTrait,
  onUpgradeAltar,
  onBuyShopItem,
  onBuyPotion,
  onSellItem,
  onLaunchInfiniteTower,
}) => {
  const isKo = lang === 'ko';
  const [customBankAmount, setCustomBankAmount] = useState<string>('100');
  const [shopRefreshTick, setShopRefreshTick] = useState(0);
  const [rankEpisode, setRankEpisode] = useState<number>(hud.currentStage || 1);
  const [selectedTowerFloor, setSelectedTowerFloor] = useState<number>(
    Math.max(1, (hud.highestInfiniteFloor || 0) + 1),
  );

  const shopStock = useMemo(
    () => generateShopStock(Math.max(1, hud.currentStage) + (shopRefreshTick % 3)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hud.currentStage, shopRefreshTick],
  );

  const selectedHeroDef = getQuestHeroDef(hud.activeHeroId);
  const infiniteUnlocked = hud.clearedStages.includes(40) || hud.reincarnation > 0;
  const rankings = useMemo(() => getEpisodeRankings(rankEpisode), [rankEpisode, hud.clearedStages.length]);

  const headerMeta: Record<
    Exclude<ElwinFacilityId, 'tavern' | 'arcade' | 'mailbox' | 'library' | 'cinema'>,
    { titleKo: string; titleEn: string; npcKo: string; npcEn: string; portrait: string; icon: React.ReactNode }
  > = {
    bank: {
      titleKo: '엘윈 금고 (은행)',
      titleEn: 'Elwin Bank Vault',
      npcKo: '엘윈',
      npcEn: 'Elwin',
      portrait: PORTRAITS.elwin,
      icon: <Landmark className="h-4 w-4 text-amber-300" />,
    },
    armory: {
      titleKo: '기사단 무기고 · 영웅 & 특성',
      titleEn: 'Order Armory · Heroes & Traits',
      npcKo: '가웨인',
      npcEn: 'Gawain',
      portrait: PORTRAITS.gawain,
      icon: <Swords className="h-4 w-4 text-amber-300" />,
    },
    altar: {
      titleKo: '성진의 제단 · 영구 축복',
      titleEn: 'Star Altar · Permanent Blessings',
      npcKo: '티타니아',
      npcEn: 'Titania',
      portrait: PORTRAITS.titania,
      icon: <Sparkles className="h-4 w-4 text-sky-300" />,
    },
    shop: {
      titleKo: '대장간 · 상점',
      titleEn: 'Forge & Supply Shop',
      npcKo: '아이언포지',
      npcEn: 'Ironforge',
      portrait: PORTRAITS.ironforge,
      icon: <Hammer className="h-4 w-4 text-rose-300" />,
    },
    infinite_tower: {
      titleKo: '무한의 탑 (카오스 심연)',
      titleEn: 'Infinite Tower (Chaos Abyss)',
      npcKo: '간다르',
      npcEn: 'Gandar',
      portrait: PORTRAITS.gandar,
      icon: <Flame className="h-4 w-4 text-purple-300" />,
    },
    ranking_tower: {
      titleKo: '실시간 랭킹탑 (EP 1~40)',
      titleEn: 'Live Ranking Tower (EP 1–40)',
      npcKo: '아이올로스',
      npcEn: 'Aeolus',
      portrait: PORTRAITS.aeolus,
      icon: <Trophy className="h-4 w-4 text-yellow-300" />,
    },
  };

  const meta = headerMeta[facility];

  return (
    <div
      data-testid={`facility-modal-${facility}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 font-mono backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bq-parchment-sheet relative flex max-h-[92dvh] w-full max-w-3xl flex-col rounded-sm text-[#231f1a]">
        <button
          type="button"
          data-testid="facility-modal-close"
          onClick={onClose}
          className="bq-close-btn absolute -top-3.5 -right-3.5 z-10 flex h-11 w-11 items-center justify-center"
          aria-label={isKo ? '닫기' : 'Close'}
        >
          <X className="h-5 w-5 stroke-[3]" />
        </button>
        {/* Unified Parchment Header */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#b5ad94] px-4 py-3 pr-10 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={meta.portrait}
              alt={isKo ? meta.npcKo : meta.npcEn}
              className="h-12 w-12 shrink-0 rounded-full border-2 border-[#231e19] object-cover object-top"
            />
            <div className="min-w-0">
              <div className="bq-text-gold flex items-center gap-1.5 text-base font-extrabold sm:text-lg">
                {meta.icon}
                <span className="truncate">{isKo ? meta.titleKo : meta.titleEn}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-3 text-[11px] font-bold text-[#4b4337]">
                <span>
                  {isKo ? `담당: ${meta.npcKo}` : `Keeper: ${meta.npcEn}`}
                </span>
                <span className="bq-row inline-flex items-center gap-1 px-2 py-0.5 text-amber-900">
                  <Coins className="h-3 w-3" />
                  {hud.gold.toLocaleString()}G
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="bq-parchment-ink-body flex-1 overflow-y-auto p-4">
          {/* 1. BANK */}
          {facility === 'bank' && (
            <div className="space-y-4">
              <div className="border border-rose-500/40 bg-rose-950/35 p-3 text-xs leading-relaxed text-rose-200">
                {isKo
                  ? '전투 중 사망하면 인벤토리에 소지한 미예치 골드가 바닥에 떨어집니다. 엘윈 금고에 예치한 골드는 100% 안전하게 보호됩니다.'
                  : 'Unbanked pocket gold drops onto the ground if you fall in battle. Gold stored in the Elwin Vault is 100% protected.'}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="border border-stone-700 bg-[#221d18] p-3">
                  <div className="text-[11px] text-stone-400">{isKo ? '소지 골드 (위험)' : 'Pocket Gold (At Risk)'}</div>
                  <div data-testid="bank-pocket-gold" className="mt-1 text-lg font-black text-yellow-300">
                    {hud.gold.toLocaleString()} G
                  </div>
                </div>
                <div className="border border-emerald-500/40 bg-emerald-950/25 p-3">
                  <div className="text-[11px] text-emerald-300">{isKo ? '금고 예치금 (안전)' : 'Banked Gold (Safe)'}</div>
                  <div data-testid="bank-vault-gold" className="mt-1 text-lg font-black text-emerald-300">
                    {hud.bankGold.toLocaleString()} G
                  </div>
                </div>
              </div>

              <div className="space-y-2 border border-stone-700 bg-[#221d18] p-3">
                <label className="block text-xs font-bold text-stone-300">
                  {isKo ? '금액 직접 입력' : 'Custom Amount'}
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="number"
                    min={1}
                    value={customBankAmount}
                    onChange={(e) => setCustomBankAmount(e.target.value)}
                    className="h-11 min-w-[110px] flex-1 border border-stone-600 bg-stone-900 px-3 text-sm font-bold text-amber-200 outline-none"
                  />
                  <button
                    type="button"
                    data-testid="bank-deposit-custom"
                    onClick={() => onDepositGold(Number(customBankAmount) || 0)}
                    className="min-h-[44px] border border-emerald-500 bg-emerald-800 px-4 text-xs font-black text-white hover:bg-emerald-700"
                  >
                    {isKo ? '예치' : 'Deposit'}
                  </button>
                  <button
                    type="button"
                    data-testid="bank-withdraw-custom"
                    onClick={() => onWithdrawGold(Number(customBankAmount) || 0)}
                    className="min-h-[44px] border border-amber-500 bg-amber-800 px-4 text-xs font-black text-white hover:bg-amber-700"
                  >
                    {isKo ? '출금' : 'Withdraw'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-4">
                  <button
                    type="button"
                    data-testid="bank-deposit-half"
                    onClick={() => onDepositGold(Math.floor(hud.gold / 2))}
                    className="min-h-[44px] border border-stone-600 bg-stone-800 px-2 text-xs font-bold text-stone-100 hover:bg-stone-700"
                  >
                    {isKo ? '절반 예치' : 'Deposit 50%'}
                  </button>
                  <button
                    type="button"
                    data-testid="bank-deposit-all"
                    onClick={() => onDepositGold(hud.gold)}
                    className="min-h-[44px] border border-emerald-500/70 bg-emerald-950 px-2 text-xs font-bold text-emerald-200 hover:bg-emerald-900"
                  >
                    {isKo ? '전액 예치' : 'Deposit All'}
                  </button>
                  <button
                    type="button"
                    data-testid="bank-withdraw-half"
                    onClick={() => onWithdrawGold(Math.floor(hud.bankGold / 2))}
                    className="min-h-[44px] border border-stone-600 bg-stone-800 px-2 text-xs font-bold text-stone-100 hover:bg-stone-700"
                  >
                    {isKo ? '절반 출금' : 'Withdraw 50%'}
                  </button>
                  <button
                    type="button"
                    data-testid="bank-withdraw-all"
                    onClick={() => onWithdrawGold(hud.bankGold)}
                    className="min-h-[44px] border border-amber-500/70 bg-amber-950 px-2 text-xs font-bold text-amber-200 hover:bg-amber-900"
                  >
                    {isKo ? '전액 출금' : 'Withdraw All'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2. ARMORY */}
          {facility === 'armory' && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-xs font-black text-amber-200">
                  {isKo ? '1. 조작 캐릭터 전환 (SNSHero 4대 영웅)' : '1. Switch Playable Hero'}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {QUEST_HEROES.map((hero) => {
                    const active = hud.activeHeroId === hero.id;
                    return (
                      <button
                        key={hero.id}
                        type="button"
                        data-testid={`armory-hero-${hero.id}`}
                        onClick={() => onSelectHero(hero.id)}
                        className={`flex items-center gap-3 border p-2.5 text-left transition ${
                          active
                            ? 'border-amber-400 bg-amber-950/50'
                            : 'border-stone-700 bg-[#221d18] hover:border-stone-500'
                        }`}
                      >
                        <img
                          src={hero.portraitUrl}
                          alt={isKo ? hero.nameKo : hero.nameEn}
                          className="h-12 w-12 shrink-0 border border-stone-600 object-cover object-top"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-black text-amber-200">
                              {isKo ? hero.nameKo : hero.nameEn}
                            </span>
                            {active && (
                              <span className="border border-emerald-400/60 bg-emerald-950 px-1.5 py-0.5 text-[9px] font-black text-emerald-300">
                                {isKo ? '출전중' : 'ACTIVE'}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-bold text-stone-300">
                            {isKo ? hero.titleKo : hero.titleEn}
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-stone-400">
                            {isKo ? hero.primaryAttack.nameKo : hero.primaryAttack.nameEn} · HP {hero.baseStats.maxHp}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-black text-amber-200">
                  {isKo
                    ? `2. ${selectedHeroDef.nameKo} 직업 특성 강화`
                    : `2. ${selectedHeroDef.nameEn} Class Traits`}
                </div>
                <div className="space-y-2">
                  {selectedHeroDef.traits.map((tr) => {
                    const lv = hud.heroTraits[tr.id] || 0;
                    const maxed = lv >= tr.maxLevel;
                    const locked = Boolean(tr.requires && (hud.heroTraits[tr.requires] || 0) <= 0);
                    const cost = Math.round(tr.costBase * (lv + 1));
                    const canAfford = hud.gold >= cost;
                    return (
                      <div
                        key={tr.id}
                        className="flex flex-wrap items-center justify-between gap-2 border border-stone-700 bg-[#221d18] p-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs font-black text-stone-100">
                            <span>{isKo ? tr.nameKo : tr.nameEn}</span>
                            <span className="text-amber-300">
                              Lv.{lv}/{tr.maxLevel}
                            </span>
                          </div>
                          <div className="text-[11px] text-stone-400">
                            {isKo ? tr.descKo : tr.descEn} ({formatStatLabel(tr.stat, tr.valuePerLevel, lang)})
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`armory-trait-${tr.id}`}
                          disabled={maxed || locked || !canAfford}
                          onClick={() => onUpgradeTrait(tr.id)}
                          className={`min-h-[44px] min-w-[100px] border px-3 text-xs font-black ${
                            maxed
                              ? 'border-emerald-700 bg-emerald-950/60 text-emerald-300'
                              : locked
                                ? 'border-stone-700 bg-stone-900 text-stone-500'
                                : canAfford
                                  ? 'border-amber-400 bg-amber-700 text-white hover:bg-amber-600'
                                  : 'border-stone-700 bg-stone-800 text-stone-400'
                          }`}
                        >
                          {maxed
                            ? 'MAX'
                            : locked
                              ? isKo
                                ? '선행 필요'
                                : 'Locked'
                              : `${cost}G`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 3. ALTAR */}
          {facility === 'altar' && (
            <div className="space-y-2.5">
              <div className="border border-sky-500/35 bg-sky-950/30 p-3 text-xs text-sky-200">
                {isKo
                  ? '성진의 제단에 골드를 봉헌해 모든 영웅에게 공유되는 영구 축복을 해금하세요.'
                  : 'Offer Gold at the Star Altar for permanent account-wide blessings shared across all heroes.'}
              </div>
              {ELWIN_ALTAR_UPGRADES.map((alt) => {
                const lv = hud.altarLevels[alt.id] || 0;
                const maxed = lv >= alt.maxLevel;
                const cost = Math.round(alt.costBase * (lv + 1));
                const canAfford = hud.gold >= cost;
                return (
                  <div
                    key={alt.id}
                    className="flex flex-wrap items-center justify-between gap-2 border border-stone-700 bg-[#221d18] p-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs font-black text-sky-200">
                        <span>{isKo ? alt.nameKo : alt.nameEn}</span>
                        <span className="text-amber-300">
                          Lv.{lv}/{alt.maxLevel}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-400">
                        {isKo ? alt.descKo : alt.descEn}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`altar-upgrade-${alt.id}`}
                      disabled={maxed || !canAfford}
                      onClick={() => onUpgradeAltar(alt.id)}
                      className={`min-h-[44px] min-w-[96px] border px-3 text-xs font-black ${
                        maxed
                          ? 'border-emerald-700 bg-emerald-950/60 text-emerald-300'
                          : canAfford
                            ? 'border-sky-400 bg-sky-700 text-white hover:bg-sky-600'
                            : 'border-stone-700 bg-stone-800 text-stone-400'
                      }`}
                    >
                      {maxed ? 'MAX' : `${cost}G`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* 4. SHOP / SMITHY */}
          {facility === 'shop' && (
            <div className="space-y-4">
              {/* Potions */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-2xl border-2 border-rose-400/50 bg-gradient-to-r from-[#34141b] to-[#1d0f12] p-3 shadow-lg">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-400/60 bg-rose-950/80">
                      <span
                        role="img"
                        aria-label="HP"
                        className="h-8 w-8 shrink-0 bg-no-repeat"
                        style={{
                          backgroundImage: "url('/quest-assets/img/1/item-flask.png')",
                          backgroundSize: '600% 100%',
                          backgroundPosition: '0% 0%',
                          imageRendering: 'pixelated',
                        }}
                      />
                    </div>
                    <div>
                      <div className="text-xs font-black text-rose-200">
                        {isKo ? '생명력 물약' : 'HP Potion'} ({hud.hpPotions})
                      </div>
                      <div className="text-[10px] text-rose-200/75">25G / {isKo ? '1개 즉시 보충' : '1ea instant'}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="shop-buy-hp-potion"
                    disabled={hud.gold < 25}
                    onClick={() => onBuyPotion('hp', 1)}
                    className="min-h-[44px] rounded-xl border-2 border-rose-300 bg-gradient-to-b from-rose-500 to-rose-800 px-3.5 text-xs font-black text-white shadow transition hover:brightness-110 disabled:opacity-40"
                  >
                    {isKo ? '구매 25G' : 'Buy 25G'}
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-2xl border-2 border-sky-400/50 bg-gradient-to-r from-[#12263a] to-[#0d1724] p-3 shadow-lg">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/60 bg-sky-950/80">
                      <span
                        role="img"
                        aria-label="MP"
                        className="h-8 w-8 shrink-0 bg-no-repeat"
                        style={{
                          backgroundImage: "url('/quest-assets/img/1/item-firepotion.png')",
                          backgroundSize: '600% 100%',
                          backgroundPosition: '0% 0%',
                          imageRendering: 'pixelated',
                        }}
                      />
                    </div>
                    <div>
                      <div className="text-xs font-black text-sky-200">
                        {isKo ? '마나 물약' : 'MP Potion'} ({hud.mpPotions})
                      </div>
                      <div className="text-[10px] text-sky-200/75">25G / {isKo ? '1개 즉시 보충' : '1ea instant'}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="shop-buy-mp-potion"
                    disabled={hud.gold < 25}
                    onClick={() => onBuyPotion('mp', 1)}
                    className="min-h-[44px] rounded-xl border-2 border-sky-300 bg-gradient-to-b from-sky-500 to-blue-800 px-3.5 text-xs font-black text-white shadow transition hover:brightness-110 disabled:opacity-40"
                  >
                    {isKo ? '구매 25G' : 'Buy 25G'}
                  </button>
                </div>
              </div>

              {/* Shop Gear Stock */}
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-black text-amber-200 sm:text-sm">
                    ⚔️ {isKo ? '대장간 특선 판매 장비' : 'Master Smithy Featured Gear'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShopRefreshTick((t) => t + 1)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#c8a158]/60 bg-stone-900/90 px-3 text-[11px] font-bold text-amber-200 hover:bg-stone-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{isKo ? '진열 새로고침' : 'Refresh Stock'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {shopStock.map((item) => {
                    const price = Math.max(40, item.sellValue * 3);
                    const rc = RARITY_COLORS[item.rarity];
                    return (
                      <div
                        key={item.uid}
                        className={`flex items-center justify-between gap-2.5 rounded-2xl border-2 p-2.5 ${rc.border} ${rc.bg} ${rc.glow}`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <QuestItemArt item={item} size="md" />
                          <div className="min-w-0">
                            <span className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-black ${item.rarity === 'mythic' ? 'bg-rose-600 text-white' : item.rarity === 'legendary' ? 'bg-orange-600 text-white' : 'bg-black/55 text-amber-200'}`}>
                              {rc[lang]} · Lv.{item.level}
                            </span>
                            <div className={`mt-0.5 truncate text-xs font-black ${rc.text}`}>
                              {isKo ? item.nameKo : item.nameEn}
                            </div>
                            <div className="text-[10px] text-stone-300">
                              {formatStatLabel(item.baseStat.stat, item.baseStat.value, lang)}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={hud.gold < price}
                          onClick={() => onBuyShopItem(item, price)}
                          className="min-h-[44px] shrink-0 rounded-xl border-2 border-yellow-300 bg-gradient-to-b from-amber-400 to-amber-700 px-3 text-xs font-black text-stone-950 shadow transition hover:brightness-110 disabled:opacity-40"
                        >
                          {price}G
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sell from Inventory */}
              <div>
                <div className="mb-2 text-xs font-black text-amber-200/90">
                  {isKo
                    ? `보유 장비 판매 (${hud.inventory.length}개)`
                    : `Sell Inventory Gear (${hud.inventory.length})`}
                </div>
                {hud.inventory.length === 0 ? (
                  <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-3 text-center text-xs text-stone-500">
                    {isKo ? '판매할 장비가 없습니다.' : 'No gear in bag to sell.'}
                  </div>
                ) : (
                  <div className="grid max-h-52 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                    {hud.inventory.slice(0, 20).map((item) => {
                      const rc = RARITY_COLORS[item.rarity];
                      return (
                        <div
                          key={item.uid}
                          className={`flex items-center justify-between gap-2 rounded-xl border p-2 ${rc.border} ${rc.bg}`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <QuestItemArt item={item} size="sm" />
                            <span className={`truncate text-[11px] font-bold ${rc.text}`}>
                              {isKo ? item.nameKo : item.nameEn}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSellItem(item.uid)}
                            className="min-h-[38px] shrink-0 border border-emerald-500/60 bg-emerald-950 px-2 text-[11px] font-black text-emerald-200 hover:bg-emerald-900"
                          >
                            +{item.sellValue}G
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5. INFINITE TOWER */}
          {facility === 'infinite_tower' && (
            <div className="space-y-4">
              {!infiniteUnlocked ? (
                <div
                  data-testid="infinite-tower-locked"
                  className="border border-purple-500/40 bg-purple-950/30 p-5 text-center"
                >
                  <Lock className="mx-auto h-10 w-10 text-purple-300" />
                  <div className="mt-2 text-sm font-black text-purple-200">
                    {isKo ? '40화 완주 시 무한의 탑 해금' : 'Clear Episode 40 to Unlock'}
                  </div>
                  <p className="mt-1.5 text-xs text-stone-300">
                    {isKo
                      ? `스토리 1회(40화) 클리어 후 끝없는 심연 카오스 도전이 열립니다. (현재 클리어: ${hud.clearedStages.length}/40화)`
                      : `Complete the 40-Episode Story once to enter the endless Chaos Tower. (Cleared: ${hud.clearedStages.length}/40)`}
                  </p>
                </div>
              ) : (
                <div className="space-y-3 border border-purple-500/50 bg-purple-950/25 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-purple-200">
                      {isKo ? '최고 정복 층수' : 'Highest Cleared Floor'}
                    </span>
                    <span className="text-base font-black text-yellow-300">
                      {hud.highestInfiniteFloor}F
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-xs text-stone-300">
                      {isKo ? '도전 층 선택:' : 'Select Floor:'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, hud.highestInfiniteFloor + 1)}
                      value={selectedTowerFloor}
                      onChange={(e) => setSelectedTowerFloor(Math.max(1, Number(e.target.value) || 1))}
                      className="h-11 w-24 border border-purple-500/50 bg-stone-900 px-3 text-sm font-black text-purple-200"
                    />
                    <button
                      type="button"
                      data-testid="infinite-tower-enter-btn"
                      onClick={() => onLaunchInfiniteTower(selectedTowerFloor)}
                      className="min-h-[44px] flex-1 border border-purple-400 bg-purple-700 px-4 text-xs font-black text-white hover:bg-purple-600"
                    >
                      {isKo
                        ? `무한의 탑 ${selectedTowerFloor}층 도전`
                        : `Enter Tower Floor ${selectedTowerFloor}`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 6. LIVE RANKING TOWER */}
          {facility === 'ranking_tower' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border border-yellow-500/35 bg-yellow-950/20 p-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-yellow-200">
                  <Crown className="h-4 w-4" />
                  <span>
                    {isKo ? 'WebSocket 실시간 랭킹 동기화' : 'WebSocket Live Ranking Sync'}
                  </span>
                  <span className="border border-emerald-400/50 bg-emerald-950 px-1.5 py-0.5 text-[10px] text-emerald-300">
                    {hud.coopTransport}
                  </span>
                </div>
                <select
                  data-testid="ranking-episode-select"
                  value={rankEpisode}
                  onChange={(e) => setRankEpisode(Number(e.target.value))}
                  className="h-10 border border-stone-600 bg-stone-900 px-2.5 text-xs font-black text-amber-200"
                >
                  {Array.from({ length: 40 }, (_, i) => i + 1).map((ep) => (
                    <option key={ep} value={ep}>
                      {isKo ? `제 ${ep}화 아레나` : `Episode ${ep} Arena`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto border border-stone-700 bg-[#201b16]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-stone-700 bg-[#2a231c] text-[11px] text-stone-300">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">{isKo ? '모험가' : 'Adventurer'}</th>
                      <th className="px-3 py-2">{isKo ? '영웅' : 'Hero'}</th>
                      <th className="px-3 py-2 text-right">{isKo ? '최고 점수' : 'Score'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankings.map((entry, idx) => {
                      const hDef = getQuestHeroDef(entry.heroId);
                      return (
                        <tr
                          key={entry.id}
                          className={`border-b border-stone-800 ${
                            entry.isSelf ? 'bg-amber-950/35 font-black text-amber-200' : 'text-stone-200'
                          }`}
                        >
                          <td className="px-3 py-2 font-black text-yellow-300">{idx + 1}</td>
                          <td className="px-3 py-2">
                            {entry.playerName}
                            {entry.isSelf && (
                              <span className="ml-1.5 border border-amber-400/50 bg-amber-900/70 px-1 text-[9px]">
                                ME
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-[11px] text-stone-300">
                            {isKo ? hDef.nameKo : hDef.nameEn} (Lv.{entry.level})
                          </td>
                          <td className="px-3 py-2 text-right font-black tabular-nums text-emerald-300">
                            {entry.score.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
