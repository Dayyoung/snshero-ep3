import React, { useEffect, useRef } from 'react';
import { Flame, Hammer, Shield, Sparkles, Wind } from 'lucide-react';
import type { QuestLang } from '../types';
import { arcadeAudio } from '../standalone/arcadeAudio';

export type QuestUltimateKind =
  | 'kadan_ice'
  | 'silia_wind'
  | 'ignis_flame'
  | 'grimli_whirl'
  | 'star_surge';

export interface QuestUltimateEvent {
  seq: number;
  kind: QuestUltimateKind;
  customTitleKo?: string;
  customTitleEn?: string;
  customEffectKo?: string;
  customEffectEn?: string;
}

interface UltimatePreset {
  heroKo: string;
  heroEn: string;
  titleKo: string;
  titleEn: string;
  effectKo: string;
  effectEn: string;
  portraitUrl: string;
  element: 'ice' | 'wind' | 'fire' | 'iron' | 'star';
  accentHex: string;
}

const ULTIMATE_PRESETS: Record<QuestUltimateKind, UltimatePreset> = {
  kadan_ice: {
    heroKo: '카단',
    heroEn: 'KADAN',
    titleKo: '용의 숨결',
    titleEn: "DRAGON'S BREATH",
    effectKo: '방패 보호막 원 · 주변 아군 3초 무적',
    effectEn: 'Shield Barrier Circle · 3s Invulnerability',
    portraitUrl: '/quest-assets/minigames/slot/sym_kadan.webp?v=2',
    element: 'ice',
    accentHex: '#1e4d73',
  },
  silia_wind: {
    heroKo: '실리아',
    heroEn: 'SILIA',
    titleKo: '바람의 노래',
    titleEn: 'SONG OF THE WIND',
    effectKo: '초록 순풍 3초 · 범위 내 체력 재생',
    effectEn: '3s Emerald Tailwind · HP Regeneration',
    portraitUrl: '/quest-assets/minigames/slot/sym_celia.webp?v=2',
    element: 'wind',
    accentHex: '#285947',
  },
  ignis_flame: {
    heroKo: '이그니스',
    heroEn: 'IGNIS',
    titleKo: '운석 소환',
    titleEn: 'METEOR SUMMON',
    effectKo: '3초 무작위 운석 낙하 · 착탄 3초 화염 데미지',
    effectEn: '3s Random Meteors · 3s Burning Craters',
    portraitUrl: '/quest-assets/minigames/slot/sym_ignis.webp?v=2',
    element: 'fire',
    accentHex: '#a12f35',
  },
  grimli_whirl: {
    heroKo: '그림리',
    heroEn: 'GRIMLI',
    titleKo: '지면강타',
    titleEn: 'EARTHQUAKE SLAM',
    effectKo: '망치 지진 3초 · 범위 내 적 3초 둔화',
    effectEn: '3s Hammer Quake · 3s Enemy Slow',
    portraitUrl: '/quest-assets/minigames/slot/sym_grimli.webp?v=2',
    element: 'iron',
    accentHex: '#704c24',
  },
  star_surge: {
    heroKo: '성진 각성',
    heroEn: 'STARLIGHT',
    titleKo: '성진 각성',
    titleEn: 'STARLIGHT SURGE',
    effectKo: '전투력 극대화 각성',
    effectEn: 'Maximum Battle Surge',
    portraitUrl: '/quest-assets/minigames/slot/sym_kadan.webp?v=2',
    element: 'star',
    accentHex: '#704c24',
  },
};

export function mapSkillIdToUltimateKind(skillId: string): QuestUltimateKind {
  if (skillId === 'skill_celia_gale') return 'silia_wind';
  if (skillId === 'skill_ignis_meteor' || skillId === 'skill_ember_wave') return 'ignis_flame';
  if (skillId === 'skill_grimli_whirl' || skillId === 'skill_thunder_chain') return 'grimli_whirl';
  if (skillId === 'skill_frost_seal') return 'kadan_ice';
  if (skillId === 'skill_star_beam') return 'star_surge';
  return 'kadan_ice';
}

export function mapHeroIdToUltimateKind(heroId?: string): QuestUltimateKind {
  if (heroId === 'celia') return 'silia_wind';
  if (heroId === 'ignis') return 'ignis_flame';
  if (heroId === 'grimli') return 'grimli_whirl';
  return 'kadan_ice';
}

interface QuestUltimateFxOverlayProps {
  event: QuestUltimateEvent | null;
  lang: QuestLang;
  onDone: () => void;
}

/**
 * Compact, non-intrusive top toast banner for Hero Ultimates.
 * Keeps the entire battlefield visible so players can enjoy the unique in-world canvas effects.
 */
export const QuestUltimateFxOverlay: React.FC<QuestUltimateFxOverlayProps> = ({
  event,
  lang,
  onDone,
}) => {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const isKo = lang === 'ko';

  const eventSeq = event?.seq;
  const eventKind = event?.kind;

  useEffect(() => {
    if (eventSeq === undefined || !eventKind) return;
    const preset = ULTIMATE_PRESETS[eventKind] ?? ULTIMATE_PRESETS.kadan_ice;
    arcadeAudio.unlock();
    arcadeAudio.playUltimateImpact(preset.element);

    const doneTimer = window.setTimeout(() => {
      onDoneRef.current();
    }, 1500);

    return () => {
      window.clearTimeout(doneTimer);
    };
  }, [eventSeq, eventKind]);

  if (!event) return null;
  const preset = ULTIMATE_PRESETS[event.kind] ?? ULTIMATE_PRESETS.kadan_ice;
  const titleText = isKo
    ? event.customTitleKo || preset.titleKo
    : event.customTitleEn || preset.titleEn;
  const effectText = isKo
    ? event.customEffectKo || preset.effectKo
    : event.customEffectEn || preset.effectEn;

  return (
    <div
      key={event.seq}
      role="status"
      aria-live="polite"
      data-testid="quest-ultimate-fx-overlay"
      data-ultimate-kind={event.kind}
      className="pointer-events-none fixed inset-x-0 top-[106px] z-[92] flex justify-center px-3 select-none sm:top-[76px]"
    >
      <style>{`
        @keyframes questUltToastIn {
          0%   { opacity: 0; transform: translate3d(0, -10px, 0); }
          14%  { opacity: 1; transform: translate3d(0, 0, 0); }
          84%  { opacity: 1; transform: translate3d(0, 0, 0); }
          100% { opacity: 0; transform: translate3d(0, -8px, 0); }
        }
        .quest-ult-toast {
          animation: questUltToastIn 1500ms cubic-bezier(0.16, 0.88, 0.3, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .quest-ult-toast { animation: none; }
        }
      `}</style>

      <div
        className="quest-ult-toast flex max-w-sm items-center gap-2.5 border bg-[#faf7f0]/95 px-2.5 py-1.5 font-mono text-[#241c17]"
        style={{ borderColor: preset.accentHex }}
      >
        <img
          data-testid="quest-ultimate-portrait"
          src={preset.portraitUrl}
          alt={isKo ? preset.heroKo : preset.heroEn}
          decoding="async"
          className="h-9 w-9 shrink-0 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] object-contain"
          draggable={false}
        />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[10px] font-black text-[#faf7f0]"
              style={{ backgroundColor: preset.accentHex }}
            >
              {preset.element === 'ice' && <Shield className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />}
              {preset.element === 'wind' && <Wind className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />}
              {preset.element === 'fire' && <Flame className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />}
              {preset.element === 'iron' && <Hammer className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />}
              {preset.element === 'star' && <Sparkles className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />}
              <span>{isKo ? preset.heroKo : preset.heroEn}</span>
            </span>
            <span className="truncate text-xs font-black text-[#241c17]">
              {titleText}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[10px] font-bold text-[#6c5e50]">
            {effectText}
          </p>
        </div>
      </div>
    </div>
  );
};
