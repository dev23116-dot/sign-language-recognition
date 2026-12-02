/**
 * Realistic 21-point 3D hand landmark presets for Demo/Simulator mode & automated tests.
 * Coordinates are normalized in [0..1] image space with wrist centered near (0.5, 0.78).
 */

function makeFinger(mcp, dirX, dirY, curl = 0, len = 0.09) {
  // curl = 0 => straight extended; curl = 1 => tightly curled down/inward
  const pipX = mcp.x + dirX * len * 0.45;
  const pipY = mcp.y + dirY * len * 0.45;

  const bendAngle = curl * 2.55; // radians
  const baseAngle = Math.atan2(dirY, dirX);
  const dipAngle = baseAngle + bendAngle * 0.65;
  const tipAngle = baseAngle + bendAngle * 1.15;

  const dipX = pipX + Math.cos(dipAngle) * len * 0.34;
  const dipY = pipY + Math.sin(dipAngle) * len * 0.34;
  const tipX = dipX + Math.cos(tipAngle) * len * 0.30;
  const tipY = dipY + Math.sin(tipAngle) * len * 0.30;

  return [
    { x: mcp.x, y: mcp.y, z: 0 },
    { x: pipX, y: pipY, z: -0.01 },
    { x: dipX, y: dipY, z: -0.015 },
    { x: tipX, y: tipY, z: -0.02 },
  ];
}

export function buildSyntheticHand({
  thumb = 'out', // 'out' | 'across' | 'up' | 'down' | 'pinchIndex' | 'pinchMiddle'
  indexCurl = 0,
  middleCurl = 0,
  ringCurl = 0,
  pinkyCurl = 0,
  spread = 1,
  rotationDeg = 0,
  offsetX = 0,
  offsetY = 0,
} = {}) {
  const wrist = { x: 0.5, y: 0.78, z: 0 };
  const idxMcp = { x: 0.43, y: 0.56, z: 0 };
  const midMcp = { x: 0.49, y: 0.54, z: 0 };
  const rngMcp = { x: 0.55, y: 0.56, z: 0 };
  const pnkMcp = { x: 0.61, y: 0.59, z: 0 };

  let thumbPts;
  if (thumb === 'up') {
    thumbPts = [
      { x: 0.43, y: 0.71, z: 0 },
      { x: 0.40, y: 0.62, z: 0 },
      { x: 0.39, y: 0.53, z: 0 },
      { x: 0.39, y: 0.44, z: 0 },
    ];
  } else if (thumb === 'down') {
    thumbPts = [
      { x: 0.43, y: 0.71, z: 0 },
      { x: 0.40, y: 0.79, z: 0 },
      { x: 0.39, y: 0.87, z: 0 },
      { x: 0.39, y: 0.95, z: 0 },
    ];
  } else if (thumb === 'across') {
    thumbPts = [
      { x: 0.43, y: 0.71, z: 0 },
      { x: 0.47, y: 0.66, z: -0.02 },
      { x: 0.52, y: 0.63, z: -0.03 },
      { x: 0.56, y: 0.62, z: -0.04 },
    ];
  } else if (thumb === 'pinchIndex') {
    thumbPts = [
      { x: 0.43, y: 0.71, z: 0 },
      { x: 0.39, y: 0.61, z: -0.01 },
      { x: 0.40, y: 0.51, z: -0.02 },
      { x: 0.42, y: 0.44, z: -0.02 },
    ];
  } else {
    // 'out'
    thumbPts = [
      { x: 0.43, y: 0.71, z: 0 },
      { x: 0.37, y: 0.64, z: 0 },
      { x: 0.32, y: 0.56, z: 0 },
      { x: 0.27, y: 0.48, z: 0 },
    ];
  }

  const indexPts = makeFinger(idxMcp, -0.22 * spread, -1, indexCurl, 0.23);
  const middlePts = makeFinger(midMcp, -0.03 * spread, -1, middleCurl, 0.25);
  const ringPts = makeFinger(rngMcp, 0.14 * spread, -1, ringCurl, 0.23);
  const pinkyPts = makeFinger(pnkMcp, 0.30 * spread, -1, pinkyCurl, 0.19);

  if (thumb === 'pinchIndex') {
    // Bring index tip right to thumb tip
    indexPts[2] = { x: 0.41, y: 0.43, z: -0.015 };
    indexPts[3] = { x: 0.425, y: 0.445, z: -0.02 };
  }

  let all = [wrist, ...thumbPts, ...indexPts, ...middlePts, ...ringPts, ...pinkyPts];

  if (rotationDeg !== 0) {
    const rad = (rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const cx = 0.5;
    const cy = 0.62;
    all = all.map((p) => {
      const dx = p.x - cx;
      const dy = p.y - cy;
      return {
        x: cx + dx * cos - dy * sin + offsetX,
        y: cy + dx * sin + dy * cos + offsetY,
        z: p.z,
      };
    });
  } else if (offsetX !== 0 || offsetY !== 0) {
    all = all.map((p) => ({ x: p.x + offsetX, y: p.y + offsetY, z: p.z }));
  }

  return all;
}

export const DEMO_SIGN_PRESETS = [
  {
    id: 'HELLO',
    mode: 'words',
    label: 'HELLO (Open Palm)',
    hands: [{ handedness: 'Right', landmarks: buildSyntheticHand({ thumb: 'out', spread: 1.3 }) }],
  },
  {
    id: 'I_LOVE_YOU',
    mode: 'words',
    label: 'I LOVE YOU',
    hands: [
      {
        handedness: 'Right',
        landmarks: buildSyntheticHand({ thumb: 'out', indexCurl: 0, middleCurl: 1, ringCurl: 1, pinkyCurl: 0 }),
      },
    ],
  },
  {
    id: 'PEACE',
    mode: 'words',
    label: 'PEACE',
    hands: [
      {
        handedness: 'Right',
        landmarks: buildSyntheticHand({ thumb: 'across', indexCurl: 0, middleCurl: 0, ringCurl: 1, pinkyCurl: 1, spread: 1.4 }),
      },
    ],
  },
  {
    id: 'GOOD',
    mode: 'words',
    label: 'GOOD (Thumbs Up)',
    hands: [
      {
        handedness: 'Right',
        landmarks: buildSyntheticHand({ thumb: 'up', indexCurl: 1, middleCurl: 1, ringCurl: 1, pinkyCurl: 1 }),
      },
    ],
  },
  {
    id: 'OK',
    mode: 'words',
    label: 'OK',
    hands: [
      {
        handedness: 'Right',
        landmarks: buildSyntheticHand({ thumb: 'pinchIndex', indexCurl: 0.4, middleCurl: 0, ringCurl: 0, pinkyCurl: 0 }),
      },
    ],
  },
  {
    id: 'CALL_ME',
    mode: 'words',
    label: 'CALL ME',
    hands: [
      {
        handedness: 'Right',
        landmarks: buildSyntheticHand({ thumb: 'out', indexCurl: 1, middleCurl: 1, ringCurl: 1, pinkyCurl: 0 }),
      },
    ],
  },
  {
    id: 'STOP',
    mode: 'words',
    label: 'STOP',
    hands: [
      {
        handedness: 'Right',
        landmarks: buildSyntheticHand({ thumb: 'across', spread: 0.25 }),
      },
    ],
  },
  {
    id: 'HELP',
    mode: 'words',
    label: 'HELP (2-Hand)',
    hands: [
      {
        handedness: 'Left',
        landmarks: buildSyntheticHand({ thumb: 'out', spread: 0.4, offsetX: -0.14 }),
      },
      {
        handedness: 'Right',
        landmarks: buildSyntheticHand({ thumb: 'across', indexCurl: 1, middleCurl: 1, ringCurl: 1, pinkyCurl: 1, offsetX: 0.14 }),
      },
    ],
  },
];
