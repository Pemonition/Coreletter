# Oversized story video recovery

## Acceptance criteria (before implementation)

- Keep every already acceptable MP4 byte-for-byte unchanged.
- Attempt one local FFmpeg re-encode only when a generated MP4 exceeds 3 MiB. Keep the strict final limit and reject empty/oversized output honestly.
- Reserve room for mono AAC narration at 64 kbit/s and container overhead, using the measured narration duration. Preserve the original on failure and remove intermediate artifacts.
- No extra TTS/HyperFrames render, production execution, paid API, source expansion, batch increase or retry loop.
- Verify budget boundaries, duration handling, cleanup, original preservation and a synthetic MP4 with video/audio streams.

## Incident evidence

Scheduled workflow run `47160775103` used `cb9e3ef`. Collection and dependency preparation succeeded. The video step produced three acceptable MP4s (2,348,745, 2,752,486 and 2,383,458 bytes) and rejected one over the 3,145,728-byte cap, returning exit code 5. The failure was the size guard, not an observed dependency/network failure. Logs were inspected with URLs/identifiers redacted, without exporting credentials or article content.

The workflow runs the .NET Worker and Node helpers on the GitHub Ubuntu host. HyperFrames renders through Docker and returns a host MP4. `Dockerfile.worker` is the collection/pipeline image and does not include the Node/Docker video toolchain. This recovery uses host FFmpeg. The first CI preflight proved that the current Ubuntu image lacks it, so both workflows conditionally install the Ubuntu distribution package only when the required host tools are absent, then check them. No npm/Python dependency or worker image was added.

## Validation

- All 23 Node generator/budget tests passed with `VIDEO_FFMPEG_TEST=1`, including the real synthetic FFmpeg case (zero skipped). After tightening timeout log sanitization, all five budget tests passed again.
- Worker Release build passed with zero warnings/errors on .NET 10.0.302.
- Tests cover boundary-size pass-through, invalid durations/limits, exactly one encode, mono 64k audio parameters, preservation of the original, empty/oversized/error/timeout failure and intermediate cleanup. A synthetic oversized MP4 became an accepted H264/AAC file with both streams and duration preserved within 0.15 seconds.
- `git diff --check` passed. No production workflow was rerun by this change.

The fallback is lossy and may reduce visual detail/audio quality. It computes a target with 15% container/rate-control headroom, but that target is not a mathematical guarantee about every encoder output. The unchanged final guard rejects any result still above 3 MiB, and the workflow remains failed honestly. No extra render or second transcode is attempted. The existing failed-candidate cooldown (six hours), selection, batch of four, source policy and expiration remain unchanged.

After review and merge, one execution of the existing ingestion workflow can verify the host tool check and real bounded behavior. That operation reads approved feeds and writes shared production videos, so it remains separately authorized. Do not assume an entire ingestion run failed to collect news merely because its later video step failed.
