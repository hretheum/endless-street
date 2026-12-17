// Fixed-width records, with a bounded header so video and reconstructed walks share one loader.
export const LENGTH = 4,
  STRIDE = 16,
  MAX_BYTES = 64 * 1024 * 1024;
export function pack(chunks) {
  if (chunks.length < 2 || chunks.length > 64)
    throw Error("Expected 2–64 sections.");
  const raw = new ArrayBuffer(chunks.reduce((n, c) => n + c.byteLength, 0));
  let start = 0;
  const slabs = chunks.map((chunk, i) => {
    const count = chunk.byteLength / STRIDE;
    new Uint8Array(raw, start * STRIDE, chunk.byteLength).set(
      new Uint8Array(chunk),
    );
    const slab = { z: i * LENGTH, start, count, axis: [0, 0] };
    start += count;
    return slab;
  });
  return { raw, meta: { slabs, length: LENGTH, stride: STRIDE } };
}

export function encode({ raw, meta }) {
  const head = new TextEncoder().encode(JSON.stringify(meta));
  const size = new Uint8Array(4);
  new DataView(size.buffer).setUint32(0, head.length, true);
  return new Blob(["EST1", size, head, raw]);
}

export async function decode(file) {
  if (file.size > MAX_BYTES || file.size < 16)
    throw Error("Invalid scene size.");
  const buf = await file.arrayBuffer(),
    view = new DataView(buf);
  const stop = 8 + view.getUint32(4, true);
  if (
    view.getUint32(0) !== 0x45535431 ||
    stop > 65544 ||
    stop >= buf.byteLength
  )
    throw Error("Invalid scene header.");
  const meta = JSON.parse(new TextDecoder().decode(buf.slice(8, stop)));
  const raw = buf.slice(stop);
  if (
    meta?.length !== 4 ||
    meta.stride !== 16 ||
    !Array.isArray(meta.slabs) ||
    meta.slabs.length < 2 ||
    meta.slabs.length > 64
  )
    throw Error("Unsupported scene.");
  let at = 0;
  const coords = new Float32Array(raw);
  for (const [i, s] of meta.slabs.entries()) {
    if (
      s.z !== i * 4 ||
      s.start !== at ||
      !Number.isInteger(s.count) ||
      s.count < 1 ||
      s.count > 150000 ||
      s.axis?.[0] !== 0 ||
      s.axis?.[1] !== 0 ||
      (at + s.count) * 16 > raw.byteLength
    )
      throw Error("Invalid section.");
    for (let n = at * 4; n < (at + s.count) * 4; n += 4) {
      if (!(
        Math.abs(coords[n]) <= 100 &&
        Math.abs(coords[n + 1]) <= 100 &&
        coords[n + 2] >= s.z &&
        coords[n + 2] <= s.z + 4
      ))
        throw Error("Invalid point.");
    }
    at += s.count;
  }
  if (raw.byteLength !== at * STRIDE) throw Error("Invalid scene length.");
  return { raw, meta };
}

export function rng(seed) {
  let x = seed;
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Map an unwrapped floor and two shopfronts onto a corridor in OpenCV coordinates.
export function corridor(i, sample, count = 68000) {
  const random = rng(43 + i),
    data = new ArrayBuffer(count * STRIDE);
  const xyz = new Float32Array(data),
    bytes = new Uint8ClampedArray(data);
  for (let n = 0; n < count; n++) {
    const u = random(),
      v = random(),
      side = random() < 0.5 ? -1 : 1;
    const floor = random() < 0.35;
    const x = floor ? (v - 0.5) * 8 : side * (3.92 + 0.08 * Math.cos(6.28 * u));
    const y = floor ? 1.55 : 1.55 - v * 6;
    const rgb = sample(u, v, side, floor, x, y);
    xyz.set([x, y, LENGTH * (i + u)], 4 * n);
    bytes.set(rgb, 16 * n + 12);
  }
  return data;
}
