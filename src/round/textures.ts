import * as THREE from 'three';

export interface MarbleTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export interface ScaleTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface OriginalVfxTextures {
  frostNova: THREE.Texture;
  starCircle: THREE.Texture;
  ignisCrater: THREE.Texture;
  kadanShield: THREE.Texture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, isColor = true, repeat = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  if (repeat > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Loads authentic SNSHero original-game VFX & ultimate textures from public/quest-assets/arena/.
 */
export function loadOriginalVfxTextures(): OriginalVfxTextures {
  const loader = new THREE.TextureLoader();
  const load = (url: string) => {
    const tex = loader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };
  return {
    frostNova: load('/quest-assets/arena/vfx_frost_nova.webp'),
    starCircle: load('/quest-assets/arena/vfx_star_circle.webp'),
    ignisCrater: load('/quest-assets/arena/ult_ignis_crater.webp'),
    kadanShield: load('/quest-assets/arena/ult_kadan_shield.webp'),
  };
}

/**
 * Generates high-detail carved Red Court Royal Colosseum floor PBR textures:
 * weathered crimson-basalt flagstones, inlaid antique gold Greek-key/royal filigree,
 * dark carved joints, subtle specular patina, and glowing subterranean mana-rune seams.
 */
export function createMarbleArenaTextures(): MarbleTextureSet {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;

  const [albedoC, aCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [emissC, eCtx] = makeCanvas(size, size);

  // Rich weathered royal stone & deep crimson marble foundation
  const bgGrad = aCtx.createRadialGradient(cx, cy, 20, cx, cy, size * 0.5);
  bgGrad.addColorStop(0, '#3a1b20');
  bgGrad.addColorStop(0.28, '#2b1319');
  bgGrad.addColorStop(0.58, '#210e14');
  bgGrad.addColorStop(0.84, '#2a1217');
  bgGrad.addColorStop(1, '#14080b');
  aCtx.fillStyle = bgGrad;
  aCtx.fillRect(0, 0, size, size);

  // Higher matte stone roughness (prevents harsh mirror-white specular washout!)
  rCtx.fillStyle = '#9a9a9a';
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  let seed = 8831;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Concentric carved ashlar stone rings (colosseum masonry look inspired by floor_colosseum.webp!)
  const ringRadii = [88, 155, 225, 300, 376, 438, 478, 508];
  for (let rIdx = 0; rIdx < ringRadii.length - 1; rIdx++) {
    const r0 = ringRadii[rIdx];
    const r1 = ringRadii[rIdx + 1];
    const blocks = 12 + rIdx * 6;
    const step = (Math.PI * 2) / blocks;
    const angleOffset = (rIdx % 2) * (step * 0.5);

    for (let b = 0; b < blocks; b++) {
      const a0 = b * step + angleOffset;
      const a1 = a0 + step;
      const shade = rand();
      const isCrimsonSlab = rIdx === 1 || rIdx === 4 || (rIdx === 2 && b % 2 === 0);

      // Stone slab fill with natural tonal variation
      const rCol = isCrimsonSlab
        ? Math.floor(62 + shade * 22)
        : Math.floor(54 + shade * 20);
      const gCol = isCrimsonSlab
        ? Math.floor(20 + shade * 10)
        : Math.floor(42 + shade * 16);
      const bCol = isCrimsonSlab
        ? Math.floor(27 + shade * 12)
        : Math.floor(44 + shade * 16);

      aCtx.beginPath();
      aCtx.arc(cx, cy, r1 - 2, a0 + 0.008, a1 - 0.008);
      aCtx.arc(cx, cy, r0 + 2, a1 - 0.008, a0 + 0.008, true);
      aCtx.closePath();
      aCtx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
      aCtx.fill();
      aCtx.strokeStyle = 'rgba(10, 4, 7, 0.85)';
      aCtx.lineWidth = 3.2;
      aCtx.stroke();

      // Raised bevel in bump map
      bCtx.beginPath();
      bCtx.arc(cx, cy, r1 - 3, a0 + 0.012, a1 - 0.012);
      bCtx.arc(cx, cy, r0 + 3, a1 - 0.012, a0 + 0.012, true);
      bCtx.closePath();
      const bv = Math.floor(138 + shade * 38);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fill();
      bCtx.strokeStyle = '#242424';
      bCtx.lineWidth = 4.5;
      bCtx.stroke();

      // Roughness variation per stone tile
      const rv = Math.floor(125 + shade * 65);
      rCtx.beginPath();
      rCtx.arc(cx, cy, r1 - 2, a0 + 0.008, a1 - 0.008);
      rCtx.arc(cx, cy, r0 + 2, a1 - 0.008, a0 + 0.008, true);
      rCtx.closePath();
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fill();
    }
  }

  // Fine mineral grain & weathering cracks across stonework
  for (let i = 0; i < 240; i++) {
    const rad = 25 + rand() * 465;
    const ang = rand() * Math.PI * 2;
    let x = cx + Math.cos(ang) * rad;
    let y = cy + Math.sin(ang) * rad;
    aCtx.beginPath();
    bCtx.beginPath();
    aCtx.moveTo(x, y);
    bCtx.moveTo(x, y);
    let dir = rand() * Math.PI * 2;
    const segs = 3 + Math.floor(rand() * 5);
    for (let s = 0; s < segs; s++) {
      dir += (rand() - 0.5) * 1.1;
      x += Math.cos(dir) * (5 + rand() * 12);
      y += Math.sin(dir) * (5 + rand() * 12);
      aCtx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }
    aCtx.strokeStyle = `rgba(12, 5, 8, ${0.22 + rand() * 0.25})`;
    aCtx.lineWidth = 1.2;
    aCtx.stroke();
    bCtx.strokeStyle = '#323232';
    bCtx.lineWidth = 1.5;
    bCtx.stroke();
  }

  // Inlaid Antique Royal Gold Rings + Ornate Greek-Key Fretwork Band (colosseum luxury!)
  const drawInlayRing = (radius: number, width: number, emissiveAlpha = 0) => {
    aCtx.strokeStyle = '#b98834';
    aCtx.lineWidth = width;
    aCtx.beginPath();
    aCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    aCtx.stroke();

    aCtx.strokeStyle = '#e7c268';
    aCtx.lineWidth = Math.max(1.5, width * 0.36);
    aCtx.beginPath();
    aCtx.arc(cx, cy, radius - width * 0.14, 0, Math.PI * 2);
    aCtx.stroke();

    rCtx.strokeStyle = '#484848';
    rCtx.lineWidth = width;
    rCtx.beginPath();
    rCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    rCtx.stroke();

    bCtx.strokeStyle = '#d4d4d4';
    bCtx.lineWidth = width;
    bCtx.beginPath();
    bCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    bCtx.stroke();

    if (emissiveAlpha > 0) {
      eCtx.strokeStyle = `rgba(255, 110, 42, ${emissiveAlpha})`;
      eCtx.lineWidth = width * 1.1;
      eCtx.beginPath();
      eCtx.arc(cx, cy, radius, 0, Math.PI * 2);
      eCtx.stroke();
    }
  };

  drawInlayRing(88, 7, 0.18);
  drawInlayRing(225, 8, 0.08);
  drawInlayRing(300, 10, 0.12);
  drawInlayRing(438, 12, 0.32);
  drawInlayRing(476, 14, 0.65);

  // Decorative Colosseum Fret / Rune Pattern along the r=262 band
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const x1 = cx + Math.cos(a) * 240;
    const y1 = cy + Math.sin(a) * 240;
    const x2 = cx + Math.cos(a) * 284;
    const y2 = cy + Math.sin(a) * 284;
    aCtx.strokeStyle = i % 2 === 0 ? '#c9963b' : '#7b222e';
    aCtx.lineWidth = 4;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    bCtx.strokeStyle = '#bdbdbd';
    bCtx.lineWidth = 4;
    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();
  }

  // 8 Major Radial Royal Gold Spokes
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x1 = cx + Math.cos(a) * 88;
    const y1 = cy + Math.sin(a) * 88;
    const x2 = cx + Math.cos(a) * 438;
    const y2 = cy + Math.sin(a) * 438;
    aCtx.strokeStyle = '#b88530';
    aCtx.lineWidth = 6;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();
  }

  // Center Royal Red Court Sun-Rose Medallion
  aCtx.save();
  aCtx.translate(cx, cy);
  eCtx.save();
  eCtx.translate(cx, cy);
  aCtx.beginPath();
  aCtx.arc(0, 0, 82, 0, Math.PI * 2);
  aCtx.fillStyle = '#38121a';
  aCtx.fill();

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const len = i % 2 === 0 ? 148 : 96;
    const w = i % 2 === 0 ? 15 : 10;
    aCtx.save();
    aCtx.rotate(ang);
    aCtx.beginPath();
    aCtx.moveTo(0, -len);
    aCtx.lineTo(w, -22);
    aCtx.lineTo(0, -8);
    aCtx.lineTo(-w, -22);
    aCtx.closePath();
    aCtx.fillStyle = i % 2 === 0 ? '#c89238' : '#7e1a28';
    aCtx.fill();
    aCtx.strokeStyle = '#ebd082';
    aCtx.lineWidth = 2;
    aCtx.stroke();
    aCtx.restore();

    if (i % 2 === 0) {
      eCtx.save();
      eCtx.rotate(ang);
      eCtx.beginPath();
      eCtx.moveTo(0, -len + 18);
      eCtx.lineTo(3, -34);
      eCtx.lineTo(-3, -34);
      eCtx.closePath();
      eCtx.fillStyle = 'rgba(255, 130, 52, 0.25)';
      eCtx.fill();
      eCtx.restore();
    }
  }
  aCtx.restore();
  eCtx.restore();

  // Outer Perimeter Runic Danger Marks (between r=444 and r=470)
  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    const x1 = cx + Math.cos(ang) * 444;
    const y1 = cy + Math.sin(ang) * 444;
    const x2 = cx + Math.cos(ang) * 468;
    const y2 = cy + Math.sin(ang) * 468;
    aCtx.strokeStyle = '#dca948';
    aCtx.lineWidth = 3.5;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    eCtx.strokeStyle = 'rgba(255, 76, 36, 0.65)';
    eCtx.lineWidth = 4;
    eCtx.beginPath();
    eCtx.moveTo(x1, y1);
    eCtx.lineTo(x2, y2);
    eCtx.stroke();
  }

  return {
    map: finalizeTexture(albedoC, true),
    roughnessMap: finalizeTexture(roughC, false),
    bumpMap: finalizeTexture(bumpC, false),
    emissiveMap: finalizeTexture(emissC, true),
  };
}

/**
 * Generates carved palace wall stonework texture for Red Court colosseum pillars & gothic arches.
 */
export function createStoneWallTextures(): ScaleTextureSet {
  const size = 256;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  aCtx.fillStyle = '#3b2429';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + off;
      const y = r * rh;
      const v = ((r * 17 + c * 31) & 15) / 15;
      const R = Math.floor(68 + v * 28);
      const G = Math.floor(38 + v * 20);
      const B = Math.floor(42 + v * 18);

      aCtx.fillStyle = `rgb(${R},${G},${B})`;
      aCtx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      aCtx.strokeStyle = '#1b0d11';
      aCtx.lineWidth = 2.5;
      aCtx.strokeRect(x + 1, y + 1, cw - 2, rh - 2);

      const bv = Math.floor(150 + v * 50);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
    }
  }

  return {
    map: finalizeTexture(albedoC, true, 3),
    bumpMap: finalizeTexture(bumpC, false, 3),
    roughnessMap: finalizeTexture(roughC, false, 3),
  };
}

/**
 * Generates high-detail anime sculpted face texture mapped to the front of Kadan's or Ignis's head.
 */
export function createAnimeFaceTexture(hero: 'kadan' | 'ignis'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const skinBase = hero === 'kadan' ? '#dfa884' : '#d89d78';
  const skinShade = hero === 'kadan' ? '#be825d' : '#b57652';

  // Soft warm anime skin gradient (never washes out under rim/fill lighting)
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, skinBase);
  g.addColorStop(0.62, skinBase);
  g.addColorStop(1, skinShade);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Sculpted forehead & cheekbone warm shading
  ctx.fillStyle = 'rgba(150, 72, 48, 0.16)';
  ctx.beginPath();
  ctx.ellipse(202, 310, 26, 14, 0, 0, Math.PI * 2);
  ctx.ellipse(310, 310, 26, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawEye = (cx: number, flip: number) => {
    ctx.save();
    ctx.translate(cx, 280);
    ctx.scale(flip, 1);

    // Sclera (tighter frontal spacing so eyes sit naturally on front of face!)
    ctx.beginPath();
    ctx.moveTo(-24, 2);
    ctx.quadraticCurveTo(-6, -18, 20, -11);
    ctx.quadraticCurveTo(25, 6, 17, 15);
    ctx.quadraticCurveTo(-5, 19, -24, 2);
    ctx.closePath();
    ctx.fillStyle = '#f8fcff';
    ctx.fill();

    // Vivid Iris gradient
    const irisGrad = ctx.createRadialGradient(-1, 2, 2, -1, 1, 15);
    if (hero === 'kadan') {
      irisGrad.addColorStop(0, '#072244');
      irisGrad.addColorStop(0.35, '#0ea5e9');
      irisGrad.addColorStop(0.75, '#7deeff');
      irisGrad.addColorStop(1, '#082f57');
    } else {
      irisGrad.addColorStop(0, '#440c02');
      irisGrad.addColorStop(0.35, '#ea580c');
      irisGrad.addColorStop(0.75, '#fde047');
      irisGrad.addColorStop(1, '#7c1a04');
    }
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(-1, 2, 13.5, 14.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = irisGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-1, 2, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = '#09080c';
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-5.5, -4, 3.6, 0, Math.PI * 2);
    ctx.arc(4, 4.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bold upper anime lash
    ctx.strokeStyle = '#140c0e';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, 3);
    ctx.quadraticCurveTo(-6, -20, 22, -11);
    ctx.stroke();

    // Determined eyebrows
    ctx.strokeStyle = hero === 'kadan' ? '#2c160c' : '#6e0e0a';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    if (hero === 'kadan') {
      ctx.moveTo(-26, -22);
      ctx.quadraticCurveTo(-2, -26, 22, -16);
    } else {
      ctx.moveTo(-28, -26);
      ctx.quadraticCurveTo(-2, -22, 23, -12);
    }
    ctx.stroke();

    ctx.restore();
  };

  // Frontal 60° face zone centered at u=0.5 (x=256)
  drawEye(222, 1);
  drawEye(290, -1);

  // Crisp anime nose shadow
  ctx.strokeStyle = 'rgba(110, 56, 38, 0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 298);
  ctx.lineTo(253, 322);
  ctx.lineTo(259, 325);
  ctx.stroke();

  // Mouth (Kadan: determined set; Ignis: bold confident battle grin)
  if (hero === 'kadan') {
    ctx.strokeStyle = '#52241c';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(240, 352);
    ctx.quadraticCurveTo(256, 357, 272, 350);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#fff8ef';
    ctx.strokeStyle = '#38120e';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(236, 348);
    ctx.quadraticCurveTo(257, 356, 278, 342);
    ctx.quadraticCurveTo(258, 368, 236, 348);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  return finalizeTexture(c, true);
}

/**
 * Generates dark obsidian metallic dragon-scale armor texture for Ignis's cuirass & tassets.
 */
export function createScaleMailTextures(): ScaleTextureSet {
  const size = 256;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  aCtx.fillStyle = '#151319';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#282828';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#656565';
  rCtx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 10;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let row = -1; row <= rows; row++) {
    for (let col = -1; col <= cols; col++) {
      const offsetX = row % 2 === 0 ? 0 : cellW * 0.5;
      const x = col * cellW + offsetX;
      const y = row * cellH;

      const drawScale = (ctx: CanvasRenderingContext2D, fill: string | CanvasGradient, stroke: string) => {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + cellW * 0.49, y + cellH * 0.5);
        ctx.quadraticCurveTo(x, y + cellH * 1.18, x - cellW * 0.49, y + cellH * 0.5);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      };

      const gA = aCtx.createLinearGradient(x, y, x, y + cellH);
      gA.addColorStop(0, '#44404e');
      gA.addColorStop(0.5, '#25222c');
      gA.addColorStop(1, '#100e14');
      drawScale(aCtx, gA, '#09080c');

      const gB = bCtx.createLinearGradient(x, y, x, y + cellH);
      gB.addColorStop(0, '#ebebeb');
      gB.addColorStop(0.65, '#9e9e9e');
      gB.addColorStop(1, '#1e1e1e');
      drawScale(bCtx, gB, '#101010');

      drawScale(rCtx, '#424242', '#a8a8a8');
    }
  }

  return {
    map: finalizeTexture(albedoC, true, 2),
    bumpMap: finalizeTexture(bumpC, false, 2),
    roughnessMap: finalizeTexture(roughC, false, 2),
  };
}

/**
 * Generates Kadan's fitted dark slate-navy leather vest texture with stitched paneling.
 */
export function createKadanVestTextures(): ScaleTextureSet {
  const size = 256;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  aCtx.fillStyle = '#232c3d';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#8e8e8e';
  rCtx.fillRect(0, 0, size, size);

  // Subtle leather grain + stitched seam ribs matching 041_Kadan.webp
  const seams = [64, 128, 192];
  for (const sx of seams) {
    aCtx.strokeStyle = '#131823';
    aCtx.lineWidth = 5;
    aCtx.beginPath();
    aCtx.moveTo(sx, 0);
    aCtx.lineTo(sx, size);
    aCtx.stroke();

    aCtx.strokeStyle = '#3a4760';
    aCtx.lineWidth = 2;
    aCtx.setLineDash([6, 5]);
    aCtx.beginPath();
    aCtx.moveTo(sx - 6, 0);
    aCtx.lineTo(sx - 6, size);
    aCtx.moveTo(sx + 6, 0);
    aCtx.lineTo(sx + 6, size);
    aCtx.stroke();
    aCtx.setLineDash([]);

    bCtx.strokeStyle = '#383838';
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.moveTo(sx, 0);
    bCtx.lineTo(sx, size);
    bCtx.stroke();
  }

  return {
    map: finalizeTexture(albedoC, true),
    bumpMap: finalizeTexture(bumpC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Generates Ignis's scorched ember-edged tattered cape texture (dark top, glowing charred ember hem & holes!).
 */
export function createScorchedCapeTextures(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const [albedoC, aCtx] = makeCanvas(256, 512);
  const [emissC, eCtx] = makeCanvas(256, 512);
  const [alphaC, alCtx] = makeCanvas(256, 512);

  const gA = aCtx.createLinearGradient(0, 0, 0, 512);
  gA.addColorStop(0, '#221815');
  gA.addColorStop(0.55, '#2b1812');
  gA.addColorStop(0.82, '#69210e');
  gA.addColorStop(1, '#9a3110');
  aCtx.fillStyle = gA;
  aCtx.fillRect(0, 0, 256, 512);

  const gE = eCtx.createLinearGradient(0, 0, 0, 512);
  gE.addColorStop(0, '#000000');
  gE.addColorStop(0.72, '#180400');
  gE.addColorStop(0.9, '#b83204');
  gE.addColorStop(1, '#ff6a10');
  eCtx.fillStyle = gE;
  eCtx.fillRect(0, 0, 256, 512);

  // Alpha mask with dramatic jagged tattered hem and battle burn holes matching 011_Ignis.webp!
  alCtx.fillStyle = '#ffffff';
  alCtx.fillRect(0, 0, 256, 440);
  alCtx.fillStyle = '#000000';
  alCtx.fillRect(0, 440, 256, 72);

  // Jagged flame-torn teeth at bottom
  alCtx.fillStyle = '#ffffff';
  const teeth = [
    [0, 430, 28, 505, 52, 435],
    [45, 432, 78, 490, 102, 425],
    [96, 428, 128, 510, 158, 435],
    [152, 430, 188, 496, 212, 428],
    [206, 428, 236, 502, 256, 432],
  ];
  for (const [x1, y1, x2, y2, x3, y3] of teeth) {
    alCtx.beginPath();
    alCtx.moveTo(x1, y1);
    alCtx.lineTo(x2, y2);
    alCtx.lineTo(x3, y3);
    alCtx.closePath();
    alCtx.fill();
  }

  // Burned battle holes in lower cape
  const holes = [
    [54, 385, 11, 18],
    [176, 368, 9, 14],
    [122, 412, 8, 12],
    [214, 405, 7, 11],
  ];
  for (const [hx, hy, rx, ry] of holes) {
    alCtx.fillStyle = '#000000';
    alCtx.beginPath();
    alCtx.ellipse(hx, hy, rx, ry, 0.2, 0, Math.PI * 2);
    alCtx.fill();

    // Glowing ember outline around burn hole
    eCtx.strokeStyle = '#ff6a18';
    eCtx.lineWidth = 4;
    eCtx.beginPath();
    eCtx.ellipse(hx, hy, rx + 3, ry + 3, 0.2, 0, Math.PI * 2);
    eCtx.stroke();
  }

  return {
    map: finalizeTexture(albedoC, true),
    emissiveMap: finalizeTexture(emissC, true),
    alphaMap: finalizeTexture(alphaC, false),
  };
}

/**
 * Generates Kadan's heater shield face texture with crisp glowing cyan-ice snowflake emblem (matching 041_Kadan.webp).
 */
export function createKadanShieldTexture(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [emissC, eCtx] = makeCanvas(size, size);

  const grad = aCtx.createRadialGradient(cx, cy, 24, cx, cy, size * 0.54);
  grad.addColorStop(0, '#364156');
  grad.addColorStop(0.65, '#252d3c');
  grad.addColorStop(1, '#181e29');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  // Brushed metal concentric sheen
  aCtx.strokeStyle = 'rgba(180, 210, 245, 0.12)';
  aCtx.lineWidth = 3;
  aCtx.beginPath();
  aCtx.arc(cx, cy, 195, 0, Math.PI * 2);
  aCtx.stroke();

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const drawSnowflake = (ctx: CanvasRenderingContext2D, color: string, glow: string, lw: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 20;
    ctx.lineCap = 'round';
    ctx.lineWidth = lw;

    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i / 6) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -162);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-38, -68);
      ctx.lineTo(0, -98);
      ctx.lineTo(38, -68);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-46, -110);
      ctx.lineTo(0, -142);
      ctx.lineTo(46, -110);
      ctx.stroke();

      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };

  drawSnowflake(aCtx, '#def8ff', '#38bdf8', 15);
  drawSnowflake(eCtx, '#80ecff', '#38bdf8', 20);

  return {
    map: finalizeTexture(albedoC, true),
    emissiveMap: finalizeTexture(emissC, true),
  };
}

/**
 * Generates glowing cyan-ice rune strip for Kadan's broadsword fuller (matching 041_Kadan.webp).
 */
export function createKadanRuneTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 512);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 128, 512);

  ctx.strokeStyle = '#85f2ff';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 14;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawRune = (y: number, variant: number) => {
    ctx.save();
    ctx.translate(64, y);
    ctx.beginPath();
    if (variant % 4 === 0) {
      ctx.moveTo(0, -20); ctx.lineTo(0, 20);
      ctx.moveTo(-16, -6); ctx.lineTo(16, -18);
      ctx.moveTo(-14, 14); ctx.lineTo(14, 2);
    } else if (variant % 4 === 1) {
      ctx.moveTo(-16, -18); ctx.lineTo(16, 18);
      ctx.moveTo(16, -18); ctx.lineTo(-16, 18);
      ctx.moveTo(0, -22); ctx.lineTo(0, 22);
    } else if (variant % 4 === 2) {
      ctx.moveTo(-14, 18); ctx.lineTo(0, -20); ctx.lineTo(14, 18);
      ctx.moveTo(-12, 4); ctx.lineTo(14, -4);
    } else {
      ctx.moveTo(-14, -18); ctx.lineTo(14, -18); ctx.lineTo(-14, 18); ctx.lineTo(14, 18);
    }
    ctx.stroke();
    ctx.restore();
  };

  for (let i = 0; i < 7; i++) {
    drawRune(64 + i * 62, i);
  }

  return finalizeTexture(c, true);
}

/**
 * Generates volcanic magma-cracked meteor rock texture for Ignis's Meteor Summon ultimate.
 */
export function createMagmaRockTextures(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const [aC, aCtx] = makeCanvas(256, 256);
  const [eC, eCtx] = makeCanvas(256, 256);

  aCtx.fillStyle = '#331d16';
  aCtx.fillRect(0, 0, 256, 256);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 256, 256);

  // Polygonal volcanic crust plates with glowing lava cracks
  let s = 313;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 24; i++) pts.push([r() * 256, r() * 256]);

  eCtx.strokeStyle = '#ff6a00';
  eCtx.lineWidth = 7;
  aCtx.strokeStyle = '#ff8c20';
  aCtx.lineWidth = 5;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d < 85) {
        eCtx.beginPath();
        eCtx.moveTo(pts[i][0], pts[i][1]);
        eCtx.lineTo(pts[j][0], pts[j][1]);
        eCtx.stroke();

        aCtx.beginPath();
        aCtx.moveTo(pts[i][0], pts[i][1]);
        aCtx.lineTo(pts[j][0], pts[j][1]);
        aCtx.stroke();
      }
    }
  }
  eCtx.strokeStyle = '#ffe066';
  eCtx.lineWidth = 2.5;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d < 78) {
        eCtx.beginPath();
        eCtx.moveTo(pts[i][0], pts[i][1]);
        eCtx.lineTo(pts[j][0], pts[j][1]);
        eCtx.stroke();
      }
    }
  }

  return {
    map: finalizeTexture(aC, true),
    emissiveMap: finalizeTexture(eC, true),
  };
}

/**
 * Generates royal crimson & gold velvet banner texture for the Red Court palace background.
 */
export function createBannerTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#6a0c1b');
  grad.addColorStop(0.55, '#8e1324');
  grad.addColorStop(1, '#3a060e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Ornate double gold trim
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(14, 0, 12, 512);
  ctx.fillRect(230, 0, 12, 512);
  ctx.fillRect(34, 0, 4, 512);
  ctx.fillRect(218, 0, 4, 512);

  // Royal Red Court golden crest
  ctx.strokeStyle = '#f2c968';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 190, 54, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(128, 102);
  ctx.lineTo(158, 190);
  ctx.lineTo(128, 278);
  ctx.lineTo(98, 190);
  ctx.closePath();
  ctx.fillStyle = '#d9a441';
  ctx.fill();

  return finalizeTexture(c, true);
}

/**
 * Soft dark ambient occlusion contact shadow texture.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, 'rgba(4, 1, 3, 0.92)');
  g.addColorStop(0.45, 'rgba(7, 2, 5, 0.62)');
  g.addColorStop(0.75, 'rgba(8, 3, 6, 0.2)');
  g.addColorStop(1, 'rgba(8, 3, 6, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(c, true);
}

/**
 * Luminous circular sprite texture for glowing particles, embers, and background candle bokeh orbs.
 */
export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.28, 'rgba(255, 240, 200, 0.88)');
  g.addColorStop(0.62, 'rgba(255, 170, 90, 0.35)');
  g.addColorStop(1, 'rgba(255, 120, 40, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(c, true);
}
