/**
 * Strictly on-demand loader for bespoke Google Flow Nano Banana 3 (2K, High)
 * HUD icons, pickups, hit impacts, auras, boss seals/beams, portals, and UI ornaments
 * under /dia-assets/ui-vfx/*.webp.
 */

export type DiaUiVfxKey =
  | 'icon_dash_evade'
  | 'icon_hp_elixir'
  | 'icon_mp_elixir'
  | 'vfx_xp_orb'
  | 'vfx_gold_coins'
  | 'vfx_hit_slash_crit'
  | 'vfx_hit_spark'
  | 'vfx_levelup_pillar'
  | 'vfx_boss_telegraph_sigil'
  | 'vfx_companion_aura'
  | 'vfx_portal_blue'
  | 'vfx_portal_red'
  | 'ui_atlas_compass'
  | 'ui_boss_skull_crest'
  | 'ui_victory_crest'
  | 'ui_defeat_crest'
  | 'vfx_waypoint_circle'
  | 'vfx_act_boss_seal'
  | 'vfx_boss_frost_seal'
  | 'vfx_boss_poison_ring'
  | 'vfx_lightning_beam'
  | 'vfx_fire_beam'
  | 'vfx_proj_arrow'
  | 'vfx_proj_flame'
  | 'vfx_proj_lance'
  | 'vfx_proj_abyss_orb'
  | 'vfx_flame_nova_ring'
  | 'vfx_curse_sigil'
  | 'ui_act_divider_gold'
  | 'vfx_kadan_star_shield'
  | 'ui_levelup_crown_crest'
  | 'vfx_rift_astrolabe'
  | 'vfx_meteor_impact_ring'
  | 'vfx_quake_shock_ring'
  | 'prop_lib_bookshelf'
  | 'prop_lib_lectern'
  | 'prop_lib_candelabra'
  | 'vfx_whimsy_portal'
  | 'vfx_holy_nova_ring'
  | 'vfx_silia_gale_vortex'
  | 'ui_skin_kadan_santa'
  | 'ui_skin_kadan_alexander'
  | 'ui_skin_kadan_panda'
  | 'prop_tavern_bar'
  | 'prop_tavern_table'
  | 'prop_tavern_kegs'
  | 'vfx_slash_gold'
  | 'vfx_slash_emerald'
  | 'vfx_slash_crimson'
  | 'prop_world_obelisk'
  | 'prop_desert_cactus'
  | 'prop_sealed_gate_pillar'
  | 'prop_crypt_archway'
  | 'prop_marble_column'
  | 'prop_elwin_fountain'
  | 'bg_elwin_grand_library'
  | 'btn_ai_auto_off'
  | 'btn_ai_auto_on'
  | 'ui_orb_bezel_hp'
  | 'ui_orb_bezel_mp'
  | 'ui_boss_slash_crest'
  | 'ui_rampage_sss_crest';

const uiVfxCache = new Map<DiaUiVfxKey, HTMLImageElement>();

export function getDiaUiVfxUrl(key: DiaUiVfxKey): string {
  return `/dia-assets/ui-vfx/${key}.webp`;
}

export function getDiaUiVfxImage(key: DiaUiVfxKey): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = uiVfxCache.get(key);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = getDiaUiVfxUrl(key);
    uiVfxCache.set(key, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

const CRITICAL_WORLD_VFX_KEYS: DiaUiVfxKey[] = [
  'prop_world_obelisk',
  'prop_desert_cactus',
  'prop_sealed_gate_pillar',
  'prop_crypt_archway',
  'prop_marble_column',
  'prop_elwin_fountain',
  'vfx_waypoint_circle',
];

export function ensureDiaWorldPropsVfxLoaded(timeoutMs = 3500): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  return Promise.all(
    CRITICAL_WORLD_VFX_KEYS.map(
      (key) =>
        new Promise<void>((resolve) => {
          const existing = uiVfxCache.get(key);
          if (existing && existing.complete && existing.naturalWidth > 0) {
            resolve();
            return;
          }
          const img = existing || new Image();
          img.decoding = 'async';
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            resolve();
          };
          const timer = window.setTimeout(done, timeoutMs);
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          if (!existing) {
            img.src = getDiaUiVfxUrl(key);
            uiVfxCache.set(key, img);
          }
        }),
    ),
  ).then(() => undefined);
}
