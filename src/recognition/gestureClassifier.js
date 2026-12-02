import { extractHandFeatures, dist2D } from './landmarkFeatures.js';
import { VOCABULARY_MAP } from './vocabulary.js';

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function softRange(val, min, max, margin = 0.2) {
  if (val >= min && val <= max) return 1.0;
  if (val < min) return clamp01(1 - (min - val) / margin);
  return clamp01(1 - (val - max) / margin);
}

function avgScores(scores) {
  if (!scores.length) return 0;
  let sum = 0;
  for (let i = 0; i < scores.length; i++) sum += scores[i];
  return sum / scores.length;
}

/**
 * Cosine similarity between two L2-normalized 63D landmark embeddings.
 */
export function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

/**
 * k-NN classifier over user-recorded custom gesture samples.
 */
export function matchCustomSamples(embedding, customDataset, k = 5) {
  if (!embedding?.length || !customDataset?.length) return [];

  const scored = [];
  for (const sign of customDataset) {
    if (!sign.samples?.length) continue;
    const sims = sign.samples
      .map((sample) => cosineSimilarity(embedding, sample))
      .sort((a, b) => b - a);
    const topK = sims.slice(0, Math.min(k, sims.length));
    const meanSim = avgScores(topK);
    // Map cosine similarity [0.72 .. 0.99] -> confidence [0 .. 1]
    const confidence = clamp01((meanSim - 0.72) / 0.25);
    if (confidence > 0.35) {
      scored.push({
        id: sign.id,
        label: sign.label,
        text: sign.text || sign.label,
        emoji: sign.emoji || '✨',
        confidence,
        source: 'custom-ml',
      });
    }
  }
  return scored.sort((a, b) => b.confidence - a.confidence);
}

function scoreWords(f, allHands, motion) {
  const { thumb, index, middle, ring, pinky } = f.fingers;
  const d = f.distances;
  const results = [];

  const ext = (finger) => (finger.extended ? 1 : clamp01(1 - finger.curlRatio * 1.4));
  const cur = (finger) => (finger.curled ? 1 : clamp01(finger.curlRatio * 1.1));

  // Two-hand HELP: one fist near one open flat palm
  if (allHands.length >= 2) {
    const [h1, h2] = allHands;
    const h1Fist =
      h1.fingers.index.curled &&
      h1.fingers.middle.curled &&
      h1.fingers.ring.curled &&
      h1.fingers.pinky.curled;
    const h2Open =
      h2.fingers.index.extended &&
      h2.fingers.middle.extended &&
      h2.fingers.ring.extended;
    const h2Fist =
      h2.fingers.index.curled &&
      h2.fingers.middle.curled &&
      h2.fingers.ring.curled &&
      h2.fingers.pinky.curled;
    const h1Open =
      h1.fingers.index.extended &&
      h1.fingers.middle.extended &&
      h1.fingers.ring.extended;

    if ((h1Fist && h2Open) || (h2Fist && h1Open)) {
      return [{ id: 'HELP', confidence: 0.96 }];
    }
  }

  // HELLO: all 5 extended, spread, palm upright
  results.push({
    id: 'HELLO',
    confidence: avgScores([
      thumb.extended ? 1 : 0.15,
      ext(index),
      ext(middle),
      ext(ring),
      ext(pinky),
      softRange(d.indexMiddleDist, 0.30, 1.4, 0.16),
      f.palmDirection === 'up' ? 1 : 0.3,
    ]),
  });

  // STOP: 4 fingers straight up & together, thumb tucked across palm
  results.push({
    id: 'STOP',
    confidence: avgScores([
      thumb.acrossPalm ? 1 : thumb.extended ? 0.05 : 0.6,
      ext(index),
      ext(middle),
      ext(ring),
      ext(pinky),
      softRange(d.indexMiddleDist, 0.05, 0.36, 0.15),
      f.palmDirection === 'up' ? 1 : 0.35,
    ]),
  });

  // THANK YOU: 4 fingers together, thumb out, tilted/forward or upright
  results.push({
    id: 'THANK_YOU',
    confidence: avgScores([
      thumb.extended ? 1 : 0.25,
      ext(index),
      ext(middle),
      ext(ring),
      ext(pinky),
      softRange(d.indexMiddleDist, 0.05, 0.32, 0.12),
      softRange(d.middleRingDist, 0.05, 0.32, 0.12),
    ]),
  });

  // PLEASE: open flat hand oriented horizontally (left/right)
  results.push({
    id: 'PLEASE',
    confidence: avgScores([
      ext(index),
      ext(middle),
      ext(ring),
      ext(pinky),
      f.palmDirection === 'left' || f.palmDirection === 'right' ? 1 : 0.05,
    ]),
  });

  // YES: closed fist upright (thumb not pointing straight up/down like thumbs up/down)
  results.push({
    id: 'YES',
    confidence: avgScores([
      cur(index),
      cur(middle),
      cur(ring),
      cur(pinky),
      !thumb.extended ? 1 : 0.15,
      f.palmDirection === 'up' ? 1 : 0.45,
    ]),
  });

  // NO: thumb + index + middle pinched together, ring + pinky curled
  results.push({
    id: 'NO',
    confidence: avgScores([
      softRange(d.thumbIndexDist, 0, 0.42, 0.2),
      softRange(d.thumbMiddleDist, 0, 0.48, 0.22),
      cur(ring),
      cur(pinky),
      !index.extended ? 1 : 0.3,
    ]),
  });

  // I LOVE YOU: thumb + index + pinky extended, middle + ring curled
  results.push({
    id: 'I_LOVE_YOU',
    confidence: avgScores([
      thumb.extended ? 1 : 0.1,
      ext(index),
      cur(middle),
      cur(ring),
      ext(pinky),
    ]),
  });

  // GOOD: thumbs up (only thumb extended pointing up)
  results.push({
    id: 'GOOD',
    confidence: avgScores([
      thumb.extended ? 1 : 0,
      thumb.pointing === 'up' ? 1 : 0.1,
      cur(index),
      cur(middle),
      cur(ring),
      cur(pinky),
    ]),
  });

  // BAD: thumbs down (only thumb extended pointing down)
  results.push({
    id: 'BAD',
    confidence: avgScores([
      thumb.extended ? 1 : 0,
      thumb.pointing === 'down' ? 1 : 0.1,
      cur(index),
      cur(middle),
      cur(ring),
      cur(pinky),
    ]),
  });

  // OK: thumb & index pinched in circle, middle+ring+pinky extended
  results.push({
    id: 'OK',
    confidence: avgScores([
      softRange(d.thumbIndexDist, 0, 0.40, 0.18),
      ext(middle),
      ext(ring),
      ext(pinky),
    ]),
  });

  // PEACE: index & middle extended & spread, ring & pinky curled, thumb not extended
  results.push({
    id: 'PEACE',
    confidence: avgScores([
      ext(index),
      ext(middle),
      cur(ring),
      cur(pinky),
      !thumb.extended ? 1 : 0.45,
      softRange(d.indexMiddleDist, 0.28, 1.3, 0.16),
    ]),
  });

  // CALL ME: thumb + pinky extended, index/middle/ring curled
  results.push({
    id: 'CALL_ME',
    confidence: avgScores([
      thumb.extended ? 1 : 0.1,
      cur(index),
      cur(middle),
      cur(ring),
      ext(pinky),
    ]),
  });

  // WAIT: index extended upright, others curled
  results.push({
    id: 'WAIT',
    confidence: avgScores([
      ext(index),
      cur(middle),
      cur(ring),
      cur(pinky),
      !thumb.extended ? 1 : 0.35,
      f.indexDirection === 'up' ? 1 : 0.25,
    ]),
  });

  return results;
}

function scoreAlphabet(f, motion) {
  const { thumb, index, middle, ring, pinky } = f.fingers;
  const d = f.distances;
  const results = [];

  const ext = (finger) => (finger.extended ? 1 : clamp01(1 - finger.curlRatio * 1.4));
  const cur = (finger) => (finger.curled ? 1 : clamp01(finger.curlRatio * 1.1));

  // A: fist, thumb upright beside index (not across palm)
  results.push({
    id: 'A',
    confidence: avgScores([
      cur(index),
      cur(middle),
      cur(ring),
      cur(pinky),
      !thumb.acrossPalm ? 1 : 0.2,
      thumb.pointing === 'up' ? 1 : 0.5,
      softRange(d.thumbIndexDist, 0.35, 1.0, 0.2),
    ]),
  });

  // B: 4 fingers straight up together, thumb across palm
  results.push({
    id: 'B',
    confidence: avgScores([
      ext(index),
      ext(middle),
      ext(ring),
      ext(pinky),
      thumb.acrossPalm ? 1 : 0.2,
      softRange(d.indexMiddleDist, 0.05, 0.35, 0.14),
      f.palmDirection === 'up' ? 1 : 0.3,
    ]),
  });

  // C: all 4 fingers half-bent/curved, open gap between thumb & index
  results.push({
    id: 'C',
    confidence: avgScores([
      softRange(index.curlRatio, 0.24, 0.72, 0.2),
      softRange(middle.curlRatio, 0.24, 0.74, 0.2),
      softRange(ring.curlRatio, 0.24, 0.75, 0.2),
      softRange(d.thumbIndexDist, 0.44, 1.15, 0.22),
      !index.extended && !index.curled ? 1 : 0.5,
    ]),
  });

  // D: index up, middle/ring/pinky curved touching thumb
  results.push({
    id: 'D',
    confidence: avgScores([
      ext(index),
      cur(middle),
      cur(ring),
      cur(pinky),
      softRange(d.thumbMiddleDist, 0, 0.52, 0.22),
      f.indexDirection === 'up' ? 1 : 0.3,
    ]),
  });

  // E: all 4 fingers curled tightly onto thumb
  results.push({
    id: 'E',
    confidence: avgScores([
      softRange(index.curlRatio, 0.58, 1.0, 0.2),
      softRange(middle.curlRatio, 0.58, 1.0, 0.2),
      softRange(ring.curlRatio, 0.58, 1.0, 0.2),
      softRange(pinky.curlRatio, 0.58, 1.0, 0.2),
      softRange(d.thumbIndexDist, 0.15, 0.58, 0.2),
      !thumb.extended ? 1 : 0.15,
    ]),
  });

  // F: thumb + index pinch, middle + ring + pinky extended
  results.push({
    id: 'F',
    confidence: avgScores([
      softRange(d.thumbIndexDist, 0, 0.42, 0.18),
      ext(middle),
      ext(ring),
      ext(pinky),
    ]),
  });

  // G: index + thumb extended pointing horizontally
  results.push({
    id: 'G',
    confidence: avgScores([
      ext(index),
      cur(middle),
      cur(ring),
      cur(pinky),
      f.indexDirection === 'left' || f.indexDirection === 'right' ? 1 : 0.05,
    ]),
  });

  // H: index + middle extended pointing horizontally
  results.push({
    id: 'H',
    confidence: avgScores([
      ext(index),
      ext(middle),
      cur(ring),
      cur(pinky),
      f.indexDirection === 'left' || f.indexDirection === 'right' ? 1 : 0.05,
    ]),
  });

  // I: only pinky extended upright
  results.push({
    id: 'I',
    confidence: avgScores([
      !thumb.extended ? 1 : 0.15,
      cur(index),
      cur(middle),
      cur(ring),
      ext(pinky),
      !(motion?.isJCurve) ? 1 : 0.3,
    ]),
  });

  // J: pinky extended + downward J-curve motion
  if (motion?.isJCurve) {
    results.push({
      id: 'J',
      confidence: avgScores([ext(pinky), cur(index), cur(middle), cur(ring), 0.98]),
    });
  }

  // K: index + middle extended up, thumb extended between them
  results.push({
    id: 'K',
    confidence: avgScores([
      ext(index),
      ext(middle),
      cur(ring),
      cur(pinky),
      thumb.extended ? 1 : 0.15,
      f.indexDirection === 'up' ? 1 : 0.25,
    ]),
  });

  // L: thumb + index extended at 90 degrees (L-shape)
  results.push({
    id: 'L',
    confidence: avgScores([
      thumb.extended ? 1 : 0.1,
      ext(index),
      cur(middle),
      cur(ring),
      cur(pinky),
      f.indexDirection === 'up' ? 1 : 0.35,
      softRange(d.thumbIndexDist, 0.75, 2.2, 0.25),
    ]),
  });

  // M: fist, thumb tucked deep across 3 fingers (near ring/pinky)
  results.push({
    id: 'M',
    confidence: avgScores([
      cur(index),
      cur(middle),
      cur(ring),
      cur(pinky),
      softRange(d.thumbRingDist, 0, 0.56, 0.2),
      thumb.acrossPalm ? 1 : 0.25,
    ]),
  });

  // N: fist, thumb tucked under 2 fingers (near middle)
  results.push({
    id: 'N',
    confidence: avgScores([
      cur(index),
      cur(middle),
      cur(ring),
      cur(pinky),
      softRange(d.thumbMiddleDist, 0, 0.52, 0.2),
      softRange(d.thumbRingDist, 0.45, 1.2, 0.2),
    ]),
  });

  // O: all tips curved touching thumb in O-ring
  results.push({
    id: 'O',
    confidence: avgScores([
      softRange(d.thumbIndexDist, 0, 0.42, 0.18),
      softRange(d.thumbMiddleDist, 0, 0.52, 0.2),
      !middle.extended ? 1 : 0.1,
      !ring.extended ? 1 : 0.1,
      !pinky.extended ? 1 : 0.1,
    ]),
  });

  // P: index & middle pointing downward
  results.push({
    id: 'P',
    confidence: avgScores([
      ext(index),
      ext(middle),
      cur(ring),
      cur(pinky),
      f.indexDirection === 'down' ? 1 : 0.05,
    ]),
  });

  // Q: index & thumb pointing downward
  results.push({
    id: 'Q',
    confidence: avgScores([
      ext(index),
      cur(middle),
      cur(ring),
      cur(pinky),
      f.indexDirection === 'down' ? 1 : 0.05,
    ]),
  });

  // R: index & middle extended upright and crossed/pressed tightly
  results.push({
    id: 'R',
    confidence: avgScores([
      ext(index),
      ext(middle),
      cur(ring),
      cur(pinky),
      f.fingersCrossed ? 1 : 0.15,
      f.indexDirection === 'up' ? 1 : 0.25,
    ]),
  });

  // S: tight fist, thumb wrapped across front of curled fingers
  results.push({
    id: 'S',
    confidence: avgScores([
      cur(index),
      cur(middle),
      cur(ring),
      cur(pinky),
      thumb.acrossPalm ? 1 : 0.2,
      !thumb.extended ? 1 : 0.1,
      softRange(d.thumbMiddlePipDist, 0, 0.55, 0.2),
    ]),
  });

  // T: fist, thumb between index & middle PIP
  results.push({
    id: 'T',
    confidence: avgScores([
      cur(index),
      cur(middle),
      cur(ring),
      cur(pinky),
      softRange(d.thumbIndexPipDist, 0, 0.44, 0.18),
      !thumb.extended ? 1 : 0.1,
    ]),
  });

  // U: index & middle extended upright and held together (not crossed)
  results.push({
    id: 'U',
    confidence: avgScores([
      ext(index),
      ext(middle),
      cur(ring),
      cur(pinky),
      !thumb.extended ? 1 : 0.3,
      softRange(d.indexMiddleDist, 0.12, 0.30, 0.12),
      !f.fingersCrossed ? 1 : 0.3,
      f.indexDirection === 'up' ? 1 : 0.25,
    ]),
  });

  // V: index & middle extended upright and spread apart
  results.push({
    id: 'V',
    confidence: avgScores([
      ext(index),
      ext(middle),
      cur(ring),
      cur(pinky),
      !thumb.extended ? 1 : 0.3,
      softRange(d.indexMiddleDist, 0.32, 1.3, 0.14),
      f.indexDirection === 'up' ? 1 : 0.25,
    ]),
  });

  // W: index, middle, ring extended & spread; pinky & thumb curled
  results.push({
    id: 'W',
    confidence: avgScores([
      ext(index),
      ext(middle),
      ext(ring),
      cur(pinky),
      !thumb.extended ? 1 : 0.35,
    ]),
  });

  // X: index bent into hook, others curled
  results.push({
    id: 'X',
    confidence: avgScores([
      index.bent ? 1 : softRange(index.curlRatio, 0.28, 0.62, 0.18),
      cur(middle),
      cur(ring),
      cur(pinky),
      !thumb.extended ? 1 : 0.25,
    ]),
  });

  // Y: thumb + pinky extended, middle 3 curled
  results.push({
    id: 'Y',
    confidence: avgScores([
      thumb.extended ? 1 : 0.1,
      cur(index),
      cur(middle),
      cur(ring),
      ext(pinky),
    ]),
  });

  // Z: index extended + horizontal zigzag motion
  if (motion?.isZZigzag) {
    results.push({
      id: 'Z',
      confidence: avgScores([ext(index), cur(middle), cur(ring), cur(pinky), 0.98]),
    });
  }

  return results;
}

function scoreNumbers(f) {
  const { thumb, index, middle, ring, pinky } = f.fingers;
  const d = f.distances;
  const results = [];

  const ext = (finger) => (finger.extended ? 1 : clamp01(1 - finger.curlRatio * 1.4));
  const cur = (finger) => (finger.curled ? 1 : clamp01(finger.curlRatio * 1.1));

  // 0: O-shape
  results.push({
    id: '0',
    confidence: avgScores([
      softRange(d.thumbIndexDist, 0, 0.45, 0.18),
      softRange(d.thumbMiddleDist, 0, 0.55, 0.2),
      cur(middle),
      cur(ring),
      cur(pinky),
    ]),
  });

  // 1: index up
  results.push({
    id: '1',
    confidence: avgScores([
      !thumb.extended ? 1 : 0.2,
      ext(index),
      cur(middle),
      cur(ring),
      cur(pinky),
    ]),
  });

  // 2: index + middle up
  results.push({
    id: '2',
    confidence: avgScores([
      !thumb.extended ? 1 : 0.2,
      ext(index),
      ext(middle),
      cur(ring),
      cur(pinky),
    ]),
  });

  // 3: thumb + index + middle extended (ASL 3)
  results.push({
    id: '3',
    confidence: avgScores([
      thumb.extended ? 1 : 0.1,
      ext(index),
      ext(middle),
      cur(ring),
      cur(pinky),
    ]),
  });

  // 4: 4 fingers extended, thumb tucked
  results.push({
    id: '4',
    confidence: avgScores([
      !thumb.extended ? 1 : 0.15,
      ext(index),
      ext(middle),
      ext(ring),
      ext(pinky),
    ]),
  });

  // 5: all 5 fingers extended
  results.push({
    id: '5',
    confidence: avgScores([
      thumb.extended ? 1 : 0.15,
      ext(index),
      ext(middle),
      ext(ring),
      ext(pinky),
    ]),
  });

  // 6: thumb touches pinky, index+middle+ring extended
  results.push({
    id: '6',
    confidence: avgScores([
      softRange(d.thumbPinkyDist, 0, 0.46, 0.2),
      ext(index),
      ext(middle),
      ext(ring),
      !pinky.extended ? 1 : 0.2,
    ]),
  });

  // 7: thumb touches ring, index+middle+pinky extended
  results.push({
    id: '7',
    confidence: avgScores([
      softRange(d.thumbRingDist, 0, 0.46, 0.2),
      ext(index),
      ext(middle),
      !ring.extended ? 1 : 0.2,
      ext(pinky),
    ]),
  });

  // 8: thumb touches middle, index+ring+pinky extended
  results.push({
    id: '8',
    confidence: avgScores([
      softRange(d.thumbMiddleDist, 0, 0.46, 0.2),
      ext(index),
      !middle.extended ? 1 : 0.2,
      ext(ring),
      ext(pinky),
    ]),
  });

  // 9: thumb touches index, middle+ring+pinky extended
  results.push({
    id: '9',
    confidence: avgScores([
      softRange(d.thumbIndexDist, 0, 0.42, 0.18),
      !index.extended ? 1 : 0.2,
      ext(middle),
      ext(ring),
      ext(pinky),
    ]),
  });

  return results;
}

/**
 * Analyzes recent index/pinky tip trajectory for dynamic letters (J, Z).
 */
export function analyzeMotionTrail(trail = []) {
  if (trail.length < 10) return { isJCurve: false, isZZigzag: false };
  const recent = trail.slice(-18);

  // J curve: downward drop followed by lateral hook
  let minY = 1, maxY = 0, minX = 1, maxX = 0;
  for (const pt of recent) {
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
  }
  const dy = maxY - minY;
  const dx = maxX - minX;
  const start = recent[0];
  const end = recent[recent.length - 1];

  const isJCurve = dy > 0.12 && dx > 0.06 && end.y > start.y + 0.08;

  // Z zigzag: horizontal reversals with vertical drop
  let reversals = 0;
  let lastDir = 0;
  for (let i = 1; i < recent.length; i++) {
    const stepX = recent[i].x - recent[i - 1].x;
    if (Math.abs(stepX) > 0.012) {
      const dir = stepX > 0 ? 1 : -1;
      if (lastDir !== 0 && dir !== lastDir) reversals++;
      lastDir = dir;
    }
  }
  const isZZigzag = reversals >= 2 && dx > 0.10 && dy > 0.06;

  return { isJCurve, isZZigzag };
}

/**
 * Main classification entry point.
 * @param {Array} detectedHands - Array of { landmarks, handedness }
 * @param {string} mode - 'words' | 'alphabet' | 'numbers' | 'custom'
 * @param {Array} customDataset - Array of { id, label, text, samples }
 * @param {Array} motionTrail - Optional array of { x, y } points
 */
export function classifyHands(
  detectedHands,
  mode = 'words',
  customDataset = [],
  motionTrail = []
) {
  if (!detectedHands || detectedHands.length === 0) {
    return { best: null, candidates: [], features: null };
  }

  const allFeatures = detectedHands
    .map((h) => extractHandFeatures(h.landmarks, h.handedness))
    .filter(Boolean);

  if (!allFeatures.length) {
    return { best: null, candidates: [], features: null };
  }

  const primary = allFeatures[0];
  const motion = analyzeMotionTrail(motionTrail);

  // Check custom ML matches first
  const customMatches = matchCustomSamples(primary.embedding, customDataset);

  if (mode === 'custom') {
    const best = customMatches[0] || null;
    return {
      best: best && best.confidence >= 0.55 ? best : null,
      candidates: customMatches.slice(0, 3),
      features: primary,
    };
  }

  let rawScores = [];
  if (mode === 'words') {
    rawScores = scoreWords(primary, allFeatures, motion);
  } else if (mode === 'alphabet') {
    rawScores = scoreAlphabet(primary, motion);
  } else if (mode === 'numbers') {
    rawScores = scoreNumbers(primary);
  }

  const mapped = rawScores
    .map((item) => {
      const meta = VOCABULARY_MAP[item.id];
      return {
        id: item.id,
        label: meta?.label ?? item.id,
        text: meta?.text ?? item.id,
        emoji: meta?.emoji ?? '🤟',
        confidence: clamp01(item.confidence),
        source: 'ai-geometry',
      };
    })
    .filter((item) => item.confidence >= 0.45);

  // Merge strong custom ML matches if user also trained custom signs
  const combined = [...mapped];
  for (const c of customMatches) {
    if (c.confidence >= 0.78) {
      combined.push(c);
    }
  }

  combined.sort((a, b) => b.confidence - a.confidence);
  const candidates = combined.slice(0, 3);
  const best = candidates[0] && candidates[0].confidence >= 0.68 ? candidates[0] : null;

  return {
    best,
    candidates,
    features: primary,
  };
}
