import React from 'react';

interface QuestSpriteIconProps {
  sprite: string;
  className?: string;
  title?: string;
}

const NPC_SPRITES = new Set([
  'guard',
  'king',
  'villagegirl',
  'villager',
  'coder',
  'scientist',
  'priest',
  'rick',
  'nyan',
  'sorcerer',
  'agent',
  'octocat',
  'beachnpc',
  'forestnpc',
  'desertnpc',
  'lavanpc',
]);

/**
 * Renders either a direct image URL (starting with '/') with crisp pixel rendering
 * OR Frame 0 (idle_down) of an SNSHero pixel spritesheet / item icon strip.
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

  const isItem = sprite.startsWith('item-');
  const folder = isItem ? 'items' : 'sprites';
  const bgSize = isItem ? 'auto 100%' : NPC_SPRITES.has(sprite) ? '400% 400%' : '500% 900%';
  const bgPos = isItem || NPC_SPRITES.has(sprite) ? '0 0' : '0 100%';

  return (
    <div
      role="img"
      aria-label={title || sprite}
      title={title}
      data-testid={`quest-sprite-${sprite}`}
      className={`quest-pixel shrink-0 bg-no-repeat ${className}`}
      style={{
        backgroundImage: `url('/quest-assets/snshero/${folder}/${sprite}.png')`,
        backgroundSize: bgSize,
        backgroundPosition: bgPos,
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
 * falling back to Frame 0 pixel crop for SNSHero NPC sprites.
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

  const isNpc = NPC_SPRITES.has(sprite);

  return (
    <div
      role="img"
      aria-label={title || sprite}
      title={title}
      data-testid={`quest-npc-bust-sprite-${sprite}`}
      className="quest-pixel pointer-events-none absolute left-[-19%] top-[4%] h-[138%] w-[138%] bg-no-repeat"
      style={{
        backgroundImage: `url('/quest-assets/snshero/sprites/${sprite}.png')`,
        backgroundSize: isNpc ? '400% 400%' : '500% 900%',
        backgroundPosition: isNpc ? '0 0' : '0 100%',
      }}
    />
  );
};
