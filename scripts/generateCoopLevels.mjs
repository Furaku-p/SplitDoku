/**
 * Deterministic Generator & Mathematical Verifier for all 20 SUDO-VERSE Co-Op Levels.
 * Delegates to src/engine/coopGenerator.js so Campaign & Runtime Custom Match share
 * the exact same verified generation rules:
 *  - Level 01 (Normal) and Level 02 (Mirror) fixed as onboarding stages
 *  - Levels 03–20 arranged in a non-alternating pseudo-random order with exact 10 Normal & 10 Mirror
 *  - Reduced givens on Normal boards (24–27 early, 19–23 mid/late)
 *  - Mirror boards partitioned asymmetrically (10/10, 12/8, 14/6) from 1 solved board (~20–22 givens)
 *  - All 5 line variants (Thermo, Arrow, Palindrome, Between, Whispers) pierce across Board 1 -> Board 2
 *  - All single-cell / paired cross-board clues (XV, Kropki, Even/Odd) use owner Solo visual + partner rainbow ring
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateCoopLevelData } from '../src/engine/coopGenerator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Exact 10 Normal + 10 Mirror (Lv 01 Normal, Lv 02 Mirror, Lv 03–20 non-alternating pseudo-random)
const LEVEL_SPECS = [
  // Phase 1
  { id: 1, phase: 1, title: 'First Contact', boardType: 'normal', variants: ['classic'], timerSec: 420 },
  { id: 2, phase: 1, title: 'Split Reality', boardType: 'mirror', variants: ['classic'], timerSec: 420, mirrorSplit: [10, 10] },
  { id: 3, phase: 1, title: 'Twin Digits', boardType: 'normal', variants: ['xv'], timerSec: 450 },
  { id: 4, phase: 1, title: 'Ratio Check', boardType: 'normal', variants: ['kropki'], timerSec: 450 },
  // Phase 2
  { id: 5, phase: 2, title: 'Thermal Bridge', boardType: 'mirror', variants: ['thermo'], timerSec: 480, mirrorSplit: [12, 8] },
  { id: 6, phase: 2, title: 'Reflection Line', boardType: 'mirror', variants: ['palindrome'], timerSec: 480, mirrorSplit: [14, 6] },
  { id: 7, phase: 2, title: 'Arrow Across', boardType: 'normal', variants: ['arrow'], timerSec: 510 },
  { id: 8, phase: 2, title: 'In Between', boardType: 'mirror', variants: ['between'], timerSec: 510, mirrorSplit: [10, 10] },
  { id: 9, phase: 2, title: 'Silent Whisper', boardType: 'normal', variants: ['whispers'], timerSec: 540 },
  { id: 10, phase: 2, title: 'Split Vault', boardType: 'normal', variants: ['killer'], timerSec: 540 },
  // Phase 3
  { id: 11, phase: 3, title: 'Zipper Lock', boardType: 'mirror', variants: ['zipper', 'xv'], timerSec: 540, mirrorSplit: [12, 8] },
  { id: 12, phase: 3, title: '1-9 Bread', boardType: 'mirror', variants: ['sandwich', 'evenodd'], timerSec: 570, mirrorSplit: [14, 6] },
  { id: 13, phase: 3, title: 'Heated Cages', boardType: 'normal', variants: ['thermo', 'killer'], timerSec: 570 },
  { id: 14, phase: 3, title: 'Whispering Arrows', boardType: 'mirror', variants: ['arrow', 'whispers'], timerSec: 600, mirrorSplit: [10, 10] },
  { id: 15, phase: 3, title: 'Mirror Sandwich', boardType: 'mirror', variants: ['palindrome', 'sandwich'], timerSec: 600, mirrorSplit: [12, 8] },
  { id: 16, phase: 3, title: 'Zipper Between', boardType: 'normal', variants: ['zipper', 'between'], timerSec: 630 },
  // Phase 4
  { id: 17, phase: 4, title: 'Triad Core', boardType: 'normal', variants: ['thermo', 'kropki', 'evenodd'], timerSec: 630 },
  { id: 18, phase: 4, title: 'Vault Whisper', boardType: 'mirror', variants: ['killer', 'whispers', 'xv'], timerSec: 660, mirrorSplit: [14, 6] },
  { id: 19, phase: 4, title: 'Quantum Arrow', boardType: 'normal', variants: ['arrow', 'palindrome', 'sandwich'], timerSec: 660 },
  { id: 20, phase: 4, title: 'OMEGA FINALE', boardType: 'mirror', variants: ['killer', 'thermo', 'whispers'], timerSec: 720, mirrorSplit: [10, 10] },
];

const normalTotal = LEVEL_SPECS.filter((s) => s.boardType === 'normal').length;
const mirrorTotal = LEVEL_SPECS.filter((s) => s.boardType === 'mirror').length;
if (normalTotal !== 10 || mirrorTotal !== 10) {
  throw new Error(`Expected exact 10 Normal & 10 Mirror, got ${normalTotal} Normal / ${mirrorTotal} Mirror`);
}

const generatedLevels = [];

for (const spec of LEVEL_SPECS) {
  const lvl = generateCoopLevelData({
    id: spec.id,
    code: `COOP-${String(spec.id).padStart(2, '0')}`,
    phase: spec.phase,
    title: spec.title,
    boardType: spec.boardType,
    variants: spec.variants,
    timerSec: spec.timerSec,
    mirrorSplit: spec.mirrorSplit || [10, 10],
    seed: 202700 + spec.id * 1301,
    fastMode: false,
    isCustom: false,
  });

  const p1Cnt = lvl.p1.givens.split('').filter((ch) => ch !== '0').length;
  const p2Cnt = lvl.p2.givens.split('').filter((ch) => ch !== '0').length;
  console.log(
    `  Lv ${String(lvl.id).padStart(2, '0')} [${lvl.boardType.padEnd(6)} · ${lvl.title.padEnd(18)}]: P1=${String(p1Cnt).padStart(2)} / P2=${String(p2Cnt).padStart(2)} givens`
  );
  generatedLevels.push(lvl);
}

const outPath = path.resolve(__dirname, '../src/data/coopLevels.js');
const content = `/**
 * SUDO-VERSE 9x9 — Complete Pre-Verified 20-Level 2-Player Co-Op Campaign
 * Generated & mathematically verified by scripts/generateCoopLevels.mjs.
 * - Exact 10 Normal & 10 Mirror levels (Lv 01 Normal, Lv 02 Mirror, Lv 03–20 non-alternating).
 * - Piercing cross-board line segments (Thermo, Arrow, Palindrome, Between, Whispers) & split Killer cages.
 * - Single-cell / paired two-sided clues (XV, Kropki, Even/Odd): Solo visual on owner + rainbow ring on partner.
 */

export const COOP_PHASES = [
  { id: 1, name: 'Phase 1 — Onboarding Board Types & Single-Cell Links' },
  { id: 2, name: 'Phase 2 — Piercing Line & Split Cage Variants' },
  { id: 3, name: 'Phase 3 — Hybrid 2-Variant Combinations' },
  { id: 4, name: 'Phase 4 — Endgame Hybrid 3-Variant Combinations' },
];

export const COOP_LEVELS = ${JSON.stringify(generatedLevels, null, 2)};

export const COOP_LEVEL_MAP = Object.fromEntries(COOP_LEVELS.map((lvl) => [lvl.id, lvl]));
`;

fs.writeFileSync(outPath, content, 'utf8');
console.log(`[PASS] Generated and verified all ${generatedLevels.length} Co-Op levels (10 Normal / 10 Mirror) -> src/data/coopLevels.js`);
