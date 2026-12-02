import React, { useState } from 'react';
import { Plus, Trash2, Download, Upload, Sparkles } from 'lucide-react';

export default function CustomTrainerPanel({
  customSigns,
  hasDetectedHand,
  isRecording,
  recordProgress,
  onStartRecording,
  onDeleteSign,
  onImportSigns,
}) {
  const [label, setLabel] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = label.trim().toUpperCase();
    if (!clean) return;
    onStartRecording(clean);
    setLabel('');
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(customSigns, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'signsense-custom-vocabulary.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          onImportSigns(parsed);
        }
      } catch {
        // Ignore invalid JSON
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div>
      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
        Train your own custom signs in real time using our 63D k-NN landmark classifier.
        Hold your hand in front of the webcam and capture 15 frames.
      </p>

      <form className="trainer-form" onSubmit={handleSubmit}>
        <input
          type="text"
          className="text-input"
          placeholder="New sign label (e.g. COFFEE, WATER)"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          disabled={isRecording}
        />
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={!label.trim() || !hasDetectedHand || isRecording}
          title={
            hasDetectedHand
              ? 'Capture 15 frames from your current hand pose'
              : 'Show a hand in the webcam or demo first'
          }
        >
          <Plus size={15} />
          {isRecording ? `Capturing ${Math.round(recordProgress * 100)}%` : 'Train Sign'}
        </button>
      </form>

      {!hasDetectedHand && (
        <div className="alert-banner">
          Start the webcam (or activate a Demo Hand) so a hand is visible before recording a custom sign.
        </div>
      )}

      <div className="btn-group" style={{ marginBottom: 10 }}>
        <button
          type="button"
          className="btn btn-sm"
          onClick={handleExport}
          disabled={customSigns.length === 0}
        >
          <Download size={14} /> Export Model
        </button>
        <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
          <Upload size={14} /> Import Model
          <input
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleImport}
          />
        </label>
      </div>

      <div className="custom-list">
        {customSigns.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
            No custom signs trained yet.
          </p>
        ) : (
          customSigns.map((sign) => (
            <div key={sign.id} className="custom-row">
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={14} color="#38bdf8" />
                  {sign.label}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  {sign.samples?.length || 0} landmark samples saved
                </div>
              </div>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => onDeleteSign(sign.id)}
                title="Delete custom sign"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
