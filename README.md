# vanitle

A daily vanity license plate deciphering game.

Every day, everyone gets the same vanity plate, like `GR8 D8`, `L8RG8R` or `IM2BZ`. Your job is to work out what it means. You have a limited number of guesses, and after each one you're told whether you got it right. Solve it before you run out, then come back tomorrow for a new plate.

## How to play

1. Open the page to see today's plate.
2. Type what you think the plate says and submit it.
3. Each wrong guess uses up one of your attempts.
4. Solve it before your attempts run out, or the answer is revealed.

## Tech stack

- **Frontend:** plain HTML, CSS and JavaScript (no framework)
- **Backend:** a small Node.js server using only built-in modules (no framework or npm dependencies), with two endpoints:
  - `GET /puzzle` returns today's plate
  - `POST /submit` checks a guess

## Development

Install necessary dependencies and run

`npm run start`