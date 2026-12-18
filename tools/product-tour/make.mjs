/** node tools/product-tour/make.mjs <tour> <out.mp4> [--base URL] [--scale n] [--from s] [--to s] */
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { record } from './recorder.mjs';

const [name, out, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf(`--${k}`); return i < 0 ? d : rest[i + 1]; };
const ffmpeg = process.env.FFMPEG ?? execFileSync('python', ['-c', 'import imageio_ffmpeg as f;print(f.get_ffmpeg_exe())']).toString().trim();
const tour = await import(`./tours/${name}.mjs`);
const num = (k) => (opt(k) === undefined ? undefined : Number(opt(k)));
const r = await record({ base: opt('base', 'http://localhost:3001'), url: tour.url, size: tour.size, storage: tour.storage, out, ffmpeg, scale: num('scale'), from: num('from'), to: num('to') }, tour.script);
writeFileSync(`${out}.cues.json`, JSON.stringify(r));
console.log(`${r.seconds.toFixed(1)} s`);
