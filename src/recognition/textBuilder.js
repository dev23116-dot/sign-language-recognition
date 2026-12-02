/**
 * Temporal dwell-time filter & smart sign-to-text transcript assembler.
 */

export class DwellTracker {
  constructor({ holdMs = 650, cooldownMs = 1100 } = {}) {
    this.holdMs = holdMs;
    this.cooldownMs = cooldownMs;
    this.activeId = null;
    this.startedAt = 0;
    this.lastCommittedId = null;
    this.lastCommittedAt = 0;
    this.committedDuringHold = false;
  }

  configure({ holdMs, cooldownMs }) {
    if (typeof holdMs === 'number') this.holdMs = holdMs;
    if (typeof cooldownMs === 'number') this.cooldownMs = cooldownMs;
  }

  reset() {
    this.activeId = null;
    this.startedAt = 0;
    this.committedDuringHold = false;
  }

  /**
   * Processes the current frame's top prediction and timestamp.
   * Returns { progress: 0..1, committedPrediction: object | null }
   */
  update(prediction, now = Date.now()) {
    if (!prediction) {
      // Short grace period could be added, but resetting on empty frame keeps gestures crisp
      this.activeId = null;
      this.startedAt = 0;
      this.committedDuringHold = false;
      return { progress: 0, committedPrediction: null };
    }

    if (prediction.id !== this.activeId) {
      this.activeId = prediction.id;
      this.startedAt = now;
      this.committedDuringHold = false;
      return { progress: 0, committedPrediction: null };
    }

    const elapsed = now - this.startedAt;
    const progress = Math.min(1, elapsed / Math.max(1, this.holdMs));

    if (progress >= 1 && !this.committedDuringHold) {
      const sinceLastSame = now - this.lastCommittedAt;
      if (prediction.id !== this.lastCommittedId || sinceLastSame >= this.cooldownMs) {
        this.committedDuringHold = true;
        this.lastCommittedId = prediction.id;
        this.lastCommittedAt = now;
        return { progress: 1, committedPrediction: prediction };
      }
    }

    return { progress: this.committedDuringHold ? 1 : progress, committedPrediction: null };
  }
}

/**
 * Appends a recognized sign token to the existing transcript based on mode.
 */
export function appendTokenToText(currentText, token, mode = 'words') {
  if (!token) return currentText;

  if (mode === 'alphabet') {
    return currentText + token;
  }

  if (!currentText || currentText.endsWith(' ') || currentText.endsWith('\n')) {
    return currentText + token;
  }

  return `${currentText} ${token}`;
}

/**
 * Speaks the given text using the browser Web Speech API if available.
 */
export function speakText(text) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const trimmed = (text || '').trim();
  if (!trimmed) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.rate = 0.98;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
