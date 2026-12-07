import React, { useEffect, useRef, useState } from 'react';
import {
  Armchair,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Film,
  Glasses,
  Globe,
  Minus,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import type { QuestLang } from '../types';
import {
  getStandaloneLang,
  persistStandaloneLang,
  returnToQuestFromStandalone,
} from '../standaloneBridge';

const SEAT_ROWS = ['A', 'B', 'C', 'D'];
const SEAT_COLS = [1, 2, 3, 4, 5];

function getSeatCoords(seatIdx: number) {
  const row = Math.floor(seatIdx / 5);
  const col = seatIdx % 5;
  return {
    row,
    col,
    label: `${SEAT_ROWS[row]}${SEAT_COLS[col]}`,
    x: (col - 2) * 1.9,
    y: 0.75 + row * 0.65,
    z: 2.2 + row * 2.1,
  };
}

export const QuestCinemaPage: React.FC = () => {
  const [lang, setLang] = useState<QuestLang>(() => getStandaloneLang());
  const isKo = lang === 'ko';
  const [selectedSeat, setSelectedSeat] = useState<number | null>(null);
  const [yaw, setYaw] = useState<number>(0);
  const [pitch, setPitch] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1.0);
  const [vrMode, setVrMode] = useState<boolean>(false);
  const [webglReady, setWebglReady] = useState<boolean>(true);
  const [screenScreenPos, setScreenScreenPos] = useState<{
    xPct: number;
    yPct: number;
    scale: number;
    rotX: number;
    rotY: number;
  }>({ xPct: 50, yPct: 48, scale: 1, rotX: 0, rotY: 0 });

  const threeMountRef = useRef<HTMLDivElement | null>(null);
  const yawRef = useRef<number>(yaw);
  const pitchRef = useRef<number>(pitch);
  const zoomRef = useRef<number>(zoom);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const pinchRef = useRef<number | null>(null);
  const vrBaselineRef = useRef<{ beta: number; gamma: number } | null>(null);

  yawRef.current = yaw;
  pitchRef.current = pitch;
  zoomRef.current = zoom;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = isKo
      ? '엘윈 3D VR 영화관 — 눈히어로 극장판 | SNSHero'
      : 'Elwin 3D VR Cinema — SNSHero Movie | SNSHero';
    persistStandaloneLang(lang);
  }, [lang, isKo]);

  // Mount Three.js 3D Realistic Movie Theater when a seat is selected
  useEffect(() => {
    if (selectedSeat === null) return;
    const container = threeMountRef.current;
    if (!container) return;

    let cancelled = false;
    let rafId = 0;
    let renderer: import('three').WebGLRenderer | null = null;
    let onResize: (() => void) | null = null;
    const seatPos = getSeatCoords(selectedSeat);

    import('three')
      .then((THREE) => {
        if (cancelled || !threeMountRef.current) return;
        try {
          const width = container.clientWidth || 800;
          const height = container.clientHeight || 480;
          const scene = new THREE.Scene();
          scene.background = new THREE.Color('#07060b');
          scene.fog = new THREE.Fog('#07060b', 10, 28);

          const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 60);
          camera.position.set(seatPos.x, seatPos.y + 0.9, seatPos.z);

          renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
          renderer.setSize(width, height);
          renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
          container.innerHTML = '';
          container.appendChild(renderer.domElement);
          setWebglReady(true);

          scene.add(new THREE.AmbientLight('#1e1b2e', 1.15));
          const screenBounce = new THREE.PointLight('#60a5fa', 18, 22);
          screenBounce.position.set(0, 2.8, -4.5);
          scene.add(screenBounce);
          const goldSconceL = new THREE.PointLight('#f59e0b', 8, 12);
          goldSconceL.position.set(-5.8, 3.2, 3.0);
          scene.add(goldSconceL);
          const goldSconceR = new THREE.PointLight('#f59e0b', 8, 12);
          goldSconceR.position.set(5.8, 3.2, 3.0);
          scene.add(goldSconceR);

          const wallMat = new THREE.MeshStandardMaterial({ color: '#14111d', roughness: 0.9 });
          const floor = new THREE.Mesh(
            new THREE.PlaneGeometry(16, 22),
            new THREE.MeshStandardMaterial({ color: '#160d14', roughness: 0.92 }),
          );
          floor.rotation.x = -Math.PI / 2;
          floor.position.set(0, 0, 2.5);
          scene.add(floor);

          const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8, 22), wallMat);
          leftWall.position.set(-6.6, 3.5, 2.5);
          scene.add(leftWall);
          const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8, 22), wallMat);
          rightWall.position.set(6.6, 3.5, 2.5);
          scene.add(rightWall);

          const stripMat = new THREE.MeshStandardMaterial({
            color: '#f59e0b',
            emissive: '#d97706',
            emissiveIntensity: 0.7,
          });
          for (let r = 0; r < 5; r++) {
            const zPos = -2 + r * 2.8;
            const sL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 0.14), stripMat);
            sL.position.set(-6.35, 2.8, zPos);
            scene.add(sL);
            const sR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 0.14), stripMat);
            sR.position.set(6.35, 2.8, zPos);
            scene.add(sR);
          }

          const curtainMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.85 });
          const leftCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, 0.6), curtainMat);
          leftCurtain.position.set(-5.7, 3.1, -5.5);
          scene.add(leftCurtain);
          const rightCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, 0.6), curtainMat);
          rightCurtain.position.set(5.7, 3.1, -5.5);
          scene.add(rightCurtain);

          const screenAnchor = new THREE.Mesh(
            new THREE.PlaneGeometry(9.6, 5.4),
            new THREE.MeshBasicMaterial({ color: '#030712' }),
          );
          screenAnchor.position.set(0, 3.0, -5.6);
          scene.add(screenAnchor);

          const goldFrame = new THREE.Mesh(
            new THREE.BoxGeometry(10.0, 5.8, 0.18),
            new THREE.MeshStandardMaterial({ color: '#b45309', metalness: 0.55, roughness: 0.35 }),
          );
          goldFrame.position.set(0, 3.0, -5.72);
          scene.add(goldFrame);

          const velvetMat = new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.78 });
          const activeSeatMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.55 });
          const armMat = new THREE.MeshStandardMaterial({ color: '#1e1b24', roughness: 0.6 });

          for (let i = 0; i < 20; i++) {
            const sc = getSeatCoords(i);
            if (sc.col === 2) {
              const tier = new THREE.Mesh(
                new THREE.BoxGeometry(11.6, sc.y + 0.1, 2.0),
                new THREE.MeshStandardMaterial({ color: '#1b1420', roughness: 0.9 }),
              );
              tier.position.set(0, (sc.y + 0.1) * 0.5, sc.z);
              scene.add(tier);
            }
            const chair = new THREE.Group();
            const mat = i === selectedSeat ? activeSeatMat : velvetMat;
            const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.95), mat);
            cushion.position.set(0, 0.35, 0);
            const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.05, 0.24), mat);
            backrest.position.set(0, 0.85, 0.38);
            const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.9), armMat);
            armL.position.set(-0.56, 0.52, 0.02);
            const armR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.9), armMat);
            armR.position.set(0.56, 0.52, 0.02);
            chair.add(cushion, backrest, armL, armR);
            chair.position.set(sc.x, sc.y, sc.z);
            scene.add(chair);
          }

          onResize = () => {
            if (!renderer || !container) return;
            const w = container.clientWidth || 800;
            const h = container.clientHeight || 480;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          };
          window.addEventListener('resize', onResize);

          const baseLookTarget = new THREE.Vector3(0, 2.95, -5.6);
          const defaultDir = baseLookTarget.clone().sub(camera.position).normalize();
          const baseYaw = Math.atan2(defaultDir.x, -defaultDir.z);
          const basePitch = Math.asin(Math.max(-0.9, Math.min(0.9, defaultDir.y)));

          const renderLoop = () => {
            if (cancelled || !renderer) return;
            const curYawRad = baseYaw + (yawRef.current * Math.PI) / 180;
            const curPitchRad = Math.max(-0.75, Math.min(0.75, basePitch + (pitchRef.current * Math.PI) / 180));

            camera.fov = Math.max(26, Math.min(78, 58 / zoomRef.current));
            camera.updateProjectionMatrix();

            const lx = Math.sin(curYawRad) * Math.cos(curPitchRad);
            const ly = Math.sin(curPitchRad);
            const lz = -Math.cos(curYawRad) * Math.cos(curPitchRad);
            camera.lookAt(
              camera.position.x + lx * 10,
              camera.position.y + ly * 10,
              camera.position.z + lz * 10,
            );
            camera.updateMatrixWorld();

            const proj = screenAnchor.position.clone().project(camera);
            const xPct = (proj.x * 0.5 + 0.5) * 100;
            const yPct = (-proj.y * 0.5 + 0.5) * 100;
            const distScale = Math.max(0.68, Math.min(1.85, (10.5 / (seatPos.z + 5.6)) * zoomRef.current));

            setScreenScreenPos({
              xPct,
              yPct,
              scale: distScale,
              rotY: -seatPos.x * 3.2 - yawRef.current * 0.45,
              rotX: pitchRef.current * 0.35,
            });

            renderer.render(scene, camera);
            rafId = requestAnimationFrame(renderLoop);
          };

          rafId = requestAnimationFrame(renderLoop);
        } catch {
          setWebglReady(false);
        }
      })
      .catch(() => setWebglReady(false));

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (onResize) window.removeEventListener('resize', onResize);
      if (renderer) {
        if (renderer.domElement && renderer.domElement.parentNode) {
          renderer.domElement.parentNode.removeChild(renderer.domElement);
        }
        renderer.dispose();
      }
    };
  }, [selectedSeat]);

  useEffect(() => {
    if (selectedSeat === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') setYaw((v) => Math.max(-42, v - 4));
      if (e.code === 'ArrowRight' || e.code === 'KeyD') setYaw((v) => Math.min(42, v + 4));
      if (e.code === 'ArrowUp' || e.code === 'KeyW') setPitch((v) => Math.min(28, v + 3));
      if (e.code === 'ArrowDown' || e.code === 'KeyS') setPitch((v) => Math.max(-22, v - 3));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedSeat]);

  useEffect(() => {
    if (!vrMode || selectedSeat === null) {
      vrBaselineRef.current = null;
      return;
    }
    const onOrientation = (ev: DeviceOrientationEvent) => {
      const beta = ev.beta ?? 0;
      const gamma = ev.gamma ?? 0;
      if (!vrBaselineRef.current) {
        vrBaselineRef.current = { beta, gamma };
      }
      const b = vrBaselineRef.current;
      setYaw(Math.max(-40, Math.min(40, (gamma - b.gamma) * 0.75)));
      setPitch(Math.max(-24, Math.min(24, (beta - b.beta) * 0.55)));
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [vrMode, selectedSeat]);

  const handleToggleVr = async () => {
    if (!vrMode && typeof DeviceOrientationEvent !== 'undefined') {
      const maybeReq = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
        .requestPermission;
      if (typeof maybeReq === 'function') {
        try {
          await maybeReq();
        } catch {}
      }
    }
    vrBaselineRef.current = null;
    setVrMode((v) => !v);
  };

  const resetView = () => {
    vrBaselineRef.current = null;
    setYaw(0);
    setPitch(0);
    setZoom(1.0);
  };

  const currentSeatMeta = selectedSeat !== null ? getSeatCoords(selectedSeat) : null;

  return (
    <div
      data-testid="standalone-cinema-page"
      className="fixed inset-0 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#06050a] font-mono text-[#fdfcfc]"
    >
      {/* Full-Screen Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-rose-400/20 bg-[#120d17] px-2.5 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Film className="h-5 w-5 shrink-0 text-rose-400" />
          <div className="min-w-0">
            <h1 className="truncate text-xs font-black text-rose-200 sm:text-sm">
              {isKo ? '엘윈 3D VR 극장 · 눈히어로 극장판' : 'Elwin 3D VR Cinema · SNSHero Movie'}
            </h1>
            <p className="truncate text-[10px] text-slate-400">
              {currentSeatMeta
                ? isKo
                  ? `좌석 ${currentSeatMeta.label} 착석 · 드래그/화살표로 시야 회전`
                  : `Seat ${currentSeatMeta.label} · Drag or use arrows to look around`
                : isKo
                  ? '정면 대형 스크린 앞 20석 중 원하는 좌석을 선택하세요'
                  : 'Select any of 20 stadium seats facing the main screen'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {selectedSeat !== null && (
            <>
              <button
                type="button"
                data-testid="cinema-change-seat-btn"
                onClick={() => {
                  setSelectedSeat(null);
                  resetView();
                }}
                className="flex h-11 items-center gap-1 rounded-sm border border-amber-400/60 bg-amber-950/75 px-2.5 text-[11px] font-black text-amber-200 hover:bg-amber-900"
              >
                <Armchair className="h-4 w-4" />
                <span className="hidden sm:inline">{isKo ? '좌석 변경' : 'Seats'}</span>
              </button>
              <button
                type="button"
                data-testid="cinema-vr-toggle"
                onClick={handleToggleVr}
                className={`hidden h-11 items-center gap-1 rounded-sm border px-2.5 text-[11px] font-black sm:flex ${
                  vrMode
                    ? 'border-emerald-400 bg-emerald-900 text-emerald-100'
                    : 'border-white/15 bg-[#1b1624] text-slate-300'
                }`}
              >
                <Glasses className="h-4 w-4" />
                <span>{vrMode ? 'VR ON' : 'VR'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            data-testid="standalone-lang-toggle"
            onClick={() => setLang((p) => (p === 'ko' ? 'en' : 'ko'))}
            className="flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-sm border border-white/15 bg-[#1b1624] px-2 text-[11px] font-black text-amber-200 hover:bg-[#2a2238]"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang.toUpperCase()}</span>
          </button>
          <button
            type="button"
            data-testid="standalone-close-btn"
            onClick={() => returnToQuestFromStandalone('cinema', lang)}
            aria-label={isKo ? '닫고 /quest로 돌아가기' : 'Close and return to /quest'}
            className="flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-sm border border-rose-400/60 bg-rose-950/85 px-2.5 text-xs font-black text-rose-100 hover:bg-rose-800"
          >
            <X className="h-5 w-5" />
            <span className="hidden sm:inline">{isKo ? '닫기' : 'Close'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      {selectedSeat === null ? (
        <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto bg-[radial-gradient(ellipse_at_top,#250f1e_0%,#0b0811_62%,#050408_100%)] p-4">
          {/* Glowing Front Screen Indicator */}
          <div className="mb-7 w-full max-w-xl border-b-4 border-sky-400 bg-[#0d1729] py-3.5 text-center shadow-[0_12px_45px_rgba(56,189,248,0.28)]">
            <div className="text-xs font-black tracking-[0.2em] text-sky-200 sm:text-sm">
              {isKo ? '▲ 정면 대형 스크린 · 눈히어로 극장판 ▲' : '▲ FRONT GRAND SCREEN · SNSHERO MOVIE ▲'}
            </div>
          </div>

          {/* 20 Theater Seats Grid (4 Rows × 5 Columns) */}
          <div className="grid w-full max-w-xl grid-cols-5 gap-2 sm:gap-3">
            {Array.from({ length: 20 }, (_, idx) => {
              const sc = getSeatCoords(idx);
              const isOptimal = sc.row === 1 || sc.row === 2;
              return (
                <button
                  key={idx}
                  type="button"
                  data-testid={`cinema-seat-${idx}`}
                  onClick={() => {
                    resetView();
                    setSelectedSeat(idx);
                  }}
                  className={`flex min-h-[62px] flex-col items-center justify-center gap-1 rounded-sm border p-2 transition hover:-translate-y-0.5 ${
                    isOptimal
                      ? 'border-amber-400/75 bg-[#2d131b] text-amber-200 hover:bg-[#441b27]'
                      : 'border-rose-500/55 bg-[#1f0d13] text-rose-200 hover:bg-[#351520]'
                  }`}
                >
                  <Armchair className="h-5 w-5" />
                  <span className="text-xs font-black">{sc.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 border border-amber-400 bg-[#2d131b]" />
              {isKo ? '추천 명당 (B·C열)' : 'Prime View (Rows B–C)'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 border border-rose-500 bg-[#1f0d13]" />
              {isKo ? '일반석 (A·D열)' : 'Standard (Rows A, D)'}
            </span>
          </div>
        </div>
      ) : (
        <div
          data-testid="cinema-theater-stage"
          className="relative flex-1 overflow-hidden touch-none"
          onWheel={(e) => {
            e.preventDefault();
            setZoom((z) =>
              Math.max(0.75, Math.min(2.4, Number((z + (e.deltaY < 0 ? 0.1 : -0.1)).toFixed(2)))),
            );
          }}
          onPointerDown={(e) => {
            dragRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            if (!dragRef.current) return;
            const dx = e.clientX - dragRef.current.x;
            const dy = e.clientY - dragRef.current.y;
            dragRef.current = { x: e.clientX, y: e.clientY };
            setYaw((v) => Math.max(-42, Math.min(42, v - dx * 0.18)));
            setPitch((v) => Math.max(-22, Math.min(28, v + dy * 0.14)));
          }}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onTouchStart={(e) => {
            if (e.touches.length === 2) {
              pinchRef.current = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY,
              );
            }
          }}
          onTouchMove={(e) => {
            if (e.touches.length === 2 && pinchRef.current) {
              const d = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY,
              );
              const s = d / pinchRef.current;
              pinchRef.current = d;
              setZoom((z) => Math.max(0.75, Math.min(2.4, Number((z * s).toFixed(2)))));
            }
          }}
        >
          <div ref={threeMountRef} className="absolute inset-0 h-full w-full" />
          {!webglReady && (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#170b14] via-[#0c0912] to-[#050408]" />
          )}

          {/* 3D-Projected YouTube Movie Screen */}
          <div
            className="pointer-events-none absolute z-10 flex items-center justify-center"
            style={{
              left: `${screenScreenPos.xPct}%`,
              top: `${screenScreenPos.yPct}%`,
              transform: `translate(-50%, -50%) perspective(900px) rotateY(${screenScreenPos.rotY}deg) rotateX(${screenScreenPos.rotX}deg) scale(${screenScreenPos.scale})`,
              width: 'min(82vw, 720px)',
              aspectRatio: '16 / 9',
            }}
          >
            <div className="pointer-events-auto relative h-full w-full border-4 border-amber-500/85 bg-black shadow-[0_0_60px_rgba(56,189,248,0.34)]">
              <iframe
                data-testid="cinema-youtube-iframe"
                src="https://www.youtube.com/embed/mVP53tgfqx8?rel=0&playsinline=1"
                title="SNSHero Movie"
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </div>

          {/* Bottom Camera Look / Zoom Controls (44px+ touch targets) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-20 flex flex-wrap items-center justify-between gap-2 px-3">
            <div className="pointer-events-auto flex items-center gap-1 border border-white/15 bg-[#09080f]/90 p-1">
              <button
                type="button"
                data-testid="cinema-look-left"
                onClick={() => setYaw((v) => Math.max(-42, v - 6))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#191624]"
                aria-label="Look Left"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-testid="cinema-look-up"
                onClick={() => setPitch((v) => Math.min(28, v + 5))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#191624]"
                aria-label="Look Up"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-testid="cinema-look-down"
                onClick={() => setPitch((v) => Math.max(-22, v - 5))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#191624]"
                aria-label="Look Down"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-testid="cinema-look-right"
                onClick={() => setYaw((v) => Math.min(42, v + 6))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#191624]"
                aria-label="Look Right"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="pointer-events-auto flex items-center gap-1 border border-white/15 bg-[#09080f]/90 p-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#191624]"
                aria-label="Zoom Out"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span data-testid="cinema-zoom-val" className="min-w-[44px] text-center text-xs font-black text-amber-200">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.15).toFixed(2))))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#191624]"
                aria-label="Zoom In"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-testid="cinema-recenter-btn"
                onClick={resetView}
                className="flex h-11 items-center gap-1 rounded-sm border border-emerald-400/60 bg-emerald-950 px-3 text-[11px] font-bold text-emerald-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isKo ? '정면' : 'Reset'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
