# SignSense AI — Real-Time Sign Language Recognition

An AI-powered web application that detects hands via your webcam in real time, recognizes predefined sign language vocabulary (words/phrases, ASL alphabet A–Z, and numbers 0–9) plus custom user-trained gestures, and converts them into live text with optional speech output.

## Key Features
- **Webcam-Based Hand Detection**: Uses Google MediaPipe `HandLandmarker` (`@mediapipe/tasks-vision`) running locally via WebAssembly + GPU/CPU to track up to 2 hands and 21 3D landmarks per hand in real time.
- **Predefined Sign Language Vocabulary**:
  - **Words & Phrases**: `HELLO`, `THANK YOU`, `STOP`, `YES`, `NO`, `I LOVE YOU`, `GOOD`, `BAD`, `OK`, `PEACE`, `CALL ME`, `WAIT`, `PLEASE`, and 2-hand `HELP`.
  - **ASL Alphabet**: `A–Z` (static geometric handshapes + motion-assisted `J` & `Z`).
  - **Numbers**: `0–9`.
- **Real-Time Gesture-to-Text Conversion**: Dwell-time stability filter prevents flickering and automatically appends held signs into a live editable transcript, with Space, Backspace, Clear, Copy, and Web Speech API text-to-speech.
- **Custom Sign Trainer (In-Browser ML)**: Capture 15 landmark frames for any custom sign and match them via 63D normalized k-NN cosine similarity, persisted in `localStorage` with JSON import/export.
- **Interactive Demo Simulator**: Built-in synthetic hand simulator so you can test recognition and text conversion even without a webcam.

## Getting Started

```bash
npm install
npm run dev
```

Then open the displayed `http://localhost:5173` URL in Chrome, Edge, or Firefox and click **Start Webcam**.

## Scripts
- `npm run dev` — Start Vite development server
- `npm run build` — Production build to `dist/`
- `npm test` — Run Vitest unit tests
