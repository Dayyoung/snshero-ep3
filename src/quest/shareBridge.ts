import type { ArenaLaunchRequest, QuestLang } from './types';

export type QuestDeepLinkKind = 'challenge' | 'coop_invite' | 'webtoon' | 'novel' | 'cinema' | 'ost' | 'episode';

export interface QuestDeepLinkIntent {
  kind: QuestDeepLinkKind;
  episode: number | null;
  towerFloor: number | null;
  mode: string | null;
  style: 'defense' | 'awakening' | null;
  challenge: boolean;
  fromHero: string | null;
  kills: number | null;
  streak: number | null;
  actNumber: number | null;
  heroClass: string | null;
  heroLevel: number | null;
  powerScore: number | null;
  utmSource: string | null;
}

export interface VictoryShareParams {
  lang: QuestLang;
  mode: ArenaLaunchRequest['mode'] | 'stage_clear' | 'finale_ending' | 'act_clear';
  episode: number;
  stageTitle: string;
  heroName: string;
  kills?: number;
  towerFloor?: number;
  streak?: number;
  actNumber?: number;
  reincarnation?: number;
  prestigeTitle?: string;
  level?: number;
}

export type VictoryShareStatus = 'shared' | 'copied' | 'cancelled' | 'failed';

const CANONICAL_KO_GAME_URL = 'https://snshero.com/game';
const CANONICAL_EN_GAME_URL = 'https://snshero.com/en/game/';

const TRANSIENT_DEEP_LINK_KEYS = [
  'ep',
  'mode',
  'rhythm',
  'style',
  'challenge',
  'invite',
  'from_hero',
  'kills',
  'tower',
  'streak',
  'act',
  'cls',
  'lv',
  'pwr',
  'utm_source',
  'utm_medium',
  'utm_campaign',
] as const;

function sanitizeShortLabel(raw: string | null, maxLen = 16): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f<>`"'\\]/g, '')
    .trim()
    .slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

function parsePositiveInt(raw: string | null, min: number, max: number): number | null {
  if (!raw) return null;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < min) return null;
  return Math.min(max, n);
}

export function parseQuestDeepLink(search: string): QuestDeepLinkIntent | null {
  const sp = new URLSearchParams(search);
  const episode = parsePositiveInt(sp.get('ep'), 1, 40);
  const towerFloor = parsePositiveInt(sp.get('tower'), 1, 999);
  const mode = sanitizeShortLabel(sp.get('mode'), 24)?.toLowerCase() ?? null;
  const rawStyle = sanitizeShortLabel(sp.get('style'), 16)?.toLowerCase() ?? null;
  const style: 'defense' | 'awakening' | null =
    rawStyle === 'defense' || rawStyle === 'awakening' ? rawStyle : null;
  const challengeFlag = sp.get('challenge') === '1' || sp.get('challenge') === 'true';
  const inviteFlag = sp.get('invite') === '1' || sp.get('invite') === 'true';
  const fromHero = sanitizeShortLabel(sp.get('from_hero'), 16);
  const kills = parsePositiveInt(sp.get('kills'), 1, 999999);
  const streak = parsePositiveInt(sp.get('streak'), 1, 9999);
  const actNumber = parsePositiveInt(sp.get('act'), 1, 5);
  const heroClass = sanitizeShortLabel(sp.get('cls'), 20);
  const heroLevel = parsePositiveInt(sp.get('lv'), 1, 999);
  const powerScore = parsePositiveInt(sp.get('pwr'), 1, 9999999);
  const utmSource = sanitizeShortLabel(sp.get('utm_source'), 40)?.toLowerCase() ?? null;

  const isCinemaUtm = Boolean(utmSource && utmSource.includes('cinema'));
  const isOstUtm = Boolean(utmSource && utmSource.includes('ost'));
  const isCoopInviteUtm = Boolean(utmSource && utmSource.includes('coop_invite'));

  if (!episode && !towerFloor && !challengeFlag && !inviteFlag && !streak && !actNumber && !powerScore && !isCinemaUtm && !isOstUtm && !isCoopInviteUtm) {
    return null;
  }

  let kind: QuestDeepLinkKind = 'episode';
  if (inviteFlag || isCoopInviteUtm) {
    kind = 'coop_invite';
  } else if (challengeFlag || fromHero || powerScore) {
    kind = 'challenge';
  } else if (utmSource && utmSource.includes('webtoon')) {
    kind = 'webtoon';
  } else if (utmSource && (utmSource.includes('novel') || utmSource.includes('book'))) {
    kind = 'novel';
  } else if (isCinemaUtm) {
    kind = 'cinema';
  } else if (isOstUtm) {
    kind = 'ost';
  }

  return {
    kind,
    episode,
    towerFloor,
    mode,
    style,
    challenge: challengeFlag || Boolean(fromHero) || Boolean(powerScore),
    fromHero,
    kills,
    streak,
    actNumber,
    heroClass,
    heroLevel,
    powerScore,
    utmSource,
  };
}

export function buildStoryCompanionLinks(episode: number, lang: QuestLang): {
  novelUrl: string;
  webtoonUrl: string;
} {
  const safeEp = Math.max(1, Math.min(40, Math.round(episode || 1)));
  const langSuffix = lang === 'en' ? '&lang=en' : '';
  const novelBase = lang === 'en' ? '/en/book/' : '/book';
  const webtoonBase = lang === 'en' ? '/en/webtoon/' : '/webtoon';
  return {
    novelUrl: `${novelBase}?ep=${safeEp}${langSuffix}&utm_source=game_clear`,
    webtoonUrl: `${webtoonBase}?ep=${safeEp}${langSuffix}&utm_source=game_clear`,
  };
}

export function stripQuestDeepLinkParams(): void {
  if (typeof window === 'undefined') return;
  try {
    const sp = new URLSearchParams(window.location.search);
    let mutated = false;
    for (const key of TRANSIENT_DEEP_LINK_KEYS) {
      if (sp.has(key)) {
        sp.delete(key);
        mutated = true;
      }
    }
    if (!mutated) return;
    const qs = sp.toString();
    const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', cleanUrl);
  } catch {
    // ignore history errors in restricted sandboxes
  }
}

export function buildDeepLinkEntryToast(intent: QuestDeepLinkIntent, lang: QuestLang): string {
  const isKo = lang === 'ko';
  const ep = intent.episode ?? 1;
  if (intent.kind === 'coop_invite') {
    const inviter = intent.fromHero || (isKo ? '동료 모험가' : 'A fellow adventurer');
    return isKo
      ? `[친구 초대] ${inviter}님의 실시간 모험(EP ${ep})에 합류했습니다!`
      : `[Co-op Invite] Joined ${inviter}'s live adventure (EP ${ep})!`;
  }
  if (intent.kind === 'challenge') {
    const challenger = intent.fromHero || (isKo ? '모험가' : 'Adventurer');
    if (intent.mode === 'siege') {
      const capTag = intent.streak && intent.streak > 1
        ? (isKo ? ` (${intent.streak}회 정복)` : ` (${intent.streak} Captures)`)
        : '';
      return isKo
        ? `[도전장] ${challenger}님의 중앙 성채 공성전 정복${capTag} 기록에 도전합니다!`
        : `[Challenge] Beat ${challenger}'s Citadel Siege Conquest${capTag}!`;
    }
    if (intent.mode === 'colosseum' && intent.streak) {
      return isKo
        ? `[도전장] ${challenger}님의 콜로세움 ${intent.streak}연승 기록에 도전합니다!`
        : `[Challenge] Beat ${challenger}'s ${intent.streak}-Win Colosseum Streak!`;
    }
    if (intent.actNumber) {
      return isKo
        ? `[도전장] ${challenger}님의 ACT ${intent.actNumber} 클리어 기록에 도전합니다!`
        : `[Challenge] Beat ${challenger}'s ACT ${intent.actNumber} clear record!`;
    }
    if (intent.towerFloor) {
      return isKo
        ? `[도전장] ${challenger}님의 무한의 탑 ${intent.towerFloor}층 기록에 도전합니다!`
        : `[Challenge] Beat ${challenger}'s Infinite Tower Floor ${intent.towerFloor} run!`;
    }
    if (intent.powerScore) {
      const lvTag = intent.heroLevel ? ` Lv.${intent.heroLevel}` : '';
      const clsTag = intent.heroClass ? ` · ${intent.heroClass}` : '';
      return isKo
        ? `[도전장] ${challenger}${lvTag}${clsTag} (전투력 ${intent.powerScore.toLocaleString()}) 빌드에 도전합니다!`
        : `[Challenge] Beat ${challenger}${lvTag}${clsTag} (${intent.powerScore.toLocaleString()} Power) build!`;
    }
    if (intent.kills) {
      return isKo
        ? `[도전장] ${challenger}님의 EP ${ep} 기록(${intent.kills}처치)에 도전합니다!`
        : `[Challenge] Beat ${challenger}'s EP ${ep} run (${intent.kills} kills)!`;
    }
    return isKo
      ? `[도전장] ${challenger}님의 EP ${ep} 클리어 기록에 도전합니다!`
      : `[Challenge] Beat ${challenger}'s EP ${ep} clear record!`;
  }
  if (intent.kind === 'webtoon') {
    return isKo
      ? `웹툰 EP ${ep} 무대에 바로 입장했습니다!`
      : `Entered EP ${ep} straight from the Webtoon!`;
  }
  if (intent.kind === 'novel') {
    if (intent.style === 'defense') {
      return isKo
        ? `웹소설 EP ${ep} [수호의 결의] 선택으로 무대에 입장했습니다!`
        : `Entered EP ${ep} from the Webnovel with [Guard's Resolve]!`;
    }
    if (intent.style === 'awakening') {
      return isKo
        ? `웹소설 EP ${ep} [각성의 길] 선택으로 무대에 입장했습니다!`
        : `Entered EP ${ep} from the Webnovel with [Path of Awakening]!`;
    }
    return isKo
      ? `웹소설 EP ${ep} 무대에 바로 입장했습니다!`
      : `Entered EP ${ep} straight from the Webnovel!`;
  }
  if (intent.kind === 'cinema') {
    return isKo
      ? '엘윈 극장판 초대로 카단의 여정에 합류했습니다!'
      : "Joined Kadan's Journey from the Elwin Cinema invitation!";
  }
  if (intent.kind === 'ost') {
    return isKo
      ? 'SNSHero 공식 OST 링크로 모험을 시작했습니다!'
      : 'Started your adventure from the Official SNSHero OST!';
  }
  return isKo
    ? `EP ${ep} 에피소드 무대에 바로 입장했습니다!`
    : `Entered Episode ${ep} directly!`;
}

export function buildVictorySharePayload(params: VictoryShareParams): {
  url: string;
  title: string;
  text: string;
} {
  const isKo = params.lang === 'ko';
  const safeEp = Math.max(1, Math.min(40, Math.round(params.episode || 1)));
  const cleanHero = sanitizeShortLabel(params.heroName, 16) || (isKo ? '카단' : 'Kadan');
  const cleanTitle = params.stageTitle.replace(/^\[[^\]]+\]\s*/i, '').trim();

  const baseUrl = isKo ? CANONICAL_KO_GAME_URL : CANONICAL_EN_GAME_URL;
  const u = new URL(baseUrl);
  u.searchParams.set('ep', String(safeEp));
  u.searchParams.set('challenge', '1');
  u.searchParams.set('from_hero', cleanHero);
  if (params.kills && params.kills > 0) {
    u.searchParams.set('kills', String(Math.round(params.kills)));
  }
  if (params.mode === 'infinite_tower' && params.towerFloor) {
    u.searchParams.set('tower', String(Math.round(params.towerFloor)));
  }
  if (params.mode === 'colosseum') {
    u.searchParams.set('mode', 'colosseum');
    if (params.streak && params.streak > 0) {
      u.searchParams.set('streak', String(Math.round(params.streak)));
    }
  }
  if (params.mode === 'siege') {
    u.searchParams.set('mode', 'siege');
    if (params.streak && params.streak > 0) {
      u.searchParams.set('streak', String(Math.round(params.streak)));
    }
  }
  if (params.mode === 'act_clear' && params.actNumber) {
    u.searchParams.set('act', String(Math.round(params.actNumber)));
  }
  u.searchParams.set('lang', params.lang);
  const utmSource =
    params.mode === 'finale_ending'
      ? 'finale_share'
      : params.mode === 'colosseum'
        ? 'colosseum_share'
        : params.mode === 'siege'
          ? 'siege_share'
          : params.mode === 'act_clear'
            ? 'act_clear_share'
            : 'victory_share';
  u.searchParams.set('utm_source', utmSource);

  const url = u.toString();
  const ngBadge =
    params.reincarnation && params.reincarnation > 0
      ? isKo
        ? ` [환생 ${params.reincarnation}회차]`
        : ` [NG+${params.reincarnation}]`
      : '';

  if (params.mode === 'finale_ending') {
    const lvTag = params.level && params.level > 0 ? ` Lv.${params.level}` : '';
    const cleanPrestige = params.prestigeTitle ? sanitizeShortLabel(params.prestigeTitle, 28) : '';
    const prestigeTag = cleanPrestige ? ` [${cleanPrestige}]` : '';
    return {
      url,
      title: isKo
        ? `눈히어로 — 전 40화 완결 & 최종 보스 루시안 토벌!`
        : `SNSHero — All 40 Episodes Cleared & Final Boss Lucian Defeated!`,
      text: isKo
        ? `${cleanHero}${lvTag}${ngBadge}${prestigeTag} · 카단의 여정 전 40화 완결! 설치·로그인 없이 브라우저에서 바로 도전해 보세요.`
        : `${cleanHero}${lvTag}${ngBadge}${prestigeTag} completed all 40 episodes of Kadan's Journey! Challenge the campaign in your browser with zero install.`,
    };
  }

  if (params.mode === 'infinite_tower' && params.towerFloor) {
    return {
      url,
      title: isKo
        ? `눈히어로 — 무한의 탑 ${params.towerFloor}층 돌파!`
        : `SNSHero — Infinite Tower Floor ${params.towerFloor} Cleared!`,
      text: isKo
        ? `${cleanHero}${ngBadge} · 무한의 탑 ${params.towerFloor}층 돌파${params.kills ? ` (${params.kills}처치)` : ''}! 설치 없이 바로 도전해 보세요.`
        : `${cleanHero}${ngBadge} cleared Infinite Tower Floor ${params.towerFloor}${params.kills ? ` (${params.kills} kills)` : ''}! Challenge this run in your browser with zero install.`,
    };
  }

  if (params.mode === 'colosseum') {
    const streakCount = Math.max(1, Math.round(params.streak || 1));
    return {
      url,
      title: isKo
        ? `눈히어로 — 엘윈 콜로세움 ${streakCount}연승 달성!`
        : `SNSHero — ${streakCount}-Win Colosseum Streak!`,
      text: isKo
        ? `${cleanHero}${ngBadge} · 엘윈 콜로세움 ${streakCount}연승 달성${params.kills ? ` (누적 ${params.kills}처치)` : ''}! 설치·로그인 없이 투기장에서 이 기록을 깨보세요.`
        : `${cleanHero}${ngBadge} hit a ${streakCount}-Win Streak in Elwin Colosseum${params.kills ? ` (${params.kills} total KOs)` : ''}! Beat this record in your browser with zero install.`,
    };
  }

  if (params.mode === 'act_clear' && params.actNumber) {
    return {
      url,
      title: isKo
        ? `눈히어로 — ACT ${params.actNumber} 「${cleanTitle}」 완주!`
        : `SNSHero — ACT ${params.actNumber} "${cleanTitle}" Cleared!`,
      text: isKo
        ? `${cleanHero}${ngBadge} · 카단의 여정 ACT ${params.actNumber} 「${cleanTitle}」 클리어! 브라우저에서 0초 실행으로 바로 도전해 보세요.`
        : `${cleanHero}${ngBadge} cleared ACT ${params.actNumber} "${cleanTitle}" in Kadan's Journey! Play instantly in your browser with zero install.`,
    };
  }

  if (params.mode === 'siege') {
    const wins = params.streak && params.streak > 0 ? Math.round(params.streak) : 0;
    const winTag = wins > 1 ? (isKo ? ` (누적 ${wins}회 정복)` : ` (${wins} Total Captures)`) : '';
    return {
      url,
      title: isKo
        ? `눈히어로 — 중앙 성채 공성전 함락${winTag}!`
        : `SNSHero — Central Citadel Siege Victory${winTag}!`,
      text: isKo
        ? `${cleanHero}${ngBadge} · 중앙 성채 공성전 함락 성공${winTag}${params.kills ? ` · ${params.kills}처치` : ''}! 설치·로그인 없이 매시 30분 공성전에 합류해 보세요.`
        : `${cleanHero}${ngBadge} captured the Central Citadel${winTag}${params.kills ? ` · ${params.kills} kills` : ''}! Join the hourly World Siege in your browser with zero install.`,
    };
  }

  return {
    url,
    title: isKo
      ? `눈히어로 — EP ${safeEp} ${cleanTitle} 클리어!`
      : `SNSHero — EP ${safeEp} ${cleanTitle} Cleared!`,
    text: isKo
      ? `${cleanHero}${ngBadge} · EP ${safeEp} 「${cleanTitle}」 클리어${params.kills ? ` (${params.kills}처치)` : ''}! 설치·로그인 없이 바로 도전해 보세요.`
      : `${cleanHero}${ngBadge} cleared EP ${safeEp} "${cleanTitle}"${params.kills ? ` (${params.kills} kills)` : ''}! Challenge this run instantly with zero install.`,
  };
}

export function trackQuestGrowthEvent(
  eventName: string,
  params: Record<string, string | number | boolean | null | undefined>,
): void {
  if (typeof window === 'undefined') return;
  const gtagFn = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtagFn !== 'function') return;
  try {
    const cleanParams: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(params)) {
      if (v !== null && v !== undefined) cleanParams[k] = v;
    }
    gtagFn('event', eventName, cleanParams);
  } catch {
    // ignore analytics errors
  }
}

export function buildDeepLinkCtaLabel(intent: QuestDeepLinkIntent, lang: QuestLang): string {
  const isKo = lang === 'ko';
  const ep = intent.episode ?? 1;
  if (intent.kind === 'coop_invite') {
    return isKo ? `EP ${ep} 친구 초대 수락 · 바로 합류` : `Accept EP ${ep} Invite · Join Now`;
  }
  if (intent.kind === 'challenge') {
    if (intent.mode === 'siege') {
      return isKo
        ? '공성전 정복 도전 · 바로 시작'
        : 'Accept Citadel Siege Challenge';
    }
    if (intent.mode === 'colosseum' && intent.streak) {
      return isKo
        ? `콜로세움 ${intent.streak}연승 도전 · 시작`
        : `Challenge ${intent.streak}-Win Streak`;
    }
    if (intent.actNumber) {
      return isKo
        ? `ACT ${intent.actNumber} 도전장 수락 · 시작`
        : `Accept ACT ${intent.actNumber} Challenge`;
    }
    if (intent.towerFloor) {
      return isKo
        ? `무한의 탑 ${intent.towerFloor}층 도전 · 시작`
        : `Challenge Tower Floor ${intent.towerFloor}`;
    }
    return isKo
      ? `EP ${ep} 도전장 수락 · 바로 시작`
      : `Accept EP ${ep} Challenge`;
  }
  if (intent.kind === 'webtoon') {
    return isKo ? `웹툰 EP ${ep} 무대 바로 시작` : `Play Webtoon EP ${ep} Now`;
  }
  if (intent.kind === 'novel') {
    return isKo ? `웹소설 EP ${ep} 무대 바로 시작` : `Play Novel EP ${ep} Now`;
  }
  if (intent.kind === 'cinema') {
    return isKo ? '극장판 속 세계로 바로 출정' : 'Enter the World of the Film';
  }
  if (intent.kind === 'ost') {
    return isKo ? 'OST와 함께 모험 바로 시작' : 'Play With Official OST Now';
  }
  return isKo ? `EP ${ep} 에피소드 바로 시작` : `Play Episode ${ep} Now`;
}

export function buildLibraryToGameUrl(
  episode: number,
  shelfKind: 'novel' | 'webtoon',
  lang: QuestLang,
): string {
  const safeEp = Math.max(1, Math.min(40, Math.round(episode || 1)));
  const base = lang === 'en' ? '/en/game/' : '/game';
  const utm = shelfKind === 'webtoon' ? 'library_webtoon' : 'library_novel';
  return `${base}?ep=${safeEp}&lang=${lang}&utm_source=${utm}`;
}

export async function shareLibraryVolume(params: {
  episode: number;
  shelfKind: 'novel' | 'webtoon';
  title: string;
  lang: QuestLang;
}): Promise<VictoryShareStatus> {
  const isKo = params.lang === 'ko';
  const safeEp = Math.max(1, Math.min(40, Math.round(params.episode || 1)));
  const cleanTitle = params.title.trim() || (isKo ? `제${safeEp}화` : `Episode ${safeEp}`);
  const origin =
    typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)
      ? window.location.origin
      : 'https://snshero.com';
  const u = new URL('/game/library', origin);
  u.searchParams.set('shelf', params.shelfKind);
  u.searchParams.set('ep', String(safeEp));
  u.searchParams.set('lang', params.lang);
  u.searchParams.set('utm_source', 'library_share');
  const url = u.toString();

  const kindLabel =
    params.shelfKind === 'webtoon'
      ? isKo
        ? '컬러 웹툰'
        : 'Color Webtoon'
      : isKo
        ? '웹소설 양장본'
        : 'Hardcover Webnovel';
  const shareTitle = isKo
    ? `눈히어로 ${kindLabel} 제${safeEp}권 · ${cleanTitle}`
    : `SNSHero ${kindLabel} Vol. ${safeEp} · ${cleanTitle}`;
  const shareText = isKo
    ? `엘윈 대도서관에서 『${cleanTitle}』(제${safeEp}권) 무료로 읽고 /game 무대까지 바로 즐겨보세요.`
    : `Read "${cleanTitle}" (Vol. ${safeEp}) free in Elwin Grand Library and jump straight into /game.`;
  const fullCopyText = `${shareText}\n${url}`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: shareTitle, text: shareText, url });
      trackQuestGrowthEvent('quest_library_share', {
        method: 'web_share',
        shelf: params.shelfKind,
        episode: safeEp,
        lang: params.lang,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(fullCopyText);
      trackQuestGrowthEvent('quest_library_share', {
        method: 'clipboard',
        shelf: params.shelfKind,
        episode: safeEp,
        lang: params.lang,
      });
      return 'copied';
    } catch {
      // Fall through to legacy textarea copy
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = fullCopyText;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) {
        trackQuestGrowthEvent('quest_library_share', {
          method: 'exec_copy',
          shelf: params.shelfKind,
          episode: safeEp,
          lang: params.lang,
        });
        return 'copied';
      }
    } catch {
      // ignore fallback errors
    }
  }

  return 'failed';
}

async function shareTextWithFallback(
  title: string,
  text: string,
  url: string,
  eventName: string,
  eventMeta: Record<string, string | number | boolean>,
): Promise<VictoryShareStatus> {
  const fullCopyText = `${text}\n${url}`;
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      trackQuestGrowthEvent(eventName, { method: 'web_share', ...eventMeta });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(fullCopyText);
      trackQuestGrowthEvent(eventName, { method: 'clipboard', ...eventMeta });
      return 'copied';
    } catch {
      // Fall through to legacy textarea copy
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = fullCopyText;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) {
        trackQuestGrowthEvent(eventName, { method: 'exec_copy', ...eventMeta });
        return 'copied';
      }
    } catch {
      // ignore fallback errors
    }
  }
  return 'failed';
}

export async function shareCinemaScreening(params: {
  seatLabel?: string | null;
  lang: QuestLang;
}): Promise<VictoryShareStatus> {
  const isKo = params.lang === 'ko';
  const origin =
    typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)
      ? window.location.origin
      : 'https://snshero.com';
  const u = new URL('/game/cinema', origin);
  u.searchParams.set('lang', params.lang);
  u.searchParams.set('utm_source', 'elwin_cinema');
  const url = u.toString();
  const seatTag = params.seatLabel ? ` (${params.seatLabel})` : '';
  const title = isKo ? `엘윈 3D 극장판${seatTag} · SNSHero` : `Elwin 3D Cinema${seatTag} · SNSHero`;
  const text = isKo
    ? `[SNSHero 엘윈 3D 극장]${seatTag} 무료 브라우저 극장판 감상 후 카단의 여정 RPG를 바로 플레이해 보세요!`
    : `[SNSHero Elwin 3D Cinema]${seatTag} Watch the feature film in 3D and jump straight into the free browser RPG!`;
  return shareTextWithFallback(title, text, url, 'quest_cinema_share', {
    seat: params.seatLabel || 'lobby',
    lang: params.lang,
  });
}

export async function shareOstAlbumTrack(params: {
  trackTitle?: string | null;
  trackId?: string | null;
  lang: QuestLang;
}): Promise<VictoryShareStatus> {
  const isKo = params.lang === 'ko';
  const base = params.lang === 'en' ? CANONICAL_EN_GAME_URL : CANONICAL_KO_GAME_URL;
  const u = new URL(base);
  u.searchParams.set('ep', '1');
  u.searchParams.set('lang', params.lang);
  u.searchParams.set('utm_source', 'ost_album');
  const url = u.toString();
  const cleanTrack = params.trackTitle?.trim();
  const title = cleanTrack
    ? `SNSHero OST · ${cleanTrack}`
    : isKo
      ? 'SNSHero 공식 오리지널 사운드트랙 (16곡)'
      : 'SNSHero Official Original Soundtrack (16 Tracks)';
  const text = cleanTrack
    ? isKo
      ? `[SNSHero 공식 OST] 지금 감상 중인 트랙: ${cleanTrack} — 무료 브라우저 정통 판타지 RPG와 함께 들어보세요!`
      : `[SNSHero Official OST] Now listening: ${cleanTrack} — play the free browser fantasy RPG with the full 16-track soundtrack!`
    : isKo
      ? '[SNSHero 공식 OST] 전 16곡 오리지널 사운드트랙과 함께 무설치 정통 판타지 RPG를 무료로 플레이해 보세요!'
      : '[SNSHero Official OST] Listen to all 16 original tracks and play the free browser fantasy RPG!';
  return shareTextWithFallback(title, text, url, 'quest_ost_share', {
    track_id: params.trackId || 'album',
    lang: params.lang,
  });
}

export async function shareCoopInvite(params: {
  heroName: string;
  episode: number;
  lang: QuestLang;
}): Promise<VictoryShareStatus> {
  const isKo = params.lang === 'ko';
  const safeEp = Math.max(1, Math.min(40, Math.round(params.episode || 1)));
  const cleanHero = sanitizeShortLabel(params.heroName, 16) || (isKo ? '카단' : 'Kadan');
  const base = isKo ? CANONICAL_KO_GAME_URL : CANONICAL_EN_GAME_URL;
  const u = new URL(base);
  u.searchParams.set('ep', String(safeEp));
  u.searchParams.set('invite', '1');
  u.searchParams.set('from_hero', cleanHero);
  u.searchParams.set('lang', params.lang);
  u.searchParams.set('utm_source', 'coop_invite');
  const url = u.toString();
  const title = isKo
    ? `눈히어로 — ${cleanHero}님의 실시간 협동 초대 (EP ${safeEp})`
    : `SNSHero — Live Co-op Invite from ${cleanHero} (EP ${safeEp})`;
  const text = isKo
    ? `${cleanHero}님이 눈히어로 실시간 오픈월드(EP ${safeEp})에 초대했습니다! 설치·로그인 없이 0초 합류하고 환영 보급품(+500G)을 받으세요.`
    : `${cleanHero} invited you to live co-op in SNSHero (EP ${safeEp})! Join in 0s with zero install and claim +500G welcome supplies.`;
  return shareTextWithFallback(title, text, url, 'quest_coop_invite_share', {
    episode: safeEp,
    lang: params.lang,
  });
}

export async function shareStandaloneFacility(params: {
  slug: string;
  title: string;
  detail?: string;
  lang: QuestLang;
}): Promise<VictoryShareStatus> {
  const isKo = params.lang === 'ko';
  const safeSlug = params.slug.replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'game';
  const origin =
    typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)
      ? window.location.origin
      : 'https://snshero.com';
  const u = new URL(`/game/${safeSlug}`, origin);
  u.searchParams.set('lang', params.lang);
  u.searchParams.set('utm_source', `facility_${safeSlug}`);
  const url = u.toString();
  const cleanTitle = params.title.trim() || (isKo ? '엘윈 시설' : 'Elwin Facility');
  const cleanDetail = params.detail?.trim();
  const shareTitle = `${cleanTitle} · SNSHero`;
  const text = isKo
    ? `[SNSHero ${cleanTitle}]${cleanDetail ? ` ${cleanDetail} —` : ''} 설치·로그인 없이 브라우저에서 바로 즐겨보세요!`
    : `[SNSHero ${cleanTitle}]${cleanDetail ? ` ${cleanDetail} —` : ''} Play free in your browser with zero install!`;
  return shareTextWithFallback(shareTitle, text, url, 'quest_facility_share', {
    facility: safeSlug,
    lang: params.lang,
  });
}

export async function renderVictoryShareCardBlob(params: VictoryShareParams): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  try {
    const isKo = params.lang === 'ko';
    const safeEp = Math.max(1, Math.min(40, Math.round(params.episode || 1)));
    const cleanHero = sanitizeShortLabel(params.heroName, 16) || (isKo ? '카단' : 'Kadan');
    const cleanStage = params.stageTitle.replace(/^\[[^\]]+\]\s*/i, '').trim() || `EP ${safeEp}`;
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const bgGrad = ctx.createLinearGradient(0, 0, 1200, 630);
    bgGrad.addColorStop(0, '#faf7f0');
    bgGrad.addColorStop(1, '#f0e6d6');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 630);

    ctx.strokeStyle = '#9c7432';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 1152, 582);
    ctx.strokeStyle = 'rgba(156, 116, 50, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 36, 1128, 558);

    let accentColor = '#a12f35';
    let modeBadge = isKo ? 'EPISODE CLEAR · 에피소드 클리어' : 'EPISODE CLEAR';
    let headline = `EP ${safeEp} ${cleanStage}`;
    let sealLabel = 'STAGE RECORD';
    let sealValue = `EP ${safeEp}`;
    let challengeLine = isKo
      ? `${cleanHero}님의 EP ${safeEp} 클리어 기록에 도전하세요! 설치·로그인 없이 브라우저에서 즉시 실행됩니다.`
      : `Beat ${cleanHero}'s EP ${safeEp} clear record! Play instantly in your browser with zero install.`;

    if (params.mode === 'finale_ending') {
      accentColor = '#9c7432';
      modeBadge = isKo ? 'GRAND FINALE · 전 40화 완결' : 'GRAND FINALE · 40 EPISODES';
      headline = isKo ? '카단의 여정 전 40화 완전 정복' : 'All 40 Episodes & Final Boss Cleared';
      sealLabel = 'CAMPAIGN';
      sealValue = '40 / 40 EP';
      challengeLine = isKo
        ? `${cleanHero}님이 최종 보스 루시안을 토벌하고 전 40화를 완결했습니다. 지금 바로 여정에 도전해 보세요.`
        : `${cleanHero} defeated Final Boss Lucian and completed the full campaign. Start your own run now.`;
    } else if (params.mode === 'infinite_tower' && params.towerFloor) {
      accentColor = '#4c3a7a';
      modeBadge = isKo ? 'INFINITE TOWER · 무한의 탑' : 'INFINITE TOWER';
      headline = isKo ? `무한의 탑 ${params.towerFloor}층 돌파` : `Infinite Tower Floor ${params.towerFloor} Cleared`;
      sealLabel = 'TOWER FLOOR';
      sealValue = isKo ? `${params.towerFloor}층` : `FLOOR ${params.towerFloor}`;
      challengeLine = isKo
        ? `${cleanHero}님의 무한의 탑 ${params.towerFloor}층 돌파 기록을 넘어설 수 있나요? 브라우저에서 바로 도전하세요.`
        : `Can you climb past ${cleanHero}'s Floor ${params.towerFloor} record? Challenge the tower in your browser.`;
    } else if (params.mode === 'colosseum') {
      const streakCount = Math.max(1, Math.round(params.streak || 1));
      accentColor = '#a12f35';
      modeBadge = isKo ? 'ELWIN COLOSSEUM · 엘윈 투기장' : 'ELWIN COLOSSEUM';
      headline = isKo ? `콜로세움 ${streakCount}연승 달성` : `${streakCount}-Win Arena Streak`;
      sealLabel = 'WIN STREAK';
      sealValue = isKo ? `${streakCount}연승` : `${streakCount} WINS`;
      challengeLine = isKo
        ? `${cleanHero}님의 콜로세움 ${streakCount}연승에 도전장이 도착했습니다. 투기장에서 이 기록을 깨보세요.`
        : `${cleanHero} set a ${streakCount}-win streak in Elwin Colosseum. Step into the arena and beat it.`;
    } else if (params.mode === 'act_clear' && params.actNumber) {
      accentColor = '#365f4d';
      modeBadge = isKo ? `ACT ${params.actNumber} COMPLETE · 챕터 완주` : `ACT ${params.actNumber} COMPLETE`;
      headline = isKo ? `ACT ${params.actNumber} 「${cleanStage}」 완주` : `ACT ${params.actNumber} "${cleanStage}" Cleared`;
      sealLabel = 'ACT CLEAR';
      sealValue = `ACT ${params.actNumber}`;
      challengeLine = isKo
        ? `${cleanHero}님이 ACT ${params.actNumber} 챕터를 완주했습니다. 원작 스토리와 액션 RPG를 브라우저에서 바로 즐겨보세요.`
        : `${cleanHero} cleared ACT ${params.actNumber} of Kadan's Journey. Jump into the browser Action RPG now.`;
    } else if (params.mode === 'siege') {
      accentColor = '#a12f35';
      modeBadge = isKo ? 'CASTLE SIEGE · 공성전 승리' : 'CASTLE SIEGE VICTORY';
      headline = isKo ? '엘윈 성채 탈환 작전 성공' : 'Elwin Citadel Recaptured';
      sealLabel = 'SIEGE MODE';
      sealValue = isKo ? '탈환 성공' : 'VICTORY';
      challengeLine = isKo
        ? `${cleanHero}님이 공성전에서 성채를 탈환했습니다. 지금 바로 전장에 합류해 보세요.`
        : `${cleanHero} recaptured the Citadel in Castle Siege. Join the battle free in your browser.`;
    }

    ctx.fillStyle = accentColor;
    ctx.fillRect(56, 58, 12, 92);
    ctx.fillStyle = accentColor;
    ctx.font = '800 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(modeBadge, 84, 84);

    ctx.fillStyle = '#241c17';
    ctx.font = '800 36px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(headline.slice(0, 32), 84, 134);

    ctx.fillStyle = '#241c17';
    ctx.fillRect(872, 58, 272, 96);
    ctx.strokeStyle = '#9c7432';
    ctx.lineWidth = 2;
    ctx.strokeRect(872, 58, 272, 96);
    ctx.fillStyle = '#e5cfa0';
    ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(sealLabel, 894, 88);
    ctx.fillStyle = '#faf7f0';
    ctx.font = '800 36px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(sealValue, 894, 136);

    const ngLabel =
      params.reincarnation && params.reincarnation > 0
        ? isKo
          ? `환생 ${params.reincarnation}회차`
          : `NG+${params.reincarnation}`
        : params.level && params.level > 0
          ? `Lv.${params.level}`
          : isKo
            ? '카단의 여정'
            : 'Kadan Campaign';
    const recordLabel = params.kills && params.kills > 0
      ? isKo ? '토벌 기록' : 'ENEMIES DEFEATED'
      : isKo ? '달성 상태' : 'COMPLETION';
    const recordValue = params.kills && params.kills > 0
      ? isKo ? `${Math.round(params.kills).toLocaleString()} 처치` : `${Math.round(params.kills).toLocaleString()} KILLS`
      : isKo ? '클리어 완료' : 'VERIFIED CLEAR';

    const cards: Array<[string, string, string]> = [
      [isKo ? '도전자 · CHALLENGER' : 'CHALLENGER', cleanHero, ngLabel],
      [isKo ? '무대 · BATTLEFIELD' : 'BATTLEFIELD', cleanStage.slice(0, 18), `EP ${safeEp} / 40`],
      [recordLabel, recordValue, isKo ? '0초 브라우저 실행' : 'ZERO-INSTALL RPG'],
    ];

    cards.forEach(([label, primary, secondary], idx) => {
      const x = 56 + idx * 370;
      const y = 192;
      ctx.fillStyle = '#f5eee3';
      ctx.fillRect(x, y, 348, 146);
      ctx.strokeStyle = '#ded3c7';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, 348, 146);
      ctx.fillStyle = '#6f6257';
      ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(label, x + 22, y + 38);
      ctx.fillStyle = '#241c17';
      ctx.font = '800 30px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(primary, x + 22, y + 88);
      ctx.fillStyle = '#574b42';
      ctx.font = '600 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(secondary, x + 22, y + 122);
    });

    ctx.fillStyle = '#f5eee3';
    ctx.fillRect(56, 370, 1088, 128);
    ctx.strokeStyle = '#9c7432';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(56, 370, 1088, 128);
    ctx.fillStyle = '#9c7432';
    ctx.font = '800 16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(isKo ? '도전장 · CHALLENGE INVITATION' : 'CHALLENGE INVITATION', 82, 408);
    ctx.fillStyle = '#241c17';
    ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(challengeLine.slice(0, 62), 82, 448);
    if (challengeLine.length > 62) {
      ctx.fillText(challengeLine.slice(62, 124), 82, 478);
    }

    ctx.fillStyle = '#574b42';
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(
      isKo
        ? '설치·로그인 없이 브라우저 0초 실행  ·  snshero.com/game'
        : 'Zero-Install Browser Action RPG  ·  snshero.com/en/game/',
      56,
      558,
    );
    ctx.fillStyle = '#9c7432';
    ctx.font = '800 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(isKo ? '눈히어로 · 카단의 여정' : 'SNSHERO · ACTION RPG', 860, 558);

    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  } catch {
    return null;
  }
}

export async function shareQuestVictory(params: VictoryShareParams): Promise<VictoryShareStatus> {
  const payload = buildVictorySharePayload(params);
  const fullCopyText = `${payload.text}\n${payload.url}`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const blob = await renderVictoryShareCardBlob(params);
      if (blob && typeof File !== 'undefined' && typeof navigator.canShare === 'function') {
        const safeSlug = String(params.mode).replace(/[^a-z0-9_-]/gi, '');
        const pngFile = new File([blob], `snshero-${safeSlug}-ep${params.episode}.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [pngFile] })) {
          await navigator.share({
            title: payload.title,
            text: payload.text,
            url: payload.url,
            files: [pngFile],
          });
          trackQuestGrowthEvent('quest_victory_share', {
            method: 'web_share_image',
            mode: params.mode,
            episode: params.episode,
            lang: params.lang,
          });
          return 'shared';
        }
      }
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
      trackQuestGrowthEvent('quest_victory_share', {
        method: 'web_share',
        mode: params.mode,
        episode: params.episode,
        lang: params.lang,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to clipboard copy if navigator.share fails on desktop/sandbox
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(fullCopyText);
      trackQuestGrowthEvent('quest_victory_share', {
        method: 'clipboard',
        mode: params.mode,
        episode: params.episode,
        lang: params.lang,
      });
      return 'copied';
    } catch {
      // Fall through to legacy textarea copy
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = fullCopyText;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) {
        trackQuestGrowthEvent('quest_victory_share', {
          method: 'exec_copy',
          mode: params.mode,
          episode: params.episode,
          lang: params.lang,
        });
        return 'copied';
      }
    } catch {
      // ignore fallback errors
    }
  }

  return 'failed';
}

export interface HeroBuildShareParams {
  lang: QuestLang;
  heroName: string;
  heroClassLabel: string;
  level: number;
  reincarnation: number;
  episode: number;
  powerScore: number;
  attackPower: number;
  armor: number;
  maxHp: number;
  critPct: number;
  enhanceTotal: number;
  resonanceTierLabel: string | null;
  activeSetLabels: string[];
  activeRunewordLabels: string[];
  activeSynergyLabels?: string[];
  masteryLabels?: string[];
}

export function buildHeroBuildSharePayload(params: HeroBuildShareParams): {
  url: string;
  title: string;
  text: string;
} {
  const isKo = params.lang === 'ko';
  const safeEp = Math.max(1, Math.min(40, Math.round(params.episode || 1)));
  const cleanHero = sanitizeShortLabel(params.heroName, 16) || (isKo ? '카단' : 'Kadan');
  const cleanCls = sanitizeShortLabel(params.heroClassLabel, 20) || (isKo ? '성기사' : 'Paladin');
  const power = Math.max(1, Math.round(params.powerScore));
  const lv = Math.max(1, Math.round(params.level));

  const baseUrl = isKo ? CANONICAL_KO_GAME_URL : CANONICAL_EN_GAME_URL;
  const u = new URL(baseUrl);
  u.searchParams.set('ep', String(safeEp));
  u.searchParams.set('challenge', '1');
  u.searchParams.set('from_hero', cleanHero);
  u.searchParams.set('cls', cleanCls);
  u.searchParams.set('lv', String(lv));
  u.searchParams.set('pwr', String(power));
  u.searchParams.set('lang', params.lang);
  u.searchParams.set('utm_source', 'build_share');
  const url = u.toString();

  const ngTag = params.reincarnation > 0 ? (isKo ? ` [환생 ${params.reincarnation}회차]` : ` [NG+${params.reincarnation}]`) : '';
  const highlights: string[] = [];
  if (params.activeRunewordLabels.length > 0) {
    highlights.push(params.activeRunewordLabels.slice(0, 2).join(', '));
  }
  if (params.activeSetLabels.length > 0) {
    highlights.push(params.activeSetLabels[0]);
  }
  if (params.activeSynergyLabels && params.activeSynergyLabels.length > 0) {
    highlights.push(params.activeSynergyLabels[0]);
  }
  if (params.resonanceTierLabel) {
    highlights.push(`${params.resonanceTierLabel} +${params.enhanceTotal}`);
  }
  if (params.masteryLabels && params.masteryLabels.length > 0) {
    highlights.push(params.masteryLabels[0]);
  }
  const highlightText = highlights.length > 0 ? ` · ${highlights.join(' / ')}` : '';

  return {
    url,
    title: isKo
      ? `눈히어로 — ${cleanHero} Lv.${lv} (전투력 ${power.toLocaleString()}) 빌드 도전장`
      : `SNSHero — ${cleanHero} Lv.${lv} (${power.toLocaleString()} Power) Build Challenge`,
    text: isKo
      ? `${cleanHero}${ngTag} (${cleanCls} · Lv.${lv} · EP ${safeEp}) 전투력 ${power.toLocaleString()}${highlightText}. 설치 없이 브라우저에서 내 빌드에 도전해 보세요!`
      : `${cleanHero}${ngTag} (${cleanCls} · Lv.${lv} · EP ${safeEp}) ${power.toLocaleString()} Power${highlightText}. Challenge my build free in your browser!`,
  };
}

export async function renderHeroBuildShareCardBlob(params: HeroBuildShareParams): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  try {
    const isKo = params.lang === 'ko';
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const bgGrad = ctx.createLinearGradient(0, 0, 1200, 630);
    bgGrad.addColorStop(0, '#faf7f0');
    bgGrad.addColorStop(1, '#f0e6d6');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 630);

    ctx.strokeStyle = '#9c7432';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 1152, 582);
    ctx.strokeStyle = 'rgba(156, 116, 50, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 36, 1128, 558);

    ctx.fillStyle = '#a12f35';
    ctx.fillRect(56, 58, 12, 52);
    ctx.fillStyle = '#241c17';
    ctx.font = '800 38px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const ngLabel = params.reincarnation > 0 ? (isKo ? ` · 환생 ${params.reincarnation}회차` : ` · NG+${params.reincarnation}`) : '';
    ctx.fillText(`${params.heroName}  Lv.${params.level}${ngLabel}`, 84, 96);

    ctx.fillStyle = '#574b42';
    ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(
      isKo
        ? `${params.heroClassLabel}  |  EP ${params.episode} 카단의 여정`
        : `${params.heroClassLabel}  |  EP ${params.episode} Kadan's Journey`,
      84,
      132,
    );

    ctx.fillStyle = '#241c17';
    ctx.fillRect(860, 58, 284, 96);
    ctx.strokeStyle = '#9c7432';
    ctx.lineWidth = 2;
    ctx.strokeRect(860, 58, 284, 96);
    ctx.fillStyle = '#e5cfa0';
    ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(isKo ? 'COMBAT POWER · 전투력' : 'COMBAT POWER', 882, 88);
    ctx.fillStyle = '#faf7f0';
    ctx.font = '800 38px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(Math.round(params.powerScore).toLocaleString(), 882, 136);

    const stats: Array<[string, string]> = [
      [isKo ? '공격력 ATK' : 'ATTACK', Math.round(params.attackPower).toLocaleString()],
      [isKo ? '방어력 DEF' : 'ARMOR', Math.round(params.armor).toLocaleString()],
      [isKo ? '최대 체력 HP' : 'MAX HP', Math.round(params.maxHp).toLocaleString()],
      [isKo ? '치명타 CRIT' : 'CRIT RATE', `${Math.round(params.critPct)}%`],
    ];
    stats.forEach(([label, val], idx) => {
      const x = 56 + idx * 276;
      const y = 186;
      ctx.fillStyle = '#f5eee3';
      ctx.fillRect(x, y, 256, 114);
      ctx.strokeStyle = '#ded3c7';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, 256, 114);
      ctx.fillStyle = '#6f6257';
      ctx.font = '700 16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(label, x + 20, y + 38);
      ctx.fillStyle = '#241c17';
      ctx.font = '800 34px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(val, x + 20, y + 88);
    });

    ctx.fillStyle = '#f5eee3';
    ctx.fillRect(56, 330, 1088, 174);
    ctx.strokeStyle = '#9c7432';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(56, 330, 1088, 174);

    ctx.fillStyle = '#9c7432';
    ctx.font = '800 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(isKo ? '핵심 빌드 시너지 · BUILD SYNERGIES' : 'BUILD SYNERGIES & ACCOUNT MASTERIES', 80, 362);

    const rows: Array<{ tag: string; value: string; accent: string }> = [
      {
        tag: isKo ? '단조 공명' : 'FORGE',
        value: params.resonanceTierLabel
          ? `${params.resonanceTierLabel} (+${params.enhanceTotal})`
          : isKo
            ? `총 강화 +${params.enhanceTotal}`
            : `Total Enhance +${params.enhanceTotal}`,
        accent: '#9c7432',
      },
      {
        tag: isKo ? '세트·시너지' : 'SETS & SYN',
        value:
          params.activeSetLabels.length > 0 || (params.activeSynergyLabels && params.activeSynergyLabels.length > 0)
            ? [...params.activeSetLabels.slice(0, 2), ...(params.activeSynergyLabels || []).slice(0, 2)]
                .slice(0, 3)
                .join('  ·  ')
            : isKo
              ? '4세트 캡스톤·12종 스킬 시너지 수집 중'
              : 'Building 4pc Set Capstones & 12 Synergies',
        accent: '#365f4d',
      },
      {
        tag: isKo ? '룬워드' : 'RUNEWORDS',
        value:
          params.activeRunewordLabels.length > 0
            ? params.activeRunewordLabels.slice(0, 3).join('  ·  ')
            : isKo
              ? '12종 룬워드 소켓 각성 대기'
              : 'Ready for 12-Runeword Awakening',
        accent: '#a12f35',
      },
      {
        tag: isKo ? '계정 마스터리' : 'MASTERY',
        value:
          params.masteryLabels && params.masteryLabels.length > 0
            ? params.masteryLabels.slice(0, 3).join('  ·  ')
            : isKo
              ? '엔드게임 마스터리 개척 중'
              : 'Unlocking Endgame Masteries',
        accent: '#4c3a7a',
      },
    ];

    rows.forEach((row, idx) => {
      const y = 394 + idx * 31;
      ctx.fillStyle = row.accent;
      ctx.font = '800 16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(row.tag, 80, y);
      ctx.fillStyle = '#241c17';
      ctx.font = '600 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(row.value.slice(0, 62), 235, y);
    });

    ctx.fillStyle = '#574b42';
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(
      isKo
        ? '설치·로그인 없이 브라우저 0초 실행  ·  40화 정통 액션 RPG'
        : 'Zero-Install Browser Action RPG  ·  40-Episode Original Story',
      56,
      558,
    );
    ctx.fillStyle = '#9c7432';
    ctx.font = '800 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(isKo ? '눈히어로 · 카단의 여정' : 'SNSHERO · ACTION RPG', 860, 558);

    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  } catch {
    return null;
  }
}

export async function shareHeroBuild(params: HeroBuildShareParams): Promise<VictoryShareStatus> {
  const payload = buildHeroBuildSharePayload(params);
  const fullCopyText = `${payload.text}\n${payload.url}`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const blob = await renderHeroBuildShareCardBlob(params);
      if (blob && typeof File !== 'undefined' && typeof navigator.canShare === 'function') {
        const pngFile = new File([blob], `snshero-build-ep${params.episode}.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [pngFile] })) {
          await navigator.share({
            title: payload.title,
            text: payload.text,
            url: payload.url,
            files: [pngFile],
          });
          trackQuestGrowthEvent('quest_build_share', {
            method: 'web_share_image',
            episode: params.episode,
            power: Math.round(params.powerScore),
            lang: params.lang,
          });
          return 'shared';
        }
      }
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
      trackQuestGrowthEvent('quest_build_share', {
        method: 'web_share',
        episode: params.episode,
        power: Math.round(params.powerScore),
        lang: params.lang,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(fullCopyText);
      trackQuestGrowthEvent('quest_build_share', {
        method: 'clipboard',
        episode: params.episode,
        power: Math.round(params.powerScore),
        lang: params.lang,
      });
      return 'copied';
    } catch {
      // fallback below
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = fullCopyText;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) {
        trackQuestGrowthEvent('quest_build_share', {
          method: 'exec_copy',
          episode: params.episode,
          power: Math.round(params.powerScore),
          lang: params.lang,
        });
        return 'copied';
      }
    } catch {
      // ignore fallback errors
    }
  }

  return 'failed';
}
