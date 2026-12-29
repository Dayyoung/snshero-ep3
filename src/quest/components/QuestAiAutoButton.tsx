import React, { useEffect } from 'react';
import { Lock } from 'lucide-react';
import { getDiaUiVfxUrl } from '../../dia/diaUiVfxAssets';

export interface QuestAiAutoButtonProps {
  active: boolean;
  locked?: boolean;
  onClick: () => void;
  ariaLabel: string;
  title?: string;
  testId?: string;
  spinRingTestId?: string;
  className?: string;
}

const OFF_URL = getDiaUiVfxUrl('btn_ai_auto_off');
const ON_URL = getDiaUiVfxUrl('btn_ai_auto_on');

let preloadedRunestones = false;
function preloadRunestoneAssets(): void {
  if (preloadedRunestones || typeof Image === 'undefined') return;
  preloadedRunestones = true;
  for (const src of [OFF_URL, ON_URL]) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  }
}

/**
 * Signature circular Runestone image button for SNSHero's AI Auto identity.
 * - Inactive (OFF): Dormant carved stone runestone disc (stationary).
 * - Active (ON): Luminous sapphire-blue arcane runestone disc spinning smoothly.
 * - Label ("AI Auto") stays permanently fixed upright in the center without rotating.
 */
export const QuestAiAutoButton: React.FC<QuestAiAutoButtonProps> = React.memo(({
  active,
  locked = false,
  onClick,
  ariaLabel,
  title,
  testId = 'quest-auto-toggle',
  spinRingTestId = 'quest-auto-spin-ring',
  className = '',
}) => {
  useEffect(() => {
    preloadRunestoneAssets();
  }, []);

  return (
    <button
      type="button"
      data-testid={testId}
      data-auto-active={active ? 'true' : 'false'}
      data-auto-locked={locked ? 'true' : 'false'}
      aria-pressed={active}
      aria-label={ariaLabel}
      title={title ?? ariaLabel}
      onClick={onClick}
      className={`group pointer-events-auto fixed left-2.5 top-1/2 z-20 flex h-[64px] w-[64px] -translate-y-1/2 cursor-pointer select-none items-center justify-center rounded-full border-0 bg-transparent p-0 font-mono transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 sm:left-3 sm:h-[68px] sm:w-[68px] ${className}`}
    >
      {/* Luminous arcane sapphire aura behind active runestone */}
      {active && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-full bg-sky-400/35 blur-[7px] motion-reduce:blur-[4px]"
        />
      )}

      {/* Rotating Runestone Medallion Artwork (OFF: static grey stone · ON: spinning blue glowing runestone) */}
      <img
        src={active ? ON_URL : OFF_URL}
        alt=""
        aria-hidden="true"
        loading="eager"
        decoding="sync"
        draggable={false}
        data-testid={active ? spinRingTestId : undefined}
        className={`pointer-events-none h-full w-full object-contain transition-[filter] duration-200 ${
          active
            ? 'animate-spin motion-reduce:animate-none drop-shadow-[0_0_10px_rgba(56,189,248,0.88)] drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]'
            : 'drop-shadow-[0_4px_10px_rgba(0,0,0,0.62)] group-hover:brightness-110'
        }`}
        style={active ? { animationDuration: '5.5s', animationTimingFunction: 'linear' } : undefined}
      />

      {/* Subtle fixed radial scrim behind center text so stone texture shows while text stays crisp */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[22%] rounded-full"
        style={{
          background: active
            ? 'radial-gradient(circle, rgba(6, 18, 42, 0.42) 0%, rgba(6, 18, 42, 0.22) 64%, rgba(6, 18, 42, 0) 100%)'
            : 'radial-gradient(circle, rgba(16, 15, 14, 0.34) 0%, rgba(16, 15, 14, 0.16) 66%, rgba(16, 15, 14, 0) 100%)',
        }}
      />

      {/* Fixed upright "AI Auto" text (never rotates!) */}
      <span
        data-testid={`${testId}-label`}
        className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center font-black leading-[1.02] tracking-tight ${
          active ? 'text-[#f0f9ff]' : 'text-[#f7f2e8]'
        }`}
        style={{
          textShadow: active
            ? '0 1px 3px rgba(2,6,23,0.98), 0 0 9px rgba(56,189,248,0.95), 0 0 2px rgba(2,6,23,1)'
            : '0 1px 3px rgba(0,0,0,0.98), 0 0 3px rgba(0,0,0,0.92)',
        }}
      >
        <span className="block text-[11px] sm:text-[12px]">AI </span>
        <span className="block text-[10.5px] sm:text-[11px]">Auto</span>
      </span>

      {/* Optional subtle lock badge when EP 1 tutorial forces AUTO ON */}
      {locked && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#f4d483]/85 bg-[#241c17]/95 text-[#f4d483] shadow"
        >
          <Lock className="h-2.5 w-2.5" />
        </span>
      )}
    </button>
  );
});

QuestAiAutoButton.displayName = 'QuestAiAutoButton';
