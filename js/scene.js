// Love + New Year crackers, drawn with three.js. Works on phones: fewer sparks, tap to blast.
import * as THREE from "three";

export const fx = (() => {
  const off = { theme() {}, form() {}, clearForm() {}, finale() {} };
  try { return initScene(); } catch (e) { console.warn("Animation is off:", e); return off; }
})();

function initScene() {
  const canvas = document.getElementById("webglCanvas");
  const phone = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 600;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-50, 50, 50, -50, 0, 10);
  camera.position.z = 5;

  // The screen is always 100 units tall; the width depends on the phone or laptop.
  const H = 100;
  let W = 100;
  const uScale = { value: 1 };

  // ---------- one soft glowing dot, used for every spark ----------
  const glow = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, "rgba(255,255,255,1)");
    f.addColorStop(0.25, "rgba(255,255,255,0.65)");
    f.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = f;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();

  const material = new THREE.ShaderMaterial({
    uniforms: { uScale, uTex: { value: glow } },
    vertexShader: `
      attribute float size; attribute float alpha; attribute vec3 aColor;
      varying vec3 vC; varying float vA; uniform float uScale;
      void main() {
        vC = aColor; vA = alpha;
        gl_PointSize = size * uScale;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D uTex; varying vec3 vC; varying float vA;
      void main() { gl_FragColor = vec4(vC, texture2D(uTex, gl_PointCoord).a * vA); }`,
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending
  });

  function makeCloud(n) {
    const g = new THREE.BufferGeometry();
    const c = { position: new Float32Array(n * 3), aColor: new Float32Array(n * 3), size: new Float32Array(n), alpha: new Float32Array(n) };
    g.setAttribute("position", new THREE.BufferAttribute(c.position, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(c.aColor, 3));
    g.setAttribute("size", new THREE.BufferAttribute(c.size, 1));
    g.setAttribute("alpha", new THREE.BufferAttribute(c.alpha, 1));
    const pts = new THREE.Points(g, material);
    pts.frustumCulled = false;
    scene.add(pts);
    c.g = g;
    return c;
  }
  const touch = (c, colors = false) => {
    c.g.attributes.position.needsUpdate = true;
    c.g.attributes.size.needsUpdate = true;
    c.g.attributes.alpha.needsUpdate = true;
    if (colors) c.g.attributes.aColor.needsUpdate = true;
  };

  const rand = Math.random;
  const pick = (a) => a[(rand() * a.length) | 0];

  // ---------- twinkling stars ----------
  const STARS = 150;
  const stars = makeCloud(STARS);
  const starPos = Array.from({ length: STARS }, () => ({ nx: rand() - 0.5, ny: rand() - 0.5, ph: rand() * 6.28 }));
  for (let i = 0; i < STARS; i++) {
    stars.aColor.set([0.85, 0.85, 1], i * 3);
    stars.size[i] = 0.5 + rand() * 0.7;
  }

  // ---------- sparks (crackers) ----------
  const CAP = phone ? 6500 : 13000;
  const S = makeCloud(CAP);
  const vx = new Float32Array(CAP), vy = new Float32Array(CAP);
  const life = new Float32Array(CAP), maxLife = new Float32Array(CAP), base = new Float32Array(CAP);
  const grav = new Float32Array(CAP), drag = new Float32Array(CAP), twk = new Float32Array(CAP);
  let head = 0, colorsDirty = false;
  const G = 9;

  // twinkle: >=0 sparkle phase, -1 steady, -2 flash (fades from the start)
  function spark(x, y, dx, dy, c, size, lf, gr = 1, dg = 1.6, tw = -1) {
    const i = head;
    head = (head + 1) % CAP;
    S.position[i * 3] = x; S.position[i * 3 + 1] = y;
    vx[i] = dx; vy[i] = dy;
    life[i] = maxLife[i] = lf;
    base[i] = size; grav[i] = gr; drag[i] = dg; twk[i] = tw;
    const j = 0.88 + rand() * 0.12;
    S.aColor[i * 3] = c[0] * j; S.aColor[i * 3 + 1] = c[1] * j; S.aColor[i * 3 + 2] = c[2] * j;
    S.size[i] = size; S.alpha[i] = 1;
    colorsDirty = true;
  }

  function updateSparks(dt, t) {
    for (let i = 0; i < CAP; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) { S.alpha[i] = 0; S.size[i] = 0; continue; }
      const k = Math.exp(-drag[i] * dt);
      vx[i] *= k; vy[i] = vy[i] * k - G * grav[i] * dt;
      S.position[i * 3] += vx[i] * dt; S.position[i * 3 + 1] += vy[i] * dt;
      const f = life[i] / maxLife[i];
      let a = twk[i] === -2 ? f * f : Math.min(1, f / 0.4);
      if (twk[i] >= 0) a *= 0.55 + 0.45 * Math.sin(t * 24 + twk[i]);
      S.alpha[i] = a;
      S.size[i] = base[i] * (0.45 + 0.55 * f);
    }
  }

  // ---------- colours and shapes ----------
  const PAL = {
    love: [[1, .2, .45], [1, .4, .6], [.95, .1, .3], [1, .7, .8], [1, .75, .55]],
    gold: [[1, .8, .3], [1, .92, .65], [1, .65, .2], [1, 1, .9]],
    cool: [[.5, .7, 1], [.7, .5, 1], [.4, 1, .9]]
  };
  const palFor = (th) => (th === "gold" ? PAL.gold : th === "mix" ? [...PAL.love, ...PAL.gold, ...PAL.cool] : PAL.love);
  const SHAPES = {
    love: [["heart", .4], ["peony", .3], ["double", .2], ["ring", .1]],
    gold: [["peony", .35], ["willow", .3], ["double", .2], ["ring", .15]],
    mix: [["heart", .2], ["peony", .25], ["willow", .2], ["double", .2], ["ring", .15]]
  };
  function shapeFor(th) {
    let r = rand();
    for (const [name, w] of SHAPES[th]) { if ((r -= w) <= 0) return name; }
    return "peony";
  }

  function sphere(x, y, n, speed, c, lf, gr = 0.6, dg = 1.6, sz = 1.5) {
    for (let k = 0; k < n; k++) {
      const a = rand() * 6.2832, s = speed * (0.82 + rand() * 0.18);
      spark(x, y, Math.cos(a) * s, Math.sin(a) * s, c, sz, lf * (0.8 + rand() * 0.4), gr, dg, rand() < 0.5 ? rand() * 6.28 : -1);
    }
  }
  function heartShell(x, y, n, kk, c, lf, sz = 1.6) {
    for (let k = 0; k < n; k++) {
      const t = (k / n) * 6.2832;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      spark(x, y, hx * kk, (hy + 1.5) * kk, c, sz, lf, 0.25, 1.7, k % 3 === 0 ? rand() * 6.28 : -1);
    }
  }

  function burst(x, y, shape, pal) {
    const sc = phone ? 0.8 : 1;
    const c = pick(pal), c2 = pick(pal);
    spark(x, y, 0, 0, c, 15, 0.28, 0, 1, -2);            // flash of light
    if (shape === "heart") {
      heartShell(x, y, phone ? 70 : 100, 1.4 * sc, c, 2.3);
      heartShell(x, y, phone ? 36 : 50, 0.76 * sc, c2, 2.0, 1.4);
    } else if (shape === "ring") {
      for (let k = 0; k < 64; k++) {
        const a = (k / 64) * 6.2832;
        spark(x, y, Math.cos(a) * 24 * sc, Math.sin(a) * 24 * sc, c, 1.6, 1.9, 0.4, 1.6, -1);
      }
    } else if (shape === "willow") {
      sphere(x, y, phone ? 55 : 80, 19 * sc, PAL.gold[0], 2.9, 0.9, 0.9, 1.3);
    } else if (shape === "double") {
      sphere(x, y, phone ? 70 : 100, 26 * sc, c, 2.0);
      sphere(x, y, phone ? 36 : 54, 13 * sc, c2, 1.8);
    } else {
      sphere(x, y, phone ? 80 : 120, 27 * sc, c, 2.0);
    }
  }

  // ---------- rockets, auto crackers, finale, tap ----------
  const rockets = [];
  function launch(x, ty, shape, pal) {
    rockets.push({ x, y: -H / 2 - 1, vx: (rand() - 0.5) * 3, vy: 48 + rand() * 14, ty, shape, pal });
  }
  function updateRockets(dt) {
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.x += r.vx * dt; r.y += r.vy * dt;
      for (let k = 0; k < 2; k++) spark(r.x + (rand() - 0.5) * 0.4, r.y, (rand() - 0.5) * 3, -8 - rand() * 8, [1, .75, .4], 0.9, 0.45, 0.2, 2.2);
      spark(r.x, r.y, 0, 0, [1, .95, .8], 1.5, 0.08, 0, 1);
      if (r.y >= r.ty) { burst(r.x, r.y, r.shape, r.pal); rockets.splice(i, 1); }
    }
  }

  let theme = "love", rate = 2.2, auto = 0.6, clockT = 0;
  const queue = [];
  const later = (sec, fn) => queue.push({ t: clockT + sec, fn });

  function randomShell() {
    launch((rand() * 2 - 1) * W * 0.38, 8 + rand() * 32, shapeFor(theme), palFor(theme));
  }
  function finale() {
    for (let k = 0; k < 14; k++) later(k * 0.22, () => launch((rand() * 2 - 1) * W * 0.4, 4 + rand() * 36, k % 3 === 0 ? "heart" : shapeFor("mix"), palFor("mix")));
  }

  let lastTap = 0;
  canvas.addEventListener("pointerdown", (e) => {
    const now = performance.now();
    if (now - lastTap < 160) return;
    lastTap = now;
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * W;
    const y = (0.5 - (e.clientY - r.top) / r.height) * H;
    launch(x, Math.max(y, -25), rand() < 0.5 ? "heart" : shapeFor(theme), palFor(theme));
  });

  // ---------- shapes made of dots: heart, AP, HAPPY NEW YEAR 2027 ----------
  const FN = phone ? 2600 : 4200;
  const F = makeCloud(FN);
  const fvx = new Float32Array(FN), fvy = new Float32Array(FN), delay = new Float32Array(FN), phase = new Float32Array(FN);
  const fox = new Float32Array(FN), foy = new Float32Array(FN);      // where each dot should be, from the centre
  const fcol = new Float32Array(FN * 3);                              // colours it is moving towards
  for (let i = 0; i < FN; i++) phase[i] = rand() * 6.28;
  const CX = 0, CY = 11;
  let fSize = 1, fAlpha = 0, fTarget = 0, pulse = false, current = null, pending = null, fontReady = false;
  const bank = {};

  function textPixels(lines) {
    const cw = 1200, ch = 900;
    const c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    const g = c.getContext("2d", { willReadFrequently: true });
    const fam = "'Luckiest Guy', Impact, sans-serif";
    let fs = 220;
    g.font = `${fs}px ${fam}`;
    const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    if (widest > cw * 0.92) fs = Math.floor((fs * cw * 0.92) / widest);
    g.font = `${fs}px ${fam}`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff";
    const lh = fs * 0.95, y0 = ch / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((l, i) => g.fillText(l, cw / 2, y0 + i * lh));
    const d = g.getImageData(0, 0, cw, ch).data, pix = [];
    for (let y = 0; y < ch; y += 2) for (let x = 0; x < cw; x += 2) if (d[(y * cw + x) * 4 + 3] > 128) pix.push([x, -y]);
    return pix;
  }
  function heartPixels() {
    const pix = [];
    for (let k = 0; k < 4000; k++) {                       // outline, so the edge is crisp
      const t = rand() * 6.2832;
      if (k % 5 < 2) pix.push([16 * Math.pow(Math.sin(t), 3), 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]);
    }
    while (pix.length < 5000) {                             // inside
      const x = (rand() * 2 - 1) * 1.3, y = rand() * 2.6 - 1.3;
      if (Math.pow(x * x + y * y - 1, 3) - x * x * y * y * y <= 0) pix.push([x * 16, y * 14]);
    }
    return pix;
  }

  function colorOf(kind, ny) {
    if (kind === "heart") return rand() < 0.5 ? [1, .15, .4] : rand() < 0.6 ? [1, .35, .55] : [1, .6, .75];
    if (kind === "ap") return rand() < 0.5 ? [1, .72, .62] : rand() < 0.6 ? [1, .45, .65] : [1, .9, .85];
    return rand() < 0.7 ? [1, .78, .3] : [1, .95, .85];      // newyear: gold and white
  }

  function build(kind) {
    if (bank[kind]) return bank[kind];
    const pix = kind === "heart" ? heartPixels() : kind === "ap" ? textPixels(["AP"]) : textPixels(["HAPPY", "NEW YEAR", "2027"]);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of pix) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const pts = new Float32Array(FN * 2), col = new Float32Array(FN * 3);
    for (let i = 0; i < FN; i++) {
      const [x, y] = pix[(rand() * pix.length) | 0];
      pts[i * 2] = x - cx; pts[i * 2 + 1] = y - cy;
      col.set(colorOf(kind, (y - y0) / (y1 - y0)).map((v) => v * 0.8), i * 3);
    }
    return (bank[kind] = { pts, col, bw: x1 - x0, bh: y1 - y0 });
  }

  function fit() {
    if (!current) return;
    const b = build(current);
    const maxW = current === "heart" ? Math.min(W * 0.72, 46) : Math.min(W * 0.9, 84);
    const maxH = current === "newyear" ? 36 : 38;
    const s = Math.min(maxW / b.bw, maxH / b.bh);
    for (let i = 0; i < FN; i++) { fox[i] = b.pts[i * 2] * s; foy[i] = b.pts[i * 2 + 1] * s; }
  }

  function showForm(kind) {
    const wasHidden = fAlpha < 0.05;
    current = kind;
    pulse = kind === "heart";
    fSize = (kind === "heart" ? 1.4 : 0.8) * (phone ? 1 : 0.9);   // thin letters need smaller dots
    fit();
    const b = build(kind);
    fcol.set(b.col);
    for (let i = 0; i < FN; i++) {
      if (wasHidden) {
        const a = rand() * 6.2832, sp = 18 + rand() * 50;       // explode out, then fly into shape
        F.position[i * 3] = CX + (rand() - 0.5) * 4; F.position[i * 3 + 1] = CY + (rand() - 0.5) * 4;
        fvx[i] = Math.cos(a) * sp; fvy[i] = Math.sin(a) * sp;
        delay[i] = 0.15 + rand() * 0.35;
        F.aColor.set(b.col.subarray(i * 3, i * 3 + 3), i * 3);
      } else {
        delay[i] = rand() * 0.25;
      }
    }
    fTarget = 1;
  }

  function updateForm(dt, t) {
    fAlpha += (fTarget - fAlpha) * Math.min(1, dt * 3);
    if (fAlpha < 0.01 && fTarget === 0) { if (F.size[0] !== 0) F.size.fill(0); return; }
    const s = pulse ? 1 + 0.05 * Math.pow(Math.max(0, Math.sin(t * 3.4)), 6) : 1;
    const sz = fSize, k = Math.min(1, dt * 4);
    for (let i = 0; i < FN; i++) {
      const p = i * 3;
      if (delay[i] > 0) {
        delay[i] -= dt;
        const d = Math.exp(-2 * dt); fvx[i] *= d; fvy[i] *= d;
      } else {
        fvx[i] += (CX + fox[i] * s - F.position[p]) * 40 * dt;
        fvy[i] += (CY + foy[i] * s - F.position[p + 1]) * 40 * dt;
        const d = Math.exp(-6 * dt); fvx[i] *= d; fvy[i] *= d;
      }
      F.position[p] += fvx[i] * dt; F.position[p + 1] += fvy[i] * dt;
      F.aColor[p] += (fcol[p] - F.aColor[p]) * k;
      F.aColor[p + 1] += (fcol[p + 1] - F.aColor[p + 1]) * k;
      F.aColor[p + 2] += (fcol[p + 2] - F.aColor[p + 2]) * k;
      F.alpha[i] = fAlpha * (0.72 + 0.28 * Math.sin(t * 4 + phase[i]));
      F.size[i] = sz;
    }
    touch(F, true);
  }

  // ---------- size ----------
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.75 : 2));
    renderer.setSize(w, h, false);
    W = H * (w / h);
    camera.left = -W / 2; camera.right = W / 2; camera.top = H / 2; camera.bottom = -H / 2;
    camera.updateProjectionMatrix();
    uScale.value = canvas.height / H;
    starPos.forEach((s, i) => { stars.position[i * 3] = s.nx * W; stars.position[i * 3 + 1] = s.ny * H; });
    fit();
  }
  addEventListener("resize", resize);
  addEventListener("orientationchange", () => setTimeout(resize, 250));
  resize();

  // ---------- main loop ----------
  let last = performance.now() / 1000;
  renderer.setAnimationLoop(() => {
    const now = performance.now() / 1000;
    const dt = Math.min(now - last, 0.05);
    last = now; clockT += dt;

    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].t <= clockT) { queue[i].fn(); queue.splice(i, 1); }
    auto -= dt;
    if (auto <= 0) { randomShell(); auto = rate * (0.6 + rand() * 0.8); }
    updateRockets(dt);
    updateSparks(dt, clockT);
    touch(S, colorsDirty); colorsDirty = false;
    updateForm(dt, clockT);

    for (let i = 0; i < STARS; i++) stars.alpha[i] = 0.25 + 0.3 * Math.sin(clockT * 1.4 + starPos[i].ph);
    touch(stars, clockT < 0.1);
    renderer.render(scene, camera);
  });

  // The word shapes need the font, so wait for it first
  const fontTimer = new Promise((r) => setTimeout(r, 2500));
  Promise.race([document.fonts.load("200px 'Luckiest Guy'", "APHNEWYR2027"), fontTimer]).then(() => {
    fontReady = true;
    if (pending) { showForm(pending); pending = null; }
  });

  return {
    theme(name) {
      theme = name in SHAPES ? name : "love";
      rate = (theme === "gold" ? 1.7 : theme === "mix" ? 1.4 : 2.2) * (calm ? 2 : 1);
    },
    form(kind) { fontReady ? showForm(kind) : (pending = kind); },
    clearForm() { pending = null; fTarget = 0; },
    finale
  };
}
