import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const LOCAL_WASM_URL = '/wasm';
const CDN_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';

const LOCAL_MODEL_URL = '/models/hand_landmarker.task';
const CDN_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

async function assetExists(url) {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (!res.ok) return false;
    const ct = res.headers.get('content-type') || '';
    // Vite dev server returns text/html for missing public files (SPA fallback)
    return !ct.includes('text/html');
  } catch {
    return false;
  }
}

export async function createHandLandmarker({
  numHands = 2,
  minHandDetectionConfidence = 0.55,
  minHandPresenceConfidence = 0.55,
  minTrackingConfidence = 0.55,
} = {}) {
  const hasLocalWasm = await assetExists(`${LOCAL_WASM_URL}/vision_wasm_internal.js`);
  const hasLocalModel = await assetExists(LOCAL_MODEL_URL);

  const wasmPath = hasLocalWasm ? LOCAL_WASM_URL : CDN_WASM_URL;
  const modelPath = hasLocalModel ? LOCAL_MODEL_URL : CDN_MODEL_URL;

  const vision = await FilesetResolver.forVisionTasks(wasmPath);

  const baseOptions = {
    modelAssetPath: modelPath,
  };

  try {
    return await HandLandmarker.createFromOptions(vision, {
      baseOptions: { ...baseOptions, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numHands,
      minHandDetectionConfidence,
      minHandPresenceConfidence,
      minTrackingConfidence,
    });
  } catch {
    return await HandLandmarker.createFromOptions(vision, {
      baseOptions: { ...baseOptions, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numHands,
      minHandDetectionConfidence,
      minHandPresenceConfidence,
      minTrackingConfidence,
    });
  }
}

export function detectHandsInVideo(landmarker, videoEl, timestampMs) {
  if (!landmarker || !videoEl || videoEl.readyState < 2) return [];
  const result = landmarker.detectForVideo(videoEl, timestampMs);
  if (!result?.landmarks?.length) return [];

  return result.landmarks.map((landmarks, idx) => {
    const category = result.handednesses?.[idx]?.[0];
    return {
      landmarks,
      handedness: category?.categoryName || 'Right',
      score: category?.score ?? 1,
    };
  });
}
