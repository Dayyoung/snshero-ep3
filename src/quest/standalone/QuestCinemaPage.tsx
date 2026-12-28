import React, { useEffect, useRef, useState } from 'react';
import {
  Armchair,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Film,
  Glasses,
  ListMusic,
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { getOstTrackById, QUEST_OST_TRACKS, type OstTrackId } from '../ostCatalog';
import type { QuestLang } from '../types';
import {
  getStandaloneLang,
  persistStandaloneLang,
} from '../standaloneBridge';
import { FacilityHeader, FacilityShell, facilityControl, facilityHud, facilitySelected } from './FacilityShell';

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
  const screenElRef = useRef<HTMLDivElement | null>(null);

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

  const stepConcertTrack = (delta: -1 | 1) => {
    const idx = QUEST_OST_TRACKS.findIndex((t) => t.id === concertTrackId);
    const base = idx >= 0 ? idx : 0;
    const next = QUEST_OST_TRACKS[(base + delta + QUEST_OST_TRACKS.length) % QUEST_OST_TRACKS.length];
    setConcertTrackId(next.id);
    setConcertPlaying(true);
  };

  // Concert Hall OST audio sync (reflect browser autoplay block in UI state)
  useEffect(() => {
    if (!isConcertMode) return;
    const el = concertAudioRef.current;
    if (!el) return;
    el.volume = 0.25;
    if (concertPlaying) {
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          setConcertPlaying(false);
        });
      }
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
          scene.background = new THREE.Color('#06050a');
          scene.fog = new THREE.FogExp2('#07050c', 0.032);

          const camera = new THREE.PerspectiveCamera(56, width / height, 0.08, 65);
          // Realistic seated eye height above floor tier
          camera.position.set(seatPos.x, seatPos.y + 1.32, seatPos.z + 0.06);

          renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
          renderer.setSize(width, height);
          renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.15;
          container.innerHTML = '';
          container.appendChild(renderer.domElement);
          setWebglReady(true);

          // Procedural high-craft theater textures
          const makeCarpetTex = () => {
            const c = document.createElement('canvas');
            c.width = 256;
            c.height = 256;
            const ctx = c.getContext('2d')!;
            ctx.fillStyle = isConcertMode ? '#1c1224' : '#260a14';
            ctx.fillRect(0, 0, 256, 256);
            ctx.strokeStyle = isConcertMode ? 'rgba(251,191,36,0.16)' : 'rgba(245,158,11,0.14)';
            ctx.lineWidth = 2;
            for (let y = 0; y < 256; y += 32) {
              for (let x = 0; x < 256; x += 32) {
                ctx.beginPath();
                ctx.moveTo(x + 16, y + 3);
                ctx.lineTo(x + 29, y + 16);
                ctx.lineTo(x + 16, y + 29);
                ctx.lineTo(x + 3, y + 16);
                ctx.closePath();
                ctx.stroke();
              }
            }
            const tex = new THREE.CanvasTexture(c);
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(9, 12);
            return tex;
          };

          const makeWoodWallTex = () => {
            const c = document.createElement('canvas');
            c.width = 256;
            c.height = 256;
            const ctx = c.getContext('2d')!;
            ctx.fillStyle = '#18111c';
            ctx.fillRect(0, 0, 256, 256);
            for (let x = 0; x < 256; x += 16) {
              ctx.fillStyle = x % 32 === 0 ? '#2b1b17' : '#221512';
              ctx.fillRect(x + 2, 0, 11, 256);
              ctx.fillStyle = 'rgba(255,210,160,0.04)';
              ctx.fillRect(x + 3, 0, 2, 256);
            }
            const tex = new THREE.CanvasTexture(c);
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(10, 2);
            return tex;
          };

          const makeCurtainTex = () => {
            const c = document.createElement('canvas');
            c.width = 256;
            c.height = 256;
            const ctx = c.getContext('2d')!;
            for (let x = 0; x < 256; x++) {
              const fold = 0.5 + 0.5 * Math.sin((x / 256) * Math.PI * 12);
              const r = Math.round((isConcertMode ? 65 : 108) + fold * 48);
              const g = Math.round((isConcertMode ? 22 : 12) + fold * 14);
              const b = Math.round((isConcertMode ? 96 : 24) + fold * 22);
              ctx.fillStyle = `rgb(${r},${g},${b})`;
              ctx.fillRect(x, 0, 1, 256);
            }
            const tex = new THREE.CanvasTexture(c);
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
            return tex;
          };

          const makeFabricTex = () => {
            const c = document.createElement('canvas');
            c.width = 128;
            c.height = 128;
            const ctx = c.getContext('2d')!;
            ctx.fillStyle = '#1d273b';
            ctx.fillRect(0, 0, 128, 128);
            ctx.fillStyle = 'rgba(255,255,255,0.035)';
            for (let y = 0; y < 128; y += 4) {
              for (let x = (y % 8 === 0 ? 0 : 2); x < 128; x += 4) {
                ctx.fillRect(x, y, 2, 2);
              }
            }
            const tex = new THREE.CanvasTexture(c);
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(6, 6);
            return tex;
          };

          const makeBeamAlphaTex = () => {
            const c = document.createElement('canvas');
            c.width = 64;
            c.height = 256;
            const ctx = c.getContext('2d')!;
            const grad = ctx.createLinearGradient(0, 0, 0, 256);
            grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
            grad.addColorStop(0.18, 'rgba(255,255,255,0.28)');
            grad.addColorStop(0.65, 'rgba(255,255,255,0.55)');
            grad.addColorStop(0.92, 'rgba(255,255,255,0.92)');
            grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 64, 256);
            return new THREE.CanvasTexture(c);
          };

          // Cinema lighting rig
          scene.add(new THREE.HemisphereLight('#3b2d54', '#160b12', 0.9));
          const screenBounce = new THREE.PointLight(isConcertMode ? '#fbbf24' : '#7dd3fc', 22, 26);
          screenBounce.position.set(0, 3.2, -4.2);
          scene.add(screenBounce);
          for (const zS of [-1.5, 3.0, 7.5]) {
            const sL = new THREE.PointLight('#f59e0b', 5.5, 11);
            sL.position.set(-6.0, 3.5, zS);
            scene.add(sL);
            const sR = new THREE.PointLight('#f59e0b', 5.5, 11);
            sR.position.set(6.0, 3.5, zS);
            scene.add(sR);
          }

          const carpetMat = new THREE.MeshStandardMaterial({ map: makeCarpetTex(), roughness: 0.92 });
          const woodWallMat = new THREE.MeshStandardMaterial({ map: makeWoodWallTex(), roughness: 0.78 });
          const darkWallMat = new THREE.MeshStandardMaterial({ color: '#110e19', roughness: 0.9 });
          const brassMat = new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.72, roughness: 0.28 });
          const curtainMat = new THREE.MeshStandardMaterial({ map: makeCurtainTex(), roughness: 0.85 });

          // Main floor + raised front stage apron
          const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 22), carpetMat);
          floor.rotation.x = -Math.PI / 2;
          floor.position.set(0, 0, 2.5);
          scene.add(floor);

          const stageApron = new THREE.Mesh(
            new THREE.BoxGeometry(12.8, 0.55, 2.6),
            new THREE.MeshStandardMaterial({
              color: isConcertMode ? '#4a2e1b' : '#231018',
              roughness: isConcertMode ? 0.45 : 0.8,
            }),
          );
          stageApron.position.set(0, 0.275, -4.6);
          scene.add(stageApron);

          // Stage footlights along the front edge
          const footLightMat = new THREE.MeshBasicMaterial({ color: isConcertMode ? '#fde047' : '#fcd34d' });
          for (let fx = -4.8; fx <= 4.8; fx += 1.2) {
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), footLightMat);
            bulb.position.set(fx, 0.58, -3.4);
            scene.add(bulb);
          }

          // Acoustic wood-slat side walls + decorative brass columns & wall sconces
          const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8.2, 22), woodWallMat);
          leftWall.position.set(-6.7, 3.9, 2.5);
          scene.add(leftWall);
          const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8.2, 22), woodWallMat);
          rightWall.position.set(6.7, 3.9, 2.5);
          scene.add(rightWall);

          const sconceGlowMat = new THREE.MeshStandardMaterial({
            color: '#fef3c7',
            emissive: '#f59e0b',
            emissiveIntensity: 1.5,
          });
          for (let r = 0; r < 5; r++) {
            const zPos = -2.2 + r * 2.8;
            for (const side of [-1, 1]) {
              const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.6, 0.34), darkWallMat);
              pilaster.position.set(side * 6.45, 3.8, zPos);
              scene.add(pilaster);
              const brassCap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.38), brassMat);
              brassCap.position.set(side * 6.42, 4.35, zPos);
              scene.add(brassCap);
              const sconceShade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.42, 12), sconceGlowMat);
              sconceShade.position.set(side * 6.26, 3.65, zPos);
              scene.add(sconceShade);
            }
          }

          // Coffered Ceiling + Starlight Fiber-Optics + Golden Cove Trim
          const ceiling = new THREE.Mesh(
            new THREE.PlaneGeometry(14, 22),
            new THREE.MeshStandardMaterial({ color: '#0c0914', roughness: 0.94 }),
          );
          ceiling.rotation.x = Math.PI / 2;
          ceiling.position.set(0, 7.6, 2.5);
          scene.add(ceiling);

          for (let cz = -3.0; cz <= 9.0; cz += 3.0) {
            const beam = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.22, 0.28), darkWallMat);
            beam.position.set(0, 7.48, cz);
            scene.add(beam);
          }
          // Subtle recessed warm cove strips along left/right ceiling edges
          const coveMat = new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.55 });
          for (const side of [-1, 1]) {
            const cove = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 17), coveMat);
            cove.position.set(side * 6.25, 7.38, 2.5);
            scene.add(cove);
          }

          // Soft circular bokeh texture for starlight ceiling & dust motes (no square pixels!)
          const makeSoftDotTex = () => {
            const c = document.createElement('canvas');
            c.width = 32;
            c.height = 32;
            const ctx = c.getContext('2d')!;
            const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(0.45, 'rgba(255,255,255,0.5)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 32, 32);
            return new THREE.CanvasTexture(c);
          };
          const softDotTex = makeSoftDotTex();

          // Twinkling ceiling starlight dots (soft circular glow!)
          const starCount = 110;
          const starPos = new Float32Array(starCount * 3);
          for (let i = 0; i < starCount; i++) {
            starPos[i * 3] = (Math.random() - 0.5) * 12.0;
            starPos[i * 3 + 1] = 7.42;
            starPos[i * 3 + 2] = -4.0 + Math.random() * 14.0;
          }
          const starGeo = new THREE.BufferGeometry();
          starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
          scene.add(
            new THREE.Points(
              starGeo,
              new THREE.PointsMaterial({
                color: '#fef9c3',
                map: softDotTex,
                size: 0.12,
                transparent: true,
                opacity: 0.78,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
              }),
            ),
          );

          // Rear Projection Booth Wall + Glass Window + Projector Lens + Feathered Volumetric Beam
          const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 8.2, 0.4), darkWallMat);
          backWall.position.set(0, 3.9, 11.6);
          scene.add(backWall);

          const boothFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 0.22), brassMat);
          boothFrame.position.set(0, 6.25, 11.36);
          scene.add(boothFrame);
          const boothGlass = new THREE.Mesh(
            new THREE.BoxGeometry(2.55, 0.92, 0.26),
            new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.8, roughness: 0.18 }),
          );
          boothGlass.position.set(0, 6.25, 11.35);
          scene.add(boothGlass);

          const lensColor = isConcertMode ? '#fde047' : '#bae6fd';
          const projectorLens = new THREE.Mesh(
            new THREE.SphereGeometry(0.22, 18, 18),
            new THREE.MeshBasicMaterial({ color: '#ffffff' }),
          );
          projectorLens.position.set(0, 6.2, 11.15);
          scene.add(projectorLens);
          const lensHalo = new THREE.Mesh(
            new THREE.SphereGeometry(0.45, 16, 16),
            new THREE.MeshBasicMaterial({
              color: lensColor,
              transparent: true,
              opacity: 0.38,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          );
          lensHalo.position.set(0, 6.2, 11.12);
          scene.add(lensHalo);

          const projectorLight = new THREE.PointLight(lensColor, 18, 20);
          projectorLight.position.set(0, 6.15, 10.6);
          scene.add(projectorLight);

          // Soft-feathered Volumetric 3D Projector Light Beam Cone
          const beamAlphaTex = makeBeamAlphaTex();
          const beamStart = new THREE.Vector3(0, 6.2, 11.1);
          const beamEnd = new THREE.Vector3(0, 3.1, -5.5);
          const beamVec = beamEnd.clone().sub(beamStart);
          const beamLen = beamVec.length();
          const beamMid = beamStart.clone().add(beamEnd).multiplyScalar(0.5);
          const beamQuat = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            beamVec.clone().normalize(),
          );

          const outerBeamMat = new THREE.MeshBasicMaterial({
            color: isConcertMode ? '#fbbf24' : '#7dd3fc',
            alphaMap: beamAlphaTex,
            transparent: true,
            opacity: 0.065,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const outerBeam = new THREE.Mesh(
            new THREE.CylinderGeometry(3.8, 0.2, beamLen, 36, 1, true),
            outerBeamMat,
          );
          outerBeam.position.copy(beamMid);
          outerBeam.quaternion.copy(beamQuat);
          scene.add(outerBeam);

          const innerBeamMat = new THREE.MeshBasicMaterial({
            color: '#f0f9ff',
            alphaMap: beamAlphaTex,
            transparent: true,
            opacity: 0.085,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const innerBeam = new THREE.Mesh(
            new THREE.CylinderGeometry(1.8, 0.1, beamLen, 28, 1, true),
            innerBeamMat,
          );
          innerBeam.position.copy(beamMid);
          innerBeam.quaternion.copy(beamQuat);
          scene.add(innerBeam);

          // Floating illuminated dust motes drifting inside the projector beam
          const dustCount = 110;
          const dustPositions = new Float32Array(dustCount * 3);
          for (let i = 0; i < dustCount; i++) {
            const t = Math.random();
            const rad = (0.18 + t * 2.9) * Math.sqrt(Math.random());
            const ang = Math.random() * Math.PI * 2;
            const p = beamStart.clone().lerp(beamEnd, t);
            dustPositions[i * 3] = p.x + Math.cos(ang) * rad;
            dustPositions[i * 3 + 1] = p.y + Math.sin(ang) * rad * 0.62;
            dustPositions[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.8;
          }
          const dustGeo = new THREE.BufferGeometry();
          dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
          const dustPoints = new THREE.Points(
            dustGeo,
            new THREE.PointsMaterial({
              color: isConcertMode ? '#fef08a' : '#e0f2fe',
              map: softDotTex,
              size: 0.065,
              transparent: true,
              opacity: 0.42,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          );
          scene.add(dustPoints);

          // Ornate Proscenium Arch + Pleated Velvet Curtains + Top Valance
          const leftCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.65, 6.8, 0.72), curtainMat);
          leftCurtain.position.set(-5.72, 3.4, -5.42);
          scene.add(leftCurtain);
          const rightCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.65, 6.8, 0.72), curtainMat);
          rightCurtain.position.set(5.72, 3.4, -5.42);
          scene.add(rightCurtain);
          const topValance = new THREE.Mesh(new THREE.BoxGeometry(13.0, 1.05, 0.82), curtainMat);
          topValance.position.set(0, 6.45, -5.32);
          scene.add(topValance);
          const valanceGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.09, 0.86), brassMat);
          valanceGoldTrim.position.set(0, 5.93, -5.32);
          scene.add(valanceGoldTrim);

          // Concert Hall Extra Stage Props (Golden Organ Pipes & Grand Piano Silhouette)
          if (isConcertMode) {
            const pipeHeights = [3.6, 4.2, 4.8, 5.2, 4.6];
            for (const side of [-1, 1]) {
              pipeHeights.forEach((ph, idx) => {
                const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, ph, 14), brassMat);
                pipe.position.set(side * (5.1 + idx * 0.28), 0.6 + ph * 0.5, -4.85);
                scene.add(pipe);
              });
            }
            // Sleek Grand Piano on stage right apron
            const pianoMat = new THREE.MeshStandardMaterial({ color: '#0b0a10', metalness: 0.4, roughness: 0.18 });
            const pianoBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 1.0), pianoMat);
            pianoBody.position.set(-3.2, 1.12, -4.1);
            pianoBody.rotation.y = 0.28;
            scene.add(pianoBody);
            const pianoKeys = new THREE.Mesh(
              new THREE.BoxGeometry(1.2, 0.06, 0.22),
              new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 }),
            );
            pianoKeys.position.set(-3.12, 1.06, -3.55);
            pianoKeys.rotation.y = 0.28;
            scene.add(pianoKeys);
          }

          // Front Wall Screen Plane + Ornate Gold Frame (fixed in 3D world space!)
          const screenW = 9.6;
          const screenH = 5.4;
          const screenCenter = new THREE.Vector3(0, 3.05, -5.58);
          const screenAnchor = new THREE.Mesh(
            new THREE.PlaneGeometry(screenW, screenH),
            new THREE.MeshBasicMaterial({ color: '#030712' }),
          );
          screenAnchor.position.copy(screenCenter);
          scene.add(screenAnchor);

          const goldFrame = new THREE.Mesh(
            new THREE.BoxGeometry(screenW + 0.42, screenH + 0.42, 0.22),
            brassMat,
          );
          goldFrame.position.set(0, 3.05, -5.72);
          scene.add(goldFrame);

          // Plush Tiered Velvet Cinema Seats + Glowing Aisle Step LEDs
          const velvetMat = new THREE.MeshStandardMaterial({
            color: isConcertMode ? '#581c87' : '#881337',
            roughness: 0.82,
          });
          const activeSeatMat = new THREE.MeshStandardMaterial({
            color: isConcertMode ? '#7e22ce' : '#9f1239',
            roughness: 0.72,
          });
          const leatherArmMat = new THREE.MeshStandardMaterial({ color: '#1b1622', roughness: 0.5 });
          const stepLedMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });

          for (let i = 0; i < 20; i++) {
            const sc = getSeatCoords(i);
            if (sc.col === 2) {
              const tier = new THREE.Mesh(
                new THREE.BoxGeometry(12.2, sc.y + 0.12, 2.08),
                carpetMat,
              );
              tier.position.set(0, (sc.y + 0.12) * 0.5, sc.z);
              scene.add(tier);
              // Glowing amber aisle step strips on left & right walkways
              for (const side of [-1, 1]) {
                const stepLed = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.04, 0.06), stepLedMat);
                stepLed.position.set(side * 5.2, sc.y + 0.13, sc.z - 1.02);
                scene.add(stepLed);
              }
            }
            const chair = new THREE.Group();
            const mat = i === selectedSeat ? activeSeatMat : velvetMat;
            // Sculpted seat cushion
            const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 0.88), mat);
            cushion.position.set(0, 0.34, -0.02);
            const cushionLip = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.06, 12), mat);
            cushionLip.rotation.z = Math.PI / 2;
            cushionLip.position.set(0, 0.34, -0.45);
            // Tall quilted backrest + gold headrest trim
            const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.12, 0.22), mat);
            backrest.position.set(0, 0.92, 0.38);
            const headrestRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.06, 12), mat);
            headrestRoll.rotation.z = Math.PI / 2;
            headrestRoll.position.set(0, 1.48, 0.38);
            const goldPiping = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.04, 0.24), brassMat);
            goldPiping.position.set(0, 1.24, 0.38);
            // Padded armrests + cupholder ring
            const armL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.44, 0.88), leatherArmMat);
            armL.position.set(-0.56, 0.52, -0.02);
            const armR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.44, 0.88), leatherArmMat);
            armR.position.set(0.56, 0.52, -0.02);
            const cupRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 16), brassMat);
            cupRing.rotation.x = Math.PI / 2;
            cupRing.position.set(0.56, 0.75, -0.34);

            chair.add(cushion, cushionLip, backrest, headrestRoll, goldPiping, armL, armR, cupRing);
            chair.position.set(sc.x, sc.y, sc.z);
            scene.add(chair);
          }

          // Natural, Anatomically Proportioned Seated First-Person Legs, Knees & Cozy Popcorn Cup
          const bodyGroup = new THREE.Group();
          const trouserMat = new THREE.MeshStandardMaterial({
            map: makeFabricTex(),
            color: '#25324a',
            roughness: 0.9,
            metalness: 0.0,
          });
          const coatLapMat = new THREE.MeshStandardMaterial({
            color: '#171c28',
            roughness: 0.86,
            metalness: 0.0,
          });
          const shoeMat = new THREE.MeshStandardMaterial({
            color: '#2a1810',
            roughness: 0.58,
            metalness: 0.1,
          });

          // Seated hips / tailored coat lap resting cleanly on the cushion
          const hipBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.24, 10, 16), coatLapMat);
          hipBase.rotation.z = Math.PI / 2;
          hipBase.scale.set(0.75, 1.0, 0.9);
          hipBase.position.set(0, 0.48, -0.02);
          bodyGroup.add(hipBase);

          for (const side of [-1, 1]) {
            const xHip = side * 0.145;
            const xKnee = side * 0.185;
            const xFoot = side * 0.175;

            // Smooth continuous thigh (CapsuleGeometry resting naturally on velvet seat cushion)
            const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.38, 12, 18), trouserMat);
            thigh.rotation.x = Math.PI / 2 - 0.08;
            thigh.rotation.z = -side * 0.08;
            thigh.position.set((xHip + xKnee) * 0.5, 0.49, -0.29);
            bodyGroup.add(thigh);

            // Soft fabric knee bend (exact same matte trouser fabric — NO shiny metallic ball!)
            const knee = new THREE.Mesh(new THREE.SphereGeometry(0.102, 16, 14), trouserMat);
            knee.scale.set(0.96, 0.92, 1.04);
            knee.position.set(xKnee, 0.46, -0.55);
            bodyGroup.add(knee);

            // Lower shin angling smoothly down toward floor
            const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.34, 10, 16), trouserMat);
            shin.rotation.x = 0.08;
            shin.position.set((xKnee + xFoot) * 0.5, 0.25, -0.58);
            bodyGroup.add(shin);

            // Tailored dark leather loafer resting flat on carpet
            const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.14, 8, 12), shoeMat);
            shoe.rotation.x = Math.PI / 2;
            shoe.scale.set(0.95, 1.0, 0.68);
            shoe.position.set(xFoot, 0.065, -0.66);
            bodyGroup.add(shoe);
          }

          // Cozy Cinema Popcorn Cup sitting in the right armrest cupholder!
          const cupMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.6 });
          const popcornCup = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.046, 0.16, 14), cupMat);
          popcornCup.position.set(0.56, 0.82, -0.34);
          bodyGroup.add(popcornCup);
          const popcornMat = new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.9 });
          for (const [px, py, pz] of [[0, 0.09, 0], [-0.025, 0.085, 0.02], [0.025, 0.085, -0.015], [0.01, 0.095, 0.022]]) {
            const puff = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), popcornMat);
            puff.position.set(0.56 + px, 0.82 + py, -0.34 + pz);
            bodyGroup.add(puff);
          }

          // Soft warm seat-aisle bounce light so knees & armrests look warm and dimensional when looking down
          const kneeLight = new THREE.PointLight('#fbbf24', 1.9, 2.8);
          kneeLight.position.set(0, 0.95, -0.45);
          bodyGroup.add(kneeLight);

          bodyGroup.position.set(seatPos.x, seatPos.y, seatPos.z);
          scene.add(bodyGroup);

          // Exact 4-corner 3D-to-2D planar homography so HTML screen stays 100% locked onto front wall in 3D space!
          const screenWorldCorners = [
            new THREE.Vector3(-screenW / 2, screenCenter.y + screenH / 2, screenCenter.z + 0.02), // TL
            new THREE.Vector3(screenW / 2, screenCenter.y + screenH / 2, screenCenter.z + 0.02),  // TR
            new THREE.Vector3(-screenW / 2, screenCenter.y - screenH / 2, screenCenter.z + 0.02), // BL
            new THREE.Vector3(screenW / 2, screenCenter.y - screenH / 2, screenCenter.z + 0.02),  // BR
          ];
          const LOGICAL_W = 960;
          const LOGICAL_H = 540;

          const solveHomographyMatrix3d = (
            x0: number, y0: number,
            x1: number, y1: number,
            x2: number, y2: number,
            x3: number, y3: number,
          ): string => {
            // Map unit square (0,0)->(x0,y0), (1,0)->(x1,y1), (0,1)->(x2,y2), (1,1)->(x3,y3)
            const dx1 = x1 - x3;
            const dx2 = x2 - x3;
            const dx3 = x0 - x1 + x3 - x2;
            const dy1 = y1 - y3;
            const dy2 = y2 - y3;
            const dy3 = y0 - y1 + y3 - y2;
            const det = dx1 * dy2 - dx2 * dy1;
            if (Math.abs(det) < 1e-6) return 'translate(-9999px, -9999px)';
            const g = (dx3 * dy2 - dx2 * dy3) / det;
            const h = (dx1 * dy3 - dx3 * dy1) / det;
            const a = (x1 - x0 + g * x1) / LOGICAL_W;
            const b = (y1 - y0 + g * y1) / LOGICAL_W;
            const c = g / LOGICAL_W;
            const d = (x2 - x0 + h * x2) / LOGICAL_H;
            const e = (y2 - y0 + h * y2) / LOGICAL_H;
            const f = h / LOGICAL_H;
            return `matrix3d(${a.toFixed(6)},${b.toFixed(6)},0,${c.toFixed(8)},${d.toFixed(6)},${e.toFixed(6)},0,${f.toFixed(8)},0,0,1,0,${x0.toFixed(2)},${y0.toFixed(2)},0,1)`;
          };

          onResize = () => {
            if (!renderer || !container) return;
            const w = container.clientWidth || 800;
            const h = container.clientHeight || 480;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          };
          window.addEventListener('resize', onResize);

          const baseLookTarget = new THREE.Vector3(0, 3.05, -5.58);
          const defaultDir = baseLookTarget.clone().sub(camera.position).normalize();
          const baseYaw = Math.atan2(defaultDir.x, -defaultDir.z);
          const basePitch = Math.asin(Math.max(-0.9, Math.min(0.9, defaultDir.y)));
          const camToScreenDist = Math.max(4.5, camera.position.distanceTo(screenCenter));

          const renderLoop = () => {
            if (cancelled || !renderer) return;
            const curYawRad = baseYaw + (yawRef.current * Math.PI) / 180;
            const curPitchRad = Math.max(-1.08, Math.min(0.95, basePitch + (pitchRef.current * Math.PI) / 180));

            // Gentle projector beam flicker & floating dust motion
            const tSec = performance.now() * 0.001;
            const cwCur = container.clientWidth || 800;
            const chCur = container.clientHeight || 480;
            const aspectCur = cwCur / Math.max(1, chCur);
            const isNarrowPortrait = aspectCur < 1.15;
            outerBeamMat.opacity = isNarrowPortrait ? 0.02 : 0.055 + 0.012 * Math.sin(tSec * 4.3);
            innerBeamMat.opacity = isNarrowPortrait ? 0.025 : 0.07 + 0.015 * Math.cos(tSec * 5.7);
            dustPoints.rotation.z = Math.sin(tSec * 0.25) * 0.035;

            // Adaptive vertical FOV on narrow/portrait viewports so the full 16:9 front screen
            // (+ ornate gold frame & side curtains) fits 100% uncropped horizontally on mobile!
            const halfWidthWithMargin = screenW * 0.56;
            const portraitBaseFov =
              (2 * Math.atan(halfWidthWithMargin / (camToScreenDist * Math.max(0.38, aspectCur))) * 180) / Math.PI;
            const baseFov = isNarrowPortrait ? Math.min(106, Math.max(56, portraitBaseFov)) : 56;
            camera.fov = Math.max(26, Math.min(116, baseFov / zoomRef.current));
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

            // Project all 4 world corners of the front theater wall screen to exact viewport pixels
            const el = screenElRef.current;
            if (el) {
              const cw = container.clientWidth || 800;
              const ch = container.clientHeight || 480;
              const pts = screenWorldCorners.map((v) => v.clone().project(camera));
              const allInFront = pts.every((p) => p.z < 1.0);
              if (allInFront) {
                const px = pts.map((p) => (p.x * 0.5 + 0.5) * cw);
                const py = pts.map((p) => (-p.y * 0.5 + 0.5) * ch);
                el.style.opacity = '1';
                el.style.pointerEvents = 'auto';
                el.style.transform = solveHomographyMatrix3d(
                  px[0], py[0],
                  px[1], py[1],
                  px[2], py[2],
                  px[3], py[3],
                );
              } else {
                el.style.opacity = '0';
                el.style.pointerEvents = 'none';
              }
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
    <FacilityShell slug="cinema">
      <FacilityHeader
        slug="cinema"
        lang={lang}
        onLanguageChange={setLang}
        icon={isConcertMode ? Music : Film}
        title={isConcertMode
          ? (isKo ? '엘윈 3D 음악연주장' : 'Elwin 3D Concert Hall')
          : (isKo ? '엘윈 3D VR 극장' : 'Elwin 3D VR Cinema')}
        detail={currentSeatMeta
          ? `${isKo ? '좌석' : 'Seat'} ${currentSeatMeta.label}${isConcertMode ? ` · ${isKo ? activeConcertTrack.titleKo : activeConcertTrack.titleEn}` : ''}`
          : (isKo ? '정면 스크린 앞 20석 중 좌석을 선택하세요' : 'Choose from 20 seats facing the main screen')}
      >
        {selectedSeat !== null && (
          <>
            <button
              type="button"
              data-testid="cinema-change-seat-btn"
              onClick={() => {
                setSelectedSeat(null);
                resetView();
              }}
              className={facilityControl}
            >
              <Armchair aria-hidden="true" className="h-4 w-4" />
              <span>{isKo ? '좌석 변경' : 'Seats'}</span>
            </button>
            <button
              type="button"
              data-testid="cinema-vr-toggle"
              onClick={handleToggleVr}
              aria-pressed={vrMode}
              className={`${facilityControl} ${vrMode ? facilitySelected : ''}`}
            >
              <Glasses aria-hidden="true" className="h-4 w-4" />
              <span>VR</span>
            </button>
          </>
        )}
      </FacilityHeader>

      {/* Main Content */}
      {selectedSeat === null ? (
        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center-safe overflow-y-auto bg-[#16100c] p-4">
          {/* Bespoke Google Flow Nano Banana 3 (2K) Grand Royal Elwin Opera Cinema Hall Backdrop */}
          <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden sm:absolute">
            <img
              src="/dia-assets/ui-vfx/bg_elwin_cinema.webp"
              alt=""
              aria-hidden="true"
              decoding="async"
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#140c0a]/62 via-[#140c0a]/52 to-[#140c0a]/82" />
          </div>

          <div className={`${facilityHud} relative z-10 mb-6 w-full max-w-xl border-[#d4af37]/60 bg-[#1a120e]/90 px-3 py-3.5 text-center shadow-xl`}>
            <div className="text-xs font-bold tracking-wider sm:text-sm">
              {isConcertMode
                ? (isKo ? '정면 무대 · 카단 OST' : 'Main Stage · Kadan OST')
                : (isKo ? '정면 대형 스크린 · 눈히어로 극장판' : 'Main Screen · SNSHero Movie')}
            </div>
          </div>

          {/* 20 Theater Seats Grid (4 Rows × 5 Columns) */}
          <div className="relative z-10 grid w-full max-w-xl grid-cols-5 gap-2 sm:gap-3">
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
                  className={`${facilityControl} min-h-[62px]! flex-col p-2 shadow-md ${isOptimal ? facilitySelected : ''}`}
                >
                  <Armchair className="h-5 w-5" />
                  <span className="text-xs font-black">{sc.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative z-10 mt-5 flex flex-wrap items-center justify-center gap-4 rounded-sm border border-[#9c7432] bg-[#faf7f0]/95 px-3.5 py-2 text-[11px] font-bold text-[#241c17] shadow-sm">
            <span className="inline-flex items-center gap-1.5">
              <span className={`inline-block h-3 w-3 border ${facilitySelected}`} />
              {isKo ? '추천 명당 (B·C열)' : 'Prime View (Rows B–C)'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 border border-[#cfc3b5] bg-[#faf7f0]" />
              {isKo ? '일반석 (A·D열)' : 'Standard (Rows A, D)'}
            </span>
          </div>
        </div>
      ) : (
        <div
          data-testid="cinema-theater-stage"
          className="relative min-h-0 flex-1 overflow-hidden bg-[#06050a] text-[#faf7f0] touch-none"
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
            setYaw((v) => Math.max(-48, Math.min(48, v - dx * 0.18)));
            setPitch((v) => Math.max(-56, Math.min(46, v + dy * 0.16)));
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
          onTouchEnd={() => {
            pinchRef.current = null;
          }}
          onTouchCancel={() => {
            pinchRef.current = null;
          }}
        >
          <div ref={threeMountRef} className="absolute inset-0 h-full w-full" />
          {!webglReady && (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#170b14] via-[#0c0912] to-[#050408]" />
          )}

          {/* 3D Wall-Locked Screen via exact 4-corner matrix3d homography (stays glued to front wall!) */}
          <div
            ref={screenElRef}
            data-testid="cinema-fixed-screen"
            className="pointer-events-auto absolute left-0 top-0 z-10 overflow-hidden will-change-transform"
            style={{
              width: '960px',
              height: '540px',
              transformOrigin: '0 0',
              opacity: 0,
            }}
          >
              {isConcertMode ? (
                <div
                  data-testid="concert-stage-screen"
                  className="pointer-events-none relative flex h-full w-full flex-col items-center justify-between overflow-hidden border-4 border-amber-400/90 bg-[radial-gradient(ellipse_at_top,#2a183f_0%,#0e0a1a_68%,#06040b_100%)] p-6 text-center shadow-[0_0_70px_rgba(251,191,36,0.35)]"
                >
                  <div className="flex w-full items-center justify-between text-xs font-black tracking-[0.14em] text-amber-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Music className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>KADAN SYMPHONY HALL</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-200/90">
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {`${Math.floor(activeConcertTrack.durationSec / 60)}:${String(activeConcertTrack.durationSec % 60).padStart(2, '0')}`}
                    </span>
                  </div>
                  <div className="my-auto flex flex-col items-center">
                    <div className="text-xs font-bold tracking-[0.2em] text-sky-300">
                      {isKo ? activeConcertTrack.roleKo : activeConcertTrack.roleEn}
                    </div>
                    <h2 className="mt-2 text-2xl font-black text-amber-100 sm:text-3xl">
                      {isKo ? activeConcertTrack.titleKo : activeConcertTrack.titleEn}
                    </h2>
                    <p className="mt-2 max-w-lg text-xs text-slate-300">
                      {isKo ? activeConcertTrack.cueKo : activeConcertTrack.cueEn}
                    </p>
                    {/* Animated Stage Equalizer Bars */}
                    <div className="mt-6 flex h-16 items-end gap-2" aria-hidden="true">
                      {[0.45, 0.85, 0.6, 1.0, 0.72, 0.92, 0.55, 0.88, 0.65, 0.96, 0.5, 0.78].map((h, idx) => (
                        <span
                          key={idx}
                          className={`w-3 rounded-t-sm bg-gradient-to-t from-amber-500 via-yellow-300 to-sky-300 transition-all ${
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
                  <div className="text-[11px] font-bold tracking-[0.18em] text-amber-200/80 uppercase">
                    {concertPlaying
                      ? isKo
                        ? '연주 중 · 하단 데크에서 곡 제어'
                        : 'NOW PERFORMING · USE CONTROLS BELOW'
                      : isKo
                        ? '일시정지됨'
                        : 'PAUSED'}
                  </div>
                  <audio
                    ref={concertAudioRef}
                    src={activeConcertTrack.url}
                    loop
                    autoPlay
                    className="hidden"
                  />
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

          {/* Bottom Controls Dock (Native 44px+ Concert Music Controls + Camera Look / Zoom) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-20 flex flex-col items-center gap-2 px-3">
            {isConcertMode && (
              <div
                data-testid="concert-music-dock"
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-sm border border-[#9c7432] bg-[#faf7f0]/95 p-1.5 text-[#241c17] shadow-md"
              >
                <button
                  type="button"
                  data-testid="concert-prev-track"
                  onClick={() => stepConcertTrack(-1)}
                  aria-label={isKo ? '이전 곡' : 'Previous Track'}
                  className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                >
                  <SkipBack className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="concert-play-toggle"
                  onClick={() => setConcertPlaying((p) => !p)}
                  className="flex h-11 items-center gap-1.5 rounded-sm border border-[#7e2228] bg-[#a12f35] px-4 text-xs font-black text-[#faf7f0] hover:bg-[#89262b]"
                >
                  {concertPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                  <span>{concertPlaying ? (isKo ? '일시정지' : 'Pause') : isKo ? '재생' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  data-testid="concert-next-track"
                  onClick={() => stepConcertTrack(1)}
                  aria-label={isKo ? '다음 곡' : 'Next Track'}
                  className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                >
                  <SkipForward className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="concert-change-song-btn"
                  onClick={() => setConcertPickerOpen((p) => !p)}
                  className="flex h-11 items-center gap-1.5 rounded-sm border border-[#9c7432] bg-[#efe3ce] px-3 text-xs font-black text-[#704c24] hover:bg-[#e5d4b6]"
                >
                  <ListMusic className="h-4 w-4 text-[#704c24]" aria-hidden="true" />
                  <span>{isKo ? '곡 변경' : 'Tracks'}</span>
                </button>
              </div>
            )}
            <div className="flex w-full flex-wrap items-center justify-center gap-2 sm:justify-between">
            <div className="pointer-events-auto flex items-center gap-1 rounded-sm border border-[#9c7432] bg-[#faf7f0]/95 p-1 text-[#241c17] shadow-md">
              <button
                type="button"
                data-testid="cinema-look-left"
                onClick={() => setYaw((v) => Math.max(-48, v - 6))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                aria-label="Look Left"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-testid="cinema-look-up"
                onClick={() => setPitch((v) => Math.min(46, v + 8))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                aria-label="Look Up"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-testid="cinema-look-down"
                onClick={() => setPitch((v) => Math.max(-56, v - 8))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                aria-label="Look Down"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-testid="cinema-look-right"
                onClick={() => setYaw((v) => Math.min(48, v + 6))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                aria-label="Look Right"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="pointer-events-auto flex items-center gap-1 rounded-sm border border-[#9c7432] bg-[#faf7f0]/95 p-1 text-[#241c17] shadow-md">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                aria-label="Zoom Out"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span data-testid="cinema-zoom-val" className="min-w-[44px] text-center text-xs font-black text-[#704c24]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.15).toFixed(2))))}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                aria-label="Zoom In"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-testid="cinema-recenter-btn"
                onClick={resetView}
                className="flex h-11 items-center gap-1 rounded-sm border border-[#365f4d] bg-[#365f4d] px-3 text-[11px] font-bold text-[#faf7f0] hover:bg-[#2c4f40]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isKo ? '정면' : 'Reset'}</span>
              </button>
            </div>
            </div>
          </div>

          {/* Native Full-Viewport Concert OST Track Picker Modal (44px+ touch targets) */}
          {isConcertMode && concertPickerOpen && (
            <div
              role="dialog"
              aria-modal="true"
              data-testid="concert-song-picker"
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#241c17]/60 p-3"
              onClick={() => setConcertPickerOpen(false)}
            >
              <div
                className="flex max-h-[82dvh] w-full max-w-lg flex-col rounded-sm border-2 border-[#9c7432] bg-[#faf7f0] p-3.5 text-left text-[#241c17] shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#ded3c7] pb-2.5">
                  <div className="flex items-center gap-2">
                    <Music className="h-4 w-4 text-[#704c24]" aria-hidden="true" />
                    <span className="text-sm font-black text-[#241c17]">
                      {isKo ? '연주할 카단 OST 선택' : 'Select Kadan OST Track'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConcertPickerOpen(false)}
                    aria-label={isKo ? '닫기' : 'Close'}
                    className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="grid flex-1 grid-cols-1 gap-1.5 overflow-y-auto overscroll-contain sm:grid-cols-2">
                  {QUEST_OST_TRACKS.map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => {
                        setConcertTrackId(tr.id);
                        setConcertPlaying(true);
                        setConcertPickerOpen(false);
                      }}
                      className={`flex min-h-[44px] items-center justify-between rounded-sm border px-3 py-2 text-left text-xs font-bold ${
                        tr.id === concertTrackId
                          ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                          : 'border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:bg-[#e9dfc9]'
                      }`}
                    >
                      <span className="truncate">{isKo ? tr.titleKo : tr.titleEn}</span>
                      <span className={`ml-2 shrink-0 font-mono text-[11px] tabular-nums ${tr.id === concertTrackId ? 'text-[#f4d483]' : 'text-[#704c24]'}`}>
                        {`${Math.floor(tr.durationSec / 60)}:${String(tr.durationSec % 60).padStart(2, '0')}`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </FacilityShell>
  );
};
