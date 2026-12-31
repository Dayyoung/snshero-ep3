import { ArrowLeft, ArrowRight, Bell, BookOpen, Info, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { getSnsLogoUrl } from '../../hearthstone/components/SnsHeroArtKit';
import { isCrazyGamesPortal } from '../../hearthstone/portalBridge';
import type { QuestUIStrings } from '../i18n';
import {
  buildDeepLinkCtaLabel,
  buildDeepLinkEntryToast,
  parseQuestDeepLink,
  trackQuestGrowthEvent,
} from '../shareBridge';
import type { HudSnapshot, QuestLang } from '../types';
import { QuestSpriteIcon } from './QuestSpriteIcon';

type Props = {
  hud: HudSnapshot;
  lang: QuestLang;
  strings: QuestUIStrings;
  heroName: string;
  onNameChange: (name: string) => void;
  onStart: (event: FormEvent) => void;
  onLanguage: () => void;
  onMap: () => void;
  onCredits: () => void;
  onReset: () => void;
  canShowInstallPwa?: boolean;
  onInstallPwa?: () => void;
};

export function QuestStartScreen({ hud, lang, strings, heroName, onNameChange, onStart, onLanguage, onMap, onCredits, onReset, canShowInstallPwa, onInstallPwa }: Props) {
  const [confirmReset, setConfirmReset] = useState(false);
  const isCrazyGames = isCrazyGamesPortal();
  const ko = lang === 'ko';
  const episode = String(hud.currentStage).padStart(2, '0');
  const deepLinkIntent = useMemo(
    () => (typeof window !== 'undefined' ? parseQuestDeepLink(window.location.search) : null),
    [],
  );

  useEffect(() => {
    if (!deepLinkIntent) return;
    trackQuestGrowthEvent('quest_title_deeplink_impression', {
      kind: deepLinkIntent.kind,
      episode: deepLinkIntent.episode ?? undefined,
      tower_floor: deepLinkIntent.towerFloor ?? undefined,
      mode: deepLinkIntent.mode ?? undefined,
      utm_source: deepLinkIntent.utmSource ?? undefined,
      lang,
    });
  }, [deepLinkIntent, lang]);

  const subtitleCopy = deepLinkIntent
    ? buildDeepLinkEntryToast(deepLinkIntent, lang)
    : ko
      ? '동료를 만나고, 엘윈 너머의 세계를 탐험하세요.'
      : 'Meet your companions and explore the lands beyond Elwin.';

  const playButtonLabel = deepLinkIntent
    ? buildDeepLinkCtaLabel(deepLinkIntent, lang)
    : hud.hasSave
      ? strings.playContinue.replace('{ep}', String(hud.currentStage))
      : strings.playNew;

  return (
    <section
      aria-labelledby="quest-start-heading"
      data-testid="quest-title-screen"
      className="quest-entry fixed inset-0 z-30 flex touch-pan-y flex-col overflow-y-auto overscroll-contain bg-[#e9dfc9] px-3 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] text-[#241c17] sm:px-6 sm:py-7"
    >
      <div className="quest-parchment-enter mx-auto my-auto w-full max-w-[900px] overflow-hidden rounded-sm border border-[#9c7432]/75 bg-[#faf7f0] shadow-[0_18px_42px_-16px_rgba(36,28,23,0.28),0_2px_8px_rgba(36,28,23,0.08)] ring-1 ring-[#9c7432]/15">
        <header className="flex min-h-14 items-center justify-between gap-1 border-b border-[#d5c8b0] bg-[#f5eee3]/65 px-3 sm:px-5">
          {isCrazyGames ? (
            <span className="flex min-h-11 items-center gap-2 rounded-sm px-1.5 text-xs font-extrabold text-[#3b2e25]">
              SNSHero: Kadan&apos;s Journey
            </span>
          ) : (
            <a href={`/?lang=${lang}`} className="flex min-h-11 items-center gap-2 rounded-sm px-1.5 text-xs font-bold text-[#3b2e25] transition-colors hover:text-[#a12f35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c7432]">
              <ArrowLeft aria-hidden="true" size={15} /> {ko ? '홈페이지' : 'Homepage'}
            </a>
          )}
          <span className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[.16em] text-[#704c24]">
            <span aria-hidden="true" className="hidden sm:inline">SNSHERO / QUEST</span>
            <span data-testid="quest-start-version" className="rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-normal tabular-nums text-[#704c24]">
              {typeof __BUILD_VERSION__ !== 'undefined' ? __BUILD_VERSION__ : ''}
            </span>
          </span>
          <div className="flex shrink-0 gap-1">
            <button type="button" onClick={onLanguage} data-testid="quest-lang-toggle-title" lang={ko ? 'en' : 'ko'} aria-label={ko ? 'Switch to English' : '한국어로 전환'} className="quest-entry-utility">
              {ko ? 'EN' : 'KO'}
            </button>
            <button type="button" onClick={onCredits} data-testid="quest-license-btn-title" aria-label={strings.licenseBtn} title={strings.licenseBtn} className="quest-entry-utility">
              <Info aria-hidden="true" size={17} />
            </button>
          </div>
        </header>

        <div className="grid md:grid-cols-[1.06fr_1fr]">
          <div aria-hidden="true" className="relative isolate h-[clamp(144px,24dvh,204px)] overflow-hidden border-b border-[#9c7432]/55 bg-[#241c17] md:h-auto md:min-h-[436px] md:border-r md:border-b-0">
            <img
              src="/dia-assets/ui-vfx/bg_elwin_title_keyart.webp"
              alt=""
              decoding="async"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#241c17]/60 via-transparent to-[#241c17]/20" />
            <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_28px_rgba(36,28,23,0.45)]" />
            <span className="absolute top-2.5 left-2.5 z-20 rounded-sm border border-[#d4af37]/60 bg-[#241c17]/88 px-2.5 py-1.5 text-[10px] font-bold tracking-[.14em] text-[#faf7f0] shadow-sm backdrop-blur-[2px] md:top-5 md:left-5">
              {ko ? '엘윈마을' : 'ELWIN VILLAGE'}
            </span>
          </div>

          <form onSubmit={onStart} className="flex min-w-0 flex-col justify-center bg-[#faf7f0] px-4 py-5 sm:px-7 md:px-8 md:py-8">
            <img src={getSnsLogoUrl(lang)} alt="SNSHero" className="mb-2.5 w-36 max-w-full object-contain object-left md:mb-4 md:w-44" />
            <p className="text-[10px] font-extrabold tracking-[.18em] text-[#9c7432]">{ko ? '오픈월드 액션 RPG' : 'OPEN-WORLD ACTION RPG'}</p>
            <h1 id="quest-start-heading" className="mt-1 text-[clamp(1.25rem,4vw,1.9rem)] leading-tight font-black tracking-tight text-[#241c17]">
              {isCrazyGames ? "SNSHero: Kadan's Journey" : ko ? '엘윈마을과 카단의 여정' : 'Kadan’s Journey'}
            </h1>
            <p
              data-testid="quest-start-subtitle"
              className={`mt-2 max-w-[36ch] text-xs leading-relaxed sm:text-sm ${
                deepLinkIntent ? 'font-bold text-[#704c24]' : 'text-[#5e4e3e]'
              }`}
            >
              {subtitleCopy}
            </p>

            <div className="mt-4 border-t border-[#ded3c7] pt-3.5 md:mt-5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="quest-hero-name" className="text-xs font-bold text-[#241c17]">{strings.heroNameLabel}</label>
                {hud.hasSave && <span className="rounded-sm border border-[#9c7432]/40 bg-[#f5eee3] px-2 py-0.5 text-[10px] font-black tabular-nums text-[#704c24]">EP. {episode}</span>}
              </div>
              <div className="flex items-center gap-1.5">
                <input id="quest-hero-name" data-testid="quest-name-input" name="hero" type="text" maxLength={16} autoComplete="off" value={heroName} onChange={(event) => onNameChange(event.target.value)} placeholder={strings.heroNamePlaceholder} className="min-h-11 min-w-0 flex-1 rounded-sm border border-[#b5a38a] bg-white px-3 text-base font-bold text-[#241c17] shadow-[inset_0_1px_2px_rgba(36,28,23,0.06)] transition-colors focus:border-[#9c7432] md:text-sm" />
                <span className="grid size-11 shrink-0 place-items-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]" role="img" aria-label={strings.weapon} title={strings.weapon}>
                  <QuestSpriteIcon sprite={`item-${hud.weapon}`} className="size-7" />
                </span>
                <span className="grid size-11 shrink-0 place-items-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]" role="img" aria-label={strings.armor} title={strings.armor}>
                  <QuestSpriteIcon sprite={`item-${hud.armor}`} className="size-7" />
                </span>
              </div>
            </div>

            <button type="submit" data-testid="quest-play-btn" className="bq-btn-red mt-3.5 flex min-h-[50px] w-full items-center justify-between gap-2 px-4 text-left text-sm font-black tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35]">
              {playButtonLabel}
              <ArrowRight size={18} className="shrink-0" aria-hidden="true" />
            </button>
            <button type="button" data-testid="quest-title-chapters-btn" onClick={onMap} className="bq-row mt-2 flex min-h-11 items-center justify-center gap-2 px-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c7432]">
              <BookOpen size={15} className="text-[#9c7432]" aria-hidden="true" /> {strings.openChapters}
            </button>
            {canShowInstallPwa && onInstallPwa && (
              <button
                type="button"
                data-testid="quest-title-pwa-install-btn"
                onClick={onInstallPwa}
                className="bq-row mt-2 flex min-h-11 items-center justify-center gap-2 border-[#9c7432] bg-[#f5e7c2] px-2 text-xs font-bold text-[#241c17] hover:bg-[#eedaa8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c7432]"
              >
                <Bell size={15} className="text-[#704c24]" aria-hidden="true" /> {ko ? '푸시알림설정' : 'Push Notifications'}
              </button>
            )}

            {hud.hasSave && !confirmReset && (
              <button type="button" data-testid="quest-reset-btn" onClick={() => setConfirmReset(true)} className="mt-1 flex min-h-11 items-center gap-1.5 self-start text-xs font-bold text-[#a12f35] underline decoration-[#a12f35]/50 underline-offset-4 transition-colors hover:text-[#7f2025]">
                <RotateCcw size={13} aria-hidden="true" /> {strings.resetSave}
              </button>
            )}
            {hud.hasSave && confirmReset && (
              <div className="mt-3 rounded-sm border border-[#d2a7a0] bg-[#f9eeea] p-2.5">
                <p className="text-xs font-bold text-[#241c17]" role="status">{ko ? '저장된 모험 진행을 삭제할까요?' : 'Delete your saved adventure progress?'}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className="bq-row min-h-11 px-3 text-xs font-bold" onClick={() => setConfirmReset(false)}>{ko ? '취소' : 'Cancel'}</button>
                  <button type="button" className="bq-btn-red min-h-11 px-3 text-xs font-bold" onClick={() => { setConfirmReset(false); onReset(); }}>{ko ? '진행 삭제' : 'Delete progress'}</button>
                </div>
              </div>
            )}
          </form>
        </div>
        <footer className="border-t border-[#ded3c7] bg-[#f5eee3] px-4 py-2.5 text-center text-[11px] font-medium leading-relaxed text-[#5e4e3e]">
          {strings.controlsHintMobile}
        </footer>
      </div>
    </section>
  );
}
