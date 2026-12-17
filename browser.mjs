import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";

export async function withStreet(query, run) {
  const browser = await chromium.launch({
    executablePath: process.env.STREET_BROWSER,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.route(/^https?:/, (route) => {
      errors.push("Unexpected request");
      return route.abort();
    });
    const url = new URL("Endless-Street.html", import.meta.url);
    url.search = query;
    await page.goto(url.href);
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  await withStreet("seed=73", async (page) => {
    await page.click("summary");
    assert.equal(await page.inputValue("#seed"), "73");
    await page.click("#pause");
    assert.equal(await page.textContent("#pause"), "Resume");
    await page.uncheck("#split");
    await page.setInputFiles("#source", {
      name: "bad.street",
      mimeType: "application/octet-stream",
      buffer: Buffer.alloc(10),
    });
    await page.waitForFunction(() =>
      document.querySelector("output").textContent.includes("Invalid"),
    );
    await page.click("#reset");
    assert.equal(await page.isChecked("#split"), true);
  });
  await withStreet("capture&clean", async (page) => {
    const render = (n) => page.evaluate((frame) => window.renderAt(frame), n);
    const first = await render(0);
    assert.ok(first.length > 5000);
    assert.notEqual(await render(120), first);
    assert.equal(await render(0), first);
  });
  console.log("Browser checks passed");
}
