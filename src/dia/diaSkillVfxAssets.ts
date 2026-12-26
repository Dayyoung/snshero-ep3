/**
 * Strictly on-demand (zero eager preload) loader for 24 bespoke Nano Banana 3
 * Diablo II class skill VFX sprites under /dia-assets/skill-vfx/*.webp.
 */

export type DiaSkillVfxKey =
  | 'vfx_bar_shout'
  | 'vfx_bar_battle_orders'
  | 'vfx_bar_battle_command'
  | 'vfx_bar_warcry'
  | 'vfx_bar_howl_cry'
  | 'vfx_pal_heal_aura'
  | 'vfx_pal_holy_fire'
  | 'vfx_pal_holy_freeze'
  | 'vfx_pal_holy_shock'
  | 'vfx_pal_sanctuary'
  | 'vfx_nec_curse_sigil'
  | 'vfx_nec_corpse_blast'
  | 'vfx_sor_frost_nova'
  | 'vfx_sor_lightning_nova'
  | 'vfx_sor_meteor_flame'
  | 'vfx_dru_shockwave'
  | 'vfx_dru_hurricane'
  | 'vfx_dru_armageddon'
  | 'vfx_asn_shadow_veil'
  | 'vfx_asn_mind_blast'
  | 'vfx_asn_phoenix_burst'
  | 'vfx_ama_lightning_fury'
  | 'vfx_ama_frost_fire'
  | 'vfx_war_eldritch_sigil'
  | 'vfx_war_ring_of_fire'
  | 'vfx_war_flame_wave'
  | 'vfx_war_apocalypse'
  | 'vfx_sor_blizzard'
  | 'vfx_nec_poison_nova'
  | 'vfx_pal_foh_burst'
  | 'vfx_bar_whirlwind'
  | 'vfx_ama_plague_nova'
  | 'vfx_asn_wake_of_fire'
  | 'vfx_dru_fissure'
  | 'vfx_dru_tornado'
  | 'vfx_dru_cyclone_armor'
  | 'vfx_sor_ice_armor'
  | 'vfx_nec_bone_armor'
  | 'vfx_sor_energy_shield'
  | 'aura_pal_fanaticism'
  | 'aura_pal_conviction'
  | 'aura_pal_might'
  | 'aura_pal_holy_freeze'
  | 'aura_pal_holy_shock'
  | 'aura_pal_holy_fire'
  | 'aura_pal_sanctuary'
  | 'aura_pal_prayer'
  | 'aura_pal_concentration';

const skillVfxCache = new Map<DiaSkillVfxKey, HTMLImageElement>();

export function getDiaSkillVfxImage(key: DiaSkillVfxKey): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = skillVfxCache.get(key);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = `/dia-assets/skill-vfx/${key}.webp`;
    skillVfxCache.set(key, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}
