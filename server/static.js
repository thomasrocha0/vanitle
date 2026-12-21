// Serves files from public/ (index.html, styles.css, script.js, images...).

import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HttpError } from './http-utils.js';

// Ends with a path separator, so the startsWith check below can't match "public-other/".
const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

const PLATES_DIR = path.join(PUBLIC_DIR, 'plates') + path.sep;
const PLATE_MAX_AGE = 60 * 60 * 24;

export async function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    throw new HttpError(405, 'Method not allowed');
  }

  let relativePath;
  try {
    relativePath = decodeURIComponent(pathname);
  } catch {
    throw new HttpError(400, 'Bad URL');
  }
  if (relativePath.endsWith('/')) relativePath += 'index.html';

  // Resolve against public/ and refuse anything that escapes it (e.g. /../server/puzzles.js).
  const filePath = path.resolve(PUBLIC_DIR, '.' + relativePath);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    throw new HttpError(403, 'Forbidden');
  }

  let info;
  try {
    info = await stat(filePath);
  } catch (err) {
    if (err.code === 'ENOENT') throw new HttpError(404, 'Not found');
    throw err;
  }
  if (!info.isFile()) throw new HttpError(404, 'Not found');

  const cacheHeaders = {
    'Cache-Control': filePath.startsWith(PLATES_DIR) ? `public, max-age=${PLATE_MAX_AGE}` : 'no-cache',
    'Last-Modified': info.mtime.toUTCString(),
  };

  const since = Date.parse(req.headers['if-modified-since'] ?? '');
  if (Number.isFinite(since) && Math.floor(info.mtimeMs / 1000) * 1000 <= since) {
    res.writeHead(304, cacheHeaders);
    res.end();
    return;
  }

  const data = await readFile(filePath);
  const type = MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, { ...cacheHeaders, 'Content-Type': type, 'Content-Length': data.length });
  res.end(req.method === 'HEAD' ? undefined : data);
}
