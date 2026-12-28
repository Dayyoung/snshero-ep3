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
 * Generates high-detail Red Court circular arena floor PBR textures:
 * polished crimson-obsidian marble, ornate gold filigree rings, battle scratches, and glowing danger rim.
 */
export function createMarbleArenaTextures(): MarbleTextureSet {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;

  const [albedoC, aCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [emissC, eCtx] = makeCanvas(size, size);

  // Base polished crimson-obsidian marble gradient
  const bgGrad = aCtx.createRadialGradient(cx, cy, 30, cx, cy, size * 0.5);
  bgGrad.addColorStop(0, '#3a141b');
  bgGrad.addColorStop(0.35, '#270d14');
  bgGrad.addColorStop(0.72, '#1c0a10');
  bgGrad.addColorStop(0.92, '#2d1016');
  bgGrad.addColorStop(1, '#120508');
  aCtx.fillStyle = bgGrad;
  aCtx.fillRect(0, 0, size, size);

  // Base roughness (low = glossy marble, higher near scratches/grooves)
  rCtx.fillStyle = '#383838';
  rCtx.fillRect(0, 0, size, size);

  // Base bump (mid-grey)
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Base emissive (black)
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random for rich marble veining & battle scratches
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Organic crimson & pale-gold marble veins
  for (let i = 0; i < 65; i++) {
    let x = rand() * size;
    let y = rand() * size;
    const isGoldVein = i % 5 === 0;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    const steps = 16 + Math.floor(rand() * 20);
    let angle = rand() * Math.PI * 2;
    for (let s = 0; s < steps; s++) {
      angle += (rand() - 0.5) * 0.9;
      x += Math.cos(angle) * 24;
      y += Math.sin(angle) * 24;
      aCtx.lineTo(x, y);
      rCtx.lineTo(x, y);
    }
    aCtx.strokeStyle = isGoldVein
      ? `rgba(218, 165, 72, ${0.06 + rand() * 0.08})`
      : `rgba(145, 38, 52, ${0.08 + rand() * 0.14})`;
    aCtx.lineWidth = isGoldVein ? 1.5 + rand() * 2 : 2 + rand() * 5;
    aCtx.stroke();

    rCtx.strokeStyle = isGoldVein ? 'rgba(30,30,30,0.4)' : 'rgba(90,90,90,0.25)';
    rCtx.lineWidth = 2;
    rCtx.stroke();
  }

  // Radial marble slab seams (16 segments)
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const x1 = cx + Math.cos(ang) * 90;
    const y1 = cy + Math.sin(ang) * 90;
    const x2 = cx + Math.cos(ang) * (size * 0.485);
    const y2 = cy + Math.sin(ang) * (size * 0.485);

    aCtx.strokeStyle = 'rgba(12, 4, 7, 0.72)';
    aCtx.lineWidth = 3;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    bCtx.strokeStyle = '#303030';
    bCtx.lineWidth = 4;
    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();

    rCtx.strokeStyle = '#c8c8c8';
    rCtx.lineWidth = 4;
    rCtx.beginPath();
    rCtx.moveTo(x1, y1);
    rCtx.lineTo(x2, y2);
    rCtx.stroke();
  }

  // Ornate inlaid gold concentric rings
  const drawGoldRing = (radius: number, width: number, emissiveAlpha = 0) => {
    aCtx.strokeStyle = '#d9a441';
    aCtx.lineWidth = width;
    aCtx.beginPath();
    aCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    aCtx.stroke();

    // Inner bright metallic highlight
    aCtx.strokeStyle = '#f6d57a';
    aCtx.lineWidth = Math.max(1, width * 0.35);
    aCtx.beginPath();
    aCtx.arc(cx, cy, radius - width * 0.15, 0, Math.PI * 2);
    aCtx.stroke();

    // Low roughness on gold inlay
    rCtx.strokeStyle = '#222222';
    rCtx.lineWidth = width;
    rCtx.beginPath();
    rCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    rCtx.stroke();

    // Slightly raised bump
    bCtx.strokeStyle = '#b4b4b4';
    bCtx.lineWidth = width;
    bCtx.beginPath();
    bCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    bCtx.stroke();

    if (emissiveAlpha > 0) {
      eCtx.strokeStyle = `rgba(255, 110, 45, ${emissiveAlpha})`;
      eCtx.lineWidth = width * 1.4;
      eCtx.beginPath();
      eCtx.arc(cx, cy, radius, 0, Math.PI * 2);
      eCtx.stroke();
    }
  };

  drawGoldRing(92, 6, 0.25);
  drawGoldRing(195, 4, 0.08);
  drawGoldRing(320, 7, 0.15);
  drawGoldRing(442, 12, 0.45);
  drawGoldRing(472, 16, 0.85);

  // Center Red Court 8-point royal compass emblem
  aCtx.save();
  aCtx.translate(cx, cy);
  eCtx.save();
  eCtx.translate(cx, cy);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const len = i % 2 === 0 ? 185 : 120;
    const w = i % 2 === 0 ? 18 : 11;
    aCtx.save();
    aCtx.rotate(ang);
    aCtx.beginPath();
    aCtx.moveTo(0, -len);
    aCtx.lineTo(w, -28);
    aCtx.lineTo(0, -10);
    aCtx.lineTo(-w, -28);
    aCtx.closePath();
    aCtx.fillStyle = i % 2 === 0 ? '#c99335' : '#8d2432';
    aCtx.fill();
    aCtx.strokeStyle = '#f2cf78';
    aCtx.lineWidth = 2;
    aCtx.stroke();
    aCtx.restore();

    if (i % 2 === 0) {
      eCtx.save();
      eCtx.rotate(ang);
      eCtx.beginPath();
      eCtx.moveTo(0, -len + 12);
      eCtx.lineTo(4, -36);
      eCtx.lineTo(-4, -36);
      eCtx.closePath();
      eCtx.fillStyle = 'rgba(255, 130, 50, 0.32)';
      eCtx.fill();
      eCtx.restore();
    }
  }
  aCtx.restore();
  eCtx.restore();

  // Outer danger-zone crimson rune ticks between r=442 and r=472
  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    const x1 = cx + Math.cos(ang) * 448;
    const y1 = cy + Math.sin(ang) * 448;
    const x2 = cx + Math.cos(ang) * 465;
    const y2 = cy + Math.sin(ang) * 465;
    aCtx.strokeStyle = '#f2c15a';
    aCtx.lineWidth = 3;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    eCtx.strokeStyle = 'rgba(255, 70, 35, 0.72)';
    eCtx.lineWidth = 4;
    eCtx.beginPath();
    eCtx.moveTo(x1, y1);
    eCtx.lineTo(x2, y2);
    eCtx.stroke();
  }

  // Fine sword-fight battle scratches across the polished floor
  for (let i = 0; i < 180; i++) {
    const r = 40 + rand() * 400;
    const ang = rand() * Math.PI * 2;
    const sx = cx + Math.cos(ang) * r;
    const sy = cy + Math.sin(ang) * r;
    const dir = rand() * Math.PI * 2;
    const len = 8 + rand() * 34;
    const ex = sx + Math.cos(dir) * len;
    const ey = sy + Math.sin(dir) * len;

    aCtx.strokeStyle = `rgba(245, 220, 210, ${0.03 + rand() * 0.06})`;
    aCtx.lineWidth = 0.8 + rand() * 1.1;
    aCtx.beginPath();
    aCtx.moveTo(sx, sy);
    aCtx.lineTo(ex, ey);
    aCtx.stroke();

    rCtx.strokeStyle = `rgba(210, 210, 210, ${0.25 + rand() * 0.45})`;
    rCtx.lineWidth = 1.4;
    rCtx.beginPath();
    rCtx.moveTo(sx, sy);
    rCtx.lineTo(ex, ey);
    rCtx.stroke();

    bCtx.strokeStyle = '#505050';
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.moveTo(sx, sy);
    bCtx.lineTo(ex, ey);
    bCtx.stroke();
  }

  return {
    map: finalizeTexture(albedoC, true),
    roughnessMap: finalizeTexture(roughC, false),
    bumpMap: finalizeTexture(bumpC, false),
    emissiveMap: finalizeTexture(emissC, true),
  };
}

/**
 * Generates dark obsidian metallic scale-mail texture for Ignis's armor cuirass.
 */
export function createScaleMailTextures(): ScaleTextureSet {
  const size = 256;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  aCtx.fillStyle = '#18161c';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#606060';
  rCtx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 10;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let row = -1; row <= rows; row++) {
    for (let col = -1; col <= cols; col++) {
      const offsetX = (row % 2 === 0 ? 0 : cellW * 0.5);
      const x = col * cellW + offsetX;
      const y = row * cellH;

      // Scale shield shape
      const drawScale = (ctx: CanvasRenderingContext2D, fill: string | CanvasGradient, stroke: string) => {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + cellW * 0.48, y + cellH * 0.52);
        ctx.quadraticCurveTo(x, y + cellH * 1.15, x - cellW * 0.48, y + cellH * 0.52);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      };

      const gA = aCtx.createLinearGradient(x, y, x, y + cellH);
      gA.addColorStop(0, '#3a3742');
      gA.addColorStop(0.55, '#25232b');
      gA.addColorStop(1, '#121016');
      drawScale(aCtx, gA, '#0a090d');

      const gB = bCtx.createLinearGradient(x, y, x, y + cellH);
      gB.addColorStop(0, '#e0e0e0');
      gB.addColorStop(0.7, '#999999');
      gB.addColorStop(1, '#222222');
      drawScale(bCtx, gB, '#111111');

      drawScale(rCtx, '#484848', '#a0a0a0');
    }
  }

  return {
    map: finalizeTexture(albedoC, true, 2),
    bumpMap: finalizeTexture(bumpC, false, 2),
    roughnessMap: finalizeTexture(roughC, false, 2),
  };
}

/**
 * Generates Kadan's heater shield face texture with glowing cyan-ice snowflake emblem (matching 041_Kadan.webp).
 */
export function createKadanShieldTexture(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [emissC, eCtx] = makeCanvas(size, size);

  const grad = aCtx.createRadialGradient(cx, cy, 30, cx, cy, size * 0.55);
  grad.addColorStop(0, '#333d4f');
  grad.addColorStop(0.7, '#252c39');
  grad.addColorStop(1, '#1a1f29');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const drawSnowflake = (ctx: CanvasRenderingContext2D, color: string, glow: string, lw: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 18;
    ctx.lineCap = 'round';
    ctx.lineWidth = lw;

    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i / 6) * Math.PI * 2);
      // Main spoke
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -155);
      ctx.stroke();

      // Inner chevrons
      ctx.beginPath();
      ctx.moveTo(-36, -68);
      ctx.lineTo(0, -96);
      ctx.lineTo(36, -68);
      ctx.stroke();

      // Outer chevrons
      ctx.beginPath();
      ctx.moveTo(-42, -108);
      ctx.lineTo(0, -138);
      ctx.lineTo(42, -108);
      ctx.stroke();

      ctx.restore();
    }

    // Center diamond star
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };

  drawSnowflake(aCtx, '#d4f6ff', '#38bdf8', 14);
  drawSnowflake(eCtx, '#7be8ff', '#38bdf8', 18);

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

  ctx.strokeStyle = '#7ceeff';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 6;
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
 * Generates royal crimson & gold velvet banner texture for the Red Court palace background.
 */
export function createBannerTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#6e0e1c');
  grad.addColorStop(0.55, '#8c1424');
  grad.addColorStop(1, '#3d0810');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Gold side trim
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(14, 0, 12, 512);
  ctx.fillRect(230, 0, 12, 512);

  // Royal Red Court crown/sun crest
  ctx.strokeStyle = '#f2c968';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 190, 52, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(128, 108);
  ctx.lineTo(156, 190);
  ctx.lineTo(128, 272);
  ctx.lineTo(100, 190);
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
  g.addColorStop(0, 'rgba(5, 2, 4, 0.85)');
  g.addColorStop(0.45, 'rgba(8, 3, 6, 0.55)');
  g.addColorStop(0.75, 'rgba(8, 3, 6, 0.18)');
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
