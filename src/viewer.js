import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s));
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  pi = Math.PI,
  tau = 2 * pi,
  clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n)),
  mix = (a, b, t) => a + t * (b - a);
const canvas = $("#view"),
  render = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
render.setPixelRatio(Math.min(2, window.devicePixelRatio));
render.shadowMap.enabled = true;
render.shadowMap.type = T.PCFSoftShadowMap;
render.shadowMap.autoUpdate = false;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(21, 1, 0.15, 700);
let aspect = 1,
  W,
  H;
function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  aspect = W / H;
  cam.aspect = aspect;
  render.setSize(W, H, false);
}
resize();
function environment() {
  const w = 512,
    h = 256,
    arr = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let a = (x / w - 0.5) * tau,
        b = (y / h - 0.5) * pi,
        yy = Math.sin(b),
        dx = Math.cos(b) * Math.cos(a),
        dz = Math.cos(b) * Math.sin(a);
      const key = (x, y, z, r, l) => l * Math.pow(Math.max(0, x * dx + y * yy + z * dz), r);
      let br =
        0.23 +
        0.25 * (yy + 1) +
        key(-0.5, 0.8, 0.316, 14, 2.4) +
        key(0.39, 0.48, -0.786, 18, 4.2) +
        key(0.18, 0.23, 0.956, 65, 2.5);
      if (yy < -0.04) br *= 0.57;
      if (yy > 0.28 && yy < 0.435 && Math.abs(dx) < 0.47) br += 2;
      arr.set([br * 0.946, br * 0.98, br * 1.04, 1], (x + w * y) * 4);
    }
  let src = new T.DataTexture(arr, w, h, T.RGBAFormat, T.FloatType);
  src.mapping = T.EquirectangularReflectionMapping;
  src.needsUpdate = true;
  let gen = new T.PMREMGenerator(render);
  scene.environment = gen.fromEquirectangular(src).texture;
  gen.dispose();
  src.dispose();
  scene.environmentIntensity = 0.58;
}
environment();
let key = new T.DirectionalLight(0xfff5e7, 2.36),
  fill = new T.DirectionalLight(0xd7e9ff, 0.78),
  rim = new T.DirectionalLight(0xf6fbff, 1.53),
  amb = new T.HemisphereLight(0xdce9fa, 0xa6b2c5, 0.69);
key.position.set(-9, 45, 21);
fill.position.set(3, 12, -30);
rim.position.set(40, 25, -38);
key.target.position.set(23, 4, 0);
scene.add(key, key.target, fill, rim, amb);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -43, right: 43, top: 43, bottom: -43, near: 0.1, far: 135 });
key.shadow.bias = -0.00019;
key.shadow.normalBias = 0.031;
key.shadow.intensity = 0.68;
let plane, sil, rt, quad, cam2, stage, rtB, camS, rtC;
function ground() {
  let size = 768,
    dim = 100;
  const target = () =>
    new T.WebGLRenderTarget(size, size, { minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  rt = target();
  rtB = target();
  rtC = target();
  camS = new T.OrthographicCamera(-dim / 2, dim / 2, dim / 2, -dim / 2, 0.01, 85);
  camS.position.set(24, 55, 0);
  camS.up.set(0, 0, -1);
  camS.lookAt(24, 0, 0);
  sil = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader:
      "varying float v; void main(){vec4 pos=modelMatrix*vec4(position,1.);v=pos.y;gl_Position=projectionMatrix*viewMatrix*pos;}",
    fragmentShader:
      "varying float v;void main(){gl_FragColor=vec4(exp(-.075*max(v,0.)),exp(-.48*max(v,0.)),1.,1.);}",
  });
  stage = new T.Scene();
  cam2 = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let bl = new T.ShaderMaterial({
    uniforms: { t: { value: null }, axis: { value: null } },
    vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `varying vec2 v;uniform sampler2D t;uniform vec2 axis;void main(){
 vec2 c=vec2(0.);float s=0.;
 for(int i=-14;i<=14;i++){float j=float(i);float w=exp(-j*j*.017);c.r+=texture2D(t,v+axis*j*2.95).r*w;c.g+=texture2D(t,v+axis*j*.646).g*w;s+=w;}
 gl_FragColor=vec4(c/s,0.,1.);}`,
  });
  quad = new T.Mesh(new T.PlaneGeometry(2, 2), bl);
  stage.add(quad);
  plane = new T.Mesh(
    new T.PlaneGeometry(dim, dim),
    new T.ShaderMaterial({
      uniforms: { t: { value: rtC.texture }, amt: { value: 1 } },
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 v;uniform sampler2D t;uniform float amt;void main(){vec2 q=texture2D(t,v).rg;gl_FragColor=vec4(.155,.207,.278,amt*(.39*q.r+.47*q.g));}",
      transparent: true,
      depthWrite: false,
    }),
  );
  plane.rotation.x = -pi / 2;
  plane.position.set(24, -0.014, 0);
  scene.add(plane);
}
ground();
function bakeGround() {
  plane.visible = false;
  scene.overrideMaterial = sil;
  render.setRenderTarget(rt);
  render.render(scene, camS);
  scene.overrideMaterial = null;
  let m = quad.material.uniforms;
  m.t.value = rt.texture;
  m.axis.value = new T.Vector2(1 / rt.width, 0);
  render.setRenderTarget(rtB);
  render.render(stage, cam2);
  m.t.value = rtB.texture;
  m.axis.value = new T.Vector2(0, 1 / rt.width);
  render.setRenderTarget(rtC);
  render.render(stage, cam2);
  render.setRenderTarget(null);
  plane.visible = true;
  render.shadowMap.needsUpdate = true;
}
let groups = [],
  byId = {},
  root,
  az = -0.836,
  el = 0.311,
  ex = 0,
  open = 0,
  zoom = 1,
  orth = 0,
  panX = 0,
  panY = 0,
  auto = false,
  selected = null,
  isolated = null,
  boxOpen = false,
  labels = false;
let apuCam = 0,
  cargoCam = 0,
  prev = 0,
  dirty = true,
  shadow = true;
const worldUp = V(0, 1, 0);
async function load() {
  const response = await fetch("./assets/c17.bin");
  if (!response.ok) throw new Error("Model request failed (" + response.status + ")");
  const total = Number(response.headers.get("content-length"));
  const reader = response.body.getReader();
  const chunks = [];
  let received = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    received += value.length;
    chunks.push(value);
    if (total) {
      const progress = Math.min(100, Math.round((100 * received) / total));
      $("#progress i").style.width = progress + "%";
      $("#status").textContent = "Loading 3D model · " + progress + "%";
    } else $("#status").textContent = "Loading 3D model · " + (received / 1048576).toFixed(1) + " MB";
  }
  $("#progress i").style.width = "100%";
  $("#status").textContent = "Preparing 20 assemblies…";
  const file = new Blob(chunks);
  const bytes = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const raw =
    bytes[0] === 31 && bytes[1] === 139
      ? await new Response(file.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()
      : await file.arrayBuffer();
  let gl = await new GLTFLoader().parseAsync(raw, "");
  root = gl.scene;
  scene.add(root);
  for (let g of root.children) {
    let { id, delta, anchor, angle } = g.userData,
      o = {
        g,
        id,
        name: g.name.replaceAll("_", " "),
        delta: V(...delta),
        anchor: V(...anchor),
        angle: angle || 0,
        base: g.position.clone(),
        pts: [],
      };
    byId[id] = o;
    groups.push(o);
    root.updateMatrixWorld();
    g.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      m.material = m.material.clone();
      m.userData.shade = m.material.emissive.clone();
      m.userData.tint = m.material.color.clone();
      m.userData.owner = o;
      let p = m.geometry.attributes.position;
      let step = Math.max(1, Math.floor(p.count / 1250));
      for (let i = 0; i < p.count; i += step) o.pts.push(V().fromBufferAttribute(p, i));
      m.geometry.computeBoundingBox();
    });
  }
  start();
}
let aim = V(24.5, 5.65, 0),
  direction = V(),
  right = V(),
  up = V(),
  center = V(),
  scale = 1;
function place() {
  for (let { g, id, base, delta, angle } of groups) {
    g.visible = !isolated || isolated === id;
    g.position.copy(base).addScaledVector(delta, ex);
    g.rotation.z = open * angle;
  }
  let o = byId.toes,
    u = clamp((open - 0.44) / 0.56),
    x = 35.16 + 2.39 * u - 29.37,
    y = x * 0.284 - 0.144 * u;
  o.g.position
    .copy(V(x, y, 0).applyAxisAngle(V(0, 0, 1), -0.41 * open))
    .add(byId.ramp.base)
    .addScaledVector(o.delta, ex);
  root.updateMatrixWorld(true);
  bakeGround();
  shadow = false;
}
function frame() {
  direction.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  right.crossVectors(worldUp, direction).normalize();
  up.crossVectors(direction, right);
  let xs = 1e6,
    ys = xs,
    xe = -xs,
    ye = -xs,
    maxz = -xs,
    minz = xs;
  let objectCenter = isolated
    ? byId[isolated].base.clone().addScaledVector(byId[isolated].delta, ex)
    : aim;
  let dist =
    (isolated
      ? Math.max(0.3, new T.Box3().setFromObject(byId[isolated].g).getSize(V()).length() / 2)
      : 32 + ex * 10) * 4.6;
  let d = dist / (1 - 0.975 * orth),
    temp = V();
  for (let o of groups) {
    if (!o.g.visible) continue;
    for (let p of o.pts) {
      temp.copy(p).applyMatrix4(o.g.matrixWorld).sub(objectCenter);
      let z = direction.dot(temp),
        f = d / (d - z);
      let x = right.dot(temp) * f,
        y = up.dot(temp) * f;
      if (x < xs) xs = x;
      if (x > xe) xe = x;
      if (y < ys) ys = y;
      if (y > ye) ye = y;
      if (z < minz) minz = z;
      if (z > maxz) maxz = z;
    }
  }
  let left = boxOpen || selected ? (W >= 920 ? 325 : W > 600 && H <= 640 ? 282 : 0) : 0,
    top = W < 601 ? 100 : H > 640 ? 80 : 54,
    bottom =
      (W < 601 ? (H > 640 ? 155 : 112) : H > 640 ? 117 : 78) +
      (selected && W < 920 && !left ? Math.min(H * 0.32, 194, Math.max(0, H - 300)) : 0);
  let spaceX = W - left - (W >= 920 ? 142 : W > 600 ? 92 : 40),
    spaceY = Math.max(40, H - top - bottom - 18);
  let wide = Math.min(spaceX / (xe - xs), spaceY / (ye - ys)),
    focus = V(36, 3.34, 0).sub(objectCenter);
  let s = d / (d - direction.dot(focus));
  scale = mix(wide, Math.min(spaceX / 13.88, spaceY / 8.23) / s, cargoCam) * zoom;
  let offX = mix((xe + xs) * 0.5, right.dot(focus) * s, cargoCam) - (left * 0.5 + panX) / scale,
    offY = mix((ye + ys) * 0.5, up.dot(focus) * s, cargoCam) + ((top - bottom) * 0.5 + panY) / scale;
  if (apuCam > 0) {
    let target = V(15.21, 1.963, -3.86).sub(objectCenter),
      q = d / (d - direction.dot(target));
    let end = (Math.min(spaceX / 11.54, spaceY / 6.21) / q) * zoom;
    let frac = apuCam ** 2 * (3 - 2 * apuCam),
      next = mix(scale, end, frac),
      wx = (frac * end) / next;
    offX = mix(offX, right.dot(target) * q - (left * 0.5 + panX) / end, wx);
    offY = mix(offY, up.dot(target) * q + ((top - bottom) * 0.5 + panY) / end, wx);
    scale = next;
  }
  center.copy(objectCenter).addScaledVector(right, offX).addScaledVector(up, offY);
  cam.position.copy(objectCenter).addScaledVector(direction, d);
  cam.up.copy(up);
  cam.lookAt(objectCenter);
  cam.near = Math.max(0.03, d - maxz - 20);
  cam.far = d - minz + 35;
  cam.fov = (2 * Math.atan((H * 0.5) / scale / d) * 180) / pi;
  cam.updateProjectionMatrix();
  cam.projectionMatrix.elements[8] = (offX * 2 * scale) / W;
  cam.projectionMatrix.elements[9] = (offY * 2 * scale) / H;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.updateMatrixWorld();
  plane.material.uniforms.amt.value = (isolated ? 0 : 1) * clamp((el - 0.008) * 5) * Math.pow(1 - ex, 2);
}
function draw() {
  if (shadow) place();
  frame();
  render.render(scene, cam);
  overlays();
  dirty = false;
}
const paths = {
  share:
    "M8.7 10.6 15.3 6.8M8.7 13.4l6.6 3.8M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 18.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  cube: "M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5",
  info: "M12 11v5m0-9v.5M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
  full: "M8 3H3v5m18 0V3h-5M3 16v5h5m8 0h5v-5",
  plus: "M4 12h16m-8-8v16",
  minus: "M4 12h16",
  orbit: "M5 8a7.5 7.5 0 0 1 14 0m0 8a7.5 7.5 0 0 1-14 0M3 10c-3 2-1 5 9 5s12-3 9-5M10 12l3 3-3 3",
  reset: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
  x: "M5 5l14 14M19 5 5 19",
  layers: "m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5",
  list: "M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1",
  tag: "M3 4h9l9 9-8 8-10-10zM9 8.5a1 1 0 1 0-2 0 1 1 0 1 0 2 0",
  ramp: "M2 6h9l6 5-5 4H2m10 0 10 4M4 19h2m2 0h2",
  focus: "M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M8 8h8v8H8z",
  left: "m15 5-7 7 7 7",
  right: "m9 5 7 7-7 7",
  side: "m2 14 4-3h10l4-6h2l-2 8-9 3H5zM9 11l4 3",
  front: "M2 12l7-1m6 0 7 1M12 9V4m-5 1h10m-1 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 14v1m16-1v1",
  plan: "M11 3q1-2 2 0l1 5 8 5v2l-8-2-1 5 3 2v1l-4-1-4 1v-1l3-2-1-5-8 2v-2l8-5Z",
  back: "m2 12 7-1m6 0 7 1M12 10V4M7 4h10M8 12h8v5H8zM8 17l-2 3h12l-2-3",
  bottom: "M12 21l2-7 8-5V7l-8 2-1-5 3-2-4 1-4-1 3 2-1 5-8-2v2l8 5Z",
  pause: "M8 5v14m8-14v14",
};
const icon = (k, n = 19) =>
  '<svg aria-hidden="true" width="' +
  n +
  '" height="' +
  n +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="' +
  paths[k] +
  '"/></svg>';
const views = [
  ["Perspective", "cube", -0.836, 0.311, 0],
  ["Front", "front", -pi / 2, 0, 1],
  ["Port side", "side", 0, 0, 1],
  ["Top", "plan", 0, pi / 2 - 0.0001, 1],
  ["Rear", "back", pi / 2, 0, 1],
  ["Underside", "bottom", 0, -pi / 2 + 0.0001, 1],
  ["APU fairing", "focus", -2.96, -0.151, 0],
];
let currentView = 0,
  anim = null,
  running = false,
  pick = null,
  hover = null,
  dragged = false;
const note = {
  apu: "The auxiliary power unit sits inside the forward extension of the right main landing gear pod. Its exhaust grille is set into the metallic heat shield just ahead of the wheels.",
  podR: "This is the aft section of the right main landing gear pod. Its forward extension houses the auxiliary power unit. Press 7 for a close-up of that fairing.",
  hull: "The wide fuselage contains the flight deck and cargo hold. Look for the refueling receptacle above the cockpit and the fairing over the wing roots.",
  radome:
    "This removable nose fairing covers the weather radar. The front glazing and surrounding flight deck stay with the fuselage.",
  wing: "The high wing slopes downward toward the tip. Follow the leading edge to the upturned winglet, then turn the wing over to see the flap track fairings.",
  engine:
    "Each Pratt & Whitney F117-PW-100 turbofan hangs from a pylon. Look into the intake to see the swept fan blades, then orbit to the concentric exhaust outlets.",
  pod: "This streamlined housing runs along the lower fuselage. It provides space for the main wheels while leaving the cargo deck clear.",
  main: "Two sets of three wheels carry the load on this side. The staggered tires, hubs, braces and hydraulic cylinders are modeled individually.",
  noseGear:
    "The twin-wheel nose unit sits beneath the flight deck. Look between the wheels to see the axle and steering links.",
  ramp: "The lower panel pivots down for loading. Longitudinal tracks and rollers continue the pattern of the cargo deck.",
  toes: "Four short bridge panels, often called ramp toes, extend the loading surface toward the ground.",
  door: "This upper closure rises to clear the opening as the cargo ramp lowers. Inspect the underside to see how it follows the upswept tail.",
  fin: "The vertical stabilizer supports the high-mounted tailplanes. The markings represent a McChord aircraft, with a green stripe and the number 88193.",
  stab: "This half of the horizontal stabilizer mounts at the top of the fin. The elevator runs along its trailing edge.",
};
function idx(o) {
  return String(groups.indexOf(o) + 1).padStart(2, "0");
}
const press = (id, v) => $(id).setAttribute("aria-pressed", !!v);
function props() {
  return { az, el, zoom, ex, open, panX, panY, apuCam, cargoCam, orth };
}
function assign(p) {
  if (ex !== p.ex || open !== p.open) shadow = true;
  ({ az, el, zoom, ex, open, panX, panY, apuCam, cargoCam, orth } = p);
  dirty = true;
}
function animate(opts, ms = 790) {
  let base = props(),
    end = { ...base, ...opts };
  if (opts.az !== undefined) end.az = az + Math.atan2(Math.sin(opts.az - az), Math.cos(opts.az - az));
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    anim = null;
    assign(end);
    request();
    return;
  }
  anim = { base, end, ms, start: performance.now() };
  request();
}
function active() {
  return anim ? anim.end : props();
}
function spin(v) {
  auto = v;
  press("#spin", auto);
  $("#spin").innerHTML = icon(v ? "pause" : "orbit");
  if (v) {
    if (cargoCam > 0.01 || apuCam > 0.01)
      animate({ apuCam: 0, cargoCam: 0, zoom: 1, panX: 0, panY: 0 }, 740);
    if (Math.abs(el) > 1.48) animate({ el: 0.43, orth: 0 }, 740);
    currentView = -1;
    prev = performance.now();
    request();
  }
}
function closeMenu() {
  $("#presets").hidden = true;
  $("#views").setAttribute("aria-expanded", "false");
}
function stopMotion() {
  anim = null;
  spin(false);
  closeMenu();
  setHover(null);
  $("#tip").hidden = true;
}
function tick(t) {
  running = false;
  if (anim) {
    let f = anim.ms ? clamp((t - anim.start) / anim.ms) : 1;
    let u = f * f * f * (f * (f * 6 - 15) + 10),
      a = {};
    for (let k in anim.base) a[k] = mix(anim.base[k], anim.end[k], u);
    assign(a);
    if (f === 1) {
      assign(anim.end);
      anim = null;
    }
  }
  if (auto) {
    az += Math.min(65, t - prev) * 0.000214;
    dirty = true;
  }
  prev = t;
  if (dirty) draw();
  if (auto || anim) request();
}
function request() {
  if (!running) {
    running = true;
    requestAnimationFrame(tick);
  }
}
function refresh(update = false) {
  dirty = true;
  if (update) shadow = true;
  request();
}
function style() {
  for (let o of groups) {
    const sel = selected === o.id && !isolated && !(o.id === "apu" && currentView === 6);
    o.g.traverse((m) => {
      if (!m.isMesh) return;
      m.material.emissive.copy(m.userData.shade);
      m.material.color.copy(m.userData.tint);
      if (sel) {
        m.material.color.setRGB(1, 0.64, 0.39);
        m.material.emissive.setRGB(0.186, 0.042, 0.009);
      }
      if (hover === o.id && !isolated && !sel) m.material.emissive.setRGB(0.048, 0.024, 0.006);
    });
  }
  refresh();
}
function drawer(show) {
  boxOpen = show;
  $("#drawer").hidden = !show;
  press("#parts", show);
  $("#card").hidden = show || !selected;
  refresh();
}
function choose(id, solo = false) {
  if (!id && isolated) solo = false;
  let was = isolated;
  if (solo && !was) pick = { az, el, zoom, panX, panY, apuCam, cargoCam, orth, currentView };
  isolated = solo ? id : null;
  selected = id;
  let o = byId[id];
  drawer(false);
  hover = null;
  $("#tip").hidden = true;
  if (o) {
    let key = id in note ? id : id.replace(/[LR1234]$/, "");
    $("#card .small").textContent = (isolated ? "Isolated" : "Assembly") + "  /  " + idx(o);
    $("#card h3").textContent = o.name;
    $("#card p").textContent = note[key] || "";
    $("#isolate span").textContent = solo ? "Show all" : "Isolate";
  }
  if (was !== isolated) {
    stopMotion();
    zoom = 1;
    panX = panY = apuCam = cargoCam = 0;
    shadow = true;
    if (was && !isolated && pick) {
      ({ az, el, zoom, panX, panY, apuCam, cargoCam, orth, currentView } = pick);
      pick = null;
    }
    if (isolated) {
      orthoOff();
      az = -0.836;
      el = 0.317;
      if (id === "apu") {
        az = -2.871;
        el = 0.079;
      } else if (id === "podR") {
        az = -2.83;
        el = 0.096;
      } else if (id.startsWith("engine")) {
        az = -1.157;
        el = 0.2;
      } else if (id === "fin") {
        az = -0.271;
        el = 0.164;
      } else if (id.startsWith("main")) {
        az = -1.963;
        el = 0.34;
        if (id === "mainR") az = -0.952;
      } else if (["toes", "door", "ramp"].includes(id)) {
        az = 0.843;
        el = 0.43;
      } else if (id.startsWith("wing") || id.startsWith("stab")) {
        az = id.endsWith("L") ? -0.978 : -2.084;
        el = 0.71;
      }
    }
  }
  for (let btn of $$("#partsList button")) btn.setAttribute("aria-pressed", btn.dataset.id === selected);
  style();
}
function orthoOff() {
  orth = 0;
  currentView = -1;
}
function cameraView(i) {
  let [, , a, e, projection] = views[i];
  stopMotion();
  if (i === 6) {
    if (isolated) choose(null);
    currentView = 6;
    choose("apu");
    labels = true;
    press("#labels", true);
    animate(
      { az: a, el: e, ex: 0, open: 0, orth: 0, zoom: 1, cargoCam: 0, apuCam: 1, panX: 0, panY: 0 },
      1090,
    );
    return;
  }
  if (currentView === 6 && selected === "apu") choose(null);
  currentView = i;
  animate({ az: a, el: e, orth: projection, zoom: 1, apuCam: 0, cargoCam: 0, panX: 0, panY: 0 });
}
function reset() {
  stopMotion();
  choose(null);
  labels = false;
  press("#labels", false);
  currentView = 0;
  animate(
    {
      az: views[0][2],
      el: views[0][3],
      zoom: 1,
      orth: 0,
      ex: 0,
      open: 0,
      panX: 0,
      panY: 0,
      apuCam: 0,
      cargoCam: 0,
    },
    850,
  );
}
function explode(target) {
  const to = target ?? (active().ex > 0.001 ? 0 : 1);
  stopMotion();
  choose(null);
  let hero = currentView === 0 || cargoCam > 0.01 || apuCam > 0.01,
    pose = hero ? { az: -0.836, el: mix(0.311, 0.378, to), orth: 0, zoom: 1, panX: 0, panY: 0 } : {};
  if (hero) currentView = 0;
  animate({ ...pose, ex: to, open: 0, apuCam: 0, cargoCam: 0 }, 1250);
}
function ramp() {
  let to = active().open > 0.01 ? 0 : 1;
  stopMotion();
  choose(null);
  currentView = to ? -1 : 0;
  animate(
    {
      az: to ? pi / 2 - 0.017 : -0.836,
      el: to ? 0.034 : 0.311,
      ex: 0,
      open: to,
      zoom: 1,
      panX: 0,
      panY: 0,
      apuCam: 0,
      cargoCam: to,
      orth: 0,
    },
    1480,
  );
}
function showLabels() {
  labels = !labels;
  if (isolated) choose(null);
  press("#labels", labels);
  refresh();
}
function changeZoom(f, x = W / 2, y = H / 2) {
  let prev = zoom;
  zoom = clamp(f * prev, 0.28, 15);
  let k = zoom / prev;
  let cx = W / 2 + ((boxOpen || selected) && W >= 920 ? 162 : 0),
    cy = H / 2 - 18;
  panX = (panX + cx - x) * k + x - cx;
  panY = (panY + cy - y) * k + y - cy;
  refresh();
}
function setHover(id) {
  if (hover !== id) {
    hover = id;
    style();
  }
}
function jump(dir) {
  choose(groups[(groups.indexOf(byId[selected]) + dir + groups.length) % groups.length].id, !!isolated);
}
function pointer() {
  let touches = new Map(),
    startX,
    startY,
    pan = false,
    hoverTime = 0,
    ray = new T.Raycaster();
  function hit(x, y) {
    ray.setFromCamera(new T.Vector2((2 * x) / W - 1, 1 - (2 * y) / H), cam);
    let hits = ray.intersectObjects(
      groups.filter((o) => o.g.visible).map((o) => o.g),
      true,
    );
    return hits[0]?.object.userData.owner;
  }
  function pair() {
    let [a, b] = [...touches.values()];
    return [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(a.x - b.x, a.y - b.y)];
  }
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    if (e.button > 2) return;
    if (!$("#presets").hidden) {
      closeMenu();
      return;
    }
    spin(false);
    setHover(null);
    $("#tip").hidden = true;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add("drag");
    if (touches.size === 1) {
      startX = e.clientX;
      startY = e.clientY;
      dragged = false;
      pan = e.button === 2 || e.button === 1 || e.shiftKey;
    } else dragged = true;
  };
  canvas.onpointermove = (e) => {
    let x = e.clientX,
      y = e.clientY,
      a = touches.get(e.pointerId);
    if (!a) {
      if (touches.size || e.pointerType !== "mouse" || auto || anim || isolated) return;
      if (performance.now() - hoverTime > 55) {
        hoverTime = performance.now();
        let o = hit(x, y);
        setHover(o?.id || null);
        let tip = $("#tip");
        tip.hidden = !o || selected === o.id;
        if (o) tip.textContent = o.name;
        canvas.style.cursor = o ? "pointer" : "grab";
      }
      $("#tip").style.transform = "translate(" + Math.min(W - 155, x + 17) + "px," + (y - 35) + "px)";
      return;
    }
    let q = touches.size === 2 ? pair() : null,
      dx = x - a.x,
      dy = y - a.y;
    a.x = x;
    a.y = y;
    if (!dragged && Math.hypot(x - startX, y - startY) < 4) return;
    anim = null;
    dragged = true;
    if (q) {
      let b = pair();
      changeZoom(b[2] / Math.max(q[2], 1), q[0], q[1]);
      panX += b[0] - q[0];
      panY += b[1] - q[1];
    } else if (pan) {
      panX += dx;
      panY += dy;
    } else {
      currentView = -1;
      az -= dx * 0.006;
      el = clamp(el + dy * 0.006, -pi / 2 + 0.0001, pi / 2 - 0.0001);
    }
    refresh();
  };
  canvas.onpointerleave = () => {
    $("#tip").hidden = true;
    setHover(null);
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.delete(e.pointerId);
    if (!touches.size) {
      canvas.classList.remove("drag");
      canvas.style.cursor = "grab";
      if (!dragged && !pan && e.type === "pointerup") {
        let o = hit(e.clientX, e.clientY);
        if (isolated) {
          if (!o) choose(null);
        } else choose(o && o.id !== selected ? o.id : null);
      }
    }
  };
  canvas.ondblclick = (e) => {
    let o = hit(e.clientX, e.clientY);
    if (o && !isolated) choose(o.id, true);
    else if (isolated) choose(null);
    else reset();
  };
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      stopMotion();
      changeZoom(
        Math.exp(-e.deltaY * (e.deltaMode ? 0.027 : e.ctrlKey ? 0.011 : 0.0019)),
        e.clientX,
        e.clientY,
      );
    },
    { passive: false },
  );
}
function labelsDraw() {
  let pins = $("#pinLayer"),
    lines = $("#leaders");
  let visible = labels && !isolated;
  let guide = ex > 0.018 && !isolated;
  pins.hidden = !visible;
  if (!visible && !guide) {
    lines.innerHTML = "";
    return;
  }
  function screen(pt) {
    let p = pt.clone().project(cam);
    return [(p.x + 1) * 0.5 * W, (1 - p.y) * 0.5 * H];
  }
  let svg = "",
    taken = [],
    spots = [];
  let candidates = groups.filter((o) =>
    W < 600
      ? [
          "hull",
          "radome",
          "wingL",
          "wingR",
          "engine1",
          "engine4",
          "mainL",
          "fin",
          "ramp",
          "stabL",
        ].includes(o.id)
      : ex > 0.4 ||
        [
          "hull",
          "wingL",
          "wingR",
          "radome",
          "engine1",
          "engine4",
          "fin",
          "stabL",
          "noseGear",
          "mainL",
          "ramp",
        ].includes(o.id),
  );
  if (ex <= 0.4 && el > 0.5)
    candidates = candidates.filter((o) => !["ramp", "mainL", "noseGear"].includes(o.id));
  if (apuCam > 0.5) candidates = [byId.apu];
  else if (!candidates.includes(byId.apu) && (ex > 0.4 || (direction.z < -0.45 && el < 0.05)))
    candidates.push(byId.apu);
  if (open > 0.5 && cargoCam > 0.5)
    candidates = groups.filter((o) => ["door", "ramp", "toes"].includes(o.id));
  let anchors = new Map();
  for (let o of groups) {
    let anchored = o.anchor.clone().sub(o.base).applyMatrix4(o.g.matrixWorld);
    let [x, y] = screen(anchored);
    anchors.set(o, [x, y]);
    if (guide && o.id !== "hull") {
      let d = o.delta.length(),
        p = anchored.clone().addScaledVector(o.delta, -ex * 0.9);
      let [xx, yy] = screen(p);
      let selectedPart = selected === o.id || hover === o.id;
      if (
        selectedPart ||
        (!visible &&
          [
            "engine1",
            "engine2",
            "engine3",
            "engine4",
            "radome",
            "fin",
            "noseGear",
            "mainL",
            "mainR",
            "stabL",
            "stabR",
            "apu",
            "podR",
            "podL",
            "ramp",
            "door",
            "toes",
            "wingL",
            "wingR",
          ].includes(o.id))
      ) {
        let start = selectedPart ? 0 : 0.04,
          stop = selectedPart ? 1 : 0.94;
        svg +=
          '<path d="M' +
          mix(xx, x, start) +
          " " +
          mix(yy, y, start) +
          "L" +
          mix(xx, x, stop) +
          " " +
          mix(yy, y, stop) +
          '" fill="none" stroke="' +
          (selectedPart ? "#fa5023" : "#637989") +
          '" stroke-width="' +
          (selectedPart ? 1.45 : 0.89) +
          '" stroke-dasharray="3 4" opacity="' +
          (selectedPart ? 0.8 : ex * 0.52) +
          '"/>';
      }
    }
    if (visible) spots.push([x, y]);
  }
  if (visible) {
    for (let o of groups) o.pin.hidden = true;
    let top = H > 640 ? 95 : 59,
      bottom = H - (W <= 600 ? 150 : H > 640 ? 123 : 78),
      minX = (boxOpen || selected) && W >= 920 ? 334 : 12,
      maxX = W - 16;
    for (let o of candidates) {
      let [x, y] = anchors.get(o);
      if (x < minX || x > maxX || y < top - 40 || y > bottom + 28) continue;
      let w = o.w,
        h = 26,
        dir = x > W / 2 ? 1 : -1,
        vert = y > H / 2 ? 1 : -1;
      let best = null,
        cost = Infinity;
      if (o.id === "apu" && apuCam > 0.95 && W >= 750) {
        let cy = clamp(y + scale * 2.03, top + 20, bottom - 18),
          cx = clamp(x + scale * 0.78, minX + w / 2, maxX - w / 2);
        best = [cx - w / 2, cy - 13, cx + w / 2, cy + 13];
        cost = -1;
      }
      for (let r of [62, 101, 150, 194, 247])
        for (let [ux, uy] of [
          [0.77, 0.72],
          [1, 0.18],
          [0.48, 0.98],
          [0.8, -0.65],
          [-0.76, 0.67],
          [0.14, -1],
          [-0.96, -0.12],
          [-0.47, -0.94],
        ]) {
          let cx = clamp(x + dir * (ux * r + Math.sign(ux) * w * 0.32), minX + w / 2, maxX - w / 2),
            cy = clamp(y + vert * uy * r, top + 13, bottom - 13);
          let x1 = cx - w / 2,
            y1 = cy - h / 2,
            x2 = cx + w / 2,
            y2 = cy + h / 2;
          if (
            taken.some((a) => a[0] - 6 < x2 && a[2] + 6 > x1 && a[1] - 6 < y2 && a[3] + 6 > y1) ||
            spots.some(([a, b]) => a > x1 - 13 && a < x2 + 13 && b > y1 - 13 && b < y2 + 13)
          )
            continue;
          if (x2 > W - 92 && Math.abs(cy - H * 0.49) < 130) continue;
          let val =
            Math.hypot(cx - x, cy - y) -
            0.35 * (Math.hypot(cx - W / 2, cy - H / 2) - Math.hypot(x - W / 2, y - H / 2));
          if (val < cost) {
            best = [x1, y1, x2, y2];
            cost = val;
          }
        }
      if (!best) continue;
      taken.push(best);
      o.pin.hidden = false;
      let [a, b, c, d] = best;
      o.pin.style.transform = "translate(" + Math.round(a) + "px," + Math.round(b) + "px)";
      let u = clamp(x, a + 6, c - 6),
        v = clamp(y, b + 4, d - 4);
      svg +=
        '<path fill="none" stroke="#566d7c" stroke-width=".93" d="M' +
        x +
        " " +
        y +
        "L" +
        u +
        " " +
        v +
        '"/><circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="3.2" fill="#fc5f2a" stroke="#fff" stroke-width="1.3"/>';
    }
  }
  lines.innerHTML = svg;
}
function overlays() {
  document.body.classList.toggle(
    "detail",
    !isolated && (apuCam > 0.29 || cargoCam > 0.6 || zoom > 1.36),
  );
  let r = Math.round(ex * 100);
  $("#range").value = ex * 100;
  $("#range").style.setProperty("--pct", ex * 100 + "%");
  $("#slide output").textContent = r + "%";
  $("#explode span").textContent = active().ex > 0.001 ? "Assemble" : "Explode";
  press("#ramp", active().open > 0.01);
  labelsDraw();
  if (W > 1050) {
    let axes = [
      ["X", V(1), "#dc6036"],
      ["Y", V(0, 1), "#398574"],
      ["Z", V(0, 0, 1), "#47799c"],
    ].sort((a, b) => direction.dot(a[1]) - direction.dot(b[1]));
    let svg = "";
    for (let [name, a, color] of axes) {
      let x = right.dot(a),
        y = -up.dot(a);
      if (Math.hypot(x, y) < 0.14) continue;
      svg +=
        '<path stroke="' +
        color +
        '" d="M0 0L' +
        x * 29 +
        " " +
        y * 29 +
        '" stroke-width="1.6"/><circle cx="' +
        x * 29 +
        '" cy="' +
        y * 29 +
        '" r="2.65" fill="' +
        color +
        '"/><text x="' +
        x * 41 +
        '" y="' +
        (y * 41 + 3) +
        '" fill="' +
        color +
        '" text-anchor="middle" font-family="Menlo,monospace" font-size="10">' +
        name +
        "</text>";
    }
    $("#axis").innerHTML = svg + '<circle cx="0" cy="0" r="3.1" fill="#435361"/>';
    let n =
      [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500]
        .filter((x) => x * scale < 135)
        .at(-1) || 0.001;
    $("#measure span").textContent = n < 1 ? n * 100 + " cm" : n + " m";
    $("#measure div").style.width = scale * n + "px";
  }
}
// The fragment holds only the view. No account or storage is needed to share it.
const fields = [
  ["az", -tau, tau],
  ["el", -pi / 2, pi / 2],
  ["zoom", 0.28, 15],
  ["ex", 0, 1],
  ["open", 0, 1],
  ["panX", -24, 24],
  ["panY", -24, 24],
  ["apuCam", 0, 1],
  ["cargoCam", 0, 1],
  ["orth", 0, 1],
];
function linkForView() {
  const data = { ...active() };
  data.panX /= W;
  data.panY /= H;
  data.az %= tau;
  const base = location.origin + location.pathname;
  const close = (a, b) => Math.abs(a - b) < 0.0001;
  if (data.panX === 0 && data.panY === 0 && data.zoom === 1 && !isolated && !data.orth) {
    if (!selected && !labels && close(data.az, -0.836) && !data.open && !data.cargoCam && !data.apuCam) {
      if (!data.ex && close(data.el, 0.311)) return base;
      if (data.ex === 1 && close(data.el, 0.378)) return base + "#exploded";
    }
    if (
      selected === "apu" &&
      labels &&
      data.apuCam === 1 &&
      close(data.az, -2.96) &&
      close(data.el, -0.151)
    )
      return base + "#apu";
    if (
      !selected &&
      !labels &&
      data.cargoCam === 1 &&
      close(data.az, pi / 2 - 0.017) &&
      close(data.el, 0.034)
    )
      return base + "#ramp";
  }
  const pose = fields.map(([k]) => +data[k].toFixed(5)).join(",");
  const params = new URLSearchParams();
  if (selected) params.set("part", selected);
  if (isolated) params.set("solo", "1");
  if (labels) params.set("labels", "1");
  params.set("view", String(currentView));
  return base + "#pose=" + pose + "&" + params;
}
function followLink() {
  stopMotion();
  choose(null);
  currentView = 0;
  labels = false;
  press("#labels", false);
  assign({
    az: -0.836,
    el: 0.311,
    zoom: 1,
    ex: 0,
    open: 0,
    panX: 0,
    panY: 0,
    apuCam: 0,
    cargoCam: 0,
    orth: 0,
  });
  refresh(true);
  const hash = location.hash.slice(1);
  if (hash === "apu") return cameraView(6);
  if (hash === "exploded" || hash === "explode") return explode(1);
  if (hash === "ramp") return ramp();
  const p = new URLSearchParams(hash);
  if (!p.has("pose")) return;
  const values = p.get("pose").split(",").map(Number);
  if (values.length !== fields.length || !values.every(Number.isFinite)) return;
  const state = {};
  fields.forEach(([k, min, max], i) => (state[k] = clamp(values[i], min, max)));
  state.panX *= W;
  state.panY *= H;
  const part = p.get("part");
  if (part && Object.hasOwn(byId, part)) choose(part, p.get("solo") === "1");
  const view = Number(p.get("view"));
  currentView = Number.isInteger(view) && view >= 0 && view < views.length ? view : -1;
  labels = p.get("labels") === "1";
  press("#labels", labels);
  assign(state);
  style();
  refresh(true);
}
let toast;
async function share() {
  const url = linkForView();
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title: "C-17A Globemaster III · 3D Explorer", url });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    const msg = $("#copied");
    msg.textContent = "Link to this view copied";
    msg.hidden = false;
    clearTimeout(toast);
    toast = setTimeout(() => (msg.hidden = true), 2300);
  } catch {
    const field = $("#copyBox input");
    field.value = url;
    $("#copyBox").showModal();
    field.select();
  }
}

function start() {
  $("#share").onclick = share;
  $("#copyBox button").onclick = () => $("#copyBox").close();
  $("#copyBox input").onclick = (e) => e.target.select();
  window.addEventListener("hashchange", followLink);

  for (let b of $$("[data-i]")) b.insertAdjacentHTML("afterbegin", icon(b.dataset.i));
  for (let [i, [label, key]] of views.entries()) {
    let b = document.createElement("button");
    b.innerHTML = icon(key) + label + "<span>" + (i + 1) + "</span>";
    b.onclick = () => cameraView(i);
    $("#presets").append(b);
  }
  for (let [i, o] of groups.entries()) {
    let title = {
      0: "Airframe",
      4: "Propulsion",
      8: "Undercarriage",
      13: "Cargo system",
      16: "Tail assembly",
      19: "Auxiliary power",
    }[i];
    if (title) $("#partsList").insertAdjacentHTML("beforeend", '<div class="small">' + title + "</div>");
    let b = document.createElement("button");
    b.dataset.id = o.id;
    b.innerHTML = "<b>" + idx(o) + "</b>" + o.name + '<span class="iso">Inspect</span>';
    b.onclick = () =>
      o.id === "apu" && !isolated && ex < 0.02 ? cameraView(6) : choose(o.id, !!isolated);
    b.onpointerenter = () => setHover(o.id);
    b.onpointerleave = () => setHover(null);
    $("#partsList").append(b);
    let pin = document.createElement("button");
    pin.innerHTML = "<b>" + idx(o) + "</b>" + o.name;
    pin.onclick = () => choose(o.id);
    $("#pinLayer").append(pin);
    o.pin = pin;
    o.w = pin.offsetWidth;
  }
  $("#views").onclick = () => {
    let e = $("#presets");
    e.hidden = !e.hidden;
    $("#views").setAttribute("aria-expanded", !e.hidden);
    $$("#presets button").forEach((b, i) => b.setAttribute("aria-pressed", currentView === i));
  };
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest("#presets,#views")) closeMenu();
  });
  $("#explode").onclick = () => explode();
  $("#ramp").onclick = ramp;
  $("#range").oninput = (e) => {
    let v = Number(e.target.value) / 100;
    stopMotion();
    if (isolated) choose(null);
    if (cargoCam > 0.02 || apuCam > 0.02) {
      az = -0.836;
      el = 0.311;
      currentView = 0;
      zoom = 1;
      panX = panY = 0;
    }
    if (currentView === 0) el = mix(0.311, 0.378, v);
    open = 0;
    apuCam = cargoCam = 0;
    ex = v;
    refresh(true);
  };
  $("#reset").onclick = reset;
  $("#plus").onclick = () => {
    stopMotion();
    changeZoom(1.24);
  };
  $("#minus").onclick = () => {
    stopMotion();
    changeZoom(1 / 1.24);
  };
  $("#parts").onclick = () => drawer(!boxOpen);
  $("#drawer .close").onclick = () => drawer(false);
  $("#spin").onclick = () => {
    anim = null;
    spin(!auto);
  };
  $("#labels").onclick = showLabels;
  $("#isolate").onclick = () => choose(selected, !isolated);
  $("#prev").onclick = () => jump(-1);
  $("#next").onclick = () => jump(1);
  $("#card .close").onclick = () => {
    if (apuCam > 0.95) reset();
    else choose(null);
  };
  $("#info").onclick = () => $("#about").showModal();
  $("#about .close").onclick = () => $("#about").close();
  $("#full").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $("#full").hidden = true;
    }
  };
  if (!document.fullscreenEnabled) $("#full").hidden = true;
  pointer();
  const desktopHelp = $("#help").innerHTML;
  function updateHelp() {
    $("#help").innerHTML =
      matchMedia("(pointer: coarse)").matches || W < 601
        ? "Drag to orbit<span>·</span>Pinch to zoom<span>·</span>Tap to inspect"
        : desktopHelp;
  }
  window.onresize = () => {
    resize();
    updateHelp();
    refresh();
  };
  updateHelp();
  window.onkeydown = (e) => {
    if ($("#copyBox").open || $("#about").open || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.type === "range" && e.key.startsWith("Arrow")) return;
    let k = e.key.toLowerCase();
    if (k === "escape") {
      if (!$("#presets").hidden) closeMenu();
      else if (boxOpen) drawer(false);
      else if (apuCam > 0.95) reset();
      else choose(null);
      return;
    }
    if (k === " " && e.target.closest("button")) return;
    if (k >= "1" && k <= "7" && k.length === 1) cameraView(+k - 1);
    else if (k === "e") explode();
    else if (k === "r") reset();
    else if (k === "p") drawer(!boxOpen);
    else if (k === "l") showLabels();
    else if (k === "c") ramp();
    else if (k === " ") spin(!auto);
    else if (k === "=" || k === "+") changeZoom(1.16);
    else if (k === "-") changeZoom(1 / 1.16);
    else if (k.startsWith("arrow")) {
      stopMotion();
      currentView = -1;
      az += (k === "arrowleft" ? 1 : k === "arrowright" ? -1 : 0) * 0.105;
      el = clamp(
        el + (k === "arrowup" ? 0.09 : k === "arrowdown" ? -0.09 : 0),
        -pi / 2 + 0.0001,
        pi / 2 - 0.0001,
      );
      refresh();
    } else return;
    e.preventDefault();
  };
  if (location.hash) followLink();
  draw();
  $("#splash").remove();
  window.ready = true;
}
load().catch((e) => {
  window.viewerError(
    "The 3D model could not load. Check your connection and use a recent browser, or watch the video tour.",
  );
  console.error(e);
});
