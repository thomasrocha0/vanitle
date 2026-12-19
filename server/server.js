// Entry point: creates the HTTP server and routes each request.
// Run with: node server/server.js   (or: npm start)

import http from 'node:http';
import { handlePuzzle, handleSubmit } from './routes.js';
import { serveStatic } from './static.js';
import { HttpError, sendJson } from './http-utils.js';

const PORT = Number(process.env.PORT) || 3000;

const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');

    if (pathname === '/puzzle') {
      if (req.method !== 'GET') throw new HttpError(405, 'Use GET for /puzzle');
      return handlePuzzle(req, res);
    }

    if (pathname === '/submit') {
      if (req.method !== 'POST') throw new HttpError(405, 'Use POST for /submit');
      return await handleSubmit(req, res);
    }

    // Anything else is a file from public/.
    return await serveStatic(req, res, pathname);
  } catch (err) {
    if (res.headersSent) return res.end();

    if (err instanceof HttpError) {
      return sendJson(res, err.status, { error: err.message });
    }

    console.error(err);
    return sendJson(res, 500, { error: 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`vanitle running at http://localhost:${PORT}`);
});
