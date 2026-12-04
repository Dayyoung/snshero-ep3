import React from 'react';

interface QuestSpriteIconProps {
  sprite: string;
  className?: string;
  title?: string;
}

/**
 * Renders either a direct image URL (starting with '/'),
 * an open-world item icon (`item-*`), or Frame 0 of an SNSHero open-world spritesheet.
 */
export const QuestSpriteIcon: React.FC<QuestSpriteIconProps> = ({
  sprite,
  className = 'h-7 w-7',
  title,
}) => {
  if (sprite.startsWith('/')) {
    return (
      <img
        src={sprite}
        alt={title || 'pixel-icon'}
        title={title}
        data-testid={`quest-img-${sprite.split('/').pop()}`}
        className={`quest-pixel shrink-0 object-contain ${className}`}
      />
    );
  }

  if (sprite.startsWith('item-')) {
    return (
      <img
        src={`/quest-assets/openworld/items/${sprite}.png`}
        alt={title || sprite}
        title={title}
        data-testid={`quest-sprite-${sprite}`}
        className={`quest-pixel shrink-0 object-contain ${className}`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={title || sprite}
      title={title}
      data-testid={`quest-sprite-${sprite}`}
      className={`quest-pixel shrink-0 bg-no-repeat ${className}`}
      style={{
        backgroundImage: `url('/quest-assets/openworld/sprites/${sprite}.png')`,
        backgroundSize: '400% 900%',
        backgroundPosition: '0% 12.5%',
      }}
    />
  );
};

interface QuestNpcBustProps {
  sprite: string;
  imageUrl?: string;
  title?: string;
}

/**
 * Renders high-resolution SNSHero upper-body/cutout portrait when `imageUrl` is provided,
 * falling back to Frame 0 pixel crop of SNSHero open-world sprite.
 */
export const QuestNpcBust: React.FC<QuestNpcBustProps> = ({ sprite, imageUrl, title }) => {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={title || sprite}
        title={title}
        data-testid="quest-npc-bust-cutout"
        className="pointer-events-none h-full w-full object-cover object-top"
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={title || sprite}
      title={title}
      data-testid={`quest-npc-bust-sprite-${sprite}`}
      className="quest-pixel pointer-events-none absolute left-[-15%] top-[2%] h-[130%] w-[130%] bg-no-repeat"
      style={{
        backgroundImage: `url('/quest-assets/openworld/sprites/${sprite}.png')`,
        backgroundSize: '400% 900%',
        backgroundPosition: '0% 12.5%',
      }}
    />
  );
};
