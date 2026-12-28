import React, { useId, useMemo, useState } from 'react';
import { Crown, Flame, Repeat, ShieldAlert, Sparkles, Square, Swords } from 'lucide-react';
import {
  QuestOverlayClose,
  QuestOverlayPanel,
  overlayPrimary,
  overlaySecondary,
  overlaySection,
} from './QuestOverlayPanel';
import { DIA_ACT_BOSS_LIST, type DiaActBossId, getDiaActBossForEpisode } from '../../dia/diaActBossConfig';
import { PORTRAITS, STORY_STAGES, getStageTitle } from '../storyCampaign';
import type { QuestLang } from '../types';

const ACT_BOSS_PORTRAITS: Record<DiaActBossId, string> = {
  act1_lucian: PORTRAITS.lucian,
  act2_leviathan: PORTRAITS.leviathan,
  act3_bargast: PORTRAITS.bargast,
  act4_abyss_lucian: PORTRAITS.abyssLucian,
};

const ACT_RANGES: Array<{ act: 1 | 2 | 3 | 4; minEp: number; maxEp: number; labelKo: string; labelEn: string }> = [
  { act: 1, minEp: 1, maxEp: 10, labelKo: 'ACT 1 (1~10화)', labelEn: 'ACT 1 (EP 1–10)' },
  { act: 2, minEp: 11, maxEp: 20, labelKo: 'ACT 2 (11~20화)', labelEn: 'ACT 2 (EP 11–20)' },
  { act: 3, minEp: 21, maxEp: 30, labelKo: 'ACT 3 (21~30화)', labelEn: 'ACT 3 (EP 21–30)' },
  { act: 4, minEp: 31, maxEp: 40, labelKo: 'ACT 4 (31~40화)', labelEn: 'ACT 4 (EP 31–40)' },
];

export interface FarmAltarModalProps {
  lang: QuestLang;
  highestUnlockedStage: number;
  activeRepeatEpisode: number | null;
  repeatCount: number;
  onStartRepeatFarm: (episode: number) => void;
  onStopRepeatFarm: () => void;
  onClose: () => void;
}

export const FarmAltarModal: React.FC<FarmAltarModalProps> = ({
  lang,
  highestUnlockedStage,
  activeRepeatEpisode,
  repeatCount,
  onStartRepeatFarm,
  onStopRepeatFarm,
  onClose,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();

  const [selectedActTab, setSelectedActTab] = useState<1 | 2 | 3 | 4>(() => {
    const seedEp = activeRepeatEpisode || Math.max(1, Math.min(40, highestUnlockedStage || 1));
    return (Math.min(4, Math.max(1, Math.ceil(seedEp / 10))) as 1 | 2 | 3 | 4) || 1;
  });

  const [selectedEp, setSelectedEp] = useState<number>(() => {
    if (activeRepeatEpisode) return activeRepeatEpisode;
    return Math.max(1, Math.min(40, highestUnlockedStage || 1));
  });

  const actStages = useMemo(() => {
    const range = ACT_RANGES.find((r) => r.act === selectedActTab) || ACT_RANGES[0];
    return STORY_STAGES.filter((s) => s.episode >= range.minEp && s.episode <= range.maxEp);
  }, [selectedActTab]);

  const selectedActBoss = useMemo(() => getDiaActBossForEpisode(selectedEp, 'episode'), [selectedEp]);
  const selectedStageTitle = useMemo(() => getStageTitle(selectedEp, isKo), [selectedEp, isKo]);

  return (
    <div
      data-testid="quest-farm-altar-modal"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#241c17]/60 p-2.5 sm:p-4 font-mono"
    >
      <QuestOverlayPanel
        labelledBy={titleId}
        onDismiss={onClose}
        className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden p-3.5 sm:p-5"
      >
        <QuestOverlayClose
          testId="farm-altar-close-btn"
          onClick={onClose}
          label={isKo ? '앵벌 제단 닫기' : 'Close Farm Altar'}
        />

        {/* Header */}
        <div className="flex shrink-0 items-center gap-3 border-b border-[#ded3c7] pb-3 pr-11">
          <img
            src="/quest-assets/buildings/fac_farm_altar.webp"
            alt=""
            className="h-12 w-12 shrink-0 border border-[#9c7432]/60 bg-[#f5eee3] object-contain p-0.5"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={titleId} className="text-base font-black tracking-tight text-[#241c17] sm:text-lg">
                {isKo ? '앵벌 제단 · 에피소드 반복 사냥' : 'Farm Altar · Repeat Episode Hunt'}
              </h2>
              <span className="rounded-sm border border-[#b25b1d]/40 bg-[#faf0e6] px-1.5 py-0.5 text-[10px] font-bold text-[#8c410d]">
                {isKo ? '특별 보스 파밍' : 'ACT BOSS FARM'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#574b42]">
              {isKo
                ? '특정 에피소드나 액트 최종 보스를 선택하면 해당 스테이지 보스전만 연속으로 반복 사냥합니다.'
                : 'Pick any episode or Act Boss to continuously loop repeat runs for targeted uniques, sets, and runes.'}
            </p>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="mt-3 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-0.5">
          {/* Active Repeat Status Banner */}
          {activeRepeatEpisode !== null && (
            <div
              data-testid="farm-altar-active-banner"
              className="flex flex-wrap items-center justify-between gap-2 border border-[#a12f35]/40 bg-[#f8ebe7] p-2.5 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2 font-bold text-[#852229]">
                <Repeat className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {isKo
                    ? `현재 EP ${activeRepeatEpisode} 반복 사냥 활성화 (${repeatCount}회 완료)`
                    : `Repeat Farming EP ${activeRepeatEpisode} active (${repeatCount} clears)`}
                </span>
              </div>
              <button
                type="button"
                data-testid="farm-altar-stop-btn"
                onClick={onStopRepeatFarm}
                className={`${overlaySecondary} flex min-h-11 items-center gap-1.5 border-[#a12f35] px-3 text-xs font-bold text-[#852229]`}
              >
                <Square className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isKo ? '반복 중지' : 'Stop Repeat'}</span>
              </button>
            </div>
          )}

          {/* Section 1: 4 Major D2-Style Act Boss Targets */}
          <section data-testid="farm-altar-act-bosses" className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <h3 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#241c17]">
                <Crown className="h-4 w-4 text-[#b25b1d]" aria-hidden="true" />
                <span>{isKo ? '4대 액트 특별 보스 (앵벌 핵심 거점)' : '4 Special Act Bosses (Prime Farming)'}</span>
              </h3>
              <span className="text-[11px] font-bold text-[#8c410d]">
                {isKo ? '보스 100% 드랍 · 디아블로 II 확정 전리품' : '100% Boss Drop · Guaranteed D2 Loot'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DIA_ACT_BOSS_LIST.map((spec) => {
                const isRunningThis = activeRepeatEpisode === spec.episode;
                const tags = isKo ? spec.skillTagsKo : spec.skillTagsEn;
                const dropLabel = spec.dropProfile.guaranteedRune
                  ? isKo
                    ? `전설/세트 ${spec.dropProfile.guaranteedUniqueOrSet}+ · 룬 확정`
                    : `${spec.dropProfile.guaranteedUniqueOrSet}+ Unique/Set · Rune`
                  : isKo
                    ? `전설/세트 ${spec.dropProfile.guaranteedUniqueOrSet}+ · 반지/목걸이↑`
                    : `${spec.dropProfile.guaranteedUniqueOrSet}+ Unique/Set · Jewelry+`;

                return (
                  <div
                    key={spec.id}
                    data-testid={`farm-act-boss-card-${spec.act}`}
                    className={`${overlaySection} flex flex-col justify-between gap-2.5 p-2.5`}
                    style={{ borderColor: isRunningThis ? spec.accentColor : undefined }}
                  >
                    <div className="flex items-start gap-2.5">
                      <img
                        src={ACT_BOSS_PORTRAITS[spec.id]}
                        alt=""
                        className="h-12 w-12 shrink-0 border object-cover object-top"
                        style={{ borderColor: spec.accentColor }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="rounded-sm px-1.5 py-0.5 text-[10px] font-black text-[#faf7f0]"
                            style={{ backgroundColor: spec.accentColor }}
                          >
                            ACT {spec.act} · EP {spec.episode}
                          </span>
                          <span className="truncate text-[10px] font-bold text-[#574b42]">
                            {isKo ? spec.d2ArchetypeKo : spec.d2ArchetypeEn}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-sm font-black text-[#241c17]">
                          {isKo ? spec.nameKo : spec.nameEn}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {tags.map((t) => (
                            <span
                              key={t}
                              className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-bold text-[#574b42]"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[#ded3c7] pt-2">
                      <span className="min-w-0 truncate text-[11px] font-bold text-[#704c24]">
                        {dropLabel}
                      </span>
                      <button
                        type="button"
                        data-testid={`farm-act-boss-btn-${spec.act}`}
                        onClick={() => onStartRepeatFarm(spec.episode)}
                        className={`${overlayPrimary} flex min-h-11 shrink-0 items-center gap-1.5 px-3 text-xs font-black`}
                      >
                        <Swords className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {isRunningThis
                            ? isKo
                              ? '다시 실행'
                              : 'Restart'
                            : isKo
                              ? '반복 사냥'
                              : 'Repeat Hunt'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 2: Episode 1~40 Selector */}
          <section data-testid="farm-altar-episode-grid" className={`${overlaySection} space-y-2.5 p-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#241c17]">
                <Flame className="h-4 w-4 text-[#a12f35]" aria-hidden="true" />
                <span>{isKo ? '전체 에피소드 지정 반복 (EP 1~40)' : 'Custom Episode Repeat (EP 1–40)'}</span>
              </h3>
              <span className="text-[11px] text-[#574b42]">
                {isKo
                  ? `진행도: EP ${Math.max(1, highestUnlockedStage)}/40`
                  : `Story Progress: EP ${Math.max(1, highestUnlockedStage)}/40`}
              </span>
            </div>

            {/* Act Filter Tabs */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {ACT_RANGES.map((tab) => {
                const active = selectedActTab === tab.act;
                return (
                  <button
                    key={tab.act}
                    type="button"
                    data-testid={`farm-altar-act-tab-${tab.act}`}
                    onClick={() => setSelectedActTab(tab.act)}
                    className={`${active ? overlayPrimary : overlaySecondary} min-h-11 px-2 text-xs font-bold`}
                  >
                    {isKo ? tab.labelKo : tab.labelEn}
                  </button>
                );
              })}
            </div>

            {/* 10 Episode Tiles for Selected Act */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {actStages.map((st) => {
                const isSelected = selectedEp === st.episode;
                const actBoss = getDiaActBossForEpisode(st.episode, 'episode');
                const unlocked = st.episode <= Math.max(1, highestUnlockedStage);
                const title = getStageTitle(st.episode, isKo);

                return (
                  <button
                    key={st.episode}
                    type="button"
                    data-testid={`farm-altar-ep-${st.episode}`}
                    onClick={() => setSelectedEp(st.episode)}
                    className={`flex min-h-11 flex-col items-start justify-between gap-0.5 rounded-sm border p-2 text-left transition-colors ${
                      isSelected
                        ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                        : actBoss
                          ? 'border-[#b25b1d] bg-[#faf0e6] text-[#241c17] hover:bg-[#f3e2cf]'
                          : 'border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] hover:bg-[#efe5d8]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1 text-[11px] font-black">
                      <span>EP {st.episode}</span>
                      {actBoss ? (
                        <Crown
                          className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-[#fbbf24]' : 'text-[#b25b1d]'}`}
                          aria-hidden="true"
                        />
                      ) : unlocked ? (
                        <Sparkles
                          className={`h-3 w-3 shrink-0 ${isSelected ? 'text-[#a7f3d0]' : 'text-[#365f4d]'}`}
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                    <span
                      className={`line-clamp-1 w-full text-[10px] ${
                        isSelected ? 'text-[#e5d8cb]' : 'text-[#574b42]'
                      }`}
                    >
                      {actBoss ? (isKo ? actBoss.nameKo : actBoss.nameEn) : title}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Episode Action Bar */}
            <div className="flex flex-col gap-2 border-t border-[#ded3c7] pt-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-xs">
                <div className="flex items-center gap-1.5 font-black text-[#241c17]">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[#8c410d]" aria-hidden="true" />
                  <span className="truncate">
                    EP {selectedEp} · {selectedStageTitle}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-[#574b42]">
                  {selectedActBoss
                    ? isKo
                      ? `특별 보스: ${selectedActBoss.nameKo} (${selectedActBoss.d2ArchetypeKo})`
                      : `Special Boss: ${selectedActBoss.nameEn} (${selectedActBoss.d2ArchetypeEn})`
                    : isKo
                      ? '클리어 시 스토리 진행도에 영향 없이 전리품·룬·경험치를 획득하고 자동 재도전합니다.'
                      : 'Clears grant loot, runes & EXP and auto-restart without altering story progression.'}
                </div>
              </div>
              <button
                type="button"
                data-testid="farm-altar-start-episode-btn"
                onClick={() => onStartRepeatFarm(selectedEp)}
                className={`${overlayPrimary} flex min-h-12 shrink-0 items-center justify-center gap-1.5 px-4 text-xs font-black`}
              >
                <Repeat className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isKo ? `EP ${selectedEp} 반복 사냥 시작` : `Start EP ${selectedEp} Repeat`}
                </span>
              </button>
            </div>
          </section>
        </div>
      </QuestOverlayPanel>
    </div>
  );
};
