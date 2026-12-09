import React, { useEffect, useState } from 'react';
import { Check, CreditCard, ShieldCheck, Sparkles, Store, X } from 'lucide-react';
import {
  CHECKOUT_COUNTRIES,
  QUEST_SUPPLY_PACKAGES,
  getEquippedKadanSkin,
  getOwnedKadanSkins,
  isHsGameAdRemoved,
  openGameCheckoutPopup,
  setEquippedKadanSkin,
  type CheckoutPopupMethod,
  type GameShopPackage,
  type KadanSkinId,
} from '../../hearthstone/paymentGateway';
import type { QuestLang } from '../types';

export interface QuestSupplyShopModalProps {
  lang: QuestLang;
  onClose: () => void;
  onSkinOrPurchaseChanged?: () => void;
}

const SKIN_PREVIEW_BADGES: Record<string, { emoji: string; accent: string; subKo: string; subEn: string }> = {
  ad_removal: {
    emoji: '🛡️',
    accent: 'border-emerald-400/70 bg-emerald-950/50 text-emerald-200',
    subKo: '광고 영구 제거',
    subEn: 'No Ads Forever',
  },
  skin_santa: {
    emoji: '🎅',
    accent: 'border-rose-400/70 bg-rose-950/50 text-rose-200',
    subKo: '산타 모자 · 눈꽃 오라',
    subEn: 'Santa Hat · Snow Aura',
  },
  skin_alexander: {
    emoji: '👑',
    accent: 'border-amber-400/70 bg-amber-950/50 text-amber-200',
    subKo: '알렉산더 갑주 · 황금 왕관',
    subEn: 'Alexander Armor · Royal Crown',
  },
  skin_panda: {
    emoji: '🐼',
    accent: 'border-emerald-300/70 bg-teal-950/50 text-teal-100',
    subKo: '팬더 후드 · 대나무 오라',
    subEn: 'Panda Hood · Bamboo Aura',
  },
};

export const QuestSupplyShopModal: React.FC<QuestSupplyShopModalProps> = ({
  lang,
  onClose,
  onSkinOrPurchaseChanged,
}) => {
  const isKo = lang === 'ko';
  const [adRemoved, setAdRemoved] = useState<boolean>(() => isHsGameAdRemoved());
  const [ownedSkins, setOwnedSkins] = useState<string[]>(() => getOwnedKadanSkins());
  const [equippedSkin, setEquippedSkin] = useState<KadanSkinId>(() => getEquippedKadanSkin());
  const [selectedPkg, setSelectedPkg] = useState<GameShopPackage>(QUEST_SUPPLY_PACKAGES[0]);
  const [countryCode, setCountryCode] = useState<string>(() => (isKo ? 'ko' : 'en'));
  const [notice, setNotice] = useState<string | null>(null);

  const refreshState = () => {
    setAdRemoved(isHsGameAdRemoved());
    setOwnedSkins(getOwnedKadanSkins());
    setEquippedSkin(getEquippedKadanSkin());
    onSkinOrPurchaseChanged?.();
  };

  useEffect(() => {
    const onUpdate = () => refreshState();
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data && e.data.type === 'SNSHERO_GAME_PAYMENT_COMPLETE') {
        refreshState();
        setNotice(
          isKo
            ? '결제가 완료되어 즉시 적용되었습니다! (/game · /card 통합 반영)'
            : 'Payment complete and applied immediately! (Synced across /game & /card)',
        );
      }
    };
    window.addEventListener('storage', onUpdate);
    window.addEventListener('snshero_ad_removed_updated', onUpdate);
    window.addEventListener('snshero_supply_updated', onUpdate);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('storage', onUpdate);
      window.removeEventListener('snshero_ad_removed_updated', onUpdate);
      window.removeEventListener('snshero_supply_updated', onUpdate);
      window.removeEventListener('message', onMessage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isKo]);

  const isOwned = (pkg: GameShopPackage): boolean => {
    if (pkg.isAdRemoval) return adRemoved;
    if (pkg.kadanSkinId) return ownedSkins.includes(pkg.kadanSkinId);
    return false;
  };

  const handleEquip = (skinId: KadanSkinId) => {
    setEquippedKadanSkin(skinId);
    refreshState();
    setNotice(
      skinId === 'default'
        ? isKo
          ? '카단 기본 외형으로 변경했습니다.'
          : 'Switched back to Default Kadan appearance.'
        : isKo
          ? '카단 스킨이 필드·타워 외형에 즉시 적용되었습니다!'
          : 'Kadan skin equipped for Field & Tower appearance!',
    );
  };

  const handleCheckout = (method: CheckoutPopupMethod) => {
    if (isOwned(selectedPkg)) return;
    const popup = openGameCheckoutPopup(selectedPkg, method);
    if (!popup) {
      setNotice(
        isKo
          ? '팝업이 차단되었습니다. 브라우저 팝업 허용 후 다시 시도해 주세요.'
          : 'Checkout popup was blocked. Please allow popups and try again.',
      );
      return;
    }
    setNotice(
      isKo
        ? '결제 창을 열었습니다. 완료 즉시 /game과 /card에 자동 적용됩니다.'
        : 'Checkout window opened. Items will unlock across /game & /card upon completion.',
    );
  };

  const activeCountry =
    CHECKOUT_COUNTRIES.find((c) => c.code === countryCode) || CHECKOUT_COUNTRIES[0];
  const isKrw = activeCountry.currency === 'KRW';
  const selectedOwned = isOwned(selectedPkg);

  return (
    <div
      data-testid="quest-supply-shop-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 font-mono sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden border border-amber-400/70 bg-[#14100d] text-[#fdfcfc] shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-amber-500/30 bg-[#1c1510] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Store className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="text-sm font-black text-amber-200 sm:text-base">
                {isKo ? '눈히어로 보급소 (Supply Shop)' : 'SNSHero Supply Shop'}
              </h2>
              <p className="text-[10px] text-amber-100/75">
                {isKo
                  ? '/game · /card 결제 및 보유 내역 100% 통합 공유 · 필드·타워 카단 외형 적용'
                  : '100% synced across /game & /card · Skins apply to Field & Tower Kadan'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="quest-supply-shop-close"
            onClick={onClose}
            aria-label={isKo ? '닫기' : 'Close'}
            className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-white/5 text-stone-200 hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {/* Equipped Skin Quick Bar */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border border-white/15 bg-[#1b1612] px-3 py-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span className="font-bold text-stone-300">
                {isKo ? '현재 카단 외형:' : 'Active Kadan Skin:'}
              </span>
              <span data-testid="supply-active-skin-label" className="font-black text-amber-300">
                {equippedSkin === 'default'
                  ? isKo
                    ? '기본 카단'
                    : 'Default Kadan'
                  : equippedSkin === 'santa'
                    ? isKo
                      ? '🎅 산타 스킨'
                      : '🎅 Santa Skin'
                    : equippedSkin === 'alexander'
                      ? isKo
                        ? '👑 알렉산더 스킨'
                        : '👑 Alexander Skin'
                      : isKo
                        ? '🐼 팬더 스킨'
                        : '🐼 Panda Skin'}
              </span>
            </div>
            {equippedSkin !== 'default' && (
              <button
                type="button"
                data-testid="supply-equip-default-btn"
                onClick={() => handleEquip('default')}
                className="min-h-[36px] rounded-sm border border-stone-600 bg-stone-800 px-2.5 text-[10px] font-bold text-stone-200 hover:bg-stone-700"
              >
                {isKo ? '기본 외형 복귀' : 'Reset to Default'}
              </button>
            )}
          </div>

          {notice && (
            <div
              data-testid="supply-shop-notice"
              className="mb-3 border border-emerald-400/60 bg-emerald-950/75 px-3 py-2 text-xs font-bold text-emerald-200"
            >
              {notice}
            </div>
          )}

          {/* 4 Supply Products Grid */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {QUEST_SUPPLY_PACKAGES.map((pkg) => {
              const owned = isOwned(pkg);
              const isSelected = selectedPkg.id === pkg.id;
              const isEquipped = pkg.kadanSkinId && equippedSkin === pkg.kadanSkinId;
              const meta = SKIN_PREVIEW_BADGES[pkg.id] || SKIN_PREVIEW_BADGES.ad_removal;
              const displayName = isKo ? pkg.name : pkg.nameEn || pkg.name;
              const displayBadge = isKo ? pkg.badge : pkg.badgeEn || pkg.badge;
              const displayDesc = isKo ? pkg.description : pkg.descriptionEn || pkg.description;

              return (
                <div
                  key={pkg.id}
                  data-testid={`supply-item-${pkg.id}`}
                  onClick={() => setSelectedPkg(pkg)}
                  className={`flex cursor-pointer flex-col justify-between border p-3 transition ${
                    isSelected
                      ? 'border-amber-300 bg-[#261d15]'
                      : 'border-stone-700/80 bg-[#1a1511] hover:border-amber-400/50'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border text-xl ${meta.accent}`}
                        >
                          {meta.emoji}
                        </span>
                        <div>
                          <span className="inline-block rounded-sm border border-amber-500/40 bg-amber-950/70 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                            {displayBadge}
                          </span>
                          <h3 className="mt-0.5 text-xs font-black text-amber-100">
                            {displayName}
                          </h3>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-black text-yellow-300 tabular-nums">
                          {isKrw
                            ? `${pkg.priceKrw.toLocaleString()}원`
                            : `$${pkg.priceUsd.toFixed(2)}`}
                        </div>
                        <div className="text-[9px] text-stone-400 tabular-nums">
                          {isKrw
                            ? `$${pkg.priceUsd.toFixed(2)}`
                            : `₩${pkg.priceKrw.toLocaleString()}`}
                        </div>
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-stone-300">
                      {displayDesc}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                    <span className="text-[10px] font-bold text-stone-400">
                      {isKo ? meta.subKo : meta.subEn}
                    </span>
                    {owned ? (
                      pkg.kadanSkinId ? (
                        <button
                          type="button"
                          data-testid={`supply-equip-${pkg.kadanSkinId}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEquip(isEquipped ? 'default' : pkg.kadanSkinId!);
                          }}
                          className={`min-h-[36px] rounded-sm border px-3 text-[11px] font-black ${
                            isEquipped
                              ? 'border-emerald-400 bg-emerald-900/80 text-emerald-100'
                              : 'border-amber-400 bg-amber-800/80 text-amber-100 hover:bg-amber-700'
                          }`}
                        >
                          {isEquipped
                            ? isKo
                              ? '✓ 장착 중'
                              : '✓ Equipped'
                            : isKo
                              ? '장착하기'
                              : 'Equip'}
                        </button>
                      ) : (
                        <span
                          data-testid="supply-ad-removed-owned-badge"
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-sm border border-emerald-400/60 bg-emerald-950/80 px-2.5 text-[11px] font-black text-emerald-200"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {isKo ? '적용 완료' : 'Active'}
                        </span>
                      )
                    ) : (
                      <span className="text-[10px] font-black text-amber-300">
                        {isSelected
                          ? isKo
                            ? '▼ 아래에서 결제'
                            : '▼ Checkout Below'
                          : isKo
                            ? '선택하기'
                            : 'Select'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Checkout Panel */}
          <div className="mt-4 border border-amber-500/40 bg-[#1a140f] p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div>
                <div className="text-[10px] font-bold text-amber-300/80 uppercase">
                  {isKo ? '선택 상품 결제' : 'Selected Item Checkout'}
                </div>
                <div className="text-sm font-black text-amber-100">
                  {isKo ? selectedPkg.name : selectedPkg.nameEn || selectedPkg.name}{' '}
                  <span className="text-yellow-300">
                    ({isKrw ? `${selectedPkg.priceKrw.toLocaleString()}원` : `$${selectedPkg.priceUsd.toFixed(2)}`})
                  </span>
                </div>
              </div>
              <select
                aria-label={isKo ? '결제 국가 선택' : 'Select billing region'}
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="min-h-[40px] rounded-sm border border-stone-600 bg-[#0f0c09] px-2 text-xs font-bold text-amber-100"
              >
                {CHECKOUT_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedOwned ? (
              <div className="mt-3 flex items-center gap-2 border border-emerald-500/40 bg-emerald-950/50 px-3 py-2.5 text-xs font-bold text-emerald-200">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>
                  {isKo
                    ? '이미 보유 중인 상품입니다. (/game 및 /card 양쪽에 영구 적용됨)'
                    : 'You already own this item. (Permanently active on both /game & /card)'}
                </span>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  data-testid="supply-pay-paypal-btn"
                  onClick={() => handleCheckout('paypal')}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-sm border border-sky-400/70 bg-[#0b3a66] px-4 text-xs font-black text-white transition hover:bg-[#104d86]"
                >
                  <span>PayPal</span>
                  <span className="text-sky-200">(${selectedPkg.priceUsd.toFixed(2)})</span>
                </button>
                <button
                  type="button"
                  data-testid="supply-pay-card-btn"
                  onClick={() => handleCheckout('card')}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-sm border border-amber-400/80 bg-[#3a2410] px-4 text-xs font-black text-amber-100 transition hover:bg-[#523316]"
                >
                  <CreditCard className="h-4 w-4 text-amber-300" />
                  <span>
                    {isKo
                      ? `신용/체크카드 (${selectedPkg.priceKrw.toLocaleString()}원)`
                      : `Credit / Debit Card`}
                  </span>
                </button>
                {isKrw && (
                  <>
                    <button
                      type="button"
                      data-testid="supply-pay-kakaopay-btn"
                      onClick={() => handleCheckout('kakaopay')}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-sm border border-yellow-400/70 bg-[#3b3007] px-4 text-xs font-black text-yellow-200 transition hover:bg-[#52430a]"
                    >
                      <span>{isKo ? '카카오페이 결제' : 'KakaoPay'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="supply-pay-naverpay-btn"
                      onClick={() => handleCheckout('naverpay')}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-sm border border-emerald-400/70 bg-[#0a361f] px-4 text-xs font-black text-emerald-200 transition hover:bg-[#0f4d2c]"
                    >
                      <span>{isKo ? '네이버페이 결제' : 'NaverPay'}</span>
                    </button>
                  </>
                )}
              </div>
            )}

            <p className="mt-2.5 text-[10px] leading-relaxed text-stone-400">
              {isKo
                ? '※ 결제는 안전한 전용 팝업 창에서 진행되며, 완료 즉시 /game(액션 RPG)과 /card(카드게임)에 영구 동기화됩니다.'
                : '※ Checkout opens in a secure popup window and unlocks permanently across both /game and /card upon completion.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
