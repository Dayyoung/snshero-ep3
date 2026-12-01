import { FloorDef, HeroId } from '../types';

export interface CachedSprite {
  img: CanvasImageSource;
  width: number;
  height: number;
}

const urlCache = new Map<string, CachedSprite>();
const inflight = new Map<string, Promise<CachedSprite | null>>();
let warmedHero: HeroId | null = null;
let warmedIdle = false;

export function detectMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768 || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
}

const TILE_URLS: Record<string, string> = {
  tile_crypt: '/tower-assets/tiles/BackgroundTileA.webp',
  tile_inferno: '/tower-assets/tiles/BackgroundTileB.webp',
  tile_swamp: '/tower-assets/tiles/BackgroundTileC.webp',
  tile_nightmare: '/tower-assets/tiles/BackgroundTileD.webp',
  tile_frost: '/tower-assets/tiles/BackgroundTileE.webp',
  tile_storm: '/tower-assets/tiles/BackgroundTileF.webp',
  tile_chaos: '/tower-assets/tiles/BackgroundTileG.webp',
};

const CORE_VFX_URLS: Record<string, string> = {
  cracked_stone: '/tower-assets/tiles/CrackedStoneA.webp',
  magic_circle: '/tower-assets/vfx/FX_MagicCircle.webp',
  axe_attack: '/tower-assets/vfx/AxeAttack.webp',
  fire_tex: '/tower-assets/vfx/Fire.webp',
  fire_wave: '/tower-assets/vfx/FireWave.webp',
  frost_nova: '/tower-assets/vfx/FrostNova.webp',
  ice_bomb: '/tower-assets/vfx/IceBomb.webp',
  ice_beam: '/tower-assets/vfx/IceBeam.webp',
  thunder_strike: '/tower-assets/vfx/ThunderStrike.webp',
  lightning_wave: '/tower-assets/vfx/LightningWave.webp',
  chain_lightning: '/tower-assets/vfx/ChainLightning.webp',
  holy_light: '/tower-assets/vfx/HolyLight.webp',
  beam_cross: '/tower-assets/vfx/BeamCross.webp',
  cross_light: '/tower-assets/vfx/CrossLight.webp',
  rage_light: '/tower-assets/vfx/RageLight.webp',
  dead_swamp: '/tower-assets/vfx/DeadSwamp2.webp',
  blizzard_ground: '/tower-assets/vfx/BlizzardGround.webp',
  rage_rock: '/tower-assets/vfx/RageRock.webp',
  arcane_explosion: '/tower-assets/vfx/ArcaneExplosion.webp',
  lightning_ball: '/tower-assets/vfx/LightningBallBig.webp',
  poison_proj: '/tower-assets/vfx/PoisonProjectile.webp',
  boss_spear: '/tower-assets/vfx/Boss_LightningSpear.webp',
  blood_spark: '/tower-assets/vfx/BloodSpark.webp',
  appear_smoke: '/tower-assets/vfx/AppearSmoke.webp',
  dagger_vfx: '/tower-assets/vfx/Dagger.webp',
  enemy_curse: '/tower-assets/vfx/CurseProjectile.webp',
  enemy_poison_needle: '/tower-assets/vfx/PoisonNeedle.webp',
  enemy_poison_spit: '/tower-assets/vfx/PoisonSpitting.webp',
  enemy_fireball: '/tower-assets/vfx/FireBallM.webp',
  enemy_ice_bullet: '/tower-assets/vfx/IceBullet.webp',
  enemy_ice_boss: '/tower-assets/vfx/IceBossBall.webp',
  enemy_spear: '/tower-assets/vfx/AttackSpear.webp',
  enemy_bone: '/tower-assets/vfx/BonePiece.webp',
  enemy_skull: '/tower-assets/vfx/SkullCurse_0.webp',
  enemy_light_ball: '/tower-assets/vfx/LightBall.webp',
  hammer_icon: '/tower-assets/icons/skills/UI_Hammer.webp',
  shuriken_icon: '/tower-assets/icons/skills/UI_Shuriken.webp',
  phoenix_icon: '/tower-assets/icons/skills/UI_Phoenix.webp',
  reaper_icon: '/tower-assets/icons/skills/UI_Reaper.webp',
  phoenix_body: '/tower-assets/vfx/PhoenixBody.webp',
  phoenix_wing_front: '/tower-assets/vfx/PhoenixWingFront.webp',
  phoenix_wing_back: '/tower-assets/vfx/PhoenixWingBack.webp',
  skill_hammer: '/tower-assets/vfx/Hammer.webp',
  skill_shuriken: '/tower-assets/vfx/Shuriken.webp',
  skill_meteor: '/tower-assets/vfx/Meteor.webp',
  skill_fire_floor: '/tower-assets/vfx/FireFloor.webp',
  skill_fireball: '/tower-assets/vfx/FireBall.webp',
  skill_shot_flame: '/tower-assets/vfx/ShotFlame.webp',
  skill_ice_arrow: '/tower-assets/vfx/IceArrow.webp',
  skill_icicle: '/tower-assets/vfx/Icicle.webp',
  skill_ice_ball: '/tower-assets/vfx/IceBall.webp',
  skill_sickle_dark: '/tower-assets/vfx/SickleDark.webp',
  totem_pole: '/tower-assets/ui/TotemPole.webp',
  drop_light: '/tower-assets/vfx/DropItemLight_512_0.webp',
  drop_pillar_gold: '/tower-assets/ui/DropItem.webp',
  drop_pillar_purple: '/tower-assets/ui/DropItemPurple.webp',
  exp_small: '/tower-assets/ui/ExpSmall.webp',
  exp_medium: '/tower-assets/ui/ExpMedium.webp',
  exp_large: '/tower-assets/ui/ExpLarge.webp',
  gold_small: '/tower-assets/ui/GoldInGame.webp',
  gold_large: '/tower-assets/ui/GoldLarge.webp',
  potion_drop: '/tower-assets/ui/Bottle.webp',
  heal_cross: '/tower-assets/ui/HealCross_0.webp',
  rune_drop: '/tower-assets/ui/RuneDrop.webp',
  drop_weapon: '/tower-assets/ui/DropItem_Weapon.webp',
  drop_armor: '/tower-assets/ui/DropItem_Armor.webp',
  drop_helmet: '/tower-assets/ui/DropItem_Helmet.webp',
  drop_gloves: '/tower-assets/ui/DropItem_Gloves.webp',
  drop_boots: '/tower-assets/ui/DropItem_Boots.webp',
  drop_ring: '/tower-assets/ui/DropItem_Ring.webp',
  drop_amulet: '/tower-assets/ui/DropItem_Necklace.webp',
  drop_offhand: '/tower-assets/ui/DropItem_Cloak.webp',
  drop_generic: '/tower-assets/ui/DropItem_Belt.webp',
};

const MONSTER_URLS: Record<string, string> = {
  mon_101_Elite: '/tower-assets/monsters/mon_101_Elite.webp',
  mon_101_Elite_sheet: '/tower-assets/monsters/mon_101_Elite_sheet.webp',
  mon_102: '/tower-assets/monsters/mon_102.webp',
  mon_102_sheet: '/tower-assets/monsters/mon_102_sheet.webp',
  mon_104: '/tower-assets/monsters/mon_104.webp',
  mon_104_sheet: '/tower-assets/monsters/mon_104_sheet.webp',
  mon_202: '/tower-assets/monsters/mon_202.webp',
  mon_202_sheet: '/tower-assets/monsters/mon_202_sheet.webp',
  mon_301_Elite: '/tower-assets/monsters/mon_301_Elite.webp',
  mon_301_Elite_sheet: '/tower-assets/monsters/mon_301_Elite_sheet.webp',
  mon_302: '/tower-assets/monsters/mon_302.webp',
  mon_302_sheet: '/tower-assets/monsters/mon_302_sheet.webp',
  mon_304: '/tower-assets/monsters/mon_304.webp',
  mon_304_sheet: '/tower-assets/monsters/mon_304_sheet.webp',
  mon_306: '/tower-assets/monsters/mon_306.webp',
  mon_306_sheet: '/tower-assets/monsters/mon_306_sheet.webp',
  mon_308: '/tower-assets/monsters/mon_308.webp',
  mon_308_sheet: '/tower-assets/monsters/mon_308_sheet.webp',
  mon_310: '/tower-assets/monsters/mon_310.webp',
  mon_310_sheet: '/tower-assets/monsters/mon_310_sheet.webp',
  mon_314: '/tower-assets/monsters/mon_314.webp',
  mon_314_sheet: '/tower-assets/monsters/mon_314_sheet.webp',
  mon_317: '/tower-assets/monsters/mon_317.webp',
  mon_317_sheet: '/tower-assets/monsters/mon_317_sheet.webp',
  mon_318: '/tower-assets/monsters/mon_318.webp',
  mon_318_sheet: '/tower-assets/monsters/mon_318_sheet.webp',
  mon_401: '/tower-assets/monsters/mon_401.webp',
  mon_401_sheet: '/tower-assets/monsters/mon_401_sheet.webp',
  mon_402: '/tower-assets/monsters/mon_402.webp',
  mon_402_sheet: '/tower-assets/monsters/mon_402_sheet.webp',
  mon_404: '/tower-assets/monsters/mon_404.webp',
  mon_404_sheet: '/tower-assets/monsters/mon_404_sheet.webp',
  mon_406: '/tower-assets/monsters/mon_406.webp',
  mon_406_sheet: '/tower-assets/monsters/mon_406_sheet.webp',
  mon_501_Elite: '/tower-assets/monsters/mon_501_Elite.webp',
  mon_501_Elite_sheet: '/tower-assets/monsters/mon_501_Elite_sheet.webp',
  mon_502: '/tower-assets/monsters/mon_502.webp',
  mon_502_sheet: '/tower-assets/monsters/mon_502_sheet.webp',
  mon_602: '/tower-assets/monsters/mon_602.webp',
  mon_602_sheet: '/tower-assets/monsters/mon_602_sheet.webp',
  mon_702: '/tower-assets/monsters/mon_702.webp',
  mon_702_sheet: '/tower-assets/monsters/mon_702_sheet.webp',
  mon_801_Elite: '/tower-assets/monsters/mon_801_Elite.webp',
  mon_801_Elite_sheet: '/tower-assets/monsters/mon_801_Elite_sheet.webp',
  mon_802: '/tower-assets/monsters/mon_802.webp',
  mon_802_sheet: '/tower-assets/monsters/mon_802_sheet.webp',
  mon_902: '/tower-assets/monsters/mon_902.webp',
  mon_902_sheet: '/tower-assets/monsters/mon_902_sheet.webp',
};

function getHeroUrls(heroId: HeroId): Record<string, string> {
  return {
    hero_full: `/tower-assets/characters/hero_${heroId}.webp`,
    hero_sheet: `/tower-assets/characters/hero_${heroId}_sheet.webp`,
    hero_body: `/tower-assets/heroes/${heroId}_body.webp`,
    hero_helmet: `/tower-assets/heroes/${heroId}_helmet.webp`,
    ...(heroId !== 'brawler' ? { hero_weapon: `/tower-assets/heroes/${heroId}_weapon.webp` } : {}),
  };
}

function getBossUrls(bossId?: string): Record<string, string> {
  if (!bossId) return {};
  const spriteKey = `boss_${bossId}`;
  return {
    [spriteKey]: `/tower-assets/monsters/${spriteKey}.webp`,
    [`${spriteKey}_sheet`]: `/tower-assets/monsters/${spriteKey}_sheet.webp`,
  };
}

function loadAndDecodeUrl(key: string, src: string, isMobile: boolean): Promise<CachedSprite | null> {
  const existing = urlCache.get(src);
  if (existing) return Promise.resolve(existing);

  const pending = inflight.get(src);
  if (pending) return pending;

  const p = new Promise<CachedSprite | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode().catch(() => {});
        }
        const nw = img.naturalWidth;
        const nh = img.naturalHeight;
        if (nw <= 0 || nh <= 0) {
          resolve(null);
          return;
        }
        // On mobile, downscale oversized 9-frame monster/boss sheets to 112px height (keeping width divisible by 9)
        if (isMobile && key.endsWith('_sheet') && nh > 116 && typeof createImageBitmap === 'function') {
          try {
            const targetH = 112;
            const targetW = Math.max(9, Math.round((nw * (targetH / nh)) / 9) * 9);
            const bmp = await createImageBitmap(img, {
              resizeWidth: targetW,
              resizeHeight: targetH,
              resizeQuality: 'medium',
            });
            const entry: CachedSprite = { img: bmp, width: targetW, height: targetH };
            urlCache.set(src, entry);
            resolve(entry);
            return;
          } catch {
            // Fall through to HTMLImageElement if createImageBitmap resize fails on older Safari
          }
        }
        const entry: CachedSprite = { img, width: nw, height: nh };
        urlCache.set(src, entry);
        resolve(entry);
      } finally {
        inflight.delete(src);
      }
    };
    img.onerror = () => {
      inflight.delete(src);
      resolve(null);
    };
    img.src = src;
  });

  inflight.set(src, p);
  return p;
}

/**
 * Loads sprites needed for the active run into `outMap` via the global singleton cache.
 * Already-decoded URLs attach synchronously with zero network or decode latency.
 */
export function preloadCoreTowerAssets(
  heroId: HeroId,
  floor: FloorDef,
  outMap: Map<string, CachedSprite>
) {
  const isMobile = detectMobileDevice();
  const tileKey = floor.isChaos ? 'tile_chaos' : `tile_${floor.theme.hazardType}`;
  const batch: Record<string, string> = {
    [tileKey]: TILE_URLS[tileKey] || TILE_URLS.tile_crypt,
    ...getHeroUrls(heroId),
    ...getBossUrls(floor.boss?.id),
    ...MONSTER_URLS,
    ...CORE_VFX_URLS,
  };

  for (const [k, src] of Object.entries(batch)) {
    const cached = urlCache.get(src);
    if (cached) {
      outMap.set(k, cached);
    } else {
      void loadAndDecodeUrl(k, src, isMobile).then((entry) => {
        if (entry) outMap.set(k, entry);
      });
    }
  }
}

/**
 * Warms up hero, core VFX, and monster sheets during idle time on the Title/Lobby screen
 * so entering combat has zero first-frame texture decode hitch.
 */
export function warmTowerAssetsIdle(heroId: HeroId) {
  if (typeof window === 'undefined') return;
  if (warmedIdle && warmedHero === heroId) return;
  warmedIdle = true;
  warmedHero = heroId;

  const isMobile = detectMobileDevice();
  const list: Array<[string, string]> = [
    ...Object.entries(getHeroUrls(heroId)),
    ...Object.entries(CORE_VFX_URLS),
    ...Object.entries(MONSTER_URLS),
  ];

  let idx = 0;
  const stepBatch = () => {
    const end = Math.min(list.length, idx + 8);
    for (; idx < end; idx++) {
      const [k, src] = list[idx];
      if (!urlCache.has(src)) {
        void loadAndDecodeUrl(k, src, isMobile);
      }
    }
    if (idx < list.length) {
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) ric(stepBatch, { timeout: 600 });
      else window.setTimeout(stepBatch, 60);
    }
  };

  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
  if (ric) ric(stepBatch, { timeout: 800 });
  else window.setTimeout(stepBatch, 250);
}
