// Usage: run video.mts <page url> <out.mp4>
import {
  caption,
  click,
  fill,
  hover,
  installOverlay,
  record,
  sleep,
} from "../../scripts/demo.mts";

export default async function fixtureVideo({ page, args }) {
  const [pageUrl, outPath] = args;
  await page.goto(pageUrl);
  await installOverlay(page);

  let statusAfterSave = null;
  let captionAfterReload = null;
  const path = await record(page, outPath, async () => {
    await caption(page, "Bottom caption: type a name");
    await fill(page, { selector: 'input[aria-label="Name"]' }, "Ada");
    await caption(page, "Top caption: click Save", { at: "top" });
    await click(page, { selector: "button", text: "Save" });
    statusAfterSave = await page.$eval(
      "#status",
      (element) => element.textContent,
    );
    await sleep(800);
    await caption(page, "This caption survives the reload");
    await page.reload();
    await hover(page, { selector: "h1" });
    captionAfterReload = await page.$eval(
      "#__demo_caption",
      (element) => element.textContent,
    );
    await sleep(800);
  });

  return {
    path,
    statusAfterSave,
    captionAfterReload,
    captionHiddenAfterRecord: await page.$eval(
      "#__demo_caption",
      (element) => element.style.display === "none",
    ),
  };
}
