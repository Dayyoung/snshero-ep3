import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  Check,
  Circle,
  Coins,
  Crown,
  Flame,
  Hammer,
  Landmark,
  Lock,
  RefreshCw,
  Share2,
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
import { shareQuestVictory } from '../shareBridge';
import {
  ELWIN_ALTAR_UPGRADES,
  getAltarDevotionSummary,
  getHeroFellowshipSummary,
  getTowerAscensionSummary,
  QUEST_HEROES,
  RARITY_COLORS,
  formatStatLabel,
  generateShopStock,
  getQuestHeroDef,
} from '../rpgData';
import { PORTRAITS } from '../storyCampaign';
import { computeAuthenticD2Mlvl, generateDiaVendorStock } from '../../dia/diaDropEngine';
import { DIA_D2_POTIONS } from '../../dia/diaD2ConsumablesAndRunes';
import { DIA_RARITY_STYLE, type DiaEquipItem, type DiaItemRarity, type DiaItemStats } from '../../dia/diaItemsData';
import {
  buyAltarSetPieceWithGold,
  buyDiaPotionWithGold,
  buyDiaVendorEquipWithGold,
  computeDiaVendorEquipPrice,
  getAltarClassSetDef,
  getAltarSetPieceCost,
  getDiaRpgState,
  sellDiaInventoryItemForGold,
  subscribeDiaRpg,
} from '../../dia/diaRpgState';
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
  facility: Exclude<ElwinFacilityId, 'tavern' | 'arcade' | 'mailbox' | 'library' | 'cinema' | 'supply_shop' | 'concert_hall' | 'kingsmarch' | 'colosseum' | 'class_sanctuary' | 'farm_altar'>;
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
  const [shopNotice, setShopNotice] = useState<string | null>(null);
  const [diaState, setDiaState] = useState(() => getDiaRpgState());
  const [rankEpisode, setRankEpisode] = useState<number>(hud.currentStage || 1);
  const [selectedTowerFloor, setSelectedTowerFloor] = useState<number>(
    Math.max(1, (hud.highestInfiniteFloor || 0) + 1),
  );
  const [towerShareStatus, setTowerShareStatus] = useState<'idle' | 'shared' | 'copied'>('idle');

  useEffect(() => subscribeDiaRpg((next) => setDiaState(next)), []);

  const vendorPotions = useMemo(() => DIA_D2_POTIONS.filter((p) => p.buyGold > 0), []);

  const diaShopStock = useMemo(() => {
    void shopRefreshTick;
    const reinc = diaState.profile.reincarnation || hud.reincarnation || 0;
    const mlvl = computeAuthenticD2Mlvl(Math.max(1, hud.currentStage || 1), reinc);
    return generateDiaVendorStock(mlvl, reinc);
  }, [diaState.profile.reincarnation, hud.currentStage, hud.reincarnation, shopRefreshTick]);

  const formatDiaVendorStats = (stats: DiaItemStats): string => {
    const out: string[] = [];
    if (stats.atk) out.push(`${isKo ? '공격' : 'ATK'} +${stats.atk}`);
    if (stats.rangedAtk) out.push(`${isKo ? '원거리' : 'Ranged'} +${stats.rangedAtk}`);
    if (stats.spellPct) out.push(`${isKo ? '주문력' : 'Spell'} +${stats.spellPct}%`);
    if (stats.def) out.push(`${isKo ? '방어' : 'DEF'} +${stats.def}`);
    if (stats.allSkills) out.push(`${isKo ? '스킬' : 'Skills'} +${stats.allSkills}`);
    if (stats.iasPct) out.push(`IAS +${stats.iasPct}%`);
    if (stats.fcrPct) out.push(`FCR +${stats.fcrPct}%`);
    if (stats.allRes) out.push(`${isKo ? '올레지' : 'Res'} +${stats.allRes}%`);
    if (stats.hp) out.push(`HP +${stats.hp}`);
    if (stats.mp) out.push(`MP +${stats.mp}`);
    if (stats.mfPct) out.push(`MF +${stats.mfPct}%`);
    return out.slice(0, 4).join(' · ') || (isKo ? '소켓 룬워드 베이스' : 'Runeword Socket Base');
  };

  const getDiaPaperBorder = (rarity: DiaItemRarity): string => {
    if (rarity === 'unique' || rarity === 'runeword') return 'border-[#b98a2c] bg-[#f8f0dc]';
    if (rarity === 'set') return 'border-[#2c7a4b] bg-[#ebf6ee]';
    if (rarity === 'rare') return 'border-[#c5a846] bg-[#faf5dc]';
    if (rarity === 'magic') return 'border-[#4a7490] bg-[#eaf2f7]';
    if (rarity === 'socketed') return 'border-[#64748b] bg-[#eef2f6]';
    return 'border-[#cfc3b5] bg-[#faf7f0]';
  };

  const selectedHeroDef = getQuestHeroDef(hud.activeHeroId);
  const infiniteUnlocked = hud.clearedStages.includes(40) || hud.reincarnation > 0;
  const rankings = useMemo(() => getEpisodeRankings(rankEpisode), [rankEpisode, hud.clearedStages.length]);

  const headerMeta: Record<
    Exclude<ElwinFacilityId, 'tavern' | 'arcade' | 'mailbox' | 'library' | 'cinema' | 'supply_shop' | 'concert_hall' | 'kingsmarch' | 'colosseum' | 'class_sanctuary' | 'farm_altar'>,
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
                    {hud.gold.toLocaleString()}G
                  </div>
                </div>
                <div className="border border-[#365f4d] bg-[#eaf3ee] p-3">
                  <div className="text-[11px] font-bold text-[#286044]">{isKo ? '금고 예치금 (안전)' : 'Banked Gold (Safe)'}</div>
                  <div data-testid="bank-vault-gold" className="mt-1 text-lg font-extrabold text-[#286044] tabular-nums">
                    {hud.bankGold.toLocaleString()}G
                  </div>
                </div>
              </div>

              <div className={`${overlaySection} space-y-2.5 p-3.5`}>
                <label htmlFor="elwin-bank-custom-amount" className="block text-xs font-extrabold text-[#241c17]">
                  {isKo ? '금액 직접 입력' : 'Custom Amount'}
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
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
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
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
                          <div className="mt-0.5 truncate text-[10px] tabular-nums text-[#574b42]">
                            {isKo ? hero.primaryAttack.nameKo : hero.primaryAttack.nameEn} ·{' '}
                            {isKo
                              ? `특성 Lv.${hero.traits.reduce((s, t) => s + (hud.heroTraits[t.id] || 0), 0)}`
                              : `Traits Lv.${hero.traits.reduce((s, t) => s + (hud.heroTraits[t.id] || 0), 0)}`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {(() => {
                const fellowship = getHeroFellowshipSummary(hud.heroTraits);
                return (
                  <div
                    data-testid="armory-hero-fellowship"
                    className={`${overlaySection} border-[#c7b59d] bg-[#f5eee3] p-2.5 text-[11px] leading-snug`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 font-extrabold text-[#704c24]">
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#9c7432]" aria-hidden="true" />
                        <span>
                          {fellowship.activeTier
                            ? isKo
                              ? `4인 결속 · ${fellowship.activeTier.nameKo}`
                              : `Party Fellowship · ${fellowship.activeTier.nameEn}`
                            : isKo
                              ? '4인 영웅 결속 마스터리'
                              : '4-Hero Fellowship Mastery'}
                        </span>
                      </span>
                      <span className="font-bold tabular-nums text-[#365f4d]">
                        {isKo
                          ? `총 Lv.${fellowship.totalRanks} · 육성 ${fellowship.trainedHeroes}/4`
                          : `Total Lv.${fellowship.totalRanks} · ${fellowship.trainedHeroes}/4 Trained`}
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] text-[#574b42]">
                      {fellowship.activeTier
                        ? isKo
                          ? `${fellowship.activeTier.summaryKo} · 비출전 영웅 특성 20% 자동 공명`
                          : `${fellowship.activeTier.summaryEn} · 20% Passive Trait Echo from benched heroes`
                        : isKo
                          ? '비출전 영웅의 특성도 20% 자동 공명됩니다. 총 특성 Lv.5 달성 시 엘윈 결속 I 해금.'
                          : 'Benched heroes echo 20% of their traits passively. Reach Total Lv.5 to unlock Fellowship I.'}
                      {fellowship.activeTier && fellowship.nextTier && (
                        <span className="font-bold text-[#704c24]">
                          {isKo
                            ? ` · 다음: ${fellowship.nextTier.nameKo} (Lv.${fellowship.nextTier.minRanks})`
                            : ` · Next: ${fellowship.nextTier.nameEn} (Lv.${fellowship.nextTier.minRanks})`}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}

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
                <div>
                  {isKo
                    ? '성진의 제단에 골드를 봉헌해 모든 영웅에게 공유되는 영구 축복을 해금하세요.'
                    : 'Offer Gold at the Star Altar for permanent account-wide blessings shared across all heroes.'}
                </div>
                {(() => {
                  const devotion = getAltarDevotionSummary(hud.altarLevels);
                  return (
                    <div
                      data-testid="altar-devotion-summary"
                      className="mt-1.5 flex flex-wrap items-center justify-between gap-1 border-t border-[#365f4d]/25 pt-1.5 text-[11px] font-bold tabular-nums"
                    >
                      <span>
                        {devotion.activeTier
                          ? isKo
                            ? `성소 헌신: ${devotion.activeTier.nameKo} (총 Lv.${devotion.totalLevel} · 공격 +${Math.round((devotion.activeTier.atkMult - 1) * 100)}% · 골드/경험치 +${devotion.activeTier.goldExpBonus}%)`
                            : `Sanctum: ${devotion.activeTier.nameEn} (Lv.${devotion.totalLevel} · ATK +${Math.round((devotion.activeTier.atkMult - 1) * 100)}% · Gold/XP +${devotion.activeTier.goldExpBonus}%)`
                          : isKo
                            ? `성소 헌신: 총 제단 Lv.${devotion.totalLevel}`
                            : `Sanctum Devotion: Total Altar Lv.${devotion.totalLevel}`}
                      </span>
                      {devotion.nextTier && (
                        <span className="text-[#704c24]">
                          {isKo
                            ? `다음 단계: Lv.${devotion.nextTier.minTotalLevel} (${devotion.nextTier.nameKo})`
                            : `Next: Lv.${devotion.nextTier.minTotalLevel} (${devotion.nextTier.nameEn})`}
                        </span>
                      )}
                    </div>
                  );
                })()}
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

              {/* ALL-MAX Unlock: Permanent Class Elite Set Imprinting (Active Even Without Equipping!) */}
              {(() => {
                const allAltarMaxed = ELWIN_ALTAR_UPGRADES.every(
                  (alt) => (hud.altarLevels[alt.id] || 0) >= alt.maxLevel,
                );
                const classSetDef = getAltarClassSetDef(diaState.profile.classId);
                const ownedPieceIds =
                  diaState.profile.unlockedAltarSetPieces?.[classSetDef.id] || [];
                const unlockedCount = ownedPieceIds.length;
                const totalPieces = classSetDef.pieces.length;
                const isFullSet = unlockedCount >= totalPieces;
                const currentGold = Math.max(hud.gold, diaState.liveGold || 0);

                if (!allAltarMaxed) {
                  return (
                    <div
                      data-testid="altar-class-set-locked"
                      className="rounded-sm border border-[#cfc3b5] bg-[#f5eee3] p-3 text-xs text-[#574b42]"
                    >
                      <div className="flex items-center gap-1.5 font-black text-[#241c17]">
                        <Lock className="h-3.5 w-3.5 text-[#704c24]" />
                        <span>
                          {isKo
                            ? '직업별 세트 영구 각인 (성진의 제단 ALL MAX 해금)'
                            : 'Permanent Class Set Imprint (Unlocks at Star Altar ALL MAX)'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed">
                        {isKo
                          ? '성진의 제단 모든 축복을 MAX로 달성하면 각 직업의 최상급 세트 효과를 부위별로 영구 구매할 수 있습니다. 모든 부위를 구매하면 장비를 착용하지 않아도 세트 효과가 상시 적용됩니다.'
                          : 'Max out every Star Altar blessing to permanently purchase your class Elite Set pieces. Once unlocked, partial & full set bonuses apply permanently even without equipping the items.'}
                      </p>
                    </div>
                  );
                }

                return (
                  <div
                    data-testid="altar-class-set-panel"
                    className="space-y-2.5 rounded-sm border border-[#365f4d] bg-[#eaf3ee] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-black text-[#1f4233]">
                          <Sparkles className="h-4 w-4 text-[#286044]" />
                          <span>
                            {isKo
                              ? `직업 세트 영구 각인 · ${classSetDef.nameKo}`
                              : `Class Set Imprint · ${classSetDef.nameEn}`}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#286044]">
                          {isKo
                            ? '각인한 부위와 세트 효과는 장비를 착용하지 않아도 영구 상시 적용됩니다.'
                            : 'Imprinted pieces and set bonuses remain permanently active even without equipping them.'}
                        </p>
                      </div>
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[11px] font-black tabular-nums ${
                          isFullSet
                            ? 'border-[#b98a2c] bg-[#fbf2dc] text-[#704c24]'
                            : 'border-[#365f4d] bg-[#faf7f0] text-[#1f4233]'
                        }`}
                      >
                        {isFullSet ? (
                          <span className="inline-flex items-center gap-1">
                            <Crown className="h-3 w-3 shrink-0" aria-hidden="true" />
                            {isKo
                              ? `풀세트 완성 (${unlockedCount}/${totalPieces})`
                              : `FULL SET (${unlockedCount}/${totalPieces})`}
                          </span>
                        ) : (
                          `${unlockedCount}/${totalPieces}`
                        )}
                      </span>
                    </div>

                    {shopNotice && (
                      <div className="rounded-sm border border-[#365f4d] bg-[#faf7f0] px-2.5 py-1.5 text-[11px] font-bold text-[#1f4233]">
                        {shopNotice}
                      </div>
                    )}

                    <div className="space-y-1.5">
                      {classSetDef.pieces.map((piece, idx) => {
                        const isOwned = ownedPieceIds.includes(piece.pieceId);
                        const cost = getAltarSetPieceCost(idx);
                        const canAfford = currentGold >= cost;
                        return (
                          <div
                            key={piece.pieceId}
                            className={`${overlaySection} flex flex-wrap items-center justify-between gap-2 p-2`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs font-black text-[#241c17]">
                                <span>{isKo ? piece.nameKo : piece.nameEn}</span>
                                <span className="rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-1.5 py-0.5 text-[10px] font-bold text-[#704c24]">
                                  {((piece as { slot?: string; baseId?: string }).slot || piece.baseId || 'SET').toUpperCase()}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#574b42]">
                                {formatDiaVendorStats(piece.stats)}
                              </div>
                            </div>
                            <button
                              type="button"
                              data-testid={`altar-set-buy-${piece.pieceId}`}
                              disabled={isOwned || !canAfford}
                              onClick={() => {
                                const res = buyAltarSetPieceWithGold(classSetDef.id, piece.pieceId, idx);
                                setShopNotice(isKo ? res.msgKo : res.msgEn);
                              }}
                              className={`min-h-[44px] min-w-[104px] tabular-nums ${
                                isOwned
                                  ? SAGE_CTA
                                  : canAfford
                                    ? overlayPrimary
                                    : overlaySecondary
                              }`}
                            >
                              {isOwned
                                ? isKo
                                  ? '각인 완료'
                                  : 'IMPRINTED'
                                : `${cost.toLocaleString()}G`}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Active Partial & Full Set Bonus Tracker */}
                    <div className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] p-2.5 space-y-1 text-[11px]">
                      <div className="font-black text-[#241c17]">
                        {isKo ? '세트 보너스 발동 현황' : 'Set Bonus Activation'}
                      </div>
                      {classSetDef.partialBonuses.map((pb) => {
                        const active = unlockedCount >= pb.minPieces;
                        return (
                          <div
                            key={pb.minPieces}
                            className={`flex items-center gap-1.5 ${active ? 'font-bold text-[#286044]' : 'text-[#8c7f73]'}`}
                          >
                            {active ? (
                              <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                            ) : (
                              <Circle className="h-2.5 w-2.5 shrink-0 opacity-60" aria-hidden="true" />
                            )}
                            <span>{isKo ? pb.labelKo : pb.labelEn}</span>
                          </div>
                        );
                      })}
                      <div className={`flex items-center gap-1.5 ${isFullSet ? 'font-black text-[#a12f35]' : 'text-[#8c7f73]'}`}>
                        {isFullSet ? (
                          <Crown className="h-3 w-3 shrink-0" aria-hidden="true" />
                        ) : (
                          <Circle className="h-2.5 w-2.5 shrink-0 opacity-60" aria-hidden="true" />
                        )}
                        <span>{isKo ? classSetDef.fullBonus.labelKo : classSetDef.fullBonus.labelEn}</span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* 4. DIABLO II FORGE & SUPPLY SHOP */}
          {facility === 'shop' && (
            <div className="space-y-4">
              {shopNotice && (
                <div
                  data-testid="d2-shop-notice"
                  className="rounded-sm border border-[#365f4d] bg-[#e9f3ee] px-3 py-2 text-xs font-extrabold text-[#1f4233]"
                >
                  {shopNotice}
                </div>
              )}

              {/* Diablo II Vendor Potions (Healing / Mana / Antidote / Thawing / Stamina / Throwing) */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#241c17] sm:text-sm">
                    {isKo ? '디아블로 II 물약 상점 (아카라 · 라이산더)' : 'Diablo II Potions (Akara · Lysander)'}
                  </span>
                </div>
                <div className="grid max-h-60 grid-cols-1 gap-2 overflow-y-auto overscroll-contain sm:grid-cols-2">
                  {vendorPotions.map((pot) => {
                    const owned = diaState.profile.potions[pot.id] || 0;
                    const currentGold = Math.max(hud.gold, diaState.liveGold || 0);
                    const canBuy = currentGold >= pot.buyGold;
                    return (
                      <div
                        key={pot.id}
                        data-testid={`shop-d2-potion-${pot.id}`}
                        className={`${overlaySection} flex items-center justify-between gap-2 p-2.5`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3]">
                            <img
                              src={pot.iconUrl}
                              alt={isKo ? pot.nameKo : pot.nameEn}
                              className="h-8 w-8 object-contain"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-extrabold text-[#241c17]">
                              {isKo ? pot.nameKo : pot.nameEn}{' '}
                              <span className="text-[#704c24]">({owned})</span>
                            </div>
                            <div className="text-[11px] leading-snug text-[#574b42] break-keep">
                              {isKo ? pot.descKo : pot.descEn}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`shop-buy-d2-potion-${pot.id}`}
                          disabled={!canBuy}
                          onClick={() => {
                            const res = buyDiaPotionWithGold(pot.id);
                            setShopNotice(isKo ? res.msgKo : res.msgEn);
                          }}
                          className={`${pot.kind === 'mana' ? SAGE_CTA : overlayPrimary} shrink-0 tabular-nums`}
                        >
                          {pot.buyGold}G
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Diablo II Blacksmith Gear & Socketed Runeword Bases */}
              <div>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#241c17] sm:text-sm">
                    <Swords className="h-3.5 w-3.5 shrink-0 text-[#a12f35]" aria-hidden="true" />
                    <span>
                      {isKo
                        ? '디아블로 II 대장간 특선 장비 · 룬워드 소켓 베이스 (찰시 · 파라)'
                        : 'Diablo II Blacksmith Stock & Runeword Bases (Charsi · Fara)'}
                    </span>
                  </span>
                  <button
                    type="button"
                    data-testid="shop-refresh-btn"
                    onClick={() => setShopRefreshTick((t) => t + 1)}
                    className={`${overlaySecondary} inline-flex w-full items-center justify-center gap-1.5 sm:w-auto`}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isKo ? '진열 새로고침' : 'Refresh Stock'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {diaShopStock.map((item) => {
                    const price = computeDiaVendorEquipPrice(item);
                    const rs = DIA_RARITY_STYLE[item.rarity] || DIA_RARITY_STYLE.normal;
                    const currentGold = Math.max(hud.gold, diaState.liveGold || 0);
                    return (
                      <div
                        key={item.id}
                        data-testid={`shop-d2-gear-${item.id}`}
                        className={`flex items-center justify-between gap-2.5 border p-2.5 ${getDiaPaperBorder(item.rarity)}`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3]">
                            <img
                              src={item.iconUrl || '/dia-assets/items/wpn_short_sword.png'}
                              alt={isKo ? item.nameKo : item.nameEn}
                              className="h-8 w-8 object-contain"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1">
                              <span
                                className="inline-block rounded-sm border px-1.5 py-0.5 text-[10px] font-bold"
                                style={{ borderColor: rs.color, color: rs.color, backgroundColor: '#1f1916' }}
                              >
                                {isKo ? rs.labelKo : rs.labelEn} · Req {item.reqLevel}
                              </span>
                              {(item.maxSockets || 0) > 0 && (
                                <span className="rounded-sm border border-[#cfc3b5] bg-[#efe3ce] px-1.5 py-0.5 text-[10px] font-bold text-[#574b42]">
                                  {item.maxSockets}os
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 break-words text-xs font-extrabold leading-snug text-[#241c17]">
                              {isKo ? item.nameKo : item.nameEn}
                            </div>
                            <div className="text-[11px] text-[#574b42]">
                              {formatDiaVendorStats(item.stats)}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`shop-buy-d2-gear-${item.id}`}
                          disabled={currentGold < price}
                          onClick={() => {
                            const res = buyDiaVendorEquipWithGold(item, price);
                            setShopNotice(isKo ? res.msgKo : res.msgEn);
                          }}
                          className={`${overlayPrimary} shrink-0 tabular-nums`}
                        >
                          {price.toLocaleString()}G
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sell from D2 Inventory */}
              <div>
                <div className="mb-2 text-xs font-extrabold text-[#241c17]">
                  {isKo
                    ? `D2 보유 장비 판매 (${diaState.profile.inventory.length}/40개)`
                    : `Sell D2 Bag Items (${diaState.profile.inventory.length}/40)`}
                </div>
                {diaState.profile.inventory.length === 0 ? (
                  <div className={`${overlaySection} p-3 text-center text-xs text-[#574b42]`}>
                    {isKo ? '판매할 D2 장비가 없습니다.' : 'No D2 items in bag to sell.'}
                  </div>
                ) : (
                  <div className="grid max-h-52 grid-cols-1 gap-2 overflow-y-auto overscroll-contain sm:grid-cols-2">
                    {diaState.profile.inventory.slice(0, 20).map((item) => {
                      const sellPrice = Math.max(
                        25,
                        Math.min(35000, Math.round(computeDiaVendorEquipPrice(item) * 0.45)),
                      );
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between gap-2 border p-2 ${getDiaPaperBorder(item.rarity)}`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <img
                              src={item.iconUrl || '/dia-assets/items/wpn_short_sword.png'}
                              alt={isKo ? item.nameKo : item.nameEn}
                              className="h-8 w-8 shrink-0 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] object-contain p-0.5"
                            />
                            <span className="break-words text-xs font-bold leading-snug text-[#241c17]">
                              {isKo ? item.nameKo : item.nameEn}
                            </span>
                          </div>
                          <button
                            type="button"
                            data-testid={`shop-sell-d2-gear-${item.id}`}
                            onClick={() => {
                              const res = sellDiaInventoryItemForGold(item.id);
                              setShopNotice(isKo ? res.msgKo : res.msgEn);
                            }}
                            className={`${SAGE_CTA} shrink-0 tabular-nums`}
                          >
                            +{sellPrice.toLocaleString()}G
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
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-bold text-[#574b42]">
                        {isKo ? '최고 정복 층수' : 'Highest Cleared Floor'}
                      </span>
                      <span className="text-base font-extrabold text-[#704c24] tabular-nums">
                        {hud.highestInfiniteFloor}F
                      </span>
                    </div>
                    {hud.highestInfiniteFloor > 0 && (
                      <button
                        type="button"
                        data-testid="infinite-tower-share-btn"
                        onClick={async () => {
                          const res = await shareQuestVictory({
                            lang,
                            mode: 'infinite_tower',
                            episode: hud.currentStage || 1,
                            stageTitle: isKo
                              ? `무한의 탑 ${hud.highestInfiniteFloor}층`
                              : `Infinite Tower Floor ${hud.highestInfiniteFloor}`,
                            heroName: isKo ? selectedHeroDef.nameKo : selectedHeroDef.nameEn,
                            towerFloor: hud.highestInfiniteFloor,
                            reincarnation: hud.reincarnation || 0,
                            level: hud.level || 1,
                          });
                          if (res === 'shared' || res === 'copied') {
                            setTowerShareStatus(res);
                            window.setTimeout(() => setTowerShareStatus('idle'), 2600);
                          }
                        }}
                        className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-sm border border-[#9c7432] bg-[#efe3ce] px-3 text-xs font-extrabold text-[#704c24] hover:bg-[#e6d5b8] ${overlayFocus}`}
                      >
                        {towerShareStatus === 'idle' ? (
                          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Check className="h-3.5 w-3.5 text-[#365f4d]" aria-hidden="true" />
                        )}
                        <span>
                          {towerShareStatus === 'copied'
                            ? isKo
                              ? '복사됨'
                              : 'Copied'
                            : towerShareStatus === 'shared'
                              ? isKo
                                ? '공유됨'
                                : 'Shared'
                              : isKo
                                ? '기록 공유'
                                : 'Share'}
                        </span>
                      </button>
                    )}
                  </div>
                  {(() => {
                    const asc = getTowerAscensionSummary(hud.highestInfiniteFloor);
                    return (
                      <div
                        data-testid="tower-ascension-summary"
                        className="rounded-sm border border-[#d6c29d]/80 bg-[#f5eee3] px-2.5 py-1.5 text-[11px] font-bold text-[#574b42]"
                      >
                        {asc.activeTier ? (
                          <span>
                            <strong className="text-[#704c24]">
                              {isKo ? `탑 승천 · ${asc.activeTier.nameKo}` : `Ascension · ${asc.activeTier.nameEn}`}
                            </strong>
                            {isKo
                              ? ` · 공격 +${Math.round((asc.activeTier.atkMult - 1) * 100)}% · 체력 +${Math.round((asc.activeTier.hpMult - 1) * 100)}% · 치명 +${asc.activeTier.critChanceBonus}% · 매찬 +${asc.activeTier.magicFindBonus}%`
                              : ` · ATK +${Math.round((asc.activeTier.atkMult - 1) * 100)}% · HP +${Math.round((asc.activeTier.hpMult - 1) * 100)}% · Crit +${asc.activeTier.critChanceBonus}% · MF +${asc.activeTier.magicFindBonus}%`}
                            {asc.nextTier
                              ? isKo
                                ? ` (다음: ${asc.nextTier.minFloor}F)`
                                : ` (Next: ${asc.nextTier.minFloor}F)`
                              : isKo
                                ? ' (최고 단계)'
                                : ' (MAX)'}
                          </span>
                        ) : asc.nextTier ? (
                          <span>
                            {isKo
                              ? `탑 승천 보너스: ${asc.nextTier.minFloor}F 돌파 시 영구 공격 +${Math.round((asc.nextTier.atkMult - 1) * 100)}% · 체력 +${Math.round((asc.nextTier.hpMult - 1) * 100)}% 해금`
                              : `Tower Ascension: Clear ${asc.nextTier.minFloor}F for permanent ATK +${Math.round((asc.nextTier.atkMult - 1) * 100)}% & HP +${Math.round((asc.nextTier.hpMult - 1) * 100)}%`}
                          </span>
                        ) : null}
                      </div>
                    );
                  })()}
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
                    {isKo ? '실시간 글로벌 랭킹 동기화' : 'Live Global Ranking Sync'}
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
                      <th scope="col" className="whitespace-nowrap px-2 py-2 sm:px-3">#</th>
                      <th scope="col" className="px-2 py-2 sm:px-3">{isKo ? '모험가' : 'Adventurer'}</th>
                      <th scope="col" className="whitespace-nowrap px-2 py-2 sm:px-3">{isKo ? '영웅' : 'Hero'}</th>
                      <th scope="col" className="whitespace-nowrap px-2 py-2 text-right sm:px-3">{isKo ? '최고점수' : 'Score'}</th>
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
                          <td className="whitespace-nowrap px-2 py-2 font-extrabold text-[#704c24] tabular-nums sm:px-3">{idx + 1}</td>
                          <td className="max-w-[130px] truncate px-2 py-2 sm:max-w-none sm:px-3">
                            {entry.playerName}
                            {entry.isSelf && (
                              <span className="ml-1.5 rounded-sm bg-[#a12f35] px-1.5 py-0.5 text-[9px] font-bold text-[#faf7f0]">
                                {isKo ? '나' : 'ME'}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-2 py-2 text-[11px] text-[#574b42] sm:px-3">
                            {isKo ? hDef.nameKo : hDef.nameEn} <span className="tabular-nums">Lv.{entry.level}</span>
                          </td>
                          <td className="whitespace-nowrap px-2 py-2 text-right font-extrabold text-[#286044] tabular-nums sm:px-3">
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
