import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, BookOpen, Check, Gem, Hammer, Layers, Package, Share2, Shield, Sparkles, Trash2, TrendingUp, Zap } from 'lucide-react';
import { QuestItemArt } from './QuestItemArt';
import { shareHeroBuild } from '../shareBridge';
import { QuestOverlayClose, QuestOverlayPanel, overlayFocus, overlayPrimary, overlaySecondary, overlaySection, overlaySelected } from './QuestOverlayPanel';
import {
  EQUIP_SLOTS,
  EQUIP_SLOT_LABELS,
  type EquipSortMode,
  MYTHIC_EFFECT_DEFS,
  QUEST_RUNES,
  QUEST_RUNEWORDS,
  RARITY_COLORS,
  computeEquipmentPower,
  computeHeroTotalStats,
  formatStatLabel,
  getCompletableRunewords,
  getItemActiveRunewords,
  getItemEquipSet,
  getQuestHeroDef,
  getQuestRuneDef,
} from '../rpgData';
import type { EquipSlot, HudSnapshot, QuestEquipItem, QuestLang, QuestRuneId, QuestSaveData } from '../types';

interface InventoryModalProps {
  lang: QuestLang;
  hud: HudSnapshot;
  onClose: () => void;
  onEquipItem: (uid: string) => void;
  onUnequipSlot: (slot: EquipSlot) => void;
  onEnhanceItem: (uid: string) => void;
  onSocketRune: (uid: string, runeId: QuestRuneId) => void;
  onSortInventory: (mode: EquipSortMode) => void;
  onAutoOptimize: () => {
    equippedUpgrades: number;
    runesSocketed: number;
  };
  onBulkDismantle: (maxRarity: 'common' | 'magic' | 'rare') => {
    dismantledCount: number;
    goldGained: number;
    dustGained: number;
  };
}

const getRarityInfo = (rarity: QuestEquipItem['rarity']) =>
  RARITY_COLORS[rarity] ?? RARITY_COLORS.common;

const getSlotLabel = (slot: EquipSlot, lang: QuestLang): string =>
  (EQUIP_SLOT_LABELS[slot] ?? EQUIP_SLOT_LABELS.weapon)[lang];

export const InventoryModal: React.FC<InventoryModalProps> = ({
  lang,
  hud,
  onClose,
  onEquipItem,
  onUnequipSlot,
  onEnhanceItem,
  onSocketRune,
  onSortInventory,
  onAutoOptimize,
  onBulkDismantle,
}) => {
  const isKo = lang === 'ko';
  const [tab, setTab] = useState<'gear' | 'runes'>('gear');
  const [sortMode, setSortMode] = useState<EquipSortMode>('power');
  const [selectedItemUid, setSelectedItemUid] = useState<string | null>(null);
  const [dismantleMsg, setDismantleMsg] = useState<{ ko: string; en: string } | null>(null);
  const [shareStatus, setShareStatus] = useState<'idle' | 'shared' | 'copied'>('idle');
  const shareTimerRef = useRef<number | null>(null);
  const titleId = useId();
  const inspectorRef = useRef<HTMLHeadingElement>(null);
  const inspectFromBag = useRef(false);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
    };
  }, []);

  const heroDef = getQuestHeroDef(hud.activeHeroId);

  const syntheticSave: QuestSaveData = useMemo(
    () => ({
      version: 2,
      playerName: hud.activeHeroName,
      weapon: hud.weapon,
      armor: hud.armor,
      currentStage: hud.currentStage,
      highestUnlockedStage: hud.highestUnlockedStage,
      clearedStages: hud.clearedStages,
      unlockedChronicles: hud.unlockedChronicles,
      collectedRelics: hud.collectedRelics,
      hp: hud.hp,
      killsByKind: {},
      totalKills: hud.totalKills,
      totalDamageTaken: hud.totalDamageTaken,
      totalRevives: hud.totalRevives,
      reincarnation: hud.reincarnation,
      level: hud.level,
      xp: hud.xp,
      selectedHero: hud.activeHeroId,
      heroTraits: hud.heroTraits,
      altarLevels: hud.altarLevels,
      equipped: hud.equipped,
      inventory: hud.inventory,
      runes: hud.runes,
      discoveredItemIds: hud.discoveredItemIds,
      passiveSkills: hud.passiveSkills,
      activeSkills: hud.activeSkills,
      updatedAt: Date.now(),
    }),
    [hud],
  );

  const totalStats = useMemo(() => computeHeroTotalStats(syntheticSave), [syntheticSave]);

  const allItems: QuestEquipItem[] = useMemo(() => {
    const equippedList = Object.values(hud.equipped).filter((i): i is QuestEquipItem => Boolean(i));
    return [...equippedList, ...hud.inventory];
  }, [hud.equipped, hud.inventory]);

  const socketableItems = useMemo(
    () => allItems.filter((i) => (i.sockets || 0) > (i.socketedRunes?.length ?? 0)),
    [allItems],
  );

  const inspectedItem = allItems.find((i) => i.uid === selectedItemUid) || null;
  const isInspectedEquipped = inspectedItem
    ? hud.equipped[inspectedItem.slot]?.uid === inspectedItem.uid
    : false;

  useEffect(() => {
    if (!inspectFromBag.current) return;
    inspectFromBag.current = false;
    inspectorRef.current?.focus();
  }, [selectedItemUid]);

  const handleSortChange = (mode: EquipSortMode) => {
    setSortMode(mode);
    onSortInventory(mode);
  };

  const handleAutoOptimize = () => {
    const res = onAutoOptimize();
    if (res.equippedUpgrades > 0 || res.runesSocketed > 0) {
      const partsKo: string[] = [];
      const partsEn: string[] = [];
      if (res.equippedUpgrades > 0) {
        partsKo.push(`장비 ${res.equippedUpgrades}부위 교체`);
        partsEn.push(`${res.equippedUpgrades} gear upgraded`);
      }
      if (res.runesSocketed > 0) {
        partsKo.push(`룬 ${res.runesSocketed}개 각인`);
        partsEn.push(`${res.runesSocketed} rune(s) socketed`);
      }
      setDismantleMsg({
        ko: `자동 최적화 장착 완료! (${partsKo.join(' · ')})`,
        en: `Auto-Optimize complete! (${partsEn.join(' · ')})`,
      });
    } else {
      setDismantleMsg({
        ko: '이미 최적의 장비가 장착되어 있습니다.',
        en: 'Your best gear is already equipped.',
      });
    }
  };

  const handleBulk = (maxRarity: 'common' | 'magic' | 'rare') => {
    const res = onBulkDismantle(maxRarity);
    if (res.dismantledCount > 0) {
      setDismantleMsg({
        ko: `${res.dismantledCount}개 일괄 분해 완료! (+${res.goldGained}G · +${res.dustGained} 가루)`,
        en: `Dismantled ${res.dismantledCount} items! (+${res.goldGained}G · +${res.dustGained} Dust)`,
      });
    } else {
      setDismantleMsg({
        ko: '분해할 해당 등급 장비가 없습니다.',
        en: 'No matching items to dismantle.',
      });
    }
  };

  return (
    <div
      data-testid="inventory-modal"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#241c17]/55 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <QuestOverlayPanel labelledBy={titleId} onDismiss={onClose} className="flex max-w-4xl flex-col">
        <QuestOverlayClose onClick={onClose} label={isKo ? '닫기' : 'Close'} testId="inventory-modal-close" />
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ded3c7] px-3 py-2.5 pr-14 sm:gap-3 sm:px-4 sm:py-3 sm:pr-16">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <img
              src={heroDef.portraitUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-9 w-9 shrink-0 border border-[#95877a] object-cover object-top sm:h-10 sm:w-10"
            />
            <div>
              <h2 id={titleId} className="flex items-center gap-2 text-sm font-extrabold sm:text-base">
                <Package className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
                <span>{isKo ? '모험가 인벤토리 · 장비 & 룬' : 'Adventurer Inventory · Gear & Runes'}</span>
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] tabular-nums text-[#574b42] sm:mt-1 sm:gap-x-3 sm:text-xs">
                <span>{hud.gold.toLocaleString()}G</span>
                <span>
                  {isKo ? `마력 가루 ${hud.dust}` : `Dust ${hud.dust}`}
                </span>
                <span>
                  {isKo ? `가방 ${hud.inventory.length}/120` : `Bag ${hud.inventory.length}/120`}
                </span>
              </div>
            </div>
          </div>

          <div role="group" aria-label={isKo ? '인벤토리 보기' : 'Inventory view'} className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="inv-tab-gear"
              onClick={() => setTab('gear')}
              aria-pressed={tab === 'gear'}
              className={tab === 'gear' ? overlaySelected : overlaySecondary}
            >
              {isKo ? '장비/가방' : 'Gear & Bag'}
            </button>
            <button
              type="button"
              data-testid="inv-tab-runes"
              onClick={() => setTab('runes')}
              aria-pressed={tab === 'runes'}
              className={tab === 'runes' ? overlaySelected : overlaySecondary}
            >
              {isKo ? '룬 · 룬워드' : 'Runes'}
            </button>
            <button
              type="button"
              data-testid="inv-share-build-btn"
              aria-label={isKo ? '영웅 빌드 카드 공유' : 'Share hero build card'}
              onClick={async () => {
                const equippedItems = Object.values(hud.equipped).filter((it): it is QuestEquipItem => Boolean(it));
                const powerScore = equippedItems.reduce((acc, it) => acc + computeEquipmentPower(it), 0) + totalStats.attackPower * 4 + totalStats.armor * 2;
                const activeRunewordLabels = Array.from(
                  new Set(
                    equippedItems.flatMap((it) =>
                      getItemActiveRunewords(it).map((rw) => (isKo ? rw.nameKo : rw.nameEn)),
                    ),
                  ),
                );
                const setCounts = new Map<string, { label: string; count: number }>();
                for (const it of equippedItems) {
                  const s = getItemEquipSet(it.baseId);
                  if (!s) continue;
                  const prev = setCounts.get(s.id);
                  setCounts.set(s.id, {
                    label: isKo ? s.nameKo : s.nameEn,
                    count: (prev?.count || 0) + 1,
                  });
                }
                const activeSetLabels = Array.from(setCounts.values())
                  .filter((v) => v.count >= 2)
                  .map((v) => `${v.label} (${v.count})`);
                const masteryLabels: string[] = [];
                if (totalStats.towerAscension.activeTier) {
                  masteryLabels.push(
                    isKo
                      ? totalStats.towerAscension.activeTier.nameKo
                      : totalStats.towerAscension.activeTier.nameEn,
                  );
                }
                if (totalStats.raidSlayer.activeTier) {
                  masteryLabels.push(
                    isKo
                      ? totalStats.raidSlayer.activeTier.nameKo
                      : totalStats.raidSlayer.activeTier.nameEn,
                  );
                }
                if (totalStats.colosseumPrestige.activeTier) {
                  masteryLabels.push(
                    isKo
                      ? totalStats.colosseumPrestige.activeTier.nameKo
                      : totalStats.colosseumPrestige.activeTier.nameEn,
                  );
                }
                if (totalStats.townProsperity.activeTier) {
                  masteryLabels.push(
                    isKo
                      ? totalStats.townProsperity.activeTier.nameKo
                      : totalStats.townProsperity.activeTier.nameEn,
                  );
                }
                if (totalStats.siegeConqueror.activeTier) {
                  masteryLabels.push(
                    isKo
                      ? totalStats.siegeConqueror.activeTier.nameKo
                      : totalStats.siegeConqueror.activeTier.nameEn,
                  );
                }
                if (totalStats.campaignMastery.activeTier) {
                  masteryLabels.push(
                    isKo
                      ? totalStats.campaignMastery.activeTier.nameKo
                      : totalStats.campaignMastery.activeTier.nameEn,
                  );
                }
                if (totalStats.runewordResonance.activeTier) {
                  masteryLabels.push(
                    isKo
                      ? totalStats.runewordResonance.activeTier.nameKo
                      : totalStats.runewordResonance.activeTier.nameEn,
                  );
                }
                if (totalStats.heroFellowship.activeTier) {
                  masteryLabels.push(
                    isKo
                      ? totalStats.heroFellowship.activeTier.nameKo
                      : totalStats.heroFellowship.activeTier.nameEn,
                  );
                }
                if (totalStats.reincarnationMastery.activeTier) {
                  masteryLabels.unshift(
                    isKo
                      ? `${totalStats.reincarnationMastery.activeTier.nameKo} (${totalStats.reincarnationMastery.reincarnation}환생)`
                      : `${totalStats.reincarnationMastery.activeTier.nameEn} (NG+${totalStats.reincarnationMastery.reincarnation})`,
                  );
                }
                const activeSynergyLabels = totalStats.activeSynergies.map((syn) =>
                  isKo ? syn.nameKo : syn.nameEn,
                );
                const status = await shareHeroBuild({
                  lang,
                  heroName: hud.activeHeroName || (isKo ? '카단' : 'Kadan'),
                  heroClassLabel: isKo ? heroDef.titleKo : heroDef.titleEn,
                  level: hud.level,
                  reincarnation: hud.reincarnation,
                  episode: hud.currentStage,
                  powerScore,
                  attackPower: totalStats.attackPower,
                  armor: totalStats.armor,
                  maxHp: totalStats.maxHp,
                  critPct: Math.round(totalStats.critChance || 0),
                  enhanceTotal: totalStats.enhanceResonance.totalEnhance,
                  resonanceTierLabel: totalStats.enhanceResonance.activeTier
                    ? isKo
                      ? totalStats.enhanceResonance.activeTier.nameKo
                      : totalStats.enhanceResonance.activeTier.nameEn
                    : null,
                  activeSetLabels,
                  activeRunewordLabels,
                  activeSynergyLabels,
                  masteryLabels,
                });
                if (status === 'shared' || status === 'copied') {
                  setShareStatus(status);
                  if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
                  shareTimerRef.current = window.setTimeout(() => setShareStatus('idle'), 2500);
                }
              }}
              className={`${overlaySecondary} inline-flex min-h-[44px] items-center gap-1.5`}
            >
              {shareStatus === 'idle' ? (
                <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Check className="h-4 w-4 shrink-0 text-[#365f4d]" aria-hidden="true" />
              )}
              <span>
                {shareStatus === 'copied'
                  ? isKo
                    ? '복사됨'
                    : 'Copied'
                  : shareStatus === 'shared'
                    ? isKo
                      ? '공유됨'
                      : 'Shared'
                    : isKo
                      ? '빌드 공유'
                      : 'Share'}
              </span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-4">
          {tab === 'gear' ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left: Equipped 8 Slots + Stats */}
              <div className="min-w-0 space-y-3 lg:col-span-5">
                <div className={`${overlaySection} p-2.5 sm:p-3`}>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-1 text-xs font-bold sm:mb-3">
                    <h3>{isKo ? `${hud.activeHeroName} 장착 장비 (8부위)` : `${hud.activeHeroName} Equipped (8)`}</h3>
                    <span className="text-[11px] tabular-nums text-[#574b42]">
                      ATK {totalStats.attackPower} · DEF {totalStats.armor}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 sm:gap-1.5">
                    {EQUIP_SLOTS.map((slot) => {
                      const eq = hud.equipped[slot];
                      return (
                        <button
                          key={slot}
                          type="button"
                          data-testid={`equip-slot-${slot}`}
                          onClick={() => {
                            if (eq) setSelectedItemUid(eq.uid);
                          }}
                          disabled={!eq}
                          aria-pressed={eq ? selectedItemUid === eq.uid : undefined}
                          className={`flex min-h-[44px] min-w-0 items-center gap-1.5 rounded-sm border p-1.5 text-left sm:min-h-[60px] sm:gap-2 sm:p-2 ${overlayFocus} ${
                            selectedItemUid === eq?.uid ? 'border-[#a12f35] bg-[#f8ebe7]' : 'border-[#95877a] bg-[#faf7f0] enabled:hover:bg-[#efe5d8]'
                          } disabled:border-[#ded3c7] disabled:text-[#574b42]`}
                        >
                          {eq ? (
                            <>
                              <QuestItemArt item={eq} size="sm" />
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-xs font-bold">
                                  {eq.enhanceLevel > 0 ? `+${eq.enhanceLevel} ` : ''}
                                  {isKo ? eq.nameKo : eq.nameEn}
                                </div>
                                <div className="flex items-center gap-0.5 text-[11px] tabular-nums text-[#574b42]">
                                  <span>{getSlotLabel(slot, lang)} ·</span>
                                  <Zap className="h-3 w-3 shrink-0 text-[#8c6b22]" aria-hidden="true" />
                                  <span>{computeEquipmentPower(eq)}</span>
                                </div>
                              </div>
                            </>
                          ) : (
                            <div className="flex w-full flex-wrap items-center justify-between gap-x-1.5 text-[11px]">
                              <span>{getSlotLabel(slot, lang)}</span>
                              <span>{isKo ? '비어있음' : 'Empty'}</span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-x-2 gap-y-1 border-t border-[#ded3c7] pt-2 text-[10px] tabular-nums text-[#574b42] sm:mt-3 sm:gap-2 sm:pt-3 sm:text-[11px]">
                    <div>HP {totalStats.maxHp}</div>
                    <div>MP {totalStats.maxMp}</div>
                    <div>CRIT {totalStats.critChance}%</div>
                    <div>SPD {Math.round(totalStats.moveSpeed)}</div>
                    <div>CDR {totalStats.cooldownReduction}%</div>
                    <div>MF {totalStats.magicFind}%</div>
                  </div>
                  {totalStats.activeSynergies.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#ded3c7] pt-2 text-[10px] font-bold text-[#704c24] sm:text-[11px]">
                      <Sparkles className="h-3 w-3 shrink-0 text-[#9c7432]" aria-hidden="true" />
                      <span>{isKo ? '공명:' : 'Synergy:'}</span>
                      <span>
                        {totalStats.activeSynergies
                          .map((syn) => (isKo ? syn.nameKo : syn.nameEn))
                          .join(' · ')}
                      </span>
                    </div>
                  )}
                  {totalStats.activeSets.some((s) => s.activeTiers.length > 0) && (
                    <div
                      data-testid="inv-active-sets-row"
                      className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-[#ded3c7] pt-1.5 text-[10px] font-bold text-[#365f4d] sm:text-[11px]"
                    >
                      <Layers className="h-3 w-3 shrink-0 text-[#365f4d]" aria-hidden="true" />
                      <span>{isKo ? '세트:' : 'Sets:'}</span>
                      <span>
                        {totalStats.activeSets
                          .filter((s) => s.activeTiers.length > 0)
                          .map((s) => {
                            const maxTier = s.activeTiers[s.activeTiers.length - 1].pieces;
                            return isKo ? `${s.set.nameKo} (${maxTier}세트)` : `${s.set.nameEn} (${maxTier}pc)`;
                          })
                          .join(' · ')}
                      </span>
                    </div>
                  )}
                  {totalStats.discoverySummary.unlockedMilestones.length > 0 && (
                    <div
                      data-testid="inv-discovery-row"
                      className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-[#ded3c7] pt-1.5 text-[10px] font-bold tabular-nums text-[#574b42] sm:text-[11px]"
                    >
                      <BookOpen className="h-3 w-3 shrink-0 text-[#9c7432]" aria-hidden="true" />
                      <span>
                        {isKo
                          ? `도감 Lv.${totalStats.discoverySummary.unlockedMilestones.length} (${totalStats.discoverySummary.discoveredCount}종 발견)`
                          : `Archive Tier ${totalStats.discoverySummary.unlockedMilestones.length} (${totalStats.discoverySummary.discoveredCount} found)`}
                      </span>
                      {totalStats.discoverySummary.nextMilestone && (
                        <span className="font-normal">
                          {isKo
                            ? `· 다음 ${totalStats.discoverySummary.nextMilestone.threshold}종`
                            : `· Next ${totalStats.discoverySummary.nextMilestone.threshold}`}
                        </span>
                      )}
                    </div>
                  )}
                  {totalStats.enhanceResonance.totalEnhance > 0 && (
                    <div
                      data-testid="inv-enhance-resonance-row"
                      className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-[#ded3c7] pt-1.5 text-[10px] font-bold tabular-nums text-[#704c24] sm:text-[11px]"
                    >
                      <Hammer className="h-3 w-3 shrink-0 text-[#9c7432]" aria-hidden="true" />
                      <span>
                        {totalStats.enhanceResonance.activeTier
                          ? isKo
                            ? `${totalStats.enhanceResonance.activeTier.nameKo} (+${totalStats.enhanceResonance.totalEnhance})`
                            : `${totalStats.enhanceResonance.activeTier.nameEn} (+${totalStats.enhanceResonance.totalEnhance})`
                          : isKo
                            ? `총 강화 +${totalStats.enhanceResonance.totalEnhance}`
                            : `Total Enhance +${totalStats.enhanceResonance.totalEnhance}`}
                      </span>
                      {totalStats.enhanceResonance.nextTier && (
                        <span className="font-normal text-[#574b42]">
                          {isKo
                            ? `· 다음 공명 +${totalStats.enhanceResonance.nextTier.threshold}`
                            : `· Next +${totalStats.enhanceResonance.nextTier.threshold}`}
                        </span>
                      )}
                    </div>
                  )}
                  {totalStats.heroFellowship.activeTier && (
                    <div
                      data-testid="inv-hero-fellowship-row"
                      className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-[#ded3c7] pt-1.5 text-[10px] font-bold tabular-nums text-[#365f4d] sm:text-[11px]"
                    >
                      <Sparkles className="h-3 w-3 shrink-0 text-[#365f4d]" aria-hidden="true" />
                      <span>
                        {isKo
                          ? `${totalStats.heroFellowship.activeTier.nameKo} (특성 Lv.${totalStats.heroFellowship.totalRanks})`
                          : `${totalStats.heroFellowship.activeTier.nameEn} (Traits Lv.${totalStats.heroFellowship.totalRanks})`}
                      </span>
                      {totalStats.heroFellowship.nextTier && (
                        <span className="font-normal text-[#574b42]">
                          {isKo
                            ? `· 다음 Lv.${totalStats.heroFellowship.nextTier.minRanks}`
                            : `· Next Lv.${totalStats.heroFellowship.nextTier.minRanks}`}
                        </span>
                      )}
                    </div>
                  )}
                  {totalStats.reincarnationMastery.activeTier && (
                    <div
                      data-testid="inv-reincarnation-mastery-row"
                      className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-[#ded3c7] pt-1.5 text-[10px] font-bold tabular-nums text-[#704c24] sm:text-[11px]"
                    >
                      <Sparkles className="h-3 w-3 shrink-0 text-[#9c7432]" aria-hidden="true" />
                      <span>
                        {isKo
                          ? `${totalStats.reincarnationMastery.activeTier.nameKo} (${totalStats.reincarnationMastery.reincarnation}환생)`
                          : `${totalStats.reincarnationMastery.activeTier.nameEn} (NG+${totalStats.reincarnationMastery.reincarnation})`}
                      </span>
                      {totalStats.reincarnationMastery.nextTier && (
                        <span className="font-normal text-[#574b42]">
                          {isKo
                            ? `· 다음 ${totalStats.reincarnationMastery.nextTier.minReinc}환생`
                            : `· Next NG+${totalStats.reincarnationMastery.nextTier.minReinc}`}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Selected Item Inspector */}
                {inspectedItem && (
                  <div
                    data-testid="inventory-item-inspector"
                    className={`${overlaySection} p-3.5`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <QuestItemArt item={inspectedItem} size="lg" />
                        <div className="min-w-0">
                          <h3 ref={inspectorRef} tabIndex={-1} className={`text-sm font-bold wrap-break-word ${overlayFocus}`}>
                            {inspectedItem.enhanceLevel > 0 ? `+${inspectedItem.enhanceLevel} ` : ''}
                            {isKo ? inspectedItem.nameKo : inspectedItem.nameEn}
                          </h3>
                          <div className="mt-1 text-[11px] text-[#574b42]">
                            {getRarityInfo(inspectedItem.rarity)[lang]} · Lv.{inspectedItem.level} ·{' '}
                            {getSlotLabel(inspectedItem.slot, lang)}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="inline-flex items-center gap-0.5 border border-[#ded3c7] bg-[#faf7f0] px-2 py-0.5 text-xs font-bold tabular-nums">
                          <Zap className="h-3 w-3 text-[#9c7432]" aria-hidden="true" />
                          <span>{computeEquipmentPower(inspectedItem)}</span>
                        </span>
                        {!isInspectedEquipped && (() => {
                          const eqInSlot = hud.equipped[inspectedItem.slot];
                          const delta = computeEquipmentPower(inspectedItem) - (eqInSlot ? computeEquipmentPower(eqInSlot) : 0);
                          if (delta === 0) return null;
                          const isUp = delta > 0;
                          return (
                            <span
                              data-testid="inspector-power-delta"
                              className={`inline-flex items-center gap-0.5 text-[11px] font-black tabular-nums ${isUp ? 'text-[#365f4d]' : 'text-[#a12f35]'}`}
                            >
                              {isUp && <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />}
                              <span>{eqInSlot ? `${isUp ? '+' : ''}${delta}` : isKo ? `+${delta} (빈 슬롯)` : `+${delta} (Empty)`}</span>
                            </span>
                          );
                        })()}
                      </div>
                    </div>

                    {inspectedItem.rarity === 'mythic' && inspectedItem.mythicEffect && MYTHIC_EFFECT_DEFS[inspectedItem.mythicEffect] && (
                      <div
                        data-testid="inspector-mythic-effect"
                        className="mt-3 border border-[#d7a9a6] bg-[#f8ebe7] px-3 py-2"
                      >
                        <div className="flex items-center gap-1 text-xs font-bold text-[#852229]">
                          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{isKo ? MYTHIC_EFFECT_DEFS[inspectedItem.mythicEffect].titleKo : MYTHIC_EFFECT_DEFS[inspectedItem.mythicEffect].titleEn}</span>
                        </div>
                        <div className="mt-1 text-xs leading-relaxed">
                          {isKo ? MYTHIC_EFFECT_DEFS[inspectedItem.mythicEffect].descKo : MYTHIC_EFFECT_DEFS[inspectedItem.mythicEffect].descEn}
                        </div>
                      </div>
                    )}

                    <div className="mt-3 space-y-1 text-xs">
                      {inspectedItem.baseStat && (
                        <div className="font-bold">
                          • {formatStatLabel(inspectedItem.baseStat.stat, inspectedItem.baseStat.value * (1 + (inspectedItem.enhanceLevel || 0) * 0.25), lang)}
                        </div>
                      )}
                      {(inspectedItem.affixes ?? []).map((af, idx) => (
                        <div key={idx}>
                          • {formatStatLabel(af.stat, af.value, lang)}
                        </div>
                      ))}
                      {(inspectedItem.sockets || 0) > 0 && (() => {
                        const activeRws = getItemActiveRunewords(inspectedItem);
                        const completable = activeRws.length === 0 ? getCompletableRunewords(inspectedItem) : [];
                        return (
                          <div className="space-y-1 pt-1 text-[11px] text-[#574b42]">
                            <div>
                              {isKo ? '룬 소켓:' : 'Rune Sockets:'}{' '}
                              {(inspectedItem.socketedRunes ?? []).map((r) => (isKo ? getQuestRuneDef(r).nameKo : getQuestRuneDef(r).nameEn)).join(', ') ||
                                `${(inspectedItem.socketedRunes ?? []).length}/${inspectedItem.sockets}`}
                            </div>
                            {activeRws.map((rw) => (
                              <div key={rw.id} className="flex items-center gap-1 font-bold text-[#704c24]">
                                <Sparkles className="h-3 w-3 shrink-0 text-[#9c7432]" aria-hidden="true" />
                                <span>
                                  {isKo ? `룬워드 [${rw.nameKo}]: ${rw.descKo}` : `Runeword [${rw.nameEn}]: ${rw.descEn}`}
                                </span>
                              </div>
                            ))}
                            {completable.length > 0 && (
                              <div className="text-[11px] leading-snug text-[#574b42]">
                                <span className="font-bold text-[#704c24]">{isKo ? '룬워드 조합 가능: ' : 'Runeword Ready: '}</span>
                                {completable.slice(0, 2).map((c, idx) => {
                                  const rDef = getQuestRuneDef(c.missingRune);
                                  const owned = (hud.runes[c.missingRune] || 0) > 0;
                                  return (
                                    <span key={c.runeword.id} className={owned ? 'font-bold text-[#365f4d]' : ''}>
                                      {idx > 0 ? ' · ' : ''}+{isKo ? rDef.nameKo : rDef.nameEn} → {isKo ? c.runeword.nameKo : c.runeword.nameEn}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      {(() => {
                        const eqSet = getItemEquipSet(inspectedItem.baseId);
                        if (!eqSet) return null;
                        const state = totalStats.activeSets.find((s) => s.set.id === eqSet.id);
                        const count = state?.equippedCount ?? 0;
                        return (
                          <div
                            data-testid="inspector-equip-set"
                            className="mt-2 border-t border-[#ded3c7] pt-2 text-[11px] leading-snug"
                          >
                            <div className="flex items-center justify-between gap-2 font-bold text-[#704c24]">
                              <span className="inline-flex items-center gap-1">
                                <Layers className="h-3 w-3 shrink-0 text-[#9c7432]" aria-hidden="true" />
                                <span>{isKo ? eqSet.nameKo : eqSet.nameEn}</span>
                              </span>
                              <span className="tabular-nums text-[#574b42]">{count}/{eqSet.tiers[eqSet.tiers.length - 1]?.pieces ?? 4}</span>
                            </div>
                            <div className="mt-1 space-y-0.5">
                              {eqSet.tiers.map((tier) => {
                                const isActive = count >= tier.pieces;
                                return (
                                  <div
                                    key={tier.pieces}
                                    className={isActive ? 'font-bold text-[#365f4d]' : 'text-[#574b42]'}
                                  >
                                    ({tier.pieces}{isKo ? '세트' : 'pc'}) {isKo ? tier.summaryKo : tier.summaryEn}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {isInspectedEquipped ? (
                        <button
                          type="button"
                          data-testid="inv-unequip-btn"
                          onClick={() => onUnequipSlot(inspectedItem.slot)}
                          className={overlaySecondary}
                        >
                          {isKo ? '장착 해제' : 'Unequip'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid="inv-equip-btn"
                          onClick={() => onEquipItem(inspectedItem.uid)}
                          className={`${overlayPrimary} min-h-12`}
                        >
                          {isKo ? '장착하기' : 'Equip'}
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="inv-enhance-btn"
                        disabled={
                          inspectedItem.enhanceLevel >= 10 ||
                          hud.gold < 40 + inspectedItem.enhanceLevel * 35
                        }
                        onClick={() => onEnhanceItem(inspectedItem.uid)}
                        className={`${isInspectedEquipped ? overlayPrimary : overlaySecondary} inline-flex items-center gap-1 tabular-nums`}
                      >
                        <Hammer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {inspectedItem.enhanceLevel >= 10
                            ? 'MAX'
                            : isKo
                              ? `강화 (${40 + inspectedItem.enhanceLevel * 35}G)`
                              : `Enhance (${40 + inspectedItem.enhanceLevel * 35}G)`}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Bag + Sort + Bulk Dismantle */}
              <div className="flex min-w-0 flex-col gap-3 lg:col-span-7">
                {/* Controls Bar */}
                <div className={`${overlaySection} flex flex-wrap items-center gap-2 p-3`}>
                  <div className="flex items-center gap-2">
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <select
                      data-testid="inv-sort-select"
                      value={sortMode}
                      onChange={(e) => handleSortChange(e.target.value as EquipSortMode)}
                      aria-label={isKo ? '가방 정렬' : 'Sort bag'}
                      className={overlaySecondary}
                    >
                      <option value="power">{isKo ? '정렬: 전투력순' : 'Sort: Power'}</option>
                      <option value="rarity">{isKo ? '정렬: 등급순' : 'Sort: Rarity'}</option>
                      <option value="level">{isKo ? '정렬: 레벨순' : 'Sort: Level'}</option>
                      <option value="slot">{isKo ? '정렬: 부위순' : 'Sort: Slot'}</option>
                    </select>
                  </div>

                    <button
                      type="button"
                      data-testid="inv-auto-optimize-btn"
                      onClick={handleAutoOptimize}
                      className={`${overlayPrimary} inline-flex min-h-12 items-center gap-1.5`}
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isKo ? '자동최적화' : 'Auto-Optimize'}</span>
                    </button>
                  <div className="grid w-full grid-cols-3 gap-1.5 border-t border-[#ded3c7] pt-2 sm:flex sm:flex-wrap sm:gap-2">
                    <button
                      type="button"
                      data-testid="inv-dismantle-common"
                      onClick={() => handleBulk('common')}
                      className={`${overlaySecondary} inline-flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] leading-tight sm:px-3 sm:text-xs`}
                    >
                      <Trash2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{isKo ? '일반 분해' : 'Dismantle Common'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="inv-dismantle-magic"
                      onClick={() => handleBulk('magic')}
                      className={`${overlaySecondary} inline-flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] leading-tight sm:px-3 sm:text-xs`}
                    >
                      <Trash2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{isKo ? '마법↓ 분해' : '≤Magic'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="inv-dismantle-rare"
                      onClick={() => handleBulk('rare')}
                      className={`${overlaySecondary} inline-flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] leading-tight sm:px-3 sm:text-xs`}
                    >
                      <Trash2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{isKo ? '희귀↓ 분해' : '≤Rare'}</span>
                    </button>
                  </div>
                </div>

                <div role="status" aria-live="polite" className="empty:hidden">
                  {dismantleMsg && (
                    <p data-testid="inv-dismantle-toast" className={`${overlaySection} px-3 py-2 text-xs font-bold`}>
                      {isKo ? dismantleMsg.ko : dismantleMsg.en}
                    </p>
                  )}
                </div>

                {/* Bag Grid */}
                {hud.inventory.length === 0 ? (
                  <div className={`${overlaySection} flex min-h-[140px] flex-col items-center justify-center p-4 text-center text-xs leading-relaxed text-[#574b42]`}>
                    <Shield className="mb-2 h-7 w-7" aria-hidden="true" />
                    <div>
                      {isKo
                        ? '가방이 비어 있습니다. 필드 몬스터·정예·보스를 처치해 장비를 파밍하세요!'
                        : 'Your bag is empty. Defeat field monsters, elites, and arena bosses to loot gear!'}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {hud.inventory.map((item) => {
                      const rc = getRarityInfo(item.rarity);
                      const selected = selectedItemUid === item.uid;
                      const itemPower = computeEquipmentPower(item);
                      const eqInSlot = hud.equipped[item.slot];
                      const powerDelta = itemPower - (eqInSlot ? computeEquipmentPower(eqInSlot) : 0);
                      return (
                        <button
                          key={item.uid}
                          type="button"
                          data-testid={`inv-bag-item-${item.uid}`}
                          onClick={() => {
                            if (selected) inspectorRef.current?.focus();
                            else {
                              inspectFromBag.current = true;
                              setSelectedItemUid(item.uid);
                            }
                          }}
                          aria-pressed={selected}
                          className={`flex min-h-[60px] min-w-0 items-center gap-2.5 rounded-sm border p-2 text-left ${overlayFocus} ${
                            selected ? 'border-[#a12f35] bg-[#f8ebe7]' : 'border-[#95877a] bg-[#faf7f0] hover:bg-[#efe5d8]'
                          }`}
                        >
                          <QuestItemArt item={item} size="md" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="rounded-sm bg-[#efe5d8] px-1.5 py-0.5 text-[11px] font-bold">
                                {rc[lang]}
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-bold tabular-nums">
                                <Zap className="h-3 w-3 text-[#9c7432]" aria-hidden="true" />
                                <span>{itemPower}</span>
                              </span>
                              {powerDelta > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-black tabular-nums text-[#365f4d]">
                                  <TrendingUp className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                                  <span>+{powerDelta}</span>
                                </span>
                              )}
                            </div>
                            <div className="mt-1 text-xs font-bold wrap-break-word">
                              {item.enhanceLevel > 0 ? `+${item.enhanceLevel} ` : ''}
                              {isKo ? item.nameKo : item.nameEn}
                            </div>
                            <div className="text-[11px] text-[#574b42]">
                              {getSlotLabel(item.slot, lang)} · Lv.{item.level}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* RUNES TAB */
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {QUEST_RUNES.map((rune) => {
                  const count = hud.runes[rune.id] || 0;
                  return (
                    <div
                      key={rune.id}
                      className={`${overlaySection} flex items-center justify-between gap-2 p-3`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3]"
                          style={{ color: rune.color }}
                        >
                          <Gem className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div>
                          <div className="text-xs font-bold">
                            {isKo ? rune.nameKo : rune.nameEn}
                          </div>
                          <div className="text-[11px] text-[#574b42]">
                            {isKo ? rune.descKo : rune.descEn}
                          </div>
                        </div>
                      </div>
                      <span className="border border-[#ded3c7] bg-[#faf7f0] px-2 py-0.5 text-xs font-bold tabular-nums">
                        x{count}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Socket into selected item or first socketable equipped item */}
              <div className={`${overlaySection} p-3`}>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>{isKo ? '소켓 장비에 룬 장착' : 'Socket Runes into Gear'}</span>
                </h3>
                {socketableItems.length === 0 ? (
                  <div className="text-xs text-[#574b42]">
                    {isKo
                      ? '빈 룬 소켓이 있는 희귀/전설 장비가 없습니다.'
                      : 'No Rare or Legendary gear with open rune sockets.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {socketableItems
                      .slice(0, 6)
                      .map((eq) => (
                        <div
                          key={eq.uid}
                          className="flex flex-wrap items-center justify-between gap-2 border border-[#ded3c7] bg-[#faf7f0] p-2"
                        >
                          <span className="text-xs font-bold">
                            {isKo ? eq.nameKo : eq.nameEn} ({eq.socketedRunes?.length ?? 0}/{eq.sockets || 0})
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {QUEST_RUNES.filter((r) => (hud.runes[r.id] || 0) > 0).map((r) => (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => onSocketRune(eq.uid, r.id)}
                                aria-label={isKo ? `${eq.nameKo}에 ${r.nameKo} 장착` : `Socket ${r.nameEn} into ${eq.nameEn}`}
                                className={overlaySecondary}
                              >
                                +{isKo ? r.nameKo.replace(' 룬', '') : r.nameEn.replace(' Rune', '')}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    {socketableItems.length > 6 && (
                      <div className="pt-1 text-[11px] tabular-nums text-[#574b42]">
                        {isKo
                          ? `외 ${socketableItems.length - 6}개의 빈 소켓 장비가 더 있습니다.`
                          : `+${socketableItems.length - 6} more item(s) with open sockets.`}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Active Runewords Reference */}
              <div className={`${overlaySection} p-3`}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
                  <h3 className="text-xs font-bold">
                    {isKo ? `SNSHero 룬워드 조합표 (${QUEST_RUNEWORDS.length}종 · 2소켓)` : `SNSHero Runeword Codex (${QUEST_RUNEWORDS.length} Recipes)`}
                  </h3>
                  <span className="text-[11px] font-bold tabular-nums text-[#704c24]">
                    {totalStats.runewordResonance.activeTier
                      ? isKo
                        ? `${totalStats.runewordResonance.activeTier.nameKo} (${totalStats.runewordResonance.activeCount}개 활성)`
                        : `${totalStats.runewordResonance.activeTier.nameEn} (${totalStats.runewordResonance.activeCount} active)`
                      : totalStats.runewordResonance.nextTier
                        ? isKo
                          ? `룬 공명 ${totalStats.runewordResonance.activeCount}/${totalStats.runewordResonance.nextTier.minActive}`
                          : `Resonance ${totalStats.runewordResonance.activeCount}/${totalStats.runewordResonance.nextTier.minActive}`
                        : ''}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {QUEST_RUNEWORDS.map((rw) => {
                    const active = totalStats.activeRunewords.some((a) => a.id === rw.id);
                    return (
                      <div
                        key={rw.id}
                        className={`border p-2 text-xs ${
                          active ? 'border-[#95877a] bg-[#efe5d8]' : 'border-[#ded3c7] bg-[#faf7f0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-bold">
                          <span>{isKo ? rw.nameKo : rw.nameEn}</span>
                          {active && <span className="text-[11px] text-[#286044]">{isKo ? '활성' : 'Active'}</span>}
                        </div>
                        <div className="text-[11px] text-[#574b42]">
                          {rw.runes.map((r) => (isKo ? getQuestRuneDef(r).nameKo : getQuestRuneDef(r).nameEn)).join(' + ')}
                        </div>
                        <div className="mt-1 text-xs">{isKo ? rw.descKo : rw.descEn}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </QuestOverlayPanel>
    </div>
  );
};

InventoryModal.displayName = 'InventoryModal';
