import { HAND_CONNECTIONS } from '../recognition/landmarkFeatures.js';

const FINGER_COLORS = {
  thumb: '#f59e0b',
  index: '#38bdf8',
  middle: '#a78bfa',
  ring: '#34d399',
  pinky: '#fb7185',
  wrist: '#f8fafc',
};

function getLandmarkColor(idx) {
  if (idx === 0) return FINGER_COLORS.wrist;
  if (idx <= 4) return FINGER_COLORS.thumb;
  if (idx <= 8) return FINGER_COLORS.index;
  if (idx <= 12) return FINGER_COLORS.middle;
  if (idx <= 16) return FINGER_COLORS.ring;
  return FINGER_COLORS.pinky;
}

/**
 * Renders detected hand skeletons, bounding boxes, and optional motion trail onto a 2D canvas.
 */
export function drawHandOverlay(
  ctx,
  width,
  height,
  detectedHands,
  { mirrored = true, motionTrail = [], activeColor = '#38bdf8' } = {}
) {
  ctx.clearRect(0, 0, width, height);

  const mapX = (x) => (mirrored ? (1 - x) * width : x * width);
  const mapY = (y) => y * height;

  // Draw motion trail if present
  if (motionTrail.length > 1) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < motionTrail.length; i++) {
      const px = mapX(motionTrail[i].x);
      const py = mapY(motionTrail[i].y);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  if (!detectedHands?.length) return;

  for (const hand of detectedHands) {
    const lms = hand.landmarks;
    if (!lms || lms.length < 21) continue;

    // Bounding box
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const lm of lms) {
      const px = mapX(lm.x);
      const py = mapY(lm.y);
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }

    const pad = 18;
    const bx = Math.max(4, minX - pad);
    const by = Math.max(4, minY - pad);
    const bw = Math.min(width - bx - 4, maxX - minX + pad * 2);
    const bh = Math.min(height - by - 4, maxY - minY + pad * 2);

    ctx.save();
    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 1.75;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.setLineDash([]);

    // Handedness pill
    const tag = `${hand.handedness} Hand`;
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    const textW = ctx.measureText(tag).width;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    ctx.roundRect(bx, Math.max(4, by - 24), textW + 14, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(tag, bx + 7, Math.max(18, by - 10));

    // Connections
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
      const a = lms[startIdx];
      const b = lms[endIdx];
      ctx.beginPath();
      ctx.moveTo(mapX(a.x), mapY(a.y));
      ctx.lineTo(mapX(b.x), mapY(b.y));
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
      ctx.stroke();
    }

    // Keypoint joints
    for (let i = 0; i < lms.length; i++) {
      const lm = lms[i];
      const px = mapX(lm.x);
      const py = mapY(lm.y);
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;

      ctx.beginPath();
      ctx.arc(px, py, isTip ? 5.5 : 3.8, 0, Math.PI * 2);
      ctx.fillStyle = getLandmarkColor(i);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
    }
    ctx.restore();
  }
}
