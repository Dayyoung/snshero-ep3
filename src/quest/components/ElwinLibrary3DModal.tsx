import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  Glasses,
  Minus,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import type { QuestLang } from '../types';

interface WebtoonManifestEntry {
  episodeNumber: number;
  titleKo: string;
  titleEn: string;
  ko: string[];
  en: string[];
}

interface ElwinLibrary3DModalProps {
  lang: QuestLang;
  onClose: () => void;
}

type LibraryStage = 'lobby' | 'shelf' | 'opening' | 'reading';
type ShelfKind = 'novel' | 'webtoon';

function paginateText(raw: string, charsPerPage = 520): string[] {
  const clean = (raw || '').replace(/\r/g, '').trim();
  if (!clean) return ['No content available for this episode.'];
  const paragraphs = clean.split(/\n{2,}/);
  const pages: string[] = [];
  let buf = '';
  for (const p of paragraphs) {
    if ((buf + '\n\n' + p).length > charsPerPage && buf.trim().length > 0) {
      pages.push(buf.trim());
      buf = p;
    } else {
      buf = buf ? `${buf}\n\n${p}` : p;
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

    // Subtle leather grain noise lines
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < 384; y += 6) {
      ctx.fillRect(0, y, 256, 1);
    }

    // Embossed gold border frame
    ctx.strokeStyle = '#fcd34d';
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 16, 224, 352);
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 26, 204, 332);

    // Spine gold bands on left
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(16, 62, 16, 8);
    ctx.fillRect(16, 314, 16, 8);

    // Ep badge & title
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

export const ElwinLibrary3DModal: React.FC<ElwinLibrary3DModalProps> = ({ lang, onClose }) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [stage, setStage] = useState<LibraryStage>('lobby');
  const [shelfKind, setShelfKind] = useState<ShelfKind>('novel');
  const [slideStart, setSlideStart] = useState<number>(0); // 0, 10, 20, 30
  const [selectedEp, setSelectedEp] = useState<number>(1);
  const [spreadIndex, setSpreadIndex] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1.0);
  const [vrMode, setVrMode] = useState<boolean>(false);
  const [vrTilt, setVrTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const [webglReady, setWebglReady] = useState<boolean>(true);

  const [manifest, setManifest] = useState<Record<string, WebtoonManifestEntry>>({});
  const [novelText, setNovelText] = useState<string>('');
  const [loadingContent, setLoadingContent] = useState<boolean>(false);

  const threeMountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<LibraryStage>(stage);
  const slideStartRef = useRef<number>(slideStart);
  const selectedEpRef = useRef<number>(selectedEp);
  const shelfKindRef = useRef<ShelfKind>(shelfKind);
  const pinchStartDistRef = useRef<number | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const vrBaselineRef = useRef<{ alpha: number; beta: number; gamma: number } | null>(null);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.repeat) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('keydown', onEsc);
      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
        openTimerRef.current = null;
      }
    };
  }, []);

  stageRef.current = stage;
  slideStartRef.current = slideStart;
  selectedEpRef.current = selectedEp;
  shelfKindRef.current = shelfKind;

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

  // Load selected episode novel text dynamically when opening a novel book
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

  // Mount Three.js 3D Library & 40-book Sliding Bookshelf + Pull-out/Open Animation
  const isReadingStage = stage === 'reading';
  useEffect(() => {
    if (isReadingStage) return;
    const container = threeMountRef.current;
    if (!container) return;

    let cancelled = false;
    let rafId = 0;
    let renderer: import('three').WebGLRenderer | null = null;
    let sceneRef: import('three').Scene | null = null;
    const createdTextures: Array<{ dispose: () => void }> = [];
    let onResize: (() => void) | null = null;

    import('three')
      .then((THREE) => {
        if (cancelled || !threeMountRef.current) return;
        try {
          const width = container.clientWidth || 640;
          const height = container.clientHeight || 400;
          const scene = new THREE.Scene();
          sceneRef = scene;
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

          // Warm Library Lighting
          scene.add(new THREE.AmbientLight('#f5e6c8', 0.85));
          const mainSpot = new THREE.PointLight('#fbbf24', 24, 24);
          mainSpot.position.set(0, 5.2, 6);
          scene.add(mainSpot);
          const rimLight = new THREE.DirectionalLight('#93c5fd', 0.9);
          rimLight.position.set(-4, 6, 8);
          scene.add(rimLight);

          // Polished Oak Floor
          const floorGeo = new THREE.PlaneGeometry(36, 26);
          const floorMat = new THREE.MeshStandardMaterial({ color: '#2b1b12', roughness: 0.65 });
          const floor = new THREE.Mesh(floorGeo, floorMat);
          floor.rotation.x = -Math.PI / 2;
          floor.position.y = -2.2;
          scene.add(floor);

          // Lobby Left & Right Tall Mahogany Bookshelf Pillars (visible in Lobby)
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
            // Decorative rows of bound books inside lobby shelf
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

          // 40-Book Sliding Shelf Row (visible in 'shelf' & 'opening')
          const rackGroup = new THREE.Group();
          const slotW = 1.05;
          const shelfBack = new THREE.Mesh(new THREE.BoxGeometry(46, 4.6, 0.5), woodMat);
          shelfBack.position.set(19.5 * slotW, 0.4, -0.6);
          rackGroup.add(shelfBack);

          const bookMeshes: import('three').Mesh[] = [];
          const bookGeo = new THREE.BoxGeometry(0.84, 2.1, 0.34);
          for (let i = 0; i < 40; i++) {
            const epNum = i + 1;
            const epMeta = episodes[i];
            const tex = makeBookCoverTexture(
              THREE,
              epNum,
              isKo ? epMeta.titleKo : epMeta.titleEn,
              shelfKindRef.current,
            );
            createdTextures.push(tex);
            const coverMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
            const edgeMat = new THREE.MeshStandardMaterial({ color: '#f3e8c8', roughness: 0.8 });
            const mesh = new THREE.Mesh(bookGeo, [edgeMat, trimMat, edgeMat, edgeMat, coverMat, coverMat]);
            mesh.position.set(i * slotW, 0.4, 0.2);
            rackGroup.add(mesh);
            bookMeshes.push(mesh);
          }
          scene.add(rackGroup);

          // Open Book 3D Wings for 'opening' pull-out & open animation
          const openBookGroup = new THREE.Group();
          const wingMat = new THREE.MeshStandardMaterial({ color: '#fcf8ee', roughness: 0.7 });
          const leftWing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.2, 0.08), wingMat);
          leftWing.position.set(-0.78, 0, 0);
          const rightWing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.2, 0.08), wingMat);
          rightWing.position.set(0.78, 0, 0);
          openBookGroup.add(leftWing);
          openBookGroup.add(rightWing);
          openBookGroup.position.set(0, 1.35, 6.2);
          openBookGroup.visible = false;
          scene.add(openBookGroup);

          let animStart = performance.now();
          let prevStage = stageRef.current;

          onResize = () => {
            if (!renderer || !container) return;
            const w = container.clientWidth || 640;
            const h = container.clientHeight || 400;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          };
          window.addEventListener('resize', onResize);

          const renderLoop = (now: number) => {
            if (cancelled || !renderer) return;
            if (document.hidden) {
              rafId = requestAnimationFrame(renderLoop);
              return;
            }
            const curStage = stageRef.current;
            if (curStage !== prevStage) {
              prevStage = curStage;
              animStart = now;
            }

            if (curStage === 'lobby') {
              lobbyGroup.visible = true;
              rackGroup.visible = false;
              openBookGroup.visible = false;
              camera.position.lerp(new THREE.Vector3(0, 1.4, 10.2), 0.08);
              camera.lookAt(0, 0.5, 1.5);
              lobbyGroup.children[0].position.y = 0.4 + Math.sin(now * 0.0014) * 0.05;
              lobbyGroup.children[1].position.y = 0.4 + Math.sin(now * 0.0014 + 1.1) * 0.05;
            } else if (curStage === 'shelf') {
              lobbyGroup.visible = false;
              rackGroup.visible = true;
              openBookGroup.visible = false;
              const centerIdx = slideStartRef.current + 4.5;
              const targetX = -centerIdx * slotW;
              rackGroup.position.x += (targetX - rackGroup.position.x) * 0.14;
              camera.position.lerp(new THREE.Vector3(0, 0.9, 8.6), 0.1);
              camera.lookAt(0, 0.4, 0);
              for (let i = 0; i < bookMeshes.length; i++) {
                const bm = bookMeshes[i];
                const isSel = i + 1 === selectedEpRef.current;
                bm.position.z += ((isSel ? 0.72 : 0.2) - bm.position.z) * 0.15;
                bm.rotation.y += ((isSel ? 0.15 : 0) - bm.rotation.y) * 0.12;
              }
            } else if (curStage === 'opening') {
              lobbyGroup.visible = false;
              rackGroup.visible = true;
              const t = Math.min(1, (now - animStart) / 720);
              openBookGroup.visible = t > 0.35;
              const selIdx = Math.max(0, selectedEpRef.current - 1);
              const selMesh = bookMeshes[selIdx];
              if (selMesh) {
                selMesh.position.z = 0.2 + t * 4.8;
                selMesh.rotation.y = t * Math.PI * 0.12;
              }
              if (openBookGroup.visible) {
                const openT = Math.min(1, (t - 0.35) / 0.65);
                openBookGroup.scale.setScalar(0.55 + openT * 0.75);
                leftWing.rotation.y = (1 - openT) * 1.2;
                rightWing.rotation.y = -(1 - openT) * 1.2;
              }
              camera.position.lerp(new THREE.Vector3(0, 1.1, 7.6), 0.12);
              camera.lookAt(0, 1.0, 4.5);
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
      for (const tex of createdTextures) {
        tex.dispose();
      }
      createdTextures.length = 0;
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
  }, [isReadingStage, shelfKind, episodes, isKo]);

  // VR Device Orientation Listener when VR View-Lock is enabled
  useEffect(() => {
    if (!vrMode) {
      vrBaselineRef.current = null;
      setVrTilt({ rx: 0, ry: 0 });
      return;
    }
    const onOrientation = (ev: DeviceOrientationEvent) => {
      const a = ev.alpha ?? 0;
      const b = ev.beta ?? 0;
      const g = ev.gamma ?? 0;
      if (!vrBaselineRef.current) {
        vrBaselineRef.current = { alpha: a, beta: b, gamma: g };
      }
      const base = vrBaselineRef.current;
      const dy = Math.max(-14, Math.min(14, (g - base.gamma) * 0.35));
      const dx = Math.max(-10, Math.min(10, (b - base.beta) * 0.28));
      setVrTilt({ rx: -dx, ry: dy });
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
          // fallback pointer tilt remains active
        }
      }
    }
    setVrMode((v) => !v);
  };

  const novelPages = useMemo(() => paginateText(novelText, 500), [novelText]);
  const selectedEpMeta = episodes[selectedEp - 1] || episodes[0];
  const webtoonPanels = isKo ? selectedEpMeta.koPanels : selectedEpMeta.enPanels;

  const totalSpreads =
    shelfKind === 'novel'
      ? Math.max(1, Math.ceil(novelPages.length / 2))
      : Math.max(1, Math.ceil(webtoonPanels.length / 2));

  useEffect(() => {
    if (stage !== 'reading') return;
    const onArrowKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSpreadIndex((p) => Math.max(0, p - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSpreadIndex((p) => Math.min(totalSpreads - 1, p + 1));
      }
    };
    window.addEventListener('keydown', onArrowKey);
    return () => window.removeEventListener('keydown', onArrowKey);
  }, [stage, totalSpreads]);

  const clearOpenTimer = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
  };

  const openBookWithAnimation = (ep: number) => {
    clearOpenTimer();
    setSelectedEp(ep);
    setSpreadIndex(0);
    setZoom(1.0);
    setStage('opening');
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      setStage('reading');
    }, 760);
  };

  return (
    <div
      data-testid="elwin-library-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex flex-col bg-[#e9dfc9] font-mono text-[#241c17]"
    >
      {/* Top Header */}
      <header className="flex shrink-0 items-center justify-between border-b border-[#ded3c7] bg-[#f5eee3] px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2">
          {stage !== 'lobby' && (
            <button
              type="button"
              data-testid="library-back-btn"
              onClick={() => {
                clearOpenTimer();
                if (stage === 'reading' || stage === 'opening') setStage('shelf');
                else setStage('lobby');
              }}
              className="flex min-h-[44px] items-center gap-1 rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-2.5 text-xs font-black text-[#241c17] hover:bg-[#e9dfc9]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{isKo ? '뒤로' : 'Back'}</span>
            </button>
          )}
          <BookOpen className="h-5 w-5 text-[#704c24]" aria-hidden="true" />
          <div>
            <h2 id={titleId} className="text-xs font-black text-[#241c17] sm:text-sm">
              {isKo ? '엘윈 Three.js 3D VR 도서관' : 'Elwin Three.js 3D VR Library'}
            </h2>
            <p className="text-[10px] text-[#574b42]">
              {stage === 'lobby'
                ? isKo
                  ? '좌·우 서재를 선택해 40권의 책을 탐색하세요'
                  : 'Select Left (Novel) or Right (Webtoon) Shelf'
                : stage === 'shelf'
                  ? isKo
                    ? `${shelfKind === 'novel' ? '웹소설' : '웹툰'} 서재 · ${slideStart + 1}~${slideStart + 10}권 (총 40권)`
                    : `${shelfKind === 'novel' ? 'Novel' : 'Webtoon'} Shelf · Books ${slideStart + 1}–${slideStart + 10} / 40`
                  : `${isKo ? selectedEpMeta.titleKo : selectedEpMeta.titleEn} (${spreadIndex + 1}/${totalSpreads})`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="library-vr-toggle"
            aria-pressed={vrMode}
            onClick={handleToggleVr}
            className={`flex min-h-[44px] items-center gap-1 rounded-sm border px-2.5 text-[11px] font-black ${
              vrMode
                ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                : 'border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] hover:bg-[#e9dfc9]'
            }`}
          >
            <Glasses className="h-4 w-4" aria-hidden="true" />
            <span>{vrMode ? (isKo ? 'VR 고정 ON' : 'VR LOCK ON') : 'VR'}</span>
          </button>
          <button
            type="button"
            data-testid="library-close-btn"
            aria-label={isKo ? '도서관 닫기' : 'Close Library'}
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] hover:bg-[#e9dfc9]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="relative flex-1 overflow-hidden">
        {stage !== 'reading' ? (
          <React.Fragment key="three-library-view">
            {/* Three.js Canvas Layer */}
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
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#faf7f0] via-[#f5eee3] to-[#e9dfc9]" />
            )}

            {/* Lobby Overlay: ONLY Left Shelf & Right Shelf */}
            {stage === 'lobby' && (
              <div className="relative z-10 flex h-full items-center justify-center p-4">
                <div className="grid w-full max-w-2xl grid-cols-2 gap-4 sm:gap-8">
                  <button
                    type="button"
                    data-testid="library-shelf-novel"
                    onClick={() => {
                      setShelfKind('novel');
                      setSlideStart(0);
                      setSelectedEp(1);
                      setStage('shelf');
                    }}
                    className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-sm border-2 border-[#9c7432] bg-[#faf7f0]/95 p-4 text-center shadow-xl transition hover:border-[#2563eb] hover:bg-[#f5eee3]"
                  >
                    <BookOpen className="h-10 w-10 text-[#1d4ed8]" aria-hidden="true" />
                    <span className="text-sm font-black text-[#241c17] sm:text-base">
                      {isKo ? '좌측 서재 · 웹소설' : 'Left Shelf · Web Novel'}
                    </span>
                    <span className="text-[11px] text-[#574b42]">
                      {isKo ? '총 40권 (1~40화) 전권 소장' : '40 Hardcover Volumes (EP 1–40)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="library-shelf-webtoon"
                    onClick={() => {
                      setShelfKind('webtoon');
                      setSlideStart(0);
                      setSelectedEp(1);
                      setStage('shelf');
                    }}
                    className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-sm border-2 border-[#9c7432] bg-[#faf7f0]/95 p-4 text-center shadow-xl transition hover:border-[#a12f35] hover:bg-[#f5eee3]"
                  >
                    <Eye className="h-10 w-10 text-[#a12f35]" aria-hidden="true" />
                    <span className="text-sm font-black text-[#241c17] sm:text-base">
                      {isKo ? '우측 서재 · 웹툰' : 'Right Shelf · Webtoon'}
                    </span>
                    <span className="text-[11px] text-[#574b42]">
                      {isKo ? '총 40권 (1~40화) 컬러 화보집' : '40 Color Comic Volumes (EP 1–40)'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Bookshelf Overlay: 10 Books at a Time + Left/Right Slide across 40 Books */}
            {stage === 'shelf' && (
              <div className="pointer-events-none relative z-10 flex h-full flex-col justify-end p-3 sm:p-4">
                <div className="pointer-events-auto rounded-sm border-2 border-[#9c7432] bg-[#faf7f0]/96 p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid="library-slide-prev"
                      disabled={slideStart === 0}
                      onClick={() => setSlideStart((s) => Math.max(0, s - 10))}
                      className="flex min-h-[44px] items-center gap-1 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-3 text-xs font-black text-[#241c17] hover:bg-[#e9dfc9] disabled:opacity-45"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span>{isKo ? '이전 10권' : 'Prev 10'}</span>
                    </button>

                    <div className="text-center text-xs font-black tabular-nums text-[#704c24]">
                      {isKo
                        ? `${slideStart + 1}권 ~ ${slideStart + 10}권 / 총 40권 (좌우 슬라이드)`
                        : `Books ${slideStart + 1}–${slideStart + 10} of 40`}
                    </div>

                    <button
                      type="button"
                      data-testid="library-slide-next"
                      disabled={slideStart >= 30}
                      onClick={() => setSlideStart((s) => Math.min(30, s + 10))}
                      className="flex min-h-[44px] items-center gap-1 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-3 text-xs font-black text-[#241c17] hover:bg-[#e9dfc9] disabled:opacity-45"
                    >
                      <span>{isKo ? '다음 10권' : 'Next 10'}</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* 10 Visible Books Grid */}
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {visibleTenBooks.map((b) => (
                      <button
                        key={b.ep}
                        type="button"
                        data-testid={`library-book-btn-${b.ep}`}
                        onClick={() => openBookWithAnimation(b.ep)}
                        onMouseEnter={() => setSelectedEp(b.ep)}
                        className={`flex min-h-[54px] flex-col justify-center rounded-sm border px-2 py-1.5 text-left transition ${
                          selectedEp === b.ep
                            ? 'border-[#9c7432] bg-[#efe3ce] text-[#241c17]'
                            : 'border-[#cfc3b5] bg-[#f5eee3] text-[#241c17] hover:border-[#9c7432]'
                        }`}
                      >
                        <span className="text-[10px] font-black text-[#704c24]">
                          EP {String(b.ep).padStart(2, '0')}
                        </span>
                        <span className="truncate text-[11px] font-bold">
                          {isKo ? b.titleKo : b.titleEn}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Opening Animation Caption */}
            {stage === 'opening' && (
              <div className="pointer-events-none relative z-10 flex h-full items-end justify-center pb-10">
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-sm border-2 border-[#9c7432] bg-[#faf7f0]/96 px-5 py-2.5 text-xs font-black text-[#704c24] shadow-lg"
                >
                  {isKo ? '책을 꺼내어 펼치는 중...' : 'Pulling book from shelf & opening...'}
                </div>
              </div>
            )}
          </React.Fragment>
        ) : (
          /* Two-Page Open Book Reader (Left/Right Click Turn, Wheel/Pinch Zoom, VR View-Lock) */
          <div
            key="book-reader-view"
            data-testid="library-book-reader"
            className="relative z-20 flex h-full flex-col items-center justify-between bg-[#e9dfc9] p-2 sm:p-4"
            onWheel={(e) => {
              e.preventDefault();
              setZoom((z) => Math.max(0.8, Math.min(2.6, Number((z + (e.deltaY < 0 ? 0.12 : -0.12)).toFixed(2)))));
            }}
            onPointerMove={(e) => {
              if (!vrMode) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const nx = (e.clientX - rect.left) / rect.width - 0.5;
              const ny = (e.clientY - rect.top) / rect.height - 0.5;
              setVrTilt({ rx: -ny * 10, ry: nx * 14 });
            }}
            onTouchStart={(e) => {
              if (e.touches.length === 2) {
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                pinchStartDistRef.current = Math.hypot(dx, dy);
              }
            }}
            onTouchMove={(e) => {
              if (e.touches.length === 2 && pinchStartDistRef.current) {
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                const d = Math.hypot(dx, dy);
                const scale = d / pinchStartDistRef.current;
                pinchStartDistRef.current = d;
                setZoom((z) => Math.max(0.8, Math.min(2.6, Number((z * scale).toFixed(2)))));
              }
            }}
            onTouchEnd={() => {
              pinchStartDistRef.current = null;
            }}
            onTouchCancel={() => {
              pinchStartDistRef.current = null;
            }}
          >
            {/* Controls Bar */}
            <div className="flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-3 py-1.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(2))))}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] hover:bg-[#e9dfc9]"
                  aria-label={isKo ? '축소' : 'Zoom Out'}
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span data-testid="library-zoom-val" className="min-w-[46px] text-center text-xs font-black tabular-nums text-[#704c24]">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.2).toFixed(2))))}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm border border-[#cfc3b5] bg-[#faf7f0] text-[#241c17] hover:bg-[#e9dfc9]"
                  aria-label={isKo ? '확대' : 'Zoom In'}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
                {vrMode && (
                  <button
                    type="button"
                    onClick={() => {
                      vrBaselineRef.current = null;
                      setVrTilt({ rx: 0, ry: 0 });
                    }}
                    className="flex min-h-[44px] items-center gap-1 rounded-sm border border-[#365f4d] bg-[#e6efe8] px-2.5 text-[11px] font-bold text-[#2f5846]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isKo ? '시야 재정렬' : 'Recenter'}</span>
                  </button>
                )}
              </div>

              <div className="text-[11px] font-bold text-[#574b42]">
                {isKo
                  ? '좌우 터치: 페이지 넘기기 · 핀치/휠: 확대'
                  : 'Tap Left/Right: Turn Page · Pinch/Wheel: Zoom'}
              </div>
            </div>

            {/* Open Book Two-Page Spread */}
            <div className="flex flex-1 w-full max-w-4xl items-center justify-center overflow-auto py-2">
              <div
                className="relative grid w-full max-w-3xl grid-cols-1 gap-0.5 border-4 border-[#5c3a21] bg-[#d6c5a3] text-[#1c1611] shadow-2xl transition-transform duration-150 sm:grid-cols-2"
                style={{
                  transform: `perspective(1100px) rotateX(${vrTilt.rx}deg) rotateY(${vrTilt.ry}deg) scale(${zoom})`,
                  transformOrigin: 'center center',
                }}
              >
                {/* Left Page (click to previous page) */}
                <button
                  type="button"
                  data-testid="library-page-prev"
                  aria-label={isKo ? '이전 페이지' : 'Previous page'}
                  onClick={() => setSpreadIndex((p) => Math.max(0, p - 1))}
                  className="flex h-[240px] sm:h-[420px] flex-col justify-between border-r border-[#b09d78] bg-[#f5ecd9] p-3 sm:p-4 text-left hover:bg-[#faf3e4]"
                >
                  <div className="text-[10px] font-bold text-[#786549]">
                    {isKo ? selectedEpMeta.titleKo : selectedEpMeta.titleEn}
                  </div>
                  <div
                    className={`my-2 flex-1 text-xs leading-relaxed ${
                      shelfKind === 'webtoon'
                        ? 'flex min-h-0 items-center justify-center overflow-hidden'
                        : 'overflow-y-auto'
                    }`}
                  >
                    {loadingContent ? (
                      <p className="text-[#6b5a3e]">{isKo ? '불러오는 중...' : 'Loading...'}</p>
                    ) : shelfKind === 'novel' ? (
                      <p className="whitespace-pre-line">{novelPages[spreadIndex * 2] || ''}</p>
                    ) : webtoonPanels[spreadIndex * 2] ? (
                      <img
                        src={webtoonPanels[spreadIndex * 2]}
                        alt={isKo ? `${selectedEp}화 웹툰 패널` : `EP ${selectedEp} Panel`}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <p className="text-[#6b5a3e]">{isKo ? '끝 페이지입니다.' : 'End of episode.'}</p>
                    )}
                  </div>
                  <div className="text-[10px] font-black text-[#786549]">
                    ◀ p.{spreadIndex * 2 + 1}
                  </div>
                </button>

                {/* Right Page (click to next page) */}
                <button
                  type="button"
                  data-testid="library-page-next"
                  aria-label={isKo ? '다음 페이지' : 'Next page'}
                  onClick={() => setSpreadIndex((p) => Math.min(totalSpreads - 1, p + 1))}
                  className="flex h-[240px] sm:h-[420px] flex-col justify-between bg-[#efe3cb] p-3 sm:p-4 text-left hover:bg-[#f7eedc]"
                >
                  <div className="text-right text-[10px] font-bold text-[#786549]">
                    {shelfKind === 'novel' ? 'NOVEL' : 'WEBTOON'} · EP.{selectedEp}
                  </div>
                  <div
                    className={`my-2 flex-1 text-xs leading-relaxed ${
                      shelfKind === 'webtoon'
                        ? 'flex min-h-0 items-center justify-center overflow-hidden'
                        : 'overflow-y-auto'
                    }`}
                  >
                    {loadingContent ? (
                      <p className="text-[#6b5a3e]">{isKo ? '불러오는 중...' : 'Loading...'}</p>
                    ) : shelfKind === 'novel' ? (
                      <p className="whitespace-pre-line">
                        {novelPages[spreadIndex * 2 + 1] || (isKo ? '— 회차 끝 —' : '— End of Chapter —')}
                      </p>
                    ) : webtoonPanels[spreadIndex * 2 + 1] ? (
                      <img
                        src={webtoonPanels[spreadIndex * 2 + 1]}
                        alt={isKo ? `${selectedEp}화 웹툰 패널` : `EP ${selectedEp} Panel`}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <p className="text-[#6b5a3e]">{isKo ? '— 회차 끝 —' : '— End of Episode —'}</p>
                    )}
                  </div>
                  <div className="text-right text-[10px] font-black text-[#786549]">
                    p.{spreadIndex * 2 + 2} ▶
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
