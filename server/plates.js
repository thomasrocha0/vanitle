// Loads the state plates, checks which states could legally issue a puzzle's plate text,
// and picks the state each puzzle is shown on.

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const plates = JSON.parse(readFileSync(new URL('./data/plates.json', import.meta.url), 'utf8'));
const STATE_NAMES = Object.keys(plates).sort();

const svgCache = new Map(); // img path -> SVG markup
const choiceCache = new Map(); // puzzle id -> state name

// True if `plate` (one state's entry in plates.json) allows `text` on a real plate.
function fitsPlate(plate, text) {
  const chars = [...text.toUpperCase()];
  // Symbols tied to another plate design (e.g. California's Kids plate) don't count.
  const symbols = new Map(plate.symbols.filter((s) => !s.plateVariant).map((s) => [s.char, s]));

  let length = 0;
  let symbolCount = 0;

  for (const [i, ch] of chars.entries()) {
    const rule = plate.characters.find((r) => matchesValues(r.values, ch)) ?? symbols.get(ch);
    if (!rule) return false;

    const atEdge = i === 0 || i === chars.length - 1;
    if (rule.positions === 'interior' && atEdge) return false;

    if (symbols.has(ch)) {
      symbolCount += 1;
      length += rule.countsAs ?? 1;
    } else if (rule.countsTowardLength !== false) {
      length += 1;
    }
  }

  if (length < plate.minLength || length > plate.maxLength) return false;
  if (plate.maxSymbols != null && symbolCount > plate.maxSymbols) return false;

  const upper = chars.join('');
  return !plate.forbiddenPatterns.some((pattern) => new RegExp(pattern).test(upper));
}

// `values` is a list like "A-Z", "0-9" or " ", with ranges and single characters separated by commas.
function matchesValues(values, ch) {
  return values.split(',').some((part) =>
    part.length === 3 && part[1] === '-' ? ch >= part[0] && ch <= part[2] : part.includes(ch),
  );
}

// Every state whose rules allow `text`, in alphabetical order.
function statesForText(text) {
  return STATE_NAMES.filter((name) => fitsPlate(plates[name], text));
}

// Throws if no state can be picked for the puzzle.
export function stateForPuzzle(puzzle) {
  return toPublicState(chooseState(puzzle));
}

function findStateName(name) {
  const wanted = String(name).trim().toLowerCase();
  return STATE_NAMES.find((stateName) => stateName.toLowerCase() === wanted);
}

// Picks the state a puzzle is shown on. If the puzzle names a state (its optional `state`
// field in puzzles.json), that state is used even if its plate rules don't allow the text.
// Otherwise the pick is seeded by the puzzle's id and date, so every player gets the same
// state and a server restart doesn't change it.
function chooseState(puzzle) {
  if (choiceCache.has(puzzle.id)) return choiceCache.get(puzzle.id);

  if (puzzle.state != null) {
    const name = findStateName(puzzle.state);
    if (!name) {
      throw new Error(`Puzzle ${puzzle.id} names unknown state "${puzzle.state}"`);
    }
    if (!fitsPlate(plates[name], puzzle.plate)) {
      console.warn(`Warning: ${name}'s plate rules don't allow puzzle ${puzzle.id} ("${puzzle.plate}"); using it anyway`);
    }
    choiceCache.set(puzzle.id, name);
    return name;
  }

  const pool = statesForText(puzzle.plate);
  if (pool.length === 0) {
    throw new Error(`No state's plate rules allow puzzle ${puzzle.id} ("${puzzle.plate}")`);
  }

  const hash = createHash('sha256').update(`${puzzle.id}:${puzzle.date}`).digest();
  const name = pool[hash.readUInt32BE(0) % pool.length];
  choiceCache.set(puzzle.id, name);
  return name;
}

// What the browser needs to draw the plate: the SVG and where the characters go.
function toPublicState(name) {
  const plate = plates[name];
  return {
    name,
    svg: readSvg(plate.img),
    textColor: plate.textColor,
    textAreas: plate.textAreas,
  };
}

function readSvg(img) {
  if (!svgCache.has(img)) {
    svgCache.set(img, readFileSync(new URL(`../public/${img}`, import.meta.url), 'utf8'));
  }
  return svgCache.get(img);
}
