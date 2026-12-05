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

function splitSynopsisChunks(text: string): string[] {
  const clean = (text || '').trim();
  if (!clean) return [];
  const raw = clean
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (raw.length <= 1 && clean.length > 90) {
    const mid = Math.floor(clean.length / 2);
    const spaceIdx = clean.indexOf(' ', mid);
    if (spaceIdx > 20) {
      return [clean.slice(0, spaceIdx).trim(), clean.slice(spaceIdx + 1).trim()];
    }
  }
  return raw.slice(0, 4);
}

function getLocalizedJourneyDef(episode: number, lang: QuestLang): KadanJourneyEpisodeDef {
  const base = getJourneyEpisodeDef(episode);
  return lang === 'en' ? applyEnEpisodeLocalization(base) : base;
}

export function getEpisodeStoryBrief(episode: number, lang: QuestLang): EpisodeStoryBrief {
  const isKo = lang === 'ko';
  if (episode <= 0) {
    return {
      episode: 0,
      actNumber: 0,
      actTitle: isKo ? '서장 · 엘윈마을 수련장' : 'Prologue · Elwin Training Grounds',
      isActStart: true,
      title: isKo ? '별의 검을 쥐기 전, 기초 수련' : 'Before the Star Blade · Basic Training',
      location: isKo ? '엘윈마을 앞마당 수련장' : 'Elwin Village Training Grounds',
      prevContext: isKo
        ? '패전국의 변방 설원에서 자란 카단은 성기사 헤르쿨과 양부 발리안의 가르침 아래 첫 검술을 익힙니다.'
        : 'Raised on the snowy frontier, Kadan learns his first swordsmanship under Paladin Hercul and stepfather Balian.',
      oneLine: isKo
        ? '허수아비 수련으로 기초 전투를 익히고 북방의 진실을 향한 모험을 준비하세요.'
        : 'Master combat fundamentals on the Scarecrow Bot before setting out into the northern saga.',
      synopsis: isKo
        ? '성기사 헤르쿨에게 받은 은빛 단검을 품고, 카단은 허수아비 봇과의 실전 훈련을 마친 뒤 엘윈마을의 거대한 운명 속으로 첫걸음을 내딛습니다.'
        : 'Carrying the silver dagger from Paladin Hercul, Kadan completes his training drill and steps into the sweeping destiny of Elwin Village.',
      synopsisLines: isKo
        ? [
            '패전국의 변방 엘윈 설원에서 양부 발리안과 함께 자란 소년 카단.',
            '성기사 헤르쿨의 지도 아래 허수아비 수련을 마치고 진정한 여정을 시작합니다.',
          ]
        : [
            'Young Kadan grows up on the snowy Elwin frontier under Balian’s care.',
            'Complete the Scarecrow drill under Paladin Hercul to launch the 40-episode saga.',
          ],
      coverUrl: '/webtoon-assets/episode_01/scene_01.webp',
      novelUrl: '/book?ep=1',
      webtoonUrl: '/webtoon?ep=1',
    };
  }

  const epDef = getLocalizedJourneyDef(episode, lang);
  const synopsisLines = splitSynopsisChunks(epDef.synopsisKo);
  return {
    episode: epDef.episode,
    actNumber: epDef.actNumber,
    actTitle: epDef.actTitle,
    isActStart: ACT_START_EPISODES.has(epDef.episode),
    title: isKo ? epDef.titleKo : epDef.titleEn || epDef.titleKo,
    location: epDef.locationKo,
    prevContext: epDef.prevContextKo,
    oneLine: epDef.oneLineKo,
    synopsis: epDef.synopsisKo,
    synopsisLines: synopsisLines.length > 0 ? synopsisLines : [epDef.oneLineKo],
    coverUrl: epDef.coverIllustrationUrl || `/webtoon-assets/episode_${String(episode).padStart(2, '0')}/scene_01.webp`,
    novelUrl: epDef.novelEpisodeUrl || `/book?ep=${episode}`,
    webtoonUrl: epDef.webtoonEpisodeUrl || `/webtoon?ep=${episode}`,
  };
}

export function getPrologueRecapSlides(lang: QuestLang): PrologueRecapSlide[] {
  return [1, 2, 3].map((ep) => {
    const def = getLocalizedJourneyDef(ep, lang);
    return {
      episode: ep,
      title: lang === 'ko' ? def.titleKo : def.titleEn || def.titleKo,
      location: def.locationKo,
      summary: `${def.prevContextKo} ${def.oneLineKo}`.trim(),
      coverUrl:
        def.coverIllustrationUrl || `/webtoon-assets/episode_${String(ep).padStart(2, '0')}/scene_04.webp`,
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
      : enc.lines.length >= 3
        ? enc.lines.length - 1
        : enc.lines.length - 1;
  const turn = enc.lines[targetIdx];
  const isLeft = turn.side === 'LEFT';
  const rawSprite = isLeft ? enc.leftSpriteUrl : enc.rightSpriteUrl;
  const cutoutUrl = resolveDialogueSpriteUrl(rawSprite) || PORTRAITS.kadan;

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
  const maxEp = Math.max(3, Math.min(40, Math.max(highestUnlockedStage, currentStage, ...clearedStages, 0)));
  const out: StorybookEntry[] = [];
  for (const epDef of KADAN_JOURNEY_EPISODES) {
    if (epDef.episode > maxEp) break;
    const loc = getLocalizedJourneyDef(epDef.episode, lang);
    const cleared =
      epDef.episode <= 3
        ? clearedSet.has(0) || highestUnlockedStage >= 4 || currentStage >= 4
        : clearedSet.has(epDef.episode);
    out.push({
      episode: epDef.episode,
      actNumber: loc.actNumber,
      actTitle: loc.actTitle,
      title: lang === 'ko' ? loc.titleKo : loc.titleEn || loc.titleKo,
      location: loc.locationKo,
      synopsis: loc.synopsisKo,
      oneLine: loc.oneLineKo,
      coverUrl:
        loc.coverIllustrationUrl ||
        `/webtoon-assets/episode_${String(epDef.episode).padStart(2, '0')}/scene_01.webp`,
      novelUrl: loc.novelEpisodeUrl || `/book?ep=${epDef.episode}`,
      webtoonUrl: loc.webtoonEpisodeUrl || `/webtoon?ep=${epDef.episode}`,
      cleared,
    });
  }
  return out;
}
