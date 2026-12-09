---
name: drive-ui-in-docker
description: >-
  Drive and observe any GUI application running inside a Docker container.
  Runs suchipi/docker-novnc (Xvnc + fluxbox + noVNC) with suchibot for
  mouse/keyboard input and ffmpeg/vncsnapshot for screen capture, so you can
  automate, test, or explore arbitrary desktop UI apps headlessly. Use when the
  user wants to control, script, screenshot, or record a GUI app in a container
  - e.g. "automate this Electron/GTK/Qt/X11 app", "click through this UI",
  "screenshot the app running in Docker", or "record a demo of the UI".
---

# Drive UI in Docker

Automate and observe any X11 GUI application inside a container using an observe → act → observe loop:

1. **Observe** - capture the screen to a PNG and Read it to see the current state.
2. **Act** - write a suchibot script (mouse/keyboard) and run it inside the container.
3. **Repeat** - capture again to confirm the effect, then continue.

Everything is coordinated by one helper CLI: `scripts/drive-ui-in-docker`. All commands share one container (`drive-ui-in-docker`) and one host↔container work dir (a scratch dir you pick ↔ `/work`), so screenshots land on the host where you can Read them, and scripts you write into the work dir are runnable inside.

## Architecture

- **Base `suchipi/novnc`**: runs `Xvnc :0` (VNC on port **5900**, no auth), `fluxbox`, and `noVNC` (web on port **8080**). `DISPLAY=:0`. The published image is amd64-only, so this skill's Dockerfile rebuilds it from [suchipi/docker-novnc](https://github.com/suchipi/docker-novnc) and the image runs natively on both amd64 and arm64.
- **This skill's Dockerfile** extends it with Node + **suchibot** (input) and **ffmpeg / vncsnapshot / imagemagick** (capture). suchibot uses nut.js + uiohook-napi, so it **must run inside the container** where the X server is. Their published Linux binaries are x86-64 only, so on arm64 `build` compiles both from source.
- The human can watch live at **http://localhost:8080/** while you drive.

## Quick start

The helper CLI is bundled with this skill. Alias it via `${CLAUDE_SKILL_DIR}` - the skill's own directory, which Claude Code sets whether this is a project skill or an installed plugin (the fallback covers the case where it isn't set). Point `DRIVE_UI_IN_DOCKER_WORK` at a scratch directory the project is happy to have written to, per **Choosing the work dir** below (the alias `$DUID` is just shorthand for the long command):

```sh
DUID="${CLAUDE_SKILL_DIR:-.claude/skills/drive-ui-in-docker}/scripts/drive-ui-in-docker"
export DRIVE_UI_IN_DOCKER_WORK=/tmp/drive-ui-in-docker   # or a gitignored scratch dir in the repo

$DUID build                 # one-time: build drive-ui-in-docker:latest (slow - pulls Node, native deps)
$DUID up 1280x800           # start the desktop at a given resolution
$DUID launch xterm          # launch the target app inside it (detached)
$DUID shot                  # capture -> $DRIVE_UI_IN_DOCKER_WORK/shot.png  (Read it to see the screen)
$DUID run examples/example.suchibot.js   # drive it
$DUID shot after.png        # confirm the result
$DUID down                  # stop it (keeps the container + anything installed in it)
```

To drive a real app, replace `launch xterm` with your app's launch command (e.g. `$DUID launch /opt/myapp/myapp`), or bake the app into a Dockerfile that uses `FROM drive-ui-in-docker:latest` and installs it.

## Choosing the work dir

Screenshots, recordings, and the suchibot scripts you stage all live in the work dir, which is bind-mounted into the container as `/work`, so it has to be somewhere scratch files are welcome. Pick it at the start of the session and export `DRIVE_UI_IN_DOCKER_WORK`; every command reads it, so exporting it once in the shell you drive from covers the whole session.

1. Get the repo root with `git rev-parse --show-toplevel`. If that fails, the project isn't a git repo: go to step 3.
2. Read `<root>/.gitignore` and look for an ignored **general-purpose scratch directory** - `.tmp/`, `tmp/`, `temp/`, `.temp/`, `scratch/`, or similar. If there is one, use it: `DRIVE_UI_IN_DOCKER_WORK=<root>/<that dir>/drive-ui-in-docker`. Skip any entry that is ignored for a *specific* purpose, however tmp-ish its name sounds: build output (`dist/`, `build/`, `out/`, `target/`, `.next/`), tool caches (`.cache/`, `.parcel-cache/`, `.pytest_cache/`, `node_modules/.cache/`), coverage, logs, or anything scoped to one tool (`.gradle/tmp/`). Those belong to something else, which will either be confused by a container mount appearing inside them or delete your captures out from under you. If the only candidates look like that, treat the repo as having no scratch dir and go to step 3.
3. No repo, or no general-purpose scratch dir: use the system temp dir - `DRIVE_UI_IN_DOCKER_WORK=/tmp/drive-ui-in-docker` (`/private/tmp/drive-ui-in-docker` for macOS's real path).

Don't edit `.gitignore` or invent a new ignored directory just to have somewhere to write. The point of reading `.gitignore` is to use what the project already sanctions, and `/tmp` is a perfectly good answer when nothing does. An explicit project instruction naming a scratch dir outranks all of this.

Whatever you pick must be mountable by Docker. If `up` fails with a "mounts denied" / "path is not shared" error, the directory is outside Docker's file-sharing list: add it there, or choose one under the repo or your home dir instead.

## The observe → act loop (how you should work)

1. `$DUID shot state.png` then **Read** `$DRIVE_UI_IN_DOCKER_WORK/state.png`. Identify the pixel coordinates of the element you need to interact with. The display size is fixed and known (whatever you passed to `up`, default 1280×800), so image coordinates map 1:1 to suchibot coordinates.
2. Write a small suchibot script into the work dir (or anywhere - `run` stages it in) that performs ONE coherent step. Keep steps small so you can verify each one.
3. `$DUID run <script.js>`.
4. `$DUID shot result.png`, Read it, confirm the UI changed as expected. If not, adjust coordinates/timing and retry - do not guess blindly.

Prefer `sleep.sync(ms)` between actions inside a script so the UI can settle, and take a fresh screenshot whenever the layout may have changed (coordinates from a stale screenshot are the most common failure).

## suchibot cheatsheet

Scripts use suchibot's API via `require("suchibot")` and are run with `node`. Use `sleep.sync` (not `sleep.async`) to pace actions between steps. A script that registers `on*` event handlers must call `suchibot.startListening()` to receive them and `suchibot.stopListening()` when finished. Reference: https://github.com/suchipi/suchibot

```js
const { Mouse, Keyboard, Key, MouseButton, Screen, sleep } = require("suchibot");

Mouse.moveTo(x, y);            // instant; add `true` for smooth: moveTo(x, y, true)
Mouse.click(MouseButton.LEFT); // .RIGHT / .MIDDLE
Mouse.doubleClick();
Mouse.hold(MouseButton.LEFT);  Mouse.release(MouseButton.LEFT);   // drag: hold, moveTo, release
Mouse.scroll({ y: 100 });      // +down / -up ; { x } for horizontal
Mouse.getPosition();           // -> {x, y}

Keyboard.tap(Key.ENTER);       // single key
Keyboard.hold(Key.LEFT_CONTROL); Keyboard.tap(Key.A); Keyboard.release(Key.LEFT_CONTROL); // Ctrl+A
Keyboard.type("some text", 20);// optional per-char delay ms; mistypes Shift symbols (see below)

Screen.getSize();              // -> {width, height}
sleep.sync(200);               // blocking pause (use between actions)
```

**`Keyboard.type` mistypes symbols that need Shift.** It only holds Shift for uppercase letters, so any other character that needs Shift on a US keyboard comes out as the unshifted character on the same key, or not at all: `_` types `-`, `!` types `1`, `:` types `;`, `?` types `/`, `+` types `=`, `~` types `` ` ``, and `"` types nothing. Letters, digits, spaces and unshifted punctuation type correctly. To type a shifted symbol, hold Shift and tap its base key:

```js
Keyboard.type("my");
Keyboard.hold(Key.LEFT_SHIFT); Keyboard.tap(Key.MINUS); Keyboard.release(Key.LEFT_SHIFT);
Keyboard.type("name");         // -> my_name
```

The cause is `toggleKey` in [libnut](https://github.com/suchipi/libnut-core/blob/v2.7.1/src/linux/keypress.c), suchibot's Linux input backend, which adds Shift only when `isupper(c)`.

**`Key` names** - the complete enum. Modifiers are side-specific (`LEFT_CONTROL`, not `CONTROL`); `ANY` is for `on*` listeners only.

<!-- KEY-LIST-START - skill-tests/08 verifies every installed Key appears below -->
```
BACKSPACE DELETE ENTER TAB ESCAPE SPACE INSERT
UP DOWN LEFT RIGHT HOME END PAGE_UP PAGE_DOWN
F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 F13 F14 F15 F16 F17 F18 F19 F20 F21 F22 F23 F24
LEFT_CONTROL RIGHT_CONTROL LEFT_SHIFT RIGHT_SHIFT LEFT_ALT RIGHT_ALT
LEFT_SUPER RIGHT_SUPER LEFT_WINDOWS RIGHT_WINDOWS LEFT_COMMAND RIGHT_COMMAND LEFT_META RIGHT_META
CAPS_LOCK NUM_LOCK SCROLL_LOCK PRINT_SCREEN PAUSE_BREAK VOLUME_UP VOLUME_DOWN MUTE
A B C D E F G H I J K L M N O P Q R S T U V W X Y Z
ZERO ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE
NUMPAD_0 NUMPAD_1 NUMPAD_2 NUMPAD_3 NUMPAD_4 NUMPAD_5 NUMPAD_6 NUMPAD_7 NUMPAD_8 NUMPAD_9
NUMPAD_ADD NUMPAD_SUBTRACT NUMPAD_MULTIPLY NUMPAD_DIVIDE NUMPAD_DECIMAL NUMPAD_ENTER
SEMICOLON EQUAL COMMA MINUS PERIOD SLASH BACKTICK LEFT_BRACKET RIGHT_BRACKET BACKSLASH QUOTE
ANY
```
<!-- KEY-LIST-END -->

`MouseButton`: `LEFT RIGHT MIDDLE MOUSE4 MOUSE5 ANY`. Dump the enum from a running container: `$DUID exec node -e 'console.log(Object.keys(require("suchibot").Key).join(" "))'`. See `examples/example.suchibot.js`.

## Capturing the screen

- **`$DUID shot [name.png]`** - default. ffmpeg `x11grab` of `:0`, includes the cursor. Auto-detects the display geometry. Prints the host path.
- **`$DUID vncshot [name.jpg]`** - alternative via `vncsnapshot` over VNC (:5900). Useful if x11grab misbehaves.
- **`$DUID record-start [name.flv]` / `record-stop`** - record a video of a whole interaction (e.g. to show the user a demo). The `.flv` is a valid, streamable video while it's being written, so you (or the user) can watch it live as it grows - e.g. `ffplay $DRIVE_UI_IN_DOCKER_WORK/rec.flv`. `record-stop` just stops the recorder; the file is already complete.

Read the resulting file from the work dir to analyze it.

## All commands

| Command | Purpose |
|---|---|
| `build` | Build `drive-ui-in-docker:latest` from this skill's Dockerfile |
| `up [WxH]` | Start the VNC desktop (default 1280x800) |
| `launch <cmd...>` | Launch a UI app inside the desktop (detached) |
| `shot [name.png]` | Screenshot via ffmpeg → `$DRIVE_UI_IN_DOCKER_WORK/name` |
| `vncshot [name.jpg]` | Screenshot via vncsnapshot |
| `record-start [name.flv]` / `record-stop` | Screen recording (live-watchable `.flv`) |
| `run <script.js>` | Run a suchibot script inside the container |
| `exec <cmd...>` | Run any command inside (DISPLAY=:0) |
| `shell` | Interactive shell inside the container |
| `status` | Show container + work-dir state |
| `down` | Stop the container, preserving it (fast resume with `up`) |
| `destroy` | Remove the container entirely (cleanup when done with the skill) |

Env overrides: `DRIVE_UI_IN_DOCKER_NAME` (container), `DRIVE_UI_IN_DOCKER_IMAGE`, `DRIVE_UI_IN_DOCKER_WORK` (host work dir; see **Choosing the work dir** - left unset it falls back to `/tmp/drive-ui-in-docker`).

## Notes & troubleshooting

- **Lifecycle - prefer `down`, not `destroy`**: `down` *stops* the container but keeps it, so anything installed at runtime (e.g. `exec apt-get install -y chromium`) survives and `up` resumes it in seconds. Only `destroy` deletes the container and that state - use it when you're done with the skill for a while, not between routine uses.
- **Coordinates** are in display pixels, origin top-left, matching your screenshots 1:1. Re-screenshot after any layout change.
- **App won't appear**: some apps need env or a bigger `--shm-size` (Chromium/ Electron). `up` sets `--shm-size=512m`; raise it in `scripts/drive-ui-in-docker` if a browser crashes. Check `$DUID exec <app>` output (run non-detached) for errors.
- **Script hangs**: `run` uses `node` (library mode), so pure-action scripts exit on their own. A script only stays alive if it calls `suchibot.startListening()` (needed for `on*` handlers) - call `suchibot.stopListening()` to let it exit. The `suchibot` CLI (`exec suchibot ...`) always starts listening and won't exit, so prefer `run`.
- **Watch live**: open http://localhost:8080/ in a browser to see (and even take over) the desktop while automating.
- **Resolution**: `up WxH` sets it. To change it later, `down` then `up WxH` - the container (and everything installed in it) is preserved and the new size is applied live via `xrandr` on resume. Any WxH works, not just common presets.
- **Persisting an app**: for a repeatable target, create a Dockerfile with `FROM drive-ui-in-docker:latest`, install the app, and set `DRIVE_UI_IN_DOCKER_IMAGE` to your tag.
