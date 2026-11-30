export function getSkillIconUrl(iconKey: string): string {
  return `/tower-assets/icons/skills/${iconKey}.webp`;
}

export function getUiIconUrl(iconKey: string): string {
  return `/tower-assets/ui/${iconKey}.webp`;
}

export function getEquipIconUrl(iconKey: string): string {
  if (iconKey.startsWith('DropItem_')) {
    return `/tower-assets/ui/${iconKey}.webp`;
  }
  if (iconKey === 'AxeIcon' || iconKey === 'ArmorIcon') {
    return `/tower-assets/ui/${iconKey}.webp`;
  }
  return `/tower-assets/icons/equip/${iconKey}.webp`;
}

export function getRuneIconUrl(iconKey: string): string {
  return `/tower-assets/icons/runes/${iconKey}.webp`;
}
