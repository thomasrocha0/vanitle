const SVG_NS = 'http://www.w3.org/2000/svg';
const PLATE_FONT = "'Arial Narrow', 'Roboto Condensed', Arial, sans-serif";

const PRELOADED_PLATES = ['California', 'Hawaii', 'Nevada', 'New York', 'Texas', 'Minnesota'];
const plateSvgs = new Map();

const now = new Date();
const nextMidnight = Date.UTC(
  now.getUTCFullYear(),
  now.getUTCMonth(),
  now.getUTCDate() + 1
);

let puzzle;
function getPuzzle() {
  return fetch('/puzzle')
    .then(response => {
      if (!response.ok) {
        return response.json().then(body => { throw new Error(body.error || 'Could not load the puzzle'); });
      }
      return response.json();
    })
    .then(p => {
      puzzle = p;
      renderPuzzle(p);
    })
    .catch(err => {
      document.getElementById('plate').removeAttribute('aria-busy');
      document.getElementById('plateText').textContent = err.message;
    });
}
const pageLoaded = new Promise(resolve => {
  if (document.readyState === 'complete') resolve();
  else window.addEventListener('load', resolve, { once: true });
});

Promise.all([getPuzzle(), pageLoaded]).then(preloadPlates);
setTimeout(getPuzzle, nextMidnight - now);

function plateUrl(stateName) {
  return `plates/${stateName.toLowerCase().replace(/ /g, '-')}.svg`;
}

function preloadPlates() {
  return Promise.allSettled(PRELOADED_PLATES.map(name =>
    PlateButton.loadSvg(plateUrl(name))
      .then(svg => plateSvgs.set(name, svg))
      .catch(err => console.warn(`Could not preload the ${name} plate: ${err.message}`))
  ));
}

// ---------- Guessing ----------

const form = document.querySelector('form');
const guessInput = document.getElementById('guess');

form.addEventListener('submit', event => {
  event.preventDefault();

  const guess = guessInput.value.trim();
  if (!guess || !puzzle) return;

  setFormEnabled(false);
  fetch('/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ puzzleId: puzzle.id, guess }),
  })
    .then(response => response.json().then(body => ({ ok: response.ok, body })))
    .then(({ ok, body }) => {
      if (!ok) throw new Error(body.error || 'Could not submit your guess');
      handleResult(body, guess);
    })
    .catch(err => {
      showStatus(err.message);
      setFormEnabled(true);
    });
});

// result: { correct, guessesLeft, answer }; answer is only set once the game is over.
function handleResult(result, guess) {
  renderGuesses(puzzle.maxGuesses - result.guessesLeft, puzzle.maxGuesses, result.correct);

  if (result.correct) {
    showStatus(`Correct! The plate says "${result.answer}".`);
  } else if (result.answer) {
    showStatus(`Out of guesses. The plate says "${result.answer}".`);
  } else {
    showStatus(``);
    guessInput.value = '';
    setFormEnabled(true);
    guessInput.focus();
  }
}

function showStatus(message) {
  document.getElementById('status').textContent = message;
}

function setFormEnabled(enabled) {
  guessInput.disabled = !enabled;
  form.querySelector('button').disabled = !enabled;
}

// ---------- Rendering ----------

function renderPuzzle(p) {
  renderPlate(p.state, p.plate);

  // Restore today's progress from the server, so a reload shows the same circles.
  const { guessesUsed, solved, answer } = p.progress;
  renderGuesses(guessesUsed, p.maxGuesses, solved);

  if (solved) {
    showStatus(`Solved!`);
    setFormEnabled(false);
  } else if (answer) {
    showStatus(`Out of guesses.`);
    setFormEnabled(false);
  } else {
    showStatus('');
    setFormEnabled(true);
  }
}

function renderGuesses(used, max, solved = false) {
  const circles = Array.from({ length: max }, (_, i) => {
    const li = document.createElement('li');
    if (i < used) li.className = solved && i === used - 1 ? 'used correct' : 'used';
    return li;
  });
  document.getElementById('guessCircles').replaceChildren(...circles);

  const left = max - used;
  document.getElementById('guessesLeft').textContent =
    `${left} ${left === 1 ? 'guess' : 'guesses'} left out of ${max}`;
}

// Draws the state's plate SVG with the puzzle text placed in its text areas.
function renderPlate(state, text) {
  const figure = document.getElementById('plate');
  const svg = new DOMParser().parseFromString(state.svg, 'image/svg+xml').documentElement;

  // Let CSS size the plate; the viewBox keeps the text areas lined up at any size.
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('aria-label', `${state.name} license plate reading ${text}`);

  const parts = splitText(text, state.textAreas);
  const textEls = state.textAreas.map((area, i) => {
    const el = document.createElementNS(SVG_NS, 'text');
    el.setAttribute('x', area.x + area.width / 2);
    el.setAttribute('y', area.y + area.height / 2);
    el.setAttribute('text-anchor', 'middle');
    el.setAttribute('dominant-baseline', 'central');
    el.setAttribute('font-family', PLATE_FONT);
    el.setAttribute('font-weight', 'bold');
    el.setAttribute('font-size', area.height * 0.85);
    el.setAttribute('fill', state.textColor);
    el.setAttribute('aria-hidden', 'true');
    el.textContent = parts[i];
    svg.appendChild(el);
    return { el, area };
  });

  const placeholder = document.getElementById('plateText');
  const existing = figure.querySelector('svg');
  if (existing) existing.replaceWith(svg);
  else placeholder.replaceWith(svg);

  // Text can only be measured once it's in the page. Squeeze any part wider than its box.
  for (const { el, area } of textEls) {
    if (el.getComputedTextLength() > area.width) {
      el.setAttribute('textLength', area.width);
      el.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
  }

  figure.removeAttribute('aria-busy');
}

// Splits text across the text areas, left to right, as evenly as possible with any extra
// going to the earlier area, and never more than an area's maxChars.
function splitText(text, areas) {
  const chars = [...text];
  let start = 0;
  return areas.map((area, i) => {
    const remaining = chars.length - start;
    const count = Math.min(area.maxChars, Math.ceil(remaining / (areas.length - i)));
    const part = chars.slice(start, start + count).join('').trim();
    start += count;
    return part;
  });
}

for (const toggle of document.querySelectorAll('[data-menu-toggle]')) {
  const menu = document.getElementById(toggle.dataset.menuToggle);

  const setOpen = (open) => {
    toggle.dataset.expanded = open;
    toggle.setAttribute('aria-expanded', open);
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.dataset.visible = open;
  };

  toggle.addEventListener('click', () => setOpen(toggle.dataset.expanded !== 'true'));

  document.addEventListener('keydown', (event) => {
    // Escape inside an open dialog closes only the dialog, so focus can return to its menu button.
    if (document.querySelector('dialog[open]')) return;
    if (event.key === 'Escape' && toggle.dataset.expanded === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });
}

for (const opener of document.querySelectorAll('[data-opens]')) {
  const dialog = document.getElementById(opener.dataset.opens);
  if (!(dialog instanceof HTMLDialogElement)) {
    console.warn(`No <dialog id="${opener.dataset.opens}"> for`, opener);
    continue;
  }
  opener.addEventListener('click', () => dialog.showModal());
}

for (const dialog of document.querySelectorAll('dialog.modal')) {
  dialog.addEventListener('click', (event) => {
    // Backdrop clicks target the dialog itself, but so do clicks on its padding, so check the position.
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right
      && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) dialog.close();
  });
}

const plateInput = document.getElementById('puzzle');
plateInput?.addEventListener('input', () => {
  const { value, selectionStart } = plateInput;
  const cleaned = value.replace(/[^A-Za-z0-9 -]/g, '').slice(0, 8);
  if (cleaned === value) return;
  // Setting value jumps the caret to the end, so put it back where the user was typing.
  const caret = value.slice(0, selectionStart).replace(/[^A-Za-z0-9 -]/g, '').length;
  plateInput.value = cleaned;
  plateInput.setSelectionRange(Math.min(caret, cleaned.length), Math.min(caret, cleaned.length));
});
