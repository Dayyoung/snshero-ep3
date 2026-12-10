/**
 * src/landing/views/WebtoonSection.tsx
 *
 * Official 40-Episode Webtoon / Cartoon Reader View for SNSHero Static Landing (#webtoon).
 * Strictly complies with DESIGN.md OpenCode Terminal-Flat design:
 *   - Monospace typography (font-mono)
 *   - Flat surfaces (#fdfcfc, #201d1d) with 1px hairline borders
 *   - 0px container radii (rounded-none), max 4px button/badge radii (rounded-sm)
 *   - 44px+ minimum touch targets for all interactive controls
 *
 * Displays all 40 episodes (840+ panels) of 《눈히어로.com - 카단의 여정》
 * as a vertical continuous scrolling webtoon strip with panel images and clean dialogues.
 * Special visual effect letters (SFX cues) are cleanly removed.
 * Fullscreen / Lightbox mode features Left/Right pagination buttons with auto-advance to next episode.
 */

import { EXTERNAL_LINKS } from './types';
import { getEpisodeBridgeInfo } from './episodeBridge';
import WEBTOON_V2_MANIFEST_DATA from '../content/webtoonV2Manifest.json';
import episodesSchema from '../content/episodes.json';
import { isKoreanLanguage, tr } from './i18n';
import { getMediaReadProgressSummary, recordMediaEpisodeRead } from '../hearthstone/storage';

const EPISODES_SSOT: { ep: number; titleKo: string; titleEn: string }[] = episodesSchema;

export interface WebtoonV2Episode {
  episodeNumber: number;
  titleKo: string;
  titleEn: string;
  ko: string[];
  en: string[];
}

const V2_MANIFEST = WEBTOON_V2_MANIFEST_DATA as unknown as Record<string, WebtoonV2Episode>;

function getV2Slices(epNum: number, isKo: boolean): string[] {
  const entry = V2_MANIFEST[String(epNum)];
  if (!entry) return [];
  return isKo ? entry.ko || [] : entry.en || [];
}

let currentWebtoonEpisode: number = 1;
let isWebtoonIndexOpen: boolean = false;
let currentVoiceCut: number = 1;

// Lightbox (Fullscreen Zoom) State
let zoomedEpisode: number = 1;
let zoomedSceneIndex: number | null = null; // null indicates lightbox is closed

export function getWebtoonEpisodeNum(): number {
  return currentWebtoonEpisode;
}

export function setWebtoonEpisodeNum(ep: number, updateUrl: boolean = true): void {
  if (typeof ep !== 'number' || isNaN(ep)) ep = 1;
  currentWebtoonEpisode = Math.max(1, Math.min(40, Math.floor(ep)));

  if (updateUrl && typeof window !== 'undefined') {
    try {
      const url = new URL(window.location.href);
      url.hash = '';
      if (/\/webtoon\/ep-\d+\/?$/i.test(url.pathname)) {
        url.pathname = url.pathname.replace(/\/ep-\d+\/?$/i, `/ep-${currentWebtoonEpisode}`);
        url.searchParams.delete('ep');
      } else {
        url.searchParams.set('ep', String(currentWebtoonEpisode));
      }
      window.history.replaceState({ view: 'webtoon', ep: currentWebtoonEpisode }, '', url.toString());
    } catch {
      // Ignore URL replacement errors in sandboxed iframes
    }
  }
}

export function initWebtoonEpisodeFromUrl(): void {
  if (typeof window === 'undefined') return;
  const pathMatch = (window.location.pathname || '').match(/\/webtoon\/ep-(\d+)/i);
  const searchMatch = (window.location.search || '').match(/[?&]ep=(\d+)/);
  const hashMatch = (window.location.hash || '').match(/ep=(\d+)/);
  const match = pathMatch || searchMatch || hashMatch;
  if (match && match[1]) {
    const epNum = parseInt(match[1], 10);
    if (!isNaN(epNum) && epNum >= 1 && epNum <= 40) {
      currentWebtoonEpisode = epNum;
    }
  }
}

export function isWebtoonLightboxOpen(): boolean {
  return zoomedSceneIndex !== null;
}

export function closeWebtoonLightbox(): void {
  zoomedSceneIndex = null;
}

export function handleWebtoonAction(action: string, target?: HTMLElement): void {
  if (action === 'webtoon-prev-episode') {
    if (currentWebtoonEpisode > 1) {
      setWebtoonEpisodeNum(currentWebtoonEpisode - 1);
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  } else if (action === 'webtoon-next-episode') {
    if (currentWebtoonEpisode < 40) {
      setWebtoonEpisodeNum(currentWebtoonEpisode + 1);
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  } else if (action === 'webtoon-jump-episode') {
    const epAttr = target?.getAttribute('data-episode');
    if (epAttr) {
      const epNum = parseInt(epAttr, 10);
      if (!isNaN(epNum)) {
        setWebtoonEpisodeNum(epNum);
        isWebtoonIndexOpen = false;
        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  } else if (action === 'webtoon-select-episode') {
    const select = target as HTMLSelectElement | null;
    if (select && select.value) {
      const val = parseInt(select.value, 10);
      if (!isNaN(val)) {
        setWebtoonEpisodeNum(val);
        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  } else if (action === 'webtoon-toggle-index') {
    isWebtoonIndexOpen = !isWebtoonIndexOpen;
  } else if (action === 'webtoon-select-voice-cut') {
    const cutVal = Number(target?.getAttribute('data-cut') || '1');
    if (cutVal >= 1 && cutVal <= 5) {
      currentVoiceCut = cutVal;
    }
  } else if (action === 'webtoon-zoom-image') {
    const epAttr = target?.getAttribute('data-episode');
    const sceneAttr = target?.getAttribute('data-scene-index');
    const epNum = epAttr ? parseInt(epAttr, 10) : currentWebtoonEpisode;
    const sceneIdx = sceneAttr ? parseInt(sceneAttr, 10) : 0;
    
    zoomedEpisode = isNaN(epNum) ? currentWebtoonEpisode : Math.max(1, Math.min(40, epNum));
    zoomedSceneIndex = isNaN(sceneIdx) ? 0 : Math.max(0, sceneIdx);
  } else if (action === 'webtoon-close-zoom') {
    zoomedSceneIndex = null;
  } else if (action === 'webtoon-lightbox-prev') {
    if (zoomedSceneIndex === null) return;
    if (zoomedSceneIndex > 0) {
      zoomedSceneIndex -= 1;
    } else if (zoomedEpisode > 1) {
      // Move to the last slice of previous episode
      zoomedEpisode -= 1;
      setWebtoonEpisodeNum(zoomedEpisode);
      const prevSlices = getV2Slices(zoomedEpisode, isKoreanLanguage());
      zoomedSceneIndex = Math.max(0, prevSlices.length - 1);
    }
  } else if (action === 'webtoon-lightbox-next') {
    if (zoomedSceneIndex === null) return;
    const curSlices = getV2Slices(zoomedEpisode, isKoreanLanguage());
    if (zoomedSceneIndex < curSlices.length - 1) {
      zoomedSceneIndex += 1;
    } else if (zoomedEpisode < 40) {
      // Reached the end of current episode -> Advance to next episode
      zoomedEpisode += 1;
      setWebtoonEpisodeNum(zoomedEpisode);
      zoomedSceneIndex = 0;
    }
  } else if (action === 'webtoon-scroll-top') {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}

export function renderWebtoonSection(): string {
  initWebtoonEpisodeFromUrl();

  const cacheBustVer = `20261203`;
  const ep = currentWebtoonEpisode;
  const isKo = isKoreanLanguage();
  const bridge = getEpisodeBridgeInfo(ep);
  const epData = V2_MANIFEST[String(ep)];
  const rawTitle = isKo
    ? EPISODES_SSOT[ep - 1]?.titleKo || epData?.titleKo || `제 ${ep}화`
    : EPISODES_SSOT[ep - 1]?.titleEn || epData?.titleEn || `Episode ${ep}`;
  const slices = getV2Slices(ep, isKo);
  const totalPanels = slices.length;
  const fallbackThumb = isKo ? '/webtoon-v2/thumb_webtoon_ko.webp' : '/webtoon-v2/thumb_webtoon_en.webp';

  // Build Lightbox modal HTML if active
  let lightboxModalHtml = '';
  if (zoomedSceneIndex !== null) {
    const curEp = zoomedEpisode;
    const curEpData = V2_MANIFEST[String(curEp)];
    const curTitle = isKo
      ? EPISODES_SSOT[curEp - 1]?.titleKo || curEpData?.titleKo || `제 ${curEp}화`
      : EPISODES_SSOT[curEp - 1]?.titleEn || curEpData?.titleEn || `Episode ${curEp}`;
    const curSlices = getV2Slices(curEp, isKo);
    const maxIdx = Math.max(0, curSlices.length - 1);
    const validIdx = Math.max(0, Math.min(maxIdx, zoomedSceneIndex));
    const rawImgSrc = curSlices[validIdx] || fallbackThumb;
    const imgSrc = rawImgSrc ? `${rawImgSrc}${rawImgSrc.includes('?') ? '&' : '?'}v=${cacheBustVer}` : fallbackThumb;
    const isFirstPanelOfFirstEp = curEp <= 1 && validIdx <= 0;
    const isLastPanelOfLastEp = curEp >= 40 && validIdx >= maxIdx;
    const isAtEpisodeEnd = validIdx >= maxIdx;

    lightboxModalHtml = `
      <div
        id="webtoon-lightbox-modal"
        class="fixed inset-0 z-50 bg-[#231e19]/95 flex flex-col justify-between p-2 sm:p-4 select-none backdrop-blur-md"
      >
        <!-- Lightbox Top Controls Bar -->
        <header class="w-full max-w-6xl mx-auto flex items-center justify-between gap-3 px-2 sm:px-4 py-2 border-b-2 border-[#ddd7c2]/40 text-[#f6efe0] shrink-0">
          <div class="flex items-center gap-2 truncate">
            <span class="promo-badge-gold px-2 py-0.5 text-[10px] shrink-0">
              EP.${String(curEp).padStart(2, '0')}
            </span>
            <span class="text-xs sm:text-sm font-black text-[#fdfcfc] truncate">
              ${isKo ? `제${curEp}화` : `EP.${String(curEp).padStart(2, '0')}`} ${curTitle}
            </span>
            <span class="font-mono text-xs text-[#f5d27a] font-bold shrink-0">
              [${validIdx + 1} / ${curSlices.length}]
            </span>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-action="webtoon-close-zoom"
              class="promo-btn-secondary px-4 text-xs"
              title="${tr('전체화면 닫기 (ESC)', 'Close Fullscreen (ESC)', '全画面を閉じる (ESC)')}"
            >
              <span>✕ ${tr('닫기', 'Close', '閉じる')}</span>
            </button>
          </div>
        </header>

        <!-- Lightbox Center: Image with Left / Right Navigation Buttons -->
        <div class="relative w-full flex-1 flex items-center justify-center my-2 overflow-hidden px-1 sm:px-16">
          <!-- Prev Button (Left) -->
          <button
            type="button"
            data-action="webtoon-lightbox-prev"
            ${isFirstPanelOfFirstEp ? 'disabled' : ''}
            class="absolute left-2 sm:left-4 z-20 w-12 sm:w-14 h-16 sm:h-24 bg-[#fdfcfc] hover:bg-[#f5d27a] text-[#231e19] disabled:opacity-25 border-2 border-[#231e19] text-xl sm:text-2xl font-black rounded-sm flex items-center justify-center cursor-pointer transition shadow-[3px_3px_0_#000]"
            aria-label="${tr('이전 컷 보기', 'Previous Slice', '前のカット')}"
            title="${validIdx === 0 && curEp > 1 ? tr('이전 화 마지막 컷으로 이동', 'Go to last slice of previous episode', '前話の最後のカットへ移動') : tr('이전 컷 (◀)', 'Previous Slice (◀)', '前のカット (◀)')}"
          >
            ◀
          </button>

          <!-- Current Slice Image -->
          <div class="relative max-h-full max-w-full flex items-center justify-center overflow-y-auto">
            <img
              src="${imgSrc}"
              alt="EP.${curEp} #${validIdx + 1}"
              class="max-h-[72vh] sm:max-h-[78vh] w-auto max-w-full object-contain bg-white rounded-sm border-2 border-[#ddd7c2] shadow-2xl transition-all"
              onerror="this.onerror=null; this.src='${fallbackThumb}';"
            />
          </div>

          <!-- Next Button (Right) -->
          <button
            type="button"
            data-action="webtoon-lightbox-next"
            ${isLastPanelOfLastEp ? 'disabled' : ''}
            class="absolute right-2 sm:right-4 z-20 w-12 sm:w-14 h-16 sm:h-24 ${
              isAtEpisodeEnd ? 'bg-[#9f1d20] text-[#fdfcfc] hover:bg-[#b4252a]' : 'bg-[#fdfcfc] hover:bg-[#f5d27a] text-[#231e19]'
            } disabled:opacity-25 border-2 border-[#231e19] text-xl sm:text-2xl font-black rounded-sm flex flex-col items-center justify-center cursor-pointer transition shadow-[3px_3px_0_#000]"
            aria-label="${tr('다음 컷 보기', 'Next Slice', '次のカット')}"
            title="${isAtEpisodeEnd ? tr('다음 화로 이동 (▶)', 'Go to Next Episode (▶)', '次話へ移動 (▶)') : tr('다음 컷 (▶)', 'Next Slice (▶)', '次のカット (▶)')}"
          >
            <span>▶</span>
            ${
              isAtEpisodeEnd && curEp < 40
                ? `<span class="text-[9px] font-black tracking-tight uppercase mt-0.5">${tr('다음화', 'NEXT EP', '次話')}</span>`
                : ''
            }
          </button>
        </div>

        <!-- Lightbox Bottom Episode Navigation / CTA Bar -->
        <footer class="w-full max-w-4xl mx-auto px-4 py-3 bg-[#ddd7c2] border-2 border-[#231e19] rounded-sm text-[#231e19] space-y-2 shrink-0">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-2 font-mono font-black">
              <span>WEBTOON EP.${String(curEp).padStart(2, '0')}</span>
              <span class="text-[#9f1d20]">${validIdx + 1}</span>
              <span class="opacity-50">/</span>
              <span>${curSlices.length}</span>
              ${
                isAtEpisodeEnd && curEp < 40
                  ? `<span class="ml-2 px-2 py-0.5 bg-[#f5d27a] border border-[#231e19] text-[#231e19] font-black text-[10px] rounded-sm">▶ ${tr('누르면 다음 화 이동', 'Click ▶ for Next Episode', '▶で次話へ移動')}</span>`
                  : ''
              }
            </div>
            ${
              isAtEpisodeEnd
                ? `
            <div class="flex flex-wrap items-center gap-2">
              <a
                href="/book.html?ep=${curEp}"
                class="promo-btn-secondary text-xs"
              >
                📖 ${tr(`제${curEp}화 원작 소설 읽기`, `Read EP.${curEp} Novel`)}
              </a>
              <a
                href="/game?mode=story&ep=${curEp}&rhythm=on&utm_source=webtoon_lightbox"
                class="promo-btn-primary text-xs"
              >
                ⚔ ${tr(`제${curEp}화 보스전 플레이 →`, `Play EP.${curEp} Boss →`)}
              </a>
            </div>
            `
                : ''
            }
          </div>
        </footer>
      </div>
    `;
  }

  return `
    <div class="w-full flex flex-col text-[#231e19] select-none bg-[#faf7f0]">
      <!-- 1. Sub-Navigation Controls Bar -->
      <section class="w-full bg-[#f1ecdf]/95 border-b-2 border-[#231e19] backdrop-blur-md sticky top-16 z-30">
        <div class="w-full max-w-4xl mx-auto px-4 py-3 sm:px-6">
          <div class="flex flex-wrap items-center justify-between gap-2.5">
            <!-- Left: Badge & Title -->
            <div class="flex items-center gap-2.5 truncate">
              <span class="promo-badge-gold px-2.5 py-0.5 text-[11px] shrink-0">
                WEBTOON EP.${String(ep).padStart(2, '0')}
              </span>
              <span class="text-xs sm:text-sm font-black text-[#231e19] truncate">
                ${rawTitle}
              </span>
              <span class="font-mono text-[11px] text-[#5b5146] font-bold shrink-0 hidden sm:inline">
                (${totalPanels}${tr('컷', ' panels', 'カット')})
              </span>
            </div>

            <!-- Right: External Link & Index Toggle -->
            <div class="flex items-center gap-2 shrink-0">
              <a
                href="${EXTERNAL_LINKS.naverWebtoon}"
                target="_blank"
                rel="noopener noreferrer"
                class="promo-btn-secondary px-3 text-xs"
              >
                <span>${tr('네이버 웹툰 ↗', 'Naver Webtoon ↗', 'NAVERウェブトゥーン ↗')}</span>
              </a>

              <button
                type="button"
                data-action="webtoon-toggle-index"
                class="promo-btn-parchment px-3.5 text-xs"
                title="${tr('전체 40화 목차 보기', 'View All 40 Episodes', '全40話の目次を表示')}"
              >
                <span>${isWebtoonIndexOpen ? tr('목차 닫기 ▲', 'Close Index ▲', '目次を閉じる ▲') : tr('전체 회차 ▼', 'All Episodes ▼', '全話一覧 ▼')}</span>
              </button>
            </div>
          </div>

          <!-- Quick Navigation Bar -->
          <div class="flex items-center justify-between gap-2 pt-3 border-t border-[#231e19]/20 mt-2.5">
            <!-- Prev Episode -->
            <button
              type="button"
              data-action="webtoon-prev-episode"
              ${ep <= 1 ? 'disabled' : ''}
              class="promo-btn-secondary px-3.5 text-xs"
              aria-label="${tr('이전 화', 'Previous Episode', '前の話')}"
            >
              ◀ ${tr('이전화', 'Prev', '前話')}
            </button>

            <!-- Dropdown Episode Selector -->
            <div class="flex items-center gap-1.5 flex-1 max-w-xs mx-auto">
              <select
                id="webtoon-episode-select"
                data-action="webtoon-select-episode"
                class="w-full px-3 py-2 bg-[#fdfcfc] text-[#231e19] border-2 border-[#231e19] text-xs font-black rounded-sm min-h-[44px] cursor-pointer focus:outline-none text-center"
              >
                ${Array.from({ length: 40 }, (_, idx) => {
                  const num = idx + 1;
                  const title = isKo
                    ? EPISODES_SSOT[idx]?.titleKo || `제 ${num}화`
                    : EPISODES_SSOT[idx]?.titleEn || `Episode ${num}`;
                  const epPrefix = isKo ? `제${num}화` : `EP.${String(num).padStart(2, '0')}`;
                  return `
                    <option value="${num}" ${num === ep ? 'selected' : ''}>
                      ${epPrefix} - ${title}
                    </option>
                  `;
                }).join('')}
              </select>
            </div>

            <!-- Next Episode -->
            <button
              type="button"
              data-action="webtoon-next-episode"
              ${ep >= 40 ? 'disabled' : ''}
              class="promo-btn-primary px-4 text-xs"
              aria-label="${tr('다음 화', 'Next Episode', '次の話')}"
            >
              ${tr('다음화', 'Next', '次話')} ▶
            </button>
          </div>
        </div>

        <!-- 40-Episode Quick Drawer (If Toggled Open) -->
        ${
          isWebtoonIndexOpen
            ? `
          <div class="w-full max-w-4xl mx-auto px-4 py-4 sm:px-6 bg-[#fdfcfc] border-t-2 border-[#231e19]">
            <div class="flex items-center justify-between pb-2 mb-3 border-b border-[#231e19]/20">
              <span class="text-xs font-black text-[#231e19]">
                ${tr(
                  '웹툰 40화 전편 에피소드 선택 (클릭 시 즉시 이동)',
                  'Select from all 40 Webtoon Episodes (Click to jump)',
                  'ウェブトゥーン全40話選択（クリックで移動）'
                )}
              </span>
              <button
                type="button"
                data-action="webtoon-toggle-index"
                class="promo-btn-secondary min-h-[44px] px-3 text-xs"
              >
                [${tr('닫기', 'Close', '閉じる')} ✕]
              </button>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-[320px] overflow-y-auto pr-1">
              ${Array.from({ length: 40 }, (_, idx) => {
                const num = idx + 1;
                const title = isKo
                  ? EPISODES_SSOT[idx]?.titleKo || `제 ${num}화`
                  : EPISODES_SSOT[idx]?.titleEn || `Episode ${num}`;
                const isCurrent = num === ep;
                const epBadge = isKo ? `[${num}화]` : `[EP.${String(num).padStart(2, '0')}]`;
                return `
                  <button
                    type="button"
                    data-action="webtoon-jump-episode"
                    data-episode="${num}"
                    class="px-2.5 py-2 text-left text-xs rounded-sm border-2 transition truncate min-h-[44px] cursor-pointer ${
                      isCurrent
                        ? 'bg-[#231e19] text-[#f5d27a] border-[#231e19] font-black'
                        : 'bg-[#faf7f0] text-[#231e19] border-[#231e19]/35 hover:border-[#231e19] hover:bg-[#ddd7c2]'
                    }"
                    title="${epBadge} ${title}"
                  >
                    <span class="font-mono font-black ${isCurrent ? 'text-[#f5d27a]' : 'text-[#9f1d20]'} mr-1">${epBadge}</span>
                    <span class="truncate">${title}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        `
            : ''
        }
      </section>

      <!-- 2. Episode Banner Card -->
      <section class="w-full border-b-2 border-[#231e19]/15 bg-[#faf7f0] py-8 sm:py-10 px-4 text-center">
        <div class="w-full max-w-3xl mx-auto space-y-3">
          <div class="flex flex-wrap items-center justify-center gap-2">
            <span class="promo-badge-gold px-3 py-1 text-[10px]">
              CANONICAL WEBTOON STRIP
            </span>
            <span class="font-mono text-xs font-black text-[#5b5146]">
              ${tr(`제 ${ep}화 / 40부작`, `Episode ${ep} / 40 Series`, `第${ep}話 / 全40部作`)}
            </span>
          </div>
          <h1 class="break-keep text-2xl sm:text-3xl md:text-4xl font-black text-[#231e19] tracking-tight m-0">
            ${rawTitle}
          </h1>
          <p class="text-xs sm:text-sm text-[#5b5146] m-0 pt-0.5 break-keep">
            ${tr(
              `화면을 아래로 스크롤하여 컷신과 대사를 순서대로 감상하세요. (총 ${totalPanels}컷 · 클릭 시 전체화면 좌우 넘김 지원)`,
              `Scroll down to read panels and dialogues in sequence. (${totalPanels} panels total · Click any panel for fullscreen reader)`,
              `下にスクロールしてカットとセリフを順番にお楽しみください。（全${totalPanels}カット・クリックで全画面左右ページめくり対応）`
            )}
          </p>

          <!-- MKT-053: Studio Voiceover Narration Sync Bar (200 Tracks) -->
          <div data-testid="webtoon-voice-sync-bar" class="mt-4 p-3.5 rounded-sm bg-[#ddd7c2] border-2 border-[#231e19] shadow-[3px_3px_0_#231e19] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-left">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-xs font-black text-[#231e19]">
                🎧 ${tr('성우 풀보이스:', 'Studio Voice:')}
              </span>
              ${[1, 2, 3, 4, 5]
                .map(
                  (cNum) => `<button
                type="button"
                data-action="webtoon-select-voice-cut"
                data-cut="${cNum}"
                class="min-h-[44px] min-w-[44px] px-2.5 py-1 rounded-sm font-mono text-[11px] font-black border-2 border-[#231e19] cursor-pointer transition ${
                  currentVoiceCut === cNum
                    ? 'bg-[#231e19] text-[#f5d27a]'
                    : 'bg-[#fdfcfc] text-[#231e19] hover:bg-[#f5d27a]'
                }"
              >Cut ${cNum}</button>`,
                )
                .join('')}
            </div>
            <audio
              controls
              preload="none"
              src="/hs-assets/snshero-audio/story/ep${String(ep).padStart(2, '0')}_cut${currentVoiceCut}.mp3"
              class="h-10 w-full sm:w-64"
            ></audio>
          </div>

          <!-- MKT-071(1,3) & MKT-065(1): Dynamic KO/EN YouTube Video & EP.31/EP.38 Clean Fallback Bar -->
          <div data-testid="webtoon-youtube-companion-bar" class="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
            <a
              href="${
                ep === 38
                  ? isKo
                    ? 'https://www.youtube.com/shorts/Lf2ZI9KrhHY'
                    : 'https://www.youtube.com/watch?v=qH-essuMM1w'
                  : ep === 31
                    ? isKo
                      ? 'https://www.youtube.com/shorts/uEXB-kGnfPk'
                      : 'https://www.youtube.com/shorts/4w-h1EEC2sc'
                    : isKo
                      ? 'https://www.youtube.com/playlist?list=PLVch67W9z4TA'
                      : 'https://www.youtube.com/playlist?list=PLFvV2raCoFww'
              }"
              data-testid="webtoon-youtube-companion-link"
              target="_blank"
              rel="noopener noreferrer"
              class="promo-btn-secondary text-xs"
            >
              <span>🎬 ${
                ep === 38
                  ? isKo
                    ? '제38화 공식 클린 영상 보기 (YouTube) ↗'
                    : 'Watch EP.38 Official EN Dub Video ↗'
                  : ep === 31
                    ? isKo
                      ? '제31화 보가트 원작 쇼츠 보기 ↗'
                      : 'Watch EP.31 Bogart Origin Shorts ↗'
                    : isKo
                      ? 'YouTube 국문 더빙 웹툰 재생목록 ↗'
                      : 'Official EN YouTube Playlist ↗'
              }</span>
            </a>
            ${
              ep === 31
                ? `<a
                    href="/game?mode=bogart&stake=250&utm_source=webtoon_ep31"
                    data-testid="webtoon-ep31-bogart-cta"
                    class="promo-btn-primary text-xs"
                  >🎲 ${tr('인게임 보가트의 도박장(250G) 바로 입장 →', "Play Bogart's Hall (250G) →")}</a>`
                : ''
            }
          </div>
        </div>
      </section>

      <!-- 3. Vertical Continuous Scroll Webtoon Strip -->
      <main class="w-full py-6 sm:py-10 px-2 sm:px-4 bg-[#faf7f0]">
        <div class="w-full max-w-[800px] mx-auto space-y-8 sm:space-y-10">
          ${
            slices.length === 0
              ? `
              <div class="p-8 text-center rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] shadow-[4px_4px_0_#231e19] space-y-2 mx-3 sm:mx-0">
                <p class="text-sm font-black text-[#231e19]">${tr('웹툰 이미지를 준비 중입니다.', 'Preparing webtoon panels...', 'ウェブトゥーン画像を準備中です。')}</p>
                <p class="text-xs text-[#5b5146]">${tr('잠시 후 다시 시도해 주세요.', 'Please try again shortly.', 'しばらくしてから再度お試しください。')}</p>
              </div>
            `
              : `
              <div
                data-testid="webtoon-v2-strip"
                class="w-full bg-white border-2 border-[#231e19] rounded-sm shadow-[4px_4px_0_#231e19] overflow-hidden flex flex-col gap-0"
              >
                ${slices
                  .map((slicePath, idx) => {
                    const imgSrc = `${slicePath}${slicePath.includes('?') ? '&' : '?'}v=${cacheBustVer}`;
                    return `
                  <img
                    src="${imgSrc}"
                    alt="EP.${ep} #${idx + 1}"
                    loading="${idx < 2 ? 'eager' : 'lazy'}"
                    decoding="async"
                    data-action="webtoon-zoom-image"
                    data-episode="${ep}"
                    data-scene-index="${idx}"
                    class="w-full h-auto block cursor-pointer"
                    onerror="this.onerror=null; this.src='${fallbackThumb}';"
                    title="${tr('클릭하여 전체화면 모드로 감상', 'Click to view in fullscreen mode', 'クリックして全画面モードで鑑賞')}"
                  />`;
                  })
                  .join('')}
              </div>
            `
          }

          <!-- Bottom Endmark & Episode Boss Card Bridge (MKT-029) -->
          <div class="pt-8 pb-4 px-2 sm:px-0 text-center border-t-2 border-[#231e19]/20 space-y-4">
            <div class="space-y-1">
              <span class="font-mono text-xs font-black text-[#9f1d20] tracking-widest uppercase">
                ${
                  ep === 40
                    ? tr(
                        '— 《카단의 여정》 웹툰 제40화 대단원 완결 —',
                        "— End of Kadan's Journey Webtoon Finale (EP.40) —",
                        '— 《カダンの旅》 ウェブトゥーン 第40話 大団円 完結 —',
                      )
                    : tr(
                        `— 《카단의 여정》 웹툰 제 ${ep}화 완독 —`,
                        `— End of Kadan's Journey Webtoon Episode ${ep} —`,
                        `— 《カダンの旅》 ウェブトゥーン 第${ep}話 読了 —`,
                      )
                }
              </span>
              <p class="text-xs text-[#5b5146] font-bold m-0">
                ${
                  ep === 40
                    ? tr(
                        '카단의 여정 웹툰 40부작 대단원이 완결되었습니다. 제1화부터 다시 감상하거나 원작 소설·보스전에 도전하세요!',
                        'The 40-episode webtoon saga is complete! Re-read from Episode 1 or challenge the boss battle.',
                        'ウェブトゥーン全40話が完結しました！第1話から読み直すかボス戦に挑戦しましょう。',
                      )
                    : tr(
                        '다음 에피소드에서 전설의 배틀과 스토리가 계속됩니다.',
                        'The legendary battles and story continue in the next episode.',
                        '次のエピソードでも伝説のバトルと物語が続きます。',
                      )
                }
              </p>
            </div>

            <div class="p-4 sm:p-5 rounded-sm bg-[#ddd7c2] border-2 border-[#231e19] text-left space-y-3 shadow-[4px_4px_0_#231e19]">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-3">
                  <img src="${bridge.bossImageUrl}" alt="${escapeHtml(isKo ? bridge.bossNameKo : bridge.bossNameEn)}" class="h-12 w-12 rounded-sm object-cover border-2 border-[#231e19] bg-[#231e19]" />
                  <div>
                    <div class="text-xs font-black text-[#231e19]">
                      ${escapeHtml(isKo ? bridge.bossNameKo : bridge.bossNameEn)} · ${tr('인게임 보스전 체험', 'Playable Boss Battle')}
                    </div>
                    <div data-testid="webtoon-media-reward-badge" class="text-[11px] font-bold text-[#9f1d20]">
                      ${(() => {
                        recordMediaEpisodeRead(ep);
                        const sum = getMediaReadProgressSummary();
                        return isKo
                          ? `🪙 회차 열람 +100G 성소 연동됨 (누적 ${sum.totalReadCount}/40화 · 10/40화 호칭 해금)`
                          : `🪙 +100G Seed Gold Synced (${sum.totalReadCount}/40 EPs · 10/40 Title Unlock)`;
                      })()}
                    </div>
                  </div>
                </div>
              </div>
              <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                ${
                  ep < 40
                    ? `<button
                  type="button"
                  data-action="webtoon-next-episode"
                  class="promo-btn-primary flex-1 min-h-[48px] text-xs sm:text-sm"
                >
                  <span>🎨 ${tr(`다음 화 읽기 (제${ep + 1}화) ▶`, `Read Next Episode (EP.${ep + 1}) ▶`)}</span>
                </button>`
                    : `<a
                  href="/book.html?ep=${ep}"
                  class="promo-btn-primary flex-1 min-h-[48px] text-xs sm:text-sm"
                >
                  <span>📖 ${tr('제40화 원작 소설 감상 ▶', 'Read EP.40 Novel ▶')}</span>
                </a>`
                }
                <a
                  href="/game?mode=story&ep=${ep}&rhythm=on&utm_source=webtoon_ep"
                  class="promo-btn-secondary min-h-[48px] text-xs sm:text-sm"
                >
                  <span>⚔ ${tr(`이번 화 보스 대전`, `Play EP.${ep} Boss`)}</span>
                </a>
              </div>
            </div>

            <!-- Big Prev / Top / Next Navigation Buttons -->
            <div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                data-action="webtoon-prev-episode"
                ${ep <= 1 ? 'disabled' : ''}
                class="promo-btn-secondary flex-1 min-h-[48px] text-xs sm:text-sm"
              >
                <span>◀ ${tr(`이전화 (제${Math.max(1, ep - 1)}화)`, `Prev (EP.${Math.max(1, ep - 1)})`, `前話 (第${Math.max(1, ep - 1)}話)`)}</span>
              </button>

              <button
                type="button"
                data-action="webtoon-scroll-top"
                class="promo-btn-parchment min-h-[48px] px-5 text-xs"
                title="${tr('맨 위로', 'Back to Top', 'ページ上部へ')}"
              >
                <span>${tr('맨 위로 ↑', 'Top ↑', '上へ ↑')}</span>
              </button>

              ${
                ep >= 40
                  ? `<button
                type="button"
                data-testid="webtoon-ep40-restart-btn"
                data-action="webtoon-jump-episode"
                data-episode="1"
                class="promo-btn-primary flex-1 min-h-[48px] text-xs sm:text-sm"
              >
                <span>🔄 ${tr('대단원 완결 · 제1화부터 다시 감상', 'Finale · Read Again from EP.1', '完結 · 第1話から読み直す')}</span>
              </button>`
                  : `<button
                type="button"
                data-action="webtoon-next-episode"
                class="promo-btn-primary flex-1 min-h-[48px] text-xs sm:text-sm"
              >
                <span>${tr(`다음화 (제${ep + 1}화)`, `Next (EP.${ep + 1})`, `次話 (第${ep + 1}話)`)} ▶</span>
              </button>`
              }
            </div>
          </div>

        </div>
      </main>

      <!-- 4. Lightbox Fullscreen Modal -->
      ${lightboxModalHtml}

    </div>
  `;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
