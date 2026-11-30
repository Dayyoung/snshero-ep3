import React from 'react';
import { Volume2, VolumeX, Globe, Flame, Swords } from 'lucide-react';
import { tr } from '../data/i18n';
import { TowerLang, TowerSaveData } from '../types';
import { TowerIcon } from '../components/TowerIcon';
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
    <div className="relative w-full h-full flex flex-col items-center justify-between overflow-hidden bg-[#090607] px-4 py-6 sm:py-10">
      {/* Dramatic Gothic Backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, rgba(185, 28, 28, 0.25) 0%, rgba(120, 53, 15, 0.12) 38%, rgba(9, 6, 7, 0.98) 78%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(rgba(229,184,92,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(229,184,92,0.12) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Top Bar */}
      <div className="relative z-10 w-full max-w-4xl flex items-center justify-between">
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
            className="tower-btn-ghost px-3 py-2 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Globe className="w-4 h-4 text-amber-400" />
            {lang === 'ko' ? '한국어 / EN' : 'EN / 한국어'}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label="Mute toggle"
            className="tower-btn-ghost px-3 py-2 rounded text-xs flex items-center justify-center cursor-pointer"
          >
            {save.settings.muted ? (
              <VolumeX className="w-4 h-4 text-red-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-amber-300" />
            )}
          </button>
        </div>
      </div>

      {/* Heroic Emblem & Title */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-xl my-auto">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full tower-panel-gold flex items-center justify-center p-2">
            <TowerIcon kind="ui" iconKey="WarriorIcon" className="w-full h-full object-contain" />
          </div>
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full tower-panel-gold flex items-center justify-center p-2 border-amber-400">
            <TowerIcon kind="ui" iconKey="PortalCircle" className="w-full h-full object-contain" />
          </div>
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full tower-panel-gold flex items-center justify-center p-2">
            <TowerIcon kind="ui" iconKey="WizardIcon" className="w-full h-full object-contain" />
          </div>
        </div>

        <p className="text-xs sm:text-sm uppercase tracking-[0.28em] text-amber-400/90 font-bold mb-2">
          {tr(lang, '다크 판타지 로그라이트 액션 RPG', 'Dark Gothic Survivors Action RPG')}
        </p>

        <h1 className="tower-display text-3xl sm:text-5xl font-black text-amber-100 leading-tight drop-shadow-[0_4px_20px_rgba(185,28,28,0.6)]">
          {tr(lang, '바벨탑', 'TOWER OF BABEL')}
        </h1>
        <h2 className="tower-display text-lg sm:text-2xl font-bold text-amber-400 mt-1 mb-4">
          {tr(lang, '혼돈의 생존자들', 'SURVIVORS OF CHAOS')}
        </h2>

        <p className="text-xs sm:text-sm text-stone-300/90 leading-relaxed mb-7 px-2">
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
            className="tower-btn-primary flex-1 px-6 py-3.5 rounded font-bold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer"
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
            className="tower-btn-ghost px-5 py-3.5 rounded font-bold text-sm text-amber-200 border-amber-700/60 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Swords className="w-4 h-4 text-red-400" />
            {tr(lang, `${save.selectedFloor}층 즉시 출격`, `Quick Battle F${save.selectedFloor}`)}
          </button>
        </div>

        {/* Save Summary Badge */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs text-stone-400">
          <span>
            {tr(lang, '최고 정복 층수', 'Best Floor')}:{' '}
            <strong className="text-amber-300">{save.highestClearedFloor}F / 18F</strong>
          </span>
          <span>•</span>
          <span>
            {tr(lang, '누적 처치', 'Total Kills')}:{' '}
            <strong className="text-amber-300">{save.stats.totalKills.toLocaleString()}</strong>
          </span>
          <span>•</span>
          <span>
            {tr(lang, '보유 골드', 'Gold')}:{' '}
            <strong className="text-amber-300">{save.gold.toLocaleString()}</strong>
          </span>
        </div>
      </div>

      {/* Footer Controls Hint */}
      <div className="relative z-10 text-center text-[11px] text-stone-500">
        {tr(
          lang,
          '조작: WASD / 방향키 이동 · Space 대시 · 모바일 가상 조이스틱 지원 · LocalStorage 자동 저장',
          'Controls: WASD / Arrows to Move · Space to Dash · Mobile Virtual Joystick · Auto-Saved locally',
        )}
      </div>
    </div>
  );
};
