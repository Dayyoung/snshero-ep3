import type { QuestLang } from './types';

export const COLOSSEUM_STORAGE_KEY = 'snshero_colosseum_state_v1';

export interface ColosseumState {
  aiKillStreak: number;
  bestKillStreak: number;
  totalAiKills: number;
  pvpWins: number;
  pvpLosses: number;
  updatedAt: number;
}

export interface ColosseumAiFighter {
  tier: number;
  nameKo: string;
  nameEn: string;
  titleKo: string;
  titleEn: string;
  portraitUrl: string;
  maxHp: number;
  atk: number;
  def: number;
  critPct: number;
  rewardGold: number;
  scalePct: number;
}

const AI_TIERS: Array<{
  nameKo: string;
  nameEn: string;
  titleKo: string;
  titleEn: string;
  portraitUrl: string;
}> = [
  {
    nameKo: '수련 검투사 카일',
    nameEn: 'Initiate Gladiator Kyle',
    titleKo: '신입 도전자',
    titleEn: 'Novice Challenger',
    portraitUrl: '/quest-assets/webtoon/portraits/kadan.webp',
  },
  {
    nameKo: '철갑 백부장 바르토',
    nameEn: 'Iron Centurion Barto',
    titleKo: '강철의 수문장',
    titleEn: 'Steel Gatekeeper',
    portraitUrl: '/hs-assets/characters/cutouts/040_Colossus.webp',
  },
  {
    nameKo: '붉은 학살자 볼튼',
    nameEn: 'Crimson Executioner Bolton',
    titleKo: '피의 연승 파괴자',
    titleEn: 'Streak Breaker',
    portraitUrl: '/hs-assets/characters/cutouts/011_Ignis.webp',
  },
  {
    nameKo: '투기장 챔피언 아르투스',
    nameEn: 'Arena Champion Artus',
    titleKo: '죽음의 기사',
    titleEn: 'Death Knight Regent',
    portraitUrl: '/hs-assets/characters/cutouts/060_Death_Knight_Artus.webp',
  },
  {
    nameKo: '심연의 검투왕 벨페고르',
    nameEn: 'Abyssal King Belphegor',
    titleKo: '심연 정복자',
    titleEn: 'Abyss Conqueror',
    portraitUrl: '/hs-assets/bosses/cutouts/belphegor.webp',
  },
  {
    nameKo: '불멸의 패왕 레비아탄',
    nameEn: 'Immortal Overlord Leviathan',
    titleKo: '전설의 최강 AI',
    titleEn: 'Apex Arena Legend',
    portraitUrl: '/hs-assets/bosses/cutouts/leviathan.webp',
  },
];

export function loadColosseumState(): ColosseumState {
  if (typeof window === 'undefined') {
    return {
      aiKillStreak: 0,
      bestKillStreak: 0,
      totalAiKills: 0,
      pvpWins: 0,
      pvpLosses: 0,
      updatedAt: Date.now(),
    };
  }
  try {
    const raw = window.localStorage.getItem(COLOSSEUM_STORAGE_KEY);
    if (!raw) throw new Error('empty');
    const parsed = JSON.parse(raw) as Partial<ColosseumState>;
    return {
      aiKillStreak: Math.max(0, Math.floor(Number(parsed.aiKillStreak) || 0)),
      bestKillStreak: Math.max(0, Math.floor(Number(parsed.bestKillStreak) || 0)),
      totalAiKills: Math.max(0, Math.floor(Number(parsed.totalAiKills) || 0)),
      pvpWins: Math.max(0, Math.floor(Number(parsed.pvpWins) || 0)),
      pvpLosses: Math.max(0, Math.floor(Number(parsed.pvpLosses) || 0)),
      updatedAt: Number(parsed.updatedAt) || Date.now(),
    };
  } catch {
    return {
      aiKillStreak: 0,
      bestKillStreak: 0,
      totalAiKills: 0,
      pvpWins: 0,
      pvpLosses: 0,
      updatedAt: Date.now(),
    };
  }
}

export function saveColosseumState(state: ColosseumState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COLOSSEUM_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function buildColosseumAiOpponent(
  playerLevel: number,
  playerMaxHp: number,
  state: ColosseumState,
): ColosseumAiFighter {
  const streak = Math.max(0, state.aiKillStreak);
  const total = Math.max(0, state.totalAiKills);
  // Progressive scaling: killing many AIs steadily ramps difficulty & current kill streak amplifies it sharply
  const escalationFactor = 1 + streak * 0.24 + total * 0.08;
  const tierIndex = Math.min(
    AI_TIERS.length - 1,
    Math.floor((streak + Math.floor(total / 2)) / 2),
  );
  const tier = AI_TIERS[tierIndex];
  const baseHp = Math.max(220, Math.round(playerMaxHp * 0.92) + playerLevel * 18);
  const maxHp = Math.round(baseHp * escalationFactor);
  const atk = Math.max(18, Math.round((20 + playerLevel * 2.4) * (1 + streak * 0.18 + total * 0.06)));
  const def = Math.round((4 + playerLevel * 0.7) * (1 + streak * 0.14));
  const critPct = Math.min(48, 8 + streak * 4 + Math.floor(total * 1.5));
  const rewardGold = Math.round(160 + streak * 75 + playerLevel * 12);
  return {
    tier: tierIndex + 1,
    nameKo: `${tier.nameKo}${streak > 0 ? ` (Lv.+${streak})` : ''}`,
    nameEn: `${tier.nameEn}${streak > 0 ? ` (Tier +${streak})` : ''}`,
    titleKo: tier.titleKo,
    titleEn: tier.titleEn,
    portraitUrl: tier.portraitUrl,
    maxHp,
    atk,
    def,
    critPct,
    rewardGold,
    scalePct: Math.round(escalationFactor * 100),
  };
}

export function recordColosseumAiVictory(): ColosseumState {
  const cur = loadColosseumState();
  const nextStreak = cur.aiKillStreak + 1;
  const next: ColosseumState = {
    ...cur,
    aiKillStreak: nextStreak,
    bestKillStreak: Math.max(cur.bestKillStreak, nextStreak),
    totalAiKills: cur.totalAiKills + 1,
    updatedAt: Date.now(),
  };
  saveColosseumState(next);
  return next;
}

export function recordColosseumAiDefeat(): ColosseumState {
  const cur = loadColosseumState();
  const next: ColosseumState = {
    ...cur,
    aiKillStreak: 0,
    updatedAt: Date.now(),
  };
  saveColosseumState(next);
  return next;
}

export function formatColosseumStreakLabel(streak: number, lang: QuestLang): string {
  return lang === 'ko' ? `${streak}연속 처치` : `${streak} Kill Streak`;
}
