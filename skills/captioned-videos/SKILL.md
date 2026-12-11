---
name: captioned-videos
description: Record short demo videos of how something behaves in a web app, in a real browser, with a dot that follows the mouse and a caption at the bottom saying what each step shows. Makes one H.264 .mp4 per behavior that plays anywhere and can go straight to a designer or reviewer. Use this whenever the user asks to record, film, capture, or make a video (or videos) of behavior in a browser, such as each decision in a PR description, a design question, a bug repro, a before-and-after comparison, or a walkthrough of a flow, even if they don't mention captions.
---

# Captioned demo videos

Each video shows one behavior. A pink dot follows the mouse, so the viewer can see what is about to be clicked, and a dark caption at the bottom says in one sentence what is happening. The person watching may not know the app, and nobody narrates, so the captions carry the explanation.

Everything runs through the `drive-browser` skill in this plugin, whose daemon owns the browser. Load that skill and read it first. Every video here is a puppeteer script run with its `run` command. This skill adds two helpers:

- `scripts/demo.mts` has the overlay and the recording helpers that the video scripts import.
- `scripts/contact-sheet.sh` tiles a video's frames into one image for checking.

Requires Node >= 22.12 and an `ffmpeg` built with libx264 (Homebrew's is).

## 1. Plan the videos

1. Write down the list of behaviors to record, one video each, with a numbered file name per video: `01-autosave.mp4`, `02-row-menu.mp4`. When the list comes from a document (a table in a PR description, a ticket's steps), use one video per row and keep the document's order.
2. For each one, read the code behind it before writing the script. You need the labels, the aria attributes, and the states to wait for. Reading the component is faster than guessing selectors from screenshots.
3. Decide what data the videos will change. A video drives the real app, so any save, create, or delete really happens. If you can, make a scratch copy first (duplicating a record is often one of the behaviors anyway) and point the later videos at the copy, so you never change seeded or shared records. Cancel dialogs and undo deletes instead of saving them when the save isn't the point. Order the videos so that one can set up what the next one needs, such as a video that adds an item feeding a later one that hovers over it.
4. Put the videos in a folder that survives a reboot. Pick it the way drive-browser's **Choosing the work dir** section picks its work dir, for example `<repo>/.tmp/<topic>-videos/`.

## 2. Set up the browser

```sh
DB="${CLAUDE_SKILL_DIR:-.claude/skills/captioned-videos}/../drive-browser/scripts/drive-browser.ts"
export DRIVE_BROWSER_WORK=<work dir>
$DB up --size 1440x900 --url <app url>
```

Log in, accept any terms screen, and set feature flags before recording anything. None of that belongs in a video.

Before writing the video scripts, explore once with `elements`, `screenshot`, and short throwaway scripts. Check that the menus, dialogs, and pickers the videos use behave the way the code suggests, and note which ones are empty in this environment's data.

## 3. Write one script per video

Keep the scripts in the work dir. Import `demo.mts` by its absolute path, which is `${CLAUDE_SKILL_DIR}/scripts/demo.mts` expanded. Each script does its setup off camera, then records only the behavior:

```ts
import {
  caption,
  click,
  fill,
  hover,
  installOverlay,
  record,
  sleep,
} from "/absolute/path/to/captioned-videos/scripts/demo.mts";

const videoDir = "/absolute/path/to/repo/.tmp/project-videos";

export default async function renameVideo({ page }) {
  await page.goto("http://localhost:3000/projects", {
    waitUntil: "networkidle2",
  });
  await installOverlay(page);
  await click(page, { selector: "table tbody tr a", text: "Demo Project" });
  await page.waitForSelector('button[aria-label="Back to projects"]', {
    visible: true,
  });

  return record(page, `${videoDir}/01-rename.mp4`, async () => {
    await caption(
      page,
      "The project page has no Save button. Every change saves as soon as you make it.",
    );
    await sleep(1500);

    await caption(
      page,
      "Rename the project and press Enter: the new name saves",
    );
    await fill(
      page,
      { selector: 'input[aria-label="Project name"]' },
      "Spring Enrollment",
    );
    await page.keyboard.press("Enter");
    await sleep(1200);

    await caption(
      page,
      "Reload the page: the new name was saved on the server",
    );
    await page.reload({ waitUntil: "networkidle2" });
    await hover(page, { selector: 'input[aria-label="Project name"]' });
    await sleep(2500);
  });
}
```

Run it with `$DB run <script>`. It prints the finished video's path.

The helpers in `scripts/demo.mts`:

| Helper                                        | What it does                                                                                                                  |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `installOverlay(page)`                        | Adds the cursor dot and the caption box, now and on every later page load in this tab                                         |
| `caption(page, text, { at })`                 | Shows a caption, `at: 'bottom'` by default or `'top'`. `null` hides it. It survives reloads                                   |
| `hover(page, target)` / `click(page, target)` | Glides the real mouse to the element, pauses so the viewer can see where it landed, then clicks with a real mouse down and up |
| `fill(page, target, text)`                    | Clicks a field, replaces its text by typing, and retries if the text didn't stick                                             |
| `type(page, text)` / `press(page, key)`       | Types at a visible speed, or presses one key                                                                                  |
| `locate(page, target)`                        | Waits for an element, scrolls it into view, and returns its center                                                            |
| `record(page, path, demo)`                    | Records while `demo` runs, adds a short pause at both ends, and writes H.264 .mp4                                             |

A target is `{ selector, text?, within?, nth? }`. `text` matches the element's trimmed text exactly, or by a RegExp. `within` limits the search to inside other elements, and `nth` picks among several matches. Only elements with a size count, so a hidden copy of the same button in another view doesn't get picked.

## 4. Write the captions

- Write one plain sentence per step, describing what the viewer is seeing: "Picking a shipping method completes the form, so Place Order turns on." Add the reason when the video exists to justify a decision: "Every plan includes email support, so its checkbox can't be unchecked."
- Set the caption before the action it describes, then give the viewer time. Allow about 1.5 seconds before the action and 2 to 3 seconds on the result. A video that feels slow to you while you write it plays at the right speed.
- For a before-and-after comparison, record both in one video and start each half's caption with which one it is: "Old settings page: …", "New settings dialog: …".
- Move the caption to the top (`{ at: 'top' }`) when what the video shows sits near the bottom of the screen, such as a tooltip under the last card. Check the frames for this, because you won't notice it until you look.

## 5. Check every video

Make a contact sheet and Read it:

```sh
"${CLAUDE_SKILL_DIR:-.claude/skills/captioned-videos}/scripts/contact-sheet.sh" <video> <work dir>/frames/<name>.png 2.5
```

Look for these things:

- Every caption matches what is on screen when it shows.
- The thing the video is about actually happened. A script can finish cleanly while a click landed on the wrong element.
- Nothing important is covered by the caption or by the dot.

For a detail too small to read on the sheet, pull one full-size frame: `ffmpeg -ss <seconds> -i <video> -frames:v 1 <out.png>`. When something is wrong, fix the script and record the video again. `record` overwrites the file.

## Pitfalls

- **Edits to `demo.mts` don't take effect.** drive-browser's daemon caches modules that a script imports, and only the script itself gets reloaded on each `run`. After editing an imported file, import it with a new query string, such as `demo.mts?v=2`, and bump it again after each edit.
- **A "page opened" check that passes too early.** Wait for an element that exists only on the destination, such as a back button. Something that the starting page also has, like a heading, matches right away. Pages that render differently for some records break the check too, such as a read-only record that shows its name as a heading where others show an input.
- **Typing that vanished.** A search box that was still mounting dropped the typed text. Use `fill`, which checks the value and retries.
- **A list that loses its filter.** Going back to a list may clear its search box, and then the item you want is off screen or not rendered. Check the box after navigating back, and search again if it's empty.
- **Hover-only controls.** Row menus that appear on hover need the mouse on the row first. `hover` the row, then `click` the control.
- **The dot disappears after a reload.** A new page starts with the dot off screen until the mouse moves, so `hover` something right after a reload or navigation.
- **Escape closes one layer.** Escape closes the topmost menu or popover and leaves the dialog under it open. Press it once per layer you mean to close.
- **Empty lists in local data.** Some pickers and tables have nothing in them in a dev environment. Mention it in the report, or create the data first if the video is meaningless without it.

## 6. Report

Start the reply with a table that maps each behavior to the absolute path of its video. Then list what the videos changed in the app's data and what was left behind, any video that shows something different from what was asked (an empty list, a substituted record), and whether the dev server or browser is still running. Close the browser with `down` when you're done.
