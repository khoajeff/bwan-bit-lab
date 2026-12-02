import express from 'express';
import path from 'path';
import fs from 'fs';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const distDir = path.resolve(process.cwd(), 'dist');
const fallbackDir = path.resolve(process.cwd(), 'bwan-static');

// Ensure dist/ is always synced with the latest files from bwan-static/
if (fs.existsSync(fallbackDir)) {
  fs.mkdirSync(distDir, { recursive: true });
  fs.cpSync(fallbackDir, distDir, { recursive: true });
}

app.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

const staticOpts: Parameters<typeof express.static>[1] = {
  extensions: ['html'],
  setHeaders: (res, filePath) => {
    res.setHeader('Cache-Control', 'no-store');
    if (filePath.endsWith('.json')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    } else if (filePath.endsWith('.svg')) {
      res.setHeader('Content-Type', 'image/svg+xml');
    }
  }
};

app.use(express.static(fallbackDir, staticOpts));
app.use(express.static(distDir, staticOpts));

app.get('*', (_req, res) => {
  const indexFile = fs.existsSync(path.join(fallbackDir, 'index.html'))
    ? path.join(fallbackDir, 'index.html')
    : path.join(distDir, 'index.html');
  res.sendFile(indexFile);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`BWAN BIT LAB server running at http://0.0.0.0:${PORT}`);
});
