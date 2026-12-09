import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Gem, Hammer, Package, Shield, Sparkles, Trash2, X } from 'lucide-react';
import { QuestItemArt } from './QuestItemArt';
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
  const [dismantleMsg, setDismantleMsg] = useState<string | null>(null);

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

  const inspectedItem = allItems.find((i) => i.uid === selectedItemUid) || null;
  const isInspectedEquipped = inspectedItem
    ? hud.equipped[inspectedItem.slot]?.uid === inspectedItem.uid
    : false;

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
      setDismantleMsg(
        isKo
          ? `✨ 자동 최적화 장착 완료! (${partsKo.join(' · ')})`
          : `✨ Auto-Optimize complete! (${partsEn.join(' · ')})`,
      );
    } else {
      setDismantleMsg(
        isKo
          ? '이미 최적의 장비가 장착되어 있습니다.'
          : 'Your best gear is already equipped.',
      );
    }
  };

  const handleBulk = (maxRarity: 'common' | 'magic' | 'rare') => {
    const res = onBulkDismantle(maxRarity);
    if (res.dismantledCount > 0) {
      setDismantleMsg(
        isKo
          ? `${res.dismantledCount}개 일괄 분해 완료! (+${res.goldGained}G · +${res.dustGained} 가루)`
          : `Dismantled ${res.dismantledCount} items! (+${res.goldGained}G · +${res.dustGained} Dust)`,
      );
    } else {
      setDismantleMsg(isKo ? '분해할 해당 등급 장비가 없습니다.' : 'No matching items to dismantle.');
    }
  };

  return (
    <div
      data-testid="inventory-modal"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-2 font-mono sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-2 border-[#dfc07b] bg-gradient-to-b from-[#2c1b10] via-[#1b110a] to-[#110a06] text-[#f3efe2] shadow-[0_24px_80px_rgba(0,0,0,0.92)]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#c8a158]/50 bg-gradient-to-r from-[#3a2313] via-[#29180d] to-[#3a2313] px-4 py-3">
          <div className="flex items-center gap-3">
            <img
              src={heroDef.portraitUrl}
              alt={hud.activeHeroName}
              className="h-10 w-10 border border-amber-400/60 object-cover object-top"
            />
            <div>
              <div className="flex items-center gap-2 text-sm font-black text-amber-200 sm:text-base">
                <Package className="h-4 w-4 text-amber-300" />
                <span>{isKo ? '모험가 인벤토리 · 장비 & 룬' : 'Adventurer Inventory · Gear & Runes'}</span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] font-bold text-stone-300">
                <span className="text-yellow-300">{hud.gold.toLocaleString()}G</span>
                <span className="text-sky-300">
                  {isKo ? `마력 가루 ${hud.dust}` : `Dust ${hud.dust}`}
                </span>
                <span className="text-stone-400">
                  {isKo ? `가방 ${hud.inventory.length}/120` : `Bag ${hud.inventory.length}/120`}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="inv-tab-gear"
              onClick={() => setTab('gear')}
              className={`min-h-[42px] border px-3 text-xs font-black ${
                tab === 'gear'
                  ? 'border-amber-400 bg-amber-800 text-white'
                  : 'border-stone-700 bg-stone-800 text-stone-300'
              }`}
            >
              {isKo ? '장비/가방' : 'Gear & Bag'}
            </button>
            <button
              type="button"
              data-testid="inv-tab-runes"
              onClick={() => setTab('runes')}
              className={`min-h-[42px] border px-3 text-xs font-black ${
                tab === 'runes'
                  ? 'border-sky-400 bg-sky-800 text-white'
                  : 'border-stone-700 bg-stone-800 text-stone-300'
              }`}
            >
              {isKo ? '룬 · 룬워드' : 'Runes'}
            </button>
            <button
              type="button"
              data-testid="inventory-modal-close"
              onClick={onClose}
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border-2 border-red-300/90 bg-red-600 text-white shadow-lg transition hover:bg-red-500 active:scale-95 active:bg-red-700"
              aria-label={isKo ? '닫기' : 'Close'}
            >
              <X className="h-5 w-5 stroke-[2.75]" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {tab === 'gear' ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left: Equipped 8 Slots + Stats */}
              <div className="space-y-3 lg:col-span-5">
                <div className="border border-stone-700 bg-[#1d1814] p-3">
                  <div className="mb-2 flex items-center justify-between text-xs font-black text-amber-200">
                    <span>{isKo ? `${hud.activeHeroName} 장착 장비 (8부위)` : `${hud.activeHeroName} Equipped (8)`}</span>
                    <span className="text-[11px] text-emerald-300">
                      ATK {totalStats.attackPower} · DEF {totalStats.armor}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {EQUIP_SLOTS.map((slot) => {
                      const eq = hud.equipped[slot];
                      const rc = eq ? RARITY_COLORS[eq.rarity] : null;
                      return (
                        <button
                          key={slot}
                          type="button"
                          data-testid={`equip-slot-${slot}`}
                          onClick={() => {
                            if (eq) setSelectedItemUid(eq.uid);
                          }}
                          className={`flex min-h-[60px] items-center gap-2 rounded-xl border-2 p-1.5 text-left transition ${
                            eq && rc
                              ? `${rc.border} ${rc.bg} ${rc.glow}`
                              : 'border-stone-800 bg-[#14100d] text-stone-500'
                          } ${selectedItemUid === eq?.uid ? 'ring-2 ring-amber-300' : ''}`}
                        >
                          {eq ? (
                            <>
                              <QuestItemArt item={eq} size="sm" />
                              <div className="min-w-0 flex-1">
                                <div className={`truncate text-[10px] font-black ${rc?.text}`}>
                                  {eq.enhanceLevel > 0 ? `+${eq.enhanceLevel} ` : ''}
                                  {isKo ? eq.nameKo : eq.nameEn}
                                </div>
                                <div className="truncate text-[9px] text-stone-300">
                                  {EQUIP_SLOT_LABELS[slot][lang]} · ⚡{computeEquipmentPower(eq)}
                                </div>
                              </div>
                            </>
                          ) : (
                            <div className="flex w-full items-center justify-between px-1 text-[10px]">
                              <span>{EQUIP_SLOT_LABELS[slot][lang]}</span>
                              <span>{isKo ? '비어있음' : 'Empty'}</span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 border-t border-stone-800 pt-2 text-[10px] text-stone-300">
                    <div>HP {totalStats.maxHp}</div>
                    <div>MP {totalStats.maxMp}</div>
                    <div>CRIT {totalStats.critChance}%</div>
                    <div>SPD {Math.round(totalStats.moveSpeed)}</div>
                    <div>CDR {totalStats.cooldownReduction}%</div>
                    <div>MF {totalStats.magicFind}%</div>
                  </div>
                </div>

                {/* Selected Item Inspector */}
                {inspectedItem && (
                  <div
                    data-testid="inventory-item-inspector"
                    className={`rounded-2xl border-2 p-3.5 ${RARITY_COLORS[inspectedItem.rarity].border} ${RARITY_COLORS[inspectedItem.rarity].bg} ${RARITY_COLORS[inspectedItem.rarity].glow}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <QuestItemArt item={inspectedItem} size="lg" />
                        <div>
                          <div className={`text-xs font-black sm:text-sm ${RARITY_COLORS[inspectedItem.rarity].text}`}>
                            {inspectedItem.enhanceLevel > 0 ? `+${inspectedItem.enhanceLevel} ` : ''}
                            {isKo ? inspectedItem.nameKo : inspectedItem.nameEn}
                          </div>
                          <div className="mt-0.5 text-[10px] font-bold text-stone-300">
                            {RARITY_COLORS[inspectedItem.rarity][lang]} · Lv.{inspectedItem.level} ·{' '}
                            {EQUIP_SLOT_LABELS[inspectedItem.slot][lang]}
                          </div>
                        </div>
                      </div>
                      <span className="rounded-lg border border-amber-400/50 bg-black/50 px-2 py-0.5 text-xs font-black text-amber-300">
                        ⚡{computeEquipmentPower(inspectedItem)}
                      </span>
                    </div>

                    {inspectedItem.rarity === 'mythic' && inspectedItem.mythicEffect && (
                      <div
                        data-testid="inspector-mythic-effect"
                        className="mt-2.5 rounded-xl border border-rose-400/80 bg-gradient-to-r from-rose-950/90 via-fuchsia-950/85 to-rose-950/90 px-2.5 py-2"
                      >
                        <div className="text-[10px] font-black text-rose-200">
                          ⚜ {isKo ? MYTHIC_EFFECT_DEFS[inspectedItem.mythicEffect].titleKo : MYTHIC_EFFECT_DEFS[inspectedItem.mythicEffect].titleEn}
                        </div>
                        <div className="mt-0.5 text-[10px] leading-snug text-rose-100/90">
                          {isKo ? MYTHIC_EFFECT_DEFS[inspectedItem.mythicEffect].descKo : MYTHIC_EFFECT_DEFS[inspectedItem.mythicEffect].descEn}
                        </div>
                      </div>
                    )}

                    <div className="mt-2 space-y-0.5 text-[11px] text-stone-200">
                      <div className="font-bold text-amber-200">
                        • {formatStatLabel(inspectedItem.baseStat.stat, inspectedItem.baseStat.value * (1 + inspectedItem.enhanceLevel * 0.12), lang)}
                      </div>
                      {inspectedItem.affixes.map((af, idx) => (
                        <div key={idx} className="text-sky-200">
                          • {formatStatLabel(af.stat, af.value, lang)}
                        </div>
                      ))}
                      {inspectedItem.sockets > 0 && (
                        <div className="pt-1 text-[10px] text-purple-200">
                          {isKo ? '룬 소켓:' : 'Rune Sockets:'}{' '}
                          {inspectedItem.socketedRunes.map((r) => (isKo ? getQuestRuneDef(r).nameKo : getQuestRuneDef(r).nameEn)).join(', ') ||
                            `${inspectedItem.socketedRunes.length}/${inspectedItem.sockets}`}
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {isInspectedEquipped ? (
                        <button
                          type="button"
                          data-testid="inv-unequip-btn"
                          onClick={() => onUnequipSlot(inspectedItem.slot)}
                          className="min-h-[40px] border border-stone-500 bg-stone-800 px-3 text-xs font-black hover:bg-stone-700"
                        >
                          {isKo ? '장착 해제' : 'Unequip'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid="inv-equip-btn"
                          onClick={() => onEquipItem(inspectedItem.uid)}
                          className="min-h-[40px] border border-emerald-400 bg-emerald-800 px-3 text-xs font-black text-white hover:bg-emerald-700"
                        >
                          {isKo ? '장착하기' : 'Equip'}
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="inv-enhance-btn"
                        disabled={inspectedItem.enhanceLevel >= 10}
                        onClick={() => onEnhanceItem(inspectedItem.uid)}
                        className="inline-flex min-h-[40px] items-center gap-1 border border-amber-400 bg-amber-800 px-3 text-xs font-black text-white disabled:opacity-40"
                      >
                        <Hammer className="h-3.5 w-3.5" />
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
              <div className="flex flex-col gap-3 lg:col-span-7">
                {/* Controls Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border border-stone-700 bg-[#1d1814] p-2.5">
                  <div className="flex items-center gap-1.5">
                    <ArrowUpDown className="h-3.5 w-3.5 text-amber-300" />
                    <select
                      data-testid="inv-sort-select"
                      value={sortMode}
                      onChange={(e) => handleSortChange(e.target.value as EquipSortMode)}
                      className="h-10 border border-stone-600 bg-stone-900 px-2 text-xs font-bold text-amber-200"
                    >
                      <option value="power">{isKo ? '정렬: 전투력순' : 'Sort: Power'}</option>
                      <option value="rarity">{isKo ? '정렬: 등급순' : 'Sort: Rarity'}</option>
                      <option value="level">{isKo ? '정렬: 레벨순' : 'Sort: Level'}</option>
                      <option value="slot">{isKo ? '정렬: 부위순' : 'Sort: Slot'}</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="inv-auto-optimize-btn"
                      onClick={handleAutoOptimize}
                      className="inline-flex min-h-[44px] items-center gap-1.5 border border-emerald-400/80 bg-emerald-800 px-3 text-xs font-black text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98]"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                      <span>{isKo ? '자동최적화' : 'Auto-Optimize'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="inv-dismantle-common"
                      onClick={() => handleBulk('common')}
                      className="inline-flex min-h-[40px] items-center gap-1 border border-stone-600 bg-stone-800 px-2.5 text-[11px] font-bold hover:bg-stone-700"
                    >
                      <Trash2 className="h-3 w-3 text-stone-300" />
                      <span>{isKo ? '일반 분해' : 'Dismantle Common'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="inv-dismantle-magic"
                      onClick={() => handleBulk('magic')}
                      className="inline-flex min-h-[40px] items-center gap-1 border border-sky-500/60 bg-sky-950 px-2.5 text-[11px] font-bold text-sky-200 hover:bg-sky-900"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{isKo ? '마법↓ 일괄분해' : 'Dismantle ≤Magic'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="inv-dismantle-rare"
                      onClick={() => handleBulk('rare')}
                      className="inline-flex min-h-[40px] items-center gap-1 border border-amber-500/60 bg-amber-950 px-2.5 text-[11px] font-bold text-amber-200 hover:bg-amber-900"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{isKo ? '희귀↓ 일괄분해' : 'Dismantle ≤Rare'}</span>
                    </button>
                  </div>
                </div>

                {dismantleMsg && (
                  <div
                    data-testid="inv-dismantle-toast"
                    className="border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 text-xs font-bold text-emerald-200"
                  >
                    {dismantleMsg}
                  </div>
                )}

                {/* Bag Grid */}
                {hud.inventory.length === 0 ? (
                  <div className="flex min-h-[180px] flex-col items-center justify-center border border-stone-800 bg-[#1b1612] p-4 text-center text-xs text-stone-400">
                    <Shield className="mb-2 h-8 w-8 text-stone-600" />
                    <div>
                      {isKo
                        ? '가방이 비어 있습니다. 필드 몬스터·정예·보스를 처치해 장비를 파밍하세요!'
                        : 'Your bag is empty. Defeat field monsters, elites, and arena bosses to loot gear!'}
                    </div>
                  </div>
                ) : (
                  <div className="grid max-h-[420px] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                    {hud.inventory.map((item) => {
                      const rc = RARITY_COLORS[item.rarity];
                      const selected = selectedItemUid === item.uid;
                      return (
                        <button
                          key={item.uid}
                          type="button"
                          data-testid={`inv-bag-item-${item.uid}`}
                          onClick={() => setSelectedItemUid(item.uid)}
                          className={`flex items-center gap-2.5 rounded-xl border-2 p-2 text-left transition ${rc.border} ${rc.bg} ${rc.glow} ${
                            selected ? 'ring-2 ring-amber-300' : ''
                          }`}
                        >
                          <QuestItemArt item={item} size="md" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1">
                              <span className={`rounded px-1 text-[9px] font-black ${item.rarity === 'mythic' ? 'bg-rose-600 text-white' : item.rarity === 'legendary' ? 'bg-orange-600 text-white' : 'bg-black/50 text-stone-300'}`}>
                                {rc[lang]}
                              </span>
                              <span className="text-[10px] font-bold text-amber-300">⚡{computeEquipmentPower(item)}</span>
                            </div>
                            <div className={`mt-0.5 truncate text-xs font-black ${rc.text}`}>
                              {item.enhanceLevel > 0 ? `+${item.enhanceLevel} ` : ''}
                              {isKo ? item.nameKo : item.nameEn}
                            </div>
                            <div className="text-[10px] text-stone-300">
                              {EQUIP_SLOT_LABELS[item.slot][lang]} · Lv.{item.level}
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
                      className="flex items-center justify-between gap-2 border border-stone-700 bg-[#1e1915] p-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className="flex h-9 w-9 items-center justify-center border border-white/20"
                          style={{ backgroundColor: `${rune.color}25`, color: rune.color }}
                        >
                          <Gem className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-xs font-black" style={{ color: rune.color }}>
                            {isKo ? rune.nameKo : rune.nameEn}
                          </div>
                          <div className="text-[10px] text-stone-300">
                            {isKo ? rune.descKo : rune.descEn}
                          </div>
                        </div>
                      </div>
                      <span className="border border-stone-600 bg-stone-900 px-2 py-0.5 text-xs font-black text-amber-200">
                        x{count}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Socket into selected item or first socketable equipped item */}
              <div className="border border-sky-500/40 bg-[#1b1a24] p-3">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-black text-sky-200">
                  <Sparkles className="h-4 w-4" />
                  <span>{isKo ? '소켓 장비에 룬 장착' : 'Socket Runes into Gear'}</span>
                </div>
                {allItems.filter((i) => i.sockets > i.socketedRunes.length).length === 0 ? (
                  <div className="text-xs text-stone-400">
                    {isKo
                      ? '빈 룬 소켓이 있는 희귀/전설 장비가 없습니다.'
                      : 'No Rare or Legendary gear with open rune sockets.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {allItems
                      .filter((i) => i.sockets > i.socketedRunes.length)
                      .slice(0, 6)
                      .map((eq) => (
                        <div
                          key={eq.uid}
                          className="flex flex-wrap items-center justify-between gap-2 border border-stone-700 bg-stone-900/70 p-2"
                        >
                          <span className={`text-xs font-bold ${RARITY_COLORS[eq.rarity].text}`}>
                            {isKo ? eq.nameKo : eq.nameEn} ({eq.socketedRunes.length}/{eq.sockets})
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {QUEST_RUNES.filter((r) => (hud.runes[r.id] || 0) > 0).map((r) => (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => onSocketRune(eq.uid, r.id)}
                                className="min-h-[34px] border border-stone-600 bg-stone-800 px-2 text-[10px] font-black hover:bg-stone-700"
                                style={{ color: r.color }}
                              >
                                +{isKo ? r.nameKo.replace(' 룬', '') : r.nameEn.replace(' Rune', '')}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* Active Runewords Reference */}
              <div className="border border-stone-700 bg-[#1c1814] p-3">
                <div className="mb-2 text-xs font-black text-amber-200">
                  {isKo ? 'SNSHero 룬워드 조합표 (전설 2소켓 장비)' : 'SNSHero Runeword Combinations (2-Socket Gear)'}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {QUEST_RUNEWORDS.map((rw) => {
                    const active = totalStats.activeRunewords.some((a) => a.id === rw.id);
                    return (
                      <div
                        key={rw.id}
                        className={`border p-2 text-xs ${
                          active ? 'border-amber-400 bg-amber-950/40' : 'border-stone-800 bg-stone-900/50'
                        }`}
                      >
                        <div className="flex items-center justify-between font-black text-amber-200">
                          <span>{isKo ? rw.nameKo : rw.nameEn}</span>
                          {active && <span className="text-[10px] text-emerald-300">ACTIVE</span>}
                        </div>
                        <div className="text-[10px] text-stone-400">
                          {rw.runes.map((r) => (isKo ? getQuestRuneDef(r).nameKo : getQuestRuneDef(r).nameEn)).join(' + ')}
                        </div>
                        <div className="mt-0.5 text-[11px] text-sky-200">{isKo ? rw.descKo : rw.descEn}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
