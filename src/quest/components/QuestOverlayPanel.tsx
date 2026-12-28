import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export const overlaySurface =
  'border border-[#b5a38a] bg-[#faf7f0] text-[#241c17] shadow-[0_18px_44px_-12px_rgba(36,28,23,0.34),0_2px_8px_rgba(36,28,23,0.12),inset_0_1px_0_rgba(255,253,248,0.92)]';
export const overlaySection = 'border border-[#ded3c7] bg-[#f5eee3]';
export const overlayFocus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35]';
export const overlayControl = `min-h-11 min-w-11 rounded-sm border px-3 text-xs font-bold transition-[background-color,border-color,transform,box-shadow] duration-150 enabled:active:scale-[0.985] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:cursor-not-allowed ${overlayFocus}`;
export const overlaySecondary = `${overlayControl} border-[#95877a] bg-[#faf7f0] text-[#241c17] enabled:hover:border-[#704c24] enabled:hover:bg-[#efe5d8] disabled:border-[#cfc3b5] disabled:bg-[#efe8df] disabled:text-[#6e6256]`;
export const overlayPrimary = `${overlayControl} border-[#a12f35] bg-[#a12f35] text-[#faf7f0] shadow-[0_2px_6px_rgba(133,38,44,0.22)] enabled:hover:bg-[#852229] enabled:hover:shadow-[0_4px_12px_rgba(133,38,44,0.28)] disabled:border-[#c9bdb0] disabled:bg-[#e8dfd4] disabled:text-[#6a5e52] disabled:shadow-none`;
export const overlaySelected = `${overlayControl} border-[#365f4d] bg-[#365f4d] text-[#faf7f0] shadow-[0_2px_6px_rgba(54,95,77,0.2)] enabled:hover:bg-[#2c4f40] disabled:opacity-75`;

interface QuestOverlayPanelProps {
  children: React.ReactNode;
  className: string;
  labelledBy: string;
  onDismiss?: () => void;
}

export function QuestOverlayPanel({ children, className, labelledBy, onDismiss }: QuestOverlayPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement;
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      tabIndex={-1}
      className={`${overlaySurface} quest-parchment-enter relative max-h-[88dvh] w-full min-w-0 font-mono outline-none ${className}`}
      onKeyDown={(event) => {
        // Preserve the game's Space shortcut from the panel itself, not from a focused control.
        if (event.code === 'Space' && event.target === event.currentTarget) return;
        event.stopPropagation();
        if (event.key === 'Escape' && onDismiss) {
          event.preventDefault();
          onDismiss();
        }
        if (event.key !== 'Tab' || !panelRef.current) return;
        const panel: HTMLDivElement = panelRef.current;
        const controls = Array.from(panel.querySelectorAll<HTMLElement | SVGElement>(
          'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [contenteditable="true"], summary, [tabindex="0"]',
        )).filter((control) => control.getClientRects().length > 0);
        const first = controls[0];
        const last = controls[controls.length - 1];
        const active = document.activeElement;
        if (!first || !last) {
          event.preventDefault();
        } else if (active === event.currentTarget || active === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}
    >
      {children}
    </div>
  );
}

export function QuestOverlayClose({ label, testId, onClick }: { label: string; testId: string; onClick: () => void }) {
  return (
    <button type="button" data-testid={testId} aria-label={label} onClick={onClick}
      className={`${overlaySecondary} absolute right-2 top-2 z-10 grid h-11 w-11 place-items-center px-0`}>
      <X className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

QuestOverlayPanel.displayName = 'QuestOverlayPanel';
QuestOverlayClose.displayName = 'QuestOverlayClose';
