import React, { useEffect, useRef, useState } from 'react';
import { Award, Bot, Map as MapIcon, ShieldCheck, Sparkles, X } from 'lucide-react';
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-5"
      data-testid="quest-choice-modal"
    >
      <div className="quest-panel max-h-[85dvh] w-full max-w-2xl overflow-y-auto rounded-lg p-3.5 text-slate-100 sm:p-5">
        <div className="mb-3 rounded border border-amber-500/35 bg-slate-900/90 px-3 py-2.5 text-center">
          <div className="flex items-center justify-center gap-2">
            {choice.portraitSprite && (
              <img
                src={`/quest-assets/img/1/${choice.portraitSprite}.png`}
                alt=""
                className="quest-pixel h-8 w-8 object-contain"
              />
            )}
            <h2 className="text-base font-extrabold text-amber-200 sm:text-xl">{title}</h2>
          </div>
          {choice.subtitleHtml ? (
            <p
              className="mt-1 text-xs leading-relaxed text-slate-200 [&_a]:text-sky-300 [&_a]:underline"
              dangerouslySetInnerHTML={{ __html: subtitle }}
            />
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-slate-300">{subtitle}</p>
          )}
        </div>

        {autoSelectable && (
          <div data-testid="quest-auto-pick-timer" className="mb-3 px-1">
            <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
              <span className="flex items-center gap-1 text-emerald-300">
                <Bot className="h-3.5 w-3.5" />
                {strings.autoPickingIn.replace('{s}', String(autoSec))}
              </span>
              <span className="tabular-nums text-emerald-200">{(remainMs / 1000).toFixed(1)}s</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full border border-emerald-800/60 bg-black/75">
              <div
                className="h-full bg-emerald-400 transition-all duration-100"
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
                className={`flex min-h-[60px] w-full items-center gap-3 rounded-md border p-3 text-left transition active:scale-[0.99] sm:flex-col sm:items-stretch ${
                  isRec
                    ? 'border-emerald-400 bg-emerald-950/40 ring-1 ring-emerald-400/50'
                    : 'border-amber-500/35 bg-slate-900/85 hover:border-amber-300'
                }`}
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-amber-500/30 bg-slate-950/90 p-1.5">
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
                    <span className="text-[10px] font-extrabold uppercase tracking-wide text-amber-300">
                      {badge}
                    </span>
                    {isRec && (
                      <span className="rounded bg-emerald-500 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                        {strings.recommended}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-sm font-extrabold text-slate-100">{optTitle}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-300">{optDesc}</div>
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3"
      onClick={onClose}
      data-testid="quest-achievements-modal"
    >
      <div
        className="quest-panel flex max-h-[85dvh] w-full max-w-lg flex-col rounded-lg text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-amber-500/30 px-4 py-3">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-bold text-amber-200">
              {strings.achievements} ({unlockedSet.size}/{ACHIEVEMENTS.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.close}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 border-b border-slate-700/70 bg-slate-900/70 px-4 py-2.5 text-center text-xs">
          <div>
            <div className="text-slate-400">{strings.statsKills}</div>
            <div className="font-bold text-amber-300">{hud.totalKills}</div>
          </div>
          <div>
            <div className="text-slate-400">{strings.statsDamage}</div>
            <div className="font-bold text-rose-300">{hud.totalDamageTaken}</div>
          </div>
          <div>
            <div className="text-slate-400">{strings.statsRevives}</div>
            <div className="font-bold text-sky-300">{hud.totalRevives}</div>
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3">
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
                className={`flex items-start justify-between gap-2 rounded-md border px-3 py-2 text-xs ${
                  unlocked
                    ? 'border-amber-400/60 bg-amber-950/35 text-amber-100'
                    : 'border-slate-700/70 bg-slate-900/60 text-slate-400'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold">
                    {ach.id}. {title}
                  </div>
                  <div className="mt-0.5 text-[11px] opacity-90">{desc}</div>
                </div>
                <span
                  className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold ${
                    unlocked ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {unlocked ? 'OK' : '--'}
                </span>
              </div>
            );
          })}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3"
      onClick={onClose}
      data-testid="quest-map-modal"
    >
      <div
        className="quest-panel flex max-h-[85dvh] w-full max-w-md flex-col rounded-lg text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-amber-500/30 px-4 py-3">
          <div className="flex items-center gap-2">
            <MapIcon className="h-5 w-5 text-sky-400" />
            <h2 className="text-base font-bold text-amber-200">{strings.minimapTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.close}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-4">
          <div
            className="relative mx-auto w-full max-w-[260px] overflow-hidden rounded border border-slate-600 bg-slate-950"
            style={{ aspectRatio: `${minimap.width} / ${minimap.height}` }}
          >
            <div className="absolute inset-x-0 top-0 h-[23%] bg-red-950/45" />
            <div className="absolute inset-x-0 top-[23%] h-[21%] bg-amber-900/30" />
            <div className="absolute inset-x-0 top-[44%] h-[16%] bg-emerald-950/45" />
            <div className="absolute inset-x-0 top-[60%] h-[22%] bg-lime-950/35" />
            <div className="absolute inset-x-0 top-[82%] h-[18%] bg-sky-950/45" />
            <div className="absolute right-0 top-[30%] h-[48%] w-[38%] border-l border-slate-700/60 bg-indigo-950/45" />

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
                className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400"
              />
            ))}

            {minimap.boss && (
              <div
                style={{ left: toPctX(minimap.boss.x), top: toPctY(minimap.boss.y) }}
                className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white ${
                  minimap.boss.alive ? 'bg-rose-500' : 'bg-slate-500'
                }`}
              />
            )}

            <div
              style={{ left: toPctX(minimap.player.x), top: toPctY(minimap.player.y) }}
              className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-amber-400 shadow"
            />
          </div>

          <div className="mt-3 flex flex-wrap justify-center gap-3 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full border border-white bg-amber-400" />
              {strings.minimapLegendPlayer} ({minimap.player.x}, {minimap.player.y})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-400" />
              {strings.minimapLegendBot} ({minimap.bots.length})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full border border-white bg-rose-500" />
              {strings.minimapLegendBoss}
            </span>
          </div>

          <p className="mt-3 rounded border border-slate-700 bg-slate-900/80 p-2.5 text-[11px] leading-relaxed text-slate-300">
            {strings.minimapGoalHint}
          </p>
        </div>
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3"
      onClick={onClose}
      data-testid="quest-license-modal"
    >
      <div
        className="quest-panel flex max-h-[85dvh] w-full max-w-md flex-col rounded-lg text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-amber-500/30 px-4 py-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-bold text-amber-200">{strings.licenseTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.close}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto p-4 text-xs leading-relaxed text-slate-200">
          <p>{strings.licenseIntro}</p>
          <div className="space-y-2 rounded border border-slate-700 bg-slate-900/85 p-3">
            <p className="text-amber-200">{strings.licenseCode}</p>
            <p className="text-sky-200">{strings.licenseContent}</p>
          </div>
          <p className="text-slate-300">{strings.licensePortNote}</p>
          <div className="rounded border border-slate-700/80 bg-slate-900/60 p-3 text-[11px] text-slate-300">
            <div className="mb-1 font-bold text-slate-100">Controls</div>
            <div>{strings.controlsHintDesktop}</div>
            <div className="mt-1">{strings.controlsHintMobile}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
