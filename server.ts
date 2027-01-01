import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { processAtlasChat, streamAtlasChat } from './server/atlasChat.ts';
import { processAtlasHabits } from './server/atlasHabits.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

app.post('/api/atlas/chat', async (req, res) => {
  const body = req.body ?? {};
  if (body.stream === true) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) closed = true;
    });

    await streamAtlasChat(body, (event) => {
      if (closed || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    });

    if (!res.writableEnded) {
      res.end();
    }
    return;
  }

  const result = await processAtlasChat(body);
  res.status(result.status).json(result.body);
});

app.post('/api/atlas/habits', async (req, res) => {
  const result = await processAtlasHabits(req.body ?? {});
  res.status(result.status).json(result.body);
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

const distDir = path.resolve(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const port = Number(process.env.PORT || 3000);
app.listen(port, '0.0.0.0', () => {
  console.log(`Brace server listening on http://0.0.0.0:${port}`);
});
