import { useEffect, useState } from 'react';
import { EquipSlot, ElementType, ItemRarity, StatKey, TowerLang } from '../types';

const LANG_STORAGE_KEY = 'hero_language';

export function detectTowerLang(): TowerLang {
  if (typeof window === 'undefined') return 'ko';
  const params = new URLSearchParams(window.location.search);
  const q = params.get('lang');
  if (q === 'en' || q === 'ko') {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, q);
    } catch {}
    return q;
  }
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'ko') return saved;
  } catch {}
  const nav = (navigator.language || 'en').toLowerCase();
  return nav.startsWith('ko') ? 'ko' : 'en';
}

export function setTowerLang(lang: TowerLang) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tower-lang-change', { detail: lang }));
  }
}

export function useTowerLang(): [TowerLang, (l: TowerLang) => void] {
  const [lang, setLang] = useState<TowerLang>(() => detectTowerLang());

  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<TowerLang>;
      if (ce.detail === 'ko' || ce.detail === 'en') setLang(ce.detail);
    };
    window.addEventListener('tower-lang-change', handler);
    return () => window.removeEventListener('tower-lang-change', handler);
  }, []);

  const update = (next: TowerLang) => {
    setLang(next);
    setTowerLang(next);
  };

  return [lang, update];
}

export function tr(lang: TowerLang, ko: string, en: string): string {
  return lang === 'ko' ? ko : en;
}

export const SLOT_LABELS: Record<EquipSlot, { ko: string; en: string }> = {
  weapon: { ko: '무기', en: 'Weapon' },
  offhand: { ko: '보조무기', en: 'Offhand' },
  helmet: { ko: '투구', en: 'Helmet' },
  armor: { ko: '갑옷', en: 'Armor' },
  gloves: { ko: '장갑', en: 'Gloves' },
  boots: { ko: '장화', en: 'Boots' },
  ring: { ko: '반지', en: 'Ring' },
  amulet: { ko: '목걸이', en: 'Amulet' },
};

export const RARITY_LABELS: Record<ItemRarity, { ko: string; en: string; color: string; bg: string }> = {
  common: { ko: '일반', en: 'Common', color: '#b8b2a6', bg: 'rgba(184,178,166,0.12)' },
  magic: { ko: '매직', en: 'Magic', color: '#5b9eff', bg: 'rgba(91,158,255,0.14)' },
  rare: { ko: '레어', en: 'Rare', color: '#facc15', bg: 'rgba(250,204,21,0.15)' },
  legendary: { ko: '전설', en: 'Legendary', color: '#ff8c24', bg: 'rgba(255,140,36,0.18)' },
};

export const ELEMENT_LABELS: Record<ElementType, { ko: string; en: string; color: string }> = {
  physical: { ko: '물리', en: 'Physical', color: '#d4c9b8' },
  fire: { ko: '화염', en: 'Fire', color: '#ff6030' },
  ice: { ko: '냉기', en: 'Ice', color: '#4dd2ff' },
  lightning: { ko: '번개', en: 'Lightning', color: '#ffe047' },
  light: { ko: '빛', en: 'Light', color: '#fff3b0' },
  dark: { ko: '어둠', en: 'Dark', color: '#c06bff' },
};

export const STAT_LABELS: Record<StatKey, { ko: string; en: string }> = {
  maxHp: { ko: '최대 생명력', en: 'Max Health' },
  maxMp: { ko: '최대 마나', en: 'Max Mana' },
  attackPower: { ko: '공격력', en: 'Attack Power' },
  attackSpeed: { ko: '공격 속도', en: 'Attack Speed' },
  critChance: { ko: '치명타 확률', en: 'Crit Chance' },
  critDamage: { ko: '치명타 피해', en: 'Crit Damage' },
  moveSpeed: { ko: '이동 속도', en: 'Move Speed' },
  armor: { ko: '방어력', en: 'Armor' },
  hpRegen: { ko: '초당 생명력 회복', en: 'HP Regen /s' },
  mpRegen: { ko: '초당 마나 회복', en: 'MP Regen /s' },
  goldGain: { ko: '골드 획득량', en: 'Gold Gain' },
  expGain: { ko: '경험치 획득량', en: 'EXP Gain' },
  magicFind: { ko: '매직 아이템 발견', en: 'Magic Find' },
  pickupRange: { ko: '획득 반경', en: 'Pickup Range' },
  cooldownReduction: { ko: '재사용 대기시간 감소', en: 'Cooldown Reduction' },
  lifesteal: { ko: '생명력 흡수', en: 'Life Steal' },
  str: { ko: '힘 (STR)', en: 'Strength' },
  dex: { ko: '민첩 (DEX)', en: 'Dexterity' },
  int: { ko: '지능 (INT)', en: 'Intelligence' },
  vit: { ko: '활력 (VIT)', en: 'Vitality' },
};

export function formatAffixText(stat: StatKey, value: number, isPercent: boolean | undefined, lang: TowerLang): string {
  const label = STAT_LABELS[stat]?.[lang] ?? stat;
  const pct =
    isPercent ||
    stat === 'attackSpeed' ||
    stat === 'critChance' ||
    stat === 'critDamage' ||
    stat === 'moveSpeed' ||
    stat === 'goldGain' ||
    stat === 'expGain' ||
    stat === 'magicFind' ||
    stat === 'pickupRange' ||
    stat === 'cooldownReduction' ||
    stat === 'lifesteal';
  const formatted = pct ? `+${Number(value.toFixed(1))}%` : `+${Math.round(value)}`;
  return `${label} ${formatted}`;
}
