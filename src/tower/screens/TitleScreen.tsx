import React from 'react';
import { Volume2, VolumeX, Globe, Flame, Swords } from 'lucide-react';
import { tr } from '../data/i18n';
import { TowerLang, TowerSaveData } from '../types';
import { towerAudio } from '../audio';

interface TitleScreenProps {
  lang: TowerLang;
  onToggleLang: () => void;
  save: TowerSaveData;
  onToggleMute: () => void;
  onEnterCamp: () => void;
  onQuickStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  lang,
  onToggleLang,
  save,
  onToggleMute,
  onEnterCamp,
  onQuickStart,
}) => {
  return (
    <div className="relative w-full h-full flex flex-col items-center justify-between overflow-hidden bg-[#090607] px-4 py-5 sm:py-8">
      {/* Authentic Original Layered Title Artwork */}
      <img
        src="/tower-assets/scenes/title_bg.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-85"
      />
      <img
        src="/tower-assets/scenes/title_fg.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 w-full max-h-[42vh] object-cover object-bottom opacity-90"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(20,10,10,0.22) 0%, rgba(9,6,7,0.72) 70%, rgba(9,6,7,0.96) 100%)',
        }}
      />

      {/* Top Bar */}
      <div className="relative z-10 w-full max-w-5xl flex items-center justify-between">
        <a
          href="/game.html"
          className="tower-btn-ghost px-3 py-2 rounded text-xs text-stone-300 flex items-center gap-1.5 no-underline"
        >
          ← {tr(lang, '눈히어로 홈', 'SNSHero')}
        </a>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              towerAudio.unlock();
              towerAudio.playSfx('UI_Button');
              onToggleLang();
            }}
            className="tower-btn-ghost px-3 py-2 rounded text-xs font-bold flex items-center gap-1.5"
          >
            <Globe className="w-4 h-4 text-amber-400" />
            {lang === 'ko' ? '한국어 / EN' : 'EN / 한국어'}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label="Mute toggle"
            className="tower-btn-ghost px-3 py-2 rounded text-xs flex items-center justify-center"
          >
            {save.settings.muted ? (
              <VolumeX className="w-4 h-4 text-red-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-amber-300" />
            )}
          </button>
        </div>
      </div>

      {/* Original Game Logo & Main CTAs */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-2xl my-auto">
        <img
          src="/tower-assets/scenes/title_logo.webp"
          alt={tr(lang, '바벨탑: 혼돈의 생존자들', 'Tower of Babel: Survivors of Chaos')}
          className="w-[88vw] max-w-[540px] h-auto object-contain drop-shadow-[0_12px_36px_rgba(0,0,0,0.95)] mb-3"
          draggable={false}
        />

        <h1 className="tower-display text-xl sm:text-3xl font-black text-amber-200 tracking-wider drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
          {tr(lang, '바벨탑: 혼돈의 생존자들', 'TOWER OF BABEL')}
        </h1>
        <p className="text-xs sm:text-sm text-stone-200/95 leading-relaxed mt-2 mb-6 px-3 max-w-lg drop-shadow">
          {tr(
            lang,
            '끝없이 몰려드는 악마의 군세를 도륙하고 전설 장비와 룬을 파밍하여 바벨탑의 꼭대기로 진격하십시오.',
            'Slay relentless demonic hordes, loot legendary gear & runes, and ascend to the apex of the cursed Tower of Babel.',
          )}
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full max-w-md">
          <button
            type="button"
            onClick={() => {
              towerAudio.unlock();
              towerAudio.playSfx('UI_Confirm');
              onEnterCamp();
            }}
            className="tower-btn-primary flex-1 px-6 py-3.5 rounded font-bold text-sm sm:text-base flex items-center justify-center gap-2"
          >
            <Flame className="w-5 h-5 text-amber-300" />
            {save.stats.totalRuns > 0
              ? tr(lang, '야영지 입장 (계속하기)', 'Enter Camp (Continue)')
              : tr(lang, '야영지 입장 (게임 시작)', 'Enter Camp (Start Game)')}
          </button>

          <button
            type="button"
            onClick={() => {
              towerAudio.unlock();
              towerAudio.playSfx('UI_SkillConfirm');
              onQuickStart();
            }}
            className="tower-btn-ghost px-5 py-3.5 rounded font-bold text-sm text-amber-200 border-amber-700/70 flex items-center justify-center gap-2"
          >
            <Swords className="w-4 h-4 text-red-400" />
            {tr(lang, `${save.selectedFloor}층 즉시 출격`, `Quick Battle F${save.selectedFloor}`)}
          </button>
        </div>

        {/* Save Summary Strip */}
        <div className="mt-5 px-4 py-2 rounded bg-black/65 border border-[#4a3726] flex flex-wrap items-center justify-center gap-3 text-xs text-stone-300">
          <span>
            {tr(lang, '최고 정복', 'Best Floor')}:{' '}
            <strong className="text-amber-300">{save.highestClearedFloor}F / 18F</strong>
          </span>
          <span className="text-stone-600">•</span>
          <span>
            {tr(lang, '누적 처치', 'Total Kills')}:{' '}
            <strong className="text-amber-300">{save.stats.totalKills.toLocaleString()}</strong>
          </span>
          <span className="text-stone-600">•</span>
          <span>
            {tr(lang, '보유 골드', 'Gold')}:{' '}
            <strong className="text-amber-300">{save.gold.toLocaleString()}</strong>
          </span>
        </div>
      </div>

      {/* Footer Controls Hint */}
      <div className="relative z-10 text-center text-[11px] text-stone-300/80 bg-black/50 px-3 py-1 rounded">
        {tr(
          lang,
          '조작: WASD / 방향키 이동 · Space 대시 · 모바일 가상 조이스틱 지원 · LocalStorage 자동 저장',
          'Controls: WASD / Arrows to Move · Space to Dash · Mobile Virtual Joystick · Auto-Saved locally',
        )}
      </div>
    </div>
  );
};
