import * as THREE from 'three';
import {
  createAnimeFaceTexture,
  createContactShadowTexture,
  createKadanRuneTexture,
  createKadanShieldTexture,
  createKadanVestTextures,
  createScaleMailTextures,
  createScorchedCapeTextures,
} from './textures';

export type FighterAnimState =
  | 'idle'
  | 'move'
  | 'attack'
  | 'charge'
  | 'smash'
  | 'dodge'
  | 'ultimate'
  | 'hitstun'
  | 'ringout';

export interface WeaponTrail {
  mesh: THREE.Mesh;
  baseHistory: THREE.Vector3[];
  tipHistory: THREE.Vector3[];
  active: boolean;
  fade: number;
  maxSegments: number;
}

export interface FighterRig {
  id: 'kadan' | 'ignis';
  root: THREE.Group;
  bodyPivot: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  weaponPivot: THREE.Group;
  shieldPivot: THREE.Group | null;
  weaponBaseAnchor: THREE.Object3D;
  weaponTipAnchor: THREE.Object3D;
  clothSegments: THREE.Object3D[];
  flameMeshes: THREE.Mesh[];
  auraRing: THREE.Mesh;
  chargeRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
  auraLight: THREE.PointLight;
  flashMaterials: THREE.MeshStandardMaterial[];
  trail: WeaponTrail;
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

/**
 * Creates a smooth sculpted curved anime hair lock using a tapered Tube-like bent geometry.
 */
function createCurvedHairLock(
  length: number,
  radius: number,
  bend: number,
  mat: THREE.Material
): THREE.Mesh {
  const geo = new THREE.ConeGeometry(radius, length, 7, 5);
  geo.translate(0, length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = y / Math.max(0.001, length);
    const z = pos.getZ(i);
    // Graceful anime curve + slight flattening
    pos.setZ(i, z * 0.72 + bend * t * t);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds a dynamic 3D additive weapon ribbon trail mesh updated from blade base/tip anchors.
 */
function createWeaponTrail(colorHex: string, coreHex: string, maxSegments = 16): WeaponTrail {
  const vertexCount = (maxSegments + 1) * 2;
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const indices: number[] = [];

  for (let i = 0; i < maxSegments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);

  const cOuter = new THREE.Color(colorHex);
  const cCore = new THREE.Color(coreHex);
  for (let i = 0; i <= maxSegments; i++) {
    const alpha = Math.pow(1 - i / maxSegments, 1.45);
    const ci = i * 6;
    colors[ci] = cOuter.r * alpha * 0.65;
    colors[ci + 1] = cOuter.g * alpha * 0.65;
    colors[ci + 2] = cOuter.b * alpha * 0.65;
    colors[ci + 3] = cCore.r * alpha;
    colors[ci + 4] = cCore.g * alpha;
    colors[ci + 5] = cCore.b * alpha;
  }

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  const baseHistory: THREE.Vector3[] = [];
  const tipHistory: THREE.Vector3[] = [];
  for (let i = 0; i <= maxSegments; i++) {
    baseHistory.push(new THREE.Vector3());
    tipHistory.push(new THREE.Vector3());
  }

  return { mesh, baseHistory, tipHistory, active: false, fade: 0, maxSegments };
}

const _tmpBase = new THREE.Vector3();
const _tmpTip = new THREE.Vector3();

/**
 * Updates the 3D blade ribbon trail geometry each frame in world space.
 */
export function updateWeaponTrail(rig: FighterRig, emitting: boolean, dt: number): void {
  const tr = rig.trail;
  const mat = tr.mesh.material as THREE.MeshBasicMaterial;

  rig.weaponBaseAnchor.getWorldPosition(_tmpBase);
  rig.weaponTipAnchor.getWorldPosition(_tmpTip);

  if (emitting) {
    if (!tr.active) {
      // Seed entire ribbon cleanly at current blade to avoid streaking from old position
      for (let i = 0; i <= tr.maxSegments; i++) {
        tr.baseHistory[i].copy(_tmpBase);
        tr.tipHistory[i].copy(_tmpTip);
      }
      tr.active = true;
    } else {
      for (let i = tr.maxSegments; i > 0; i--) {
        tr.baseHistory[i].copy(tr.baseHistory[i - 1]);
        tr.tipHistory[i].copy(tr.tipHistory[i - 1]);
      }
      tr.baseHistory[0].copy(_tmpBase);
      tr.tipHistory[0].copy(_tmpTip);
    }
    tr.fade = 1.0;
  } else {
    tr.active = false;
    tr.fade = Math.max(0, tr.fade - dt * 6.5);
    if (tr.fade > 0.01) {
      for (let i = tr.maxSegments; i > 0; i--) {
        tr.baseHistory[i].lerp(tr.baseHistory[i - 1], Math.min(1, dt * 16));
        tr.tipHistory[i].lerp(tr.tipHistory[i - 1], Math.min(1, dt * 16));
      }
    }
  }

  mat.opacity = tr.fade * 0.92;
  tr.mesh.visible = tr.fade > 0.02;
  if (!tr.mesh.visible) return;

  const posAttr = tr.mesh.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= tr.maxSegments; i++) {
    const b = tr.baseHistory[i];
    const t = tr.tipHistory[i];
    posAttr.setXYZ(i * 2, b.x, b.y, b.z);
    posAttr.setXYZ(i * 2 + 1, t.x, t.y, t.z);
  }
  posAttr.needsUpdate = true;
}

function createCommonBase(
  id: 'kadan' | 'ignis',
  auraColor: string,
  chargeColor: string
) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shadowTex = createContactShadowTexture();
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 2.35),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 0.86, 40),
    new THREE.MeshBasicMaterial({
      color: auraColor,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.032;
  root.add(auraRing);

  const chargeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.24, 48),
    new THREE.MeshBasicMaterial({
      color: chargeColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  chargeRing.rotation.x = -Math.PI / 2;
  chargeRing.position.y = 0.04;
  root.add(chargeRing);

  const auraLight = new THREE.PointLight(auraColor, id === 'kadan' ? 1.35 : 1.9, 5.2, 2.0);
  auraLight.position.set(0, 0.72, 0.78);
  bodyPivot.add(auraLight);

  return { root, bodyPivot, contactShadow, auraRing, chargeRing, auraLight };
}

/**
 * Builds an anatomical sculpted torso using LatheGeometry (broad athletic shoulders tapering to waist).
 */
function createSculptedTorsoMesh(mat: THREE.Material, widthScale = 1.0): THREE.Mesh {
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.21 * widthScale, 0.04),
    new THREE.Vector2(0.22 * widthScale, 0.16),
    new THREE.Vector2(0.27 * widthScale, 0.32),
    new THREE.Vector2(0.32 * widthScale, 0.46),
    new THREE.Vector2(0.29 * widthScale, 0.56),
    new THREE.Vector2(0.14 * widthScale, 0.6),
    new THREE.Vector2(0.01, 0.61),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.12, 1.0, 0.78); // Broad heroic chest, sleek front-to-back profile
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds Kadan's high-detail sculpted 3D PBR model faithfully matching full-body 041_Kadan.webp:
 * - Painted anime face with ice-blue eyes & sculpted curved chestnut hair locks
 * - Multi-fold crimson tattered scarf with dual flowing notched ribbon tails
 * - Fitted stitched dark navy sleeveless vest with sculpted chest & athletic arms
 * - Dual crossed leather utility belts, silver buckles, hip pouches & riveted leather tassets
 * - Diamond steel kneepads, curved steel shin greaves over tall brown boots
 * - Forged diamond-section Runic Frost-Silver Greatsword + beveled Snowflake Heater Shield
 */
export function buildKadanModel(): FighterRig {
  const { root, bodyPivot, contactShadow, auraRing, chargeRing, auraLight } = createCommonBase(
    'kadan',
    '#4cd8ff',
    '#82f0ff'
  );
  // Heroic scale so fighters read with crisp presence on screen
  bodyPivot.scale.setScalar(1.15);

  const vestTex = createKadanVestTextures();
  const faceTex = createAnimeFaceTexture('kadan');

  const skinMat = new THREE.MeshStandardMaterial({ color: '#dfa884', roughness: 0.68, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.66, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#422316', roughness: 0.58, metalness: 0.1 });
  const hairHiMat = new THREE.MeshStandardMaterial({ color: '#613621', roughness: 0.5, metalness: 0.14 });
  const vestMat = new THREE.MeshStandardMaterial({
    map: vestTex.map,
    bumpMap: vestTex.bumpMap,
    bumpScale: 0.03,
    roughnessMap: vestTex.roughnessMap,
    roughness: 0.58,
    metalness: 0.22,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1b2231', roughness: 0.68, metalness: 0.12 });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: '#a81924',
    roughness: 0.72,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ color: '#5c3825', roughness: 0.56, metalness: 0.14 });
  const darkLeatherMat = new THREE.MeshStandardMaterial({ color: '#3b2419', roughness: 0.62, metalness: 0.12 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#9bb0c8', roughness: 0.24, metalness: 0.88 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#434f63', roughness: 0.3, metalness: 0.82 });
  const silverBladeMat = new THREE.MeshStandardMaterial({ color: '#dbe8f5', roughness: 0.16, metalness: 0.94 });

  const flashMaterials = [vestMat, steelMat, darkSteelMat, scarfMat];

  // Hips & Dual Crossed Leather Utility Belts with Hip Pouches & Tassets (full-body 041_Kadan.webp!)
  const hips = new THREE.Group();
  hips.position.y = 0.96;
  bodyPivot.add(hips);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.24, 16), pantsMat);
  pelvis.scale.set(1.08, 1, 0.84);
  hips.add(pelvis);

  // Upper horizontal leather belt + silver buckle
  const beltMain = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.1, 18), leatherMat);
  beltMain.scale.set(1.08, 1, 0.86);
  beltMain.position.y = 0.07;
  hips.add(beltMain);

  const buckleTop = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.05), steelMat);
  buckleTop.position.set(-0.04, 0.07, 0.24);
  hips.add(buckleTop);

  // Diagonal slung secondary utility belt + lower buckle
  const beltDiag = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.042, 8, 22), darkLeatherMat);
  beltDiag.scale.set(1.08, 0.88, 1);
  beltDiag.rotation.set(Math.PI / 2 + 0.18, 0.16, 0);
  beltDiag.position.y = -0.02;
  hips.add(beltDiag);

  // Sculpted Riveted Leather Hip Tassets & Side Pouches (iconic 041_Kadan.webp detail!)
  for (const side of [-1, 1]) {
    const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.24), leatherMat);
    tasset.position.set(side * 0.26, -0.14, 0.02);
    tasset.rotation.z = side * -0.22;
    hips.add(tasset);

    // 3D Leather Belt Pouch
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.14), darkLeatherMat);
    pouch.position.set(side * 0.31, -0.05, 0.06);
    pouch.rotation.z = side * -0.15;
    hips.add(pouch);

    const pouchFlap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.15), leatherMat);
    pouchFlap.position.set(side * 0.315, 0.02, 0.065);
    pouchFlap.rotation.z = side * -0.15;
    hips.add(pouchFlap);
  }

  // Articulated Legs (Hip + Knee + Diamond Steel Kneepads + Curved Steel Shin Greaves!)
  const makeLeg = (xSign: number) => {
    const hipJoint = new THREE.Group();
    hipJoint.position.set(xSign * 0.145, -0.08, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.28, 10, 14), pantsMat);
    thigh.position.y = -0.21;
    hipJoint.add(thigh);

    // Thigh strap on left leg (from cutout)
    if (xSign < 0) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 16), leatherMat);
      strap.rotation.x = Math.PI / 2 + 0.18;
      strap.position.y = -0.18;
      hipJoint.add(strap);
    }

    const kneeJoint = new THREE.Group();
    kneeJoint.position.y = -0.43;
    hipJoint.add(kneeJoint);

    // Sculpted Diamond Steel Kneepad
    const kneePad = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), darkSteelMat);
    kneePad.scale.set(0.95, 1.35, 0.55);
    kneePad.position.set(0, 0.01, 0.09);
    kneeJoint.add(kneePad);

    const kneeRim = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 6, 4), steelMat);
    kneeRim.position.set(0, 0.01, 0.115);
    kneeJoint.add(kneeRim);

    // Tall Brown Leather Boot + Curved Steel Shin Greave
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.082, 0.38, 14), leatherMat);
    bootShaft.position.y = -0.21;
    kneeJoint.add(bootShaft);

    const shinPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.112, 0.088, 0.36, 12, 1, true, -0.85, 1.7),
      darkSteelMat
    );
    shinPlate.position.set(0, -0.21, 0.015);
    kneeJoint.add(shinPlate);

    const footLeather = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.14, 8, 10), darkLeatherMat);
    footLeather.rotation.x = Math.PI / 2;
    footLeather.scale.set(1.05, 1, 0.78);
    footLeather.position.set(0, -0.42, 0.07);
    kneeJoint.add(footLeather);

    const steelToeCap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), darkSteelMat);
    steelToeCap.position.set(0, -0.42, 0.14);
    kneeJoint.add(steelToeCap);

    return { hipJoint, kneeJoint };
  };

  const leftLegBuilt = makeLeg(-1);
  const rightLegBuilt = makeLeg(1);
  hips.add(leftLegBuilt.hipJoint, rightLegBuilt.hipJoint);

  // Sculpted Torso (Fitted Sleeveless Navy Vest + Pectoral Contour + Layered Crimson Scarf)
  const torso = new THREE.Group();
  torso.position.y = 0.12;
  hips.add(torso);

  const chest = createSculptedTorsoMesh(vestMat, 1.0);
  torso.add(chest);

  // Center metallic seam + pectoral panel trim
  const centerSeam = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.5, 0.045), darkSteelMat);
  centerSeam.position.set(0, 0.28, 0.245);
  torso.add(centerSeam);

  // Sculpted Layered Crimson Tattered Scarf around neck
  const scarfWrap1 = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.082, 12, 24), scarfMat);
  scarfWrap1.rotation.x = Math.PI / 2 + 0.08;
  scarfWrap1.scale.set(1.08, 0.92, 1);
  scarfWrap1.position.y = 0.56;
  torso.add(scarfWrap1);

  const scarfWrap2 = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.068, 12, 24), scarfMat);
  scarfWrap2.rotation.x = Math.PI / 2 - 0.12;
  scarfWrap2.position.y = 0.63;
  torso.add(scarfWrap2);

  const scarfBib = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.25, 14), scarfMat);
  scarfBib.rotation.x = Math.PI;
  scarfBib.scale.set(1.1, 1, 0.72);
  scarfBib.position.set(0, 0.45, 0.07);
  torso.add(scarfBib);

  // Dual Flowing Tattered Crimson Scarf Tails (notched curved cloth strips!)
  const clothSegments: THREE.Object3D[] = [];
  for (let tIdx = 0; tIdx < 2; tIdx++) {
    let parent: THREE.Object3D = torso;
    const baseOffset = tIdx === 0 ? new THREE.Vector3(-0.07, 0.57, -0.22) : new THREE.Vector3(0.09, 0.52, -0.24);
    for (let seg = 0; seg < 4; seg++) {
      const segPivot = new THREE.Group();
      if (seg === 0) {
        segPivot.position.copy(baseOffset);
      } else {
        segPivot.position.set(0, -0.04, -0.26);
      }
      const w = (0.21 - seg * 0.025) * (tIdx === 0 ? 1.1 : 0.88);
      const shape = new THREE.Shape();
      shape.moveTo(-w * 0.5, 0);
      shape.lineTo(w * 0.5, 0);
      shape.lineTo(w * 0.42, -0.28);
      if (seg === 3) {
        // Iconic tattered V-notch tips
        shape.lineTo(w * 0.14, -0.18);
        shape.lineTo(0, -0.34);
        shape.lineTo(-w * 0.18, -0.2);
        shape.lineTo(-w * 0.45, -0.3);
      } else {
        shape.lineTo(-w * 0.42, -0.28);
      }
      shape.closePath();

      const tailGeo = new THREE.ShapeGeometry(shape);
      tailGeo.rotateX(Math.PI / 2);
      const tailMesh = new THREE.Mesh(tailGeo, scarfMat);
      segPivot.add(tailMesh);
      parent.add(segPivot);
      clothSegments.push(segPivot);
      parent = segPivot;
    }
  }

  // Sculpted Anime Head with Painted Face Map + Curved Spiky Chestnut Hair Locks
  const head = new THREE.Group();
  head.position.y = 0.68;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.098, 0.14, 12), skinMat);
  neck.position.y = -0.01;
  head.add(neck);

  // UV-aligned head sphere so front face (u=0.5) faces +Z directly!
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.215, 24, 20), faceMat);
  cranium.scale.set(0.92, 1.05, 0.96);
  cranium.rotation.y = -Math.PI / 2;
  cranium.position.y = 0.17;
  head.add(cranium);

  // Subtle sculpted anime chin/jawline contour
  const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.12, 12), skinMat);
  jaw.rotation.x = Math.PI;
  jaw.position.set(0, 0.02, 0.05);
  head.add(jaw);

  // Sculpted Hair Volume Cap
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.228, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64), hairMat);
  hairCap.position.set(0, 0.21, -0.025);
  hairCap.rotation.x = -0.22;
  head.add(hairCap);

  // Layered Curved Chestnut Anime Hair Spikes (silhouette matched to 041_Kadan.webp!)
  const kadanLocks: Array<[number, number, number, number, number, number, number, number, number]> = [
    // [x, y, z, rx, ry, rz, len, rad, bend]
    [0.0, 0.36, -0.04, -0.35, 0, 0.08, 0.34, 0.095, -0.09],
    [-0.12, 0.34, 0.0, -0.15, 0.2, 0.58, 0.32, 0.088, -0.07],
    [0.14, 0.34, -0.02, -0.18, -0.2, -0.58, 0.33, 0.09, -0.07],
    [-0.19, 0.25, -0.01, 0.05, 0.15, 1.12, 0.27, 0.078, -0.06],
    [0.19, 0.25, -0.01, 0.05, -0.15, -1.12, 0.27, 0.078, -0.06],
    [0.0, 0.28, -0.16, -1.05, 0, 0, 0.31, 0.092, -0.08],
    [-0.13, 0.22, -0.16, -0.92, 0.35, 0.48, 0.26, 0.076, -0.06],
    [0.13, 0.22, -0.16, -0.92, -0.35, -0.48, 0.26, 0.076, -0.06],
    // Swept Front Bangs framing ice-blue eyes
    [-0.09, 0.33, 0.14, 2.25, 0.1, 0.25, 0.21, 0.056, 0.05],
    [0.0, 0.34, 0.16, 2.35, 0, -0.06, 0.23, 0.06, 0.05],
    [0.09, 0.33, 0.14, 2.25, -0.1, -0.26, 0.21, 0.056, 0.05],
    // Sideburns
    [-0.17, 0.21, 0.08, 2.8, 0, 0.12, 0.18, 0.044, 0.03],
    [0.17, 0.21, 0.08, 2.8, 0, -0.12, 0.18, 0.044, 0.03],
  ];
  kadanLocks.forEach(([x, y, z, rx, ry, rz, len, rad, bend], idx) => {
    const lock = createCurvedHairLock(len, rad, bend, idx % 3 === 0 ? hairHiMat : hairMat);
    lock.position.set(x, y, z);
    lock.rotation.set(rx, ry, rz);
    head.add(lock);
  });

  // -------------------------------------------------------------------------
  // Right Arm (Shoulder -> Elbow -> Steel Bracer -> Forged Runic Greatsword)
  // -------------------------------------------------------------------------
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.39, 0.5, 0);
  torso.add(rightShoulder);

  const rDelt = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skinMat);
  rDelt.scale.set(1.05, 0.98, 0.95);
  rightShoulder.add(rDelt);

  const rBicep = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.2, 10, 12), skinMat);
  rBicep.position.y = -0.17;
  rightShoulder.add(rBicep);

  const rightElbow = new THREE.Group();
  rightElbow.position.y = -0.33;
  rightShoulder.add(rightElbow);

  const rBracer = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.072, 0.26, 14), darkSteelMat);
  rBracer.position.y = -0.15;
  rightElbow.add(rBracer);

  const rBracerCuff = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.015, 8, 16), steelMat);
  rBracerCuff.rotation.x = Math.PI / 2;
  rBracerCuff.position.y = -0.03;
  rightElbow.add(rBracerCuff);

  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), skinMat);
  rHand.position.y = -0.31;
  rightElbow.add(rHand);

  // Forged Diamond-Beveled Runic Frost-Silver Greatsword (ExtrudeGeometry!)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.32, 0.04);
  weaponPivot.rotation.x = Math.PI * 0.45;
  rightElbow.add(weaponPivot);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.34, 10), leatherMat);
  weaponPivot.add(grip);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), steelMat);
  pommel.position.y = -0.2;
  weaponPivot.add(pommel);

  // Swept wing crossguard
  const guardShape = new THREE.Shape();
  guardShape.moveTo(0, 0.04);
  guardShape.lineTo(0.24, 0.09);
  guardShape.lineTo(0.27, 0.02);
  guardShape.lineTo(0.07, -0.04);
  guardShape.lineTo(-0.07, -0.04);
  guardShape.lineTo(-0.27, 0.02);
  guardShape.lineTo(-0.24, 0.09);
  guardShape.closePath();
  const guardGeo = new THREE.ExtrudeGeometry(guardShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  guardGeo.center();
  const crossguard = new THREE.Mesh(guardGeo, steelMat);
  crossguard.position.y = 0.19;
  weaponPivot.add(crossguard);

  // Tapered beveled broadsword blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.082, 0);
  bladeShape.lineTo(0.082, 0);
  bladeShape.lineTo(0.064, 1.38);
  bladeShape.lineTo(0, 1.66);
  bladeShape.lineTo(-0.064, 1.38);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0.22, -0.011);
  const bladeMesh = new THREE.Mesh(bladeGeo, silverBladeMat);
  weaponPivot.add(bladeMesh);

  // Glowing cyan-ice rune strip inlaid into both blade faces
  const runeTex = createKadanRuneTexture();
  const runeMat = new THREE.MeshBasicMaterial({
    map: runeTex,
    color: '#80f2ff',
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const runeF = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 1.24), runeMat);
  runeF.position.set(0, 0.92, 0.027);
  const runeB = runeF.clone();
  runeB.position.z = -0.027;
  weaponPivot.add(runeF, runeB);

  // Trail anchor points
  const weaponBaseAnchor = new THREE.Object3D();
  weaponBaseAnchor.position.set(0, 0.28, 0);
  const weaponTipAnchor = new THREE.Object3D();
  weaponTipAnchor.position.set(0, 1.88, 0);
  weaponPivot.add(weaponBaseAnchor, weaponTipAnchor);

  // -------------------------------------------------------------------------
  // Left Arm (Shoulder -> Elbow -> Beveled Snowflake Heater Shield)
  // -------------------------------------------------------------------------
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(-0.39, 0.5, 0);
  torso.add(leftShoulder);

  const lDelt = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skinMat);
  leftShoulder.add(lDelt);

  const lBicep = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.2, 10, 12), skinMat);
  lBicep.position.y = -0.17;
  leftShoulder.add(lBicep);

  const leftElbow = new THREE.Group();
  leftElbow.position.y = -0.33;
  leftShoulder.add(leftElbow);

  const lForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.22, 10, 12), skinMat);
  lForearm.position.y = -0.15;
  leftElbow.add(lForearm);

  const shieldPivot = new THREE.Group();
  shieldPivot.position.set(-0.14, -0.16, 0.14);
  shieldPivot.rotation.set(0.08, -0.52, -0.1);
  leftElbow.add(shieldPivot);

  const shieldTex = createKadanShieldTexture();
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, 0.45);
  shieldShape.lineTo(0.35, 0.36);
  shieldShape.quadraticCurveTo(0.36, -0.14, 0, -0.5);
  shieldShape.quadraticCurveTo(-0.36, -0.14, -0.35, 0.36);
  shieldShape.closePath();

  const shieldRimGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.024,
    bevelSegments: 3,
  });
  const shieldRim = new THREE.Mesh(shieldRimGeo, steelMat);
  shieldRim.position.z = -0.03;
  shieldPivot.add(shieldRim);

  const shieldFaceMat = new THREE.MeshStandardMaterial({
    map: shieldTex.map,
    emissive: new THREE.Color('#42d4ff'),
    emissiveMap: shieldTex.emissiveMap,
    emissiveIntensity: 1.45,
    roughness: 0.3,
    metalness: 0.74,
  });
  const shieldFace = new THREE.Mesh(new THREE.CircleGeometry(0.33, 6), shieldFaceMat);
  shieldFace.rotation.z = Math.PI / 6;
  shieldFace.scale.set(0.98, 1.28, 1);
  shieldFace.position.set(0, -0.02, 0.056);
  shieldPivot.add(shieldFace);

  enableShadows(bodyPivot);

  const trail = createWeaponTrail('#38bdf8', '#e0faff', 16);

  return {
    id: 'kadan',
    root,
    bodyPivot,
    hips,
    torso,
    head,
    leftShoulder,
    leftElbow,
    rightShoulder,
    rightElbow,
    leftHip: leftLegBuilt.hipJoint,
    leftKnee: leftLegBuilt.kneeJoint,
    rightHip: rightLegBuilt.hipJoint,
    rightKnee: rightLegBuilt.kneeJoint,
    weaponPivot,
    shieldPivot,
    weaponBaseAnchor,
    weaponTipAnchor,
    clothSegments,
    flameMeshes: [],
    auraRing,
    chargeRing,
    contactShadow,
    auraLight,
    flashMaterials,
    trail,
  };
}

/**
 * Builds Ignis's high-detail sculpted 3D PBR model faithfully matching full-body 011_Ignis.webp:
 * - Painted fierce anime face with golden-amber eyes & confident smirk
 * - Layered curved roaring flame hair (crimson outer mane + fiery orange-gold glowing inner bangs)
 * - Sculpted obsidian dragon-scale cuirass with gold filigree trim, crimson bands & high collar
 * - Layered multi-tiered dragon-scale hip faulds/tassets outlined in crimson & gold
 * - Floor-length scorched tattered cloak with alpha burn-holes & glowing ember hem
 * - Heavy double-tiered asymmetric left pauldron, obsidian-gold gauntlets, pointed diamond kneepads
 * - Wicked jagged sculpted Obsidian Flame Greatsword wreathed in billowing volumetric flame ribbons
 */
export function buildIgnisModel(): FighterRig {
  const { root, bodyPivot, contactShadow, auraRing, chargeRing, auraLight } = createCommonBase(
    'ignis',
    '#ff5818',
    '#ff9d28'
  );
  // Slightly taller, commanding boss proportions
  bodyPivot.scale.setScalar(1.22);

  const scaleTex = createScaleMailTextures();
  const faceTex = createAnimeFaceTexture('ignis');
  const capeTex = createScorchedCapeTextures();

  const skinMat = new THREE.MeshStandardMaterial({ color: '#d89d78', roughness: 0.68, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.66, metalness: 0.02 });
  const scaleArmorMat = new THREE.MeshStandardMaterial({
    map: scaleTex.map,
    bumpMap: scaleTex.bumpMap,
    bumpScale: 0.05,
    roughnessMap: scaleTex.roughnessMap,
    roughness: 0.34,
    metalness: 0.78,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({ color: '#1e1b24', roughness: 0.28, metalness: 0.86 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: '#dfa63c', roughness: 0.24, metalness: 0.92 });
  const crimsonClothMat = new THREE.MeshStandardMaterial({ color: '#8f1522', roughness: 0.65, metalness: 0.1 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#26242b', roughness: 0.7, metalness: 0.12 });
  const capeMat = new THREE.MeshStandardMaterial({
    map: capeTex.map,
    emissive: new THREE.Color('#ff5510'),
    emissiveMap: capeTex.emissiveMap,
    emissiveIntensity: 1.15,
    alphaMap: capeTex.alphaMap,
    transparent: true,
    alphaTest: 0.35,
    roughness: 0.76,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const hairCrimsonMat = new THREE.MeshStandardMaterial({ color: '#a81618', roughness: 0.48, metalness: 0.12 });
  const hairFlameMat = new THREE.MeshStandardMaterial({
    color: '#ff6e08',
    emissive: new THREE.Color('#ff4800'),
    emissiveIntensity: 0.5,
    roughness: 0.4,
  });

  const flashMaterials = [scaleArmorMat, obsidianMat, goldTrimMat, crimsonClothMat];

  // Hips & Layered Dragon-Scale Faulds / Tassets (full-body 011_Ignis.webp!)
  const hips = new THREE.Group();
  hips.position.y = 0.96;
  bodyPivot.add(hips);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.23, 0.24, 16), obsidianMat);
  pelvis.scale.set(1.1, 1, 0.85);
  hips.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.11, 18), obsidianMat);
  belt.scale.set(1.1, 1, 0.88);
  belt.position.y = 0.06;
  hips.add(belt);

  const beltTrimTop = new THREE.Mesh(new THREE.TorusGeometry(0.288, 0.018, 8, 22), crimsonClothMat);
  beltTrimTop.rotation.x = Math.PI / 2;
  beltTrimTop.scale.set(1.1, 0.88, 1);
  beltTrimTop.position.y = 0.12;
  hips.add(beltTrimTop);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.055), goldTrimMat);
  buckle.position.set(0, 0.06, 0.255);
  hips.add(buckle);

  // Sculpted Multi-Tier Dragon-Scale Hip Tassets outlined in Gold & Crimson
  for (const side of [-1, 1]) {
    const tGroup = new THREE.Group();
    tGroup.position.set(side * 0.25, -0.02, 0.02);
    tGroup.rotation.z = side * -0.24;

    const upperPlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.28), obsidianMat);
    upperPlate.position.y = -0.1;
    tGroup.add(upperPlate);

    const upperGold = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.032, 0.295), goldTrimMat);
    upperGold.position.y = -0.21;
    tGroup.add(upperGold);

    const scaleLower = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.25), scaleArmorMat);
    scaleLower.position.set(side * 0.03, -0.34, 0);
    tGroup.add(scaleLower);

    const crimsonEdge = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.265), crimsonClothMat);
    crimsonEdge.position.set(side * 0.03, -0.5, 0);
    tGroup.add(crimsonEdge);

    hips.add(tGroup);
  }

  // Articulated Legs with Pointed Gold-Trimmed Kneepads & Ornate Obsidian Greaves
  const makeLeg = (xSign: number) => {
    const hipJoint = new THREE.Group();
    hipJoint.position.set(xSign * 0.155, -0.08, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 10, 14), pantsMat);
    thigh.position.y = -0.21;
    hipJoint.add(thigh);

    const kneeJoint = new THREE.Group();
    kneeJoint.position.y = -0.43;
    hipJoint.add(kneeJoint);

    // Pointed Diamond Kneepad with gleaming Gold Trim (exact 011_Ignis.webp leg design!)
    const kneePad = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), obsidianMat);
    kneePad.scale.set(0.95, 1.48, 0.56);
    kneePad.position.set(0, 0.02, 0.095);
    kneeJoint.add(kneePad);

    const kneeGold = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.017, 6, 4), goldTrimMat);
    kneeGold.scale.set(0.95, 1.38, 1);
    kneeGold.position.set(0, 0.02, 0.125);
    kneeJoint.add(kneeGold);

    // Ornate Obsidian-and-Gold Armored Greaves
    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.086, 0.4, 14), obsidianMat);
    greave.position.y = -0.21;
    kneeJoint.add(greave);

    const greaveStrip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.045), goldTrimMat);
    greaveStrip.position.set(0, -0.2, 0.096);
    kneeJoint.add(greaveStrip);

    const greaveCrimson = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.02, 8, 16), crimsonClothMat);
    greaveCrimson.rotation.x = Math.PI / 2;
    greaveCrimson.position.y = -0.04;
    kneeJoint.add(greaveCrimson);

    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.15, 8, 10), obsidianMat);
    boot.rotation.x = Math.PI / 2;
    boot.scale.set(1.06, 1, 0.78);
    boot.position.set(0, -0.42, 0.07);
    kneeJoint.add(boot);

    return { hipJoint, kneeJoint };
  };

  const leftLegBuilt = makeLeg(-1);
  const rightLegBuilt = makeLeg(1);
  hips.add(leftLegBuilt.hipJoint, rightLegBuilt.hipJoint);

  // Sculpted Torso (Dragon-Scale Cuirass + Gold Filigree + High Standing Collar + Floor-Length Scorched Cloak)
  const torso = new THREE.Group();
  torso.position.y = 0.12;
  hips.add(torso);

  const chest = createSculptedTorsoMesh(scaleArmorMat, 1.05);
  torso.add(chest);

  // High armored standing collar with gold rim
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.235, 0.16, 18, 1, true), obsidianMat);
  collar.position.y = 0.6;
  torso.add(collar);

  const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.024, 10, 22), goldTrimMat);
  collarRim.rotation.x = Math.PI / 2;
  collarRim.position.y = 0.675;
  torso.add(collarRim);

  // Crimson & Gold Royal Chest V-Trim
  const chestCrimson = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.036, 10, 22), crimsonClothMat);
  chestCrimson.rotation.x = Math.PI / 2 + 0.22;
  chestCrimson.scale.set(1.08, 0.84, 1);
  chestCrimson.position.set(0, 0.5, 0.03);
  torso.add(chestCrimson);

  const chestGold = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 8, 22), goldTrimMat);
  chestGold.rotation.x = Math.PI / 2 + 0.22;
  chestGold.scale.set(1.08, 0.84, 1);
  chestGold.position.set(0, 0.465, 0.035);
  torso.add(chestGold);

  // Gold shoulder brooch fastening the floor-length scorched cloak
  const brooch = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), goldTrimMat);
  brooch.rotation.x = Math.PI / 2;
  brooch.position.set(0.24, 0.54, 0.16);
  torso.add(brooch);

  // Massive Floor-Length Billowing Tattered Scorched Cloak (4 articulated billowing cloth tiers!)
  const clothSegments: THREE.Object3D[] = [];
  let capeParent: THREE.Object3D = torso;
  for (let seg = 0; seg < 4; seg++) {
    const segPivot = new THREE.Group();
    if (seg === 0) {
      segPivot.position.set(0.06, 0.56, -0.22);
    } else {
      segPivot.position.set(0, -0.32, -0.1);
    }
    const w = 0.58 + seg * 0.16;
    const h = 0.38;
    const panelGeo = new THREE.PlaneGeometry(w, h, 6, 4);
    // Remap UV vertically so the single scorched-cape texture spans all 4 segments cleanly!
    const uv = panelGeo.attributes.uv;
    const vTop = 1 - seg * 0.25;
    const vBot = 1 - (seg + 1) * 0.25;
    for (let i = 0; i < uv.count; i++) {
      const origV = uv.getY(i);
      uv.setY(i, vBot + origV * (vTop - vBot));
    }
    // Gentle curved cloak arch across width
    const pPos = panelGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const x = pPos.getX(i);
      pPos.setZ(i, -(x * x) * 0.25);
    }
    panelGeo.computeVertexNormals();
    const panel = new THREE.Mesh(panelGeo, capeMat);
    panel.position.set(0, -h * 0.48, -0.05);
    panel.rotation.x = 0.26;
    segPivot.add(panel);
    capeParent.add(segPivot);
    clothSegments.push(segPivot);
    capeParent = segPivot;
  }

  // Sculpted Anime Head with Painted Fierce Face + Layered Roaring Flame Hair
  const head = new THREE.Group();
  head.position.y = 0.69;
  torso.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.215, 24, 20), faceMat);
  cranium.scale.set(0.92, 1.05, 0.96);
  cranium.rotation.y = -Math.PI / 2;
  cranium.position.y = 0.17;
  head.add(cranium);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64), hairCrimsonMat);
  hairCap.position.set(0, 0.21, -0.025);
  hairCap.rotation.x = -0.22;
  head.add(hairCap);

  // Outer Wild Crimson Flame Mane (curved upward blazing locks!)
  const crimsonLocks: Array<[number, number, number, number, number, number, number, number, number]> = [
    [0.0, 0.36, -0.04, -0.18, 0, 0.0, 0.42, 0.105, -0.08],
    [-0.15, 0.35, -0.02, -0.1, 0.15, 0.56, 0.39, 0.098, -0.07],
    [0.15, 0.35, -0.02, -0.1, -0.15, -0.56, 0.39, 0.098, -0.07],
    [-0.22, 0.26, -0.02, 0.05, 0.2, 1.12, 0.34, 0.09, -0.06],
    [0.22, 0.26, -0.02, 0.05, -0.2, -1.12, 0.34, 0.09, -0.06],
    [0.0, 0.28, -0.18, -0.95, 0, 0, 0.37, 0.1, -0.08],
    [-0.15, 0.22, -0.17, -0.82, 0.35, 0.52, 0.32, 0.088, -0.06],
    [0.15, 0.22, -0.17, -0.82, -0.35, -0.52, 0.32, 0.088, -0.06],
  ];
  crimsonLocks.forEach(([x, y, z, rx, ry, rz, len, rad, bend]) => {
    const lock = createCurvedHairLock(len, rad, bend, hairCrimsonMat);
    lock.position.set(x, y, z);
    lock.rotation.set(rx, ry, rz);
    head.add(lock);
  });

  // Inner Glowing Orange-Gold Flame Bangs (exact 011_Ignis.webp iconic hair highlight!)
  const innerFlameLocks: Array<[number, number, number, number, number, number, number, number, number]> = [
    [0.0, 0.34, 0.08, 0.35, 0, 0.06, 0.32, 0.085, 0.06],
    [-0.1, 0.33, 0.11, 0.9, 0.15, 0.35, 0.28, 0.072, 0.05],
    [0.1, 0.33, 0.11, 0.9, -0.15, -0.35, 0.28, 0.072, 0.05],
    [-0.06, 0.31, 0.15, 2.25, 0.1, 0.18, 0.22, 0.058, 0.04],
    [0.06, 0.31, 0.15, 2.25, -0.1, -0.18, 0.22, 0.058, 0.04],
  ];
  innerFlameLocks.forEach(([x, y, z, rx, ry, rz, len, rad, bend]) => {
    const lock = createCurvedHairLock(len, rad, bend, hairFlameMat);
    lock.position.set(x, y, z);
    lock.rotation.set(rx, ry, rz);
    head.add(lock);
  });

  // -------------------------------------------------------------------------
  // Right Arm (Shoulder -> Elbow -> Obsidian-Gold Gauntlet -> Jagged Obsidian Flame Greatsword)
  // -------------------------------------------------------------------------
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.41, 0.5, 0);
  torso.add(rightShoulder);

  const rDelt = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), skinMat);
  rightShoulder.add(rDelt);

  const rBicep = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.2, 10, 12), skinMat);
  rBicep.position.y = -0.17;
  rightShoulder.add(rBicep);

  const rightElbow = new THREE.Group();
  rightElbow.position.y = -0.34;
  rightShoulder.add(rightElbow);

  const rGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.078, 0.29, 14), obsidianMat);
  rGauntlet.position.y = -0.16;
  rightElbow.add(rGauntlet);

  const rGauntletGold = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.016, 8, 16), goldTrimMat);
  rGauntletGold.rotation.x = Math.PI / 2;
  rGauntletGold.position.y = -0.025;
  rightElbow.add(rGauntletGold);

  const rFist = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 10), obsidianMat);
  rFist.position.y = -0.32;
  rightElbow.add(rFist);

  // Wicked Sculpted Jagged Obsidian Flame Greatsword (ExtrudeGeometry matching 011_Ignis.webp!)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.33, 0.04);
  weaponPivot.rotation.x = Math.PI * 0.44;
  rightElbow.add(weaponPivot);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.42, 10), obsidianMat);
  weaponPivot.add(grip);

  const pommel = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 6), obsidianMat);
  pommel.rotation.x = Math.PI;
  pommel.position.y = -0.26;
  weaponPivot.add(pommel);

  // Spiked volcanic crossguard
  const ignisGuardShape = new THREE.Shape();
  ignisGuardShape.moveTo(0, 0.08);
  ignisGuardShape.lineTo(0.32, -0.04);
  ignisGuardShape.lineTo(0.24, -0.1);
  ignisGuardShape.lineTo(0, 0.0);
  ignisGuardShape.lineTo(-0.24, -0.1);
  ignisGuardShape.lineTo(-0.32, -0.04);
  ignisGuardShape.closePath();
  const ignisGuardGeo = new THREE.ExtrudeGeometry(ignisGuardShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  ignisGuardGeo.center();
  const crossguard = new THREE.Mesh(ignisGuardGeo, obsidianMat);
  crossguard.position.y = 0.22;
  weaponPivot.add(crossguard);

  // Jagged Asymmetrical Volcanic Obsidian Greatsword Blade
  const obsBladeShape = new THREE.Shape();
  obsBladeShape.moveTo(-0.11, 0);
  obsBladeShape.lineTo(0.11, 0);
  obsBladeShape.lineTo(0.14, 0.45);
  obsBladeShape.lineTo(0.095, 0.62);
  obsBladeShape.lineTo(0.155, 1.05);
  obsBladeShape.lineTo(0.105, 1.25);
  obsBladeShape.lineTo(0.13, 1.56);
  obsBladeShape.lineTo(0, 1.96);
  obsBladeShape.lineTo(-0.13, 1.56);
  obsBladeShape.lineTo(-0.095, 1.28);
  obsBladeShape.lineTo(-0.145, 0.92);
  obsBladeShape.lineTo(-0.09, 0.62);
  obsBladeShape.lineTo(-0.13, 0.35);
  obsBladeShape.closePath();

  const obsBladeGeo = new THREE.ExtrudeGeometry(obsBladeShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  obsBladeGeo.translate(0, 0.24, -0.016);
  const obsBlade = new THREE.Mesh(obsBladeGeo, obsidianMat);
  weaponPivot.add(obsBlade);

  // Glowing Molten Fuller Spine running up the Obsidian Blade
  const moltenCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 1.48, 0.058),
    new THREE.MeshBasicMaterial({ color: '#ff7a18' })
  );
  moltenCore.position.y = 1.04;
  weaponPivot.add(moltenCore);

  // Layered Curved Volumetric Living Flame Ribbons roaring off both blade edges!
  const flameMeshes: THREE.Mesh[] = [];
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: '#ff4e00',
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: '#ffd440',
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (let f = 0; f < 14; f++) {
    const side = f % 2 === 0 ? 1 : -1;
    const yPos = 0.36 + Math.floor(f / 2) * 0.24;
    const isInner = f % 3 === 0;
    const tongue = createCurvedHairLock(
      isInner ? 0.36 : 0.48,
      isInner ? 0.07 : 0.098,
      side * 0.14,
      isInner ? flameInnerMat : flameOuterMat
    );
    tongue.position.set(side * 0.125, yPos, (f % 3 - 1) * 0.02);
    tongue.rotation.z = side * -0.52;
    tongue.userData = { baseScaleY: 0.85 + (f % 3) * 0.22, phase: f * 1.15 };
    weaponPivot.add(tongue);
    flameMeshes.push(tongue);
  }

  const weaponBaseAnchor = new THREE.Object3D();
  weaponBaseAnchor.position.set(0, 0.32, 0);
  const weaponTipAnchor = new THREE.Object3D();
  weaponTipAnchor.position.set(0, 2.22, 0);
  weaponPivot.add(weaponBaseAnchor, weaponTipAnchor);

  // -------------------------------------------------------------------------
  // Left Arm (Double-Tiered Heavy Obsidian-Gold Pauldron + Armored Gauntlet)
  // -------------------------------------------------------------------------
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(-0.41, 0.5, 0);
  torso.add(leftShoulder);

  // Double-tiered sculpted heavy left pauldron
  const pauldron1 = new THREE.Mesh(
    new THREE.SphereGeometry(0.225, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    obsidianMat
  );
  pauldron1.position.set(-0.04, 0.06, 0);
  pauldron1.rotation.z = 0.34;
  leftShoulder.add(pauldron1);

  const pauldronGold1 = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 8, 20), goldTrimMat);
  pauldronGold1.rotation.x = Math.PI / 2;
  pauldronGold1.rotation.y = -0.34;
  pauldronGold1.position.set(-0.055, 0.005, 0);
  leftShoulder.add(pauldronGold1);

  const pauldron2 = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    obsidianMat
  );
  pauldron2.position.set(-0.06, -0.05, 0);
  pauldron2.rotation.z = 0.42;
  leftShoulder.add(pauldron2);

  const lBicep = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.2, 10, 12), skinMat);
  lBicep.position.y = -0.17;
  leftShoulder.add(lBicep);

  const leftElbow = new THREE.Group();
  leftElbow.position.y = -0.34;
  leftShoulder.add(leftElbow);

  const lGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.078, 0.29, 14), obsidianMat);
  lGauntlet.position.y = -0.16;
  leftElbow.add(lGauntlet);

  const lGauntletGold = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.016, 8, 16), goldTrimMat);
  lGauntletGold.rotation.x = Math.PI / 2;
  lGauntletGold.position.y = -0.025;
  leftElbow.add(lGauntletGold);

  const lFist = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 10), obsidianMat);
  lFist.position.y = -0.32;
  leftElbow.add(lFist);

  enableShadows(bodyPivot);

  const trail = createWeaponTrail('#ff4500', '#ffe066', 18);

  return {
    id: 'ignis',
    root,
    bodyPivot,
    hips,
    torso,
    head,
    leftShoulder,
    leftElbow,
    rightShoulder,
    rightElbow,
    leftHip: leftLegBuilt.hipJoint,
    leftKnee: leftLegBuilt.kneeJoint,
    rightHip: rightLegBuilt.hipJoint,
    rightKnee: rightLegBuilt.kneeJoint,
    weaponPivot,
    shieldPivot: null,
    weaponBaseAnchor,
    weaponTipAnchor,
    clothSegments,
    flameMeshes,
    auraRing,
    chargeRing,
    contactShadow,
    auraLight,
    flashMaterials,
    trail,
  };
}

/**
 * Rich AAA articulated joint choreography (shoulders, elbows, hips, knees, torso twist, weapon swings)
 * tailored to Kadan & Ignis's original-game SNSHero combat motions & ultimates!
 */
export function animateFighterRig(
  rig: FighterRig,
  state: FighterAnimState,
  stateTime: number,
  worldTime: number,
  speedNorm: number,
  comboStep: number,
  chargeRatio: number,
  hitFlash: number
): void {
  // Hit flash highlight
  for (const mat of rig.flashMaterials) {
    if (hitFlash > 0.01) {
      mat.emissive.set('#ffffff');
      mat.emissiveIntensity = hitFlash * 1.15;
    } else if (mat.emissiveIntensity > 0.01 && mat.emissive.r > 0.9 && mat.emissive.g > 0.9) {
      mat.emissive.set('#000000');
      mat.emissiveIntensity = 0;
    }
  }

  // Heroic neutral combat defaults
  rig.hips.position.set(0, 0.94, 0);
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0.06, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftHip.rotation.set(-0.14, 0, -0.06);
  rig.leftKnee.rotation.set(0.24, 0, 0);
  rig.rightHip.rotation.set(0.14, 0, 0.06);
  rig.rightKnee.rotation.set(0.22, 0, 0);
  rig.leftShoulder.rotation.set(-0.42, 0.25, 0.16);
  rig.leftElbow.rotation.set(-0.55, 0, 0);
  rig.rightShoulder.rotation.set(-0.32, -0.15, -0.22);
  rig.rightElbow.rotation.set(-0.52, 0, 0);
  rig.weaponPivot.rotation.set(Math.PI * 0.44, 0, 0);

  if (rig.id === 'kadan') {
    // Kadan heroic combat guard: shield forward, runic blade poised back-right
    rig.torso.rotation.y = -0.22;
    rig.head.rotation.y = 0.22;
    rig.leftShoulder.rotation.set(-0.62, 0.48, 0.15);
    rig.leftElbow.rotation.set(-0.78, 0, 0);
    rig.rightShoulder.rotation.set(-0.22, -0.35, -0.32);
    rig.rightElbow.rotation.set(-0.68, 0, 0);
  } else {
    // Ignis confident heavy boss stance: Obsidian Flame Greatsword swept diagonally
    rig.torso.rotation.y = 0.24;
    rig.head.rotation.y = -0.22;
    rig.rightShoulder.rotation.set(-0.52, 0.22, -0.35);
    rig.rightElbow.rotation.set(-0.88, 0, 0);
    rig.leftShoulder.rotation.set(-0.18, -0.1, 0.25);
    rig.leftElbow.rotation.set(-0.35, 0, 0);
  }

  if (state === 'idle') {
    const breath = Math.sin(worldTime * 3.1 + (rig.id === 'kadan' ? 0 : 1.7));
    rig.hips.position.y = 0.93 + breath * 0.025;
    rig.torso.rotation.x += breath * 0.03;
    rig.rightShoulder.rotation.x += breath * 0.05;
    rig.leftShoulder.rotation.x -= breath * 0.04;
  } else if (state === 'move') {
    const stride = worldTime * 11.8;
    const s = Math.sin(stride) * Math.min(1, 0.5 + speedNorm * 0.55);
    const c = Math.cos(stride);
    rig.hips.position.y = 0.89 + Math.abs(c) * 0.08;
    rig.torso.rotation.x = 0.24;
    rig.torso.rotation.y = s * 0.22;
    rig.head.rotation.x = -0.18;
    rig.leftHip.rotation.x = s * 0.78;
    rig.leftKnee.rotation.x = Math.max(0.08, -c * 0.82 + 0.35);
    rig.rightHip.rotation.x = -s * 0.78;
    rig.rightKnee.rotation.x = Math.max(0.08, c * 0.82 + 0.35);
    rig.rightShoulder.rotation.x = -0.35 - s * 0.42;
    rig.rightElbow.rotation.x = -0.65;
    rig.leftShoulder.rotation.x = -0.55 + s * 0.42;
    rig.leftElbow.rotation.x = -0.82;
  } else if (state === 'attack') {
    const p = Math.min(1, stateTime / 0.32);
    // Sharp anticipation -> explosive snap-through easing curve
    const snap = p < 0.28 ? (p / 0.28) * 0.14 : 0.14 + Math.pow((p - 0.28) / 0.72, 0.52) * 0.86;
    const arc = Math.sin(snap * Math.PI);

    if (comboStep === 0) {
      // Hit 1: Wide Forehand Horizontal Cleave
      rig.hips.position.y = 0.84;
      rig.leftHip.rotation.x = -0.45;
      rig.leftKnee.rotation.x = 0.55;
      rig.rightHip.rotation.x = 0.35;
      rig.torso.rotation.x = 0.26 * arc;
      rig.torso.rotation.y = -1.05 + snap * 2.15;
      rig.head.rotation.y = -rig.torso.rotation.y * 0.65;
      rig.rightShoulder.rotation.set(-1.35 + snap * 1.15, -0.7 + snap * 1.4, -1.15);
      rig.rightElbow.rotation.set(-0.9 + snap * 0.75, 0, 0);
      rig.weaponPivot.rotation.set(Math.PI * 0.52, 0, 0.25);
    } else if (comboStep === 1) {
      // Hit 2: Shield Bash (Kadan) + Reverse Upward Diagonal Slash
      rig.hips.position.y = 0.86 + arc * 0.1;
      rig.torso.rotation.x = 0.18 - snap * 0.28;
      rig.torso.rotation.y = 1.0 - snap * 2.1;
      rig.head.rotation.y = -rig.torso.rotation.y * 0.65;
      // Left shield bash punch forward
      rig.leftShoulder.rotation.set(-1.35 * arc - 0.3, 0.3, 0.2);
      rig.leftElbow.rotation.set(-0.25, 0, 0);
      // Right blade sweeps low-to-high diagonally
      rig.rightShoulder.rotation.set(0.35 - snap * 2.35, 0.55 - snap * 0.9, -0.55);
      rig.rightElbow.rotation.set(-0.32, 0, 0);
      rig.weaponPivot.rotation.set(Math.PI * 0.55, 0, -0.35);
    } else {
      // Hit 3 (Finisher): Leaping Overhead Frost/Flame Slam!
      const jumpY = Math.sin(p * Math.PI) * 0.85;
      rig.hips.position.y = 0.88 + jumpY;
      rig.leftHip.rotation.x = -0.55 * arc;
      rig.leftKnee.rotation.x = 0.75 * arc;
      rig.rightHip.rotation.x = 0.35 * arc;
      rig.torso.rotation.x = -0.38 + snap * 0.95;
      rig.torso.rotation.y = -0.45 + snap * 0.9;
      rig.rightShoulder.rotation.set(-2.95 + snap * 3.15, 0.15, -0.18);
      rig.rightElbow.rotation.set(-0.25, 0, 0);
      rig.leftShoulder.rotation.set(-2.35 + snap * 2.2, 0.35, 0.2);
      rig.weaponPivot.rotation.set(Math.PI * 0.58 + arc * 0.35, 0, 0);
    }
  } else if (state === 'charge') {
    // Kadan: Low Aegis Charge Crouch (Snowflake Shield braced in front, sword coiled back)
    // Ignis: Blazing Wake Drag-Blade Windup
    const tremor = Math.sin(worldTime * 46) * 0.025 * chargeRatio;
    rig.hips.position.y = 0.72 + tremor;
    rig.leftHip.rotation.x = -0.68;
    rig.leftKnee.rotation.x = 0.92;
    rig.rightHip.rotation.x = 0.45;
    rig.rightKnee.rotation.x = 0.55;
    rig.torso.rotation.x = 0.36;
    rig.torso.rotation.y = -0.95 - chargeRatio * 0.35;
    rig.head.rotation.y = 0.85;
    rig.rightShoulder.rotation.set(-0.5 - chargeRatio * 0.4, -0.65, -0.75);
    rig.rightElbow.rotation.set(-1.15, 0, 0);
    rig.leftShoulder.rotation.set(-1.15, 0.85, 0.25);
    rig.leftElbow.rotation.set(-0.75, 0, 0);
    rig.weaponPivot.rotation.set(Math.PI * 0.52, 0, 0);
  } else if (state === 'smash') {
    // Explosive Aegis Charge Lunge / Blazing Wake Cleave!
    const p = Math.min(1, stateTime / 0.4);
    const snap = p < 0.2 ? (p / 0.2) * 0.12 : 0.12 + Math.pow((p - 0.2) / 0.8, 0.45) * 0.88;
    const slam = Math.sin(snap * Math.PI);
    rig.hips.position.y = 0.82 + slam * 0.3;
    rig.leftHip.rotation.x = -0.58;
    rig.leftKnee.rotation.x = 0.62;
    rig.rightHip.rotation.x = 0.52;
    rig.torso.rotation.x = 0.42;
    rig.torso.rotation.y = -1.2 + snap * 2.55;
    rig.head.rotation.y = -rig.torso.rotation.y * 0.6;
    rig.rightShoulder.rotation.set(-1.65 + snap * 1.85, -0.5 + snap * 1.1, -1.1);
    rig.rightElbow.rotation.set(-0.22, 0, 0);
    rig.leftShoulder.rotation.set(-1.35, 0.4, 0.25);
    rig.leftElbow.rotation.set(-0.4, 0, 0);
    rig.weaponPivot.rotation.set(Math.PI * 0.62 + slam * 0.35, 0, 0);
  } else if (state === 'dodge') {
    // Sleek Low-Slung Frost/Flame Dash Roll
    const p = Math.min(1, stateTime / 0.28);
    rig.hips.position.y = 0.68;
    rig.torso.rotation.x = 0.65;
    rig.hips.rotation.y = p * Math.PI * 2;
    rig.leftHip.rotation.x = -0.75;
    rig.leftKnee.rotation.x = 1.05;
    rig.rightHip.rotation.x = 0.4;
    rig.leftShoulder.rotation.set(-1.1, 0.3, 0.45);
    rig.rightShoulder.rotation.set(-1.1, -0.3, -0.45);
  } else if (state === 'ultimate') {
    if (rig.id === 'kadan') {
      // 원작 카단 필살기: 용의 숨결 (Dragon's Breath) — High leap -> Slam Snowflake Shield into ground!
      const p = Math.min(1, stateTime / 0.85);
      if (p < 0.38) {
        const up = Math.sin((p / 0.38) * Math.PI * 0.5);
        rig.hips.position.y = 0.94 + up * 1.65;
        rig.torso.rotation.x = -0.25 * up;
        rig.leftHip.rotation.x = -0.65 * up;
        rig.leftKnee.rotation.x = 0.95 * up;
        // Raise glowing Snowflake Shield high overhead
        rig.leftShoulder.rotation.set(-2.65 * up, 0.35, 0.1);
        rig.leftElbow.rotation.set(-0.35, 0, 0);
        rig.rightShoulder.rotation.set(-2.1 * up, -0.2, -0.45);
      } else if (p < 0.68) {
        const down = (p - 0.38) / 0.3;
        rig.hips.position.y = 2.59 - Math.pow(down, 1.8) * 1.98;
        rig.torso.rotation.x = 0.52 * down;
        rig.leftHip.rotation.x = -0.82 * down;
        rig.leftKnee.rotation.x = 1.15 * down;
        rig.rightHip.rotation.x = 0.55 * down;
        rig.rightKnee.rotation.x = 0.85 * down;
        // Drive Snowflake Shield straight down into the Red Court stone!
        rig.leftShoulder.rotation.set(-2.65 + down * 3.1, 0.2, 0.15);
        rig.leftElbow.rotation.set(-0.2, 0, 0);
        rig.rightShoulder.rotation.set(-1.8 + down * 1.1, -0.4, -0.75);
      } else {
        // Superhero knee-plant hold as Barrier Dome erupts!
        rig.hips.position.y = 0.64;
        rig.torso.rotation.x = 0.38;
        rig.leftHip.rotation.x = -0.85;
        rig.leftKnee.rotation.x = 1.2;
        rig.rightHip.rotation.x = 0.55;
        rig.rightKnee.rotation.x = 0.92;
        rig.leftShoulder.rotation.set(0.45, 0.2, 0.15);
        rig.leftElbow.rotation.set(-0.15, 0, 0);
        rig.rightShoulder.rotation.set(-0.75, -0.5, -0.85);
      }
    } else {
      // 원작 이그니스 필살기: 운석 소환 (Meteor Summon) — Thrusts Blazing Greatsword skyward, then commands skyfall!
      const p = Math.min(1, stateTime / 0.9);
      if (p < 0.55) {
        const lift = Math.min(1, p / 0.35);
        rig.hips.position.y = 0.96 + lift * 0.25;
        rig.torso.rotation.x = -0.32 * lift;
        rig.head.rotation.x = -0.35 * lift;
        rig.rightShoulder.rotation.set(-3.05 * lift, 0.15, -0.12);
        rig.rightElbow.rotation.set(-0.1, 0, 0);
        rig.leftShoulder.rotation.set(-1.85 * lift, -0.3, 0.65);
        rig.weaponPivot.rotation.set(Math.PI * 0.15, 0, 0);
      } else {
        const drop = (p - 0.55) / 0.35;
        rig.hips.position.y = 1.21 - drop * 0.35;
        rig.torso.rotation.x = -0.32 + drop * 0.85;
        rig.rightShoulder.rotation.set(-3.05 + drop * 3.1, 0.2, -0.2);
        rig.rightElbow.rotation.set(-0.15, 0, 0);
        rig.weaponPivot.rotation.set(Math.PI * 0.52, 0, 0);
      }
    }
  } else if (state === 'hitstun') {
    const wobble = Math.sin(worldTime * 32);
    rig.torso.rotation.x = -0.48;
    rig.torso.rotation.z = wobble * 0.2;
    rig.head.rotation.x = -0.32;
    rig.leftShoulder.rotation.set(-1.2, 0, 0.85);
    rig.rightShoulder.rotation.set(-1.2, 0, -0.85);
    rig.leftHip.rotation.x = 0.25;
    rig.rightHip.rotation.x = -0.25;
  } else if (state === 'ringout') {
    rig.hips.rotation.x = stateTime * 5.6;
    rig.hips.rotation.z = stateTime * 4.1;
    rig.leftShoulder.rotation.z = 1.5;
    rig.rightShoulder.rotation.z = -1.5;
  }

  // Flowing scarf (Kadan) / billowing floor-length scorched cloak (Ignis) physics
  const windForce = state === 'ultimate' ? 2.4 : 1.0 + speedNorm * 0.9;
  for (let i = 0; i < rig.clothSegments.length; i++) {
    const seg = rig.clothSegments[i];
    const wave = Math.sin(worldTime * (6.5 + speedNorm * 5.5) - i * 0.85);
    seg.rotation.x = 0.14 + speedNorm * 0.24 + wave * 0.14 * windForce;
    seg.rotation.y = Math.cos(worldTime * 4.5 - i * 0.65) * 0.12 * windForce;
  }

  // Roaring blade flames on Ignis's Obsidian Greatsword
  for (let i = 0; i < rig.flameMeshes.length; i++) {
    const fm = rig.flameMeshes[i];
    const base = fm.userData.baseScaleY || 1;
    const ph = fm.userData.phase || 0;
    const boost = state === 'ultimate' || state === 'smash' ? 1.55 : 1.0;
    const flick = (base + 0.36 * Math.sin(worldTime * 16 + ph) + 0.14 * Math.cos(worldTime * 25 + ph)) * boost;
    fm.scale.set(0.85 + flick * 0.16, Math.max(0.45, flick), 0.85 + flick * 0.16);
  }

  // Charge ring pulse
  const chargeMat = rig.chargeRing.material as THREE.MeshBasicMaterial;
  if (state === 'charge' && chargeRatio > 0.02) {
    chargeMat.opacity = 0.28 + chargeRatio * 0.68;
    rig.chargeRing.scale.setScalar(0.75 + chargeRatio * 1.05);
    rig.chargeRing.rotation.z = worldTime * 5.2;
  } else {
    chargeMat.opacity = 0;
  }

  // Aura ring pulse
  const auraMat = rig.auraRing.material as THREE.MeshBasicMaterial;
  auraMat.opacity = state === 'ultimate' ? 0.92 : 0.32 + 0.1 * Math.sin(worldTime * 4);
  rig.auraRing.scale.setScalar(state === 'ultimate' ? 1.95 : 1 + 0.04 * Math.sin(worldTime * 4));
}
