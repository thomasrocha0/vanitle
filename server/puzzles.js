// Loads the puzzle list, picks today's puzzle and checks guesses.

import { readFileSync } from 'node:fs';
import { chooseState, statesForText, toPublicState } from './plates.js';

export const MAX_GUESSES = 5;

const puzzles = JSON.parse(
  readFileSync(new URL('./data/puzzles.json', import.meta.url), 'utf8'),
);

if (!Array.isArray(puzzles) || puzzles.length === 0) {
  throw new Error('server/data/puzzles.json must contain at least one puzzle');
}

// Warn at startup about puzzles that no state could issue, instead of failing on their day.
for (const puzzle of puzzles) {
  if (statesForText(puzzle.plate).length === 0) {
    console.warn(`Warning: no state's plate rules allow puzzle ${puzzle.id} ("${puzzle.plate}")`);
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
    state: toPublicState(chooseState(puzzle)),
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
