import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Glasses,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { buildLibraryToGameUrl, shareLibraryVolume, trackQuestGrowthEvent } from '../shareBridge';
import type { QuestLang } from '../types';
import {
  getStandaloneLang,
  persistStandaloneLang,
} from '../standaloneBridge';
import { FacilityHeader, FacilityShell, facilityControl, facilityPanel, facilitySelected } from './FacilityShell';
import { arcadeAudio } from './arcadeAudio';

interface WebtoonManifestEntry {
  episodeNumber: number;
  titleKo: string;
  titleEn: string;
  ko: string[];
  en: string[];
}

type LibraryStage = 'lobby' | 'shelf' | 'opening' | 'reading';
type ShelfKind = 'novel' | 'webtoon';

function paginateText(raw: string, charsPerPage = 400, firstPageChars = 310): string[] {
  const cleanedLines = (raw || '')
    .replace(/\r/g, '')
    .split('\n')
    .filter((line) => {
      const t = line.trim();
      if (/^#{1,3}\s*(눈히어로\.com|snshero\.com)/i.test(t)) return false;
      if (/^>\s*(원문 범위|source range)/i.test(t)) return false;
      if (/^-{3,}$/.test(t)) return false;
      return true;
    })
    .map((line) => line.replace(/^#{1,6}\s+/, '').replace(/^>\s+/, ''));
  const clean = cleanedLines.join('\n').trim();
  if (!clean) return ['No content available for this episode.'];
  const paragraphs = clean.split(/\n{2,}/);
  const pages: string[] = [];
  let buf = '';

  const currentLimit = () => (pages.length === 0 ? firstPageChars : charsPerPage);

  const splitChunk = (text: string, maxLen: number): [string, string] => {
    if (text.length <= maxLen) return [text, ''];
    const slice = text.slice(0, maxLen);
    // Prefer splitting cleanly at sentence boundary, then space boundary
    const sentMatch = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '), slice.lastIndexOf('다.'));
    if (sentMatch >= Math.floor(maxLen * 0.55)) {
      const cut = sentMatch + (slice.slice(sentMatch, sentMatch + 2) === '다.' ? 2 : 1);
      return [text.slice(0, cut).trim(), text.slice(cut).trim()];
    }
    const sp = slice.lastIndexOf(' ');
    if (sp >= Math.floor(maxLen * 0.5)) {
      return [text.slice(0, sp).trim(), text.slice(sp + 1).trim()];
    }
    return [slice.trim(), text.slice(maxLen).trim()];
  };

  for (const rawP of paragraphs) {
    let p = rawP.trim();
    while (p.length > 0) {
      const limit = currentLimit();
      if (!buf) {
        if (p.length <= limit) {
          buf = p;
          p = '';
        } else {
          const [head, rest] = splitChunk(p, limit);
          pages.push(head);
          p = rest;
        }
      } else if (buf.length + 2 + p.length <= limit) {
        buf = `${buf}\n\n${p}`;
        p = '';
      } else {
        pages.push(buf.trim());
        buf = '';
      }
    }
  }
  if (buf.trim()) pages.push(buf.trim());
  return pages.length > 0 ? pages : [clean];
}

function makeBookCoverTexture(
  THREE: typeof import('three'),
  epNum: number,
  title: string,
  shelfKind: ShelfKind,
) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const hueBase = shelfKind === 'novel' ? 215 + ((epNum * 11) % 50) : 275 + ((epNum * 13) % 60);
    const grad = ctx.createLinearGradient(0, 0, 256, 384);
    grad.addColorStop(0, `hsl(${hueBase}, 52%, 26%)`);
    grad.addColorStop(1, `hsl(${hueBase}, 58%, 12%)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 384);

    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < 384; y += 6) {
      ctx.fillRect(0, y, 256, 1);
    }

    ctx.strokeStyle = '#fcd34d';
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 16, 224, 352);
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 26, 204, 332);

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(16, 62, 16, 8);
    ctx.fillRect(16, 314, 16, 8);

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`EP.${String(epNum).padStart(2, '0')}`, 132, 96);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px ui-monospace, monospace';
    const shortTitle = title.length > 16 ? `${title.slice(0, 15)}…` : title;
    ctx.fillText(shortTitle, 132, 178);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px ui-monospace, monospace';
    ctx.fillText(shelfKind === 'novel' ? 'SNSHERO NOVEL' : 'SNSHERO WEBTOON', 132, 312);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export const QuestLibraryPage: React.FC = () => {
  const [lang, setLang] = useState<QuestLang>(() => getStandaloneLang());
  const isKo = lang === 'ko';
  const [muted, setMuted] = useState(false);

  const initialQuery = useMemo(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const shelf = sp.get('shelf');
      const epRaw = parseInt(sp.get('ep') || '', 10);
      return {
        shelf: shelf === 'webtoon' ? ('webtoon' as ShelfKind) : ('novel' as ShelfKind),
        ep: Number.isFinite(epRaw) && epRaw >= 1 && epRaw <= 40 ? epRaw : null,
      };
    } catch {
      return { shelf: 'novel' as ShelfKind, ep: null };
    }
  }, []);

  const [stage, setStage] = useState<LibraryStage>(() => (initialQuery.ep ? 'reading' : 'lobby'));
  const [shelfKind, setShelfKind] = useState<ShelfKind>(initialQuery.shelf);
  const [slideStart, setSlideStart] = useState<number>(() =>
    initialQuery.ep ? Math.floor((initialQuery.ep - 1) / 10) * 10 : 0,
  );
  const [selectedEp, setSelectedEp] = useState<number>(() => initialQuery.ep ?? 1);
  const [spreadIndex, setSpreadIndex] = useState<number>(0);
  const [mobilePageIdx, setMobilePageIdx] = useState<number>(0);
  const [isMobileSinglePage, setIsMobileSinglePage] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = () => setIsMobileSinglePage(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // 3D Page Flip animation state
  const [flipState, setFlipState] = useState<{
    dir: 'next' | 'prev';
    fromSpread: number;
    toSpread: number;
    active: boolean;
  } | null>(null);

  // Single-page focused zoom modal (triggered ONLY by clicking left/right page body)
  const [zoomedPage, setZoomedPage] = useState<{
    side: 'left' | 'right';
    pageIndex: number;
  } | null>(null);
  const [singleZoomScale, setSingleZoomScale] = useState<number>(1.0);

  const [vrMode, setVrMode] = useState<boolean>(false);
  const [vrTilt, setVrTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const [webglReady, setWebglReady] = useState<boolean>(true);
  const [manifest, setManifest] = useState<Record<string, WebtoonManifestEntry>>({});
  const [novelText, setNovelText] = useState<string>('');
  const [loadingContent, setLoadingContent] = useState<boolean>(false);
  const [shareStatus, setShareStatus] = useState<'idle' | 'shared' | 'copied'>('idle');

  const threeMountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<LibraryStage>(stage);
  const slideStartRef = useRef<number>(slideStart);
  const selectedEpRef = useRef<number>(selectedEp);
  const shelfKindRef = useRef<ShelfKind>(shelfKind);
  const swipeStartXRef = useRef<number | null>(null);
  const readerSwipeRef = useRef<{ x: number; y: number } | null>(null);
  const zoomSwipeRef = useRef<{ x: number; y: number } | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const vrBaselineRef = useRef<{ alpha: number; beta: number; gamma: number } | null>(null);
  const flipTimerRef = useRef<number | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  stageRef.current = stage;
  slideStartRef.current = slideStart;
  selectedEpRef.current = selectedEp;
  shelfKindRef.current = shelfKind;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = isKo
      ? '엘윈 대도서관 — 실물 하드커버 40권 뷰어 | SNSHero'
      : 'Elwin Grand Library — 40-Volume Hardcover Reader | SNSHero';
    persistStandaloneLang(lang);
  }, [lang, isKo]);

  useEffect(() => {
    arcadeAudio.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
      if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
    };
  }, []);

  // Load 40-episode metadata manifest once
  useEffect(() => {
    let active = true;
    import('../../content/webtoonBookManifest.json')
      .then((mod) => {
        if (active) setManifest((mod.default || mod) as Record<string, WebtoonManifestEntry>);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const episodes = useMemo(() => {
    return Array.from({ length: 40 }, (_, i) => {
      const ep = i + 1;
      const meta = manifest[String(ep)];
      return {
        ep,
        titleKo: meta?.titleKo || `제${ep}화 · 카단의 여정`,
        titleEn: meta?.titleEn || `EP ${ep} · Kadan's Journey`,
        koPanels: meta?.ko || [],
        enPanels: meta?.en || [],
      };
    });
  }, [manifest]);

  const visibleTenBooks = useMemo(
    () => episodes.slice(slideStart, slideStart + 10),
    [episodes, slideStart],
  );

  // Load selected episode novel text dynamically
  useEffect(() => {
    if (stage !== 'opening' && stage !== 'reading') return;
    if (shelfKind !== 'novel') return;
    let active = true;
    setLoadingContent(true);
    const loader = isKo
      ? import('../../content/novelRawEpisodes').then((m) => m.getNovelRawEpisode(selectedEp))
      : import('../../content/novelRawEpisodesEn').then((m) => m.getNovelRawEpisodeEn(selectedEp));
    loader
      .then((txt) => {
        if (active) {
          setNovelText(txt);
          setLoadingContent(false);
        }
      })
      .catch(() => {
        if (active) {
          setNovelText('');
          setLoadingContent(false);
        }
      });
    return () => {
      active = false;
    };
  }, [stage, shelfKind, selectedEp, isKo]);

  // Mount Three.js 3D Library for Lobby / Shelf / Opening stages
  const isReadingStage = stage === 'reading';
  useEffect(() => {
    if (isReadingStage) return;
    const container = threeMountRef.current;
    if (!container) return;

    let cancelled = false;
    let rafId = 0;
    let renderer: import('three').WebGLRenderer | null = null;
    let onResize: (() => void) | null = null;

    import('three')
      .then((THREE) => {
        if (cancelled || !threeMountRef.current) return;
        try {
          const width = container.clientWidth || 640;
          const height = container.clientHeight || 400;
          const scene = new THREE.Scene();
          scene.background = new THREE.Color('#0c0a14');
          scene.fog = new THREE.Fog('#0c0a14', 9, 28);

          const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 60);
          camera.position.set(0, 1.8, 10.5);

          renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
          renderer.setSize(width, height);
          renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
          container.innerHTML = '';
          container.appendChild(renderer.domElement);
          setWebglReady(true);

          scene.add(new THREE.AmbientLight('#f5e6c8', 0.9));
          const mainSpot = new THREE.PointLight('#fbbf24', 26, 26);
          mainSpot.position.set(0, 5.2, 6);
          scene.add(mainSpot);
          const rimLight = new THREE.DirectionalLight('#93c5fd', 0.95);
          rimLight.position.set(-4, 6, 8);
          scene.add(rimLight);

          const floor = new THREE.Mesh(
            new THREE.PlaneGeometry(36, 26),
            new THREE.MeshStandardMaterial({ color: '#2b1b12', roughness: 0.65 }),
          );
          floor.rotation.x = -Math.PI / 2;
          floor.position.y = -2.2;
          scene.add(floor);

          const lobbyGroup = new THREE.Group();
          const woodMat = new THREE.MeshStandardMaterial({ color: '#432818', roughness: 0.72 });
          const trimMat = new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.6, roughness: 0.35 });

          const makeShelfPillar = (xPos: number, tiltY: number, accentHex: string) => {
            const g = new THREE.Group();
            const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.2, 1.0), woodMat);
            g.add(frame);
            const sign = new THREE.Mesh(
              new THREE.BoxGeometry(2.6, 0.45, 0.15),
              new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.25 }),
            );
            sign.position.set(0, 2.15, 0.52);
            g.add(sign);
            for (let row = 0; row < 3; row++) {
              const plank = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.1, 0.95), trimMat);
              plank.position.set(0, -1.4 + row * 1.25, 0.08);
              g.add(plank);
              for (let b = 0; b < 8; b++) {
                const bh = 0.75 + ((row * 3 + b) % 3) * 0.1;
                const bColor = `hsl(${(row * 45 + b * 29) % 360}, 45%, 34%)`;
                const bm = new THREE.Mesh(
                  new THREE.BoxGeometry(0.26, bh, 0.68),
                  new THREE.MeshStandardMaterial({ color: bColor, roughness: 0.6 }),
                );
                bm.position.set(-1.1 + b * 0.31, -1.35 + row * 1.25 + bh * 0.5, 0.14);
                g.add(bm);
              }
            }
            g.position.set(xPos, 0.4, 2.2);
            g.rotation.y = tiltY;
            return g;
          };
          lobbyGroup.add(makeShelfPillar(-3.4, 0.32, '#38bdf8'));
          lobbyGroup.add(makeShelfPillar(3.4, -0.32, '#a78bfa'));
          scene.add(lobbyGroup);

          const shelfGroup = new THREE.Group();
          const backWall = new THREE.Mesh(
            new THREE.BoxGeometry(15.5, 5.6, 0.4),
            new THREE.MeshStandardMaterial({ color: '#2e1a10', roughness: 0.8 }),
          );
          backWall.position.set(0, 0.4, -1.2);
          shelfGroup.add(backWall);

          const upperPlank = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.18, 1.3), woodMat);
          upperPlank.position.set(0, 2.45, -0.5);
          shelfGroup.add(upperPlank);
          const lowerPlank = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.22, 1.4), woodMat);
          lowerPlank.position.set(0, -1.45, -0.45);
          shelfGroup.add(lowerPlank);

          const bookMeshes: import('three').Mesh[] = [];
          const bookGeo = new THREE.BoxGeometry(0.92, 2.65, 0.34);
          const pageMat = new THREE.MeshStandardMaterial({ color: '#f5ecd9', roughness: 0.9 });

          for (let i = 0; i < 10; i++) {
            const coverTex = makeBookCoverTexture(THREE, i + 1, `EP ${i + 1}`, shelfKindRef.current);
            const coverMat = new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.45 });
            const spineMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.5 });
            const mats = [pageMat, spineMat, pageMat, pageMat, coverMat, coverMat];
            const mesh = new THREE.Mesh(bookGeo, mats);
            mesh.position.set(-5.4 + i * 1.2, 0.05, -0.35);
            mesh.rotation.y = -0.22;
            shelfGroup.add(mesh);
            bookMeshes.push(mesh);
          }
          scene.add(shelfGroup);

          const openBookGroup = new THREE.Group();
          const leftCover = new THREE.Mesh(
            new THREE.BoxGeometry(2.3, 3.1, 0.1),
            new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.55 }),
          );
          leftCover.position.set(-1.18, 0, 0);
          const rightCover = new THREE.Mesh(
            new THREE.BoxGeometry(2.3, 3.1, 0.1),
            new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.55 }),
          );
          rightCover.position.set(1.18, 0, 0);
          const leftPage = new THREE.Mesh(
            new THREE.BoxGeometry(2.15, 2.9, 0.08),
            new THREE.MeshStandardMaterial({ color: '#fbf5e6', roughness: 0.88 }),
          );
          leftPage.position.set(-1.14, 0, 0.07);
          const rightPage = new THREE.Mesh(
            new THREE.BoxGeometry(2.15, 2.9, 0.08),
            new THREE.MeshStandardMaterial({ color: '#f7edd5', roughness: 0.88 }),
          );
          rightPage.position.set(1.14, 0, 0.07);
          openBookGroup.add(leftCover, rightCover, leftPage, rightPage);
          openBookGroup.position.set(0, 0.5, 4.2);
          openBookGroup.visible = false;
          scene.add(openBookGroup);

          onResize = () => {
            if (!renderer || !container) return;
            const w = container.clientWidth || 640;
            const h = container.clientHeight || 400;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          };
          window.addEventListener('resize', onResize);

          let lastSlideSync = -1;
          let lastShelfSync: ShelfKind = shelfKindRef.current;
          let openAnimT = 0;

          const animate = (nowMs: number) => {
            if (cancelled || !renderer) return;
            if (document.hidden) {
              rafId = requestAnimationFrame(animate);
              return;
            }
            const st = stageRef.current;
            const t = nowMs * 0.001;

            lobbyGroup.visible = st === 'lobby';
            shelfGroup.visible = st === 'shelf' || st === 'opening';
            openBookGroup.visible = st === 'opening';

            if (st === 'lobby') {
              camera.position.lerp(new THREE.Vector3(Math.sin(t * 0.4) * 0.35, 1.5, 10.2), 0.06);
              camera.lookAt(0, 0.4, 1.8);
              openAnimT = 0;
            } else if (st === 'shelf') {
              camera.position.lerp(new THREE.Vector3(0, 0.8, 8.6), 0.08);
              camera.lookAt(0, 0.1, -0.5);
              openAnimT = 0;

              if (lastSlideSync !== slideStartRef.current || lastShelfSync !== shelfKindRef.current) {
                lastSlideSync = slideStartRef.current;
                lastShelfSync = shelfKindRef.current;
                bookMeshes.forEach((bm, idx) => {
                  const epNum = slideStartRef.current + idx + 1;
                  const tex = makeBookCoverTexture(THREE, epNum, `EP ${epNum}`, shelfKindRef.current);
                  const mats = bm.material as import('three').MeshStandardMaterial[];
                  if (mats[4]) {
                    mats[4].map?.dispose();
                    mats[4].map = tex;
                    mats[4].needsUpdate = true;
                  }
                  if (mats[5]) {
                    mats[5].map = tex;
                    mats[5].needsUpdate = true;
                  }
                });
              }

              bookMeshes.forEach((bm, idx) => {
                const epNum = slideStartRef.current + idx + 1;
                const isSel = epNum === selectedEpRef.current;
                const targetZ = isSel ? 0.55 : -0.35;
                bm.position.z += (targetZ - bm.position.z) * 0.14;
                bm.position.y = 0.05 + (isSel ? Math.sin(t * 4) * 0.08 + 0.15 : 0);
              });
            } else if (st === 'opening') {
              openAnimT = Math.min(1, openAnimT + 0.045);
              camera.position.lerp(new THREE.Vector3(0, 0.6, 7.2), 0.1);
              camera.lookAt(0, 0.5, 4.0);
              openBookGroup.position.z = 1.4 + openAnimT * 3.1;
              openBookGroup.rotation.x = -0.35 + openAnimT * 0.35;
              const openAngle = openAnimT * 1.15;
              leftCover.rotation.y = openAngle * 0.35;
              rightCover.rotation.y = -openAngle * 0.35;
              leftPage.rotation.y = openAngle * 0.3;
              rightPage.rotation.y = -openAngle * 0.3;
            }

            renderer.render(scene, camera);
            rafId = requestAnimationFrame(animate);
          };

          rafId = requestAnimationFrame(animate);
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
  }, [isReadingStage]);

  // VR View-Lock Gyroscope orientation
  useEffect(() => {
    if (!vrMode) {
      vrBaselineRef.current = null;
      setVrTilt({ rx: 0, ry: 0 });
      return;
    }
    const onOrientation = (ev: DeviceOrientationEvent) => {
      const alpha = ev.alpha ?? 0;
      const beta = ev.beta ?? 0;
      const gamma = ev.gamma ?? 0;
      if (!vrBaselineRef.current) {
        vrBaselineRef.current = { alpha, beta, gamma };
      }
      const b = vrBaselineRef.current;
      const dGamma = Math.max(-28, Math.min(28, gamma - b.gamma));
      const dBeta = Math.max(-22, Math.min(22, beta - b.beta));
      setVrTilt({ rx: -dBeta * 0.35, ry: dGamma * 0.45 });
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [vrMode]);

  const handleToggleVr = async () => {
    if (!vrMode && typeof DeviceOrientationEvent !== 'undefined') {
      const maybeReq = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
        .requestPermission;
      if (typeof maybeReq === 'function') {
        try {
          await maybeReq();
        } catch {
          // non-iOS browsers proceed directly
        }
      }
    }
    vrBaselineRef.current = null;
    setVrMode((v) => !v);
  };

  const selectedEpMeta = episodes[selectedEp - 1] || episodes[0];
  const novelPages = useMemo(() => paginateText(novelText, 400, 310), [novelText]);
  const webtoonPanels = useMemo(() => {
    const arr = isKo ? selectedEpMeta.koPanels : selectedEpMeta.enPanels;
    return arr.length > 0 ? arr : selectedEpMeta.koPanels;
  }, [isKo, selectedEpMeta]);

  const totalPages = shelfKind === 'novel' ? novelPages.length : Math.max(1, webtoonPanels.length);
  const totalSpreads = Math.max(1, Math.ceil(totalPages / 2));

  const openBookWithAnimation = (epNum: number) => {
    arcadeAudio.unlock();
    arcadeAudio.playPageFlip('next');
    setSelectedEp(epNum);
    setSpreadIndex(0);
    setMobilePageIdx(0);
    setZoomedPage(null);
    setSingleZoomScale(1.0);
    setStage('opening');
    if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      setStage('reading');
    }, 520);
  };

  // Explicit 3D Page-Flip trigger (supports Left/Right buttons, keyboard arrows, AND left/right slide swipe;
  // on mobile <640px steps 1 readable full-width page at a time; on desktop/tablet flips 2-page spreads!)
  const triggerPageFlip = useCallback(
    (dir: 'next' | 'prev') => {
      if (flipState?.active) return;
      if (isMobileSinglePage) {
        if (dir === 'next' && mobilePageIdx >= totalPages - 1) {
          if (selectedEp < 40) {
            arcadeAudio.unlock();
            arcadeAudio.playPageFlip('next');
            const nextEp = selectedEp + 1;
            setSelectedEp(nextEp);
            setSlideStart(Math.floor((nextEp - 1) / 10) * 10);
            setMobilePageIdx(0);
            setSpreadIndex(0);
            setFlipState(null);
          }
          return;
        }
        if (dir === 'prev' && mobilePageIdx <= 0) {
          if (selectedEp > 1) {
            arcadeAudio.unlock();
            arcadeAudio.playPageFlip('prev');
            const prevEp = selectedEp - 1;
            setSelectedEp(prevEp);
            setSlideStart(Math.floor((prevEp - 1) / 10) * 10);
            setMobilePageIdx(0);
            setSpreadIndex(0);
            setFlipState(null);
          }
          return;
        }
        const nextPage =
          dir === 'next'
            ? Math.min(totalPages - 1, mobilePageIdx + 1)
            : Math.max(0, mobilePageIdx - 1);
        if (nextPage === mobilePageIdx) return;
        arcadeAudio.unlock();
        arcadeAudio.playPageFlip(dir);
        setMobilePageIdx(nextPage);
        setSpreadIndex(Math.floor(nextPage / 2));
        return;
      }
      if (dir === 'next' && spreadIndex >= totalSpreads - 1) {
        if (selectedEp < 40) {
          arcadeAudio.unlock();
          arcadeAudio.playPageFlip('next');
          const nextEp = selectedEp + 1;
          setSelectedEp(nextEp);
          setSlideStart(Math.floor((nextEp - 1) / 10) * 10);
          setSpreadIndex(0);
          setMobilePageIdx(0);
          setFlipState(null);
        }
        return;
      }
      if (dir === 'prev' && spreadIndex <= 0) {
        if (selectedEp > 1) {
          arcadeAudio.unlock();
          arcadeAudio.playPageFlip('prev');
          const prevEp = selectedEp - 1;
          setSelectedEp(prevEp);
          setSlideStart(Math.floor((prevEp - 1) / 10) * 10);
          setSpreadIndex(0);
          setMobilePageIdx(0);
          setFlipState(null);
        }
        return;
      }
      const target = dir === 'next' ? Math.min(totalSpreads - 1, spreadIndex + 1) : Math.max(0, spreadIndex - 1);
      if (target === spreadIndex) return;
      arcadeAudio.unlock();
      arcadeAudio.playPageFlip(dir);
      setFlipState({ dir, fromSpread: spreadIndex, toSpread: target, active: true });
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = window.setTimeout(() => {
        setSpreadIndex(target);
        setMobilePageIdx(target * 2);
        setFlipState(null);
      }, 540);
    },
    [flipState?.active, isMobileSinglePage, mobilePageIdx, totalPages, spreadIndex, totalSpreads, selectedEp],
  );

  const navigateZoomedPage = useCallback(
    (dir: 'next' | 'prev') => {
      if (!zoomedPage) return;
      arcadeAudio.unlock();
      if (dir === 'next') {
        if (zoomedPage.pageIndex < totalPages - 1) {
          const nextIdx = zoomedPage.pageIndex + 1;
          arcadeAudio.playPageFlip('next');
          setZoomedPage({ side: nextIdx % 2 === 0 ? 'left' : 'right', pageIndex: nextIdx });
          setSpreadIndex(Math.floor(nextIdx / 2));
          setMobilePageIdx(nextIdx);
        } else if (selectedEp < 40) {
          const nextEp = selectedEp + 1;
          arcadeAudio.playPageFlip('next');
          setSelectedEp(nextEp);
          setSlideStart(Math.floor((nextEp - 1) / 10) * 10);
          setSpreadIndex(0);
          setMobilePageIdx(0);
          setZoomedPage({ side: 'left', pageIndex: 0 });
        }
      } else {
        if (zoomedPage.pageIndex > 0) {
          const prevIdx = zoomedPage.pageIndex - 1;
          arcadeAudio.playPageFlip('prev');
          setZoomedPage({ side: prevIdx % 2 === 0 ? 'left' : 'right', pageIndex: prevIdx });
          setSpreadIndex(Math.floor(prevIdx / 2));
          setMobilePageIdx(prevIdx);
        } else if (selectedEp > 1) {
          const prevEp = selectedEp - 1;
          arcadeAudio.playPageFlip('prev');
          setSelectedEp(prevEp);
          setSlideStart(Math.floor((prevEp - 1) / 10) * 10);
          setSpreadIndex(0);
          setMobilePageIdx(0);
          setZoomedPage({ side: 'left', pageIndex: 0 });
        }
      }
    },
    [zoomedPage, totalPages, selectedEp],
  );

  // Keyboard navigation in reader & zoom overlay
  useEffect(() => {
    if (stage !== 'reading') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && zoomedPage) {
        setZoomedPage(null);
        return;
      }
      if (!zoomedPage) {
        if (e.code === 'ArrowRight') triggerPageFlip('next');
        if (e.code === 'ArrowLeft') triggerPageFlip('prev');
      } else {
        if (e.code === 'ArrowRight') navigateZoomedPage('next');
        if (e.code === 'ArrowLeft') navigateZoomedPage('prev');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, zoomedPage, triggerPageFlip, navigateZoomedPage]);

  const openSinglePageZoom = (side: 'left' | 'right') => {
    if (flipState?.active) return;
    const pageIndex = isMobileSinglePage
      ? mobilePageIdx
      : spreadIndex * 2 + (side === 'left' ? 0 : 1);
    arcadeAudio.unlock();
    arcadeAudio.playPageZoom();
    setSingleZoomScale(1.0);
    setZoomedPage({ side: pageIndex % 2 === 0 ? 'left' : 'right', pageIndex });
  };

  const renderPageContent = (pageIdx: number, compact = false) => {
    if (loadingContent) {
      return (
        <div className="flex h-full items-center justify-center text-xs font-bold text-[#6e5a3e]">
          {isKo ? '원고를 펼치는 중...' : 'Opening manuscript...'}
        </div>
      );
    }
    const playEpisodeUrl = buildLibraryToGameUrl(selectedEp, shelfKind, lang);
    const renderEndOfVolumeBridge = (endLabel: string) => (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-3 text-center text-[#7a6445]">
        <Sparkles className="h-4 w-4 text-[#9c7432]" aria-hidden="true" />
        <p className="font-serif text-xs italic sm:text-sm">{endLabel}</p>
        <a
          href={playEpisodeUrl}
          data-testid="library-play-episode-cta"
          onClick={(e) => {
            e.stopPropagation();
            trackQuestGrowthEvent('quest_library_to_game', {
              shelf: shelfKind,
              episode: selectedEp,
              lang,
            });
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-[#85262c] bg-[#a12f35] px-4 text-xs font-black text-[#faf7f0] shadow-sm transition-colors hover:bg-[#85262c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c7432]"
        >
          <Swords className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{isKo ? `EP ${selectedEp} 무대 바로 플레이` : `Play EP ${selectedEp} in Game`}</span>
        </a>
      </div>
    );

    if (shelfKind === 'novel') {
      const txt = novelPages[pageIdx];
      if (!txt) {
        return renderEndOfVolumeBridge(
          isKo ? `— 제${selectedEp}권 완결 —` : `— End of Volume ${selectedEp} —`,
        );
      }
      return (
        <div
          className={`whitespace-pre-line font-serif text-[#23190f] ${
            compact
              ? isMobileSinglePage
                ? 'text-[14px] leading-[1.82]'
                : 'text-[11px] leading-[1.68] sm:text-[14.5px] sm:leading-[1.82]'
              : 'text-[16px] leading-[1.95] sm:text-[19px] sm:leading-[2.05]'
          }`}
        >
          {pageIdx === 0 && (
            <div className="mb-3 border-b border-[#b99f77]/70 pb-2 text-center">
              <div className="text-[10px] font-bold tracking-[0.2em] text-[#856235] uppercase">
                CHAPTER {String(selectedEp).padStart(2, '0')}
              </div>
              <div className="mt-0.5 text-sm font-black text-[#2a1c10] sm:text-base">
                {isKo ? selectedEpMeta.titleKo : selectedEpMeta.titleEn}
              </div>
            </div>
          )}
          {txt}
        </div>
      );
    }

    const panelUrl = webtoonPanels[pageIdx];
    if (!panelUrl) {
      return renderEndOfVolumeBridge(
        isKo ? '— 회차 끝 —' : '— End of Episode —',
      );
    }
    return (
      <div className="flex h-full w-full items-center justify-center">
        <img
          src={panelUrl}
          alt={`EP ${selectedEp} p.${pageIdx + 1}`}
          className={
            compact
              ? 'max-h-full max-w-full rounded-[2px] border border-[#b49c74]/60 object-contain shadow-md'
              : 'max-h-full max-w-full rounded-[2px] border border-[#b49c74]/70 object-contain shadow-xl'
          }
        />
      </div>
    );
  };

  // Compute underlying static pages vs turning leaf pages during 3D page flip
  const activeLeftIdx =
    flipState?.active && flipState.dir === 'prev' ? flipState.toSpread * 2 : spreadIndex * 2;
  const activeRightIdx =
    flipState?.active && flipState.dir === 'next' ? flipState.toSpread * 2 + 1 : spreadIndex * 2 + 1;

  const flipFrontIdx =
    flipState?.dir === 'next' ? flipState.fromSpread * 2 + 1 : (flipState?.fromSpread ?? 0) * 2;
  const flipBackIdx =
    flipState?.dir === 'next' ? flipState.toSpread * 2 : (flipState?.toSpread ?? 0) * 2 + 1;

  return (
    <FacilityShell slug="library">
      {/* 3D Book Flip Keyframes & Real Paper Styling */}
      <style>{`
        @keyframes bookFlipNext {
          0%   { transform: rotateY(0deg); }
          100% { transform: rotateY(-180deg); }
        }
        @keyframes bookFlipPrev {
          0%   { transform: rotateY(0deg); }
          100% { transform: rotateY(180deg); }
        }
        .book-perspective {
          perspective: 2200px;
          perspective-origin: 50% 48%;
        }
        .book-flip-leaf-next {
          transform-origin: left center;
          transform-style: preserve-3d;
          animation: bookFlipNext 540ms cubic-bezier(0.42, 0.08, 0.28, 1) forwards;
        }
        .book-flip-leaf-prev {
          transform-origin: right center;
          transform-style: preserve-3d;
          animation: bookFlipPrev 540ms cubic-bezier(0.42, 0.08, 0.28, 1) forwards;
        }
        .book-leaf-face {
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }
        .book-leaf-back {
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
          transform: rotateY(180deg);
        }
        .paper-texture {
          background-image:
            radial-gradient(rgba(130, 96, 52, 0.055) 1px, transparent 0),
            linear-gradient(180deg, rgba(255,252,244,0.45), rgba(226,208,176,0.22));
          background-size: 16px 16px, 100% 100%;
        }
      `}</style>

      <FacilityHeader
        slug="library"
        lang={lang}
        onLanguageChange={setLang}
        icon={BookOpen}
        showShare={stage !== 'reading'}
        title={isKo ? '엘윈 대도서관' : 'Elwin Grand Library'}
        detail={stage === 'lobby'
          ? (isKo ? '웹소설 40권 또는 웹툰 40권을 골라보세요' : 'Choose from 40 novels or 40 webtoons')
          : stage === 'shelf'
            ? (isKo
              ? `${shelfKind === 'novel' ? '웹소설' : '웹툰'} 서재 · ${slideStart + 1}~${slideStart + 10}권`
              : `${shelfKind === 'novel' ? 'Novel' : 'Webtoon'} Shelf · Vol. ${slideStart + 1}–${slideStart + 10}`)
            : `${isKo ? selectedEpMeta.titleKo : selectedEpMeta.titleEn} · ${isMobileSinglePage ? `${mobilePageIdx + 1}/${totalPages}` : `${spreadIndex + 1}/${totalSpreads}`}`}
        sound={{ muted, toggle: () => setMuted((m) => !m) }}
      >
        {stage !== 'lobby' && (
          <button
            type="button"
            data-testid="library-back-btn"
            onClick={() => {
              if (openTimerRef.current) {
                window.clearTimeout(openTimerRef.current);
                openTimerRef.current = null;
              }
              setZoomedPage(null);
              setFlipState(null);
              if (stage === 'reading' || stage === 'opening') setStage('shelf');
              else setStage('lobby');
            }}
            className={facilityControl}
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            {stage === 'shelf' ? (isKo ? '로비' : 'Lobby') : (isKo ? '서재' : 'Shelf')}
          </button>
        )}
        {stage === 'reading' && (
          <button
            type="button"
            data-testid="library-share-btn"
            onClick={async () => {
              const status = await shareLibraryVolume({
                episode: selectedEp,
                shelfKind,
                title: isKo ? selectedEpMeta.titleKo : selectedEpMeta.titleEn,
                lang,
              });
              if (status === 'shared' || status === 'copied') {
                setShareStatus(status);
                if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
                shareTimerRef.current = window.setTimeout(() => setShareStatus('idle'), 2500);
              }
            }}
            className={facilityControl}
          >
            {shareStatus === 'idle' ? (
              <Share2 aria-hidden="true" className="h-4 w-4" />
            ) : (
              <Check aria-hidden="true" className="h-4 w-4 text-[#365f4d]" />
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
        )}
        <button
          type="button"
          data-testid="library-vr-toggle"
          onClick={handleToggleVr}
          aria-pressed={vrMode}
          className={`${facilityControl} ${vrMode ? facilitySelected : ''}`}
        >
          <Glasses aria-hidden="true" className="h-4 w-4" /> VR
        </button>
      </FacilityHeader>

      {/* Main Full-Screen Stage */}
      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#241c17] text-[#faf7f0]">
        {stage !== 'reading' ? (
          <React.Fragment key="three-library-view">
            <div
              key="three-mount"
              ref={threeMountRef}
              className="absolute inset-0 h-full w-full touch-pan-y"
              onPointerDown={(e) => {
                swipeStartXRef.current = e.clientX;
              }}
              onPointerUp={(e) => {
                if (stage === 'shelf' && swipeStartXRef.current !== null) {
                  const dx = e.clientX - swipeStartXRef.current;
                  if (dx > 45) setSlideStart((s) => Math.max(0, s - 10));
                  else if (dx < -45) setSlideStart((s) => Math.min(30, s + 10));
                }
                swipeStartXRef.current = null;
              }}
              onPointerCancel={() => {
                swipeStartXRef.current = null;
              }}
            />

            {!webglReady && (
              <div className="pointer-events-none absolute inset-0 bg-[#241c17]" />
            )}

            {/* Bespoke Google Flow Nano Banana 3 (2K) Enchanted Grand Library Panorama Backdrop */}
            {!vrMode && (stage === 'lobby' || stage === 'shelf') && (
              <div className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
                <img
                  src="/dia-assets/ui-vfx/bg_elwin_grand_library.webp"
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  className="h-full w-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#16100c]/45 via-[#16100c]/30 to-[#16100c]/80" />
              </div>
            )}

            {/* Lobby: Select Novel vs Webtoon Shelf */}
            {stage === 'lobby' && (
              <div className="relative z-10 flex h-full items-center-safe justify-center overflow-y-auto p-4">
                <div className="grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-8">
                  <button
                    type="button"
                    data-testid="library-shelf-novel"
                    onClick={() => {
                      arcadeAudio.unlock();
                      setShelfKind('novel');
                      setSlideStart(0);
                      setSelectedEp(1);
                      setStage('shelf');
                    }}
                    className={`${facilityPanel} flex min-h-[132px] flex-col items-center justify-center gap-2.5 p-5 text-center hover:border-[#a12f35]! sm:min-h-[168px]`}
                  >
                    <BookOpen className="h-8 w-8 text-[#a12f35]" />
                    <span className="text-base font-black">
                      {isKo ? '좌측 서재 · 웹소설 양장본' : 'Left Shelf · Hardcover Novels'}
                    </span>
                    <span className="text-xs text-[#665345]">
                      {isKo ? '카단의 여정 전 40권 (실물 책 펼침)' : "Kadan's Journey 40 Volumes"}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="library-shelf-webtoon"
                    onClick={() => {
                      arcadeAudio.unlock();
                      setShelfKind('webtoon');
                      setSlideStart(0);
                      setSelectedEp(1);
                      setStage('shelf');
                    }}
                    className={`${facilityPanel} flex min-h-[132px] flex-col items-center justify-center gap-2.5 p-5 text-center hover:border-[#a12f35]! sm:min-h-[168px]`}
                  >
                    <Eye className="h-8 w-8 text-[#a12f35]" />
                    <span className="text-base font-black">
                      {isKo ? '우측 서재 · 웹툰 컬러 화보집' : 'Right Shelf · Color Webtoons'}
                    </span>
                    <span className="text-xs text-[#665345]">
                      {isKo ? '전 40권 컬러 화보 · 터치하여 열기' : '40 Illustrated Volumes · Tap to Open'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Bookshelf: 10 Volumes per Slide */}
            {stage === 'shelf' && (
              <div className="pointer-events-none relative z-10 flex h-full flex-col justify-end p-3 sm:p-5">
                <div className={`${facilityPanel} pointer-events-auto mx-auto w-full max-w-5xl overflow-y-auto p-3 sm:p-4`}>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid="library-slide-prev"
                      disabled={slideStart === 0}
                      onClick={() => setSlideStart((s) => Math.max(0, s - 10))}
                      className={`${facilityControl} shrink-0 whitespace-nowrap`}
                    >
                      <ChevronLeft className="h-4 w-4 shrink-0" />
                      <span className="sm:hidden">{isKo ? '이전' : 'Prev'}</span>
                      <span className="hidden sm:inline">{isKo ? '이전 10권' : 'Prev 10'}</span>
                    </button>

                    <div className="whitespace-nowrap text-center text-xs font-black tabular-nums">
                      <span className="sm:hidden">
                        {isKo
                          ? `${slideStart + 1}~${slideStart + 10} / 40권`
                          : `${slideStart + 1}–${slideStart + 10} / 40`}
                      </span>
                      <span className="hidden sm:inline">
                        {isKo
                          ? `${slideStart + 1}권 ~ ${slideStart + 10}권 / 총 40권`
                          : `Volumes ${slideStart + 1}–${slideStart + 10} / 40`}
                      </span>
                    </div>

                    <button
                      type="button"
                      data-testid="library-slide-next"
                      disabled={slideStart >= 30}
                      onClick={() => setSlideStart((s) => Math.min(30, s + 10))}
                      className={`${facilityControl} shrink-0 whitespace-nowrap`}
                    >
                      <span className="sm:hidden">{isKo ? '다음' : 'Next'}</span>
                      <span className="hidden sm:inline">{isKo ? '다음 10권' : 'Next 10'}</span>
                      <ChevronRight className="h-4 w-4 shrink-0" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5 sm:gap-2">
                    {visibleTenBooks.map((b) => (
                      <button
                        key={b.ep}
                        type="button"
                        data-testid={`library-book-btn-${b.ep}`}
                        onClick={() => openBookWithAnimation(b.ep)}
                        onMouseEnter={() => setSelectedEp(b.ep)}
                        className={`flex min-h-[60px] flex-col justify-center gap-0.5 rounded-sm border px-2.5 py-2 text-left transition ${
                          selectedEp === b.ep
                            ? facilitySelected
                            : 'border-[#d5c9bb] hover:border-[#a12f35]'
                        }`}
                      >
                        <span className="text-[10px] font-black text-[#805b24]">
                          VOL.{String(b.ep).padStart(2, '0')}
                        </span>
                        <span className="line-clamp-2 text-[11px] font-bold leading-snug">
                          {isKo ? b.titleKo : b.titleEn}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {stage === 'opening' && (
              <div className="pointer-events-none relative z-10 flex h-full items-end justify-center pb-10">
                <div className="border border-amber-400/70 bg-[#0d0a16]/90 px-5 py-2.5 text-xs font-black text-amber-200">
                  {isKo ? '양장본 책을 책상 위에 펼치는 중...' : 'Opening hardcover volume on desk...'}
                </div>
              </div>
            )}
          </React.Fragment>
        ) : (
          /* REAL PHYSICAL HARDCOVER OPEN BOOK READER */
          <div
            key="real-book-reader"
            data-testid="library-book-reader"
            className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden px-2 py-2 sm:px-6 sm:py-3"
            onPointerMove={(e) => {
              if (!vrMode) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const nx = (e.clientX - rect.left) / rect.width - 0.5;
              const ny = (e.clientY - rect.top) / rect.height - 0.5;
              setVrTilt({ rx: -ny * 8, ry: nx * 12 });
            }}
          >
            {/* Subtle Wooden Reading Desk Guidance Bar */}
            <div className="flex w-full max-w-6xl shrink-0 items-center justify-between gap-2 px-1 text-[11px] text-amber-100/80">
              <div className="flex items-center gap-2 truncate">
                <span className="rounded-sm border border-amber-400/40 bg-amber-950/60 px-2 py-0.5 text-[10px] font-black text-amber-300">
                  {shelfKind === 'novel' ? (isKo ? '웹소설 양장본' : 'HARDCOVER NOVEL') : isKo ? '웹툰 화보집' : 'COLOR WEBTOON'}
                </span>
                <span className="truncate font-bold text-amber-100">
                  {isKo ? selectedEpMeta.titleKo : selectedEpMeta.titleEn}
                </span>
              </div>
              <div className="hidden items-center gap-1.5 text-[11px] text-amber-200/80 md:flex">
                <Maximize2 className="h-3.5 w-3.5 text-amber-300" />
                <span>
                  {isKo
                    ? '좌/우 화살표 버튼: 책장 넘김 · 책 본문 터치: 해당 페이지 단독 확대'
                    : 'Left/Right Buttons: Flip Pages · Tap Page Body: Single-Page Zoom'}
                </span>
              </div>
              <div className="shrink-0 font-black tabular-nums text-amber-300" data-testid="library-spread-indicator">
                {isMobileSinglePage
                  ? `p.${mobilePageIdx + 1} / ${totalPages}`
                  : `p.${spreadIndex * 2 + 1}–${Math.min(totalPages, spreadIndex * 2 + 2)} / ${totalPages}`}
              </div>
            </div>

            {/* Center Stage: Left Turn Button + Physical Hardcover Book + Right Turn Button */}
            <div className="relative flex min-h-0 w-full max-w-[1220px] flex-1 items-center justify-center gap-2 py-1.5 sm:gap-4">
              {/* Desktop Left Page-Turn Button */}
              <button
                type="button"
                data-testid="library-page-prev-btn"
                disabled={(spreadIndex <= 0 && selectedEp <= 1) || Boolean(flipState?.active)}
                onClick={() => triggerPageFlip('prev')}
                aria-label={isKo ? '이전 페이지로 책장 넘기기' : 'Flip to previous spread'}
                className="hidden h-16 w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-sm border-2 border-amber-400/60 bg-[#231811]/95 text-amber-200 shadow-xl transition hover:border-amber-300 hover:bg-[#352418] disabled:cursor-not-allowed disabled:opacity-30 sm:flex"
              >
                <ChevronLeft className="h-6 w-6" />
                <span className="text-[9px] font-black">
                  {spreadIndex <= 0 && selectedEp > 1 ? (isKo ? '이전권' : 'PREV V') : isKo ? '이전' : 'PREV'}
                </span>
              </button>

              {/* REAL HARDCOVER OPEN BOOK ASSEMBLY (Left/Right slide swipe to flip!) */}
              <div
                className="book-perspective relative flex h-full max-h-[680px] w-full max-w-[980px] items-center justify-center touch-pan-y"
                style={{
                  transform: vrMode
                    ? `perspective(1400px) rotateX(${vrTilt.rx}deg) rotateY(${vrTilt.ry}deg)`
                    : undefined,
                }}
                onPointerDown={(e) => {
                  readerSwipeRef.current = { x: e.clientX, y: e.clientY };
                }}
                onPointerUp={(e) => {
                  if (!readerSwipeRef.current) return;
                  const dx = e.clientX - readerSwipeRef.current.x;
                  const dy = e.clientY - readerSwipeRef.current.y;
                  readerSwipeRef.current = null;
                  if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
                    triggerPageFlip(dx < 0 ? 'next' : 'prev');
                  }
                }}
                onPointerCancel={() => {
                  readerSwipeRef.current = null;
                }}
              >
                {/* Hardcover Outer Leather Binding Board + Gold Foil Trim */}
                <div
                  data-testid="library-hardcover-book"
                  className="relative flex h-full w-full flex-col rounded-[6px] border-[3px] border-[#8b5e34] bg-gradient-to-b from-[#4a2614] via-[#34190d] to-[#231008] p-[8px] shadow-[0_28px_70px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(253,224,71,0.35)] sm:p-[13px]"
                >
                  {/* Gold embossed corner flourishes */}
                  <div className="pointer-events-none absolute top-1.5 left-1.5 h-3.5 w-3.5 border-t-2 border-l-2 border-amber-300/75" />
                  <div className="pointer-events-none absolute top-1.5 right-1.5 h-3.5 w-3.5 border-t-2 border-r-2 border-amber-300/75" />
                  <div className="pointer-events-none absolute bottom-1.5 left-1.5 h-3.5 w-3.5 border-b-2 border-l-2 border-amber-300/75" />
                  <div className="pointer-events-none absolute bottom-1.5 right-1.5 h-3.5 w-3.5 border-b-2 border-r-2 border-amber-300/75" />

                  {/* Paper Block Stack (Left & Right layered paper thickness) */}
                  <div className="relative flex min-h-0 flex-1 rounded-[3px] bg-[#cfc0a2] px-[5px] pb-[6px] pt-[2px] shadow-[inset_0_0_6px_rgba(40,24,10,0.65)] sm:px-[10px] sm:pb-[8px]">
                    {/* Left paper edge lines */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-1 left-[2px] w-[4px] bg-[repeating-linear-gradient(90deg,#e9dcc2_0px,#c4b18e_1px,#e9dcc2_2px)] sm:left-[3px] sm:w-[7px]"
                    />
                    {/* Right paper edge lines */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-1 right-[2px] w-[4px] bg-[repeating-linear-gradient(90deg,#c4b18e_0px,#e9dcc2_1px,#c4b18e_2px)] sm:right-[3px] sm:w-[7px]"
                    />

                    {/* Crimson Silk Ribbon Bookmark peeking out below the spine */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-5 left-1/2 z-0 h-8 w-3.5 -translate-x-1/2 bg-gradient-to-b from-rose-700 to-rose-900 shadow-lg"
                      style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)' }}
                    />

                    {/* Open Book Page Grid: Single Full-Width Page on Mobile (<640px) · Two-Page Spread on Desktop */}
                    <div
                      className={`relative z-10 grid h-full w-full overflow-hidden rounded-[2px] border border-[#b49d75] bg-[#f6ecd6] ${
                        isMobileSinglePage ? 'grid-cols-1' : 'grid-cols-2'
                      }`}
                    >
                      {/* LEFT / MOBILE SINGLE PAGE BODY (Click/Tap -> Focused Zoom) */}
                      <div
                        role="button"
                        tabIndex={0}
                        data-testid="library-left-page-body"
                        onClick={() => openSinglePageZoom('left')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openSinglePageZoom('left');
                          }
                        }}
                        title={
                          isMobileSinglePage
                            ? isKo
                              ? '터치하여 전체 화면 확대 보기'
                              : 'Tap to zoom page'
                            : isKo
                              ? '터치하여 왼쪽 페이지만 확대 보기'
                              : 'Tap to zoom Left Page only'
                        }
                        className="paper-texture group relative flex h-full min-h-0 cursor-zoom-in flex-col justify-between overflow-hidden bg-[#f7eedb] p-4 text-left transition-colors hover:bg-[#fbf5e8] sm:p-6"
                        style={{
                          boxShadow: isMobileSinglePage
                            ? 'inset 0 0 18px rgba(52, 31, 12, 0.14)'
                            : 'inset -22px 0 28px -14px rgba(52, 31, 12, 0.34)',
                        }}
                      >
                        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#d4c19e]/70 pb-1.5 text-[10px] font-bold text-[#7c6240] sm:text-[11px]">
                          <span className="truncate">{isKo ? selectedEpMeta.titleKo : selectedEpMeta.titleEn}</span>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-amber-900/10 px-1.5 py-0.5 text-[10px] text-[#7c5321] opacity-85 group-hover:opacity-100">
                            <span>VOL.{String(selectedEp).padStart(2, '0')}</span>
                            <Maximize2 className="h-3 w-3" aria-hidden="true" />
                          </span>
                        </div>

                        <div
                          className={`my-2.5 min-h-0 flex-1 ${
                            shelfKind === 'webtoon' ? 'overflow-hidden' : 'overflow-y-auto pr-1 pb-2'
                          }`}
                        >
                          {renderPageContent(isMobileSinglePage ? mobilePageIdx : activeLeftIdx, true)}
                        </div>

                        <div className="flex shrink-0 items-center justify-between border-t border-[#d4c19e]/60 pt-1.5 text-[10px] font-black text-[#7a6140]">
                          <span className="tabular-nums">
                            {isMobileSinglePage ? `${mobilePageIdx + 1} / ${totalPages}` : activeLeftIdx + 1}
                          </span>
                          <span className="text-[10px] font-normal opacity-80">
                            {isMobileSinglePage
                              ? isKo
                                ? '터치 확대 · 좌우 스와이프 넘김'
                                : 'Tap to zoom · Swipe to turn'
                              : isKo
                                ? '본문 터치 확대'
                                : 'Tap to zoom'}
                          </span>
                        </div>
                      </div>

                      {/* RIGHT PAGE BODY (Desktop / Tablet 2-Page Spread only) */}
                      {!isMobileSinglePage && (
                      <div
                        role="button"
                        tabIndex={0}
                        data-testid="library-right-page-body"
                        onClick={() => openSinglePageZoom('right')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openSinglePageZoom('right');
                          }
                        }}
                        title={isKo ? '터치하여 오른쪽 페이지만 확대 보기' : 'Tap to zoom Right Page only'}
                        className="paper-texture group relative flex h-full min-h-0 cursor-zoom-in flex-col justify-between overflow-hidden bg-[#f2e6ce] p-2.5 text-left transition-colors hover:bg-[#f9f0de] sm:p-6"
                        style={{
                          boxShadow: 'inset 22px 0 28px -14px rgba(52, 31, 12, 0.36)',
                        }}
                      >
                        <div className="flex shrink-0 items-center justify-between border-b border-[#d4c19e]/70 pb-1 text-[9px] font-bold text-[#7c6240] sm:text-[11px]">
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-sm bg-amber-900/10 px-1.5 py-0.5 text-[9px] text-[#7c5321] opacity-80 group-hover:opacity-100">
                            <Maximize2 className="h-2.5 w-2.5" />
                            <span className="hidden sm:inline">{isKo ? '확대' : 'Zoom'}</span>
                          </span>
                          <span className="truncate">
                            VOL.{String(selectedEp).padStart(2, '0')}
                          </span>
                        </div>

                        <div
                          className={`my-2 min-h-0 flex-1 ${
                            shelfKind === 'webtoon' ? 'overflow-hidden' : 'overflow-y-auto pr-1'
                          }`}
                        >
                          {renderPageContent(activeRightIdx, true)}
                        </div>

                        <div className="flex shrink-0 items-center justify-between border-t border-[#d4c19e]/60 pt-1 text-[10px] font-black text-[#7a6140]">
                          <span className="text-[9px] font-normal opacity-75">
                            {isKo ? '본문 터치 확대' : 'Tap to zoom'}
                          </span>
                          <span>{activeRightIdx + 1}</span>
                        </div>
                      </div>
                      )}

                      {/* Deep Central Book Spine Crease & Fold Shadow (2-page spread only) */}
                      {!isMobileSinglePage && (
                        <>
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-7 -translate-x-1/2 bg-gradient-to-r from-transparent via-[#2b180a]/45 to-transparent"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-[2px] -translate-x-1/2 bg-[#2a170a]/55"
                          />
                        </>
                      )}

                      {/* 3D ANIMATED TURNING PAGE LEAF OVERLAY */}
                      {flipState?.active && (
                        <div
                          data-testid="library-page-flip-leaf"
                          className={`pointer-events-none absolute inset-y-0 z-30 w-1/2 ${
                            flipState.dir === 'next'
                              ? 'right-0 book-flip-leaf-next'
                              : 'left-0 book-flip-leaf-prev'
                          }`}
                        >
                          {/* Front of turning leaf */}
                          <div className="book-leaf-face paper-texture absolute inset-0 flex flex-col justify-between border border-[#b49d75] bg-[#f5e9d0] p-2.5 shadow-[0_0_24px_rgba(0,0,0,0.45)] sm:p-6">
                            <div className="text-[10px] font-bold text-[#7c6240]">
                              p.{flipFrontIdx + 1}
                            </div>
                            <div className="my-2 min-h-0 flex-1 overflow-hidden">
                              {renderPageContent(flipFrontIdx, true)}
                            </div>
                            <div className="text-right text-[10px] font-black text-[#7a6140]">
                              {flipFrontIdx + 1}
                            </div>
                          </div>
                          {/* Back of turning leaf */}
                          <div className="book-leaf-back paper-texture absolute inset-0 flex flex-col justify-between border border-[#b49d75] bg-[#f8f0df] p-2.5 shadow-[0_0_24px_rgba(0,0,0,0.45)] sm:p-6">
                            <div className="text-[10px] font-bold text-[#7c6240]">
                              p.{flipBackIdx + 1}
                            </div>
                            <div className="my-2 min-h-0 flex-1 overflow-hidden">
                              {renderPageContent(flipBackIdx, true)}
                            </div>
                            <div className="text-left text-[10px] font-black text-[#7a6140]">
                              {flipBackIdx + 1}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Desktop Right Page-Turn Button (advances to next book on final spread!) */}
              <button
                type="button"
                data-testid="library-page-next-btn"
                disabled={(spreadIndex >= totalSpreads - 1 && selectedEp >= 40) || Boolean(flipState?.active)}
                onClick={() => triggerPageFlip('next')}
                aria-label={isKo ? '다음 페이지로 책장 넘기기' : 'Flip to next spread'}
                className="hidden h-16 w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-sm border-2 border-amber-400/60 bg-[#231811]/95 text-amber-200 shadow-xl transition hover:border-amber-300 hover:bg-[#352418] disabled:cursor-not-allowed disabled:opacity-30 sm:flex"
              >
                <ChevronRight className="h-6 w-6" />
                <span className="text-[9px] font-black">
                  {spreadIndex >= totalSpreads - 1 && selectedEp < 40
                    ? isKo
                      ? '다음권'
                      : 'NEXT V'
                    : isKo
                      ? '다음'
                      : 'NEXT'}
                </span>
              </button>
            </div>

            {/* Mobile + Quick Bottom Navigation Bar (44px+ touch targets) */}
            <div className="flex w-full max-w-4xl shrink-0 items-center justify-between gap-2 pt-1.5">
              <button
                type="button"
                data-testid="library-mobile-prev-btn"
                disabled={
                  ((isMobileSinglePage ? mobilePageIdx <= 0 : spreadIndex <= 0) && selectedEp <= 1) ||
                  Boolean(flipState?.active)
                }
                onClick={() => triggerPageFlip('prev')}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-sm border border-amber-400/60 bg-[#241911] px-3 text-xs font-black text-amber-200 hover:bg-[#362519] disabled:opacity-35 sm:flex-none sm:px-5"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>
                  {(isMobileSinglePage ? mobilePageIdx <= 0 : spreadIndex <= 0) && selectedEp > 1
                    ? isKo
                      ? `이전 책 (EP ${selectedEp - 1})`
                      : `Prev Book (EP ${selectedEp - 1})`
                    : isMobileSinglePage
                      ? isKo
                        ? '이전 페이지'
                        : 'Prev Page'
                      : isKo
                        ? '이전 장 넘기기'
                        : 'Prev Spread'}
                </span>
              </button>

              <div className="hidden text-center text-[11px] font-bold text-amber-200/80 sm:block">
                {isKo
                  ? `펼침 ${spreadIndex + 1} / ${totalSpreads} · 좌우 슬라이드 넘김 · 터치 시 단독 확대`
                  : `Spread ${spreadIndex + 1} / ${totalSpreads} · Swipe to flip · Tap to zoom`}
              </div>

              <button
                type="button"
                data-testid="library-mobile-next-btn"
                disabled={
                  ((isMobileSinglePage ? mobilePageIdx >= totalPages - 1 : spreadIndex >= totalSpreads - 1) &&
                    selectedEp >= 40) ||
                  Boolean(flipState?.active)
                }
                onClick={() => triggerPageFlip('next')}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-sm border border-amber-400/60 bg-[#241911] px-3 text-xs font-black text-amber-200 hover:bg-[#362519] disabled:opacity-35 sm:flex-none sm:px-5"
              >
                <span>
                  {(isMobileSinglePage ? mobilePageIdx >= totalPages - 1 : spreadIndex >= totalSpreads - 1) &&
                  selectedEp < 40
                    ? isKo
                      ? `다음 책 (EP ${selectedEp + 1})`
                      : `Next Book (EP ${selectedEp + 1})`
                    : isMobileSinglePage
                      ? isKo
                        ? '다음 페이지'
                        : 'Next Page'
                      : isKo
                        ? '다음 장 넘기기'
                        : 'Next Spread'}
                </span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* SINGLE-PAGE FOCUSED ZOOM OVERLAY (ONLY Clicked Left OR Right Page) */}
            {zoomedPage && (
              <div
                data-testid="library-single-page-zoom"
                role="dialog"
                aria-modal="true"
                className="fixed inset-0 z-50 flex flex-col bg-black/88 backdrop-blur-sm"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setZoomedPage(null);
                }}
              >
                {/* Zoom Toolbar */}
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-400/30 bg-[#17110d] px-3 py-2 sm:px-5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      data-testid="library-zoom-page-badge"
                      className="rounded-sm border border-amber-400/60 bg-amber-950/70 px-2 py-1 text-[11px] font-black text-amber-200"
                    >
                      {zoomedPage.side === 'left'
                        ? isKo
                          ? `왼쪽 페이지 · p.${zoomedPage.pageIndex + 1}`
                          : `Left Page · p.${zoomedPage.pageIndex + 1}`
                        : isKo
                          ? `오른쪽 페이지 · p.${zoomedPage.pageIndex + 1}`
                          : `Right Page · p.${zoomedPage.pageIndex + 1}`}
                    </span>
                    <span className="hidden truncate text-xs font-bold text-slate-300 sm:inline">
                      {isKo ? selectedEpMeta.titleKo : selectedEpMeta.titleEn}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSingleZoomScale((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                      className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#251c16] text-amber-100"
                      aria-label={isKo ? '축소' : 'Zoom Out'}
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span data-testid="library-zoom-val" className="min-w-[44px] text-center text-xs font-black text-amber-200">
                      {Math.round(singleZoomScale * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setSingleZoomScale((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                      className="flex h-11 w-11 items-center justify-center rounded-sm border border-white/15 bg-[#251c16] text-amber-100"
                      aria-label={isKo ? '확대' : 'Zoom In'}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSingleZoomScale(1.0)}
                      className="hidden h-11 items-center gap-1 rounded-sm border border-white/15 bg-[#251c16] px-2.5 text-xs font-bold text-slate-200 sm:flex"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>100%</span>
                    </button>
                    <button
                      type="button"
                      data-testid="library-zoom-close-btn"
                      onClick={() => setZoomedPage(null)}
                      className="flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-sm border border-rose-400/70 bg-rose-900 px-3 text-xs font-black text-white hover:bg-rose-700"
                    >
                      <X className="h-4 w-4" />
                      <span>{isKo ? '닫기' : 'Close'}</span>
                    </button>
                  </div>
                </div>

                {/* Single Focused Sheet Canvas (Preserves exact book-page 7:10 aspect ratio + Left/Right buttons & swipe!) */}
                <div
                  className="relative flex flex-1 items-center justify-center gap-2 overflow-auto p-3 sm:gap-4 sm:p-6"
                  onWheel={(e) => {
                    if (e.ctrlKey || shelfKind === 'webtoon') {
                      e.preventDefault();
                      setSingleZoomScale((z) =>
                        Math.max(0.85, Math.min(2.2, Number((z + (e.deltaY < 0 ? 0.1 : -0.1)).toFixed(2)))),
                      );
                    }
                  }}
                  onPointerDown={(e) => {
                    zoomSwipeRef.current = { x: e.clientX, y: e.clientY };
                  }}
                  onPointerUp={(e) => {
                    if (!zoomSwipeRef.current) return;
                    const dx = e.clientX - zoomSwipeRef.current.x;
                    const dy = e.clientY - zoomSwipeRef.current.y;
                    zoomSwipeRef.current = null;
                    if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.35) {
                      navigateZoomedPage(dx < 0 ? 'next' : 'prev');
                    }
                  }}
                  onTouchStart={(e) => {
                    if (e.touches.length === 2) {
                      pinchStartDistRef.current = Math.hypot(
                        e.touches[0].clientX - e.touches[1].clientX,
                        e.touches[0].clientY - e.touches[1].clientY,
                      );
                    }
                  }}
                  onTouchMove={(e) => {
                    if (e.touches.length === 2 && pinchStartDistRef.current) {
                      const d = Math.hypot(
                        e.touches[0].clientX - e.touches[1].clientX,
                        e.touches[0].clientY - e.touches[1].clientY,
                      );
                      const ratio = d / pinchStartDistRef.current;
                      pinchStartDistRef.current = d;
                      setSingleZoomScale((z) => Math.max(0.85, Math.min(2.2, Number((z * ratio).toFixed(2)))));
                    }
                  }}
                  onPointerCancel={() => {
                    zoomSwipeRef.current = null;
                  }}
                  onTouchEnd={() => {
                    pinchStartDistRef.current = null;
                  }}
                  onTouchCancel={() => {
                    pinchStartDistRef.current = null;
                  }}
                >
                  <button
                    type="button"
                    data-testid="library-zoom-prev-btn"
                    disabled={zoomedPage.pageIndex <= 0 && selectedEp <= 1}
                    onClick={() => navigateZoomedPage('prev')}
                    aria-label={isKo ? '이전 페이지' : 'Previous Page'}
                    className="fixed left-2 top-1/2 z-30 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-sm border-2 border-amber-400/70 bg-[#1a130e]/92 text-amber-200 shadow-2xl hover:bg-[#2d2016] disabled:opacity-30 sm:left-4"
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>

                  <article
                    data-testid="library-zoom-single-sheet"
                    className="paper-texture relative my-auto flex aspect-[7/10] max-h-[82dvh] w-auto max-w-[88vw] flex-col overflow-hidden rounded-[4px] border-[4px] border-[#6b4423] bg-[#faf2e1] p-4 text-[#21170e] shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-8"
                    style={{
                      transform: `scale(${singleZoomScale})`,
                      transformOrigin: 'center center',
                    }}
                  >
                    <div className="mb-3 flex shrink-0 items-center justify-between border-b border-[#ccb489] pb-1.5 text-xs font-bold text-[#7c6240]">
                      <span className="truncate">{isKo ? selectedEpMeta.titleKo : selectedEpMeta.titleEn}</span>
                      <span className="shrink-0">p.{zoomedPage.pageIndex + 1} / {totalPages}</span>
                    </div>

                    <div
                      className={`min-h-0 flex-1 ${
                        shelfKind === 'webtoon' ? 'overflow-hidden' : 'overflow-y-auto'
                      }`}
                    >
                      {renderPageContent(zoomedPage.pageIndex, false)}
                    </div>
                  </article>

                  <button
                    type="button"
                    data-testid="library-zoom-next-btn"
                    disabled={zoomedPage.pageIndex >= totalPages - 1 && selectedEp >= 40}
                    onClick={() => navigateZoomedPage('next')}
                    aria-label={isKo ? '다음 페이지' : 'Next Page'}
                    className="fixed right-2 top-1/2 z-30 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-sm border-2 border-amber-400/70 bg-[#1a130e]/92 text-amber-200 shadow-2xl hover:bg-[#2d2016] disabled:opacity-30 sm:right-4"
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </FacilityShell>
  );
};
