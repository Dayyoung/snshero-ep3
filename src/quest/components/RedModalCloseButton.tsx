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
    className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm border-2 border-red-300/90 bg-red-600 text-white shadow-lg transition hover:bg-red-500 active:scale-95 active:bg-red-700 ${className}`}
  >
    <X className="h-5 w-5 stroke-[2.75]" />
  </button>
);
