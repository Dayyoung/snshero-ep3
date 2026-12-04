import React from 'react';

interface QuestSpriteIconProps {
  sprite: string;
  className?: string;
  title?: string;
}

const ILLUSTRATED = '/quest-assets/webtoon';
const STORY_ICON = /^\/quest-assets\/img\/story\/(relics|chapters|badges)\/([\w-]+)\.png$/;

/**
 * Keep story data URLs and sprite IDs stable while resolving their illustrated UI art.
 */
export const QuestSpriteIcon: React.FC<QuestSpriteIconProps> = ({
  sprite,
  className = 'h-7 w-7',
  title,
}) => {
  if (sprite.startsWith('/')) {
    const storyIcon = STORY_ICON.exec(sprite);
    const src = storyIcon
      ? `${ILLUSTRATED}/${storyIcon[1] === 'relics' ? 'items' : storyIcon[1]}/${storyIcon[2]}.webp`
      : sprite;
    return (
      <img
        src={src}
        alt={title ?? ''}
        title={title}
        data-testid={`quest-img-${sprite.split('/').pop()}`}
        className={`shrink-0 object-contain ${className}`}
      />
    );
  }

  if (!sprite.startsWith('item-')) {
    return (
      <img
        src={`${ILLUSTRATED}/actors/${sprite}.webp`}
        alt={title || sprite}
        title={title}
        data-testid={`quest-sprite-${sprite}`}
        className={`shrink-0 object-contain ${className}`}
      />
    );
  }

  // Each item is a horizontal six-frame strip; show only frame zero at any UI size.
  return (
    <div
      role="img"
      aria-label={title || sprite}
      title={title}
      data-testid={`quest-sprite-${sprite}`}
      className={`shrink-0 bg-top-left bg-no-repeat bg-size-[600%_100%] ${className}`}
      style={{ backgroundImage: `url('${ILLUSTRATED}/items/${sprite}.webp')` }}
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
      data-testid={imageUrl ? 'quest-npc-bust-cutout' : `quest-npc-bust-sprite-${sprite}`}
      className={`pointer-events-none w-full object-top ${imageUrl ? 'h-full object-cover' : 'h-[145%] object-contain'}`}
    />
  );
};
