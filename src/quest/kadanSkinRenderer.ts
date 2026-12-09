import type { KadanSkinId } from '../../hearthstone/paymentGateway';

/**
 * Draws Kadan's equipped Supply Shop skin overlay directly onto the Canvas
 * (Field, Base Village, and Tower/Arena ONLY — never HUD portraits or story illustrations).
 *
 * Coordinate space expected:
 * - Origin (0, 0) is at the character's feet center (x = center, y = ground/feet).
 * - `spriteHeight` is the approximate rendered vertical height of the character in pixels.
 */
export function drawKadanSkinOverlay(
  ctx: CanvasRenderingContext2D,
  skin: KadanSkinId,
  spriteHeight: number,
  nowMs: number,
): void {
  if (skin === 'default') return;

  const h = Math.max(24, spriteHeight);
  const headY = -h * 0.84;
  const shoulderY = -h * 0.56;
  const r = h * 0.19;

  ctx.save();

  if (skin === 'santa') {
    // Festive golden-snow ground sparkle aura
    const pulse = 0.55 + 0.35 * Math.sin(nowMs * 0.005);
    ctx.strokeStyle = `rgba(248, 113, 113, ${0.42 * pulse})`;
    ctx.lineWidth = Math.max(1.5, h * 0.03);
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.04, h * 0.36, h * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Red Santa velvet cape trim at shoulders
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(0, shoulderY + h * 0.04, h * 0.25, h * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef2f2';
    ctx.lineWidth = Math.max(1.5, h * 0.045);
    ctx.beginPath();
    ctx.arc(0, shoulderY + h * 0.02, h * 0.21, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Crimson Santa Hat cone
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = Math.max(1, h * 0.025);
    ctx.beginPath();
    ctx.moveTo(-r * 1.15, headY + r * 0.18);
    ctx.quadraticCurveTo(0, headY - r * 1.75, r * 1.35, headY - r * 0.55);
    ctx.quadraticCurveTo(r * 0.65, headY - r * 0.1, r * 1.12, headY + r * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fluffy white fur brim
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-r * 1.24, headY - r * 0.06, r * 2.48, r * 0.48, r * 0.24);
    ctx.fill();

    // Dangling white pom-pom
    const bob = Math.sin(nowMs * 0.008) * (r * 0.14);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(r * 1.4, headY - r * 0.48 + bob, r * 0.34, 0, Math.PI * 2);
    ctx.fill();

    // Falling snowflake motes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let i = 0; i < 3; i++) {
      const t = ((nowMs * 0.0007 + i * 0.33) % 1);
      const sx = Math.sin(nowMs * 0.003 + i * 2.1) * h * 0.32;
      const sy = -h * (1.05 - t * 0.95);
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.2, h * 0.028), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skin === 'alexander') {
    // Royal Golden Crest Aura beneath feet
    const pulse = 0.6 + 0.35 * Math.sin(nowMs * 0.0045);
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.75 * pulse})`;
    ctx.lineWidth = Math.max(1.8, h * 0.035);
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.03, h * 0.4, h * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Floating Golden Commander Crown above head
    const floatY = Math.sin(nowMs * 0.005) * (h * 0.03);
    const cy = headY - r * 0.35 + floatY;
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = Math.max(1, h * 0.024);
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, cy + r * 0.35);
    ctx.lineTo(-r * 0.95, cy - r * 0.45);
    ctx.lineTo(-r * 0.35, cy - r * 0.02);
    ctx.lineTo(0, cy - r * 0.68);
    ctx.lineTo(r * 0.35, cy - r * 0.02);
    ctx.lineTo(r * 0.95, cy - r * 0.45);
    ctx.lineTo(r * 0.85, cy + r * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crimson ruby jewel on crown center
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, cy + r * 0.06, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin === 'panda') {
    // Soft emerald bamboo zen ring
    const pulse = 0.55 + 0.35 * Math.sin(nowMs * 0.004);
    ctx.strokeStyle = `rgba(74, 222, 128, ${0.48 * pulse})`;
    ctx.lineWidth = Math.max(1.5, h * 0.03);
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.04, h * 0.36, h * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Fluffy White Panda Hood Dome
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = Math.max(1.2, h * 0.028);
    ctx.beginPath();
    ctx.arc(0, headY + r * 0.05, r * 1.12, Math.PI, Math.PI * 2);
    ctx.lineTo(r * 1.12, headY + r * 0.38);
    ctx.quadraticCurveTo(0, headY + r * 0.14, -r * 1.12, headY + r * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Round Black Panda Ears (Left & Right)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-r * 0.95, headY - r * 0.72, r * 0.44, 0, Math.PI * 2);
    ctx.arc(r * 0.95, headY - r * 0.72, r * 0.44, 0, Math.PI * 2);
    ctx.fill();

    // Cute panda forehead eye-patches on hood
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, headY - r * 0.16, r * 0.24, r * 0.18, -0.25, 0, Math.PI * 2);
    ctx.ellipse(r * 0.42, headY - r * 0.16, r * 0.24, r * 0.18, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-r * 0.38, headY - r * 0.19, r * 0.07, 0, Math.PI * 2);
    ctx.arc(r * 0.38, headY - r * 0.19, r * 0.07, 0, Math.PI * 2);
    ctx.fill();

    // Floating green bamboo leaf
    const lx = r * 1.45 + Math.sin(nowMs * 0.005) * (r * 0.22);
    const ly = headY - r * 0.2 + Math.cos(nowMs * 0.004) * (r * 0.2);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(0.4 + Math.sin(nowMs * 0.004) * 0.2);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.38, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}
