// Loads the puzzle list, picks today's puzzle and checks guesses.

import { readFileSync } from 'node:fs';
import { stateForPuzzle } from './plates.js';

export const MAX_GUESSES = 5;

const puzzles = JSON.parse(
  readFileSync(new URL('./data/puzzles.json', import.meta.url), 'utf8'),
);

if (!Array.isArray(puzzles) || puzzles.length === 0) {
  throw new Error('server/data/puzzles.json must contain at least one puzzle');
}

// Not dead code: called only so bad puzzles are reported at startup instead of on their day.
for (const puzzle of puzzles) {
  try {
    stateForPuzzle(puzzle);
  } catch (err) {
    console.warn(`Warning: ${err.message}`);
  }
}

// Today's date in UTC as "YYYY-MM-DD".
export function todayKey(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

export function getTodaysPuzzle(now = new Date()) {
  return puzzles.find(puzzle => puzzle.date === todayKey(now));
}

// The fields that are safe to send to the browser. Leaves out `answers`.
// `state` is the plate the puzzle is shown on: its SVG, character color and text areas.
export function toPublicPuzzle(puzzle, date) {
  return {
    id: puzzle.id,
    date,
    plate: puzzle.plate,
    maxGuesses: MAX_GUESSES,
    state: stateForPuzzle(puzzle),
  };
}

// Lowercase, drop punctuation and collapse whitespace, so "I'm  2 busy!" -> "im 2 busy".
export function normalize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

//TODO: wire up to llm for parsing
export function isCorrect(puzzle, guess) {
  const normalizedGuess = normalize(guess);
  return puzzle.answers.some((answer) => normalize(answer) === normalizedGuess);
}
