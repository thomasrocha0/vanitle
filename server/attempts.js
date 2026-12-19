// Tracks how many guesses each player has used on today's puzzle.
// Stored in memory only, so counts reset when the server restarts.
// Saving to a JSON file can be added here later without changing the routes.

const records = new Map();
let recordsDate = null;

export function getRecord(playerId, date) {
  if (date !== recordsDate) {
    records.clear();
    recordsDate = date;
  }

  let record = records.get(playerId);
  if (!record) {
    record = { guessesUsed: 0, solved: false };
    records.set(playerId, record);
  }
  return record;
}
