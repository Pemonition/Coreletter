import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { MAX_VIDEO_BYTES, encodingBudget, fitVideoBudget } from './size-budget.mjs';
const exec = promisify(execFile);
async function fixture(run) {
  const dir = await mkdtemp(join(tmpdir(), 'coreletter-video-budget-test-'));
  try { await run(dir, join(dir, 'input.mp4')); }
  finally { await rm(dir, { recursive: true, force: true }); }
}

test('budget reserves 64k audio, rounding time and container headroom at all supported durations', () => {
  for (const duration of [8, 8.001, 35.7, 60, 120, 180]) {
    const b = encodingBudget(duration);
    assert.equal(b.audioBits, 64_000);
    assert.equal(b.duration, Math.ceil(duration) + 1);
    assert.ok((b.videoBits + b.audioBits) * b.duration / 8 <= MAX_VIDEO_BYTES * 0.85);
    assert.ok(b.videoBits >= 32_000);
  }
  for (const duration of [0, -1, 7.99, 180.01, NaN, Infinity]) assert.throws(() => encodingBudget(duration), RangeError);
  for (const max of [0, -1, 1.5, MAX_VIDEO_BYTES + 1]) assert.throws(() => encodingBudget(30, max), RangeError);
});

test('acceptable boundary MP4 is byte identical and never invokes FFmpeg', async () => fixture(async (dir, input) => {
  const original = Buffer.alloc(MAX_VIDEO_BYTES, 7);
  await writeFile(input, original);
  const result = await fitVideoBudget(input, 30, { run: () => assert.fail('unexpected reencode') });
  assert.equal(result.reencoded, false);
  assert.deepEqual(result.content, original);
  assert.deepEqual(await readFile(input), original);
  assert.deepEqual(await readdir(dir), ['input.mp4']);
}));

test('oversized input gets one bounded encode preserving original and cleaning temporary output', async () => fixture(async (dir, input) => {
  const original = Buffer.alloc(MAX_VIDEO_BYTES + 1, 9);
  await writeFile(input, original);
  let calls = 0;
  const result = await fitVideoBudget(input, 35.5, { run: async (command, args, options) => {
    calls++;
    assert.equal(command, 'ffmpeg');
    assert.equal(options.timeout, 120_000);
    assert.equal(args[args.indexOf('-b:a') + 1], '64000');
    assert.equal(args[args.indexOf('-ac') + 1], '1');
    assert.ok(args.includes('0:v:0') && args.includes('0:a:0'));
    await writeFile(args.at(-1), Buffer.alloc(100, 2));
  } });
  assert.equal(calls, 1);
  assert.equal(result.reencoded, true);
  assert.equal(result.content.length, 100);
  assert.deepEqual(await readFile(input), original);
  assert.deepEqual(await readdir(dir), ['input.mp4']);
}));

test('failed, empty and still oversized encodes fail honestly once and remove temporary artifacts', async () => fixture(async (dir, input) => {
  const original = Buffer.alloc(MAX_VIDEO_BYTES + 1, 9);
  await writeFile(input, original);
  for (const mode of ['error', 'timeout', 'empty', 'oversized']) {
    let calls = 0;
    await assert.rejects(fitVideoBudget(input, 30, { run: async (_, args) => {
      calls++;
      if (mode === 'error') throw Object.assign(new Error('do not log process arguments'), { code: 'ENOENT' });
      if (mode === 'timeout') throw Object.assign(new Error('do not log process arguments'), { killed: true });
      await writeFile(args.at(-1), Buffer.alloc(mode === 'empty' ? 0 : MAX_VIDEO_BYTES + 1));
    } }), error => !error.message.includes('do not log process arguments'));
    assert.equal(calls, 1);
    assert.deepEqual(await readFile(input), original);
    assert.deepEqual(await readdir(dir), ['input.mp4']);
  }
  await writeFile(input, Buffer.alloc(0));
  await assert.rejects(fitVideoBudget(input, 30), /vazio/);
}));

test('synthetic oversized MP4 keeps playable H264/audio and duration under the strict size cap', { skip: process.env.VIDEO_FFMPEG_TEST !== '1' }, async () => fixture(async (dir, input) => {
  await exec('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=24', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100', '-t', '8', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '0', '-threads', '1', '-c:a', 'aac', '-b:a', '192k', input], { windowsHide: true, timeout: 120_000 });
  const before = await readFile(input);
  assert.ok(before.length > MAX_VIDEO_BYTES, 'fixture must trigger the real oversized path');
  const result = await fitVideoBudget(input, 8);
  assert.equal(result.reencoded, true);
  assert.ok(result.content.length <= MAX_VIDEO_BYTES);
  const output = join(dir, 'checked.mp4');
  await writeFile(output, result.content);
  const probe = JSON.parse((await exec('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', output], { windowsHide: true })).stdout);
  assert.ok(probe.streams.some(s => s.codec_type === 'video' && s.codec_name === 'h264'));
  assert.ok(probe.streams.some(s => s.codec_type === 'audio' && s.codec_name === 'aac' && s.channels === 1));
  assert.ok(Math.abs(Number(probe.format.duration) - 8) < 0.15);
  assert.deepEqual(await readFile(input), before);
  assert.equal((await readdir(dir)).filter(name => name.startsWith('.video-budget-')).length, 0);
  assert.equal((await stat(output)).size, result.content.length);
}));
