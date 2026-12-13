import {
  KADAN_JOURNEY_EPISODES,
  type KadanJourneyEpisodeDef,
  getJourneyEpisodeDef,
} from '../hearthstone/kadanJourneyData';
import { applyEnEpisodeLocalization } from '../hearthstone/kadanJourneyEnData';
import {
  getStoryEpisodeEncounter,
  resolveDialogueSpriteUrl,
} from '../hearthstone/storyEncounterData';
import { PORTRAITS } from './storyCampaign';
import type { QuestLang } from './types';

export interface EpisodeStoryBrief {
  episode: number;
  actNumber: number;
  actTitle: string;
  isActStart: boolean;
  title: string;
  location: string;
  prevContext: string;
  oneLine: string;
  synopsis: string;
  synopsisLines: string[];
  coverUrl: string;
  novelUrl: string;
  webtoonUrl: string;
}

export interface PrologueRecapSlide {
  episode: number;
  title: string;
  location: string;
  summary: string;
  coverUrl: string;
}

export interface BossPhaseDialogue {
  speaker: string;
  title: string;
  quote: string;
  cutoutUrl: string;
  speakerSide: 'boss' | 'hero';
}

export interface StorybookEntry {
  episode: number;
  actNumber: number;
  actTitle: string;
  title: string;
  location: string;
  synopsis: string;
  oneLine: string;
  coverUrl: string;
  novelUrl: string;
  webtoonUrl: string;
  cleared: boolean;
}

const ACT_START_EPISODES = new Set([1, 9, 17, 25, 33]);

function webtoonV2CoverUrl(episode: number, lang: QuestLang, slice = 'slice_01.webp'): string {
  const safeEp = Math.max(1, Math.min(40, Math.floor(episode || 1)));
  const langDir = lang === 'en' ? 'en' : 'ko';
  return `/webtoon-v2/${langDir}/ep${String(safeEp).padStart(2, '0')}/${slice}`;
}

function upgradeToV2PortraitUrl(rawUrl: string): string {
  if (/107_Ysela|034_Ysela/i.test(rawUrl)) return PORTRAITS.ysela;
  if (/061_Lucian/i.test(rawUrl)) return PORTRAITS.lucian;
  if (/049_Hercul/i.test(rawUrl)) return PORTRAITS.hercul;
  if (/043_Balian/i.test(rawUrl)) return PORTRAITS.balian;
  if (/070_Aila/i.test(rawUrl)) return PORTRAITS.aila;
  if (/081_Fenrir/i.test(rawUrl)) return PORTRAITS.fenrir;
  if (/046_Rondol/i.test(rawUrl)) return PORTRAITS.rondol;
  if (/051_Walker/i.test(rawUrl)) return PORTRAITS.walker;
  if (/063_Eliana/i.test(rawUrl)) return PORTRAITS.eliana;
  if (/064_Titania/i.test(rawUrl)) return PORTRAITS.titania;
  if (/090_Pegasus/i.test(rawUrl)) return PORTRAITS.pegasus;
  return rawUrl;
}

function splitSynopsisChunks(text: string): string[] {
  const clean = (text || '').trim();
  if (!clean) return [];
  const raw = clean
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (raw.length <= 1 && clean.length > 135) {
    const mid = Math.floor(clean.length / 2);
    const clauseRe = /[,;—–]\s+/g;
    let bestBreak = -1;
    let bestDist = Infinity;
    let m: RegExpExecArray | null;
    while ((m = clauseRe.exec(clean)) !== null) {
      const idx = m.index + m[0].length;
      if (idx > 24 && idx < clean.length - 24) {
        const dist = Math.abs(idx - mid);
        if (dist < bestDist) {
          bestDist = dist;
          bestBreak = idx;
        }
      }
    }
    if (bestBreak > 0) {
      return [clean.slice(0, bestBreak).trim(), clean.slice(bestBreak).trim()];
    }
  }
  return raw.slice(0, 4);
}

const HANGUL_RE = /[\u3131-\u318e\uac00-\ud7a3]/;

/** EN mode must never surface untranslated Korean text: fall back to the given English text. */
function enSafe(text: string | undefined, lang: QuestLang, fallback: string): string {
  if (lang === 'ko') return text || fallback;
  return text && !HANGUL_RE.test(text) ? text : fallback;
}

function getLocalizedJourneyDef(episode: number, lang: QuestLang): KadanJourneyEpisodeDef {
  const base = getJourneyEpisodeDef(episode);
  return lang === 'en' ? applyEnEpisodeLocalization(base) : base;
}

export function getEpisodeStoryBrief(episode: number, lang: QuestLang): EpisodeStoryBrief {
  const isKo = lang === 'ko';
  const safeEp = Math.max(1, Math.min(40, Math.floor(episode || 1)));
  const epDef = getLocalizedJourneyDef(safeEp, lang);
  const oneLine = epDef.oneLineKo;
  const synopsis = enSafe(epDef.synopsisKo, lang, oneLine);
  const synopsisLines = splitSynopsisChunks(synopsis).filter(
    (line) => isKo || !HANGUL_RE.test(line),
  );
  return {
    episode: epDef.episode,
    actNumber: epDef.actNumber,
    actTitle: epDef.actTitle,
    isActStart: ACT_START_EPISODES.has(epDef.episode),
    title: isKo ? epDef.titleKo : epDef.titleEn || epDef.titleKo,
    location: epDef.locationKo,
    prevContext: enSafe(epDef.prevContextKo, lang, ''),
    oneLine,
    synopsis,
    synopsisLines: synopsisLines.length > 0 ? synopsisLines : [oneLine],
    coverUrl: webtoonV2CoverUrl(safeEp, lang),
    novelUrl: epDef.novelEpisodeUrl || `/book?ep=${safeEp}`,
    webtoonUrl: epDef.webtoonEpisodeUrl || `/webtoon?ep=${safeEp}`,
  };
}

export function getPrologueRecapSlides(lang: QuestLang): PrologueRecapSlide[] {
  return [1, 2, 3].map((ep) => {
    const def = getLocalizedJourneyDef(ep, lang);
    return {
      episode: ep,
      title: lang === 'ko' ? def.titleKo : def.titleEn || def.titleKo,
      location: def.locationKo,
      summary: `${enSafe(def.prevContextKo, lang, '')} ${def.oneLineKo}`.trim(),
      coverUrl: webtoonV2CoverUrl(ep, lang, 'slice_02.webp'),
    };
  });
}

export function getBossPhaseDialogue(
  episode: number,
  phase: 'hp70' | 'hp35',
  lang: QuestLang,
): BossPhaseDialogue | null {
  const isKo = lang === 'ko';
  const enc = getStoryEpisodeEncounter(Math.max(1, Math.min(40, episode || 1)));
  if (!enc || enc.lines.length === 0) return null;

  const targetIdx =
    phase === 'hp70'
      ? Math.min(1, enc.lines.length - 1)
      : enc.lines.length - 1;
  const turn = enc.lines[targetIdx];
  const isLeft = turn.side === 'LEFT';
  const rawSprite = isLeft ? enc.leftSpriteUrl : enc.rightSpriteUrl;
  const cutoutUrl = upgradeToV2PortraitUrl(resolveDialogueSpriteUrl(rawSprite) || PORTRAITS.kadan);

  return {
    speaker: isKo ? turn.speakerKo : turn.speakerEn,
    title:
      phase === 'hp70'
        ? isKo
          ? `제${episode}화 대결 대사`
          : `EP ${episode} Clash Dialogue`
        : isKo
          ? `제${episode}화 절정 대사`
          : `EP ${episode} Climax`,
    quote: isKo ? turn.textKo : turn.textEn,
    cutoutUrl,
    speakerSide: isLeft ? 'hero' : 'boss',
  };
}

export function getStorybookEntries(
  clearedStages: number[],
  highestUnlockedStage: number,
  currentStage: number,
  lang: QuestLang,
): StorybookEntry[] {
  const clearedSet = new Set(clearedStages);
  const maxEp = Math.max(1, Math.min(40, Math.max(highestUnlockedStage, currentStage, ...clearedStages, 1)));
  const out: StorybookEntry[] = [];
  for (const epDef of KADAN_JOURNEY_EPISODES) {
    if (epDef.episode > maxEp) break;
    const loc = getLocalizedJourneyDef(epDef.episode, lang);
    const cleared = clearedSet.has(epDef.episode);
    out.push({
      episode: epDef.episode,
      actNumber: loc.actNumber,
      actTitle: loc.actTitle,
      title: lang === 'ko' ? loc.titleKo : loc.titleEn || loc.titleKo,
      location: loc.locationKo,
      synopsis: loc.synopsisKo,
      oneLine: loc.oneLineKo,
      coverUrl: webtoonV2CoverUrl(epDef.episode, lang),
      novelUrl: loc.novelEpisodeUrl || `/book?ep=${epDef.episode}`,
      webtoonUrl: loc.webtoonEpisodeUrl || `/webtoon?ep=${epDef.episode}`,
      cleared,
    });
  }
  return out;
}
