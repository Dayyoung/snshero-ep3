/**
 * Cached feathered ambient-occlusion contact shadow stamp.
 * Replaces hard-edged dark oval blobs under characters, NPCs, monsters, and wildlife
 * with a subtle, soft-edged low-opacity ground contact shadow (zero per-frame allocations).
 */

let cachedSoftShadowStamp: HTMLCanvasElement | null = null;

export function getSoftContactShadowStamp(): HTMLCanvasElement | null {
  if (cachedSoftShadowStamp) return cachedSoftShadowStamp;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 32;
  const sctx = canvas.getContext('2d');
  if (!sctx) return null;

  sctx.save();
  sctx.translate(32, 16);
  sctx.scale(1, 0.5);
  const grad = sctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  grad.addColorStop(0.0, 'rgba(14, 18, 30, 0.24)');
  grad.addColorStop(0.32, 'rgba(14, 18, 30, 0.14)');
  grad.addColorStop(0.68, 'rgba(14, 18, 30, 0.04)');
  grad.addColorStop(1.0, 'rgba(14, 18, 30, 0)');
  sctx.fillStyle = grad;
  sctx.beginPath();
  sctx.arc(0, 0, 30, 0, Math.PI * 2);
  sctx.fill();
  sctx.restore();

  cachedSoftShadowStamp = canvas;
  return canvas;
}

export function drawSoftContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha = 0.72,
): void {
  if (rx <= 0 || ry <= 0 || alpha <= 0) return;
  const stamp = getSoftContactShadowStamp();
  if (stamp) {
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * alpha;
    ctx.drawImage(stamp, cx - rx, cy - ry, rx * 2, ry * 2);
    ctx.globalAlpha = prevAlpha;
    return;
  }

  ctx.save();
  ctx.fillStyle = `rgba(14, 18, 30, ${(0.18 * alpha).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
