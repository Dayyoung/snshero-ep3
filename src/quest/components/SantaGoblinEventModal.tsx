import React, { useId, useState } from 'react';
import { Gift, Sparkles } from 'lucide-react';
import type { QuestLang } from '../types';
import {
  QuestOverlayClose,
  QuestOverlayPanel,
  overlayPrimary,
  overlaySection,
} from './QuestOverlayPanel';

export const SANTA_GOBLIN_EVENT_DISMISSED_KEY = 'snshero_santa_goblin_event_dismissed_v1';

interface SantaGoblinEventModalProps {
  lang: QuestLang;
  onClose: (dontShowAgain: boolean) => void;
}

export const SantaGoblinEventModal: React.FC<SantaGoblinEventModalProps> = ({
  lang,
  onClose,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const checkboxId = useId();
  const [dontShowAgain, setDontShowAgain] = useState(false);

  const handleClose = () => {
    onClose(dontShowAgain);
  };

  return (
    <div
      data-testid="santa-goblin-event-modal"
      className="fixed inset-0 z-[80] flex h-[100dvh] items-center justify-center bg-[#241c17]/60 p-2.5 font-mono sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <QuestOverlayPanel
        labelledBy={titleId}
        onDismiss={handleClose}
        className="flex max-h-[90dvh] max-w-xl flex-col overflow-hidden rounded-sm"
      >
        <QuestOverlayClose
          testId="santa-event-close-btn"
          onClick={handleClose}
          label={isKo ? '닫기' : 'Close'}
        />

        {/* Hero 16:9 Nano Banana 3 Event Banner */}
        <div className="relative w-full shrink-0 overflow-hidden border-b border-[#cfc3b5] bg-[#1b2230]">
          <img
            src="/quest-assets/events/santa_goblin_event_banner.webp"
            alt={
              isKo
                ? '산타 고블린과 무지개 동산 포탈 이벤트 배너'
                : 'Santa Goblin and Whimsydale Rainbow Portal Event Banner'
            }
            data-testid="santa-event-banner-img"
            decoding="async"
            className="aspect-video w-full object-cover object-center"
          />
          <div className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-sm border border-[#fef08a]/70 bg-[#a12f35] px-2 py-0.5 text-[10px] font-black tracking-wider text-[#faf7f0]">
            <Sparkles className="h-3 w-3 text-[#fde047]" aria-hidden="true" />
            <span>{isKo ? '겨울 특별 이벤트' : 'WINTER EVENT'}</span>
          </div>
        </div>

        {/* Event Description & Rewards */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3.5 sm:p-5">
          <div className="space-y-1">
            <h2
              id={titleId}
              className="text-base font-black tracking-tight text-[#241c17] sm:text-lg"
            >
              {isKo
                ? '🎅 산타 고블린 출몰 이벤트!'
                : '🎅 Santa Goblin Event!'}
            </h2>
            <p className="text-xs leading-relaxed text-[#574b42]">
              {isKo
                ? '필드 전장을 누비는 산타 고블린을 만나 처치하면 무지개 동산 타워모드와 강력한 2배 드랍 축복이 열립니다!'
                : 'Encounter and defeat the Santa Goblin roaming the battlefield to unlock Whimsydale Tower Mode and double your item drop rate!'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className={`${overlaySection} rounded-sm p-2.5 space-y-1`}>
              <div className="flex items-center gap-1.5 text-xs font-black text-[#a12f35]">
                <span>🌈</span>
                <span>
                  {isKo ? '무지개 동산 타워모드' : 'Whimsydale Tower Mode'}
                </span>
              </div>
              <p className="text-[11px] leading-snug text-[#574b42]">
                {isKo
                  ? '산타 고블린 처치 시 비밀의 무지개 동산 차원문이 즉시 개방됩니다.'
                  : 'Slaying a Santa Goblin opens the secret Whimsydale Rainbow Portal.'}
              </p>
            </div>

            <div className={`${overlaySection} rounded-sm p-2.5 space-y-1`}>
              <div className="flex items-center gap-1.5 text-xs font-black text-[#365f4d]">
                <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isKo ? '아이템 드랍 확률 2배' : '2x Item Drop Rate'}
                </span>
              </div>
              <p className="text-[11px] leading-snug text-[#574b42]">
                {isKo
                  ? '필드·상자·타워·무지개 동산에서 아이템 드랍 확률이 2배로 증가합니다.'
                  : 'Doubles item drop chances across fields, chests, towers, and Whimsydale.'}
              </p>
            </div>
          </div>
        </div>

        {/* Footer: Don't Show Again Checkbox + Confirm CTA (44px+ Touch Targets) */}
        <div className="flex shrink-0 flex-col gap-2 border-t border-[#ded3c7] bg-[#f5eee3] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3">
          <label
            htmlFor={checkboxId}
            className="flex min-h-[44px] cursor-pointer select-none items-center gap-2 text-xs font-bold text-[#241c17]"
          >
            <input
              id={checkboxId}
              type="checkbox"
              data-testid="santa-event-dont-show-checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="h-5 w-5 shrink-0 cursor-pointer accent-[#a12f35]"
            />
            <span>{isKo ? '다시 보지 않기' : "Don't show again"}</span>
          </label>

          <button
            type="button"
            data-testid="santa-event-confirm-btn"
            onClick={handleClose}
            className={`${overlayPrimary} w-full px-4 text-xs font-black sm:w-auto`}
          >
            {isKo ? '확인하고 모험 시작' : "Got It, Let's Play!"}
          </button>
        </div>
      </QuestOverlayPanel>
    </div>
  );
};
