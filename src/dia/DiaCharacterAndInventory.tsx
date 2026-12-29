import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpCircle,
  Backpack,
  BookOpen,
  Box,
  Check,
  Coins,
  FlaskConical,
  Gem,
  Hammer,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { DIA_CLASS_MAP } from './diaSkillsData';
import {
  getD2FcrFrames,
  getD2FhrStunReduction,
  getD2FrwSpeedMult,
  getD2IasAttackSpeedMult,
} from './diaD2CombatFormulas';
import {
  DIA_BAG_CAPACITY,
  DIA_STASH_CAPACITY,
  assignPotionToBelt,
  autoEquipBestDiaGear,
  autoInvestRecommendedDiaStats,
  setAutoOptimizeOnEpisodeClear,
  buyDiaPotionWithGold,
  collectDiaDropPayload,
  cubeCraftItem,
  cubeCraftRejuvPotion,
  cubeRepairWithRune,
  cubeRerollMagicItem,
  cubeSocketNormalItem,
  cubeUnsocketItem,
  cubeUpgradeEquipTier,
  cubeUpgradeGem,
  cubeUpgradePotion,
  cubeUpgradeRune,
  discardOrSellDiaBagItem,
  equipDiaItem,
  estimateDiaItemSellGold,
  estimateDiaTotalRepairGold,
  getCubeSocketRecipeForSlot,
  getCubeUpgradeRecipeForItem,
  getDiaGrantGoldHandler,
  grantHoradricTestBundle,
  investDiaStat,
  repairDiaEquipmentAll,
  sellUncheckedDiaBagItems,
  setDiaPlayersCount,
  socketIntoDiaItem,
  storeDiaItemInStash,
  swapDiaWeaponSet,
  takeDiaItemFromStash,
  toggleDiaBagItemProtected,
  unequipDiaItem,
  unsocketDiaItemWithHel,
  useDiaBeltSlot,
  useDiaPotion,
  type DiaCoreStats,
  type DiaDerivedStats,
  type DiaItemTargetRef,
  type DiaRpgProfile,
  type DiaUiMode,
} from './diaRpgState';
import { DiaMercenaryTab, DiaTownServicesTab } from './DiaTownServicesPanel';
import {
  DIA_EQUIP_SLOTS,
  computeDiaWeaponDisplayRange,
  getD2ClassShieldBlockBonus,
  getD2WeaponClassLabel,
  getD2WeaponSpeedMeta,
  type DiaEquipItem,
  type DiaEquipSlot,
  type DiaItemRarity,
  type DiaItemStats,
} from './diaItemsData';
import {
  DIA_D2_GEMS,
  DIA_D2_GEM_MAP,
  DIA_D2_POTIONS,
  DIA_D2_POTION_MAP,
  DIA_D2_RUNES,
  DIA_D2_RUNE_MAP,
  type DiaGemFamily,
} from './diaD2ConsumablesAndRunes';
import {
  DIA_D2_RUNEWORDS,
  DIA_D2_SET_MAP,
  getRunewordSocketHints,
} from './diaD2UniquesSetsRunewords';
import {
  computeD2DropOddsReport,
  computePlayersNoDropBreakdown,
  rollForcedD2CategoryDrop,
} from './diaDropEngine';
import { DiaClassEmblem } from './DiaSkillIcons';

export type DiaInvSubTab = 'gear' | 'stash' | 'merc' | 'potions' | 'cube' | 'town';

/* ============================================================================
 * High-Contrast Paper-Theme Rarity Palette (docs/Design.md + Authentic D2 Tiers)
 * ========================================================================== */

const PAPER_RARITY_BADGE: Record<
  DiaItemRarity,
  { text: string; bg: string; border: string; labelKo: string; labelEn: string }
> = {
  low: {
    text: '#6b6058',
    bg: '#efe9e0',
    border: '#bfb4a7',
    labelKo: '저품질',
    labelEn: 'Low Quality',
  },
  normal: {
    text: '#241c17',
    bg: '#faf7f0',
    border: '#c7baa9',
    labelKo: '일반',
    labelEn: 'Normal',
  },
  superior: {
    text: '#1c1511',
    bg: '#f4ece0',
    border: '#8f7d6a',
    labelKo: '고급',
    labelEn: 'Superior',
  },
  socketed: {
    text: '#475569',
    bg: '#eef2f6',
    border: '#94a3b8',
    labelKo: '소켓(홈)',
    labelEn: 'Socketed',
  },
  magic: {
    text: '#1d4ed8',
    bg: '#eff6ff',
    border: '#60a5fa',
    labelKo: '매직',
    labelEn: 'Magic',
  },
  rare: {
    text: '#854d0e',
    bg: '#fef9c3',
    border: '#eab308',
    labelKo: '레어',
    labelEn: 'Rare',
  },
  crafted: {
    text: '#c2410c',
    bg: '#fff7ed',
    border: '#fb923c',
    labelKo: '크래프트',
    labelEn: 'Crafted',
  },
  set: {
    text: '#15803d',
    bg: '#ecfdf3',
    border: '#22c55e',
    labelKo: '세트',
    labelEn: 'Set',
  },
  unique: {
    text: '#7c4a0d',
    bg: '#fbf2dc',
    border: '#c5942c',
    labelKo: '유니크(전설)',
    labelEn: 'Unique',
  },
  runeword: {
    text: '#9a3412',
    bg: '#ffedd5',
    border: '#ea580c',
    labelKo: '룬어(Runeword)',
    labelEn: 'Runeword',
  },
};

function renderItemIconOverlays(item: DiaEquipItem | null | undefined) {
  if (!item) return null;
  const maxS = Math.min(6, item.maxSockets || 0);
  const filled = item.socketed || [];
  return (
    <>
      {item.ethereal && <span className="dia-eth-corner-tag">ETH</span>}
      {maxS > 0 && (
        <span className="dia-socket-dots" aria-hidden="true">
          {Array.from({ length: maxS }).map((_, idx) => {
            const ent = filled[idx];
            return (
              <span
                key={idx}
                className="dia-socket-dot"
                data-kind={ent ? ent.kind : 'empty'}
              />
            );
          })}
        </span>
      )}
    </>
  );
}

function formatD2StatLines(stats: DiaItemStats, lang: 'ko' | 'en', skipBaseAtk = false): string[] {
  const ko = lang === 'ko';
  const lines: string[] = [];
  if (stats.allSkills) lines.push(ko ? `모든 스킬 +${stats.allSkills}` : `+${stats.allSkills} to All Skills`);
  if (stats.teleport) lines.push(ko ? '+1 텔레포트 (직업 제한 없음)' : '+1 to Teleport');
  if (stats.convictionAura) lines.push(ko ? '장착 시 12레벨 선고 오라 발동' : 'Lv.12 Conviction Aura When Equipped');
  if (stats.meditationAura) lines.push(ko ? '장착 시 17레벨 명상 오라 발동' : 'Lv.17 Meditation Aura When Equipped');
  if (stats.sunderElement) {
    const mapKo: Record<string, string> = {
      fire: '화염 파괴참 (적 화염 면역 95%로 파괴)',
      cold: '냉기 파괴참 (적 냉기 면역 95%로 파괴)',
      lightning: '번개 파괴참 (적 번개 면역 95%로 파괴)',
      poison: '독 파괴참 (적 독 면역 95%로 파괴)',
      physical: '물리 파괴참 (적 물리 면역 95%로 파괴)',
      magic: '마법 파괴참 (적 마법 면역 95%로 파괴)',
    };
    lines.push(ko ? mapKo[stats.sunderElement] || '면역 파괴' : `Sunders ${stats.sunderElement} Immunity`);
  }
  if (stats.atk && !skipBaseAtk) lines.push(ko ? `근접 피해 +${stats.atk}` : `Melee Damage +${stats.atk}`);
  if (stats.rangedAtk && !skipBaseAtk) lines.push(ko ? `원거리 피해 +${stats.rangedAtk}` : `Ranged Damage +${stats.rangedAtk}`);
  if (stats.edPct) lines.push(ko ? `증가된 피해 +${stats.edPct}%` : `+${stats.edPct}% Enhanced Damage`);
  if (stats.spellPct) lines.push(ko ? `주문 위력 +${stats.spellPct}%` : `+${stats.spellPct}% Spell Power`);
  if (stats.def) lines.push(ko ? `방어력 +${stats.def}` : `Defense +${stats.def}`);
  if (stats.edefPct) lines.push(ko ? `방어력 증가 +${stats.edefPct}%` : `+${stats.edefPct}% Enhanced Defense`);
  if (stats.blockPct) lines.push(ko ? `막기 확률 +${stats.blockPct}%` : `+${stats.blockPct}% Chance to Block`);
  if (stats.ar) lines.push(ko ? `명중률 +${stats.ar}` : `+${stats.ar} to Attack Rating`);
  if (stats.iasPct) lines.push(ko ? `공격 속도 +${stats.iasPct}%` : `+${stats.iasPct}% Increased Attack Speed`);
  if (stats.fcrPct) lines.push(ko ? `시전 속도 +${stats.fcrPct}%` : `+${stats.fcrPct}% Faster Cast Rate`);
  if (stats.frwPct) lines.push(ko ? `달리기/걷기 속도 +${stats.frwPct}%` : `+${stats.frwPct}% Faster Run/Walk`);
  if (stats.fhrPct) lines.push(ko ? `타격 회복 속도 +${stats.fhrPct}%` : `+${stats.fhrPct}% Faster Hit Recovery`);
  if (stats.critPct) lines.push(ko ? `치명타 확률 +${stats.critPct}%` : `+${stats.critPct}% Critical Strike`);
  if (stats.cbPct) lines.push(ko ? `강타 확률 ${stats.cbPct}%` : `${stats.cbPct}% Chance of Crushing Blow`);
  if (stats.dsPct) lines.push(ko ? `치명적 공격 ${stats.dsPct}%` : `${stats.dsPct}% Deadly Strike`);
  if (stats.owPct) lines.push(ko ? `상처 악화 ${stats.owPct}%` : `${stats.owPct}% Open Wounds`);
  if (stats.lifeStealPct) lines.push(ko ? `적중당 생명력 ${stats.lifeStealPct}% 훔침` : `${stats.lifeStealPct}% Life Stolen per Hit`);
  if (stats.manaStealPct) lines.push(ko ? `적중당 마나 ${stats.manaStealPct}% 훔침` : `${stats.manaStealPct}% Mana Stolen per Hit`);
  if (stats.laek) lines.push(ko ? `적 처치 시 생명력 +${stats.laek}` : `+${stats.laek} Life After Each Kill`);
  if (stats.maek) lines.push(ko ? `적 처치 시 마나 +${stats.maek}` : `+${stats.maek} Mana After Each Kill`);
  if (stats.str) lines.push(ko ? `힘 +${stats.str}` : `+${stats.str} to Strength`);
  if (stats.dex) lines.push(ko ? `민첩 +${stats.dex}` : `+${stats.dex} to Dexterity`);
  if (stats.vit) lines.push(ko ? `활력 +${stats.vit}` : `+${stats.vit} to Vitality`);
  if (stats.ene) lines.push(ko ? `마력 +${stats.ene}` : `+${stats.ene} to Energy`);
  if (stats.hp) lines.push(ko ? `생명력 +${stats.hp}` : `+${stats.hp} to Life`);
  if (stats.mp) lines.push(ko ? `마나 +${stats.mp}` : `+${stats.mp} to Mana`);
  const signed = (v: number) => (v >= 0 ? `+${v}` : `${v}`);
  if (stats.allRes) lines.push(ko ? `모든 저항 ${signed(stats.allRes)}%` : `All Resistances ${signed(stats.allRes)}%`);
  if (stats.fireRes) lines.push(ko ? `화염 저항 ${signed(stats.fireRes)}%` : `Fire Resist ${signed(stats.fireRes)}%`);
  if (stats.coldRes) lines.push(ko ? `냉기 저항 ${signed(stats.coldRes)}%` : `Cold Resist ${signed(stats.coldRes)}%`);
  if (stats.lightRes) lines.push(ko ? `번개 저항 ${signed(stats.lightRes)}%` : `Lightning Resist ${signed(stats.lightRes)}%`);
  if (stats.poisonRes) lines.push(ko ? `독 저항 ${signed(stats.poisonRes)}%` : `Poison Resist ${signed(stats.poisonRes)}%`);
  if (stats.enemyFireRes) lines.push(ko ? `적 화염 저항 -${stats.enemyFireRes}%` : `-${stats.enemyFireRes}% to Enemy Fire Resistance`);
  if (stats.enemyColdRes) lines.push(ko ? `적 냉기 저항 -${stats.enemyColdRes}%` : `-${stats.enemyColdRes}% to Enemy Cold Resistance`);
  if (stats.enemyLightRes) lines.push(ko ? `적 번개 저항 -${stats.enemyLightRes}%` : `-${stats.enemyLightRes}% to Enemy Lightning Resistance`);
  if (stats.enemyPoisonRes) lines.push(ko ? `적 독 저항 -${stats.enemyPoisonRes}%` : `-${stats.enemyPoisonRes}% to Enemy Poison Resistance`);
  if (stats.drPct) lines.push(ko ? `물리 피해 감소 ${stats.drPct}%` : `Damage Reduced by ${stats.drPct}%`);
  if (stats.cannotBeFrozen) lines.push(ko ? '빙결되지 않음' : 'Cannot Be Frozen');
  if (stats.indestructible) lines.push(ko ? '파괴 불가' : 'Indestructible');
  if (stats.mfPct) lines.push(ko ? `매직 아이템 발견 확률 +${stats.mfPct}%` : `+${stats.mfPct}% Better Chance of Getting Magic Items`);
  if (stats.gfPct) lines.push(ko ? `몬스터로부터 얻는 골드 +${stats.gfPct}%` : `+${stats.gfPct}% Extra Gold from Monsters`);
  if (stats.reqPct) lines.push(ko ? `착용 요구치 ${stats.reqPct}%` : `Requirements ${stats.reqPct}%`);
  return lines;
}

/* ============================================================================
 * 1. CHARACTER PANEL (Left Side of Sheet Modal / Mobile Character Tab)
 * ========================================================================== */

interface DiaCharacterPanelProps {
  profile: DiaRpgProfile;
  derived: DiaDerivedStats;
  liveGold: number;
  lang: 'ko' | 'en';
  uiMode?: DiaUiMode;
  onOpenSanctuary?: () => void;
  onOpenClassModal: () => void;
}

export const DiaCharacterPanel: React.FC<DiaCharacterPanelProps> = ({
  profile,
  derived,
  liveGold,
  lang,
  uiMode = 'simple',
  onOpenClassModal,
}) => {
  const ko = lang === 'ko';
  const isSimple = uiMode === 'simple';
  const cls = profile.classId ? DIA_CLASS_MAP[profile.classId] : null;
  const unspent = profile.unspentStatPoints;
  const totalRes = derived.fireRes + derived.coldRes + derived.lightRes + derived.poisonRes;
  const maxTotalRes =
    derived.maxFireRes + derived.maxColdRes + derived.maxLightRes + derived.maxPoisonRes;

  const coreRows: Array<{
    key: keyof DiaCoreStats;
    labelKo: string;
    labelEn: string;
    subKo: string;
    subEn: string;
    val: number;
  }> = [
    {
      key: 'str',
      labelKo: '힘 (STR)',
      labelEn: 'Strength',
      subKo: '근접 피해 · 중갑 착용',
      subEn: 'Melee Dmg · Heavy Gear',
      val: derived.str,
    },
    {
      key: 'dex',
      labelKo: '민첩 (DEX)',
      labelEn: 'Dexterity',
      subKo: '명중 · 방패 막기 · 원거리',
      subEn: 'AR · Block · Ranged',
      val: derived.dex,
    },
    {
      key: 'vit',
      labelKo: '활력 (VIT)',
      labelEn: 'Vitality',
      subKo: '생명력 · 물약 2배 회복율',
      subEn: 'Life · 2x Potion Crit',
      val: derived.vit,
    },
    {
      key: 'ene',
      labelKo: '마력 (ENE)',
      labelEn: 'Energy',
      subKo: '최대 마나 · 주문 위력',
      subEn: 'Max Mana · Spell Power',
      val: derived.ene,
    },
  ];

  return (
    <div className="space-y-3 text-[#241c17]">
      {/* Hero Header Card */}
      <div className="dia-paper-inset rounded-sm p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#faf7f0]">
              {cls ? <DiaClassEmblem classId={cls.id} size={22} /> : <Shield size={20} color="#a12f35" />}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-black text-[#241c17]">
                {profile.nickname || (ko ? '카단' : 'Kadan')}
              </div>
              <div className="text-xs font-bold text-[#704c24]">
                Lv.{profile.level}{' '}
                {cls ? (ko ? cls.nameKo : cls.nameEn) : ko ? '모험가 (미전직)' : 'Novice'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-2.5 py-1 text-xs font-black text-[#704c24] dia-tabular">
              <Coins size={13} aria-hidden="true" />
              <span>{liveGold.toLocaleString()}G</span>
            </div>
          </div>
        </div>

        {!cls && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={onOpenClassModal}
              className="dia-crimson-btn min-h-[44px] px-3 text-xs font-black"
            >
              {ko ? '직업 선택하기' : 'Choose Class'}
            </button>
          </div>
        )}
      </div>

      {/* Authentic Diablo II /players 1..8 Difficulty & NoDrop Selector (Veteran Mode) */}
      {!isSimple && (
        <div className="dia-paper-inset rounded-sm p-2.5">
          <div className="flex items-center justify-between text-xs font-black text-[#241c17]">
            <span className="flex items-center gap-1.5">
              <Users size={13} color="#a12f35" aria-hidden="true" />
              <span>{ko ? '디아블로 II 인원수 보정 (/players)' : 'D2 /players NoDrop Scaling'}</span>
            </span>
            <span className="text-[11px] font-black text-[#a12f35] dia-tabular">
              /players {profile.playersCount}
            </span>
          </div>
          <div className="mt-1.5 grid grid-cols-8 gap-1">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
              const active = profile.playersCount === n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDiaPlayersCount(n)}
                  className={`min-h-[44px] rounded-sm border text-xs font-black dia-tabular ${
                    active
                      ? 'border-[#a12f35] bg-[#a12f35] text-[#faf7f0]'
                      : 'border-[#cfc3b5] bg-[#faf7f0] text-[#574b42] hover:border-[#95877a]'
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Core Attributes (STR / DEX / VIT / ENE) */}
      <div className="dia-paper-inset rounded-sm p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-xs font-black text-[#241c17]">
            {ko ? '4대 핵심 능력치' : 'Core Attributes'}
          </span>
          <div className="flex items-center gap-1.5">
            {unspent > 0 ? (
              <button
                type="button"
                onClick={() => autoInvestRecommendedDiaStats()}
                className="dia-crimson-btn min-h-[44px] px-3 text-xs font-black"
              >
                {ko ? `추천 자동 분배 (+${unspent})` : `Auto-Allocate (+${unspent})`}
              </button>
            ) : (
              <span className="text-[11px] font-bold text-[#6b6058]">
                {ko ? '레벨업 당 +5 지급' : '+5 per Level'}
              </span>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          {coreRows.map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-2 rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2.5 py-1.5"
            >
              <div className="min-w-0">
                <div className="text-xs font-black text-[#241c17]">
                  {ko ? row.labelKo : row.labelEn}
                </div>
                <div className="truncate text-[10px] text-[#6b6058]">
                  {ko ? row.subKo : row.subEn}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="min-w-[36px] text-right text-sm font-black text-[#241c17] dia-tabular">
                  {row.val}
                </span>
                <button
                  type="button"
                  disabled={unspent <= 0}
                  onClick={() => investDiaStat(row.key, 1)}
                  aria-label={`${row.key} +1`}
                  className="dia-crimson-btn flex h-11 w-11 items-center justify-center text-xs font-black"
                >
                  <Plus size={15} />
                </button>
                {unspent >= 5 && (
                  <button
                    type="button"
                    onClick={() => investDiaStat(row.key, 5)}
                    className="dia-paper-btn flex h-11 min-w-[44px] items-center justify-center px-2 text-xs font-black dia-tabular"
                  >
                    +5
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Combat, Resistance & Extended D2 Magic-Find Readout */}
      <div className="dia-paper-inset rounded-sm p-3 space-y-2">
        <div className="text-xs font-black text-[#241c17]">
          {ko ? '전투 · 저항 · 디아블로 II 특수 옵션' : 'Combat, Resistances & D2 Affixes'}
        </div>

        {isSimple ? (
          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5 text-xs dia-tabular">
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '생명력 / 마나' : 'Life / Mana'}</span>
                <span className="font-black text-[#241c17] leading-tight">
                  {derived.maxHp} / {derived.maxMp}
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '근접 / 원거리' : 'Melee / Ranged'}</span>
                <span className="font-black text-[#241c17] leading-tight">
                  {derived.meleeAtk} / {derived.rangedAtk}
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '방어(회피) / 막기' : 'Def(Evade) / Blk'}</span>
                <span className="font-black text-[#241c17] leading-tight">
                  {derived.defense}({derived.evasionEstimatePct}%) / {derived.blockChance}%
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '모든 스킬 / 매찬' : '+Skills / MF'}</span>
                <span className="font-black text-[#704c24] leading-tight">
                  +{derived.allSkills} / {derived.magicFind}%
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '피흡 / 마흡' : 'LL / ML'}</span>
                <span className="font-black text-[#a12f35] leading-tight">
                  {derived.lifeStealPct}% / {derived.manaStealPct}%
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '처생 / 마생' : 'LAEK / MAEK'}</span>
                <span className="font-black text-[#166534] leading-tight">
                  +{derived.laek} / +{derived.maek}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
              <span className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-1.5 py-0.5 text-[#574b42]">
                {ko ? `무기 보정: ${derived.weaponScaleRuleKo}` : `Weapon Scale: ${derived.weaponScaleRuleEn}`}
              </span>
              {derived.battleOrdersPct > 0 && (
                <span className="rounded-sm border border-[#d97706] bg-[#fffbeb] px-1.5 py-0.5 text-[#92400e]">
                  {ko ? `전투 지시 +${derived.battleOrdersPct}%` : `BO +${derived.battleOrdersPct}%`}
                </span>
              )}
              {derived.activeShoutDefPct > 0 && (
                <span className="rounded-sm border border-[#2563eb] bg-[#eff6ff] px-1.5 py-0.5 text-[#1e40af]">
                  {ko ? `외침 방어 +${derived.activeShoutDefPct}%` : `Shout +${derived.activeShoutDefPct}%`}
                </span>
              )}
              {derived.activeHolyShieldDefPct > 0 && (
                <span className="rounded-sm border border-[#ca8a04] bg-[#fefce8] px-1.5 py-0.5 text-[#854d0e]">
                  {ko
                    ? `신성한 방패 +${derived.activeHolyShieldDefPct}% / 막기+${derived.activeHolyShieldBlockPct}%`
                    : `HS +${derived.activeHolyShieldDefPct}% / Blk+${derived.activeHolyShieldBlockPct}%`}
                </span>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1.5 text-xs dia-tabular">
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '생명력 / 마나' : 'Life / Mana'}</span>
                <span className="font-black text-[#241c17] leading-tight">
                  {derived.maxHp} / {derived.maxMp}
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '근접 / 원거리' : 'Melee / Ranged'}</span>
                <span className="font-black text-[#241c17] leading-tight">
                  {derived.meleeAtk} / {derived.rangedAtk}
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '방어(회피) / 막기' : 'Def(Evade) / Blk'}</span>
                <span className="font-black text-[#241c17] leading-tight">
                  {derived.defense}({derived.evasionEstimatePct}%) / {derived.blockChance}%
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '모든 스킬 / 매찬' : '+Skills / MF'}</span>
                <span className="font-black text-[#704c24] leading-tight">
                  +{derived.allSkills} / {derived.magicFind}%
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '공속 / 패캐 / 달려' : 'IAS / FCR / FRW'}</span>
                <span className="font-black text-[#241c17] leading-tight">
                  {derived.iasPct}/{derived.fcrPct}/{derived.frwPct}%
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '강타 / 치명 / 출혈 / 뎀감' : 'CB / DS / OW / DR'}</span>
                <span className="font-black text-[#241c17] leading-tight">
                  {derived.cbPct}/{derived.dsPct}/{derived.owPct}/{derived.drPct}%
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '피흡 / 마흡' : 'LL / ML'}</span>
                <span className="font-black text-[#a12f35] leading-tight">
                  {derived.lifeStealPct}% / {derived.manaStealPct}%
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                <span className="text-[10px] sm:text-xs text-[#574b42] leading-tight">{ko ? '처생 / 마생' : 'LAEK / MAEK'}</span>
                <span className="font-black text-[#166534] leading-tight">
                  +{derived.laek} / +{derived.maek}
                </span>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1 flex justify-between gap-1 col-span-2">
                <span className="text-[#574b42] truncate">{ko ? '부적 / 골찬 / 무기 보정' : 'Charms / GF / Scale'}</span>
                <span className="font-black text-[#365f4d] shrink-0">
                  {derived.activeCharmsCount} / +{derived.goldFind}% / {ko ? derived.weaponScaleRuleKo : derived.weaponScaleRuleEn}
                </span>
              </div>
            </div>
          </>
        )}

        {/* Authentic D2R Speed Breakpoints (FCR Frames / IAS+WSM / FHR / FRW) */}
        {(() => {
          const fcrInfo = getD2FcrFrames(profile.classId, derived.fcrPct);
          const iasMult = getD2IasAttackSpeedMult(derived.iasPct, derived.weaponSpeed);
          const fhrRedPct = Math.round(getD2FhrStunReduction(derived.fhrPct) * 100);
          const frwMult = getD2FrwSpeedMult(derived.frwPct);
          return (
            <div
              data-testid="dia-d2-breakpoints"
              className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-0.5 text-[10px] dia-tabular"
            >
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1">
                <div className="text-[#574b42] font-bold">{ko ? '패캐 (FCR)' : 'FCR'}</div>
                <div className="font-black text-[#1d4ed8]">
                  {derived.fcrPct}% · {fcrInfo.frames}f
                </div>
                <div className="text-[9px] text-[#6b6058]">
                  {fcrInfo.nextBp !== null
                    ? ko
                      ? `다음 BP ${fcrInfo.nextBp}%`
                      : `Next BP ${fcrInfo.nextBp}%`
                    : 'MAX BP'}
                </div>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1">
                <div className="text-[#574b42] font-bold">{ko ? '공속 (IAS)' : 'IAS'}</div>
                <div className="font-black text-[#92400e]">
                  {derived.iasPct}% · ×{iasMult.toFixed(2)}
                </div>
                <div className="text-[9px] text-[#6b6058]">
                  WSM {derived.weaponSpeed > 0 ? `+${derived.weaponSpeed}` : derived.weaponSpeed}
                </div>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1">
                <div className="text-[#574b42] font-bold">{ko ? '패힛 (FHR)' : 'FHR'}</div>
                <div className="font-black text-[#365f4d]">
                  {derived.fhrPct}% · -{fhrRedPct}%
                </div>
                <div className="text-[9px] text-[#6b6058]">
                  {ko ? '경직 단축' : 'Stun Red.'}
                </div>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-2 py-1">
                <div className="text-[#574b42] font-bold">{ko ? '달려 (FRW)' : 'FRW'}</div>
                <div className="font-black text-[#7c3aed]">
                  {derived.frwPct}% · ×{frwMult.toFixed(2)}
                </div>
                <div className="text-[9px] text-[#6b6058]">
                  {ko ? '이동 배율' : 'Move Mult'}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Total Resistance Summary + 4 Elemental Resistances (Visible in both Simple & Expert modes) */}
        <div className="space-y-1.5 pt-1">
          <div
            data-testid="dia-total-res-summary"
            className={`rounded-sm border px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1 text-xs dia-tabular ${
              totalRes < 0
                ? 'border-[#dc2626] bg-[#fef2f2] text-[#b91c1c]'
                : totalRes >= maxTotalRes
                  ? 'border-[#d97706] bg-[#fffbeb] text-[#92400e]'
                  : 'border-[#ded3c7] bg-[#faf7f0] text-[#241c17]'
            }`}
          >
            <span className="font-bold text-[#574b42]">
              {ko ? '총 저항' : 'Total Resistance'}
            </span>
            <span className="font-black">
              {ko
                ? `${totalRes}% / ${maxTotalRes}% (평균 ${derived.avgRes}%)`
                : `${totalRes}% / ${maxTotalRes}% (Avg ${derived.avgRes}%)`}
            </span>
          </div>

          {!isSimple && (
            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-black">
              <span
                className={`rounded-sm border px-1.5 py-0.5 ${
                  derived.resPenalty < 0
                    ? 'border-[#dc2626]/50 bg-[#fef2f2] text-[#b91c1c]'
                    : 'border-[#ded3c7] bg-[#faf7f0] text-[#574b42]'
                }`}
              >
                {ko
                  ? `${derived.reincarnation}환생 · ${derived.difficultyTierKo} (저항 패널티 ${derived.resPenalty}%)`
                  : `NG+${derived.reincarnation} · ${derived.difficultyTierEn} (Res Penalty ${derived.resPenalty}%)`}
              </span>
              <span className="text-[#574b42] dia-tabular">
                {ko
                  ? `원소 피격 배율 ×${derived.elementalDamageMult.toFixed(2)}`
                  : `Elem Taken ×${derived.elementalDamageMult.toFixed(2)}`}
              </span>
            </div>
          )}

          <div className="grid grid-cols-4 gap-1 text-[11px] font-black dia-tabular">
            {(
              [
                {
                  key: 'fire',
                  label: ko ? '화염' : 'Fire',
                  val: derived.fireRes,
                  cap: derived.maxFireRes,
                  baseColor: 'text-[#b91c1c]',
                },
                {
                  key: 'cold',
                  label: ko ? '냉기' : 'Cold',
                  val: derived.coldRes,
                  cap: derived.maxColdRes,
                  baseColor: 'text-[#1d4ed8]',
                },
                {
                  key: 'light',
                  label: ko ? '번개' : 'Light',
                  val: derived.lightRes,
                  cap: derived.maxLightRes,
                  baseColor: 'text-[#a16207]',
                },
                {
                  key: 'poison',
                  label: ko ? '독' : 'Psn',
                  val: derived.poisonRes,
                  cap: derived.maxPoisonRes,
                  baseColor: 'text-[#15803d]',
                },
              ] as const
            ).map((r) => {
              const isNeg = r.val < 0;
              const isMax = r.val >= r.cap;
              return (
                <div
                  key={r.key}
                  title={
                    ko
                      ? `${r.label} 저항 ${r.val}% (최대 ${r.cap}%) · 환생 패널티 ${derived.resPenalty}%`
                      : `${r.label} Res ${r.val}% (Cap ${r.cap}%) · Penalty ${derived.resPenalty}%`
                  }
                  className={`rounded-sm border px-1.5 py-1 text-center ${
                    isNeg
                      ? 'border-[#dc2626] bg-[#fef2f2] text-[#b91c1c]'
                      : isMax
                        ? 'border-[#d97706] bg-[#fffbeb] text-[#92400e]'
                        : `border-[#ded3c7] bg-[#faf7f0] ${r.baseColor}`
                  }`}
                >
                  <div>
                    {r.label} {r.val}%
                  </div>
                  <div className="text-[9px] font-bold opacity-75">/{r.cap}%</div>
                </div>
              );
            })}
          </div>

          {!isSimple && (
            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-bold text-[#66574a] dia-tabular">
              <span>
                {ko
                  ? `스탯 보너스: 활력→화염/독 +${derived.statVitResBonus}% · 마력→냉기/번개 +${derived.statEneResBonus}%`
                  : `Stat Bonus: VIT→Fire/Psn +${derived.statVitResBonus}% · ENE→Cold/Light +${derived.statEneResBonus}%`}
              </span>
              {derived.drPct > 0 && (
                <span className="text-[#241c17]">
                  {ko ? `물리 피해 감소 ${derived.drPct}%` : `Phys DR ${derived.drPct}%`}
                </span>
              )}
            </div>
          )}
        </div>

        {(derived.cannotBeFrozen || derived.teleport) && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {derived.cannotBeFrozen && (
              <span className="rounded-sm border border-[#60a5fa] bg-[#eff6ff] px-2 py-0.5 text-[11px] font-black text-[#1d4ed8]">
                {ko ? '빙결되지 않음' : 'Cannot Be Frozen'}
              </span>
            )}
            {derived.teleport && (
              <span className="rounded-sm border border-[#ea580c] bg-[#ffedd5] px-2 py-0.5 text-[11px] font-black text-[#9a3412]">
                {ko ? '수수께끼: 텔레포트 활성 (대시 0.6초)' : 'Enigma: Teleport Active (0.6s)'}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Active Green Set Bonuses */}
      {derived.activeSets.length > 0 && (
        <div className="rounded-sm border border-[#22c55e] bg-[#ecfdf3] p-2.5 space-y-1.5">
          <div className="text-xs font-black text-[#15803d]">
            {ko ? '활성 세트 아이템 효과' : 'Active Set Bonuses'}
          </div>
          {derived.activeSets.map((s) => (
            <div key={s.setId} className="text-xs">
              <div className="font-black text-[#166534]">
                {ko ? s.nameKo : s.nameEn} ({s.equippedCount}/{s.totalPieces})
              </div>
              {(ko ? s.activeLinesKo : s.activeLinesEn).map((ln, idx) => (
                <div key={idx} className="text-[11px] font-bold text-[#15803d]">
                  • {ln}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 2. 4-TAB DIABLO II INVENTORY, STASH, POTION BELT & HORADRIC CUBE / CODEX
 * ========================================================================== */

interface DiaInventoryPanelProps {
  profile: DiaRpgProfile;
  derived: DiaDerivedStats;
  lang: 'ko' | 'en';
  liveGold?: number;
  initialSubTab?: DiaInvSubTab;
  uiMode?: DiaUiMode;
}

const GEM_FAMILIES: Array<{ id: DiaGemFamily | 'all'; ko: string; en: string }> = [
  { id: 'all', ko: '전체 (35)', en: 'All (35)' },
  { id: 'ruby', ko: '루비', en: 'Ruby' },
  { id: 'sapphire', ko: '사파이어', en: 'Sapphire' },
  { id: 'topaz', ko: '토파즈', en: 'Topaz' },
  { id: 'emerald', ko: '에메랄드', en: 'Emerald' },
  { id: 'diamond', ko: '다이아', en: 'Diamond' },
  { id: 'amethyst', ko: '자수정', en: 'Amethyst' },
  { id: 'skull', ko: '해골', en: 'Skull' },
];

export const DiaInventoryPanel: React.FC<DiaInventoryPanelProps> = ({
  profile,
  derived,
  lang,
  liveGold = 0,
  initialSubTab = 'gear',
  uiMode = 'simple',
}) => {
  const ko = lang === 'ko';
  const isSimple = uiMode === 'simple';
  const [subTab, setSubTab] = useState<DiaInvSubTab>(initialSubTab);
  const [selectedTarget, setSelectedTarget] = useState<DiaItemTargetRef | null>(null);
  const [mobileItemPopupOpen, setMobileItemPopupOpen] = useState<boolean>(false);
  const [socketDrawerOpen, setSocketDrawerOpen] = useState<boolean>(false);
  const [gemFilter, setGemFilter] = useState<DiaGemFamily | 'all'>('all');
  const [rwQuery, setRwQuery] = useState<string>('');
  const [feedbackMsg, setFeedbackMsg] = useState<string>('');
  const [disposeConfirmOpen, setDisposeConfirmOpen] = useState<boolean>(false);

  const uncheckedItems = useMemo(
    () => profile.inventory.filter((it) => !it.protected),
    [profile.inventory],
  );
  const uncheckedTotalGold = useMemo(
    () => uncheckedItems.reduce((sum, it) => sum + estimateDiaItemSellGold(it), 0),
    [uncheckedItems],
  );
  const protectedCount = profile.inventory.length - uncheckedItems.length;

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (subTab !== 'gear' && subTab !== 'stash' && subTab !== 'potions') {
      setSubTab('gear');
    }
  }, [subTab]);

  useEffect(() => {
    if (!mobileItemPopupOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setMobileItemPopupOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [mobileItemPopupOpen]);

  const selectedItem: DiaEquipItem | null = useMemo(() => {
    if (!selectedTarget) return null;
    if (selectedTarget.source === 'equip') {
      return profile.equipment[selectedTarget.slot] || null;
    }
    return profile.inventory.find((x) => x.id === selectedTarget.itemId) || null;
  }, [selectedTarget, profile.equipment, profile.inventory]);

  const totalRuneCount = useMemo(
    () => (Object.values(profile.runes) as Array<number | undefined>).reduce<number>((a, b) => a + (b || 0), 0),
    [profile.runes],
  );
  const totalGemCount = useMemo(
    () => (Object.values(profile.gems) as Array<number | undefined>).reduce<number>((a, b) => a + (b || 0), 0),
    [profile.gems],
  );
  const totalPotionCount = useMemo(
    () => (Object.values(profile.potions) as Array<number | undefined>).reduce<number>((a, b) => a + (b || 0), 0),
    [profile.potions],
  );

  const ownedRunes = useMemo(
    () => DIA_D2_RUNES.filter((r) => (profile.runes[r.id] || 0) > 0),
    [profile.runes],
  );
  const ownedGems = useMemo(
    () => DIA_D2_GEMS.filter((g) => (profile.gems[g.id] || 0) > 0),
    [profile.gems],
  );
  const bagJewels = useMemo(
    () => profile.inventory.filter((it) => it.itemCategory === 'jewel'),
    [profile.inventory],
  );
  const cubeNormalSocketCandidates = useMemo(
    () =>
      profile.inventory.filter(
        (it) =>
          it.rarity === 'normal' &&
          it.itemCategory !== 'charm' &&
          it.itemCategory !== 'jewel' &&
          (it.maxSockets || 0) === 0 &&
          !['amulet', 'ring1', 'ring2', 'gloves', 'belt', 'boots'].includes(it.slot),
      ),
    [profile.inventory],
  );

  const cubeMagicRerollCandidates = useMemo(
    () => profile.inventory.filter((it) => it.rarity === 'magic' && Boolean(it.baseId)),
    [profile.inventory],
  );
  const cubeTierUpgradeCandidates = useMemo(
    () =>
      profile.inventory.filter(
        (it) =>
          (it.rarity === 'rare' || it.rarity === 'unique') &&
          (it.tier === 'normal' || it.tier === 'exceptional') &&
          it.itemCategory === 'equip',
      ),
    [profile.inventory],
  );
  const cubeSocketedClearCandidates = useMemo(
    () => profile.inventory.filter((it) => (it.socketed?.length || 0) > 0),
    [profile.inventory],
  );

  const dropOdds = useMemo(
    () => computeD2DropOddsReport(Math.max(85, profile.level), profile.playersCount, derived.magicFind),
    [profile.level, profile.playersCount, derived.magicFind],
  );

  const playersBreakdown = useMemo(() => computePlayersNoDropBreakdown('normal_h2h'), []);

  const selectedRwHints = useMemo(
    () => (selectedItem ? getRunewordSocketHints(selectedItem) : null),
    [selectedItem],
  );

  const nextSuggestedRuneIds = useMemo(() => {
    const ids = new Set<string>();
    if (selectedRwHints?.eligible) {
      for (const m of selectedRwHints.matches) {
        if (m.nextRuneId) ids.add(m.nextRuneId);
      }
    }
    return ids;
  }, [selectedRwHints]);

  const filteredRunewords = useMemo(() => {
    const q = rwQuery.trim().toLowerCase();
    if (!q) return DIA_D2_RUNEWORDS;
    return DIA_D2_RUNEWORDS.filter(
      (rw) =>
        rw.nameKo.toLowerCase().includes(q) ||
        rw.nameEn.toLowerCase().includes(q) ||
        rw.highlightKo.toLowerCase().includes(q) ||
        rw.highlightEn.toLowerCase().includes(q) ||
        rw.allowedSubtypes.some((st) => st.toLowerCase().includes(q)),
    );
  }, [rwQuery]);

  const showResult = (res: { msgKo: string; msgEn: string }) => {
    setFeedbackMsg(ko ? res.msgKo : res.msgEn);
  };

  return (
    <div className="flex flex-col gap-3 text-[#241c17]">
      {/* Simplified 3 Tabs: Gear, Gems & Runes, Potions (zero truncation on 360px–430px phones!) */}
      <div className="grid grid-cols-3 gap-1.5" role="tablist">
        {(
          [
            {
              id: 'gear' as const,
              icon: Backpack,
              koShort: `장비 ${profile.inventory.length}`,
              koFull: `장비 (${profile.inventory.length}/${DIA_BAG_CAPACITY})`,
              enShort: `Gear ${profile.inventory.length}`,
              enFull: `Gear (${profile.inventory.length}/${DIA_BAG_CAPACITY})`,
            },
            {
              id: 'stash' as const,
              icon: Gem,
              koShort: '보석·룬',
              koFull: '보석 · 룬',
              enShort: 'Gems·Runes',
              enFull: 'Gems & Runes',
            },
            {
              id: 'potions' as const,
              icon: FlaskConical,
              koShort: `물약 ${totalPotionCount}`,
              koFull: `물약 (${totalPotionCount})`,
              enShort: `Potions ${totalPotionCount}`,
              enFull: `Potions (${totalPotionCount})`,
            },
          ]
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(t.id)}
              className={`flex min-h-[44px] items-center justify-center gap-1 rounded-sm border px-1.5 text-[11px] font-black transition sm:gap-1.5 sm:px-2 sm:text-xs ${
                active
                  ? 'border-[#a12f35] bg-[#a12f35] text-[#faf7f0]'
                  : 'border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:border-[#95877a]'
              }`}
            >
              <Icon size={13} className="shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap sm:hidden">{ko ? t.koShort : t.enShort}</span>
              <span className="hidden truncate sm:inline">{ko ? t.koFull : t.enFull}</span>
            </button>
          );
        })}
      </div>

      {/* Live Feedback Banner */}
      {feedbackMsg && (
        <div className="flex items-center justify-between gap-2 rounded-sm border border-[#704c24] bg-[#fbf2dc] px-3 py-1.5 text-xs font-black text-[#704c24]">
          <span className="truncate">{feedbackMsg}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg('')}
            className="min-h-[44px] shrink-0 rounded-sm border border-[#704c24]/40 bg-[#faf7f0] px-3 text-[11px] font-black text-[#704c24]"
          >
            {ko ? '닫기' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* =====================================================================
       * SUB-TAB 1: 10-SLOT PAPERDOLL + 4-SLOT BELT + INSPECTOR + 40-SLOT BAG
       * =================================================================== */}
      {subTab === 'gear' && (
        <div className="space-y-3">
          {/* 10 Equipment Slots */}
          <div className="dia-paper-inset rounded-sm p-3">
            <div className="mb-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-[#241c17]">
                  {ko ? '10슬롯 장착 장비 · 터치하여 관리' : '10 Equipped Slots · Tap to Inspect'}
                </span>
                {!isSimple && (
                  <span className="text-[11px] font-bold text-[#704c24] dia-tabular">
                    {ko
                      ? `누적 드랍 ${profile.dropStats.totalDrops} · 유니크 ${profile.dropStats.uniquesFound} · 세트 ${profile.dropStats.setsFound}`
                      : `Drops ${profile.dropStats.totalDrops} · Uniques ${profile.dropStats.uniquesFound} · Sets ${profile.dropStats.setsFound}`}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => showResult(swapDiaWeaponSet())}
                  className="dia-paper-btn flex min-h-[44px] items-center justify-center gap-1 px-2.5 text-[11px] font-black"
                  title={ko ? '단축키 X: 무기 I / II 세트 전환' : 'Hotkey X: Swap Weapon Sets I / II'}
                >
                  <RefreshCw size={12} aria-hidden="true" />
                  <span>
                    {ko
                      ? `스왑 ${profile.activeWeaponSet === 2 ? 'II' : 'I'}`
                      : `Swap ${profile.activeWeaponSet === 2 ? 'II' : 'I'}`}
                  </span>
                  <span className="hidden sm:inline">(X)</span>
                </button>
                <button
                  type="button"
                  onClick={() => showResult(repairDiaEquipmentAll())}
                  className="dia-paper-btn flex min-h-[44px] items-center justify-center gap-1 px-2.5 text-[11px] font-black"
                >
                  <Hammer size={12} aria-hidden="true" />
                  <span>
                    {estimateDiaTotalRepairGold(profile) > 0
                      ? ko
                        ? `수리 (${estimateDiaTotalRepairGold(profile)}G)`
                        : `Repair (${estimateDiaTotalRepairGold(profile)}G)`
                      : ko
                        ? '수리 완료'
                        : 'Full'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => showResult(autoEquipBestDiaGear())}
                  className="dia-crimson-btn flex min-h-[44px] items-center justify-center px-3 text-[11px] font-black"
                >
                  {ko ? '최적 장비 자동 장착' : 'Auto-Equip Best'}
                </button>
                <label className="flex min-h-[44px] cursor-pointer items-center justify-center sm:justify-start gap-1.5 rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-2.5 text-[11px] font-bold text-[#241c17] select-none">
                  <input
                    type="checkbox"
                    data-testid="dia-auto-optimize-checkbox"
                    checked={profile.autoOptimizeOnEpisodeClear !== false}
                    onChange={(e) => setAutoOptimizeOnEpisodeClear(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-[#a12f35]"
                  />
                  <span className="leading-tight">{ko ? '자동 최적화' : 'Auto-Optimize'}</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {DIA_EQUIP_SLOTS.map(({ slot, labelKo, labelEn }) => {
                const eq = profile.equipment[slot];
                const badge = eq ? PAPER_RARITY_BADGE[eq.rarity] : null;
                const isSelected =
                  selectedTarget?.source === 'equip' && selectedTarget.slot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      if (eq) {
                        setSelectedTarget({ source: 'equip', slot });
                        setSocketDrawerOpen(false);
                        setMobileItemPopupOpen(true);
                      }
                    }}
                    style={
                      badge
                        ? { backgroundColor: badge.bg, borderColor: isSelected ? '#a12f35' : badge.border }
                        : undefined
                    }
                    className={`flex items-center gap-1.5 sm:gap-2 rounded-sm border p-1.5 sm:p-2 text-left transition ${
                      eq
                        ? isSelected
                          ? 'ring-2 ring-[#a12f35]'
                          : 'hover:brightness-97'
                        : 'border-dashed border-[#cfc3b5] bg-[#faf7f0]/70 opacity-80'
                    }`}
                  >
                    <div
                      className="dia-d2-icon-well h-10 w-10"
                      data-rarity={eq?.rarity || 'normal'}
                      data-ethereal={eq?.ethereal ? 'true' : 'false'}
                    >
                      {eq?.iconUrl ? (
                        <img src={eq.iconUrl} alt="" className="dia-d2-icon-img" />
                      ) : (
                        <Shield size={16} color="#95877a" />
                      )}
                      {renderItemIconOverlays(eq)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold text-[#6b6058]">
                        {ko ? labelKo : labelEn}
                      </div>
                      <div
                        title={eq ? (ko ? eq.nameKo : eq.nameEn) : undefined}
                        className="line-clamp-2 text-[11px] font-black leading-tight break-keep"
                        style={{ color: badge ? badge.text : '#95877a' }}
                      >
                        {eq ? (ko ? eq.nameKo : eq.nameEn) : ko ? '비어 있음' : 'Empty'}
                      </div>
                      {eq && (
                        <div className="text-[10px] font-black leading-tight text-[#574b42] dia-tabular">
                          {eq.slot === 'weapon'
                            ? (() => {
                                const r = computeDiaWeaponDisplayRange(eq);
                                return r ? `${r.min}–${r.max}` : '';
                              })()
                            : (eq.stats.def || 0) > 0
                              ? `DEF ${eq.stats.def}`
                              : ''}
                          {(eq.maxSockets || 0) > 0
                            ? `${eq.slot === 'weapon' || (eq.stats.def || 0) > 0 ? ' · ' : ''}${(eq.socketed || []).length}/${eq.maxSockets}${ko ? '홈' : 'os'}`
                            : ''}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4-Slot Quick Potion Belt Strip */}
          <div className="dia-paper-inset rounded-sm p-2.5">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs font-black">
              <span className="min-w-0 leading-snug">
                {ko ? '4슬롯 허리띠 물약' : '4-Slot Potion Belt'}
                <span className="hidden font-bold text-[#6b6058] sm:inline">
                  {ko ? ' (터치 · Q/E 즉시 사용)' : ' (Tap or Q/E Quick Use)'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setSubTab('potions')}
                className="dia-paper-btn flex min-h-[44px] shrink-0 items-center whitespace-nowrap px-2.5 text-[11px] font-black text-[#a12f35]"
              >
                {ko ? '물약·상점 →' : 'Potions & Shop →'}
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {([0, 1, 2, 3] as const).map((idx) => {
                const pid = profile.belt[idx];
                const pDef = DIA_D2_POTION_MAP[pid];
                const cnt = profile.potions[pid] || 0;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={cnt <= 0}
                    onClick={() => {
                      useDiaBeltSlot(idx);
                    }}
                    className="dia-paper-btn flex min-h-[52px] items-center gap-2 p-2 text-left"
                  >
                    <div className="dia-d2-icon-well relative h-9 w-9 shrink-0">
                      {pDef && <img src={pDef.iconUrl} alt="" loading="eager" decoding="async" className="dia-d2-icon-img" />}
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-sm border border-[#9c7432] bg-[#efe3ce] px-1 text-[9px] font-black text-[#704c24] dia-tabular">
                        {idx + 1}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-[11px] font-black leading-tight text-[#241c17] break-keep">
                        {pDef ? (ko ? pDef.nameKo : pDef.nameEn) : '-'}
                      </div>
                      <div className="mt-0.5 text-[10px] font-black text-[#a12f35] dia-tabular">
                        x{cnt}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Item Authentic Diablo II Detail & Live Socket Inspector (Inline on Desktop · Portal Popup on Mobile) */}
          {(() => {
            if (!selectedItem || !selectedTarget) return null;
            const itemInspectorNode = (
              <div
                className="rounded-sm border-2 p-3 space-y-2.5"
                style={{
                  backgroundColor: PAPER_RARITY_BADGE[selectedItem.rarity].bg,
                  borderColor: PAPER_RARITY_BADGE[selectedItem.rarity].border,
                }}
              >
                <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="dia-d2-icon-well h-14 w-14"
                    data-rarity={selectedItem.rarity}
                    data-ethereal={selectedItem.ethereal ? 'true' : 'false'}
                  >
                    {selectedItem.iconUrl ? (
                      <img src={selectedItem.iconUrl} alt="" className="dia-d2-icon-img" />
                    ) : (
                      <Swords size={22} color="#d4af37" />
                    )}
                    {renderItemIconOverlays(selectedItem)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded-sm border px-1.5 py-0.5 text-[10px] font-black"
                        style={{
                          color: PAPER_RARITY_BADGE[selectedItem.rarity].text,
                          borderColor: PAPER_RARITY_BADGE[selectedItem.rarity].border,
                          backgroundColor: '#faf7f0',
                        }}
                      >
                        {ko
                          ? PAPER_RARITY_BADGE[selectedItem.rarity].labelKo
                          : PAPER_RARITY_BADGE[selectedItem.rarity].labelEn}
                      </span>
                      {selectedItem.ethereal && (
                        <span className="rounded-sm border border-[#0284c7] bg-[#e0f2fe] px-1.5 py-0.5 text-[10px] font-black text-[#0369a1]">
                          {ko ? '에테리얼 (무형 · 기본성능 +50%)' : 'Ethereal (+50% Base)'}
                        </span>
                      )}
                      {selectedItem.itemCategory === 'charm' && (
                        <span className="rounded-sm border border-[#365f4d] bg-[#ecfdf3] px-1.5 py-0.5 text-[10px] font-black text-[#365f4d]">
                          {ko ? '가방 보유 시 패시브 발동 부적' : 'Active in Bag (Charm)'}
                        </span>
                      )}
                      {selectedItem.itemCategory === 'jewel' && (
                        <span className="rounded-sm border border-[#7c3aed] bg-[#f5f3ff] px-1.5 py-0.5 text-[10px] font-black text-[#6d28d9]">
                          {ko ? '소켓 장착용 주얼' : 'Socketable Jewel'}
                        </span>
                      )}
                      {selectedItem.failedQualityNote === 'failed_unique' && (
                        <span className="rounded-sm border border-[#b45309] bg-[#fef3c7] px-1.5 py-0.5 text-[10px] font-black text-[#92400e]">
                          {ko ? '실패한 유니크 (내구도 3배 레어)' : 'Failed Unique (3x Dur Rare)'}
                        </span>
                      )}
                      {selectedItem.failedQualityNote === 'failed_set' && (
                        <span className="rounded-sm border border-[#1d4ed8] bg-[#dbeafe] px-1.5 py-0.5 text-[10px] font-black text-[#1e40af]">
                          {ko ? '실패한 세트 (내구도 2배 매직)' : 'Failed Set (2x Dur Magic)'}
                        </span>
                      )}
                    </div>
                    <h3
                      className="mt-0.5 text-sm sm:text-base font-black"
                      style={{ color: PAPER_RARITY_BADGE[selectedItem.rarity].text }}
                    >
                      {ko ? selectedItem.nameKo : selectedItem.nameEn}
                    </h3>
                    <div className="text-xs font-bold text-[#574b42] dia-tabular">
                      {ko ? selectedItem.baseTypeKo : selectedItem.baseTypeEn}
                      {selectedItem.runewordFormula ? ` · '${selectedItem.runewordFormula}'` : ''}
                      {' · '}
                      {ko ? `요구 Lv.${selectedItem.reqLevel}` : `Req Lv.${selectedItem.reqLevel}`}
                      {selectedItem.reqStr > 0 ? ` · STR ${selectedItem.reqStr}` : ''}
                      {selectedItem.reqDex > 0 ? ` · DEX ${selectedItem.reqDex}` : ''}
                      {(selectedItem.maxDurability || 0) > 0
                        ? selectedItem.stats.indestructible
                          ? ko
                            ? ' · 파괴 불가'
                            : ' · Indestructible'
                          : ` · ${ko ? '내구도' : 'Dur'} ${selectedItem.durability}/${selectedItem.maxDurability}`
                        : ''}
                    </div>
                    {selectedTarget.source === 'bag' &&
                      selectedItem.itemCategory !== 'charm' &&
                      selectedItem.itemCategory !== 'jewel' && (() => {
                        const compareSlot: DiaEquipSlot =
                          selectedItem.slot === 'ring1' &&
                          profile.equipment.ring1 &&
                          !profile.equipment.ring2
                            ? 'ring2'
                            : selectedItem.slot;
                        const curEq = profile.equipment[compareSlot] || null;
                        const statKeys: Array<{
                          key: 'atk' | 'def' | 'hp' | 'allRes' | 'mfPct';
                          ko: string;
                          en: string;
                          suffix?: string;
                        }> = [
                          { key: 'atk', ko: '공격력', en: 'ATK' },
                          { key: 'def', ko: '방어력', en: 'DEF' },
                          { key: 'hp', ko: '생명력', en: 'HP' },
                          { key: 'allRes', ko: '모든 저항', en: 'AllRes', suffix: '%' },
                          { key: 'mfPct', ko: '매찬', en: 'MF', suffix: '%' },
                        ];
                        const diffs = statKeys
                          .map((sk) => ({
                            ...sk,
                            delta: Math.round(
                              Number(selectedItem.stats?.[sk.key] ?? 0) -
                                Number(curEq?.stats?.[sk.key] ?? 0),
                            ),
                          }))
                          .filter((d) => d.delta !== 0);
                        if (diffs.length === 0) return null;
                        return (
                          <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] font-bold">
                            <span className="text-[#786a5e]">
                              {ko ? '장착 대비:' : 'vs Equipped:'}
                            </span>
                            {diffs.map((d) => (
                              <span
                                key={d.key}
                                className={
                                  d.delta > 0
                                    ? 'rounded-sm border border-[#22c55e] bg-[#ecfdf3] px-1.5 py-0.5 text-[#15803d]'
                                    : 'rounded-sm border border-[#a12f35]/40 bg-[#f8ebe7] px-1.5 py-0.5 text-[#a12f35]'
                                }
                              >
                                {ko ? d.ko : d.en} {d.delta > 0 ? `+${d.delta}` : d.delta}
                                {d.suffix || ''}
                              </span>
                            ))}
                          </div>
                        );
                      })()}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {selectedTarget.source === 'equip' ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (unequipDiaItem(selectedTarget.slot)) {
                          setSelectedTarget(null);
                          setMobileItemPopupOpen(false);
                        }
                      }}
                      className="dia-paper-btn min-h-[44px] px-3 text-xs font-black"
                    >
                      {ko ? '장착 해제' : 'Unequip'}
                    </button>
                  ) : (
                    <>
                      {selectedItem.itemCategory !== 'charm' && selectedItem.itemCategory !== 'jewel' && (
                        <button
                          type="button"
                          onClick={() => {
                            const targetSlot: DiaEquipSlot | undefined =
                              selectedItem.slot === 'ring1' &&
                              profile.equipment.ring1 &&
                              !profile.equipment.ring2
                                ? 'ring2'
                                : undefined;
                            const res = equipDiaItem(selectedItem.id, targetSlot);
                            if (res.ok) {
                              setSelectedTarget(null);
                              setMobileItemPopupOpen(false);
                            } else setFeedbackMsg((ko ? res.errorKo : res.errorEn) || '');
                          }}
                          className="dia-crimson-btn min-h-[44px] px-3 text-xs font-black"
                        >
                          {ko ? '장착하기' : 'Equip'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const bagIdx = profile.inventory.findIndex((x) => x.id === selectedItem.id);
                          if (bagIdx >= 0) {
                            showResult(storeDiaItemInStash(bagIdx));
                            setSelectedTarget(null);
                            setMobileItemPopupOpen(false);
                          }
                        }}
                        className="dia-paper-btn flex min-h-[44px] items-center gap-1 px-2.5 text-xs font-black"
                      >
                        <Box size={13} />
                        <span>{ko ? '창고 보관' : 'Stash'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(selectedItem.protected)}
                        onClick={() => {
                          if (selectedItem.protected) return;
                          discardOrSellDiaBagItem(selectedItem.id, getDiaGrantGoldHandler());
                          setSelectedTarget(null);
                          setMobileItemPopupOpen(false);
                        }}
                        title={
                          selectedItem.protected
                            ? ko
                              ? '보관 체크 해제 후 처분할 수 있습니다'
                              : 'Uncheck keep box to sell'
                            : undefined
                        }
                        className="dia-paper-btn flex min-h-[44px] items-center gap-1 px-2.5 text-xs font-black text-[#a12f35] disabled:opacity-45"
                      >
                        <Trash2 size={13} />
                        <span>
                          {ko ? '개별 처분' : 'Sell'} (+{estimateDiaItemSellGold(selectedItem).toLocaleString()}G)
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Authentic D2R Weapon Min-Max Damage & WSM Speed / Shield Block Header */}
              {(() => {
                const wpnRange = computeDiaWeaponDisplayRange(selectedItem);
                if (wpnRange) {
                  const spdMeta = getD2WeaponSpeedMeta(wpnRange.wsm, lang);
                  const clsLabel = getD2WeaponClassLabel(selectedItem.subtype, lang);
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-2.5 py-2 text-xs font-black dia-tabular">
                      <span className="text-[#241c17]">
                        {ko
                          ? `${selectedItem.subtype === 'bow' || selectedItem.subtype === 'polearm' || selectedItem.subtype === 'staff' ? '양손 피해' : '한손 피해'}: ${wpnRange.min}–${wpnRange.max}`
                          : `${selectedItem.subtype === 'bow' || selectedItem.subtype === 'polearm' || selectedItem.subtype === 'staff' ? 'Two-Hand Damage' : 'One-Hand Damage'}: ${wpnRange.min}–${wpnRange.max}`}
                      </span>
                      <span style={{ color: spdMeta.color }}>
                        {clsLabel} — {spdMeta.label} (WSM {wpnRange.wsm > 0 ? `+${wpnRange.wsm}` : wpnRange.wsm})
                      </span>
                    </div>
                  );
                }
                if (selectedItem.slot === 'offhand' && (selectedItem.stats.blockPct || 0) > 0) {
                  const clsBlk = getD2ClassShieldBlockBonus(profile.classId);
                  const totalBlk = Math.min(75, (selectedItem.stats.blockPct || 0) + clsBlk);
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-2.5 py-2 text-xs font-black dia-tabular">
                      <span className="text-[#241c17]">
                        {ko ? `방어력: ${selectedItem.stats.def || 0}` : `Defense: ${selectedItem.stats.def || 0}`}
                      </span>
                      <span className="text-[#0369a1]">
                        {ko
                          ? `막기 확률: ${totalBlk}% (기본 ${selectedItem.stats.blockPct}% + 직업 ${clsBlk}%)`
                          : `Chance to Block: ${totalBlk}% (Base ${selectedItem.stats.blockPct}% + Class ${clsBlk}%)`}
                      </span>
                    </div>
                  );
                }
                return null;
              })()}

              {/* Stat Affixes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 rounded-sm border border-[#cfc3b5] bg-[#faf7f0] p-2.5 text-xs font-bold text-[#1e3a8a]">
                {formatD2StatLines(selectedItem.stats, lang, selectedItem.slot === 'weapon').map((ln, idx) => (
                  <div key={idx}>• {ln}</div>
                ))}
              </div>

              {/* Visual Socket Circles & Live Rune/Gem/Jewel Insertion Drawer */}
              {(selectedItem.maxSockets || 0) > 0 && (
                <div className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] p-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-[#241c17]">
                        {ko
                          ? `소켓 (${(selectedItem.socketed || []).length}/${selectedItem.maxSockets}홈)`
                          : `Sockets (${(selectedItem.socketed || []).length}/${selectedItem.maxSockets})`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {Array.from({ length: selectedItem.maxSockets || 0 }).map((_, sIdx) => {
                          const entry = selectedItem.socketed?.[sIdx];
                          return (
                            <span
                              key={sIdx}
                              className="dia-socket-ring"
                              data-filled={entry ? 'true' : 'false'}
                              title={entry ? (ko ? entry.nameKo : entry.nameEn) : ko ? '빈 홈' : 'Empty Socket'}
                            >
                              {entry && (
                                <img
                                  src={entry.iconUrl}
                                  alt=""
                                  className="h-4 w-4 object-contain"
                                />
                              )}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(selectedItem.socketed?.length || 0) < (selectedItem.maxSockets || 0) && (
                        <button
                          type="button"
                          onClick={() => setSocketDrawerOpen((v) => !v)}
                          className="dia-crimson-btn min-h-[44px] px-3 text-xs font-black"
                        >
                          {ko ? '룬 · 보석 · 주얼 장착' : 'Insert Rune / Gem / Jewel'}
                        </button>
                      )}
                      {(selectedItem.socketed?.length || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => showResult(unsocketDiaItemWithHel(selectedTarget))}
                          className="dia-paper-btn min-h-[44px] px-3 text-xs font-black"
                        >
                          {ko
                            ? `헬 룬(#15) 소켓 초기화 (보유 ${profile.runes.r15 || 0})`
                            : `Hel (#15) Unsocket (x${profile.runes.r15 || 0})`}
                        </button>
                      )}
                    </div>
                  </div>

                  {selectedRwHints && !selectedRwHints.eligible && selectedRwHints.blockedReasonKo && (
                    <div className="rounded-sm border border-[#dc2626]/50 bg-[#fef2f2] px-2.5 py-1.5 text-[11px] font-bold text-[#b91c1c]">
                      {ko ? selectedRwHints.blockedReasonKo : selectedRwHints.blockedReasonEn}
                    </div>
                  )}

                  {selectedItem.rarity === 'socketed' && selectedRwHints?.eligible && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-[#9a3412]">
                        {selectedRwHints.matches.length > 0
                          ? ko
                            ? `회색 소켓 베이스 · 현재 순서와 일치하는 룬어 후보 ${selectedRwHints.matches.length}종 (다음 룬 강조)`
                            : `Grey socketed base · ${selectedRwHints.matches.length} matching Runeword(s) (next rune highlighted)`
                          : ko
                            ? '회색 소켓 베이스이지만 현재 홈 개수·장비 유형·삽입 순서와 일치하는 룬어가 없습니다.'
                            : 'Grey socketed base, but no Runeword matches this socket count, subtype, and rune order.'}
                      </div>
                      {selectedRwHints.matches.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedRwHints.matches.slice(0, 4).map(({ rw, progress, nextRuneId }) => (
                            <div
                              key={rw.id}
                              className="rounded-sm border border-[#d97706]/60 bg-[#fffbeb] px-2 py-1 text-[11px]"
                            >
                              <div className="flex items-center gap-1.5 font-black text-[#9a3412]">
                                <span>{ko ? rw.nameKo : rw.nameEn}</span>
                                <span className="text-[10px] font-bold text-[#78350f] dia-tabular">
                                  Lv.{rw.reqLevel}
                                </span>
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                                {rw.runes.map((rid, rIdx) => {
                                  const rDef = DIA_D2_RUNE_MAP[rid];
                                  const isDone = rIdx < progress;
                                  const isNext = rIdx === progress && rid === nextRuneId;
                                  const hasRune = (profile.runes[rid] || 0) > 0;
                                  return (
                                    <span
                                      key={`${rw.id}-${rIdx}`}
                                      className={`rounded-sm border px-1 py-0.5 text-[10px] font-black ${
                                        isDone
                                          ? 'border-[#16a34a] bg-[#dcfce7] text-[#15803d]'
                                          : isNext
                                            ? hasRune
                                              ? 'border-[#a12f35] bg-[#a12f35] text-[#faf7f0]'
                                              : 'border-[#ea580c] bg-[#ffedd5] text-[#9a3412]'
                                            : 'border-[#cfc3b5] bg-[#faf7f0] text-[#574b42]'
                                      }`}
                                    >
                                      {rDef ? (ko ? rDef.shortKo : rDef.key) : rid}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {socketDrawerOpen && (
                    <div className="space-y-2 border-t border-[#ded3c7] pt-2">
                      {/* Owned Runes */}
                      <div>
                        <div className="mb-1 text-[11px] font-black text-[#704c24]">
                          {ko ? '보유 중인 룬 터치하여 장착' : 'Tap an Owned Rune to Insert'}
                        </div>
                        {ownedRunes.length === 0 ? (
                          <div className="text-xs text-[#6b6058]">
                            {ko ? '보유한 룬이 없습니다.' : 'No runes in stash.'}
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {ownedRunes.map((r) => {
                              const isRecommended = nextSuggestedRuneIds.has(r.id);
                              return (
                                <button
                                  key={r.id}
                                  type="button"
                                  onClick={() =>
                                    showResult(
                                      socketIntoDiaItem(selectedTarget, { kind: 'rune', refId: r.id }),
                                    )
                                  }
                                  className={`dia-paper-btn flex min-h-[44px] items-center gap-1.5 px-3 text-xs font-black ${
                                    isRecommended ? 'ring-2 ring-[#a12f35] bg-[#ffedd5]' : ''
                                  }`}
                                >
                                  <img src={r.iconUrl} alt="" className="h-4 w-4 object-contain" />
                                  <span>
                                    #{r.num} {ko ? r.shortKo : r.key}
                                  </span>
                                  {isRecommended && (
                                    <span className="rounded-sm bg-[#a12f35] px-1 text-[9px] text-[#faf7f0]">
                                      {ko ? '다음' : 'Next'}
                                    </span>
                                  )}
                                  <span className="text-[#a12f35] dia-tabular">
                                    x{profile.runes[r.id]}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Owned Gems */}
                      <div>
                        <div className="mb-1 text-[11px] font-black text-[#365f4d]">
                          {ko ? '보유 중인 보석/해골 터치하여 장착' : 'Tap an Owned Gem/Skull to Insert'}
                        </div>
                        {ownedGems.length === 0 ? (
                          <div className="text-xs text-[#6b6058]">
                            {ko ? '보유한 보석이 없습니다.' : 'No gems in stash.'}
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {ownedGems.map((g) => (
                              <button
                                key={g.id}
                                type="button"
                                onClick={() =>
                                  showResult(
                                    socketIntoDiaItem(selectedTarget, { kind: 'gem', refId: g.id }),
                                  )
                                }
                                className="dia-paper-btn flex min-h-[44px] items-center gap-1.5 px-3 text-xs font-black"
                              >
                                <img src={g.iconUrl} alt="" className="h-4 w-4 object-contain" />
                                <span>{ko ? g.nameKo : g.nameEn}</span>
                                <span className="text-[#a12f35] dia-tabular">
                                  x{profile.gems[g.id]}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Bag Jewels */}
                      {bagJewels.length > 0 && (
                        <div>
                          <div className="mb-1 text-[11px] font-black text-[#6d28d9]">
                            {ko ? '가방 내 주얼 장착' : 'Insert Jewel from Bag'}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {bagJewels.map((jw) => (
                              <button
                                key={jw.id}
                                type="button"
                                onClick={() =>
                                  showResult(
                                    socketIntoDiaItem(selectedTarget, {
                                      kind: 'jewel',
                                      bagItemId: jw.id,
                                    }),
                                  )
                                }
                                className="dia-paper-btn flex min-h-[44px] items-center gap-1.5 px-3 text-xs font-black"
                              >
                                <img src={jw.iconUrl} alt="" className="h-4 w-4 object-contain" />
                                <span>{ko ? jw.nameKo : jw.nameEn}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Green Set Checklist if Set Item */}
              {selectedItem.setId && DIA_D2_SET_MAP[selectedItem.setId] && (
                <div className="rounded-sm border border-[#22c55e] bg-[#ecfdf3] p-2.5 text-xs">
                  <div className="font-black text-[#15803d]">
                    {ko
                      ? `${DIA_D2_SET_MAP[selectedItem.setId].nameKo} 구성품`
                      : `${DIA_D2_SET_MAP[selectedItem.setId].nameEn} Set Pieces`}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {DIA_D2_SET_MAP[selectedItem.setId].pieces.map((pc) => {
                      const equipped = Object.values(profile.equipment).some(
                        (e: any) => e?.setPieceId === pc.pieceId,
                      );
                      return (
                        <span
                          key={pc.pieceId}
                          className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[11px] font-black ${
                            equipped
                              ? 'border-[#16a34a] bg-[#dcfce7] text-[#15803d]'
                              : 'border-[#cfc3b5] bg-[#faf7f0] text-[#6b6058]'
                          }`}
                        >
                          {equipped && (
                            <svg
                              viewBox="0 0 16 16"
                              width="12"
                              height="12"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="shrink-0"
                              aria-hidden="true"
                            >
                              <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                            </svg>
                          )}
                          <span>{ko ? pc.nameKo : pc.nameEn}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            );
            return (
              <>
                <div className="hidden lg:block">{itemInspectorNode}</div>
                {mobileItemPopupOpen &&
                  typeof document !== 'undefined' &&
                  createPortal(
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-label={ko ? '아이템 상세 정보' : 'Item Details'}
                      onClick={(e) => {
                        if (e.target === e.currentTarget) setMobileItemPopupOpen(false);
                      }}
                      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#18120e]/75 p-3 font-mono lg:hidden"
                    >
                      <div
                        data-testid="dia-item-detail-popup"
                        className="dia-paper-panel flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-sm shadow-2xl"
                      >
                        <div className="flex shrink-0 items-center justify-between border-b border-[#ded3c7] bg-[#f5eee3] px-3 py-2">
                          <span className="text-xs font-black text-[#241c17]">
                            {ko ? '아이템 상세 정보' : 'Item Details'}
                          </span>
                          <button
                            type="button"
                            data-testid="dia-item-detail-close"
                            aria-label={ko ? '아이템 상세 닫기' : 'Close item detail'}
                            onClick={() => setMobileItemPopupOpen(false)}
                            className="dia-paper-btn flex h-11 w-11 shrink-0 items-center justify-center"
                          >
                            <X size={18} />
                          </button>
                        </div>
                        <div
                          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2.5"
                          style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
                        >
                          {itemInspectorNode}
                        </div>
                      </div>
                    </div>,
                    document.body,
                  )}
              </>
            );
          })()}

          {/* 40-Slot Inventory Bag */}
          <div className="dia-paper-inset rounded-sm p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black text-[#241c17]">
                  {ko
                    ? `소지품 가방 (${profile.inventory.length} / ${DIA_BAG_CAPACITY}) · 부적은 가방 보유만으로 효과 발동`
                    : `Inventory Bag (${profile.inventory.length} / ${DIA_BAG_CAPACITY}) · Charms active in bag`}
                </span>
                {protectedCount > 0 && (
                  <span className="rounded-sm border border-[#365f4d]/40 bg-[#ecfdf3] px-1.5 py-0.5 text-[10px] font-black text-[#365f4d] dia-tabular">
                    {ko ? `보관 체크 ${protectedCount}개` : `${protectedCount} Kept`}
                  </span>
                )}
              </div>
              <button
                type="button"
                data-testid="dia-bulk-dispose-btn"
                disabled={uncheckedItems.length === 0}
                onClick={() => setDisposeConfirmOpen(true)}
                className="dia-paper-btn flex min-h-[44px] items-center gap-1.5 px-3 text-xs font-black text-[#a12f35] disabled:opacity-45"
              >
                <Trash2 size={14} />
                <span>
                  {ko
                    ? `아이템 처분 (${uncheckedItems.length}개 · +${uncheckedTotalGold.toLocaleString()}G)`
                    : `Sell Items (${uncheckedItems.length} · +${uncheckedTotalGold.toLocaleString()}G)`}
                </span>
              </button>
            </div>

            {profile.inventory.length === 0 ? (
              <div className="rounded-sm border border-dashed border-[#cfc3b5] bg-[#faf7f0] py-8 text-center text-xs font-bold text-[#6b6058]">
                {ko
                  ? '가방이 비어 있습니다. 필드·아레나 사냥 또는 호라드림의 함 탭에서 드랍을 시험해 보세요!'
                  : 'Bag is empty. Slay monsters or test drops in the Horadric Cube tab!'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[340px] overflow-y-auto pr-0.5">
                {profile.inventory.map((it) => {
                  const badge = PAPER_RARITY_BADGE[it.rarity];
                  const isSelected =
                    selectedTarget?.source === 'bag' && selectedTarget.itemId === it.id;
                  const isKept = Boolean(it.protected);
                  return (
                    <div
                      key={it.id}
                      style={{
                        backgroundColor: badge.bg,
                        borderColor: isSelected ? '#a12f35' : badge.border,
                      }}
                      className={`flex items-center gap-1.5 rounded-sm border p-1.5 transition ${
                        isSelected ? 'ring-2 ring-[#a12f35]' : 'hover:brightness-97'
                      }`}
                    >
                      <label
                        title={ko ? '체크 시 일괄 처분에서 보호' : 'Check to protect from bulk sell'}
                        className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-sm hover:bg-[#241c17]/5"
                      >
                        <input
                          type="checkbox"
                          data-testid={`dia-bag-keep-checkbox-${it.id}`}
                          checked={isKept}
                          onChange={() => toggleDiaBagItemProtected(it.id)}
                          aria-label={
                            ko
                              ? `${it.nameKo} 보관 체크`
                              : `Keep ${it.nameEn}`
                          }
                          className="h-4 w-4 cursor-pointer accent-[#365f4d]"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTarget({ source: 'bag', itemId: it.id });
                          setSocketDrawerOpen(false);
                          setMobileItemPopupOpen(true);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <div
                          className="dia-d2-icon-well h-11 w-11 shrink-0"
                          data-rarity={it.rarity}
                          data-ethereal={it.ethereal ? 'true' : 'false'}
                        >
                          {it.iconUrl ? (
                            <img src={it.iconUrl} alt="" className="dia-d2-icon-img" />
                          ) : (
                            <Sparkles size={16} color="#d4af37" />
                          )}
                          {renderItemIconOverlays(it)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span
                              className="truncate text-xs font-black"
                              style={{ color: badge.text }}
                            >
                              {ko ? it.nameKo : it.nameEn}
                            </span>
                            {isKept && (
                              <span className="shrink-0 rounded-sm border border-[#365f4d]/40 bg-[#ecfdf3] px-1 py-px text-[9px] font-black text-[#365f4d]">
                                {ko ? '보관' : 'Keep'}
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[11px] font-bold text-[#574b42] dia-tabular">
                            {ko ? badge.labelKo : badge.labelEn} · {ko ? it.baseTypeKo : it.baseTypeEn}
                            {it.slot === 'weapon'
                              ? (() => {
                                  const r = computeDiaWeaponDisplayRange(it);
                                  return r ? ` · ${r.min}–${r.max}` : '';
                                })()
                              : (it.stats.def || 0) > 0
                                ? ` · DEF ${it.stats.def}`
                                : ''}
                            {(it.maxSockets || 0) > 0
                              ? ` · ${(it.socketed || []).length}/${it.maxSockets}${ko ? '홈' : 'os'}`
                              : ''}
                            {it.itemCategory === 'charm' ? (ko ? ' · [부적 활성]' : ' · [Charm]') : ''}
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bulk Sell Confirmation Dialog */}
          {disposeConfirmOpen && (
            <div
              className="fixed inset-0 z-[90] flex items-center justify-center bg-[#241c17]/60 p-4"
              role="dialog"
              aria-modal="true"
              aria-label={ko ? '아이템 일괄 처분 확인' : 'Confirm Bulk Item Sale'}
              data-testid="dia-dispose-confirm-modal"
              onClick={(e) => {
                if (e.target === e.currentTarget) setDisposeConfirmOpen(false);
              }}
            >
              <div className="dia-paper-panel w-full max-w-md rounded-sm border border-[#241c17]/30 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-black text-[#a12f35]">
                  <Trash2 size={16} aria-hidden="true" />
                  <span>{ko ? '체크박스 하지않은 아이템은 모두 분해됩니다.' : 'All unchecked items will be dismantled.'}</span>
                </div>
                <p className="text-xs font-bold leading-relaxed text-[#574b42] dia-tabular">
                  {ko
                    ? `보관 체크하지 않은 가방 아이템 ${uncheckedItems.length}개를 모두 골드로 판매합니다 (+${uncheckedTotalGold.toLocaleString()}G). 룬·보석·물약 등 소모품은 판매되지 않습니다.`
                    : `Sell ${uncheckedItems.length} unchecked bag item(s) for +${uncheckedTotalGold.toLocaleString()}G? Runes, gems, and potions will not be sold.`}
                </p>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="dia-dispose-confirm-cancel"
                    onClick={() => setDisposeConfirmOpen(false)}
                    className="dia-paper-btn min-h-[44px] px-4 text-xs font-black"
                  >
                    {ko ? '취소' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    data-testid="dia-dispose-confirm-yes"
                    onClick={() => {
                      const res = sellUncheckedDiaBagItems(getDiaGrantGoldHandler());
                      if (selectedTarget?.source === 'bag' && !profile.inventory.some((x) => x.id === selectedTarget.itemId)) {
                        setSelectedTarget(null);
                      }
                      setDisposeConfirmOpen(false);
                      if (res.count > 0) {
                        setFeedbackMsg(
                          ko
                            ? `미체크 아이템 ${res.count}개를 골드로 판매했습니다 (+${res.gold.toLocaleString()}G).`
                            : `Sold ${res.count} unchecked items for +${res.gold.toLocaleString()}G.`,
                        );
                      }
                    }}
                    className="dia-crimson-btn min-h-[44px] px-4 text-xs font-black"
                  >
                    {ko ? `확인 (+${uncheckedTotalGold.toLocaleString()}G)` : `Sell (+${uncheckedTotalGold.toLocaleString()}G)`}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
       * SUB-TAB 2: 33 RUNES (#1 El - #33 Zod) & 35 GEMS / SKULLS STASH
       * =================================================================== */}
      {subTab === 'stash' && (
        <div className="space-y-3">
          {/* 60-Slot Personal Equipment Stash */}
          <div className="dia-paper-inset rounded-sm p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-[#241c17]">
                {ko
                  ? `장비·부적 보관 창고 (${(profile.equipmentStash || []).length} / ${DIA_STASH_CAPACITY})`
                  : `Equipment & Charm Stash (${(profile.equipmentStash || []).length} / ${DIA_STASH_CAPACITY})`}
              </span>
            </div>
            {(profile.equipmentStash || []).length === 0 ? (
              <div className="rounded-sm border border-dashed border-[#cfc3b5] bg-[#faf7f0] py-4 text-center text-xs font-bold text-[#6b6058]">
                {ko
                  ? '장비 창고가 비어 있습니다. 장비 탭에서 아이템 선택 후 [창고 보관]을 눌러 보관하세요.'
                  : 'Equipment Stash is empty. Tap any bag item and select Stash.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[210px] overflow-y-auto">
                {(profile.equipmentStash || []).map((stIt, sIdx) => {
                  const badge = PAPER_RARITY_BADGE[stIt.rarity];
                  return (
                    <div
                      key={`${stIt.id}-${sIdx}`}
                      style={{ backgroundColor: badge.bg, borderColor: badge.border }}
                      className="flex items-center justify-between gap-2 rounded-sm border p-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="dia-d2-icon-well h-9 w-9 shrink-0">
                          {stIt.iconUrl && <img src={stIt.iconUrl} alt="" className="dia-d2-icon-img" />}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-black" style={{ color: badge.text }}>
                            {ko ? stIt.nameKo : stIt.nameEn}
                          </div>
                          <div className="truncate text-[10px] font-bold text-[#574b42]">
                            {ko ? badge.labelKo : badge.labelEn} · {ko ? stIt.baseTypeKo : stIt.baseTypeEn}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => showResult(takeDiaItemFromStash(sIdx))}
                        className="dia-crimson-btn min-h-[44px] shrink-0 px-3 text-[11px] font-black"
                      >
                        {ko ? '가방으로' : 'Take'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 33 Authentic Runes */}
          <div className="dia-paper-inset rounded-sm p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-[#241c17]">
                {ko
                  ? '디아블로 II 33종 룬 (#1 엘 ~ #33 조드 · 큐브 합성)'
                  : '33 Authentic Diablo II Runes (#1 El – #33 Zod · Cube Upgrade)'}
              </span>
              <span className="text-[11px] font-bold text-[#704c24] dia-tabular">
                {ko ? `총 보유 룬: ${totalRuneCount}개` : `Total Runes: ${totalRuneCount}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-1.5 max-h-[290px] overflow-y-auto pr-0.5">
              {DIA_D2_RUNES.map((r) => {
                const count = profile.runes[r.id] || 0;
                const upg = r.cubeUpgrade;
                const reqGem = upg?.gemId ? DIA_D2_GEM_MAP[upg.gemId] : null;
                const canCube =
                  Boolean(upg) &&
                  count >= (upg?.runeCount || 99) &&
                  (!reqGem || (profile.gems[reqGem.id] || 0) >= 1);
                return (
                  <div
                    key={r.id}
                    className={`flex items-center justify-between gap-2 rounded-sm border p-2 ${
                      count > 0
                        ? 'border-[#c5942c] bg-[#fbf2dc]'
                        : 'border-[#ded3c7] bg-[#faf7f0] opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="dia-d2-icon-well h-10 w-10">
                        <img src={r.iconUrl} alt="" className="dia-d2-icon-img" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-black text-[#241c17] dia-tabular">
                          <span>
                            #{r.num} {ko ? r.nameKo : r.nameEn}
                          </span>
                          <span className="rounded-sm border border-[#9c7432] bg-[#efe3ce] px-1.5 py-0.5 text-[10px] font-bold text-[#704c24]">
                            x{count}
                          </span>
                        </div>
                        <div className="text-[10px] font-bold leading-snug text-[#574b42] break-words">
                          {ko
                            ? `무기: ${r.weaponDescKo} / 방어: ${r.armorDescKo}`
                            : `Wpn: ${formatD2StatLines(r.weaponStats, 'en').join(', ') || '—'} · Arm: ${formatD2StatLines(r.armorHelmStats, 'en').join(', ') || '—'}`}
                        </div>
                      </div>
                    </div>

                    {upg && (
                      <button
                        type="button"
                        disabled={!canCube}
                        onClick={() => showResult(cubeUpgradeRune(r.id))}
                        title={
                          reqGem
                            ? `${upg.runeCount}x + ${ko ? reqGem.nameKo : reqGem.nameEn}`
                            : `${upg.runeCount}x -> #${r.num + 1}`
                        }
                        className="dia-crimson-btn flex min-h-[44px] min-w-[48px] shrink-0 items-center justify-center px-2.5 text-xs font-black dia-tabular"
                      >
                        {upg.runeCount}→1
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 35 Authentic Gems & Skulls */}
          <div className="dia-paper-inset rounded-sm p-3 space-y-2">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-black text-[#241c17]">
                {ko
                  ? '35종 보석 & 해골 보관함 (7종류 × 5등급 · 3개→상위 1개 조합)'
                  : '35 Gems & Skulls (7 Types × 5 Grades · 3-to-1 Cube Upgrade)'}
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {GEM_FAMILIES.map((gf) => (
                  <button
                    key={gf.id}
                    type="button"
                    onClick={() => setGemFilter(gf.id)}
                    className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-sm border px-3 text-xs font-black ${
                      gemFilter === gf.id
                        ? 'border-[#a12f35] bg-[#a12f35] text-[#faf7f0]'
                        : 'border-[#cfc3b5] bg-[#faf7f0] text-[#574b42]'
                    }`}
                  >
                    {ko ? gf.ko : gf.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-1.5 max-h-[280px] overflow-y-auto pr-0.5">
              {DIA_D2_GEMS.filter((g) => gemFilter === 'all' || g.family === gemFilter).map((g) => {
                const count = profile.gems[g.id] || 0;
                const canUpgrade = Boolean(g.cubeNextId) && count >= 3;
                return (
                  <div
                    key={g.id}
                    className={`flex items-center justify-between gap-2 rounded-sm border p-2 ${
                      count > 0
                        ? 'border-[#365f4d] bg-[#ecfdf3]'
                        : 'border-[#ded3c7] bg-[#faf7f0] opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="dia-d2-icon-well h-9 w-9">
                        <img src={g.iconUrl} alt="" className="dia-d2-icon-img" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-black text-[#241c17] dia-tabular">
                          <span className="truncate">{ko ? g.nameKo : g.nameEn}</span>
                          <span className="rounded-sm bg-[#365f4d] px-1.5 py-0.5 text-[10px] text-[#faf7f0]">
                            x{count}
                          </span>
                        </div>
                        <div className="text-[10px] font-bold leading-snug text-[#574b42] break-words">
                          {ko
                            ? `${g.weaponDescKo} · ${g.armorDescKo}`
                            : `Wpn: ${formatD2StatLines(g.weaponStats, 'en').join(', ') || '—'} · Arm: ${formatD2StatLines(g.armorHelmStats, 'en').join(', ') || '—'}`}
                        </div>
                      </div>
                    </div>

                    {g.cubeNextId && (
                      <button
                        type="button"
                        disabled={!canUpgrade}
                        onClick={() => showResult(cubeUpgradeGem(g.id))}
                        className="dia-crimson-btn flex min-h-[44px] min-w-[48px] shrink-0 items-center justify-center px-2.5 text-xs font-black dia-tabular"
                      >
                        3→1
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
       * SUB-TAB MERCENARY & TOWN SERVICES (Act 1-5 Merc, Gamble, Quests, Ubers)
       * =================================================================== */}
      {subTab === 'merc' && (
        <DiaMercenaryTab
          profile={profile}
          liveGold={liveGold}
          lang={lang}
          onFeedback={setFeedbackMsg}
        />
      )}

      {subTab === 'town' && (
        <DiaTownServicesTab
          profile={profile}
          liveGold={liveGold}
          lang={lang}
          onFeedback={setFeedbackMsg}
        />
      )}

      {/* =====================================================================
       * SUB-TAB 3: 21 POTIONS (DRINK / THROW / BELT [1-4] / CUBE 3->1 / SHOP)
       * =================================================================== */}
      {subTab === 'potions' && (
        <div className="space-y-3">
          <div className="dia-paper-inset rounded-sm p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-[#241c17]">
                {ko
                  ? '디아블로 II 물약 21종 (치유·마나·활력·특수·투척)'
                  : 'All 21 Diablo II Potions (Healing, Mana, Rejuv, Utility & Throwing)'}
              </span>
              <span className="flex items-center gap-1 text-xs font-black text-[#704c24] dia-tabular">
                <Coins size={13} />
                <span>{liveGold.toLocaleString()}G</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[500px] overflow-y-auto pr-0.5">
              {DIA_D2_POTIONS.map((pot) => {
                const cnt = profile.potions[pot.id] || 0;
                const isThrow = pot.kind === 'throwing_fire' || pot.kind === 'throwing_gas';
                return (
                  <div
                    key={pot.id}
                    className="flex flex-col justify-between gap-2 rounded-sm border border-[#cfc3b5] bg-[#faf7f0] p-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="dia-d2-icon-well h-11 w-11">
                        <img src={pot.iconUrl} alt="" className="dia-d2-icon-img" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-black text-[#241c17]">
                            {ko ? pot.nameKo : pot.nameEn}
                          </span>
                          <span className="rounded-sm border border-[#9c7432] bg-[#efe3ce] px-1.5 py-0.5 text-[10px] font-black text-[#704c24] dia-tabular">
                            x{cnt}
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-[#574b42]">
                          {ko ? pot.descKo : pot.descEn}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 border-t border-[#ded3c7] pt-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={cnt <= 0}
                          onClick={() => showResult(useDiaPotion(pot.id))}
                          className="dia-crimson-btn min-h-[44px] flex-1 px-3 text-xs font-black"
                        >
                          {isThrow ? (ko ? '투척' : 'Throw') : ko ? '사용' : 'Use'}
                        </button>
                        {pot.buyGold > 0 ? (
                          <button
                            type="button"
                            onClick={() => showResult(buyDiaPotionWithGold(pot.id))}
                            className="dia-paper-btn min-h-[44px] flex-1 whitespace-nowrap px-2.5 text-xs font-black text-[#704c24] dia-tabular"
                          >
                            +{ko ? '구매' : 'Buy'} ({pot.buyGold}G)
                          </button>
                        ) : (
                          <span className="flex min-h-[44px] items-center rounded-sm border border-[#e9d5ff] bg-[#f5f3ff] px-2.5 text-[10px] font-black text-[#6d28d9]">
                            {ko ? '드랍·함 전용' : 'Drop/Cube'}
                          </span>
                        )}
                        {pot.cubeNextId && (
                          <button
                            type="button"
                            disabled={cnt < 3}
                            onClick={() => showResult(cubeUpgradePotion(pot.id))}
                            className="dia-paper-btn flex min-h-[44px] min-w-[48px] items-center justify-center px-2.5 text-xs font-black dia-tabular"
                          >
                            3→1
                          </button>
                        )}
                      </div>

                      {/* Belt Slot [1..4] Quick Assignment — Uniform 44px touch targets */}
                      <div className="flex items-center gap-1.5">
                        <span className="shrink-0 text-[10px] font-extrabold text-[#6b6058]">
                          {ko ? '벨트' : 'Belt'}
                        </span>
                        <div className="grid flex-1 grid-cols-4 gap-1">
                          {([0, 1, 2, 3] as const).map((bIdx) => {
                            const assigned = profile.belt[bIdx] === pot.id;
                            return (
                              <button
                                key={bIdx}
                                type="button"
                                onClick={() => assignPotionToBelt(bIdx, pot.id)}
                                title={ko ? `벨트 ${bIdx + 1}번 슬롯에 등록` : `Assign to Belt [${bIdx + 1}]`}
                                className={`flex min-h-[44px] items-center justify-center rounded-sm border text-xs font-black dia-tabular ${
                                  assigned
                                    ? 'border-[#a12f35] bg-[#a12f35] text-[#faf7f0]'
                                    : 'border-[#cfc3b5] bg-[#f5eee3] text-[#574b42] hover:border-[#704c24]'
                                }`}
                              >
                                {bIdx + 1}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
       * SUB-TAB 4: HORADRIC CUBE, 40 RUNEWORDS CODEX & LIVE DROP PROBABILITY
       * =================================================================== */}
      {subTab === 'cube' && (
        <div className="space-y-3">
          {/* Horadric Cube Synthesis & Instant Category Drop Lab */}
          <div className="dia-paper-inset rounded-sm p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-black text-[#241c17]">
                <Hammer size={14} color="#a12f35" />
                <span>{ko ? '호라드림의 함 (Horadric Cube) 정통 조합식' : 'Horadric Cube Recipes'}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  grantHoradricTestBundle();
                  setFeedbackMsg(
                    ko
                      ? '[시험 꾸러미 지급] 자(Jah)+아이드(Ith)+베르(Ber) 룬 + 3홈 메이지 플레이트! 장비·부적 탭에서 수수께끼(Enigma)를 완성해 보세요.'
                      : 'Granted Jah + Ith + Ber + 3os Mage Plate! Socket them in Gear tab to craft Enigma.',
                  );
                }}
                className="dia-crimson-btn min-h-[44px] px-3 text-xs font-black"
              >
                {ko ? '수수께끼(Enigma) 룬어 시험 재료 받기' : 'Grant Enigma Test Kit'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => showResult(cubeCraftRejuvPotion(false))}
                className="dia-paper-btn flex min-h-[44px] items-center justify-between p-2.5 text-left text-xs font-black"
              >
                <span>
                  {ko
                    ? '활력 물약 조합 (치유×3 + 마나×3 + 최하급 보석)'
                    : 'Craft Rejuv (3 HP + 3 MP + Chipped Gem)'}
                </span>
                <ArrowUpCircle size={15} color="#a12f35" />
              </button>
              <button
                type="button"
                onClick={() => showResult(cubeCraftRejuvPotion(true))}
                className="dia-paper-btn flex min-h-[44px] items-center justify-between p-2.5 text-left text-xs font-black"
              >
                <span>
                  {ko
                    ? '대형 활력 물약 조합 (치유×3 + 마나×3 + 일반 보석)'
                    : 'Craft Full Rejuv (3 HP + 3 MP + Standard Gem)'}
                </span>
                <ArrowUpCircle size={15} color="#6d28d9" />
              </button>
            </div>

            {/* Cube Normal Base Socketing */}
            <div className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] p-2.5 space-y-1.5">
              <div className="text-xs font-black text-[#241c17]">
                {ko
                  ? '일반 베이스 소켓 뚫기 (정통 D2 부위별 레시피 · 1~6 주사위 + ilvl 상한)'
                  : 'Cube Normal Base Socketing (Authentic D2 Slot Recipes · 1–6 roll + ilvl cap)'}
              </div>
              <div className="text-[11px] text-[#6b6058]">
                {ko
                  ? '무기: 랄+앰+퍼자수정 · 갑옷: 탈+주울+퍼토파즈 · 투구: 랄+주울+퍼사파이어 · 방패: 탈+앰+퍼루비'
                  : 'Weapon: Ral+Amn+P.Amethyst · Armor: Tal+Thul+P.Topaz · Helm: Ral+Thul+P.Sapphire · Shield: Tal+Amn+P.Ruby'}
              </div>
              {cubeNormalSocketCandidates.length === 0 ? (
                <div className="text-[11px] text-[#6b6058]">
                  {ko
                    ? '가방에 소켓 없는 [일반] 등급 무기/갑옷/투구/방패가 있을 때 활성화됩니다.'
                    : 'Requires an unsocketed Normal weapon/armor/helm/shield in your bag.'}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {cubeNormalSocketCandidates.map((cand) => {
                    const rec = getCubeSocketRecipeForSlot(cand.slot);
                    const r1 = rec ? DIA_D2_RUNE_MAP[rec.rune1] : null;
                    const r2 = rec ? DIA_D2_RUNE_MAP[rec.rune2] : null;
                    const g = rec ? DIA_D2_GEM_MAP[rec.gemId] : null;
                    const hintKo = r1 && r2 && g ? `${r1.shortKo}+${r2.shortKo}+${g.nameKo.replace('최상급 ', '퍼')}` : '';
                    const hintEn = r1 && r2 && g ? `${r1.key}+${r2.key}+P.${g.nameEn.replace('Perfect ', '')}` : '';
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => showResult(cubeSocketNormalItem(cand.id))}
                        className="dia-paper-btn min-h-[44px] px-2.5 py-1 text-xs font-black"
                        title={ko ? hintKo : hintEn}
                      >
                        {ko ? `${cand.nameKo} 홈 뚫기 (${hintKo})` : `Socket ${cand.nameEn} (${hintEn})`}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Cube Magic Reroll, Tier Upgrade, Crafted Items & Hel Unsocketing */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] p-2.5 space-y-1.5">
                <div className="text-xs font-black text-[#241c17]">
                  {ko
                    ? '주황 크래프트 제작 (룬 + 최상급 보석)'
                    : 'Crafted Gear Recipes (Rune + Perfect Gem)'}
                </div>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { id: 'blood_gloves', ko: '피의 장갑 (네프+퍼루비)', en: 'Blood Gloves (Nef+PRuby)' },
                      { id: 'caster_amulet', ko: '시전자 목걸이 (랄+퍼자)', en: 'Caster Amulet (Ral+PAme)' },
                      { id: 'blood_ring', ko: '피의 반지 (솔+퍼루비)', en: 'Blood Ring (Sol+PRuby)' },
                      { id: 'hitpower_gloves', ko: '타격 장갑 (오르트+퍼사)', en: 'HitPower Gloves (Ort+PSaph)' },
                    ] as const
                  ).map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => showResult(cubeCraftItem(rec.id))}
                      className="dia-paper-btn min-h-[44px] px-2.5 py-1.5 text-[11px] font-black"
                    >
                      {ko ? rec.ko : rec.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] p-2.5 space-y-1.5">
                <div className="text-xs font-black text-[#241c17]">
                  {ko
                    ? '매직 재연성(최상급×3) · 등급 업그레이드 · 헬 소켓제거'
                    : 'Magic Reroll (3 P.Gems) · Tier Up · Hel Unsocket'}
                </div>
                <div className="flex flex-wrap gap-1">
                  {profile.inventory
                    .filter(
                      (c) =>
                        !c.ethereal &&
                        c.maxDurability &&
                        c.durability !== undefined &&
                        c.durability < c.maxDurability,
                    )
                    .slice(0, 3)
                    .map((cand) => (
                      <button
                        key={`rep-${cand.id}`}
                        type="button"
                        onClick={() => showResult(cubeRepairWithRune(cand.id))}
                        className="dia-paper-btn min-h-[44px] px-2.5 py-1.5 text-[11px] font-black text-[#15803d]"
                      >
                        {cand.slot === 'weapon'
                          ? ko ? `수리(Ort): ${cand.nameKo}` : `Repair(Ort): ${cand.nameEn}`
                          : ko ? `수리(Ral): ${cand.nameKo}` : `Repair(Ral): ${cand.nameEn}`}
                      </button>
                    ))}
                  {cubeMagicRerollCandidates.slice(0, 3).map((cand) => (
                    <button
                      key={`reroll-${cand.id}`}
                      type="button"
                      onClick={() => showResult(cubeRerollMagicItem(cand.id))}
                      className="dia-paper-btn min-h-[44px] px-2.5 py-1.5 text-[11px] font-black text-sky-900"
                    >
                      {ko ? `재연성: ${cand.nameKo}` : `Reroll: ${cand.nameEn}`}
                    </button>
                  ))}
                  {cubeTierUpgradeCandidates.slice(0, 3).map((cand) => {
                    const rec = getCubeUpgradeRecipeForItem(cand);
                    const r1 = rec ? DIA_D2_RUNE_MAP[rec.rune1] : null;
                    const r2 = rec ? DIA_D2_RUNE_MAP[rec.rune2] : null;
                    const g = rec ? DIA_D2_GEM_MAP[rec.gemId] : null;
                    const hintKo = r1 && r2 && g ? `${r1.shortKo}+${r2.shortKo}+${g.nameKo.replace('최상급 ', '퍼')}` : '';
                    const hintEn = r1 && r2 && g ? `${r1.key}+${r2.key}+P.${g.nameEn.replace('Perfect ', '')}` : '';
                    return (
                      <button
                        key={`up-${cand.id}`}
                        type="button"
                        onClick={() => showResult(cubeUpgradeEquipTier(cand.id))}
                        className="dia-paper-btn min-h-[44px] px-2 py-1 text-[11px] font-black text-amber-900"
                        title={ko ? hintKo : hintEn}
                      >
                        {ko ? `등급업: ${cand.nameKo} (${hintKo})` : `Upgrade: ${cand.nameEn} (${hintEn})`}
                      </button>
                    );
                  })}
                  {cubeSocketedClearCandidates.slice(0, 3).map((cand) => (
                    <button
                      key={`unsock-${cand.id}`}
                      type="button"
                      onClick={() => showResult(cubeUnsocketItem(cand.id))}
                      className="dia-paper-btn min-h-[44px] px-2.5 py-1.5 text-[11px] font-black text-rose-900"
                    >
                      {ko ? `헬 소켓비우기: ${cand.nameKo}` : `Hel Clear: ${cand.nameEn}`}
                    </button>
                  ))}
                  {cubeMagicRerollCandidates.length === 0 &&
                    cubeTierUpgradeCandidates.length === 0 &&
                    cubeSocketedClearCandidates.length === 0 && (
                      <span className="text-[11px] text-[#6b6058]">
                        {ko
                          ? '가방에 매직(재연성), 노멀/익셉 레어·유니크(등급업), 또는 소켓 장착 장비가 있으면 표시됩니다.'
                          : 'Shows bag Magic items (reroll), Normal/Excep Rare/Unique (upgrade), or socketed items (Hel clear).'}
                      </span>
                    )}
                </div>
              </div>
            </div>

            {/* 12-Category Instant Drop Verification Spawner */}
            <div className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] p-2.5 space-y-1.5">
              <div className="text-xs font-black text-[#704c24]">
                {ko
                  ? '12대 디아블로 II 카테고리 즉시 드랍 생성기 (채팅 /drop <종류> 동일)'
                  : '12-Category Diablo II Drop Simulator (/drop <category>)'}
              </div>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'potion', ko: '물약', en: 'Potion' },
                    { id: 'gem', ko: '보석', en: 'Gem' },
                    { id: 'rune', ko: '룬(실확률)', en: 'Rune (TC)' },
                    { id: 'highrune', ko: '고급 룬', en: 'High Rune' },
                    { id: 'charm', ko: '부적/파괴참', en: 'Charm' },
                    { id: 'jewel', ko: '주얼', en: 'Jewel' },
                    { id: 'normal', ko: '일반', en: 'Normal' },
                    { id: 'eth', ko: '에테리얼', en: 'Ethereal' },
                    { id: 'socket', ko: '소켓베이스', en: 'Socketed' },
                    { id: 'magic', ko: '매직', en: 'Magic' },
                    { id: 'rare', ko: '레어', en: 'Rare' },
                    { id: 'set', ko: '세트', en: 'Set' },
                    { id: 'unique', ko: '유니크', en: 'Unique' },
                    { id: 'runeword', ko: '완성 룬어', en: 'Runeword' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      const d2 = rollForcedD2CategoryDrop(c.id, Math.max(85, profile.level));
                      const ok = collectDiaDropPayload(d2, false);
                      setFeedbackMsg(
                        ok
                          ? ko
                            ? `[획득] ${d2.labelKo}`
                            : `[Acquired] ${d2.labelEn}`
                          : ko
                            ? '가방이 가득 찼습니다 (40/40)!'
                            : 'Bag is full (40/40)!',
                      );
                    }}
                    className="dia-paper-btn min-h-[44px] px-2.5 text-[11px] font-black"
                  >
                    +{ko ? c.ko : c.en}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Authentic D2 TreasureClassEx & ItemRatio Drop Probability Calculator */}
          <div className="dia-paper-inset rounded-sm p-3 space-y-2">
            <div className="text-xs font-black text-[#241c17]">
              {ko
                ? `실시간 디아블로 II 드랍 확률 계산표 (mlvl ${dropOdds.mlvl} · /players ${dropOdds.playersCount} · 매찬 ${dropOdds.rawMf}%)`
                : `Live D2 TreasureClassEx & ItemRatio Odds (mlvl ${dropOdds.mlvl} · /players ${dropOdds.playersCount} · MF ${dropOdds.rawMf}%)`}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs dia-tabular">
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] p-2">
                <div className="text-[10px] font-bold text-[#6b6058]">
                  {ko ? '일반몹 NoDrop 확률' : 'Normal Mob NoDrop'}
                </div>
                <div className="text-sm font-black text-[#241c17]">
                  {dropOdds.normalMobNoDropPct}%
                </div>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] p-2">
                <div className="text-[10px] font-bold text-[#6b6058]">
                  {ko ? '유령/레이스 Good(룬·보석)율' : 'Ghost/Wraith Good TC'}
                </div>
                <div className="text-sm font-black text-[#365f4d]">
                  {dropOdds.ghostGoodDropPct}%
                </div>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] p-2">
                <div className="text-[10px] font-bold text-[#6b6058]">
                  {ko ? '보스 NoDrop (7회 픽)' : 'Act Boss NoDrop (7 picks)'}
                </div>
                <div className="text-sm font-black text-[#a12f35]">
                  {dropOdds.bossNoDropPct}%
                </div>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] p-2">
                <div className="text-[10px] font-bold text-[#6b6058]">
                  {ko ? '유효 매찬 (유니크/세트/레어)' : 'Effective MF (U/S/R)'}
                </div>
                <div className="text-xs font-black text-[#704c24]">
                  +{dropOdds.effMf.unique}% / +{dropOdds.effMf.set}% / +{dropOdds.effMf.rare}%
                </div>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] p-2">
                <div className="text-[10px] font-bold text-[#6b6058]">
                  {ko ? '1킬당 룬 드랍(일반/유령)' : 'Rune / Kill (Norm / Ghost)'}
                </div>
                <div className="text-xs font-black text-[#241c17]">
                  {dropOdds.runeChancePerNormalKillPct}% / {dropOdds.runeChancePerGhostKillPct}%
                </div>
              </div>
              <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] p-2">
                <div className="text-[10px] font-bold text-[#6b6058]">
                  {ko ? 'Runes17 내 베르(#30)/조드(#33)' : 'Ber (#30) / Zod (#33) in R17'}
                </div>
                <div className="text-xs font-black text-[#9a3412]">
                  {dropOdds.berConditionalInR17Pct}% / {dropOdds.zodConditionalInR17Pct}%
                </div>
              </div>
            </div>

            {/* Authentic D2 /players 1..8 NoDrop Breakpoint Strip (P1/P3/P5/P7) */}
            <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] p-2 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-black text-[#241c17]">
                <span>
                  {ko
                    ? '/players 1~8 일반몹 NoDrop 구간표 (홀수 P1·P3·P5·P7 핵심 파밍 구간)'
                    : '/players 1–8 Normal Mob NoDrop Breakpoints (Odd P1·P3·P5·P7 Solo Sweet Spots)'}
                </span>
                <span className="text-[10px] font-bold text-[#6b6058]">
                  {ko ? '터치 시 즉시 적용' : 'Tap to switch'}
                </span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1 dia-tabular">
                {playersBreakdown.map((row) => {
                  const active = profile.playersCount === row.players;
                  return (
                    <button
                      key={row.players}
                      type="button"
                      onClick={() => setDiaPlayersCount(row.players)}
                      className={`min-h-[44px] rounded-sm border px-1.5 py-1 text-center transition ${
                        active
                          ? 'border-[#a12f35] bg-[#a12f35] text-[#faf7f0]'
                          : row.isBreakpoint
                            ? 'border-[#c5942c] bg-[#fbf2dc] text-[#241c17] hover:border-[#a12f35]'
                            : 'border-[#ded3c7] bg-[#f5eee3] text-[#6b6058] hover:border-[#95877a]'
                      }`}
                    >
                      <div className="text-[10px] font-black">
                        P{row.players}
                        {row.isBreakpoint ? '*' : ''}
                      </div>
                      <div className="text-[11px] font-black">{row.noDropPct}%</div>
                      <div className="text-[9px] font-bold opacity-80">N={row.effectiveN}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 40 Authentic D2R Runewords Grimoire */}
          <div className="dia-paper-inset rounded-sm p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-black text-[#241c17]">
                <BookOpen size={14} color="#704c24" />
                <span>
                  {ko
                    ? `디아블로 II 룬어 도감 (${DIA_D2_RUNEWORDS.length}종 · 보유 룬 실시간 대조)`
                    : `Diablo II Runeword Grimoire (${DIA_D2_RUNEWORDS.length})`}
                </span>
              </span>
              <div className="relative">
                <Search
                  size={13}
                  className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[#6b6058]"
                />
                <input
                  type="text"
                  data-dia-ignore-cmd="true"
                  value={rwQuery}
                  onChange={(e) => setRwQuery(e.target.value)}
                  placeholder={ko ? '수수께끼, 통찰, 영혼, 갑옷...' : 'Search Enigma, Spirit...'}
                  className="min-h-[44px] rounded-sm border border-[#cfc3b5] bg-[#faf7f0] py-1.5 pl-7 pr-2.5 text-xs font-bold text-[#241c17]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[280px] overflow-y-auto pr-0.5">
              {filteredRunewords.map((rw) => {
                const allOwned = rw.runes.every((rid) => (profile.runes[rid] || 0) >= 1);
                return (
                  <div
                    key={rw.id}
                    className={`rounded-sm border p-2 text-xs ${
                      allOwned
                        ? 'border-[#ea580c] bg-[#ffedd5]'
                        : 'border-[#ded3c7] bg-[#faf7f0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-black text-[#9a3412]">
                        {ko ? `${rw.nameKo} (${rw.nameEn})` : rw.nameEn}
                      </span>
                      <span className="text-[10px] font-black text-[#574b42] dia-tabular">
                        {rw.runes.length}
                        {ko ? '홈' : 'os'} · Lv.{rw.reqLevel}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {rw.runes.map((rid, idx) => {
                        const rDef = DIA_D2_RUNE_MAP[rid];
                        const have = (profile.runes[rid] || 0) > 0;
                        return (
                          <span
                            key={`${rid}-${idx}`}
                            className={`inline-flex items-center gap-0.5 rounded-sm border px-1.5 py-0.5 text-[10px] font-black ${
                              have
                                ? 'border-[#16a34a] bg-[#dcfce7] text-[#15803d]'
                                : 'border-[#cfc3b5] bg-[#f5eee3] text-[#574b42]'
                            }`}
                          >
                            {have && <Check size={10} />}
                            {rDef ? (ko ? rDef.shortKo : rDef.key) : rid}
                          </span>
                        );
                      })}
                      <span className="text-[10px] font-bold text-[#6b6058]">
                        [{rw.allowedSubtypes.join(', ')}]
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] font-bold text-[#241c17]">
                      {ko ? rw.highlightKo : rw.highlightEn}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
