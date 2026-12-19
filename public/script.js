const SVG_NS = 'http://www.w3.org/2000/svg';
const PLATE_FONT = "'Arial Narrow', 'Roboto Condensed', Arial, sans-serif";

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
getPuzzle();
setTimeout(getPuzzle, nextMidnight - now);

// ---------- Rendering ----------

function renderPuzzle(p) {
  renderPlate(p.state, p.plate);
  document.getElementById('guessesLeft').textContent = guessesText(p.maxGuesses);
}

function guessesText(count) {
  return `${count} ${count === 1 ? 'guess' : 'guesses'} left`;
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
    el.setAttribute('aria-hidden', 'true'); // the SVG's aria-label already reads the text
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

  document.getElementById('plateCaption').textContent = state.name;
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
