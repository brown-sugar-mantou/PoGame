import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, 'dist');

const app = express();
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    game: '諸天隨機系統：廢柴逆襲傳',
    timestamp: Date.now(),
  });
});

// Reserved endpoint for optional future AI-generated dynamic story events
app.get('/api/story/status', (_req, res) => {
  res.json({
    mode: 'builtin-dynamic-engine',
    ready: true,
  });
});

app.use(
  express.static(distDir, {
    maxAge: '1h',
    index: false,
  })
);

app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`PoGame server running at http://localhost:${port}`);
});
