import React, { useId, useMemo, useState } from 'react';
import {
  Coins,
  Crown,
  Flame,
  Hammer,
  Landmark,
  Lock,
  RefreshCw,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { QuestItemArt } from './QuestItemArt';
import {
  QuestOverlayClose,
  QuestOverlayPanel,
  overlayFocus,
  overlayPrimary,
  overlaySecondary,
  overlaySection,
} from './QuestOverlayPanel';
import { getEpisodeRankings } from '../rankingStore';
import { getQuestStrings } from '../i18n';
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
  ItemRarity,
  QuestEquipItem,
  QuestHeroId,
  QuestLang,
} from '../types';

const PAPER_RARITY_BADGE: Record<ItemRarity, string> = {
  common: 'border-[#cfc3b5] bg-[#faf7f0] text-[#574b42]',
  magic: 'border-[#4a7490] bg-[#eaf2f7] text-[#224c66]',
  rare: 'border-[#704c24] bg-[#f7efe0] text-[#704c24]',
  legendary: 'border-[#b25b1d] bg-[#faf0e6] text-[#8c410d]',
  mythic: 'border-[#a12f35] bg-[#f8ebe7] text-[#852229]',
};

const PAPER_RARITY_CARD: Record<ItemRarity, string> = {
  common: 'border-[#ded3c7] bg-[#f5eee3]',
  magic: 'border-[#a9c0cf] bg-[#f5eee3]',
  rare: 'border-[#c5a882] bg-[#f5eee3]',
  legendary: 'border-[#d3a47a] bg-[#f7efe4]',
  mythic: 'border-[#d7a9a6] bg-[#f8ebe7]',
};

const SAGE_CTA = `min-h-11 min-w-11 rounded-sm border border-[#365f4d] bg-[#365f4d] px-3 text-xs font-bold text-[#faf7f0] enabled:hover:bg-[#284b3c] disabled:cursor-not-allowed disabled:opacity-50 ${overlayFocus}`;

interface ElwinFacilityModalProps {
  facility: Exclude<ElwinFacilityId, 'tavern' | 'arcade' | 'mailbox' | 'library' | 'cinema' | 'supply_shop' | 'concert_hall' | 'kingsmarch' | 'colosseum' | 'class_sanctuary'>;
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
  const strings = getQuestStrings(lang);
  const titleId = useId();
  const [customBankAmount, setCustomBankAmount] = useState<string>('100');
  const parsedBankAmount = Math.max(0, Math.floor(Number(customBankAmount) || 0));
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
    Exclude<ElwinFacilityId, 'tavern' | 'arcade' | 'mailbox' | 'library' | 'cinema' | 'supply_shop' | 'concert_hall' | 'kingsmarch' | 'colosseum' | 'class_sanctuary'>,
    { titleKo: string; titleEn: string; npcKo: string; npcEn: string; portrait: string; icon: React.ReactNode }
  > = {
    bank: {
      titleKo: '엘윈 금고 (은행)',
      titleEn: 'Elwin Bank Vault',
      npcKo: '엘윈',
      npcEn: 'Elwin',
      portrait: PORTRAITS.elwin,
      icon: <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-[#704c24] sm:mt-0" aria-hidden="true" />,
    },
    armory: {
      titleKo: '기사단 무기고 · 영웅 & 특성',
      titleEn: 'Order Armory · Heroes & Traits',
      npcKo: '가웨인',
      npcEn: 'Gawain',
      portrait: PORTRAITS.gawain,
      icon: <Swords className="mt-0.5 h-4 w-4 shrink-0 text-[#704c24] sm:mt-0" aria-hidden="true" />,
    },
    altar: {
      titleKo: '성진의 제단 · 영구 축복',
      titleEn: 'Star Altar · Permanent Blessings',
      npcKo: '티타니아',
      npcEn: 'Titania',
      portrait: PORTRAITS.titania,
      icon: <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#365f4d] sm:mt-0" aria-hidden="true" />,
    },
    shop: {
      titleKo: '대장간 · 상점',
      titleEn: 'Forge & Supply Shop',
      npcKo: '아이언포지',
      npcEn: 'Ironforge',
      portrait: PORTRAITS.ironforge,
      icon: <Hammer className="mt-0.5 h-4 w-4 shrink-0 text-[#a12f35] sm:mt-0" aria-hidden="true" />,
    },
    infinite_tower: {
      titleKo: '무한의 탑 (카오스 심연)',
      titleEn: 'Infinite Tower (Chaos Abyss)',
      npcKo: '간다르',
      npcEn: 'Gandar',
      portrait: PORTRAITS.gandar,
      icon: <Flame className="mt-0.5 h-4 w-4 shrink-0 text-[#a12f35] sm:mt-0" aria-hidden="true" />,
    },
    ranking_tower: {
      titleKo: '실시간 랭킹탑 (EP 1~40)',
      titleEn: 'Live Ranking Tower (EP 1–40)',
      npcKo: '아이올로스',
      npcEn: 'Aeolus',
      portrait: PORTRAITS.aeolus,
      icon: <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-[#704c24] sm:mt-0" aria-hidden="true" />,
    },
  };

  const meta = headerMeta[facility];
  if (!meta) return null;

  return (
    <div
      data-testid={`facility-modal-${facility}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/55 p-3 font-mono sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <QuestOverlayPanel
        labelledBy={titleId}
        onDismiss={onClose}
        className="flex max-h-[90dvh] max-w-3xl flex-col"
      >
        <QuestOverlayClose
          testId="facility-modal-close"
          onClick={onClose}
          label={isKo ? '닫기' : 'Close'}
        />
        {/* Header */}
        <div className="flex min-h-[60px] items-center justify-between gap-3 border-b border-[#ded3c7] px-4 py-3.5 pr-16 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={meta.portrait}
              alt={isKo ? meta.npcKo : meta.npcEn}
              decoding="async"
              className="h-11 w-11 shrink-0 rounded-full border border-[#95877a] object-cover object-top sm:h-12 sm:w-12"
            />
            <div className="min-w-0">
              <h2 id={titleId} className="flex items-start gap-1.5 text-[13px] leading-snug font-extrabold text-[#241c17] sm:items-center sm:text-lg">
                <span className="mt-0.5 shrink-0 sm:mt-0">{meta.icon}</span>
                <span className="break-words text-balance">{isKo ? meta.titleKo : meta.titleEn}</span>
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#574b42]">
                <span>
                  {isKo ? `담당: ${meta.npcKo}` : `Keeper: ${meta.npcEn}`}
                </span>
                <span className="inline-flex items-center gap-1 rounded-sm border border-[#ded3c7] bg-[#f5eee3] px-2 py-0.5 text-[#704c24] tabular-nums">
                  <Coins className="h-3 w-3" aria-hidden="true" />
                  {hud.gold.toLocaleString()}G
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {/* 1. BANK */}
          {facility === 'bank' && (
            <div className="space-y-4">
              <div className="border border-[#d7a9a6] bg-[#f8ebe7] p-3 text-xs leading-relaxed text-[#852229]">
                {isKo
                  ? '전투 중 사망하면 인벤토리에 소지한 미예치 골드가 바닥에 떨어집니다. 엘윈 금고에 예치한 골드는 100% 안전하게 보호됩니다.'
                  : 'Unbanked pocket gold drops onto the ground if you fall in battle. Gold stored in the Elwin Vault is 100% protected.'}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className={`${overlaySection} p-3`}>
                  <div className="text-[11px] font-bold text-[#574b42]">{isKo ? '소지 골드 (위험)' : 'Pocket Gold (At Risk)'}</div>
                  <div data-testid="bank-pocket-gold" className="mt-1 text-lg font-extrabold text-[#704c24] tabular-nums">
                    {hud.gold.toLocaleString()} G
                  </div>
                </div>
                <div className="border border-[#365f4d] bg-[#eaf3ee] p-3">
                  <div className="text-[11px] font-bold text-[#286044]">{isKo ? '금고 예치금 (안전)' : 'Banked Gold (Safe)'}</div>
                  <div data-testid="bank-vault-gold" className="mt-1 text-lg font-extrabold text-[#286044] tabular-nums">
                    {hud.bankGold.toLocaleString()} G
                  </div>
                </div>
              </div>

              <div className={`${overlaySection} space-y-2.5 p-3.5`}>
                <label htmlFor="elwin-bank-custom-amount" className="block text-xs font-extrabold text-[#241c17]">
                  {isKo ? '금액 직접 입력' : 'Custom Amount'}
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="elwin-bank-custom-amount"
                    type="number"
                    min={1}
                    value={customBankAmount}
                    onChange={(e) => setCustomBankAmount(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') return;
                      e.stopPropagation();
                    }}
                    className={`min-h-11 min-w-[110px] flex-1 rounded-sm border border-[#95877a] bg-[#faf7f0] px-3 text-base font-bold text-[#241c17] sm:text-sm ${overlayFocus}`}
                  />
                  <button
                    type="button"
                    data-testid="bank-deposit-custom"
                    disabled={parsedBankAmount <= 0 || hud.gold <= 0}
                    onClick={() => onDepositGold(Math.min(hud.gold, parsedBankAmount))}
                    className={`${SAGE_CTA} px-4`}
                  >
                    {isKo ? '예치' : 'Deposit'}
                  </button>
                  <button
                    type="button"
                    data-testid="bank-withdraw-custom"
                    disabled={parsedBankAmount <= 0 || hud.bankGold <= 0}
                    onClick={() => onWithdrawGold(Math.min(hud.bankGold, parsedBankAmount))}
                    className={`${overlayPrimary} px-4`}
                  >
                    {isKo ? '출금' : 'Withdraw'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
                  <button
                    type="button"
                    data-testid="bank-deposit-half"
                    disabled={hud.gold <= 0}
                    onClick={() => onDepositGold(Math.floor(hud.gold / 2))}
                    className={overlaySecondary}
                  >
                    {isKo ? '절반 예치' : 'Deposit 50%'}
                  </button>
                  <button
                    type="button"
                    data-testid="bank-deposit-all"
                    disabled={hud.gold <= 0}
                    onClick={() => onDepositGold(hud.gold)}
                    className={SAGE_CTA}
                  >
                    {isKo ? '전액 예치' : 'Deposit All'}
                  </button>
                  <button
                    type="button"
                    data-testid="bank-withdraw-half"
                    disabled={hud.bankGold <= 0}
                    onClick={() => onWithdrawGold(Math.floor(hud.bankGold / 2))}
                    className={overlaySecondary}
                  >
                    {isKo ? '절반 출금' : 'Withdraw 50%'}
                  </button>
                  <button
                    type="button"
                    data-testid="bank-withdraw-all"
                    disabled={hud.bankGold <= 0}
                    onClick={() => onWithdrawGold(hud.bankGold)}
                    className={overlayPrimary}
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
                <div className="mb-2 text-xs font-extrabold text-[#241c17]">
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
                        aria-pressed={active}
                        onClick={() => onSelectHero(hero.id)}
                        className={`flex min-h-[68px] items-center gap-3 rounded-sm border p-2.5 text-left transition-colors ${overlayFocus} ${
                          active
                            ? 'border-[#a12f35] bg-[#f8ebe7]'
                            : 'border-[#ded3c7] bg-[#f5eee3] hover:bg-[#efe5d8]'
                        }`}
                      >
                        <img
                          src={hero.portraitUrl}
                          alt={isKo ? hero.nameKo : hero.nameEn}
                          decoding="async"
                          className="h-12 w-12 shrink-0 rounded-sm border border-[#95877a] object-cover object-top"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-extrabold text-[#241c17]">
                              {isKo ? hero.nameKo : hero.nameEn}
                            </span>
                            {active && (
                              <span className="rounded-sm border border-[#365f4d] bg-[#eaf3ee] px-1.5 py-0.5 text-[10px] font-bold text-[#286044]">
                                {isKo ? '출전중' : 'ACTIVE'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-bold text-[#704c24]">
                            {isKo ? hero.titleKo : hero.titleEn}
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-[#574b42]">
                            {isKo ? hero.primaryAttack.nameKo : hero.primaryAttack.nameEn} · HP {hero.baseStats.maxHp}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-extrabold text-[#241c17]">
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
                        className={`${overlaySection} flex flex-wrap items-center justify-between gap-2 p-2.5`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs font-extrabold text-[#241c17]">
                            <span>{isKo ? tr.nameKo : tr.nameEn}</span>
                            <span className="font-bold text-[#704c24] tabular-nums">
                              Lv.{lv}/{tr.maxLevel}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#574b42]">
                            {isKo ? tr.descKo : tr.descEn} ({formatStatLabel(tr.stat, tr.valuePerLevel, lang)})
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`armory-trait-${tr.id}`}
                          disabled={maxed || locked || !canAfford}
                          onClick={() => onUpgradeTrait(tr.id)}
                          className={`min-w-[100px] tabular-nums ${
                            maxed
                              ? SAGE_CTA
                              : locked || !canAfford
                                ? overlaySecondary
                                : overlayPrimary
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
              <div className="border border-[#365f4d] bg-[#eaf3ee] p-3 text-xs leading-relaxed text-[#286044]">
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
                    className={`${overlaySection} flex flex-wrap items-center justify-between gap-2 p-2.5`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-[#241c17]">
                        <span>{isKo ? alt.nameKo : alt.nameEn}</span>
                        <span className="font-bold text-[#704c24] tabular-nums">
                          Lv.{lv}/{alt.maxLevel}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#574b42]">
                        {isKo ? alt.descKo : alt.descEn}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`altar-upgrade-${alt.id}`}
                      disabled={maxed || !canAfford}
                      onClick={() => onUpgradeAltar(alt.id)}
                      className={`min-w-[96px] tabular-nums ${
                        maxed
                          ? SAGE_CTA
                          : canAfford
                            ? overlayPrimary
                            : overlaySecondary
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
                <div className="flex items-center justify-between gap-2 border border-[#d7a9a6] bg-[#f8ebe7] p-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[#d7a9a6] bg-[#faf7f0]">
                      <span
                        role="img"
                        aria-label={isKo ? '생명력 물약' : 'HP Potion'}
                        className="h-8 w-8 shrink-0 bg-no-repeat"
                        style={{
                          backgroundImage: "url('/quest-assets/img/1/item-flask.png')",
                          backgroundSize: '600% 100%',
                          backgroundPosition: '0% 0%',
                          imageRendering: 'pixelated',
                        }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#852229]">
                        {isKo ? '생명력 물약' : 'HP Potion'} ({hud.hpPotions})
                      </div>
                      <div className="text-[11px] text-[#574b42]">25G / {isKo ? '1개 즉시 보충' : '1ea instant'}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="shop-buy-hp-potion"
                    disabled={hud.gold < 25}
                    onClick={() => onBuyPotion('hp', 1)}
                    className={`${overlayPrimary} shrink-0`}
                  >
                    {isKo ? '구매 25G' : 'Buy 25G'}
                  </button>
                </div>

                <div className={`${overlaySection} flex items-center justify-between gap-2 p-3`}>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#faf7f0]">
                      <span
                        role="img"
                        aria-label={isKo ? '마나 물약' : 'MP Potion'}
                        className="h-8 w-8 shrink-0 bg-no-repeat"
                        style={{
                          backgroundImage: "url('/quest-assets/img/1/item-firepotion.png')",
                          backgroundSize: '600% 100%',
                          backgroundPosition: '0% 0%',
                          imageRendering: 'pixelated',
                        }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#241c17]">
                        {isKo ? '마나 물약' : 'MP Potion'} ({hud.mpPotions})
                      </div>
                      <div className="text-[11px] text-[#574b42]">25G / {isKo ? '1개 즉시 보충' : '1ea instant'}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="shop-buy-mp-potion"
                    disabled={hud.gold < 25}
                    onClick={() => onBuyPotion('mp', 1)}
                    className={`${SAGE_CTA} shrink-0`}
                  >
                    {isKo ? '구매 25G' : 'Buy 25G'}
                  </button>
                </div>
              </div>

              {/* Shop Gear Stock */}
              <div>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#241c17] sm:text-sm">
                    <Swords className="h-3.5 w-3.5 text-[#a12f35]" aria-hidden="true" />
                    <span>{isKo ? '대장간 특선 판매 장비' : 'Master Smithy Featured Gear'}</span>
                  </span>
                  <button
                    type="button"
                    data-testid="shop-refresh-btn"
                    onClick={() => setShopRefreshTick((t) => t + 1)}
                    className={`${overlaySecondary} inline-flex items-center gap-1.5`}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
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
                        className={`flex items-center justify-between gap-2.5 border p-2.5 ${PAPER_RARITY_CARD[item.rarity]}`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <QuestItemArt item={item} size="md" />
                          <div className="min-w-0">
                            <span className={`inline-block rounded-sm border px-1.5 py-0.5 text-[10px] font-bold ${PAPER_RARITY_BADGE[item.rarity]}`}>
                              {rc[lang]} · Lv.{item.level}
                            </span>
                            <div className="mt-0.5 break-words text-xs leading-snug font-extrabold text-[#241c17]">
                              {isKo ? item.nameKo : item.nameEn}
                            </div>
                            <div className="text-[11px] text-[#574b42]">
                              {formatStatLabel(item.baseStat.stat, item.baseStat.value, lang)}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={hud.gold < price}
                          onClick={() => onBuyShopItem(item, price)}
                          className={`${overlayPrimary} shrink-0 tabular-nums`}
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
                <div className="mb-2 text-xs font-extrabold text-[#241c17]">
                  {isKo
                    ? `보유 장비 판매 (${hud.inventory.length}개)`
                    : `Sell Inventory Gear (${hud.inventory.length})`}
                </div>
                {hud.inventory.length === 0 ? (
                  <div className={`${overlaySection} p-3 text-center text-xs text-[#574b42]`}>
                    {isKo ? '판매할 장비가 없습니다.' : 'No gear in bag to sell.'}
                  </div>
                ) : (
                  <div className="grid max-h-52 grid-cols-1 gap-2 overflow-y-auto overscroll-contain sm:grid-cols-2">
                    {hud.inventory.slice(0, 20).map((item) => (
                      <div
                        key={item.uid}
                        className={`flex items-center justify-between gap-2 border p-2 ${PAPER_RARITY_CARD[item.rarity]}`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <QuestItemArt item={item} size="sm" />
                          <span className="break-words text-xs leading-snug font-bold text-[#241c17]">
                            {isKo ? item.nameKo : item.nameEn}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSellItem(item.uid)}
                          className={`${SAGE_CTA} shrink-0 tabular-nums`}
                        >
                          +{item.sellValue}G
                        </button>
                      </div>
                    ))}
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
                  className={`${overlaySection} p-5 text-center`}
                >
                  <Lock className="mx-auto h-10 w-10 text-[#a12f35]" aria-hidden="true" />
                  <div className="mt-2 text-sm font-extrabold text-[#241c17]">
                    {isKo ? '40화 완주 시 무한의 탑 해금' : 'Clear Episode 40 to Unlock'}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#574b42]">
                    {isKo
                      ? `스토리 1회(40화) 클리어 후 끝없는 심연 카오스 도전이 열립니다. (현재 클리어: ${hud.clearedStages.length}/40화)`
                      : `Complete the 40-Episode Story once to enter the endless Chaos Tower. (Cleared: ${hud.clearedStages.length}/40)`}
                  </p>
                </div>
              ) : (
                <div className={`${overlaySection} space-y-3 p-4`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#574b42]">
                      {isKo ? '최고 정복 층수' : 'Highest Cleared Floor'}
                    </span>
                    <span className="text-base font-extrabold text-[#704c24] tabular-nums">
                      {hud.highestInfiniteFloor}F
                    </span>
                  </div>
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-2">
                    <div className="flex items-center justify-between gap-2 sm:justify-start">
                      <label htmlFor="infinite-tower-floor-input" className="text-xs font-bold text-[#241c17]">
                        {isKo ? '도전 층 선택:' : 'Select Floor:'}
                      </label>
                      <input
                        id="infinite-tower-floor-input"
                        type="number"
                        min={1}
                        max={Math.max(1, hud.highestInfiniteFloor + 1)}
                        value={selectedTowerFloor}
                        onChange={(e) => setSelectedTowerFloor(Math.max(1, Number(e.target.value) || 1))}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') return;
                          e.stopPropagation();
                        }}
                        className={`min-h-11 w-24 rounded-sm border border-[#95877a] bg-[#faf7f0] px-3 text-base font-bold text-[#241c17] sm:text-sm ${overlayFocus}`}
                      />
                    </div>
                    <button
                      type="button"
                      data-testid="infinite-tower-enter-btn"
                      onClick={() => onLaunchInfiniteTower(selectedTowerFloor)}
                      className={`${overlayPrimary} w-full px-4 sm:w-auto sm:flex-1`}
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
              <div className={`${overlaySection} flex flex-wrap items-center justify-between gap-2 p-2.5`}>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#241c17]">
                  <Crown className="h-4 w-4 shrink-0 text-[#704c24]" aria-hidden="true" />
                  <span>
                    {isKo ? 'WebSocket 실시간 랭킹 동기화' : 'WebSocket Live Ranking Sync'}
                  </span>
                  <span className="rounded-sm border border-[#365f4d] bg-[#eaf3ee] px-1.5 py-0.5 text-[10px] font-bold text-[#286044]">
                    {hud.coopTransport === 'LIVE_GLOBAL'
                      ? strings.coopLiveGlobal
                      : hud.coopTransport === 'LIVE_LOCAL'
                        ? strings.coopLiveLocal
                        : strings.coopSolo}
                  </span>
                </div>
                <select
                  data-testid="ranking-episode-select"
                  aria-label={isKo ? '에피소드 선택' : 'Select Episode'}
                  value={rankEpisode}
                  onChange={(e) => setRankEpisode(Number(e.target.value))}
                  className={`min-h-11 rounded-sm border border-[#95877a] bg-[#faf7f0] px-3 text-xs font-bold text-[#241c17] ${overlayFocus}`}
                >
                  {Array.from({ length: 40 }, (_, i) => i + 1).map((ep) => (
                    <option key={ep} value={ep}>
                      {isKo ? `제 ${ep}화 아레나` : `Episode ${ep} Arena`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto border border-[#cfc3b5] bg-[#faf7f0]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#ded3c7] bg-[#f5eee3] text-[11px] font-bold text-[#574b42]">
                    <tr>
                      <th scope="col" className="px-3 py-2">#</th>
                      <th scope="col" className="px-3 py-2">{isKo ? '모험가' : 'Adventurer'}</th>
                      <th scope="col" className="px-3 py-2">{isKo ? '영웅' : 'Hero'}</th>
                      <th scope="col" className="px-3 py-2 text-right">{isKo ? '최고 점수' : 'Score'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankings.map((entry, idx) => {
                      const hDef = getQuestHeroDef(entry.heroId);
                      return (
                        <tr
                          key={entry.id}
                          className={`border-b border-[#ded3c7] ${
                            entry.isSelf ? 'bg-[#f8ebe7] font-extrabold text-[#241c17]' : 'text-[#241c17]'
                          }`}
                        >
                          <td className="px-3 py-2 font-extrabold text-[#704c24] tabular-nums">{idx + 1}</td>
                          <td className="px-3 py-2">
                            {entry.playerName}
                            {entry.isSelf && (
                              <span className="ml-1.5 rounded-sm bg-[#a12f35] px-1.5 py-0.5 text-[9px] font-bold text-[#faf7f0]">
                                ME
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-[11px] text-[#574b42]">
                            {isKo ? hDef.nameKo : hDef.nameEn} (Lv.{entry.level})
                          </td>
                          <td className="px-3 py-2 text-right font-extrabold text-[#286044] tabular-nums">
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
      </QuestOverlayPanel>
    </div>
  );
};
