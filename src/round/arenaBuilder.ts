import * as THREE from 'three';
import {
  createBannerTexture,
  createGlowSpriteTexture,
  createMarbleArenaTextures,
} from './textures';

export const ARENA_RADIUS = 7.2;

export interface RedCourtArena {
  group: THREE.Group;
  dangerRingMesh: THREE.Mesh;
  dangerRingMat: THREE.MeshStandardMaterial;
  brazierFlames: THREE.Mesh[];
  chandeliers: THREE.Group[];
  banners: THREE.Mesh[];
  bokehOrbs: THREE.Mesh[];
  update: (time: number, dangerLevel: number) => void;
}

/**
 * Builds the 3D Red Court circular arena + deep gothic palace background
 * (pillars, banners, chandeliers, braziers, foreground bokeh silhouettes)
 * designed to showcase strong circular macro bokeh Depth of Field.
 */
export function buildRedCourtArena(scene: THREE.Scene): RedCourtArena {
  const group = new THREE.Group();
  const marbleTex = createMarbleArenaTextures();
  const bannerTex = createBannerTexture();
  const glowTex = createGlowSpriteTexture();

  // 1. Main Circular Marble Arena Deck
  const deckGeo = new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS + 0.45, 0.85, 72, 1, false);
  const deckTopMat = new THREE.MeshStandardMaterial({
    map: marbleTex.map,
    roughnessMap: marbleTex.roughnessMap,
    bumpMap: marbleTex.bumpMap,
    bumpScale: 0.03,
    emissive: new THREE.Color('#ff5522'),
    emissiveMap: marbleTex.emissiveMap,
    emissiveIntensity: 0.42,
    metalness: 0.22,
    roughness: 0.46,
  });
  const deckSideMat = new THREE.MeshStandardMaterial({
    color: '#2a1016',
    metalness: 0.55,
    roughness: 0.35,
  });
  const deckMesh = new THREE.Mesh(deckGeo, [deckSideMat, deckTopMat, deckSideMat]);
  deckMesh.position.y = -0.425;
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = true;
  group.add(deckMesh);

  // Ornate gilded bevel rim around the arena circumference
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#dfa842',
    metalness: 0.88,
    roughness: 0.22,
  });
  const rimGeo = new THREE.TorusGeometry(ARENA_RADIUS + 0.04, 0.14, 16, 84);
  const rimMesh = new THREE.Mesh(rimGeo, goldMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = -0.02;
  rimMesh.receiveShadow = true;
  group.add(rimMesh);

  // Lower sculpted stone pedestal descending into the crimson abyss
  const baseGeo = new THREE.CylinderGeometry(ARENA_RADIUS - 0.5, ARENA_RADIUS - 2.6, 5.5, 48);
  const baseMat = new THREE.MeshStandardMaterial({
    color: '#18090e',
    metalness: 0.35,
    roughness: 0.6,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = -3.6;
  group.add(baseMesh);

  // Dynamic glowing danger rim (pulses intensely when a fighter approaches ring-out edge)
  const dangerRingGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.55, ARENA_RADIUS - 0.05, 72);
  const dangerRingMat = new THREE.MeshStandardMaterial({
    color: '#ff3b28',
    emissive: new THREE.Color('#ff3018'),
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dangerRingMesh = new THREE.Mesh(dangerRingGeo, dangerRingMat);
  dangerRingMesh.rotation.x = -Math.PI / 2;
  dangerRingMesh.position.y = 0.015;
  group.add(dangerRingMesh);

  // 2. Red Court Deep Gothic Colonnade (Out-of-focus background ring at R = 15..26)
  const pillarMat = new THREE.MeshStandardMaterial({
    color: '#34111a',
    metalness: 0.22,
    roughness: 0.45,
  });
  const pillarCapMat = new THREE.MeshStandardMaterial({
    color: '#c99335',
    metalness: 0.82,
    roughness: 0.28,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.78,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const brazierFlames: THREE.Mesh[] = [];
  const banners: THREE.Mesh[] = [];
  const bokehOrbs: THREE.Mesh[] = [];

  const pillarCount = 12;
  const pillarRingR = 16.5;
  for (let i = 0; i < pillarCount; i++) {
    const ang = (i / pillarCount) * Math.PI * 2 + 0.22;
    const px = Math.cos(ang) * pillarRingR;
    const pz = Math.sin(ang) * pillarRingR;

    const pGroup = new THREE.Group();
    pGroup.position.set(px, 0, pz);
    pGroup.lookAt(0, 0, 0);

    // Fluted crimson marble column
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.86, 17, 14), pillarMat);
    col.position.y = 4.5;
    pGroup.add(col);

    // Gilded base & capital rings
    const capBottom = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.7, 16), pillarCapMat);
    capBottom.position.y = -3.8;
    pGroup.add(capBottom);

    const capMid = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.12, 10, 20), pillarCapMat);
    capMid.rotation.x = Math.PI / 2;
    capMid.position.y = 1.6;
    pGroup.add(capMid);

    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.85, 0.9, 16), pillarCapMat);
    capTop.position.y = 12.6;
    pGroup.add(capTop);

    // Hanging crimson velvet royal banner facing the arena
    const bannerGeo = new THREE.PlaneGeometry(1.75, 5.4, 4, 10);
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(0, 5.6, 0.98);
    pGroup.add(banner);
    banners.push(banner);

    // Iron-and-gold fire brazier mounted in front of alternate pillars
    if (i % 2 === 0) {
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.34, 0.65, 12),
        new THREE.MeshStandardMaterial({ color: '#241b1e', metalness: 0.78, roughness: 0.35 })
      );
      bowl.position.set(0, 0.85, 2.35);
      pGroup.add(bowl);

      const flameMat = new THREE.MeshBasicMaterial({
        color: '#ffaa38',
      });
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.15, 10), flameMat);
      flame.position.set(0, 1.55, 2.35);
      pGroup.add(flame);
      brazierFlames.push(flame);

      // Luminous warm bokeh orb around the brazier flame
      const orbMat = new THREE.MeshBasicMaterial({
        color: '#ff9632',
        transparent: true,
        opacity: 0.85,
      });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), orbMat);
      orb.position.set(0, 1.62, 2.35);
      pGroup.add(orb);
      bokehOrbs.push(orb);
    }

    group.add(pGroup);
  }

  // 3. Suspended Wrought-Iron & Gold Chandeliers with Luminous Candles (creates signature circular bokeh!)
  const chandeliers: THREE.Group[] = [];
  const chandelierSpots = [
    { x: -10.5, y: 3.8, z: -12.0, scale: 1.15 },
    { x: 0.0, y: 4.4, z: -14.5, scale: 1.3 },
    { x: 10.5, y: 3.8, z: -12.0, scale: 1.15 },
    { x: -13.5, y: 3.6, z: -4.0, scale: 1.05 },
    { x: 13.5, y: 3.6, z: -4.0, scale: 1.05 },
  ];

  const ironMat = new THREE.MeshStandardMaterial({ color: '#221a1e', metalness: 0.85, roughness: 0.32 });
  const candleBodyMat = new THREE.MeshStandardMaterial({ color: '#f7ead6', roughness: 0.6 });
  const candleFlameMat = new THREE.MeshBasicMaterial({ color: '#ffdf88' });

  for (const spot of chandelierSpots) {
    const ch = new THREE.Group();
    ch.position.set(spot.x, spot.y, spot.z);
    ch.scale.setScalar(spot.scale);

    // Hanging chain
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 8, 8), ironMat);
    chain.position.y = 4.2;
    ch.add(chain);

    // Double wrought-iron & gold rings
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.09, 10, 28), goldMat);
    ring.rotation.x = Math.PI / 2;
    ch.add(ring);

    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.06, 8, 20), ironMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.45;
    ch.add(innerRing);

    // 8 luminous candles around the chandelier ring
    for (let c = 0; c < 8; c++) {
      const ca = (c / 8) * Math.PI * 2;
      const cx = Math.cos(ca) * 1.7;
      const cz = Math.sin(ca) * 1.7;

      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.42, 8), candleBodyMat);
      candle.position.set(cx, 0.25, cz);
      ch.add(candle);

      const glowBall = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), candleFlameMat);
      glowBall.position.set(cx, 0.62, cz);
      ch.add(glowBall);
      bokehOrbs.push(glowBall);
    }

    group.add(ch);
    chandeliers.push(ch);
  }

  // 4. Distant Warm/Crimson/Ice Floating Bokeh Light Orbs (for lush macro bokeh depth circles)
  const orbColors = ['#ffbf5e', '#ff7b38', '#ff4757', '#ffe29a', '#ff9848', '#68d5ff'];
  for (let i = 0; i < 42; i++) {
    const ang = (i / 42) * Math.PI * 1.55 - Math.PI * 1.27; // Mostly behind & beside arena
    const dist = 13.5 + (i % 5) * 3.4;
    const y = -1.2 + ((i * 7) % 11) * 0.95;
    const rad = 0.16 + (i % 4) * 0.09;
    const col = orbColors[i % orbColors.length];
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(rad, 10, 10),
      new THREE.MeshBasicMaterial({ color: col })
    );
    orb.position.set(Math.cos(ang) * dist, y, Math.sin(ang) * dist);
    orb.userData = { baseY: y, phase: i * 0.73, speed: 0.7 + (i % 4) * 0.25 };
    group.add(orb);
    bokehOrbs.push(orb);
  }

  // 5. Foreground Out-of-Focus Candle Silhouettes near camera edges (macro depth framing!)
  const fgSpots = [
    { x: -6.8, y: 1.6, z: 10.6 },
    { x: 6.9, y: 1.8, z: 10.4 },
    { x: -5.4, y: 0.4, z: 11.4 },
    { x: 5.6, y: 0.5, z: 11.2 },
  ];
  for (let i = 0; i < fgSpots.length; i++) {
    const s = fgSpots[i];
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 10),
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#ffb85c' : '#ff6b45',
        transparent: true,
        opacity: 0.78,
      })
    );
    orb.position.set(s.x, s.y, s.z);
    orb.userData = { baseY: s.y, phase: i * 1.9, speed: 1.1 };
    group.add(orb);
    bokehOrbs.push(orb);
  }

  // 6. Subtle crimson abyss mist ring far below the arena
  const abyssSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#9c1428',
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  abyssSprite.scale.set(34, 34, 1);
  abyssSprite.position.set(0, -5.2, -3);
  group.add(abyssSprite);

  // 7. Three-Point Cinematic Lighting Setup (Key + Cool Fill + Warm Rim)
  const hemiLight = new THREE.HemisphereLight('#f0c8b0', '#1c060e', 0.52);
  scene.add(hemiLight);

  // Key Light: Warm golden palace spotlight casting crisp soft shadows
  const keyLight = new THREE.DirectionalLight('#ffebd2', 1.85);
  keyLight.position.set(7.5, 13.5, 8.0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 34;
  const d = 10.5;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  // Fill Light: Cool ice-blue/violet bounce light (brings out Kadan's steel & blue runes)
  const fillLight = new THREE.DirectionalLight('#5aaeff', 0.85);
  fillLight.position.set(-10, 6.5, 4);
  scene.add(fillLight);

  // Rim Light: Dramatic crimson-gold backlight (separates fighters cleanly from dark palace)
  const rimLight = new THREE.DirectionalLight('#ff6430', 1.45);
  rimLight.position.set(-2, 8.5, -12);
  scene.add(rimLight);

  // Subtle under-glow from the Red Court abyss
  const underLight = new THREE.PointLight('#d92438', 18, 22, 1.5);
  underLight.position.set(0, -2.5, 0);
  scene.add(underLight);

  scene.add(group);

  const update = (time: number, dangerLevel: number) => {
    // Pulse danger rim based on fighter proximity to arena edge
    const pulse = 0.5 + 0.5 * Math.sin(time * (4 + dangerLevel * 8));
    dangerRingMat.opacity = 0.16 + dangerLevel * 0.42 + pulse * 0.12 * dangerLevel;
    dangerRingMat.emissiveIntensity = 0.65 + dangerLevel * 2.4 + pulse * 0.8;

    // Flicker brazier flames
    for (let i = 0; i < brazierFlames.length; i++) {
      const f = brazierFlames[i];
      const flick = 0.88 + 0.22 * Math.sin(time * 9.5 + i * 2.3) + 0.1 * Math.cos(time * 16 + i);
      f.scale.set(0.9 + flick * 0.12, flick, 0.9 + flick * 0.12);
    }

    // Gentle sway on hanging chandeliers
    for (let i = 0; i < chandeliers.length; i++) {
      chandeliers[i].rotation.z = Math.sin(time * 0.65 + i * 1.4) * 0.03;
      chandeliers[i].rotation.y = time * 0.08 * (i % 2 === 0 ? 1 : -1);
    }

    // Gentle drift on floating bokeh orbs
    for (let i = 0; i < bokehOrbs.length; i++) {
      const o = bokehOrbs[i];
      if (o.userData.baseY !== undefined) {
        o.position.y = o.userData.baseY + Math.sin(time * o.userData.speed + o.userData.phase) * 0.35;
      }
    }
  };

  return {
    group,
    dangerRingMesh,
    dangerRingMat,
    brazierFlames,
    chandeliers,
    banners,
    bokehOrbs,
    update,
  };
}
