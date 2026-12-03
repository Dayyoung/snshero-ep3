import React, { useRef, useState } from 'react';
import { MessageCircle, PackageOpen, Sparkles, Sword, ZoomIn, ZoomOut } from 'lucide-react';
import type { QuestUIStrings } from '../i18n';
import type { HudSnapshot } from '../types';

interface TouchControlsProps {
  strings: QuestUIStrings;
  nearbyKind: HudSnapshot['nearbyInteractKind'];
  zoom: number;
  onJoystickMove: (dx: number, dy: number) => void;
  onPrimaryAction: () => void;
  onWave: () => void;
  onZoomChange: (nextZoom: number) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  strings,
  nearbyKind,
  zoom,
  onJoystickMove,
  onPrimaryAction,
  onWave,
  onZoomChange,
}) => {
  const joystickZoneRef = useRef<HTMLDivElement | null>(null);
  const joystickPointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joystickActive, setJoystickActive] = useState(false);

  const actionPointerIdRef = useRef<number | null>(null);
  const [actionPressed, setActionPressed] = useState(false);

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const el = joystickZoneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = rect.width * 0.36;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const dist = Math.hypot(rawDx, rawDy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(rawDy, rawDx);
    const kx = dist > 0.5 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.5 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: kx, y: ky });
    if (maxRadius > 0) {
      onJoystickMove(kx / maxRadius, ky / maxRadius);
    }
  };

  const resetJoystick = () => {
    joystickPointerIdRef.current = null;
    setJoystickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const primaryLabel =
    nearbyKind === 'talk'
      ? strings.talk
      : nearbyKind === 'chest'
        ? strings.openChest
        : nearbyKind === 'loot'
          ? strings.loot
          : strings.attack;

  const PrimaryIcon =
    nearbyKind === 'talk'
      ? MessageCircle
      : nearbyKind === 'chest'
        ? PackageOpen
        : nearbyKind === 'loot'
          ? Sparkles
          : Sword;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-4 sm:px-6 sm:pb-6">
      {/* Left Virtual Joystick */}
      <div
        ref={joystickZoneRef}
        data-testid="quest-joystick"
        aria-label="Virtual Joystick"
        onPointerDown={(e) => {
          e.stopPropagation();
          if (joystickPointerIdRef.current !== null) return;
          joystickPointerIdRef.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
          setJoystickActive(true);
          updateStickFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joystickPointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          updateStickFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joystickPointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          resetJoystick();
        }}
        onPointerCancel={(e) => {
          if (joystickPointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          resetJoystick();
        }}
        className={`pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 transition-colors sm:h-32 sm:w-32 ${
          joystickActive
            ? 'border-amber-300/80 bg-slate-900/65'
            : 'border-slate-300/35 bg-slate-900/40'
        }`}
      >
        <div className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-white/15" />
        <div
          style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
          className={`pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-lg transition-transform duration-75 ${
            joystickActive
              ? 'border-amber-200 bg-amber-500/80'
              : 'border-slate-200/70 bg-slate-700/75'
          }`}
        >
          <span className="h-2.5 w-2.5 rounded-full bg-white/80" />
        </div>
      </div>

      {/* Right Action Pad + Zoom Controls */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5">
        {/* Compact Zoom Buttons (44x44px min) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="quest-zoom-out"
            aria-label={strings.zoomOut}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onZoomChange(zoom - 0.25);
            }}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-500/50 bg-slate-900/75 text-slate-100 active:scale-95"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            data-testid="quest-zoom-in"
            aria-label={strings.zoomIn}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onZoomChange(zoom + 0.25);
            }}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-500/50 bg-slate-900/75 text-slate-100 active:scale-95"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-end gap-3">
          {/* Secondary Wave / Greet Button (>= 48x48px) */}
          <button
            type="button"
            data-testid="quest-wave-btn"
            aria-label={strings.wave}
            onPointerDown={(e) => {
              e.stopPropagation();
              onWave();
            }}
            className="flex h-12 w-12 touch-none flex-col items-center justify-center rounded-full border-2 border-sky-300/60 bg-sky-900/75 text-[11px] font-bold text-sky-100 shadow-lg active:scale-95"
          >
            <MessageCircle className="h-4 w-4" />
            <span className="leading-none">{strings.wave}</span>
          </button>

          {/* Primary Attack / Interact Button (64x64px, independent pointerId) */}
          <button
            type="button"
            data-testid="quest-attack-btn"
            aria-label={primaryLabel}
            onPointerDown={(e) => {
              e.stopPropagation();
              actionPointerIdRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {}
              setActionPressed(true);
              onPrimaryAction();
            }}
            onPointerUp={(e) => {
              if (actionPointerIdRef.current !== e.pointerId) return;
              e.stopPropagation();
              actionPointerIdRef.current = null;
              setActionPressed(false);
            }}
            onPointerCancel={(e) => {
              if (actionPointerIdRef.current !== e.pointerId) return;
              e.stopPropagation();
              actionPointerIdRef.current = null;
              setActionPressed(false);
            }}
            className={`flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 shadow-xl transition-transform sm:h-18 sm:w-18 ${
              actionPressed ? 'scale-92' : 'scale-100'
            } ${
              nearbyKind === 'talk' || nearbyKind === 'chest' || nearbyKind === 'loot'
                ? 'border-emerald-300 bg-emerald-700/85 text-emerald-50'
                : 'border-amber-300 bg-rose-700/85 text-amber-50'
            }`}
          >
            <PrimaryIcon className="h-6 w-6" />
            <span className="mt-0.5 text-[11px] font-extrabold tracking-tight leading-none">
              {primaryLabel}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
