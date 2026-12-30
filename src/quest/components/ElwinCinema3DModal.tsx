import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Armchair,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Film,
  Glasses,
  Minus,
  Plus,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import { shareCinemaScreening, trackQuestGrowthEvent } from '../shareBridge';
import type { QuestLang } from '../types';

interface ElwinCinema3DModalProps {
  lang: QuestLang;
  onClose: () => void;
}

const SEAT_ROWS = ['A', 'B', 'C', 'D'];
const SEAT_COLS = [1, 2, 3, 4, 5];

function getSeatCoords(seatIdx: number) {
  const row = Math.floor(seatIdx / 5); // 0 (front) .. 3 (back)
  const col = seatIdx % 5; // 0 (left) .. 4 (right)
  return {
    row,
    col,
    label: `${SEAT_ROWS[row]}${SEAT_COLS[col]}`,
    // 3D world position inside the theater
    x: (col - 2) * 1.9,
    y: 0.75 + row * 0.65,
    z: 2.2 + row * 2.1,
  };
}

export const ElwinCinema3DModal: React.FC<ElwinCinema3DModalProps> = ({ lang, onClose }) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [selectedSeat, setSelectedSeat] = useState<number | null>(null);
  const [shareStatus, setShareStatus] = useState<'idle' | 'shared' | 'copied'>('idle');
  const [yaw, setYaw] = useState<number>(0); // degrees left/right
  const [pitch, setPitch] = useState<number>(0); // degrees up/down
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
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.repeat) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, []);

  // Mount Three.js 3D Realistic Movie Theater when a seat is selected
  useEffect(() => {
    if (selectedSeat === null) return;
    const container = threeMountRef.current;
    if (!container) return;

    let cancelled = false;
    let rafId = 0;
    let renderer: import('three').WebGLRenderer | null = null;
    let sceneRef: import('three').Scene | null = null;
    let onResize: (() => void) | null = null;
    const seatPos = getSeatCoords(selectedSeat);

    import('three')
      .then((THREE) => {
        if (cancelled || !threeMountRef.current) return;
        try {
          const width = container.clientWidth || 800;
          const height = container.clientHeight || 480;
          const scene = new THREE.Scene();
          sceneRef = scene;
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

          // Cinema Lighting: Screen glow + warm aisle strip lights + ceiling spots
          scene.add(new THREE.AmbientLight('#1e1b2e', 1.1));
          const screenBounce = new THREE.PointLight('#60a5fa', 18, 22);
          screenBounce.position.set(0, 2.8, -4.5);
          scene.add(screenBounce);
          const goldSconceL = new THREE.PointLight('#f59e0b', 8, 12);
          goldSconceL.position.set(-5.8, 3.2, 3.0);
          scene.add(goldSconceL);
          const goldSconceR = new THREE.PointLight('#f59e0b', 8, 12);
          goldSconceR.position.set(5.8, 3.2, 3.0);
          scene.add(goldSconceR);

          // Acoustic Dark Carpet Floor & Walls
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

          // Ribbed Acoustic Panels & Warm Strip Lights along walls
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

          // Proscenium Curtain Frame & 3D Screen Plane (z = -5.6)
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

          // 20 Stadium Seats (4 rows × 5 cols) in Red Velvet
          const velvetMat = new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.78 });
          const activeSeatMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.55 });
          const armMat = new THREE.MeshStandardMaterial({ color: '#1e1b24', roughness: 0.6 });

          for (let i = 0; i < 20; i++) {
            const sc = getSeatCoords(i);
            // Tier step block for each row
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

          let lastPos: { xPct: number; yPct: number; scale: number; rotY: number; rotX: number } | null = null;
          const renderLoop = () => {
            if (cancelled || !renderer) return;
            if (document.hidden) {
              rafId = requestAnimationFrame(renderLoop);
              return;
            }
            const curYawRad = baseYaw + (yawRef.current * Math.PI) / 180;
            const curPitchRad = Math.max(
              -0.75,
              Math.min(0.75, basePitch + (pitchRef.current * Math.PI) / 180),
            );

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

            // Project 3D screen center into viewport % to keep YouTube screen anchored
            const proj = screenAnchor.position.clone().project(camera);
            const nextPos = {
              xPct: (proj.x * 0.5 + 0.5) * 100,
              yPct: (-proj.y * 0.5 + 0.5) * 100,
              scale: Math.max(0.68, Math.min(1.85, (10.5 / (seatPos.z + 5.6)) * zoomRef.current)),
              rotY: -seatPos.x * 3.2 - yawRef.current * 0.45,
              rotX: pitchRef.current * 0.35,
            };

            if (
              !lastPos ||
              Math.abs(nextPos.xPct - lastPos.xPct) > 0.05 ||
              Math.abs(nextPos.yPct - lastPos.yPct) > 0.05 ||
              Math.abs(nextPos.scale - lastPos.scale) > 0.002 ||
              Math.abs(nextPos.rotY - lastPos.rotY) > 0.05 ||
              Math.abs(nextPos.rotX - lastPos.rotX) > 0.05
            ) {
              lastPos = nextPos;
              setScreenScreenPos(nextPos);
            }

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
      if (sceneRef) {
        sceneRef.traverse((obj) => {
          const mesh = obj as {
            geometry?: { dispose?: () => void };
            material?: { dispose?: () => void } | Array<{ dispose?: () => void }>;
          };
          mesh.geometry?.dispose?.();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m?.dispose?.());
          } else {
            mesh.material?.dispose?.();
          }
        });
        sceneRef = null;
      }
      if (renderer) {
        if (renderer.domElement && renderer.domElement.parentNode) {
          renderer.domElement.parentNode.removeChild(renderer.domElement);
        }
        renderer.dispose();
      }
    };
  }, [selectedSeat]);

  // Arrow / WASD look rotation when watching
  useEffect(() => {
    if (selectedSeat === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') setYaw((v) => Math.max(-42, v - 4));
      if (e.code === 'ArrowRight' || e.code === 'KeyD') setYaw((v) => Math.min(42, v + 4));
      if (e.code === 'ArrowUp' || e.code === 'KeyW') setPitch((v) => Math.min(28, v + 3));
      if (e.code === 'ArrowDown' || e.code === 'KeyS') setPitch((v) => Math.max(-22, v - 3));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedSeat]);

  // VR View-Lock Gyroscope orientation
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
        } catch {
          // non-iOS browsers proceed smoothly
        }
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
      data-testid="elwin-cinema-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex flex-col bg-[#e9dfc9] font-mono text-[#241c17]"
    >
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between border-b border-[#ded3c7] bg-[#f5eee3] px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2">
          <Film className="h-5 w-5 text-rose-400" aria-hidden="true" />
          <div>
            <h2 id={titleId} className="text-xs font-black text-[#a12f35] sm:text-sm">
              {isKo ? '엘윈 Three.js 3D VR 영화관' : 'Elwin Three.js 3D VR Cinema'}
            </h2>
            <p className="text-[10px] text-[#574b42]">
              {currentSeatMeta
                ? isKo
                  ? `좌석 ${currentSeatMeta.label} 착석 · 눈히어로 극장판 (mVP53tgfqx8) 상영 중`
                  : `Seat ${currentSeatMeta.label} · Now Playing: SNSHero Movie`
                : isKo
                  ? '정면 스크린 앞 20개 좌석 중 관람할 자리를 선택하세요'
                  : 'Choose 1 of 20 Theater Seats Facing the Screen'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {selectedSeat !== null && (
            <>
              <button
                type="button"
                data-testid="cinema-change-seat-btn"
                onClick={() => {
                  setSelectedSeat(null);
                  resetView();
                }}
                className="flex min-h-[44px] items-center gap-1 rounded-sm border border-[#9c7432] bg-[#efe3ce] px-2.5 text-[11px] font-black text-[#704c24] hover:bg-[#e6d5b8]"
              >
                <Armchair className="h-4 w-4" aria-hidden="true" />
                <span>{isKo ? '좌석 변경' : 'Seats'}</span>
              </button>
              <button
                type="button"
                data-testid="cinema-vr-toggle"
                aria-pressed={vrMode}
                onClick={handleToggleVr}
                className={`flex min-h-[44px] items-center gap-1 rounded-sm border px-2.5 text-[11px] font-black ${
                  vrMode
                    ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                    : 'border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] hover:bg-[#e9dfc9]'
                }`}
              >
                <Glasses className="h-4 w-4" aria-hidden="true" />
                <span>{vrMode ? (isKo ? 'VR 고정 ON' : 'VR LOCK') : 'VR'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            data-testid="cinema-share-btn"
            onClick={async () => {
              const seatLabel = selectedSeat !== null ? getSeatCoords(selectedSeat).label : null;
              const res = await shareCinemaScreening({ seatLabel, lang });
              if (res === 'shared' || res === 'copied') {
                setShareStatus(res);
                window.setTimeout(() => setShareStatus('idle'), 2600);
              }
            }}
            className="flex min-h-[44px] items-center gap-1 rounded-sm border border-[#9c7432] bg-[#efe3ce] px-2.5 text-[11px] font-black text-[#704c24] hover:bg-[#e6d5b8]"
          >
            {shareStatus === 'idle' ? (
              <Share2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Check className="h-4 w-4 text-[#365f4d]" aria-hidden="true" />
            )}
            <span>
              {shareStatus === 'copied'
                ? isKo
                  ? '복사됨'
                  : 'Copied'
                : shareStatus === 'shared'
                  ? isKo
                    ? '공유됨'
                    : 'Shared'
                  : isKo
                    ? '공유'
                    : 'Share'}
            </span>
          </button>
          <button
            type="button"
            data-testid="cinema-close-btn"
            aria-label={isKo ? '영화관 닫기' : 'Close Cinema'}
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] hover:bg-[#e9dfc9]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      {selectedSeat === null ? (
        /* 20-Seat Theater Layout */
        <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto bg-gradient-to-b from-[#faf7f0] to-[#e9dfc9] p-4">
          {/* Front Screen Indicator */}
          <div className="mb-6 w-full max-w-xl rounded-sm border-2 border-[#9c7432] bg-[#f5eee3] py-3 text-center shadow-md">
            <div className="text-xs font-black tracking-widest text-[#704c24]">
              {isKo ? '▲ 정면 대형 스크린 (눈히어로 극장판) ▲' : '▲ FRONT WIDE SCREEN (SNSHERO MOVIE) ▲'}
            </div>
          </div>

          {/* 20 Chairs Grid (4 rows × 5 columns) */}
          <div
            role="group"
            aria-label={isKo ? '상영관 좌석 선택 (20석)' : 'Select theater seat (20 seats)'}
            className="grid w-full max-w-xl grid-cols-5 gap-2 sm:gap-3"
          >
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
                    trackQuestGrowthEvent('quest_cinema_seat_enter', {
                      seat: sc.label,
                      lang,
                    });
                  }}
                  className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-sm border p-2 transition hover:scale-105 ${
                    isOptimal
                      ? 'border-[#9c7432] bg-[#efe3ce] text-[#704c24] hover:bg-[#e6d5b8]'
                      : 'border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] hover:bg-[#f5eee3]'
                  }`}
                >
                  <Armchair className="h-5 w-5" aria-hidden="true" />
                  <span className="text-xs font-black">{sc.label}</span>
                </button>
              );
            })}
          </div>

          <p className="mt-5 text-center text-[11px] font-bold text-[#574b42]">
            {isKo
              ? '원하는 의자(총 20석)를 터치하면 해당 좌석의 3D 시점으로 입장합니다.'
              : 'Tap any of the 20 seats to enter that exact 3D viewing perspective.'}
          </p>
        </div>
      ) : (
        /* Three.js 3D Theater View + Anchored YouTube Screen + Camera Look/Zoom/VR Controls */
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
            if ((e.target as HTMLElement | null)?.closest('button, iframe')) return;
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
          onPointerCancel={() => {
            dragRef.current = null;
          }}
          onPointerLeave={() => {
            dragRef.current = null;
          }}
          onTouchStart={(e) => {
            if (e.touches.length === 2) {
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              pinchRef.current = Math.hypot(dx, dy);
            }
          }}
          onTouchMove={(e) => {
            if (e.touches.length === 2 && pinchRef.current) {
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              const d = Math.hypot(dx, dy);
              const s = d / pinchRef.current;
              pinchRef.current = d;
              setZoom((z) => Math.max(0.75, Math.min(2.4, Number((z * s).toFixed(2)))));
            }
          }}
          onTouchEnd={() => {
            pinchRef.current = null;
          }}
          onTouchCancel={() => {
            pinchRef.current = null;
          }}
        >
          {/* Three.js 3D Theater Canvas */}
          <div ref={threeMountRef} className="absolute inset-0 h-full w-full" />
          {!webglReady && (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#faf7f0] via-[#f5eee3] to-[#e9dfc9]" />
          )}

          {/* 3D-Projected YouTube Movie Screen */}
          <div
            className="pointer-events-none absolute z-10 flex items-center justify-center"
            style={{
              left: `${screenScreenPos.xPct}%`,
              top: `${screenScreenPos.yPct}%`,
              transform: `translate(-50%, -50%) perspective(900px) rotateY(${screenScreenPos.rotY}deg) rotateX(${screenScreenPos.rotX}deg) scale(${screenScreenPos.scale})`,
              width: 'min(74vw, 620px)',
              aspectRatio: '16 / 9',
            }}
          >
            <div className="pointer-events-auto relative h-full w-full border-4 border-amber-500/80 bg-black shadow-[0_0_50px_rgba(56,189,248,0.3)]">
              <iframe
                data-testid="cinema-youtube-iframe"
                src="https://www.youtube.com/embed/mVP53tgfqx8?rel=0&playsinline=1"
                title="SNSHero Movie"
                loading="lazy"
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </div>

          {/* Bottom Camera Look / Zoom / Recenter Controls */}
          <div className="pointer-events-none absolute inset-x-0 bottom-2 z-20 flex flex-wrap items-center justify-between gap-2 px-3">
            {/* Up / Down / Left / Right Look Pad */}
            <div
              role="group"
              aria-label={isKo ? '시야 회전 조작' : 'Camera look controls'}
              className="pointer-events-auto flex items-center gap-1 rounded-sm border border-[#9c7432] bg-[#faf7f0]/95 p-1 shadow-md"
            >
              <button
                type="button"
                data-testid="cinema-look-left"
                onClick={() => setYaw((v) => Math.max(-42, v - 6))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                aria-label={isKo ? '왼쪽 보기' : 'Look Left'}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="cinema-look-up"
                onClick={() => setPitch((v) => Math.min(28, v + 5))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                aria-label={isKo ? '위쪽 보기' : 'Look Up'}
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="cinema-look-down"
                onClick={() => setPitch((v) => Math.max(-22, v - 5))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                aria-label={isKo ? '아래쪽 보기' : 'Look Down'}
              >
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="cinema-look-right"
                onClick={() => setYaw((v) => Math.min(42, v + 6))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                aria-label={isKo ? '오른쪽 보기' : 'Look Right'}
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Zoom & Recenter */}
            <div className="pointer-events-auto flex items-center gap-1.5 rounded-sm border border-[#9c7432] bg-[#faf7f0]/95 px-2 py-1 shadow-md">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                aria-label={isKo ? '축소' : 'Zoom Out'}
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span data-testid="cinema-zoom-val" className="min-w-[44px] text-center text-xs font-black tabular-nums text-[#704c24]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.15).toFixed(2))))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                aria-label={isKo ? '확대' : 'Zoom In'}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="cinema-recenter-btn"
                onClick={resetView}
                className="flex h-11 items-center gap-1 rounded-sm border border-[#365f4d] bg-[#e6efe8] px-2.5 text-[11px] font-bold text-[#2f5846]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isKo ? '정면' : 'Reset'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
