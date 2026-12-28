import React, { useMemo, useState } from 'react';
import { Coins, Compass, Flame, Hammer, RefreshCw, Shield, Sparkles, Swords, Users } from 'lucide-react';
import {
  claimDiaQuestReward,
  DIA_STASH_CAPACITY,
  equipDiaMercItem,
  estimateDiaTotalRepairGold,
  gambleDiaItem,
  getDiaGambleCost,
  hireDiaMercenary,
  repairDiaEquipmentAll,
  reviveDiaMercenary,
  toggleDiaTerrorZone,
  triggerDiaEndgameEncounter,
  unequipDiaMercItem,
  useCharsiImbueQuest,
  useLarzukSocketQuest,
  type DiaGambleCategory,
  type DiaMercSlot,
  type DiaRpgProfile,
} from './diaRpgState';
import {
  DIA_ACT_QUESTS,
  DIA_ENDGAME_ENCOUNTERS,
  DIA_MERC_TEMPLATE_MAP,
  DIA_MERCENARY_TEMPLATES,
  getCurrentTerrorZone,
} from './diaD2MercenaryAndWorld';

interface DiaTownTabProps {
  profile: DiaRpgProfile;
  liveGold: number;
  lang: 'ko' | 'en';
  onFeedback: (msg: string) => void;
}

export const DiaMercenaryTab: React.FC<DiaTownTabProps> = ({
  profile,
  liveGold,
  lang,
  onFeedback,
}) => {
  const ko = lang === 'ko';
  const merc = profile.mercenary;
  const tpl = merc ? DIA_MERC_TEMPLATE_MAP[merc.templateId] : null;
  const reviveCost = Math.min(50000, Math.max(500, profile.level * 150));

  const equipCandidates = useMemo(
    () =>
      profile.inventory
        .map((it, idx) => ({ it, idx }))
        .filter(({ it }) => it.itemCategory === 'equip' && (it.slot === 'weapon' || it.slot === 'helm' || it.slot === 'armor')),
    [profile.inventory],
  );

  const show = (res: { msgKo: string; msgEn: string }) => {
    onFeedback(ko ? res.msgKo : res.msgEn);
  };

  return (
    <div className="space-y-3 text-[#241c17]">
      {/* Active Hired Mercenary Card */}
      <div className="dia-paper-inset rounded-sm p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-black">
            <Users size={15} color="#a12f35" />
            <span>{ko ? '동행 용병 (Mercenary · 에테리얼 내구도 무제한)' : 'Active Mercenary (Ethereal Gear Never Breaks)'}</span>
          </div>
          <span className="flex items-center gap-1 text-xs font-black text-[#704c24] dia-tabular">
            <Coins size={13} />
            <span>{liveGold.toLocaleString()} G</span>
          </span>
        </div>

        {merc && tpl ? (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#c5942c] bg-[#fbf2dc] p-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="dia-d2-icon-well h-12 w-12 shrink-0 overflow-hidden">
                  <img src={tpl.iconUrl} alt="" className="h-full w-full object-contain" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#241c17]">
                    <span className="truncate">{ko ? tpl.nameKo : tpl.nameEn}</span>
                    <span
                      className={`rounded-sm px-1.5 py-0.5 text-[10px] font-black ${
                        merc.alive ? 'bg-[#15803d] text-[#faf7f0]' : 'bg-[#a12f35] text-[#faf7f0]'
                      }`}
                    >
                      {merc.alive ? (ko ? '출격 중' : 'Alive') : ko ? '사망' : 'Dead'}
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-[#704c24]">
                    {ko ? `오라: ${tpl.auraNameKo}` : `Aura: ${tpl.auraNameEn}`}
                  </div>
                </div>
              </div>

              {!merc.alive && (
                <button
                  type="button"
                  onClick={() => show(reviveDiaMercenary())}
                  className="dia-crimson-btn min-h-[44px] px-3 text-xs font-black"
                >
                  {ko ? `용병 부활 (${reviveCost.toLocaleString()} G)` : `Revive (${reviveCost.toLocaleString()} G)`}
                </button>
              )}
            </div>

            {/* 3 Mercenary Gear Slots (Weapon / Helm / Armor) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {(
                [
                  { slot: 'weapon' as DiaMercSlot, labelKo: '용병 무기 (통찰/무한)', labelEn: 'Merc Weapon' },
                  { slot: 'helm' as DiaMercSlot, labelKo: '용병 투구 (안다리엘 등)', labelEn: 'Merc Helm' },
                  { slot: 'armor' as DiaMercSlot, labelKo: '용병 갑옷 (인내/배신 등)', labelEn: 'Merc Armor' },
                ] as const
              ).map(({ slot, labelKo, labelEn }) => {
                const eq = merc.equipment[slot];
                return (
                  <div
                    key={slot}
                    className="flex items-center justify-between gap-2 rounded-sm border border-[#cfc3b5] bg-[#faf7f0] p-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="dia-d2-icon-well h-9 w-9 shrink-0">
                        {eq?.iconUrl ? (
                          <img src={eq.iconUrl} alt="" className="dia-d2-icon-img" />
                        ) : (
                          <Shield size={14} color="#95877a" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-[#6b6058]">{ko ? labelKo : labelEn}</div>
                        <div className="truncate text-xs font-black text-[#241c17]">
                          {eq ? (ko ? eq.nameKo : eq.nameEn) : ko ? '미장착' : 'Empty'}
                        </div>
                      </div>
                    </div>
                    {eq && (
                      <button
                        type="button"
                        onClick={() => unequipDiaMercItem(slot)}
                        className="dia-paper-btn min-h-[44px] min-w-[48px] shrink-0 px-2.5 text-xs font-black"
                      >
                        {ko ? '해제' : 'Take'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Quick-Equip Bag Gear onto Mercenary */}
            <div className="rounded-sm border border-[#ded3c7] bg-[#faf7f0] p-2.5 space-y-1.5">
              <div className="text-[11px] font-black text-[#704c24]">
                {ko
                  ? '가방 장비를 용병에게 즉시 장착 (Act 2 용병 무기: 폴암/창)'
                  : 'Equip Bag Gear on Mercenary (Act 2 Weapon: Polearm/Spear)'}
              </div>
              {equipCandidates.length === 0 ? (
                <div className="text-[11px] text-[#6b6058]">
                  {ko ? '가방에 장착 가능한 무기·투구·갑옷이 없습니다.' : 'No weapon, helm, or armor in bag.'}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-[140px] overflow-y-auto">
                  {equipCandidates.map(({ it, idx }) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => show(equipDiaMercItem(idx, it.slot as DiaMercSlot))}
                      className="dia-paper-btn flex min-h-[44px] items-center gap-1.5 px-3 text-xs font-black"
                    >
                      <span className="truncate max-w-[160px]">{ko ? it.nameKo : it.nameEn}</span>
                      <span className="text-[#a12f35]">{ko ? '장착' : 'Equip'}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-sm border border-dashed border-[#cfc3b5] bg-[#faf7f0] p-4 text-center text-xs font-bold text-[#6b6058]">
            {ko
              ? '현재 고용된 용병이 없습니다. 아래에서 Act 1~5 정예 용병을 고용해 전장에 함께 출격시키세요!'
              : 'No mercenary hired yet. Recruit an Act 1–5 mercenary below to fight alongside you!'}
          </div>
        )}
      </div>

      {/* Hireable Act 1/2/3/5 Mercenary Roster */}
      <div className="dia-paper-inset rounded-sm p-3 space-y-2">
        <div className="text-xs font-black text-[#241c17]">
          {ko ? '디아블로 II 정통 용병 고용소 (Act 1 · 2 · 3 · 5)' : 'Diablo II Mercenary Guild (Act 1, 2, 3, 5)'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {DIA_MERCENARY_TEMPLATES.map((t) => {
            const isActive = merc?.templateId === t.id;
            return (
              <div
                key={t.id}
                className={`flex flex-col justify-between gap-2 rounded-sm border p-2.5 ${
                  isActive ? 'border-[#a12f35] bg-[#fbf2dc]' : 'border-[#cfc3b5] bg-[#faf7f0]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="dia-d2-icon-well h-11 w-11 shrink-0 overflow-hidden">
                    <img src={t.iconUrl} alt="" className="h-full w-full object-contain" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black text-[#241c17]">
                      Act {t.act} · {ko ? t.nameKo : t.nameEn}
                    </div>
                    <div className="text-[11px] font-bold text-[#704c24]">
                      {ko ? t.auraNameKo : t.auraNameEn}
                    </div>
                    <div className="text-[10px] text-[#574b42]">{ko ? t.roleKo : t.roleEn}</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isActive}
                  onClick={() => show(hireDiaMercenary(t.id))}
                  className={`min-h-[44px] w-full px-3 text-xs font-black ${
                    isActive ? 'dia-paper-btn opacity-60' : 'dia-crimson-btn'
                  }`}
                >
                  {isActive
                    ? ko ? '현재 동행 중' : 'Currently Active'
                    : ko ? `고용하기 (${t.hireGold.toLocaleString()} G)` : `Hire (${t.hireGold.toLocaleString()} G)`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const DiaTownServicesTab: React.FC<DiaTownTabProps> = ({
  profile,
  liveGold,
  lang,
  onFeedback,
}) => {
  const ko = lang === 'ko';
  const [section, setSection] = useState<'gamble' | 'quests' | 'endgame'>('gamble');
  const tz = getCurrentTerrorZone();
  const repairCost = estimateDiaTotalRepairGold(profile);

  const show = (res: { msgKo: string; msgEn: string }) => {
    onFeedback(ko ? res.msgKo : res.msgEn);
  };

  const larzukCandidates = useMemo(
    () =>
      profile.inventory.filter(
        (it) =>
          it.itemCategory === 'equip' &&
          (it.maxSockets || 0) === 0 &&
          !['amulet', 'ring1', 'ring2', 'gloves', 'belt', 'boots'].includes(it.slot),
      ),
    [profile.inventory],
  );

  const charsiCandidates = useMemo(
    () =>
      profile.inventory.filter(
        (it) =>
          it.itemCategory === 'equip' &&
          (it.rarity === 'low' || it.rarity === 'normal' || it.rarity === 'superior'),
      ),
    [profile.inventory],
  );

  const gambleCategories: Array<{ id: DiaGambleCategory; ko: string; en: string }> = [
    { id: 'circlet', ko: '서클릿/티아라', en: 'Circlet' },
    { id: 'amulet', ko: '목걸이 (Amulet)', en: 'Amulet' },
    { id: 'ring', ko: '반지 (Ring)', en: 'Ring' },
    { id: 'weapon', ko: '무기 (Weapon)', en: 'Weapon' },
    { id: 'armor', ko: '갑옷 (Armor)', en: 'Armor' },
    { id: 'gloves', ko: '장갑 (Gloves)', en: 'Gloves' },
    { id: 'belt', ko: '벨트 (Belt)', en: 'Belt' },
    { id: 'boots', ko: '부츠 (Boots)', en: 'Boots' },
  ];

  return (
    <div className="space-y-3 text-[#241c17]">
      {/* Section Switcher + Gold */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-3 gap-1.5 flex-1 min-w-[240px]">
          {(
            [
              { id: 'gamble', ko: '도박 · 수리', en: 'Gamble & Repair', icon: Coins },
              { id: 'quests', ko: '액트 퀘스트', en: 'Act Quests', icon: Hammer },
              { id: 'endgame', ko: '공포영역·우버', en: 'TZ & Ubers', icon: Flame },
            ] as const
          ).map((s) => {
            const Icon = s.icon;
            const active = section === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                className={`flex min-h-[44px] items-center justify-center gap-1 rounded-sm border px-2 text-xs font-black transition ${
                  active
                    ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                    : 'border-[#cfc3b5] bg-[#f5eee3] text-[#241c17]'
                }`}
              >
                <Icon size={13} />
                <span className="truncate">{ko ? s.ko : s.en}</span>
              </button>
            );
          })}
        </div>
        <span className="flex items-center gap-1 text-xs font-black text-[#704c24] dia-tabular px-1">
          <Coins size={13} />
          <span>{liveGold.toLocaleString()} G</span>
        </span>
      </div>

      {/* SECTION 1: GHEED GAMBLING & ANVIL REPAIR */}
      {section === 'gamble' && (
        <div className="space-y-3">
          {/* Anvil Full Repair */}
          <div className="dia-paper-inset rounded-sm p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-black">
                {ko ? '대장장이 찰시/라주크 장비 전체 수리' : 'Blacksmith Equipment Repair'}
              </div>
              <div className="text-[11px] font-bold text-[#6b6058]">
                {ko
                  ? '전투 중 마모된 비-에테리얼 장비 내구도를 100% 복구합니다.'
                  : 'Restores 100% durability to damaged non-Ethereal equipped gear.'}
              </div>
            </div>
            <button
              type="button"
              disabled={repairCost <= 0}
              onClick={() => show(repairDiaEquipmentAll())}
              className="dia-crimson-btn min-h-[44px] px-3 text-xs font-black"
            >
              {repairCost > 0
                ? ko ? `전체 수리 (${repairCost.toLocaleString()} G)` : `Repair All (${repairCost.toLocaleString()} G)`
                : ko ? '내구도 최상 (수리 불필요)' : 'All Gear Full'}
            </button>
          </div>

          {/* Gheed Gambling */}
          <div className="dia-paper-inset rounded-sm p-3 space-y-2">
            <div>
              <div className="text-xs font-black">
                {ko
                  ? `기드(Gheed)의 도박 — 현재 캐릭터 레벨(Lv.${profile.level}) 기준 ilvl ${Math.max(1, profile.level - 5)}~${Math.min(99, profile.level + 4)} 추첨`
                  : `Gheed's Gambling — Rolls ilvl ${Math.max(1, profile.level - 5)}–${Math.min(99, profile.level + 4)} at Lv.${profile.level}`}
              </div>
              <div className="text-[11px] font-bold text-[#6b6058]">
                {ko
                  ? '유니크·세트·고급 레어(+2 스킬 서클릿, 패캐 반지·목걸이)를 골드로 뽑아보세요!'
                  : 'Roll Magic, Rare, Set & Unique gear directly with Gold!'}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {gambleCategories.map((cat) => {
                const cost = getDiaGambleCost(cat.id, profile.level);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => show(gambleDiaItem(cat.id))}
                    className="dia-paper-btn flex min-h-[46px] flex-col items-center justify-center p-2 text-center"
                  >
                    <span className="text-xs font-black text-[#241c17]">{ko ? cat.ko : cat.en}</span>
                    <span className="text-[10px] font-black text-[#704c24] dia-tabular">
                      {cost.toLocaleString()} G
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: ACT QUEST PERMANENT REWARDS & LARZUK / CHARSI */}
      {section === 'quests' && (
        <div className="space-y-3">
          {/* Larzuk & Charsi Services */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="dia-paper-inset rounded-sm p-3 space-y-1.5">
              <div className="text-xs font-black text-[#a12f35]">
                {ko
                  ? `라주크 소켓 뚫기 (잔여 ${profile.larzukSocketsRemaining ?? 1}회)`
                  : `Larzuk Socket Quest (${profile.larzukSocketsRemaining ?? 1} left)`}
              </div>
              <div className="text-[10px] font-bold text-[#574b42]">
                {ko
                  ? '흰색 장비는 최대 소켓(ilvl 상한), 매직 1~2홈, 유니크/레어 1홈 확정 부여!'
                  : 'Normal gets max sockets; Magic gets 1-2; Rare/Unique gets 1.'}
              </div>
              <div className="flex flex-wrap gap-1 max-h-[110px] overflow-y-auto">
                {larzukCandidates.length === 0 ? (
                  <span className="text-[11px] text-[#6b6058]">
                    {ko ? '소켓 없는 가방 장비 없음' : 'No unsocketed bag items'}
                  </span>
                ) : (
                  larzukCandidates.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      disabled={(profile.larzukSocketsRemaining ?? 1) <= 0}
                      onClick={() => show(useLarzukSocketQuest(it.id))}
                      className="dia-paper-btn min-h-[44px] px-3 text-xs font-black"
                    >
                      {ko ? it.nameKo : it.nameEn}
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="dia-paper-inset rounded-sm p-3 space-y-1.5">
              <div className="text-xs font-black text-[#704c24]">
                {ko
                  ? `찰시 마법부여 Imbue (잔여 ${profile.charsiImbueRemaining ?? 1}회)`
                  : `Charsi Imbue Quest (${profile.charsiImbueRemaining ?? 1} left)`}
              </div>
              <div className="text-[10px] font-bold text-[#574b42]">
                {ko
                  ? '일반(흰색) 장비를 현재 레벨+4 등급의 고품격 레어 아이템으로 변환합니다.'
                  : 'Transforms a Normal white item into a high-ilvl Rare.'}
              </div>
              <div className="flex flex-wrap gap-1 max-h-[110px] overflow-y-auto">
                {charsiCandidates.length === 0 ? (
                  <span className="text-[11px] text-[#6b6058]">
                    {ko ? '가방에 일반(흰색) 장비 없음' : 'No Normal white items'}
                  </span>
                ) : (
                  charsiCandidates.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      disabled={(profile.charsiImbueRemaining ?? 1) <= 0}
                      onClick={() => show(useCharsiImbueQuest(it.id))}
                      className="dia-paper-btn min-h-[44px] px-3 text-xs font-black"
                    >
                      {ko ? it.nameKo : it.nameEn}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* 6 Act Quests */}
          <div className="dia-paper-inset rounded-sm p-3 space-y-2">
            <div className="text-xs font-black">
              {ko
                ? '디아블로 II 6대 영구 보상 퀘스트 (노말/악몽/지옥 난이도별 각 1회, 최대 3회)'
                : '6 Permanent D2 Quest Rewards (1x per Normal / Nightmare / Hell)'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DIA_ACT_QUESTS.map((q) => {
                const clears = profile.questsCompleted?.[q.id] || 0;
                const maxAvail = Math.min(3, 1 + Math.max(0, profile.reincarnation || 0));
                const canClaim = clears < maxAvail && profile.level >= q.reqLevel;
                return (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-2 rounded-sm border border-[#cfc3b5] bg-[#faf7f0] p-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#241c17]">
                        Act {q.act} · {ko ? q.nameKo : q.nameEn} ({clears}/3)
                      </div>
                      <div className="text-[11px] font-bold text-[#15803d]">
                        {ko ? q.rewardKo : q.rewardEn}
                      </div>
                      <div className="text-[10px] text-[#6b6058]">
                        {ko ? `${q.npcKo} · Lv.${q.reqLevel}` : `${q.npcEn} · Lv.${q.reqLevel}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canClaim}
                      onClick={() => show(claimDiaQuestReward(q.id))}
                      className={`min-h-[44px] shrink-0 px-3 text-xs font-black ${
                        canClaim ? 'dia-crimson-btn' : 'dia-paper-btn opacity-60'
                      }`}
                    >
                      {clears >= maxAvail
                        ? ko ? '수령 완료' : 'Claimed'
                        : profile.level < q.reqLevel
                          ? `Lv.${q.reqLevel}`
                          : ko ? '보상 수령' : 'Claim'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: TERROR ZONES & PANDEMONIUM UBERS / COW LEVEL */}
      {section === 'endgame' && (
        <div className="space-y-3">
          {/* Active Hourly Terror Zone */}
          <div className="dia-paper-inset rounded-sm p-3 flex flex-wrap items-center justify-between gap-2 border-[#a12f35]/50">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-black text-[#a12f35]">
                <Compass size={15} />
                <span>
                  {ko
                    ? `금시간 공포의 영역 (Terror Zone): ${tz.nameKo}`
                    : `Hourly Terror Zone: ${tz.nameEn}`}
                </span>
              </div>
              <div className="text-[11px] font-bold text-[#574b42]">
                {ko ? `${tz.sunderBonusNoteKo} · MF +${tz.bonusMf}%` : `${tz.sunderBonusNoteEn} · +${tz.bonusMf}% MF`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => show(toggleDiaTerrorZone())}
              className={`min-h-[44px] px-3 text-xs font-black ${
                profile.terrorZoneEnabled ? 'dia-crimson-btn' : 'dia-paper-btn'
              }`}
            >
              {profile.terrorZoneEnabled
                ? ko ? '공포의 영역 활성 (ON)' : 'Terror Zone ON'
                : ko ? '공포의 영역 켜기 (OFF)' : 'Enable Terror Zone'}
            </button>
          </div>

          {/* Cow Level / Diablo Clone / Uber Tristram */}
          <div className="dia-paper-inset rounded-sm p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-black">
              <Swords size={15} color="#a12f35" />
              <span>
                {ko ? '엔드게임 특수 던전 (비밀의 젖소 방 · 디아블로 클론 · 우버 트리스트람)' : 'Endgame Portals (Cow Level · Diablo Clone · Uber Tristram)'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {DIA_ENDGAME_ENCOUNTERS.map((enc) => (
                <div
                  key={enc.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#c5942c] bg-[#fbf2dc] p-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black text-[#7c4a0d]">
                      {ko ? enc.nameKo : enc.nameEn} (Lv.{enc.reqLevel}+)
                    </div>
                    <div className="text-[11px] font-bold text-[#574b42]">
                      {ko ? enc.descKo : enc.descEn}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={profile.level < enc.reqLevel}
                    onClick={() => show(triggerDiaEndgameEncounter(enc.id))}
                    className="dia-crimson-btn min-h-[44px] shrink-0 px-3 text-xs font-black"
                  >
                    {ko
                      ? `토벌 출격 (${enc.goldCost.toLocaleString()} G)`
                      : `Enter (${enc.goldCost.toLocaleString()} G)`}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
