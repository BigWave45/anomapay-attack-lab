import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const root = new URL('.', import.meta.url).pathname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
createServer(async (req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') { res.writeHead(302, { location: '/public/' }).end(); return; }
  let path = urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath;
  const file = normalize(join(root, path));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try { const body = await readFile(file); res.writeHead(200, { 'content-type': types[extname(file)] || 'text/plain' }).end(body); }
  catch { res.writeHead(404).end('not found'); }
}).listen(process.env.PORT || 4173, () => console.log('Attack Lab http://localhost:' + (process.env.PORT || 4173)));
