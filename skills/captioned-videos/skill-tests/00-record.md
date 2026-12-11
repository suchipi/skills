# Test 00 - Record a captioned video

**Validates:** `scripts/demo.mts` draws the cursor dot and captions, `fill` and `click` drive the page, a caption survives a reload, `record` writes an H.264 .mp4 and removes its temporary VP9 file, and `scripts/contact-sheet.sh` tiles the result. Needs drive-browser's [setup](../../drive-browser/skill-tests/00-setup.md) and an `ffmpeg` with libx264.

## Steps

Run from the repo root:

```sh
export DRIVE_BROWSER_WORK=.tmp/captioned-videos-00
DB=skills/drive-browser/scripts/drive-browser.ts
T=skills/captioned-videos/skill-tests
$DB up --size 1280x800
$DB run $T/fixtures/video.mts "file://$PWD/$T/fixtures/page.html" "$PWD/.tmp/captioned-videos-00/out/fixture.mp4"
skills/captioned-videos/scripts/contact-sheet.sh .tmp/captioned-videos-00/out/fixture.mp4 .tmp/captioned-videos-00/sheet.png 1
```

## Verify

- Deterministic:
  - `run` prints `statusAfterSave: "Saved Ada"`, `captionAfterReload: "This caption survives the reload"`, and `captionHiddenAfterRecord: true`.
  - These print `h264`, `yuv420p`, and nothing for the last line:
    ```sh
    ffprobe -v error -show_entries stream=codec_name,pix_fmt -of default=nw=1:nk=1 .tmp/captioned-videos-00/out/fixture.mp4
    ls .tmp/captioned-videos-00/out | grep vp9
    ```
- Visual: Read `.tmp/captioned-videos-00/sheet.png`. The frames show the pink dot moving to the field, then to Save, a dark caption at the bottom ("Bottom caption: type a name"), then one at the top ("Top caption: click Save"), then "This caption survives the reload" at the bottom after the page reloads.

## Cleanup

```sh
$DB destroy
rm -rf .tmp/captioned-videos-00
```
