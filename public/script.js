const now = new Date();
const nextMidnight = Date.UTC(
  now.getUTCFullYear(),
  now.getUTCMonth(),
  now.getUTCDate() + 1
);

let puzzle;
function getPuzzle() {
  // TODO: implement loading the puzzle
  return fetch('/puzzle')
    .then(response => response.json())
    .then(p => {
      // TODO: render the puzzle in the DOM
      console.log(p);
      puzzle = p;
    });
}
getPuzzle();
setTimeout(getPuzzle, nextMidnight - now);

window.addEventListener('DOMContentLoaded', () => {
    
});