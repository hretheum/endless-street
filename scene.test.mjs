import test from "node:test";
import assert from "node:assert/strict";
import { corridor, pack, encode, decode, MAX_BYTES } from "./scene.mjs";
import { readFileSync } from "node:fs";

const scene = () =>
  pack([0, 1, 2].map((i) => corridor(i, () => [1, 2, 255], 100)));
test("repeatable geometry and RGB records", async () => {
  const original = scene();
  const loaded = await decode(encode(original));
  assert.deepEqual(loaded, scene());
  assert.equal(loaded.raw.byteLength, 4800);
  assert.deepEqual([...new Uint8Array(loaded.raw, 12, 4)], [1, 2, 255, 0]);
});
test("reject invalid sections, truncated data and oversized files", async () => {
  const original = scene();
  await assert.rejects(decode(encode(original).slice(0, -16)));
  original.meta.slabs[1].start++;
  await assert.rejects(decode(encode(original)));
  await assert.rejects(decode({ size: MAX_BYTES + 1 }));
  assert.throws(() => pack([]));
});
test("reject NaN and points outside their section", async () => {
  for (const z of [NaN, Infinity, -2, 7]) {
    const original = scene();
    new Float32Array(original.raw)[2] = z;
    await assert.rejects(decode(encode(original)));
  }
});
test("standalone page blocks network and has no external scripts", () => {
  const html = readFileSync("Endless-Street.html", "utf8");
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.ok(html.includes("Three.js") || html.includes("three.js"));
});
