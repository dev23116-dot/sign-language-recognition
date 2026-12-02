/**
 * Predefined Sign Language Vocabulary definitions & metadata.
 * Organized into Words & Phrases, ASL Alphabet (A-Z), and Numbers (0-9).
 */

export const RECOGNITION_MODES = [
  {
    id: 'words',
    label: 'Words & Phrases',
    description: 'Common everyday conversational signs',
  },
  {
    id: 'alphabet',
    label: 'ASL Alphabet',
    description: 'Fingerspelling letters A–Z',
  },
  {
    id: 'numbers',
    label: 'Numbers (0–9)',
    description: 'ASL numeric handshapes 0–9',
  },
  {
    id: 'custom',
    label: 'Custom Trained',
    description: 'Your recorded custom signs only',
  },
];

export const PREDEFINED_VOCABULARY = [
  // ==================== WORDS & PHRASES ====================
  {
    id: 'HELLO',
    label: 'HELLO',
    text: 'HELLO',
    mode: 'words',
    emoji: '👋',
    howTo: 'Open hand upright with all 5 fingers extended and spread apart.',
  },
  {
    id: 'THANK_YOU',
    label: 'THANK YOU',
    text: 'THANK YOU',
    mode: 'words',
    emoji: '🙏',
    howTo: 'Flat hand with 4 fingers together and thumb out; tilt palm forward.',
  },
  {
    id: 'STOP',
    label: 'STOP',
    text: 'STOP',
    mode: 'words',
    emoji: '✋',
    howTo: 'Hold all 4 fingers straight up together with thumb tucked across palm.',
  },
  {
    id: 'YES',
    label: 'YES',
    text: 'YES',
    mode: 'words',
    emoji: '✊',
    howTo: 'Make a closed fist upright facing the camera.',
  },
  {
    id: 'NO',
    label: 'NO',
    text: 'NO',
    mode: 'words',
    emoji: '🤏',
    howTo: 'Pinch index & middle fingertips together with thumb (ring/pinky curled).',
  },
  {
    id: 'I_LOVE_YOU',
    label: 'I LOVE YOU',
    text: 'I LOVE YOU',
    mode: 'words',
    emoji: '🤟',
    howTo: 'Extend thumb, index, and pinky while keeping middle & ring curled.',
  },
  {
    id: 'GOOD',
    label: 'GOOD',
    text: 'GOOD',
    mode: 'words',
    emoji: '👍',
    howTo: 'Thumbs up: extend thumb upward with all 4 fingers curled.',
  },
  {
    id: 'BAD',
    label: 'BAD',
    text: 'BAD',
    mode: 'words',
    emoji: '👎',
    howTo: 'Thumbs down: extend thumb downward with all 4 fingers curled.',
  },
  {
    id: 'OK',
    label: 'OK',
    text: 'OK',
    mode: 'words',
    emoji: '👌',
    howTo: 'Touch thumb & index tips in a circle; extend middle, ring, and pinky.',
  },
  {
    id: 'PEACE',
    label: 'PEACE',
    text: 'PEACE',
    mode: 'words',
    emoji: '✌️',
    howTo: 'Extend index & middle fingers in a V-shape; curl ring & pinky.',
  },
  {
    id: 'CALL_ME',
    label: 'CALL ME',
    text: 'CALL ME',
    mode: 'words',
    emoji: '🤙',
    howTo: 'Extend thumb and pinky (Y-handshape) with middle 3 fingers curled.',
  },
  {
    id: 'WAIT',
    label: 'WAIT',
    text: 'WAIT',
    mode: 'words',
    emoji: '☝️',
    howTo: 'Point index finger straight up; curl all other fingers and thumb.',
  },
  {
    id: 'PLEASE',
    label: 'PLEASE',
    text: 'PLEASE',
    mode: 'words',
    emoji: '🫱',
    howTo: 'Open flat hand turned horizontally sideways across chest.',
  },
  {
    id: 'HELP',
    label: 'HELP',
    text: 'HELP',
    mode: 'words',
    emoji: '🤲',
    howTo: 'Two-hand sign: place a closed fist on top of your open flat palm.',
  },

  // ==================== ASL ALPHABET ====================
  { id: 'A', label: 'A', text: 'A', mode: 'alphabet', emoji: '🅰️', howTo: 'Closed fist with thumb resting upright against the side of index.' },
  { id: 'B', label: 'B', text: 'B', mode: 'alphabet', emoji: '🅱️', howTo: '4 fingers straight up together, thumb tucked across palm.' },
  { id: 'C', label: 'C', text: 'C', mode: 'alphabet', emoji: '©️', howTo: 'Curve all fingers and thumb into a C-shape.' },
  { id: 'D', label: 'D', text: 'D', mode: 'alphabet', emoji: '☝️', howTo: 'Index straight up; middle, ring, pinky curved to touch thumb.' },
  { id: 'E', label: 'E', text: 'E', mode: 'alphabet', emoji: '✊', howTo: 'Curl all 4 fingertips down onto the tucked thumb.' },
  { id: 'F', label: 'F', text: 'F', mode: 'alphabet', emoji: '👌', howTo: 'Touch thumb & index tips; extend middle, ring, and pinky straight up.' },
  { id: 'G', label: 'G', text: 'G', mode: 'alphabet', emoji: '👉', howTo: 'Point index and thumb horizontally sideways; curl other fingers.' },
  { id: 'H', label: 'H', text: 'H', mode: 'alphabet', emoji: '✌️', howTo: 'Extend index & middle together pointing sideways.' },
  { id: 'I', label: 'I', text: 'I', mode: 'alphabet', emoji: '🤙', howTo: 'Extend only the pinky straight up; curl all other fingers & thumb.' },
  { id: 'J', label: 'J', text: 'J', mode: 'alphabet', emoji: '↪️', howTo: 'Extend pinky and trace a downward J curve in the air.' },
  { id: 'K', label: 'K', text: 'K', mode: 'alphabet', emoji: '✌️', howTo: 'Index & middle extended up with thumb extended outward between them.' },
  { id: 'L', label: 'L', text: 'L', mode: 'alphabet', emoji: '👆', howTo: 'Extend thumb & index at 90° L-shape; curl middle, ring, pinky.' },
  { id: 'M', label: 'M', text: 'M', mode: 'alphabet', emoji: '✊', howTo: 'Tuck thumb under index, middle, and ring fingers.' },
  { id: 'N', label: 'N', text: 'N', mode: 'alphabet', emoji: '✊', howTo: 'Tuck thumb under index and middle fingers.' },
  { id: 'O', label: 'O', text: 'O', mode: 'alphabet', emoji: '⭕', howTo: 'Curve all fingers so fingertips meet the thumb in an O-ring.' },
  { id: 'P', label: 'P', text: 'P', mode: 'alphabet', emoji: '👇', howTo: 'Index & middle extended pointing downward with thumb out.' },
  { id: 'Q', label: 'Q', text: 'Q', mode: 'alphabet', emoji: '👇', howTo: 'Point index & thumb downward; curl other fingers.' },
  { id: 'R', label: 'R', text: 'R', mode: 'alphabet', emoji: '🤞', howTo: 'Cross index & middle fingers upright; curl ring & pinky.' },
  { id: 'S', label: 'S', text: 'S', mode: 'alphabet', emoji: '✊', howTo: 'Tight fist with thumb wrapped across the front of curled fingers.' },
  { id: 'T', label: 'T', text: 'T', mode: 'alphabet', emoji: '✊', howTo: 'Closed fist with thumb tucked between index & middle knuckles.' },
  { id: 'U', label: 'U', text: 'U', mode: 'alphabet', emoji: '✌️', howTo: 'Index & middle fingers straight up and pressed together.' },
  { id: 'V', label: 'V', text: 'V', mode: 'alphabet', emoji: '✌️', howTo: 'Index & middle fingers straight up and spread in a V.' },
  { id: 'W', label: 'W', text: 'W', mode: 'alphabet', emoji: '🤟', howTo: 'Index, middle, and ring fingers extended & spread; pinky curled.' },
  { id: 'X', label: 'X', text: 'X', mode: 'alphabet', emoji: '☝️', howTo: 'Bend index finger into a hook; curl all other fingers.' },
  { id: 'Y', label: 'Y', text: 'Y', mode: 'alphabet', emoji: '🤙', howTo: 'Extend thumb and pinky outward; curl middle 3 fingers.' },
  { id: 'Z', label: 'Z', text: 'Z', mode: 'alphabet', emoji: '⚡', howTo: 'Point index finger and trace a Z motion in the air.' },

  // ==================== NUMBERS 0-9 ====================
  { id: '0', label: '0', text: '0', mode: 'numbers', emoji: '0️⃣', howTo: 'Curve all fingers to meet the thumb in a zero/O shape.' },
  { id: '1', label: '1', text: '1', mode: 'numbers', emoji: '1️⃣', howTo: 'Hold index finger straight up; curl all others.' },
  { id: '2', label: '2', text: '2', mode: 'numbers', emoji: '2️⃣', howTo: 'Hold index & middle fingers up in a V.' },
  { id: '3', label: '3', text: '3', mode: 'numbers', emoji: '3️⃣', howTo: 'Extend thumb, index, and middle fingers (ASL 3).' },
  { id: '4', label: '4', text: '4', mode: 'numbers', emoji: '4️⃣', howTo: 'Extend 4 fingers (index–pinky); tuck thumb across palm.' },
  { id: '5', label: '5', text: '5', mode: 'numbers', emoji: '5️⃣', howTo: 'Spread all 5 fingers open.' },
  { id: '6', label: '6', text: '6', mode: 'numbers', emoji: '6️⃣', howTo: 'Touch thumb & pinky tips; extend index, middle, and ring.' },
  { id: '7', label: '7', text: '7', mode: 'numbers', emoji: '7️⃣', howTo: 'Touch thumb & ring tips; extend index, middle, and pinky.' },
  { id: '8', label: '8', text: '8', mode: 'numbers', emoji: '8️⃣', howTo: 'Touch thumb & middle tips; extend index, ring, and pinky.' },
  { id: '9', label: '9', text: '9', mode: 'numbers', emoji: '9️⃣', howTo: 'Touch thumb & index tips; extend middle, ring, and pinky.' },
];

export const VOCABULARY_MAP = Object.fromEntries(
  PREDEFINED_VOCABULARY.map((item) => [item.id, item])
);
