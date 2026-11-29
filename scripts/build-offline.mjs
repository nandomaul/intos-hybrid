import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';

const dist = resolve('dist');
const assets = join(dist, 'assets');
const cacheable = /\.(?:js|css|woff2?|ttf|png|jpe?g|webp|avif|gif|svg|ico)$/i;
const entries = await readdir(assets, { recursive: true, withFileTypes: true });
const files = entries
  .filter((entry) => entry.isFile())
  .map((entry) => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .filter((path) => cacheable.test(path) || path === 'assets/brand/hero-loop.mp4')
  .sort();
files.unshift('index.html');

const implementation = await readFile(new URL('./offline-worker.js', import.meta.url), 'utf8');
const hash = createHash('sha256').update(implementation);
for (const file of files) {
  hash.update(file).update('\0').update(await readFile(join(dist, file))).update('\0');
}
const version = hash.digest('hex').slice(0, 20);
const manifest = `const buildId = ${JSON.stringify(version)};\nconst shellFiles = ${JSON.stringify(files)};\n`;
await writeFile(join(dist, 'intos-worker.js'), manifest + implementation);
console.log(`Prepared INTOS offline shell (${files.length} files).`);
