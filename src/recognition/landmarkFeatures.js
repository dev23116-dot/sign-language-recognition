/**
 * Hand landmark geometric & ML feature extraction for MediaPipe 21-point 3D hands.
 *
 * Landmark indices:
 * 0: WRIST
 * 1-4: THUMB (CMC, MCP, IP, TIP)
 * 5-8: INDEX (MCP, PIP, DIP, TIP)
 * 9-12: MIDDLE (MCP, PIP, DIP, TIP)
 * 13-16: RING (MCP, PIP, DIP, TIP)
 * 17-20: PINKY (MCP, PIP, DIP, TIP)
 */

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17],            // Palm arch
];

export function dist2D(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function dist3D(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z ?? 0) - (b.z ?? 0);
  return Math.hypot(dx, dy, dz);
}

export function angleDeg(a, b, c) {
  const bax = a.x - b.x;
  const bay = a.y - b.y;
  const baz = (a.z ?? 0) - (b.z ?? 0);
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;
  const bcz = (c.z ?? 0) - (b.z ?? 0);

  const magBA = Math.hypot(bax, bay, baz);
  const magBC = Math.hypot(bcx, bcy, bcz);
  if (magBA < 1e-6 || magBC < 1e-6) return 180;

  const cosTheta = Math.max(
    -1,
    Math.min(1, (bax * bcx + bay * bcy + baz * bcz) / (magBA * magBC))
  );
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

/**
 * Produces a translation-, scale-, and handedness-normalized 63D vector
 * for ML / k-NN similarity classification.
 */
export function normalizeLandmarks(landmarks, handedness = 'Right') {
  if (!landmarks || landmarks.length < 21) return [];
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  const scale = Math.max(dist3D(wrist, middleMcp), 1e-4);
  const mirrorSign = handedness === 'Left' ? -1 : 1;

  const vec = new Array(63);
  for (let i = 0; i < 21; i++) {
    const lm = landmarks[i];
    vec[i * 3] = ((lm.x - wrist.x) / scale) * mirrorSign;
    vec[i * 3 + 1] = (lm.y - wrist.y) / scale;
    vec[i * 3 + 2] = ((lm.z ?? 0) - (wrist.z ?? 0)) / scale;
  }

  // L2 normalize so cosine similarity == dot product
  let norm = 0;
  for (let i = 0; i < 63; i++) norm += vec[i] * vec[i];
  norm = Math.max(Math.sqrt(norm), 1e-6);
  for (let i = 0; i < 63; i++) vec[i] /= norm;

  return vec;
}

function analyzeFinger(landmarks, mcpIdx, pipIdx, dipIdx, tipIdx, palmSize) {
  const wrist = landmarks[0];
  const mcp = landmarks[mcpIdx];
  const pip = landmarks[pipIdx];
  const dip = landmarks[dipIdx];
  const tip = landmarks[tipIdx];

  const pipAngle = angleDeg(mcp, pip, dip);
  const dipAngle = angleDeg(pip, dip, tip);
  const mcpAngle = angleDeg(wrist, mcp, pip);

  const tipToWrist = dist2D(tip, wrist) / palmSize;
  const pipToWrist = dist2D(pip, wrist) / palmSize;
  const tipToMcp = dist2D(tip, mcp) / palmSize;

  const avgCurlAngle = (pipAngle + dipAngle) / 2;
  // 180° = straight (0 curl), 50° = curled (1 curl)
  const curlRatio = Math.max(0, Math.min(1, (172 - avgCurlAngle) / 105));

  const extended =
    (avgCurlAngle > 142 && tipToWrist > pipToWrist * 1.06 && tipToMcp > 0.55) ||
    (pipAngle > 152 && tipToWrist > 1.38);

  const curled =
    !extended &&
    (avgCurlAngle < 112 || tipToWrist < pipToWrist * 0.98 || tipToMcp < 0.52);

  const bent = !extended && !curled;

  return {
    extended,
    curled,
    bent,
    state: extended ? 'extended' : curled ? 'curled' : 'bent',
    pipAngle,
    dipAngle,
    mcpAngle,
    avgCurlAngle,
    curlRatio,
    tipToWrist,
    pipToWrist,
    tipToMcp,
  };
}

function analyzeThumb(landmarks, palmSize) {
  const wrist = landmarks[0];
  const cmc = landmarks[1];
  const mcp = landmarks[2];
  const ip = landmarks[3];
  const tip = landmarks[4];
  const indexMcp = landmarks[5];
  const middleMcp = landmarks[9];
  const pinkyMcp = landmarks[17];

  const ipAngle = angleDeg(mcp, ip, tip);
  const mcpAngle = angleDeg(cmc, mcp, ip);
  const tipToIndexMcp = dist2D(tip, indexMcp) / palmSize;
  const tipToPinkyMcp = dist2D(tip, pinkyMcp) / palmSize;
  const tipToMiddleMcp = dist2D(tip, middleMcp) / palmSize;
  const tipToWrist = dist2D(tip, wrist) / palmSize;

  // Thumb is extended when straight at IP joint and pulled away from palm center
  const straight = ipAngle > 138 && mcpAngle > 130;
  const outFromPalm = tipToIndexMcp > 0.52 && tipToPinkyMcp > 0.72;
  const extended = straight && outFromPalm;

  // Thumb tucked across the palm (towards middle/ring/pinky MCPs)
  const acrossPalm = tipToPinkyMcp < 0.78 || tipToMiddleMcp < 0.52;

  const dy = tip.y - mcp.y;
  const dx = tip.x - mcp.x;
  let pointing = 'side';
  if (Math.abs(dy) > Math.abs(dx) * 1.15) {
    pointing = dy < 0 ? 'up' : 'down';
  }

  return {
    extended,
    curled: !extended,
    acrossPalm,
    pointing,
    ipAngle,
    mcpAngle,
    tipToIndexMcp,
    tipToPinkyMcp,
    tipToMiddleMcp,
    tipToWrist,
    curlRatio: Math.max(0, Math.min(1, (170 - ipAngle) / 90)),
  };
}

/**
 * Extracts structured geometric + ML embedding features for a single detected hand.
 */
export function extractHandFeatures(landmarks, handedness = 'Right') {
  if (!landmarks || landmarks.length < 21) return null;

  const wrist = landmarks[0];
  const indexMcp = landmarks[5];
  const middleMcp = landmarks[9];
  const pinkyMcp = landmarks[17];

  const palmSize = Math.max(dist2D(wrist, middleMcp), 1e-4);

  const thumb = analyzeThumb(landmarks, palmSize);
  const index = analyzeFinger(landmarks, 5, 6, 7, 8, palmSize);
  const middle = analyzeFinger(landmarks, 9, 10, 11, 12, palmSize);
  const ring = analyzeFinger(landmarks, 13, 14, 15, 16, palmSize);
  const pinky = analyzeFinger(landmarks, 17, 18, 19, 20, palmSize);

  const extendedCount =
    (thumb.extended ? 1 : 0) +
    (index.extended ? 1 : 0) +
    (middle.extended ? 1 : 0) +
    (ring.extended ? 1 : 0) +
    (pinky.extended ? 1 : 0);

  // Palm axis direction (wrist -> middle MCP)
  const palmDx = middleMcp.x - wrist.x;
  const palmDy = middleMcp.y - wrist.y;
  let palmDirection = 'up';
  if (Math.abs(palmDy) >= Math.abs(palmDx)) {
    palmDirection = palmDy < 0 ? 'up' : 'down';
  } else {
    palmDirection = palmDx < 0 ? 'left' : 'right';
  }

  // Index pointing direction (MCP -> TIP)
  const idxDx = landmarks[8].x - landmarks[5].x;
  const idxDy = landmarks[8].y - landmarks[5].y;
  let indexDirection = 'up';
  if (Math.abs(idxDy) >= Math.abs(idxDx) * 0.9) {
    indexDirection = idxDy < 0 ? 'up' : 'down';
  } else {
    indexDirection = idxDx < 0 ? 'left' : 'right';
  }

  // Inter-finger pinch & spread distances (normalized by palmSize)
  const thumbIndexDist = dist2D(landmarks[4], landmarks[8]) / palmSize;
  const thumbMiddleDist = dist2D(landmarks[4], landmarks[12]) / palmSize;
  const thumbRingDist = dist2D(landmarks[4], landmarks[16]) / palmSize;
  const thumbPinkyDist = dist2D(landmarks[4], landmarks[20]) / palmSize;
  const thumbIndexPipDist = dist2D(landmarks[4], landmarks[6]) / palmSize;
  const thumbMiddlePipDist = dist2D(landmarks[4], landmarks[10]) / palmSize;

  const indexMiddleDist = dist2D(landmarks[8], landmarks[12]) / palmSize;
  const middleRingDist = dist2D(landmarks[12], landmarks[16]) / palmSize;
  const ringPinkyDist = dist2D(landmarks[16], landmarks[20]) / palmSize;
  const indexPinkyBaseDist = dist2D(indexMcp, pinkyMcp) / palmSize;

  // Crossed fingers check (R sign: index & middle extended and crossed/touching tightly)
  const indexTipX = landmarks[8].x;
  const middleTipX = landmarks[12].x;
  const indexPipX = landmarks[6].x;
  const middlePipX = landmarks[10].x;
  const fingersCrossed =
    (indexTipX - middleTipX) * (indexPipX - middlePipX) <= 0 ||
    indexMiddleDist < 0.22;

  return {
    handedness,
    palmSize,
    extendedCount,
    palmDirection,
    indexDirection,
    fingers: { thumb, index, middle, ring, pinky },
    distances: {
      thumbIndexDist,
      thumbMiddleDist,
      thumbRingDist,
      thumbPinkyDist,
      thumbIndexPipDist,
      thumbMiddlePipDist,
      indexMiddleDist,
      middleRingDist,
      ringPinkyDist,
      indexPinkyBaseDist,
    },
    fingersCrossed,
    wristY: wrist.y,
    wristX: wrist.x,
    embedding: normalizeLandmarks(landmarks, handedness),
  };
}
