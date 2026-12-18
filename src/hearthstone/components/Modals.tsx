import React, { useEffect, useMemo, useState } from 'react';
import LZString from 'lz-string';
import {
  BookOpen,
  ClipboardPaste,
  Copy,
  Database,
  Download,
  Edit3,
  Flag,
  Globe,
  Home,
  Maximize2,
  PlayCircle,
  QrCode,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Tv,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getLanguageMeta, HERO_LANGUAGES, tr, useHeroLanguage } from '../../i18n/heroLang';
import { trackHeroEvent, trackHeroRewardedAdCompleted } from '../services/analyticsEvents';
import { computeBluetoothSyncOffsetMs, playRhythmCue } from '../services/rhythmCueEngine';
import { renderQrCodeSvg } from '../services/qrCodeSvg';
import { requestRewardedGoldAd } from '../services/h5RewardedAds';
import {
  fetchGlobalRankingsForGame,
  getLastCloudSyncAt,
  getOrCreateRecoveryCode,
  getSupabaseCircuitStatus,
  restoreGameSaveByRecoveryCode,
  scheduleGameSaveSync,
  syncGameSaveAndRankingImmediate,
} from '../services/supabaseGameSync';
import { snsheroLiveNetwork } from '../services/snsheroLiveNetwork';
import type { GlobalRankingEntry } from '../../community/communityService';
import { AudioSettings, hsAudio } from '../audio';
import { getModeRewardGuide, getGoldPackBundleLabel, RewardedAdQuotaStatus } from '../storage';
import { getCardName, getRankTitle } from '../i18nData';
import { useModalDismiss } from '../useModalDismiss';
import {
  CLASSIC_RANK_NAMES,
  getCardArtUrl,
  getStarsNeededForRank,
} from '../cardDb';
import {
  CARDBACK_PAID_PACKAGES,
  CHECKOUT_COUNTRIES,
  CRYPTO_COINS_CATALOG,
  CRYPTO_QUICK_CHIPS,
  CheckoutPopupMethod,
  GAME_SHOP_PACKAGES,
  GamePaymentReturnResult,
  GameShopPackage,
  KADAN_SKIN_PACKAGES,
  getEquippedKadanSkin,
  isHsGameAdRemoved,
  isKadanSkinOwned,
  openGameCheckoutPopup,
  resolveCryptoDepositDetails,
  setEquippedKadanSkin,
} from '../paymentGateway';
import {
  canInstallGamePwa,
  isBrowserFullscreen,
  isFullscreenSupported,
  isStandalonePwa,
  promptInstallGamePwa,
  shouldShowInstallButton,
  subscribePwaFullscreen,
  toggleBrowserFullscreen,
} from '../pwaFullscreen';
import { PwaInstallGuideModal } from './PwaInstallGuideModal';
import {
  GOLD_EXCHANGE_CHESTS,
  GOLD_PACK_BUNDLES,
  GOLD_PRESTIGE_ITEMS,
  GOLD_ROYAL_SETS,
  computeOverallStanding,
  getEquippedPrestigeSummary,
  hsStorage,
} from '../storage';
import {
  ClassicCardDef,
  DailyQuest,
  GameMode,
  PlayerProfile,
  SnsCardBackId,
} from '../types';
import { HsGoldCoinIcon } from './CardVisual';
import {
  SNS_CARD_BACK_THEMES,
  getSnsCardBackLabel,
  SnsBoosterPackArt,
  SnsCardBackArt,
  SnsQuestScrollIcon,
  SnsRankMedallion,
} from './SnsHeroArtKit';

const QUEST_EN_MAP: Record<string, { title: string; description: string }> = {
  q_win_3: {
    title: 'Champion of Elwin Village',
    description: "Win 2 matches in Story Mode, Ranked Challenger Match, or Bogart's Hall.",
  },
  q_bogart_play: {
    title: "Bogart's Hall High-Roller",
    description: "Complete 1 Gold-wager match in Bogart's Gambling Hall.",
  },
  q_ranked_tactic_win: {
    title: 'Live Kadan Tactical Command',
    description: 'Win 1 Ranked Challenger Match with Kadan tactical command.',
  },
  q_awakened_win: {
    title: 'Proof of 3x Awakening',
    description: 'Win 1 duel while owning a 3x Awakened (x3+) card.',
  },
  q_play_minions: {
    title: 'Rally Hero Companions',
    description: 'Summon 15 Minions across any game mode.',
  },
  q_cast_spells: {
    title: 'Starlight Arcane Training',
    description: 'Cast 10 Spells across any game mode.',
  },
};

function getLocalizedQuestText(q: DailyQuest, isKo: boolean): { title: string; description: string } {
  if (isKo) return { title: q.title, description: q.description };
  return QUEST_EN_MAP[q.id] || { title: q.title, description: q.description };
}

const SHOP_PKG_EN: Record<
  GameShopPackage['id'],
  { name: string; badge: string; description: string; shortSpec: string }
> = {
  pack_1: {
    name: 'SNSHero 1 Card Pack',
    badge: '1 Pack Standard',
    description:
      "Summon 5 cards from SNSHero 'Kadan's Journey'. At least 1 Rare or better card is guaranteed.",
    shortSpec: '5 Cards · 1 Rare+ Guaranteed',
  },
  pack_5: {
    name: 'SNSHero 5 Card Packs',
    badge: '20% OFF · Popular',
    description:
      'Get 5 SNSHero packs (25 cards total) at 20% off to unlock Story Mode ×3 Awakening faster.',
    shortSpec: '25 Cards Total (5 Packs) · 20% Off',
  },
  ad_removal: {
    name: 'Elwin Sanctuary Supporter VIP Pass (Ad-Free)',
    badge: 'VIP Permanent',
    description:
      'Permanently removes banner ads across desktop, tablet, and mobile screens and expands the battlefield viewport.',
    shortSpec: 'All Ads Removed Permanently + Wide Battlefield · Instant',
  },
  cb_silver: {
    name: 'Frost Silver Card Back',
    badge: 'Premium Skin',
    description: 'Permanently unlocks and equips the Platinum Frost Silver card back skin.',
    shortSpec: 'Frost Silver Card Back · Permanent Unlock',
  },
  cb_gold: {
    name: '24K Royal Gold Card Back',
    badge: 'Popular Skin',
    description: 'Permanently unlocks and equips the 24K Sovereign Gold card back skin.',
    shortSpec: '24K Royal Gold Card Back · Permanent Unlock',
  },
  cb_ocarina: {
    name: 'Elwin Frost Sanctuary Card Back',
    badge: 'Sanctuary Special',
    description: 'Permanently unlocks the Twin Frostblades & Snowflake Shield card back skin.',
    shortSpec: 'Elwin Frost Sanctuary Card Back · Permanent Unlock',
  },
  cb_vip: {
    name: 'Royal Dragon VIP Card Back',
    badge: 'VIP Supreme',
    description: 'Permanently unlocks the 24K Golden Dragon Seal & Crimson Ruby VIP card back.',
    shortSpec: 'Royal Dragon VIP Card Back · Permanent Unlock',
  },
  cb_all_pass: {
    name: 'All 4 Premium Card Backs Pass (+2 Packs)',
    badge: '33% OFF · All-in-One',
    description: 'Unlocks all 4 premium card backs (Silver, 24K Gold, Sanctuary, Dragon VIP) plus +2 Bonus Packs!',
    shortSpec: 'All 4 Premium Card Backs + 2 Bonus Packs',
  },
  skin_santa: {
    name: 'Kadan Santa Skin',
    badge: 'Festive Skin',
    description:
      'Festive winter Kadan appearance with crimson Santa hat, fur trim, and snowfall aura. Applies to Kadan in Field & Tower.',
    shortSpec: 'Field & Tower Kadan look · Synced with /game & /card',
  },
  skin_alexander: {
    name: 'Kadan Alexander Skin',
    badge: 'Legendary Commander',
    description:
      'Royal crimson-gold commander armor & golden crest aura inspired by Aleksandar. Applies to Kadan in Field & Tower.',
    shortSpec: 'Field & Tower Kadan look · Synced with /game & /card',
  },
  skin_panda: {
    name: 'Kadan Panda Skin',
    badge: 'Fan Favorite',
    description:
      'Cozy black-and-white Panda hood with round ears and floating bamboo aura. Applies to Kadan in Field & Tower.',
    shortSpec: 'Field & Tower Kadan look · Synced with /game & /card',
  },
  chest_bronze: {
    name: 'Bronze Chest (3 Gear)',
    badge: 'Starter Chest',
    description:
      'Instantly unbox 3 gear pieces: Common 45% · Magic 35% · Rare 14% · Legendary 5.5% · Mythic 0.5%.',
    shortSpec: '3 Gear Unbox · Legendary & Mythic Chance',
  },
  chest_silver: {
    name: 'Silver Chest (5 Gear · 1+ Rare)',
    badge: 'Popular · Rare+',
    description:
      '1+ Rare guaranteed! Unbox 5 gear pieces: Common 15% · Magic 35% · Rare 32% · Legendary 15.5% · Mythic 2.5%.',
    shortSpec: '5 Gear · Guaranteed Rare+ · 2.5% Mythic',
  },
  chest_gold: {
    name: 'Gold Chest (8 Gear · 1+ Legendary)',
    badge: 'BEST · 8% Mythic',
    description:
      '1+ Legendary guaranteed! Zero Commons: Magic 15% · Rare 35% · Legendary 42% · Mythic (Death Prevent / 50% Evade / 5s Stealth) 8.0%.',
    shortSpec: '8 Gear · Guaranteed Legendary · 8% Mythic',
  },
};

const COUNTRY_EN: Record<string, { name: string; subLabel: string }> = {
  ko: {
    name: 'South Korea',
    subLabel: 'KRW · Local Card / KakaoPay / NaverPay / PayPal',
  },
  en: {
    name: 'United States / North America',
    subLabel: 'USD · PayPal / International Card / Apple Pay / Crypto',
  },
  ja: {
    name: 'Japan',
    subLabel: 'Global USD · PayPal / Card / Crypto',
  },
  eu: {
    name: 'Europe / UK',
    subLabel: 'Global USD · PayPal / Card / Crypto',
  },
  global: {
    name: 'Global International',
    subLabel: 'Global USD · PayPal / Card / Crypto',
  },
};

const CARD_BACK_IDS: SnsCardBackId[] = ['gold', 'silver', 'bronze', 'ocarina_crest', 'bogart_vip'];
const ALL_MODES_ORDER: GameMode[] = [
  'TUTORIAL',
  'RANKED',
  'BOGART_GAMBLE',
  'CASUAL',
  'PRACTICE_NORMAL',
  'PRACTICE_EXPERT',
];

export const QuestLogModal: React.FC<{
  onClose: () => void;
  onProfileChanged: () => void;
}> = ({ onClose, onProfileChanged }) => {
  const { lang } = useHeroLanguage();
  const isKo = lang === 'ko';
  useModalDismiss(true, () => {
    hsAudio.playSfx('box_close');
    onClose();
  });

  const [openSection, setOpenSection] = useState<'NONE' | 'REWARDS' | 'QUESTS'>(() => {
    const curQuests = hsStorage.getQuests();
    return curQuests.some((q) => (q.completed || q.progress >= q.goal) && !q.bonusClaimed)
      ? 'QUESTS'
      : 'NONE';
  });
  const [showAllQuests, setShowAllQuests] = useState<boolean>(false);
  const [claimBanner, setClaimBanner] = useState<string | null>(null);
  const [globalRanks, setGlobalRanks] = useState<GlobalRankingEntry[]>([]);
  const [globalRankFallback, setGlobalRankFallback] = useState(false);
  const [, setTick] = useState(0);
  useEffect(() => {
    const sync = () => setTick((n) => n + 1);
    window.addEventListener('snshero:state-changed', sync);
    void fetchGlobalRankingsForGame(5).then((res) => {
      setGlobalRanks(res.rankings);
      setGlobalRankFallback(res.fromFallback);
    });
    return () => window.removeEventListener('snshero:state-changed', sync);
  }, []);

  const profile = hsStorage.getProfile();
  const quests = hsStorage.getQuests();
  const standing = computeOverallStanding(profile);
  const rankTitle = getRankTitle(profile.rank, CLASSIC_RANK_NAMES, lang) || tr('엘윈 마을 수습생', 'Elwin Apprentice');
  const starsNeeded = getStarsNeededForRank(profile.rank);
  const claimableBonusCount = quests.filter(
    (q) => (q.completed || q.progress >= q.goal) && !q.bonusClaimed,
  ).length;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hs-wood-panel relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-4 text-amber-100 sm:p-6"
      >
        {/* Clean Header */}
        <div className="mb-4 flex items-center justify-between border-b border-amber-600/35 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#d4af63] bg-stone-950/85 shadow">
              <SnsQuestScrollIcon size={30} />
            </div>
            <div>
              <h2 className="hs-title text-lg font-extrabold text-amber-100 sm:text-2xl">
                {tr('전적 · 순위 및 의뢰 보상표', 'Profile · Standings & Quests')}
              </h2>
              <p className="text-[11px] font-semibold text-amber-300/85 sm:text-xs">
                {tr('내 승/패 · 승률 · 전체순위 요약', 'Record · Win Rate · Leaderboard Summary')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              hsAudio.playSfx('box_close');
              onClose();
            }}
            className="hs-brass-btn shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-amber-100 sm:text-sm"
          >
            {tr('닫기 ✕', 'Close ✕')}
          </button>
        </div>

        {/* Compact Rank & Story Progress Banner */}
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#c8a158]/55 bg-black/45 px-4 py-3">
          <div className="flex items-center gap-3">
            <SnsRankMedallion rank={profile.rank} size={54} className="shrink-0" />
            <div>
              <div className="hs-title text-base font-extrabold text-amber-100 sm:text-lg">
                {profile.rank === 0
                  ? rankTitle
                  : tr(`${profile.rank}등급 · ${rankTitle}`, `Rank ${profile.rank} · ${rankTitle}`)}
              </div>
              {profile.rank > 0 ? (
                <div className="mt-0.5 flex items-center gap-1 text-sm">
                  {Array.from({ length: starsNeeded }).map((_, idx) => (
                    <span
                      key={idx}
                      className={idx < profile.stars ? 'text-yellow-300' : 'text-stone-600'}
                    >
                      ★
                    </span>
                  ))}
                  <span className="ml-1.5 text-xs font-bold text-amber-300/85">
                    ({profile.stars}/{starsNeeded})
                  </span>
                </div>
              ) : (
                <div className="mt-0.5 text-xs font-bold text-yellow-300">
                  {tr('최고 명예 전설의 눈히어로 달성!', 'Highest Honor: SNSHero Legend Achieved!')}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <div className="rounded-xl border border-yellow-300/55 bg-amber-950/65 px-3 py-1 text-xs font-extrabold text-yellow-200">
              {(() => {
                const eq = getEquippedPrestigeSummary(profile, isKo);
                return (
                  <span>
                    {eq.badgeIcon} 〈{eq.titleText}〉
                  </span>
                );
              })()}
            </div>
            <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/55 px-3 py-1 text-[11px] font-extrabold text-emerald-200">
              {isKo
                ? `스토리: ${profile.journeyReincarnation}환생 ${profile.journeyEpisode}화 · 도박장 순수익 ${profile.bogartStats?.netGoldProfit >= 0 ? '+' : ''}${profile.bogartStats?.netGoldProfit || 0}G`
                : `Story: NG+${profile.journeyReincarnation} EP ${profile.journeyEpisode} · Bogart Net ${profile.bogartStats?.netGoldProfit >= 0 ? '+' : ''}${profile.bogartStats?.netGoldProfit || 0}G`}
            </div>
          </div>
        </div>

        {/* DEV-028: Official Ranked Exclusive Notice */}
        <div
          data-testid="official-ranked-isolation-note"
          className="mb-2.5 rounded-xl border border-sky-400/45 bg-sky-950/60 px-3 py-1.5 text-center text-[11px] font-extrabold text-sky-200"
        >
          🏆 {tr('공식 전적 단독 집계: 아래 승/패·승률·연승은 오직 「온라인형 랭킹대전」 정규 대결 결과만 반영됩니다.', 'Official Ranked Exclusive: Wins, Win Rate & Streaks below count ONLY Official Ranked Arena matches.')}
        </div>

        {/* 3 Eye-Catching Spotlight Cards: 전체순위 / 승·패 / 승률 */}
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* 1. 전체순위 */}
          <div
            data-testid="quest-stat-overall-rank"
            className="flex flex-col justify-between rounded-2xl border-2 border-amber-400/65 bg-gradient-to-b from-amber-950/75 via-stone-950/90 to-black p-3.5 shadow-[0_8px_20px_rgba(0,0,0,0.65)]"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-extrabold text-amber-200">
                🏆 {tr('전체순위', 'Overall Rank')}
              </span>
              <span className="rounded-full border border-yellow-300/60 bg-amber-900/80 px-2 py-0.5 text-[10.5px] font-black text-yellow-200">
                {tr(`상위 ${standing.topPercentLabel}`, `Top ${standing.topPercentLabel}`)}
              </span>
            </div>
            <div className="hs-num hs-outline-sm my-2 text-2xl font-black tracking-tight text-yellow-300 sm:text-3xl">
              #{standing.overallRank.toLocaleString()}
              {isKo && <span className="ml-0.5 text-base font-extrabold text-amber-200">위</span>}
            </div>
            <div className="text-[11px] font-semibold text-amber-200/75">
              {tr(
                `전체 ${standing.totalPlayers.toLocaleString()}명 기준`,
                `Out of ${standing.totalPlayers.toLocaleString()} players`,
              )}
            </div>
          </div>

          {/* 2. 승 / 패 */}
          <div
            data-testid="quest-stat-win-loss"
            className="flex flex-col justify-between rounded-2xl border-2 border-emerald-400/60 bg-gradient-to-b from-emerald-950/70 via-stone-950/90 to-black p-3.5 shadow-[0_8px_20px_rgba(0,0,0,0.65)]"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-extrabold text-emerald-200">
                ⚔ {tr('승 / 패', 'Wins / Losses')}
              </span>
              <span className="rounded-full border border-emerald-400/50 bg-emerald-950/90 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-200">
                {profile.winStreak >= 2
                  ? tr(`🔥 ${profile.winStreak}연승`, `🔥 ${profile.winStreak} Streak`)
                  : tr(`총 ${standing.totalGames}전`, `${standing.totalGames} Games`)}
              </span>
            </div>
            <div className="hs-num hs-outline-sm my-2 flex items-baseline gap-1.5 text-2xl font-black sm:text-3xl">
              <span className="text-emerald-300">
                {isKo ? `${standing.wins}승` : `${standing.wins}W`}
              </span>
              <span className="text-base text-stone-500">/</span>
              <span className="text-rose-300">
                {isKo ? `${standing.losses}패` : `${standing.losses}L`}
              </span>
            </div>
            <div className="text-[11px] font-semibold text-amber-200/75">
              {tr(`통산 ${standing.totalGames}경기`, `Total ${standing.totalGames} matches`)}
              {profile.winStreak > 0
                ? tr(` · 현재 ${profile.winStreak}연승`, ` · ${profile.winStreak} win streak`)
                : ''}
            </div>
          </div>

          {/* 3. 승률 */}
          <div
            data-testid="quest-stat-win-rate"
            className="flex flex-col justify-between rounded-2xl border-2 border-sky-400/60 bg-gradient-to-b from-sky-950/75 via-stone-950/90 to-black p-3.5 shadow-[0_8px_20px_rgba(0,0,0,0.65)]"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-extrabold text-sky-200">
                📈 {tr('승률', 'Win Rate')}
              </span>
              <span className="rounded-full border border-sky-400/50 bg-sky-950/90 px-2 py-0.5 text-[10.5px] font-extrabold text-sky-200">
                {standing.totalGames === 0
                  ? tr('대결 전', 'No Games')
                  : standing.winRatePct >= 50
                    ? tr('승률 우세', 'Winning')
                    : tr('분발 중', 'Climbing')}
              </span>
            </div>
            <div className="hs-num hs-outline-sm my-2 text-2xl font-black tracking-tight text-sky-300 sm:text-3xl">
              {standing.winRateLabel}%
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-sky-400/30 bg-stone-900">
              <div
                style={{ width: `${standing.winRatePct}%` }}
                className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
              />
            </div>
          </div>
        </div>

        {/* Live Global Leaderboard Top 5 (Supabase + Local Cache Fallback) */}
        <div
          data-testid="quest-global-leaderboard"
          className="mb-3.5 rounded-2xl border border-amber-400/40 bg-black/45 p-3"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-amber-200">
              🌍 {tr('글로벌 공식 랭킹 TOP 5', 'Global Leaderboard TOP 5')}
              {globalRankFallback && (
                <span className="ml-1.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                  {tr('로컬 캐시', 'Cached')}
                </span>
              )}
            </span>
            <a
              href={isKo ? '/community?tab=rankings' : `/en/community/?tab=rankings&lang=${encodeURIComponent(lang)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-extrabold text-sky-300 hover:text-sky-200"
            >
              {tr('전체 랭킹 보기 →', 'Full Rankings →')}
            </a>
          </div>
          {globalRanks.length === 0 ? (
            <div className="text-[11px] text-stone-400">
              {tr('대전 기록이 동기화되면 글로벌 순위가 표시됩니다.', 'Play a match to appear on the Global Leaderboard.')}
            </div>
          ) : (
            <div className="space-y-1">
              {globalRanks.map((r, idx) => (
                <div
                  key={r.peer_id}
                  className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1 text-[11px]"
                >
                  <span className="truncate font-bold text-amber-100">
                    #{idx + 1} {r.badge_icon || '⚔️'} {r.nickname}
                    {r.guild_tag ? ` [${r.guild_tag}]` : ''}
                  </span>
                  <span className="shrink-0 font-mono text-amber-300">
                    {r.ranked_wins}{tr('승', 'W')} · {r.score.toLocaleString()}pt
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Progressive Disclosure: Only 2 Clean Buttons Shown by Default ("보상 안내" / "의뢰") */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="quest-toggle-rewards"
            onClick={() => {
              hsAudio.playSfx('ui_click', 0.85);
              setOpenSection((prev) => (prev === 'REWARDS' ? 'NONE' : 'REWARDS'));
            }}
            className={`flex min-h-[48px] items-center justify-between rounded-2xl border-2 px-4 py-2.5 text-sm font-extrabold shadow-lg transition sm:text-base ${
              openSection === 'REWARDS'
                ? 'border-yellow-300 bg-gradient-to-b from-amber-600 to-amber-900 text-white shadow-[0_0_18px_rgba(251,191,36,0.45)]'
                : 'hs-brass-btn border-[#c8a158] text-amber-100 hover:border-yellow-300'
            }`}
          >
            <span className="flex items-center gap-2">
              <span>🏆</span>
              <span>{tr('보상 안내', 'Rewards')}</span>
            </span>
            <span className="text-xs font-bold opacity-90">
              {openSection === 'REWARDS' ? tr('닫기 ▲', 'Hide ▲') : tr('보기 ▼', 'View ▼')}
            </span>
          </button>

          <button
            type="button"
            data-testid="quest-toggle-quests"
            onClick={() => {
              hsAudio.playSfx('ui_click', 0.85);
              setOpenSection((prev) => (prev === 'QUESTS' ? 'NONE' : 'QUESTS'));
            }}
            className={`flex min-h-[48px] items-center justify-between rounded-2xl border-2 px-4 py-2.5 text-sm font-extrabold shadow-lg transition sm:text-base ${
              openSection === 'QUESTS'
                ? 'border-emerald-300 bg-gradient-to-b from-emerald-600 to-emerald-900 text-white shadow-[0_0_18px_rgba(52,211,153,0.45)]'
                : 'hs-brass-btn border-[#c8a158] text-amber-100 hover:border-emerald-300'
            }`}
          >
            <span className="flex items-center gap-2">
              <span>📜</span>
              <span>{tr('의뢰', 'Quests')}</span>
              {claimableBonusCount > 0 && (
                <span className="rounded-full border border-yellow-200 bg-emerald-600 px-2 py-0.5 text-[11px] font-black text-white shadow">
                  {claimableBonusCount}
                </span>
              )}
            </span>
            <span className="text-xs font-bold opacity-90">
              {openSection === 'QUESTS' ? tr('닫기 ▲', 'Hide ▲') : tr('보기 ▼', 'View ▼')}
            </span>
          </button>
        </div>

        {/* On-Demand Panel 1: 보상 안내 */}
        {openSection === 'REWARDS' && (
          <div
            data-testid="quest-panel-rewards"
            className="mt-3.5 space-y-2 rounded-2xl border-2 border-amber-400/55 bg-black/55 p-3.5"
          >
            <div className="mb-1 flex items-center justify-between px-1">
              <h3 className="hs-title text-sm font-extrabold text-yellow-300">
                {tr('모드별 확정 승리 보상 안내', 'Guaranteed Win Rewards by Mode')}
              </h3>
              <span className="text-[11px] font-semibold text-amber-200/75">
                {tr('승리 즉시 자동 지급', 'Granted instantly on win')}
              </span>
            </div>
            {ALL_MODES_ORDER.map((m) => {
              const g = getModeRewardGuide(m, isKo);
              return (
                <div
                  key={m}
                  className="flex flex-col justify-between gap-1 rounded-xl border border-amber-500/25 bg-stone-950/90 px-3 py-2.5 text-xs sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-amber-100">{g.modeNameKo}</span>
                      <span className="rounded border border-sky-400/35 bg-sky-950/80 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                        {g.playStyleBadge}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-emerald-200/90">
                      {g.specialBonusText}
                    </div>
                  </div>
                  <div className="shrink-0 font-extrabold text-yellow-300 sm:text-right">
                    {g.baseWinRewardText}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* On-Demand Panel 2: 의뢰 */}
        {openSection === 'QUESTS' && (
          <div
            data-testid="quest-panel-quests"
            className="mt-3.5 rounded-2xl border-2 border-emerald-400/55 bg-black/55 p-3.5"
          >
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <h3 className="hs-title text-sm font-extrabold text-emerald-200">
                  {tr('오늘의 엘윈마을 의뢰', 'Daily Elwin Village Quests')}
                </h3>
                <span className="text-[11px] font-semibold text-emerald-200/80">
                  {tr('달성 시 골드 즉시 지급 + 추가 완료 보너스 일괄 수령 가능', 'Auto Gold on clear + Claim All mastery bonus')}
                </span>
              </div>
              {claimableBonusCount > 0 && (
                <button
                  type="button"
                  data-testid="quest-claim-all-btn"
                  onClick={() => {
                    const res = hsStorage.claimAllCompletedQuests();
                    if (res.claimedCount > 0) {
                      hsAudio.playSfx('mario_coin', 0.9);
                      hsAudio.playSfx('purchase');
                      onProfileChanged();
                      setClaimBanner(
                        tr(
                          `🎁 완료 의뢰 ${res.claimedCount}건 추가 보너스 일괄 수령 완료 (+${res.goldGranted}G)!`,
                          `🎁 Claimed mastery bonus for ${res.claimedCount} quest(s) (+${res.goldGranted}G)!`,
                        ),
                      );
                    }
                  }}
                  className="hs-gold-btn min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-black shadow-lg"
                >
                  {tr(
                    `🎁 완료 의뢰 일괄 수령 (+${claimableBonusCount * 20}G)`,
                    `🎁 Claim All (${claimableBonusCount} · +${claimableBonusCount * 20}G)`,
                  )}
                </button>
              )}
            </div>
            {claimBanner && (
              <div className="mb-2.5 rounded-xl border border-emerald-300/70 bg-emerald-950/90 px-3 py-2 text-xs font-extrabold text-emerald-100">
                {claimBanner}
              </div>
            )}
            {/* MKT-054: Odd-Balance Gold Next-Milestone Progress Bridge */}
            <div
              data-testid="quest-gold-progress-bridge"
              className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-amber-950/55 px-3 py-2 text-[11px] font-extrabold text-amber-100"
            >
              <span>
                🪙{' '}
                {profile.gold < 450
                  ? tr(
                      `현재 보유 ${profile.gold}G · 5팩 할인 묶음(450G)까지 ${450 - profile.gold}G 남음 · 보가트 도박장 2배 베팅 즉시 가능!`,
                      `Owned ${profile.gold}G · ${450 - profile.gold}G away from 5-Pack Bundle (450G) · Bogart 2x Bet ready!`,
                    )
                  : profile.gold < 850
                    ? tr(
                        `현재 보유 ${profile.gold}G · 10팩 대묶음(850G)까지 ${850 - profile.gold}G 남음 · 명예 호칭 즉시 해금 가능!`,
                        `Owned ${profile.gold}G · ${850 - profile.gold}G away from 10-Pack Bundle (850G) · Prestige Titles ready!`,
                      )
                    : tr(
                        `현재 보유 ${profile.gold}G · 10팩 대묶음(850G) 및 한정 골드 치장품 즉시 해금 가능!`,
                        `Owned ${profile.gold}G · Ready to unlock 10-Pack Bundle (850G) or Gold Prestige items!`,
                      )}
              </span>
              <span className="rounded-full border border-yellow-300/60 bg-black/50 px-2.5 py-0.5 text-[10px] font-black text-yellow-300">
                {Math.min(100, Math.round((profile.gold / 850) * 100))}% / 850G
              </span>
            </div>
            {(() => {
              // DEV-042(2): Single-Focus Quest View — prioritize #1 claimable or closest-to-completion quest first!
              const sortedQuests = [...quests].sort((a, b) => {
                const aClaimable = (a.completed || a.progress >= a.goal) && !a.bonusClaimed ? 1 : 0;
                const bClaimable = (b.completed || b.progress >= b.goal) && !b.bonusClaimed ? 1 : 0;
                if (aClaimable !== bClaimable) return bClaimable - aClaimable;
                const aCleared = a.completed || a.progress >= a.goal ? 1 : 0;
                const bCleared = b.completed || b.progress >= b.goal ? 1 : 0;
                if (aCleared !== bCleared) return aCleared - bCleared;
                return b.progress / Math.max(1, b.goal) - a.progress / Math.max(1, a.goal);
              });
              const visibleQuests = showAllQuests ? sortedQuests : sortedQuests.slice(0, 1);
              return (
                <>
                  <div className={showAllQuests ? 'grid grid-cols-1 gap-3 md:grid-cols-3' : 'grid grid-cols-1 gap-3'}>
                    {visibleQuests.map((q) => {
                const isCleared = q.completed || q.progress >= q.goal;
                const isClaimable = isCleared && !q.bonusClaimed;
                const pct = Math.min(100, Math.round((q.progress / q.goal) * 100));
                const qText = getLocalizedQuestText(q, isKo);
                const handleQuestClick = () => {
                  if (isClaimable) {
                    const res = hsStorage.claimCompletedQuest(q.id);
                    if (res.claimed) {
                      hsAudio.playSfx('mario_coin', 0.9);
                      hsAudio.playSfx('purchase');
                      onProfileChanged();
                      setClaimBanner(
                        tr(
                          `🎁 [${qText.title}] 성공 보상 수령 완료 (+${res.goldGranted}G)!`,
                          `🎁 Claimed [${qText.title}] reward (+${res.goldGranted}G)!`,
                        ),
                      );
                    }
                  } else if (isCleared) {
                    hsAudio.playSfx('ui_click', 0.65);
                    setClaimBanner(
                      tr(
                        `✓ [${qText.title}]은(는) 기본 골드(+${q.rewardGold}G) 및 추가 보상(+20G) 수령을 이미 완료했습니다.`,
                        `✓ [${qText.title}] reward (+${q.rewardGold}G) & bonus (+20G) already claimed.`,
                      ),
                    );
                  }
                };
                if (isCleared) {
                  return (
                    <button
                      key={q.id}
                      type="button"
                      data-testid={`quest-card-${q.id}`}
                      data-quest-claimable={isClaimable ? 'true' : 'false'}
                      onClick={handleQuestClick}
                      className={`flex flex-col justify-between rounded-2xl border-2 p-3.5 text-left shadow transition ${
                        isClaimable
                          ? 'cursor-pointer border-yellow-300 bg-gradient-to-b from-emerald-900/95 to-emerald-950 text-emerald-50 shadow-[0_0_18px_rgba(52,211,153,0.4)] hover:scale-[1.02] hover:border-amber-200'
                          : 'cursor-pointer border-emerald-500/45 bg-emerald-950/55 text-emerald-100/90 hover:border-emerald-400/75'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="hs-title text-sm font-extrabold">{qText.title}</span>
                          <span className="flex items-center gap-1 rounded-full border border-amber-900/40 bg-amber-400/90 px-2 py-0.5 text-xs font-black text-stone-950">
                            <HsGoldCoinIcon size={14} />
                            <span>+{isClaimable ? 20 : q.rewardGold}G</span>
                          </span>
                        </div>
                        {showAllQuests && (
                          <p className="mt-1.5 text-xs font-semibold text-emerald-200">
                            {qText.description}
                          </p>
                        )}
                      </div>
                      <div className="mt-3 w-full">
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-800/35">
                          <div
                            style={{ width: '100%' }}
                            className="h-full bg-gradient-to-r from-amber-500 to-emerald-400"
                          />
                        </div>
                        {isClaimable ? (
                          <div className="mt-2 flex min-h-[34px] items-center justify-center rounded-xl border border-yellow-300/80 bg-gradient-to-b from-amber-400 to-amber-600 px-2.5 py-1 text-center text-xs font-black text-stone-950 shadow">
                            {tr('🎁 클릭하여 보상 수령 (+20G)', '🎁 Click to Claim (+20G)')}
                          </div>
                        ) : (
                          <div className="mt-1.5 text-right text-[11px] font-extrabold text-emerald-300">
                            {tr('✓ 기본 + 보너스 수령 완료', 'Claimed ✓')}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                }
                return (
                  <div
                    key={q.id}
                    data-testid={`quest-card-${q.id}`}
                    data-quest-claimable="false"
                    className="rounded-2xl border-2 border-[#a88246] bg-[#f3e5c3] p-3.5 text-stone-900 shadow"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="hs-title text-sm font-extrabold">{qText.title}</span>
                      <span className="flex items-center gap-1 rounded-full border border-amber-900/40 bg-amber-400/90 px-2 py-0.5 text-xs font-black text-stone-950">
                        <HsGoldCoinIcon size={14} />
                        <span>+{q.rewardGold}G</span>
                      </span>
                    </div>
                    {showAllQuests && (
                      <p className="mt-1.5 text-xs font-semibold text-stone-700">
                        {qText.description}
                      </p>
                    )}
                    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-stone-800/35">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-gradient-to-r from-amber-500 to-emerald-500"
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] font-extrabold">
                      <span className="text-stone-700">
                        {!showAllQuests ? qText.description : ''}
                      </span>
                      <span>{`${q.progress} / ${q.goal}`}</span>
                    </div>
                  </div>
                );
                    })}
                  </div>
                  {quests.length > 1 && (
                    <button
                      type="button"
                      data-testid="quest-expand-others-btn"
                      onClick={() => {
                        hsAudio.playSfx('ui_click', 0.7);
                        setShowAllQuests((v) => !v);
                      }}
                      className="mt-2.5 flex min-h-[40px] w-full items-center justify-center rounded-xl border border-amber-400/45 bg-stone-950/80 px-3 py-1.5 text-xs font-extrabold text-amber-200 hover:border-yellow-300 hover:text-white"
                    >
                      {showAllQuests
                        ? tr('▲ 핵심 의뢰 1건만 간단히 보기', '▲ Show Top Priority Quest Only')
                        : tr(`+ 다른 의뢰 보기 (${quests.length - 1}건)`, `+ View Other Quests (${quests.length - 1})`)}
                    </button>
                  )}
                </>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 3-Step Sequential Checkout Flow:
 * 1) `quantity` (① 구매수량 선택 + 골드 구매)
 * 2) `country`  (② 결제국가 선택)
 * 3) `method`   (③ 결제수단 선택 -> 새 팝업 창 결제)
 *    + optional `crypto_coin` / `crypto_chain` / `crypto_deposit` sub-steps when 암호화폐 is picked
 */
type ShopCheckoutStep =
  | 'quantity'
  | 'country'
  | 'method'
  | 'crypto_coin'
  | 'crypto_chain'
  | 'crypto_deposit';

export const TavernShopModal: React.FC<{
  onClose: () => void;
  onProfileChanged: () => void;
  onGoOpenPacks: () => void;
}> = ({ onClose, onProfileChanged, onGoOpenPacks }) => {
  const { lang } = useHeroLanguage();
  const isKo = lang === 'ko';
  useModalDismiss(true, () => {
    hsAudio.playSfx('box_close');
    onClose();
  });

  const [profile, setProfile] = useState<PlayerProfile>(() => hsStorage.getProfile());
  const [vipAdRemoved, setVipAdRemoved] = useState<boolean>(() => isHsGameAdRemoved());
  const [shopTab, setShopTab] = useState<'PACKS' | 'PRESTIGE'>(() => {
    try {
      return sessionStorage.getItem('snshero_shop_category') ? 'PRESTIGE' : 'PACKS';
    } catch {
      return 'PACKS';
    }
  });
  const [exchangeTab, setExchangeTab] = useState<'CHEST' | 'CARDBACK' | 'SET'>(() => {
    try {
      const raw = sessionStorage.getItem('snshero_shop_category')?.toUpperCase();
      sessionStorage.removeItem('snshero_shop_category');
      if (raw === 'CARDBACK' || raw === 'CARD_BACK') return 'CARDBACK';
      if (raw === 'BADGE' || raw === 'FRAME' || raw === 'TITLE' || raw === 'SET') return 'SET';
    } catch {
      // ignore
    }
    return 'CHEST';
  });
  const [pulledLegendaries, setPulledLegendaries] = useState<ClassicCardDef[]>([]);
  const [step, setStep] = useState<ShopCheckoutStep>('quantity');
  const [selectedPkg, setSelectedPkg] = useState<GameShopPackage>(GAME_SHOP_PACKAGES[0]);
  const [countryCode, setCountryCode] = useState<string>(() => (isKo ? 'ko' : 'en'));
  const [popupWaitingMethod, setPopupWaitingMethod] = useState<CheckoutPopupMethod | null>(null);
  const [popupBlockedRetry, setPopupBlockedRetry] = useState<CheckoutPopupMethod | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [coinSearch, setCoinSearch] = useState<string>('');
  const [selectedCoinCcy, setSelectedCoinCcy] = useState<string>('USDT');
  const [selectedChain, setSelectedChain] = useState<string>('USDT-TRC20');
  const [cryptoSecondsLeft, setCryptoSecondsLeft] = useState<number>(600);
  const [copiedAddr, setCopiedAddr] = useState<boolean>(false);
  const [depositCheckMsg, setDepositCheckMsg] = useState<string | null>(null);

  const [adQuota, setAdQuota] = useState<RewardedAdQuotaStatus>(() => hsStorage.getRewardedAdQuotaStatus());
  const [rewardAdPhase, setRewardAdPhase] = useState<'IDLE' | 'CHECKING' | 'PROMPT' | 'SHOWING'>('IDLE');
  const [rewardAdActions, setRewardAdActions] = useState<{
    showAdFn: () => void;
    cancelPrompt: () => void;
  } | null>(null);

  useEffect(() => {
    if (adQuota.cooldownSecondsLeft <= 0) return;
    const iv = window.setInterval(() => {
      setAdQuota(hsStorage.getRewardedAdQuotaStatus());
    }, 1000);
    return () => window.clearInterval(iv);
  }, [adQuota.cooldownSecondsLeft]);

  useEffect(() => {
    const sync = () => {
      setProfile(hsStorage.getProfile());
      setVipAdRemoved(isHsGameAdRemoved());
      setAdQuota(hsStorage.getRewardedAdQuotaStatus());
    };
    const onMsg = (ev: MessageEvent) => {
      if (ev.data?.type === 'SNSHERO_GAME_PAYMENT_COMPLETE') {
        setPopupWaitingMethod(null);
        setPopupBlockedRetry(null);
        sync();
        onProfileChanged();
        onClose();
      }
    };
    window.addEventListener('snshero:state-changed', sync);
    window.addEventListener('snshero_ad_removed_updated', sync);
    window.addEventListener('message', onMsg);
    return () => {
      window.removeEventListener('snshero:state-changed', sync);
      window.removeEventListener('snshero_ad_removed_updated', sync);
      window.removeEventListener('message', onMsg);
    };
  }, [onClose, onProfileChanged]);

  useEffect(() => {
    if (step !== 'crypto_deposit') return;
    setCryptoSecondsLeft(600);
    const iv = window.setInterval(() => {
      setCryptoSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(iv);
  }, [step, selectedCoinCcy, selectedChain, selectedPkg.id]);

  const refresh = () => {
    setProfile(hsStorage.getProfile());
    onProfileChanged();
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  };

  const handleBuyGoldBundle = (packs: number, costGold: number, label: string) => {
    const ok = hsStorage.buyPackBundleWithGold(packs, costGold);
    if (!ok) {
      hsAudio.playSfx('ui_click', 0.6);
      showToast(
        tr(
          `보유 골드가 부족합니다! (${label}: ${costGold}G 필요 / 현재 ${profile.gold}G)`,
          `Not enough Gold! (${label}: ${costGold}G required / ${profile.gold}G owned)`,
        ),
      );
      return;
    }
    hsAudio.playSfx('purchase');
    refresh();
    showToast(
      tr(
        `🎉 ${label} 구매 완료! (-${costGold}G → 미개봉 팩 +${packs}개 지급)`,
        `🎉 ${label} purchased! (-${costGold}G → +${packs} Pack${packs > 1 ? 's' : ''})`,
      ),
    );
  };

  const handleStartRewardedGoldAd = () => {
    const currentQuota = hsStorage.getRewardedAdQuotaStatus();
    setAdQuota(currentQuota);
    if (currentQuota.remainingToday <= 0) {
      hsAudio.playSfx('ui_click', 0.6);
      showToast(
        tr(
          `오늘 보상형 광고 충전 한도(${currentQuota.maxDaily}회)를 모두 사용했습니다. 내일 다시 이용해 주세요!`,
          `Daily rewarded ad limit reached (${currentQuota.maxDaily}/${currentQuota.maxDaily}). Try again tomorrow!`,
        ),
      );
      return;
    }
    if (currentQuota.cooldownSecondsLeft > 0) {
      hsAudio.playSfx('ui_click', 0.6);
      showToast(
        tr(
          `${currentQuota.cooldownSecondsLeft}초 후 다음 보상형 광고를 시청할 수 있습니다.`,
          `Next rewarded ad available in ${currentQuota.cooldownSecondsLeft}s.`,
        ),
      );
      return;
    }
    hsAudio.playSfx('ui_click');
    setRewardAdPhase('CHECKING');
    setRewardAdActions(null);
    requestRewardedGoldAd({
      onBeforeRewardPrompt: (showAdFn, cancelPrompt) => {
        setRewardAdActions({ showAdFn, cancelPrompt });
        setRewardAdPhase('PROMPT');
      },
      onAdShowing: () => {
        setRewardAdPhase('SHOWING');
        setRewardAdActions(null);
      },
      onRewardGranted: (goldAdded, newGold, quota) => {
        setRewardAdPhase('IDLE');
        setRewardAdActions(null);
        setAdQuota(quota);
        refresh();
        trackHeroRewardedAdCompleted(goldAdded);
        hsAudio.playSfx('mario_coin', 0.9);
        showToast(
          tr(
            `🎬 보상형 광고 시청 완료! +${goldAdded}G 충전되었습니다 (보유 ${newGold.toLocaleString()}G)`,
            `🎬 Ad completed! +${goldAdded}G credited (Total: ${newGold.toLocaleString()}G)`,
          ),
        );
      },
      onDismissed: () => {
        setRewardAdPhase('IDLE');
        setRewardAdActions(null);
        hsAudio.playSfx('ui_click', 0.5);
        showToast(
          tr(
            '광고를 끝까지 시청하지 않아 골드가 지급되지 않았습니다.',
            'Ad was closed early — no Gold was granted.',
          ),
        );
      },
      onUnavailable: (status) => {
        setRewardAdPhase('IDLE');
        setRewardAdActions(null);
        setAdQuota(hsStorage.getRewardedAdQuotaStatus());
        hsAudio.playSfx('ui_click', 0.5);
        if (status === 'frequencyCapped') {
          showToast(
            tr(
              '광고 재충전 대기 시간입니다. 잠시 후 다시 시도해 주세요.',
              'Ad frequency cooldown active. Please try again shortly.',
            ),
          );
        } else if (status === 'adblocker_timeout') {
          showToast(
            tr(
              '브라우저 광고 차단 또는 네트워크 제한으로 보상형 광고를 불러오지 못했습니다.',
              'Rewarded ad blocked by browser settings or unavailable offline.',
            ),
          );
        } else {
          showToast(
            tr(
              '현재 재생 가능한 H5 보상형 광고 재고가 없습니다. 잠시 후 다시 확인해 주세요.',
              'No H5 Games rewarded ad inventory available right now. Try again shortly.',
            ),
          );
        }
      },
    });
  };

  const handleSelectPackageToStep2 = (pkg: GameShopPackage) => {
    hsAudio.playSfx('ui_click');
    setSelectedPkg(pkg);
    setPopupWaitingMethod(null);
    setPopupBlockedRetry(null);
    setDepositCheckMsg(null);
    setCopiedAddr(false);
    setShopTab('PACKS');
    setStep('country');
  };

  const handleSelectCountryToStep3 = (code: string) => {
    hsAudio.playSfx('ui_click');
    setCountryCode(code);
    setPopupWaitingMethod(null);
    setPopupBlockedRetry(null);
    setStep('method');
  };

  const handleTriggerPopupCheckout = (method: CheckoutPopupMethod) => {
    hsAudio.playSfx('box_press');
    trackHeroEvent('hero_shop_checkout_started', {
      package_id: selectedPkg.id,
      method,
      value: selectedPkg.priceUsd,
      currency: 'USD',
    });
    setPopupBlockedRetry(null);
    const popup = openGameCheckoutPopup(selectedPkg, method);
    if (!popup) {
      setPopupBlockedRetry(method);
      showToast(
        tr(
          '브라우저에서 팝업이 차단되었습니다. 아래 [결제 팝업 창 열기] 버튼을 다시 눌러주세요.',
          'Popup blocked by browser. Click [Open Checkout Popup] below to retry.',
        ),
      );
      return;
    }
    setPopupWaitingMethod(method);
    try {
      popup.focus();
    } catch {
      // ignore
    }
  };

  const handleSelectBack = (id: SnsCardBackId) => {
    const p = hsStorage.getProfile();
    p.selectedCardBack = id;
    hsStorage.saveProfile(p);
    hsAudio.playSfx('ui_click');
    const backName = getSnsCardBackLabel(id).name;
    showToast(
      tr(
        `카드 뒷면이 '${backName}'(으)로 변경되었습니다.`,
        `Card back changed to '${backName}'.`,
      ),
    );
    refresh();
  };

  const selectedCountry = useMemo(
    () => CHECKOUT_COUNTRIES.find((c) => c.code === countryCode) || CHECKOUT_COUNTRIES[0],
    [countryCode],
  );

  const filteredCoins = useMemo(() => {
    const q = coinSearch.trim().toLowerCase();
    if (!q) return CRYPTO_COINS_CATALOG;
    return CRYPTO_COINS_CATALOG.filter(
      (c) => c.ccy.toLowerCase().includes(q) || c.name.toLowerCase().includes(q),
    );
  }, [coinSearch]);

  const activeCoinObj = useMemo(
    () => CRYPTO_COINS_CATALOG.find((c) => c.ccy === selectedCoinCcy) || CRYPTO_COINS_CATALOG[0],
    [selectedCoinCcy],
  );

  const cryptoDeposit = useMemo(
    () => resolveCryptoDepositDetails(selectedCoinCcy, selectedChain, selectedPkg.priceUsd),
    [selectedCoinCcy, selectedChain, selectedPkg.priceUsd],
  );

  const handlePickCoin = (ccy: string) => {
    const coin = CRYPTO_COINS_CATALOG.find((c) => c.ccy === ccy) || CRYPTO_COINS_CATALOG[0];
    setSelectedCoinCcy(coin.ccy);
    setSelectedChain(coin.chains[0]);
    setDepositCheckMsg(null);
    if (coin.chains.length > 1) {
      setStep('crypto_chain');
    } else {
      setStep('crypto_deposit');
    }
  };

  const handleCopyAddress = async (address: string) => {
    try {
      await navigator.clipboard.writeText(address);
      setCopiedAddr(true);
      window.setTimeout(() => setCopiedAddr(false), 2000);
    } catch {
      window.prompt(tr('입금 지갑 주소를 복사해 주세요:', 'Copy deposit wallet address:'), address);
    }
  };

  const mm = String(Math.floor(cryptoSecondsLeft / 60)).padStart(2, '0');
  const ss = String(cryptoSecondsLeft % 60).padStart(2, '0');

  const activeWizardStepNum =
    step === 'quantity' ? 1 : step === 'country' ? 2 : 3;

  const pkgLoc = isKo
    ? selectedPkg
    : { ...selectedPkg, ...(SHOP_PKG_EN[selectedPkg.id] || {}) };
  const countryLoc = isKo
    ? selectedCountry
    : { ...selectedCountry, ...(COUNTRY_EN[selectedCountry.code] || {}) };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hs-wood-panel relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl p-4 text-amber-100 sm:p-6"
      >
        {/* Header */}
        <div className="mb-3 flex items-center justify-between border-b border-amber-600/35 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#dfc07b] bg-stone-950/80">
              <HsGoldCoinIcon size={28} />
            </div>
            <div>
              <h2 className="hs-title text-lg font-extrabold text-amber-100 sm:text-2xl">
                {tr('눈히어로 보급소', 'SNSHero Shop')}
              </h2>
              <p className="text-xs font-semibold text-amber-300/85">
                {tr('보유 골드', 'Gold')} <b className="text-yellow-300">{profile.gold}G</b> ·{' '}
                {tr('미개봉 팩', 'Packs')}{' '}
                <b className="text-amber-100">{isKo ? `${profile.packs}개` : profile.packs}</b> ·{' '}
                {tr('영웅 가루', 'Dust')} <b className="text-sky-300">{profile.arcaneDust}</b>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              hsAudio.playSfx('box_close');
              onClose();
            }}
            aria-label={tr('닫기', 'Close')}
            className="hs-brass-btn shrink-0 rounded-xl px-3.5 py-1.5 text-sm font-extrabold text-amber-100"
          >
            {tr('닫기 ✕', 'Close ✕')}
          </button>
        </div>

        {/* Top-Level Shop Mode Tabs (DEV-027: Supply Bundles vs Gold Prestige Exchange) */}
        <div className="mb-3 grid grid-cols-2 gap-2 rounded-2xl border-2 border-[#c8a158]/60 bg-stone-950/90 p-1.5 text-xs font-extrabold sm:text-sm">
          <button
            type="button"
            data-testid="shop-tab-packs"
            onClick={() => {
              hsAudio.playSfx('gem_c_select');
              setShopTab('PACKS');
            }}
            className={`hs-mario-spring min-h-[44px] rounded-xl px-3 py-2 transition ${
              shopTab === 'PACKS'
                ? 'bg-gradient-to-b from-sky-500 to-blue-800 text-white shadow'
                : 'text-amber-200/80 hover:text-white'
            }`}
          >
            🎁 {tr('카드팩 · 보급 패키지', 'Card Packs & Bundles')}
          </button>
          <button
            type="button"
            data-testid="shop-tab-gold-prestige"
            onClick={() => {
              hsAudio.playSfx('mario_coin', 0.85);
              setShopTab('PRESTIGE');
            }}
            className={`hs-mario-spring min-h-[44px] rounded-xl px-3 py-2 transition ${
              shopTab === 'PRESTIGE'
                ? 'bg-gradient-to-b from-yellow-400 to-amber-700 text-stone-950 shadow-[0_0_16px_rgba(250,204,21,0.45)]'
                : 'text-yellow-200/85 hover:text-yellow-100'
            }`}
          >
            🪙 {tr('황금 주화 교환소', 'Gold Exchange')}
          </button>
        </div>

        {toast && (
          <div className="mb-3.5 rounded-xl border border-amber-300 bg-amber-950/90 px-4 py-2 text-center text-xs font-extrabold text-yellow-200 shadow-lg">
            {toast}
          </div>
        )}

        {/* ==================== CLEAN & HIGH-APPEAL GOLD EXCHANGE (`황금 주화 교환소`) ==================== */}
        {shopTab === 'PRESTIGE' && (
          <div data-testid="gold-prestige-exchange-panel" className="space-y-3.5">
            {/* Clean 3-Category Selector Pills (Zero Cluttered Sub-Banners!) */}
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-amber-400/45 bg-stone-950/95 p-1.5">
              {(
                [
                  { id: 'CHEST', icon: '🎁', ko: '보물 상자', en: 'Gold Chests' },
                  { id: 'CARDBACK', icon: '🎴', ko: '카드 뒷면', en: 'Card Backs' },
                  { id: 'SET', icon: '👑', ko: '24K 세트', en: '24K Sets' },
                ] as const
              ).map((tab) => {
                const active = exchangeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`prestige-cat-${tab.id.toLowerCase()}`}
                    onClick={() => {
                      hsAudio.playSfx('gem_c_select');
                      setExchangeTab(tab.id);
                    }}
                    className={`min-h-[44px] whitespace-nowrap rounded-xl px-1.5 py-1.5 text-[11.5px] font-extrabold transition sm:px-3 sm:text-sm ${
                      active
                        ? 'bg-gradient-to-b from-amber-400 to-amber-700 text-stone-950 shadow'
                        : 'text-amber-100/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {tab.icon} {isKo ? tab.ko : tab.en}
                  </button>
                );
              })}
            </div>

            {/* Golden Legendary Hero Pull Celebration Strip (when player opens a Legendary Chest!) */}
            {pulledLegendaries.length > 0 && (
              <div
                data-testid="exchange-legendary-pull-banner"
                className="rounded-2xl border-2 border-yellow-300 bg-gradient-to-r from-amber-950/95 via-yellow-900/60 to-amber-950/95 p-3 shadow-[0_0_26px_rgba(250,204,21,0.35)]"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-yellow-200 sm:text-sm">
                    🐉 {tr('24K 전설 영웅 카드 즉시 획득 완료!', '24K Legendary Hero Summoned to Collection!')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPulledLegendaries([])}
                    className="rounded-lg border border-yellow-300/40 bg-black/50 px-2 py-0.5 text-[11px] font-bold text-amber-200"
                  >
                    ✕
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {pulledLegendaries.map((card, idx) => (
                    <div
                      key={`${card.id}_${idx}`}
                      className="flex items-center gap-2.5 rounded-xl border border-yellow-300/60 bg-black/65 p-2"
                    >
                      <img
                        src={getCardArtUrl(card)}
                        alt={getCardName(card, lang)}
                        className="h-14 w-14 shrink-0 rounded-lg border border-yellow-300 object-cover"
                      />
                      <div className="min-w-0">
                        <div className="text-[10px] font-black text-yellow-300">
                          ★ LEGENDARY · {card.cost} {tr('마나', 'Mana')}
                        </div>
                        <div className="truncate text-sm font-black text-white">
                          {getCardName(card, lang)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ==================== TAB 1: GOLD TREASURE CHESTS (`황금 보물 상자`) ==================== */}
            {exchangeTab === 'CHEST' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {GOLD_EXCHANGE_CHESTS.map((chest) => {
                  const canAfford = profile.gold >= chest.costGold;
                  const title = isKo ? chest.nameKo : chest.nameEn;
                  const badge = isKo ? chest.badgeKo : chest.badgeEn;
                  const reward = isKo ? chest.rewardKo : chest.rewardEn;
                  const desc = isKo ? chest.descKo : chest.descEn;
                  return (
                    <div
                      key={chest.id}
                      data-testid={`exchange-chest-${chest.id}`}
                      className={`flex flex-col justify-between overflow-hidden rounded-2xl border-2 p-3 shadow-xl ${chest.accentClass}`}
                    >
                      <div>
                        <div className="relative mb-2.5 h-36 w-full overflow-hidden rounded-xl border border-amber-300/40 bg-black sm:h-40">
                          <img
                            src={chest.imageUrl}
                            alt={title}
                            decoding="async"
                            className="h-full w-full object-cover object-center"
                          />
                          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent px-2.5 py-1.5">
                            <span className="rounded-full border border-yellow-300/70 bg-black/80 px-2 py-0.5 text-[10px] font-black text-yellow-200">
                              {badge}
                            </span>
                            <span className="flex items-center gap-1 rounded-full border border-amber-300/60 bg-black/85 px-2.5 py-0.5 text-xs font-black text-yellow-300">
                              <HsGoldCoinIcon size={13} />
                              {chest.costGold.toLocaleString()}G
                            </span>
                          </div>
                        </div>

                        <h3 className="text-base font-black text-white">{title}</h3>
                        <div className="mt-1 inline-block rounded-lg border border-yellow-300/40 bg-black/50 px-2 py-0.5 text-xs font-extrabold text-yellow-300">
                          {reward}
                        </div>
                        <p className="mt-1.5 text-[11.5px] font-semibold leading-snug text-amber-100/85">
                          {desc}
                        </p>
                      </div>

                      <button
                        type="button"
                        data-testid={`exchange-chest-buy-${chest.id}`}
                        onClick={() => {
                          const res = hsStorage.purchaseGoldTreasureChest(chest.id);
                          if (!res.ok) {
                            hsAudio.playSfx('gem_b_back');
                            showToast(
                              tr(
                                `골드가 부족합니다! (${chest.costGold.toLocaleString()}G 필요 / 현재 ${profile.gold.toLocaleString()}G)`,
                                `Not enough Gold! (${chest.costGold.toLocaleString()}G required / ${profile.gold.toLocaleString()}G owned)`,
                              ),
                            );
                            return;
                          }
                          if (res.grantedLegendaries.length > 0) {
                            hsAudio.playSfx('pack_legendary', 0.95);
                            setPulledLegendaries(res.grantedLegendaries);
                          } else {
                            hsAudio.playSfx('zelda_chest_open', 0.9);
                            hsAudio.playSfx('purchase');
                          }
                          const legNames = res.grantedLegendaries
                            .map((c) => `[${getCardName(c, lang)}]`)
                            .join(', ');
                          showToast(
                            res.grantedLegendaries.length > 0
                              ? tr(
                                  `🎉 ${chest.nameKo} 개봉! 전설 ${legNames}${res.packsGranted > 0 ? ` · +${res.packsGranted}팩` : ''} · +${res.dustGranted} 가루 지급!`,
                                  `🎉 Opened ${chest.nameEn}! Legendary ${legNames}${res.packsGranted > 0 ? ` · +${res.packsGranted} Packs` : ''} · +${res.dustGranted} Dust!`,
                                )
                              : tr(
                                  `🎉 ${chest.nameKo} 구매 완료! (${res.packsGranted > 0 ? `+${res.packsGranted}팩 · ` : ''}+${res.dustGranted} 가루 지급)`,
                                  `🎉 Purchased ${chest.nameEn}! (${res.packsGranted > 0 ? `+${res.packsGranted} Packs · ` : ''}+${res.dustGranted} Dust)`,
                                ),
                          );
                          refresh();
                        }}
                        className={`hs-mario-spring mt-3 flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-black transition sm:text-sm ${
                          canAfford
                            ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-600 text-stone-950 shadow-[0_6px_18px_rgba(250,204,21,0.35)] hover:brightness-105'
                            : 'border border-stone-700 bg-stone-900/90 text-stone-400'
                        }`}
                      >
                        <HsGoldCoinIcon size={16} />
                        <span>
                          {isKo
                            ? `${chest.costGold.toLocaleString()} 골드로 즉시 구매`
                            : `Buy Now for ${chest.costGold.toLocaleString()}G`}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ==================== TAB 2: PAID CARD BACK SKINS (`프리미엄 카드 뒷면 스킨`) ==================== */}
            {exchangeTab === 'CARDBACK' && (
              <div data-testid="exchange-cardbacks-section" className="space-y-3">
                {/* All-in-One 4 Premium Card Backs Pass Deal Banner */}
                {(() => {
                  const allPassPkg = CARDBACK_PAID_PACKAGES.find((p) => p.id === 'cb_all_pass')!;
                  const ownedCount = profile.prestige?.ownedCardBacks?.length || 1;
                  const allUnlocked = ownedCount >= 5;
                  return (
                    <div className="flex flex-col gap-2.5 rounded-2xl border-2 border-yellow-300/80 bg-gradient-to-r from-[#2c0d18] via-[#2b1808] to-[#121c36] p-3.5 shadow-lg sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="shrink-0 rounded-full bg-yellow-300 px-2 py-0.5 text-[10px] font-black text-stone-950">
                            {tr('33% 특가 올패스', '33% OFF ALL-PASS')}
                          </span>
                          <span className="text-sm font-black text-white sm:text-base">
                            {tr('프리미엄 카드 뒷면 4종 전체 해금 + 보너스 2팩', 'Unlock All 4 Premium Card Backs + 2 Packs')}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] font-semibold leading-snug text-amber-100/85">
                          {tr(
                            '실버 · 24K 골드 · 엘윈 눈꽃 성소 · 황금 용옥새 VIP 스킨 영구 소장 (팩·멀리건·전장 덱 실시간 적용)',
                            'Permanently own Frost Silver, 24K Gold, Frost Sanctuary & Dragon VIP card backs + 2 Packs!',
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="cardback-all-pass-buy-btn"
                        disabled={allUnlocked}
                        onClick={() => handleSelectPackageToStep2(allPassPkg)}
                        className={`min-h-[44px] w-full shrink-0 rounded-xl px-4 py-2 text-xs font-black transition sm:w-auto sm:text-sm ${
                          allUnlocked
                            ? 'border border-emerald-400/50 bg-emerald-950/70 text-emerald-200'
                            : 'hs-arcane-btn text-white shadow-lg'
                        }`}
                      >
                        {allUnlocked
                          ? tr('✓ 전종 보유 완료', '✓ All Unlocked')
                          : isKo
                            ? `💳 ${allPassPkg.priceKrw.toLocaleString()}원 ($${allPassPkg.priceUsd}) 올패스 구매`
                            : `💳 Buy All-Pass ($${allPassPkg.priceUsd.toFixed(2)})`}
                      </button>
                    </div>
                  );
                })()}

                {/* 5 Card Back Cards (Starter Bronze + 4 Paid Premium Card Backs) */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {GOLD_PRESTIGE_ITEMS.filter((i) => i.category === 'CARDBACK').map((item) => {
                    const cbId = item.cardBackId!;
                    const isOwned =
                      item.costGold === 0 ||
                      Boolean(profile.prestige?.ownedCardBacks?.includes(cbId));
                    const isEquipped = profile.selectedCardBack === cbId;
                    const paidPkg = CARDBACK_PAID_PACKAGES.find((p) => p.cardBackId === cbId);
                    const canAffordGold = profile.gold >= item.costGold;
                    const itemTitle = isKo ? item.nameKo : item.nameEn;
                    const itemDesc = isKo ? item.descKo : item.descEn;

                    return (
                      <div
                        key={item.id}
                        data-testid={`exchange-cardback-card-${cbId}`}
                        className={`flex flex-col justify-between rounded-2xl border-2 p-3 ${item.accentClass} ${
                          isEquipped ? 'ring-2 ring-yellow-300' : ''
                        }`}
                      >
                        <div>
                          {/* Velvet Pedestal Showcase: Large Card Back + Booster Pack Stack Side-by-Side */}
                          <div className="relative mb-2.5 flex h-40 w-full items-center justify-center gap-5 overflow-hidden rounded-xl border border-white/15 bg-gradient-to-b from-black/80 via-[#0d1324] to-black/90 px-3">
                            <div className="h-32 w-[88px] shrink-0 transition-transform duration-200 hover:scale-105">
                              <SnsCardBackArt variant={cbId} />
                            </div>
                            <div className="h-24 w-[72px] shrink-0 opacity-95">
                              <SnsBoosterPackArt variant={cbId} glowing={!isEquipped && item.costGold > 0} />
                            </div>

                            <div className="pointer-events-none absolute left-2 top-2">
                              <span className="rounded-full border border-white/20 bg-black/80 px-2 py-0.5 text-[10px] font-black text-amber-200">
                                {item.costGold === 0
                                  ? tr('기본 지급', 'Starter Default')
                                  : paidPkg
                                    ? isKo
                                      ? `유료 ${paidPkg.priceKrw.toLocaleString()}원 · ${item.costGold.toLocaleString()}G`
                                      : `$${paidPkg.priceUsd.toFixed(2)} · ${item.costGold.toLocaleString()}G`
                                    : `${item.costGold.toLocaleString()}G`}
                              </span>
                            </div>
                            {isEquipped && (
                              <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-stone-950 shadow">
                                ✓ {tr('장착 중', 'Equipped')}
                              </span>
                            )}
                          </div>

                          <h3 className="text-sm font-black text-white sm:text-base">{itemTitle}</h3>
                          <p className="mt-0.5 text-[11px] font-semibold text-amber-100/85">
                            {itemDesc}
                          </p>
                        </div>

                        {isOwned ? (
                          <button
                            type="button"
                            data-testid={`prestige-item-btn-${item.id}`}
                            disabled={isEquipped}
                            onClick={() => {
                              hsStorage.unlockAndEquipCardBack(cbId);
                              hsAudio.playSfx('gem_a_confirm');
                              showToast(
                                tr(
                                  `✓ [${item.nameKo}] 카드 뒷면이 장착되었습니다!`,
                                  `✓ Equipped [${item.nameEn}]!`,
                                ),
                              );
                              refresh();
                            }}
                            className={`mt-3 flex min-h-[44px] w-full items-center justify-center rounded-xl text-xs font-extrabold transition ${
                              isEquipped
                                ? 'cursor-default border border-emerald-400/50 bg-emerald-950/70 text-emerald-200'
                                : 'hs-zelda-a-btn text-white'
                            }`}
                          >
                            {isEquipped
                              ? `✓ ${tr('현재 장착됨', 'Currently Equipped')}`
                              : tr('이 카드 뒷면 장착하기', 'Equip Card Back')}
                          </button>
                        ) : (
                          <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {paidPkg && (
                              <button
                                type="button"
                                data-testid={`cardback-cash-buy-${cbId}`}
                                onClick={() => handleSelectPackageToStep2(paidPkg)}
                                className="hs-arcane-btn flex min-h-[44px] items-center justify-center rounded-xl px-2 text-xs font-black text-white shadow"
                              >
                                {isKo
                                  ? `💳 ${paidPkg.priceKrw.toLocaleString()}원 구매`
                                  : `💳 Buy $${paidPkg.priceUsd.toFixed(2)}`}
                              </button>
                            )}
                            <button
                              type="button"
                              data-testid={`prestige-item-btn-${item.id}`}
                              onClick={() => {
                                const res = hsStorage.purchaseOrEquipPrestige(item.id);
                                if (!res.ok) {
                                  hsAudio.playSfx('gem_b_back');
                                  showToast(
                                    tr(
                                      `골드가 부족합니다! (${item.costGold.toLocaleString()}G 필요 · 상단 유료 즉시 구매도 가능)`,
                                      `Not enough Gold! (${item.costGold.toLocaleString()}G needed · or use Instant Buy)`,
                                    ),
                                  );
                                  return;
                                }
                                hsAudio.playSfx('zelda_chest_open', 0.9);
                                hsAudio.playSfx('mario_coin', 0.9);
                                showToast(
                                  tr(
                                    `🎉 [${item.nameKo}] 해금 및 즉시 장착 완료! (-${item.costGold.toLocaleString()}G)`,
                                    `🎉 Unlocked & Equipped [${item.nameEn}]! (-${item.costGold.toLocaleString()}G)`,
                                  ),
                                );
                                refresh();
                              }}
                              className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl px-2 text-xs font-extrabold transition ${
                                canAffordGold
                                  ? 'hs-zelda-c-btn'
                                  : 'border border-stone-700 bg-stone-950/85 text-stone-400'
                              }`}
                            >
                              <HsGoldCoinIcon size={14} />
                              <span>{item.costGold.toLocaleString()}G</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ==================== TAB 3: 24K ROYAL SETS (`24K 테두리 · 왕관 명예 세트`) ==================== */}
            {exchangeTab === 'SET' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {GOLD_ROYAL_SETS.map((rset) => {
                  const isOwned =
                    rset.costGold === 0 ||
                    Boolean(profile.prestige?.ownedFrames?.includes(rset.frameId));
                  const isEquipped = profile.prestige?.equippedFrame === rset.frameId;
                  const canAfford = profile.gold >= rset.costGold;
                  const setTitle = isKo ? rset.nameKo : rset.nameEn;
                  const setPerks = isKo ? rset.perksKo : rset.perksEn;

                  return (
                    <div
                      key={rset.id}
                      data-testid={`exchange-royal-set-${rset.id}`}
                      className={`flex flex-col justify-between overflow-hidden rounded-2xl border-2 p-3 ${rset.accentClass} ${
                        isEquipped ? 'ring-2 ring-yellow-300' : ''
                      }`}
                    >
                      <div>
                        <div className="relative mb-2.5 h-36 w-full overflow-hidden rounded-xl border border-amber-300/40 bg-black sm:h-40">
                          <img
                            src={rset.imageUrl}
                            alt={setTitle}
                            decoding="async"
                            className="h-full w-full object-cover object-center"
                          />
                          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent px-2.5 py-1.5">
                            <span className="rounded-full border border-white/20 bg-black/80 px-2 py-0.5 text-[10px] font-black text-amber-200">
                              {rset.costGold === 0
                                ? tr('기본 제공', 'Default')
                                : `🪙 ${rset.costGold.toLocaleString()}G`}
                            </span>
                            {isEquipped && (
                              <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-stone-950 shadow">
                                ✓ {tr('장착 중', 'Equipped')}
                              </span>
                            )}
                          </div>
                        </div>

                        <h3 className="text-sm font-black text-white sm:text-base">
                          {rset.badgeIcon} {setTitle}
                        </h3>
                        <p className="mt-1 text-[11px] font-semibold text-amber-100/90">
                          {setPerks}
                        </p>
                      </div>

                      <button
                        type="button"
                        data-testid={`exchange-royal-set-btn-${rset.id}`}
                        disabled={isEquipped}
                        onClick={() => {
                          const res = hsStorage.purchaseOrEquipRoyalSet(rset.id);
                          if (!res.ok) {
                            hsAudio.playSfx('gem_b_back');
                            showToast(
                              tr(
                                `골드가 부족합니다! (${rset.costGold.toLocaleString()}G 필요 / 현재 ${profile.gold.toLocaleString()}G)`,
                                `Not enough Gold! (${rset.costGold.toLocaleString()}G required / ${profile.gold.toLocaleString()}G owned)`,
                              ),
                            );
                            return;
                          }
                          if (res.action === 'PURCHASED') {
                            hsAudio.playSfx('zelda_chest_open', 0.9);
                            hsAudio.playSfx('mario_coin', 0.9);
                            showToast(
                              tr(
                                `🎉 [${rset.nameKo}] 일괄 해금 및 장착 완료! (-${rset.costGold.toLocaleString()}G)`,
                                `🎉 Unlocked & Equipped [${rset.nameEn}]! (-${rset.costGold.toLocaleString()}G)`,
                              ),
                            );
                          } else {
                            hsAudio.playSfx('gem_a_confirm');
                            showToast(
                              tr(
                                `✓ [${rset.nameKo}] 장착 완료!`,
                                `✓ Equipped [${rset.nameEn}]!`,
                              ),
                            );
                          }
                          refresh();
                        }}
                        className={`hs-mario-spring mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition ${
                          isEquipped
                            ? 'cursor-default border border-emerald-400/50 bg-emerald-950/70 text-emerald-200'
                            : isOwned
                              ? 'hs-zelda-a-btn text-white'
                              : canAfford
                                ? 'hs-zelda-c-btn'
                                : 'border border-stone-700 bg-stone-950/85 text-stone-400'
                        }`}
                      >
                        {isEquipped ? (
                          <span>✓ {tr('현재 장착됨', 'Currently Equipped')}</span>
                        ) : isOwned ? (
                          <span>{tr('세트 일괄 장착하기', 'Equip Full Set')}</span>
                        ) : (
                          <>
                            <HsGoldCoinIcon size={15} />
                            <span>
                              {isKo
                                ? `${rset.costGold.toLocaleString()}G로 세트 해금 · 장착`
                                : `Unlock Set (${rset.costGold.toLocaleString()}G)`}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {shopTab === 'PACKS' && (
          <>
        {/* Sequential 3-Step Indicator Bar */}
        <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-[#c8a158]/45 bg-stone-950/85 p-1.5 text-center text-[11px] font-extrabold sm:text-xs">
          <button
            type="button"
            onClick={() => setStep('quantity')}
            className={`rounded-xl py-1.5 transition ${
              activeWizardStepNum === 1
                ? 'bg-gradient-to-b from-amber-500 to-amber-800 text-white shadow'
                : 'text-amber-200/75 hover:text-white'
            }`}
          >
            {tr('① 구매수량 선택', '① Select Bundle')}
          </button>
          <button
            type="button"
            disabled={activeWizardStepNum < 2}
            onClick={() => {
              if (activeWizardStepNum >= 2) setStep('country');
            }}
            className={`rounded-xl py-1.5 transition ${
              activeWizardStepNum === 2
                ? 'bg-gradient-to-b from-amber-500 to-amber-800 text-white shadow'
                : activeWizardStepNum > 2
                  ? 'text-amber-200 hover:text-white'
                  : 'cursor-not-allowed text-stone-500'
            }`}
          >
            {tr('② 결제국가 선택', '② Region / Currency')}
          </button>
          <div
            className={`rounded-xl py-1.5 ${
              activeWizardStepNum === 3
                ? 'bg-gradient-to-b from-sky-500 to-blue-800 text-white shadow'
                : 'text-stone-500'
            }`}
          >
            {tr('③ 결제수단 선택', '③ Payment Method')}
          </div>
        </div>

        {/* ==================== STEP 1: 구매수량 선택 (골드 구매 + 현금 패키지 선택) ==================== */}
        {step === 'quantity' && (
          <div className="space-y-4">
            {/* A. Gold Pack Purchase Section */}
            <div className="rounded-2xl border-2 border-yellow-400/55 bg-gradient-to-b from-amber-950/45 to-black/55 p-3.5 sm:p-4">
              {/* MKT-060: Currency Decoupling Value Guide (Gold for Bogart & Prestige vs $4 Cash Pack Bundle) */}
              <div
                data-testid="shop-currency-decouple-banner"
                className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/45 bg-sky-950/65 px-3 py-2 text-[11px] font-extrabold text-sky-100"
              >
                <span className="min-w-0 flex-1">
                  🎲{' '}
                  {tr(
                    '추천 팁: 소중한 골드는 [보가트의 도박장] 판돈과 [명예 호칭 · 24K 스킨] 해금에 아껴두고, 카드팩은 5팩 특가(5,600원/$4)로 여실 수 있습니다!',
                    "Tip: Save your Gold for [Bogart's Hall] wagers & [Gold Prestige Titles/Skins], and open 5 Packs at the $4 (20% OFF) bundle!",
                  )}
                </span>
                <button
                  type="button"
                  data-testid="shop-decouple-select-pack5-btn"
                  onClick={() => {
                    const pack5 = GAME_SHOP_PACKAGES.find((p) => p.id === 'pack_5');
                    if (pack5) handleSelectPackageToStep2(pack5);
                  }}
                  className="hs-zelda-a-btn min-h-[36px] shrink-0 rounded-lg px-2.5 py-1 text-[10.5px] font-extrabold text-white"
                >
                  {tr('💎 5팩 특가 선택 →', '💎 5-Pack Deal →')}
                </button>
              </div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1">
                <div className="flex items-center gap-1.5">
                  <HsGoldCoinIcon size={18} />
                  <h3 className="hs-title text-sm font-extrabold text-yellow-300 sm:text-base">
                    {tr('보유 골드로 눈히어로 카드팩 즉시 구매', 'Buy Card Packs with Gold')}
                  </h3>
                </div>
                <span className="text-[11px] font-bold text-emerald-300">
                  {tr(`현재 보유: ${profile.gold} 골드`, `Owned: ${profile.gold} Gold`)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {GOLD_PACK_BUNDLES.map((gb) => {
                  const canAfford = profile.gold >= gb.costGold;
                  const gbLoc = getGoldPackBundleLabel(gb, isKo);
                  return (
                    <div
                      key={gb.id}
                      className="flex flex-col justify-between rounded-xl border border-[#c8a158]/55 bg-stone-950/85 p-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold text-amber-100">{gbLoc.label}</span>
                          {gbLoc.badge && (
                            <span className="rounded-full bg-emerald-800/90 px-2 py-0.5 text-[9.5px] font-extrabold text-emerald-200">
                              {gbLoc.badge}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-[11px] font-semibold text-amber-200/75">
                          {isKo
                            ? `총 ${gb.packs * 5}장 획득 · 희귀 이상 각 팩 1장 확정`
                            : `${gb.packs * 5} Cards Total · 1 Rare+ Guaranteed/Pack`}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleBuyGoldBundle(gb.packs, gb.costGold, gbLoc.label)}
                        className={`mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition ${
                          canAfford
                            ? 'hs-brass-btn border-yellow-300/80 text-yellow-200'
                            : 'border border-stone-700 bg-stone-900/80 text-stone-400 hover:border-amber-500/50'
                        }`}
                      >
                        <HsGoldCoinIcon size={15} />
                        <span>{isKo ? `${gb.costGold} 골드로 구매` : `Buy for ${gb.costGold} Gold`}</span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Official Google H5 Games Ads (`type: 'reward'`) Gold Recharge Card */}
              <div
                data-testid="shop-rewarded-ad-card"
                className="hs-ocarina-dialog mt-3.5 rounded-2xl p-3.5 sm:p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-300/60 bg-emerald-950/85 text-emerald-300">
                      <PlayCircle className="h-5 w-5" strokeWidth={1.9} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="hs-title text-xs font-extrabold text-emerald-200 sm:text-sm">
                          {tr(
                            `보상형 광고 보고 +${adQuota.goldPerAd}G 무료 충전`,
                            `Watch H5 Rewarded Ad for +${adQuota.goldPerAd}G`,
                          )}
                        </span>
                        <span
                          data-testid="shop-rewarded-ad-quota"
                          className="rounded-full border border-emerald-300/50 bg-emerald-950/90 px-2 py-0.5 text-[10px] font-black text-emerald-200"
                        >
                          {tr(
                            `오늘 남은 횟수 ${adQuota.remainingToday}/${adQuota.maxDaily}`,
                            `Left Today ${adQuota.remainingToday}/${adQuota.maxDaily}`,
                          )}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10.5px] font-semibold text-sky-100/80">
                        {tr(
                          'Google H5 Games 공식 Opt-In 보상형 광고 · 게임 내 전용 재화(현금 환전·양도 불가)',
                          'Official Google H5 Games Opt-In Ad · In-game Gold only (non-transferable)',
                        )}
                      </p>
                    </div>
                  </div>

                  {rewardAdPhase === 'PROMPT' && rewardAdActions ? (
                    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                      <button
                        type="button"
                        data-testid="shop-rewarded-ad-confirm-btn"
                        onClick={() => {
                          hsAudio.playSfx('box_press');
                          rewardAdActions.showAdFn();
                        }}
                        className="hs-zelda-b-btn hs-mario-spring flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white sm:flex-initial"
                      >
                        <PlayCircle className="h-4 w-4" strokeWidth={2} />
                        <span>
                          {tr(`▶ 지금 광고 재생 (+${adQuota.goldPerAd}G)`, `▶ Watch Video (+${adQuota.goldPerAd}G)`)}
                        </span>
                      </button>
                      <button
                        type="button"
                        data-testid="shop-rewarded-ad-cancel-btn"
                        onClick={() => rewardAdActions.cancelPrompt()}
                        className="hs-brass-btn min-h-[44px] rounded-xl px-3 py-2 text-xs font-extrabold text-amber-100"
                      >
                        {tr('취소', 'Cancel')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="shop-rewarded-ad-btn"
                      disabled={
                        rewardAdPhase !== 'IDLE' ||
                        adQuota.remainingToday <= 0 ||
                        adQuota.cooldownSecondsLeft > 0
                      }
                      onClick={handleStartRewardedGoldAd}
                      className={`hs-mario-spring flex min-h-[46px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition sm:w-auto sm:text-sm ${
                        rewardAdPhase === 'IDLE' &&
                        adQuota.remainingToday > 0 &&
                        adQuota.cooldownSecondsLeft === 0
                          ? 'hs-zelda-b-btn text-white'
                          : 'cursor-not-allowed border border-stone-700 bg-stone-900/90 text-stone-400'
                      }`}
                    >
                      <HsGoldCoinIcon size={16} />
                      <span>
                        {rewardAdPhase === 'CHECKING'
                          ? tr('광고 확인 중...', 'Checking Ad...')
                          : rewardAdPhase === 'SHOWING'
                            ? tr('광고 재생 중...', 'Playing Ad...')
                            : adQuota.remainingToday <= 0
                              ? tr('오늘 충전 한도 완료', 'Daily Limit Reached')
                              : adQuota.cooldownSecondsLeft > 0
                                ? tr(`대기 ${adQuota.cooldownSecondsLeft}초`, `Cooldown ${adQuota.cooldownSecondsLeft}s`)
                                : tr(`광고 보고 +${adQuota.goldPerAd}G 받기`, `Watch Ad (+${adQuota.goldPerAd}G)`)}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* B. Cash Package Quantity Selection -> Advances to Step 2 (`country`) */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="hs-title text-sm font-extrabold text-sky-200 sm:text-base">
                  {tr(
                    '보급 패키지 수량 선택 (선택 시 결제국가 선택으로 이동)',
                    'Supply Bundles (Select to choose payment region)',
                  )}
                </h3>
                <span className="text-[11px] font-bold text-amber-200/75">
                  {tr('팝업 안전결제 지원', 'Secure Popup Checkout')}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {GAME_SHOP_PACKAGES.map((pkg) => {
                  const isBest = pkg.id === 'pack_5';
                  const alreadyOwnedAd = Boolean(pkg.isAdRemoval && vipAdRemoved);
                  const pl = isKo ? pkg : { ...pkg, ...(SHOP_PKG_EN[pkg.id] || {}) };
                  return (
                    <div
                      key={pkg.id}
                      className={`flex flex-col items-center justify-between rounded-2xl border-2 p-3.5 ${
                        isBest
                          ? 'border-yellow-300/80 bg-amber-950/40 shadow-[0_0_22px_rgba(250,204,21,0.2)]'
                          : 'border-[#c8a158]/50 bg-black/40'
                      }`}
                    >
                      <div className="w-full">
                        <div className="flex items-center justify-between">
                          <span className="rounded-full border border-amber-300/50 bg-amber-950/85 px-2 py-0.5 text-[10px] font-extrabold text-yellow-300">
                            {pl.badge}
                          </span>
                          {pkg.packs > 0 && (
                            <span className="text-[11px] font-bold text-amber-200/80">
                              {isKo ? `${pkg.packs * 5}장 수령` : `${pkg.packs * 5} Cards`}
                            </span>
                          )}
                        </div>

                        <div className="my-2.5 flex flex-col items-center">
                          {pkg.packs > 0 ? (
                            <div className="h-24 w-18">
                              <SnsBoosterPackArt glowing={isBest} />
                            </div>
                          ) : (
                            <div className="flex h-24 w-18 items-center justify-center rounded-2xl border-2 border-[#c8a158] bg-stone-950/90 text-center text-xs font-extrabold text-yellow-300">
                              NO AD
                              <br />
                              VIP
                            </div>
                          )}
                          <div className="hs-title mt-2 text-center text-sm font-extrabold text-amber-100">
                            {pl.name}
                          </div>
                          <div className="mt-0.5 flex items-baseline gap-1.5">
                            <span className="hs-num text-lg text-yellow-300">
                              ${pkg.priceUsd % 1 === 0 ? pkg.priceUsd.toFixed(0) : pkg.priceUsd.toFixed(2)}
                            </span>
                            {isKo && (
                              <span className="text-xs font-bold text-amber-200/80">
                                ({pkg.priceKrw.toLocaleString()}원)
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-center text-[11px] font-semibold leading-relaxed text-amber-200/80">
                          {pl.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={alreadyOwnedAd}
                        onClick={() => handleSelectPackageToStep2(pkg)}
                        className={`mt-3 min-h-[42px] w-full rounded-xl py-2 text-xs font-extrabold sm:text-sm ${
                          isBest
                            ? 'hs-arcane-btn text-white'
                            : 'hs-brass-btn text-amber-100'
                        }`}
                      >
                        {alreadyOwnedAd
                          ? tr('광고 제거 적용됨', 'Ad Removal Active')
                          : tr(`수량 선택 ($${pkg.priceUsd.toFixed(2)}) →`, `Select ($${pkg.priceUsd.toFixed(2)}) →`)}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* /game & /card 통합 카단 전용 스킨 3종 */}
              <div className="mt-4 border-t border-[#c8a158]/30 pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="hs-title text-xs font-extrabold text-amber-200 sm:text-sm">
                    {tr('카단 전용 필드·타워 스킨 (통합 공유)', 'Kadan Field & Tower Skins (Shared)')}
                  </h4>
                  <span className="text-[10px] font-bold text-emerald-300/85">
                    {tr('/game · /card 보유 연동', 'Synced across /game & /card')}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                  {KADAN_SKIN_PACKAGES.map((pkg) => {
                    const skinId = pkg.kadanSkinId!;
                    const owned = isKadanSkinOwned(skinId);
                    const equipped = getEquippedKadanSkin() === skinId;
                    const emoji = skinId === 'santa' ? '🎅' : skinId === 'alexander' ? '👑' : '🐼';
                    return (
                      <div
                        key={pkg.id}
                        data-testid={`card-shop-kadan-skin-${skinId}`}
                        className="flex flex-col items-center justify-between rounded-2xl border border-[#c8a158]/45 bg-black/45 p-3"
                      >
                        <div className="w-full text-center">
                          <div className="text-2xl">{emoji}</div>
                          <div className="hs-title mt-1 text-xs font-extrabold text-amber-100">
                            {isKo ? pkg.name : pkg.nameEn || pkg.name}
                          </div>
                          <div className="mt-0.5 text-sm font-black text-yellow-300">
                            ${pkg.priceUsd.toFixed(2)}
                            {isKo ? ` (${pkg.priceKrw.toLocaleString()}원)` : ''}
                          </div>
                          <p className="mt-1 text-[10px] leading-relaxed text-amber-200/75">
                            {isKo ? pkg.shortSpec : pkg.shortSpecEn || pkg.shortSpec}
                          </p>
                        </div>
                        {owned ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEquippedKadanSkin(equipped ? 'default' : skinId);
                            }}
                            className="mt-2.5 min-h-[40px] w-full rounded-xl border border-emerald-400/70 bg-emerald-900/70 py-1.5 text-xs font-extrabold text-emerald-100"
                          >
                            {equipped ? tr('✓ 장착 중', '✓ Equipped') : tr('장착하기', 'Equip')}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSelectPackageToStep2(pkg)}
                            className="hs-brass-btn mt-2.5 min-h-[40px] w-full rounded-xl py-1.5 text-xs font-extrabold text-amber-100"
                          >
                            {tr(`구매하기 ($${pkg.priceUsd.toFixed(2)}) →`, `Buy ($${pkg.priceUsd.toFixed(2)}) →`)}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {profile.packs > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoOpenPacks();
                }}
                className="hs-arcane-btn min-h-[44px] w-full rounded-xl py-2.5 text-xs font-extrabold text-white sm:text-sm"
              >
                {isKo
                  ? `눈히어로 팩 즉시 개봉하러 가기 (${profile.packs}개 보유 중) →`
                  : `Open Unopened Packs Now (${profile.packs} Left) →`}
              </button>
            )}

            {/* Card Back Shortcut -> Moved to Gold Exchange as Paid Items */}
            <button
              type="button"
              data-testid="packs-tab-go-cardbacks-btn"
              onClick={() => {
                hsAudio.playSfx('ui_click');
                setShopTab('PRESTIGE');
                setExchangeTab('CARDBACK');
              }}
              className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-2xl border border-amber-400/45 bg-black/45 px-4 py-2.5 text-left transition hover:border-yellow-300"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-7 shrink-0">
                  <SnsCardBackArt variant={profile.selectedCardBack} />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-yellow-200 sm:text-sm">
                    🎴 {tr('프리미엄 카드 뒷면 스킨 구매 · 변경', 'Buy & Change Premium Card Backs')}
                  </div>
                  <div className="text-[11px] font-semibold text-amber-100/75">
                    {tr('황금 주화 교환소에서 카드 뒷면 스킨을 구매·장착할 수 있습니다', 'Available in the Gold Exchange tab')}
                  </div>
                </div>
              </div>
              <span className="shrink-0 text-xs font-black text-yellow-300">
                {tr('이동 →', 'Open →')}
              </span>
            </button>
          </div>
        )}

        {/* ==================== STEP 2: 결제국가 선택 팝업 단계 ==================== */}
        {step === 'country' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setStep('quantity');
                  if (selectedPkg.cardBackId || selectedPkg.isAllCardBacks) {
                    setShopTab('PRESTIGE');
                    setExchangeTab('CARDBACK');
                  }
                }}
                className="hs-brass-btn min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-amber-100"
              >
                {selectedPkg.cardBackId || selectedPkg.isAllCardBacks
                  ? tr('← 카드 뒷면 교환소로 돌아가기', '← Back to Card Backs')
                  : tr('← ① 구매수량 다시 선택', '← ① Back to Bundles')}
              </button>
              <span className="text-xs font-extrabold text-amber-300">
                {tr('2 / 3 단계 · 결제국가 선택', 'Step 2 / 3 · Region & Currency')}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-2xl border-2 border-[#c8a158]/55 bg-black/45 p-3.5">
              <div>
                <div className="text-[11px] font-bold text-amber-300/80">
                  {tr('선택한 상품 수량', 'Selected Package')}
                </div>
                <div className="hs-title text-base font-extrabold text-amber-100">
                  {pkgLoc.name}
                </div>
                <div className="text-xs font-semibold text-amber-200/75">{pkgLoc.shortSpec}</div>
              </div>
              <div className="text-right">
                <div className="hs-num text-lg text-yellow-300">
                  ${selectedPkg.priceUsd.toFixed(2)}
                </div>
                {isKo && (
                  <div className="text-xs font-bold text-amber-200/85">
                    ({selectedPkg.priceKrw.toLocaleString()}원)
                  </div>
                )}
              </div>
            </div>

            <div>
              <h3 className="hs-title mb-2.5 text-base font-extrabold text-amber-100">
                {tr('결제하실 국가 / 통화 권역을 선택해 주세요', 'Choose your payment region & currency')}
              </h3>
              <div className="space-y-2">
                {CHECKOUT_COUNTRIES.map((c) => {
                  const cl = isKo ? c : { ...c, ...(COUNTRY_EN[c.code] || {}) };
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => handleSelectCountryToStep3(c.code)}
                      className="flex min-h-[56px] w-full items-center justify-between rounded-2xl border-2 border-[#c8a158]/45 bg-stone-950/85 px-4 py-2.5 text-left transition hover:border-yellow-300 hover:bg-amber-950/40"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{c.flag}</span>
                        <div>
                          <div className="text-sm font-extrabold text-amber-100">{cl.name}</div>
                          <div className="text-[11px] font-semibold text-amber-200/75">
                            {cl.subLabel}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg border border-amber-300/50 bg-amber-900/60 px-2.5 py-1 text-xs font-extrabold text-yellow-200">
                        {tr('선택 →', 'Select →')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== STEP 3: 결제수단 선택 팝업 단계 (새 팝업 창 결제) ==================== */}
        {step === 'method' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep('country')}
                className="hs-brass-btn min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-amber-100"
              >
                {tr('← ② 결제국가 변경', '← ② Change Region')}
              </button>
              <span className="text-xs font-extrabold text-sky-300">
                {tr(
                  `3 / 3 단계 · 결제수단 선택 (${selectedCountry.flag} ${selectedCountry.currency})`,
                  `Step 3 / 3 · Payment (${selectedCountry.flag} ${selectedCountry.currency})`,
                )}
              </span>
            </div>

            {/* Summary Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#c8a158]/55 bg-black/45 p-3.5">
              <div>
                <div className="text-[11px] font-bold text-amber-300/80">
                  {selectedCountry.flag} {countryLoc.name}
                </div>
                <div className="hs-title text-base font-extrabold text-amber-100">
                  {pkgLoc.name}
                </div>
              </div>
              <div className="text-right">
                {selectedCountry.currency === 'KRW' ? (
                  <>
                    <div className="hs-num text-xl text-yellow-300">
                      {selectedPkg.priceKrw.toLocaleString()}원
                    </div>
                    <div className="text-[11px] font-bold text-amber-200/75">
                      ({tr('글로벌', 'Global')} ${selectedPkg.priceUsd.toFixed(2)} USD)
                    </div>
                  </>
                ) : (
                  <>
                    <div className="hs-num text-xl text-yellow-300">
                      ${selectedPkg.priceUsd.toFixed(2)} USD
                    </div>
                    <div className="text-[11px] font-bold text-amber-200/75">
                      ({selectedPkg.priceKrw.toLocaleString()} KRW)
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Active Popup Waiting Notice (Main Page Stays Right Here!) */}
            {popupWaitingMethod && (
              <div className="rounded-2xl border-2 border-emerald-400/75 bg-emerald-950/75 p-3.5 text-xs">
                <div className="font-extrabold text-emerald-200">
                  {tr(
                    '🪟 새 팝업 창에서 결제가 진행 중입니다 (현재 게임 화면은 그대로 유지됩니다!)',
                    '🪟 Checkout opened in a popup window (Your game stays open here!)',
                  )}
                </div>
                <p className="mt-1 font-semibold text-amber-100/90">
                  {isKo ? (
                    <>
                      팝업 창에서 결제를 완료하시면 자동으로 팝업이 닫히고 현재 화면으로 돌아와{' '}
                      <b className="text-yellow-300">{pkgLoc.name}</b> 보상이 즉시 지급됩니다.
                    </>
                  ) : (
                    <>
                      Once checkout finishes in the popup window, it will close automatically and grant{' '}
                      <b className="text-yellow-300">{pkgLoc.name}</b> immediately.
                    </>
                  )}
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleTriggerPopupCheckout(popupWaitingMethod)}
                    className="hs-brass-btn rounded-lg px-3 py-1.5 text-[11px] font-extrabold text-amber-100"
                  >
                    {tr('결제 팝업 창 다시 띄우기', 'Reopen Popup Window')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPopupWaitingMethod(null)}
                    className="rounded-lg border border-stone-600 bg-stone-900 px-3 py-1.5 text-[11px] font-bold text-stone-300"
                  >
                    {tr('안내 닫기', 'Dismiss')}
                  </button>
                </div>
              </div>
            )}

            {popupBlockedRetry && (
              <button
                type="button"
                onClick={() => handleTriggerPopupCheckout(popupBlockedRetry)}
                className="hs-arcane-btn min-h-[46px] w-full rounded-xl px-4 text-xs font-extrabold text-white sm:text-sm"
              >
                {tr(`🪟 차단된 결제 팝업 창 열기 (${pkgLoc.name})`, `🪟 Open Blocked Popup (${pkgLoc.name})`)}
              </button>
            )}

            {/* Clean Payment Methods Tailored by Country */}
            <div className="space-y-2.5">
              {selectedCountry.code === 'ko' ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleTriggerPopupCheckout('card')}
                    className="hs-arcane-btn flex min-h-[50px] w-full items-center justify-between rounded-xl px-4 text-xs font-extrabold text-white sm:text-sm"
                  >
                    <span>{tr('💳 국내 신용 · 체크카드 (팝업 안전결제)', '💳 Domestic Credit / Debit Card (Popup)')}</span>
                    <span className="text-yellow-200">
                      {selectedPkg.priceKrw.toLocaleString()}원 →
                    </span>
                  </button>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => handleTriggerPopupCheckout('kakaopay')}
                      className="hs-brass-btn flex min-h-[48px] items-center justify-between rounded-xl px-4 text-xs font-extrabold text-yellow-200"
                    >
                      <span>{tr('💛 카카오페이 간편결제 (팝업)', '💛 KakaoPay (Popup)')}</span>
                      <span>{selectedPkg.priceKrw.toLocaleString()}원 →</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTriggerPopupCheckout('naverpay')}
                      className="hs-brass-btn flex min-h-[48px] items-center justify-between rounded-xl px-4 text-xs font-extrabold text-emerald-200"
                    >
                      <span>{tr('💚 네이버페이 간편결제 (팝업)', '💚 NaverPay (Popup)')}</span>
                      <span>{selectedPkg.priceKrw.toLocaleString()}원 →</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleTriggerPopupCheckout('paypal')}
                    className="hs-brass-btn flex min-h-[48px] w-full items-center justify-between rounded-xl px-4 text-xs font-extrabold text-amber-100 sm:text-sm"
                  >
                    <span>{tr('🌐 PayPal 글로벌 결제 (팝업)', '🌐 PayPal Global Checkout (Popup)')}</span>
                    <span className="text-yellow-300">
                      ${selectedPkg.priceUsd.toFixed(2)} USD →
                    </span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleTriggerPopupCheckout('paypal')}
                    className="hs-arcane-btn flex min-h-[50px] w-full items-center justify-between rounded-xl px-4 text-xs font-extrabold text-white sm:text-sm"
                  >
                    <span>{tr('🌐 PayPal · 해외 신용카드 Visa / Master (팝업 결제)', '🌐 PayPal · Visa / Mastercard (Popup)')}</span>
                    <span className="text-yellow-200">
                      ${selectedPkg.priceUsd.toFixed(2)} USD →
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTriggerPopupCheckout('applepay')}
                    className="hs-brass-btn flex min-h-[48px] w-full items-center justify-between rounded-xl px-4 text-xs font-extrabold text-amber-100 sm:text-sm"
                  >
                    <span>{tr('🍎 Apple Pay · 글로벌 카드 결제 (팝업 결제)', '🍎 Apple Pay · Global Card (Popup)')}</span>
                    <span className="text-yellow-300">
                      ${selectedPkg.priceUsd.toFixed(2)} USD →
                    </span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setCoinSearch('');
                  setStep('crypto_coin');
                }}
                className="hs-brass-btn flex min-h-[48px] w-full items-center justify-between rounded-xl px-4 text-xs font-extrabold text-sky-200 sm:text-sm"
              >
                <span>{tr('🪙 암호화폐 결제 (USDT · BTC · ETH · SOL · XRP)', '🪙 Cryptocurrency (USDT · BTC · ETH · SOL · XRP)')}</span>
                <span>{tr(`$${selectedPkg.priceUsd.toFixed(2)} 상당 →`, `~$${selectedPkg.priceUsd.toFixed(2)} →`)}</span>
              </button>
            </div>
          </div>
        )}

        {/* ==================== CRYPTO SUB-STEPS ==================== */}
        {step === 'crypto_coin' && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep('method')}
                className="hs-brass-btn rounded-xl px-3.5 py-2 text-xs font-extrabold text-amber-100"
              >
                {tr('← ③ 결제수단 목록으로', '← ③ Back to Payment Methods')}
              </button>
              <span className="hs-num text-sm text-yellow-300">
                ${selectedPkg.priceUsd.toFixed(2)} USD
              </span>
            </div>

            <input
              type="text"
              value={coinSearch}
              onChange={(e) => setCoinSearch(e.target.value)}
              placeholder={tr('암호화폐 검색 (예: USDT, BTC, SOL)', 'Search crypto (e.g. USDT, BTC, SOL)')}
              className="min-h-[42px] w-full rounded-xl border border-[#c8a158]/50 bg-stone-950/90 px-3.5 text-xs font-bold text-amber-100 placeholder:text-amber-200/45 focus:border-yellow-300 focus:outline-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {CRYPTO_QUICK_CHIPS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => handlePickCoin(sym)}
                  className="hs-brass-btn rounded-lg px-3 py-1.5 text-xs font-extrabold text-yellow-200"
                >
                  {sym}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filteredCoins.map((coin) => (
                <button
                  key={coin.ccy}
                  type="button"
                  onClick={() => handlePickCoin(coin.ccy)}
                  className="flex min-h-[48px] items-center justify-between rounded-xl border border-[#c8a158]/45 bg-black/45 px-3.5 text-left hover:border-yellow-300"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-400/40 bg-stone-900 text-xs">
                      {coin.icon}
                    </span>
                    <div>
                      <div className="text-xs font-extrabold text-amber-100">{coin.ccy}</div>
                      <div className="text-[11px] text-amber-200/70">{coin.name}</div>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-amber-300">
                    {isKo ? `체인 ${coin.chains.length}개 →` : `${coin.chains.length} chains →`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 'crypto_chain' && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep('crypto_coin')}
                className="hs-brass-btn rounded-xl px-3.5 py-2 text-xs font-extrabold text-amber-100"
              >
                {tr('← 다른 코인 선택', '← Choose Another Coin')}
              </button>
              <span className="text-xs font-extrabold text-yellow-300">
                {tr(`${activeCoinObj.ccy} 네트워크 선택`, `Select ${activeCoinObj.ccy} Network`)}
              </span>
            </div>

            <div className="space-y-2">
              {activeCoinObj.chains.map((chainName, idx) => (
                <button
                  key={chainName}
                  type="button"
                  onClick={() => {
                    setSelectedChain(chainName);
                    setStep('crypto_deposit');
                  }}
                  className="flex min-h-[50px] w-full items-center justify-between rounded-xl border border-[#c8a158]/45 bg-black/45 px-4 text-left hover:border-yellow-300"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-amber-100">{chainName}</span>
                      {idx === 0 && (
                        <span className="rounded-full bg-amber-500/25 px-2 py-0.5 text-[10px] font-extrabold text-yellow-300">
                          {tr('추천', 'Recommended')}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-amber-200/70">
                      {tr('블록체인 컨펌 후 자동 반영 (약 1~3분)', 'Auto-credited after network confirmation (~1–3 min)')}
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-yellow-300">
                    {tr('선택 →', 'Select →')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 'crypto_deposit' && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  setStep(activeCoinObj.chains.length > 1 ? 'crypto_chain' : 'crypto_coin')
                }
                className="hs-brass-btn rounded-xl px-3.5 py-2 text-xs font-extrabold text-amber-100"
              >
                {tr('← 네트워크 / 코인 변경', '← Change Network / Coin')}
              </button>
              <span className="rounded-full border border-yellow-300/60 bg-amber-950/80 px-3 py-1 text-xs font-extrabold text-yellow-300">
                {tr(`유효 시간 ${mm}:${ss}`, `Expires in ${mm}:${ss}`)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-2xl border-2 border-[#c8a158]/50 bg-black/45 p-4 sm:grid-cols-12">
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#c8a158]/35 bg-white p-3 sm:col-span-5">
                <div
                  className="flex h-44 w-44 items-center justify-center"
                  dangerouslySetInnerHTML={{ __html: cryptoDeposit.qrSvg }}
                />
                <span className="mt-1.5 text-[11px] font-extrabold text-stone-800">
                  {cryptoDeposit.ccy} ({cryptoDeposit.chain})
                </span>
              </div>

              <div className="flex flex-col justify-between space-y-3 sm:col-span-7">
                <div>
                  <div className="text-[11px] font-bold text-amber-300/80">
                    {tr('정확한 입금 수량', 'Exact Deposit Amount')}
                  </div>
                  <div className="hs-num mt-0.5 text-xl text-yellow-300">
                    {cryptoDeposit.amount} {cryptoDeposit.ccy}
                  </div>
                  <div className="text-[11px] text-amber-200/75">
                    {tr('상품 금액:', 'Total:')} ${selectedPkg.priceUsd.toFixed(2)} USD · {pkgLoc.name}
                  </div>
                </div>

                <div>
                  <div className="mb-1 text-[11px] font-bold text-amber-300/80">
                    {tr(`입금 지갑 주소 (${cryptoDeposit.chain})`, `Deposit Wallet Address (${cryptoDeposit.chain})`)}
                  </div>
                  <div className="break-all rounded-xl border border-[#c8a158]/40 bg-stone-950/90 p-2.5 text-xs font-extrabold text-amber-100">
                    {cryptoDeposit.address}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyAddress(cryptoDeposit.address)}
                      className="hs-brass-btn flex-1 rounded-xl py-2.5 text-xs font-extrabold text-amber-100"
                    >
                      {copiedAddr ? tr('주소 복사 완료 ✓', 'Address Copied ✓') : tr('지갑 주소 복사', 'Copy Address')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDepositCheckMsg(
                          tr(
                            `블록체인 네트워크(${cryptoDeposit.chain})에서 입금 내역을 조회 중입니다. 전송 컨펌 완료 즉시 ${pkgLoc.name} 상품이 자동 지급됩니다.`,
                            `Checking ${cryptoDeposit.chain} for incoming transaction. ${pkgLoc.name} will be delivered once confirmed.`,
                          ),
                        )
                      }
                      className="hs-arcane-btn flex-1 rounded-xl py-2.5 text-xs font-extrabold text-white"
                    >
                      {tr('입금 완료 확인 요청', 'Verify Deposit')}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {depositCheckMsg && (
              <div className="rounded-xl border border-amber-300/60 bg-amber-950/85 p-3 text-xs font-bold text-yellow-200">
                {depositCheckMsg}
              </div>
            )}
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
};

export const PaymentSuccessModal: React.FC<{
  info: GamePaymentReturnResult;
  onOpenPacks: () => void;
  onClose: () => void;
}> = ({ info, onOpenPacks, onClose }) => {
  const { lang } = useHeroLanguage();
  const isKo = lang === 'ko';
  useModalDismiss(true, onClose);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const displayLabel = isKo
    ? info.label
    : info.packsGranted === 5
      ? 'SNSHero 5 Card Packs ($4.00)'
      : info.packsGranted === 1
        ? 'SNSHero 1 Card Pack ($1.00)'
        : info.isAdRemoval
          ? 'Permanent Ad Removal VIP ($2.99)'
          : info.label;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hs-wood-panel relative w-full max-w-md rounded-3xl p-6 text-center text-amber-100"
      >
        <button
          type="button"
          data-testid="payment-success-close-btn"
          onClick={() => {
            hsAudio.playSfx('box_close');
            onClose();
          }}
          aria-label={tr('닫기', 'Close')}
          className="hs-brass-btn absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-xl text-sm font-black text-amber-100"
        >
          ✕
        </button>
        <h2 className="hs-title px-8 text-2xl font-extrabold text-yellow-300">
          {tr('결제가 완료되었습니다!', 'Payment Complete!')}
        </h2>
        <p className="mt-2 text-sm font-bold text-amber-100">
          {isKo
            ? `${displayLabel} 상품이 계정에 즉시 반영되었습니다.`
            : `${displayLabel} has been added to your account.`}
        </p>
        {info.packsGranted && info.packsGranted > 0 && (
          <div className="my-4 flex flex-col items-center">
            <div className="h-28 w-20">
              <SnsBoosterPackArt glowing />
            </div>
            <span className="hs-num mt-2 text-lg text-yellow-300">
              {isKo ? `+${info.packsGranted}팩 지급 완료` : `+${info.packsGranted} Pack(s) Granted`}
            </span>
          </div>
        )}

        {/* MKT-024: 1-Second Vault Backup Safeguard */}
        <div className="mt-3 rounded-2xl border border-emerald-400/50 bg-emerald-950/60 p-3 text-left">
          <div className="text-[11px] font-extrabold text-emerald-200">
            🛡️ {tr('구매 내역 & 덱 1초 안전 금고 백업', '1-Second Vault Backup Safeguard')}
          </div>
          <p className="mt-0.5 text-[10.5px] font-semibold text-amber-100/85">
            {tr(
              '캐시가 삭제되어도 100% 복원되도록 지금 백업하세요!',
              'Back up your purchase & decks locally now!',
            )}
          </p>
          {backupNotice && (
            <div className="mt-1 text-[10.5px] font-extrabold text-yellow-300">{backupNotice}</div>
          )}
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => {
                hsStorage.downloadGameBackupFile();
                setBackupNotice(tr('✓ 백업 파일 저장 완료!', '✓ Backup file saved!'));
              }}
              className="hs-gold-btn flex-1 rounded-lg py-1.5 text-[11px] font-extrabold"
            >
              💾 {tr('백업 파일 저장', 'Save Backup')}
            </button>
            <button
              type="button"
              onClick={async () => {
                const { jsonString } = hsStorage.exportGameBackupData();
                try {
                  await navigator.clipboard.writeText(jsonString);
                  setBackupNotice(tr('✓ 백업 코드 복사 완료!', '✓ Backup code copied!'));
                } catch {
                  hsStorage.downloadGameBackupFile();
                }
              }}
              className="hs-brass-btn flex-1 rounded-lg py-1.5 text-[11px] font-extrabold text-amber-100"
            >
              📋 {tr('코드 복사', 'Copy Code')}
            </button>
          </div>
        </div>

        <div className="mt-5 flex gap-2.5">
          {info.packsGranted && info.packsGranted > 0 && (
            <button
              type="button"
              onClick={onOpenPacks}
              className="hs-arcane-btn flex-1 rounded-xl py-2.5 text-sm font-extrabold text-white"
            >
              {tr('팩 개봉하러 가기 →', 'Open Packs →')}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="hs-brass-btn flex-1 rounded-xl py-2.5 text-sm font-extrabold text-amber-100"
          >
            {tr('현재 화면으로 계속하기', 'Continue')}
          </button>
        </div>
      </div>
    </div>
  );
};

type OptionsTabKey = 'SYSTEM' | 'BACKUP' | 'COMMUNITY';

export const GameOptionsModal: React.FC<{
  inBattle?: boolean;
  onConcede?: () => void;
  onGoHome?: () => void;
  onClose: () => void;
}> = ({ inBattle = false, onConcede, onGoHome, onClose }) => {
  const { lang, setLang } = useHeroLanguage();
  const isKo = lang === 'ko';
  useModalDismiss(true, onClose);

  const [activeTab, setActiveTab] = useState<OptionsTabKey>('SYSTEM');
  const [settings, setSettings] = useState<AudioSettings>(() => hsAudio.getSettings());
  const [, setPwaTick] = useState(0);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [dataNotice, setDataNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [pasteModalOpen, setPasteModalOpen] = useState<boolean>(false);
  const [pasteCodeInput, setPasteCodeInput] = useState<string>('');
  const [mobileQrUrl, setMobileQrUrl] = useState<string | null>(null);
  const [mobileQrSvg, setMobileQrSvg] = useState<string | null>(null);
  const [cloudRecoveryInput, setCloudRecoveryInput] = useState<string>('');
  const [cloudSyncBusy, setCloudSyncBusy] = useState<boolean>(false);
  const [recoveryCode] = useState<string>(() => getOrCreateRecoveryCode());
  const [currentNickname, setCurrentNickname] = useState<string>(
    () => snsheroLiveNetwork.getSnapshot().nickname,
  );
  const [nicknameDraft, setNicknameDraft] = useState<string>(
    () => snsheroLiveNetwork.getSnapshot().nickname,
  );
  const [btSyncTaps, setBtSyncTaps] = useState<number[]>([]);
  const vibSupport = useMemo(() => hsAudio.getVibrationSupportInfo(), []);

  useEffect(() => {
    return subscribePwaFullscreen(() => setPwaTick((n) => n + 1));
  }, []);

  useEffect(() => {
    // Listeners receive no payload (useSyncExternalStore contract) — read the fresh snapshot.
    return snsheroLiveNetwork.subscribe(() => {
      setCurrentNickname(snsheroLiveNetwork.getSnapshot().nickname);
    });
  }, []);

  const handleSaveNickname = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = nicknameDraft.trim().slice(0, 18);
    if (!cleaned) {
      setDataNotice(
        tr('닉네임을 1자 이상 입력해 주세요.', 'Please enter a nickname (1-18 characters).'),
      );
      return;
    }
    const updated = snsheroLiveNetwork.updateNickname(cleaned);
    if (updated) {
      setCurrentNickname(updated);
      setNicknameDraft(updated);
      scheduleGameSaveSync();
      hsAudio.playSfx('ui_click', 0.85);
      setDataNotice(
        tr(
          `플레이어 닉네임이 "${updated}"(으)로 변경되었습니다.`,
          `Player nickname updated to "${updated}".`,
        ),
      );
    }
  };

  const standaloneApp = isStandalonePwa();
  const fullscreenOn = isBrowserFullscreen() || standaloneApp;
  const fullscreenSupported = isFullscreenSupported();
  const canInstallPwa = shouldShowInstallButton();

  const update = (patch: Partial<AudioSettings>) => {
    hsAudio.updateSettings(patch);
    setSettings(hsAudio.getSettings());
  };

  const handleCopyBackup = async () => {
    hsAudio.playSfx('ui_click', 0.8);
    const { jsonString, hsCount, towerCount, slotCount } = await hsStorage.exportGameBackupDataWithLinked();
    try {
      await navigator.clipboard.writeText(jsonString);
      setDataNotice(
        tr(
          `통합 백업 코드가 복사되었습니다. (/game ${hsCount} · /tower ${towerCount} · /slot ${slotCount})`,
          `Linked backup code copied (/game ${hsCount} · /tower ${towerCount} · /slot ${slotCount}).`,
        ),
      );
    } catch {
      await hsStorage.downloadGameBackupFile();
      setDataNotice(
        tr(
          '통합 백업 JSON 파일이 다운로드되었습니다. (/game · /slot · /tower)',
          'Linked backup JSON file downloaded (/game · /slot · /tower).',
        ),
      );
    }
  };

  const handlePasteRestore = () => {
    hsAudio.playSfx('ui_click', 0.8);
    setPasteCodeInput('');
    setPasteModalOpen((prev) => !prev);
  };

  const applyPastedBackup = async () => {
    const raw = pasteCodeInput.trim();
    if (!raw) {
      setDataNotice(tr('백업 JSON 코드를 먼저 입력해 주세요.', 'Please paste your backup JSON code first.'));
      return;
    }
    const res = await hsStorage.restoreGameBackupJsonAsync(raw);
    setDataNotice(res.message);
    if (res.success) {
      setPasteModalOpen(false);
      setPasteCodeInput('');
    }
  };

  return (
    <div
      data-testid="game-options-modal"
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/82 p-3 backdrop-blur-sm sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hs-wood-panel relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl text-amber-100 shadow-[0_24px_60px_rgba(0,0,0,0.92)]"
      >
        {/* Inner Forged Brass Bezel Outline */}
        <div className="pointer-events-none absolute inset-2 rounded-[20px] border border-[#e2be75]/35" />

        {/* Modal Header (Matches Tavern Wood & Double Brass Sanctuary Design Guide) */}
        <div className="relative z-10 flex items-center justify-between gap-2 border-b border-amber-500/35 bg-black/25 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#d4af63] bg-stone-950/85 text-amber-300 shadow">
              <Settings className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="hs-title text-base font-extrabold tracking-wide text-amber-100 sm:text-xl">
                {tr('게임 메뉴 · 환경 설정', 'Game Menu · Settings')}
              </h2>
              <p className="text-[11px] font-semibold text-amber-200/80">
                {inBattle
                  ? tr('전투 중 빠른 제어 및 시스템 관리', 'Battle controls & system settings')
                  : tr('시스템 설정 · 세이브 백업 · 세계관 안내', 'System · Backup · Universe Links')}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="options-close-btn"
            onClick={() => {
              hsAudio.playSfx('box_close');
              onClose();
            }}
            aria-label={tr('닫기', 'Close')}
            className="hs-brass-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-amber-100"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        {/* Scrollable Body (`p-4` = 16px Padding) */}
        <div className="relative z-10 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Top-Most Priority Action During Battle: Concede Match */}
          {inBattle && onConcede && (
            <button
              type="button"
              data-testid="options-concede-btn"
              onClick={() => {
                hsAudio.playSfx('menu_press');
                onClose();
                onConcede();
              }}
              className="hs-mario-spring flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-rose-400/80 bg-gradient-to-b from-rose-700 to-rose-950 text-sm font-extrabold text-rose-50 shadow-[0_10px_24px_rgba(190,18,60,0.45)] transition hover:brightness-110"
            >
              <Flag className="h-4 w-4 text-rose-200" strokeWidth={1.75} />
              <span>{tr('대결 항복하기', 'Concede Match')}</span>
            </button>
          )}

          {/* Tier 1: Top 2x2 Quick Action Grid (Sanctuary Glass & Brass Style) */}
          <div
            data-testid="options-quick-grid"
            className="grid grid-cols-2 gap-2.5"
          >
            <button
              type="button"
              data-testid="options-quick-sound"
              onClick={() => update({ muted: !settings.muted })}
              className={`hs-mario-spring flex min-h-[54px] items-center gap-2.5 rounded-2xl border-2 px-3 py-2 text-left shadow-lg transition ${
                settings.muted
                  ? 'border-rose-400/75 bg-rose-950/80 text-rose-100'
                  : 'border-emerald-400/75 bg-emerald-950/75 text-emerald-100 hover:brightness-110'
              }`}
            >
              {settings.muted ? (
                <VolumeX className="h-5 w-5 shrink-0 text-rose-300" strokeWidth={1.75} />
              ) : (
                <Volume2 className="h-5 w-5 shrink-0 text-emerald-300" strokeWidth={1.75} />
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold">
                  {settings.muted ? tr('음소거 중', 'Muted') : tr('사운드 켜짐', 'Sound ON')}
                </div>
                <div className="truncate text-[10px] text-amber-200/80">
                  {tr('전체 오디오 전환', 'Toggle master sound')}
                </div>
              </div>
            </button>

            <button
              type="button"
              data-testid="options-quick-fullscreen"
              disabled={!fullscreenSupported && !standaloneApp}
              onClick={() => {
                hsAudio.playSfx('ui_click', 0.75);
                if (!standaloneApp && fullscreenSupported) toggleBrowserFullscreen();
              }}
              className={`hs-mario-spring relative flex min-h-[54px] items-center gap-2.5 rounded-2xl border-2 px-3 py-2 text-left shadow-lg transition ${
                fullscreenOn
                  ? 'border-sky-300 bg-sky-950/85 text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                  : 'hs-ocarina-dialog text-amber-100 hover:brightness-110'
              } disabled:opacity-45`}
            >
              {!fullscreenOn && (
                <span
                  data-testid="options-fullscreen-boost-badge"
                  className="absolute -right-1 -top-2 rounded-full border border-yellow-200 bg-gradient-to-b from-emerald-400 to-emerald-700 px-2 py-0.5 text-[9.5px] font-black text-stone-950 shadow-md"
                >
                  ⚡ {tr('성능Up!', 'FPS Up!')}
                </span>
              )}
              <Maximize2 className="h-5 w-5 shrink-0 text-sky-300" strokeWidth={1.75} />
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold text-white">
                  {fullscreenOn ? tr('전체화면 켜짐 ✓', 'Fullscreen ON ✓') : tr('전체화면 전환', 'Fullscreen Mode')}
                </div>
                <div className="truncate text-[10px] font-bold text-emerald-300/95">
                  {fullscreenOn
                    ? tr('최적 성능 가동 중', 'Peak FPS active')
                    : tr('전체화면 시 성능Up!', 'Boost FPS & responsiveness')}
                </div>
              </div>
            </button>

            <button
              type="button"
              data-testid="options-quick-backup"
              onClick={() => {
                setActiveTab('BACKUP');
                void handleCopyBackup();
              }}
              className="hs-brass-btn hs-mario-spring flex min-h-[54px] items-center gap-2.5 rounded-2xl px-3 py-2 text-left text-amber-100"
            >
              <Database className="h-5 w-5 shrink-0 text-amber-300" strokeWidth={1.75} />
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold">
                  {tr('백업 코드 복사', 'Quick Backup')}
                </div>
                <div className="truncate text-[10px] text-amber-200/80">
                  {tr('데이터 복원·QR 이동', 'Backup / Restore')}
                </div>
              </div>
            </button>

            <button
              type="button"
              data-testid="options-quick-home"
              onClick={() => {
                hsAudio.playSfx('box_close');
                if (onGoHome) onGoHome();
                else onClose();
              }}
              className="hs-brass-btn hs-mario-spring flex min-h-[54px] items-center gap-2.5 rounded-2xl px-3 py-2 text-left text-amber-100"
            >
              <Home className="h-5 w-5 shrink-0 text-sky-300" strokeWidth={1.75} />
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold">
                  {inBattle ? tr('엘윈 로비로 이동', 'Return to Hub') : tr('로비로 닫기', 'Return to Lobby')}
                </div>
                <div className="truncate text-[10px] text-amber-200/80">
                  {inBattle ? tr('대결 종료 후 로비 복귀', 'Exit match to Hub') : tr('성소 메인 화면', 'Sanctuary Hub')}
                </div>
              </div>
            </button>
          </div>

          {/* Player Nickname Quick Editor (Always visible in Game Menu) */}
          <form
            onSubmit={handleSaveNickname}
            data-testid="options-nickname-section"
            className="hs-ocarina-dialog rounded-2xl p-3 sm:p-3.5"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="hs-options-nickname-input"
                className="flex items-center gap-1.5 text-xs font-extrabold text-amber-100"
              >
                <Edit3 className="h-3.5 w-3.5 text-amber-300" strokeWidth={2} />
                <span>{tr('플레이어 닉네임', 'Player Nickname')}</span>
              </label>
              <span
                data-testid="options-current-nickname"
                className="max-w-[140px] truncate rounded-full border border-amber-400/40 bg-black/45 px-2.5 py-0.5 text-[11px] font-extrabold text-yellow-300"
              >
                {currentNickname}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="hs-options-nickname-input"
                data-testid="options-nickname-input"
                type="text"
                value={nicknameDraft}
                onChange={(e) => setNicknameDraft(e.target.value)}
                maxLength={18}
                placeholder={tr('닉네임 입력 (기본: 카단)', 'Enter nickname (Default: Kadan)')}
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-amber-400/45 bg-stone-950/90 px-3 text-[15px] font-bold text-amber-50 placeholder:text-stone-500 focus:border-amber-300 focus:outline-none sm:text-sm"
              />
              <button
                type="submit"
                data-testid="options-nickname-save-btn"
                disabled={!nicknameDraft.trim() || nicknameDraft.trim() === currentNickname}
                className="hs-gold-btn min-h-[44px] shrink-0 rounded-xl px-4 text-xs font-extrabold text-stone-950 shadow transition disabled:cursor-not-allowed disabled:opacity-45"
              >
                {tr('변경', 'Save')}
              </button>
            </div>
          </form>

          {/* Tier 2: 3 Category Switcher Tabs (Brass & Sapphire Sanctuary Tabs) */}
          <div
            role="tablist"
            className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-[#c8a158]/50 bg-black/50 p-1.5 shadow-inner"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'SYSTEM'}
              data-testid="options-tab-system"
              onClick={() => {
                hsAudio.playSfx('ui_click', 0.65);
                setActiveTab('SYSTEM');
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold transition ${
                activeTab === 'SYSTEM'
                  ? 'hs-zelda-c-btn text-stone-950 shadow'
                  : 'text-amber-200/80 hover:bg-amber-950/45 hover:text-white'
              }`}
            >
              <Settings className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">{tr('전투·시스템', 'System')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'BACKUP'}
              data-testid="options-tab-backup"
              onClick={() => {
                hsAudio.playSfx('ui_click', 0.65);
                setActiveTab('BACKUP');
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold transition ${
                activeTab === 'BACKUP'
                  ? 'hs-zelda-a-btn text-white shadow'
                  : 'text-amber-200/80 hover:bg-sky-950/45 hover:text-white'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">{tr('백업·계정', 'Backup')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'COMMUNITY'}
              data-testid="options-tab-community"
              onClick={() => {
                hsAudio.playSfx('ui_click', 0.65);
                setActiveTab('COMMUNITY');
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold transition ${
                activeTab === 'COMMUNITY'
                  ? 'hs-zelda-b-btn text-white shadow'
                  : 'text-amber-200/80 hover:bg-emerald-950/45 hover:text-white'
              }`}
            >
              <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">{tr('세계관·링크', 'Universe')}</span>
            </button>
          </div>

          {dataNotice && (
            <div
              data-testid="hs-data-notice"
              className="rounded-xl border border-emerald-400/60 bg-emerald-950/80 px-3 py-2 text-xs font-extrabold text-emerald-100 shadow"
            >
              {dataNotice}
            </div>
          )}

          {/* Tab Panel 1: 전투·시스템 설정 */}
          {activeTab === 'SYSTEM' && (
            <div className="hs-ocarina-dialog space-y-4 rounded-2xl p-4">
              {/* Language Switcher (10 Global Languages) */}
              <div className="border-b border-amber-400/25 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-amber-100">
                      {tr('언어 설정 (Language)', 'Language')}
                    </div>
                    <div className="mt-0.5 text-[11px] font-medium text-sky-200/80">
                      {tr(
                        '10개 글로벌 게임 지원 언어 선택',
                        'Choose from 10 supported game languages',
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 rounded-lg border border-amber-400/40 bg-stone-950/80 px-2.5 py-1 text-[11px] font-extrabold text-amber-200">
                    {getLanguageMeta(lang).flag} {getLanguageMeta(lang).nativeName}
                  </div>
                </div>
                <div
                  data-testid="options-language-selector"
                  className="mt-2.5 grid grid-cols-2 gap-1.5"
                >
                  {HERO_LANGUAGES.map((item) => {
                    const active = lang === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        data-testid={`options-lang-${item.code}`}
                        onClick={() => {
                          hsAudio.playSfx('ui_click', 0.75);
                          setLang(item.code);
                        }}
                        className={`flex min-h-[44px] items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left text-xs font-extrabold transition ${
                          active
                            ? 'border-amber-300 bg-amber-400 text-stone-950 shadow'
                            : 'border-[#c8a158]/35 bg-stone-950/75 text-amber-100/85 hover:border-amber-300/60 hover:text-white'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5 truncate">
                          <span aria-hidden="true" className="shrink-0 text-sm leading-none">
                            {item.flag}
                          </span>
                          <span className="truncate">{item.nativeName}</span>
                        </span>
                        <span
                          className={`shrink-0 rounded px-1 py-0.5 text-[10px] font-black ${
                            active
                              ? 'bg-stone-950/15 text-stone-900'
                              : 'bg-white/5 text-amber-200/65'
                          }`}
                        >
                          {item.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact Feature Toggles */}
              <div className="grid grid-cols-2 gap-2 border-b border-amber-400/25 pb-3">
                <button
                  type="button"
                  data-testid="toggle-tts-reading"
                  onClick={() => {
                    const nextEnabled = !settings.ttsEnabled;
                    hsAudio.playSfx('ui_click', 0.75);
                    update({ ttsEnabled: nextEnabled });
                  }}
                  className={`flex min-h-[48px] flex-col justify-center rounded-xl border px-3 py-2 text-left transition ${
                    settings.ttsEnabled
                      ? 'border-emerald-400/70 bg-emerald-950/60 text-emerald-100 shadow'
                      : 'border-amber-400/30 bg-black/45 text-amber-100/80'
                  }`}
                >
                  <span className="text-xs font-extrabold">
                    {settings.ttsEnabled ? tr('스토리 TTS 켜짐', 'Story TTS ON') : tr('스토리 TTS 꺼짐', 'Story TTS OFF')}
                  </span>
                  <span className="text-[10px] text-amber-200/75">
                    {tr('영웅명 · 대사 낭독', 'Narration voiceover')}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="toggle-attack-vibration"
                  onClick={() => {
                    const nextEnabled = !settings.vibrateEnabled;
                    hsAudio.playSfx('ui_click', 0.75);
                    update({ vibrateEnabled: nextEnabled });
                    if (nextEnabled) hsAudio.previewVibration();
                  }}
                  className={`flex min-h-[48px] flex-col justify-center rounded-xl border px-3 py-2 text-left transition ${
                    settings.vibrateEnabled
                      ? 'border-sky-300/70 bg-sky-900/55 text-sky-100 shadow'
                      : 'border-amber-400/30 bg-black/45 text-amber-100/80'
                  }`}
                >
                  <span className="text-xs font-extrabold">
                    {settings.vibrateEnabled ? tr('타격 진동 켜짐', 'Haptics ON') : tr('타격 진동 꺼짐', 'Haptics OFF')}
                  </span>
                  <span className="text-[10px] text-amber-200/75">
                    {vibSupport.supportedOnDevice ? tr('안드로이드 진동 지원', 'Device haptics ready') : tr('모바일 타격 피드백', 'Damage-scaled haptic')}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="toggle-emote-bubbles"
                  onClick={() => {
                    hsAudio.playSfx('ui_click', 0.75);
                    update({ emoteBubblesEnabled: !(settings.emoteBubblesEnabled ?? true) });
                  }}
                  className={`col-span-2 flex min-h-[46px] items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                    settings.emoteBubblesEnabled !== false
                      ? 'border-amber-300/70 bg-amber-950/60 text-amber-100 shadow'
                      : 'border-amber-400/30 bg-black/45 text-amber-100/75'
                  }`}
                >
                  <div>
                    <div className="text-xs font-extrabold">
                      {settings.emoteBubblesEnabled !== false
                        ? tr('💬 도발 말풍선 켜짐', '💬 Emote Bubbles ON')
                        : tr('💬 도발 말풍선 꺼짐', '💬 Emote Bubbles OFF')}
                    </div>
                    <div className="text-[10px] text-amber-200/75">
                      {tr('랭킹 도전자 실시간 대사 표시', 'Show challenger live emotes')}
                    </div>
                  </div>
                  <span className="rounded-lg border border-white/20 bg-black/45 px-2 py-0.5 text-[10px] font-black">
                    {settings.emoteBubblesEnabled !== false ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="toggle-clean-card-view"
                  onClick={() => {
                    hsAudio.playSfx('ui_click', 0.75);
                    update({ compactCleanCardView: !settings.compactCleanCardView });
                  }}
                  className={`col-span-2 flex min-h-[46px] items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                    settings.compactCleanCardView
                      ? 'border-cyan-300/75 bg-cyan-950/65 text-cyan-100 shadow'
                      : 'border-amber-400/30 bg-black/45 text-amber-100/80'
                  }`}
                >
                  <div>
                    <div className="text-xs font-extrabold">
                      {settings.compactCleanCardView
                        ? tr('🎨 전장 클린 아트 뷰 켜짐', '🎨 Clean Art Card View ON')
                        : tr('🎨 전장 기본 텍스트 뷰', '🎨 Standard Card Text View')}
                    </div>
                    <div className="text-[10px] text-amber-200/75">
                      {tr('평상시 일러스트·공체만 깔끔히 표시 (터치 시 효과 확인)', 'Show clean art & stats; tap/hover for card text')}
                    </div>
                  </div>
                  <span className="rounded-lg border border-white/20 bg-black/45 px-2 py-0.5 text-[10px] font-black">
                    {settings.compactCleanCardView ? 'CLEAN' : 'FULL'}
                  </span>
                </button>

                {/* DEV-044: Ocarina BGM Rhythm Auto Toggle & Latency Offset Calibration */}
                <div className="col-span-2 rounded-xl border border-amber-300/45 bg-stone-950/75 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-amber-100">
                        🎵 {tr('카단의 기세 리듬 링 (스토리 전용)', "Kadan's Spirit Ring (Story Only)")}
                      </div>
                      <div className="text-[10px] text-amber-200/75">
                        {tr(
                          '연타 +1 · 초록 정박 +10 → 100 충전 후 불꽃 버튼 탭 시 합동 필살기',
                          'Mash +1 · Green +10 → Charge 100 & tap blazing orb for Dual Ult',
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="toggle-rhythm-auto"
                      onClick={() => {
                        hsAudio.playSfx('ui_click', 0.75);
                        update({ rhythmAutoEnabled: !(settings.rhythmAutoEnabled ?? true) });
                      }}
                      className={`min-h-[38px] shrink-0 rounded-lg border px-2.5 text-xs font-black transition ${
                        settings.rhythmAutoEnabled !== false
                          ? 'border-yellow-200 bg-amber-400 text-stone-950 shadow'
                          : 'border-white/20 bg-black/50 text-amber-100/75'
                      }`}
                    >
                      {settings.rhythmAutoEnabled !== false ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="shrink-0 text-[10.5px] font-bold text-sky-200">
                      {tr('비트 싱크 보정', 'Sync Offset')}: {(settings.rhythmOffsetMs || 0) >= 0 ? `+${settings.rhythmOffsetMs || 0}` : settings.rhythmOffsetMs}ms
                    </span>
                    <input
                      type="range"
                      data-testid="rhythm-offset-slider"
                      min={-200}
                      max={200}
                      step={5}
                      value={settings.rhythmOffsetMs || 0}
                      onChange={(e) => update({ rhythmOffsetMs: Number(e.target.value) || 0 })}
                      className="h-2 flex-1 cursor-pointer accent-amber-400"
                    />
                    <button
                      type="button"
                      data-testid="rhythm-bt-sync-btn"
                      onClick={() => {
                        const now = performance.now();
                        playRhythmCue('mulligan_count_1', { muted: settings.muted });
                        const next = [...btSyncTaps, now].slice(-3);
                        if (next.length >= 3) {
                          const intervals = [next[1] - next[0], next[2] - next[1]];
                          const offset = computeBluetoothSyncOffsetMs(intervals);
                          update({ rhythmOffsetMs: offset });
                          setBtSyncTaps([]);
                        } else {
                          setBtSyncTaps(next);
                        }
                      }}
                      className="min-h-[34px] shrink-0 rounded-lg border border-sky-400/50 bg-sky-950/70 px-2 text-[10.5px] font-extrabold text-sky-200 hover:bg-sky-900"
                    >
                      {btSyncTaps.length > 0
                        ? tr(`🎧 ${btSyncTaps.length}/3 탭`, `🎧 ${btSyncTaps.length}/3 Tap`)
                        : tr('🎧 3탭 싱크', '🎧 3-Tap Sync')}
                    </button>
                  </div>
                </div>
              </div>

              {/* DEV-032: Lobby Sanctuary Sky Time Selector */}
              <div className="border-b border-amber-400/25 pb-3">
                <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-amber-100">
                  <span>{tr('엘윈 성소 하늘 시간대', 'Sanctuary Sky Lighting')}</span>
                  <span className="text-[10.5px] text-sky-300">
                    {settings.lobbySkyTime || 'AUTO'}
                  </span>
                </div>
                <div
                  data-testid="options-sky-time-selector"
                  className="grid grid-cols-5 gap-1"
                >
                  {(
                    [
                      { id: 'AUTO', labelKo: '실시간', labelEn: 'Auto' },
                      { id: 'DAWN', labelKo: '🌅 아침', labelEn: '🌅 Dawn' },
                      { id: 'DAY', labelKo: '☀️ 한낮', labelEn: '☀️ Day' },
                      { id: 'DUSK', labelKo: '🌇 황혼', labelEn: '🌇 Dusk' },
                      { id: 'NIGHT', labelKo: '🌙 밤', labelEn: '🌙 Night' },
                    ] as const
                  ).map((opt) => {
                    const active = (settings.lobbySkyTime || 'AUTO') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`sky-time-${opt.id}`}
                        onClick={() => {
                          hsAudio.playSfx('gem_c_select', 0.7);
                          update({ lobbySkyTime: opt.id });
                        }}
                        className={`min-h-[38px] rounded-lg border px-1 text-[10.5px] font-extrabold transition ${
                          active
                            ? 'border-yellow-200 bg-amber-400 text-stone-950 shadow'
                            : 'border-amber-400/30 bg-black/45 text-amber-100/80 hover:text-white'
                        }`}
                      >
                        {isKo ? opt.labelKo : opt.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              {canInstallPwa && (
                <div className="flex items-center justify-between gap-2 border-b border-amber-400/25 pb-3">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-yellow-200">
                      {tr('홈 화면에 앱 설치 (+100G · 성능Up!)', 'Install PWA App (+100G · FPS Up!)')}
                    </div>
                    <div className="text-[10.5px] text-sky-200/80">
                      {tr('전체화면 앱 아이콘으로 즉시 쾌적하게 실행', 'Fullscreen home shortcut')}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="options-install-pwa"
                    onClick={async () => {
                      hsAudio.playSfx('ui_click', 0.8);
                      if (canInstallGamePwa()) {
                        const accepted = await promptInstallGamePwa();
                        if (!accepted) setInstallGuideOpen(true);
                      } else {
                        setInstallGuideOpen(true);
                      }
                    }}
                    className="hs-zelda-a-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold text-white"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>{tr('앱 설치', 'Install')}</span>
                  </button>
                </div>
              )}

              {installGuideOpen && (
                <PwaInstallGuideModal onClose={() => setInstallGuideOpen(false)} />
              )}

              {/* Volume Sliders */}
              <div className="space-y-2.5">
                <div>
                  <div className="flex justify-between text-xs font-bold text-amber-100">
                    <span>{tr('배경음악 (BGM · 기본 15%)', 'Music Volume (BGM)')}</span>
                    <span className="text-yellow-300">{Math.round(settings.bgmVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(settings.bgmVolume * 100)}
                    onChange={(e) => update({ bgmVolume: Number(e.target.value) / 100 })}
                    className="mt-1 w-full accent-amber-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold text-amber-100">
                    <span>{tr('타격 · 원소 효과음 (SFX)', 'Combat & Spell SFX')}</span>
                    <span className="text-yellow-300">{Math.round(settings.sfxVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(settings.sfxVolume * 100)}
                    onChange={(e) => update({ sfxVolume: Number(e.target.value) / 100 })}
                    className="mt-1 w-full accent-amber-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold text-amber-100">
                    <span>{tr('영웅 성우 음성 (VO)', 'Hero Voiceovers (VO)')}</span>
                    <span className="text-yellow-300">{Math.round(settings.voVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(settings.voVolume * 100)}
                    onChange={(e) => update({ voVolume: Number(e.target.value) / 100 })}
                    className="mt-1 w-full accent-amber-400"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Tab Panel 2: 백업·계정 (hero_hs_*) */}
          {activeTab === 'BACKUP' && (
            <div className="hs-ocarina-dialog space-y-3 rounded-2xl p-4">
              {/* Cloud Auto-Sync & Recovery Code (Supabase + LocalStorage Fallback) */}
              <div
                data-testid="hs-cloud-sync-panel"
                className="space-y-2 rounded-xl border border-sky-400/45 bg-sky-950/35 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-sky-200">
                    ☁️ {tr('클라우드 자동 동기화 & 복구 코드', 'Cloud Auto-Sync & Recovery Code')}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      getSupabaseCircuitStatus().isOfflineFallback
                        ? 'bg-amber-500/25 text-amber-200'
                        : 'bg-emerald-500/25 text-emerald-200'
                    }`}
                  >
                    {getSupabaseCircuitStatus().isOfflineFallback
                      ? tr('로컬 폴백', 'Local Fallback')
                      : tr('실시간 연동', 'Online Sync')}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/50 px-2.5 py-2">
                  <span className="font-mono text-xs font-extrabold text-amber-300" data-testid="hs-recovery-code-display">
                    {recoveryCode}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(recoveryCode);
                          setDataNotice(tr('복구 코드가 복사되었습니다.', 'Recovery code copied.'));
                        } catch {
                          setDataNotice(recoveryCode);
                        }
                      }}
                      className="min-h-[36px] rounded-lg border border-amber-400/40 bg-black/50 px-2.5 text-[11px] font-bold text-amber-200"
                    >
                      {tr('복사', 'Copy')}
                    </button>
                    <button
                      type="button"
                      data-testid="hs-cloud-sync-now-btn"
                      disabled={cloudSyncBusy}
                      onClick={async () => {
                        setCloudSyncBusy(true);
                        const res = await syncGameSaveAndRankingImmediate();
                        setCloudSyncBusy(false);
                        setDataNotice(
                          res.ok
                            ? tr('클라우드 저장 및 랭킹 동기화 완료!', 'Cloud save & ranking synced!')
                            : tr('오프라인/폴백 상태입니다. 로컬에 안전하게 보관되었으며 복구 시 자동 동기화됩니다.', 'Saved locally in fallback mode. Will auto-sync on recovery.'),
                        );
                      }}
                      className="min-h-[36px] rounded-lg border border-sky-400/50 bg-sky-900/60 px-2.5 text-[11px] font-extrabold text-sky-100 disabled:opacity-50"
                    >
                      {cloudSyncBusy ? tr('동기화 중...', 'Syncing...') : tr('지금 동기화', 'Sync Now')}
                    </button>
                  </div>
                </div>
                {getLastCloudSyncAt() && (
                  <div className="text-[10px] text-sky-200/75">
                    {tr('최근 동기화:', 'Last synced:')}{' '}
                    {new Date(getLastCloudSyncAt()!).toLocaleTimeString()}
                  </div>
                )}
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={cloudRecoveryInput}
                    onChange={(e) => setCloudRecoveryInput(e.target.value)}
                    placeholder={tr('타 기기 복구 코드 입력 (SNS-XXXX-XXXX)', 'Enter recovery code (SNS-XXXX-XXXX)')}
                    className="min-h-[40px] flex-1 rounded-lg border border-sky-400/35 bg-stone-950 px-2.5 font-mono text-[11px] text-amber-100 placeholder:text-stone-500"
                  />
                  <button
                    type="button"
                    disabled={cloudSyncBusy}
                    onClick={async () => {
                      setCloudSyncBusy(true);
                      const res = await restoreGameSaveByRecoveryCode(cloudRecoveryInput);
                      setCloudSyncBusy(false);
                      if (res.ok) {
                        setDataNotice(
                          tr(
                            `복원 완료! (${res.nickname || '카단'} · ${res.gold ?? 0}G) 새로고침 시 반영됩니다.`,
                            `Restored! (${res.nickname || 'Kadan'} · ${res.gold ?? 0}G) Reloading...`,
                          ),
                        );
                        setTimeout(() => window.location.reload(), 900);
                      } else {
                        setDataNotice(
                          res.error === 'SERVER_OFFLINE'
                            ? tr('오프라인/폴백 상태에서는 클라우드 복원을 사용할 수 없습니다.', 'Cloud restore unavailable in offline fallback mode.')
                            : tr('일치하는 복구 코드를 찾을 수 없습니다.', 'Recovery code not found.'),
                        );
                      }
                    }}
                    className="min-h-[40px] rounded-lg border border-emerald-400/50 bg-emerald-900/60 px-3 text-[11px] font-extrabold text-emerald-100"
                  >
                    {tr('불러오기', 'Restore')}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-yellow-200">
                  {tr('데이터 백업 · 복원', 'Save Backup & Restore')}
                </span>
                <span className="rounded-md border border-[#c8a158]/50 bg-black/50 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                  /game · /slot · /tower
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="hs-backup-download-btn"
                  onClick={async () => {
                    hsAudio.playSfx('ui_click', 0.8);
                    await hsStorage.downloadGameBackupFile();
                    setDataNotice(
                      tr(
                        '통합 백업 JSON 파일(/game · /slot · /tower)이 저장되었습니다.',
                        'Linked backup JSON file (/game · /slot · /tower) downloaded.',
                      ),
                    );
                  }}
                  className="hs-brass-btn flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold text-amber-100"
                >
                  <Download className="h-4 w-4 text-yellow-300" strokeWidth={1.75} />
                  <span>{tr('파일 저장', 'Save File')}</span>
                </button>
                <button
                  type="button"
                  data-testid="hs-backup-copy-btn"
                  onClick={handleCopyBackup}
                  className="hs-brass-btn flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold text-amber-100"
                >
                  <Copy className="h-4 w-4 text-yellow-300" strokeWidth={1.75} />
                  <span>{tr('코드 복사', 'Copy Code')}</span>
                </button>
                <label
                  data-testid="hs-restore-file-label"
                  className="hs-brass-btn flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold text-sky-100"
                >
                  <Upload className="h-4 w-4 text-sky-300" strokeWidth={1.75} />
                  <span>{tr('파일 복원', 'Load File')}</span>
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = async (ev) => {
                        const content = String(ev.target?.result || '');
                        const res = await hsStorage.restoreGameBackupJsonAsync(content);
                        setDataNotice(res.message);
                      };
                      reader.readAsText(file);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  data-testid="hs-restore-paste-btn"
                  onClick={handlePasteRestore}
                  className="hs-brass-btn flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold text-sky-100"
                >
                  <ClipboardPaste className="h-4 w-4 text-sky-300" strokeWidth={1.75} />
                  <span>{tr('코드 입력', 'Paste Code')}</span>
                </button>
              </div>

              {pasteModalOpen && (
                <div
                  data-testid="hs-restore-paste-modal"
                  className="space-y-2 rounded-xl border border-amber-400/55 bg-black/65 p-3 text-left"
                >
                  <div className="text-[11px] font-bold text-amber-200">
                    {tr(
                      '복원할 통합 백업 JSON 코드(/game · /slot · /tower)를 붙여넣어 주세요:',
                      'Paste linked backup JSON code (/game · /slot · /tower):',
                    )}
                  </div>
                  <textarea
                    data-testid="hs-restore-paste-textarea"
                    value={pasteCodeInput}
                    onChange={(e) => setPasteCodeInput(e.target.value)}
                    rows={3}
                    placeholder='{"version":1,"data":{...},"slotIdbfs":[...]}'
                    className="w-full rounded-lg border border-amber-400/35 bg-stone-950 p-2 font-mono text-[11px] text-amber-100 placeholder:text-stone-500 focus:border-amber-300 focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      data-testid="hs-restore-paste-apply-btn"
                      onClick={() => {
                        void applyPastedBackup();
                      }}
                      className="hs-zelda-a-btn min-h-[44px] flex-1 rounded-xl text-xs font-extrabold text-white"
                    >
                      {tr('복원 적용', 'Apply Restore')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPasteModalOpen(false)}
                      className="hs-brass-btn min-h-[44px] rounded-xl px-4 text-xs font-extrabold text-amber-100"
                    >
                      {tr('취소', 'Cancel')}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={async () => {
                  hsAudio.playSfx('ui_click', 0.8);
                  if (mobileQrUrl) {
                    setMobileQrUrl(null);
                    setMobileQrSvg(null);
                    return;
                  }
                  const { jsonString } = await hsStorage.exportGameBackupDataWithLinked();
                  let compressed = LZString.compressToEncodedURIComponent(jsonString);
                  if (compressed.length > 2400) {
                    compressed = LZString.compressToEncodedURIComponent(
                      hsStorage.exportGameBackupData().jsonString,
                    );
                  }
                  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://snshero.com';
                  const restoreUrl = `${origin}/game?restore=${compressed}`;
                  setMobileQrUrl(restoreUrl);
                  setMobileQrSvg(renderQrCodeSvg(restoreUrl, 160));
                }}
                className="hs-zelda-a-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-extrabold text-white"
              >
                <QrCode className="h-4 w-4 shrink-0 text-yellow-200" strokeWidth={1.75} />
                <span>{tr('모바일로 덱 3초 연동 (QR 스캔)', 'Move My Decks to Phone in 3s (QR)')}</span>
              </button>

              {mobileQrUrl && mobileQrSvg && (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-amber-300/50 bg-black/65 p-3 text-center">
                  <div
                    className="rounded-lg bg-white p-1.5"
                    dangerouslySetInnerHTML={{ __html: mobileQrSvg }}
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(mobileQrUrl);
                        setDataNotice(tr('1클릭 복원 URL이 복사되었습니다.', '1-Click Restore URL copied.'));
                      } catch {
                        window.prompt('Restore URL:', mobileQrUrl);
                      }
                    }}
                    className="hs-zelda-c-btn min-h-[44px] w-full rounded-xl text-xs font-extrabold text-stone-950"
                  >
                    {tr('1클릭 복원 URL 복사하기', 'Copy 1-Click Restore URL')}
                  </button>
                </div>
              )}

              <div className="border-t border-amber-400/25 pt-3">
                {!confirmReset ? (
                  <button
                    type="button"
                    data-testid="hs-reset-data-btn"
                    onClick={() => {
                      hsAudio.playSfx('ui_click', 0.8);
                      setConfirmReset(true);
                    }}
                    className="flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl border-2 border-rose-400/60 bg-rose-950/60 text-xs font-extrabold text-rose-100 hover:bg-rose-900/75"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    <span>{tr('세이브 데이터 초기화 (/game · /slot · /tower)', 'Reset Save Data (/game · /slot · /tower)')}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border-2 border-rose-400/75 bg-rose-950/90 p-2.5">
                    <span className="flex-1 text-[11px] font-extrabold text-rose-100">
                      {tr('/game · /slot · /tower 세이브 데이터를 모두 초기화할까요?', 'Reset all /game, /slot, and /tower progress?')}
                    </span>
                    <button
                      type="button"
                      data-testid="hs-confirm-reset-btn"
                      onClick={async () => {
                        hsAudio.playSfx('ui_click', 0.85);
                        await hsStorage.resetGameDataAllLinked();
                        setConfirmReset(false);
                        window.location.reload();
                      }}
                      className="min-h-[40px] rounded-lg bg-rose-600 px-3 text-xs font-extrabold text-white"
                    >
                      {tr('초기화', 'Reset')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="hs-brass-btn min-h-[40px] rounded-lg px-3 text-xs font-extrabold text-amber-100"
                    >
                      {tr('취소', 'Cancel')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab Panel 3: 세계관·커뮤니티 바로가기 */}
          {activeTab === 'COMMUNITY' && (
            <div className="hs-ocarina-dialog space-y-2.5 rounded-2xl p-4">
              <a
                href="/book"
                target="_blank"
                rel="noopener noreferrer"
                className="hs-brass-btn flex min-h-[48px] items-center justify-between rounded-xl px-3.5 py-2 text-amber-100"
              >
                <div className="flex items-center gap-2.5">
                  <BookOpen className="h-4 w-4 text-yellow-300" strokeWidth={1.75} />
                  <div>
                    <div className="text-xs font-extrabold text-amber-100">
                      {tr('공식 웹소설 《카단의 여정》 40화', 'Official Web Novel (40 EPs)')}
                    </div>
                    <div className="text-[10.5px] text-amber-200/75">snshero.com/book</div>
                  </div>
                </div>
                <span className="text-xs font-bold text-yellow-300">→</span>
              </a>

              <a
                href="/webtoon"
                target="_blank"
                rel="noopener noreferrer"
                className="hs-brass-btn flex min-h-[48px] items-center justify-between rounded-xl px-3.5 py-2 text-amber-100"
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-emerald-300" strokeWidth={1.75} />
                  <div>
                    <div className="text-xs font-extrabold text-amber-100">
                      {tr('공식 웹툰 840컷 풀컬러 정주행', 'Official Webtoon (840+ Panels)')}
                    </div>
                    <div className="text-[10.5px] text-amber-200/75">snshero.com/webtoon</div>
                  </div>
                </div>
                <span className="text-xs font-bold text-emerald-300">→</span>
              </a>

              <a
                href="https://comic.naver.com/challenge/list?titleId=857363"
                target="_blank"
                rel="noopener noreferrer"
                className="hs-brass-btn flex min-h-[48px] items-center justify-between rounded-xl px-3.5 py-2 text-amber-100"
              >
                <div className="flex items-center gap-2.5">
                  <Tv className="h-4 w-4 text-green-300" strokeWidth={1.75} />
                  <div>
                    <div className="text-xs font-extrabold text-amber-100">
                      {tr('네이버 도전만화 공식 연재관', 'Naver Webtoon Challenge')}
                    </div>
                    <div className="text-[10.5px] text-amber-200/75">titleId=857363</div>
                  </div>
                </div>
                <span className="text-xs font-bold text-green-300">→</span>
              </a>

              <a
                href="/promotion"
                target="_blank"
                rel="noopener noreferrer"
                className="hs-brass-btn flex min-h-[48px] items-center justify-between rounded-xl px-3.5 py-2 text-amber-100"
              >
                <div className="flex items-center gap-2.5">
                  <Globe className="h-4 w-4 text-sky-300" strokeWidth={1.75} />
                  <div>
                    <div className="text-xs font-extrabold text-amber-100">
                      {tr('공식 소개 & 382종 도감 허브', 'Promotion & 382-Card Codex')}
                    </div>
                    <div className="text-[10.5px] text-amber-200/75">snshero.com/promotion</div>
                  </div>
                </div>
                <span className="text-xs font-bold text-sky-300">→</span>
              </a>

              <a
                href={isKo ? '/community' : `/en/community/?lang=${encodeURIComponent(lang)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hs-brass-btn flex min-h-[48px] items-center justify-between rounded-xl px-3.5 py-2 text-amber-100"
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-amber-300" strokeWidth={1.75} />
                  <div>
                    <div className="text-xs font-extrabold text-amber-100">
                      {tr('공식 커뮤니티 · 6대 전략 가이드 · 랭킹', 'Official Community · 6 Guides · Rankings')}
                    </div>
                    <div className="text-[10.5px] text-amber-200/75">snshero.com/community</div>
                  </div>
                </div>
                <span className="text-xs font-bold text-amber-300">→</span>
              </a>
            </div>
          )}
        </div>

        {/* Bottom Return Action */}
        <div className="relative z-10 border-t border-amber-500/35 bg-black/35 p-4 sm:px-5">
          <button
            type="button"
            onClick={() => {
              hsAudio.playSfx('box_close');
              onClose();
            }}
            className="hs-arcane-btn hs-title hs-outline-sm hs-mario-spring flex min-h-[48px] w-full items-center justify-center rounded-2xl text-base font-extrabold text-white shadow-xl"
          >
            {tr('게임으로 돌아가기', 'Return to Game')}
          </button>
        </div>
      </div>
    </div>
  );
};
