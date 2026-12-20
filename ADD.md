# vanitle: Architecture Design Document

## Overview

vanitle is a daily vanity license plate guessing game. The frontend is a static page built with plain HTML, CSS and JavaScript. The backend is a small Node.js server built only on Node's standard library. Neither side uses a framework or an npm dependency.

```
Browser (HTML/CSS/JS)                    Server (Node, built-in modules only)
┌───────────────────────┐   GET /puzzle   ┌──────────────────────────┐
│ index.html            │ ──────────────► │ node:http request router │
│ style.css             │                 │ static file serving      │
│ script.js             │ ◄────────────── │ puzzle picker (by date)  │
│  - render plate       │  POST /submit   │ answer checker           │
│  - guess form/history │ ──────────────► │ attempt tracking         │
│  - localStorage state │                 │ data/puzzles.json        │
└───────────────────────┘                 └──────────────────────────┘
```

## Folder layout

```
vanitle/
├── public/              # static files served to the browser
│   ├── index.html
│   ├── styles.css
│   └── script.js
├── server/
│   ├── server.js        # node:http server, routes each request
│   ├── routes.js        # GET /puzzle and POST /submit handlers
│   ├── puzzles.js       # picks today's puzzle, checks answers
│   ├── attempts.js      # guesses used per player for today
│   ├── http-utils.js    # JSON responses, body parsing, cookies, HttpError
│   ├── static.js        # serves files from public/
│   ├── plates.js        # checks plate rules, picks each puzzle's state
│   └── data/
│       ├── puzzles.json
│       └── plates.json  # each state's plate image, rules and text areas
├── scripts/
│   └── generate-plates.mjs  # builds 48 plate SVGs and their plates.json entries
├── package.json         # "npm start"; no dependencies
├── README.md
└── ADD.md
```

## API

### `GET /puzzle`

Returns today's puzzle, the state plate to show it on, and the player's progress so far today. `progress.answer` is `null` until the player's game is over; otherwise the response never includes the answer. Returns 404 on a day with no puzzle.

```json
{
  "id": 42,
  "date": "2026-12-19",
  "plate": "GR8 D8",
  "maxGuesses": 5,
  "state": {
    "name": "Minnesota",
    "svg": "<svg ...>...</svg>",
    "textColor": "#111111",
    "textAreas": [{ "x": 22, "y": 46, "width": 256, "height": 72, "maxChars": 7 }]
  },
  "progress": { "guessesUsed": 2, "solved": false, "answer": null }
}
```

### `POST /submit`

Request:

```json
{ "puzzleId": 42, "guess": "great date" }
```

Response:

```json
{ "correct": false, "guessesLeft": 3, "answer": null }
```

`answer` is `null` until the player solves the puzzle or runs out of guesses. Then the server fills it in so the page can show it.

## Key design decisions

### 1. Vanilla tools only, no frameworks or dependencies

- **Frontend:** plain HTML, CSS and JavaScript. `script.js` uses `fetch` and DOM APIs directly. There is no build step or bundler.
- **Backend:** Node's built-in modules only: `node:http`, `node:fs`, `node:path` and `node:crypto`. `server.js` routes requests by checking `req.method` and `req.url`, and reads JSON request bodies by hand.
- **Why:** the app is small, so a framework would add setup and dependencies without much benefit. It also keeps the project easy to read and run (`npm start`, or `node server/server.js`).

### 2. One server for both the page and the API

- The same Node server answers `/puzzle` and `/submit` and serves files from `public/`. Any other path is looked up in `public/`, with the `Content-Type` set from the file extension.
- The static file handler must stop path traversal: resolve the requested path and reject it if it falls outside `public/`.
- **Why:** with one origin there is no CORS setup and only one process to run.

### 3. The answer only exists on the server

- `/puzzle` sends the plate but never the answer. The answer reaches the client only through `/submit`, after the game is over.
- **Why:** if the client downloaded the answer, anyone could find it in dev tools. Hiding it is the main reason the game has a backend.

### 4. Today's puzzle is picked from the date

- `puzzles.json` holds an ordered list of puzzles. Today's puzzle is `puzzles[daysSince(START_DATE) % puzzles.length]`.
- Days are counted in one fixed timezone (UTC) so every player sees the same plate on the same day.
- **Why:** there is no database or scheduled job to run. Adding puzzles means adding lines to the JSON file.

### 5. Guesses are matched loosely

- Before comparing, the server lowercases the guess, removes punctuation and collapses repeated spaces.
- Each puzzle lists every answer it accepts, because plates can be read more than one way:

```json
{ "id": 42, "plate": "GR8 D8", "answers": ["great date", "great day"] }
```

- **Why:** players shouldn't lose a guess over capital letters, punctuation or a fair alternative reading.

### 6. The server enforces the guess limit

- On a player's first request, the server sets an anonymous ID cookie, a random value from `crypto.randomUUID()`.
- The server counts guesses per player per day in an in-memory map, which can be saved to a JSON file so counts survive a restart. Entries from earlier days can be dropped.
- The server rejects guesses after `maxGuesses` and decides when to reveal the answer.
- **Why:** if only the browser counted guesses, players could get around the limit, and the server couldn't tell when it was safe to reveal the answer.

### 7. The server restores today's game on reload

- `GET /puzzle` includes the player's `progress` for today: guesses used, whether they solved it, and the answer once the game is over.
- `script.js` draws the guess circles and the end-of-game message from it, and disables the form if the game is already over.
- **Why:** the server already counts each player's guesses, so it can restore the board without a second copy in `localStorage` that could disagree with it.
- **Limitation:** guess counts are kept in memory, so a server restart resets everyone's progress for the day.

### 8. Plate images have one or more text areas

- Each plate SVG in `public/plates/` is drawn without characters. `server/data/plates.json` gives each state a `textAreas` array of boxes where the characters go, in the SVG's 300×150 coordinates.
- Each box has `x`, `y`, `width`, `height` and `maxChars`. Most plates have one box. Plates with artwork in the middle, like Alaska's flag, have one box on each side of it.
- Characters fill the boxes in order, left to right. They are split as evenly as possible, with any extra going to the earlier box, and no box gets more than its `maxChars`. For example, `IM2BZ` on Alaska becomes `IM2` and `BZ`.
- **Why:** real plates print characters around their artwork, not over it. A list of boxes covers both layouts with one format.

### 9. Each puzzle is shown on a state that could really issue it

- `server/plates.js` checks the puzzle's plate text against every state's rules in `plates.json`:
  - allowed characters and their positions
  - symbols, leaving out ones tied to another plate design such as California's Kids plate
  - `maxSymbols`
  - length, with half-width symbols counting 1/2
  - `forbiddenPatterns`
- One state is picked from the states that pass. The pick is seeded by a hash of the puzzle's `id` and `date`, so every player gets the same state and a server restart doesn't change it.
- At startup the server warns about any puzzle that no state allows.
- **Why:** the game should only show plates that could exist in real life. A seeded pick keeps everyone on the same plate without storing anything.

## Possible later additions

- Hints after a wrong guess
- A share-your-result button
- Win streaks stored in `localStorage`
