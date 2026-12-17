import { pack, corridor, rng } from "./scene.mjs";

export function demo() {
  const panel = document.createElement("canvas");
  panel.width = 400;
  panel.height = 600;
  const ctx = panel.getContext("2d", { willReadFrequently: true });
  const names = [
    "ORBIT",
    "LUNA",
    "N° 07",
    "NIGHT",
    "MINT",
    "KINO",
    "OPEN",
    "24 H",
    "RADIO",
  ];
  function shop(n) {
    const random = rng(n + 19);
    const glow = ["#fc407b", "#70fddd", "#ffb35a", "#6ebfff"][n % 4];
    ctx.fillStyle = "#13202a";
    ctx.fillRect(0, 0, 400, 600);
    ctx.shadowColor = glow;
    for (const y of [26, 153, 357]) {
      for (let x = 14; x < 390; x += 95) {
        ctx.fillStyle = random() > 0.35 ? "#27485a" : "#0a1119";
        ctx.fillRect(x, y, 84, y === 357 ? 213 : 102);
        ctx.fillStyle = glow;
        ctx.shadowBlur = 14;
        ctx.fillRect(x, y, 84, 5);
        if (y === 357)
          for (let j = 0; j < 20; j++) {
            ctx.fillStyle = random() > 0.6 ? glow : "#90afc5";
            ctx.fillRect(
              x + random() * 70,
              y + random() * 185,
              4 + 12 * random(),
              6,
            );
          }
        ctx.shadowBlur = 0;
      }
    }
    ctx.font = "bold 80px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = glow;
    ctx.shadowBlur = 15;
    ctx.fillText(names[n % names.length], 200, 330, 375);
    ctx.fillRect(4, 574, 392, 4);
    ctx.shadowBlur = 0;
    return ctx.getImageData(0, 0, 400, 600).data;
  }
  return pack(
    names.map((_, i) => {
      const a = shop(i),
        b = shop(i + 4),
        noise = rng(5 + i);
      return corridor(i, (u, v, side, floor, x) => {
        const texture = side < 0 ? a : b;
        const col = Math.floor((side < 0 ? u : 1 - u) * 399);
        const row = Math.floor(599 * (1 - v));
        if (!floor)
          return texture.subarray(
            4 * (row * 400 + col),
            4 * (row * 400 + col) + 3,
          );
        if (Math.abs(Math.abs(x) - 3.4) < 0.035) return [98, 135, 138];
        const p = 4 * ((350 + Math.floor(noise() * 220)) * 400 + col);
        const shine = ((0.08 + noise() * 0.42) * Math.abs(x)) / 4;
        return [
          10 + shine * texture[p],
          18 + shine * texture[p + 1],
          26 + shine * texture[p + 2],
        ];
      });
    }),
  );
}

function wait(video, event, action) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(fail, 12000);
    function done() {
      clearTimeout(timer);
      video.removeEventListener(event, ok);
      video.removeEventListener("error", fail);
    }
    function ok() {
      done();
      resolve();
    }
    function fail() {
      done();
      reject(Error("Video could not be decoded. Try a short H.264 MP4."));
    }
    video.addEventListener(event, ok);
    video.addEventListener("error", fail);
    action();
  });
}

export async function videoScene(file, progress) {
  const video = document.createElement("video"),
    url = URL.createObjectURL(file);
  video.muted = true;
  video.playsInline = true;
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  try {
    await wait(video, "loadedmetadata", () => {
      video.src = url;
    });
    if (!Number.isFinite(video.duration) || video.duration < 0.5)
      throw Error("Use a video at least half a second long.");
    const chunks = [];
    for (let i = 0; i < 9; i++) {
      progress(i + 1);
      await wait(video, "seeked", () => {
        video.currentTime = (video.duration * (i + 0.5)) / 9;
      });
      ctx.drawImage(video, 0, 0, 640, 360);
      const pixels = ctx.getImageData(0, 0, 640, 360).data;
      chunks.push(
        corridor(i, (u, v, side, floor) => {
          const x = floor ? 639 * v : side < 0 ? u * 285 : 639 - u * 285;
          const y = floor ? 359 - 80 * u : 284 * (1 - v);
          const j = 4 * (Math.floor(y) * 640 + Math.floor(x));
          return pixels.subarray(j, j + 3);
        }),
      );
    }
    return pack(chunks);
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
