import React, { useEffect, useMemo, useState } from 'react';
import { Check, Lock, Plus, Sparkles } from 'lucide-react';
import {
  DIA_CLASS_MAP,
  type DiaClassId,
  type DiaSkillDef,
  type DiaSkillTreeDef,
} from './diaSkillsData';
import {
  assignDiaSkillToBar,
  canUnlockOrUpgradeSkill,
  computeDiaSkillSynergyBonus,
  investDiaSkill,
  type DiaBuildSummary,
  type DiaRpgProfile,
} from './diaRpgState';
import { getDiaSkillIconUrl } from './diaSkillSpriteMap';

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
      {/* Subtle carved capstone watermark behind the slate-stone slab */}
      <img
        src={getDiaSkillIconUrl(capstoneSkill.id)}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full object-cover opacity-[0.08] mix-blend-screen"
      />

      {/* Diablo 2 Gothic Stone Tree Banner */}
      <div className={`relative z-10 flex items-center justify-between border-b border-amber-500/30 ${compact ? 'pb-1.5 mb-1.5' : 'pb-2 mb-2.5'}`}>
        <div className="min-w-0">
          <div className={`${compact ? 'text-xs' : 'text-sm'} truncate font-black tracking-wide text-amber-200 uppercase`}>
            {lang === 'ko' ? tree.nameKo : tree.nameEn}
          </div>
          <div className="truncate text-[10px] tracking-wider text-stone-400">
            {lang === 'ko' ? tree.nameEn : tree.nameKo}
          </div>
        </div>
        <span className="dia-tabular shrink-0 rounded-sm border border-amber-500/45 bg-black/65 px-1.5 py-0.5 text-[11px] font-black text-amber-300 shadow-inner">
          {spentInTree} {lang === 'ko' ? 'PT' : 'PTS'}
        </span>
      </div>

      {/* Tier markers + 3x6 Carved Slate-Stone Skill Grid with recessed groove arrows */}
      <div className={`relative z-10 grid ${compact ? 'grid-cols-[22px_1fr] gap-1' : 'grid-cols-[28px_1fr] gap-1.5'}`}>
        <div className={`grid grid-rows-6 ${compact ? 'gap-1.5 py-0.5 text-[9px]' : 'gap-2 py-1 text-[10px]'} font-black text-stone-400 dia-tabular`}>
          {TIER_LEVELS.map((lv) => (
            <div
              key={lv}
              className={`flex items-center justify-center rounded-sm border ${
                profile.level >= lv
                  ? 'border-amber-500/45 bg-amber-950/50 text-amber-300'
                  : 'border-stone-700/60 bg-black/50 text-stone-500'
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
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#4b4744" />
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
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#d4af37" />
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
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#f87171" />
              </marker>
            </defs>
            {arrows.map((a) => {
              const strokeColor = a.highlighted ? '#f87171' : a.lit ? '#d4af37' : '#4b4744';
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
                    stroke="rgba(0,0,0,0.9)"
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
                    title={`${skill.nameKo} (${skill.nameEn}) — Lv.${skill.reqLevel}${
                      isBoosted ? ` · ${hardRank} (+${allSkills})` : ''
                    }${registeredSlot !== undefined ? (lang === 'ko' ? ` · [스킬창 ${registeredSlot + 1}번 등록]` : ` · [Slot ${registeredSlot + 1}]`) : ''}${
                      isAssignTargetable ? (lang === 'ko' ? ` · 클릭하여 ${assignSlotIndex + 1}번 스킬창에 등록` : ` · Click to assign to Slot ${assignSlotIndex + 1}`) : ''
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
                      decoding="async"
                      className="dia-d2-stone-tile-img"
                    />
                    {isOffered ? (
                      <span
                        className="absolute left-0.5 top-0.5 z-[3] rounded-sm border border-amber-300/80 bg-[#a12f35] px-1 py-[1px] text-[8px] font-black leading-none text-amber-100 shadow"
                        aria-hidden="true"
                      >
                        {lang === 'ko' ? '선택' : 'PICK'}
                      </span>
                    ) : registeredSlot !== undefined ? (
                      <span
                        className="absolute left-0.5 top-0.5 z-[3] rounded-sm border border-emerald-300/85 bg-emerald-800/95 px-1 py-[1px] text-[8px] font-black leading-none text-emerald-100 shadow dia-tabular"
                        aria-hidden="true"
                      >
                        {registeredSlot + 1}
                      </span>
                    ) : visualState === 'locked' ? (
                      <span
                        className="absolute left-1 top-1 z-[2] rounded-sm bg-black/75 p-0.5 text-stone-300"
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
                    className={`mt-0.5 ${compact ? 'max-w-[60px] text-[9px]' : 'max-w-[74px] text-[10px]'} truncate text-center font-bold leading-tight ${
                      isOffered
                        ? 'text-amber-300'
                        : isBoosted
                          ? 'text-sky-300'
                          : hardRank > 0
                            ? 'text-amber-200'
                            : status.unlocked
                              ? 'text-stone-200'
                              : 'text-stone-500'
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

  if (!cls) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-10 text-center text-stone-200">
        <Sparkles size={28} color="#d4af37" aria-hidden="true" />
        <p className="text-sm font-bold">
          {lang === 'ko'
            ? '아직 디아블로2 직업이 선택되지 않았습니다.'
            : 'No Diablo 2 class selected yet.'}
        </p>
        <button
          type="button"
          onClick={onOpenClassModal}
          className="dia-gold-btn min-h-[44px] rounded-sm px-5 text-sm font-black"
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

  const activePrereqs: DiaSkillDef[] = activeSkill
    ? activeSkill.prereqs
        .map((id) => classSkillIndex.get(id)?.skill)
        .filter((s): s is DiaSkillDef => Boolean(s))
    : [];

  const activeDownstream: DiaSkillDef[] = activeSkill
    ? cls.trees.flatMap((t) => t.skills.filter((s) => s.prereqs.includes(activeSkill.id)))
    : [];
  const activeSynergy = activeSkill ? computeDiaSkillSynergyBonus(profile, activeSkill.id) : { totalPct: 0, breakdown: [] };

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
    <div className="flex flex-col gap-3">
      {/* Bottom Skill Bar Slot Registration Banner when opened from a bottom skill slot */}
      {assignSlotIndex !== null && assignSlotIndex !== undefined && (
        <div
          data-testid="dia-skill-assign-banner"
          className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-emerald-400/60 bg-emerald-950/75 px-3 py-2 text-xs text-emerald-100"
        >
          <div className="font-black">
            {lang === 'ko'
              ? `하단 스킬창 ${assignSlotIndex + 1}번 슬롯 등록 모드 — 습득한 스킬을 클릭하면 즉시 등록됩니다.`
              : `Skill Bar Slot ${assignSlotIndex + 1} Assignment — Click any learned skill to register it.`}
          </div>
          <div className="flex items-center gap-1">
            {([0, 1, 2, 3] as const).map((slotIdx) => (
              <button
                key={slotIdx}
                type="button"
                onClick={() => onAssignSlotChange?.(slotIdx)}
                className={`min-h-[28px] min-w-[28px] rounded-sm border px-1.5 text-[11px] font-black dia-tabular ${
                  assignSlotIndex === slotIdx
                    ? 'border-emerald-300 bg-emerald-600 text-white'
                    : 'border-stone-600 bg-black/50 text-stone-300 hover:border-amber-400'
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
                className="ml-1 min-h-[28px] rounded-sm border border-rose-400/60 bg-rose-950/70 px-2 text-[11px] font-black text-rose-200 hover:brightness-110"
              >
                {lang === 'ko' ? '슬롯 비우기' : 'Clear Slot'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Diablo 2 Top Stone Summary Bar with Crimson-Gold Skill Points Medallion */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#4c3d24] bg-[#141316]/90 px-3 py-2 shadow-inner">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <span className="dia-d2-orb dia-tabular flex h-8 w-8 items-center justify-center rounded-full text-xs font-black text-amber-100">
              {profile.unspentSkillPoints}
            </span>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                {lang === 'ko' ? '남은 스킬 포인트' : 'Remaining Points'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black text-amber-200">
                  {lang === 'ko' ? buildSummary.archetypeKo : buildSummary.archetypeEn}
                </span>
                {allSkills > 0 && (
                  <span className="dia-tabular rounded-sm border border-sky-400/50 bg-sky-950/60 px-1.5 py-0.5 text-[10px] font-black text-sky-300">
                    {lang === 'ko' ? `장비 모든 스킬 +${allSkills}` : `+${allSkills} All Skills`}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="text-[11px] text-stone-300 dia-tabular">
          {cls.trees.map((t, idx) => (
            <span key={t.id} className="ml-2.5">
              {lang === 'ko' ? t.nameKo : t.nameEn}:{' '}
              <strong className="text-amber-300">{buildSummary.treeTotals[idx]}</strong>
            </span>
          ))}
        </div>
      </div>

      {/* Mobile 3-tree stone tab switcher */}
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
              className={`min-h-[44px] rounded-sm border px-2 py-1.5 text-xs font-black transition ${
                active
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-stone-700 bg-black/55 text-stone-400'
              }`}
            >
              <div className="truncate">{lang === 'ko' ? tree.nameKo : tree.nameEn}</div>
              <div className="text-[10px] opacity-80 dia-tabular">{buildSummary.treeTotals[idx]} PT</div>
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
      <div className="lg:hidden">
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
          onSelectSkill={(s) => setSelectedSkill(s)}
          onPickOfferedSkill={onPickOfferedSkill}
          onSkillAssigned={onSkillAssigned}
          lang={lang}
        />
      </div>

      {/* Bottom Carved Stone Skill Inspector & Invest CTA */}
      {activeSkill && activeCheck && (
        <div
          className="rounded-sm border-2 border-[#4c3d24] bg-[#141316]/95 p-3 shadow-inner"
          style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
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
                  <span className="text-sm font-black text-amber-200">
                    {activeSkill.nameKo}
                  </span>
                  <span className="text-xs text-stone-400">({activeSkill.nameEn})</span>
                  <span className="rounded-sm border border-stone-600 px-1.5 py-0.5 text-[10px] font-bold text-stone-300 dia-tabular">
                    Lv.{activeSkill.reqLevel}
                  </span>
                  <span
                    className={`text-xs font-black dia-tabular ${
                      activeIsBoosted ? 'text-sky-300' : 'text-amber-300'
                    }`}
                  >
                    {activeIsBoosted
                      ? lang === 'ko'
                        ? `유효 ${activeEffectiveRank} (기본 ${activeHardRank}/${activeSkill.maxRank} + 장비 +${allSkills})`
                        : `Eff ${activeEffectiveRank} (Base ${activeHardRank}/${activeSkill.maxRank} + Gear +${allSkills})`
                      : `${activeHardRank} / ${activeSkill.maxRank}`}
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-300">
                  {lang === 'ko' ? activeSkill.summaryKo : activeSkill.summaryEn}
                </p>

                {/* Current Rank vs Next Rank Bonus Breakdown (Authentic D2 Tooltip Split) */}
                <div className="mt-2 flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-stone-400">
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
                        className="rounded-sm border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[11px] font-bold text-amber-200 dia-tabular"
                      >
                        {line}
                      </span>
                    ))}
                  </div>
                  {activeHardRank > 0 && activeHardRank < activeSkill.maxRank && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
                        {lang === 'ko'
                          ? `다음 Lv.${activeEffectiveRank + 1}`
                          : `Next Lv.${activeEffectiveRank + 1}`}
                      </span>
                      {formatSkillBonuses(activeSkill, activeEffectiveRank + 1, lang).map((line) => (
                        <span
                          key={line}
                          className="rounded-sm border border-emerald-500/30 bg-emerald-950/50 px-2 py-0.5 text-[11px] font-bold text-emerald-200 dia-tabular"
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
                        <span className="font-black text-rose-300/90">
                          {lang === 'ko' ? '선행:' : 'Requires:'}
                        </span>
                        {activePrereqs.map((pre) => {
                          const met = (profile.skills[pre.id] || 0) >= 1;
                          return (
                            <button
                              key={pre.id}
                              type="button"
                              onClick={() => handleJumpToSkill(pre)}
                              className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-bold transition hover:brightness-110 ${
                                met
                                  ? 'border-amber-500/45 bg-amber-950/50 text-amber-200'
                                  : 'border-rose-400/55 bg-rose-950/60 text-rose-200'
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
                        <span className="ml-1 font-black text-emerald-300/90">
                          {lang === 'ko' ? '연계 해금:' : 'Unlocks:'}
                        </span>
                        {activeDownstream.map((nextSkill) => (
                          <button
                            key={nextSkill.id}
                            type="button"
                            onClick={() => handleJumpToSkill(nextSkill)}
                            className="inline-flex items-center gap-1 rounded-sm border border-emerald-500/40 bg-emerald-950/45 px-1.5 py-0.5 font-bold text-emerald-200 transition hover:brightness-110"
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
                    <span className="font-black text-sky-300">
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
                          className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-bold dia-tabular transition hover:brightness-110 ${
                            syn.hardRank > 0
                              ? 'border-sky-400/60 bg-sky-950/60 text-sky-200'
                              : 'border-stone-600/70 bg-black/45 text-stone-300'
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
              </div>
            </div>

            <div className="flex flex-col items-end gap-1.5">
              {readOnly ? (
                offeredSkillSet.has(activeSkill.id) && onPickOfferedSkill ? (
                  <button
                    type="button"
                    onClick={() => onPickOfferedSkill(activeSkill.id)}
                    className="dia-gold-btn flex min-h-[42px] items-center gap-1.5 rounded-sm px-3.5 text-xs font-black"
                  >
                    <Sparkles size={14} aria-hidden="true" />
                    {lang === 'ko' ? '이 스킬 선택하기' : 'Pick This Skill'}
                  </button>
                ) : (
                  <span className="text-[11px] text-amber-200/80">
                    {lang === 'ko'
                      ? '좌측 카드 또는 강조된 후보 스킬을 선택하세요'
                      : 'Choose a card on the left or a highlighted skill'}
                  </span>
                )
              ) : (
                <>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!activeCheck.canInvest}
                      onClick={() => investDiaSkill(activeSkill.id, 1)}
                      className="dia-gold-btn flex min-h-[44px] items-center gap-1.5 rounded-sm px-3.5 text-xs font-black"
                    >
                      <Plus size={15} aria-hidden="true" />
                      {lang === 'ko' ? '투자 (+1)' : 'Invest (+1)'}
                    </button>
                    {activeCheck.canInvest && bulkAmount >= 2 && (
                      <button
                        type="button"
                        onClick={() => investDiaSkill(activeSkill.id, bulkAmount)}
                        title={lang === 'ko' ? '석판 Shift+클릭으로도 최대 +5 투자 가능' : 'Tip: Shift+Click a tile to invest up to +5'}
                        className="dia-gold-btn flex min-h-[44px] items-center rounded-sm px-3 text-xs font-black dia-tabular"
                      >
                        +{bulkAmount}
                      </button>
                    )}
                  </div>
                  {activeHardRank > 0 && (
                    <div className="flex items-center gap-1 pt-0.5">
                      <span className="text-[10px] font-black text-emerald-300">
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
                            className={`min-h-[28px] min-w-[28px] rounded-sm border px-1.5 text-[11px] font-black dia-tabular transition ${
                              isAssignedHere
                                ? 'border-emerald-300 bg-emerald-700 text-white'
                                : 'border-stone-600 bg-black/60 text-stone-200 hover:border-emerald-400'
                            }`}
                          >
                            {slotIdx + 1}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {activeCheck.canInvest ? (
                    <span className="hidden sm:inline text-[10px] text-stone-400">
                      {lang === 'ko' ? '석판 재클릭 +1 · Shift+클릭 +5' : 'Re-click +1 · Shift+Click +5'}
                    </span>
                  ) : (
                    <span className="text-[11px] text-rose-300">
                      {lang === 'ko' ? activeCheck.reasonKo : activeCheck.reasonEn}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
