import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { withStreet } from "./browser.mjs";

const [dest = "walk.mp4", input = "", options = ""] = process.argv.slice(2);
const query = new URLSearchParams(options);
query.set("capture", "");
if (!dest.endsWith(".mp4") || existsSync(dest))
  throw Error("Choose a new .mp4 filename.");
if (input && !existsSync(input)) throw Error("Input not found.");
if (spawnSync("ffmpeg", ["-version"]).status !== 0)
  throw Error("Install FFmpeg first.");
const tmp = await mkdtemp(join(tmpdir(), "street-"));
try {
  await withStreet(query.toString(), async (page) => {
    if (input) {
      await page.setInputFiles("#source", resolve(input));
      await page.waitForFunction(
        () => !document.querySelector("#source").disabled,
        null,
        { timeout: 150000 },
      );
      const message = await page.textContent("output");
      if (!message.includes("sections")) throw Error(message);
    }
    for (let i = 0; i < 600; i++) {
      const data = await page.evaluate((n) => window.renderAt(n), i);
      await writeFile(
        join(tmp, String(i) + ".jpg"),
        Buffer.from(data, "base64"),
      );
      if (i % 30 === 0) console.log(i, "/ 600");
    }
  });
  const result = spawnSync(
    "ffmpeg",
    [
      "-n",
      "-loglevel",
      "error",
      "-framerate",
      "30",
      "-i",
      join(tmp, "%d.jpg"),
      "-an",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "17",
      "-movflags",
      "+faststart",
      resolve(dest),
    ],
    { stdio: "inherit" },
  );
  if (result.status !== 0) throw Error("FFmpeg export failed.");
} finally {
  await rm(tmp, { recursive: true, force: true });
}
