import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const MAX_VIDEO_BYTES = 3 * 1024 * 1024;
const exec = promisify(execFile);

export function encodingBudget(durationSeconds, maxBytes = MAX_VIDEO_BYTES) {
  if (!Number.isFinite(durationSeconds) || durationSeconds < 8 || durationSeconds > 180)
    throw new RangeError('A duração da narração deve ficar entre 8 e 180 segundos.');
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0 || maxBytes > MAX_VIDEO_BYTES)
    throw new RangeError('Limite de vídeo inválido.');
  // One second covers composition/frame rounding. Fifteen percent remains for mux/container variance.
  const duration = Math.ceil(durationSeconds) + 1;
  const audioBits = 64_000;
  const videoBits = Math.floor((maxBytes * 8 * 0.85 / duration - audioBits) / 1000) * 1000;
  if (videoBits < 32_000) throw new RangeError('O orçamento de vídeo não comporta a narração.');
  return { duration, audioBits, videoBits };
}

export async function fitVideoBudget(inputPath, durationSeconds, { run = exec, maxBytes = MAX_VIDEO_BYTES } = {}) {
  const original = await readFile(inputPath);
  if (!original.length) throw new Error('O render devolveu um MP4 vazio.');
  if (original.length <= maxBytes) return { content: original, reencoded: false };
  const budget = encodingBudget(durationSeconds, maxBytes);
  const temporary = await mkdtemp(join(dirname(resolve(inputPath)), '.video-budget-'));
  const target = join(temporary, 'bounded.mp4');
  try {
    try {
      await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-i', resolve(inputPath),
      '-map', '0:v:0', '-map', '0:a:0', '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '1',
      '-b:v', String(budget.videoBits), '-maxrate', String(budget.videoBits), '-bufsize', String(budget.videoBits * 2),
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ac', '1', '-b:a', String(budget.audioBits), '-movflags', '+faststart', target],
      { windowsHide: true, timeout: 120_000, maxBuffer: 1024 * 1024 });
    } catch (error) {
      // Keep child arguments/media metadata out of the production log, including timeout errors.
      const reason = error.killed ? 'timeout' : error.code || error.signal || 'processo';
      throw new Error(`FFmpeg não concluiu a recodificação local (${String(reason).slice(0, 40)}).`);
    }
    const content = await readFile(target);
    if (!content.length || content.length > maxBytes) throw new Error('A recodificação não atendeu ao limite de 3 MiB.');
    return { content, reencoded: true };
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const get = name => args[args.indexOf(name) + 1];
  try {
    const input = get('--input'), output = get('--output'), duration = Number(get('--duration'));
    if (!args.includes('--input') || !args.includes('--output') || !args.includes('--duration') || !input || !output || resolve(input) === resolve(output))
      throw new Error('Informe input/output distintos e duração.');
    const result = await fitVideoBudget(input, duration);
    await writeFile(output, result.content, { flag: 'wx' });
    console.log(`MP4 validado: ${result.content.length} bytes; recodificado=${result.reencoded}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
