import * as THREE from 'three';
import {
  createContactShadowTexture,
  createKadanRuneTexture,
  createKadanShieldTexture,
  createScaleMailTextures,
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

export interface FighterRig {
  id: 'kadan' | 'ignis';
  root: THREE.Group;
  bodyPivot: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponPivot: THREE.Group;
  clothSegments: THREE.Object3D[];
  flameMeshes: THREE.Mesh[];
  auraRing: THREE.Mesh;
  chargeRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
  auraLight: THREE.PointLight;
  flashMaterials: THREE.MeshStandardMaterial[];
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function createCommonBase(
  id: 'kadan' | 'ignis',
  auraColor: string,
  chargeColor: string
): {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  contactShadow: THREE.Mesh;
  auraRing: THREE.Mesh;
  chargeRing: THREE.Mesh;
  auraLight: THREE.PointLight;
} {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Soft contact shadow directly under fighter's feet
  const shadowTex = createContactShadowTexture();
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 2.35),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Ground identification & aura ring
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.84, 36),
    new THREE.MeshBasicMaterial({
      color: auraColor,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.032;
  root.add(auraRing);

  // Charge Smash expanding radial indicator ring
  const chargeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.15, 42),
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

  // Character-colored dynamic point light
  const auraLight = new THREE.PointLight(auraColor, id === 'kadan' ? 3.5 : 4.8, 6.5, 1.8);
  auraLight.position.set(0, 1.35, 0.35);
  bodyPivot.add(auraLight);

  return { root, bodyPivot, contactShadow, auraRing, chargeRing, auraLight };
}

/**
 * Builds Kadan's 3D PBR model faithfully reflecting 041_Kadan.webp:
 * spiky chestnut hair, ice-blue eyes, crimson tattered flowing scarf, sleeveless dark navy vest,
 * right forearm steel bracer, runic cyan-glowing silver greatsword, and snowflake heater shield.
 */
export function buildKadanModel(): FighterRig {
  const { root, bodyPivot, contactShadow, auraRing, chargeRing, auraLight } = createCommonBase(
    'kadan',
    '#4cd8ff',
    '#7ceeff'
  );

  const skinMat = new THREE.MeshStandardMaterial({ color: '#ebc09c', roughness: 0.52, metalness: 0.04 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#452618', roughness: 0.62, metalness: 0.08 });
  const hairHiMat = new THREE.MeshStandardMaterial({ color: '#5c3420', roughness: 0.55, metalness: 0.1 });
  const vestMat = new THREE.MeshStandardMaterial({ color: '#242c3b', roughness: 0.55, metalness: 0.25 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1b202b', roughness: 0.68, metalness: 0.15 });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: '#a81c26',
    roughness: 0.72,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ color: '#5c3a28', roughness: 0.58, metalness: 0.15 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#8ca0b8', roughness: 0.22, metalness: 0.88 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#394354', roughness: 0.3, metalness: 0.82 });
  const silverBladeMat = new THREE.MeshStandardMaterial({ color: '#d4e2f0', roughness: 0.16, metalness: 0.94 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#52d6ff' });

  const flashMaterials = [vestMat, steelMat, darkSteelMat, scarfMat];

  // Hips
  const hips = new THREE.Group();
  hips.position.y = 0.88;
  bodyPivot.add(hips);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.2, 14), pantsMat);
  hips.add(pelvis);

  // Thick brown leather belt + silver buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.12, 16), leatherMat);
  belt.position.y = 0.06;
  hips.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.06), steelMat);
  buckle.position.set(0, 0.06, 0.255);
  hips.add(buckle);

  // Legs (left & right)
  const makeLeg = (xSign: number) => {
    const leg = new THREE.Group();
    leg.position.set(xSign * 0.145, -0.06, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.3, 8, 12), pantsMat);
    thigh.position.y = -0.22;
    leg.add(thigh);
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.42, 12), leatherMat);
    boot.position.y = -0.56;
    leg.add(boot);
    const shinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.12), darkSteelMat);
    shinGuard.position.set(0, -0.52, 0.05);
    leg.add(shinGuard);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.26), darkSteelMat);
    foot.position.set(0, -0.77, 0.06);
    leg.add(foot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  hips.add(leftLeg, rightLeg);

  // Torso (sleeveless dark navy fitted vest)
  const torso = new THREE.Group();
  torso.position.y = 0.12;
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.23, 0.56, 16), vestMat);
  chest.position.y = 0.28;
  torso.add(chest);

  // Center zipper/seam detail on vest
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.52, 0.05), darkSteelMat);
  seam.position.set(0, 0.28, 0.27);
  torso.add(seam);

  // Iconic Crimson Tattered Scarf around neck
  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.095, 12, 24), scarfMat);
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.y = 0.55;
  torso.add(scarfCollar);

  const scarfDrape = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.26, 14), scarfMat);
  scarfDrape.position.set(0, 0.45, 0.06);
  scarfDrape.rotation.x = Math.PI;
  torso.add(scarfDrape);

  // Two flowing multi-segment tattered crimson scarf tails behind Kadan
  const clothSegments: THREE.Object3D[] = [];
  for (let tIdx = 0; tIdx < 2; tIdx++) {
    let parent: THREE.Object3D = torso;
    const baseOffset = tIdx === 0 ? new THREE.Vector3(-0.08, 0.54, -0.22) : new THREE.Vector3(0.09, 0.5, -0.24);
    for (let seg = 0; seg < 4; seg++) {
      const segPivot = new THREE.Group();
      if (seg === 0) {
        segPivot.position.copy(baseOffset);
      } else {
        segPivot.position.set(0, -0.06, -0.25);
      }
      const w = (0.18 - seg * 0.028) * (tIdx === 0 ? 1.05 : 0.85);
      const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.032, 0.28), scarfMat);
      tailMesh.position.set(0, 0, -0.14);
      segPivot.add(tailMesh);
      parent.add(segPivot);
      clothSegments.push(segPivot);
      parent = segPivot;
    }
  }

  // Head
  const head = new THREE.Group();
  head.position.y = 0.66;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.105, 0.14, 12), skinMat);
  neck.position.y = -0.02;
  head.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.215, 20, 18), skinMat);
  cranium.scale.set(0.95, 1.05, 0.98);
  cranium.position.y = 0.16;
  head.add(cranium);

  // Bright Ice-Blue Eyes
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeMat);
  leftEye.scale.set(1.2, 0.85, 0.5);
  leftEye.position.set(-0.075, 0.165, 0.195);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.075;
  head.add(leftEye, rightEye);

  // Spiky Dark Chestnut Brown Hair (distinctive anime silhouette from 041_Kadan.webp)
  const hairBase = new THREE.Mesh(new THREE.SphereGeometry(0.228, 16, 14), hairMat);
  hairBase.position.set(0, 0.21, -0.02);
  head.add(hairBase);

  const spikes: Array<[number, number, number, number, number, number, number]> = [
    // [x, y, z, rx, ry, rz, scale]
    [0, 0.44, -0.02, -0.25, 0, 0, 1.15],
    [-0.14, 0.41, 0.02, -0.1, 0, 0.55, 1.0],
    [0.15, 0.4, 0.01, -0.1, 0, -0.58, 1.05],
    [-0.21, 0.29, -0.02, 0.1, 0, 1.1, 0.92],
    [0.21, 0.29, -0.02, 0.1, 0, -1.1, 0.92],
    [0, 0.34, -0.19, -0.95, 0, 0, 1.05],
    [-0.13, 0.27, -0.18, -0.8, 0.3, 0.5, 0.9],
    [0.13, 0.27, -0.18, -0.8, -0.3, -0.5, 0.9],
    // Front bangs
    [-0.08, 0.26, 0.19, 1.9, 0, 0.25, 0.68],
    [0.01, 0.27, 0.2, 1.95, 0, -0.05, 0.72],
    [0.09, 0.25, 0.18, 1.9, 0, -0.3, 0.65],
  ];
  spikes.forEach(([x, y, z, rx, ry, rz, s], i) => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085 * s, 0.28 * s, 7), i % 3 === 0 ? hairHiMat : hairMat);
    spike.position.set(x, y, z);
    spike.rotation.set(rx, ry, rz);
    head.add(spike);
  });

  // Right Arm (Muscular exposed arm + dark steel bracer + Runic Frost-Silver Greatsword)
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.39, 0.48, 0);
  torso.add(rightShoulder);

  const rDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), skinMat);
  rightShoulder.add(rDeltoid);

  const rUpperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.24, 8, 12), skinMat);
  rUpperArm.position.y = -0.19;
  rightShoulder.add(rUpperArm);

  const rBracer = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.27, 12), darkSteelMat);
  rBracer.position.set(0, -0.45, 0.04);
  rightShoulder.add(rBracer);

  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), skinMat);
  rHand.position.set(0, -0.61, 0.06);
  rightShoulder.add(rHand);

  // Runic Frost-Silver Greatsword
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.61, 0.09);
  weaponPivot.rotation.x = Math.PI * 0.42;
  rightShoulder.add(weaponPivot);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.34, 10), leatherMat);
  weaponPivot.add(grip);

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), steelMat);
  pommel.position.y = -0.19;
  weaponPivot.add(pommel);

  const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.065, 0.085), steelMat);
  crossguard.position.y = 0.18;
  weaponPivot.add(crossguard);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.145, 1.38, 0.032), silverBladeMat);
  blade.position.y = 0.9;
  weaponPivot.add(blade);

  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.102, 0.32, 4), silverBladeMat);
  bladeTip.rotation.y = Math.PI / 4;
  bladeTip.scale.set(1, 1, 0.24);
  bladeTip.position.y = 1.75;
  weaponPivot.add(bladeTip);

  // Glowing cyan-ice rune strip along both faces of Kadan's blade
  const runeTex = createKadanRuneTexture();
  const runeMat = new THREE.MeshBasicMaterial({
    map: runeTex,
    color: '#7ceeff',
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const runePlaneFront = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 1.24), runeMat);
  runePlaneFront.position.set(0, 0.88, 0.019);
  const runePlaneBack = runePlaneFront.clone();
  runePlaneBack.position.z = -0.019;
  weaponPivot.add(runePlaneFront, runePlaneBack);

  // Left Arm (Muscular arm + Snowflake Heater Shield)
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(-0.39, 0.48, 0);
  torso.add(leftShoulder);

  const lDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), skinMat);
  leftShoulder.add(lDeltoid);

  const lUpperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.24, 8, 12), skinMat);
  lUpperArm.position.y = -0.19;
  leftShoulder.add(lUpperArm);

  const lForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.22, 8, 12), skinMat);
  lForearm.position.set(0, -0.44, 0.06);
  leftShoulder.add(lForearm);

  // Heater Shield with glowing cyan-ice Snowflake emblem
  const shieldTex = createKadanShieldTexture();
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.14, -0.44, 0.16);
  shieldGroup.rotation.set(0.08, -0.48, -0.12);
  leftShoulder.add(shieldGroup);

  // Heater shield shape via ExtrudeGeometry
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, 0.42);
  shieldShape.lineTo(0.32, 0.34);
  shieldShape.quadraticCurveTo(0.34, -0.12, 0, -0.46);
  shieldShape.quadraticCurveTo(-0.34, -0.12, -0.32, 0.34);
  shieldShape.closePath();

  const shieldRimGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  const shieldRimMesh = new THREE.Mesh(shieldRimGeo, steelMat);
  shieldRimMesh.position.z = -0.03;
  shieldGroup.add(shieldRimMesh);

  const shieldFaceMat = new THREE.MeshStandardMaterial({
    map: shieldTex.map,
    emissive: new THREE.Color('#42d4ff'),
    emissiveMap: shieldTex.emissiveMap,
    emissiveIntensity: 1.65,
    roughness: 0.32,
    metalness: 0.72,
  });
  const shieldFace = new THREE.Mesh(new THREE.CircleGeometry(0.31, 6), shieldFaceMat);
  shieldFace.rotation.z = Math.PI / 6;
  shieldFace.scale.set(0.96, 1.24, 1);
  shieldFace.position.set(0, -0.02, 0.052);
  shieldGroup.add(shieldFace);

  enableShadows(bodyPivot);

  return {
    id: 'kadan',
    root,
    bodyPivot,
    hips,
    torso,
    head,
    leftShoulder,
    rightShoulder,
    leftLeg,
    rightLeg,
    weaponPivot,
    clothSegments,
    flameMeshes: [],
    auraRing,
    chargeRing,
    contactShadow,
    auraLight,
    flashMaterials,
  };
}

/**
 * Builds Ignis's 3D PBR model faithfully reflecting 011_Ignis.webp:
 * wild crimson-and-orange blazing flame hair, glowing golden-amber eyes,
 * obsidian dragon-scale cuirass with gold trim & crimson accents, asymmetric dark scorched cape,
 * heavy left pauldron, and massive obsidian greatsword wreathed in living flames.
 */
export function buildIgnisModel(): FighterRig {
  const { root, bodyPivot, contactShadow, auraRing, chargeRing, auraLight } = createCommonBase(
    'ignis',
    '#ff5c1a',
    '#ff9d28'
  );

  const scaleTex = createScaleMailTextures();

  const skinMat = new THREE.MeshStandardMaterial({ color: '#e6b592', roughness: 0.5, metalness: 0.05 });
  const scaleArmorMat = new THREE.MeshStandardMaterial({
    map: scaleTex.map,
    bumpMap: scaleTex.bumpMap,
    bumpScale: 0.04,
    roughnessMap: scaleTex.roughnessMap,
    roughness: 0.34,
    metalness: 0.76,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({ color: '#1d1b22', roughness: 0.26, metalness: 0.86 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: '#dfa83e', roughness: 0.22, metalness: 0.92 });
  const crimsonClothMat = new THREE.MeshStandardMaterial({ color: '#8f1622', roughness: 0.65, metalness: 0.12 });
  const capeMat = new THREE.MeshStandardMaterial({
    color: '#251916',
    roughness: 0.78,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const capeEmberMat = new THREE.MeshStandardMaterial({
    color: '#4e190e',
    emissive: new THREE.Color('#ff4500'),
    emissiveIntensity: 0.85,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const hairCrimsonMat = new THREE.MeshStandardMaterial({ color: '#a81818', roughness: 0.5, metalness: 0.12 });
  const hairFlameMat = new THREE.MeshStandardMaterial({
    color: '#ff6a00',
    emissive: new THREE.Color('#ff4800'),
    emissiveIntensity: 0.55,
    roughness: 0.42,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffbb18' });

  const flashMaterials = [scaleArmorMat, obsidianMat, goldTrimMat, crimsonClothMat];

  // Slightly taller/broader villain silhouette
  bodyPivot.scale.setScalar(1.06);

  // Hips
  const hips = new THREE.Group();
  hips.position.y = 0.88;
  bodyPivot.add(hips);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.24, 0.22, 14), obsidianMat);
  hips.add(pelvis);

  // Armored belt + gold buckle + crimson-trimmed tassets
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 16), obsidianMat);
  belt.position.y = 0.06;
  hips.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), goldTrimMat);
  buckle.position.set(0, 0.06, 0.27);
  hips.add(buckle);

  for (const side of [-1, 1]) {
    const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.06), obsidianMat);
    tasset.position.set(side * 0.22, -0.08, 0.12);
    tasset.rotation.z = side * -0.18;
    hips.add(tasset);

    const tassetGold = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.035, 0.07), goldTrimMat);
    tassetGold.position.set(side * 0.22, -0.2, 0.12);
    tassetGold.rotation.z = side * -0.18;
    hips.add(tassetGold);
  }

  // Legs
  const makeLeg = (xSign: number) => {
    const leg = new THREE.Group();
    leg.position.set(xSign * 0.155, -0.06, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.3, 8, 12), obsidianMat);
    thigh.position.y = -0.22;
    leg.add(thigh);
    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.44, 12), obsidianMat);
    greave.position.y = -0.56;
    leg.add(greave);
    const kneeTrim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.02, 8, 14), goldTrimMat);
    kneeTrim.rotation.x = Math.PI / 2;
    kneeTrim.position.y = -0.36;
    leg.add(kneeTrim);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.27), obsidianMat);
    foot.position.set(0, -0.78, 0.06);
    leg.add(foot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  hips.add(leftLeg, rightLeg);

  // Torso (Obsidian scale-mail cuirass + gold trim + crimson chest bands + high collar)
  const torso = new THREE.Group();
  torso.position.y = 0.12;
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.58, 16), scaleArmorMat);
  chest.position.y = 0.29;
  torso.add(chest);

  // High armored collar with gold rim
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.16, 16, 1, true), obsidianMat);
  collar.position.y = 0.59;
  torso.add(collar);

  const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.024, 10, 20), goldTrimMat);
  collarRim.rotation.x = Math.PI / 2;
  collarRim.position.y = 0.66;
  torso.add(collarRim);

  // Crimson & gold chest trim chevron
  const chestBand = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.036, 10, 20), crimsonClothMat);
  chestBand.rotation.x = Math.PI / 2 + 0.18;
  chestBand.position.set(0, 0.5, 0.03);
  torso.add(chestBand);

  const chestGold = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.018, 8, 20), goldTrimMat);
  chestGold.rotation.x = Math.PI / 2 + 0.18;
  chestGold.position.set(0, 0.47, 0.035);
  torso.add(chestGold);

  // Asymmetric Scorched Tattered Shoulder Cape (draped over right shoulder, flowing behind)
  const clothSegments: THREE.Object3D[] = [];
  let capeParent: THREE.Object3D = torso;
  for (let seg = 0; seg < 4; seg++) {
    const segPivot = new THREE.Group();
    if (seg === 0) {
      segPivot.position.set(0.12, 0.56, -0.22);
    } else {
      segPivot.position.set(0, -0.22, -0.14);
    }
    const w = 0.42 + seg * 0.09;
    const mat = seg === 3 ? capeEmberMat : capeMat;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, 0.032), mat);
    panel.position.set(0, -0.12, -0.06);
    panel.rotation.x = 0.42;
    segPivot.add(panel);
    capeParent.add(segPivot);
    clothSegments.push(segPivot);
    capeParent = segPivot;
  }

  // Head
  const head = new THREE.Group();
  head.position.y = 0.67;
  torso.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.215, 20, 18), skinMat);
  cranium.scale.set(0.95, 1.04, 0.98);
  cranium.position.y = 0.16;
  head.add(cranium);

  // Fierce Golden-Amber Eyes
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.033, 10, 10), eyeMat);
  leftEye.scale.set(1.25, 0.78, 0.5);
  leftEye.position.set(-0.075, 0.165, 0.195);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.075;
  head.add(leftEye, rightEye);

  // Wild Flame-Styled Hair (Crimson outer spikes + Blazing Orange-Gold inner bangs!)
  const hairBase = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 14), hairCrimsonMat);
  hairBase.position.set(0, 0.21, -0.02);
  head.add(hairBase);

  const crimsonSpikes: Array<[number, number, number, number, number, number, number]> = [
    [0, 0.49, -0.03, -0.18, 0, 0, 1.3],
    [-0.17, 0.45, -0.01, -0.1, 0, 0.58, 1.2],
    [0.17, 0.45, -0.01, -0.1, 0, -0.58, 1.2],
    [-0.25, 0.31, -0.02, 0.05, 0, 1.15, 1.1],
    [0.25, 0.31, -0.02, 0.05, 0, -1.15, 1.1],
    [0, 0.36, -0.22, -1.0, 0, 0, 1.15],
    [-0.16, 0.26, -0.19, -0.85, 0.3, 0.5, 1.05],
    [0.16, 0.26, -0.19, -0.85, -0.3, -0.5, 1.05],
  ];
  crimsonSpikes.forEach(([x, y, z, rx, ry, rz, s]) => {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.09 * s, 0.31 * s, 7), hairCrimsonMat);
    sp.position.set(x, y, z);
    sp.rotation.set(rx, ry, rz);
    head.add(sp);
  });

  // Fiery Orange-Gold Inner Hair Bangs
  const flameBangs: Array<[number, number, number, number, number, number, number]> = [
    [0, 0.38, 0.14, 0.65, 0, 0, 0.95],
    [-0.09, 0.32, 0.17, 1.45, 0, 0.28, 0.8],
    [0.09, 0.32, 0.17, 1.45, 0, -0.28, 0.8],
    [-0.04, 0.27, 0.195, 1.85, 0, 0.1, 0.72],
    [0.05, 0.27, 0.195, 1.85, 0, -0.12, 0.72],
  ];
  flameBangs.forEach(([x, y, z, rx, ry, rz, s]) => {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.072 * s, 0.25 * s, 7), hairFlameMat);
    sp.position.set(x, y, z);
    sp.rotation.set(rx, ry, rz);
    head.add(sp);
  });

  // Right Arm (Muscular arm + Obsidian-Gold Armored Gauntlet + Massive Obsidian Flame Greatsword)
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.41, 0.49, 0);
  torso.add(rightShoulder);

  const rDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), skinMat);
  rightShoulder.add(rDeltoid);

  const rUpperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.24, 8, 12), skinMat);
  rUpperArm.position.y = -0.19;
  rightShoulder.add(rUpperArm);

  const rGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.08, 0.3, 12), obsidianMat);
  rGauntlet.position.set(0, -0.45, 0.04);
  rightShoulder.add(rGauntlet);

  const rGauntletTrim = new THREE.Mesh(new THREE.TorusGeometry(0.093, 0.015, 8, 14), goldTrimMat);
  rGauntletTrim.rotation.x = Math.PI / 2;
  rGauntletTrim.position.set(0, -0.31, 0.04);
  rightShoulder.add(rGauntletTrim);

  // Massive Jagged Obsidian Flame Greatsword
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.62, 0.09);
  weaponPivot.rotation.x = Math.PI * 0.42;
  rightShoulder.add(weaponPivot);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.38, 10), obsidianMat);
  weaponPivot.add(grip);

  const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.1), obsidianMat);
  crossguard.position.y = 0.2;
  weaponPivot.add(crossguard);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.54, 0.048), obsidianMat);
  blade.position.y = 1.0;
  weaponPivot.add(blade);

  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.155, 0.38, 4), obsidianMat);
  bladeTip.rotation.y = Math.PI / 4;
  bladeTip.scale.set(1, 1, 0.3);
  bladeTip.position.y = 1.95;
  weaponPivot.add(bladeTip);

  // Animated Living Flame Meshes licking along both sides of the Obsidian Greatsword!
  const flameMeshes: THREE.Mesh[] = [];
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: '#ff5200',
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: '#ffcc33',
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (let f = 0; f < 10; f++) {
    const side = f % 2 === 0 ? 1 : -1;
    const yPos = 0.35 + Math.floor(f / 2) * 0.34;
    const mat = f % 3 === 0 ? flameInnerMat : flameOuterMat;
    const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.36, 6), mat);
    tongue.position.set(side * 0.145, yPos, (f % 3 - 1) * 0.02);
    tongue.rotation.z = side * -0.45;
    tongue.userData = { baseScaleY: 0.85 + (f % 3) * 0.25, phase: f * 1.3 };
    weaponPivot.add(tongue);
    flameMeshes.push(tongue);
  }

  // Left Arm (Heavy Asymmetric Obsidian-Gold Pauldron + Armored Gauntlet)
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(-0.41, 0.49, 0);
  torso.add(leftShoulder);

  const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), obsidianMat);
  pauldron.position.set(-0.04, 0.06, 0);
  pauldron.rotation.z = 0.32;
  leftShoulder.add(pauldron);

  const pauldronRim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.022, 8, 18), goldTrimMat);
  pauldronRim.rotation.x = Math.PI / 2;
  pauldronRim.rotation.y = -0.32;
  pauldronRim.position.set(-0.05, 0.01, 0);
  leftShoulder.add(pauldronRim);

  const lUpperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.24, 8, 12), skinMat);
  lUpperArm.position.y = -0.19;
  leftShoulder.add(lUpperArm);

  const lGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.08, 0.3, 12), obsidianMat);
  lGauntlet.position.set(0, -0.45, 0.04);
  leftShoulder.add(lGauntlet);

  enableShadows(bodyPivot);

  return {
    id: 'ignis',
    root,
    bodyPivot,
    hips,
    torso,
    head,
    leftShoulder,
    rightShoulder,
    leftLeg,
    rightLeg,
    weaponPivot,
    clothSegments,
    flameMeshes,
    auraRing,
    chargeRing,
    contactShadow,
    auraLight,
    flashMaterials,
  };
}

/**
 * Procedural articulated joint animation for Kadan & Ignis across all combat states.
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
  // Hit flash emissive pulse
  for (const mat of rig.flashMaterials) {
    if (hitFlash > 0.01) {
      mat.emissive.set('#ffffff');
      mat.emissiveIntensity = hitFlash * 1.4;
    } else if (mat.emissiveIntensity > 0.01 && mat.emissive.r > 0.9 && mat.emissive.g > 0.9) {
      mat.emissive.set('#000000');
      mat.emissiveIntensity = 0;
    }
  }

  // Reset base transforms smoothly
  rig.hips.position.y = 0.88;
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  rig.leftShoulder.rotation.set(-0.25, 0, 0.16);
  rig.rightShoulder.rotation.set(-0.35, 0, -0.18);
  rig.weaponPivot.rotation.set(Math.PI * 0.42, 0, 0);

  if (state === 'idle') {
    const breath = Math.sin(worldTime * 3.1 + (rig.id === 'kadan' ? 0 : 1.7));
    rig.hips.position.y = 0.88 + breath * 0.025;
    rig.torso.rotation.y = Math.sin(worldTime * 1.6) * 0.08;
    rig.rightShoulder.rotation.x = -0.35 + breath * 0.06;
    rig.leftShoulder.rotation.x = -0.45 - breath * 0.05;
  } else if (state === 'move') {
    const stride = worldTime * 11.5;
    const s = Math.sin(stride) * Math.min(1, 0.45 + speedNorm * 0.65);
    rig.hips.position.y = 0.88 + Math.abs(Math.cos(stride)) * 0.08;
    rig.torso.rotation.x = 0.16;
    rig.torso.rotation.y = s * 0.18;
    rig.leftLeg.rotation.x = s * 0.72;
    rig.rightLeg.rotation.x = -s * 0.72;
    rig.rightShoulder.rotation.x = -0.45 - s * 0.35;
    rig.leftShoulder.rotation.x = -0.35 + s * 0.42;
  } else if (state === 'attack') {
    const p = Math.min(1, stateTime / 0.28);
    const swing = Math.sin(p * Math.PI);
    const dir = comboStep % 2 === 0 ? 1 : -1;
    rig.torso.rotation.x = 0.22 * swing;
    rig.torso.rotation.y = dir * (-0.75 + p * 1.65);
    rig.rightShoulder.rotation.set(-1.35 + p * 1.9, dir * 0.45, -0.45 * dir);
    rig.weaponPivot.rotation.x = Math.PI * 0.45 + swing * 0.6;
    rig.leftShoulder.rotation.x = -0.55 - swing * 0.35;
    rig.hips.position.y = 0.84;
  } else if (state === 'charge') {
    const shake = Math.sin(worldTime * 42) * 0.03 * chargeRatio;
    rig.hips.position.y = 0.74 + shake;
    rig.torso.rotation.x = 0.24;
    rig.torso.rotation.y = -0.78 - chargeRatio * 0.35;
    rig.rightShoulder.rotation.set(-1.85 - chargeRatio * 0.3, 0.35, -0.55);
    rig.leftShoulder.rotation.set(-0.7, 0.25, 0.35);
    rig.leftLeg.rotation.x = -0.3;
    rig.rightLeg.rotation.x = 0.35;
  } else if (state === 'smash') {
    const p = Math.min(1, stateTime / 0.36);
    const slam = Math.sin(p * Math.PI);
    rig.hips.position.y = 0.8 + slam * 0.22;
    rig.torso.rotation.x = -0.15 + p * 0.65;
    rig.torso.rotation.y = -0.95 + p * 2.15;
    rig.rightShoulder.rotation.set(-2.1 + p * 2.95, 0.2, -0.35);
    rig.weaponPivot.rotation.x = Math.PI * 0.55 + slam * 0.75;
    rig.leftShoulder.rotation.x = -0.8;
  } else if (state === 'dodge') {
    const p = Math.min(1, stateTime / 0.28);
    rig.hips.position.y = 0.72;
    rig.torso.rotation.x = 0.52;
    rig.hips.rotation.y = p * Math.PI * 2;
    rig.leftShoulder.rotation.x = -0.9;
    rig.rightShoulder.rotation.x = -0.9;
  } else if (state === 'ultimate') {
    const p = Math.min(1, stateTime / 0.65);
    const arc = Math.sin(p * Math.PI);
    rig.hips.position.y = 0.9 + arc * 0.95;
    rig.torso.rotation.y = p * Math.PI * 4;
    rig.rightShoulder.rotation.set(-1.6, 0, -1.25);
    rig.leftShoulder.rotation.set(-1.4, 0, 1.15);
    rig.weaponPivot.rotation.x = Math.PI * 0.5;
  } else if (state === 'hitstun') {
    const wobble = Math.sin(worldTime * 30);
    rig.torso.rotation.x = -0.42;
    rig.torso.rotation.z = wobble * 0.18;
    rig.head.rotation.x = -0.25;
    rig.leftShoulder.rotation.set(-1.1, 0, 0.75);
    rig.rightShoulder.rotation.set(-1.1, 0, -0.75);
  } else if (state === 'ringout') {
    rig.hips.rotation.x = stateTime * 5.2;
    rig.hips.rotation.z = stateTime * 3.8;
    rig.leftShoulder.rotation.z = 1.4;
    rig.rightShoulder.rotation.z = -1.4;
  }

  // Flowing scarf (Kadan) or scorched cape (Ignis) physics
  for (let i = 0; i < rig.clothSegments.length; i++) {
    const seg = rig.clothSegments[i];
    const wave = Math.sin(worldTime * (6.2 + speedNorm * 5.0) - i * 0.85);
    seg.rotation.x = 0.16 + speedNorm * 0.22 + wave * (0.12 + speedNorm * 0.08);
    seg.rotation.y = Math.cos(worldTime * 4.2 - i * 0.6) * 0.14;
  }

  // Flickering living flame tongues on Ignis's Obsidian Greatsword
  for (let i = 0; i < rig.flameMeshes.length; i++) {
    const fm = rig.flameMeshes[i];
    const base = fm.userData.baseScaleY || 1;
    const ph = fm.userData.phase || 0;
    const flick = base + 0.35 * Math.sin(worldTime * 15 + ph) + 0.15 * Math.cos(worldTime * 23 + ph);
    fm.scale.set(0.85 + flick * 0.18, Math.max(0.45, flick), 0.85 + flick * 0.18);
  }

  // Charge Smash ring visual feedback
  const chargeMat = rig.chargeRing.material as THREE.MeshBasicMaterial;
  if (state === 'charge' && chargeRatio > 0.02) {
    chargeMat.opacity = 0.25 + chargeRatio * 0.65;
    const s = 0.75 + chargeRatio * 0.95;
    rig.chargeRing.scale.setScalar(s);
    rig.chargeRing.rotation.z = worldTime * 4.5;
  } else {
    chargeMat.opacity = 0;
  }

  // Aura ring subtle pulse
  const auraMat = rig.auraRing.material as THREE.MeshBasicMaterial;
  auraMat.opacity = state === 'ultimate' ? 0.9 : 0.34 + 0.1 * Math.sin(worldTime * 4);
  rig.auraRing.scale.setScalar(state === 'ultimate' ? 1.85 : 1 + 0.04 * Math.sin(worldTime * 4));
}
