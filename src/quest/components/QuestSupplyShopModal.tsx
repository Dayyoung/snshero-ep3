import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Coins,
  CreditCard,
  Globe,
  PackageOpen,
  PlayCircle,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import { QuestChestArt } from './QuestItemArt';
import { QuestChestOpeningStage } from './QuestChestOpeningStage';
import { QuestOverlayClose, QuestOverlayPanel, overlayFocus, overlaySecondary } from './QuestOverlayPanel';
import { getDiaUiVfxUrl } from '../../dia/diaUiVfxAssets';
import {
  CHECKOUT_COUNTRIES,
  QUEST_CHEST_PACKAGES,
  QUEST_SUPPLY_PACKAGES,
  consumePendingQuestChest,
  ensureStarterQuestChests,
  getEquippedKadanSkin,
  getOwnedKadanSkins,
  getPendingQuestChests,
  grantPendingQuestChest,
  isHsGameAdRemoved,
  openGameCheckoutPopup,
  setEquippedKadanSkin,
  type CheckoutPopupMethod,
  type GameShopPackage,
  type KadanSkinId,
  type PaidQuestChestTier,
} from '../../hearthstone/paymentGateway';
import { rollDiaSupplyChestDrops } from '../../dia/diaDropEngine';
import { getDiaRpgState } from '../../dia/diaRpgState';
import { makeFakeArenaEquipFromD2 } from '../../dia/diaArenaSkillsBridge';
import { loadQuestSave } from '../storage';
import type { QuestAudioManager } from '../audio';
import {
  QUEST_REWARDED_AD_CHEST_TIER,
  getQuestRewardedAdQuotaStatus,
  requestQuestRewardedGoldAd,
  type QuestRewardedAdQuotaStatus,
} from '../services/h5RewardedAds';
import type { QuestEquipItem, QuestLang } from '../types';

export interface QuestSupplyShopModalProps {
  lang: QuestLang;
  heroLevel?: number;
  initialStep?: 'HOME' | 'BUY_CATALOG';
  initialCatalogTab?: 'CHESTS' | 'SKINS';
  onClose: () => void;
  onSkinOrPurchaseChanged?: () => void;
  onGrantChestItems?: (items: QuestEquipItem[]) => void;
  getAudioManager?: () => QuestAudioManager | null;
  onRewardGold?: (amount: number, toastMsg: string) => void;
}

type SupplyViewStep = 'HOME' | 'OPENING' | 'BUY_CATALOG' | 'BUY_COUNTRY' | 'BUY_METHOD';

const getPkgTitle = (pkg: GameShopPackage, isKo: boolean): string =>
  isKo ? pkg.name : pkg.nameEn || pkg.name;

const getPkgDesc = (pkg: GameShopPackage, isKo: boolean): string => {
  const raw = isKo
    ? pkg.shortSpec || pkg.description
    : pkg.shortSpecEn || pkg.descriptionEn || pkg.shortSpec;
  return raw
    .replace(/\/game\s*(?:&|·|,)\s*\/card/gi, isKo ? '눈히어로 전 모드' : 'all SNSHero modes')
    .replace(/\/game/gi, isKo ? '눈히어로' : 'SNSHero');
};

const getPkgBadge = (pkg: GameShopPackage, isKo: boolean): string =>
  isKo ? pkg.badge : pkg.badgeEn || pkg.badge;

export const QuestSupplyShopModal: React.FC<QuestSupplyShopModalProps> = ({
  lang,
  heroLevel = 1,
  initialStep = 'HOME',
  initialCatalogTab = 'CHESTS',
  onClose,
  onSkinOrPurchaseChanged,
  onGrantChestItems,
  getAudioManager,
  onRewardGold,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const [step, setStep] = useState<SupplyViewStep>(initialStep);
  const [catalogTab, setCatalogTab] = useState<'CHESTS' | 'SKINS'>(initialCatalogTab);
  const [pendingChests, setPendingChests] = useState<PaidQuestChestTier[]>(() => ensureStarterQuestChests());
  const [openingSession, setOpeningSession] = useState<{ tier: PaidQuestChestTier; items: QuestEquipItem[] } | null>(null);

  const [selectedPkg, setSelectedPkg] = useState<GameShopPackage>(QUEST_CHEST_PACKAGES[0]);
  const [countryCode, setCountryCode] = useState<string>(isKo ? 'ko' : 'en');
  const [statusMsg, setStatusMsg] = useState<{ ko: string; en: string } | null>(null);

  const [adRemoved, setAdRemoved] = useState<boolean>(() => isHsGameAdRemoved());
  const [ownedSkins, setOwnedSkins] = useState<string[]>(() => getOwnedKadanSkins());
  const [equippedSkin, setEquippedSkin] = useState<KadanSkinId>(() => getEquippedKadanSkin());
  const [adQuota, setAdQuota] = useState<QuestRewardedAdQuotaStatus>(() => getQuestRewardedAdQuotaStatus());
  const [currentGold, setCurrentGold] = useState<number>(() => loadQuestSave()?.gold ?? 0);
  const [justClaimedInfo, setJustClaimedInfo] = useState<{
    added: number;
    prevGold: number;
    nextGold: number;
    chestTier: PaidQuestChestTier;
  } | null>(null);
  const [rewardAdPhase, setRewardAdPhase] = useState<'IDLE' | 'CHECKING' | 'PROMPT' | 'SHOWING'>('IDLE');
  const [rewardAdActions, setRewardAdActions] = useState<{
    showAdFn: () => void;
    cancelPrompt: () => void;
  } | null>(null);
  const mountedRef = useRef(true);
  const onSkinOrPurchaseChangedRef = useRef(onSkinOrPurchaseChanged);
  onSkinOrPurchaseChangedRef.current = onSkinOrPurchaseChanged;
  const onRewardGoldRef = useRef(onRewardGold);
  onRewardGoldRef.current = onRewardGold;
  const getAudioManagerRef = useRef(getAudioManager);
  getAudioManagerRef.current = getAudioManager;
  const isKoRef = useRef(isKo);
  isKoRef.current = isKo;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (adQuota.cooldownSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setAdQuota(getQuestRewardedAdQuotaStatus());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [adQuota.cooldownSecondsLeft]);

  const refreshState = () => {
    setPendingChests(getPendingQuestChests());
    setAdRemoved(isHsGameAdRemoved());
    setOwnedSkins(getOwnedKadanSkins());
    setEquippedSkin(getEquippedKadanSkin());
    setCurrentGold(loadQuestSave()?.gold ?? 0);
  };

  useEffect(() => {
    const onUpdated = () => {
      refreshState();
      onSkinOrPurchaseChangedRef.current?.();
    };
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data && e.data.type === 'SNSHERO_GAME_PAYMENT_COMPLETE') {
        refreshState();
        onSkinOrPurchaseChangedRef.current?.();
        setStep('HOME');
        setStatusMsg({
          ko: '구매가 완료되어 보급품이 즉시 지급되었습니다! [사용] 버튼을 눌러 개봉하세요.',
          en: 'Purchase complete! Supplies added — tap [Use] to open!',
        });
      }
    };
    window.addEventListener('snshero_supply_updated', onUpdated);
    window.addEventListener('storage', onUpdated);
    window.addEventListener('message', onMsg);
    return () => {
      window.removeEventListener('snshero_supply_updated', onUpdated);
      window.removeEventListener('storage', onUpdated);
      window.removeEventListener('message', onMsg);
    };
  }, []);

  const counts = useMemo(() => {
    const c = { bronze: 0, silver: 0, gold: 0 };
    for (const t of pendingChests) c[t] += 1;
    return c;
  }, [pendingChests]);

  const totalChests = pendingChests.length;
  const isKrw = countryCode === 'ko';

  const handleUseChest = (preferredTier?: PaidQuestChestTier) => {
    const tierToOpen =
      preferredTier && counts[preferredTier] > 0
        ? preferredTier
        : counts.gold > 0
          ? 'gold'
          : counts.silver > 0
            ? 'silver'
            : counts.bronze > 0
              ? 'bronze'
              : null;
    if (!tierToOpen) {
      setStatusMsg({
        ko: '보유한 상자가 없습니다. [구매]에서 상자를 보급받을 수 있습니다.',
        en: 'No chests owned. Tap [Buy] to acquire chests.',
      });
      return;
    }
    const consumed = consumePendingQuestChest(tierToOpen);
    if (!consumed) return;
    const diaRoller =
      typeof window !== 'undefined' ? (window as any).__diaRollSupplyChestItems : undefined;
    const diaState = getDiaRpgState();
    const reinc = diaState.profile.reincarnation || 0;
    const fallbackMlvl =
      consumed === 'gold'
        ? Math.max(65, Math.min(99, heroLevel + 15 + reinc * 15))
        : consumed === 'silver'
          ? Math.max(38, Math.min(82, heroLevel + 10 + reinc * 15))
          : Math.max(18, Math.min(60, heroLevel + 5 + reinc * 12));
    const rolled =
      typeof diaRoller === 'function'
        ? diaRoller(consumed, heroLevel)
        : rollDiaSupplyChestDrops(consumed, fallbackMlvl, reinc, diaState.derived.magicFind).map((d) =>
            makeFakeArenaEquipFromD2(d, fallbackMlvl),
          );
    onGrantChestItems?.(rolled);
    setPendingChests(getPendingQuestChests());
    setOpeningSession({ tier: consumed, items: rolled });
    setStep('OPENING');
    setStatusMsg(null);
  };

  const handleStartCheckout = (method: CheckoutPopupMethod) => {
    const popup = openGameCheckoutPopup(selectedPkg, method);
    if (!popup) {
      setStatusMsg({
        ko: '팝업이 차단되었습니다. 브라우저 팝업 허용 후 다시 시도해 주세요.',
        en: 'Popup blocked. Please allow popups and try again.',
      });
      return;
    }
    setStatusMsg({
      ko: '결제 창을 열었습니다. 결제가 완료되면 자동으로 보급품이 지급됩니다.',
      en: 'Checkout window opened. Supplies will be delivered automatically once completed.',
    });
  };

  const handleSelectSkinEquip = (skinId: KadanSkinId) => {
    setEquippedKadanSkin(skinId);
    setEquippedSkin(skinId);
    onSkinOrPurchaseChanged?.();
  };

  const handleStartRewardedGoldAd = () => {
    if (rewardAdPhase !== 'IDLE') return;
    const latestQuota = getQuestRewardedAdQuotaStatus();
    setAdQuota(latestQuota);
    if (latestQuota.remainingToday <= 0 || latestQuota.cooldownSecondsLeft > 0) {
      setStatusMsg({
        ko:
          latestQuota.remainingToday <= 0
            ? '오늘의 보상형 광고 충전 한도를 모두 사용했습니다. 내일 다시 이용하세요.'
            : `광고 재충전 대기 중입니다. ${latestQuota.cooldownSecondsLeft}초 후 다시 시도해 주세요.`,
        en:
          latestQuota.remainingToday <= 0
            ? 'Daily rewarded ad limit reached. Please come back tomorrow.'
            : `Cooldown active. Please wait ${latestQuota.cooldownSecondsLeft}s before trying again.`,
      });
      return;
    }

    setStatusMsg(null);
    setJustClaimedInfo(null);
    setRewardAdPhase('CHECKING');
    setRewardAdActions(null);

    requestQuestRewardedGoldAd({
      getAudioManager: () => getAudioManagerRef.current?.() ?? null,
      onBeforeRewardPrompt: (showAdFn, cancelPrompt) => {
        if (!mountedRef.current) return;
        setRewardAdActions({ showAdFn, cancelPrompt });
        setRewardAdPhase('PROMPT');
      },
      onAdShowing: () => {
        if (!mountedRef.current) return;
        setRewardAdActions(null);
        setRewardAdPhase('SHOWING');
      },
      onRewardGranted: (goldAdded, quota) => {
        const prevGold = loadQuestSave()?.gold ?? 0;
        const msgKo = `보상형 광고 시청 완료! +${goldAdded}G 및 동상자 1개가 즉시 지급되었습니다.`;
        const msgEn = `Rewarded ad completed! +${goldAdded}G & 1 Bronze Chest granted immediately.`;
        grantPendingQuestChest(QUEST_REWARDED_AD_CHEST_TIER);
        onRewardGoldRef.current?.(goldAdded, isKoRef.current ? msgKo : msgEn);
        const savedAfter = loadQuestSave()?.gold;
        const nextGold = typeof savedAfter === 'number' && savedAfter >= prevGold + goldAdded
          ? savedAfter
          : prevGold + goldAdded;
        if (!mountedRef.current) return;
        setRewardAdPhase('IDLE');
        setRewardAdActions(null);
        setAdQuota(quota);
        setPendingChests(getPendingQuestChests());
        setCurrentGold(nextGold);
        setJustClaimedInfo({
          added: goldAdded,
          prevGold,
          nextGold,
          chestTier: QUEST_REWARDED_AD_CHEST_TIER,
        });
        setStatusMsg({
          ko: `${msgKo} (보유 ${prevGold.toLocaleString()}G → ${nextGold.toLocaleString()}G)`,
          en: `${msgEn} (Gold ${prevGold.toLocaleString()}G → ${nextGold.toLocaleString()}G)`,
        });
      },
      onDismissed: () => {
        if (!mountedRef.current) return;
        setRewardAdPhase('IDLE');
        setRewardAdActions(null);
        setStatusMsg({
          ko: '광고를 끝까지 시청하지 않아 골드가 지급되지 않았습니다.',
          en: 'Ad was closed early — no Gold was granted.',
        });
      },
      onUnavailable: (status) => {
        if (!mountedRef.current) return;
        setRewardAdPhase('IDLE');
        setRewardAdActions(null);
        setAdQuota(getQuestRewardedAdQuotaStatus());
        if (status === 'frequencyCapped' || status === 'quota_limit') {
          setStatusMsg({
            ko: status === 'frequencyCapped'
              ? '이전 보상은 이미 지급되었습니다. 잠시 후 다음 광고를 시청할 수 있습니다.'
              : '오늘의 보상형 광고 충전 한도를 모두 사용했습니다. 내일 다시 이용하세요.',
            en: status === 'frequencyCapped'
              ? 'Your previous reward is already credited. Please wait a moment for the next ad.'
              : 'Daily rewarded ad limit reached. Please come back tomorrow.',
          });
        } else if (status === 'adblocker_timeout') {
          setStatusMsg({
            ko: '광고 차단 설정 또는 네트워크 제한으로 보상형 광고를 불러오지 못했습니다.',
            en: 'Rewarded ad blocked by browser settings or unavailable offline.',
          });
        } else {
          setStatusMsg({
            ko: '현재 재생 가능한 H5 보상형 광고 재고가 없습니다. 잠시 후 다시 확인해 주세요.',
            en: 'No H5 Games rewarded ad inventory available right now. Try again shortly.',
          });
        }
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#241c17]/60 p-2.5 sm:p-5 font-mono"
      data-testid="quest-supply-shop-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <QuestOverlayPanel labelledBy={titleId} onDismiss={onClose} className="flex max-w-2xl flex-col">
        <QuestOverlayClose
          onClick={onClose}
          label={isKo ? '닫기' : 'Close'}
          testId="supply-shop-close-btn"
        />

        {/* Parchment Header */}
        <div className="flex min-h-[60px] items-center justify-between gap-2 border-b border-[#ded3c7] px-4 py-3.5 pr-16">
          <div className="flex min-w-0 items-center gap-2">
            <Store className="h-5 w-5 shrink-0 text-[#8c6b22]" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id={titleId} className="text-base font-extrabold sm:text-lg">
                {isKo ? '눈히어로 보급소' : 'SNSHero Supply Depot'}
              </h2>
              <p className="text-[11px] font-bold text-[#524b3e]">
                {step === 'HOME'
                  ? (isKo ? '보유한 보물상자를 개봉하거나 새 보급품을 준비하세요.' : 'Open your owned chests or acquire new supplies.')
                  : step === 'OPENING'
                    ? (isKo ? '상자 개봉 의식 진행 중' : 'Chest Opening Ritual')
                    : step === 'BUY_CATALOG'
                      ? (isKo ? '구매할 보급품을 선택하세요.' : 'Select a supply package.')
                      : step === 'BUY_COUNTRY'
                        ? (isKo ? '1단계 · 결제 국가 / 통화 선택' : 'Step 1 · Select Country / Currency')
                        : (isKo ? '2단계 · 결제 방식 선택' : 'Step 2 · Select Payment Method')}
              </p>
            </div>
          </div>
          {step !== 'HOME' && step !== 'OPENING' && (
            <button
              type="button"
              onClick={() => {
                setStatusMsg(null);
                if (step === 'BUY_METHOD') setStep('BUY_COUNTRY');
                else if (step === 'BUY_COUNTRY') setStep('BUY_CATALOG');
                else setStep('HOME');
              }}
              className={`${overlaySecondary} flex shrink-0 items-center gap-1`}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              {isKo ? '이전' : 'Back'}
            </button>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3.5">
          {statusMsg && (
            <div
              role="status"
              aria-live="polite"
              className="bq-row-active px-3 py-2 text-xs font-bold text-[#231f1a]"
            >
              {isKo ? statusMsg.ko : statusMsg.en}
            </div>
          )}

          {/* ── STEP 0: HOME (NO prices or payment screen shown on entry!) ── */}
          {step === 'HOME' && (
            <div className="space-y-4" data-testid="supply-home-panel">
              {/* Total Owned Chests Summary */}
              <div className="bq-row p-4 text-center">
                <div className="text-xs font-black uppercase tracking-wider text-[#6b6252]">
                  {isKo ? '현재 보유한 보물상자' : 'Owned Treasure Chests'}
                </div>
                <div
                  className="mt-1 text-3xl font-black tabular-nums text-[#231f1a]"
                  data-testid="supply-total-chest-count"
                >
                  {totalChests}
                  <span className="ml-1 text-base font-bold text-[#6b6252]">
                    {isKo ? '개' : 'Chests'}
                  </span>
                </div>

                {/* Per-tier chest breakdown */}
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {(['bronze', 'silver', 'gold'] as PaidQuestChestTier[]).map((tier) => {
                    const cnt = counts[tier];
                    const name =
                      tier === 'bronze'
                        ? (isKo ? '동상자' : 'Bronze')
                        : tier === 'silver'
                          ? (isKo ? '은상자' : 'Silver')
                          : (isKo ? '황금상자' : 'Gold');
                    return (
                      <button
                        key={tier}
                        type="button"
                        disabled={cnt === 0}
                        onClick={() => handleUseChest(tier)}
                        data-testid={`supply-owned-tier-${tier}`}
                        className={`flex flex-col items-center justify-center rounded-sm border p-2.5 transition ${overlayFocus} ${
                          cnt > 0
                            ? 'bq-row-active cursor-pointer hover:brightness-95'
                            : 'border-[#b5ad94] bg-[#d4ceba]/60 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div className="h-12 w-12 flex items-center justify-center">
                          <QuestChestArt tier={tier} size={46} />
                        </div>
                        <div className="mt-1 text-xs font-black text-[#231f1a]">{name}</div>
                        <div className="text-[11px] font-black tabular-nums text-amber-800">
                          x{cnt}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary 2 Actions: [사용] / [구매] */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleUseChest()}
                  disabled={totalChests === 0}
                  data-testid="supply-use-chest-btn"
                  className={`flex min-h-[50px] items-center justify-center gap-2 rounded-sm px-4 py-3 text-sm font-black tabular-nums text-white transition ${overlayFocus} ${
                    totalChests > 0 ? 'bq-btn-red cursor-pointer' : 'bg-[#8d8674] cursor-not-allowed opacity-70'
                  }`}
                >
                  <PackageOpen className="h-5 w-5" aria-hidden="true" />
                  {isKo ? `사용 (${totalChests})` : `Use (${totalChests})`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusMsg(null);
                    setStep('BUY_CATALOG');
                  }}
                  data-testid="supply-buy-btn"
                  className={`bq-btn-stone flex min-h-[50px] cursor-pointer items-center justify-center gap-2 rounded-sm px-4 py-3 text-sm font-black text-[#241c17] ${overlayFocus}`}
                >
                  <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                  {isKo ? '구매' : 'Buy'}
                </button>
              </div>

              {/* Official Google H5 Games Ads (`type: 'reward'`) Opt-In Gold Recharge Card */}
              <div
                data-testid="supply-rewarded-ad-card"
                className="bq-row rounded-sm p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-[#71917a] bg-[#e6efe8] text-[#2f5846]">
                      <PlayCircle className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-black text-[#231f1a] sm:text-sm">
                          {isKo
                            ? `보상형 광고 보고 +${adQuota.goldPerAd}G · 동상자 1개`
                            : `Watch Rewarded Ad: +${adQuota.goldPerAd}G & 1 Bronze Chest`}
                        </span>
                        <span
                          data-testid="supply-rewarded-ad-quota"
                          className="rounded-sm border border-[#71917a] bg-[#e6efe8] px-1.5 py-0.5 text-[10px] font-black tabular-nums text-[#2f5846]"
                        >
                          {isKo
                            ? `오늘 남은 횟수 ${adQuota.remainingToday}/${adQuota.maxDaily}`
                            : `Left Today ${adQuota.remainingToday}/${adQuota.maxDaily}`}
                        </span>
                        <span
                          data-testid="supply-current-gold"
                          className="rounded-sm border border-[#c7b89c] bg-[#f4ecdd] px-1.5 py-0.5 text-[10px] font-black tabular-nums text-[#704c24]"
                        >
                          {isKo
                            ? `보유 ${currentGold.toLocaleString()}G`
                            : `Gold ${currentGold.toLocaleString()}G`}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10.5px] font-bold leading-snug text-[#524b3e]">
                        {isKo
                          ? '공식 보상형 광고 시청 · 동상자(장비 3개·신화 확률) + 골드 전용(현금 환전 불가)'
                          : 'Official Rewarded Ad · Bronze Chest (3 Gear) & Gold only (non-transferable)'}
                      </p>
                      {justClaimedInfo && (
                        <div
                          data-testid="supply-rewarded-ad-claimed-banner"
                          role="status"
                          className="mt-1.5 inline-flex items-center gap-1 rounded-sm border border-[#71917a] bg-[#e6efe8] px-2 py-1 text-[11px] font-black tabular-nums text-[#1f4735]"
                        >
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {isKo
                              ? `+${justClaimedInfo.added}G · 동상자 1개 수령 완료! (${justClaimedInfo.prevGold.toLocaleString()}G → ${justClaimedInfo.nextGold.toLocaleString()}G)`
                              : `+${justClaimedInfo.added}G & 1 Bronze Chest granted! (${justClaimedInfo.prevGold.toLocaleString()}G → ${justClaimedInfo.nextGold.toLocaleString()}G)`}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {rewardAdPhase === 'PROMPT' && rewardAdActions ? (
                    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                      <button
                        type="button"
                        data-testid="supply-rewarded-ad-confirm-btn"
                        onClick={() => rewardAdActions.showAdFn()}
                        className={`bq-btn-emerald flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-3.5 py-2 text-xs font-black text-white sm:flex-initial ${overlayFocus}`}
                      >
                        <PlayCircle className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {isKo
                            ? `지금 광고 재생 (+${adQuota.goldPerAd}G · 동상자)`
                            : `Watch Video (+${adQuota.goldPerAd}G & Chest)`}
                        </span>
                      </button>
                      <button
                        type="button"
                        data-testid="supply-rewarded-ad-cancel-btn"
                        onClick={() => rewardAdActions.cancelPrompt()}
                        className={`${overlaySecondary} min-h-[44px] cursor-pointer px-3 py-2 text-xs font-black`}
                      >
                        {isKo ? '취소' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="supply-rewarded-ad-btn"
                      disabled={
                        rewardAdPhase !== 'IDLE' ||
                        adQuota.remainingToday <= 0 ||
                        adQuota.cooldownSecondsLeft > 0
                      }
                      onClick={handleStartRewardedGoldAd}
                      className={`flex min-h-[46px] w-full shrink-0 items-center justify-center gap-1.5 rounded-sm px-4 py-2 text-xs font-black tabular-nums transition sm:w-auto ${overlayFocus} ${
                        rewardAdPhase === 'IDLE' &&
                        adQuota.remainingToday > 0 &&
                        adQuota.cooldownSecondsLeft === 0
                          ? 'bq-btn-emerald cursor-pointer text-white'
                          : 'cursor-not-allowed border border-[#b5ad94] bg-[#d4ceba]/80 text-[#6b6252]'
                      }`}
                    >
                      <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {rewardAdPhase === 'CHECKING'
                          ? (isKo ? '광고 확인 중...' : 'Checking Ad...')
                          : rewardAdPhase === 'SHOWING'
                            ? (isKo ? '광고 재생 중...' : 'Playing Ad...')
                            : adQuota.remainingToday <= 0
                              ? (isKo ? '오늘 충전 한도 완료' : 'Daily Limit Reached')
                              : adQuota.cooldownSecondsLeft > 0
                                ? (isKo
                                    ? `대기 ${adQuota.cooldownSecondsLeft}초`
                                    : `Cooldown ${adQuota.cooldownSecondsLeft}s`)
                                : (isKo
                                    ? `광고 보고 +${adQuota.goldPerAd}G · 동상자`
                                    : `Watch Ad (+${adQuota.goldPerAd}G & Chest)`)}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 1: /card-grade Chest Opening Stage ── */}
          {step === 'OPENING' && openingSession && (
            <QuestChestOpeningStage
              lang={lang}
              tier={openingSession.tier}
              items={openingSession.items}
              onDone={() => {
                setOpeningSession(null);
                setStep('HOME');
              }}
            />
          )}

          {/* ── STEP 2: BUY_CATALOG (Choose Chest or Skin before Country/Method) ── */}
          {step === 'BUY_CATALOG' && (
            <div className="space-y-3" data-testid="supply-buy-catalog">
              <div
                role="tablist"
                aria-label={isKo ? '보급품 카테고리' : 'Supply categories'}
                className="flex gap-2"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={catalogTab === 'CHESTS'}
                  onClick={() => setCatalogTab('CHESTS')}
                  className={`min-h-[44px] flex-1 rounded-sm border text-xs font-black ${
                    catalogTab === 'CHESTS' ? 'bq-row-active text-[#231f1a]' : 'bq-row text-[#524b3e]'
                  }`}
                >
                  {isKo ? '보물상자' : 'Treasure Chests'}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={catalogTab === 'SKINS'}
                  onClick={() => setCatalogTab('SKINS')}
                  className={`min-h-[44px] flex-1 rounded-sm border text-xs font-black ${
                    catalogTab === 'SKINS' ? 'bq-row-active text-[#231f1a]' : 'bq-row text-[#524b3e]'
                  }`}
                >
                  {isKo ? '스킨 · 광고제거' : 'Skins & Ad-Free'}
                </button>
              </div>

              {catalogTab === 'CHESTS' ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {QUEST_CHEST_PACKAGES.map((pkg) => {
                    const tier: PaidQuestChestTier =
                      pkg.id === 'chest_gold' ? 'gold' : pkg.id === 'chest_silver' ? 'silver' : 'bronze';
                    const isSel = selectedPkg.id === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => {
                          setSelectedPkg(pkg);
                          setStep('BUY_COUNTRY');
                        }}
                        data-testid={`supply-select-pkg-${pkg.id}`}
                        className={`flex flex-col items-center rounded-sm p-3 text-center transition cursor-pointer ${
                          isSel ? 'bq-row-active' : 'bq-row hover:brightness-95'
                        }`}
                      >
                        <QuestChestArt tier={tier} size={52} />
                        <span className="mt-1.5 rounded-sm border border-[#c7b89c] bg-[#f4ecdd] px-1.5 py-0.5 text-[10px] font-extrabold text-[#704c24]">
                          {getPkgBadge(pkg, isKo)}
                        </span>
                        <div className="mt-1 text-sm font-black leading-snug text-[#231f1a]">
                          {getPkgTitle(pkg, isKo)}
                        </div>
                        <div className="mt-0.5 text-[11px] font-bold leading-snug text-[#524b3e]">
                          {getPkgDesc(pkg, isKo)}
                        </div>
                        <div className="mt-2 rounded-sm border border-[#9c7432] bg-[#efe3ce] px-2.5 py-1 text-xs font-black tabular-nums text-[#704c24]">
                          {isKo ? `₩${pkg.priceKrw.toLocaleString()}` : `$${pkg.priceUsd.toFixed(2)}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  {QUEST_SUPPLY_PACKAGES.filter((pkg) => !pkg.questChestTier).map((pkg) => {
                    const isAdPkg = pkg.id === 'ad_removal';
                    const skinId = pkg.id.replace('skin_', '') as KadanSkinId;
                    const owned = isAdPkg ? adRemoved : ownedSkins.includes(skinId);
                    const equipped = !isAdPkg && equippedSkin === skinId;
                    const skinArtUrl =
                      skinId === 'santa'
                        ? getDiaUiVfxUrl('ui_skin_kadan_santa')
                        : skinId === 'alexander'
                          ? getDiaUiVfxUrl('ui_skin_kadan_alexander')
                          : skinId === 'panda'
                            ? getDiaUiVfxUrl('ui_skin_kadan_panda')
                            : '/quest-assets/minigames/slot/sym_kadan.webp?v=2';
                    return (
                      <div key={pkg.id} className="bq-row flex items-center justify-between gap-2.5 p-2.5 sm:p-3">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] p-0.5 shadow-inner">
                          {isAdPkg ? (
                            <img
                              src={getDiaUiVfxUrl('ui_levelup_crown_crest')}
                              alt=""
                              aria-hidden="true"
                              decoding="async"
                              className="h-11 w-11 object-contain"
                            />
                          ) : (
                            <img
                              src={skinArtUrl}
                              alt={getPkgTitle(pkg, isKo)}
                              decoding="async"
                              className="h-13 w-13 object-contain"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-black text-[#231f1a]">
                            {getPkgTitle(pkg, isKo)}
                          </div>
                          <div className="mt-0.5 space-y-0.5 text-[11px] font-bold leading-snug text-[#524b3e]">
                            {getPkgDesc(pkg, isKo)
                              .split(' · ')
                              .filter(Boolean)
                              .map((part, pIdx) => (
                                <div key={pIdx}>{part}</div>
                              ))}
                          </div>
                        </div>
                        {owned ? (
                          isAdPkg ? (
                            <span className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-sm bg-emerald-800 px-2.5 py-1 text-[11px] font-black text-white">
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              {isKo ? '적용됨' : 'Active'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSelectSkinEquip(equipped ? 'default' : skinId)}
                              className="bq-btn-stone min-h-[44px] shrink-0 px-3 py-1 text-xs font-black text-[#241c17]"
                            >
                              {equipped ? (isKo ? '장착중' : 'Equipped') : (isKo ? '장착' : 'Equip')}
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPkg(pkg);
                              setStep('BUY_COUNTRY');
                            }}
                            className={`bq-btn-red min-h-[44px] shrink-0 px-3 py-1 text-xs font-black tabular-nums text-white ${overlayFocus}`}
                          >
                            {isKo ? `₩${pkg.priceKrw.toLocaleString()}` : `$${pkg.priceUsd.toFixed(2)}`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── STEP 3: Country Selection Popup Step ── */}
          {step === 'BUY_COUNTRY' && (
            <div className="space-y-3" data-testid="supply-country-step">
              <div className="bq-row-active p-3">
                <div className="text-xs font-black text-[#524b3e]">
                  {isKo ? '선택한 상품' : 'Selected Package'}
                </div>
                <div className="mt-0.5 text-sm font-black text-[#231f1a]">
                  {getPkgTitle(selectedPkg, isKo)}
                </div>
              </div>

              <div className="text-xs font-black text-[#231f1a] flex items-center gap-1.5">
                <Globe className="h-4 w-4 text-[#8c6b22]" aria-hidden="true" />
                {isKo ? '결제 국가를 선택하세요' : 'Select Your Country / Region'}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CHECKOUT_COUNTRIES.map((c) => {
                  const active = countryCode === c.code;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setCountryCode(c.code);
                        setStep('BUY_METHOD');
                      }}
                      aria-pressed={active}
                      data-testid={`supply-country-${c.code}`}
                      className={`flex min-h-[52px] cursor-pointer items-center justify-between gap-2 rounded-sm border px-3.5 py-2.5 text-left text-xs font-black text-[#231f1a] transition ${
                        active
                          ? 'bq-row-active border-[#8c6b22] bg-[#efe3c6]'
                          : 'bq-row border-[#c7b89c] bg-[#faf4e8] hover:bg-[#f2e8d2]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-black text-[#231f1a]">
                          {c.flag ? `${c.flag} ` : ''}{c.name || c.code.toUpperCase()}
                        </div>
                        {c.subLabel && (
                          <div className="mt-0.5 truncate text-[10px] font-bold text-[#524b3e]">
                            {c.subLabel}
                          </div>
                        )}
                      </div>
                      <span className="shrink-0 rounded-sm border border-[#9c7432] bg-[#efe3ce] px-2 py-0.5 text-[10px] font-black tabular-nums text-[#704c24]">
                        {c.code === 'ko'
                          ? `₩${selectedPkg.priceKrw.toLocaleString()}`
                          : `$${selectedPkg.priceUsd.toFixed(2)}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── STEP 4: Payment Method Selection -> Existing Cash Checkout Gateway ── */}
          {step === 'BUY_METHOD' && (
            <div className="space-y-3" data-testid="supply-method-step">
              <div className="bq-row-active flex items-center justify-between p-3">
                <div>
                  <div className="text-xs font-black text-[#231f1a]">
                    {getPkgTitle(selectedPkg, isKo)}
                  </div>
                  <div className="text-[11px] font-bold text-[#524b3e]">
                    {isKrw ? '대한민국 (KRW)' : 'Global (USD)'}
                  </div>
                </div>
                <div className="text-base font-black tabular-nums text-red-800">
                  {isKrw
                    ? `₩${selectedPkg.priceKrw.toLocaleString()}`
                    : `$${selectedPkg.priceUsd.toFixed(2)}`}
                </div>
              </div>

              <div className="text-xs font-black text-[#231f1a] flex items-center gap-1.5">
                <CreditCard className="h-4 w-4 text-[#8c6b22]" aria-hidden="true" />
                {isKo ? '구매 방식을 선택하면 최종 결제로 연결됩니다.' : 'Select a payment method to proceed to checkout.'}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleStartCheckout('card')}
                  data-testid="supply-pay-card-btn"
                  className="bq-btn-red flex min-h-[48px] cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-xs font-black text-white"
                >
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  {isKo ? '신용 / 체크카드 결제' : 'Credit / Debit Card'}
                </button>
                <button
                  type="button"
                  onClick={() => handleStartCheckout('paypal')}
                  data-testid="supply-pay-paypal-btn"
                  className="bq-btn-stone flex min-h-[48px] cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-xs font-black text-[#241c17]"
                >
                  <Sparkles className="h-4 w-4 text-[#2563eb]" aria-hidden="true" />
                  PayPal
                </button>
                {isKrw && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStartCheckout('kakaopay')}
                      data-testid="supply-pay-kakaopay-btn"
                      className="bq-row-active flex min-h-[48px] cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-xs font-black text-[#231f1a]"
                    >
                      카카오페이 (KakaoPay)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartCheckout('naverpay')}
                      data-testid="supply-pay-naverpay-btn"
                      className="bq-row-active flex min-h-[48px] cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-xs font-black text-[#231f1a]"
                    >
                      네이버페이 (NaverPay)
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </QuestOverlayPanel>
    </div>
  );
};
