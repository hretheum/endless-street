import * as T from "three";

import { demo, videoScene } from "./sources.mjs";
import { encode, decode } from "./scene.mjs";
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
const controls = document.querySelector("details")!;
const status = document.querySelector("output")!;
type Slab = { z: number; start: number; count: number; axis: [number, number] };
const q = new URLSearchParams(location.search);
const capture = q.has("capture");
let split = !q.has("single");
let W = capture ? 1920 : innerWidth;
let H = capture ? 1080 : innerHeight;
let side = false,
  paneW = W,
  paneH = H;
const GEN = 27,
  FAR = 36,
  BEHIND = 6,
  DUST_DEPTH = 15;
let seed = 55,
  recording = false,
  paused = false;
const mint = "#72efd7",
  pink = "#ff5894",
  paper = "#e5f1ed";

const canvas = document.querySelector("canvas")!;
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: capture,
});
renderer.setPixelRatio(capture ? 1 : Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x080e11);
const scene = new T.Scene();
const world = new T.Group();
world.rotation.x = Math.PI; // OpenCV route frame -> Three
scene.add(world);
const camera = new T.PerspectiveCamera(62, W / H, 0.05, 200);
const overview = new T.OrthographicCamera(-21, 21, 20, -20, 0.1, 200);
function layout() {
  side = split && W > H;
  paneW = side ? Math.floor(W / 2) : W;
  paneH = split && !side ? Math.floor(H / 2) : H;
  camera.aspect = paneW / paneH;
  camera.fov =
    2 *
    T.MathUtils.radToDeg(
      Math.atan(
        Math.tan(T.MathUtils.degToRad(31)) *
          Math.max(1, 9 / 16 / camera.aspect),
      ),
    );
  camera.updateProjectionMatrix();
  const aspect = (W - (side ? paneW : 0)) / (split && !side ? H - paneH : H);
  const half = Math.max(20.5, 20 / aspect);
  overview.top = half;
  overview.bottom = -half;
  overview.right = half * aspect;
  overview.left = -overview.right;
  overview.updateProjectionMatrix();
  renderer.setSize(W, H, !capture && !recording);
  if (recording) {
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.objectFit = "contain";
  } else canvas.style.objectFit = "fill";
}
layout();
const hud = document.createElement("canvas");
const g = hud.getContext("2d")!;

type SceneData = {
  meta: { length: number; stride: number; slabs: Slab[] };
  raw: ArrayBuffer;
};
let current: SceneData = demo();
let sources: Slab[] = [];
let geos: T.BufferGeometry[] = [];
let mode = "GENERATED DEMO";
const L = 4;
function geometry({ meta, raw }: SceneData) {
  sources = meta.slabs;
  geos = sources.map((s) => {
    const geo = new T.BufferGeometry();
    const f = new Float32Array(raw, s.start * meta.stride, s.count * 4);
    const b = new Uint8Array(raw, s.start * meta.stride, s.count * meta.stride);
    const data = new T.InterleavedBuffer(f, 4);
    geo.setAttribute("position", new T.InterleavedBufferAttribute(data, 3, 0));
    geo.setAttribute(
      "color",
      new T.InterleavedBufferAttribute(
        new T.InterleavedBuffer(b, 16),
        3,
        12,
        true,
      ),
    );
    geo.boundingSphere = new T.Sphere(new T.Vector3(0, 0, s.z + L / 2), 1e4);
    return geo;
  });
}

// Deterministic choice for slab k of the endless street: a source slab (never the same twice in a row) and a mirror flag.
function hash(n: number) {
  const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
// Walk forward iteratively so long live sessions never recurse through the entire route.
let lastPick = -1,
  lastSource = -1;
function pick(k: number): [number, boolean] {
  if (k < 0)
    return [Math.floor(hash(k) * sources.length), hash(k + 0.25) < 0.5];
  if (k < lastPick) {
    lastPick = lastSource = -1;
  }
  while (lastPick < k) {
    const i = ++lastPick;
    const s = Math.floor(hash(i) * sources.length);
    lastSource =
      s === lastSource
        ? (s + 1 + Math.floor(hash(i + 0.5) * (sources.length - 1))) %
          sources.length
        : s;
  }
  return [lastSource, hash(k + 0.25) < 0.5];
}

const vertexShader = `
  uniform vec3 dustColor;
  uniform float fraction, grainSize;
  uniform float offset, mirror, axisX, scan, t, near, far, camZ, salt;
  attribute vec3 color;
  varying vec4 tint;
  float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
  void main(){
    vec3 p = position;
    if(mirror > .5) p.x = 2.*axisX - p.x;
    p.z += offset;
    float gap = p.z - scan;
    vec3 pos = p;
    float g = 1., grain = 1., density = 1.;
    float rear = p.z - camZ;
    bool leaving = isOrthographic && rear < -1.;
    if(gap > -2. || leaving){
      // Stable world-space particles. Neighbouring slabs overlap in depth and share the same eddies.
      float id = float(gl_VertexID) + salt;
      float h1 = h(id), h2 = h(id + 7.13), h3 = h(id + 3.71);
      g = 1. - smoothstep(-1. - h1, 1.6 + h1, gap);
      if(leaving) g = smoothstep(-5. + h1, -2. + h1, rear);
      float a = 6.2832*h3 + .32*t;
      float r = sqrt(h2);
      float z = p.z + 3.*(h1 - .5) + .4*sin(a + .6*t);
      float x = 6.*r*cos(a) + .8*sin(.65*z + .45*t);
      float y = -.65 + 2.8*r*sin(a) + .65*sin(.82*x + .45*z - .6*t);
      vec3 cloud = leaving ? p + vec3(.38*x, .45*y, .6*(z-p.z)) : vec3(x, y, z);
      pos = mix(cloud, p, g);
      grain = .5 + .5*h(id + 21.3);
      density = h(id + 51.7);
    }
    gl_Position = projectionMatrix*modelViewMatrix*vec4(pos, 1.);
    float d = pos.z - camZ;
    float fog = (1. - smoothstep(near, far, d)) * smoothstep(-6., -2., d);
    float band = exp(-12.*abs(gap + .7))*g;
    float lum = max(color.r, max(color.g, color.b));
    vec3 c = mix(dustColor*grain, pow(color, vec3(.76)), g) + band*vec3(.46,.93,1.);
    float seam = smoothstep(0., .5, position.z - ${"${Z0}"}) * smoothstep(0., .5, ${"${Z1}"} - position.z);
    float dust = 1. - smoothstep(2., ${DUST_DEPTH.toFixed(1)}, gap);
    float keep = mix(.84*dust, fog*seam, g);
    if(leaving) keep *= smoothstep(-6., -4., rear);
    float shown = step(density, mix(fraction*dust, 1., g*g*g));
    if(leaving) c = mix(vec3(1.,.34,.58)*grain, c, g);
    tint = vec4(mix(vec3(.031,.055,.067), c, keep), shown*step(.01, keep));
    // Keep fine grains until they settle onto the reconstructed surface.
    float settled = smoothstep(.72, 1., g);
    gl_PointSize = mix(grainSize, clamp(150./max(1., gl_Position.w), 1., 5.)*(1. + .7*smoothstep(.45, .85, lum)), settled) + .55*band;
    if(isOrthographic) gl_PointSize = mix(grainSize, 1.45 + .55*lum, settled);
  }`;
const fragmentShader = `
  varying vec4 tint;
  void main(){
    float r = length(gl_PointCoord - .5);
    if(r > .5 || tint.a < .5) discard;
    gl_FragColor = vec4(tint.rgb, 1.);
  }`;

type Inst = {
  k: number;
  choice: [number, boolean];
  points: T.Points<T.BufferGeometry, T.ShaderMaterial>;
};
const live = new Map<number, Inst>();
function instance(k: number) {
  const choice = pick(k),
    [s, m] = choice;
  const src = sources[s];
  const mat = new T.ShaderMaterial({
    vertexShader: vertexShader
      .replace("${Z0}", src.z.toFixed(3))
      .replace("${Z1}", (src.z + L).toFixed(3)),
    fragmentShader,
    uniforms: {
      dustColor: { value: new T.Vector3() },
      fraction: { value: 0 },
      grainSize: { value: 1 },
      offset: { value: k * L - src.z },
      mirror: { value: m ? 1 : 0 },
      axisX: { value: src.axis[0] },
      salt: { value: Math.floor(hash(k + 0.75) * 100000) },
      scan: { value: -1e3 },
      t: { value: 0 },
      near: { value: FAR - 12 },
      far: { value: FAR },
      camZ: { value: 0 },
    },
  });
  const points = new T.Points(geos[s], mat);
  points.frustumCulled = false;
  world.add(points);
  return { k, choice, points };
}

let generated = 0;
function update(t: number) {
  const camZ = distance;
  const c = parseInt($("color").value.slice(1), 16);
  const first = Math.floor((camZ - BEHIND) / L),
    last = Math.floor((camZ + GEN + DUST_DEPTH) / L);
  for (const [k, inst] of live)
    if (k < first || k > last) {
      world.remove(inst.points);
      inst.points.material.dispose();
      live.delete(k);
    }
  for (let k = first; k <= last; k++) {
    if (!live.has(k)) live.set(k, instance(k));
    const u = live.get(k)!.points.material.uniforms;
    u.dustColor.value.set(
      (c >> 16) / 255,
      ((c >> 8) & 255) / 255,
      (c & 255) / 255,
    );
    u.fraction.value = $("density").valueAsNumber;
    u.grainSize.value = $("size").valueAsNumber;
    u.scan.value = camZ + GEN;
    u.camZ.value = camZ;
    u.t.value = t;
  }
  generated = Math.max(0, Math.floor((camZ + GEN) / L));
  // the walker: route height, a slow sway and a step bob
  const x = 0.15 * Math.sin(t * 0.31) - 0.1,
    y = -0.15 + 0.03 * Math.sin(t * 2 * Math.PI * 1.7);
  camera.position.set(x, -y, -camZ);
  camera.lookAt(x * 0.4, -(y + 1.1), -(camZ + 14));
  camera.rotateZ(0.025 * Math.sin(t * 0.47));
  const center = -camZ - 14;
  overview.position.set(33, 54, center + 40);
  overview.lookAt(0, 0, center);
}

function drawHud() {
  g.clearRect(0, 0, W, H);
  if (!$("labels").checked) return;
  const s = Math.min(paneW / 1080, paneH / 960);
  const x = 54 * s;
  const shade = g.createLinearGradient(0, 0, 0, H);
  for (const [n, a] of [
    [0, 1],
    [0.11, 0.85],
    [0.2, 0],
    [0.86, 0],
    [0.93, 0.85],
    [1, 1],
  ])
    shade.addColorStop(n, `rgba(8,14,17,${a})`);
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H);
  g.fillStyle = mint;
  g.font = `${24 * s}px Menlo, monospace`;
  g.fillText("POINT CLOUD   /   " + mode, x, 76 * s);
  g.fillStyle = paper;
  g.font = `bold ${52 * s}px Arial`;
  g.fillText("Endless Street", x, 144 * s);
  const footer = paneH;
  if (split && !side) {
    const fade = g.createLinearGradient(0, footer - 220 * s, 0, footer);
    fade.addColorStop(0, "rgba(8,14,17,0)");
    fade.addColorStop(1, "#080e11");
    g.fillStyle = fade;
    g.fillRect(0, footer - 220 * s, W, 220 * s);
  }
  const [src, m] = live.get(generated)!.choice;
  g.font = `${24 * s}px Menlo, monospace`;
  g.fillStyle = pink;
  g.fillText(
    `SEGMENT ${String(generated).padStart(4, "0")}   ←   SAMPLE ${String(src + 1).padStart(2, "0")}${m ? "  · MIRRORED" : ""}`,
    x,
    footer - 106 * s,
  );
  g.fillStyle = paper;
  g.font = `${20 * s}px Menlo, monospace`;
  g.fillText(
    "ROUTE  /  " + seed + "     ·     " + sources.length + " SECTIONS",
    x,
    footer - 58 * s,
  );
  if (!split) return;
  const left = side ? paneW : 0,
    top = side ? 0 : paneH;
  g.fillStyle = "#42645f";
  g.fillRect(left, top, side ? 1 : W, side ? H : 1);
  // Project the actual walker's position into the overview.
  const v = camera.position.clone().project(overview);
  const cx = left + ((v.x + 1) * (W - left)) / 2,
    cy = top + ((1 - v.y) * (H - top)) / 2;
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  g.strokeStyle = paper;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 0, 13, 0, 2 * Math.PI);
  g.stroke();
  g.beginPath();
  g.moveTo(10, 10);
  g.lineTo(58, 58);
  g.lineTo(88, 58);
  g.stroke();
  g.font = "22px Menlo, monospace";
  g.fillStyle = paper;
  g.shadowColor = "#080e11";
  g.shadowBlur = 5;
  g.fillText("CAMERA", 98, 65);
  g.restore();
  g.font = `${24 * s}px Menlo, monospace`;
  g.textAlign = "right";
  g.fillStyle = mint;
  g.fillText("FORMING  ↗", W - x, top + 76 * s);
  g.textAlign = "left";
  g.fillStyle = pink;
  g.fillText("↙  DISSOLVING", left + x, H - 142 * s);
}

const out = document.createElement("canvas");
out.width = 1920;
out.height = 1080;
const o = out.getContext("2d")!;
function render(t: number) {
  update(t);
  renderer.setScissorTest(split);
  renderer.setViewport(0, H - paneH, paneW, paneH);
  renderer.setScissor(0, H - paneH, paneW, paneH);
  renderer.render(scene, camera);
  if (split) {
    const x = side ? paneW : 0,
      height = side ? H : H - paneH;
    renderer.setViewport(x, 0, W - x, height);
    renderer.setScissor(x, 0, W - x, height);
    renderer.render(scene, overview);
  }
  drawHud();
  if (capture || recording) {
    o.drawImage(renderer.domElement, 0, 0);
    o.drawImage(hud, 0, 0);
  }
}
let distance = 0,
  elapsed = 0,
  previous = performance.now();
function resetRoute() {
  for (const { points } of live.values()) {
    world.remove(points);
    points.material.dispose();
  }
  live.clear();
  lastPick = lastSource = -1;
  distance = elapsed = 0;
  previous = performance.now();
}
function load(scene: SceneData, label: string) {
  resetRoute();
  for (const geo of geos) geo.dispose();
  current = scene;
  mode = label;
  geometry(current);
  status.textContent = label + " · " + sources.length + " sections";
}
function resize() {
  W = capture || recording ? 1920 : innerWidth;
  H = capture || recording ? 1080 : innerHeight;
  hud.width = W;
  hud.height = H;
  layout();
}
const numeric = ["speed", "density", "size", "seed"];
function settings() {
  for (const id of numeric) {
    const value = $(id).valueAsNumber;
    if (
      !Number.isFinite(value) ||
      value < Number($(id).min) ||
      value > Number($(id).max)
    )
      $(id).value = $(id).defaultValue;
  }
  $("seed").value = String(Math.floor($("seed").valueAsNumber));
  if (seed !== $("seed").valueAsNumber) {
    seed = $("seed").valueAsNumber;
    resetRoute();
  }
  split = $("split").checked;
  resize();
}
for (const id of numeric) if (q.has(id)) $(id).value = q.get(id)!;
if (q.has("color") && /^[0-9a-f]{6}$/i.test(q.get("color")!))
  $("color").value = "#" + q.get("color");
$("split").checked = split;
$("labels").checked = !q.has("clean");
geometry(current);
settings();

function download(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function busy(value: boolean) {
  for (const el of document.querySelectorAll<
    HTMLInputElement | HTMLButtonElement
  >("input,button"))
    el.disabled = value;
}
function toggle() {
  paused = !paused;
  $("pause").textContent = paused ? "Resume" : "Pause";
}
$("pause").onclick = toggle;
$("reset").onclick = () => {
  for (const id of [...numeric, "color"]) $(id).value = $(id).defaultValue;
  $("split").checked = $("labels").checked = true;
  settings();
  resetRoute();
};
$("demo").onclick = () => load(demo(), "GENERATED DEMO");
$("save").onclick = () => download(encode(current), "walk.street");
$("source").onchange = async () => {
  const file = $("source").files?.[0];
  if (!file) return;
  busy(true);
  try {
    if (file.name.toLowerCase().endsWith(".street"))
      load(await decode(file), "LOCAL SCENE");
    else
      load(
        await videoScene(
          file,
          (i: number) => (status.textContent = "Sampling frame " + i + " / 9"),
        ),
        "VIDEO PROJECTION",
      );
  } catch (e) {
    status.textContent = String(e);
  } finally {
    busy(false);
    $("source").value = "";
  }
};
controls.addEventListener("change", (e) => {
  if (e.target !== $("source")) settings();
});
$("record").onclick = () => {
  const mimeType = "video/mp4;codecs=avc1.420028";
  if (!window.MediaRecorder?.isTypeSupported(mimeType) || !out.captureStream) {
    status.textContent =
      "H.264 unavailable here. Use the export command in the guide.";
    return;
  }
  let stream: MediaStream | undefined, timer: number;
  const oldPause = paused;
  function finish(msg: string) {
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    recording = false;
    paused = oldPause;
    hud.style.objectFit = "fill";
    resize();
    busy(false);
    status.textContent = msg;
  }
  try {
    recording = true;
    paused = false;
    hud.style.objectFit = "contain";
    busy(true);
    resize();
    render(elapsed);
    stream = out.captureStream(30);
    const rec = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 14000000,
    });
    const chunks: Blob[] = [];
    let failed = false;
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    rec.onerror = () => {
      failed = true;
      finish("Recording failed. Try the export command.");
    };
    rec.onstop = () => {
      if (failed) return;
      if (chunks.length)
        download(new Blob(chunks, { type: "video/mp4" }), "endless-street.mp4");
      finish(
        chunks.length
          ? "Recording complete."
          : "No frames. Keep this tab visible.",
      );
    };
    rec.start();
    timer = window.setTimeout(() => {
      if (rec.state === "recording") rec.stop();
    }, 20000);
    status.textContent = "Recording · keep this tab visible for 20 s";
  } catch (e) {
    finish(String(e));
  }
};
if (capture) {
  controls.hidden = true;
  Object.assign(window, {
    renderAt: (frame: number) => {
      elapsed = frame / 30;
      distance = elapsed * $("speed").valueAsNumber;
      render(elapsed);
      return out.toDataURL("image/jpeg", 0.95).split(",")[1];
    },
  });
  render(0);
} else {
  hud.style.cssText =
    "position:fixed;inset:0;pointer-events:none;width:100%;height:100%";
  document.body.append(hud);
  addEventListener("resize", resize);
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const dt = Math.min(0.25, (now - previous) / 1000);
    previous = now;
    if (!paused) {
      elapsed += dt;
      distance += dt * $("speed").valueAsNumber;
    }
    render(elapsed);
  });
}
