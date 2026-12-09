import React from 'react';
import type { EquipSlot, ItemRarity, MythicEffectId, QuestChestTier, QuestEquipItem } from '../types';

const RARITY_PALETTE: Record<
  ItemRarity,
  {
    bladeA: string;
    bladeB: string;
    trim: string;
    gem: string;
    aura: string;
    frameClass: string;
    bgStyle: string;
  }
> = {
  common: {
    bladeA: '#e7e5e4',
    bladeB: '#78716c',
    trim: '#a8a29e',
    gem: '#d6d3d1',
    aura: 'rgba(168,162,158,0.22)',
    frameClass: 'border-stone-400/70',
    bgStyle: 'radial-gradient(circle at 50% 38%, rgba(168,162,158,0.25), #1c1917 78%)',
  },
  magic: {
    bladeA: '#bae6fd',
    bladeB: '#0284c7',
    trim: '#38bdf8',
    gem: '#7dd3fc',
    aura: 'rgba(56,189,248,0.42)',
    frameClass: 'border-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.4)]',
    bgStyle: 'radial-gradient(circle at 50% 35%, rgba(56,189,248,0.38), #0c1f38 76%)',
  },
  rare: {
    bladeA: '#fef08a',
    bladeB: '#d97706',
    trim: '#fbbf24',
    gem: '#fde047',
    aura: 'rgba(251,191,36,0.48)',
    frameClass: 'border-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.48)]',
    bgStyle: 'radial-gradient(circle at 50% 35%, rgba(251,191,36,0.42), #291807 78%)',
  },
  legendary: {
    bladeA: '#ffedd5',
    bladeB: '#ea580c',
    trim: '#fb923c',
    gem: '#fde047',
    aura: 'rgba(251,146,60,0.62)',
    frameClass: 'border-orange-300 shadow-[0_0_18px_rgba(251,146,60,0.65)]',
    bgStyle: 'radial-gradient(circle at 50% 35%, rgba(251,146,60,0.55), rgba(154,52,18,0.5) 48%, #1e0b04 84%)',
  },
  mythic: {
    bladeA: '#ffe4e6',
    bladeB: '#e11d48',
    trim: '#f472b6',
    gem: '#f0abfc',
    aura: 'rgba(244,63,94,0.75)',
    frameClass: 'border-rose-300 shadow-[0_0_24px_rgba(244,63,94,0.82)]',
    bgStyle:
      'radial-gradient(circle at 50% 35%, rgba(251,113,133,0.68), rgba(192,38,211,0.45) 46%, #190514 85%)',
  },
};

function renderSlotSvg(slot: EquipSlot, baseId: string, rarity: ItemRarity, uidKey: string) {
  const pal = RARITY_PALETTE[rarity] || RARITY_PALETTE.common;
  const g1 = `qi_g1_${uidKey}`;
  const g2 = `qi_g2_${uidKey}`;

  const isAxe = baseId.includes('axe');
  const isDagger = baseId.includes('dagger');
  const isTome = baseId.includes('tome');
  const isHood = baseId.includes('hood');

  return (
    <svg viewBox="0 0 64 64" className="h-full w-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]" aria-hidden="true">
      <defs>
        <linearGradient id={g1} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={pal.bladeA} />
          <stop offset="55%" stopColor={pal.trim} />
          <stop offset="100%" stopColor={pal.bladeB} />
        </linearGradient>
        <radialGradient id={g2} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="45%" stopColor={pal.gem} stopOpacity="0.9" />
          <stop offset="100%" stopColor={pal.bladeB} stopOpacity="0.2" />
        </radialGradient>
      </defs>

      {/* Subtle Sacred Halo for Legendary & Mythic */}
      {(rarity === 'legendary' || rarity === 'mythic') && (
        <g opacity={rarity === 'mythic' ? 0.9 : 0.65}>
          <circle cx="32" cy="32" r="26" fill="none" stroke={pal.trim} strokeWidth="1.2" strokeDasharray="4 3" />
          <path d="M32 3 L34 11 L32 9 L30 11 Z M32 61 L34 53 L32 55 L30 53 Z M3 32 L11 34 L9 32 L11 30 Z M61 32 L53 34 L55 32 L53 30 Z" fill={pal.gem} />
        </g>
      )}

      {slot === 'weapon' && isAxe && (
        <g>
          <rect x="29" y="12" width="6" height="44" rx="2" fill="#7c4a21" stroke="#3b1f0b" strokeWidth="1.6" />
          <path d="M32 14 C46 10 56 18 54 30 C52 38 42 40 33 34 Z" fill={`url(#${g1})`} stroke="#1c1917" strokeWidth="1.8" />
          <path d="M32 16 C20 12 10 19 12 30 C14 37 22 38 31 33 Z" fill={`url(#${g1})`} stroke="#1c1917" strokeWidth="1.8" />
          <circle cx="32" cy="24" r="4.5" fill={`url(#${g2})`} stroke="#fff" strokeWidth="0.9" />
        </g>
      )}

      {slot === 'weapon' && isDagger && (
        <g>
          <path d="M47 11 L24 38 L29 43 L52 16 Z" fill={`url(#${g1})`} stroke="#1c1917" strokeWidth="1.8" />
          <path d="M20 34 L33 47 L29 50 L17 38 Z" fill={pal.trim} stroke="#1c1917" strokeWidth="1.5" />
          <path d="M22 44 L13 53 L17 57 L26 48 Z" fill="#573218" stroke="#1c1917" strokeWidth="1.4" />
          <circle cx="25" cy="41" r="3" fill={`url(#${g2})`} />
        </g>
      )}

      {slot === 'weapon' && !isAxe && !isDagger && (
        <g>
          {/* Radiant Greatsword / Longsword */}
          <path d="M52 8 L49 20 L26 43 L20 37 L43 14 Z" fill={`url(#${g1})`} stroke="#1c1917" strokeWidth="1.8" />
          <line x1="48" y1="12" x2="24" y2="39" stroke="#ffffff" strokeWidth="1.5" opacity="0.85" />
          <path d="M15 32 L32 49 L28 53 L11 36 Z" fill={pal.trim} stroke="#1c1917" strokeWidth="1.6" />
          <path d="M19 44 L9 54 L13 58 L23 48 Z" fill="#6b3e1b" stroke="#1c1917" strokeWidth="1.5" />
          <circle cx="23" cy="40" r="4" fill={`url(#${g2})`} stroke="#fff" strokeWidth="0.8" />
          <circle cx="11" cy="56" r="3" fill={pal.trim} stroke="#1c1917" strokeWidth="1.2" />
        </g>
      )}

      {slot === 'offhand' && isTome && (
        <g>
          <rect x="14" y="10" width="36" height="44" rx="4" fill={`url(#${g1})`} stroke="#1c1917" strokeWidth="2" />
          <rect x="18" y="14" width="28" height="36" rx="2" fill="#1e1326" stroke={pal.trim} strokeWidth="1.4" />
          <polygon points="32,19 36,28 45,28 38,34 40,43 32,38 24,43 26,34 19,28 28,28" fill={`url(#${g2})`} />
        </g>
      )}

      {slot === 'offhand' && !isTome && (
        <g>
          <path d="M32 8 L52 15 V33 C52 46 42 54 32 58 C22 54 12 46 12 33 V15 Z" fill={`url(#${g1})`} stroke="#1c1917" strokeWidth="2" />
          <path d="M32 14 L46 19 V32 C46 42 39 48 32 51 C25 48 18 42 18 32 V19 Z" fill="#1c1410" opacity="0.6" />
          <path d="M32 16 V49 M20 30 H44" stroke={pal.bladeA} strokeWidth="2.4" />
          <circle cx="32" cy="30" r="5.5" fill={`url(#${g2})`} stroke="#fff" strokeWidth="1" />
        </g>
      )}

      {slot === 'helmet' && (
        <g>
          {isHood ? (
            <>
              <path d="M32 10 C18 12 12 25 14 48 L22 52 L32 45 L42 52 L50 48 C52 25 46 12 32 10 Z" fill={`url(#${g1})`} stroke="#1c1917" strokeWidth="2" />
              <ellipse cx="32" cy="33" rx="11" ry="12" fill="#140f0c" />
              <circle cx="28" cy="32" r="2" fill={pal.gem} />
              <circle cx="36" cy="32" r="2" fill={pal.gem} />
            </>
          ) : (
            <>
              <path d="M32 6 L37 14 H27 Z" fill={pal.gem} />
              <path d="M16 32 C16 17 22 12 32 12 C42 12 48 17 48 32 V48 L32 55 L16 48 Z" fill={`url(#${g1})`} stroke="#1c1917" strokeWidth="2" />
              <path d="M20 31 H44 V37 H35 V47 H29 V37 H20 Z" fill="#14100d" stroke={pal.trim} strokeWidth="1.2" />
              <circle cx="32" cy="21" r="3.5" fill={`url(#${g2})`} />
            </>
          )}
        </g>
      )}

      {slot === 'armor' && (
        <g>
          <path d="M18 14 L25 11 L32 16 L39 11 L46 14 L54 24 L46 31 L44 53 L32 57 L20 53 L18 31 L10 24 Z" fill={`url(#${g1})`} stroke="#1c1917" strokeWidth="2" />
          <path d="M22 24 H42 M24 35 H40 M32 17 V53" stroke="#1c1917" strokeWidth="1.6" opacity="0.6" />
          <polygon points="32,22 38,31 32,40 26,31" fill={`url(#${g2})`} stroke="#fff" strokeWidth="1" />
        </g>
      )}

      {slot === 'gloves' && (
        <g>
          <path d="M20 14 H26 V28 H28 V11 H34 V28 H36 V13 H42 V29 H44 V19 H49 V39 C49 48 43 54 34 54 H26 C19 54 15 48 15 41 V26 H20 Z" fill={`url(#${g1})`} stroke="#1c1917" strokeWidth="2" />
          <rect x="17" y="42" width="30" height="7" rx="2" fill={pal.trim} stroke="#1c1917" strokeWidth="1.4" />
          <circle cx="32" cy="36" r="4.5" fill={`url(#${g2})`} stroke="#fff" strokeWidth="0.9" />
        </g>
      )}

      {slot === 'boots' && (
        <g>
          <path d="M20 11 H37 V36 L52 43 V53 H17 V11 Z" fill={`url(#${g1})`} stroke="#1c1917" strokeWidth="2" />
          <path d="M16 49 H53 V54 H16 Z" fill="#292524" stroke="#1c1917" strokeWidth="1.4" />
          <path d="M18 19 L10 14 L14 25 Z" fill={pal.gem} stroke="#1c1917" strokeWidth="1.2" />
          <circle cx="29" cy="28" r="4" fill={`url(#${g2})`} />
        </g>
      )}

      {slot === 'ring' && (
        <g>
          <ellipse cx="32" cy="37" rx="16" ry="15" fill="none" stroke={`url(#${g1})`} strokeWidth="7" />
          <ellipse cx="32" cy="37" rx="16" ry="15" fill="none" stroke="#1c1917" strokeWidth="1.5" />
          <polygon points="32,10 43,21 32,31 21,21" fill={`url(#${g2})`} stroke="#fff" strokeWidth="1.3" />
        </g>
      )}

      {slot === 'amulet' && (
        <g>
          <path d="M15 11 C15 26 24 31 32 31 C40 31 49 26 49 11" fill="none" stroke={pal.trim} strokeWidth="3.2" strokeDasharray="3 2" />
          <polygon points="32,24 46,40 32,56 18,40" fill={`url(#${g1})`} stroke="#1c1917" strokeWidth="2" />
          <polygon points="32,30 40,40 32,50 24,40" fill={`url(#${g2})`} stroke="#fff" strokeWidth="1.1" />
        </g>
      )}
    </svg>
  );
}

export interface QuestItemArtProps {
  item: Pick<QuestEquipItem, 'uid' | 'baseId' | 'slot' | 'rarity' | 'enhanceLevel' | 'mythicEffect'>;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const MYTHIC_ICON_SYMBOL: Record<MythicEffectId, string> = {
  death_prevent: '⚜',
  evasion_50: '✦',
  stealth_5s: '☽',
};

export const QuestItemArt: React.FC<QuestItemArtProps> = ({ item, size = 'md', className = '' }) => {
  const pal = RARITY_PALETTE[item.rarity] || RARITY_PALETTE.common;
  const dim =
    size === 'lg' ? 'h-16 w-16 p-1.5' : size === 'sm' ? 'h-9 w-9 p-0.5' : 'h-12 w-12 p-1';
  const uidSafe = item.uid.replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg border-2 ${pal.frameClass} ${dim} ${className}`}
      style={{ background: pal.bgStyle }}
    >
      {/* Corner Jewel Accents for Rare+ */}
      {(item.rarity === 'rare' || item.rarity === 'legendary' || item.rarity === 'mythic') && (
        <>
          <span
            className="pointer-events-none absolute top-0.5 left-0.5 h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: pal.gem }}
          />
          <span
            className="pointer-events-none absolute right-0.5 bottom-0.5 h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: pal.gem }}
          />
        </>
      )}

      {/* Animated Shimmer Sweep for Legendary & Mythic */}
      {(item.rarity === 'legendary' || item.rarity === 'mythic') && (
        <span
          className="pointer-events-none absolute inset-0 animate-pulse opacity-45"
          style={{
            background:
              item.rarity === 'mythic'
                ? 'linear-gradient(135deg, transparent 25%, rgba(255,255,255,0.55) 50%, rgba(244,114,182,0.45) 62%, transparent 80%)'
                : 'linear-gradient(135deg, transparent 28%, rgba(254,240,138,0.5) 50%, transparent 74%)',
          }}
        />
      )}

      {renderSlotSvg(item.slot, item.baseId, item.rarity, `${uidSafe}_${size}`)}

      {/* Enhancement Level Badge */}
      {item.enhanceLevel > 0 && (
        <span className="pointer-events-none absolute right-0.5 top-0.5 rounded bg-black/85 px-1 text-[9px] font-black text-amber-300">
          +{item.enhanceLevel}
        </span>
      )}

      {/* Mythic Special Effect Crest */}
      {item.rarity === 'mythic' && item.mythicEffect && (
        <span className="pointer-events-none absolute bottom-0.5 left-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-rose-200 bg-gradient-to-br from-rose-500 to-fuchsia-700 text-[9px] font-black text-white shadow">
          {MYTHIC_ICON_SYMBOL[item.mythicEffect]}
        </span>
      )}
    </div>
  );
};

export const QuestChestArt: React.FC<{ tier: QuestChestTier; size?: number; className?: string }> = ({
  tier,
  size = 64,
  className = '',
}) => {
  const cfg =
    tier === 'gold'
      ? {
          bodyA: '#fef08a',
          bodyB: '#b45309',
          band: '#fbbf24',
          gem: '#f43f5e',
          glow: 'rgba(250,204,21,0.7)',
        }
      : tier === 'silver'
        ? {
            bodyA: '#f1f5f9',
            bodyB: '#475569',
            band: '#cbd5e1',
            gem: '#38bdf8',
            glow: 'rgba(148,163,184,0.65)',
          }
        : {
            bodyA: '#fdba74',
            bodyB: '#7c2d12',
            band: '#d97706',
            gem: '#fb923c',
            glow: 'rgba(217,119,6,0.55)',
          };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className={`shrink-0 ${className}`}
      style={{ filter: `drop-shadow(0 0 10px ${cfg.glow})` }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`chest_body_${tier}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={cfg.bodyA} />
          <stop offset="100%" stopColor={cfg.bodyB} />
        </linearGradient>
      </defs>
      {/* Aura Burst */}
      <circle cx="40" cy="40" r="34" fill={cfg.glow} opacity="0.22" />
      {/* Chest Lid */}
      <path d="M12 34 C12 18 22 14 40 14 C58 14 68 18 68 34 Z" fill={`url(#chest_body_${tier})`} stroke="#1c1917" strokeWidth="2.4" />
      {/* Chest Base */}
      <rect x="12" y="34" width="56" height="30" rx="5" fill={`url(#chest_body_${tier})`} stroke="#1c1917" strokeWidth="2.4" />
      {/* Metal Straps */}
      <rect x="22" y="15" width="7" height="49" fill={cfg.band} stroke="#1c1917" strokeWidth="1.5" />
      <rect x="51" y="15" width="7" height="49" fill={cfg.band} stroke="#1c1917" strokeWidth="1.5" />
      <rect x="12" y="31" width="56" height="7" fill={cfg.band} stroke="#1c1917" strokeWidth="1.6" />
      {/* Central Royal Lock & Gem */}
      <polygon points="40,26 49,35 40,46 31,35" fill="#1c1917" stroke={cfg.band} strokeWidth="1.8" />
      <polygon points="40,29 45,35 40,42 35,35" fill={cfg.gem} stroke="#ffffff" strokeWidth="1" />
      {/* Sparkles for Gold & Silver */}
      {tier !== 'bronze' && (
        <g fill="#ffffff">
          <path d="M15 16 L17 11 L19 16 L24 18 L19 20 L17 25 L15 20 L10 18 Z" opacity="0.9" />
          <path d="M64 13 L65.5 9 L67 13 L71 14.5 L67 16 L65.5 20 L64 16 L60 14.5 Z" opacity="0.9" />
        </g>
      )}
    </svg>
  );
};
