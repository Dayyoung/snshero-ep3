import React, { useEffect, useRef, useState } from 'react';
import { Award, Bot, Check, Lock, Sparkles, X } from 'lucide-react';
import { ACHIEVEMENTS, ZONE_LABELS } from '../gameData';
import type { QuestUIStrings } from '../i18n';
import type { ChoicePrompt, HudSnapshot, QuestLang } from '../types';

const AUTO_CHOICE_MS = 3000;

interface ChoicePopupModalProps {
  lang: QuestLang;
  strings: QuestUIStrings;
  choice: ChoicePrompt;
  autoPlay: boolean;
  onSelect: (optionId: string) => void;
}

export const ChoicePopupModal: React.FC<ChoicePopupModalProps> = ({
  lang,
  strings,
  choice,
  autoPlay,
  onSelect,
}) => {
  const autoSelectable = autoPlay && choice.options.length > 0;
  const [remainMs, setRemainMs] = useState<number>(AUTO_CHOICE_MS);
  const onSelectRef = useRef(onSelect);
  const optionsRef = useRef(choice.options);
  const pickedRef = useRef(false);

  onSelectRef.current = onSelect;
  optionsRef.current = choice.options;

  useEffect(() => {
    pickedRef.current = false;
    setRemainMs(AUTO_CHOICE_MS);
    if (!autoSelectable) return;

    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const left = Math.max(0, AUTO_CHOICE_MS - elapsed);
      setRemainMs(left);
      if (left <= 0 && !pickedRef.current) {
        pickedRef.current = true;
        window.clearInterval(timer);
        const opts = optionsRef.current;
        const rec = opts.find((o) => o.recommended) || opts[0];
        if (rec) {
          onSelectRef.current(rec.id);
        }
      }
    }, 80);

    return () => window.clearInterval(timer);
  }, [autoSelectable, choice.id]);

  const title = lang === 'ko' ? choice.titleKo : choice.titleEn;
  const subtitle = lang === 'ko' ? choice.subtitleKo : choice.subtitleEn;
  const autoSec = Math.max(1, Math.ceil(remainMs / 1000));
  const autoPct = Math.max(0, Math.min(100, (remainMs / AUTO_CHOICE_MS) * 100));

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-3 sm:p-5"
      data-testid="quest-choice-modal"
    >
      <div className="bq-parchment-sheet max-h-[86dvh] w-full max-w-2xl overflow-y-auto rounded-sm p-4 sm:p-6">
        <div className="mb-3 border-b-2 border-[#b5ad94] pb-2.5 text-center">
          <div className="flex items-center justify-center gap-2">
            {choice.portraitSprite && (
              <img
                src={`/quest-assets/img/1/${choice.portraitSprite}.png`}
                alt=""
                className="quest-pixel h-8 w-8 object-contain"
              />
            )}
            <h2 className="bq-text-gold text-lg font-extrabold sm:text-2xl">{title}</h2>
          </div>
          {choice.subtitleHtml ? (
            <p
              className="mt-1 text-xs font-semibold leading-relaxed text-[#231f1a] [&_a]:text-blue-700 [&_a]:underline"
              dangerouslySetInnerHTML={{ __html: subtitle }}
            />
          ) : (
            <p className="mt-1 text-xs font-semibold leading-relaxed text-[#3d372d]">{subtitle}</p>
          )}
        </div>

        {autoSelectable && (
          <div data-testid="quest-auto-pick-timer" className="mb-3 px-1">
            <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
              <span className="flex items-center gap-1 text-[#15623f]">
                <Bot className="h-3.5 w-3.5" />
                {strings.autoPickingIn.replace('{s}', String(autoSec))}
              </span>
              <span className="tabular-nums text-[#15623f]">{(remainMs / 1000).toFixed(1)}s</span>
            </div>
            <div className="h-2 overflow-hidden rounded border border-[#231e19] bg-[#b8b099]">
              <div
                className="h-full bg-[#1f8a5b] transition-all duration-100"
                style={{ width: `${autoPct}%` }}
              />
            </div>
          </div>
        )}

        <div
          className={`grid gap-2.5 ${
            choice.options.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          {choice.options.map((opt) => {
            const badge = lang === 'ko' ? opt.badgeKo : opt.badgeEn;
            const optTitle = lang === 'ko' ? opt.titleKo : opt.titleEn;
            const optDesc = lang === 'ko' ? opt.descKo : opt.descEn;
            const isRec = Boolean(opt.recommended && autoSelectable);

            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`quest-choice-opt-${opt.id}`}
                onClick={() => onSelect(opt.id)}
                className={`flex min-h-[64px] w-full cursor-pointer items-center gap-3 p-3 text-left transition active:translate-y-0.5 sm:flex-col sm:items-stretch ${
                  isRec ? 'bq-row-active' : 'bq-row'
                }`}
              >
                <div className="bq-stone-slot flex h-11 w-11 shrink-0 items-center justify-center p-1.5">
                  {opt.sprite ? (
                    <img
                      src={`/quest-assets/img/1/${opt.sprite}.png`}
                      alt=""
                      className="quest-pixel h-full w-full object-contain"
                    />
                  ) : (
                    <Sparkles className="h-5 w-5 text-amber-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-[#524c3e] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#f7f2e3]">
                      {badge}
                    </span>
                    {isRec && (
                      <span className="rounded border border-[#231e19] bg-[#1f8a5b] px-1.5 py-0.5 text-[9px] font-black text-white">
                        {strings.recommended}
                      </span>
                    )}
                  </div>
                  <div className="bq-text-gold mt-1 text-sm font-extrabold">{optTitle}</div>
                  <div className="mt-0.5 text-[11px] font-medium leading-snug text-[#2f2a22]">
                    {optDesc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface AchievementsModalProps {
  lang: QuestLang;
  strings: QuestUIStrings;
  hud: HudSnapshot;
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  lang,
  strings,
  hud,
  onClose,
}) => {
  const unlockedSet = new Set(hud.unlockedAchievements);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-5"
      onClick={onClose}
      data-testid="quest-achievements-modal"
    >
      <div
        className="bq-parchment-sheet flex max-h-[85dvh] w-full max-w-2xl flex-col rounded-sm"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top-right circular crimson X close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label={strings.close}
          className="bq-close-btn absolute -top-3.5 -right-3.5 z-10"
        >
          <X className="h-5 w-5 stroke-[3]" />
        </button>

        {/* Header summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#b5ad94] px-4 py-3 pr-10">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#b6841c]" />
            <h2 className="bq-text-gold text-base font-extrabold sm:text-lg">
              {strings.achievements}
            </h2>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-bold text-[#3d372d]">
            <span>
              {strings.statsKills}: {hud.totalKills}
            </span>
            <span>
              {strings.statsRevives}: {hud.totalRevives}
            </span>
          </div>
        </div>

        {/* Scrollable recessed parchment rows matching original Achievements UI */}
        <div className="flex-1 space-y-2 overflow-y-auto p-3 sm:p-4">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = unlockedSet.has(ach.id);
            const title = lang === 'ko' ? ach.nameKo : ach.nameEn;
            const desc =
              ach.hidden && !unlocked
                ? strings.hiddenAchievement
                : lang === 'ko'
                  ? ach.descKo
                  : ach.descEn;
            return (
              <div
                key={ach.id}
                className="bq-row flex items-center gap-3 px-3 py-2 text-xs"
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    unlocked ? 'bq-coin-unlocked' : 'bq-coin-locked'
                  }`}
                >
                  {unlocked ? (
                    <Check className="h-4 w-4 stroke-[3] text-[#231e19]" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-[#8a826c]" />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
                  <div
                    className={`shrink-0 text-sm font-extrabold sm:w-44 ${
                      unlocked ? 'bq-text-gold' : 'bq-text-white'
                    }`}
                  >
                    {ach.id}. {title}
                  </div>
                  <div className="min-w-0 text-xs font-medium text-[#231f1a]">{desc}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom footer matching "Completed X / 20" */}
        <div className="flex items-center justify-between border-t-2 border-[#b5ad94] px-4 py-2.5 text-xs">
          <span className="font-semibold text-[#4a4337]">
            {strings.statsDamage}: {hud.totalDamageTaken}
          </span>
          <span className="bq-text-white text-sm font-extrabold tracking-wide">
            Completed {unlockedSet.size} / {ACHIEVEMENTS.length}
          </span>
        </div>
      </div>
    </div>
  );
};

interface WorldMapModalProps {
  lang: QuestLang;
  strings: QuestUIStrings;
  minimap: {
    width: number;
    height: number;
    player: { x: number; y: number };
    bots: Array<{ name: string; x: number; y: number }>;
    boss: { x: number; y: number; alive: boolean } | null;
  };
  onClose: () => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  lang,
  strings,
  minimap,
  onClose,
}) => {
  const toPctX = (x: number) => `${Math.max(2, Math.min(98, (x / minimap.width) * 100))}%`;
  const toPctY = (y: number) => `${Math.max(2, Math.min(98, (y / minimap.height) * 100))}%`;

  const zoneBlocks: Array<{ id: keyof typeof ZONE_LABELS; top: string; left: string; color: string }> = [
    { id: 'lavaland', top: '8%', left: '25%', color: 'text-orange-300' },
    { id: 'boss', top: '16%', left: '84%', color: 'text-rose-300' },
    { id: 'desert', top: '31%', left: '24%', color: 'text-amber-300' },
    { id: 'forest', top: '50%', left: '24%', color: 'text-emerald-300' },
    { id: 'cave', top: '65%', left: '78%', color: 'text-purple-300' },
    { id: 'village', top: '68%', left: '24%', color: 'text-lime-200' },
    { id: 'beach', top: '89%', left: '24%', color: 'text-sky-300' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3"
      onClick={onClose}
      data-testid="quest-map-modal"
    >
      <div
        className="bq-scroll-modal max-h-[86dvh] w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bq-scroll-cylinder" />
        <div className="bq-scroll-body flex max-h-[86dvh] flex-col">
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.close}
            className="bq-close-btn absolute -top-3.5 -right-2 z-10"
          >
            <X className="h-5 w-5 stroke-[3]" />
          </button>

          <div className="border-b-2 border-[#b5ad94] px-4 py-3 pr-10 text-center">
            <h2 className="text-base font-extrabold text-[#231f1a]">{strings.minimapTitle}</h2>
          </div>

          <div className="overflow-y-auto p-4">
            <div
              className="relative mx-auto w-full max-w-[230px] overflow-hidden rounded border-2 border-[#231e19] bg-[#1e2430]"
              style={{ aspectRatio: `${minimap.width} / ${minimap.height}` }}
            >
              <div className="absolute inset-x-0 top-0 h-[23%] bg-red-950/55" />
              <div className="absolute inset-x-0 top-[23%] h-[21%] bg-amber-900/35" />
              <div className="absolute inset-x-0 top-[44%] h-[16%] bg-emerald-950/55" />
              <div className="absolute inset-x-0 top-[60%] h-[22%] bg-lime-950/45" />
              <div className="absolute inset-x-0 top-[82%] h-[18%] bg-sky-950/55" />
              <div className="absolute right-0 top-[30%] h-[48%] w-[38%] border-l border-slate-600/60 bg-indigo-950/55" />

              {zoneBlocks.map((z) => (
                <div
                  key={z.id}
                  style={{ top: z.top, left: z.left }}
                  className={`-translate-x-1/2 -translate-y-1/2 pointer-events-none absolute text-center text-[10px] font-bold drop-shadow ${z.color}`}
                >
                  {ZONE_LABELS[z.id][lang]}
                </div>
              ))}

              {minimap.bots.map((b) => (
                <div
                  key={b.name}
                  title={b.name}
                  style={{ left: toPctX(b.x), top: toPctY(b.y) }}
                  className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-300"
                />
              ))}

              {minimap.boss && (
                <div
                  style={{ left: toPctX(minimap.boss.x), top: toPctY(minimap.boss.y) }}
                  className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white ${
                    minimap.boss.alive ? 'bg-rose-500' : 'bg-slate-400'
                  }`}
                />
              )}

              <div
                style={{ left: toPctX(minimap.player.x), top: toPctY(minimap.player.y) }}
                className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-amber-400 shadow"
              />
            </div>

            <div className="mt-3 flex flex-wrap justify-center gap-3 text-xs font-semibold text-[#231f1a]">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#231e19] bg-amber-400" />
                {strings.minimapLegendPlayer} ({minimap.player.x}, {minimap.player.y})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#231e19] bg-sky-400" />
                {strings.minimapLegendBot} ({minimap.bots.length})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#231e19] bg-rose-500" />
                {strings.minimapLegendBoss}
              </span>
            </div>

            <p className="bq-row mt-3 p-2.5 text-[11px] font-medium leading-relaxed">
              {strings.minimapGoalHint}
            </p>
          </div>
        </div>
        <div className="bq-scroll-cylinder" />
      </div>
    </div>
  );
};

interface LicenseModalProps {
  strings: QuestUIStrings;
  onClose: () => void;
}

export const LicenseModal: React.FC<LicenseModalProps> = ({ strings, onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3"
      onClick={onClose}
      data-testid="quest-license-modal"
    >
      <div
        className="bq-scroll-modal max-h-[85dvh] w-full max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bq-scroll-cylinder" />
        <div className="bq-scroll-body flex max-h-[85dvh] flex-col">
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.close}
            className="bq-close-btn absolute -top-3.5 -right-2 z-10"
          >
            <X className="h-5 w-5 stroke-[3]" />
          </button>

          <div className="overflow-y-auto p-5 text-center text-xs leading-relaxed text-[#231f1a] sm:p-6">
            <h2 className="text-base font-extrabold tracking-tight text-[#231f1a] sm:text-lg">
              {strings.licenseTitle}
            </h2>
            <p className="mt-3 font-medium">{strings.licenseIntro}</p>

            <div className="bq-row mt-4 space-y-2 p-3 text-left">
              <p className="font-bold text-[#7c2d12]">{strings.licenseCode}</p>
              <p className="font-bold text-[#1d4ed8]">{strings.licenseContent}</p>
            </div>

            <p className="mt-3 text-[11px] font-medium text-[#4a4337]">{strings.licensePortNote}</p>

            <div className="bq-row mt-3 p-3 text-left text-[11px]">
              <div className="font-bold text-[#231f1a]">Controls</div>
              <div className="mt-1">{strings.controlsHintDesktop}</div>
              <div className="mt-1">{strings.controlsHintMobile}</div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center justify-center px-4 text-xs font-semibold text-[#5a5243] hover:text-[#231f1a]"
            >
              - {strings.tapHint} -
            </button>
          </div>
        </div>
        <div className="bq-scroll-cylinder" />
      </div>
    </div>
  );
};
