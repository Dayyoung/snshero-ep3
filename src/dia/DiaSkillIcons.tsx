import React, { useState } from 'react';
import {
  Axe,
  Compass,
  Crown,
  Droplets,
  Eye,
  Flame,
  Footprints,
  Gem,
  Ghost,
  Hand,
  Heart,
  Hexagon,
  Orbit,
  Shield,
  Shirt,
  Skull,
  Snowflake,
  Sparkles,
  Sun,
  Swords,
  Target,
  Volume2,
  Wind,
  Zap,
} from 'lucide-react';
import type { DiaClassId, DiaSkillIconKind } from './diaSkillsData';
import type { DiaEquipSlot } from './diaItemsData';
import { getDiaClassPortraitUrl } from './diaSkillSpriteMap';

export const DiaSkillGlyph: React.FC<{
  kind: DiaSkillIconKind;
  size?: number;
  className?: string;
}> = ({ kind, size = 22, className = '' }) => {
  const props = { size, strokeWidth: 1.9, className, 'aria-hidden': true as const };
  switch (kind) {
    case 'bow':
      return <Target {...props} color="#fbbf24" />;
    case 'fire':
      return <Flame {...props} color="#fb923c" />;
    case 'cold':
      return <Snowflake {...props} color="#38bdf8" />;
    case 'lightning':
      return <Zap {...props} color="#fde047" />;
    case 'poison':
      return <Droplets {...props} color="#4ade80" />;
    case 'spear':
      return <Compass {...props} color="#7dd3fc" />;
    case 'passive':
      return <Eye {...props} color="#e5c158" />;
    case 'claw':
      return <Swords {...props} color="#fb7185" />;
    case 'shadow':
      return <Ghost {...props} color="#c084fc" />;
    case 'trap':
      return <Hexagon {...props} color="#38bdf8" />;
    case 'skull':
      return <Skull {...props} color="#86efac" />;
    case 'bone':
      return <Sparkles {...props} color="#e7e5e4" />;
    case 'curse':
      return <Orbit {...props} color="#d8b4fe" />;
    case 'warcry':
      return <Volume2 {...props} color="#fdba74" />;
    case 'mastery':
      return <Crown {...props} color="#d4af37" />;
    case 'axe':
      return <Axe {...props} color="#f87171" />;
    case 'shield':
      return <Shield {...props} color="#93c5fd" />;
    case 'aura_def':
      return <Heart {...props} color="#60a5fa" />;
    case 'aura_off':
      return <Sun {...props} color="#facc15" />;
    case 'holy':
      return <Sparkles {...props} color="#fef08a" />;
    case 'nature':
      return <Wind {...props} color="#34d399" />;
    case 'beast':
      return <Flame {...props} color="#ef4444" />;
    case 'summon':
      return <Ghost {...props} color="#4ade80" />;
    case 'chaos':
      return <Orbit {...props} color="#fb7185" />;
    case 'eldritch':
      return <Sparkles {...props} color="#c084fc" />;
    case 'demon':
      return <Skull {...props} color="#f43f5e" />;
    default:
      return <Sparkles {...props} color="#d4af37" />;
  }
};

export const DiaClassEmblem: React.FC<{
  classId: DiaClassId;
  size?: number;
  active?: boolean;
}> = ({ classId, size = 22, active = false }) => {
  const [imgErr, setImgErr] = useState(false);

  if (!imgErr) {
    return (
      <span
        className="dia-class-portrait-frame inline-flex shrink-0 items-center justify-center"
        data-active={active ? 'true' : 'false'}
        style={{ width: size, height: size, minWidth: size, minHeight: size }}
        aria-hidden="true"
      >
        <img
          src={getDiaClassPortraitUrl(classId)}
          alt=""
          decoding="async"
          onError={() => setImgErr(true)}
          className="dia-class-portrait-img"
        />
      </span>
    );
  }

  const props = { size: Math.max(12, size - 4), strokeWidth: 1.9, 'aria-hidden': true as const };
  switch (classId) {
    case 'amazon':
      return <Target {...props} color="#eab308" />;
    case 'assassin':
      return <Ghost {...props} color="#c084fc" />;
    case 'necromancer':
      return <Skull {...props} color="#4ade80" />;
    case 'barbarian':
      return <Axe {...props} color="#f87171" />;
    case 'paladin':
      return <Shield {...props} color="#facc15" />;
    case 'sorceress':
      return <Flame {...props} color="#38bdf8" />;
    case 'druid':
      return <Wind {...props} color="#34d399" />;
    case 'warlock':
      return <Orbit {...props} color="#fb7185" />;
  }
};

export const DiaSlotIcon: React.FC<{
  slot: DiaEquipSlot;
  size?: number;
  color?: string;
}> = ({ slot, size = 18, color = '#d4af37' }) => {
  const props = { size, strokeWidth: 1.8, color, 'aria-hidden': true as const };
  switch (slot) {
    case 'weapon':
      return <Swords {...props} />;
    case 'offhand':
      return <Shield {...props} />;
    case 'helm':
      return <Crown {...props} />;
    case 'armor':
      return <Shirt {...props} />;
    case 'gloves':
      return <Hand {...props} />;
    case 'belt':
      return <Hexagon {...props} />;
    case 'boots':
      return <Footprints {...props} />;
    case 'amulet':
      return <Gem {...props} />;
    case 'ring1':
    case 'ring2':
      return <Orbit {...props} />;
  }
};
