import React, { useState } from 'react';
import { getEquipIconUrl, getRuneIconUrl, getSkillIconUrl, getUiIconUrl } from '../assetPaths';

interface TowerIconProps {
  kind: 'skill' | 'ui' | 'equip' | 'rune';
  iconKey: string;
  alt?: string;
  className?: string;
  fallbackText?: string;
}

export const TowerIcon: React.FC<TowerIconProps> = ({
  kind,
  iconKey,
  alt = '',
  className = 'w-8 h-8 object-contain',
  fallbackText = '★',
}) => {
  const [failed, setFailed] = useState(false);

  const src =
    kind === 'skill'
      ? getSkillIconUrl(iconKey)
      : kind === 'ui'
        ? getUiIconUrl(iconKey)
        : kind === 'equip'
          ? getEquipIconUrl(iconKey)
          : getRuneIconUrl(iconKey);

  if (failed) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded bg-black/50 border border-amber-800/50 text-amber-300 font-bold text-xs ${className}`}
      >
        {fallbackText}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
};
