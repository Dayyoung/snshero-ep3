import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, Coins, Globe, Share2, Volume2, VolumeX, type LucideIcon } from 'lucide-react';
import { getLanguageMeta } from '../../i18n/heroLang';
import { shareStandaloneFacility, type VictoryShareStatus } from '../shareBridge';
import { returnToQuestFromStandalone, type QuestStandaloneSlug } from '../standaloneBridge';
import type { QuestLang } from '../types';

// Flatten the BrowserQuest primitives locally while the shared quest theme evolves.
export const facilityPanel = 'bq-parchment-sheet border! border-[#d5c9bb]! bg-[#faf7f0]! bg-none! text-[#241c17]! shadow-none!';
export const facilityHud = 'bq-stone-hud rounded-sm! border! border-[#9c7432]! bg-[#faf7f0]! bg-none! text-[#241c17]! shadow-sm!';
export const facilityAction = 'bq-btn-red rounded-sm! border! border-[#a12f35]! bg-[#a12f35]! bg-none! text-[#faf7f0]! shadow-none! enabled:hover:bg-[#85262c]! disabled:cursor-not-allowed disabled:opacity-50';
export const facilityControl = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-sm border border-[#d5c9bb] bg-[#faf7f0] px-2.5 text-xs font-bold text-[#241c17] enabled:hover:bg-[#eee5d9] disabled:opacity-40';
export const facilitySelected = 'border-[#a12f35]! bg-[#f5e6e2]! text-[#85262c]!';

export function FacilityShell({ slug, children }: { slug: QuestStandaloneSlug; children: ReactNode }) {
  return (
    <div
      data-testid={`standalone-${slug}-page`}
      className="fixed inset-0 isolate flex flex-col overflow-hidden bg-[#faf7f0] font-mono text-[#241c17]"
    >
      {children}
    </div>
  );
}

interface FacilityHeaderProps {
  slug: QuestStandaloneSlug;
  lang: QuestLang;
  onLanguageChange: (lang: QuestLang) => void;
  icon: LucideIcon;
  title: string;
  detail: string;
  gold?: { amount: number; testId: string };
  sound?: { muted: boolean; toggle: () => void };
  showShare?: boolean;
  children?: ReactNode;
}

export function FacilityHeader({
  slug,
  lang,
  onLanguageChange,
  icon: Icon,
  title,
  detail,
  gold,
  sound,
  showShare = true,
  children,
}: FacilityHeaderProps) {
  const isKo = lang === 'ko';
  const nextLang = getLanguageMeta(isKo ? 'en' : 'ko');
  const soundLabel = sound?.muted ? (isKo ? '소리 켜기' : 'Unmute') : (isKo ? '소리 끄기' : 'Mute');
  const [shareStatus, setShareStatus] = useState<VictoryShareStatus | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
    };
  }, []);

  const handleShareFacility = async () => {
    const status = await shareStandaloneFacility({ slug, title, detail, lang });
    if (status === 'shared' || status === 'copied') {
      setShareStatus(status);
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
      shareTimerRef.current = window.setTimeout(() => {
        setShareStatus(null);
        shareTimerRef.current = null;
      }, 2500);
    }
  };

  const shareLabel =
    shareStatus === 'copied'
      ? isKo
        ? '복사됨'
        : 'Copied'
      : shareStatus === 'shared'
        ? isKo
          ? '공유됨'
          : 'Shared'
        : isKo
          ? '공유'
          : 'Share';

  return (
    <header className="relative z-30 shrink-0 border-b border-[#ded3c7] bg-[#f5eee3] text-[#241c17]">
      <div className="mx-auto grid max-w-7xl gap-x-4 gap-y-2 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-[#704c24]" />
          <div className="min-w-0">
            <h1 className="text-sm font-bold leading-tight sm:text-base">{title}</h1>
            <p className="truncate text-[11px] text-[#574b42]" title={detail}>{detail}</p>
          </div>
        </div>
        <nav aria-label={isKo ? '시설 메뉴' : 'Facility navigation'} className="flex min-w-0 flex-wrap items-center gap-1.5 sm:justify-end">
          <button
            type="button"
            data-testid="standalone-close-btn"
            onClick={() => returnToQuestFromStandalone(slug, lang)}
            aria-label={isKo ? '퀘스트로 돌아가기' : 'Return to Quest'}
            className={`${facilityAction} inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 px-2.5 text-xs font-bold`}
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            {isKo ? '퀘스트' : 'Quest'}
          </button>
          <button
            type="button"
            data-testid="standalone-lang-toggle"
            onClick={() => onLanguageChange(isKo ? 'en' : 'ko')}
            aria-label={isKo ? '영어로 전환' : 'Switch to Korean'}
            className={facilityControl}
          >
            <Globe aria-hidden="true" className="h-4 w-4" />
            <span lang={nextLang.code}>{nextLang.shortLabel}</span>
          </button>
          {sound && (
            <button type="button" onClick={sound.toggle} aria-label={soundLabel} title={soundLabel} className={facilityControl}>
              {sound.muted ? <VolumeX aria-hidden="true" className="h-4 w-4" /> : <Volume2 aria-hidden="true" className="h-4 w-4" />}
            </button>
          )}
          {showShare && (
            <button
              type="button"
              data-testid="standalone-share-btn"
              onClick={handleShareFacility}
              aria-label={isKo ? `${title} 공유하기` : `Share ${title}`}
              className={facilityControl}
            >
              {shareStatus ? (
                <Check aria-hidden="true" className="h-4 w-4 text-[#365f4d]" />
              ) : (
                <Share2 aria-hidden="true" className="h-4 w-4" />
              )}
              <span>{shareLabel}</span>
            </button>
          )}
          {children}
          {gold && (
            <div data-testid={gold.testId} className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap px-1.5 text-xs font-bold text-[#704c24] tabular-nums">
              <Coins aria-hidden="true" className="h-4 w-4" />
              <span>{gold.amount.toLocaleString()}G</span>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
