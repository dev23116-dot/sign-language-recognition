import { describe, it, expect } from 'vitest';
import { buildSyntheticHand, DEMO_SIGN_PRESETS } from '../src/recognition/syntheticHands.js';
import { classifyHands } from '../src/recognition/gestureClassifier.js';
import { extractHandFeatures, normalizeLandmarks } from '../src/recognition/landmarkFeatures.js';
import { DwellTracker, appendTokenToText } from '../src/recognition/textBuilder.js';

describe('Sign Language Feature Extraction & Classifier', () => {
  it('extracts normalized 63D unit embeddings', () => {
    const hand = buildSyntheticHand();
    const vec = normalizeLandmarks(hand, 'Right');
    expect(vec).toHaveLength(63);
    const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
    expect(norm).toBeCloseTo(1.0, 4);
  });

  it('recognizes all predefined demo word presets accurately', () => {
    for (const preset of DEMO_SIGN_PRESETS) {
      const result = classifyHands(preset.hands, preset.mode);
      expect(result.best).not.toBeNull();
      expect(result.best.id).toBe(preset.id);
      expect(result.best.confidence).toBeGreaterThanOrEqual(0.68);
    }
  });

  it('recognizes ASL Alphabet signs L, B, I, V, Y', () => {
    const L = [{ handedness: 'Right', landmarks: buildSyntheticHand({ thumb: 'out', indexCurl: 0, middleCurl: 1, ringCurl: 1, pinkyCurl: 1 }) }];
    expect(classifyHands(L, 'alphabet').best?.id).toBe('L');

    const B = [{ handedness: 'Right', landmarks: buildSyntheticHand({ thumb: 'across', spread: 0.2 }) }];
    expect(classifyHands(B, 'alphabet').best?.id).toBe('B');

    const I = [{ handedness: 'Right', landmarks: buildSyntheticHand({ thumb: 'across', indexCurl: 1, middleCurl: 1, ringCurl: 1, pinkyCurl: 0 }) }];
    expect(classifyHands(I, 'alphabet').best?.id).toBe('I');

    const V = [{ handedness: 'Right', landmarks: buildSyntheticHand({ thumb: 'across', indexCurl: 0, middleCurl: 0, ringCurl: 1, pinkyCurl: 1, spread: 1.5 }) }];
    expect(classifyHands(V, 'alphabet').best?.id).toBe('V');

    const Y = [{ handedness: 'Right', landmarks: buildSyntheticHand({ thumb: 'out', indexCurl: 1, middleCurl: 1, ringCurl: 1, pinkyCurl: 0 }) }];
    expect(classifyHands(Y, 'alphabet').best?.id).toBe('Y');
  });

  it('recognizes Numbers 1, 2, 3, 4, 5', () => {
    const n1 = [{ handedness: 'Right', landmarks: buildSyntheticHand({ thumb: 'across', indexCurl: 0, middleCurl: 1, ringCurl: 1, pinkyCurl: 1 }) }];
    expect(classifyHands(n1, 'numbers').best?.id).toBe('1');

    const n2 = [{ handedness: 'Right', landmarks: buildSyntheticHand({ thumb: 'across', indexCurl: 0, middleCurl: 0, ringCurl: 1, pinkyCurl: 1, spread: 1.3 }) }];
    expect(classifyHands(n2, 'numbers').best?.id).toBe('2');

    const n3 = [{ handedness: 'Right', landmarks: buildSyntheticHand({ thumb: 'out', indexCurl: 0, middleCurl: 0, ringCurl: 1, pinkyCurl: 1, spread: 1.3 }) }];
    expect(classifyHands(n3, 'numbers').best?.id).toBe('3');

    const n4 = [{ handedness: 'Right', landmarks: buildSyntheticHand({ thumb: 'across', spread: 0.9 }) }];
    expect(classifyHands(n4, 'numbers').best?.id).toBe('4');

    const n5 = [{ handedness: 'Right', landmarks: buildSyntheticHand({ thumb: 'out', spread: 1.2 }) }];
    expect(classifyHands(n5, 'numbers').best?.id).toBe('5');
  });

  it('matches custom ML-trained gestures via k-NN cosine similarity', () => {
    const customSample = buildSyntheticHand({ thumb: 'out', indexCurl: 0, middleCurl: 1, ringCurl: 1, pinkyCurl: 0 });
    const feat = extractHandFeatures(customSample, 'Right');
    const customDataset = [
      { id: 'CUSTOM_1', label: 'ROCK ON', text: 'ROCK ON', samples: [feat.embedding] },
    ];
    const result = classifyHands(
      [{ handedness: 'Right', landmarks: customSample }],
      'custom',
      customDataset
    );
    expect(result.best?.id).toBe('CUSTOM_1');
    expect(result.best?.confidence).toBeGreaterThan(0.9);
  });

  it('commits gestures only after dwell hold time and formats text cleanly', () => {
    const tracker = new DwellTracker({ holdMs: 500, cooldownMs: 1000 });
    const pred = { id: 'HELLO', text: 'HELLO' };

    expect(tracker.update(pred, 1000).committedPrediction).toBeNull();
    expect(tracker.update(pred, 1300).committedPrediction).toBeNull();
    const committed = tracker.update(pred, 1550);
    expect(committed.committedPrediction?.id).toBe('HELLO');
    // Same hold doesn't re-trigger
    expect(tracker.update(pred, 1700).committedPrediction).toBeNull();

    let text = '';
    text = appendTokenToText(text, 'HELLO', 'words');
    text = appendTokenToText(text, 'GOOD', 'words');
    expect(text).toBe('HELLO GOOD');

    let alpha = '';
    alpha = appendTokenToText(alpha, 'H', 'alphabet');
    alpha = appendTokenToText(alpha, 'I', 'alphabet');
    expect(alpha).toBe('HI');
  });
});
