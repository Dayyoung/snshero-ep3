import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  CreditCard,
  Globe,
  PackageOpen,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import { QuestChestArt } from './QuestItemArt';
import { QuestChestOpeningStage } from './QuestChestOpeningStage';
import { QuestOverlayClose, QuestOverlayPanel, overlayFocus, overlaySecondary } from './QuestOverlayPanel';
import {
  CHECKOUT_COUNTRIES,
  QUEST_CHEST_PACKAGES,
  QUEST_SUPPLY_PACKAGES,
  consumePendingQuestChest,
  ensureStarterQuestChests,
  getEquippedKadanSkin,
  getOwnedKadanSkins,
  getPendingQuestChests,
  isHsGameAdRemoved,
  openGameCheckoutPopup,
  setEquippedKadanSkin,
  type CheckoutPopupMethod,
  type GameShopPackage,
  type KadanSkinId,
  type PaidQuestChestTier,
} from '../../hearthstone/paymentGateway';
import { rollSupplyChestItems } from '../rpgData';
import type { QuestEquipItem, QuestLang } from '../types';

export interface QuestSupplyShopModalProps {
  lang: QuestLang;
  heroLevel?: number;
  initialStep?: 'HOME' | 'BUY_CATALOG';
  initialCatalogTab?: 'CHESTS' | 'SKINS';
  onClose: () => void;
  onSkinOrPurchaseChanged?: () => void;
  onGrantChestItems?: (items: QuestEquipItem[]) => void;
}

type SupplyViewStep = 'HOME' | 'OPENING' | 'BUY_CATALOG' | 'BUY_COUNTRY' | 'BUY_METHOD';

const getPkgTitle = (pkg: GameShopPackage, isKo: boolean): string =>
  isKo ? pkg.name : pkg.nameEn || pkg.name;

const getPkgDesc = (pkg: GameShopPackage, isKo: boolean): string =>
  isKo
    ? pkg.shortSpec || pkg.description
    : pkg.shortSpecEn || pkg.descriptionEn || pkg.shortSpec;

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
  const onSkinOrPurchaseChangedRef = useRef(onSkinOrPurchaseChanged);
  onSkinOrPurchaseChangedRef.current = onSkinOrPurchaseChanged;

  const refreshState = () => {
    setPendingChests(getPendingQuestChests());
    setAdRemoved(isHsGameAdRemoved());
    setOwnedSkins(getOwnedKadanSkins());
    setEquippedSkin(getEquippedKadanSkin());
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
    const rolled = rollSupplyChestItems(consumed, heroLevel);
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
                  className={`bq-btn-stone flex min-h-[50px] cursor-pointer items-center justify-center gap-2 rounded-sm px-4 py-3 text-sm font-black text-white ${overlayFocus}`}
                >
                  <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                  {isKo ? '구매' : 'Buy'}
                </button>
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
                        <div className="mt-2 rounded-sm bg-[#231e19] px-2.5 py-1 text-xs font-black tabular-nums text-[#f5d042]">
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
                    return (
                      <div key={pkg.id} className="bq-row flex items-center justify-between gap-2 p-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-black text-[#231f1a]">
                            {getPkgTitle(pkg, isKo)}
                          </div>
                          <div className="mt-0.5 text-[11px] font-bold leading-snug text-[#524b3e]">
                            {getPkgDesc(pkg, isKo)}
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
                              className="bq-btn-stone min-h-[44px] shrink-0 px-3 py-1 text-xs font-black text-white"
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
                      <span className="shrink-0 rounded-sm bg-[#231e19] px-2 py-0.5 text-[10px] font-black tabular-nums text-[#f5d042]">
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
                  className="bq-btn-stone flex min-h-[48px] cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-xs font-black text-white"
                >
                  <Sparkles className="h-4 w-4 text-sky-300" aria-hidden="true" />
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
