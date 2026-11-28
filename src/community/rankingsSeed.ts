import type { GlobalRankingEntry } from './communityService';

interface SeedInput {
  peer_id: string;
  nickname: string;
  badge_icon: string;
  title_text: string;
  guild_id: string | null;
  guild_tag: string | null;
  rank_tier: number;
  rank_stars: number;
  ranked_wins: number;
  ranked_losses: number;
  bogart_wins: number;
  bogart_net_gold: number;
  journey_episode: number;
  journey_reincarnation: number;
  minutesAgo: number;
}

function buildRankingEntry(raw: SeedInput): GlobalRankingEntry {
  const total = raw.ranked_wins + raw.ranked_losses;
  const win_rate = total > 0 ? Number(((raw.ranked_wins / total) * 100).toFixed(2)) : 0;
  const score =
    (26 - Math.min(25, Math.max(0, raw.rank_tier))) * 120 +
    raw.rank_stars * 35 +
    raw.ranked_wins * 40 +
    raw.bogart_wins * 25 +
    raw.journey_episode * 15 +
    raw.journey_reincarnation * 500;

  return {
    peer_id: raw.peer_id,
    nickname: raw.nickname,
    badge_icon: raw.badge_icon,
    title_text: raw.title_text,
    guild_id: raw.guild_id,
    guild_tag: raw.guild_tag,
    rank_tier: raw.rank_tier,
    rank_stars: raw.rank_stars,
    ranked_wins: raw.ranked_wins,
    ranked_losses: raw.ranked_losses,
    win_rate,
    bogart_wins: raw.bogart_wins,
    bogart_net_gold: raw.bogart_net_gold,
    journey_episode: raw.journey_episode,
    journey_reincarnation: raw.journey_reincarnation,
    score,
    updated_at: new Date(Date.UTC(2026, 10, 29, 8, 0, 0) - raw.minutesAgo * 60_000).toISOString(),
  };
}

const RAW_SEED_PLAYERS: SeedInput[] = [
  {
    peer_id: 'seed_rank_01',
    nickname: '카단서리검',
    badge_icon: '👑',
    title_text: '전설의 눈히어로',
    guild_id: 'guild_kadan_frost',
    guild_tag: 'KADN',
    rank_tier: 0,
    rank_stars: 12,
    ranked_wins: 146,
    ranked_losses: 52, // 198전 (73.7%)
    bogart_wins: 38,
    bogart_net_gold: 42500,
    journey_episode: 40,
    journey_reincarnation: 3,
    minutesAgo: 8,
  },
  {
    peer_id: 'seed_rank_02',
    nickname: 'FrostValkyrie',
    badge_icon: '❄️',
    title_text: '혹한의 대마도사',
    guild_id: 'guild_kadan_frost',
    guild_tag: 'KADN',
    rank_tier: 0,
    rank_stars: 8,
    ranked_wins: 124,
    ranked_losses: 52, // 176전 (70.5%)
    bogart_wins: 29,
    bogart_net_gold: 31200,
    journey_episode: 40,
    journey_reincarnation: 2,
    minutesAgo: 15,
  },
  {
    peer_id: 'seed_rank_03',
    nickname: '실리아질풍',
    badge_icon: '🌪️',
    title_text: '질풍의 결투자',
    guild_id: 'guild_silia_gale',
    guild_tag: 'SILA',
    rank_tier: 1,
    rank_stars: 4,
    ranked_wins: 109,
    ranked_losses: 53, // 162전 (67.3%)
    bogart_wins: 31,
    bogart_net_gold: 26400,
    journey_episode: 40,
    journey_reincarnation: 2,
    minutesAgo: 23,
  },
  {
    peer_id: 'seed_rank_04',
    nickname: 'ElwinPaladin',
    badge_icon: '🛡️',
    title_text: '엘윈 수호경',
    guild_id: 'guild_elwin_vanguard',
    guild_tag: 'ELWN',
    rank_tier: 2,
    rank_stars: 3,
    ranked_wins: 96,
    ranked_losses: 52, // 148전 (64.9%)
    bogart_wins: 22,
    bogart_net_gold: 18900,
    journey_episode: 40,
    journey_reincarnation: 1,
    minutesAgo: 31,
  },
  {
    peer_id: 'seed_rank_05',
    nickname: '보가트황금손',
    badge_icon: '🎲',
    title_text: '도박장 황제',
    guild_id: 'guild_deepforge',
    guild_tag: 'FORG',
    rank_tier: 3,
    rank_stars: 5,
    ranked_wins: 84,
    ranked_losses: 50, // 134전 (62.7%)
    bogart_wins: 54,
    bogart_net_gold: 68500,
    journey_episode: 37,
    journey_reincarnation: 1,
    minutesAgo: 42,
  },
  {
    peer_id: 'seed_rank_06',
    nickname: 'IgnisBlaze',
    badge_icon: '🔥',
    title_text: '불꽃 집행자',
    guild_id: 'guild_silia_gale',
    guild_tag: 'SILA',
    rank_tier: 4,
    rank_stars: 2,
    ranked_wins: 74,
    ranked_losses: 47, // 121전 (61.2%)
    bogart_wins: 19,
    bogart_net_gold: 11200,
    journey_episode: 40,
    journey_reincarnation: 1,
    minutesAgo: 55,
  },
  {
    peer_id: 'seed_rank_07',
    nickname: '달빛오카리나',
    badge_icon: '🎵',
    title_text: '정박의 연주자',
    guild_id: 'guild_elwin_vanguard',
    guild_tag: 'ELWN',
    rank_tier: 5,
    rank_stars: 4,
    ranked_wins: 65,
    ranked_losses: 44, // 109전 (59.6%)
    bogart_wins: 17,
    bogart_net_gold: 9400,
    journey_episode: 35,
    journey_reincarnation: 0,
    minutesAgo: 68,
  },
  {
    peer_id: 'seed_rank_08',
    nickname: 'IronforgeKing',
    badge_icon: '⚒️',
    title_text: '대장간 장인',
    guild_id: 'guild_deepforge',
    guild_tag: 'FORG',
    rank_tier: 6,
    rank_stars: 3,
    ranked_wins: 57,
    ranked_losses: 39, // 96전 (59.4%)
    bogart_wins: 24,
    bogart_net_gold: 15300,
    journey_episode: 32,
    journey_reincarnation: 0,
    minutesAgo: 79,
  },
  {
    peer_id: 'seed_rank_09',
    nickname: '눈보라사냥꾼',
    badge_icon: '🐺',
    title_text: '야수 조련사',
    guild_id: 'guild_kadan_frost',
    guild_tag: 'KADN',
    rank_tier: 8,
    rank_stars: 2,
    ranked_wins: 48,
    ranked_losses: 36, // 84전 (57.1%)
    bogart_wins: 14,
    bogart_net_gold: 6200,
    journey_episode: 29,
    journey_reincarnation: 0,
    minutesAgo: 95,
  },
  {
    peer_id: 'seed_rank_10',
    nickname: 'SylvanArrow',
    badge_icon: '🌿',
    title_text: '엘프 정찰대장',
    guild_id: 'guild_silia_gale',
    guild_tag: 'SILA',
    rank_tier: 9,
    rank_stars: 4,
    ranked_wins: 41,
    ranked_losses: 32, // 73전 (56.2%)
    bogart_wins: 12,
    bogart_net_gold: 4800,
    journey_episode: 26,
    journey_reincarnation: 0,
    minutesAgo: 112,
  },
  {
    peer_id: 'seed_rank_11',
    nickname: '바다수호자',
    badge_icon: '🌊',
    title_text: '심해의 현자',
    guild_id: 'guild_kadan_frost',
    guild_tag: 'KADN',
    rank_tier: 10,
    rank_stars: 3,
    ranked_wins: 35,
    ranked_losses: 29, // 64전 (54.7%)
    bogart_wins: 11,
    bogart_net_gold: 3900,
    journey_episode: 24,
    journey_reincarnation: 0,
    minutesAgo: 130,
  },
  {
    peer_id: 'seed_rank_12',
    nickname: 'ShadowUndead',
    badge_icon: '💀',
    title_text: '망자의 속삭임',
    guild_id: null,
    guild_tag: null,
    rank_tier: 11,
    rank_stars: 2,
    ranked_wins: 30,
    ranked_losses: 25, // 55전 (54.5%)
    bogart_wins: 9,
    bogart_net_gold: 2100,
    journey_episode: 21,
    journey_reincarnation: 0,
    minutesAgo: 145,
  },
  {
    peer_id: 'seed_rank_13',
    nickname: '대지거인콜로서스',
    badge_icon: '🪨',
    title_text: '강철 방벽',
    guild_id: 'guild_elwin_vanguard',
    guild_tag: 'ELWN',
    rank_tier: 12,
    rank_stars: 3,
    ranked_wins: 25,
    ranked_losses: 22, // 47전 (53.2%)
    bogart_wins: 8,
    bogart_net_gold: 1650,
    journey_episode: 18,
    journey_reincarnation: 0,
    minutesAgo: 164,
  },
  {
    peer_id: 'seed_rank_14',
    nickname: 'ToramGale',
    badge_icon: '⚡',
    title_text: '신속의 검객',
    guild_id: 'guild_silia_gale',
    guild_tag: 'SILA',
    rank_tier: 13,
    rank_stars: 2,
    ranked_wins: 21,
    ranked_losses: 18, // 39전 (53.8%)
    bogart_wins: 6,
    bogart_net_gold: 950,
    journey_episode: 16,
    journey_reincarnation: 0,
    minutesAgo: 188,
  },
  {
    peer_id: 'seed_rank_15',
    nickname: '은빛단검기사',
    badge_icon: '🗡️',
    title_text: '성소 수습기사',
    guild_id: 'guild_elwin_vanguard',
    guild_tag: 'ELWN',
    rank_tier: 14,
    rank_stars: 2,
    ranked_wins: 17,
    ranked_losses: 15, // 32전 (53.1%)
    bogart_wins: 5,
    bogart_net_gold: 700,
    journey_episode: 14,
    journey_reincarnation: 0,
    minutesAgo: 210,
  },
  {
    peer_id: 'seed_rank_16',
    nickname: 'LuckyDice77',
    badge_icon: '🎰',
    title_text: '행운의 주사위',
    guild_id: 'guild_deepforge',
    guild_tag: 'FORG',
    rank_tier: 15,
    rank_stars: 1,
    ranked_wins: 13,
    ranked_losses: 13, // 26전 (50.0%)
    bogart_wins: 10,
    bogart_net_gold: 4300,
    journey_episode: 12,
    journey_reincarnation: 0,
    minutesAgo: 240,
  },
  {
    peer_id: 'seed_rank_17',
    nickname: '에일라별빛',
    badge_icon: '✨',
    title_text: '별빛 치유사',
    guild_id: 'guild_elwin_vanguard',
    guild_tag: 'ELWN',
    rank_tier: 16,
    rank_stars: 2,
    ranked_wins: 11,
    ranked_losses: 10, // 21전 (52.4%)
    bogart_wins: 4,
    bogart_net_gold: 450,
    journey_episode: 10,
    journey_reincarnation: 0,
    minutesAgo: 265,
  },
  {
    peer_id: 'seed_rank_18',
    nickname: 'FenrirPack',
    badge_icon: '🐾',
    title_text: '설원의 추격자',
    guild_id: null,
    guild_tag: null,
    rank_tier: 17,
    rank_stars: 1,
    ranked_wins: 8,
    ranked_losses: 9, // 17전 (47.1%)
    bogart_wins: 3,
    bogart_net_gold: -200,
    journey_episode: 8,
    journey_reincarnation: 0,
    minutesAgo: 290,
  },
  {
    peer_id: 'seed_rank_19',
    nickname: '초보모험가민수',
    badge_icon: '⚔️',
    title_text: '엘윈 초심자',
    guild_id: 'guild_elwin_vanguard',
    guild_tag: 'ELWN',
    rank_tier: 18,
    rank_stars: 2,
    ranked_wins: 7,
    ranked_losses: 7, // 14전 (50.0%)
    bogart_wins: 2,
    bogart_net_gold: 300,
    journey_episode: 6,
    journey_reincarnation: 0,
    minutesAgo: 320,
  },
  {
    peer_id: 'seed_rank_20',
    nickname: 'DeckBuilderKR',
    badge_icon: '🃏',
    title_text: '카드 수집가',
    guild_id: 'guild_deepforge',
    guild_tag: 'FORG',
    rank_tier: 19,
    rank_stars: 1,
    ranked_wins: 5,
    ranked_losses: 6, // 11전 (45.5%)
    bogart_wins: 2,
    bogart_net_gold: 150,
    journey_episode: 5,
    journey_reincarnation: 0,
    minutesAgo: 350,
  },
];

export const DEFAULT_RANKINGS_SEED: GlobalRankingEntry[] = RAW_SEED_PLAYERS.map(buildRankingEntry).sort(
  (a, b) => b.score - a.score,
);
