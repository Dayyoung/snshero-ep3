import { ArrowLeft, ArrowRight, BookOpen, Info, RotateCcw, Smartphone } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { getSnsLogoUrl } from '../../hearthstone/components/SnsHeroArtKit';
import type { QuestUIStrings } from '../i18n';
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

const villageArt = '/quest-assets/webtoon';

export function QuestStartScreen({ hud, lang, strings, heroName, onNameChange, onStart, onLanguage, onMap, onCredits, onReset, canShowInstallPwa, onInstallPwa }: Props) {
  const [confirmReset, setConfirmReset] = useState(false);
  const ko = lang === 'ko';
  const episode = String(hud.currentStage).padStart(2, '0');

  return (
    <section
      aria-labelledby="quest-start-heading"
      data-testid="quest-title-screen"
      className="quest-entry fixed inset-0 z-30 flex touch-pan-y flex-col overflow-y-auto overscroll-contain bg-[#e9dfc9] px-3 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] text-[#241c17] sm:px-6 sm:py-7"
    >
      <div className="mx-auto my-auto w-full max-w-[900px] border border-[#9b886d] bg-[#faf7f0]">
        <header className="flex min-h-14 items-center justify-between gap-1 border-b border-[#d5c8b0] px-3 sm:px-5">
          <a href={`/?lang=${lang}`} className="flex min-h-11 items-center gap-2 rounded-sm px-1 text-xs font-bold hover:text-[#a12f35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a7849]">
            <ArrowLeft aria-hidden="true" size={15} /> {ko ? '홈페이지' : 'Homepage'}
          </a>
          <span aria-hidden="true" className="hidden text-xs font-bold tracking-[.18em] text-[#6c5438] sm:inline">SNSHERO / QUEST</span>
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
          <div aria-hidden="true" className="relative isolate h-[clamp(96px,18dvh,154px)] overflow-hidden border-b border-[#9b886d] bg-[#eac690] md:h-auto md:min-h-[430px] md:border-r md:border-b-0">
            <div className="quest-village-sun absolute top-[15%] right-[13%] h-10 w-10 bg-[#fff1b7] md:h-[74px] md:w-[74px]" />
            <div className="quest-village-hills pointer-events-none absolute inset-x-0 bottom-0 h-[68%] bg-[#a9ae78]" />
            <div className="quest-village-field pointer-events-none absolute inset-x-0 bottom-0 h-[46%] bg-[#6e8056]" />
            <span className="absolute top-2.5 left-2.5 z-20 bg-[#241c17] px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-[#fff1d2] md:top-5 md:left-5">
              {ko ? '엘윈마을' : 'ELWIN VILLAGE'}
            </span>
            <img src={`${villageArt}/buildings/elwin_library.webp`} alt="" decoding="async" draggable={false} className="absolute bottom-[8%] left-[20%] h-[84%] w-auto object-contain md:bottom-[16%] md:left-[4%] md:h-[65%]" />
            <img src={`${villageArt}/actors/clotharmor.webp`} alt="" decoding="async" draggable={false} className="absolute right-[19%] bottom-[4%] h-[88%] w-auto object-contain md:right-[12%] md:h-[65%]" />
            <img src={`${villageArt}/actors/rat.webp`} alt="" decoding="async" draggable={false} className="absolute right-[7%] bottom-[4%] h-[26%] w-auto object-contain md:right-[5%] md:bottom-[7%] md:h-[13%]" />
          </div>

          <form onSubmit={onStart} className="flex min-w-0 flex-col justify-center px-4 py-5 sm:px-7 md:px-8 md:py-8">
            <img src={getSnsLogoUrl(lang)} alt="SNSHero" className="mb-2 w-36 max-w-full object-contain object-left md:mb-4 md:w-44" />
            <p className="text-[10px] font-bold tracking-[.16em] text-[#805531]">{ko ? '오픈월드 액션 RPG' : 'OPEN-WORLD ACTION RPG'}</p>
            <h1 id="quest-start-heading" className="mt-1 text-[clamp(1.25rem,4vw,1.9rem)] leading-tight font-black">
              {ko ? '엘윈마을과 카단의 여정' : 'Kadan’s Journey'}
            </h1>
            <p className="mt-2 max-w-[36ch] text-xs leading-relaxed text-[#635340] sm:text-sm">
              {ko ? '동료를 만나고, 엘윈 너머의 세계를 탐험하세요.' : 'Meet your companions and explore the lands beyond Elwin.'}
            </p>

            <div className="mt-4 border-t border-[#d5c8b0] pt-3 md:mt-5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="quest-hero-name" className="text-xs font-bold">{strings.heroNameLabel}</label>
                {hud.hasSave && <span className="bg-[#ebe2cd] px-2 py-1 text-[10px] font-bold tabular-nums text-[#684b30]">EP. {episode}</span>}
              </div>
              <div className="flex items-center gap-1.5">
                <input id="quest-hero-name" data-testid="quest-name-input" name="hero" type="text" maxLength={16} autoComplete="off" value={heroName} onChange={(event) => onNameChange(event.target.value)} placeholder={strings.heroNamePlaceholder} className="min-h-11 min-w-0 flex-1 rounded-sm border border-[#a7977e] bg-white px-2.5 text-base font-bold md:text-sm" />
                <span className="grid size-11 shrink-0 place-items-center border border-[#d5c8b0] bg-[#f1e8d6]" role="img" aria-label={strings.weapon} title={strings.weapon}>
                  <QuestSpriteIcon sprite={`item-${hud.weapon}`} className="size-7" />
                </span>
                <span className="grid size-11 shrink-0 place-items-center border border-[#d5c8b0] bg-[#f1e8d6]" role="img" aria-label={strings.armor} title={strings.armor}>
                  <QuestSpriteIcon sprite={`item-${hud.armor}`} className="size-7" />
                </span>
              </div>
            </div>

            <button type="submit" data-testid="quest-play-btn" className="bq-btn-red mt-3 flex min-h-[50px] w-full items-center justify-between gap-2 px-4 text-left text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35]">
              {hud.hasSave ? strings.playContinue.replace('{ep}', String(hud.currentStage)) : strings.playNew}
              <ArrowRight size={18} className="shrink-0" aria-hidden="true" />
            </button>
            <button type="button" data-testid="quest-title-chapters-btn" onClick={onMap} className="bq-row mt-2 flex min-h-11 items-center justify-center gap-2 px-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a7849]">
              <BookOpen size={15} aria-hidden="true" /> {strings.openChapters}
            </button>
            {canShowInstallPwa && onInstallPwa && (
              <button
                type="button"
                data-testid="quest-title-pwa-install-btn"
                onClick={onInstallPwa}
                className="bq-row mt-2 flex min-h-11 items-center justify-center gap-2 border-[#9a7849] bg-[#f5e7c2] px-2 text-xs font-bold text-[#241c17] hover:bg-[#eedaa8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a7849]"
              >
                <Smartphone size={15} aria-hidden="true" /> {ko ? '홈 화면에 앱 설치' : 'Install App'}
              </button>
            )}

            {hud.hasSave && !confirmReset && (
              <button type="button" data-testid="quest-reset-btn" onClick={() => setConfirmReset(true)} className="mt-1 flex min-h-11 items-center gap-1.5 self-start text-xs font-bold text-[#8b3836] underline underline-offset-4">
                <RotateCcw size={13} aria-hidden="true" /> {strings.resetSave}
              </button>
            )}
            {hud.hasSave && confirmReset && (
              <div className="mt-3 border border-[#d2a7a0] bg-[#f9eeea] p-2">
                <p className="text-xs font-bold" role="status">{ko ? '저장된 모험 진행을 삭제할까요?' : 'Delete your saved adventure progress?'}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className="bq-row min-h-11 px-3 text-xs font-bold" onClick={() => setConfirmReset(false)}>{ko ? '취소' : 'Cancel'}</button>
                  <button type="button" className="bq-btn-red min-h-11 px-3 text-xs font-bold" onClick={() => { setConfirmReset(false); onReset(); }}>{ko ? '진행 삭제' : 'Delete progress'}</button>
                </div>
              </div>
            )}
          </form>
        </div>
        <footer className="border-t border-[#d5c8b0] bg-[#f1e8d6] px-4 py-2.5 text-center text-[11px] leading-relaxed text-[#635340]">
          {strings.controlsHintMobile}
        </footer>
      </div>
    </section>
  );
}
