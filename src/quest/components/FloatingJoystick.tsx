import React, { useEffect, useRef, useState } from 'react';

interface FloatingJoystickProps {
  disabled: boolean;
  mapPanMode?: boolean;
  getZoom: () => number;
  onJoystickMove: (dx: number, dy: number) => void;
  onMapPan?: (deltaClientX: number, deltaClientY: number) => void;
  onTap: (clientX: number, clientY: number) => void;
  onZoomChange: (nextZoom: number) => void;
}

export const FloatingJoystick: React.FC<FloatingJoystickProps> = React.memo(({
  disabled,
  mapPanMode = false,
  getZoom,
  onJoystickMove,
  onMapPan,
  onTap,
  onZoomChange,
}) => {
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const primaryRef = useRef<{
    pointerId: number;
    ox: number;
    oy: number;
    lastX: number;
    lastY: number;
    dragging: boolean;
  } | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(2.0);

  const [knob, setKnob] = useState<{
    active: boolean;
    ox: number;
    oy: number;
    dx: number;
    dy: number;
  }>({ active: false, ox: 0, oy: 0, dx: 0, dy: 0 });

  const onJoystickMoveRef = useRef(onJoystickMove);
  onJoystickMoveRef.current = onJoystickMove;

  const resetStick = () => {
    primaryRef.current = null;
    setKnob({ active: false, ox: 0, oy: 0, dx: 0, dy: 0 });
    onJoystickMoveRef.current(0, 0);
  };

  useEffect(() => {
    if (mapPanMode || disabled) {
      pointersRef.current.clear();
      pinchStartDistRef.current = null;
      resetStick();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapPanMode, disabled]);

  useEffect(() => {
    const handleResetAll = () => {
      pointersRef.current.clear();
      pinchStartDistRef.current = null;
      resetStick();
    };
    const handleVisibilityChange = () => {
      if (document.hidden) handleResetAll();
    };
    window.addEventListener('blur', handleResetAll);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('blur', handleResetAll);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1 && !primaryRef.current) {
      primaryRef.current = {
        pointerId: e.pointerId,
        ox: e.clientX,
        oy: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        dragging: false,
      };
      pinchStartDistRef.current = null;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    } else if (pointersRef.current.size === 2) {
      // Switch to 2-finger pinch zoom cleanly
      resetStick();
      const pts = Array.from(pointersRef.current.values()) as Array<{ x: number; y: number }>;
      pinchStartDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartZoomRef.current = getZoom();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartDistRef.current) {
      const pts = Array.from(pointersRef.current.values()) as Array<{ x: number; y: number }>;
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (dist > 10 && pinchStartDistRef.current > 10) {
        onZoomChange(pinchStartZoomRef.current * (dist / pinchStartDistRef.current));
      }
      return;
    }

    const p = primaryRef.current;
    if (!p || p.pointerId !== e.pointerId || disabled) return;

    const rawDx = e.clientX - p.ox;
    const rawDy = e.clientY - p.oy;
    const dist = Math.hypot(rawDx, rawDy);

    if (mapPanMode) {
      if (!p.dragging && dist < 8) return;
      const stepDx = e.clientX - p.lastX;
      const stepDy = e.clientY - p.lastY;
      p.lastX = e.clientX;
      p.lastY = e.clientY;
      p.dragging = true;
      onMapPan?.(stepDx, stepDy);
      return;
    }

    if (!p.dragging && dist < 10) return;

    p.dragging = true;
    const maxR = 42;
    const clamped = Math.min(maxR, dist);
    const angle = Math.atan2(rawDy, rawDx);
    const dx = dist > 1 ? Math.cos(angle) * clamped : 0;
    const dy = dist > 1 ? Math.sin(angle) * clamped : 0;

    setKnob({ active: true, ox: p.ox, oy: p.oy, dx, dy });
    onJoystickMove(dx / maxR, dy / maxR);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = primaryRef.current;
    const wasSingleTap =
      e.type === 'pointerup' &&
      p &&
      p.pointerId === e.pointerId &&
      !p.dragging &&
      pointersRef.current.size === 1;

    pointersRef.current.delete(e.pointerId);

    if (pointersRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }

    if (p && p.pointerId === e.pointerId) {
      resetStick();
      if (wasSingleTap && !disabled) {
        onTap(e.clientX, e.clientY);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (disabled) return;
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    onZoomChange(getZoom() + delta);
  };

  return (
    <>
      <div
        data-testid="quest-playfield-pad"
        data-map-pan-mode={mapPanMode ? 'true' : 'false'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onLostPointerCapture={handlePointerUpOrCancel}
        onWheel={handleWheel}
        className={`fixed inset-x-0 bottom-0 z-10 touch-none ${
          mapPanMode ? 'top-0 cursor-grab active:cursor-grabbing' : 'top-16'
        }`}
      />

      {!mapPanMode && knob.active && (
        <div
          aria-hidden="true"
          data-testid="floating-joystick"
          className="pointer-events-none fixed z-20 -ml-[52px] -mt-[52px] h-[104px] w-[104px] rounded-full border-2 border-[#f4d483]/85 bg-[#241c17]/58 shadow-[0_8px_24px_rgba(36,28,23,0.52),0_0_0_1px_rgba(156,116,50,0.65),inset_0_0_14px_rgba(244,212,131,0.22)] backdrop-blur-[2px]"
          style={{ left: knob.ox, top: knob.oy }}
        >
          {/* Inner brass compass ring + 4 cardinal direction pips */}
          <div className="absolute inset-2.5 rounded-full border border-[#f4d483]/35" />
          <span className="absolute top-1.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rotate-45 bg-[#f4d483]/80" />
          <span className="absolute bottom-1.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rotate-45 bg-[#f4d483]/80" />
          <span className="absolute left-1.5 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rotate-45 bg-[#f4d483]/80" />
          <span className="absolute right-1.5 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rotate-45 bg-[#f4d483]/80" />
          <div
            data-testid="floating-joystick-knob"
            className="absolute -ml-[21px] -mt-[21px] h-[42px] w-[42px] rounded-full border-2 border-[#faf7f0] bg-[radial-gradient(circle_at_35%_30%,#fef3c7_0%,#d49d20_58%,#704c24_100%)] shadow-[0_4px_14px_rgba(36,28,23,0.55),0_0_0_1px_#9c7432]"
            style={{ left: 52 + knob.dx, top: 52 + knob.dy }}
          />
        </div>
      )}
    </>
  );
});
