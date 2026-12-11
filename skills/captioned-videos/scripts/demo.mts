// Usage: import by absolute path from a video script that drive-browser's `run` command runs (see SKILL.md).
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import type { Page } from "puppeteer";

type CaptionPosition = "top" | "bottom";
type Target = {
  selector: string;
  text?: string | RegExp;
  within?: string;
  nth?: number;
};

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function overlayScript() {
  const install = () => {
    document.getElementById("__demo_cursor")?.remove();
    document.getElementById("__demo_caption")?.remove();

    const cursor = document.createElement("div");
    cursor.id = "__demo_cursor";
    Object.assign(cursor.style, {
      position: "fixed",
      left: "-100px",
      top: "-100px",
      width: "20px",
      height: "20px",
      borderRadius: "50%",
      background: "rgba(255, 0, 90, 0.35)",
      border: "2px solid rgba(255, 0, 90, 0.95)",
      pointerEvents: "none",
      zIndex: "2147483647",
      transform: "translate(-50%, -50%)",
      transition: "width 80ms, height 80ms",
    });

    const caption = document.createElement("div");
    caption.id = "__demo_caption";
    Object.assign(caption.style, {
      position: "fixed",
      left: "50%",
      transform: "translateX(-50%)",
      maxWidth: "90vw",
      padding: "8px 14px",
      borderRadius: "8px",
      background: "rgba(20, 20, 30, 0.85)",
      color: "white",
      font: "600 15px/1.35 -apple-system, BlinkMacSystemFont, sans-serif",
      textAlign: "center",
      pointerEvents: "none",
      zIndex: "2147483646",
      display: "none",
    });

    document.documentElement.append(caption, cursor);

    document.addEventListener(
      "mousemove",
      (event) => {
        cursor.style.left = `${event.clientX}px`;
        cursor.style.top = `${event.clientY}px`;
      },
      true,
    );
    document.addEventListener(
      "mousedown",
      () => {
        cursor.style.width = "14px";
        cursor.style.height = "14px";
      },
      true,
    );
    document.addEventListener(
      "mouseup",
      () => {
        cursor.style.width = "20px";
        cursor.style.height = "20px";
      },
      true,
    );

    // A reload or same-origin navigation rebuilds the overlay, so the caption is kept in sessionStorage to survive it.
    try {
      const saved = sessionStorage.getItem("__demo_caption");
      if (saved) {
        const { text, at } = JSON.parse(saved);
        caption.textContent = text;
        caption.style.top = at === "top" ? "4px" : "auto";
        caption.style.bottom = at === "top" ? "auto" : "14px";
        caption.style.display = "block";
      }
    } catch {}
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", install);
  } else {
    install();
  }
}

const registeredPages = new WeakSet<Page>();

async function installOverlay(page: Page) {
  if (!registeredPages.has(page)) {
    await page.evaluateOnNewDocument(overlayScript);
    registeredPages.add(page);
  }
  await page.evaluate(overlayScript);
}

async function caption(
  page: Page,
  text: string | null,
  { at = "bottom" }: { at?: CaptionPosition } = {},
) {
  await page.evaluate(
    (value, position) => {
      try {
        if (value) {
          sessionStorage.setItem(
            "__demo_caption",
            JSON.stringify({ text: value, at: position }),
          );
        } else {
          sessionStorage.removeItem("__demo_caption");
        }
      } catch {}
      const element = document.getElementById("__demo_caption");
      if (!element) {
        return;
      }
      element.textContent = value ?? "";
      element.style.top = position === "top" ? "4px" : "auto";
      element.style.bottom = position === "top" ? "auto" : "14px";
      element.style.display = value ? "block" : "none";
    },
    text,
    at,
  );
}

async function locate(page: Page, target: Target, timeout = 10000) {
  const text =
    target.text instanceof RegExp
      ? { regex: target.text.source, flags: target.text.flags }
      : target.text;
  const handle = await page.waitForFunction(
    (
      selector: string,
      wanted: string | { regex: string; flags: string } | undefined,
      within: string | undefined,
      nth: number,
    ) => {
      const roots: Array<ParentNode> = within
        ? [...document.querySelectorAll(within)]
        : [document];
      const matches = roots
        .flatMap((root) => [...root.querySelectorAll(selector)])
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) {
            return false;
          }
          if (wanted === undefined) {
            return true;
          }
          const content = (element.textContent ?? "").trim();
          return typeof wanted === "string"
            ? content === wanted
            : new RegExp(wanted.regex, wanted.flags).test(content);
        });
      const element = matches[nth];
      if (!element) {
        return null;
      }
      element.scrollIntoView({ block: "nearest", inline: "nearest" });
      const rect = element.getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    },
    { timeout },
    target.selector,
    text,
    target.within,
    target.nth ?? 0,
  );
  const point = await handle.jsonValue();
  if (!point) {
    throw new Error(`Couldn't find ${JSON.stringify(target)}`);
  }
  return point;
}

async function hover(page: Page, target: Target) {
  const point = await locate(page, target);
  await page.mouse.move(point.x, point.y, { steps: 18 });
  await sleep(250);
  return point;
}

async function click(page: Page, target: Target) {
  await hover(page, target);
  await page.mouse.down();
  await sleep(60);
  await page.mouse.up();
  await sleep(400);
}

async function type(page: Page, text: string) {
  await page.keyboard.type(text, { delay: 70 });
}

async function fill(page: Page, target: Target, text: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await click(page, target);
    await page.evaluate(() => {
      const active = document.activeElement;
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement
      ) {
        active.select();
      }
    });
    await type(page, text);
    await sleep(600);
    const value = await page.evaluate(() => {
      const active = document.activeElement;
      return active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement
        ? active.value
        : null;
    });
    if (value === text) {
      return;
    }
  }
  throw new Error(
    `Typing ${JSON.stringify(text)} into ${JSON.stringify(target)} didn't stick`,
  );
}

async function press(
  page: Page,
  key: Parameters<Page["keyboard"]["press"]>[0],
) {
  await page.keyboard.press(key);
  await sleep(300);
}

async function record(
  page: Page,
  outPath: `${string}.mp4`,
  demo: () => Promise<void>,
) {
  mkdirSync(dirname(outPath), { recursive: true });
  const rawPath = `${outPath.slice(0, -".mp4".length)}.vp9.mp4` as const;
  const recorder = await page.screencast({
    path: rawPath,
    format: "mp4",
    overwrite: true,
  });
  await sleep(800);
  try {
    await demo();
    await sleep(1500);
  } finally {
    await caption(page, null);
    await recorder.stop();
  }
  // puppeteer puts VP9 in the .mp4, which QuickTime and many players can't open.
  execFileSync("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-i",
    rawPath,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "20",
    "-preset",
    "medium",
    "-movflags",
    "+faststart",
    outPath,
  ]);
  rmSync(rawPath);
  return outPath;
}

export {
  caption,
  click,
  fill,
  hover,
  installOverlay,
  locate,
  press,
  record,
  sleep,
  type,
};
export type { Target };
