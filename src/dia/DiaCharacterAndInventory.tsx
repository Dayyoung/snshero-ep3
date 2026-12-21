import React, { useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  CheckCircle2,
  Droplets,
  Flame,
  Plus,
  RefreshCw,
  Shield,
  Snowflake,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { DIA_CLASS_MAP } from './diaSkillsData';
import {
  DIA_EQUIP_SLOTS,
  type DiaEquipItem,
  type DiaEquipSlot,
} from './diaItemsData';
import {
  DIA_BAG_CAPACITY,
  equipDiaItem,
  investDiaStat,
  unequipDiaItem,
  type DiaCoreStats,
  type DiaDerivedStats,
  type DiaRpgProfile,
} from './diaRpgState';
import { DiaClassEmblem, DiaSlotIcon } from './DiaSkillIcons';

interface DiaCharacterPanelProps {
  profile: DiaRpgProfile;
  derived: DiaDerivedStats;
  liveGold: number;
  lang: 'ko' | 'en';
  onOpenSanctuary: () => void;
  onOpenClassModal: () => void;
}

const CORE_STAT_META: Array<{
  key: keyof DiaCoreStats;
  labelKo: string;
  labelEn: string;
  short: string;
  descKo: string;
  descEn: string;
}> = [
  {
    key: 'str',
    labelKo: '힘',
    labelEn: 'Strength',
    short: 'STR',
    descKo: '근접 물리 공격력 · 장비 요구치',
    descEn: 'Melee ATK · Gear Req',
  },
  {
    key: 'dex',
    labelKo: '민첩',
    labelEn: 'Dexterity',
    short: 'DEX',
    descKo: '명중률 · 방어력 · 막기 · 원거리/단검',
    descEn: 'AR · DEF · Block · Ranged/Dagger',
  },
  {
    key: 'vit',
    labelKo: '활력',
    labelEn: 'Vitality',
    short: 'VIT',
    descKo: '최대 생명력(HP) · 스태미나',
    descEn: 'Max HP · Stamina',
  },
  {
    key: 'ene',
    labelKo: '마력',
    labelEn: 'Energy',
    short: 'ENE',
    descKo: '최대 마나(MP) · 주문 위력 보너스',
    descEn: 'Max MP · Spell Power',
  },
];

// High-contrast ink-on-paper rarity tokens aligned with docs/Design.md
const PAPER_RARITY_STYLE: Record<
  DiaEquipItem['rarity'],
  { ink: string; border: string; bg: string; labelKo: string; labelEn: string }
> = {
  normal: {
    ink: '#241c17',
    border: '#cfc3b5',
    bg: '#faf7f0',
    labelKo: '일반',
    labelEn: 'Normal',
  },
  magic: {
    ink: '#1d4ed8',
    border: '#93c5fd',
    bg: '#eff6ff',
    labelKo: '매직',
    labelEn: 'Magic',
  },
  rare: {
    ink: '#854d0e',
    border: '#d4af37',
    bg: '#fefce8',
    labelKo: '레어',
    labelEn: 'Rare',
  },
  unique: {
    ink: '#a12f35',
    border: '#a12f35',
    bg: '#f8ebe7',
    labelKo: '유니크',
    labelEn: 'Unique',
  },
};

export const DiaCharacterPanel: React.FC<DiaCharacterPanelProps> = ({
  profile,
  derived,
  liveGold,
  lang,
  onOpenSanctuary,
  onOpenClassModal,
}) => {
  const cls = profile.classId ? DIA_CLASS_MAP[profile.classId] : null;
  const displayName = profile.nickname || (lang === 'ko' ? '카단' : 'Kadan');

  return (
    <div className="flex flex-col gap-3 text-[#241c17]">
      {/* Identity Header */}
      <div className="dia-paper-inset flex items-center justify-between gap-2 rounded-sm px-3 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-[#cfc3b5] bg-[#241c17]">
            {cls ? (
              <img
                src={`/assets/dia/vfx/vfx_${cls.id}.png`}
                alt=""
                className="h-10 w-10 object-contain"
              />
            ) : (
              <Sparkles size={20} color="#d4af37" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-black text-[#241c17]">{displayName}</div>
            <div className="flex items-center gap-2 text-xs text-[#574b42]">
              <span className="flex items-center gap-1 font-bold">
                {cls && <DiaClassEmblem classId={cls.id} size={13} />}
                {cls
                  ? lang === 'ko'
                    ? `${cls.nameKo} (${cls.nameEn})`
                    : cls.nameEn
                  : lang === 'ko'
                    ? '직업 미선택'
                    : 'No Class'}
              </span>
              <span className="dia-tabular rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-black text-[#704c24]">
                Lv.{profile.level}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!cls && (
            <button
              type="button"
              onClick={onOpenClassModal}
              className="dia-crimson-btn min-h-[38px] px-2.5 text-xs font-black"
            >
              {lang === 'ko' ? '직업 선택' : 'Select Class'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSanctuary}
            title={lang === 'ko' ? '전직성소 (단축키 J)' : 'Class Sanctuary (J)'}
            className="dia-paper-btn flex min-h-[38px] items-center gap-1 px-2.5 text-xs font-black"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>{lang === 'ko' ? '전직성소' : 'Sanctuary'}</span>
          </button>
        </div>
      </div>

      {/* Unspent Stat Points Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#cfc3b5] bg-[#f8ebe7] px-3 py-1.5 text-xs">
        <span className="font-black text-[#a12f35] dia-tabular">
          {lang === 'ko' ? '남은 스탯 포인트' : 'Stat Points'}: {profile.unspentStatPoints}
        </span>
        <span className="text-[11px] font-semibold text-[#574b42]">
          {lang === 'ko' ? 'Shift+클릭으로 +5 일괄 투자' : 'Shift+Click for +5'}
        </span>
      </div>

      {/* 4 Core Diablo 2 Stats */}
      <div className="grid grid-cols-1 gap-1.5">
        {CORE_STAT_META.map((meta) => {
          const totalVal = derived[meta.key];
          const investedVal = profile.investedStats[meta.key];
          const canAdd = profile.unspentStatPoints > 0;
          return (
            <div
              key={meta.key}
              className="dia-paper-inset flex items-center justify-between gap-2 rounded-sm px-3 py-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black text-[#241c17]">
                    {lang === 'ko' ? `${meta.labelKo} (${meta.short})` : `${meta.labelEn} (${meta.short})`}
                  </span>
                  {investedVal > 0 && (
                    <span className="text-[10px] font-black text-[#365f4d] dia-tabular">
                      +{investedVal}
                    </span>
                  )}
                </div>
                <div className="truncate text-[11px] text-[#574b42]">
                  {lang === 'ko' ? meta.descKo : meta.descEn}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="dia-tabular min-w-[34px] text-right text-base font-black text-[#241c17]">
                  {totalVal}
                </span>
                <button
                  type="button"
                  disabled={!canAdd}
                  onClick={(e) => investDiaStat(meta.key, e.shiftKey ? 5 : 1)}
                  aria-label={`${lang === 'ko' ? meta.labelKo : meta.labelEn} +1`}
                  className="dia-crimson-btn flex h-9 w-9 items-center justify-center"
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Derived Combat Stats */}
      <div className="dia-paper-inset rounded-sm p-3">
        <div className="mb-2 flex items-center justify-between border-b border-[#ded3c7] pb-1.5">
          <div className="flex items-center gap-1.5 text-xs font-black text-[#241c17]">
            <Swords size={14} color="#a12f35" aria-hidden="true" />
            <span>{lang === 'ko' ? '파생 전투 능력치' : 'Derived Combat Stats'}</span>
          </div>
          <span className="dia-tabular text-[11px] font-black text-[#704c24]">
            {liveGold.toLocaleString()} G
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs dia-tabular">
          <StatRow label={lang === 'ko' ? '근접 공격력' : 'Melee ATK'} value={String(derived.meleeAtk)} />
          <StatRow label={lang === 'ko' ? '원거리·단검' : 'Ranged/Dagger'} value={String(derived.rangedAtk)} />
          <StatRow label={lang === 'ko' ? '주문 위력' : 'Spell Power'} value={`+${derived.spellPowerPct}%`} accent="text-[#1d4ed8]" />
          <StatRow label={lang === 'ko' ? '명중률 (AR)' : 'Attack Rating'} value={String(derived.attackRating)} />
          <StatRow label={lang === 'ko' ? '방어력 (DEF)' : 'Defense'} value={String(derived.defense)} />
          <StatRow label={lang === 'ko' ? '막기 확률' : 'Block Chance'} value={`${derived.blockChance}%`} />
          <StatRow label={lang === 'ko' ? '최대 생명력' : 'Max HP'} value={String(derived.maxHp)} accent="text-[#a12f35]" />
          <StatRow label={lang === 'ko' ? '최대 마나' : 'Max MP'} value={String(derived.maxMp)} accent="text-[#1d4ed8]" />
          <StatRow label={lang === 'ko' ? '스태미나' : 'Stamina'} value={String(derived.stamina)} />
          <StatRow label={lang === 'ko' ? '치명타 확률' : 'Crit Chance'} value={`${derived.critChance}%`} accent="text-[#704c24]" />
        </div>
      </div>

      {/* Elemental Resistances */}
      <div className="dia-paper-inset rounded-sm p-3">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-black text-[#241c17]">
          <Shield size={14} color="#365f4d" aria-hidden="true" />
          <span>{lang === 'ko' ? '원소 저항 요약' : 'Elemental Resistances'}</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5 text-center text-xs dia-tabular">
          <ResistChip icon={<Flame size={13} color="#c2410c" aria-hidden="true" />} label={lang === 'ko' ? '화염' : 'Fire'} val={derived.fireRes} />
          <ResistChip icon={<Snowflake size={13} color="#0284c7" aria-hidden="true" />} label={lang === 'ko' ? '냉기' : 'Cold'} val={derived.coldRes} />
          <ResistChip icon={<Zap size={13} color="#a16207" aria-hidden="true" />} label={lang === 'ko' ? '번개' : 'Light'} val={derived.lightRes} />
          <ResistChip icon={<Droplets size={13} color="#365f4d" aria-hidden="true" />} label={lang === 'ko' ? '독' : 'Poison'} val={derived.poisonRes} />
        </div>
      </div>
    </div>
  );
};

const StatRow: React.FC<{ label: string; value: string; accent?: string }> = ({
  label,
  value,
  accent = 'text-[#241c17]',
}) => (
  <div className="flex items-center justify-between border-b border-[#ded3c7] py-0.5">
    <span className="text-[#574b42]">{label}</span>
    <span className={`font-black ${accent}`}>{value}</span>
  </div>
);

const ResistChip: React.FC<{ icon: React.ReactNode; label: string; val: number }> = ({
  icon,
  label,
  val,
}) => (
  <div className="flex flex-col items-center gap-0.5 rounded-sm border border-[#ded3c7] bg-[#faf7f0] py-1.5">
    {icon}
    <span className="text-[10px] font-bold text-[#574b42]">{label}</span>
    <span className="font-black text-[#241c17]">{val}%</span>
  </div>
);

/* ============================================================================
 * 10-Slot Equipment & 24-Slot Bag Inventory Panel (docs/Design.md)
 * ========================================================================== */

interface DiaInventoryPanelProps {
  profile: DiaRpgProfile;
  derived: DiaDerivedStats;
  lang: 'ko' | 'en';
}

function formatItemStatLines(item: DiaEquipItem, lang: 'ko' | 'en'): string[] {
  const s = item.stats;
  const out: string[] = [];
  const add = (v: number | undefined, ko: string, en: string, suf = '') => {
    if (!v) return;
    out.push(`${lang === 'ko' ? ko : en} +${v}${suf}`);
  };
  add(s.atk, '공격력', 'ATK');
  add(s.rangedAtk, '원거리 공격력', 'Ranged ATK');
  add(s.spellPct, '주문 위력', 'Spell Power', '%');
  add(s.def, '방어력', 'DEF');
  add(s.blockPct, '막기 확률', 'Block', '%');
  add(s.ar, '명중률', 'AR');
  add(s.hp, '생명력', 'HP');
  add(s.mp, '마나', 'MP');
  add(s.str, '힘', 'STR');
  add(s.dex, '민첩', 'DEX');
  add(s.vit, '활력', 'VIT');
  add(s.ene, '마력', 'ENE');
  add(s.critPct, '치명타', 'Crit', '%');
  add(s.allRes, '모든 저항', 'All Res', '%');
  add(s.fireRes, '화염 저항', 'Fire Res', '%');
  add(s.coldRes, '냉기 저항', 'Cold Res', '%');
  add(s.lightRes, '번개 저항', 'Light Res', '%');
  add(s.poisonRes, '독 저항', 'Poison Res', '%');
  return out;
}

export const DiaInventoryPanel: React.FC<DiaInventoryPanelProps> = ({
  profile,
  derived,
  lang,
}) => {
  const [selected, setSelected] = useState<
    { source: 'equip'; slot: DiaEquipSlot } | { source: 'bag'; itemId: string } | null
  >(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedItem: DiaEquipItem | null = selected
    ? selected.source === 'equip'
      ? profile.equipment[selected.slot]
      : profile.inventory.find((i) => i.id === selected.itemId) || null
    : null;

  const handleEquip = (item: DiaEquipItem) => {
    const res = equipDiaItem(item.id);
    if (!res.ok) {
      setErrorMsg(lang === 'ko' ? res.errorKo || '착용 불가' : res.errorEn || 'Cannot equip');
    } else {
      setErrorMsg(null);
      setSelected(null);
    }
  };

  const handleUnequip = (slot: DiaEquipSlot) => {
    const ok = unequipDiaItem(slot);
    if (!ok) {
      setErrorMsg(
        lang === 'ko' ? '가방 공간이 가득 찼습니다 (24/24).' : 'Bag is full (24/24).',
      );
    } else {
      setErrorMsg(null);
      setSelected(null);
    }
  };

  const renderEquipSlotCard = (slot: DiaEquipSlot, labelKo: string, labelEn: string) => {
    const item = profile.equipment[slot];
    const rarity = item ? PAPER_RARITY_STYLE[item.rarity] : null;
    const isSel = selected?.source === 'equip' && selected.slot === slot;

    return (
      <button
        key={slot}
        type="button"
        onClick={() => {
          setErrorMsg(null);
          setSelected({ source: 'equip', slot });
        }}
        onDoubleClick={() => item && handleUnequip(slot)}
        style={{
          borderColor: isSel ? '#a12f35' : rarity ? rarity.border : '#ded3c7',
          background: rarity ? rarity.bg : '#faf7f0',
        }}
        className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-sm border px-1.5 py-1.5 text-center transition hover:brightness-98"
        title={item ? `${item.nameKo} (${item.nameEn})` : labelKo}
      >
        <DiaSlotIcon slot={slot} size={16} color={rarity ? rarity.ink : '#95877a'} />
        <span className="text-[10px] font-bold text-[#574b42]">
          {lang === 'ko' ? labelKo : labelEn}
        </span>
        <span
          className="max-w-full truncate text-[10px] font-black"
          style={{ color: rarity ? rarity.ink : '#95877a' }}
        >
          {item ? (lang === 'ko' ? item.nameKo : item.nameEn) : '—'}
        </span>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-3 text-[#241c17]">
      {/* 10-Slot Equipment Paper-Doll Grid */}
      <div className="dia-paper-inset rounded-sm p-3">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-black text-[#241c17]">
            {lang === 'ko' ? '장착 장비 (10슬롯)' : 'Equipped Gear (10 Slots)'}
          </span>
          <span className="text-[11px] text-[#574b42]">
            {lang === 'ko' ? '클릭 선택 · 더블클릭 해제' : 'Click inspect · Double-click unequip'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {DIA_EQUIP_SLOTS.map((s) => renderEquipSlotCard(s.slot, s.labelKo, s.labelEn))}
        </div>
      </div>

      {/* Requirement Error Alert */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-sm border border-[#a12f35] bg-[#f8ebe7] px-3 py-2 text-xs font-bold text-[#a12f35]"
        >
          <AlertTriangle size={15} aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Selected Item Tooltip & Action */}
      {selectedItem ? (
        <div
          className="rounded-sm border p-3"
          style={{
            borderColor: PAPER_RARITY_STYLE[selectedItem.rarity].border,
            background: '#faf7f0',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="text-sm font-black"
                  style={{ color: PAPER_RARITY_STYLE[selectedItem.rarity].ink }}
                >
                  {lang === 'ko' ? selectedItem.nameKo : selectedItem.nameEn}
                </span>
                <span className="rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-1.5 py-0.5 text-[10px] font-bold text-[#574b42]">
                  {lang === 'ko'
                    ? `${PAPER_RARITY_STYLE[selectedItem.rarity].labelKo} · ${selectedItem.baseTypeKo}`
                    : `${PAPER_RARITY_STYLE[selectedItem.rarity].labelEn} · ${selectedItem.baseTypeEn}`}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap gap-2 text-[11px] dia-tabular">
                <span
                  className={
                    profile.level >= selectedItem.reqLevel ? 'text-[#574b42]' : 'font-black text-[#a12f35]'
                  }
                >
                  Lv.{selectedItem.reqLevel}
                </span>
                {selectedItem.reqStr > 0 && (
                  <span
                    className={
                      derived.str >= selectedItem.reqStr ? 'text-[#574b42]' : 'font-black text-[#a12f35]'
                    }
                  >
                    {lang === 'ko' ? `필요 힘 ${selectedItem.reqStr}` : `Req STR ${selectedItem.reqStr}`}
                  </span>
                )}
                {selectedItem.reqDex > 0 && (
                  <span
                    className={
                      derived.dex >= selectedItem.reqDex ? 'text-[#574b42]' : 'font-black text-[#a12f35]'
                    }
                  >
                    {lang === 'ko' ? `필요 민첩 ${selectedItem.reqDex}` : `Req DEX ${selectedItem.reqDex}`}
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {formatItemStatLines(selectedItem, lang).map((line) => (
                  <span
                    key={line}
                    className="rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-2 py-0.5 text-[11px] font-bold text-[#241c17] dia-tabular"
                  >
                    {line}
                  </span>
                ))}
              </div>
            </div>

            <div className="shrink-0">
              {selected?.source === 'bag' ? (
                <button
                  type="button"
                  onClick={() => handleEquip(selectedItem)}
                  className="dia-crimson-btn flex min-h-[42px] items-center gap-1.5 px-3.5 text-xs font-black"
                >
                  <CheckCircle2 size={14} aria-hidden="true" />
                  <span>{lang === 'ko' ? '장착하기' : 'Equip'}</span>
                </button>
              ) : selected?.source === 'equip' ? (
                <button
                  type="button"
                  onClick={() => handleUnequip(selected.slot)}
                  className="dia-paper-btn flex min-h-[42px] items-center gap-1.5 px-3.5 text-xs font-black"
                >
                  <span>{lang === 'ko' ? '장착 해제' : 'Unequip'}</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] px-3 py-2 text-xs text-[#574b42]">
          {lang === 'ko'
            ? '장비 슬롯이나 가방 아이템을 클릭하면 능력치·요구치를 확인하고 장착/해제할 수 있습니다.'
            : 'Select any equipment slot or bag item to inspect stats, requirements, and equip/unequip.'}
        </div>
      )}

      {/* 24-Slot Bag Grid */}
      <div className="dia-paper-inset rounded-sm p-3">
        <div className="mb-2 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 font-black text-[#241c17]">
            <Backpack size={14} color="#704c24" aria-hidden="true" />
            <span>{lang === 'ko' ? '소지품 가방' : 'Inventory Bag'}</span>
          </div>
          <span className="dia-tabular text-[11px] font-bold text-[#574b42]">
            {profile.inventory.length} / {DIA_BAG_CAPACITY}
          </span>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
          {Array.from({ length: DIA_BAG_CAPACITY }).map((_, idx) => {
            const item = profile.inventory[idx];
            if (!item) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[52px] rounded-sm border border-[#ded3c7] bg-[#faf7f0]/60"
                  aria-hidden="true"
                />
              );
            }
            const rarity = PAPER_RARITY_STYLE[item.rarity];
            const isSel = selected?.source === 'bag' && selected.itemId === item.id;
            const unmet =
              profile.level < item.reqLevel ||
              derived.str < item.reqStr ||
              derived.dex < item.reqDex;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSelected({ source: 'bag', itemId: item.id });
                }}
                onDoubleClick={() => handleEquip(item)}
                style={{
                  borderColor: isSel ? '#a12f35' : unmet ? '#a12f35' : rarity.border,
                  background: rarity.bg,
                }}
                className="flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-sm border px-1 py-1 text-center transition hover:brightness-98"
                title={`${item.nameKo} (${item.nameEn})`}
              >
                <DiaSlotIcon slot={item.slot} size={15} color={rarity.ink} />
                <span
                  className="max-w-full truncate text-[10px] font-black"
                  style={{ color: rarity.ink }}
                >
                  {lang === 'ko' ? item.nameKo : item.nameEn}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
