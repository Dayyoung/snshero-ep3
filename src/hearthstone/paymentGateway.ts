/**
 * src/hearthstone/paymentGateway.ts
 *
 * Official Real-Payment Gateway Integration for /game.html (눈히어로 보급소).
 * - 눈히어로 카드 1팩: $1.00 USD (1,500 KRW)
 * - 눈히어로 카드 5팩 묶음: $4.00 USD (5,600 KRW, 20% SAVE)
 * - 광고 영구 제거 패키지: $2.99 USD (4,000 KRW)
 *
 * Popup Checkout Architecture:
 * - Main /game.html screen NEVER navigates away during payment.
 * - External PG (PayPal / PayApp) runs inside a dedicated popup window (`window.open`)
 *   and upon return (`?payapp_success=...`), credits packs to localStorage, notifies
 *   `window.opener` via `postMessage` + storage event, and closes the popup automatically.
 */

import {
  CRYPTO_COINS_CATALOG,
  CRYPTO_QUICK_CHIPS,
  CryptoCoinOption,
  CryptoDepositDetails,
  resolveCryptoDepositDetails,
} from './services/qrCodeSvg';
import { hsStorage } from './storage';
import { SnsCardBackId } from './types';

export { CRYPTO_COINS_CATALOG, CRYPTO_QUICK_CHIPS, resolveCryptoDepositDetails };
export type { CryptoCoinOption, CryptoDepositDetails };

export type CheckoutPopupMethod =
  | 'paypal'
  | 'card'
  | 'kakaopay'
  | 'naverpay'
  | 'applepay';

export type KadanSkinId = 'default' | 'santa' | 'alexander' | 'panda';

export type PaidKadanSkinId = Exclude<KadanSkinId, 'default'>;

export type GameShopPackageId =
  | 'pack_1'
  | 'pack_5'
  | 'ad_removal'
  | 'skin_santa'
  | 'skin_alexander'
  | 'skin_panda'
  | 'chest_bronze'
  | 'chest_silver'
  | 'chest_gold'
  | 'cb_silver'
  | 'cb_gold'
  | 'cb_ocarina'
  | 'cb_vip'
  | 'cb_all_pass';

export interface GameShopPackage {
  id: GameShopPackageId;
  returnParam:
    | 'hs_pack_1'
    | 'hs_pack_5'
    | 'ad_removal'
    | 'hs_skin_santa'
    | 'hs_skin_alexander'
    | 'hs_skin_panda'
    | 'hs_chest_bronze'
    | 'hs_chest_silver'
    | 'hs_chest_gold'
    | 'hs_cb_silver'
    | 'hs_cb_gold'
    | 'hs_cb_ocarina'
    | 'hs_cb_vip'
    | 'hs_cb_all_pass';
  name: string;
  nameEn?: string;
  badge: string;
  badgeEn?: string;
  packs: number;
  priceUsd: number;
  priceKrw: number;
  description: string;
  descriptionEn?: string;
  shortSpec: string;
  shortSpecEn?: string;
  isAdRemoval?: boolean;
  kadanSkinId?: PaidKadanSkinId;
  questChestTier?: 'bronze' | 'silver' | 'gold';
  cardBackId?: SnsCardBackId;
  isAllCardBacks?: boolean;
}

export interface CheckoutCountryOption {
  code: string;
  name: string;
  subLabel: string;
  flag: string;
  currency: 'KRW' | 'USD';
}

export const GAME_SHOP_PACKAGES: GameShopPackage[] = [
  {
    id: 'pack_1',
    returnParam: 'hs_pack_1',
    name: '눈히어로 카드 1팩',
    badge: '1팩 기본',
    packs: 1,
    priceUsd: 1.0,
    priceKrw: 1500,
    description:
      '눈히어로 『카단의 여정』 카드 5장을 소환합니다. 희귀 등급 이상 영웅·주문이 최소 1장 확정 포함됩니다.',
    shortSpec: '카드 5장 구성 · 희귀 등급 이상 1장 100% 보장',
  },
  {
    id: 'pack_5',
    returnParam: 'hs_pack_5',
    name: '눈히어로 카드 5팩 묶음',
    badge: '20% 할인 · 인기',
    packs: 5,
    priceUsd: 4.0,
    priceKrw: 5600,
    description:
      '단품 대비 20% 할인된 가격으로 눈히어로 카드 5팩(총 25장)을 수령해 3장=3배 여정 강화를 빠르게 달성합니다.',
    shortSpec: '총 25장(5팩) 소환 · 20% 할인 특가',
  },
  {
    id: 'ad_removal',
    returnParam: 'ad_removal',
    name: '광고 영구 제거 VIP 패스',
    nameEn: 'Permanent Ad Removal VIP Pass',
    badge: 'VIP 영구 특전',
    badgeEn: 'Permanent VIP',
    packs: 0,
    priceUsd: 2.99,
    priceKrw: 4000,
    description:
      '/game(액션 RPG) 및 /card(카드게임) 모든 화면의 좌우·상단 구글 광고를 영구 제거하고 쾌적한 와이드 화면으로 플레이하세요.',
    descriptionEn:
      'Permanently removes all Google Ads (side wings & top banner) across both /game and /card for a clean, distraction-free screen.',
    shortSpec: '전 화면 광고 영구 제거 · /game & /card 통합 적용',
    shortSpecEn: 'Remove all ads permanently · Shared across /game & /card',
    isAdRemoval: true,
  },
];

export const KADAN_SKIN_PACKAGES: GameShopPackage[] = [
  {
    id: 'skin_santa',
    returnParam: 'hs_skin_santa',
    name: '카단 산타 스킨',
    nameEn: 'Kadan Santa Skin',
    badge: '시즌 한정 스킨',
    badgeEn: 'Festive Skin',
    packs: 0,
    priceUsd: 2.99,
    priceKrw: 3900,
    description:
      '붉은 산타 모자와 눈꽃 망토 오라를 두른 겨울 축제 카단 외형입니다. 필드·타워 전투 카단 캐릭터에 즉시 적용됩니다.',
    descriptionEn:
      'Festive winter Kadan appearance with crimson Santa hat, fur trim, and snowfall aura. Applies to Kadan in Field & Tower.',
    shortSpec: '필드·타워 카단 외형 전용 · /game & /card 보유 연동',
    shortSpecEn: 'Field & Tower Kadan look · Synced with /game & /card',
    kadanSkinId: 'santa',
  },
  {
    id: 'skin_alexander',
    returnParam: 'hs_skin_alexander',
    name: '카단 알렉산더 스킨',
    nameEn: 'Kadan Alexander Skin',
    badge: '전설 기사단장',
    badgeEn: 'Legendary Commander',
    packs: 0,
    priceUsd: 3.99,
    priceKrw: 5200,
    description:
      '붉은 황금 갑주와 왕실 문양 오라를 두른 전설의 기사단장 알렉산더 스타일 카단 외형입니다. 필드·타워 카단에 즉시 적용됩니다.',
    descriptionEn:
      'Royal crimson-gold commander armor & golden crest aura inspired by Aleksandar. Applies to Kadan in Field & Tower.',
    shortSpec: '필드·타워 카단 외형 전용 · /game & /card 보유 연동',
    shortSpecEn: 'Field & Tower Kadan look · Synced with /game & /card',
    kadanSkinId: 'alexander',
  },
  {
    id: 'skin_panda',
    returnParam: 'hs_skin_panda',
    name: '카단 팬더 스킨',
    nameEn: 'Kadan Panda Skin',
    badge: '인기 코스튬',
    badgeEn: 'Fan Favorite',
    packs: 0,
    priceUsd: 2.99,
    priceKrw: 3900,
    description:
      '포근한 흑백 팬더 후드와 대나무 잎 오라를 두른 귀여운 카단 외형입니다. 필드·타워 카단 캐릭터에 즉시 적용됩니다.',
    descriptionEn:
      'Cozy black-and-white Panda hood with round ears and floating bamboo aura. Applies to Kadan in Field & Tower.',
    shortSpec: '필드·타워 카단 외형 전용 · /game & /card 보유 연동',
    shortSpecEn: 'Field & Tower Kadan look · Synced with /game & /card',
    kadanSkinId: 'panda',
  },
];

export const QUEST_CHEST_PACKAGES: GameShopPackage[] = [
  {
    id: 'chest_bronze',
    returnParam: 'hs_chest_bronze',
    name: '동상자 (장비 3개)',
    nameEn: 'Bronze Chest (3 Gear)',
    badge: '입문 보물상자',
    badgeEn: 'Starter Chest',
    packs: 0,
    priceUsd: 1.49,
    priceKrw: 1900,
    description:
      '일반 45% · 마법 35% · 희귀 14% · 전설 5.5% · 신화 0.5% 확률로 고급 장비 3개를 즉시 개봉합니다.',
    descriptionEn:
      'Instantly unbox 3 gear pieces: Common 45% · Magic 35% · Rare 14% · Legendary 5.5% · Mythic 0.5%.',
    shortSpec: '장비 3개 즉시 개봉 · 전설/신화 드랍 찬스',
    shortSpecEn: '3 Gear Unbox · Legendary & Mythic Chance',
    questChestTier: 'bronze',
  },
  {
    id: 'chest_silver',
    returnParam: 'hs_chest_silver',
    name: '은상자 (장비 5개 · 희귀 확정)',
    nameEn: 'Silver Chest (5 Gear · 1+ Rare)',
    badge: '인기 · 희귀 확정',
    badgeEn: 'Popular · Rare+',
    packs: 0,
    priceUsd: 3.99,
    priceKrw: 4900,
    description:
      '희귀 이상 1개 확정! 일반 15% · 마법 35% · 희귀 32% · 전설 15.5% · 신화 2.5% 확률로 장비 5개를 개봉합니다.',
    descriptionEn:
      '1+ Rare guaranteed! Unbox 5 gear pieces: Common 15% · Magic 35% · Rare 32% · Legendary 15.5% · Mythic 2.5%.',
    shortSpec: '장비 5개 · 희귀+ 확정 · 신화 2.5%',
    shortSpecEn: '5 Gear · Guaranteed Rare+ · 2.5% Mythic',
    questChestTier: 'silver',
  },
  {
    id: 'chest_gold',
    returnParam: 'hs_chest_gold',
    name: '황금 상자 (장비 8개 · 전설 확정)',
    nameEn: 'Gold Chest (8 Gear · 1+ Legendary)',
    badge: '최고 인기 · 신화 8%',
    badgeEn: 'BEST · 8% Mythic',
    packs: 0,
    priceUsd: 7.99,
    priceKrw: 9900,
    description:
      '전설 이상 1개 무조건 확정! 일반 제외 · 마법 15% · 희귀 35% · 전설 42% · 신화(사망방지/50%회피/5초은신) 8.0% 확률로 장비 8개를 개봉합니다.',
    descriptionEn:
      '1+ Legendary guaranteed! Zero Commons: Magic 15% · Rare 35% · Legendary 42% · Mythic (Death Prevent / 50% Evade / 5s Stealth) 8.0%.',
    shortSpec: '장비 8개 · 전설 확정 · 신화 8.0% 초대박',
    shortSpecEn: '8 Gear · Guaranteed Legendary · 8% Mythic',
    questChestTier: 'gold',
  },
];

export const QUEST_SUPPLY_PACKAGES: GameShopPackage[] = [
  ...QUEST_CHEST_PACKAGES,
  GAME_SHOP_PACKAGES.find((p) => p.id === 'ad_removal')!,
  ...KADAN_SKIN_PACKAGES,
];

export const CARDBACK_PAID_PACKAGES: GameShopPackage[] = [
  {
    id: 'cb_silver',
    returnParam: 'hs_cb_silver',
    name: '프로스트 실버 카드 뒷면',
    badge: '프리미엄 스킨',
    packs: 0,
    priceUsd: 0.99,
    priceKrw: 1400,
    description: '백은 서리 엠블럼이 빛나는 프로스트 실버 카드 뒷면을 영구 해금 및 장착합니다.',
    shortSpec: '프로스트 실버 카드 뒷면 영구 해금',
    cardBackId: 'silver',
  },
  {
    id: 'cb_gold',
    returnParam: 'hs_cb_gold',
    name: '24K 로얄 골드 카드 뒷면',
    badge: '인기 스킨',
    packs: 0,
    priceUsd: 1.49,
    priceKrw: 1900,
    description: '순금 황실 엠블럼이 새겨진 24K 로얄 골드 카드 뒷면을 영구 해금 및 장착합니다.',
    shortSpec: '24K 로얄 골드 카드 뒷면 영구 해금',
    cardBackId: 'gold',
  },
  {
    id: 'cb_ocarina',
    returnParam: 'hs_cb_ocarina',
    name: '엘윈 눈꽃 성소 카드 뒷면',
    badge: '성소 스페셜',
    packs: 0,
    priceUsd: 1.99,
    priceKrw: 2500,
    description: '빙하 쌍검과 눈꽃 성기사 방패가 각인된 사파이어 카드 뒷면을 영구 해금합니다.',
    shortSpec: '엘윈 눈꽃 성소 카드 뒷면 영구 해금',
    cardBackId: 'ocarina_crest',
  },
  {
    id: 'cb_vip',
    returnParam: 'hs_cb_vip',
    name: '황금 용옥새 VIP 카드 뒷면',
    badge: 'VIP 최상위',
    packs: 0,
    priceUsd: 2.99,
    priceKrw: 3900,
    description: '24K 황금 용문양 옥새와 심홍 루비가 새겨진 최상위 VIP 카드 뒷면을 영구 해금합니다.',
    shortSpec: '황금 용옥새 VIP 카드 뒷면 영구 해금',
    cardBackId: 'bogart_vip',
  },
  {
    id: 'cb_all_pass',
    returnParam: 'hs_cb_all_pass',
    name: '프리미엄 카드 뒷면 4종 올패스 (+2팩)',
    badge: '33% 할인 · 올인원',
    packs: 2,
    priceUsd: 4.99,
    priceKrw: 6500,
    description: '프로스트 실버 · 24K 골드 · 엘윈 눈꽃 성소 · 황금 용옥새 VIP 뒷면 4종 전체 해금 + 보너스 카드팩 2개를 즉시 지급합니다!',
    shortSpec: '프리미엄 카드 뒷면 4종 전체 영구 해금 + 2팩 보너스',
    isAllCardBacks: true,
  },
];

export const CHECKOUT_COUNTRIES: CheckoutCountryOption[] = [
  {
    code: 'ko',
    name: '대한민국 (South Korea)',
    subLabel: '원화(KRW) · 국내 카드 / 카카오페이 / 네이버페이 / PayPal',
    flag: '🇰🇷',
    currency: 'KRW',
  },
  {
    code: 'en',
    name: '미국 · 북미 (United States)',
    subLabel: '달러(USD) · PayPal / 해외 신용카드 / Apple Pay / 암호화폐',
    flag: '🇺🇸',
    currency: 'USD',
  },
  {
    code: 'ja',
    name: '일본 (Japan)',
    subLabel: '글로벌 USD 결제 · PayPal / 해외 카드 / 암호화폐',
    flag: '🇯🇵',
    currency: 'USD',
  },
  {
    code: 'eu',
    name: '유럽 · 영국 (Europe / UK)',
    subLabel: '글로벌 USD 결제 · PayPal / 해외 카드 / 암호화폐',
    flag: '🇪🇺',
    currency: 'USD',
  },
  {
    code: 'global',
    name: '기타 국가 (Global International)',
    subLabel: '글로벌 USD 결제 · PayPal / 해외 카드 / 암호화폐',
    flag: '🌏',
    currency: 'USD',
  },
];

import { isPortalNoAdsEnvironment } from './portalBridge';

export const POPUP_PAYMENT_EVENT_KEY = 'hero_hs_last_popup_payment';
export const HS_AD_REMOVED_KEY = 'hero_hs_ad_removed';
export const KADAN_OWNED_SKINS_KEY = 'snshero_owned_kadan_skins';
export const KADAN_EQUIPPED_SKIN_KEY = 'snshero_equipped_kadan_skin';

export function getOwnedKadanSkins(): PaidKadanSkinId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(KADAN_OWNED_SKINS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is PaidKadanSkinId => id === 'santa' || id === 'alexander' || id === 'panda',
    );
  } catch {
    return [];
  }
}

export function isKadanSkinOwned(skinId: PaidKadanSkinId): boolean {
  return getOwnedKadanSkins().includes(skinId);
}

export function getEquippedKadanSkin(): KadanSkinId {
  if (typeof window === 'undefined') return 'default';
  try {
    const raw = localStorage.getItem(KADAN_EQUIPPED_SKIN_KEY);
    if (raw === 'santa' || raw === 'alexander' || raw === 'panda') {
      if (isKadanSkinOwned(raw)) return raw;
    }
    return 'default';
  } catch {
    return 'default';
  }
}

export function setEquippedKadanSkin(skinId: KadanSkinId): void {
  if (typeof window === 'undefined') return;
  try {
    if (skinId !== 'default' && !isKadanSkinOwned(skinId)) return;
    localStorage.setItem(KADAN_EQUIPPED_SKIN_KEY, skinId);
    window.dispatchEvent(new Event('snshero_supply_updated'));
  } catch {
    // ignore storage errors
  }
}

export function unlockAndEquipKadanSkin(skinId: PaidKadanSkinId): void {
  if (typeof window === 'undefined') return;
  try {
    const owned = new Set<PaidKadanSkinId>(getOwnedKadanSkins());
    owned.add(skinId);
    localStorage.setItem(KADAN_OWNED_SKINS_KEY, JSON.stringify(Array.from(owned)));
    localStorage.setItem(KADAN_EQUIPPED_SKIN_KEY, skinId);
    window.dispatchEvent(new Event('snshero_supply_updated'));
  } catch {
    // ignore storage errors
  }
}

export function grantAdRemovalPermanent(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(HS_AD_REMOVED_KEY, 'true');
    localStorage.setItem('hero_ad_removed', 'true');
    window.dispatchEvent(new Event('snshero_ad_removed_updated'));
    window.dispatchEvent(new Event('snshero_supply_updated'));
  } catch {
    // ignore storage errors
  }
}

export function isHsGameAdRemoved(): boolean {
  if (typeof window === 'undefined') return false;
  if (isPortalNoAdsEnvironment()) return true;
  try {
    return (
      localStorage.getItem(HS_AD_REMOVED_KEY) === 'true' ||
      localStorage.getItem('hero_ad_removed') === 'true'
    );
  } catch {
    return false;
  }
}

const PAYAPP_SCRIPT_ID = 'payapp-lite-script';
const PAYAPP_SCRIPT_URL = 'https://lite.payapp.kr/public/api/v2/payapp-lite.js';
const PAYAPP_USERID = 'dryudryu';
const PAYAPP_SHOPNAME = 'Applet Store';
const PAYPAL_BUSINESS = 'dryudryu@gmail.com';

const QUEST_PENDING_CHESTS_KEY = 'snshero_quest_pending_chests_v1';
const QUEST_STARTER_CHESTS_GRANTED_KEY = 'snshero_quest_starter_chests_v1';

export type PaidQuestChestTier = 'bronze' | 'silver' | 'gold';

/** First-time players automatically receive 3 free Bronze Chests to experience chest opening immediately. */
export function ensureStarterQuestChests(): PaidQuestChestTier[] {
  if (typeof window === 'undefined') return [];
  try {
    if (!localStorage.getItem(QUEST_STARTER_CHESTS_GRANTED_KEY)) {
      localStorage.setItem(QUEST_STARTER_CHESTS_GRANTED_KEY, '1');
      const cur = getPendingQuestChests();
      const next: PaidQuestChestTier[] = [...cur, 'bronze', 'bronze', 'bronze'];
      localStorage.setItem(QUEST_PENDING_CHESTS_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event('snshero_supply_updated'));
      return next;
    }
  } catch {
    // ignore storage errors
  }
  return getPendingQuestChests();
}

export function getPendingQuestChests(): PaidQuestChestTier[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(QUEST_PENDING_CHESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is PaidQuestChestTier => v === 'bronze' || v === 'silver' || v === 'gold');
  } catch {
    return [];
  }
}

export function grantPendingQuestChest(tier: PaidQuestChestTier): void {
  if (typeof window === 'undefined') return;
  try {
    const cur = getPendingQuestChests();
    cur.push(tier);
    localStorage.setItem(QUEST_PENDING_CHESTS_KEY, JSON.stringify(cur));
    window.dispatchEvent(new Event('snshero_supply_updated'));
  } catch {
    // ignore storage errors
  }
}

export function consumePendingQuestChest(tier?: PaidQuestChestTier): PaidQuestChestTier | null {
  if (typeof window === 'undefined') return null;
  try {
    const cur = getPendingQuestChests();
    if (cur.length === 0) return null;
    const idx = tier ? cur.indexOf(tier) : 0;
    if (idx < 0) return null;
    const [picked] = cur.splice(idx, 1);
    localStorage.setItem(QUEST_PENDING_CHESTS_KEY, JSON.stringify(cur));
    window.dispatchEvent(new Event('snshero_supply_updated'));
    return picked;
  } catch {
    return null;
  }
}

export function getShopPackageById(id: string | null): GameShopPackage {
  const all = [...GAME_SHOP_PACKAGES, ...QUEST_CHEST_PACKAGES, ...KADAN_SKIN_PACKAGES, ...CARDBACK_PAID_PACKAGES];
  return all.find((p) => p.id === id) || GAME_SHOP_PACKAGES[0];
}

export function loadPayAppSdk(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if ((window as unknown as { PayApp?: unknown }).PayApp) return Promise.resolve(true);

  return new Promise((resolve) => {
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok);
    };
    const timer = window.setTimeout(() => {
      done(Boolean((window as unknown as { PayApp?: unknown }).PayApp));
    }, 6000);

    let script = document.getElementById(PAYAPP_SCRIPT_ID) as HTMLScriptElement | null;
    if (script) {
      if ((window as unknown as { PayApp?: unknown }).PayApp) {
        done(true);
      } else {
        script.addEventListener('load', () => done(true), { once: true });
        script.addEventListener('error', () => done(false), { once: true });
      }
      return;
    }

    script = document.createElement('script');
    script.id = PAYAPP_SCRIPT_ID;
    script.src = PAYAPP_SCRIPT_URL;
    script.async = true;
    script.onload = () => done(true);
    script.onerror = () => done(false);
    document.body.appendChild(script);
  });
}

function buildReturnUrl(returnParam: string, fromPopup = false): string {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('payapp_success', returnParam);
  if (fromPopup) {
    url.searchParams.set('from_popup', '1');
  }
  return url.toString();
}

export function buildPayPalCheckoutUrl(pkg: GameShopPackage, fromPopup = true): string {
  const returnUrl = encodeURIComponent(buildReturnUrl(pkg.returnParam, fromPopup));
  return (
    `https://www.paypal.com/cgi-bin/webscr?cmd=_xclick` +
    `&business=${encodeURIComponent(PAYPAL_BUSINESS)}` +
    `&item_name=${encodeURIComponent(pkg.name)}` +
    `&amount=${pkg.priceUsd.toFixed(2)}` +
    `&currency_code=USD` +
    `&return=${returnUrl}`
  );
}

/**
 * Opens a dedicated popup window so the main `/game.html` screen NEVER navigates away!
 */
export function openGameCheckoutPopup(
  pkg: GameShopPackage,
  method: CheckoutPopupMethod,
): Window | null {
  if (typeof window === 'undefined') return null;

  const w = 540;
  const h = 740;
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - w) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - h) / 2));
  const features = `width=${w},height=${h},left=${left},top=${top},menubar=no,toolbar=no,location=yes,status=no,resizable=yes,scrollbars=yes`;

  if (method === 'paypal') {
    const paypalUrl = buildPayPalCheckoutUrl(pkg, true);
    return window.open(paypalUrl, 'snshero_checkout_popup', features);
  }

  const bridgeUrl = new URL(window.location.origin + window.location.pathname);
  bridgeUrl.searchParams.set('pay_popup_bridge', '1');
  bridgeUrl.searchParams.set('pkg', pkg.id);
  bridgeUrl.searchParams.set('method', method);
  return window.open(bridgeUrl.toString(), 'snshero_checkout_popup', features);
}

export function getPaymentPopupBridgeParams(): {
  isBridge: boolean;
  pkg: GameShopPackage;
  method: CheckoutPopupMethod;
} {
  if (typeof window === 'undefined') {
    return { isBridge: false, pkg: GAME_SHOP_PACKAGES[0], method: 'card' };
  }
  const sp = new URLSearchParams(window.location.search);
  const isBridge = sp.get('pay_popup_bridge') === '1';
  const pkg = getShopPackageById(sp.get('pkg'));
  const rawMethod = sp.get('method') as CheckoutPopupMethod | null;
  const validMethods: CheckoutPopupMethod[] = [
    'paypal',
    'card',
    'kakaopay',
    'naverpay',
    'applepay',
  ];
  const method: CheckoutPopupMethod =
    rawMethod && validMethods.includes(rawMethod) ? rawMethod : 'card';
  return { isBridge, pkg, method };
}

function submitPayAppFormDirectly(params: Record<string, string>): boolean {
  try {
    const form = document.createElement('form');
    form.method = 'post';
    form.action = 'https://lite.payapp.kr/pay';
    form.target = '_self';
    form.style.display = 'none';
    for (const [key, value] of Object.entries(params)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = key;
      input.value = value;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
    return true;
  } catch {
    return false;
  }
}

/**
 * Called ONLY inside the popup window (`?pay_popup_bridge=1`) to invoke PayApp or PayPal.
 * Always targets `_self` so PayApp renders directly inside the 540x740 checkout popup
 * instead of spawning a blocked / 100x100 secondary popup (`PayAppWindow`).
 */
export async function launchPayAppCheckoutInCurrentWindow(
  pkg: GameShopPackage,
  method: 'card' | 'kakaopay' | 'naverpay' | 'applepay',
): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  const returnUrl = buildReturnUrl(pkg.returnParam, true);
  const payParams: Record<string, string> = {
    userid: PAYAPP_USERID,
    shopname: PAYAPP_SHOPNAME,
    goodname: pkg.name,
    price: String(Math.max(100, Math.round(pkg.priceKrw))),
    recvphone: '01000000000',
    smsuse: 'n',
    redirectpay: '1',
    skip_agree: 'y',
    skip_cstpage: 'y',
    openpaytype: method,
    returnurl: returnUrl,
  };

  await loadPayAppSdk();
  const win = window as unknown as {
    PayApp?: {
      setDefault: (k: string, v: string) => void;
      setParam: (k: string, v: string) => void;
      setTarget?: (target: string) => void;
      payrequest: () => void;
    };
  };

  if (!win.PayApp) {
    return submitPayAppFormDirectly(payParams);
  }

  try {
    win.PayApp.setDefault('userid', payParams.userid);
    win.PayApp.setDefault('shopname', payParams.shopname);
    win.PayApp.setParam('goodname', payParams.goodname);
    win.PayApp.setParam('price', payParams.price);
    win.PayApp.setParam('recvphone', payParams.recvphone);
    win.PayApp.setParam('smsuse', payParams.smsuse);
    win.PayApp.setParam('redirectpay', payParams.redirectpay);
    win.PayApp.setParam('skip_agree', payParams.skip_agree);
    win.PayApp.setParam('skip_cstpage', payParams.skip_cstpage);
    win.PayApp.setParam('openpaytype', payParams.openpaytype);
    win.PayApp.setParam('returnurl', payParams.returnurl);
    // Critical: render PayApp inside this popup window itself instead of opening a nested 100x100 popup
    if (typeof win.PayApp.setTarget === 'function') {
      win.PayApp.setTarget('_self');
    } else {
      return submitPayAppFormDirectly(payParams);
    }
    win.PayApp.payrequest();
    return true;
  } catch {
    return submitPayAppFormDirectly(payParams);
  }
}

export interface GamePaymentReturnResult {
  handled: boolean;
  closedPopup?: boolean;
  packsGranted?: number;
  isAdRemoval?: boolean;
  label?: string;
}

export function checkAndProcessGamePaymentReturn(): GamePaymentReturnResult {
  if (typeof window === 'undefined') return { handled: false };

  const searchParams = new URLSearchParams(window.location.search);
  let successVal = searchParams.get('payapp_success');

  if (!successVal && window.location.hash.includes('payapp_success=')) {
    const qIdx = window.location.hash.indexOf('?');
    if (qIdx !== -1) {
      const hashParams = new URLSearchParams(window.location.hash.slice(qIdx + 1));
      successVal = hashParams.get('payapp_success');
    }
  }

  if (!successVal) return { handled: false };

  let result: GamePaymentReturnResult = { handled: false };

  if (successVal === 'hs_pack_1') {
    hsStorage.grantPacks(1);
    result = {
      handled: true,
      packsGranted: 1,
      label: '눈히어로 카드 1팩 ($1.00)',
    };
  } else if (successVal === 'hs_pack_5') {
    hsStorage.grantPacks(5);
    result = {
      handled: true,
      packsGranted: 5,
      label: '눈히어로 카드 5팩 묶음 ($4.00)',
    };
  } else if (successVal === 'ad_removal') {
    grantAdRemovalPermanent();
    result = {
      handled: true,
      isAdRemoval: true,
      label: '광고 영구 제거 패키지 ($2.99)',
    };
  } else if (successVal === 'hs_skin_santa') {
    unlockAndEquipKadanSkin('santa');
    result = {
      handled: true,
      label: '카단 산타 스킨 ($2.99)',
    };
  } else if (successVal === 'hs_skin_alexander') {
    unlockAndEquipKadanSkin('alexander');
    result = {
      handled: true,
      label: '카단 알렉산더 스킨 ($3.99)',
    };
  } else if (successVal === 'hs_skin_panda') {
    unlockAndEquipKadanSkin('panda');
    result = {
      handled: true,
      label: '카단 팬더 스킨 ($2.99)',
    };
  } else if (successVal === 'hs_chest_bronze') {
    grantPendingQuestChest('bronze');
    result = {
      handled: true,
      label: '동상자 (장비 3개 · $1.49)',
    };
  } else if (successVal === 'hs_chest_silver') {
    grantPendingQuestChest('silver');
    result = {
      handled: true,
      label: '은상자 (장비 5개 · 희귀 확정 · $3.99)',
    };
  } else if (successVal === 'hs_chest_gold') {
    grantPendingQuestChest('gold');
    result = {
      handled: true,
      label: '황금 상자 (장비 8개 · 전설 확정 · $7.99)',
    };
  } else if (successVal === 'hs_cb_silver') {
    hsStorage.unlockAndEquipCardBack('silver');
    result = {
      handled: true,
      label: '프로스트 실버 카드 뒷면 ($0.99)',
    };
  } else if (successVal === 'hs_cb_gold') {
    hsStorage.unlockAndEquipCardBack('gold');
    result = {
      handled: true,
      label: '24K 로얄 골드 카드 뒷면 ($1.49)',
    };
  } else if (successVal === 'hs_cb_ocarina') {
    hsStorage.unlockAndEquipCardBack('ocarina_crest');
    result = {
      handled: true,
      label: '엘윈 눈꽃 성소 카드 뒷면 ($1.99)',
    };
  } else if (successVal === 'hs_cb_vip') {
    hsStorage.unlockAndEquipCardBack('bogart_vip');
    result = {
      handled: true,
      label: '황금 용옥새 VIP 카드 뒷면 ($2.99)',
    };
  } else if (successVal === 'hs_cb_all_pass') {
    hsStorage.unlockAllCardBacks(2);
    result = {
      handled: true,
      packsGranted: 2,
      label: '프리미엄 카드 뒷면 4종 올패스 + 보너스 2팩 ($4.99)',
    };
  }

  if (result.handled) {
    try {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('payapp_success');
      cleanUrl.searchParams.delete('from_popup');
      if (cleanUrl.hash.includes('payapp_success=')) {
        cleanUrl.hash = cleanUrl.hash.split('?')[0];
      }
      window.history.replaceState({}, '', cleanUrl.toString());
    } catch {
      // ignore URL cleanup error
    }

    // If this return happened inside the payment popup window, notify main opener & close popup!
    const hasOpener = Boolean(window.opener && !window.opener.closed);
    if (hasOpener) {
      try {
        localStorage.setItem(
          POPUP_PAYMENT_EVENT_KEY,
          JSON.stringify({ ...result, ts: Date.now() }),
        );
      } catch {
        // ignore storage error
      }
      try {
        window.opener.postMessage(
          { type: 'SNSHERO_GAME_PAYMENT_COMPLETE', result },
          window.location.origin,
        );
      } catch {
        // ignore postMessage error
      }
      result.closedPopup = true;
      window.setTimeout(() => {
        try {
          window.close();
        } catch {
          // ignore
        }
      }, 300);
    }
  }

  return result;
}
