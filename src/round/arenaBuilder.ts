import * as THREE from 'three';
import {
  createBannerTexture,
  createGlowSpriteTexture,
  createMarbleArenaTextures,
  createStoneWallTextures,
} from './textures';

export const ARENA_RADIUS = 7.2;

export interface RedCourtArena {
  group: THREE.Group;
  dangerRingMesh: THREE.Mesh;
  dangerRingMat: THREE.MeshStandardMaterial;
  runeVents: THREE.MeshStandardMaterial[];
  brazierFlames: THREE.Object3D[];
  chandeliers: THREE.Group[];
  banners: THREE.Mesh[];
  bokehOrbs: THREE.Mesh[];
  update: (time: number, dangerLevel: number) => void;
}

/**
 * Builds an architecturally rich, multi-tiered 3D Red Court Royal Colosseum arena
 * inspired directly by SNSHero's floor_colosseum.webp and red_palace_facade.png:
 * - Carved masonry arena deck with 3D beveled stone coping blocks & raised gilded ribs
 * - Subterranean glowing mana-rune vents embedded into the drum wall
 * - 8 perimeter wrought-iron fire braziers on stone plinths
 * - Gothic arched colonnade, Red Palace ruby-domed spires, waving crimson banners,
 *   multi-tier palace chandeliers, and macro circular bokeh ember orbs.
 */
export function buildRedCourtArena(scene: THREE.Scene): RedCourtArena {
  const group = new THREE.Group();
  const marbleTex = createMarbleArenaTextures();
  const stoneTex = createStoneWallTextures();
  const bannerTex = createBannerTexture();
  const glowTex = createGlowSpriteTexture();

  // Shared PBR architectural materials
  const antiqueGoldMat = new THREE.MeshStandardMaterial({
    color: '#d49d3a',
    metalness: 0.86,
    roughness: 0.28,
  });
  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: '#3c2b22',
    metalness: 0.78,
    roughness: 0.36,
  });
  const carvedStoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.06,
    roughnessMap: stoneTex.roughnessMap,
    roughness: 0.82,
    metalness: 0.08,
  });
  const palaceCreamStoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.05,
    color: '#6e4c52',
    roughness: 0.82,
    metalness: 0.08,
  });
  const rubyRoofMat = new THREE.MeshStandardMaterial({
    color: '#9e1c2c',
    metalness: 0.24,
    roughness: 0.42,
  });

  // -------------------------------------------------------------------------
  // 1. Main Circular Carved Masonry Arena Deck (zero glare washout!)
  // -------------------------------------------------------------------------
  const deckGeo = new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS + 0.3, 0.92, 72, 1, false);
  const deckTopMat = new THREE.MeshStandardMaterial({
    map: marbleTex.map,
    roughnessMap: marbleTex.roughnessMap,
    bumpMap: marbleTex.bumpMap,
    bumpScale: 0.065,
    emissive: new THREE.Color('#ff5220'),
    emissiveMap: marbleTex.emissiveMap,
    emissiveIntensity: 0.38,
    metalness: 0.14,
    roughness: 0.78,
  });
  const deckSideMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.05,
    color: '#4e272f',
    metalness: 0.18,
    roughness: 0.72,
  });
  const deckMesh = new THREE.Mesh(deckGeo, [deckSideMat, deckTopMat, deckSideMat]);
  deckMesh.position.y = -0.46;
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = true;
  group.add(deckMesh);

  // Real 3D Raised Brass/Gold Inlay Ribs embedded flush on the arena deck
  const ribRadii = [1.26, 3.22, 4.32, 6.26];
  for (const r of ribRadii) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.032, 10, 72), antiqueGoldMat);
    rib.rotation.x = Math.PI / 2;
    rib.scale.set(1, 1, 0.45);
    rib.position.y = 0.008;
    rib.receiveShadow = true;
    group.add(rib);
  }

  // Ornate gilded bevel rim + 24 Sculpted Carved Stone Perimeter Coping Blocks
  const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(ARENA_RADIUS + 0.05, 0.14, 14, 84), antiqueGoldMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = -0.04;
  rimMesh.receiveShadow = true;
  group.add(rimMesh);

  const copingCount = 24;
  for (let i = 0; i < copingCount; i++) {
    const a = (i / copingCount) * Math.PI * 2;
    const bx = Math.cos(a) * (ARENA_RADIUS + 0.16);
    const bz = Math.sin(a) * (ARENA_RADIUS + 0.16);
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.24, 0.36), carvedStoneMat);
    block.position.set(bx, -0.14, bz);
    block.rotation.y = -a + Math.PI / 2;
    block.receiveShadow = true;
    block.castShadow = true;
    group.add(block);

    // Brass stud rivet between stone coping slabs
    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), antiqueGoldMat);
    stud.position.set(
      Math.cos(a + Math.PI / copingCount) * (ARENA_RADIUS + 0.26),
      -0.06,
      Math.sin(a + Math.PI / copingCount) * (ARENA_RADIUS + 0.26)
    );
    group.add(stud);
  }

  // Lower sculpted stone pedestal drum + 8 Gothic Buttresses + Subterranean Mana-Rune Vents
  const baseDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(ARENA_RADIUS - 0.12, ARENA_RADIUS - 1.65, 4.6, 32),
    carvedStoneMat
  );
  baseDrum.position.y = -3.2;
  group.add(baseDrum);

  const runeVents: THREE.MeshStandardMaterial[] = [];
  const brazierFlames: THREE.Object3D[] = [];
  const bokehOrbs: THREE.Mesh[] = [];

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const buttressGroup = new THREE.Group();
    buttressGroup.rotation.y = -a;

    // Massive gothic stone corbel buttress
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6, 0.92), carvedStoneMat);
    corbel.position.set(ARENA_RADIUS - 0.15, -2.1, 0);
    corbel.rotation.z = -0.22;
    buttressGroup.add(corbel);

    // Gilded bracket trim on buttress
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.98), antiqueGoldMat);
    trim.position.set(ARENA_RADIUS + 0.08, -0.58, 0);
    buttressGroup.add(trim);

    // Glowing Subterranean Mana-Rune Vent embedded in drum wall (SNSHero Red Court lore!)
    const ventMat = new THREE.MeshStandardMaterial({
      color: '#ff6b2a',
      emissive: new THREE.Color('#ff4818'),
      emissiveIntensity: 1.4,
      roughness: 0.3,
    });
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.36), ventMat);
    vent.position.set(ARENA_RADIUS + 0.04, -1.25, 0);
    buttressGroup.add(vent);
    runeVents.push(ventMat);

    // Perimeter Wrought-Iron & Gold Brazier mounted cleanly outside playable edge
    const bGroup = new THREE.Group();
    bGroup.position.set(ARENA_RADIUS + 0.88, -0.45, 0);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.9, 8), carvedStoneMat);
    plinth.position.y = -0.35;
    bGroup.add(plinth);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.22, 0.42, 10), darkBronzeMat);
    bowl.position.y = 0.24;
    bGroup.add(bowl);

    const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 8, 16), antiqueGoldMat);
    bowlRim.rotation.x = Math.PI / 2;
    bowlRim.position.y = 0.44;
    bGroup.add(bowlRim);

    // Sculpted Medieval Fire Brazier: Glowing Coal Bed + Iron Cage Ribs + Billowing Multi-Tongue Additive Flames!
    const coals = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshBasicMaterial({ color: '#ff5c10' })
    );
    coals.position.y = 0.34;
    bGroup.add(coals);

    // 4 Wrought-Iron Basket Ribs curving up around the brazier flames
    for (let ribIdx = 0; ribIdx < 4; ribIdx++) {
      const ra = (ribIdx / 4) * Math.PI * 2;
      const cageRib = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.52, 0.055), darkBronzeMat);
      cageRib.position.set(Math.cos(ra) * 0.44, 0.56, Math.sin(ra) * 0.44);
      cageRib.rotation.z = -Math.cos(ra) * 0.25;
      cageRib.rotation.x = Math.sin(ra) * 0.25;
      bGroup.add(cageRib);
    }

    const flameCluster = new THREE.Group();
    flameCluster.position.y = 0.42;
    const tongueSpecs = [
      { x: 0, z: 0, h: 0.78, r: 0.2, col: '#ff6a14', op: 0.84, tiltX: 0.12, tiltZ: 0.08 },
      { x: 0.14, z: 0.08, h: 0.62, r: 0.15, col: '#ff4400', op: 0.76, tiltX: -0.22, tiltZ: -0.18 },
      { x: -0.13, z: -0.09, h: 0.66, r: 0.16, col: '#ff8a20', op: 0.8, tiltX: 0.2, tiltZ: 0.22 },
      { x: -0.08, z: 0.13, h: 0.52, r: 0.13, col: '#ffd452', op: 0.9, tiltX: -0.14, tiltZ: 0.15 },
      { x: 0.08, z: -0.12, h: 0.48, r: 0.12, col: '#ffe885', op: 0.92, tiltX: 0.16, tiltZ: -0.14 },
    ];
    for (const ts of tongueSpecs) {
      const fGeo = new THREE.ConeGeometry(ts.r, ts.h, 6, 4);
      fGeo.translate(0, ts.h * 0.5, 0);
      const pos = fGeo.attributes.position;
      for (let vi = 0; vi < pos.count; vi++) {
        const yy = pos.getY(vi) / ts.h;
        pos.setX(vi, pos.getX(vi) + Math.sin(yy * Math.PI * 1.4) * 0.1 * yy);
      }
      fGeo.computeVertexNormals();
      const tongue = new THREE.Mesh(
        fGeo,
        new THREE.MeshBasicMaterial({
          color: ts.col,
          transparent: true,
          opacity: ts.op,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      tongue.position.set(ts.x, 0, ts.z);
      tongue.rotation.set(ts.tiltX, 0, ts.tiltZ);
      flameCluster.add(tongue);
    }
    const flameSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#ff9632',
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    flameSprite.scale.set(1.5, 1.7, 1);
    flameSprite.position.y = 0.45;
    flameCluster.add(flameSprite);

    bGroup.add(flameCluster);
    brazierFlames.push(flameCluster);

    buttressGroup.add(bGroup);
    group.add(buttressGroup);
  }

  // Dynamic glowing danger rim (pulses intensely when a fighter nears ring-out edge)
  const dangerRingGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.52, ARENA_RADIUS - 0.06, 72);
  const dangerRingMat = new THREE.MeshStandardMaterial({
    color: '#ff3b24',
    emissive: new THREE.Color('#ff2e14'),
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dangerRingMesh = new THREE.Mesh(dangerRingGeo, dangerRingMat);
  dangerRingMesh.rotation.x = -Math.PI / 2;
  dangerRingMesh.position.y = 0.015;
  group.add(dangerRingMesh);

  // -------------------------------------------------------------------------
  // 2. Grand Red Court Gothic Colonnade & Pointed Arches (R = 15.8)
  // -------------------------------------------------------------------------
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.78,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const stainedGlassMat = new THREE.MeshBasicMaterial({
    color: '#ff6e3a',
    transparent: true,
    opacity: 0.58,
  });

  const banners: THREE.Mesh[] = [];
  const pillarCount = 12;
  const colonnadeR = 15.8;

  for (let i = 0; i < pillarCount; i++) {
    const ang = (i / pillarCount) * Math.PI * 2 + 0.16;
    const px = Math.cos(ang) * colonnadeR;
    const pz = Math.sin(ang) * colonnadeR;

    const pGroup = new THREE.Group();
    pGroup.position.set(px, 0, pz);
    pGroup.lookAt(0, 0, 0);

    // Sculpted Octagonal Gothic Stone Pedestal & Ribbed Column
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.28, 3.2, 8), carvedStoneMat);
    ped.position.y = -2.2;
    pGroup.add(ped);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 13.5, 10), carvedStoneMat);
    col.position.y = 5.4;
    pGroup.add(col);

    // Gilded Gothic Band Mouldings & Capital
    const bandLow = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.11, 10, 18), antiqueGoldMat);
    bandLow.rotation.x = Math.PI / 2;
    bandLow.position.y = 0.9;
    pGroup.add(bandLow);

    const bandMid = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.09, 10, 18), antiqueGoldMat);
    bandMid.rotation.x = Math.PI / 2;
    bandMid.position.y = 5.6;
    pGroup.add(bandMid);

    const capital = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 0.75, 0.95, 8), antiqueGoldMat);
    capital.position.y = 11.9;
    pGroup.add(capital);

    // Gothic Arch Span connecting adjacent columns
    const archSpan = new THREE.Mesh(
      new THREE.TorusGeometry(4.1, 0.42, 8, 22, Math.PI),
      carvedStoneMat
    );
    archSpan.position.set(4.1, 8.6, 0);
    pGroup.add(archSpan);

    // Glowing Crimson Rose Window Medallion perched above the arch
    const roseWindow = new THREE.Mesh(new THREE.CircleGeometry(1.15, 16), stainedGlassMat);
    roseWindow.position.set(4.1, 11.4, -0.4);
    pGroup.add(roseWindow);

    const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.11, 8, 20), antiqueGoldMat);
    roseFrame.position.set(4.1, 11.4, -0.35);
    pGroup.add(roseFrame);

    // Curved Sculpted Velvet Banner with golden spear bar
    const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 8), antiqueGoldMat);
    spear.rotation.z = Math.PI / 2;
    spear.position.set(0, 7.9, 1.05);
    pGroup.add(spear);

    const bannerGeo = new THREE.PlaneGeometry(1.85, 5.6, 6, 12);
    // Subtle graceful S-curve drape in vertices
    const bPos = bannerGeo.attributes.position;
    for (let v = 0; v < bPos.count; v++) {
      const y = bPos.getY(v);
      const t = (2.8 - y) / 5.6;
      bPos.setZ(v, Math.sin(t * Math.PI * 1.6) * 0.16);
    }
    bannerGeo.computeVertexNormals();
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(0, 5.1, 1.04);
    pGroup.add(banner);
    banners.push(banner);

    group.add(pGroup);
  }

  // -------------------------------------------------------------------------
  // 3. Outer Red Palace Ruby-Domed Spires (inspired directly by red_palace_facade.png!)
  // -------------------------------------------------------------------------
  // Outer Red Palace Ruby-Domed Spires positioned so pointed ruby roofs & gold finials frame the skyline!
  const spireSpecs = [
    { x: -15.5, z: -20.5, scale: 0.88, y: -4.2 },
    { x: -7.2, z: -22.5, scale: 1.0, y: -3.5 },
    { x: 0.0, z: -24.0, scale: 1.12, y: -2.8 },
    { x: 7.4, z: -22.2, scale: 1.0, y: -3.5 },
    { x: 15.5, z: -20.2, scale: 0.88, y: -4.2 },
  ];

  const windowGlowMat = new THREE.MeshBasicMaterial({ color: '#ffcf70' });

  for (const sp of spireSpecs) {
    const tower = new THREE.Group();
    tower.position.set(sp.x, sp.y, sp.z);
    tower.scale.setScalar(sp.scale);

    // Cream-stone castle turret body
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.9, 9.5, 8), palaceCreamStoneMat);
    body.position.y = 4.5;
    tower.add(body);

    // Crenellated gold-trimmed cornice
    const cornice = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.75, 0.65, 8), antiqueGoldMat);
    cornice.position.y = 9.4;
    tower.add(cornice);

    // Iconic Faceted Ruby-Red Pyramidal Roof & Golden Spire Finial (red_palace_facade.png signature!)
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5.2, 8), rubyRoofMat);
    roof.position.y = 12.3;
    tower.add(roof);

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.6, 6), antiqueGoldMat);
    finial.position.y = 15.5;
    tower.add(finial);

    // Warm glowing arched palace windows (create rich circular bokeh lights!)
    for (let w = -1; w <= 1; w++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.25, 0.25), windowGlowMat);
      win.position.set(w * 0.85, 6.4, 1.72);
      tower.add(win);
    }

    group.add(tower);
  }

  // -------------------------------------------------------------------------
  // 4. Ornate Multi-Tier Palace Chandeliers (Upper Background Macro Bokeh!)
  // -------------------------------------------------------------------------
  const chandeliers: THREE.Group[] = [];
  const chandelierSpots = [
    { x: -9.8, y: 4.5, z: -11.5, scale: 1.05 },
    { x: 0.0, y: 5.2, z: -13.8, scale: 1.25 },
    { x: 9.8, y: 4.5, z: -11.5, scale: 1.05 },
    { x: -13.2, y: 4.0, z: -3.5, scale: 0.95 },
    { x: 13.2, y: 4.0, z: -3.5, scale: 0.95 },
  ];

  const candleBodyMat = new THREE.MeshStandardMaterial({ color: '#f5e8d4', roughness: 0.65 });
  const candleFlameMat = new THREE.MeshBasicMaterial({ color: '#ffe08a' });

  for (const spot of chandelierSpots) {
    const ch = new THREE.Group();
    ch.position.set(spot.x, spot.y, spot.z);
    ch.scale.setScalar(spot.scale);

    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 9, 8), darkBronzeMat);
    chain.position.y = 4.5;
    ch.add(chain);

    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.09, 10, 28), antiqueGoldMat);
    ringOuter.rotation.x = Math.PI / 2;
    ch.add(ringOuter);

    const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.065, 8, 20), darkBronzeMat);
    ringInner.rotation.x = Math.PI / 2;
    ringInner.position.y = 0.55;
    ch.add(ringInner);

    for (let c = 0; c < 8; c++) {
      const ca = (c / 8) * Math.PI * 2;
      const cx = Math.cos(ca) * 1.75;
      const cz = Math.sin(ca) * 1.75;

      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.42, 8), candleBodyMat);
      candle.position.set(cx, 0.25, cz);
      ch.add(candle);

      const glowBall = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 10), candleFlameMat);
      glowBall.position.set(cx, 0.62, cz);
      ch.add(glowBall);
      bokehOrbs.push(glowBall);
    }

    group.add(ch);
    chandeliers.push(ch);
  }

  // -------------------------------------------------------------------------
  // 5. Floating Warm/Crimson/Ice Macro Bokeh Light Orbs (Near + Far Depth)
  // -------------------------------------------------------------------------
  const orbColors = ['#ffc866', '#ff8238', '#ff4757', '#ffe6a3', '#ff9f48', '#68dcff'];
  for (let i = 0; i < 46; i++) {
    const ang = (i / 46) * Math.PI * 1.65 - Math.PI * 1.32;
    const dist = 12.5 + (i % 6) * 3.1;
    const y = -0.8 + ((i * 7) % 12) * 0.85;
    const rad = 0.14 + (i % 4) * 0.08;
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(rad, 10, 10),
      new THREE.MeshBasicMaterial({ color: orbColors[i % orbColors.length] })
    );
    orb.position.set(Math.cos(ang) * dist, y, Math.sin(ang) * dist);
    orb.userData = { baseY: y, phase: i * 0.71, speed: 0.65 + (i % 4) * 0.24 };
    group.add(orb);
    bokehOrbs.push(orb);
  }

  // Subtle foreground edge bokeh embers near camera for authentic macro lens depth
  const fgSpots = [
    { x: -6.2, y: 1.5, z: 9.8 },
    { x: 6.4, y: 1.7, z: 9.6 },
    { x: -4.8, y: 0.35, z: 10.6 },
    { x: 5.0, y: 0.45, z: 10.4 },
  ];
  for (let i = 0; i < fgSpots.length; i++) {
    const s = fgSpots[i];
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 10, 10),
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#ffc464' : '#ff7248',
        transparent: true,
        opacity: 0.72,
      })
    );
    orb.position.set(s.x, s.y, s.z);
    orb.userData = { baseY: s.y, phase: i * 1.7, speed: 1.05 };
    group.add(orb);
    bokehOrbs.push(orb);
  }

  // Crimson abyss atmospheric glow beneath the arena
  const abyssSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#a8142a',
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  abyssSprite.scale.set(36, 36, 1);
  abyssSprite.position.set(0, -5.4, -2);
  group.add(abyssSprite);

  // -------------------------------------------------------------------------
  // 6. Studio 3-Point Dramatic Lighting (Grazing Hero Key — ZERO Floor Glare!)
  // -------------------------------------------------------------------------
  const hemiLight = new THREE.HemisphereLight('#f6d8c0', '#240914', 0.65);
  scene.add(hemiLight);

  // Key Light placed at side-back-top 3/4 grazing angle so specular highlights sculpt
  // the characters & stone relief WITHOUT creating a blinding white hotspot on the floor!
  const keyLight = new THREE.DirectionalLight('#ffecd0', 2.25);
  keyLight.position.set(10.5, 13.0, -3.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 36;
  const d = 10.5;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  // Cool Heroic Front-Left Fill Light (illuminates faces, Kadan's steel & blue runes)
  const fillLight = new THREE.DirectionalLight('#7cc2ff', 1.15);
  fillLight.position.set(-9.5, 7.5, 8.5);
  scene.add(fillLight);

  // Warm Dramatic Crimson-Gold Rim Light (separates silhouettes sharply from gothic hall)
  const rimLight = new THREE.DirectionalLight('#ff6e38', 1.65);
  rimLight.position.set(-4.0, 9.5, -13.0);
  scene.add(rimLight);

  // Warm abyssal bounce light under arena
  const underLight = new THREE.PointLight('#d92438', 16, 22, 1.5);
  underLight.position.set(0, -2.6, 0);
  scene.add(underLight);

  scene.add(group);

  const update = (time: number, dangerLevel: number) => {
    const pulse = 0.5 + 0.5 * Math.sin(time * (4.2 + dangerLevel * 8));
    dangerRingMat.opacity = 0.14 + dangerLevel * 0.44 + pulse * 0.12 * dangerLevel;
    dangerRingMat.emissiveIntensity = 0.55 + dangerLevel * 2.2 + pulse * 0.7;

    // Pulse subterranean mana-rune vents along the arena wall
    for (let i = 0; i < runeVents.length; i++) {
      runeVents[i].emissiveIntensity = 0.9 + dangerLevel * 1.4 + 0.45 * Math.sin(time * 3.5 + i * 0.9);
    }

    // Flicker perimeter braziers
    for (let i = 0; i < brazierFlames.length; i++) {
      const f = brazierFlames[i];
      const flick = 0.85 + 0.25 * Math.sin(time * 10.5 + i * 2.1) + 0.1 * Math.cos(time * 17 + i);
      f.scale.set(0.92 + flick * 0.1, flick, 0.92 + flick * 0.1);
      f.rotation.y = time * 1.5 + i;
    }

    // Gentle sway on palace chandeliers
    for (let i = 0; i < chandeliers.length; i++) {
      chandeliers[i].rotation.z = Math.sin(time * 0.65 + i * 1.3) * 0.025;
      chandeliers[i].rotation.y = time * 0.07 * (i % 2 === 0 ? 1 : -1);
    }

    // Gentle banner flutter
    for (let i = 0; i < banners.length; i++) {
      banners[i].rotation.x = Math.sin(time * 1.6 + i * 0.8) * 0.045;
    }

    // Gentle drift on bokeh orbs
    for (let i = 0; i < bokehOrbs.length; i++) {
      const o = bokehOrbs[i];
      if (o.userData.baseY !== undefined) {
        o.position.y = o.userData.baseY + Math.sin(time * o.userData.speed + o.userData.phase) * 0.32;
      }
    }
  };

  return {
    group,
    dangerRingMesh,
    dangerRingMat,
    runeVents,
    brazierFlames,
    chandeliers,
    banners,
    bokehOrbs,
    update,
  };
}
