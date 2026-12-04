import React, { useEffect, useRef, useState } from 'react';
import { Award, Bot, Check, ChevronRight, Lock, MessageCircle, Sparkles, X } from 'lucide-react';
import { ACHIEVEMENTS, ZONE_LABELS } from '../gameData';
import type { QuestUIStrings } from '../i18n';
import type { ChoicePrompt, HudSnapshot, MinimapData, QuestLang, ZoneId } from '../types';
import { QuestNpcBust, QuestSpriteIcon } from './QuestSpriteIcon';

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
              <div className="bq-stone-slot flex h-10 w-10 items-center justify-center p-1">
                <QuestSpriteIcon sprite={choice.portraitSprite} className="h-7 w-7" />
              </div>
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
                <div className="bq-stone-slot flex h-12 w-12 shrink-0 items-center justify-center p-1.5">
                  {opt.sprite ? (
                    <QuestSpriteIcon sprite={opt.sprite} className="h-8 w-8" />
                  ) : (
                    <Sparkles className="h-6 w-6 text-amber-300" />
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

interface NpcDialogueOverlayProps {
  lang: QuestLang;
  strings: QuestUIStrings;
  choice: ChoicePrompt;
  autoPlay: boolean;
  onSelect: (optionId: string) => void;
}

export const NpcDialogueOverlay: React.FC<NpcDialogueOverlayProps> = ({
  lang,
  strings,
  choice,
  autoPlay,
  onSelect,
}) => {
  const [remainMs, setRemainMs] = useState<number>(AUTO_CHOICE_MS);
  const onSelectRef = useRef(onSelect);
  const pickedRef = useRef(false);

  onSelectRef.current = onSelect;

  useEffect(() => {
    pickedRef.current = false;
    setRemainMs(AUTO_CHOICE_MS);
    if (!autoPlay) return;

    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const left = Math.max(0, AUTO_CHOICE_MS - elapsed);
      setRemainMs(left);
      if (left <= 0 && !pickedRef.current) {
        pickedRef.current = true;
        window.clearInterval(timer);
        onSelectRef.current('close');
      }
    }, 80);

    return () => window.clearInterval(timer);
  }, [autoPlay, choice.id]);

  const speaker = lang === 'ko' ? choice.titleKo : choice.titleEn;
  const line = lang === 'ko' ? choice.subtitleKo : choice.subtitleEn;
  const nextOpt = choice.options.find((o) => o.id === 'next');
  const nextLabel = nextOpt ? (lang === 'ko' ? nextOpt.titleKo : nextOpt.titleEn) : strings.nextLine;
  const autoSec = Math.max(1, Math.ceil(remainMs / 1000));
  const autoPct = Math.max(0, Math.min(100, (remainMs / AUTO_CHOICE_MS) * 100));

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-2.5 pb-[calc(env(safe-area-inset-bottom,0px)+10px)] pt-14 sm:px-6 sm:pb-5"
      data-testid="quest-npc-dialog"
    >
      <div className="pointer-events-auto relative w-full max-w-2xl">
        {/* Upper-body NPC Bust overlapping top-left corner of the dialogue sheet */}
        <div
          data-testid="quest-npc-bust"
          className="bq-npc-bust-frame bq-npc-bob absolute -top-[52px] left-3 z-10 h-[88px] w-[88px] overflow-hidden sm:-top-[68px] sm:left-5 sm:h-[112px] sm:w-[112px]"
        >
          <QuestNpcBust sprite={choice.portraitSprite || 'priest'} title={speaker} />
        </div>

        {/* Bottom RPG Parchment Dialogue Box */}
        <div className="bq-parchment-sheet relative rounded-sm p-3 sm:p-4">
          <div className="flex min-h-[44px] items-center justify-between gap-2 pl-[96px] sm:pl-[128px]">
            <div className="flex min-w-0 items-center gap-2">
              <div className="bq-stone-hud flex items-center gap-1.5 px-2.5 py-1">
                <span
                  data-testid="quest-npc-speaker"
                  className="bq-text-gold max-w-[130px] truncate text-xs font-extrabold sm:max-w-none sm:text-sm"
                >
                  {speaker}
                </span>
              </div>
              {choice.npcLineIndex !== undefined && choice.npcLineTotal !== undefined && (
                <span
                  data-testid="quest-npc-progress"
                  className="shrink-0 rounded border border-[#8f8468] bg-[#dfd8c2] px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[#3d372d]"
                >
                  {choice.npcLineIndex}/{choice.npcLineTotal}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelect('close')}
              data-testid="quest-npc-close"
              aria-label={strings.close}
              className="bq-close-btn shrink-0"
            >
              <X className="h-5 w-5 stroke-[3]" />
            </button>
          </div>

          <div
            data-testid="quest-npc-line"
            onClick={(e) => {
              const target = e.target as HTMLElement | null;
              if (target && target.closest('a')) return;
              onSelect('next');
            }}
            className="mt-2.5 min-h-[68px] cursor-pointer rounded border border-[#b5ad94] bg-[#ded7c1]/75 px-3 py-2.5 sm:min-h-[76px] sm:px-4 sm:py-3"
          >
            {choice.subtitleHtml ? (
              <p
                className="text-sm font-bold leading-relaxed text-[#231f1a] sm:text-base [&_a]:text-blue-700 [&_a]:underline"
                dangerouslySetInnerHTML={{ __html: line }}
              />
            ) : (
              <p className="text-sm font-bold leading-relaxed text-[#231f1a] sm:text-base">
                {line}
              </p>
            )}
          </div>

          {autoPlay && (
            <div data-testid="quest-auto-pick-timer" className="mt-2.5 px-0.5">
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                <span className="flex items-center gap-1 text-[#15623f]">
                  <Bot className="h-3.5 w-3.5" />
                  {strings.autoPickingIn.replace('{s}', String(autoSec))}
                </span>
                <span className="tabular-nums text-[#15623f]">{(remainMs / 1000).toFixed(1)}s</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded border border-[#231e19] bg-[#b8b099]">
                <div
                  className="h-full bg-[#1f8a5b] transition-all duration-100"
                  style={{ width: `${autoPct}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-2.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onSelect('next')}
              data-testid="quest-npc-next"
              className="bq-btn-red flex min-h-[44px] flex-1 items-center justify-center gap-1 px-3.5 py-2 text-xs font-extrabold sm:min-w-[140px] sm:flex-initial sm:text-sm"
            >
              <span>{nextLabel}</span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => onSelect('wave')}
              data-testid="quest-npc-wave"
              className="bq-btn-stone flex min-h-[44px] items-center justify-center gap-1 px-3 py-2 text-xs font-extrabold sm:px-3.5"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{strings.wave}</span>
            </button>
            <button
              type="button"
              onClick={() => onSelect('close')}
              data-testid="quest-npc-close-btn"
              className="bq-btn-stone flex min-h-[44px] items-center justify-center px-3 py-2 text-xs font-extrabold sm:px-3.5"
            >
              <span>{strings.close}</span>
            </button>
          </div>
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
        <button
          type="button"
          onClick={onClose}
          aria-label={strings.close}
          className="bq-close-btn absolute -top-3.5 -right-3.5 z-10"
        >
          <X className="h-5 w-5 stroke-[3]" />
        </button>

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
  minimap: MinimapData;
  onNavigate: (worldX: number, worldY: number) => void;
  onClose: () => void;
}

const BIOME_WALK_COLORS: Record<ZoneId, string> = {
  village: '#8dc26f',
  forest: '#4b8f4d',
  beach: '#e6d08a',
  desert: '#d9aa5f',
  cave: '#6c738a',
  lavaland: '#8c3f32',
  boss: '#68242e',
};

const BIOME_WALL_COLORS: Record<ZoneId, string> = {
  village: '#2d4f28',
  forest: '#1b381f',
  beach: '#22597a',
  desert: '#6e5028',
  cave: '#222633',
  lavaland: '#2a1210',
  boss: '#1d0b0e',
};

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  lang,
  strings,
  minimap,
  onNavigate,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<'zoom' | 'full'>('zoom');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Compute viewport window in tile coordinates
  const radarRadius = 34;
  const viewBounds =
    viewMode === 'zoom'
      ? (() => {
          const w = Math.min(minimap.width, radarRadius * 2);
          const h = Math.min(minimap.height, radarRadius * 2);
          const x0 = Math.max(0, Math.min(minimap.width - w, minimap.player.x - Math.floor(w / 2)));
          const y0 = Math.max(0, Math.min(minimap.height - h, minimap.player.y - Math.floor(h / 2)));
          return { x0, y0, w, h };
        })()
      : { x0: 0, y0: 0, w: minimap.width, h: minimap.height };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = viewMode === 'zoom' ? 4 : 2;
    const cw = viewBounds.w * scale;
    const ch = viewBounds.h * scale;
    canvas.width = cw;
    canvas.height = ch;
    ctx.imageSmoothingEnabled = false;

    const getZone = (gx: number, gy: number): ZoneId => {
      for (const ma of minimap.musicAreas) {
        if (gx >= ma.x && gx < ma.x + ma.w && gy >= ma.y && gy < ma.y + ma.h) {
          return ma.id;
        }
      }
      if (gx >= 108) return 'cave';
      return 'village';
    };

    // 1. Draw real terrain & roads from collisionGrid
    for (let ly = 0; ly < viewBounds.h; ly++) {
      const gy = viewBounds.y0 + ly;
      for (let lx = 0; lx < viewBounds.w; lx++) {
        const gx = viewBounds.x0 + lx;
        const blocked = minimap.collisionGrid[gy * minimap.width + gx] === 1;
        const zone = getZone(gx, gy);
        ctx.fillStyle = blocked ? BIOME_WALL_COLORS[zone] : BIOME_WALK_COLORS[zone];
        ctx.fillRect(lx * scale, ly * scale, scale, scale);
      }
    }

    // 2. Highlight divider between Overworld (left) and Dungeons/Caves (right, x >= 108) in full mode
    if (viewMode === 'full') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(108 * scale, 0, 2, ch);
    }

    // 3. Draw Doors / Dungeon Entrances (cyan squares)
    for (const d of minimap.doors) {
      if (d.x < viewBounds.x0 || d.x >= viewBounds.x0 + viewBounds.w) continue;
      if (d.y < viewBounds.y0 || d.y >= viewBounds.y0 + viewBounds.h) continue;
      const dx = (d.x - viewBounds.x0) * scale;
      const dy = (d.y - viewBounds.y0) * scale;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(dx - 1, dy - 1, scale + 2, scale + 2);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.strokeRect(dx - 1, dy - 1, scale + 2, scale + 2);
    }

    // 4. Draw Unopened Treasure Chests (gold squares)
    for (const c of minimap.chests) {
      if (c.opened) continue;
      if (c.x < viewBounds.x0 || c.x >= viewBounds.x0 + viewBounds.w) continue;
      if (c.y < viewBounds.y0 || c.y >= viewBounds.y0 + viewBounds.h) continue;
      const cx = (c.x - viewBounds.x0) * scale;
      const cy = (c.y - viewBounds.y0) * scale;
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - 1, cy - 1, scale + 2, scale + 2);
      ctx.strokeStyle = '#231e19';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 1, cy - 1, scale + 2, scale + 2);
    }

    // 5. Draw Guide Route toward current objective (dashed gold/white path)
    if (minimap.guidePath.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(2, scale * 0.65);
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(
        (minimap.player.x - viewBounds.x0 + 0.5) * scale,
        (minimap.player.y - viewBounds.y0 + 0.5) * scale,
      );
      for (const pt of minimap.guidePath) {
        ctx.lineTo(
          (pt.x - viewBounds.x0 + 0.5) * scale,
          (pt.y - viewBounds.y0 + 0.5) * scale,
        );
      }
      ctx.stroke();
      ctx.restore();
    }

    // 6. Objective goal pin
    const gx = minimap.objective.goalX;
    const gy = minimap.objective.goalY;
    if (
      gx >= viewBounds.x0 &&
      gx < viewBounds.x0 + viewBounds.w &&
      gy >= viewBounds.y0 &&
      gy < viewBounds.y0 + viewBounds.h
    ) {
      const px = (gx - viewBounds.x0 + 0.5) * scale;
      const py = (gy - viewBounds.y0 + 0.5) * scale;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, scale * 1.8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 7. Draw AI Bots (sky-blue dots)
    for (const b of minimap.bots) {
      if (b.x < viewBounds.x0 || b.x >= viewBounds.x0 + viewBounds.w) continue;
      if (b.y < viewBounds.y0 || b.y >= viewBounds.y0 + viewBounds.h) continue;
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(
        (b.x - viewBounds.x0 + 0.5) * scale,
        (b.y - viewBounds.y0 + 0.5) * scale,
        Math.max(2.5, scale * 0.8),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // 8. Draw Skeleton King Boss
    if (minimap.boss) {
      const bx = minimap.boss.x;
      const by = minimap.boss.y;
      if (
        bx >= viewBounds.x0 &&
        bx < viewBounds.x0 + viewBounds.w &&
        by >= viewBounds.y0 &&
        by < viewBounds.y0 + viewBounds.h
      ) {
        ctx.fillStyle = minimap.boss.alive ? '#ef4444' : '#9ca3af';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(
          (bx - viewBounds.x0 + 0.5) * scale,
          (by - viewBounds.y0 + 0.5) * scale,
          Math.max(4, scale * 1.3),
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.stroke();
      }
    }

    // 9. Draw Player marker (bright amber dot with crisp dark+white ring)
    const plx = (minimap.player.x - viewBounds.x0 + 0.5) * scale;
    const ply = (minimap.player.y - viewBounds.y0 + 0.5) * scale;
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(plx, ply, Math.max(4.5, scale * 1.25), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }, [minimap, viewMode, viewBounds.x0, viewBounds.y0, viewBounds.w, viewBounds.h]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ry = (e.clientY - rect.top) / Math.max(1, rect.height);
    const wx = Math.max(0, Math.min(minimap.width - 1, Math.floor(viewBounds.x0 + rx * viewBounds.w)));
    const wy = Math.max(0, Math.min(minimap.height - 1, Math.floor(viewBounds.y0 + ry * viewBounds.h)));
    onNavigate(wx, wy);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3"
      onClick={onClose}
      data-testid="quest-map-modal"
    >
      <div
        className="bq-scroll-modal max-h-[88dvh] w-full max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bq-scroll-cylinder" />
        <div className="bq-scroll-body flex max-h-[88dvh] flex-col">
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.close}
            className="bq-close-btn absolute -top-3.5 -right-2 z-10"
          >
            <X className="h-5 w-5 stroke-[3]" />
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#b5ad94] px-3 py-2.5 pr-11">
            <h2 className="text-sm font-extrabold text-[#231f1a] sm:text-base">
              {strings.minimapTitle}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="quest-map-mode-zoom"
                onClick={() => setViewMode('zoom')}
                className={`min-h-[44px] px-2.5 text-[11px] font-extrabold ${
                  viewMode === 'zoom' ? 'bq-btn-emerald' : 'bq-btn-stone'
                }`}
              >
                {strings.minimapViewZoom}
              </button>
              <button
                type="button"
                data-testid="quest-map-mode-full"
                onClick={() => setViewMode('full')}
                className={`min-h-[44px] px-2.5 text-[11px] font-extrabold ${
                  viewMode === 'full' ? 'bq-btn-emerald' : 'bq-btn-stone'
                }`}
              >
                {strings.minimapViewFull}
              </button>
            </div>
          </div>

          <div className="overflow-y-auto p-3 sm:p-4">
            {/* Next Objective Banner */}
            <div className="bq-row-active mb-2.5 px-3 py-1.5 text-center text-xs font-extrabold text-[#231f1a]">
              {strings.minimapLegendGoal}: {lang === 'ko' ? minimap.objective.ko : minimap.objective.en}
            </div>

            <div className="flex justify-center">
              <canvas
                ref={canvasRef}
                data-testid="quest-minimap-canvas"
                onClick={handleCanvasClick}
                className={`quest-pixel cursor-pointer rounded border-2 border-[#231e19] shadow-md ${
                  viewMode === 'zoom' ? 'w-full max-w-[272px]' : 'w-full max-w-[230px]'
                }`}
                style={{
                  aspectRatio: `${viewBounds.w} / ${viewBounds.h}`,
                }}
              />
            </div>

            <div className="mt-2.5 flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-[11px] font-bold text-[#231f1a]">
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#231e19] bg-amber-400" />
                {strings.minimapLegendPlayer} ({minimap.player.x},{minimap.player.y})
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 border border-[#0f172a] bg-sky-400" />
                {strings.minimapLegendDoor}
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 border border-[#231e19] bg-yellow-300" />
                {strings.minimapLegendChest}
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-300" />
                {strings.minimapLegendBot} ({minimap.bots.length})
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-white bg-rose-500" />
                {strings.minimapLegendBoss}
              </span>
            </div>

            <div className="bq-row mt-2.5 p-2 text-center text-[11px] font-semibold">
              <div>{strings.minimapTapNav}</div>
              <div className="mt-1 text-[10px] text-[#4a4337]">{strings.minimapGoalHint}</div>
            </div>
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
