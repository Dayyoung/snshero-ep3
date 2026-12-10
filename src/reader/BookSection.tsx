/**
 * src/landing/views/BookSection.tsx
 *
 * Official 40-Episode Web Novel Reader View for SNSHero Static Landing (#book).
 * Strictly complies with DESIGN.md OpenCode Terminal-Flat design:
 *   - Monospace typography (font-mono)
 *   - Flat surfaces (#fdfcfc, #201d1d) with 1px hairline borders
 *   - 0px container radii (rounded-none), max 4px button/badge radii (rounded-sm)
 *   - 44px+ minimum touch targets for all interactive controls
 *
 * Renders the unabridged canonical text from public/novel-assets/episode_*.md.
 * Features:
 *   - Episode switcher (<select>, Prev/Next buttons, and full 40-episode index accordion drawer)
 *   - Clean, immersive reading layout without distracting UI clutter
 *   - Font size adjustment (A-, A+)
 *   - Hash query (?ep=N) synchronization
 */

import { EXTERNAL_LINKS } from './types';
import { getEpisodeBridgeInfo, getActLabel } from './episodeBridge';
import { getNovelRawEpisode } from '../content/novelRawEpisodes';
import { getNovelRawEpisodeEn } from '../content/novelRawEpisodesEn';
import episodesSchema from '../content/episodes.json';
import { isKoreanLanguage, tr } from './i18n';
import { getMediaReadProgressSummary, recordMediaEpisodeRead } from '../hearthstone/storage';

const EPISODES_SSOT: { ep: number; titleKo: string; titleEn: string }[] = episodesSchema;

export function isBookIndexOpen(): boolean {
  return isEpisodeListOpen;
}

export function closeBookIndex(): void {
  isEpisodeListOpen = false;
}

let currentBookEpisode: number = 1;
let isEpisodeListOpen: boolean = false;
let selectedTocAct: 0 | 1 | 2 | 3 | 4 = 0;
let isVoicePreviewOpen: boolean = false;
let isBossStatsOpen: boolean = false;
let bookFontSize: 'normal' | 'large' | 'xlarge' = 'normal';

export function getBookEpisode(): number {
  return currentBookEpisode;
}

function scrollToTopPage(): void {
  if (typeof window === 'undefined') return;
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  requestAnimationFrame(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  });
}

export function setBookEpisode(ep: number, updateUrl: boolean = true): void {
  if (typeof ep !== 'number' || isNaN(ep)) ep = 1;
  currentBookEpisode = Math.max(1, Math.min(40, Math.floor(ep)));
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem('hero_hs_last_novel_ep', String(currentBookEpisode));
      localStorage.setItem('snshero_last_novel_ep', String(currentBookEpisode));
    } catch {
      // Ignore storage quota errors
    }
  }

  if (updateUrl && typeof window !== 'undefined') {
    try {
      const url = new URL(window.location.href);
      url.hash = '';
      if (/\/(?:book|novel)\/ep-\d+\/?$/i.test(url.pathname)) {
        url.pathname = url.pathname.replace(/\/ep-\d+\/?$/i, `/ep-${currentBookEpisode}`);
        url.searchParams.delete('ep');
      } else {
        url.searchParams.set('ep', String(currentBookEpisode));
      }
      window.history.replaceState({ view: 'book', ep: currentBookEpisode }, '', url.toString());
    } catch {
      // Ignore if URL replacement fails in sandbox
    }
    scrollToTopPage();
  }
}

let savedResumeEpisodeNotice: number | null = null;

export function initBookEpisodeFromUrl(): void {
  if (typeof window === 'undefined') return;
  const pathMatch = (window.location.pathname || '').match(/\/(?:book|novel)\/ep-(\d+)/i);
  const searchMatch = (window.location.search || '').match(/[?&]ep=(\d+)/);
  const hashMatch = (window.location.hash || '').match(/ep=(\d+)/);
  const match = pathMatch || searchMatch || hashMatch;
  if (match && match[1]) {
    const epNum = parseInt(match[1], 10);
    if (!isNaN(epNum) && epNum >= 1 && epNum <= 40) {
      currentBookEpisode = epNum;
    }
  } else if (typeof localStorage !== 'undefined') {
    try {
      const lastReadRaw =
        localStorage.getItem('snshero_last_novel_ep') ||
        localStorage.getItem('hero_hs_last_novel_ep');
      const lastReadEp = lastReadRaw ? parseInt(lastReadRaw, 10) : 0;
      if (!isNaN(lastReadEp) && lastReadEp >= 2 && lastReadEp <= 40) {
        currentBookEpisode = lastReadEp;
        savedResumeEpisodeNotice = lastReadEp;
      } else {
        const profileRaw = localStorage.getItem('hero_hs_profile');
        if (profileRaw) {
          const parsed = JSON.parse(profileRaw) as { journeyMaxStageCleared?: number };
          const cleared = parsed?.journeyMaxStageCleared || 0;
          if (cleared > 0) {
            currentBookEpisode = Math.max(1, Math.min(40, cleared + 1));
          }
        }
      }
    } catch {
      // ignore storage parse error
    }
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem('hero_hs_last_novel_ep', String(currentBookEpisode));
      localStorage.setItem('snshero_last_novel_ep', String(currentBookEpisode));
    } catch {
      // ignore storage quota error
    }
  }
}

export function handleBookAction(action: string, target?: HTMLElement): void {
  if (action === 'book-prev-episode') {
    if (currentBookEpisode > 1) {
      setBookEpisode(currentBookEpisode - 1);
    }
  } else if (action === 'book-next-episode') {
    if (currentBookEpisode < 40) {
      setBookEpisode(currentBookEpisode + 1);
    }
  } else if (action === 'book-jump-episode') {
    const epAttr = target?.getAttribute('data-episode');
    if (epAttr) {
      const epNum = parseInt(epAttr, 10);
      if (!isNaN(epNum)) {
        setBookEpisode(epNum);
        isEpisodeListOpen = false;
      }
    }
  } else if (action === 'book-select-episode') {
    const select = target as HTMLSelectElement | null;
    if (select && select.value) {
      const val = parseInt(select.value, 10);
      if (!isNaN(val)) setBookEpisode(val);
    }
  } else if (action === 'book-toggle-index') {
    isEpisodeListOpen = !isEpisodeListOpen;
  } else if (action === 'book-close-index') {
    isEpisodeListOpen = false;
  } else if (action === 'book-select-toc-act') {
    const actAttr = Number(target?.getAttribute('data-act') || '0');
    if (actAttr >= 0 && actAttr <= 4) {
      selectedTocAct = actAttr as 0 | 1 | 2 | 3 | 4;
    }
  } else if (action === 'book-toggle-voice') {
    isVoicePreviewOpen = !isVoicePreviewOpen;
  } else if (action === 'book-toggle-boss') {
    isBossStatsOpen = !isBossStatsOpen;
  } else if (action === 'book-font-normal') {
    bookFontSize = 'normal';
  } else if (action === 'book-font-large') {
    bookFontSize = 'large';
  } else if (action === 'book-font-xlarge') {
    bookFontSize = 'xlarge';
  } else if (action === 'book-scroll-top') {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}

/**
 * Parses raw markdown novel text into structured sections:
 * Title, Scope citation, and paragraphs/dialogues.
 */
interface ParsedNovel {
  mainTitle: string;
  sourceScope: string;
  paragraphs: string[];
}

function parseRawNovel(rawText: string, fallbackEp: number): ParsedNovel {
  const isKo = isKoreanLanguage();
  if (!rawText || !rawText.trim()) {
    return {
      mainTitle: isKo
        ? `눈히어로.com - 카단의 여정 제 ${fallbackEp}화`
        : `SNSHero.com - Kadan's Journey Episode ${fallbackEp}`,
      sourceScope: '',
      paragraphs: [
        tr(
          '소설 본문을 불러오는 중입니다...',
          'Loading novel episode text...',
          '小説の本文を読み込んでいます...'
        ),
      ],
    };
  }

  const lines = rawText.split('\n');
  let mainTitle = '';
  let sourceScope = '';
  const bodyLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!mainTitle && line.startsWith('# ')) {
      mainTitle = line.replace(/^#\s*/, '').trim();
    } else if (!sourceScope && line.startsWith('> ')) {
      sourceScope = line.replace(/^>\s*/, '').trim();
    } else {
      bodyLines.push(lines[i]);
    }
  }

  // Join and split by double newlines to form pure paragraphs
  const rawParagraphs = bodyLines.join('\n').split(/\n\s*\n/);
  const cleanParagraphs: string[] = [];

  for (const para of rawParagraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    // Strip trailing promotion or delimiter blocks if present
    if (
      trimmed.startsWith('==') ||
      trimmed.includes('소설 관련 카드게임 플레이를 원하시나요') ||
      trimmed.includes('Want to play the card game based on the novel')
    ) {
      continue;
    }
    cleanParagraphs.push(trimmed);
  }

  if (!mainTitle) {
    mainTitle = isKo
      ? `눈히어로.com - 카단의 여정 제 ${fallbackEp}화`
      : `SNSHero.com - Kadan's Journey Episode ${fallbackEp}`;
  }

  return {
    mainTitle,
    sourceScope,
    paragraphs: cleanParagraphs,
  };
}

export function renderBookSection(): string {
  initBookEpisodeFromUrl();

  const ep = currentBookEpisode;
  const isKo = isKoreanLanguage();
  const bridge = getEpisodeBridgeInfo(ep);
  const rawContent = isKo ? getNovelRawEpisode(ep) : getNovelRawEpisodeEn(ep) || getNovelRawEpisode(ep);
  const parsed = parseRawNovel(rawContent, ep);
  const epTitle = isKo
    ? EPISODES_SSOT[ep - 1]?.titleKo || `제 ${ep}화`
    : EPISODES_SSOT[ep - 1]?.titleEn || `Episode ${ep}`;
  const canonicalH1 = isKo
    ? `눈히어로.com - 카단의 여정 ${ep}화 - ${epTitle}`
    : `SNSHero.com - Kadan's Journey Episode ${ep}: ${epTitle}`;

  const fontClass =
    bookFontSize === 'xlarge'
      ? 'text-[18px] sm:text-[21px] leading-[2.3]'
      : bookFontSize === 'large'
      ? 'text-[16px] sm:text-[19px] leading-[2.1]'
      : 'text-[15px] sm:text-[17px] leading-[1.9]';

  return `
    <div class="w-full flex flex-col text-[#231e19] select-none bg-[#faf7f0]">
      <!-- 1. Sub-Navigation Bar -->
      <section class="w-full bg-[#f1ecdf]/95 border-b-2 border-[#231e19] backdrop-blur-md sticky top-16 z-30">
        <div class="w-full max-w-5xl mx-auto px-4 py-3 sm:px-6">
          <div class="flex flex-wrap items-center justify-between gap-2.5">
            <!-- Left: Title & Episode Badge -->
            <div class="flex items-center gap-2.5">
              <span class="promo-badge-gold px-2.5 py-0.5 text-[11px]">
                EP.${String(ep).padStart(2, '0')}
              </span>
              <span class="text-xs sm:text-sm font-black text-[#231e19] truncate max-w-[200px] sm:max-w-md">
                ${epTitle}
              </span>
            </div>

            <!-- Right: Font Sizing & Index Drawer Toggle -->
            <div class="flex flex-wrap items-center gap-2">
              <!-- Font Size Buttons -->
              <div class="flex items-center border-2 border-[#231e19] rounded-sm overflow-hidden bg-[#fdfcfc]">
                <button
                  type="button"
                  data-action="book-font-normal"
                  class="min-h-[44px] min-w-[44px] px-2.5 text-xs font-black transition ${bookFontSize === 'normal' ? 'bg-[#231e19] text-[#f5d27a]' : 'text-[#231e19] hover:bg-[#ddd7c2]'} cursor-pointer"
                  title="${tr('보통 글자', 'Normal Font', '標準文字')}"
                >
                  ${tr('기본', 'A', '標準')}
                </button>
                <button
                  type="button"
                  data-action="book-font-large"
                  class="min-h-[44px] min-w-[44px] px-2.5 text-xs font-black border-x border-[#231e19]/25 transition ${bookFontSize === 'large' ? 'bg-[#231e19] text-[#f5d27a]' : 'text-[#231e19] hover:bg-[#ddd7c2]'} cursor-pointer"
                  title="${tr('큰 글자', 'Large Font', '大きく')}"
                >
                  ${tr('크게', 'A+', '大')}
                </button>
                <button
                  type="button"
                  data-action="book-font-xlarge"
                  class="min-h-[44px] min-w-[44px] px-2.5 text-xs font-black transition ${bookFontSize === 'xlarge' ? 'bg-[#231e19] text-[#f5d27a]' : 'text-[#231e19] hover:bg-[#ddd7c2]'} cursor-pointer"
                  title="${tr('아주 큰 글자', 'Extra Large Font', '特大')}"
                >
                  ${tr('더크게', 'A++', '特大')}
                </button>
              </div>

              <button
                type="button"
                data-action="book-toggle-voice"
                class="${isVoicePreviewOpen ? 'promo-btn-parchment' : 'promo-btn-secondary'} px-3 text-xs"
              >
                <span>🔊 ${tr('성우 보이스', 'Voice')}</span>
              </button>

              <button
                type="button"
                data-action="book-toggle-boss"
                class="${isBossStatsOpen ? 'promo-btn-parchment' : 'promo-btn-secondary'} px-3 text-xs"
              >
                <span>⚔ ${tr('등장 보스', 'Boss')}</span>
              </button>

              <!-- Full Episode List Toggle -->
              <button
                type="button"
                data-action="book-toggle-index"
                class="promo-btn-parchment px-3.5 text-xs"
                title="${tr('전체 40화 목차 보기', 'View All 40 Episodes', '全40話の目次を表示')}"
              >
                <span>${isEpisodeListOpen ? tr('목차 닫기 ▲', 'Close Index ▲', '目次を閉じる ▲') : tr('전체 목차 ▼', 'All Episodes ▼', '全話目次 ▼')}</span>
              </button>
            </div>
          </div>

          <!-- Quick Episode Controls Bar -->
          ${
            savedResumeEpisodeNotice && savedResumeEpisodeNotice === ep
              ? `<div data-testid="book-resume-banner" class="mt-2 rounded-sm border-2 border-[#231e19] bg-[#f5d27a] px-3 py-1.5 text-center text-[11px] font-black text-[#231e19]">
                  📖 ${tr(`마지막 읽던 제${ep}화 이어읽기로 자동 복원되었습니다.`, `Resumed from your last read Chapter (EP.${ep}).`)}
                </div>`
              : ''
          }
          <div class="flex items-center justify-between gap-2 pt-3 border-t border-[#231e19]/20 mt-2.5">
            <!-- Prev Episode Button -->
            <button
              type="button"
              data-action="book-prev-episode"
              ${ep <= 1 ? 'disabled' : ''}
              class="promo-btn-secondary px-3.5 text-xs"
              aria-label="${tr('이전 화', 'Previous Episode', '前の話')}"
            >
              ◀ ${tr('이전화', 'Prev', '前話')}
            </button>

            <!-- Dropdown Episode Selector -->
            <div class="flex items-center gap-1.5 flex-1 max-w-xs mx-auto">
              <select
                id="book-episode-select"
                data-action="book-select-episode"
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

            <!-- Next Episode Button -->
            <button
              type="button"
              data-action="book-next-episode"
              ${ep >= 40 ? 'disabled' : ''}
              class="promo-btn-primary px-4 text-xs"
              aria-label="${tr('다음 화', 'Next Episode', '次の話')}"
            >
              ${tr('다음화', 'Next', '次話')} ▶
            </button>
          </div>

          <!-- MKT-064(3): Climax Highlight Episode Quick-Jump Bar -->
          <div data-testid="book-climax-jump-bar" class="mt-2 pt-2 border-t border-[#231e19]/15 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
            <span class="font-mono text-[#a06d12] font-black mr-1">★ ${tr('명장면 바로가기:', 'Climax Jump:')}</span>
            ${[
              { n: 10, ko: '10화 이그니스', en: 'EP.10 Ignis' },
              { n: 18, ko: '18화 말라카이', en: 'EP.18 Malakai' },
              { n: 31, ko: '31화 모든 것을 건 손', en: 'EP.31 Bogart Gamble' },
              { n: 40, ko: '40화 루시안 결전', en: 'EP.40 Finale' },
            ]
              .map(
                (cl) => `<button
              type="button"
              data-action="book-jump-episode"
              data-episode="${cl.n}"
              class="min-h-[44px] px-2.5 py-1 rounded-sm border-2 border-[#231e19] text-[11px] font-black cursor-pointer transition ${
                ep === cl.n
                  ? 'bg-[#231e19] text-[#f5d27a]'
                  : 'bg-[#fdfcfc] text-[#231e19] hover:bg-[#ddd7c2]'
              }"
            >${isKo ? cl.ko : cl.en}</button>`,
              )
              .join('')}
          </div>
        </div>

        <!-- 40-Episode TOC Modal with Backdrop & ESC Dismiss (BLD-2709) -->
        ${
          isEpisodeListOpen
            ? `
          <div
            data-testid="book-toc-backdrop"
            data-action="book-close-index"
            class="fixed inset-0 z-50 flex items-center justify-center bg-[#231e19]/75 p-3 sm:p-6 backdrop-blur-sm"
          >
            <div
              data-action="book-toc-panel"
              class="w-full max-w-4xl rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] p-4 sm:p-6 shadow-[6px_6px_0_#231e19] max-h-[85dvh] flex flex-col"
            >
              <div class="flex items-center justify-between pb-2 mb-3 border-b-2 border-[#231e19]/20">
                <span class="text-xs sm:text-sm font-black text-[#231e19]">
                  ${tr(
                    '카단의 여정 40화 전편 목차 (원하는 화를 클릭하면 즉시 이동합니다)',
                    "Kadan's Journey — All 40 Episodes Index (Click any episode to jump)",
                    'カダンの旅 全40話目次（クリックで該当エピソードへ移動）'
                  )}
                </span>
                <button
                  type="button"
                  data-testid="book-toc-close-btn"
                  data-action="book-close-index"
                  class="promo-btn-secondary px-3 text-xs"
                >
                  [${tr('닫기', 'Close', '閉じる')} ✕]
                </button>
              </div>
              <div class="flex flex-wrap gap-1.5 mb-3">
                ${([0, 1, 2, 3, 4] as const)
                  .map(
                    (act) => `
                    <button
                      type="button"
                      data-action="book-select-toc-act"
                      data-act="${act}"
                      class="min-h-[44px] px-3 py-1.5 rounded-sm text-[11px] font-black border-2 border-[#231e19] cursor-pointer transition ${
                        selectedTocAct === act
                          ? 'bg-[#231e19] text-[#f5d27a]'
                          : 'bg-[#faf7f0] text-[#231e19] hover:bg-[#ddd7c2]'
                      }"
                    >
                      ${getActLabel(act)}
                    </button>
                  `,
                  )
                  .join('')}
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 overflow-y-auto pr-1 flex-1">
                ${Array.from({ length: 40 }, (_, idx) => idx + 1)
                  .filter((num) => {
                    if (selectedTocAct === 0) return true;
                    const actStart = (selectedTocAct - 1) * 10 + 1;
                    const actEnd = selectedTocAct * 10;
                    return num >= actStart && num <= actEnd;
                  })
                  .map((num) => {
                    const idx = num - 1;
                    const title = isKo
                      ? EPISODES_SSOT[idx]?.titleKo || `제 ${num}화`
                      : EPISODES_SSOT[idx]?.titleEn || `Episode ${num}`;
                    const isCurrent = num === ep;
                    const epBadge = isKo ? `[${num}화]` : `[EP.${String(num).padStart(2, '0')}]`;
                    return `
                    <button
                      type="button"
                      data-action="book-jump-episode"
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
                  })
                  .join('')}
              </div>
              ${
                selectedTocAct > 0
                  ? `
                <div class="mt-3 pt-2.5 border-t-2 border-[#231e19]/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span class="font-black text-[#231e19]">
                    ⚔ ${tr(`제${selectedTocAct}막 최종 보스 (${selectedTocAct * 10}화) 인게임 직접 도전`, `Battle Act ${selectedTocAct} Final Boss (EP.${selectedTocAct * 10})`)}
                  </span>
                  <a
                    href="/game?mode=story&ep=${selectedTocAct * 10}&rhythm=on&utm_source=book_toc_act"
                    class="promo-btn-primary text-xs"
                  >
                    ${tr(`제${selectedTocAct * 10}화 보스 레이드 →`, `Play EP.${selectedTocAct * 10} Boss →`)}
                  </a>
                </div>
              `
                  : ''
              }
            </div>
          </div>
        `
            : ''
        }

        ${
          isVoicePreviewOpen
            ? `
          <div class="w-full max-w-5xl mx-auto px-4 py-3 sm:px-6 bg-[#ddd7c2] border-t-2 border-[#231e19]">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="text-xs font-black text-[#231e19]">
                🔊 ${tr(`제${ep}화 스튜디오 성우 풀보이스 미리듣기`, `EP.${ep} Studio Full-Voice Narration Preview`)}
              </div>
              <audio controls preload="none" src="${bridge.voiceAudioUrl}" class="w-full sm:max-w-md h-10"></audio>
            </div>
          </div>
        `
            : ''
        }

        ${
          isBossStatsOpen
            ? `
          <div class="w-full max-w-5xl mx-auto px-4 py-3 sm:px-6 bg-[#ddd7c2] border-t-2 border-[#231e19]">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <img src="${bridge.bossImageUrl}" alt="${escapeHtml(isKo ? bridge.bossNameKo : bridge.bossNameEn)}" class="h-12 w-12 rounded-sm object-cover border-2 border-[#231e19] bg-[#231e19]" />
                <div>
                  <div class="text-xs font-black text-[#9f1d20]">
                    ${isKo ? bridge.bossNameKo : bridge.bossNameEn} · HP ${bridge.bossHp}
                  </div>
                  <div class="text-[11px] font-bold text-[#3d342b]">
                    ${isKo ? bridge.bossRoleKo : bridge.bossRoleEn}
                  </div>
                </div>
              </div>
              <a
                href="/game?mode=story&ep=${ep}&rhythm=on&utm_source=book_header_boss"
                class="promo-btn-primary text-xs"
              >
                ⚔ ${tr(`제${ep}화 보스전 직접 격파하기`, `Challenge EP.${ep} Boss`)}
              </a>
            </div>
          </div>
        `
            : ''
        }
      </section>

      <!-- 2. Novel Content Body (Warm Ivory Paper + Ink Frame) -->
      <main class="w-full bg-[#faf7f0] py-8 sm:py-12 px-3 sm:px-6 md:px-8">
        <article class="rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] shadow-[5px_5px_0_#231e19] w-full max-w-3xl mx-auto p-5 sm:p-10 md:p-12 space-y-8 select-text">
          <!-- Novel Title Header -->
          <header class="space-y-3 pb-6 border-b-2 border-[#231e19]/20 text-center sm:text-left">
            <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span class="promo-badge-gold px-2.5 py-0.5 text-[10px]">
                CANONICAL NOVEL
              </span>
              <span class="font-mono text-xs font-black text-[#5b5146]">
                ${tr(`제 ${ep}화 / 총 40화 완결`, `Episode ${ep} / 40 Complete`, `第${ep}話 / 全40話完結`)}
              </span>
            </div>

            <h1 class="break-keep text-xl sm:text-2xl md:text-3xl font-black text-[#231e19] tracking-tight m-0 leading-snug">
              ${escapeHtml(canonicalH1)}
            </h1>

            ${
              parsed.sourceScope
                ? `
              <div class="inline-block px-3 py-1.5 bg-[#ddd7c2]/70 border-l-4 border-[#9f1d20] text-xs font-bold text-[#3d342b] rounded-r-sm">
                ${parsed.sourceScope}
              </div>
            `
                : ''
            }
          </header>

          <!-- Novel Paragraphs -->
          <div class="space-y-6 sm:space-y-7 ${fontClass} text-[#231e19] font-normal">
            ${parsed.paragraphs
              .map((para) => {
                const isDialogue =
                  para.startsWith('“') ||
                  para.startsWith('"') ||
                  para.startsWith('\'') ||
                  para.startsWith('‘') ||
                  para.startsWith('「');

                if (isDialogue) {
                  return `
                    <p class="m-0 font-bold text-[#231e19] pl-3 sm:pl-4 border-l-4 border-[#9f1d20] bg-[#f1ecdf] py-2 pr-3 rounded-r-sm">
                      ${escapeHtml(para)}
                    </p>
                  `;
                }

                return `
                  <p class="m-0 text-[#231e19] text-justify">
                    ${escapeHtml(para)}
                  </p>
                `;
              })
              .join('')}
          </div>

          <!-- Episode Completion Endmark & In-Game Boss Bridge -->
          <div class="pt-10 pb-4 text-center border-t-2 border-[#231e19]/20 space-y-4">
            <div class="space-y-1">
              <span class="font-mono text-xs font-black text-[#9f1d20] tracking-widest uppercase">
                ${
                  ep === 40
                    ? tr(
                        '— 《카단의 여정》 제40화 대단원 완결 —',
                        "— End of Kadan's Journey Finale (EP.40) —",
                        '— 《カダンの旅》 第40話 大団円 完結 —',
                      )
                    : tr(
                        `— 《카단의 여정》 제 ${ep}화 끝 —`,
                        `— End of Kadan's Journey Episode ${ep} —`,
                        `— 《カダンの旅》 第${ep}話 完 —`,
                      )
                }
              </span>
              <p class="text-xs text-[#5b5146] font-bold m-0">
                ${
                  ep === 40
                    ? tr(
                        '카단의 여정 40부작 대단원이 완결되었습니다. 제1화부터 다시 정독하거나 웹툰·보스전에 도전해 보세요!',
                        'The 40-episode saga of Kadan is complete! Re-read from Episode 1 or challenge the final boss.',
                        'カダンの旅 全40話が完結しました！第1話から読み直すかボス戦に挑戦しましょう。',
                      )
                    : tr(
                        '다음 화에서 카단과 수호자들의 모험이 계속 이어집니다.',
                        'The adventure of Kadan and the Guardians continues in the next episode.',
                        '次話でもカダンと守護者たちの冒険が続きます。',
                      )
                }
              </p>
            </div>

            <div class="p-4 sm:p-5 rounded-sm bg-[#ddd7c2] text-[#231e19] border-2 border-[#231e19] text-left space-y-3 shadow-[4px_4px_0_#231e19]">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="promo-badge-gold px-2.5 py-0.5 text-[11px]">
                  ${
                    ep % 10 === 0
                      ? tr(`🔥 제${bridge.actNumber}막 완독 · 막 최종 보스전`, `🔥 Act ${bridge.actNumber} Finale Boss Raid`)
                      : ep % 5 === 0
                        ? tr('🎁 5화 돌파 보스팩 +1개 구간', '🎁 Milestone: +1 Boss Pack')
                        : tr(`⚔ 제${ep}화 보스 체험 브릿지`, `⚔ EP.${ep} Boss Bridge`)
                  }
                </span>
                <span data-testid="book-media-reward-badge" class="text-[11px] font-bold text-[#9f1d20]">
                  ${(() => {
                    recordMediaEpisodeRead(ep);
                    const sum = getMediaReadProgressSummary();
                    return isKo
                      ? `🪙 회차 열람 +100G 성소 연동됨 (누적 ${sum.totalReadCount}/40화 · 10/40화 호칭 해금)`
                      : `🪙 +100G Seed Gold Synced (${sum.totalReadCount}/40 EPs · 10/40 Title Unlock)`;
                  })()}
                </span>
              </div>

              <!-- Interactive 2-Option CYOA Tactical Branch Choice -->
              <div data-testid="book-cyoa-choice-box" class="p-3.5 rounded-sm bg-[#fdfcfc] border-2 border-[#231e19] space-y-2.5">
                <div class="text-xs font-black text-[#231e19]">
                  ⚔ ${tr('전술 선택 분기점 — 당신이 카단이라면 이 순간 어떤 카드를 내겠습니까?', 'Tactical Choice — If you were Kadan right now, which strategy would you play?')}
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <a
                    href="/game?mode=story&ep=${ep}&style=defense&rhythm=on&utm_source=novel_cyoa"
                    data-testid="book-cyoa-option-a"
                    class="promo-btn-secondary text-xs text-center"
                  >
                    🛡 ${tr('선택 A: 아케 헤르쿨 생포 · 철벽 수비 전술', 'Option A: Iron Defense & Capture Preset')}
                  </a>
                  <a
                    href="/game?mode=story&ep=${ep}&style=awakening&rhythm=on&utm_source=novel_cyoa"
                    data-testid="book-cyoa-option-b"
                    class="promo-btn-parchment text-xs text-center"
                  >
                    ⚡ ${tr('선택 B: 3장=3배 각성 괴수 · 정면 격파 전술', 'Option B: 3-Copy = 3x Awakening Crush')}
                  </a>
                </div>
              </div>

              ${
                ep === 31
                  ? `<div data-testid="book-ep31-bogart-bridge" class="p-3 rounded-sm bg-[#f5d27a] border-2 border-[#231e19] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span class="font-black text-[#231e19]">🎲 ${tr("제31화 '모든 것을 건 손' 특별 연동 — 100% 랜덤 30장 덱 보가트 도박장!", "EP.31 Special — Play Bogart's 100% Random-Deck Gambling Hall!")}</span>
                      <a href="/game?mode=bogart&stake=250&utm_source=novel_ep31" class="promo-btn-primary text-xs">${tr('250G 걸고 도박장 입장 →', "Enter Bogart's Hall (250G) →")}</a>
                    </div>`
                  : ep === 40
                    ? `<div data-testid="book-ep40-reincarnation-bridge" class="p-3 rounded-sm bg-[#f5d27a] border-2 border-[#231e19] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span class="font-black text-[#231e19]">👑 ${tr('40화 완독 엔드게임 초대장 — 루시안 토벌 시 +300G·3팩 & 무한 환생 개방!', 'EP.40 Endgame — Defeat Lucian for +300G, 3 Packs & Infinite Reincarnation!')}</span>
                        <a href="/game?mode=story&ep=40&rhythm=on&utm_source=novel_ep40" class="promo-btn-primary text-xs">${tr('최종 보스 루시안 토벌 →', 'Challenge Final Boss Lucian →')}</a>
                      </div>`
                    : ''
              }

              <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                ${
                  ep < 40
                    ? `<button
                  type="button"
                  data-action="book-next-episode"
                  class="promo-btn-primary flex-1 min-h-[48px] text-xs sm:text-sm"
                >
                  <span>📖 ${tr(`다음 화 읽기 (제${ep + 1}화) ▶`, `Read Next Episode (EP.${ep + 1}) ▶`)}</span>
                </button>`
                    : `<a
                  href="/webtoon?ep=${ep}"
                  class="promo-btn-primary flex-1 min-h-[48px] text-xs sm:text-sm"
                >
                  <span>🎨 ${tr('제40화 웹툰으로 감상하기 ▶', 'Read EP.40 Webtoon ▶')}</span>
                </a>`
                }
                <a
                  href="/game?mode=story&ep=${ep}&rhythm=on&utm_source=book_card_widget"
                  class="promo-btn-secondary min-h-[48px] text-xs sm:text-sm"
                >
                  <span>⚔ ${tr(`이번 화 보스 대전`, `Play EP.${ep} Boss`)}</span>
                </a>
              </div>
            </div>
          </div>

          <!-- Bottom Big Navigation Buttons -->
          <div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 pt-4 border-t-2 border-[#231e19]/20">
            <button
              type="button"
              data-action="book-prev-episode"
              ${ep <= 1 ? 'disabled' : ''}
              class="promo-btn-secondary flex-1 min-h-[48px] text-xs sm:text-sm"
            >
              <span>◀ ${tr(`이전화 (제${Math.max(1, ep - 1)}화)`, `Prev (EP.${Math.max(1, ep - 1)})`, `前話 (第${Math.max(1, ep - 1)}話)`)}</span>
            </button>

            <button
              type="button"
              data-action="book-scroll-top"
              class="promo-btn-parchment min-h-[48px] px-5 text-xs"
              title="${tr('맨 위로', 'Back to Top', 'ページ上部へ')}"
            >
              <span>${tr('맨 위로 ↑', 'Top ↑', '上へ ↑')}</span>
            </button>

            ${
              ep >= 40
                ? `<button
              type="button"
              data-testid="book-ep40-restart-btn"
              data-action="book-jump-episode"
              data-episode="1"
              class="promo-btn-primary flex-1 min-h-[48px] text-xs sm:text-sm"
            >
              <span>🔄 ${tr('대단원 완결 · 제1화부터 다시 읽기', 'Finale · Read Again from EP.1', '完結 · 第1話から読み直す')}</span>
            </button>`
                : `<button
              type="button"
              data-action="book-next-episode"
              class="promo-btn-primary flex-1 min-h-[48px] text-xs sm:text-sm"
            >
              <span>${tr(`다음화 (제${ep + 1}화)`, `Next (EP.${ep + 1})`, `次話 (第${ep + 1}話)`)} ▶</span>
            </button>`
            }
          </div>

          <!-- External Official Serialization Links -->
          <div class="mt-8 p-4 bg-[#f1ecdf] border-2 border-[#231e19] rounded-sm space-y-3">
            <span class="font-mono text-xs font-black text-[#a06d12] uppercase tracking-wider block">${tr('공식 연재처 바로가기', 'Official Serialization Links', '公式連載プラットフォーム')}</span>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href="${EXTERNAL_LINKS.naverNovel}"
                target="_blank"
                rel="noopener noreferrer"
                class="promo-btn-secondary text-xs"
              >
                ${tr('네이버 시리즈 ↗', 'Naver Series ↗', 'NAVERシリーズ ↗')}
              </a>
              <a
                href="${EXTERNAL_LINKS.munpiaNovel}"
                target="_blank"
                rel="noopener noreferrer"
                class="promo-btn-secondary text-xs"
              >
                ${tr('문피아 소설 ↗', 'Munpia Novel ↗', 'Munpiaウェブ小説 ↗')}
              </a>
            </div>
          </div>

        </article>
      </main>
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
