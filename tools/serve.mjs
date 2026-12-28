// Serves the built app from dist/. Needs nothing but Node.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import zlib from 'node:zlib';
const root = path.join(import.meta.dirname, '../dist'), port = 5180, types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
const packed = {};
http.createServer((q, r) => {
  let file; try { file = path.join(root, decodeURIComponent(q.url.split('?')[0])); } catch { file = root; }
  if (file.endsWith(path.sep)) file += 'index.html';
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { r.writeHead(404); return r.end('Not found'); }
  const ext = path.extname(file), zip = /html|js|css|bin/.test(ext) && /gzip/.test(q.headers['accept-encoding'] || ''), head = { 'content-type': types[ext] || 'application/octet-stream', 'cache-control': file.includes(path.sep + 'assets' + path.sep) ? 'public, max-age=31536000, immutable' : 'no-cache' };
  if (zip) { packed[file] ||= zlib.gzipSync(fs.readFileSync(file)); r.writeHead(200, { ...head, 'content-encoding': 'gzip' }); return r.end(packed[file]); }
  r.writeHead(200, head); fs.createReadStream(file).pipe(r);
}).listen(port, '0.0.0.0', () => { console.log(`Yeti Studio: http://localhost:${port}`); for (const n of Object.values(os.networkInterfaces()).flat()) if (n.family === 'IPv4' && !n.internal) console.log(`On your phone, same Wi-Fi: http://${n.address}:${port}`); });
