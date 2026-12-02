import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Hand,
  Volume2,
  Copy,
  Check,
  Trash2,
  Delete,
  CornerDownLeft,
  Space,
  Sparkles,
  BookOpen,
  Play,
  Square,
  Cpu,
} from 'lucide-react';

import {
  createHandLandmarker,
  detectHandsInVideo,
} from './services/handDetector.js';
import { drawHandOverlay } from './services/canvasRenderer.js';
import { classifyHands } from './recognition/gestureClassifier.js';
import { RECOGNITION_MODES } from './recognition/vocabulary.js';
import {
  DwellTracker,
  appendTokenToText,
  speakText,
} from './recognition/textBuilder.js';
import { DEMO_SIGN_PRESETS } from './recognition/syntheticHands.js';
import VocabularyPanel from './components/VocabularyPanel.jsx';
import CustomTrainerPanel from './components/CustomTrainerPanel.jsx';

const STORAGE_KEY = 'signsense_custom_signs_v1';

function loadCustomSigns() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const landmarkerRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const motionTrailRef = useRef([]);
  const dwellRef = useRef(new DwellTracker({ holdMs: 650, cooldownMs: 1100 }));
  const lastVideoTimeRef = useRef(-1);
  const fpsCounterRef = useRef({ frames: 0, lastAt: performance.now() });

  // Core UI & AI state
  const [modelStatus, setModelStatus] = useState('loading'); // loading | ready | error
  const [modelError, setModelError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [demoPreset, setDemoPreset] = useState(null);

  // Recognition configuration
  const [mode, setMode] = useState('words');
  const [mirrored, setMirrored] = useState(true);
  const [autoCommit, setAutoCommit] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [holdMs, setHoldMs] = useState(650);

  // Live telemetry & prediction
  const [fps, setFps] = useState(0);
  const [handCount, setHandCount] = useState(0);
  const [fingerStates, setFingerStates] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [dwellProgress, setDwellProgress] = useState(0);

  // Converted text transcript
  const [transcript, setTranscript] = useState('');
  const [history, setHistory] = useState([]);
  const [copied, setCopied] = useState(false);

  // Right-side panel & custom trainer
  const [rightTab, setRightTab] = useState('vocabulary'); // vocabulary | trainer | demo
  const [customSigns, setCustomSigns] = useState(loadCustomSigns);
  const recordingRef = useRef({ active: false, label: '', samples: [], target: 15 });
  const [recordUi, setRecordUi] = useState({ active: false, progress: 0 });
  const latestEmbeddingRef = useRef(null);

  // Keep refs synced for rAF loop
  const configRef = useRef({ mode, mirrored, autoCommit, autoSpeak, customSigns });
  useEffect(() => {
    configRef.current = { mode, mirrored, autoCommit, autoSpeak, customSigns };
  }, [mode, mirrored, autoCommit, autoSpeak, customSigns]);

  useEffect(() => {
    dwellRef.current.configure({ holdMs });
  }, [holdMs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customSigns));
    } catch {
      // Ignore storage quota errors
    }
  }, [customSigns]);

  // Initialize MediaPipe HandLandmarker once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const landmarker = await createHandLandmarker({ numHands: 2 });
        if (cancelled) {
          landmarker.close();
          return;
        }
        landmarkerRef.current = landmarker;
        setModelStatus('ready');
      } catch (err) {
        if (!cancelled) {
          setModelStatus('error');
          setModelError(err?.message || 'Failed to load MediaPipe Hand Landmarker.');
        }
      }
    })();

    return () => {
      cancelled = true;
      landmarkerRef.current?.close();
    };
  }, []);

  const commitSign = useCallback((pred) => {
    if (!pred) return;
    const activeMode = configRef.current.mode;
    setTranscript((prev) => appendTokenToText(prev, pred.text, activeMode));
    setHistory((prev) => [
      {
        id: `${pred.id}-${Date.now()}`,
        label: pred.label,
        emoji: pred.emoji || '🤟',
        confidence: Math.round(pred.confidence * 100),
      },
      ...prev.slice(0, 11),
    ]);
    if (configRef.current.autoSpeak) {
      speakText(pred.text);
    }
  }, []);

  const processDetectedHands = useCallback(
    (detectedHands, canvasWidth, canvasHeight) => {
      const ctx = canvasRef.current?.getContext('2d');
      const { mode: activeMode, mirrored: isMirrored, autoCommit: shouldCommit, customSigns: signs } =
        configRef.current;

      setHandCount(detectedHands.length);

      if (detectedHands.length > 0) {
        const primaryHand = detectedHands[0];
        const trackPt = primaryHand.landmarks[8] || primaryHand.landmarks[20];
        if (trackPt) {
          motionTrailRef.current.push({ x: trackPt.x, y: trackPt.y });
          if (motionTrailRef.current.length > 22) {
            motionTrailRef.current.shift();
          }
        }
      } else {
        motionTrailRef.current = [];
      }

      const result = classifyHands(
        detectedHands,
        activeMode,
        signs,
        motionTrailRef.current
      );

      setPrediction(result.best);
      setCandidates(result.candidates);
      setFingerStates(result.features?.fingers || null);
      latestEmbeddingRef.current = result.features?.embedding || null;

      // Handle custom sign sample recording
      if (recordingRef.current.active && result.features?.embedding) {
        recordingRef.current.samples.push(result.features.embedding);
        const count = recordingRef.current.samples.length;
        const target = recordingRef.current.target;
        setRecordUi({ active: true, progress: count / target });

        if (count >= target) {
          const finishedLabel = recordingRef.current.label;
          const capturedSamples = [...recordingRef.current.samples];
          recordingRef.current = { active: false, label: '', samples: [], target: 15 };
          setRecordUi({ active: false, progress: 0 });

          setCustomSigns((prev) => {
            const existing = prev.find((s) => s.label === finishedLabel);
            if (existing) {
              return prev.map((s) =>
                s.label === finishedLabel
                  ? { ...s, samples: [...s.samples, ...capturedSamples].slice(-60) }
                  : s
              );
            }
            return [
              ...prev,
              {
                id: `CUSTOM_${Date.now()}`,
                label: finishedLabel,
                text: finishedLabel,
                emoji: '✨',
                samples: capturedSamples,
              },
            ];
          });
        }
      }

      // Dwell-to-commit text conversion
      if (shouldCommit) {
        const { progress, committedPrediction } = dwellRef.current.update(
          result.best,
          Date.now()
        );
        setDwellProgress(progress);
        if (committedPrediction) {
          commitSign(committedPrediction);
        }
      } else {
        setDwellProgress(0);
      }

      if (ctx) {
        drawHandOverlay(ctx, canvasWidth, canvasHeight, detectedHands, {
          mirrored: cameraActive ? isMirrored : false,
          motionTrail: activeMode === 'alphabet' ? motionTrailRef.current : [],
          activeColor: result.best ? '#34d399' : '#38bdf8',
        });
      }
    },
    [cameraActive, commitSign]
  );

  // Stop webcam cleanly
  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setHandCount(0);
    setPrediction(null);
    setCandidates([]);
    setFingerStates(null);
    setDwellProgress(0);
    dwellRef.current.reset();
  }, []);

  // Start webcam and detection loop
  const startCamera = useCallback(
    async (deviceIdOverride) => {
      setCameraError('');
      setDemoPreset(null);
      stopCamera();

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Webcam API is unavailable in this browser.');
        return;
      }

      try {
        const devId = deviceIdOverride ?? selectedDeviceId;
        const constraints = {
          video: devId
            ? { deviceId: { exact: devId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
        }

        // Refresh camera list after permission granted
        const allDevices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = allDevices.filter((d) => d.kind === 'videoinput');
        setDevices(videoInputs);
        if (!devId && videoInputs[0]?.deviceId) {
          setSelectedDeviceId(videoInputs[0].deviceId);
        }

        setCameraActive(true);
        lastVideoTimeRef.current = -1;
        fpsCounterRef.current = { frames: 0, lastAt: performance.now() };
      } catch (err) {
        setCameraError(
          err?.name === 'NotAllowedError'
            ? 'Camera permission denied. Allow webcam access or use the Interactive Demo Simulator.'
            : `Unable to access webcam (${err?.message || 'no device found'}). Try the Interactive Demo Simulator.`
        );
      }
    },
    [selectedDeviceId, stopCamera]
  );

  // Real-time detection rAF loop when camera is active
  useEffect(() => {
    if (!cameraActive) return;

    let active = true;
    const renderLoop = () => {
      if (!active) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const landmarker = landmarkerRef.current;

      if (video && canvas && video.readyState >= 2) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth || 960;
          canvas.height = video.videoHeight || 600;
        }

        if (landmarker && video.currentTime !== lastVideoTimeRef.current) {
          lastVideoTimeRef.current = video.currentTime;
          const nowPerf = performance.now();
          const detected = detectHandsInVideo(landmarker, video, nowPerf);
          processDetectedHands(detected, canvas.width, canvas.height);

          fpsCounterRef.current.frames += 1;
          if (nowPerf - fpsCounterRef.current.lastAt >= 600) {
            const elapsedSec = (nowPerf - fpsCounterRef.current.lastAt) / 1000;
            setFps(Math.round(fpsCounterRef.current.frames / elapsedSec));
            fpsCounterRef.current = { frames: 0, lastAt: nowPerf };
          }
        }
      }

      rafRef.current = requestAnimationFrame(renderLoop);
    };

    rafRef.current = requestAnimationFrame(renderLoop);
    return () => {
      active = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [cameraActive, processDetectedHands]);

  // Demo Simulator rAF loop when a demo preset is active and camera is off
  useEffect(() => {
    if (cameraActive || !demoPreset) return;
    let active = true;
    const tick = () => {
      if (!active) return;
      const canvas = canvasRef.current;
      if (canvas) {
        if (canvas.width !== 960 || canvas.height !== 600) {
          canvas.width = 960;
          canvas.height = 600;
        }
        processDetectedHands(demoPreset.hands, canvas.width, canvas.height);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      active = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [cameraActive, demoPreset, processDetectedHands]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const handleActivateDemo = (preset = DEMO_SIGN_PRESETS[0]) => {
    stopCamera();
    setCameraError('');
    setMode(preset.mode);
    setDemoPreset(preset);
    dwellRef.current.reset();
  };

  const handleStopDemo = () => {
    setDemoPreset(null);
    setPrediction(null);
    setCandidates([]);
    setHandCount(0);
    setFingerStates(null);
    setDwellProgress(0);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && canvasRef.current) {
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  };

  const handleCopy = async () => {
    if (!transcript) return;
    try {
      await navigator.clipboard.writeText(transcript);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleStartRecording = (cleanLabel) => {
    recordingRef.current = {
      active: true,
      label: cleanLabel,
      samples: [],
      target: 15,
    };
    setRecordUi({ active: true, progress: 0 });
  };

  const stageActive = cameraActive || Boolean(demoPreset);

  return (
    <div className="app-shell">
      {/* Top Navigation & Mode Selector */}
      <header className="top-bar">
        <div className="brand">
          <div className="brand-icon">
            <Hand size={22} />
          </div>
          <div>
            <div className="brand-title">
              SignSense AI
              <span
                className={`status-pill ${
                  modelStatus === 'ready'
                    ? 'ready'
                    : modelStatus === 'error'
                      ? 'error'
                      : ''
                }`}
              >
                <span className="status-dot" />
                {modelStatus === 'ready'
                  ? 'AI Vision Ready'
                  : modelStatus === 'error'
                    ? 'Model Error'
                    : 'Loading AI Model...'}
              </span>
            </div>
            <div className="brand-sub">
              Real-time webcam hand detection &amp; sign-to-text translation
            </div>
          </div>
        </div>

        <div className="mode-tabs" role="tablist" aria-label="Recognition Vocabulary Mode">
          {RECOGNITION_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              className={`mode-btn ${mode === m.id ? 'active' : ''}`}
              onClick={() => {
                setMode(m.id);
                dwellRef.current.reset();
              }}
              title={m.description}
            >
              {m.label}
            </button>
          ))}
        </div>
      </header>

      {modelError && (
        <div className="alert-banner">
          AI model warning: {modelError}. Note: You can still inspect the vocabulary &amp; Demo Simulator.
        </div>
      )}

      {/* Main Two-Column Workspace */}
      <main className="workspace-grid">
        {/* Left: Webcam Stage & Live Telemetry */}
        <section className="card">
          <div className="stage-wrapper">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`stage-video ${mirrored ? 'mirrored' : ''}`}
              style={{ display: cameraActive ? 'block' : 'none' }}
            />
            <canvas ref={canvasRef} className="stage-canvas" />

            {!stageActive && (
              <div className="stage-placeholder">
                <div
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 18,
                    background: 'rgba(56, 189, 248, 0.14)',
                    display: 'grid',
                    placeItems: 'center',
                    color: 'var(--accent)',
                  }}
                >
                  <Camera size={30} />
                </div>
                <h2>Webcam Hand Detection</h2>
                <p>
                  Start your webcam to detect 21 3D hand landmarks in real time and convert
                  sign language gestures into text—or try the interactive simulator below.
                </p>
                {cameraError && (
                  <div className="alert-banner" style={{ maxWidth: 460 }}>
                    {cameraError}
                  </div>
                )}
                <div className="btn-group">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => startCamera()}
                    disabled={modelStatus === 'loading'}
                  >
                    <Camera size={17} />
                    Start Webcam
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setRightTab('demo');
                      handleActivateDemo(DEMO_SIGN_PRESETS[0]);
                    }}
                  >
                    <Play size={16} />
                    Try Demo Simulator
                  </button>
                </div>
              </div>
            )}

            {/* Top HUD */}
            {stageActive && (
              <div className="hud-top">
                <div className="hud-badges">
                  <span className="hud-badge">
                    <Cpu size={13} color="#38bdf8" />
                    {demoPreset ? `DEMO: ${demoPreset.label}` : `${fps} FPS`}
                  </span>
                  <span className="hud-badge">
                    <Hand size={13} color="#34d399" />
                    {handCount === 0
                      ? 'No Hand Detected'
                      : handCount === 1
                        ? '1 Hand Tracked'
                        : `${handCount} Hands Tracked`}
                  </span>
                </div>

                {fingerStates && (
                  <div className="finger-pills" title="Detected Extended Fingers (Thumb, Index, Middle, Ring, Pinky)">
                    {[
                      ['T', fingerStates.thumb.extended],
                      ['I', fingerStates.index.extended],
                      ['M', fingerStates.middle.extended],
                      ['R', fingerStates.ring.extended],
                      ['P', fingerStates.pinky.extended],
                    ].map(([letter, isUp]) => (
                      <span key={letter} className={`finger-pill ${isUp ? 'up' : ''}`}>
                        {letter}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Bottom Live Gesture Prediction HUD */}
            {stageActive && (
              <div className="hud-prediction">
                <div className="pred-main">
                  <div className="pred-emoji">
                    {prediction ? prediction.emoji : '🖐️'}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="pred-label">
                      {prediction ? prediction.label : handCount > 0 ? 'Analyzing gesture...' : 'Show your hand'}
                    </div>
                    <div className="pred-meta">
                      <span>
                        {prediction
                          ? `${Math.round(prediction.confidence * 100)}% confidence`
                          : 'Waiting for clear vocabulary sign'}
                      </span>
                      {prediction?.source === 'custom-ml' && (
                        <span style={{ color: '#a78bfa', fontWeight: 600 }}>• Custom ML</span>
                      )}
                    </div>
                    {autoCommit && prediction && (
                      <div className="dwell-track" title="Hold steady to add to transcript">
                        <div
                          className="dwell-fill"
                          style={{ width: `${Math.round(dwellProgress * 100)}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="pred-candidates">
                  {candidates.map((c, idx) => (
                    <span key={c.id} className={`candidate-chip ${idx === 0 ? 'top' : ''}`}>
                      {c.label} {Math.round(c.confidence * 100)}%
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Controls Bar */}
          <div className="controls-bar">
            <div className="btn-group">
              {!cameraActive ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => startCamera()}
                  disabled={modelStatus === 'loading'}
                >
                  <Camera size={16} /> Start Webcam
                </button>
              ) : (
                <button type="button" className="btn btn-danger" onClick={stopCamera}>
                  <CameraOff size={16} /> Stop Webcam
                </button>
              )}

              {demoPreset && !cameraActive && (
                <button type="button" className="btn btn-danger" onClick={handleStopDemo}>
                  <Square size={15} /> Stop Demo
                </button>
              )}

              {devices.length > 1 && (
                <select
                  className="select-input"
                  value={selectedDeviceId}
                  onChange={(e) => {
                    setSelectedDeviceId(e.target.value);
                    if (cameraActive) startCamera(e.target.value);
                  }}
                >
                  {devices.map((d, i) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || `Camera ${i + 1}`}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="btn-group">
              <button
                type="button"
                className="btn btn-success"
                disabled={!prediction}
                onClick={() => commitSign(prediction)}
                title="Add current predicted sign to text immediately"
              >
                <Check size={16} /> Add Sign to Text
              </button>
            </div>
          </div>

          {/* Recognition Settings */}
          <div className="settings-strip">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={mirrored}
                onChange={(e) => setMirrored(e.target.checked)}
              />
              Mirror Video
            </label>

            <label className="toggle-label">
              <input
                type="checkbox"
                checked={autoCommit}
                onChange={(e) => setAutoCommit(e.target.checked)}
              />
              Auto-Convert Held Signs
            </label>

            <label className="toggle-label">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => setAutoSpeak(e.target.checked)}
              />
              Auto-Speak New Words
            </label>

            <label className="range-label">
              Hold Speed: <strong>{holdMs}ms</strong>
              <input
                type="range"
                min="300"
                max="1200"
                step="50"
                value={holdMs}
                onChange={(e) => setHoldMs(Number(e.target.value))}
              />
            </label>
          </div>
        </section>

        {/* Right Column: Converted Text Output + Vocabulary / Trainer / Demo */}
        <aside className="right-column">
          {/* Converted Text Box */}
          <section className="card">
            <div className="panel-header">
              <div className="panel-title">
                Converted Sign-to-Text
              </div>
              <div className="btn-group">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => speakText(transcript)}
                  disabled={!transcript.trim()}
                  title="Speak transcript aloud"
                >
                  <Volume2 size={14} /> Speak
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleCopy}
                  disabled={!transcript}
                >
                  {copied ? <Check size={14} color="#34d399" /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="transcript-box">
              <textarea
                className="transcript-textarea"
                placeholder="Recognized signs will appear here as text..."
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
              />

              <div className="btn-group">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setTranscript((p) => `${p} `)}
                >
                  <Space size={14} /> Space
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setTranscript((p) => `${p}\n`)}
                >
                  <CornerDownLeft size={14} /> New Line
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setTranscript((p) => p.slice(0, -1))}
                  disabled={!transcript}
                >
                  <Delete size={14} /> Backspace
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    setTranscript('');
                    setHistory([]);
                  }}
                  disabled={!transcript && history.length === 0}
                >
                  <Trash2 size={14} /> Clear
                </button>
              </div>

              {history.length > 0 && (
                <div className="history-strip">
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Recent:
                  </span>
                  {history.map((item) => (
                    <span key={item.id} className="history-chip">
                      {item.emoji} {item.label} ({item.confidence}%)
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Vocabulary / Custom Trainer / Demo Tabs */}
          <section className="card">
            <div className="subtabs">
              <button
                type="button"
                className={`subtab-btn ${rightTab === 'vocabulary' ? 'active' : ''}`}
                onClick={() => setRightTab('vocabulary')}
              >
                <BookOpen size={15} /> Vocabulary Guide
              </button>
              <button
                type="button"
                className={`subtab-btn ${rightTab === 'trainer' ? 'active' : ''}`}
                onClick={() => setRightTab('trainer')}
              >
                <Sparkles size={15} /> Custom Trainer ({customSigns.length})
              </button>
              <button
                type="button"
                className={`subtab-btn ${rightTab === 'demo' ? 'active' : ''}`}
                onClick={() => setRightTab('demo')}
              >
                <Play size={15} /> Demo Presets
              </button>
            </div>

            <div className="panel-body">
              {rightTab === 'vocabulary' && (
                <VocabularyPanel
                  mode={mode}
                  activeSignId={prediction?.id}
                  onQuickInsert={(item) =>
                    commitSign({
                      id: item.id,
                      label: item.label,
                      text: item.text,
                      emoji: item.emoji,
                      confidence: 1,
                    })
                  }
                />
              )}

              {rightTab === 'trainer' && (
                <CustomTrainerPanel
                  customSigns={customSigns}
                  hasDetectedHand={handCount > 0 && Boolean(latestEmbeddingRef.current)}
                  isRecording={recordUi.active}
                  recordProgress={recordUi.progress}
                  onStartRecording={handleStartRecording}
                  onDeleteSign={(id) =>
                    setCustomSigns((prev) => prev.filter((s) => s.id !== id))
                  }
                  onImportSigns={(imported) =>
                    setCustomSigns((prev) => [...prev, ...imported])
                  }
                />
              )}

              {rightTab === 'demo' && (
                <div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    Test the live 21-point AI feature extractor, classifier, and text builder
                    even without a physical webcam connected:
                  </p>
                  <div className="demo-grid">
                    {DEMO_SIGN_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className={`vocab-item ${demoPreset?.id === preset.id ? 'detected' : ''}`}
                        onClick={() => handleActivateDemo(preset)}
                      >
                        <div className="vocab-label">{preset.label}</div>
                        <div className="vocab-howto">Click to simulate</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </aside>
      </main>
    </div>
  );
}
