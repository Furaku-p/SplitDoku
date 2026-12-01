/**
 * Master catalog of the 13 SUDO-VERSE Solo Variant Folders.
 * Uses the low eye-strain Editorial Dark muted color palette.
 */

export const VARIANT_COLORS = {
  steel: '#6085a8',
  sage: '#5f9e7e',
  amber: '#c99352',
  coral: '#c46d64',
  lavender: '#8e7cc3',
  cyan: '#5c9ead',
};

export const VARIANT_FOLDERS = [
  {
    id: 'classic',
    name: 'Classic 9×9',
    shortName: 'Classic',
    tagline: 'Pure 1–9 row, column, and 3×3 box logic.',
    color: VARIANT_COLORS.steel,
    rules: [
      'Place digits 1 through 9 into every row, column, and 3×3 subgrid without repeats.',
      'No extra overlay rules — pure classic deduction.',
    ],
    diagramNote: 'Every row (A–I), column (1–9), and 3×3 box contains each digit 1–9 once.',
  },
  {
    id: 'thermo',
    name: 'Thermo Sudoku',
    shortName: 'Thermo',
    tagline: 'Digits strictly increase from bulb to tip.',
    color: VARIANT_COLORS.cyan,
    rules: [
      'Standard 9×9 Sudoku rules apply.',
      'Along every thermometer, digits must strictly increase starting from the round bulb toward the tip (e.g., 2 → 4 → 7 → 9).',
    ],
    diagramNote: 'Bulb holds the smallest digit; each step along the line increases.',
  },
  {
    id: 'palindrome',
    name: 'Palindrome',
    shortName: 'Palindrome',
    tagline: 'Lines read the same forwards and backwards.',
    color: VARIANT_COLORS.lavender,
    rules: [
      'Standard 9×9 Sudoku rules apply.',
      'Digits along each lavender palindrome line read identically from both ends (e.g., 3 – 8 – 2 – 8 – 3).',
    ],
    diagramNote: 'Mirrored positions from the two ends always contain the same digit.',
  },
  {
    id: 'between',
    name: 'Between Line',
    shortName: 'Between',
    tagline: 'Interior digits lie strictly between the endpoints.',
    color: VARIANT_COLORS.amber,
    rules: [
      'Standard 9×9 Sudoku rules apply.',
      'Every digit on a line between two hollow circles must be strictly greater than the smaller endpoint and strictly less than the larger endpoint.',
    ],
    diagramNote: 'Endpoints 2 and 8 allow interior digits chosen from {3, 4, 5, 6, 7}.',
  },
  {
    id: 'whispers',
    name: 'German Whispers',
    shortName: 'Whispers',
    tagline: 'Neighbors on a green line differ by at least 5.',
    color: VARIANT_COLORS.sage,
    rules: [
      'Standard 9×9 Sudoku rules apply.',
      'Adjacent cells along a sage whisper line must differ by at least 5 (|a − b| ≥ 5).',
      'Tip: Digits alternate between low {1–4} and high {6–9}; 5 can never sit on a whisper line.',
    ],
    diagramNote: 'Example valid whisper chain: 2 — 8 — 3 — 9.',
  },
  {
    id: 'killer',
    name: 'Killer Sudoku',
    shortName: 'Killer',
    tagline: 'Dashed cages sum to their corner total without repeats.',
    color: VARIANT_COLORS.amber,
    rules: [
      'Standard 9×9 Sudoku rules apply.',
      'Digits inside each dashed cage must sum to the small number printed in its top-left corner.',
      'Digits cannot repeat within the same cage.',
    ],
    diagramNote: 'A 2-cell cage summing to 17 must contain {8, 9}.',
  },
  {
    id: 'arrow',
    name: 'Arrow Sudoku',
    shortName: 'Arrow',
    tagline: 'Digits on each shaft sum to the digit in its bulb.',
    color: VARIANT_COLORS.cyan,
    rules: [
      'Standard 9×9 Sudoku rules apply.',
      'The digits placed along an arrow shaft must sum to the single digit inside the arrow’s circular bulb.',
      'Digits may repeat along a shaft if standard Sudoku rules allow.',
    ],
    diagramNote: 'Bulb = 9 with a 2-cell shaft can be 2 + 7, 3 + 6, or 4 + 5.',
  },
  {
    id: 'zipper',
    name: 'Zipper Line',
    shortName: 'Zipper',
    tagline: 'Symmetric pairs sum to the center diamond digit.',
    color: VARIANT_COLORS.coral,
    rules: [
      'Standard 9×9 Sudoku rules apply.',
      'Along each coral zipper line, pairs of cells at equal distance from the central diamond cell must sum to the digit in the center cell.',
    ],
    diagramNote: 'On a 5-cell zipper [2, 6, 8, 2, 6], pairs (2+6) and (6+2) each equal center 8.',
  },
  {
    id: 'kropki',
    name: 'Kropki Dots',
    shortName: 'Kropki',
    tagline: 'White dots are consecutive; black dots are 1:2 ratio.',
    color: VARIANT_COLORS.steel,
    rules: [
      'Standard 9×9 Sudoku rules apply.',
      'A white dot between two cells means their digits are consecutive (difference of 1).',
      'A black dot means one digit is exactly double the other (1:2, 2:4, 3:6, or 4:8). Not all dots are necessarily given.',
    ],
    diagramNote: 'White dot: e.g., 4 ○ 5. Black dot: e.g., 3 ● 6.',
  },
  {
    id: 'xv',
    name: 'XV Sudoku',
    shortName: 'XV',
    tagline: 'Cells joined by X sum to 10; cells joined by V sum to 5.',
    color: VARIANT_COLORS.amber,
    rules: [
      'Standard 9×9 Sudoku rules apply.',
      'Adjacent cells separated by an X must sum to 10.',
      'Adjacent cells separated by a V must sum to 5. Not all X/V pairs are necessarily given.',
    ],
    diagramNote: 'V pairs: (1,4), (2,3). X pairs: (1,9), (2,8), (3,7), (4,6).',
  },
  {
    id: 'sandwich',
    name: 'Sandwich Sudoku',
    shortName: 'Sandwich',
    tagline: 'Outer clues give the sum strictly between 1 and 9.',
    color: VARIANT_COLORS.coral,
    rules: [
      'Standard 9×9 Sudoku rules apply.',
      'A clue outside a row or column gives the sum of all digits sandwiched strictly between the 1 and the 9 in that line.',
      'A clue of 0 means 1 and 9 are directly adjacent.',
    ],
    diagramNote: 'Row [..., 1, 4, 7, 9, ...] has a Sandwich clue of 4 + 7 = 11.',
  },
  {
    id: 'evenodd',
    name: 'Even / Odd',
    shortName: 'Even/Odd',
    tagline: 'Squares mark even digits; circles mark odd digits.',
    color: VARIANT_COLORS.sage,
    rules: [
      'Standard 9×9 Sudoku rules apply.',
      'Cells containing a shaded square must hold an EVEN digit (2, 4, 6, 8).',
      'Cells containing a shaded circle must hold an ODD digit (1, 3, 5, 7, 9).',
    ],
    diagramNote: 'Square = {2, 4, 6, 8} · Circle = {1, 3, 5, 7, 9}.',
  },
  {
    id: 'hybrid',
    name: 'Hybrid Master',
    shortName: 'Hybrid',
    tagline: 'Combined multi-variant logic puzzles (Gabungan).',
    color: VARIANT_COLORS.lavender,
    rules: [
      'Standard 9×9 Sudoku rules apply.',
      'Each Hybrid Master board blends multiple variant constraints on one grid — check the Mode Symbol Tags on the board card.',
      'All active overlay rules apply simultaneously.',
    ],
    diagramNote: 'Combine Thermos, Killer cages, Whispers, Kropki, XV, Sandwich, and Parity.',
  },
];

export const VARIANT_MAP = Object.fromEntries(VARIANT_FOLDERS.map((f) => [f.id, f]));

export const DIFFICULTY_META = {
  Easy: { label: 'Easy', color: '#5f9e7e', bg: 'rgba(95, 158, 126, 0.14)', border: 'rgba(95, 158, 126, 0.35)' },
  Medium: { label: 'Medium', color: '#5c9ead', bg: 'rgba(92, 158, 173, 0.14)', border: 'rgba(92, 158, 173, 0.35)' },
  Hard: { label: 'Hard', color: '#c99352', bg: 'rgba(201, 147, 82, 0.14)', border: 'rgba(201, 147, 82, 0.35)' },
  Expert: { label: 'Expert', color: '#c46d64', bg: 'rgba(196, 109, 100, 0.14)', border: 'rgba(196, 109, 100, 0.35)' },
};
