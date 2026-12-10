import React from 'react';
import { X } from 'lucide-react';

export interface RedModalCloseButtonProps {
  onClick: () => void;
  ariaLabel?: string;
  title?: string;
  testId?: string;
  className?: string;
}

/**
 * Standardized high-visibility red top-right close button (44x44px minimum touch target)
 * used across every modal & popup in SNSHero /game.
 */
export const RedModalCloseButton: React.FC<RedModalCloseButtonProps> = ({
  onClick,
  ariaLabel = '닫기',
  title = '닫기 (Close)',
  testId,
  className = '',
}) => (
  <button
    type="button"
    data-testid={testId}
    onClick={onClick}
    aria-label={ariaLabel}
    title={title}
    className={`bq-close-btn flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center ${className}`}
  >
    <X className="h-5 w-5 stroke-[3]" />
  </button>
);
