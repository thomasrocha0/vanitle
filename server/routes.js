// Handlers for the two API endpoints: GET /puzzle and POST /submit.

import { getTodaysPuzzle, isCorrect, MAX_GUESSES, todayKey, toPublicPuzzle } from './puzzles.js';
import { getRecord } from './attempts.js';
import { getOrCreatePlayerId, HttpError, readJsonBody, sendJson } from './http-utils.js';

const MAX_GUESS_LENGTH = 100;

// GET /puzzle -> { id, date, plate, maxGuesses }  (never the answer)
export function handlePuzzle(req, res) {
  getOrCreatePlayerId(req, res); // make sure the player has an ID cookie before guessing
  const date = todayKey();
  sendJson(res, 200, toPublicPuzzle(getTodaysPuzzle(), date));
}

// POST /submit { puzzleId, guess } -> { correct, guessesLeft, answer }
export async function handleSubmit(req, res) {
  const body = await readJsonBody(req);
  const { puzzleId, guess } = body ?? {};

  if (typeof guess !== 'string' || guess.trim() === '') {
    throw new HttpError(400, 'Guess must be a non-empty string');
  }
  if (guess.length > MAX_GUESS_LENGTH) {
    throw new HttpError(400, `Guess must be at most ${MAX_GUESS_LENGTH} characters`);
  }

  const date = todayKey();
  const puzzle = getTodaysPuzzle();

  // TODO: automatic refresh if out of date
  if (puzzleId !== puzzle.id) {
    throw new HttpError(409, "This puzzle is no longer active. Reload for today's plate.");
  }

  const playerId = getOrCreatePlayerId(req, res);
  const record = getRecord(playerId, date);

  if (record.solved || record.guessesUsed >= MAX_GUESSES) {
    throw new HttpError(409, "You've already finished today's puzzle");
  }

  record.guessesUsed += 1;
  const correct = isCorrect(puzzle, guess);
  if (correct) record.solved = true;

  const guessesLeft = MAX_GUESSES - record.guessesUsed;
  const gameOver = correct || guessesLeft === 0;

  sendJson(res, 200, {
    correct,
    guessesLeft,
    answer: gameOver ? puzzle.answers[0] : null,
  });
}
