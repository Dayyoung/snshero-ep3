import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Lock, Minus, Plus, Sparkles, X } from 'lucide-react';
import {
  DIA_CLASS_MAP,
  type DiaClassId,
  type DiaSkillDef,
  type DiaSkillTreeDef,
} from './diaSkillsData';
import {
  assignDiaSkillToBar,
  canUninvestDiaSkill,
  canUnlockOrUpgradeSkill,
  computeDiaSkillSynergyBonus,
  investDiaSkill,
  uninvestDiaSkill,
  type DiaBuildSummary,
  type DiaRpgProfile,
} from './diaRpgState';
import { getDiaSkillIconUrl } from './diaSkillSpriteMap';
import {
  getD2SkillCastDelaySec,
  getD2SkillManaCost,
  inferDiaSkillElement,
  type DiaCombatElement,
} from './diaD2CombatFormulas';

const ELEMENT_BADGE_META: Record<
  DiaCombatElement,
  { ko: string; en: string; cls: string }
> = {
  physical: { ko: '물리', en: 'Physical', cls: 'border-[#78716c] bg-[#f5f5f4] text-[#44403c]' },
  fire: { ko: '화염', en: 'Fire', cls: 'border-[#ea580c]/50 bg-[#fff7ed] text-[#c2410c]' },
  cold: { ko: '냉기', en: 'Cold', cls: 'border-[#0284c7]/50 bg-[#f0f9ff] text-[#0369a1]' },
  lightning: { ko: '번개', en: 'Lightning', cls: 'border-[#ca8a04]/50 bg-[#fefce8] text-[#a16207]' },
  poison: { ko: '독', en: 'Poison', cls: 'border-[#16a34a]/50 bg-[#f0fdf4] text-[#15803d]' },
  magic: { ko: '마법', en: 'Magic', cls: 'border-[#7c3aed]/50 bg-[#f5f3ff] text-[#6d28d9]' },
};

interface DiaSkillTreePanelProps {
  profile: DiaRpgProfile;
  buildSummary: DiaBuildSummary;
  allSkills?: number;
  lang: 'ko' | 'en';
  onOpenClassModal: () => void;
  /** Level-up candidate skill IDs to highlight on the skill tree */
  offeredSkillIds?: string[];
  /** Externally hovered/focused skill ID (e.g., from a level-up choice card) */
  focusedSkillId?: string | null;
  /** Compact sizing for side-by-side level-up modal embedding */
  compact?: boolean;
  /** Prevent direct point spending on non-offered skills (e.g., Tower level-up modal) */
  readOnly?: boolean;
  /** Called when the user picks an offered skill directly from the skill tree */
  onPickOfferedSkill?: (skillId: string) => void;
  /** Bottom skill bar slot index (0-3) targeted for direct click-to-register */
  assignSlotIndex?: 0 | 1 | 2 | 3 | null;
  onAssignSlotChange?: (slotIdx: 0 | 1 | 2 | 3 | null) => void;
  onSkillAssigned?: (slotIdx: 0 | 1 | 2 | 3, skillId: string) => void;
}

const TIER_LEVELS: Array<1 | 6 | 12 | 18 | 24 | 30> = [1, 6, 12, 18, 24, 30];

function formatSkillBonuses(skill: DiaSkillDef, rank: number, lang: 'ko' | 'en'): string[] {
  const mult = Math.max(1, rank);
  const b = skill.bonusPerRank;
  const out: string[] = [];
  const push = (val: number | undefined, ko: string, en: string, suffix = '') => {
    if (!val) return;
    const total = Math.round(val * mult * 10) / 10;
    out.push(`${lang === 'ko' ? ko : en} +${total}${suffix}`);
  };
  push(b.atkPct, '물리 공격력', 'Physical ATK', '%');
  push(b.spellPct, '주문 위력', 'Spell Power', '%');
  push(b.arPct, '명중률', 'Attack Rating', '%');
  push(b.defPct, '방어력', 'Defense', '%');
  push(b.blockPct, '막기 확률', 'Block Chance', '%');
  push(b.critPct, '치명타', 'Crit Chance', '%');
  push(b.hpFlat, '최대 생명력', 'Max HP');
  push(b.mpFlat, '최대 마나', 'Max MP');
  push(b.allRes, '모든 저항', 'All Resists', '%');
  push(b.fireRes, '화염 저항', 'Fire Res', '%');
  push(b.coldRes, '냉기 저항', 'Cold Res', '%');
  push(b.lightRes, '번개 저항', 'Light Res', '%');
  push(b.poisonRes, '독 저항', 'Poison Res', '%');
  return out;
}

const TreeSlabColumn: React.FC<{
  classId: DiaClassId;
  tree: DiaSkillTreeDef;
  spentInTree: number;
  profile: DiaRpgProfile;
  allSkills: number;
  selectedSkillId: string | null;
  offeredSkillSet: Set<string>;
  relatedPrereqIds: Set<string>;
  relatedUnlockIds: Set<string>;
  compact: boolean;
  readOnly: boolean;
  assignSlotIndex?: 0 | 1 | 2 | 3 | null;
  slotBySkillId: Map<string, number>;
  onSelectSkill: (skill: DiaSkillDef) => void;
  onPickOfferedSkill?: (skillId: string) => void;
  onSkillAssigned?: (slotIdx: 0 | 1 | 2 | 3, skillId: string) => void;
  openPopupOnTap?: boolean;
  lang: 'ko' | 'en';
}> = ({
  tree,
  spentInTree,
  profile,
  allSkills,
  selectedSkillId,
  offeredSkillSet,
  relatedPrereqIds,
  relatedUnlockIds,
  compact,
  readOnly,
  assignSlotIndex,
  slotBySkillId,
  onSelectSkill,
  onPickOfferedSkill,
  onSkillAssigned,
  openPopupOnTap,
  lang,
}) => {
  const skillById = useMemo(() => {
    const map = new Map<string, DiaSkillDef>();
    for (const s of tree.skills) map.set(s.id, s);
    return map;
  }, [tree.skills]);

  const cellCenter = (col: number, row: number) => ({
    x: ((col + 0.5) / 3) * 100,
    y: ((row + 0.5) / 6) * 100,
  });

  const arrows = useMemo(() => {
    const list: Array<{
      id: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      lit: boolean;
      highlighted: boolean;
    }> = [];
    for (const skill of tree.skills) {
      for (const preId of skill.prereqs) {
        const pre = skillById.get(preId);
        if (!pre) continue;
        const p1 = cellCenter(pre.col, pre.row);
        const p2 = cellCenter(skill.col, skill.row);
        const lit = (profile.skills[preId] || 0) > 0;
        const highlighted =
          selectedSkillId !== null && (skill.id === selectedSkillId || preId === selectedSkillId);
        list.push({
          id: `${preId}->${skill.id}`,
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          lit,
          highlighted,
        });
      }
    }
    return list;
  }, [tree.skills, skillById, profile.skills, selectedSkillId]);

  const capstoneSkill = tree.skills[tree.skills.length - 1] || tree.skills[0];

  return (
    <div className={`dia-marble-slab rounded-sm flex flex-col ${compact ? 'p-2' : 'p-3'}`}>
      {/* Subtle carved capstone watermark behind the parchment slab */}
      <img
        src={getDiaSkillIconUrl(capstoneSkill.id)}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full object-cover opacity-[0.06]"
      />

      {/* SNSHero Tree Banner */}
      <div className={`relative z-10 flex items-center justify-between border-b border-[#cfc3b5] ${compact ? 'pb-1.5 mb-1.5' : 'pb-2 mb-2.5'}`}>
        <div className="min-w-0">
          <div className={`${compact ? 'text-xs' : 'text-sm'} truncate font-black tracking-wide text-[#241c17] uppercase`}>
            {lang === 'ko' ? tree.nameKo : tree.nameEn}
          </div>
          <div className="truncate text-[10px] tracking-wider text-[#6b6058]">
            {lang === 'ko' ? tree.nameEn : `${tree.skills.length} Skills · Lv.1–30`}
          </div>
        </div>
        <span className="dia-tabular shrink-0 rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1.5 py-0.5 text-[11px] font-black text-[#704c24]">
          {spentInTree} {lang === 'ko' ? 'PT' : spentInTree === 1 ? 'PT' : 'PTS'}
        </span>
      </div>

      {/* Tier markers + 3x6 Skill Grid with arrow dependencies */}
      <div className={`relative z-10 grid ${compact ? 'grid-cols-[22px_1fr] gap-1' : 'grid-cols-[28px_1fr] gap-1.5'}`}>
        <div className={`grid grid-rows-6 ${compact ? 'gap-1.5 py-0.5 text-[9px]' : 'gap-2 py-1 text-[10px]'} font-black text-[#6b6058] dia-tabular`}>
          {TIER_LEVELS.map((lv) => (
            <div
              key={lv}
              className={`flex items-center justify-center rounded-sm border ${
                profile.level >= lv
                  ? 'border-[#704c24]/45 bg-[#fbf2dc] text-[#704c24]'
                  : 'border-[#ded3c7] bg-[#ede6da] text-[#8c7f73]'
              }`}
            >
              {lv}
            </div>
          ))}
        </div>

        <div className="relative">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <marker
                id={`dia-arrow-locked-${tree.id}`}
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#b8ab9c" />
              </marker>
              <marker
                id={`dia-arrow-lit-${tree.id}`}
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#365f4d" />
              </marker>
              <marker
                id={`dia-arrow-focus-${tree.id}`}
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#a12f35" />
              </marker>
            </defs>
            {arrows.map((a) => {
              const strokeColor = a.highlighted ? '#a12f35' : a.lit ? '#365f4d' : '#b8ab9c';
              const markerId = a.highlighted
                ? `dia-arrow-focus-${tree.id}`
                : a.lit
                  ? `dia-arrow-lit-${tree.id}`
                  : `dia-arrow-locked-${tree.id}`;
              return (
                <g key={a.id}>
                  <line
                    x1={a.x1}
                    y1={a.y1}
                    x2={a.x2}
                    y2={a.y2}
                    stroke="rgba(250, 247, 240, 0.85)"
                    strokeWidth={a.highlighted ? '3.2' : '2.4'}
                    vectorEffect="non-scaling-stroke"
                  />
                  <line
                    x1={a.x1}
                    y1={a.y1}
                    x2={a.x2}
                    y2={a.y2}
                    stroke={strokeColor}
                    strokeWidth={a.highlighted ? '2.1' : a.lit ? '1.5' : '1'}
                    strokeDasharray={a.lit || a.highlighted ? undefined : '2 2'}
                    vectorEffect="non-scaling-stroke"
                    markerEnd={`url(#${markerId})`}
                  />
                </g>
              );
            })}
          </svg>

          <div className={`relative z-10 grid grid-cols-3 grid-rows-6 ${compact ? 'gap-1.5 py-0.5' : 'gap-2 py-1'}`}>
            {Array.from({ length: 18 }).map((_, cellIdx) => {
              const row = Math.floor(cellIdx / 3);
              const col = cellIdx % 3;
              const skill = tree.skills.find((s) => s.row === row && s.col === col);
              if (!skill) {
                return <div key={cellIdx} className={compact ? 'min-h-[44px]' : 'min-h-[54px]'} aria-hidden="true" />;
              }
              const hardRank = profile.skills[skill.id] || 0;
              const isBoosted = hardRank > 0 && allSkills > 0;
              const effectiveRank = isBoosted ? hardRank + allSkills : hardRank;
              const status = canUnlockOrUpgradeSkill(profile, skill);
              const isOffered = offeredSkillSet.has(skill.id);
              const visualState =
                hardRank > 0 ? 'invested' : status.unlocked || isOffered ? 'available' : 'locked';
              const isSelected = selectedSkillId === skill.id;
              const relation = relatedPrereqIds.has(skill.id)
                ? 'prereq'
                : relatedUnlockIds.has(skill.id)
                  ? 'unlocks'
                  : undefined;
              const registeredSlot = slotBySkillId.get(skill.id);
              const isAssignTargetable =
                assignSlotIndex !== null && assignSlotIndex !== undefined && hardRank > 0;

              return (
                <div key={skill.id} className="flex flex-col items-center justify-center">
                  <button
                    type="button"
                    data-state={visualState}
                    data-selected={isSelected ? 'true' : 'false'}
                    data-offered={isOffered ? 'true' : 'false'}
                    data-relation={relation}
                    className={`dia-marble-btn ${
                      compact
                        ? '!min-h-[44px] !min-w-[44px] h-[44px] w-[44px] sm:h-[48px] sm:w-[48px]'
                        : 'h-[54px] w-[54px] sm:h-[58px] sm:w-[58px]'
                    } ${isAssignTargetable ? 'ring-1 ring-emerald-400/70' : ''}`}
                    title={`${lang === 'ko' ? `${skill.nameKo} (${skill.nameEn})` : skill.nameEn} — Lv.${skill.reqLevel}${
                      isBoosted ? ` · ${hardRank} (+${allSkills})` : ''
                    }${registeredSlot !== undefined ? (lang === 'ko' ? ` · [스킬창 ${registeredSlot + 1}번 등록]` : ` · [Slot ${registeredSlot + 1}]`) : ''}${
                      isAssignTargetable ? (lang === 'ko' ? ` · 탭하여 ${assignSlotIndex + 1}번 스킬창에 등록` : ` · Tap to assign to Slot ${assignSlotIndex + 1}`) : ''
                    }${isOffered ? (lang === 'ko' ? ' · [레벨업 선택 가능]' : ' · [Level-Up Pick]') : ''}`}
                    aria-label={`${lang === 'ko' ? skill.nameKo : skill.nameEn}, Lv.${skill.reqLevel}, ${
                      lang === 'ko' ? '랭크' : 'Rank'
                    } ${effectiveRank}${isBoosted ? ` (${hardRank}+${allSkills})` : ''}/${skill.maxRank}`}
                    onClick={(e) => {
                      if (readOnly) {
                        if (isSelected && isOffered && onPickOfferedSkill) {
                          onPickOfferedSkill(skill.id);
                        } else {
                          onSelectSkill(skill);
                        }
                        return;
                      }
                      if (isAssignTargetable) {
                        onSelectSkill(skill);
                        if (assignDiaSkillToBar(assignSlotIndex, skill.id)) {
                          onSkillAssigned?.(assignSlotIndex, skill.id);
                        }
                        return;
                      }
                      if (openPopupOnTap) {
                        onSelectSkill(skill);
                        return;
                      }
                      if (e.shiftKey && status.canInvest) {
                        onSelectSkill(skill);
                        investDiaSkill(skill.id, 5);
                      } else if (isSelected && status.canInvest) {
                        investDiaSkill(skill.id, 1);
                      } else {
                        onSelectSkill(skill);
                      }
                    }}
                  >
                    <img
                      src={getDiaSkillIconUrl(skill.id)}
                      alt=""
                      loading="eager"
                      decoding="async"
                      className="dia-d2-stone-tile-img"
                    />
                    {isOffered ? (
                      <span
                        className="absolute left-0.5 top-0.5 z-[3] rounded-sm border border-[#7d2126] bg-[#a12f35] px-1 py-[1px] text-[8px] font-black leading-none text-[#faf7f0] shadow"
                        aria-hidden="true"
                      >
                        {lang === 'ko' ? '선택' : 'PICK'}
                      </span>
                    ) : registeredSlot !== undefined ? (
                      <span
                        className="absolute left-0.5 top-0.5 z-[3] rounded-sm border border-[#244235] bg-[#365f4d] px-1 py-[1px] text-[8px] font-black leading-none text-[#faf7f0] shadow dia-tabular"
                        aria-hidden="true"
                      >
                        {registeredSlot + 1}
                      </span>
                    ) : visualState === 'locked' ? (
                      <span
                        className="absolute left-1 top-1 z-[2] rounded-sm bg-[#241c17]/75 p-0.5 text-[#faf7f0]"
                        aria-hidden="true"
                      >
                        <Lock size={10} />
                      </span>
                    ) : null}
                    <span
                      className="dia-rank-plate"
                      data-boosted={isBoosted ? 'true' : 'false'}
                    >
                      {effectiveRank}
                    </span>
                  </button>
                  <span
                    title={lang === 'ko' ? skill.nameKo : skill.nameEn}
                    className={`relative z-10 mt-0.5 ${compact ? 'max-w-[74px] text-[9px]' : 'w-full max-w-[104px] text-[9.5px] sm:text-[10px]'} line-clamp-2 break-words rounded-sm bg-[#faf7f0]/95 px-1 text-center font-bold leading-[1.18] ${
                      isOffered
                        ? 'text-[#a12f35]'
                        : isBoosted
                          ? 'text-[#1d4ed8]'
                          : hardRank > 0
                            ? 'text-[#365f4d]'
                            : status.unlocked
                              ? 'text-[#241c17]'
                              : 'text-[#8c7f73]'
                    }`}
                  >
                    {lang === 'ko' ? skill.nameKo : skill.nameEn}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DiaSkillTreePanel: React.FC<DiaSkillTreePanelProps> = ({
  profile,
  buildSummary,
  allSkills = 0,
  lang,
  onOpenClassModal,
  offeredSkillIds,
  focusedSkillId,
  compact = false,
  readOnly = false,
  onPickOfferedSkill,
  assignSlotIndex = null,
  onAssignSlotChange,
  onSkillAssigned,
}) => {
  const cls = profile.classId ? DIA_CLASS_MAP[profile.classId] : null;
  const [mobileTreeIdx, setMobileTreeIdx] = useState<0 | 1 | 2>(0);
  const [selectedSkill, setSelectedSkill] = useState<DiaSkillDef | null>(
    cls ? cls.trees[0].skills[0] : null,
  );
  const [mobileSkillPopupOpen, setMobileSkillPopupOpen] = useState<boolean>(false);

  const offeredSkillSet = useMemo(() => new Set(offeredSkillIds || []), [offeredSkillIds]);
  const slotBySkillId = useMemo(() => {
    const map = new Map<string, number>();
    if (Array.isArray(profile.skillBar)) {
      profile.skillBar.forEach((sid, idx) => {
        if (sid) map.set(sid, idx);
      });
    }
    return map;
  }, [profile.skillBar]);

  // Map every skill in the class for fast prerequisite/downstream lookup & tree jumping
  const classSkillIndex = useMemo(() => {
    const map = new Map<string, { skill: DiaSkillDef; treeIdx: 0 | 1 | 2 }>();
    if (!cls) return map;
    cls.trees.forEach((tree, tIdx) => {
      for (const s of tree.skills) {
        map.set(s.id, { skill: s, treeIdx: tIdx as 0 | 1 | 2 });
      }
    });
    return map;
  }, [cls]);

  // Sync focused skill from external level-up choice cards (hover / focus)
  useEffect(() => {
    if (!focusedSkillId) return;
    const entry = classSkillIndex.get(focusedSkillId);
    if (entry) {
      setSelectedSkill(entry.skill);
      setMobileTreeIdx(entry.treeIdx);
    }
  }, [focusedSkillId, classSkillIndex]);

  // Close mobile skill detail popup on Escape
  useEffect(() => {
    if (!mobileSkillPopupOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setMobileSkillPopupOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [mobileSkillPopupOpen]);

  if (!cls) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-10 text-center text-[#241c17]">
        <Sparkles size={28} color="#a12f35" aria-hidden="true" />
        <p className="text-sm font-bold text-[#574b42]">
          {lang === 'ko'
            ? '아직 디아블로 II 직업이 선택되지 않았습니다.'
            : 'No Diablo II class selected yet.'}
        </p>
        <button
          type="button"
          onClick={onOpenClassModal}
          className="dia-crimson-btn min-h-[44px] rounded-sm px-5 text-sm font-black"
        >
          {lang === 'ko' ? '닉네임 & 8직업 선택하기' : 'Choose Nickname & Class'}
        </button>
      </div>
    );
  }

  const activeSkill =
    (selectedSkill && classSkillIndex.has(selectedSkill.id)
      ? selectedSkill
      : cls.trees[mobileTreeIdx].skills[0]) || null;

  const activeHardRank = activeSkill ? profile.skills[activeSkill.id] || 0 : 0;
  const activeIsBoosted = activeHardRank > 0 && allSkills > 0;
  const activeEffectiveRank = activeIsBoosted ? activeHardRank + allSkills : activeHardRank;
  const activeCheck = activeSkill ? canUnlockOrUpgradeSkill(profile, activeSkill) : null;
  const activeUninvestCheck = activeSkill
    ? canUninvestDiaSkill(profile, activeSkill.id)
    : { canUninvest: false };

  const activePrereqs: DiaSkillDef[] = activeSkill
    ? activeSkill.prereqs
        .map((id) => classSkillIndex.get(id)?.skill)
        .filter((s): s is DiaSkillDef => Boolean(s))
    : [];

  const activeDownstream: DiaSkillDef[] = activeSkill
    ? cls.trees.flatMap((t) => t.skills.filter((s) => s.prereqs.includes(activeSkill.id)))
    : [];
  const activeSynergy = activeSkill ? computeDiaSkillSynergyBonus(profile, activeSkill.id) : { totalPct: 0, breakdown: [] };
  const activeElement = activeSkill ? inferDiaSkillElement(activeSkill) : null;
  const activeManaCost = activeSkill
    ? getD2SkillManaCost(activeSkill, activeEffectiveRank > 0 ? activeEffectiveRank : 1)
    : 0;
  const activeNextManaCost =
    activeSkill && activeHardRank > 0 && activeHardRank < activeSkill.maxRank
      ? getD2SkillManaCost(activeSkill, activeEffectiveRank + 1)
      : null;
  const activeCastDelaySec = activeSkill ? getD2SkillCastDelaySec(activeSkill.id) : 0;
  const activeSynergyTargets = activeSkill
    ? cls.trees.flatMap((t) =>
        t.skills
          .map((s) => {
            const match = s.synergies?.find((syn) => syn.sourceSkillId === activeSkill.id);
            return match ? { skill: s, pctPerRank: match.pctPerRank } : null;
          })
          .filter((x): x is { skill: DiaSkillDef; pctPerRank: number } => Boolean(x)),
      )
    : [];

  const relatedPrereqIds = new Set(activePrereqs.map((s) => s.id));
  const relatedUnlockIds = new Set(activeDownstream.map((s) => s.id));

  const handleJumpToSkill = (skill: DiaSkillDef) => {
    const entry = classSkillIndex.get(skill.id);
    if (entry) {
      setMobileTreeIdx(entry.treeIdx);
    }
    setSelectedSkill(skill);
  };

  const remainingRoom = activeSkill ? Math.max(0, activeSkill.maxRank - activeHardRank) : 0;
  const bulkAmount = Math.min(5, remainingRoom, profile.unspentSkillPoints);

  return (
    <div className="flex flex-col gap-3 overflow-x-hidden">
      {/* Bottom Skill Bar Slot Registration Banner when opened from a bottom skill slot */}
      {assignSlotIndex !== null && assignSlotIndex !== undefined && (
        <div
          data-testid="dia-skill-assign-banner"
          className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#365f4d] bg-[#ecfdf3] px-3 py-2 text-xs text-[#14532d]"
        >
          <div className="font-black">
            {lang === 'ko'
              ? `하단 스킬창 ${assignSlotIndex + 1}번 슬롯 등록 모드 — 습득한 스킬을 탭하면 즉시 등록됩니다.`
              : `Skill Bar Slot ${assignSlotIndex + 1} Assignment — Tap any learned skill to register it.`}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {([0, 1, 2, 3] as const).map((slotIdx) => (
              <button
                key={slotIdx}
                type="button"
                onClick={() => onAssignSlotChange?.(slotIdx)}
                className={`min-h-[44px] min-w-[44px] rounded-sm border px-2 text-xs font-black dia-tabular ${
                  assignSlotIndex === slotIdx
                    ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                    : 'border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] hover:border-[#365f4d]'
                }`}
              >
                {slotIdx + 1}
              </button>
            ))}
            {profile.skillBar?.[assignSlotIndex] && (
              <button
                type="button"
                onClick={() => {
                  assignDiaSkillToBar(assignSlotIndex, null);
                }}
                className="min-h-[44px] rounded-sm border border-[#a12f35] bg-[#fef2f2] px-3 text-xs font-black text-[#a12f35] hover:brightness-97"
              >
                {lang === 'ko' ? '슬롯 비우기' : 'Clear Slot'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* SNSHero Top Skill Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <span className="dia-d2-orb dia-tabular flex h-8 w-8 items-center justify-center rounded-full text-xs font-black">
              {profile.unspentSkillPoints}
            </span>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#6b6058]">
                {lang === 'ko' ? '남은 스킬 포인트' : 'Remaining Points'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black text-[#241c17]">
                  {lang === 'ko' ? buildSummary.archetypeKo : buildSummary.archetypeEn}
                </span>
                {allSkills > 0 && (
                  <span className="dia-tabular rounded-sm border border-[#60a5fa] bg-[#eff6ff] px-1.5 py-0.5 text-[10px] font-black text-[#1d4ed8]">
                    {lang === 'ko' ? `장비 모든 스킬 +${allSkills}` : `+${allSkills} All Skills`}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#574b42] dia-tabular">
          {cls.trees.map((t, idx) => (
            <span key={t.id} className="whitespace-nowrap">
              {lang === 'ko' ? t.nameKo : t.nameEn}:{' '}
              <strong className="text-[#704c24]">{buildSummary.treeTotals[idx]}</strong>
            </span>
          ))}
        </div>
      </div>

      {/* Mobile 3-tree parchment tab switcher — 2-line wrap prevents English truncation */}
      <div className="grid grid-cols-3 gap-1.5 lg:hidden" role="tablist">
        {cls.trees.map((tree, idx) => {
          const active = mobileTreeIdx === idx;
          return (
            <button
              key={tree.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMobileTreeIdx(idx as 0 | 1 | 2)}
              className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-sm border px-1.5 py-1.5 text-center transition ${
                active
                  ? 'border-[#a12f35] bg-[#a12f35] text-[#faf7f0]'
                  : 'border-[#cfc3b5] bg-[#f5eee3] text-[#574b42]'
              }`}
            >
              <div className="line-clamp-2 text-[11px] font-black leading-[1.15]">
                {lang === 'ko' ? tree.nameKo : tree.nameEn}
              </div>
              <div className="text-[10px] font-bold opacity-85 dia-tabular">
                {buildSummary.treeTotals[idx]} {lang === 'ko' ? 'PT' : buildSummary.treeTotals[idx] === 1 ? 'PT' : 'PTS'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Desktop 3-column simultaneous Diablo 2 layout / Mobile active tab */}
      <div className={`hidden lg:grid lg:grid-cols-3 ${compact ? 'lg:gap-2' : 'lg:gap-3'}`}>
        {cls.trees.map((tree, idx) => (
          <TreeSlabColumn
            key={tree.id}
            classId={cls.id}
            tree={tree}
            spentInTree={buildSummary.treeTotals[idx]}
            profile={profile}
            allSkills={allSkills}
            selectedSkillId={activeSkill?.id || null}
            offeredSkillSet={offeredSkillSet}
            relatedPrereqIds={relatedPrereqIds}
            relatedUnlockIds={relatedUnlockIds}
            compact={compact}
            readOnly={readOnly}
            assignSlotIndex={assignSlotIndex}
            slotBySkillId={slotBySkillId}
            onSelectSkill={(s) => setSelectedSkill(s)}
            onPickOfferedSkill={onPickOfferedSkill}
            onSkillAssigned={onSkillAssigned}
            lang={lang}
          />
        ))}
      </div>
      <div className="lg:hidden min-w-0">
        <TreeSlabColumn
          classId={cls.id}
          tree={cls.trees[mobileTreeIdx]}
          spentInTree={buildSummary.treeTotals[mobileTreeIdx]}
          profile={profile}
          allSkills={allSkills}
          selectedSkillId={activeSkill?.id || null}
          offeredSkillSet={offeredSkillSet}
          relatedPrereqIds={relatedPrereqIds}
          relatedUnlockIds={relatedUnlockIds}
          compact={compact}
          readOnly={readOnly}
          assignSlotIndex={assignSlotIndex}
          slotBySkillId={slotBySkillId}
          onSelectSkill={(s) => {
            setSelectedSkill(s);
            setMobileSkillPopupOpen(true);
          }}
          openPopupOnTap
          onPickOfferedSkill={onPickOfferedSkill}
          onSkillAssigned={onSkillAssigned}
          lang={lang}
        />
      </div>

      {/* Bottom Skill Inspector & Invest CTA (Inline on Desktop · Portal Popup Modal on Mobile) */}
      {(() => {
        if (!activeSkill || !activeCheck) return null;
        const skillInspectorNode = (
          <div
            className="rounded-sm border border-[#cfc3b5] bg-[#f5eee3] p-3"
            style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
          >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-3 min-w-0 w-full lg:flex-1">
              <div
                className="dia-marble-btn dia-marble-levelup-icon shrink-0"
                data-state={
                  activeHardRank > 0 ? 'invested' : activeCheck.unlocked ? 'available' : 'locked'
                }
              >
                <img
                  src={getDiaSkillIconUrl(activeSkill.id)}
                  alt=""
                  decoding="async"
                  className="dia-d2-stone-tile-img"
                />
                <span
                  className="dia-rank-plate"
                  data-boosted={activeIsBoosted ? 'true' : 'false'}
                >
                  {activeEffectiveRank}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-black text-[#241c17]">
                    {lang === 'ko' ? activeSkill.nameKo : activeSkill.nameEn}
                  </span>
                  {lang === 'ko' && (
                    <span className="text-xs text-[#6b6058]">({activeSkill.nameEn})</span>
                  )}
                  <span className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-bold text-[#574b42] dia-tabular">
                    Lv.{activeSkill.reqLevel}
                  </span>
                  {activeElement && (
                    <span
                      data-testid="dia-skill-element-badge"
                      className={`rounded-sm border px-1.5 py-0.5 text-[10px] font-black ${ELEMENT_BADGE_META[activeElement].cls}`}
                    >
                      {lang === 'ko'
                        ? ELEMENT_BADGE_META[activeElement].ko
                        : ELEMENT_BADGE_META[activeElement].en}
                    </span>
                  )}
                  {activeManaCost > 0 && (
                    <span
                      data-testid="dia-skill-mana-badge"
                      className="rounded-sm border border-[#3b82f6]/45 bg-[#eff6ff] px-1.5 py-0.5 text-[10px] font-black text-[#1d4ed8] dia-tabular"
                    >
                      {lang === 'ko' ? `마나 ${activeManaCost}` : `Mana ${activeManaCost}`}
                      {activeNextManaCost !== null && activeNextManaCost !== activeManaCost
                        ? ` → ${activeNextManaCost}`
                        : ''}
                    </span>
                  )}
                  {activeCastDelaySec > 0 && (
                    <span
                      data-testid="dia-skill-delay-badge"
                      className="rounded-sm border border-[#d97706]/45 bg-[#fffbeb] px-1.5 py-0.5 text-[10px] font-black text-[#92400e] dia-tabular"
                    >
                      {lang === 'ko'
                        ? `시전 지연 ${activeCastDelaySec}초`
                        : `Delay ${activeCastDelaySec}s`}
                    </span>
                  )}
                  <span
                    className={`text-xs font-black dia-tabular ${
                      activeIsBoosted ? 'text-[#1d4ed8]' : 'text-[#704c24]'
                    }`}
                  >
                    {activeIsBoosted
                      ? lang === 'ko'
                        ? `유효 ${activeEffectiveRank} (기본 ${activeHardRank}/${activeSkill.maxRank} + 장비 +${allSkills})`
                        : `Eff ${activeEffectiveRank} (Base ${activeHardRank}/${activeSkill.maxRank} + Gear +${allSkills})`
                      : `${activeHardRank} / ${activeSkill.maxRank}`}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#574b42]">
                  {lang === 'ko' ? activeSkill.summaryKo : activeSkill.summaryEn}
                </p>

                {/* Current Rank vs Next Rank Bonus Breakdown */}
                <div className="mt-2 flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#6b6058]">
                      {activeHardRank > 0
                        ? lang === 'ko'
                          ? `현재 Lv.${activeEffectiveRank}`
                          : `Current Lv.${activeEffectiveRank}`
                        : lang === 'ko'
                          ? '습득 시 (Lv.1)'
                          : 'At Rank 1'}
                    </span>
                    {formatSkillBonuses(
                      activeSkill,
                      activeEffectiveRank > 0 ? activeEffectiveRank : 1,
                      lang,
                    ).map((line) => (
                      <span
                        key={line}
                        className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-2 py-0.5 text-[11px] font-bold text-[#704c24] dia-tabular"
                      >
                        {line}
                      </span>
                    ))}
                  </div>
                  {activeHardRank > 0 && activeHardRank < activeSkill.maxRank && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#365f4d]">
                        {lang === 'ko'
                          ? `다음 Lv.${activeEffectiveRank + 1}`
                          : `Next Lv.${activeEffectiveRank + 1}`}
                      </span>
                      {formatSkillBonuses(activeSkill, activeEffectiveRank + 1, lang).map((line) => (
                        <span
                          key={line}
                          className="rounded-sm border border-[#365f4d]/40 bg-[#ecfdf3] px-2 py-0.5 text-[11px] font-bold text-[#365f4d] dia-tabular"
                        >
                          {line}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Clickable Prerequisite & Downstream Unlock Pills */}
                {(activePrereqs.length > 0 || activeDownstream.length > 0) && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                    {activePrereqs.length > 0 && (
                      <>
                        <span className="font-black text-[#a12f35]">
                          {lang === 'ko' ? '선행:' : 'Requires:'}
                        </span>
                        {activePrereqs.map((pre) => {
                          const met = (profile.skills[pre.id] || 0) >= 1;
                          return (
                            <button
                              key={pre.id}
                              type="button"
                              onClick={() => handleJumpToSkill(pre)}
                              className={`inline-flex min-h-[44px] items-center gap-1 rounded-sm border px-2.5 py-1 text-[11px] font-bold transition hover:brightness-97 ${
                                met
                                  ? 'border-[#365f4d]/45 bg-[#ecfdf3] text-[#365f4d]'
                                  : 'border-[#a12f35]/45 bg-[#fef2f2] text-[#a12f35]'
                              }`}
                            >
                              {met ? (
                                <Check size={10} aria-hidden="true" />
                              ) : (
                                <Lock size={10} aria-hidden="true" />
                              )}
                              <span>{lang === 'ko' ? pre.nameKo : pre.nameEn}</span>
                            </button>
                          );
                        })}
                      </>
                    )}
                    {activeDownstream.length > 0 && (
                      <>
                        <span className="ml-1 font-black text-[#365f4d]">
                          {lang === 'ko' ? '연계 해금:' : 'Unlocks:'}
                        </span>
                        {activeDownstream.map((nextSkill) => (
                          <button
                            key={nextSkill.id}
                            type="button"
                            onClick={() => handleJumpToSkill(nextSkill)}
                            className="inline-flex min-h-[44px] items-center gap-1 rounded-sm border border-[#365f4d]/40 bg-[#ecfdf3] px-2.5 py-1 text-[11px] font-bold text-[#365f4d] transition hover:brightness-97"
                          >
                            <span>{lang === 'ko' ? nextSkill.nameKo : nextSkill.nameEn}</span>
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                )}

                {/* Authentic Diablo II Hard-Point Synergies */}
                {activeSynergy.breakdown.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="font-black text-[#1d4ed8]">
                      {lang === 'ko'
                        ? `시너지 (+${activeSynergy.totalPct}%):`
                        : `Synergies (+${activeSynergy.totalPct}%):`}
                    </span>
                    {activeSynergy.breakdown.map((syn) => {
                      const synEntry = classSkillIndex.get(syn.sourceSkillId);
                      return (
                        <button
                          key={syn.sourceSkillId}
                          type="button"
                          onClick={() => synEntry && handleJumpToSkill(synEntry.skill)}
                          className={`inline-flex min-h-[44px] items-center gap-1 rounded-sm border px-2.5 py-1 text-[11px] font-bold dia-tabular transition hover:brightness-97 ${
                            syn.hardRank > 0
                              ? 'border-[#60a5fa] bg-[#eff6ff] text-[#1d4ed8]'
                              : 'border-[#cfc3b5] bg-[#faf7f0] text-[#574b42]'
                          }`}
                        >
                          <span>{lang === 'ko' ? syn.nameKo : syn.nameEn}</span>
                          <span className="text-[9px] opacity-85">
                            +{syn.pctPerRank}%/Lv{syn.hardRank > 0 ? ` (${syn.hardRank}→+${syn.bonusPct}%)` : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Reverse Synergy Targets: Which skills gain damage from hard points in this skill */}
                {activeSynergyTargets.length > 0 && (
                  <div
                    data-testid="dia-skill-synergy-targets"
                    className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]"
                  >
                    <span className="font-black text-[#7c3aed]">
                      {lang === 'ko' ? '강화 대상:' : 'Boosts:'}
                    </span>
                    {activeSynergyTargets.map(({ skill: tgt, pctPerRank }) => (
                      <button
                        key={tgt.id}
                        type="button"
                        onClick={() => handleJumpToSkill(tgt)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-sm border border-[#c4b5fd] bg-[#f5f3ff] px-2.5 py-1 text-[11px] font-bold text-[#6d28d9] dia-tabular transition hover:brightness-97"
                      >
                        <span>{lang === 'ko' ? tgt.nameKo : tgt.nameEn}</span>
                        <span className="text-[9px] opacity-85">+{pctPerRank}%/Lv</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex w-full flex-col items-stretch gap-2 border-t border-[#ded3c7] pt-3 lg:w-auto lg:shrink-0 lg:items-end lg:border-t-0 lg:pt-0">
              {readOnly ? (
                offeredSkillSet.has(activeSkill.id) && onPickOfferedSkill ? (
                  <button
                    type="button"
                    onClick={() => onPickOfferedSkill(activeSkill.id)}
                    className="dia-crimson-btn flex min-h-[44px] items-center gap-1.5 rounded-sm px-3.5 text-xs font-black"
                  >
                    <Sparkles size={14} aria-hidden="true" />
                    {lang === 'ko' ? '이 스킬 선택하기' : 'Pick This Skill'}
                  </button>
                ) : (
                  <span className="text-[11px] font-bold text-[#704c24]">
                    {lang === 'ko'
                      ? '좌측 카드 또는 강조된 후보 스킬을 선택하세요'
                      : 'Choose a card on the left or a highlighted skill'}
                  </span>
                )
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-start gap-1.5 lg:justify-end">
                    {activeHardRank > 0 && (
                      <button
                        type="button"
                        data-testid="dia-skill-uninvest-btn"
                        disabled={!activeUninvestCheck.canUninvest}
                        title={
                          activeUninvestCheck.canUninvest
                            ? lang === 'ko'
                              ? '스킬 포인트 1점 회수'
                              : 'Refund 1 skill point'
                            : lang === 'ko'
                              ? activeUninvestCheck.reasonKo
                              : activeUninvestCheck.reasonEn
                        }
                        onClick={() => uninvestDiaSkill(activeSkill.id, 1)}
                        className="dia-paper-btn flex min-h-[44px] items-center gap-1 rounded-sm px-3 text-xs font-black disabled:opacity-45"
                      >
                        <Minus size={14} aria-hidden="true" />
                        {lang === 'ko' ? '빼기 (-1)' : 'Refund (-1)'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!activeCheck.canInvest}
                      onClick={() => investDiaSkill(activeSkill.id, 1)}
                      className="dia-crimson-btn flex min-h-[44px] items-center gap-1.5 rounded-sm px-3.5 text-xs font-black"
                    >
                      <Plus size={15} aria-hidden="true" />
                      {lang === 'ko' ? '투자 (+1)' : 'Invest (+1)'}
                    </button>
                    {activeCheck.canInvest && bulkAmount >= 2 && (
                      <button
                        type="button"
                        onClick={() => investDiaSkill(activeSkill.id, bulkAmount)}
                        title={lang === 'ko' ? '석판 Shift+클릭으로도 최대 +5 투자 가능' : 'Tip: Shift+Click a tile to invest up to +5'}
                        className="dia-paper-btn flex min-h-[44px] items-center rounded-sm px-3 text-xs font-black dia-tabular"
                      >
                        +{bulkAmount}
                      </button>
                    )}
                  </div>
                  {activeHardRank > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="shrink-0 text-[10px] font-black text-[#365f4d]">
                        {lang === 'ko' ? '스킬창 등록:' : 'Assign Slot:'}
                      </span>
                      {([0, 1, 2, 3] as const).map((slotIdx) => {
                        const isAssignedHere = profile.skillBar?.[slotIdx] === activeSkill.id;
                        return (
                          <button
                            key={slotIdx}
                            type="button"
                            data-testid={`dia-inspector-assign-slot-${slotIdx}`}
                            onClick={() => {
                              if (isAssignedHere) {
                                assignDiaSkillToBar(slotIdx, null);
                              } else if (assignDiaSkillToBar(slotIdx, activeSkill.id)) {
                                if (assignSlotIndex !== null && assignSlotIndex !== undefined) {
                                  onSkillAssigned?.(slotIdx, activeSkill.id);
                                }
                              }
                            }}
                            className={`min-h-[44px] min-w-[44px] rounded-sm border px-2 text-xs font-black dia-tabular transition ${
                              isAssignedHere
                                ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                                : 'border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] hover:border-[#365f4d]'
                            }`}
                          >
                            {slotIdx + 1}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {activeCheck.canInvest ? (
                    <span className="hidden sm:inline text-[10px] text-[#6b6058]">
                      {lang === 'ko' ? '재클릭 +1 · Shift+클릭 +5' : 'Re-click +1 · Shift+Click +5'}
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-[#a12f35]">
                      {lang === 'ko' ? activeCheck.reasonKo : activeCheck.reasonEn}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
        );
        return (
          <>
            <div className="hidden lg:block">{skillInspectorNode}</div>
            {mobileSkillPopupOpen &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label={lang === 'ko' ? '스킬 상세 정보' : 'Skill Details'}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) setMobileSkillPopupOpen(false);
                  }}
                  className="fixed inset-0 z-[95] flex items-center justify-center bg-[#18120e]/75 p-3 font-mono lg:hidden"
                >
                  <div
                    data-testid="dia-skill-detail-popup"
                    className="w-full max-w-md max-h-[84dvh] overflow-y-auto overscroll-contain rounded-sm shadow-2xl"
                    style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}
                  >
                    <div className="mb-1.5 flex items-center justify-between rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-3 py-1.5">
                      <span className="text-xs font-black text-[#241c17]">
                        {lang === 'ko' ? '스킬 상세 정보' : 'Skill Details'}
                      </span>
                      <button
                        type="button"
                        data-testid="dia-skill-detail-close"
                        aria-label={lang === 'ko' ? '스킬 상세 닫기' : 'Close skill detail'}
                        onClick={() => setMobileSkillPopupOpen(false)}
                        className="dia-paper-btn flex h-11 w-11 items-center justify-center"
                      >
                        <X size={18} />
                      </button>
                    </div>
                    {skillInspectorNode}
                  </div>
                </div>,
                document.body,
              )}
          </>
        );
      })()}
    </div>
  );
};
