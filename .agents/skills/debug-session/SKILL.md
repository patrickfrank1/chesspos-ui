---
name: debug-session
description: Use when the user says they reproduced a bug with the in-app debug session, or asks to inspect debug screenshots. Explains where the 500 ms screenshot frames are stored, how to find the latest session, and how to read them with the coding tools.
---

# In-app debug sessions

The app has a dev-only **debug session** recorder in the right-pane tab row
(the bug icon). It captures a screenshot of the current view every 500 ms and
writes the frames to the local project, so the coding agent can inspect exactly
what the user saw.

## How the user records a session

1. Start the app with `npm run dev`.
2. Click the bug icon next to the right-pane tabs.
3. The recorder asks Chrome for the current tab and preselects **This Tab**.
   Confirm the picker so the recorder captures the tab running the app.
4. Reproduce the bug.
5. Click the stop button. The UI shows the session id and frame count.

The capture uses the browser's screen-share API, so the browser still asks
for permission once. It must be the app's own tab, not another tab or window.

If the user says "I recorded it" but does not give a path, find the newest
session yourself:

```bash
ls -td .debug/sessions/*/ | head -1
```

## What gets written

Each session lives in `.debug/sessions/<session-id>/` (gitignored):

```text
manifest.json
frames.jsonl
frame-0000.png
frame-0001.png
...
```

`manifest.json` contains:

- `sessionId`
- `startedAt`, `stoppedAt`
- `url`
- `userAgent`
- `viewport` (`width`, `height`)
- `frameCount`

`frames.jsonl` has one JSON object per frame:

```json
{"index":0,"timestamp":"2026-12-11T02:30:00.000Z","file":"frame-0000.png"}
```

Screenshots are taken roughly every 500 ms. The frame index and timestamp let
you line a visual change up with console/server events.

## Inspect the frames

Prefer the `read` tool, which can display PNG files directly. Start near the
end of the session, where the user usually stopped right after the bug:

```bash
ls .debug/sessions/<session-id>/frame-*.png | tail -10
```

Then read a few frames:

```text
read .debug/sessions/<session-id>/frame-0042.png
```

If the bug is transient, sample frames around the timestamp, then narrow in.
The last frame is often the most useful, but the immediately preceding frames
show how the UI got there.

For many frames, make a contact sheet if ImageMagick is available:

```bash
montage .debug/sessions/<session-id>/frame-*.png \
  -tile 4x -geometry 320x+2+2 \
  .debug/sessions/<session-id>/contact.png
```

You can also turn the session into a short video for timing analysis:

```bash
ffmpeg -framerate 2 -pattern_type glob \
  -i '.debug/sessions/<session-id>/frame-*.png' \
  -c:v libx264 -pix_fmt yuv420p \
  .debug/sessions/<session-id>/session.mp4
```

## Useful checks

- Compare `manifest.json` with the server log (`/tmp/opencode/vite.log` if the
  dev server was started by the coding agent) around `startedAt`/`stoppedAt`.
- If the UI shows a 500, identify whether the failing request is `/api/chat`,
  `/api/debug/...`, a Vite module request, or an engine asset.
- The recorder needs `getDisplayMedia` permission; if the browser prompt was
  dismissed, the session will not contain frames.
- Stop the session before starting another one. Each start creates a new
  directory.

Clean up sessions after debugging:

```bash
rm -rf .debug/sessions/<session-id>
```
