import React from 'react';

interface QuestSpriteIconProps {
  sprite: string;
  className?: string;
  title?: string;
}

const ILLUSTRATED = '/quest-assets/webtoon';

/**
 * Render BrowserQuest pixel icons/items crisply while keeping Webtoon character/actor artwork.
 */
export const QuestSpriteIcon: React.FC<QuestSpriteIconProps> = ({
  sprite,
  className = 'h-7 w-7',
  title,
}) => {
  if (sprite.startsWith('/') || sprite.startsWith('./') || sprite.startsWith('http')) {
    return (
      <img
        src={sprite}
        alt={title ?? ''}
        title={title}
        loading="lazy"
        decoding="async"
        data-testid={`quest-img-${sprite.split('/').pop()}`}
        className={`quest-pixel shrink-0 object-contain ${className}`}
      />
    );
  }

  if (!sprite.startsWith('item-')) {
    return (
      <img
        src={`${ILLUSTRATED}/actors/${sprite}.webp`}
        alt={title || sprite}
        title={title}
        loading="lazy"
        decoding="async"
        data-testid={`quest-sprite-${sprite}`}
        className={`shrink-0 object-contain ${className}`}
      />
    );
  }

  const itemUrl =
    sprite === 'item-firefox'
      ? '/quest-assets/snshero/items/item-firefox.png'
      : sprite === 'item-sword1'
        ? '/quest-assets/img/1/item-sword2.png'
        : sprite === 'item-clotharmor'
          ? '/quest-assets/img/1/item-leatherarmor.png'
          : `/quest-assets/img/1/${sprite}.png`;

  // Each item is a horizontal six-frame strip; show only frame zero at any UI size.
  return (
    <div
      role="img"
      aria-label={title || sprite}
      title={title}
      data-testid={`quest-sprite-${sprite}`}
      className={`quest-pixel shrink-0 bg-top-left bg-no-repeat bg-size-[600%_100%] ${className}`}
      style={{ backgroundImage: `url('${itemUrl}')` }}
    />
  );
};

interface QuestNpcBustProps {
  sprite: string;
  imageUrl?: string;
  title?: string;
}

/**
 * Prefer the exact story speaker over shared actor IDs used by more than one NPC.
 */
export const QuestNpcBust: React.FC<QuestNpcBustProps> = ({ sprite, imageUrl, title }) => {
  return (
    <img
      src={imageUrl || `${ILLUSTRATED}/actors/${sprite}.webp`}
      alt={title || sprite}
      title={title}
      loading="eager"
      decoding="sync"
      fetchPriority="high"
      data-testid={imageUrl ? 'quest-npc-bust-cutout' : `quest-npc-bust-sprite-${sprite}`}
      className={`pointer-events-none w-full object-top ${imageUrl ? 'h-full object-cover' : 'h-[145%] object-contain'}`}
    />
  );
};

QuestSpriteIcon.displayName = 'QuestSpriteIcon';
QuestNpcBust.displayName = 'QuestNpcBust';
