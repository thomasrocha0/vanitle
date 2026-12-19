// Small helpers that a framework would normally provide.

import { randomUUID } from 'node:crypto';

const PLAYER_COOKIE = 'vanitle_player';
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Throw one of these from a handler to send an error response with that status.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

// Reads the request body and parses it as JSON.
export function readJsonBody(req, maxBytes = 10_000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) tooLarge = true;
      else chunks.push(chunk);
    });

    req.on('end', () => {
      if (tooLarge) return reject(new HttpError(413, 'Request body too large'));
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : null);
      } catch {
        reject(new HttpError(400, 'Request body must be valid JSON'));
      }
    });

    req.on('error', reject);
  });
}

export function parseCookies(header = '') {
  const cookies = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (name) cookies[name] = decodeURIComponent(value);
  }
  return cookies;
}

// Returns the player's anonymous ID from their cookie.
// If they don't have a valid one yet, makes one and sets the cookie on `res`.
export function getOrCreatePlayerId(req, res) {
  let cookies = {};
  try {
    cookies = parseCookies(req.headers.cookie);
  } catch {
    // A malformed cookie header is treated as no cookies.
  }

  const existing = cookies[PLAYER_COOKIE];
  if (existing && UUID_PATTERN.test(existing)) return existing;

  const playerId = randomUUID();
  res.setHeader(
    'Set-Cookie',
    `${PLAYER_COOKIE}=${playerId}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; HttpOnly; SameSite=Lax`,
  );
  return playerId;
}
