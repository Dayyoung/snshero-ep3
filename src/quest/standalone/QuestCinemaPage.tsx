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
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import { getOstTrackById, QUEST_OST_TRACKS, type OstTrackId } from '../ostCatalog';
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
  const initialParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isConcertMode = initialParams?.get('mode') === 'concert';
  const initialTrackId = (initialParams?.get('track') as OstTrackId) || QUEST_OST_TRACKS[0].id;
  const [concertTrackId, setConcertTrackId] = useState<OstTrackId>(initialTrackId);
  const [concertPlaying, setConcertPlaying] = useState<boolean>(true);
  const [concertPickerOpen, setConcertPickerOpen] = useState<boolean>(false);
  const concertAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeConcertTrack = getOstTrackById(concertTrackId) || QUEST_OST_TRACKS[0];

  // In Concert Hall mode, seat user immediately in Prime Center C3 (seat 12) so OST starts right away; they can still change seats!
  const [selectedSeat, setSelectedSeat] = useState<number | null>(() => (isConcertMode ? 12 : null));
  const [yaw, setYaw] = useState<number>(0);
  const [pitch, setPitch] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1.0);
  const [vrMode, setVrMode] = useState<boolean>(false);
  const [webglReady, setWebglReady] = useState<boolean>(true);
  const [screenScreenPos, setScreenScreenPos] = useState<{
    xPct: number;
    yPct: number;
    scale: number;
    visible: boolean;
  }>({ xPct: 50, yPct: 48, scale: 1, visible: true });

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
    document.title = isConcertMode
      ? isKo
        ? '엘윈 3D 음악연주장 — 카단 OST 콘서트 | SNSHero'
        : 'Elwin 3D Concert Hall — Kadan OST | SNSHero'
      : isKo
        ? '엘윈 3D VR 영화관 — 눈히어로 극장판 | SNSHero'
        : 'Elwin 3D VR Cinema — SNSHero Movie | SNSHero';
    persistStandaloneLang(lang);
  }, [lang, isKo, isConcertMode]);

  // Concert Hall OST audio sync
  useEffect(() => {
    if (!isConcertMode) return;
    const el = concertAudioRef.current;
    if (!el) return;
    el.volume = 0.25;
    if (concertPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [isConcertMode, concertTrackId, concertPlaying]);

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

          // Ceiling + Rear Projection Booth Wall + Glowing Projector Lens + Volumetric Light Beam
          const ceiling = new THREE.Mesh(
            new THREE.PlaneGeometry(14, 22),
            new THREE.MeshStandardMaterial({ color: '#0e0b16', roughness: 0.92 }),
          );
          ceiling.rotation.x = Math.PI / 2;
          ceiling.position.set(0, 7.5, 2.5);
          scene.add(ceiling);

          const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 8, 0.4), wallMat);
          backWall.position.set(0, 3.5, 11.6);
          scene.add(backWall);

          const boothWindow = new THREE.Mesh(
            new THREE.BoxGeometry(2.2, 0.9, 0.2),
            new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.3 }),
          );
          boothWindow.position.set(0, 6.2, 11.35);
          scene.add(boothWindow);

          const lensColor = isConcertMode ? '#fde047' : '#bae6fd';
          const projectorLens = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 16, 16),
            new THREE.MeshBasicMaterial({ color: '#ffffff' }),
          );
          projectorLens.position.set(0, 6.15, 11.15);
          scene.add(projectorLens);

          const projectorLight = new THREE.PointLight(lensColor, 16, 18);
          projectorLight.position.set(0, 6.1, 10.6);
          scene.add(projectorLight);

          // Volumetric 3D Projector Light Beam Cone stretching from rear booth to front screen!
          const beamStart = new THREE.Vector3(0, 6.15, 11.1);
          const beamEnd = new THREE.Vector3(0, 3.1, -5.5);
          const beamVec = beamEnd.clone().sub(beamStart);
          const beamLen = beamVec.length();
          const beamMid = beamStart.clone().add(beamEnd).multiplyScalar(0.5);
          const beamUp = new THREE.Vector3(0, 1, 0);
          const beamQuat = new THREE.Quaternion().setFromUnitVectors(beamUp, beamVec.clone().normalize());

          const outerBeamMat = new THREE.MeshBasicMaterial({
            color: isConcertMode ? '#fbbf24' : '#7dd3fc',
            transparent: true,
            opacity: 0.14,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const outerBeam = new THREE.Mesh(
            new THREE.CylinderGeometry(4.4, 0.22, beamLen, 32, 1, true),
            outerBeamMat,
          );
          outerBeam.position.copy(beamMid);
          outerBeam.quaternion.copy(beamQuat);
          scene.add(outerBeam);

          const innerBeamMat = new THREE.MeshBasicMaterial({
            color: '#e0f2fe',
            transparent: true,
            opacity: 0.18,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const innerBeam = new THREE.Mesh(
            new THREE.CylinderGeometry(2.2, 0.12, beamLen, 24, 1, true),
            innerBeamMat,
          );
          innerBeam.position.copy(beamMid);
          innerBeam.quaternion.copy(beamQuat);
          scene.add(innerBeam);

          // Floating illuminated dust motes drifting inside the projector beam
          const dustCount = 90;
          const dustPositions = new Float32Array(dustCount * 3);
          for (let i = 0; i < dustCount; i++) {
            const t = Math.random();
            const rad = (0.2 + t * 3.2) * Math.sqrt(Math.random());
            const ang = Math.random() * Math.PI * 2;
            const p = beamStart.clone().lerp(beamEnd, t);
            dustPositions[i * 3] = p.x + Math.cos(ang) * rad;
            dustPositions[i * 3 + 1] = p.y + Math.sin(ang) * rad * 0.65;
            dustPositions[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.8;
          }
          const dustGeo = new THREE.BufferGeometry();
          dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
          const dustPoints = new THREE.Points(
            dustGeo,
            new THREE.PointsMaterial({
              color: '#e0f2fe',
              size: 0.09,
              transparent: true,
              opacity: 0.65,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          );
          scene.add(dustPoints);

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

          // First-Person Seated Hero Knees, Thighs, Lap & Boots (visible when looking down!)
          const bodyGroup = new THREE.Group();
          const trouserMat = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.72 });
          const kneePadMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.25 });
          const tunicLapMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.68 });
          const bootMat = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.75 });
          const gloveMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.6 });

          // Tunic lap & gold belt buckle
          const lapMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.34), tunicLapMat);
          lapMesh.position.set(0, 0.53, -0.06);
          bodyGroup.add(lapMesh);

          for (const side of [-1, 1]) {
            const xOff = side * 0.18;
            // Thigh extending forward along seat cushion
            const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.105, 0.56, 14), trouserMat);
            thigh.rotation.x = Math.PI / 2 - 0.14;
            thigh.position.set(xOff, 0.52, -0.34);
            bodyGroup.add(thigh);

            // Rounded Knee clearly visible when pitching view downward
            const knee = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 14), kneePadMat);
            knee.position.set(xOff, 0.49, -0.61);
            bodyGroup.add(knee);

            // Lower Shin descending toward floor
            const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.44, 12), trouserMat);
            shin.rotation.x = 0.12;
            shin.position.set(xOff, 0.27, -0.64);
            bodyGroup.add(shin);

            // Leather Boot resting on theater floor
            const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.28), bootMat);
            boot.position.set(xOff, 0.07, -0.72);
            bodyGroup.add(boot);

            // Gloved hand resting calmly on thigh/knee
            const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), gloveMat);
            hand.position.set(xOff * 1.15, 0.60, -0.44);
            bodyGroup.add(hand);
          }

          // Subtle warm seat-aisle light illuminating the user's seated knees
          const kneeLight = new THREE.PointLight('#fbbf24', 2.4, 3.2);
          kneeLight.position.set(0, 0.85, -0.55);
          bodyGroup.add(kneeLight);

          bodyGroup.position.set(seatPos.x, seatPos.y, seatPos.z);
          scene.add(bodyGroup);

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
            const curPitchRad = Math.max(-1.05, Math.min(0.95, basePitch + (pitchRef.current * Math.PI) / 180));

            // Gentle projector beam flicker & floating dust motion
            const tSec = performance.now() * 0.001;
            outerBeamMat.opacity = 0.12 + 0.035 * Math.sin(tSec * 4.3);
            innerBeamMat.opacity = 0.16 + 0.04 * Math.cos(tSec * 5.7);
            dustPoints.rotation.z = Math.sin(tSec * 0.25) * 0.04;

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

            // Keep the screen strictly flat/unrotated (no rotY/rotX tilt when looking left/right!)
            setScreenScreenPos({
              xPct,
              yPct,
              scale: distScale,
              visible: proj.z < 1 && yPct > -35 && yPct < 135 && xPct > -45 && xPct < 145,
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
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') setYaw((v) => Math.max(-48, v - 4));
      if (e.code === 'ArrowRight' || e.code === 'KeyD') setYaw((v) => Math.min(48, v + 4));
      if (e.code === 'ArrowUp' || e.code === 'KeyW') setPitch((v) => Math.min(46, v + 4));
      if (e.code === 'ArrowDown' || e.code === 'KeyS') setPitch((v) => Math.max(-56, v - 4));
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
          {isConcertMode ? (
            <Music className="h-5 w-5 shrink-0 text-amber-300" />
          ) : (
            <Film className="h-5 w-5 shrink-0 text-rose-400" />
          )}
          <div className="min-w-0">
            <h1 className="truncate text-xs font-black text-rose-200 sm:text-sm">
              {isConcertMode
                ? isKo
                  ? `엘윈 3D 음악연주장 · ${activeConcertTrack.titleKo}`
                  : `Elwin 3D Concert Hall · ${activeConcertTrack.titleEn}`
                : isKo
                  ? '엘윈 3D VR 극장 · 눈히어로 극장판'
                  : 'Elwin 3D VR Cinema · SNSHero Movie'}
            </h1>
            <p className="truncate text-[10px] text-slate-400">
              {currentSeatMeta
                ? isKo
                  ? `좌석 ${currentSeatMeta.label} 착석 · 아래 시야: 내 무릎 · 위 시야: 프로젝터 빔`
                  : `Seat ${currentSeatMeta.label} · Look down: knees · Look up: projector beam`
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
            setYaw((v) => Math.max(-48, Math.min(48, v - dx * 0.18)));
            setPitch((v) => Math.max(-56, Math.min(46, v + dy * 0.16)));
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

          {/* Fixed-Orientation Screen (NO rotation when looking left/right!) */}
          {screenScreenPos.visible && (
            <div
              data-testid="cinema-fixed-screen"
              className="pointer-events-none absolute z-10 flex items-center justify-center"
              style={{
                left: `${screenScreenPos.xPct}%`,
                top: `${screenScreenPos.yPct}%`,
                transform: `translate(-50%, -50%) scale(${screenScreenPos.scale})`,
                width: 'min(82vw, 720px)',
                aspectRatio: '16 / 9',
              }}
            >
              {isConcertMode ? (
                <div
                  data-testid="concert-stage-screen"
                  className="pointer-events-auto relative flex h-full w-full flex-col items-center justify-between overflow-hidden border-4 border-amber-400/90 bg-[radial-gradient(ellipse_at_top,#2a183f_0%,#0e0a1a_68%,#06040b_100%)] p-4 text-center shadow-[0_0_70px_rgba(251,191,36,0.35)]"
                >
                  <div className="flex w-full items-center justify-between text-[10px] font-black text-amber-300">
                    <span>♪ KADAN SYMPHONY HALL</span>
                    <button
                      type="button"
                      data-testid="concert-change-song-btn"
                      onClick={() => setConcertPickerOpen((p) => !p)}
                      className="rounded-sm border border-amber-400/60 bg-amber-950/80 px-2.5 py-1 text-[10px] font-black text-amber-100 hover:bg-amber-900"
                    >
                      {isKo ? '곡 변경' : 'Change Song'}
                    </button>
                  </div>
                  <div className="my-auto flex flex-col items-center">
                    <div className="text-[11px] font-bold tracking-[0.18em] text-sky-300">
                      {isKo ? activeConcertTrack.themeKo : activeConcertTrack.themeEn}
                    </div>
                    <h2 className="mt-1 text-lg font-black text-amber-100 sm:text-2xl">
                      {isKo ? activeConcertTrack.titleKo : activeConcertTrack.titleEn}
                    </h2>
                    <p className="mt-1 max-w-md text-[11px] text-slate-300">
                      {isKo ? activeConcertTrack.moodKo : activeConcertTrack.moodEn}
                    </p>
                    {/* Animated Stage Equalizer Bars */}
                    <div className="mt-4 flex h-12 items-end gap-1.5" aria-hidden="true">
                      {[0.45, 0.85, 0.6, 1.0, 0.72, 0.92, 0.55, 0.88, 0.65, 0.96, 0.5, 0.78].map((h, idx) => (
                        <span
                          key={idx}
                          className={`w-2 rounded-t-sm bg-gradient-to-t from-amber-500 via-yellow-300 to-sky-300 transition-all ${
                            concertPlaying ? 'animate-pulse' : 'opacity-35'
                          }`}
                          style={{
                            height: `${Math.round(h * 100)}%`,
                            animationDelay: `${idx * 90}ms`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex w-full items-center justify-center gap-3">
                    <button
                      type="button"
                      data-testid="concert-play-toggle"
                      onClick={() => setConcertPlaying((p) => !p)}
                      className="flex h-10 items-center gap-1.5 rounded-sm border border-amber-300 bg-amber-700 px-4 text-xs font-black text-white hover:bg-amber-600"
                    >
                      {concertPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      <span>{concertPlaying ? (isKo ? '일시정지' : 'Pause') : isKo ? '연주 재생' : 'Play'}</span>
                    </button>
                    <span className="inline-flex items-center gap-1 text-[11px] text-amber-200/85">
                      <Volume2 className="h-3.5 w-3.5" />
                      {activeConcertTrack.durationLabel}
                    </span>
                  </div>
                  <audio
                    ref={concertAudioRef}
                    src={activeConcertTrack.src}
                    loop
                    autoPlay
                    className="hidden"
                  />
                  {concertPickerOpen && (
                    <div
                      data-testid="concert-song-picker"
                      className="absolute inset-2 z-20 flex flex-col overflow-hidden border border-amber-400/70 bg-[#0d0917]/95 p-3 text-left"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-black text-amber-200">
                          {isKo ? '연주할 카단 OST 선택' : 'Select Kadan OST Track'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setConcertPickerOpen(false)}
                          className="h-8 w-8 border border-white/20 text-xs text-slate-300"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="grid flex-1 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                        {QUEST_OST_TRACKS.map((tr) => (
                          <button
                            key={tr.id}
                            type="button"
                            onClick={() => {
                              setConcertTrackId(tr.id);
                              setConcertPlaying(true);
                              setConcertPickerOpen(false);
                            }}
                            className={`flex items-center justify-between border px-2.5 py-2 text-left text-[11px] font-bold ${
                              tr.id === concertTrackId
                                ? 'border-amber-300 bg-amber-900/60 text-amber-100'
                                : 'border-white/15 bg-white/5 text-slate-200 hover:border-amber-400/50'
                            }`}
                          >
                            <span className="truncate">{isKo ? tr.titleKo : tr.titleEn}</span>
                            <span className="ml-2 shrink-0 text-[10px] text-amber-300">{tr.durationLabel}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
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
              )}
            </div>
          )}

          {/* Bottom Camera Look / Zoom Controls (44px+ touch targets) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-20 flex flex-wrap items-center justify-between gap-2 px-3">
            <div className="pointer-events-auto flex items-center gap-1 border border-white/15 bg-[#09080f]/90 p-1">
              <button
                type="button"
                data-testid="cinema-look-left"
                onClick={() => setYaw((v) => Math.max(-48, v - 6))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#191624]"
                aria-label="Look Left"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-testid="cinema-look-up"
                onClick={() => setPitch((v) => Math.min(46, v + 8))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#191624]"
                aria-label="Look Up"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-testid="cinema-look-down"
                onClick={() => setPitch((v) => Math.max(-56, v - 8))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#191624]"
                aria-label="Look Down"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-testid="cinema-look-right"
                onClick={() => setYaw((v) => Math.min(48, v + 6))}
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
