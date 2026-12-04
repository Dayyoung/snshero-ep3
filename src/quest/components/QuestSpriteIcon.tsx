import React from 'react';

interface QuestSpriteIconProps {
  sprite: string;
  className?: string;
  title?: string;
}

/**
 * Renders Frame 0 of any single-row horizontal BrowserQuest spritesheet
 * (e.g. 96x16 item-* sheets, 72x24 item-cake, or 48x24 / 64x32 NPC sheets)
 * without squishing all animation frames into a single square.
 */
export const QuestSpriteIcon: React.FC<QuestSpriteIconProps> = ({
  sprite,
  className = 'h-7 w-7',
  title,
}) => {
  return (
    <div
      role="img"
      aria-label={title || sprite}
      title={title}
      data-testid={`quest-sprite-${sprite}`}
      className={`quest-pixel shrink-0 bg-no-repeat ${className}`}
      style={{
        backgroundImage: `url('/quest-assets/img/1/${sprite}.png')`,
        backgroundSize: 'auto 100%',
        backgroundPosition: '0 0',
      }}
    />
  );
};
