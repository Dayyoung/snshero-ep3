import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Award, Bell, BookOpen, Bot, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Compass, ExternalLink, Globe, Info, Lock, Map as MapIcon, MessageCircle, Music, Pencil, Play, RotateCcw, Settings, Sparkles, Trash2, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import { getStoryEpisodeEncounter } from '../../hearthstone/storyEncounterData';
import { getDiaTestSpeedMult } from '../../dia/diaRpgState';
import type { QuestUIStrings } from '../i18n';
import {
  EQUIP_BASE_TEMPLATES,
  EQUIP_SLOT_LABELS,
  QUEST_ACTIVE_SKILLS,
  QUEST_PASSIVE_SKILLS,
  QUEST_RUNES,
  formatStatLabel,
} from '../rpgData';
import {
  RELIC_BY_CODE,
  RELIC_BY_EPISODE,
  STORY_CHAPTERS,
  STORY_CHRONICLES,
  STORY_RELICS,
  computeRelicBonuses,
  getStageBadgeUrl,
  getStageTitle,
  getStoryStage,
} from '../storyCampaign';
import { getStorybookEntries } from '../storyNarrative';
import { formatSiegeCountdown } from '../worldSiege';
import type { ChoicePrompt, HudSnapshot, QuestEquipItem, QuestLang, StageClearBanner, StoryChronicleDef } from '../types';
import type { TownManagementState } from '../townManagement';
import { KingsmarchMapOverlay } from './KingsmarchMapOverlay';
import {
  NOVEL_JOURNEY_ROUTE_IDS,
  NOVEL_MAP_LANDMARKS,
  NOVEL_MAP_ZONES,
} from '../novelWorldMapData';
import {
  UNIFIED_OCEAN_COLOR,
  UNIFIED_OCEAN_FOAM,
  UNIFIED_OCEAN_SHADOW,
  UNIFIED_OCEAN_WAVE_MID,
  buildWorldMapWaveSpots,
} from '../oceanTheme';
import { QuestNpcBust, QuestSpriteIcon } from './QuestSpriteIcon';
import { QuestOverlayClose, QuestOverlayPanel, overlayFocus, overlayPrimary, overlaySecondary, overlaySection, overlaySelected } from './QuestOverlayPanel';
import { getDiaViewMode, setDiaViewMode, subscribeDiaViewMode, type DiaViewMode } from '../../dia/diaViewMode';
import { getDiaChronicleDiscoveredSet, subscribeDiaRpg } from '../../dia/diaRpgState';
import { DIA_D2_RUNES } from '../../dia/diaD2ConsumablesAndRunes';
import { ALL_DIA_SET_PIECES, DIA_D2_RUNEWORDS, DIA_D2_SETS, DIA_D2_UNIQUES } from '../../dia/diaD2UniquesSetsRunewords';
import { DIA_D2_BASE_MAP, type DiaItemStats } from '../../dia/diaItemsData';

const AUTO_CHOICE_MS = 2200;
const AUTO_NPC_LINE_MS = 1400;
const AUTO_STAGE_CLEAR_MS = 2000;

interface ChoicePopupModalProps {
  lang: QuestLang;
  strings: QuestUIStrings;
  choice: ChoicePrompt;
  autoPlay: boolean;
  onSelect: (optionId: string) => void;
}

export const ChoicePopupModal: React.FC<ChoicePopupModalProps> = ({
  lang,
  strings,
  choice,
  autoPlay,
  onSelect,
}) => {
  const titleId = useId();
  const autoSelectable = autoPlay && choice.options.length > 0;
  const [remainMs, setRemainMs] = useState<number>(AUTO_CHOICE_MS);
  const onSelectRef = useRef(onSelect);
  const optionsRef = useRef(choice.options);
  const pickedRef = useRef(false);

  onSelectRef.current = onSelect;
  optionsRef.current = choice.options;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      const opts = optionsRef.current;
      const rec = opts.find((o) => o.recommended) || opts[0];
      onSelectRef.current(rec?.id || 'close');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    pickedRef.current = false;
    setRemainMs(AUTO_CHOICE_MS);
    if (!autoSelectable) return;

    let elapsed = 0;
    let lastTick = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (document.hidden) {
        lastTick = now;
        return;
      }
      elapsed += (now - lastTick) * getDiaTestSpeedMult();
      lastTick = now;
      const left = Math.max(0, AUTO_CHOICE_MS - elapsed);
      setRemainMs(left);
      if (left <= 0 && !pickedRef.current) {
        pickedRef.current = true;
        window.clearInterval(timer);
        const opts = optionsRef.current;
        const rec = opts.find((o) => o.recommended) || opts[0];
        if (rec) {
          onSelectRef.current(rec.id);
        }
      }
    }, 80);

    return () => window.clearInterval(timer);
  }, [autoSelectable, choice.id]);

  const title = lang === 'ko' ? choice.titleKo : choice.titleEn;
  const subtitle = lang === 'ko' ? choice.subtitleKo : choice.subtitleEn;
  const portrait = choice.portraitImageUrl || choice.portraitSprite;
  const autoSec = Math.max(1, Math.ceil(remainMs / 1000));
  const autoPct = Math.max(0, Math.min(100, (remainMs / AUTO_CHOICE_MS) * 100));
  const recommendedOption = choice.options.find((option) => option.recommended);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-3 sm:p-5"
      data-testid="quest-choice-modal"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="bq-parchment-sheet relative max-h-[86dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-sm p-4 sm:p-6"
      >
        <button
          type="button"
          data-testid="quest-choice-close"
          onClick={() => onSelect(recommendedOption?.id || choice.options[0]?.id || 'close')}
          aria-label={strings.close}
          className="bq-close-btn absolute top-2.5 right-2.5 z-10"
        >
          <X className="h-5 w-5 stroke-[3]" aria-hidden="true" />
        </button>
        <div className="mb-3 border-b-2 border-[#b5ad94] pb-2.5 pr-12 text-center">
          <div className="flex items-center justify-center gap-2">
            {portrait && (
              <div className="bq-stone-slot flex h-10 w-10 items-center justify-center p-1">
                <QuestSpriteIcon sprite={portrait} className="h-7 w-7" />
              </div>
            )}
            <h2 id={titleId} className="bq-text-gold text-lg font-extrabold sm:text-2xl">{title}</h2>
          </div>
          <p className="mt-1 text-xs font-semibold leading-relaxed text-[#3d372d]">{subtitle}</p>
        </div>

        {autoSelectable && (
          <div data-testid="quest-auto-pick-timer" className="mb-3 px-1">
            <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
              <span className="flex items-center gap-1 text-[#15623f]">
                <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                {strings.autoPickingIn.replace('{s}', String(autoSec))}
              </span>
              <span className="tabular-nums text-[#15623f]">{(remainMs / 1000).toFixed(1)}s</span>
            </div>
            <div className="h-2 overflow-hidden rounded border border-[#231e19] bg-[#b8b099]">
              <div
                className="h-full bg-[#1f8a5b] transition-[width] duration-100 motion-reduce:transition-none"
                style={{ width: `${autoPct}%` }}
              />
            </div>
          </div>
        )}

        <div
          className={`grid gap-2.5 ${
            choice.options.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          {choice.options.map((opt) => {
            const badge = lang === 'ko' ? opt.badgeKo : opt.badgeEn;
            const optTitle = lang === 'ko' ? opt.titleKo : opt.titleEn;
            const optDesc = lang === 'ko' ? opt.descKo : opt.descEn;
            const isRec = Boolean(opt.recommended && autoSelectable);
            const skillIconUrl = opt.id.startsWith('active:')
              ? QUEST_ACTIVE_SKILLS.find((s) => s.id === opt.id.slice('active:'.length))?.iconUrl
              : opt.id.startsWith('passive:')
                ? QUEST_PASSIVE_SKILLS.find((s) => s.id === opt.id.slice('passive:'.length))?.iconUrl
                : undefined;

            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`quest-choice-opt-${opt.id}`}
                onClick={() => onSelect(opt.id)}
                className={`flex min-h-[64px] w-full cursor-pointer items-center gap-3 p-3 text-left transition active:translate-y-0.5 sm:flex-col sm:items-stretch ${
                  isRec ? 'bq-row-active' : 'bq-row'
                }`}
              >
                <div className="bq-stone-slot flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden p-1">
                  {skillIconUrl ? (
                    <img src={skillIconUrl} alt={optTitle} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  ) : opt.sprite ? (
                    <QuestSpriteIcon sprite={opt.sprite} className="h-8 w-8" />
                  ) : (
                    <Sparkles className="h-6 w-6 text-amber-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-[#524c3e] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#f7f2e3]">
                      {badge}
                    </span>
                    {isRec && (
                      <span className="rounded border border-[#231e19] bg-[#1f8a5b] px-1.5 py-0.5 text-[9px] font-black text-white">
                        {strings.recommended}
                      </span>
                    )}
                  </div>
                  <div className="bq-text-gold mt-1 text-sm font-extrabold">{optTitle}</div>
                  <div className="mt-0.5 text-[11px] font-medium leading-snug text-[#2f2a22]">
                    {optDesc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface NpcDialogueOverlayProps {
  lang: QuestLang;
  strings: QuestUIStrings;
  choice: ChoicePrompt;
  autoPlay: boolean;
  onSelect: (optionId: string) => void;
}

export const NpcDialogueOverlay: React.FC<NpcDialogueOverlayProps> = ({
  lang,
  strings,
  choice,
  autoPlay,
  onSelect,
}) => {
  const [remainMs, setRemainMs] = useState<number>(AUTO_NPC_LINE_MS);
  const onSelectRef = useRef(onSelect);
  const pickedRef = useRef(false);

  onSelectRef.current = onSelect;

  useEffect(() => {
    pickedRef.current = false;
    setRemainMs(AUTO_NPC_LINE_MS);
    if (!autoPlay) return;

    let elapsed = 0;
    let lastTick = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (document.hidden) {
        lastTick = now;
        return;
      }
      elapsed += (now - lastTick) * getDiaTestSpeedMult();
      lastTick = now;
      const left = Math.max(0, AUTO_NPC_LINE_MS - elapsed);
      setRemainMs(left);
      if (left <= 0 && !pickedRef.current) {
        pickedRef.current = true;
        window.clearInterval(timer);
        onSelectRef.current('next');
      }
    }, 80);

    return () => window.clearInterval(timer);
  }, [autoPlay, choice.id]);

  const speaker = lang === 'ko' ? choice.titleKo : choice.titleEn;
  const line = lang === 'ko' ? choice.subtitleKo : choice.subtitleEn;
  const nextOpt = choice.options.find((o) => o.id === 'next');
  const nextLabel = nextOpt ? (lang === 'ko' ? nextOpt.titleKo : nextOpt.titleEn) : strings.nextLine;
  const autoSec = Math.max(1, Math.ceil(remainMs / 1000));
  const autoPct = Math.max(0, Math.min(100, (remainMs / AUTO_NPC_LINE_MS) * 100));

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-2.5 pb-[calc(env(safe-area-inset-bottom,0px)+10px)] pt-14 sm:px-6 sm:pb-5"
      data-testid="quest-npc-dialog"
    >
      <div className="pointer-events-auto relative w-full max-w-2xl">
        {/* SNSHero Upper-Body Portrait Bust overlapping top-left corner of the parchment dialogue box */}
        <div
          data-testid="quest-npc-bust"
          className="bq-npc-bust-frame bq-npc-bob absolute -top-[56px] left-3 z-10 h-[92px] w-[92px] overflow-hidden sm:-top-[74px] sm:left-5 sm:h-[118px] sm:w-[118px]"
        >
          <QuestNpcBust
            sprite={choice.portraitSprite || 'sorcerer'}
            imageUrl={choice.portraitImageUrl}
            title={speaker}
          />
        </div>

        {/* Bottom RPG Parchment Dialogue Box */}
        <div className="bq-parchment-sheet relative rounded-sm p-3 sm:p-4">
          <div className="flex min-h-[44px] items-center justify-between gap-2 pl-[98px] sm:pl-[132px]">
            <div className="flex min-w-0 items-center gap-2">
              <div className="bq-stone-hud flex min-w-0 items-center gap-1.5 px-2.5 py-1">
                <span
                  data-testid="quest-npc-speaker"
                  className="bq-text-gold text-xs font-extrabold leading-tight break-words sm:text-sm"
                >
                  {speaker}
                </span>
              </div>
              {choice.npcLineIndex !== undefined && choice.npcLineTotal !== undefined && (
                <span
                  data-testid="quest-npc-progress"
                  className="shrink-0 rounded border border-[#8f8468] bg-[#dfd8c2] px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[#3d372d]"
                >
                  {choice.npcLineIndex}/{choice.npcLineTotal}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelect('close')}
              data-testid="quest-npc-close"
              aria-label={strings.close}
              className="bq-close-btn shrink-0"
            >
              <X className="h-5 w-5 stroke-[3]" aria-hidden="true" />
            </button>
          </div>

          <div
            data-testid="quest-npc-line"
            onClick={() => onSelect('next')}
            className="mt-2.5 min-h-[68px] cursor-pointer rounded border border-[#b5ad94] bg-[#ded7c1]/75 px-3 py-2.5 sm:min-h-[76px] sm:px-4 sm:py-3"
          >
            <p className="text-sm font-bold leading-relaxed text-[#231f1a] sm:text-base">{line}</p>
          </div>

          {autoPlay && (
            <div data-testid="quest-auto-pick-timer" className="mt-2.5 px-0.5">
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                <span className="flex items-center gap-1 text-[#15623f]">
                  <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                  {strings.autoPickingIn.replace('{s}', String(autoSec))}
                </span>
                <span className="tabular-nums text-[#15623f]">{(remainMs / 1000).toFixed(1)}s</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded border border-[#231e19] bg-[#b8b099]">
                <div
                  className="h-full bg-[#1f8a5b] transition-[width] duration-100 motion-reduce:transition-none"
                  style={{ width: `${autoPct}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-2.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onSelect('next')}
              data-testid="quest-npc-next"
              className="bq-btn-red flex min-h-[44px] flex-1 items-center justify-center gap-1 px-3.5 py-2 text-xs font-extrabold sm:min-w-[140px] sm:flex-initial sm:text-sm"
            >
              <span>{nextLabel}</span>
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onSelect('wave')}
              data-testid="quest-npc-wave"
              className="bq-btn-stone flex min-h-[44px] items-center justify-center gap-1 px-3 py-2 text-xs font-extrabold sm:px-3.5"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{strings.wave}</span>
            </button>
            <button
              type="button"
              onClick={() => onSelect('close')}
              data-testid="quest-npc-close-btn"
              className="bq-btn-stone flex min-h-[44px] items-center justify-center px-3 py-2 text-xs font-extrabold sm:px-3.5"
            >
              <span>{strings.close}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface RelicsModalProps {
  lang: QuestLang;
  strings: QuestUIStrings;
  hud: HudSnapshot;
  onClose: () => void;
}

type ChronicleCategory = 'all' | 'unique' | 'set' | 'rune' | 'runeword';

function formatDiaStatLine(stats: DiaItemStats | undefined, isKo: boolean): string {
  if (!stats) return '';
  const parts: string[] = [];
  if (stats.allSkills) parts.push(`${isKo ? '모든 스킬' : 'All Skills'} +${stats.allSkills}`);
  if (stats.atk) parts.push(`${isKo ? '공격력' : 'ATK'} +${stats.atk}`);
  if (stats.rangedAtk) parts.push(`${isKo ? '원거리' : 'Ranged'} +${stats.rangedAtk}`);
  if (stats.edPct) parts.push(`${isKo ? '피해' : 'ED'} +${stats.edPct}%`);
  if (stats.spellPct) parts.push(`${isKo ? '주문력' : 'Spell'} +${stats.spellPct}%`);
  if (stats.def) parts.push(`${isKo ? '방어력' : 'DEF'} +${stats.def}`);
  if (stats.iasPct) parts.push(`${isKo ? '공속' : 'IAS'} +${stats.iasPct}%`);
  if (stats.fcrPct) parts.push(`${isKo ? '시전' : 'FCR'} +${stats.fcrPct}%`);
  if (stats.frwPct) parts.push(`${isKo ? '이속' : 'FRW'} +${stats.frwPct}%`);
  if (stats.allRes) parts.push(`${isKo ? '올레지' : 'All Res'} +${stats.allRes}%`);
  if (stats.mfPct) parts.push(`MF +${stats.mfPct}%`);
  if (stats.hp) parts.push(`HP +${stats.hp}`);
  if (stats.mp) parts.push(`MP +${stats.mp}`);
  if (stats.str) parts.push(`${isKo ? '힘' : 'STR'} +${stats.str}`);
  if (stats.dex) parts.push(`${isKo ? '민첩' : 'DEX'} +${stats.dex}`);
  if (stats.teleport) parts.push(isKo ? '+1 텔레포트' : '+1 Teleport');
  if (stats.convictionAura) parts.push(isKo ? '선고 오라' : 'Conviction Aura');
  if (stats.meditationAura) parts.push(isKo ? '명상 오라' : 'Meditation Aura');
  if (stats.sunderElement) parts.push(isKo ? `파괴참(${stats.sunderElement})` : `Sunder(${stats.sunderElement})`);
  return parts.slice(0, 4).join(' · ');
}

export const RelicsModal: React.FC<RelicsModalProps> = ({ lang, strings, hud, onClose }) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const [category, setCategory] = useState<ChronicleCategory>('all');
  const [uncollectedOnly, setUncollectedOnly] = useState(false);
  const [diaRev, setDiaRev] = useState(0);

  useEffect(() => subscribeDiaRpg(() => setDiaRev((v) => v + 1)), []);

  const discoveredSet = useMemo(() => {
    void diaRev;
    return getDiaChronicleDiscoveredSet();
  }, [diaRev]);

  const { uniqueFound, setFound, runeFound, runewordFound } = useMemo(
    () => ({
      uniqueFound: DIA_D2_UNIQUES.filter((u) => discoveredSet.has(`u:${u.id}`)).length,
      setFound: ALL_DIA_SET_PIECES.filter((sp) => discoveredSet.has(`s:${sp.pieceId}`)).length,
      runeFound: DIA_D2_RUNES.filter((r) => discoveredSet.has(`r:${r.id}`)).length,
      runewordFound: DIA_D2_RUNEWORDS.filter((rw) => discoveredSet.has(`rw:${rw.id}`)).length,
    }),
    [discoveredSet],
  );

  const totalItems =
    DIA_D2_UNIQUES.length +
    ALL_DIA_SET_PIECES.length +
    DIA_D2_RUNES.length +
    DIA_D2_RUNEWORDS.length;
  const totalFound = uniqueFound + setFound + runeFound + runewordFound;
  const totalPct = totalItems > 0 ? ((totalFound / totalItems) * 100).toFixed(1) : '0.0';

  const setNameById = useMemo(() => {
    const map = new Map<string, { ko: string; en: string }>();
    for (const s of DIA_D2_SETS) {
      map.set(s.id, { ko: s.nameKo, en: s.nameEn });
    }
    return map;
  }, []);

  type ChronicleEntry = {
    key: string;
    category: Exclude<ChronicleCategory, 'all'>;
    found: boolean;
    title: string;
    badge: string;
    subBadge?: string;
    desc: string;
    iconUrl: string;
    accentClass?: string;
  };

  const allEntries: ChronicleEntry[] = useMemo(
    () => [
      ...DIA_D2_UNIQUES.map((u): ChronicleEntry => {
        const found = discoveredSet.has(`u:${u.id}`);
        const base = DIA_D2_BASE_MAP[u.baseId];
        const statStr = formatDiaStatLine(u.stats, isKo);
        return {
          key: `u:${u.id}`,
          category: 'unique',
          found,
          title: isKo ? u.nameKo : u.nameEn,
          badge: isKo ? `유니크 · Req ${u.reqLevel}` : `Unique · Req ${u.reqLevel}`,
          subBadge: base ? (isKo ? base.nameKo : base.nameEn) : undefined,
          desc:
            statStr ||
            (isKo ? '보스·정예 몬스터 및 금빛 보급상자에서 드랍' : 'Drops from Bosses, Elites & Gold Supply Chests'),
          iconUrl: u.iconUrl || base?.iconUrl || '/dia-assets/items/wpn_short_sword.png',
          accentClass: 'text-[#8a6516]',
        };
      }),
      ...ALL_DIA_SET_PIECES.map((sp): ChronicleEntry => {
        const found = discoveredSet.has(`s:${sp.pieceId}`);
        const base = DIA_D2_BASE_MAP[sp.baseId];
        const sMeta = setNameById.get(sp.setId);
        const statStr = formatDiaStatLine(sp.stats, isKo);
        return {
          key: `s:${sp.pieceId}`,
          category: 'set',
          found,
          title: isKo ? sp.nameKo : sp.nameEn,
          badge: isKo ? `세트 · Req ${sp.reqLevel}` : `Set · Req ${sp.reqLevel}`,
          subBadge: sMeta ? (isKo ? sMeta.ko : sMeta.en) : undefined,
          desc:
            statStr ||
            (isKo ? '전 세트 수집 시 강력한 세트 효과 발동' : 'Collect the full set for bonus effects'),
          iconUrl: sp.iconUrl || base?.iconUrl || '/dia-assets/items/arm_quilted.png',
          accentClass: 'text-[#157a3a]',
        };
      }),
      ...DIA_D2_RUNES.map((r): ChronicleEntry => {
        const found = discoveredSet.has(`r:${r.id}`);
        return {
          key: `r:${r.id}`,
          category: 'rune',
          found,
          title: isKo ? `#${r.num} ${r.nameKo} (${r.key})` : `#${r.num} ${r.key} Rune`,
          badge:
            r.num >= 24
              ? isKo
                ? '하이 룬'
                : 'High Rune'
              : r.num >= 15
                ? isKo
                  ? '중급 룬'
                  : 'Mid Rune'
                : isKo
                  ? '하급 룬'
                  : 'Low Rune',
          subBadge: `Lv.${r.reqLevel}`,
          desc: `${isKo ? '무기' : 'Wpn'}: ${formatDiaStatLine(r.weaponStats, isKo) || '-'} | ${isKo ? '방어구' : 'Arm'}: ${formatDiaStatLine(r.armorStats, isKo) || '-'}`,
          iconUrl: r.iconUrl,
          accentClass: 'text-[#b45309]',
        };
      }),
      ...DIA_D2_RUNEWORDS.map((rw): ChronicleEntry => {
        const found = discoveredSet.has(`rw:${rw.id}`);
        const formula = rw.runes
          .map((rid) => DIA_D2_RUNES.find((r) => r.id === rid)?.key || rid)
          .join(' + ');
        const statStr = formatDiaStatLine(rw.bonusStats, isKo);
        return {
          key: `rw:${rw.id}`,
          category: 'runeword',
          found,
          title: isKo ? `${rw.nameKo} (${rw.nameEn})` : rw.nameEn,
          badge: isKo ? `룬워드 · ${rw.runes.length}소켓` : `Runeword · ${rw.runes.length}os`,
          subBadge: formula,
          desc: isKo ? rw.highlightKo || statStr : statStr || rw.highlightKo,
          iconUrl:
            rw.allowedSubtypes.includes('armor')
              ? '/dia-assets/items/arm_archon_plate.png'
              : rw.allowedSubtypes.includes('shield')
                ? '/dia-assets/items/off_monarch.png'
                : '/dia-assets/items/wpn_crystal_sword.png',
          accentClass: 'text-[#9a5b13]',
        };
      }),
    ],
    [discoveredSet, isKo, setNameById],
  );

  const visibleEntries = useMemo(
    () =>
      allEntries.filter((entry) => {
        if (category !== 'all' && entry.category !== category) return false;
        if (uncollectedOnly && entry.found) return false;
        return true;
      }),
    [allEntries, category, uncollectedOnly],
  );

  const pctNum = Math.min(100, Math.max(0, (totalFound / Math.max(1, totalItems)) * 100));

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#241c17]/55 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      data-testid="quest-relics-modal"
    >
      <QuestOverlayPanel labelledBy={titleId} onDismiss={onClose} className="flex max-w-2xl flex-col">
        <QuestOverlayClose onClick={onClose} label={strings.close} testId="quest-relics-close" />

        {/* Diablo II Holy Grail Chronicle Header & Total Completion % */}
        <div className="border-b border-[#ded3c7] px-3 py-2.5 pr-14 sm:px-4 sm:py-3 sm:pr-16">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-[#8c6b22]" aria-hidden="true" />
              <h2 id={titleId} className="text-base font-extrabold sm:text-lg">
                {isKo ? '성배 연대기 · 디아블로 II 도감' : 'Holy Grail Chronicle · Diablo II'}
              </h2>
            </div>
            <div
              data-testid="chronicle-total-progress"
              className="flex items-center gap-2 rounded border border-[#8f8468] bg-[#241e17] px-2.5 py-1 font-mono text-xs font-black tabular-nums text-amber-300"
            >
              <span>{totalPct}%</span>
              <span className="text-stone-300">
                ({totalFound} / {totalItems})
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-2 h-2 w-full overflow-hidden rounded-sm border border-[#6e644c] bg-[#2a241b] sm:h-2.5">
            <div
              className="h-full bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-300 transition-all duration-300"
              style={{ width: `${pctNum}%` }}
            />
          </div>

          {/* Per-category completion breakdown & Missing filter */}
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] font-bold text-[#3d372d] sm:mt-2 sm:text-[11px]">
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              <span className="shrink-0 whitespace-nowrap rounded border border-[#8f8468] bg-[#e8e0c4] px-1.5 py-0.5">
                {isKo ? '유니크' : 'Uniques'} {uniqueFound}/{DIA_D2_UNIQUES.length}
              </span>
              <span className="shrink-0 whitespace-nowrap rounded border border-[#8f8468] bg-[#e8e0c4] px-1.5 py-0.5">
                {isKo ? '세트' : 'Sets'} {setFound}/{ALL_DIA_SET_PIECES.length}
              </span>
              <span className="shrink-0 whitespace-nowrap rounded border border-[#8f8468] bg-[#e8e0c4] px-1.5 py-0.5">
                {isKo ? '룬' : 'Runes'} {runeFound}/{DIA_D2_RUNES.length}
              </span>
              <span className="shrink-0 whitespace-nowrap rounded border border-[#8f8468] bg-[#e8e0c4] px-1.5 py-0.5">
                {isKo ? '룬워드' : 'Runewords'} {runewordFound}/{DIA_D2_RUNEWORDS.length}
              </span>
            </div>
            <button
              type="button"
              data-testid="chronicle-uncollected-toggle"
              aria-pressed={uncollectedOnly}
              onClick={() => setUncollectedOnly((prev) => !prev)}
              className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-sm border px-2.5 py-1 text-[11px] font-bold transition sm:px-3 sm:py-1.5 sm:text-xs ${
                uncollectedOnly
                  ? 'border-amber-700 bg-amber-800 text-amber-100'
                  : 'border-[#9c9278] bg-[#ebe4cd] text-[#3a3429] hover:bg-[#dfd5b6]'
              }`}
            >
              {isKo ? '미발견만' : 'Missing'}
            </button>
          </div>

          {/* Category Filter Tabs */}
          <div
            role="tablist"
            aria-label={isKo ? '연대기 카테고리' : 'Chronicle category'}
            className="mt-2 grid grid-cols-5 gap-1 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5"
          >
            {(
              [
                { id: 'all', label: isKo ? '전체' : 'All', count: totalItems },
                { id: 'unique', label: isKo ? '유니크' : 'Uniques', count: DIA_D2_UNIQUES.length },
                { id: 'set', label: isKo ? '세트' : 'Sets', count: ALL_DIA_SET_PIECES.length },
                { id: 'rune', label: isKo ? '룬' : 'Runes', count: DIA_D2_RUNES.length },
                { id: 'runeword', label: isKo ? '룬워드' : 'RW', count: DIA_D2_RUNEWORDS.length },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={category === tab.id}
                data-testid={`chronicle-tab-${tab.id}`}
                onClick={() => setCategory(tab.id)}
                className={`flex min-h-[44px] min-w-0 flex-col items-center justify-center rounded-sm border px-1 py-1 text-[11px] font-extrabold leading-tight transition sm:flex-row sm:gap-1 sm:px-3 sm:py-1.5 sm:text-xs ${
                  category === tab.id
                    ? 'border-[#5c4820] bg-[#3b2d18] text-amber-200'
                    : 'border-[#9c9278] bg-[#ebe4cd] text-[#3a3429] hover:bg-[#dfd5b6]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[10px] opacity-80 sm:text-xs">({tab.count})</span>
              </button>
            ))}
          </div>
        </div>

        {/* Item Chronicle List */}
        <div className="flex-1 space-y-2 overflow-y-auto overscroll-contain p-3 sm:p-4">
          {visibleEntries.length === 0 ? (
            <div className="bq-row py-8 text-center text-xs font-bold text-[#4a4337]">
              {isKo ? '이 카테고리의 모든 디아블로 II 아이템을 수집했습니다!' : 'All Diablo II items in this category have been discovered!'}
            </div>
          ) : (
            visibleEntries.map((entry) => (
              <div
                key={entry.key}
                data-testid={`chronicle-row-${entry.key}`}
                className={`flex items-center gap-3 px-3 py-2 text-xs ${
                  entry.found ? 'bq-row-active' : 'bq-row opacity-85'
                }`}
              >
                <div className="bq-stone-slot relative flex h-11 w-11 shrink-0 items-center justify-center p-1">
                  <img
                    src={entry.iconUrl}
                    alt={entry.title}
                    className={`h-8 w-8 object-contain ${entry.found ? '' : 'opacity-30 grayscale'}`}
                  />
                  {!entry.found && (
                    <Lock className="absolute h-4 w-4 text-[#f5d042] drop-shadow" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-[#524c3e] px-1.5 py-0.5 text-[10px] font-extrabold text-[#f7f2e3]">
                      {entry.badge}
                    </span>
                    {entry.subBadge && (
                      <span className="rounded border border-[#8f8468] bg-[#e8e0c4] px-1.5 py-0.5 text-[10px] font-bold text-[#231f1a]">
                        {entry.subBadge}
                      </span>
                    )}
                    <span className={`text-sm font-extrabold ${entry.found ? (entry.accentClass || 'text-[#704c24]') : 'text-[#241c17]'}`}>
                      {entry.title}
                    </span>
                    {entry.found && (
                      <span className="ml-auto inline-flex items-center gap-0.5 rounded bg-emerald-800/90 px-1.5 py-0.5 text-[10px] font-black text-emerald-100">
                        <Check className="h-3 w-3" />
                        {isKo ? '발견' : 'FOUND'}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-[11px] font-medium leading-snug text-[#2f2a22]">{entry.desc}</div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t-2 border-[#b5ad94] px-4 py-2.5 text-[11px] sm:text-xs">
          <span className="whitespace-nowrap font-semibold text-[#4a4337]">
            {strings.statsKills}: {hud.totalKills} · {strings.statsRevives}: {hud.totalRevives}
          </span>
          <span className="whitespace-nowrap text-xs font-extrabold tracking-wide text-[#241c17] sm:text-sm">
            {isKo ? '연대기' : 'Chronicle'} {totalFound}/{totalItems} ({totalPct}%)
          </span>
        </div>
      </QuestOverlayPanel>
    </div>
  );
};

interface CampaignMapModalProps {
  lang: QuestLang;
  strings: QuestUIStrings;
  hud: HudSnapshot;
  onSelectStage: (episode: number) => void;
  onFastTravelRegion?: (regionId: number) => void;
  onEnterSiegeCastle?: () => void;
  onEnterBaseVillage?: () => void;
  onSpendGold?: (amount: number) => boolean;
  onGrantGold?: (amount: number) => void;
  onGrantItems?: (items: QuestEquipItem[]) => void;
  onNotify?: (msg: string) => void;
  onTownStateChange?: (state: TownManagementState) => void;
  onClose: () => void;
}

export const CampaignMapModal: React.FC<CampaignMapModalProps> = ({
  lang,
  strings,
  hud,
  onSelectStage,
  onFastTravelRegion,
  onEnterSiegeCastle,
  onEnterBaseVillage,
  onSpendGold,
  onGrantGold,
  onGrantItems,
  onNotify,
  onTownStateChange,
  onClose,
}) => {
  // -2: World Map (default), -1: Past Chronicles, -3: Storybook, 0: Unified All Quests (EP 0..40)
  const [selectedChapter, setSelectedChapter] = useState<number>(-2);
  const [selectedNovelPinId, setSelectedNovelPinId] = useState<string>('lm_elwin_village');
  const titleId = useId();
  const [readingChronicle, setReadingChronicle] = useState<StoryChronicleDef | null>(null);
  const clearedSet = new Set(hud.clearedStages);
  const unlockedChroniclesSet = new Set(hud.unlockedChronicles || []);
  const playableTotalCount = 40; // EP 1..40

  // Compute S-curve continental guidance polyline from Kadan -> Quest (!) Target
  const routePoints = React.useMemo(() => {
    const pts: Array<{ x: number; y: number }> = [{ x: hud.gridX, y: hud.gridY }];
    const regions = hud.worldRegions || [];
    const targetReg =
      regions.find(
        (r) =>
          hud.questTargetPos.x >= r.x &&
          hud.questTargetPos.x < r.x + r.w &&
          hud.questTargetPos.y >= r.y &&
          hud.questTargetPos.y < r.y + r.h,
      ) || regions[hud.currentChapter];
    const startId = hud.currentRegionId;
    const endId = targetReg ? targetReg.id : startId;
    if (startId !== endId && regions.length > 0) {
      const step = startId < endId ? 1 : -1;
      for (let rid = startId; rid !== endId; rid += step) {
        const cur = regions.find((r) => r.id === rid);
        const nxt = regions.find((r) => r.id === rid + step);
        if (cur) pts.push({ x: cur.x + cur.w / 2, y: cur.y + cur.h / 2 });
        if (cur && nxt) {
          const gate = hud.worldGates.find(
            (g) =>
              (g.fromRegion === cur.id && g.toRegion === nxt.id) ||
              (g.toRegion === cur.id && g.fromRegion === nxt.id),
          );
          if (gate) pts.push({ x: gate.x, y: gate.y });
        }
      }
      if (targetReg) {
        pts.push({ x: targetReg.x + targetReg.w / 2, y: targetReg.y + targetReg.h / 2 });
      }
    }
    pts.push({ x: hud.questTargetPos.x, y: hud.questTargetPos.y });
    return pts;
  }, [hud.gridX, hud.gridY, hud.questTargetPos, hud.currentRegionId, hud.currentChapter, hud.worldRegions, hud.worldGates]);

  const routePathAttr = routePoints.map((p) => `${p.x},${p.y}`).join(' ');
  const travel = (action: () => void) => {
    action();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/55 p-3 sm:p-5"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      data-testid="quest-campaign-modal"
    >
      <QuestOverlayPanel labelledBy={titleId} onDismiss={onClose} className="flex max-w-2xl flex-col">
        <div className="flex min-h-0 flex-col">
          <QuestOverlayClose onClick={onClose} label={strings.close} testId="quest-campaign-close" />

          <div className="border-b border-[#ded3c7] px-4 py-3 pr-16">
            <h2 id={titleId} className="text-base font-extrabold sm:text-lg">
              {strings.campaignTitle}
            </h2>
            <p className="mt-1 text-xs text-[#574b42]">
              {strings.campaignSub} ({clearedSet.size}/{playableTotalCount})
            </p>
          </div>

          {/* Unified Tabs: World Map + All Quests (EP 1–40) + Past Chronicles + Storybook */}
          <div role="group" aria-label={strings.campaignTitle} className="grid grid-cols-2 gap-2 border-b border-[#ded3c7] px-3 py-2.5 sm:grid-cols-4">
            <button
              type="button"
              data-testid="quest-chapter-tab-worldmap"
              onClick={() => {
                setSelectedChapter(-2);
                setReadingChronicle(null);
              }}
              aria-pressed={selectedChapter === -2}
              className={`${selectedChapter === -2 ? overlaySelected : overlaySecondary} flex items-center gap-1.5 py-1 text-left`}
            >
              <MapIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{strings.worldMapTab}</span>
            </button>
            <button
              type="button"
              data-testid="quest-chapter-tab-all"
              onClick={() => {
                setSelectedChapter(0);
                setReadingChronicle(null);
              }}
              aria-pressed={selectedChapter === 0}
              className={`${selectedChapter === 0 ? overlaySelected : overlaySecondary} flex items-center gap-1.5 py-1 text-left`}
            >
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{lang === 'ko' ? '전체 퀘스트 (1~40화)' : 'All Quests (EP 1–40)'}</span>
            </button>
            <button
              type="button"
              data-testid="quest-chapter-tab-chronicles"
              onClick={() => {
                setSelectedChapter(-1);
                setReadingChronicle(null);
              }}
              aria-pressed={selectedChapter === -1}
              className={`${selectedChapter === -1 ? overlaySelected : overlaySecondary} flex items-center gap-1.5 py-1 text-left`}
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{strings.chroniclesTab}</span>
            </button>
            <button
              type="button"
              data-testid="quest-storybook-tab"
              onClick={() => {
                setSelectedChapter(-3);
                setReadingChronicle(null);
              }}
              aria-pressed={selectedChapter === -3}
              className={`${selectedChapter === -3 ? overlaySelected : overlaySecondary} flex items-center gap-1.5 py-1 text-left`}
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{lang === 'ko' ? '여정 스토리북' : 'Storybook'}</span>
            </button>
          </div>

          {/* Content Area: World Map (-2), Storybook (-3), Past Chronicles (-1), OR Unified All Quests (0) */}
          <div key={selectedChapter} className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-4">
            {selectedChapter === -2 ? (
              <div data-testid="quest-world-map-view" className="space-y-2.5">
                <div className={`${overlaySection} flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs`}>
                  <div className="flex items-center gap-1.5 font-extrabold text-[#231f1a]">
                    <Compass className="h-4 w-4 text-[#b6841c]" />
                    <span>
                      {lang === 'ko' ? hud.currentRegionNameKo : hud.currentRegionNameEn}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#3d372d]">
                    <span className="rounded border border-[#8f8468] bg-[#e8e0c4] px-1.5 py-0.5">
                      {hud.totalGateCount > 0
                        ? `${strings.worldMapLegendGateOpen} ${hud.unlockedGateCount}/${hud.totalGateCount}`
                        : lang === 'ko'
                          ? `대륙 개방 ${hud.worldRegions.length}/${hud.worldRegions.length}`
                          : `Continents ${hud.worldRegions.length}/${hud.worldRegions.length}`}
                    </span>
                    <span className="rounded border border-[#8f8468] bg-[#e8e0c4] px-1.5 py-0.5">
                      {strings.worldMapLegendChest} {hud.openedChestCount}/{hud.totalChestCount}
                    </span>
                    <span className="rounded border border-[#8f8468] bg-[#e8e0c4] px-1.5 py-0.5">
                      {strings.worldMapLegendElite} {hud.defeatedEliteCount}/{hud.totalEliteCount}
                    </span>
                  </div>
                </div>

                {/* Official Web Novel (Ep. 1–40) 4-Zone Continent & Siren Strait World Map */}
                {(() => {
                  const landmarkById = new Map(NOVEL_MAP_LANDMARKS.map((lm) => [lm.id, lm]));
                  const activePin =
                    landmarkById.get(selectedNovelPinId) ||
                    NOVEL_MAP_LANDMARKS.find((lm) => lm.worldRegionId === hud.currentRegionId) ||
                    NOVEL_MAP_LANDMARKS[0];
                  const overlandPts = NOVEL_JOURNEY_ROUTE_IDS.slice(0, 5)
                    .map((id) => landmarkById.get(id))
                    .filter(Boolean)
                    .map((p) => `${p!.mapX},${p!.mapY}`)
                    .join(' ');
                  const seaPts = NOVEL_JOURNEY_ROUTE_IDS.slice(4, 9)
                    .map((id) => landmarkById.get(id))
                    .filter(Boolean)
                    .map((p) => `${p!.mapX},${p!.mapY}`)
                    .join(' ');
                  const finalPts = NOVEL_JOURNEY_ROUTE_IDS.slice(8)
                    .map((id) => landmarkById.get(id))
                    .filter(Boolean)
                    .map((p) => `${p!.mapX},${p!.mapY}`)
                    .join(' ');
                  return (
                    <div className="space-y-2.5">
                      <div className="relative overflow-hidden border border-[#95877a] bg-[#16364d] p-1">
                        <svg
                          viewBox="0 0 1000 562"
                          className="block h-auto w-full select-none"
                          style={{ backgroundColor: UNIFIED_OCEAN_COLOR }}
                          role="img"
                          aria-label={strings.worldMapTab}
                          data-testid="quest-world-map-svg"
                        >
                          <defs>
                            <pattern id="quest-ocean-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(224, 244, 255, 0.08)" strokeWidth="1" />
                            </pattern>
                            <linearGradient id="novel-snow-grad" x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor="#e2f1fb" />
                              <stop offset="100%" stopColor="#9ecae6" />
                            </linearGradient>
                            <linearGradient id="novel-inland-grad" x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor="#7a8f63" />
                              <stop offset="55%" stopColor="#a68a5c" />
                              <stop offset="100%" stopColor="#6c624e" />
                            </linearGradient>
                            <linearGradient id="novel-abyss-grad" x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor="#3b264d" />
                              <stop offset="100%" stopColor="#1f142b" />
                            </linearGradient>
                            <marker
                              id="quest-arrow-head"
                              viewBox="0 0 10 10"
                              refX="7"
                              refY="5"
                              markerWidth="6"
                              markerHeight="6"
                              orient="auto-start-reverse"
                            >
                              <path d="M 0 1 L 10 5 L 0 9 z" fill="#facc15" />
                            </marker>
                          </defs>

                          {/* Deep Ocean + Subtle Cartographic Grid */}
                          <rect width="1000" height="562" fill={UNIFIED_OCEAN_COLOR} />
                          <rect width="1000" height="562" fill="url(#quest-ocean-grid)" />

                          {/* Ocean Wave Ripples */}
                          <g pointerEvents="none" data-testid="quest-world-map-waves" opacity="0.65">
                            {[
                              { x: 90, y: 420 },
                              { x: 240, y: 470 },
                              { x: 430, y: 455 },
                              { x: 585, y: 495 },
                              { x: 750, y: 360 },
                              { x: 915, y: 310 },
                              { x: 910, y: 505 },
                            ].map((sp, i) => (
                              <path
                                key={i}
                                d={`M ${sp.x - 18} ${sp.y} Q ${sp.x - 9} ${sp.y - 5} ${sp.x} ${sp.y} Q ${sp.x + 9} ${sp.y + 5} ${sp.x + 18} ${sp.y}`}
                                fill="none"
                                stroke={UNIFIED_OCEAN_FOAM}
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                            ))}
                          </g>

                          {/* Mainland Continent Silhouette (Lighthaven Kingdom / Empire) */}
                          <path
                            d="M 65 88 Q 165 28 310 52 Q 490 36 690 46 Q 855 48 938 118 Q 958 205 900 264 Q 805 292 715 298 Q 668 352 612 372 Q 520 398 410 385 Q 290 392 178 360 Q 78 320 52 215 Q 42 140 65 88 Z"
                            fill="url(#novel-inland-grad)"
                            stroke="#d6c79c"
                            strokeWidth="4"
                          />

                          {/* Zone 1: Far Northern Snowfield (Lighthaven Border · Elwin Village) */}
                          <path
                            d="M 65 88 Q 165 28 310 52 Q 332 128 286 186 Q 186 218 68 188 Q 48 136 65 88 Z"
                            fill="url(#novel-snow-grad)"
                            fillOpacity="0.88"
                            stroke="#e0f2fe"
                            strokeWidth="2"
                          />

                          {/* Zone 2: Mist Lake water pocket in eastern inland cliffs */}
                          <ellipse cx="525" cy="282" rx="46" ry="24" fill="#2b7cb3" stroke="#bae6fd" strokeWidth="2" />

                          {/* Zone 4: Deepest Dark Domain (Black Citadel / Altar of Ruin) */}
                          <path
                            d="M 685 48 Q 855 48 938 118 Q 958 205 900 264 Q 800 278 712 246 Q 668 175 685 48 Z"
                            fill="url(#novel-abyss-grad)"
                            fillOpacity="0.92"
                            stroke="#a855f7"
                            strokeWidth="2.4"
                          />

                          {/* Dragonhorn Coastal Mountains silhouette */}
                          <path
                            d="M 596 346 L 624 304 L 648 342 L 668 312 L 692 348 Z"
                            fill="#475569"
                            stroke="#cbd5e1"
                            strokeWidth="2"
                          />

                          {/* Zone 3 Islands across Siren Strait: Wind Isle (Silver Willow Garden) & Castaway Isle */}
                          <path
                            d="M 762 406 Q 828 366 902 396 Q 928 446 878 486 Q 802 504 756 462 Q 740 432 762 406 Z"
                            fill="#2f7d57"
                            stroke="#a7f3d0"
                            strokeWidth="3"
                          />
                          <path
                            d="M 642 470 Q 686 446 728 474 Q 736 512 692 526 Q 644 522 636 492 Z"
                            fill="#a88754"
                            stroke="#fde68a"
                            strokeWidth="2.5"
                          />

                          {/* Siren Strait Water Label */}
                          <text
                            x="676"
                            y="418"
                            textAnchor="middle"
                            fontSize="13"
                            fontWeight="900"
                            fill="#bae6fd"
                            stroke="#0c2638"
                            strokeWidth="3"
                            paintOrder="stroke"
                          >
                            {lang === 'ko' ? '〜 사이렌 해협 〜' : '〜 Siren Strait 〜'}
                          </text>

                          {/* Continent Banner Title */}
                          <text
                            x="475"
                            y="86"
                            textAnchor="middle"
                            fontSize="16"
                            fontWeight="900"
                            fill="#fef3c7"
                            stroke="#241c17"
                            strokeWidth="4"
                            paintOrder="stroke"
                          >
                            {lang === 'ko'
                              ? '라이트헤븐 왕국 · 카단의 여정 (1~40화)'
                              : "Lighthaven Kingdom · Kadan's Journey (Ep. 1–40)"}
                          </text>

                          {/* Journey Route Lines: Overland (Solid Gold), Sea Strait (Dashed Cyan), Final March (Crimson-Gold) */}
                          <polyline
                            data-testid="quest-worldmap-route"
                            points={overlandPts}
                            fill="none"
                            stroke="#facc15"
                            strokeWidth="3.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            markerEnd="url(#quest-arrow-head)"
                          />
                          <polyline
                            points={seaPts}
                            fill="none"
                            stroke="#38bdf8"
                            strokeWidth="3"
                            strokeDasharray="8 6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            markerEnd="url(#quest-arrow-head)"
                          />
                          <polyline
                            points={finalPts}
                            fill="none"
                            stroke="#f43f5e"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            markerEnd="url(#quest-arrow-head)"
                          />

                          {/* 10 Canonical Novel Landmarks (Clickable Pins) */}
                          {NOVEL_MAP_LANDMARKS.map((lm) => {
                            const isSelected = activePin.id === lm.id;
                            const isHere = lm.worldRegionId === hud.currentRegionId;
                            return (
                              <g
                                key={lm.id}
                                data-testid={`quest-map-region-${lm.id}`}
                                className="cursor-pointer"
                                onClick={() => setSelectedNovelPinId(lm.id)}
                              >
                                {isHere && (
                                  <circle
                                    cx={lm.mapX}
                                    cy={lm.mapY}
                                    r={21}
                                    fill="none"
                                    stroke="#38bdf8"
                                    strokeWidth="3"
                                    strokeDasharray="5 3"
                                  />
                                )}
                                <circle
                                  cx={lm.mapX}
                                  cy={lm.mapY}
                                  r={isSelected ? 15 : 12}
                                  fill={isSelected ? '#a12f35' : isHere ? '#0284c7' : '#241c17'}
                                  stroke={isSelected ? '#fde047' : '#faf7f0'}
                                  strokeWidth={isSelected ? 3.2 : 2.2}
                                />
                                <text
                                  x={lm.mapX}
                                  y={lm.mapY + 4.5}
                                  textAnchor="middle"
                                  fontSize="12"
                                  fontWeight="900"
                                  fill="#faf7f0"
                                >
                                  {lm.order}
                                </text>
                                <text
                                  x={lm.mapX}
                                  y={lm.mapY - 19}
                                  textAnchor="middle"
                                  fontSize="13.5"
                                  fontWeight="900"
                                  fill={isSelected ? '#fde047' : '#ffffff'}
                                  stroke="#1c1917"
                                  strokeWidth="3.5"
                                  paintOrder="stroke"
                                >
                                  {lang === 'ko' ? lm.nameKo : lm.nameEn}
                                </text>
                                <text
                                  x={lm.mapX}
                                  y={lm.mapY + 29}
                                  textAnchor="middle"
                                  fontSize="10.5"
                                  fontWeight="800"
                                  fill="#fef08a"
                                  stroke="#1c1917"
                                  strokeWidth="2.8"
                                  paintOrder="stroke"
                                >
                                  {lm.epBadge}
                                </text>
                              </g>
                            );
                          })}
                        </svg>

                        {/* Map-Embedded Kingsmarch Village District */}
                        {onSpendGold && onGrantGold && onGrantItems && (
                          <KingsmarchMapOverlay
                            lang={lang}
                            heroGold={hud.gold || 0}
                            heroLevel={hud.level || 1}
                            variant="modal"
                            onSpendGold={onSpendGold}
                            onGrantGold={onGrantGold}
                            onGrantItems={onGrantItems}
                            onNotify={onNotify}
                            onTownStateChange={onTownStateChange}
                          />
                        )}
                      </div>

                      {/* Selected Novel Landmark Detail Card + Fast Travel CTA */}
                      <div
                        data-testid="quest-novel-landmark-card"
                        className="rounded-sm border border-[#95877a] bg-[#faf7f0] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-sm bg-[#241c17] px-1.5 py-0.5 text-[10px] font-black text-[#fde047]">
                              #{activePin.order} · {activePin.epBadge}
                            </span>
                            <span className="text-sm font-black text-[#241c17]">
                              {lang === 'ko' ? activePin.nameKo : activePin.nameEn}
                            </span>
                            <span className="text-[11px] font-bold text-[#704c24]">
                              ({lang === 'ko' ? activePin.subKo : activePin.subEn})
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-[#574b42]">
                            {lang === 'ko' ? activePin.descKo : activePin.descEn}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {onEnterBaseVillage && activePin.worldRegionId === 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onEnterBaseVillage();
                                onClose();
                              }}
                              className="min-h-[44px] rounded-sm border border-[#365f4d] bg-[#ecfdf3] px-3 text-xs font-black text-[#14532d]"
                            >
                              {lang === 'ko' ? '엘윈 기지마을' : 'Elwin Base'}
                            </button>
                          )}
                          {onFastTravelRegion && (
                            <button
                              type="button"
                              data-testid="quest-novel-fast-travel-btn"
                              onClick={() => {
                                onFastTravelRegion(activePin.worldRegionId);
                                onClose();
                              }}
                              className="min-h-[44px] rounded-sm border border-[#7d2126] bg-[#a12f35] px-4 text-xs font-black text-[#faf7f0]"
                            >
                              {lang === 'ko' ? '이 지역으로 이동' : 'Travel Here'}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* 4 Canonical Novel Regions Overview Strip */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {NOVEL_MAP_ZONES.map((z) => (
                          <div
                            key={z.id}
                            className="rounded-sm border border-[#cfc3b5] bg-[#f5eee3] p-2.5 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black text-[#241c17]">
                                {lang === 'ko' ? z.titleKo : z.titleEn}
                              </span>
                              <span className="shrink-0 rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1.5 py-0.5 text-[10px] font-black text-[#704c24]">
                                {z.epRange}
                              </span>
                            </div>
                            <p className="text-[11px] leading-snug text-[#574b42]">
                              {lang === 'ko' ? z.summaryKo : z.summaryEn}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Map Legend & Quest Action */}
                <div className={`${overlaySection} flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[11px] font-bold`}>
                  <div className="flex flex-wrap items-center gap-2.5 text-[#231f1a]">
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 rounded-full border border-white bg-[#38bdf8]" />
                      {strings.worldMapLegendPlayer}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-flex h-3 w-3 items-center justify-center rounded-full bg-[#f59e0b] text-[8px] font-black text-white">
                        !
                      </span>
                      {strings.worldMapLegendQuest}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-0.5 w-4 border-b-2 border-dashed border-[#ca8a04]" />
                      {strings.worldMapLegendPath}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#ef4444]" />
                      {strings.worldMapLegendGateLocked}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 bg-[#fbbf24]" />
                      {strings.worldMapLegendChest}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-2.5 w-2.5 rotate-45 bg-[#c084fc]" />
                      {strings.worldMapLegendElite}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <p className="text-xs leading-relaxed text-[#574b42]">
                    {strings.worldMapFastTravelHint}
                  </p>
                  <button
                    type="button"
                    data-testid="quest-worldmap-goto-quest"
                    onClick={() => onSelectStage(hud.currentStage)}
                    className={`${overlayPrimary} flex h-auto min-h-12 items-center justify-center gap-2 py-2`}
                  >
                    <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      EP {hud.currentStage} · {lang === 'ko' ? hud.stageTitleKo : hud.stageTitleEn}
                    </span>
                  </button>
                </div>
                {(onFastTravelRegion || onEnterBaseVillage || (hud.worldSiege && onEnterSiegeCastle)) && (
                  <details className={overlaySection}>
                    <summary className={`min-h-11 cursor-pointer px-3 py-3 text-xs font-bold ${overlayFocus}`}>
                      {lang === 'ko' ? '빠른 이동 목적지' : 'Fast travel destinations'}
                    </summary>
                    <div className="grid gap-2 p-3 pt-0 sm:grid-cols-2">
                      {onFastTravelRegion && hud.worldRegions.map((region) => (
                        <button key={region.id} type="button" className={overlaySecondary} onClick={() => travel(() => onFastTravelRegion(region.id))}>
                          {lang === 'ko' ? region.nameKo : region.nameEn}
                        </button>
                      ))}
                      {onEnterBaseVillage && (
                        <button type="button" className={overlaySecondary} onClick={() => travel(onEnterBaseVillage)}>
                          {lang === 'ko' ? '엘윈 기지마을' : 'Elwin Base Village'}
                        </button>
                      )}
                      {hud.worldSiege && onEnterSiegeCastle && (
                        <button type="button" className={overlaySecondary} onClick={() => travel(onEnterSiegeCastle)}>
                          {lang === 'ko' ? '공성전 성채' : 'Siege Castle'}
                        </button>
                      )}
                    </div>
                  </details>
                )}
              </div>
            ) : selectedChapter === -3 ? (
              <div data-testid="quest-storybook-view" className="space-y-2.5">
                <div className="bq-row px-3 py-2 text-[11px] font-bold text-[#3d372d]">
                  {lang === 'ko'
                    ? '지금까지 진행한 원작 소설 40화의 핵심 사건·배경·줄거리를 순서대로 복습할 수 있습니다.'
                    : 'Review every episode’s original story summary, setting, and webtoon/novel links along your journey.'}
                </div>
                {getStorybookEntries(
                  hud.clearedStages,
                  hud.highestUnlockedStage,
                  hud.currentStage,
                  lang,
                ).map((entry) => (
                  <div
                    key={entry.episode}
                    data-testid={`quest-storybook-ep-${entry.episode}`}
                    className={`flex flex-col gap-2 p-3 sm:flex-row sm:items-start ${
                      entry.episode === hud.currentStage ? 'bq-row-active' : 'bq-row'
                    }`}
                  >
                    <img
                      src={entry.coverUrl}
                      alt={entry.title}
                      className="h-24 w-full shrink-0 rounded border border-[#231e19] object-cover sm:h-20 sm:w-32"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[#524c3e] px-1.5 py-0.5 text-[10px] font-extrabold text-[#f7f2e3]">
                          EP {entry.episode}
                        </span>
                        <span className="rounded border border-[#8f8468] bg-[#e8e0c4] px-1.5 py-0.5 text-[10px] font-bold text-[#3d372d]">
                          {entry.actTitle}
                        </span>
                        {entry.cleared && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#1f8a5b] px-1.5 py-0.5 text-[10px] font-black text-white">
                            <Check className="h-2.5 w-2.5" />
                            {strings.stageClearedBadge}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-sm font-extrabold text-[#231f1a]">
                        {entry.title}
                      </div>
                      <div className="text-[11px] font-semibold text-[#5b5140]">
                        {entry.location}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#2f2a22]">
                        {entry.synopsis}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <a
                          href={entry.novelUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${overlaySecondary} inline-flex items-center gap-1`}
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>{lang === 'ko' ? '원작 소설 보기' : 'Read Novel'}</span>
                        </a>
                        <a
                          href={entry.webtoonUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${overlaySecondary} inline-flex items-center gap-1`}
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>{lang === 'ko' ? '웹툰 보기' : 'View Webtoon'}</span>
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : selectedChapter === -1 ? (
              readingChronicle ? (
                <div data-testid="quest-chronicle-reader" className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid="quest-chronicle-back"
                      onClick={() => setReadingChronicle(null)}
                      className="bq-btn-stone flex min-h-[44px] items-center gap-1 px-3 text-xs font-extrabold"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      <span>{strings.chronicleBackBtn}</span>
                    </button>
                    <span className="rounded bg-[#524c3e] px-2 py-1 text-xs font-extrabold text-[#f7f2e3]">
                      EP {readingChronicle.episode}
                    </span>
                  </div>

                  <div className="bq-row-active flex items-center gap-3 p-3">
                    <div className="bq-npc-bust-frame h-14 w-14 shrink-0 overflow-hidden">
                      <img
                        src={readingChronicle.portraitUrl}
                        alt={lang === 'ko' ? readingChronicle.titleKo : readingChronicle.titleEn}
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-extrabold text-[#231f1a]">
                        {lang === 'ko' ? readingChronicle.titleKo : readingChronicle.titleEn}
                      </div>
                      <p className="mt-1 text-xs font-semibold leading-relaxed text-[#3d372d]">
                        {lang === 'ko' ? readingChronicle.summaryKo : readingChronicle.summaryEn}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {readingChronicle.lines.map((line, i) => (
                      <div key={i} className="bq-row flex items-start gap-2.5 p-2.5">
                        <div className="bq-npc-bust-frame h-10 w-10 shrink-0 overflow-hidden">
                          <img
                            src={line.portraitUrl}
                            alt={lang === 'ko' ? line.speakerKo : line.speakerEn}
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-extrabold text-[#7c2d12]">
                            {lang === 'ko' ? line.speakerKo : line.speakerEn}
                          </div>
                          <div className="mt-0.5 text-xs font-bold leading-relaxed text-[#231f1a]">
                            {lang === 'ko' ? line.textKo : line.textEn}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="bq-row px-3 py-2">
                    <div className="text-xs font-extrabold text-[#231f1a] sm:text-sm">
                      {strings.chroniclesTitle}
                    </div>
                    <div className="text-[11px] font-semibold text-[#4a4337]">
                      {strings.chroniclesSub}
                    </div>
                  </div>

                  {STORY_CHRONICLES.map((chron) => {
                    const isUnlocked = unlockedChroniclesSet.has(chron.episode);
                    const relic = RELIC_BY_CODE[chron.relicCode];
                    const title = lang === 'ko' ? chron.titleKo : chron.titleEn;

                    return (
                      <div
                        key={chron.episode}
                        data-testid={`quest-chronicle-row-${chron.episode}`}
                        className={`flex items-center gap-2.5 px-3 py-2.5 ${
                          isUnlocked ? 'bq-row-active' : 'bq-row opacity-75'
                        }`}
                      >
                        <div className="bq-npc-bust-frame h-11 w-11 shrink-0 overflow-hidden">
                          <img
                            src={chron.portraitUrl}
                            alt={title}
                            className={`h-full w-full object-cover object-top ${isUnlocked ? '' : 'grayscale opacity-50'}`}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-[#524c3e] px-1.5 py-0.5 text-[10px] font-extrabold text-[#f7f2e3]">
                              EP {chron.episode}
                            </span>
                            {relic && (
                              <span className="rounded border border-[#8f8468] bg-[#e8e0c4] px-1.5 py-0.5 text-[10px] font-bold text-[#231f1a]">
                                {lang === 'ko' ? relic.nameKo : relic.nameEn}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-xs font-extrabold text-[#231f1a] sm:text-sm">
                            {title}
                          </div>
                          <div className="text-[10px] font-semibold text-[#4a4337]">
                            {isUnlocked
                              ? lang === 'ko'
                                ? chron.summaryKo
                                : chron.summaryEn
                              : strings.chronicleLockedHint.replace('{ep}', String(chron.unlockAfterEpisode))}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!isUnlocked}
                          data-testid={`quest-chronicle-read-${chron.episode}`}
                          onClick={() => setReadingChronicle(chron)}
                          className={`${overlaySecondary} flex shrink-0 items-center justify-center gap-1`}
                        >
                          {isUnlocked ? (
                            <>
                              <BookOpen className="h-3.5 w-3.5" />
                              <span>{strings.chronicleReadBtn}</span>
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              <span>{strings.stageLocked}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </>
              )
            ) : (
              <div data-testid="quest-all-quests-view" className="space-y-4">
                {STORY_CHAPTERS.map((ch) => {
                  const chapterClearedCount = ch.episodes.filter((ep) => clearedSet.has(ep)).length;
                  return (
                    <div key={ch.chapter} className="space-y-2">
                      <div className="bq-row flex items-center gap-2.5 px-3 py-2">
                        <div className="bq-stone-slot flex h-10 w-10 shrink-0 items-center justify-center p-1">
                          <QuestSpriteIcon sprite={ch.emblemUrl} className="h-7 w-7" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#231f1a] sm:text-sm">
                              {lang === 'ko' ? ch.nameKo : ch.nameEn}
                            </span>
                            <span className="rounded bg-[#524c3e] px-1.5 py-0.5 text-[10px] font-extrabold text-[#f7f2e3]">
                              {chapterClearedCount}/{ch.episodes.length}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-[#4a4337]">
                            {lang === 'ko' ? ch.subtitleKo : ch.subtitleEn}
                          </div>
                        </div>
                      </div>

                      {ch.episodes.map((ep) => {
                        const stage = getStoryStage(ep);
                        const title = getStageTitle(ep, lang === 'ko');
                        const isCleared = clearedSet.has(ep);
                        const isCurrent = hud.currentStage === ep;
                        const isUnlocked = ep === 0 || ep <= hud.highestUnlockedStage || isCleared;
                        const relic = RELIC_BY_EPISODE[ep];
                        const npcName = lang === 'ko' ? stage.npc.nameKo : stage.npc.nameEn;

                        return (
                          <div
                            key={ep}
                            data-testid={`quest-stage-row-${ep}`}
                            className={`flex items-center gap-2.5 px-3 py-2 ${
                              isCurrent ? 'bq-row-active' : 'bq-row'
                            } ${!isUnlocked ? 'opacity-70' : ''}`}
                          >
                            <div className="bq-stone-slot flex h-10 w-10 shrink-0 items-center justify-center p-1">
                              <QuestSpriteIcon
                                sprite={getStageBadgeUrl(stage.stageType)}
                                className="h-6 w-6"
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded bg-[#524c3e] px-1.5 py-0.5 text-[10px] font-extrabold text-[#f7f2e3]">
                                  EP {ep}
                                </span>
                                {isCurrent && (
                                  <span className="rounded bg-[#1f8a5b] px-1.5 py-0.5 text-[10px] font-black text-white">
                                    {strings.stageCurrentBadge}
                                  </span>
                                )}
                                {isCleared && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-[#a16207] px-1.5 py-0.5 text-[10px] font-black text-white">
                                    <Check className="h-2.5 w-2.5" />
                                    {strings.stageClearedBadge}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 truncate text-xs font-extrabold text-[#231f1a] sm:text-sm">
                                {title}
                              </div>
                              <div className="truncate text-[10px] font-semibold text-[#4a4337]">
                                (!) {npcName}
                              </div>
                            </div>

                            {relic && (
                              <div
                                className="bq-stone-slot hidden h-9 w-9 shrink-0 items-center justify-center p-1 sm:flex"
                                title={lang === 'ko' ? relic.nameKo : relic.nameEn}
                              >
                                <QuestSpriteIcon sprite={relic.pixelIconUrl} className="h-6 w-6" />
                              </div>
                            )}

                            <button
                              type="button"
                              disabled={!isUnlocked}
                              data-testid={`quest-stage-play-${ep}`}
                              onClick={() => onSelectStage(ep)}
                              className={`${isCurrent && isUnlocked ? overlayPrimary : overlaySecondary} flex shrink-0 items-center justify-center gap-1`}
                            >
                              {!isUnlocked ? (
                                <>
                                  <Lock className="h-3.5 w-3.5" />
                                  <span>{strings.stageLocked}</span>
                                </>
                              ) : (
                                <>
                                  <Play className="h-3.5 w-3.5" />
                                  <span>{isCleared ? strings.stageReplay : strings.stagePlay}</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </QuestOverlayPanel>
    </div>
  );
};

interface StageClearModalProps {
  lang: QuestLang;
  strings: QuestUIStrings;
  banner: StageClearBanner;
  autoPlay: boolean;
  onNextStage: (ep: number) => void;
  onReplay: (ep: number) => void;
  onOpenChapters: () => void;
}

export const StageClearModal: React.FC<StageClearModalProps> = ({
  lang,
  strings,
  banner,
  autoPlay,
  onNextStage,
  onReplay,
  onOpenChapters,
}) => {
  const titleId = useId();
  const [remainMs, setRemainMs] = useState<number>(AUTO_STAGE_CLEAR_MS);
  const autoNext = autoPlay && banner.nextStage !== null;
  const onNextStageRef = useRef(onNextStage);
  const onOpenChaptersRef = useRef(onOpenChapters);
  const triggeredRef = useRef(false);

  onNextStageRef.current = onNextStage;
  onOpenChaptersRef.current = onOpenChapters;

  const handleDismiss = () => {
    if (banner.nextStage !== null) {
      onNextStage(banner.nextStage);
    } else {
      onOpenChapters();
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (banner.nextStage !== null) {
        onNextStageRef.current(banner.nextStage);
      } else {
        onOpenChaptersRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [banner.nextStage]);

  useEffect(() => {
    triggeredRef.current = false;
    setRemainMs(AUTO_STAGE_CLEAR_MS);
    if (!autoNext || banner.nextStage === null) return;
    const targetEp = banner.nextStage;
    let elapsed = 0;
    let lastTick = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (document.hidden) {
        lastTick = now;
        return;
      }
      elapsed += (now - lastTick) * getDiaTestSpeedMult();
      lastTick = now;
      const left = Math.max(0, AUTO_STAGE_CLEAR_MS - elapsed);
      setRemainMs(left);
      if (left <= 0 && !triggeredRef.current) {
        triggeredRef.current = true;
        window.clearInterval(timer);
        onNextStageRef.current(targetEp);
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [autoNext, banner.episode, banner.nextStage]);

  const title = lang === 'ko' ? banner.titleKo : banner.titleEn;
  const ment = lang === 'ko' ? banner.victoryMentKo : banner.victoryMentEn;
  const relic = banner.relicUnlocked;
  const chron = banner.chronicleUnlocked;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-5"
      data-testid="quest-victory-modal"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="bq-parchment-sheet relative max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-sm p-4 text-center sm:p-5"
      >
        <button
          type="button"
          data-testid="quest-victory-close"
          onClick={handleDismiss}
          aria-label={strings.close}
          className="bq-close-btn absolute top-2.5 right-2.5 z-10"
        >
          <X className="h-5 w-5 stroke-[3]" aria-hidden="true" />
        </button>
        <div className="mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-md border-2 border-[#231e19] bg-[#efe8d0]">
          <img
            src={banner.portraitUrl}
            alt={title}
            decoding="async"
            className="h-full w-full object-cover object-top"
          />
        </div>

        <div className="mt-2 inline-flex items-center gap-1 rounded bg-[#a16207] px-2 py-0.5 text-[10px] font-black text-white">
          <Trophy className="h-3 w-3" aria-hidden="true" />
          <span>EP {banner.episode} · {strings.stageClearTitle}</span>
        </div>

        <h2 id={titleId} className="bq-text-gold mt-1.5 text-lg font-extrabold sm:text-xl">{title}</h2>

        <p className="bq-row mt-2.5 px-3 py-2 text-xs font-bold leading-relaxed text-[#231f1a]">
          “{ment}”
        </p>

        {(banner.unlockedGateNameKo || banner.unlockedGateNameEn) && (
          <div
            data-testid="quest-unlocked-gate-card"
            className="bq-row-active mt-2.5 flex items-center justify-center gap-2 px-3 py-2 text-xs font-black text-[#15623f]"
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {strings.gateUnlockedBanner}:{' '}
              {lang === 'ko' ? banner.unlockedGateNameKo : banner.unlockedGateNameEn}
            </span>
          </div>
        )}

        {chron && (
          <div
            data-testid="quest-unlocked-chronicle-card"
            className="bq-row mt-2.5 flex items-center gap-2.5 border-[#a87922] px-3 py-2 text-left"
          >
            <BookOpen className="h-5 w-5 shrink-0 text-[#991b1b]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-black uppercase text-[#991b1b]">
                {strings.chronicleUnlockedBadge.replace('{ep}', String(chron.episode))}
              </div>
              <div className="truncate text-xs font-extrabold text-[#231f1a]">
                {lang === 'ko' ? chron.titleKo : chron.titleEn}
              </div>
            </div>
          </div>
        )}

        {relic && (() => {
          const enc = getStoryEpisodeEncounter(banner.episode);
          const relicLore = enc?.rewardItem
            ? lang === 'ko'
              ? enc.rewardItem.leadInKo
              : enc.rewardItem.leadInEn
            : null;
          return (
            <div
              data-testid="quest-unlocked-relic-card"
              className="bq-row-active mt-3 flex items-center gap-3 p-2.5 text-left"
            >
              <div className="bq-stone-slot flex h-12 w-12 shrink-0 items-center justify-center p-1.5">
                <QuestSpriteIcon sprite={relic.pixelIconUrl} className="h-8 w-8" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-[#991b1b]">
                  {strings.relicUnlockedLabel} ({relic.code})
                </div>
                <div className="bq-text-gold truncate text-sm font-extrabold">
                  {lang === 'ko' ? relic.nameKo : relic.nameEn}
                </div>
                <div className="text-[11px] font-bold text-[#15623f]">
                  {lang === 'ko' ? relic.bonusLabelKo : relic.bonusLabelEn}
                </div>
                {relicLore && (
                  <p className="mt-1 text-[11px] font-medium leading-snug text-[#3d372d]">
                    “{relicLore}”
                  </p>
                )}
              </div>
            </div>
          );
        })()}

        {autoNext && (
          <div data-testid="quest-auto-next-timer" className="mt-3 px-1 text-left">
            <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#15623f]">
              <span className="flex items-center gap-1">
                <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                {strings.autoNextIn.replace('{s}', String(Math.max(1, Math.ceil(remainMs / 1000))))}
              </span>
              <span className="tabular-nums">{(remainMs / 1000).toFixed(1)}s</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded border border-[#231e19] bg-[#b8b099]">
              <div
                className="h-full bg-[#1f8a5b] transition-[width] duration-100 motion-reduce:transition-none"
                style={{ width: `${Math.max(0, Math.min(100, (remainMs / AUTO_STAGE_CLEAR_MS) * 100))}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          {banner.nextStage !== null && (
            <div className="bq-play-crest">
              <button
                type="button"
                data-testid="quest-next-stage-btn"
                onClick={() => onNextStage(banner.nextStage!)}
                className="bq-btn-red flex min-h-[48px] w-full items-center justify-center gap-1.5 px-4 text-sm font-black uppercase"
              >
                <span>{strings.nextStageBtn} (EP {banner.nextStage})</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="quest-replay-stage-btn"
              onClick={() => onReplay(banner.episode)}
              className="bq-btn-stone flex min-h-[44px] items-center justify-center gap-1 px-3 text-xs font-extrabold"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{strings.replayStageBtn}</span>
            </button>
            <button
              type="button"
              data-testid="quest-clear-chapters-btn"
              onClick={onOpenChapters}
              className="bq-btn-stone flex min-h-[44px] items-center justify-center gap-1 px-3 text-xs font-extrabold"
            >
              <span>{strings.openMapBtn}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface LicenseModalProps {
  strings: QuestUIStrings;
  onClose: () => void;
}

export const LicenseModal: React.FC<LicenseModalProps> = ({ strings, onClose }) => {
  const titleId = useId();
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/55 p-3 font-mono sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      data-testid="quest-license-modal"
    >
      <QuestOverlayPanel
        labelledBy={titleId}
        onDismiss={onClose}
        className="flex max-h-[85dvh] max-w-lg flex-col"
      >
        <QuestOverlayClose
          testId="quest-license-close"
          onClick={onClose}
          label={strings.close}
        />

        <div className="overflow-y-auto overscroll-contain p-5 pt-6 text-center text-xs leading-relaxed text-[#241c17] sm:p-6">
          <h2 id={titleId} className="pr-8 pl-8 text-base font-extrabold tracking-tight text-[#241c17] sm:text-lg">
            {strings.licenseTitle}
          </h2>
          <p className="mt-3 text-[#574b42]">{strings.licenseIntro}</p>

          <div className={`${overlaySection} mt-4 space-y-2 p-3 text-left`}>
            <p className="font-bold text-[#704c24]">{strings.licenseCode}</p>
            <p className="font-bold text-[#286044]">{strings.licenseContent}</p>
          </div>

          <p className="mt-3 text-[11px] text-[#574b42]">{strings.licensePortNote}</p>

          <div className={`${overlaySection} mt-3 p-3 text-left text-[11px]`}>
            <div className="font-extrabold text-[#241c17]">Controls</div>
            <p className="mt-1 text-[#574b42]">{strings.controlsHintDesktop}</p>
          </div>
        </div>
      </QuestOverlayPanel>
    </div>
  );
};

export interface QuestSettingsModalProps {
  lang: QuestLang;
  strings: QuestUIStrings;
  playerName: string;
  sfxMuted: boolean;
  bgmMuted: boolean;
  onToggleSfx: () => void;
  onToggleBgm: () => void;
  onSelectLang: (nextLang: QuestLang) => void;
  onSaveNickname: (nextName: string) => void;
  onResetSave: () => void;
  isPwaInstalled?: boolean;
  pushPermission?: NotificationPermission | 'unsupported';
  onInstallPwa?: () => void;
  onClose: () => void;
}

export const QuestSettingsModal: React.FC<QuestSettingsModalProps> = ({
  lang,
  strings,
  playerName,
  sfxMuted,
  bgmMuted,
  onToggleSfx,
  onToggleBgm,
  onSelectLang,
  onSaveNickname,
  onResetSave,
  isPwaInstalled = false,
  pushPermission = 'default',
  onInstallPwa,
  onClose,
}) => {
  const isKo = lang === 'ko';
  const [nicknameDraft, setNicknameDraft] = useState(playerName);
  const [confirmReset, setConfirmReset] = useState(false);
  const [infoExpanded, setInfoExpanded] = useState(false);
  const [viewMode, setViewModeState] = useState<DiaViewMode>(() => getDiaViewMode());
  const titleId = useId();

  useEffect(() => subscribeDiaViewMode(setViewModeState), []);
  const infoId = useId();
  const resetButtonRef = useRef<HTMLButtonElement>(null);
  const restoreResetFocus = useRef(false);

  useEffect(() => {
    setNicknameDraft(playerName);
  }, [playerName]);

  useEffect(() => {
    if (!confirmReset && restoreResetFocus.current) {
      restoreResetFocus.current = false;
      resetButtonRef.current?.focus();
    }
  }, [confirmReset]);

  const handleSubmitNickname = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nicknameDraft.trim();
    if (!cleaned || cleaned === playerName) return;
    onSaveNickname(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#241c17]/55 p-3 sm:p-5"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      data-testid="quest-settings-modal"
    >
      <QuestOverlayPanel labelledBy={titleId} onDismiss={onClose} className="flex max-w-md flex-col">
        <QuestOverlayClose onClick={onClose} label={strings.close} testId="quest-settings-close" />

        {/* Header */}
        <div className="flex min-h-[60px] items-center gap-2 border-b border-[#ded3c7] px-4 py-3 pr-16">
          <Settings className="h-5 w-5" aria-hidden="true" />
          <h2 id={titleId} className="text-base font-extrabold sm:text-lg">
            {isKo ? '게임 설정' : 'Game Settings'}
          </h2>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain touch-pan-y p-3.5 text-xs sm:p-4">
          {/* 1. Audio: 효과음 / 배경음 */}
          <div className={`${overlaySection} space-y-2 p-3`}>
            <h3 className="text-xs font-bold">
              {isKo ? '사운드 설정' : 'Audio'}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="settings-sfx-toggle"
                onClick={onToggleSfx}
                aria-pressed={!sfxMuted}
                aria-label={isKo ? '효과음' : 'SFX'}
                className={`${sfxMuted ? overlaySecondary : overlaySelected} flex items-center justify-between gap-1`}
              >
                <span className="flex items-center gap-1.5">
                  {sfxMuted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
                  <span>{isKo ? '효과음' : 'SFX'}</span>
                </span>
                <span className="text-[10px] font-black">{sfxMuted ? 'OFF' : 'ON'}</span>
              </button>

              <button
                type="button"
                data-testid="settings-bgm-toggle"
                onClick={onToggleBgm}
                aria-pressed={!bgmMuted}
                aria-label={isKo ? '배경음' : 'BGM'}
                className={`${bgmMuted ? overlaySecondary : overlaySelected} flex items-center justify-between gap-1`}
              >
                <span className="flex items-center gap-1.5">
                  <Music className="h-4 w-4" aria-hidden="true" />
                  <span>{isKo ? '배경음' : 'BGM'}</span>
                </span>
                <span className="text-[10px] font-black">{bgmMuted ? 'OFF' : 'ON'}</span>
              </button>
            </div>
          </div>

          {/* 1B. 보기 설정 (3D 쿼터뷰 / 2D 클래식) */}
          <div className={`${overlaySection} space-y-2 p-3`}>
            <h3 className="text-xs font-bold">
              {isKo ? '보기 설정' : 'View Mode'}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="settings-view-3d"
                onClick={() => setDiaViewMode('3d')}
                aria-pressed={viewMode === '3d'}
                className={viewMode === '3d' ? overlaySelected : overlaySecondary}
              >
                {isKo ? '3D 쿼터뷰' : '3D Quarter-View'}
              </button>
              <button
                type="button"
                data-testid="settings-view-2d"
                onClick={() => setDiaViewMode('2d')}
                aria-pressed={viewMode === '2d'}
                className={viewMode === '2d' ? overlaySelected : overlaySecondary}
              >
                {isKo ? '2D 클래식' : '2D Classic'}
              </button>
            </div>
            <p className="text-[11px] leading-snug text-[#574b42]">
              {isKo
                ? '필드와 타워 전투 시점을 3D 쿼터뷰 또는 2D 클래식으로 즉시 전환합니다.'
                : 'Switch Field & Tower view instantly between 3D Quarter-View and 2D Classic.'}
            </p>
          </div>

          {/* 2. 언어 설정 */}
          <div className={`${overlaySection} space-y-2 p-3`}>
            <h3 className="flex items-center gap-1.5 text-xs font-bold">
              <Globe className="h-3.5 w-3.5" />
              <span>{isKo ? '언어 설정' : 'Language'}</span>
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="settings-lang-ko"
                onClick={() => onSelectLang('ko')}
                aria-pressed={lang === 'ko'}
                className={lang === 'ko' ? overlaySelected : overlaySecondary}
              >
                한국어 (KO)
              </button>
              <button
                type="button"
                data-testid="settings-lang-en"
                onClick={() => onSelectLang('en')}
                aria-pressed={lang === 'en'}
                className={lang === 'en' ? overlaySelected : overlaySecondary}
              >
                English (EN)
              </button>
            </div>
          </div>

          {/* 3. 닉네임 설정 */}
          <form
            onSubmit={handleSubmitNickname}
            data-testid="settings-nickname-section"
            className={`${overlaySection} space-y-2 p-3`}
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="settings-nickname-input"
                className="flex items-center gap-1.5 text-xs font-bold"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{isKo ? '닉네임 설정' : 'Nickname'}</span>
              </label>
              <span
                data-testid="settings-nickname-current"
                className="max-w-[140px] truncate text-xs text-[#574b42]"
              >
                {playerName}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                id="settings-nickname-input"
                data-testid="settings-nickname-input"
                type="text"
                value={nicknameDraft}
                onChange={(e) => setNicknameDraft(e.target.value)}
                maxLength={16}
                placeholder={isKo ? '카단' : 'Kadan'}
                className={`min-h-11 min-w-0 flex-1 rounded-sm border border-[#95877a] bg-[#faf7f0] px-2.5 text-base placeholder:text-[#66574c] sm:text-sm ${overlayFocus}`}
              />
              <button
                type="submit"
                data-testid="settings-nickname-save-btn"
                disabled={!nicknameDraft.trim() || nicknameDraft.trim() === playerName}
                className={`${overlayPrimary} min-h-12 shrink-0`}
              >
                {isKo ? '변경' : 'Save'}
              </button>
            </div>
          </form>

          {/* 3B. 푸시알림설정 (PWA 앱 설치 + 알림 허용) */}
          <div className={`${overlaySection} space-y-2 p-3`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-bold">
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isKo ? '푸시알림설정' : 'Push Notifications'}</span>
              </h3>
              <span className="text-[10px] font-black text-[#574b42]">
                {pushPermission === 'granted' ? 'ON' : isPwaInstalled ? 'PWA' : 'OFF'}
              </span>
            </div>
            <button
              type="button"
              data-testid="settings-pwa-install-btn"
              onClick={() => {
                onClose();
                onInstallPwa?.();
              }}
              className={`${overlaySelected} flex w-full items-center justify-center gap-2`}
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span>{isKo ? '푸시알림설정' : 'Push Notification Settings'}</span>
            </button>
          </div>

          {/* 4. 데이터 초기화 */}
          <div className={`${overlaySection} space-y-2 p-3`}>
            <h3 className="flex items-center gap-1.5 text-xs font-bold">
              <Trash2 className="h-3.5 w-3.5" />
              <span>{isKo ? '데이터 초기화' : 'Reset Data'}</span>
            </h3>
            {!confirmReset ? (
              <button
                type="button"
                data-testid="settings-reset-btn"
                ref={resetButtonRef}
                onClick={() => setConfirmReset(true)}
                className={`${overlaySecondary} flex w-full items-center justify-center gap-2`}
              >
                <RotateCcw className="h-4 w-4" />
                <span>{strings.resetSave}</span>
              </button>
            ) : (
              <div className="space-y-2 border border-[#d7a9a6] bg-[#f8ebe7] p-3">
                <p role="alert" className="text-xs leading-relaxed">
                  {isKo
                    ? '모든 레벨, 장비, 골드, 연대기, 튜토리얼 기록이 초기화됩니다. 정말 진행할까요?'
                    : 'All levels, gear, gold, chronicles, and tutorial progress will be erased. Continue?'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="settings-reset-confirm-btn"
                    onClick={() => {
                      setConfirmReset(false);
                      onResetSave();
                      onClose();
                    }}
                    className={overlayPrimary}
                  >
                    {isKo ? '초기화 확인' : 'Confirm Reset'}
                  </button>
                  <button
                    type="button"
                    data-testid="settings-reset-cancel-btn"
                    autoFocus
                    onClick={() => {
                      restoreResetFocus.current = true;
                      setConfirmReset(false);
                    }}
                    className={overlaySecondary}
                  >
                    {isKo ? '취소' : 'Cancel'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 5. 인포메이션 (게임 정보 / 조작 / 라이선스) */}
          <div className={overlaySection} data-testid="settings-info-section">
            <button
              type="button"
              data-testid="settings-info-toggle"
              onClick={() => setInfoExpanded((prev) => !prev)}
              aria-expanded={infoExpanded}
              aria-controls={infoId}
              className={`flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-xs font-bold hover:bg-[#efe5d8] ${overlayFocus}`}
            >
              <span className="flex items-center gap-1.5">
                <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{isKo ? '인포메이션 (게임 정보 · 라이선스)' : 'Information & License'}</span>
              </span>
              {infoExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
              <div id={infoId} hidden={!infoExpanded} className="space-y-2 border-t border-[#ded3c7] bg-[#faf7f0] p-3 text-xs leading-relaxed">
                <div className="font-extrabold text-[#231f1a]">{strings.licenseTitle}</div>
                <p>{strings.licenseIntro}</p>
                <div className="space-y-1 border border-[#c9bfa3] bg-[#ebe4cd] p-2">
                  <p className="font-bold text-[#7c2d12]">{strings.licenseCode}</p>
                  <p className="font-bold text-[#1d4ed8]">{strings.licenseContent}</p>
                </div>
                <p className="text-[#4a4337]">{strings.licensePortNote}</p>
                <div className="border border-[#c9bfa3] bg-[#ebe4cd] p-2">
                  <div className="font-bold text-[#231f1a]">{isKo ? '조작 안내' : 'Controls'}</div>
                  <p className="mt-0.5 text-[#4a4337]">{strings.controlsHintDesktop}</p>
                </div>
              </div>
          </div>
        </div>
      </QuestOverlayPanel>
    </div>
  );
};
