/* d07 ものほしざお と だんち（3D・Angelo 生成 GLB を使用）
 * ベランダの物干し竿。洗濯ばさみを横に滑らせて離すと、遠くの団地が「見かけの大きさのまま」竿にぶら下がる（強制遠近）。
 * 夕方になると団地の窓に明かりがともり続ける。文字なし・タップとドラッグだけ・失敗なし。
 * 座標：Three.js（Y 上）。カメラは +z 側の部屋の中から -z 方向（町）を見る。
 */
(function () {
'use strict';
const THREE = window.THREE;
const Q = new URLSearchParams(location.search);
const FORCE_FALLBACK = Q.has('fallback');

// ------------------------------------------------------------------ utils
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInCubic = (t) => Math.pow(clamp(t, 0, 1), 3);
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

// ------------------------------------------------------------------ world layout
const CAM_POS = V3(0, 1.2, 7.0);
const PITCH = THREE.MathUtils.degToRad(3.9);   // 少し上を見る
const POLE_Z = -1.0;                            // 竿（手すりの外側）
const POLE_SY = 1.5;                            // GLB の竿を少し高くする
const BAR_Y = 2.25 * POLE_SY;                   // 竿の高さ
const RIG_Z = POLE_Z + 0.08;                    // 洗濯ばさみの奥行き
const POLE_MIN = -3.42, POLE_MAX = 3.42;
const POLE_DIST = CAM_POS.z - RIG_Z;
const TAN_H = 4.15 / POLE_DIST;                 // 竿の両端が入る横の画角
const BALCONY_Z = 0.8;                          // 手すりは BALCONY_Z - 1.55
const RAIL_TOP = 0.95;                          // 手すりの高さ（下は低い腰壁＋縦格子）
const GROUND_Y = -2.6;                          // 町の地面
const LOT_Z = -55;                              // 団地の並ぶ奥行き
const APT_S = 3.3;                              // 遠くの団地の拡大率
const LOT_XS = [0.31, 0.5, 0.69];               // 団地の画面上の横位置（割合）
const LOT_X = LOT_XS.map((xs) => (xs - 0.5) * 2 * TAN_H * (CAM_POS.z - LOT_Z));
const poleXFromScreen = (xs) => (xs - 0.5) * 2 * TAN_H * POLE_DIST;

// ------------------------------------------------------------------ renderer / scene / camera
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const MAX_PR = Math.min(window.devicePixelRatio || 1, 2);
let curPR = MAX_PR;
renderer.setPixelRatio(curPR);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd4ecfb, 90, 600);
const camera = new THREE.PerspectiveCamera(40, 1.43, 0.1, 1500);
camera.position.copy(CAM_POS);
camera.rotation.set(PITCH, 0, 0);
const VIEW = { w: 1, h: 1 };
function resize() {
  const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
  VIEW.w = w; VIEW.h = h;
  renderer.setSize(w, h, false);
  const aspect = w / h;
  const tanV = Math.max(TAN_H / aspect, 0.33);
  camera.aspect = aspect;
  camera.fov = (2 * Math.atan(tanV) * 180) / Math.PI;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();

// ------------------------------------------------------------------ lights
const hemi = new THREE.HemisphereLight(0xdff1ff, 0x9bbf86, 1.2);
scene.add(hemi);
const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.9);
keyLight.position.set(6, 14, 16);
keyLight.target.position.set(0, 0, -20);
scene.add(keyLight, keyLight.target);

// ------------------------------------------------------------------ canvas textures
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const TEX = {};
TEX.glass = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#f5f3ec'; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 6, 0, h - 6);
  gr.addColorStop(0, '#d2ecff'); gr.addColorStop(1, '#8fbfe6');
  g.fillStyle = gr; g.fillRect(6, 6, w - 12, h - 12);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath(); g.moveTo(12, 6); g.lineTo(24, 6); g.lineTo(10, h - 6); g.lineTo(6, h - 6); g.lineTo(6, 16); g.fill();
  g.fillStyle = '#f5f3ec'; g.fillRect(w / 2 - 2, 6, 4, h - 12);
});
function litTex(curtain, sil) {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#f3e6c8'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 6, 0, h - 6);
    gr.addColorStop(0, '#fff6c9'); gr.addColorStop(1, '#ffc15e');
    g.fillStyle = gr; g.fillRect(6, 6, w - 12, h - 12);
    if (sil === 'cat') {
      g.fillStyle = 'rgba(92,58,40,0.88)';
      g.beginPath(); g.ellipse(34, 48, 9, 9, 0, 0, 7); g.fill();
      g.beginPath(); g.arc(34, 34, 6.5, 0, 7); g.fill();
      g.beginPath(); g.moveTo(28, 31); g.lineTo(29, 23); g.lineTo(33, 29); g.fill();
      g.beginPath(); g.moveTo(40, 31); g.lineTo(39, 23); g.lineTo(35, 29); g.fill();
      g.lineWidth = 3; g.strokeStyle = 'rgba(92,58,40,0.88)'; g.lineCap = 'round';
      g.beginPath(); g.moveTo(42, 54); g.quadraticCurveTo(52, 52, 49, 42); g.stroke();
    } else if (sil === 'plant') {
      g.fillStyle = 'rgba(176,96,58,0.95)';
      g.beginPath(); g.moveTo(24, 46); g.lineTo(40, 46); g.lineTo(37, 58); g.lineTo(27, 58); g.fill();
      g.fillStyle = 'rgba(60,128,64,0.95)';
      for (const [x, y, r, a] of [[32, 36, 6, 0], [25, 38, 5, -0.6], [39, 38, 5, 0.6], [32, 28, 5, 0]]) {
        g.beginPath(); g.ellipse(x, y, r * 0.7, r * 1.3, a, 0, 7); g.fill();
      }
    } else if (sil === 'bear') {
      g.fillStyle = 'rgba(150,92,52,0.95)';
      g.beginPath(); g.ellipse(32, 50, 10, 9, 0, 0, 7); g.fill();
      g.beginPath(); g.arc(32, 35, 8, 0, 7); g.fill();
      g.beginPath(); g.arc(25, 28, 3.5, 0, 7); g.fill();
      g.beginPath(); g.arc(39, 28, 3.5, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,226,180,0.9)';
      g.beginPath(); g.ellipse(32, 38, 3.6, 2.6, 0, 0, 7); g.fill();
    } else if (sil === 'lamp') {
      g.fillStyle = 'rgba(255,255,240,0.95)';
      g.beginPath(); g.moveTo(26, 20); g.lineTo(38, 20); g.lineTo(42, 30); g.lineTo(22, 30); g.fill();
      g.strokeStyle = 'rgba(120,90,60,0.8)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(32, 6); g.lineTo(32, 20); g.stroke();
    }
    if (curtain) {
      g.fillStyle = curtain;
      g.beginPath(); g.moveTo(6, 6); g.lineTo(20, 6); g.quadraticCurveTo(13, 34, 16, h - 6); g.lineTo(6, h - 6); g.fill();
      g.beginPath(); g.moveTo(w - 6, 6); g.lineTo(w - 20, 6); g.quadraticCurveTo(w - 13, 34, w - 16, h - 6); g.lineTo(w - 6, h - 6); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(10, 6, 2, h - 12); g.fillRect(w - 12, 6, 2, h - 12);
    }
    g.fillStyle = '#f3e6c8'; g.fillRect(w / 2 - 2, 6, 4, h - 12);
  });
}
TEX.lit = [litTex('#ff9fbf', null), litTex('#8fd3a0', 'plant'), litTex('#8fb8ff', 'cat'), litTex('#ffb070', 'bear'), litTex(null, 'lamp'), litTex('#c7a0ff', null)];
TEX.star = canvasTex(64, 64, (g, w, h) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,250,210,0.9)'); gr.addColorStop(1, 'rgba(255,240,180,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 7 : 26;
    g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  g.fill();
});
TEX.halo = canvasTex(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.3, 'rgba(255,240,200,0.45)'); gr.addColorStop(1, 'rgba(255,220,160,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
TEX.moon = canvasTex(128, 128, (g, w, h) => {
  // 三日月は別キャンバスで切り抜いてから、光の輪の上に重ねる
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h;
  const m = c2.getContext('2d');
  m.fillStyle = '#fff6c2'; m.beginPath(); m.arc(64, 64, 30, 0, 7); m.fill();
  m.globalCompositeOperation = 'destination-out';
  m.beginPath(); m.arc(80, 54, 27, 0, 7); m.fill();
  const gr = g.createRadialGradient(64, 64, 20, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,250,210,0.32)'); gr.addColorStop(1, 'rgba(255,250,210,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.drawImage(c2, 0, 0);
});
TEX.ghost = canvasTex(128, 224, (g, w, h) => {
  roundRect(g, 8, 8, w - 16, h - 16, 14);
  g.fillStyle = 'rgba(255,255,255,0.22)'; g.fill();
  g.setLineDash([14, 10]); g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,0.95)'; g.stroke();
});
TEX.tile = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#efe7da'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(200,188,170,0.25)' : 'rgba(255,255,255,0.35)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  g.fillStyle = '#d6cbb9'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h);
});

// ------------------------------------------------------------------ sky dome / stars / sun / moon
const skyMat = new THREE.ShaderMaterial({
  uniforms: { top: { value: new THREE.Color('#6cb4ee') }, hor: { value: new THREE.Color('#d4ecfb') }, low: { value: new THREE.Color('#bcd9c0') } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 low; varying vec3 vP;\n' +
    'void main(){ float y = vP.y; vec3 c = y > 0.0 ? mix(hor, top, pow(clamp(y * 2.2, 0.0, 1.0), 0.75)) : mix(hor, low, clamp(-y * 8.0, 0.0, 1.0));\n' +
    'gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
  side: THREE.BackSide, depthWrite: false, fog: false,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), skyMat);
sky.renderOrder = -10;
scene.add(sky);

const starGeo = new THREE.BufferGeometry();
{
  const p = [];
  for (let i = 0; i < 260; i++) {
    const az = rand(-1.25, 1.25), el = rand(0.06, 0.75);
    p.push(Math.sin(az) * Math.cos(el) * 850, Math.sin(el) * 850 + 20, -Math.cos(az) * Math.cos(el) * 850);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
}
const starMat = new THREE.PointsMaterial({ color: 0xfffbe8, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
const stars = new THREE.Points(starGeo, starMat);
stars.renderOrder = -9;
scene.add(stars);

const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.halo, color: 0xfff1c8, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
sunHalo.renderOrder = -8;
scene.add(sunHalo);
const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.moon, transparent: true, depthWrite: false, fog: false }));
moon.renderOrder = -8;
scene.add(moon);

// ------------------------------------------------------------------ day / night
// T: 0=日の出, 0.25=昼, 0.5=日の入り, 0.75=真夜中
const SKY_KEYS = [
  // T,    top,       horizon,   low(地平の下), hemiSky, hemiGround, hemiI, keyColor, keyI, cloud, glass
  [0.00, '#5f7fc4', '#ffc9b0', '#9fb3c9', '#e9d2d8', '#8b9a86', 0.75, '#ffd2b8', 1.0, '#ffe2d8', '#c9cde6'],
  [0.06, '#6cb4ee', '#d4ecfb', '#bcd9c0', '#dff1ff', '#9bbf86', 1.2, '#fff4e2', 1.9, '#ffffff', '#ffffff'],
  [0.41, '#6cb4ee', '#d4ecfb', '#bcd9c0', '#dff1ff', '#9bbf86', 1.2, '#fff4e2', 1.9, '#ffffff', '#ffffff'],
  [0.47, '#7d98d8', '#ffd391', '#c9c19a', '#ffe3c4', '#a7a37e', 1.05, '#ffc98a', 1.6, '#fff0d6', '#ffe6c8'],
  [0.52, '#5b5aa8', '#ff8f62', '#a8879a', '#ffbfa0', '#8d7d82', 0.85, '#ff9a62', 1.15, '#ffc4a8', '#e8b6a4'],
  [0.57, '#2b3476', '#a85c8a', '#4f4a6e', '#a596cc', '#4d4a62', 0.66, '#b09ad8', 0.55, '#9a8ab8', '#6f6a96'],
  [0.63, '#132257', '#33458a', '#1f2a4e', '#7d8fd0', '#323850', 0.62, '#a3b6ee', 0.42, '#5a669a', '#3e4a7c'],
  [0.93, '#132257', '#33458a', '#1f2a4e', '#7d8fd0', '#323850', 0.62, '#a3b6ee', 0.42, '#5a669a', '#3e4a7c'],
  [0.97, '#3b58a0', '#e2a0a6', '#7d86a6', '#c0b8d8', '#6e7a7a', 0.6, '#ffc0b0', 0.7, '#e8c0c8', '#a8acd0'],
  [1.00, '#5f7fc4', '#ffc9b0', '#9fb3c9', '#e9d2d8', '#8b9a86', 0.75, '#ffd2b8', 1.0, '#ffe2d8', '#c9cde6'],
].map((k) => ({ t: k[0], top: new THREE.Color(k[1]), hor: new THREE.Color(k[2]), low: new THREE.Color(k[3]), hs: new THREE.Color(k[4]), hg: new THREE.Color(k[5]), hi: k[6], kc: new THREE.Color(k[7]), ki: k[8], cloud: new THREE.Color(k[9]), glass: new THREE.Color(k[10]) }));
const ENV = { top: new THREE.Color(), hor: new THREE.Color(), low: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color(), kc: new THREE.Color(), cloud: new THREE.Color(), glass: new THREE.Color(), hi: 1, ki: 1, night: 0 };
function nightness(T) {
  const u = T < 0.3 ? T + 1 : T;   // 0.3..1.3 に直して、明け方をまたいでもなめらかに
  if (u < 0.44) return 0;
  if (u < 0.6) return smooth((u - 0.44) / 0.16);
  if (u < 0.93) return 1;
  if (u < 1.04) return 1 - smooth((u - 0.93) / 0.11);
  return 0;
}
function evalEnv(T) {
  T = ((T % 1) + 1) % 1;
  let i = 0;
  while (i < SKY_KEYS.length - 2 && SKY_KEYS[i + 1].t <= T) i++;
  const a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
  const f = smooth((T - a.t) / Math.max(1e-6, b.t - a.t));
  for (const k of ['top', 'hor', 'low', 'hs', 'hg', 'kc', 'cloud', 'glass']) ENV[k].copy(a[k]).lerp(b[k], f);
  ENV.hi = lerp(a.hi, b.hi, f);
  ENV.ki = lerp(a.ki, b.ki, f);
  ENV.night = nightness(T);
}
// 自動で進む時間の速さ（1秒あたり）
function timeRate(T) {
  if (T >= 0.06 && T < 0.42) return 0.006;   // 昼 ≈ 60 秒
  if (T >= 0.42 && T < 0.56) return 0.0056;  // 夕方 ≈ 25 秒
  if (T >= 0.56 && T < 0.94) return 0.008;   // 夜 ≈ 48 秒
  return 0.008;                               // 明け方
}
const clock = { T: Q.has('t') ? clamp(parseFloat(Q.get('t')) || 0.25, 0, 0.999) : 0.25, speed: Q.has('speed') ? parseFloat(Q.get('speed')) || 1 : 1 };

// 太陽・月の通り道（画面 NDC での楕円）
const ARC = { rx: 0.78, ry: 0.92, cy: 0.0 };
function arcNdc(T) {
  // 昼 T∈[0,0.5]：太陽、夜 T∈[0.5,1]：月
  const u = T < 0.5 ? T / 0.5 : (T - 0.5) / 0.5;
  const a = Math.PI * (1 - u);
  return { x: ARC.rx * Math.cos(a), y: ARC.cy + ARC.ry * Math.sin(a) };
}
function horizonNdcY() {
  _v1.set(0, CAM_POS.y, -1000).project(camera);
  return _v1.y;
}
function ndcToWorld(nx, ny, dist, out) {
  out.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(dist).add(camera.position);
  return out;
}

// ------------------------------------------------------------------ sound (WebAudio・すべて合成)
const Sfx = (() => {
  let ac = null, master = null, noiseBuf = null;
  function ensure() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.55;
      const comp = ac.createDynamicsCompressor();
      master.connect(comp); comp.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.0, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  const ok = () => ac && ac.state === 'running';
  function tone(freq, dur, opt) {
    if (!ok()) return;
    opt = opt || {};
    const t0 = ac.currentTime + (opt.delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t0 + dur);
    const v = opt.vol == null ? 0.2 : opt.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (opt.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(dur, opt) {
    if (!ok()) return;
    opt = opt || {};
    const t0 = ac.currentTime + (opt.delay || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = opt.ftype || 'bandpass';
    f.frequency.setValueAtTime(opt.f || 1500, t0);
    if (opt.fto) f.frequency.exponentialRampToValueAtTime(opt.fto, t0 + dur);
    f.Q.value = opt.q || 1;
    const g = ac.createGain();
    const v = opt.vol == null ? 0.2 : opt.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (opt.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.05);
  }
  const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
  let lastWin = 0, lastSlide = 0, lastShimmer = 0;
  return {
    ensure,
    click() { noise(0.05, { f: 2600, q: 3, vol: 0.25 }); tone(1900, 0.05, { vol: 0.08, type: 'triangle' }); },
    open() { noise(0.06, { f: 1800, q: 2, vol: 0.18 }); tone(1200, 0.06, { vol: 0.06, type: 'triangle' }); },
    slide() {
      if (!ok() || ac.currentTime - lastSlide < 0.07) return;
      lastSlide = ac.currentTime;
      noise(0.05, { f: 3200, q: 4, vol: 0.05 });
    },
    snap() { noise(0.08, { f: 2300, q: 2, vol: 0.4 }); tone(1600, 0.09, { to: 700, vol: 0.12, type: 'square' }); },
    sparkle() { if (window.LYRIA) LYRIA.duck(0.56, 0.6); [0, 1, 2, 3].forEach((i) => tone([1046.5, 1318.5, 1568, 2093][i], 0.5, { delay: 0.07 * i, vol: 0.1 })); },
    whooshUp() { noise(0.45, { f: 350, fto: 2400, q: 1.2, vol: 0.18, attack: 0.12 }); tone(300, 0.4, { to: 900, vol: 0.05, attack: 0.1 }); },
    whooshDown() { noise(0.45, { f: 2400, fto: 350, q: 1.2, vol: 0.16, attack: 0.1 }); tone(900, 0.4, { to: 280, vol: 0.05, attack: 0.1 }); },
    plop() { tone(620, 0.22, { to: 210, vol: 0.25 }); noise(0.12, { f: 500, q: 1, vol: 0.12, delay: 0.02 }); },
    win(main) {
      if (!ok()) return;
      if (ac.currentTime - lastWin < (main ? 0.12 : 0.3)) return;
      lastWin = ac.currentTime;
      const f = pick(PENTA) * (main ? 1 : 2);
      tone(f, main ? 0.9 : 0.5, { vol: main ? 0.07 : 0.025 });
      tone(f * 2, main ? 0.5 : 0.3, { vol: main ? 0.02 : 0.008 });
    },
    flap() { noise(0.18, { ftype: 'lowpass', f: 900, vol: 0.28, attack: 0.01 }); },
    rustle() { noise(0.5, { ftype: 'highpass', f: 2500, vol: 0.08, attack: 0.1 }); noise(0.3, { ftype: 'highpass', f: 3500, vol: 0.06, delay: 0.15 }); },
    boing() { tone(260, 0.35, { to: 520, vol: 0.14 }); tone(520, 0.3, { to: 300, vol: 0.08, delay: 0.18 }); },
    wiggle() { tone(784, 0.12, { vol: 0.12, type: 'triangle' }); tone(1046.5, 0.16, { vol: 0.12, type: 'triangle', delay: 0.1 }); },
    shimmer() {
      if (!ok() || ac.currentTime - lastShimmer < 0.16) return;
      lastShimmer = ac.currentTime;
      tone(pick(PENTA) * 2, 0.4, { vol: 0.04 });
    },
    star() { tone(1568, 0.6, { vol: 0.08 }); tone(2349, 0.5, { vol: 0.05, delay: 0.08 }); },
    ripple() { tone(660, 0.25, { to: 990, vol: 0.06 }); },
    gust() { noise(1.8, { ftype: 'lowpass', f: 500, fto: 900, vol: 0.06, attack: 0.6 }); },
    chime() {
      // 夕方のオルゴール（オリジナルの短いメロディ）
      const n = [784, 659.25, 523.25, 587.33, 659.25, 783.99, 880, 783.99];
      const d = [0, 0.32, 0.64, 0.96, 1.28, 1.6, 1.92, 2.4];
      n.forEach((f, i) => { tone(f, 0.9, { delay: d[i], vol: 0.07 }); tone(f * 2, 0.4, { delay: d[i], vol: 0.015 }); });
    },
  };
})();

// ------------------------------------------------------------------ fallback scene（GLB が読めないとき：同じ名前・同じ構造の基本図形）
function buildFallback() {
  const root = new THREE.Group();
  root.name = 'Scene';
  const mat = (name, rgb, rough, metal, emi, es) => {
    const m = new THREE.MeshStandardMaterial({ name, roughness: rough == null ? 0.85 : rough, metalness: metal || 0 });
    m.color.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
    if (emi) { m.emissive.setRGB(emi[0], emi[1], emi[2], THREE.SRGBColorSpace); m.emissiveIntensity = es; }
    return m;
  };
  const M = {
    ground: mat('Ground', [0.55, 0.72, 0.45]), balcony: mat('Balcony', [0.85, 0.82, 0.78]),
    pole: mat('Pole', [0.65, 0.67, 0.7], 0.35, 0.7), apt1: mat('AptCream', [0.95, 0.9, 0.8]),
    apt2: mat('AptPink', [0.95, 0.75, 0.75]), apt3: mat('AptBlue', [0.7, 0.82, 0.95]),
    window: mat('WindowLit', [1.0, 0.85, 0.45], 0.3, 0, [1.0, 0.8, 0.35], 0.9), windowdark: mat('WindowDark', [0.35, 0.45, 0.6], 0.3),
    shirt: mat('Shirt', [1, 1, 1]), towel: mat('Towel', [0.45, 0.75, 1.0]), sock: mat('Sock', [1.0, 0.55, 0.6]),
    pin: mat('Clothespin', [1.0, 0.8, 0.2], 0.5), cloud: mat('Cloud', [1, 1, 1], 1.0),
    sun: mat('Sun', [1.0, 0.85, 0.3], 0.85, 0, [1.0, 0.8, 0.25], 1.0), tree: mat('Leaf', [0.3, 0.65, 0.32]), trunk: mat('Trunk', [0.45, 0.3, 0.16]),
  };
  // Blender（Z 上）→ glTF（Y 上）：(x, y, z) → (x, z, -y)
  const box = (cx, cy, cz, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sz, sy).toNonIndexed(); g.translate(cx, cz, -cy); return g; };
  const ico = (r, cx, cy, cz, sx, sy, sz) => { const g = new THREE.IcosahedronGeometry(r, 1); g.scale(sx || 1, sz || 1, sy || 1); g.translate(cx, cz, -cy); return g; };
  function build(name, parts, mats, loc) {
    const by = mats.map(() => []);
    parts.forEach(([g, mi]) => by[mi].push(g));
    const meshes = [];
    by.forEach((gs, i) => { if (gs.length) meshes.push(new THREE.Mesh(gs.length > 1 ? THREE.mergeGeometries(gs) : gs[0], mats[i])); });
    let node;
    if (meshes.length === 1) node = meshes[0];
    else { node = new THREE.Group(); meshes.forEach((m, i) => { m.name = name + '_' + i; node.add(m); }); }
    node.name = name;
    loc = loc || [0, 0, 0];
    node.position.set(loc[0], loc[2], -loc[1]);
    root.add(node);
    return node;
  }
  build('Ground', [[box(0, 0, -0.25, 20, 12, 0.5), 0]], [M.ground]);
  build('Balcony', [[box(0, 0, 0.15, 9, 3.2, 0.3), 0], [box(0, 1.55, 0.8, 9, 0.12, 1.3), 1]], [M.balcony, M.pole], [0, 2.8, 0]);
  build('LaundryPole', [[box(-3.6, 0, 1.1, 0.12, 0.12, 2.2), 0], [box(3.6, 0, 1.1, 0.12, 0.12, 2.2), 0], [box(0, 0, 2.25, 7.6, 0.1, 0.1), 0]], [M.pole], [0, 1.6, 0]);
  [[M.shirt, -2.4], [M.towel, -0.8], [M.sock, 0.9], [M.shirt, 2.5]].forEach(([m, x], i) => {
    build('Laundry_' + (i + 1), [[box(0, 0, -0.55, 1.1, 0.06, 1.1), 0]], [m], [x, 1.6, 2.25]);
    build('Clothespin_' + (i + 1), [[box(0, 0, 0.12, 0.16, 0.22, 0.35), 0]], [M.pin], [x, 1.6, 2.25]);
  });
  [[M.apt1, -5.5, -3.5, 4.2], [M.apt2, 0.2, -4.2, 5.2], [M.apt3, 5.6, -3.5, 3.6]].forEach(([m, x, y, h], k) => {
    const i = k + 1;
    const parts = [[box(0, 0, h / 2, 2.6, 1.2, h), 0]];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) parts.push([box(-0.65 + c * 1.3, 0.63, 1.0 + r * 1.25, 0.7, 0.05, 0.8), (r + c + i) % 2 === 0 ? 1 : 2]);
    build('Apartment_' + i, parts, [m, M.window, M.windowdark], [x, y, 0]);
  });
  [[-7.5, 1.5], [7.6, 1.0]].forEach(([x, y], k) => build('Tree_' + (k + 1), [[box(0, 0, 0.7, 0.35, 0.35, 1.4), 0], [ico(1.05, 0, 0, 2.0), 1]], [M.trunk, M.tree], [x, y, 0]));
  [[-4, -2, 5.2], [3, -2.5, 5.8]].forEach(([x, y, z], k) => build('Cloud_' + (k + 1), [[ico(0.7, 0, 0, 0, 1.4, 0.9, 0.6), 0], [ico(0.5, 0.7, 0.1, 0.1), 0]], [M.cloud], [x, y, z]));
  build('Sun', [[ico(0.8, 0, 0, 0), 0]], [M.sun], [7.5, -3, 5.5]);
  return root;
}

// ------------------------------------------------------------------ GLB loading
function loadGLB(url, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    new THREE.GLTFLoader().load(url, (g) => { clearTimeout(timer); resolve(g.scene); }, undefined, (e) => { clearTimeout(timer); reject(e); });
  });
}
async function getRoot() {
  if (FORCE_FALLBACK) return { root: buildFallback(), fallback: true };
  for (const url of ['assets/scene.glb', '../../assets3d/261217-d07/scene.glb']) {
    try { return { root: await loadGLB(url, 9000), fallback: false }; } catch (e) { console.warn('GLB load failed:', url, e && e.message); }
  }
  return { root: buildFallback(), fallback: true };
}
const meshesOf = (o) => { const a = []; o.traverse((c) => { if (c.isMesh) a.push(c); }); return a; };
function smoothNormals(m) {
  // GLB はフラットな法線なので、頂点をまとめてなめらかに（雲・太陽）
  try {
    let g = m.geometry.clone();
    g.deleteAttribute('normal'); if (g.attributes.uv) g.deleteAttribute('uv');
    g = THREE.mergeVertices(g, 1e-3);
    g.computeVertexNormals();
    m.geometry = g;
  } catch (e) { /* そのまま */ }
}
const PICK = new WeakMap();   // userData に入れると clone() の JSON 化で循環参照になるので WeakMap で持つ
function tagPick(obj, info) { PICK.set(obj, info); }
function findPick(o) { while (o) { const p = PICK.get(o); if (p) return p; o = o.parent; } return null; }

// ------------------------------------------------------------------ game objects
const PINS = [];      // 竿の上の洗濯ばさみ（左から右の順）
const APTS = [];      // 団地
const LOTS = [];      // 団地の場所（町の中）
const WINS = [];      // 団地の窓（個別）
const CLOUDS = [], TREES = [];
const PICKABLES = [];
let SUN = null;
let BG = null;        // 背景の町（インスタンス描画）
const STATE = { ready: false, fallback: false, pinches: 0, returns: 0, lastInput: performance.now(), firstHintDone: false, sunDragged: false };

const DECO_MAT = new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.9, fog: false });
const GLASS_MAT = new THREE.MeshBasicMaterial({ map: TEX.glass, fog: false });
const LIT_MATS = TEX.lit.map((t) => new THREE.MeshBasicMaterial({ map: t, fog: false, toneMapped: false }));
const WIN_GEO = new THREE.PlaneGeometry(0.52, 0.5);

function setupWorld(root) {
  const N = (n) => root.getObjectByName(n);
  scene.add(root);

  // ---- 地面（町の地面として大きく広げる）
  const ground = N('Ground');
  if (ground) { ground.position.set(0, GROUND_Y, -190); ground.scale.set(40, 1, 40); }

  // ---- ベランダ（床と手すり）。手すりは低くして、竿の奥側に置く
  const balcony = N('Balcony');
  if (balcony) {
    balcony.position.set(0, 0, BALCONY_Z);
    balcony.rotation.set(0, 0, 0);
    meshesOf(balcony).forEach((m) => {
      if (m.material && m.material.name === 'Balcony') {
        // 床を手前（カメラの足もと）まで延ばす：奥のふち -0.8 はそのまま
        m.scale.z = 2.25; m.position.z = 2.0;
      }
      if (m.material && m.material.name === 'Pole') {
        m.scale.y = 0.24;                     // 0.15..1.45 → 0.04..0.35（低い腰壁にする）
        m.material = m.material.clone();
        m.material.color.set('#dfe3e8'); m.material.metalness = 0.15; m.material.roughness = 0.6;
      }
    });
  }
  // 手すりの笠木、部屋の床、サッシのレール（画面下のふち）
  // 手すり：笠木と縦格子（町が格子のあいだから見える）
  {
    const rz = BALCONY_Z - 1.55, parts = [];
    let g = new THREE.BoxGeometry(9.1, 0.08, 0.16); g.translate(0, RAIL_TOP, rz); parts.push(g);
    g = new THREE.BoxGeometry(9.0, 0.05, 0.08); g.translate(0, 0.36, rz); parts.push(g);
    for (let x = -4.45; x <= 4.46; x += 0.15) { g = new THREE.BoxGeometry(0.03, RAIL_TOP - 0.36, 0.03); g.translate(x, (RAIL_TOP + 0.36) / 2, rz); parts.push(g); }
    const rail = new THREE.Mesh(THREE.mergeGeometries(parts.map((q) => q.toNonIndexed())), new THREE.MeshStandardMaterial({ color: 0xc9d0d8, roughness: 0.4, metalness: 0.35 }));
    scene.add(rail);
  }
  buildProps();

  // ---- 物干し竿
  const pole = N('LaundryPole');
  if (pole) {
    pole.position.set(0, 0, POLE_Z);
    pole.scale.set(1, POLE_SY, 1);
    meshesOf(pole).forEach((m) => { if (m.material) { m.material.metalness = 0.3; m.material.roughness = 0.35; m.material.color.set('#b8c0ca'); } });
  }

  // ---- 団地と場所
  for (let i = 0; i < 3; i++) {
    LOTS.push({ i, x: LOT_X[i], apt: null, ghost: null, ghostA: 0, hover: 0 });
  }
  for (let i = 1; i <= 3; i++) {
    const node = N('Apartment_' + i);
    if (node) APTS.push(makeApartment(node, i - 1));
  }
  APTS.forEach((a, i) => placeHome(a, i));
  LOTS.forEach((lot) => {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(2.7 * APT_S, 4.9 * APT_S), new THREE.MeshBasicMaterial({ map: TEX.ghost, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    g.position.set(lot.x, GROUND_Y + 2.45 * APT_S, LOT_Z + 0.62 * APT_S);
    g.visible = false;
    scene.add(g);
    lot.ghost = g;
  });

  // ---- 洗濯物と洗濯ばさみ
  setupLaundryAndPins(N);

  // ---- 木
  const t1 = N('Tree_1'), t2 = N('Tree_2');
  const treeSpots = [[-21, -40, 2.3], [22.5, -42, 2.5], [-34, -72, 3.0], [31, -80, 3.0], [-5, -92, 3.4], [46, -98, 3.4], [-52, -95, 3.2], [-5.6, -46, 1.5]];
  const treeSrc = [t1, t2].filter(Boolean);
  treeSpots.forEach((s, k) => {
    let t;
    if (k < treeSrc.length) t = treeSrc[k];
    else if (treeSrc.length) t = treeSrc[k % treeSrc.length].clone();
    else return;
    t.position.set(s[0], GROUND_Y, s[1]);
    t.scale.setScalar(s[2]);
    t.rotation.y = rand(0, 6.28);
    scene.add(t);
    const rec = { obj: t, base: s[2], sway: 0, swayV: 0, phase: rand(0, 6) };
    TREES.push(rec);
    tagPick(t, { type: 'tree', rec });
    PICKABLES.push(t);
  });

  // ---- 雲
  [N('Cloud_1'), N('Cloud_2')].forEach((c, k) => {
    if (!c) return;
    meshesOf(c).forEach((m) => { smoothNormals(m); m.material.fog = false; m.material.roughness = 1; });
    const rec = { obj: c, x: k ? 70 : -80, y: k ? 84 : 66, z: k ? -260 : -230, s: k ? 17 : 15, v: k ? 1.1 : 1.5, sq: 0, sqV: 0 };
    c.position.set(rec.x, rec.y, rec.z);
    c.scale.setScalar(rec.s);
    CLOUDS.push(rec);
    tagPick(c, { type: 'cloud', rec });
    PICKABLES.push(c);
  });
  // 雲を1つ増やす（GLB の雲を複製）
  if (CLOUDS.length) {
    const c = CLOUDS[0].obj.clone();
    scene.add(c);
    const rec = { obj: c, x: 10, y: 100, z: -300, s: 18, v: 0.9, sq: 0, sqV: 0 };
    c.position.set(rec.x, rec.y, rec.z); c.scale.setScalar(rec.s);
    CLOUDS.push(rec); tagPick(c, { type: 'cloud', rec }); PICKABLES.push(c);
  }

  // ---- 太陽
  const sun = N('Sun');
  if (sun) {
    meshesOf(sun).forEach((m) => { smoothNormals(m); m.material.fog = false; m.material.toneMapped = false; });
    sun.renderOrder = -7;
    SUN = { obj: sun, bounce: 0 };
    tagPick(sun, { type: 'sun' });
  }

  // ---- 背景の町・山
  buildBackground();
}

// ------------------------------------------------------------------ apartments
function makeApartment(node, idx) {
  node.rotation.set(0, Math.PI, 0);
  let body = null;
  meshesOf(node).forEach((m) => {
    const n = m.material && m.material.name;
    if (n === 'WindowLit' || n === 'WindowDark') m.visible = false;   // 窓は1枚ずつ光らせるので自前の窓に置きかえる
    else body = m;
  });
  if (!body) body = meshesOf(node)[0];
  body.geometry.computeBoundingBox();
  const bb = body.geometry.boundingBox;
  const h = bb.max.y, halfW = bb.max.x, front = bb.min.z;   // 正面は -z（回転で +z を向く）
  body.material = body.material.clone();
  body.material.fog = false;
  // 団地らしい飾り：各階のベランダの帯、屋上のふち、給水タンク
  const parts = [];
  const rows = [];
  for (let y = 0.5; y + 0.25 <= h - 0.25 + 1e-6; y += 0.75) rows.push(y);
  rows.forEach((y) => { const g = new THREE.BoxGeometry(halfW * 2 + 0.04, 0.07, 0.12); g.translate(0, y - 0.37, front - 0.06); parts.push(g); });
  { const g = new THREE.BoxGeometry(halfW * 2 + 0.1, 0.12, (-front) * 2 + 0.1); g.translate(0, h + 0.06, 0); parts.push(g); }
  { const g = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 14); g.translate(idx === 1 ? -0.55 : 0.6, h + 0.3, 0.15); parts.push(g); }
  { const g = new THREE.ConeGeometry(0.24, 0.12, 14); g.translate(idx === 1 ? -0.55 : 0.6, h + 0.51, 0.15); parts.push(g); }
  { const g = new THREE.BoxGeometry(0.05, 0.12, 0.05); g.translate(idx === 1 ? -0.55 : 0.6, h + 0.12, 0.15); parts.push(g); }
  const deco = new THREE.Mesh(THREE.mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), DECO_MAT);
  node.add(deco);
  const apt = { idx, obj: node, body, h, halfW, front, state: 'home', lot: -1, pin: null, wins: [], wiggle: 0, glow: 0, glowT: 0, squash: 0, baseS: APT_S };
  const R = V3(0, h + 0.12, front - 0.05);   // 屋上の正面のふち（洗濯ばさみがつまむ点）
  apt.R = R;
  // 窓
  const cols = [-0.85, 0, 0.85];
  rows.forEach((y, r) => cols.forEach((x, c) => {
    const m = new THREE.Mesh(WIN_GEO, GLASS_MAT);
    m.position.set(x, y, front - 0.02);
    m.rotation.y = Math.PI;
    node.add(m);
    const w = { mesh: m, apt, on: false, manual: false, variant: (r * 3 + c + idx * 2) % LIT_MATS.length, pop: 0, row: r };
    tagPick(m, { type: 'window', w });
    apt.wins.push(w);
    WINS.push(w);
  }));
  tagPick(node, { type: 'apt', apt });
  PICKABLES.push(node);
  return apt;
}
function placeHome(apt, lotIdx) {
  const lot = LOTS[lotIdx];
  scene.add(apt.obj);
  apt.obj.position.set(lot.x, GROUND_Y, LOT_Z);
  apt.obj.rotation.set(0, Math.PI, 0);
  apt.obj.scale.setScalar(APT_S);
  apt.state = 'home'; apt.lot = lotIdx; apt.pin = null; apt.baseS = APT_S;
  lot.apt = apt;
}

// ------------------------------------------------------------------ laundry & pins
const PIN_COLORS = ['#ff7eb6', '#4fd1a1', '#5db8ff'];
function setupLaundryAndPins(N) {
  const pinSrc = N('Clothespin_1');
  const pinGeo = pinSrc ? pinSrc.geometry : new THREE.BoxGeometry(0.16, 0.35, 0.22).translate(0, 0.12, 0);
  const yellow = pinSrc ? pinSrc.material : new THREE.MeshStandardMaterial({ color: 0xffcc33 });
  yellow.roughness = 0.5;
  const springMat = new THREE.MeshStandardMaterial({ color: 0xaab3bd, roughness: 0.3, metalness: 0.6 });
  const springGeo = new THREE.TorusGeometry(0.05, 0.017, 6, 16);

  function makePin(kind, xs, glbNode, color, laundry) {
    const rig = new THREE.Group();
    rig.position.set(poleXFromScreen(xs), BAR_Y, RIG_Z);
    scene.add(rig);
    const vis = new THREE.Group();
    vis.scale.setScalar(kind === 'empty' ? 1.6 : 1.4);
    rig.add(vis);
    const mat = color ? new THREE.MeshStandardMaterial({ color, roughness: 0.45, emissive: new THREE.Color(color), emissiveIntensity: 0.15 }) : yellow;
    // 洗濯ばさみ：GLB の Clothespin を細長い2枚のはさみにして、バネ（支点）で開け閉めする
    const piv = [];
    for (let s = -1; s <= 1; s += 2) {
      const p = new THREE.Group();
      p.position.set(s * 0.04, 0.17, 0);
      const jaw = (s < 0 && glbNode) ? glbNode : new THREE.Mesh(pinGeo, mat);
      if (jaw === glbNode) { jaw.material = mat; }
      jaw.position.set(0, -0.17, 0);
      jaw.rotation.set(0, 0, 0);
      jaw.scale.set(0.4, 1.15, 0.8);
      p.add(jaw);
      vis.add(p);
      piv.push(p);
    }
    const spring = new THREE.Mesh(springGeo, springMat);
    spring.position.set(0, 0.17, 0.095);
    vis.add(spring);
    const hanger = new THREE.Group();
    rig.add(hanger);
    const pin = { kind, rig, vis, piv, hanger, x: rig.position.x, tx: rig.position.x, want: null, vx: 0, ax: 0, theta: 0, omega: 0, open: 0, openT: 0, bounce: 0, item: null, busy: false, settle: false, dragging: false, phase: rand(0, 6), slideAcc: 0, color };
    tagPick(vis, { type: 'pin', pin });
    if (laundry) {
      laundry.position.set(0, 0.04, -0.01 - 0.012 * (PINS.length % 3));
      laundry.rotation.set(0, 0, 0);
      hanger.add(laundry);
      const sx = laundry.scale.x;
      pin.item = { type: 'laundry', obj: laundry, halfW: Math.max(0.3, 0.55 * sx), L: 0.45, flutter: 0, fl: rand(0, 6) };
      tagPick(laundry, { type: 'laundry', pin });
      PICKABLES.push(laundry);
    }
    PINS.push(pin);
    return pin;
  }

  // 洗濯物を服らしく（GLB の四角い布に袖や柄を足す）
  const L = [1, 2, 3, 4].map((i) => N('Laundry_' + i));
  const shirtify = (n, stripe) => {
    if (!n) return;
    n.scale.set(0.7, 0.72, 1);
    const sm = n.material;
    for (const s of [-1, 1]) {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.05), sm);
      sl.position.set(s * 0.68, -0.2, 0); sl.rotation.z = s * 0.55;
      n.add(sl);
    }
    const dm = new THREE.MeshStandardMaterial({ color: stripe, roughness: 0.85 });
    if (stripe === '#ffcf4a') {
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 18), dm);
      dot.rotation.x = Math.PI / 2; dot.position.set(0, -0.55, -0.005);
      n.add(dot);
    } else {
      for (const y of [-0.42, -0.72]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.07), dm); b.position.set(0, y, 0); n.add(b); }
    }
  };
  shirtify(L[0], '#8fd0ff');
  shirtify(L[3], '#ffcf4a');
  if (L[1]) {
    L[1].scale.set(0.68, 0.82, 1);
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.07), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
    b.position.set(0, -0.9, 0); L[1].add(b);
  }
  if (L[2]) {
    L[2].scale.set(0.34, 0.6, 1);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 0.06), L[2].material);
    foot.position.set(-0.25, -0.98, 0); L[2].add(foot);
    const toe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.07), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
    toe.position.set(-0.82, -0.98, 0); L[2].add(toe);
  }
  const P = [1, 2, 3, 4].map((i) => N('Clothespin_' + i));
  const layout = [
    ['laundry', 0.10, 0], ['laundry', 0.19, 1], ['empty', 0.245, -1, 0], ['empty', 0.405, -1, 1],
    ['empty', 0.595, -1, 2], ['laundry', 0.81, 2], ['laundry', 0.90, 3],
  ];
  layout.forEach(([kind, xs, li, ci]) => {
    if (kind === 'laundry') makePin(kind, xs, P[li], null, L[li]);
    else makePin(kind, xs, null, PIN_COLORS[ci], null);
  });
  // 余った GLB のノード（洗濯物が無い場合など）は隠す
  P.forEach((p) => { if (p && !p.parent) p.visible = false; });
}

function halfWOf(pin) {
  if (!pin.item) return 0.0;
  if (pin.item.type === 'laundry') return pin.item.halfW;
  return pin.item.halfW;
}
function gapOf(a, b) { return 0.2 + (halfWOf(a) + halfWOf(b)) * 0.7 + (a.kind === 'empty' && b.kind === 'empty' && !a.item && !b.item ? 0.12 : 0); }

// 竿の上での押し合い（そろばんの玉のように追い越さない）
function solvePins(dt) {
  const n = PINS.length;
  const want = PINS.map((p) => (p.want != null ? p.want : p.tx));
  let lead = PINS.findIndex((p) => p.dragging || p.want != null);
  if (lead < 0) lead = PINS.findIndex((p) => p.busy);
  const x = want.slice();
  if (lead >= 0) {
    x[lead] = clamp(x[lead], POLE_MIN, POLE_MAX);
    for (let i = lead + 1; i < n; i++) x[i] = Math.max(x[i], x[i - 1] + gapOf(PINS[i - 1], PINS[i]));
    for (let i = lead - 1; i >= 0; i--) x[i] = Math.min(x[i], x[i + 1] - gapOf(PINS[i], PINS[i + 1]));
  } else {
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < n - 1; i++) {
        const g = gapOf(PINS[i], PINS[i + 1]);
        const d = x[i + 1] - x[i];
        if (d < g) { const m = (g - d) / 2; x[i] -= m; x[i + 1] += m; }
      }
    }
  }
  if (x[n - 1] > POLE_MAX) { x[n - 1] = POLE_MAX; for (let i = n - 2; i >= 0; i--) x[i] = Math.min(x[i], x[i + 1] - gapOf(PINS[i], PINS[i + 1])); }
  if (x[0] < POLE_MIN) { x[0] = POLE_MIN; for (let i = 1; i < n; i++) x[i] = Math.max(x[i], x[i - 1] + gapOf(PINS[i - 1], PINS[i])); }
  for (let i = 0; i < n; i++) {
    const p = PINS[i];
    p.tx = x[i];
    const prev = p.x;
    p.x = damp(p.x, p.tx, p.dragging ? 30 : 16, dt);
    const vx = (p.x - prev) / Math.max(dt, 1e-3);
    const ax = (vx - p.vx) / Math.max(dt, 1e-3);
    p.ax = damp(p.ax, clamp(ax, -60, 60), 20, dt);
    p.vx = vx;
    p.slideAcc += Math.abs(p.x - prev);
    if (p.slideAcc > 0.22) { p.slideAcc = 0; Sfx.slide(); }
    p.rig.position.x = p.x;
  }
}

// ------------------------------------------------------------------ balcony props（ベランダの小物：さわると反応）
const PROPS = [];
function buildProps() {
  const std = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: r == null ? 0.8 : r });
  // 床のタイル（GLB の床の上に薄く敷く）と排水みぞ
  const tt = TEX.tile; tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(12, 9.6);
  const tiles = new THREE.Mesh(new THREE.PlaneGeometry(9, 7.2), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.9 }));
  tiles.rotation.x = -Math.PI / 2; tiles.position.set(0, 0.302, BALCONY_Z + 2.0);
  scene.add(tiles);
  const groove = new THREE.Mesh(new THREE.BoxGeometry(9, 0.012, 0.12), std(0xb9b4ac));
  groove.position.set(0, 0.305, BALCONY_Z - 1.3);
  scene.add(groove);
  // 植木鉢と花
  const pot = new THREE.Group();
  const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 16), std(0xd9774a));
  potBody.position.y = 0.15; pot.add(potBody);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16), std(0xe58a5c));
  rim.position.y = 0.3; pot.add(rim);
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), std(0x4fae55));
  leaves.position.y = 0.42; leaves.scale.set(1.2, 0.8, 1.0); pot.add(leaves);
  const flowers = [];
  [[-0.1, 0.62, '#ff6fa8'], [0.12, 0.66, '#ffd23f'], [0.0, 0.74, '#ff8f5e']].forEach(([x, y, c]) => {
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.02, y - 0.4, 0.02), std(0x3f8f45));
    stem.position.set(x, (y + 0.4) / 2, 0); pot.add(stem);
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 1), std(c, 0.6));
    f.position.set(x, y, 0.02); f.scale.set(1, 1, 0.5); pot.add(f);
    flowers.push(f);
  });
  pot.position.set(-2.35, 0.3, 1.15);
  scene.add(pot);
  PROPS.push({ obj: pot, kind: 'pot', bounce: 0, flowers, bloom: 0 });
  // サンダル
  const sandal = new THREE.Group();
  [-0.12, 0.12].forEach((x, i) => {
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.36), std(0xff9fc2, 0.7));
    sole.position.set(x, 0.025, 0); sole.rotation.y = i ? -0.12 : 0.1; sandal.add(sole);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.07), std(0xffffff, 0.6));
    band.position.set(x, 0.07, -0.06); band.rotation.y = sole.rotation.y; sandal.add(band);
  });
  sandal.position.set(0.7, 0.3, 2.6);
  scene.add(sandal);
  PROPS.push({ obj: sandal, kind: 'sandal', bounce: 0 });
  // 洗濯かご
  const basket = new THREE.Group();
  const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.3, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x8fd0ff, roughness: 0.6, side: THREE.DoubleSide }));
  bk.position.y = 0.15; basket.add(bk);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 20), std(0x7cbfee));
  bottom.position.y = 0.01; basket.add(bottom);
  const towel = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), std(0xfff4b0));
  towel.position.y = 0.25; towel.scale.set(1.3, 0.4, 1.1); basket.add(towel);
  basket.position.set(2.45, 0.3, 1.4);
  scene.add(basket);
  PROPS.push({ obj: basket, kind: 'basket', bounce: 0 });
  PROPS.forEach((p) => { tagPick(p.obj, { type: 'prop', prop: p }); PICKABLES.push(p.obj); });
}
function updateProps(dt, t) {
  PROPS.forEach((p) => {
    p.bounce = Math.max(0, p.bounce - dt * 2.2);
    const b = Math.sin(p.bounce * Math.PI * 3) * p.bounce;
    p.obj.scale.set(1 - b * 0.08, 1 + b * 0.16, 1 - b * 0.08);
    if (p.kind === 'pot') {
      p.bloom = Math.max(0, p.bloom - dt * 0.6);
      p.flowers.forEach((f, i) => { const s = 1 + 0.45 * Math.sin(Math.min(1, p.bloom) * Math.PI) + 0.04 * Math.sin(t * 2 + i); f.scale.set(s, s, s * 0.5); });
      p.obj.rotation.z = Math.sin(t * 1.4) * 0.012;
    }
  });
}

// ------------------------------------------------------------------ background town
function buildBackground() {
  const cols = ['#f4e6c8', '#f2c9c9', '#cfe0f4', '#d7ecd2', '#e4d6f2', '#f7efe0', '#ffd9b0'].map((c) => new THREE.Color(c));
  const blds = [];
  let x = -150;
  while (x < 150) {
    const w = rand(8, 16), hgt = rand(5, 17), z = rand(-170, -100);
    blds.push({ x: x + w / 2, z, w, h: hgt, d: rand(7, 10), c: pick(cols) });
    x += w + rand(1, 6);
  }
  for (let i = 0; i < 10; i++) blds.push({ x: rand(-140, 140), z: rand(-230, -190), w: rand(10, 20), h: rand(8, 22), d: 10, c: pick(cols) });
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const bm = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: 0xffffff }), blds.length);
  const m4 = new THREE.Matrix4();
  const winList = [];
  blds.forEach((b, i) => {
    m4.makeScale(b.w, b.h, b.d); m4.setPosition(b.x, GROUND_Y, b.z);
    bm.setMatrixAt(i, m4);
    bm.setColorAt(i, b.c);
    const nc = Math.max(1, Math.floor((b.w - 1.5) / 2.6)), nr = Math.max(1, Math.floor((b.h - 2) / 2.8));
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) {
      winList.push({ x: b.x - (nc - 1) * 1.3 + c * 2.6, y: GROUND_Y + 2.2 + r * 2.8, z: b.z + b.d / 2 + 0.05, on: false, tint: pick([0, 0, 0, 1, 2]) });
    }
  });
  scene.add(bm);
  const wgeo = new THREE.PlaneGeometry(1.2, 1.4);
  const wm = new THREE.InstancedMesh(wgeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), winList.length);
  winList.forEach((w, i) => { m4.makeTranslation(w.x, w.y, w.z); wm.setMatrixAt(i, m4); wm.setColorAt(i, new THREE.Color(0.6, 0.7, 0.85)); });
  scene.add(wm);
  // 遠くの山
  const hillMat = new THREE.MeshLambertMaterial({ color: 0x9cc69a });
  [[-170, -380, 150, 26], [40, -420, 200, 22], [230, -390, 150, 18]].forEach(([hx, hz, r, hh]) => {
    const g = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), hillMat);
    g.position.set(hx, GROUND_Y - 1, hz); g.scale.set(r, hh, r * 0.4);
    scene.add(g);
  });
  BG = { bm, wm, wins: winList, tmp: new THREE.Color() };
}
const WIN_ON_COLS = [new THREE.Color(1.0, 0.82, 0.45), new THREE.Color(1.0, 0.95, 0.8), new THREE.Color(1.0, 0.68, 0.38)];
function updateBgWindows() {
  if (!BG) return;
  const n = ENV.night;
  const off = BG.tmp.setRGB(lerp(0.62, 0.1, n), lerp(0.74, 0.12, n), lerp(0.88, 0.24, n));
  const c = BG.tmp2 || (BG.tmp2 = new THREE.Color());
  BG.wins.forEach((w, i) => {
    if (w.on) { c.copy(WIN_ON_COLS[w.tint]).multiplyScalar(lerp(0.75, 1.0, n)); BG.wm.setColorAt(i, c); }
    else BG.wm.setColorAt(i, off);
  });
  BG.wm.instanceColor.needsUpdate = true;
}

// ------------------------------------------------------------------ sparkles（星のきらきら）
const SPARKS = [];
for (let i = 0; i < 48; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.star, transparent: true, depthWrite: false, depthTest: false, fog: false, color: 0xfff3a0 }));
  s.visible = false; s.renderOrder = 20;
  scene.add(s);
  SPARKS.push({ s, life: 0, max: 1, vel: new THREE.Vector3(), size: 0.2 });
}
// 画面上の点 (px,py) のまわりに星を出す。奥行き dist の位置に置く（見かけの大きさをそろえる）
function sparkleAt(px, py, count, spread, color) {
  const dist = 6;
  for (let k = 0; k < count; k++) {
    const sp = SPARKS.find((s) => s.life <= 0);
    if (!sp) return;
    const nx = (px / VIEW.w) * 2 - 1, ny = -(py / VIEW.h) * 2 + 1;
    ndcToWorld(nx, ny, dist, sp.s.position);
    const a = rand(0, Math.PI * 2), sp0 = rand(0.4, 1.0) * (spread || 1);
    sp.vel.set(Math.cos(a) * sp0, Math.sin(a) * sp0 + 0.3, 0);
    sp.max = sp.life = rand(0.5, 0.95);
    sp.size = rand(0.12, 0.26);
    sp.s.material.color.set(color || pick(['#fff3a0', '#ffd1e8', '#bfe8ff', '#ffffff']));
    sp.s.visible = true;
  }
}
function updateSparks(dt) {
  SPARKS.forEach((sp) => {
    if (sp.life <= 0) return;
    sp.life -= dt;
    if (sp.life <= 0) { sp.s.visible = false; return; }
    sp.s.position.addScaledVector(sp.vel, dt);
    sp.vel.y -= 0.6 * dt;
    const f = sp.life / sp.max;
    sp.s.material.opacity = Math.min(1, f * 2);
    sp.s.scale.setScalar(sp.size * (0.6 + 0.6 * Math.sin(f * Math.PI)));
  });
}
// 夜にタップした空に残る星
const SKYSTARS = [];
function addSkyStar(px, py) {
  if (SKYSTARS.length >= 24) { const old = SKYSTARS.shift(); scene.remove(old.s); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.star, transparent: true, depthWrite: false, fog: false, color: pick([0xfff3a0, 0xffd1e8, 0xbfe8ff, 0xffffff]), opacity: 0 }));
  ndcToWorld((px / VIEW.w) * 2 - 1, -(py / VIEW.h) * 2 + 1, 700, s.position);
  s.renderOrder = -8;
  scene.add(s);
  SKYSTARS.push({ s, age: 0, ph: rand(0, 6), size: rand(18, 26) });
}

// ------------------------------------------------------------------ projection helpers
function toScreen(v) {
  _v3.copy(v).project(camera);
  return { x: (_v3.x + 1) / 2 * VIEW.w, y: (1 - _v3.y) / 2 * VIEW.h, z: _v3.z };
}
function pinScreen(pin) {
  pin.rig.updateMatrixWorld(true);
  return toScreen(_v2.set(0, 0.18, 0).applyMatrix4(pin.rig.matrixWorld));
}
function aptRoofScreenRange(apt) {
  apt.obj.updateMatrixWorld(true);
  const a = toScreen(_v1.set(-apt.halfW, apt.R.y, apt.R.z).applyMatrix4(apt.obj.matrixWorld));
  const b = toScreen(_v1.set(apt.halfW, apt.R.y, apt.R.z).applyMatrix4(apt.obj.matrixWorld));
  return { l: Math.min(a.x, b.x), r: Math.max(a.x, b.x), y: (a.y + b.y) / 2 };
}
function lotScreenRange(lot) {
  const a = toScreen(_v1.set(lot.x - 1.3 * APT_S, GROUND_Y + 4.6 * APT_S, LOT_Z + 0.65 * APT_S));
  const b = toScreen(_v1.set(lot.x + 1.3 * APT_S, GROUND_Y + 4.6 * APT_S, LOT_Z + 0.65 * APT_S));
  return { l: a.x, r: b.x, y: a.y };
}
const raycaster = new THREE.Raycaster();
const ndcV = new THREE.Vector2();
function poleXFromPointer(px, py) {
  ndcV.set((px / VIEW.w) * 2 - 1, -(py / VIEW.h) * 2 + 1);
  raycaster.setFromCamera(ndcV, camera);
  const r = raycaster.ray;
  const t = (RIG_Z - r.origin.z) / r.direction.z;
  return r.origin.x + r.direction.x * t;
}
// 遠くの点 worldR の画面上の x に、竿の上の洗濯ばさみを合わせる位置
function poleXAligned(worldR) {
  const t = (RIG_Z - CAM_POS.z) / (worldR.z - CAM_POS.z);
  return CAM_POS.x + (worldR.x - CAM_POS.x) * t;
}

// ------------------------------------------------------------------ pinch / put back（強制遠近）
function aptUnderPin(pin) {
  const ps = pinScreen(pin);
  for (const lot of LOTS) {
    const a = lot.apt;
    if (!a || a.state !== 'home') continue;
    const r = aptRoofScreenRange(a);
    const m = (r.r - r.l) * 0.08;
    if (ps.x > r.l + m && ps.x < r.r - m) return a;
  }
  return null;
}
function emptyLotUnderPin(pin) {
  const ps = pinScreen(pin);
  for (const lot of LOTS) {
    if (lot.apt) continue;
    const r = lotScreenRange(lot);
    if (ps.x > r.l && ps.x < r.r) return lot;
  }
  return null;
}
// カメラ中心の相似変換で「同じ見え方」を作る。far の点 R を、洗濯ばさみのつまみ点 G の高さまで持ち上げたときの near 変換。
function forcedPerspective(worldR, worldG) {
  const Rc = _v1.copy(worldR).applyMatrix4(camera.matrixWorldInverse).clone();
  const Gc = _v2.copy(worldG).applyMatrix4(camera.matrixWorldInverse).clone();
  const k = Gc.z / Rc.z;
  const R2c = Gc.clone().multiplyScalar(Rc.z / Gc.z);
  const offW = Rc.sub(R2c).multiplyScalar(k).applyQuaternion(camera.quaternion);
  return { k, offW };
}
function hangLocal(apt, s, slot) {
  // つまみ点（hanger 原点）に屋上のふちが来るように置く（回転 π：local(x,y,z) → (-x, y, -z)）
  return V3(0, -0.03 - apt.R.y * s, -(-apt.R.z) * s - 0.03 - 0.035 * slot);
}
const ANIMS = [];
function after(sec, fn) { ANIMS.push({ t: 0, d: sec, upd: null, done: fn }); }
function tween(sec, upd, done) { ANIMS.push({ t: 0, d: sec, upd, done }); }
function updateAnims(dt) {
  for (let i = ANIMS.length - 1; i >= 0; i--) {
    const a = ANIMS[i];
    a.t += dt;
    const f = clamp(a.t / a.d, 0, 1);
    if (a.upd) a.upd(f);
    if (f >= 1) { ANIMS.splice(i, 1); if (a.done) a.done(); }
  }
}

function pinch(pin, apt) {
  const lot = LOTS[apt.lot];
  lot.apt = null;
  apt.lot = -1; apt.state = 'rising'; apt.pin = pin;
  pin.busy = true; pin.openT = 1;
  Sfx.open();
  // 団地の真上（画面上）に洗濯ばさみを合わせる
  apt.obj.updateMatrixWorld(true);
  const Rw = apt.R.clone().applyMatrix4(apt.obj.matrixWorld);
  pin.want = clamp(poleXAligned(Rw), POLE_MIN, POLE_MAX);
  after(0.22, () => {
    pin.want = null;
    pin.theta = 0; pin.omega = 0;
    pin.hanger.rotation.set(0, 0, 0);
    pin.rig.updateMatrixWorld(true);
    apt.obj.updateMatrixWorld(true);
    const R = apt.R.clone().applyMatrix4(apt.obj.matrixWorld);
    const G = pin.hanger.getWorldPosition(new THREE.Vector3());
    camera.updateMatrixWorld();
    const fp = forcedPerspective(R, G);
    const sNear = APT_S * fp.k;
    const slot = PINS.indexOf(pin) % 3;
    const home = hangLocal(apt, sNear, slot);
    pin.hanger.add(apt.obj);
    apt.baseS = sNear;
    apt.obj.scale.setScalar(sNear);
    apt.obj.rotation.set(0, Math.PI, 0);
    const off = fp.offW.clone();
    apt.obj.position.copy(home).add(off);
    pin.item = { type: 'apt', apt, obj: apt.obj, halfW: apt.halfW * sNear, L: apt.h * sNear * 0.5, flutter: 0, fl: 0, home };
    Sfx.whooshUp();
    const p0 = toScreen(G);
    tween(0.5, (f) => {
      const e = easeOutCubic(f);
      apt.obj.position.copy(home).addScaledVector(off, 1 - e);
    }, () => {
      apt.obj.position.copy(home);
      apt.state = 'hung';
      pin.busy = false; pin.openT = 0; pin.bounce = 1;
      apt.squash = 1;
      pin.omega += (Math.random() < 0.5 ? -1 : 1) * 0.75;
      Sfx.snap(); Sfx.sparkle();
      const ps = pinScreen(pin);
      sparkleAt(ps.x, ps.y, 16, 1.3);
      STATE.pinches++;
      // 明かりのついている時間なら、ぶら下がった団地にも明かりを
      if (ENV.night > 0.3) apt.wins.forEach((w, i) => { if (!w.on && Math.random() < 0.5) after(0.15 + i * 0.06, () => setWin(w, true, false)); });
    });
    sparkleAt(p0.x, p0.y + 30, 8, 0.8);
  });
}

function putBack(pin, lot) {
  const apt = pin.item.apt;
  apt.state = 'sinking';
  pin.busy = true; pin.settle = true;
  lot.apt = apt;   // 予約
  const Rlot = V3(lot.x, GROUND_Y, LOT_Z).add(V3(-apt.R.x * APT_S, apt.R.y * APT_S, -apt.R.z * APT_S));
  pin.want = clamp(poleXAligned(Rlot), POLE_MIN, POLE_MAX);
  after(0.3, () => {
    pin.want = null;
    pin.theta = 0; pin.omega = 0; pin.hanger.rotation.set(0, 0, 0);
    pin.rig.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    const G = pin.hanger.getWorldPosition(new THREE.Vector3());
    const fp = forcedPerspective(Rlot, G);
    const home = pin.item.home.clone();
    apt.obj.scale.setScalar(APT_S * fp.k);
    const off = fp.offW.clone();
    pin.openT = 1;
    Sfx.open(); Sfx.whooshDown();
    tween(0.42, (f) => {
      apt.obj.position.copy(home).addScaledVector(off, easeInCubic(f));
    }, () => {
      placeHome(apt, lot.i);
      pin.item = null; pin.busy = false; pin.settle = false; pin.openT = 0; pin.bounce = 0.6;
      apt.squash = 0.8;
      Sfx.plop();
      const s = toScreen(Rlot);
      sparkleAt(s.x, s.y, 10, 1.0);
      STATE.returns++;
    });
  });
}

// ------------------------------------------------------------------ windows / lights
function setWin(w, on, manual) {
  if (w.on === on) return;
  w.on = on; w.manual = !!manual && on;
  w.mesh.material = on ? LIT_MATS[w.variant] : GLASS_MAT;
  if (on) { w.pop = 1; if (manual || Math.random() < 0.7) Sfx.win(true); }
}
const LIGHTS = { timer: 2, bgTimer: 1, twinkle: 6, chimeDone: false };
function wantLights(T) { return T >= 0.445 && T < 0.955; }
function updateLights(dt) {
  const T = clock.T;
  const want = wantLights(T);
  LIGHTS.timer -= dt; LIGHTS.bgTimer -= dt; LIGHTS.twinkle -= dt;
  if (want) {
    if (!LIGHTS.chimeDone && T < 0.6) { LIGHTS.chimeDone = true; Sfx.chime(); if (window.LYRIA) LYRIA.scene(2.8); }
    const n = ENV.night;
    if (LIGHTS.timer <= 0) {
      const off = WINS.filter((w) => !w.on && w.mesh.parent);
      if (off.length) {
        // ぶら下がっている団地と、見えている窓を先に
        const vis = off.filter((w) => w.apt.state === 'hung' || w.row >= 1);
        setWin(pick(vis.length ? vis : off), true, false);
        LIGHTS.timer = lerp(1.1, 0.45, n) * rand(0.7, 1.3);
      } else if (LIGHTS.twinkle <= 0) {
        // 全部ついたあとも、ときどき消えてはまたつく（ずっと暮らしが続く）
        const w = pick(WINS);
        setWin(w, false, false);
        after(rand(1.2, 2.8), () => { if (wantLights(clock.T)) setWin(pick(WINS.filter((x) => !x.on)) || w, true, false); });
        LIGHTS.twinkle = rand(2.5, 5);
        LIGHTS.timer = 0.5;
      }
    }
    if (LIGHTS.bgTimer <= 0 && BG) {
      const off = BG.wins.filter((w) => !w.on);
      if (off.length) { for (let k = 0; k < 2; k++) { const w = pick(off); if (w) w.on = true; } LIGHTS.bgTimer = lerp(0.6, 0.15, n); }
      else { const w = pick(BG.wins); w.on = false; after(rand(1, 3), () => { if (wantLights(clock.T)) w.on = true; }); LIGHTS.bgTimer = rand(0.8, 2); }
    }
  } else {
    LIGHTS.chimeDone = false;
    if (LIGHTS.timer <= 0) {
      const on = WINS.filter((w) => w.on && !w.manual);
      if (on.length) { setWin(pick(on), false, false); LIGHTS.timer = rand(0.2, 0.45); } else LIGHTS.timer = 0.5;
    }
    if (LIGHTS.bgTimer <= 0 && BG) {
      const on = BG.wins.filter((w) => w.on);
      for (let k = 0; k < 4 && on.length; k++) on.splice((Math.random() * on.length) | 0, 1)[0].on = false;
      LIGHTS.bgTimer = 0.15;
    }
  }
  // 窓のポップ
  WINS.forEach((w) => {
    if (w.pop > 0) { w.pop = Math.max(0, w.pop - dt * 3.5); const s = 1 + 0.35 * Math.sin(w.pop * Math.PI) * w.pop; w.mesh.scale.set(s, s, 1); }
  });
  // 昼のあいだ、手でつけた明かりは少しずつ消える
  if (!want) WINS.forEach((w) => { if (w.manual) { w.manualT = (w.manualT || 0) + dt; if (w.manualT > 25) { w.manualT = 0; setWin(w, false, false); } } });
  const n = ENV.night;
  GLASS_MAT.color.copy(ENV.glass);
  const litI = lerp(0.92, 1.25, n);
  LIT_MATS.forEach((m) => m.color.setRGB(litI, litI, litI));
}

// ------------------------------------------------------------------ input
const drag = { id: null, kind: null, pin: null, offX: 0, sx: 0, sy: 0, moved: false, target: null, t0: 0, sky: null };
function onDown(e) {
  e.preventDefault();
  Sfx.ensure();
  STATE.lastInput = performance.now();
  hideHint();
  if (!STATE.ready || drag.id !== null) return;
  const px = e.clientX, py = e.clientY;
  drag.id = e.pointerId; drag.sx = px; drag.sy = py; drag.moved = false; drag.t0 = performance.now();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  // 1) 洗濯ばさみ（画面上で一番近いもの）
  const R = Math.max(46, Math.min(VIEW.w, VIEW.h) * 0.07);
  let best = null, bd = R;
  PINS.forEach((p) => { if (p.busy) return; const s = pinScreen(p); const d = Math.hypot(s.x - px, s.y - py); if (d < bd) { bd = d; best = p; } });
  if (best) { startPinDrag(best, px); return; }
  // 2) 太陽・月
  const sr = Math.max(60, VIEW.h * 0.09);
  const T = clock.T;
  if (SUN && T < 0.53 && T > -0.03) {
    const s = toScreen(SUN.obj.position);
    if (Math.hypot(s.x - px, s.y - py) < sr) { drag.kind = 'sky'; drag.sky = 'sun'; SUN.bounce = 1; Sfx.shimmer(); STATE.sunDragged = true; return; }
  }
  if (T > 0.5) {
    const s = toScreen(moon.position);
    if (Math.hypot(s.x - px, s.y - py) < sr) { drag.kind = 'sky'; drag.sky = 'moon'; moon.userData.bounce = 1; Sfx.star(); STATE.sunDragged = true; return; }
  }
  // 3) レイキャスト（Group＋マテリアル別の子メッシュなので再帰して親をたどる）
  ndcV.set((px / VIEW.w) * 2 - 1, -(py / VIEW.h) * 2 + 1);
  raycaster.setFromCamera(ndcV, camera);
  const hits = raycaster.intersectObjects(PICKABLES, true);
  for (const h of hits) {
    if (!h.object.visible) continue;
    const info = findPick(h.object);
    if (!info) continue;
    if (info.type === 'window') {
      const w = info.w;
      if (w.apt.state === 'hung' || w.apt.state === 'home') {
        if (w.apt.state === 'hung' && w.apt.pin && !w.apt.pin.busy) { drag.kind = 'item'; drag.pin = w.apt.pin; drag.offX = w.apt.pin.x - poleXFromPointer(px, py); drag.target = { type: 'window', w }; return; }
        drag.kind = 'tap'; drag.target = info; return;
      }
      continue;
    }
    if (info.type === 'laundry' || (info.type === 'apt' && info.apt.state === 'hung')) {
      const pin = info.type === 'laundry' ? info.pin : info.apt.pin;
      if (pin && !pin.busy) { drag.kind = 'item'; drag.pin = pin; drag.offX = pin.x - poleXFromPointer(px, py); drag.target = info; return; }
      continue;
    }
    if (info.type === 'apt' && info.apt.state !== 'home') continue;
    drag.kind = 'tap'; drag.target = info; return;
  }
  drag.kind = 'tap'; drag.target = null;
}
function startPinDrag(pin, px) {
  drag.kind = 'pin'; drag.pin = pin;
  drag.offX = pin.x - poleXFromPointer(px, drag.sy);
  pin.dragging = true; pin.openT = 0.6; pin.bounce = 0.5;
  Sfx.open();
}
function onMove(e) {
  if (e.pointerId !== drag.id) return;
  e.preventDefault();
  STATE.lastInput = performance.now();
  const px = e.clientX, py = e.clientY;
  if (!drag.moved && Math.hypot(px - drag.sx, py - drag.sy) > 10) {
    drag.moved = true;
    if (drag.kind === 'item') { drag.pin.dragging = true; drag.pin.openT = 0.3; }
  }
  if ((drag.kind === 'pin' || drag.kind === 'item') && (drag.kind === 'pin' || drag.moved)) {
    drag.pin.want = clamp(poleXFromPointer(px, py) + drag.offX, POLE_MIN, POLE_MAX);
  } else if (drag.kind === 'sky') {
    setTimeFromPointer(px, py);
  }
}
function onUp(e) {
  Sfx.ensure();
  if (e.pointerId !== drag.id) return;
  STATE.lastInput = performance.now();
  const px = e.clientX, py = e.clientY;
  const k = drag.kind, pin = drag.pin, target = drag.target, moved = drag.moved;
  drag.id = null; drag.kind = null; drag.pin = null; drag.target = null;
  if (k === 'pin' || (k === 'item' && moved)) {
    releasePin(pin);
  } else if (k === 'item') {
    tapItem(target, pin, px, py);
  } else if (k === 'tap' && !moved) {
    tapTarget(target, px, py);
  } else if (k === 'sky') {
    if (SUN) SUN.bounce = 0.6;
  }
}
function releasePin(pin) {
  pin.dragging = false;
  pin.tx = pin.want != null ? clamp(pin.want, POLE_MIN, POLE_MAX) : pin.tx;
  pin.want = null;
  if (pin.kind === 'empty' && !pin.item) {
    const apt = aptUnderPin(pin);
    if (apt) { pinch(pin, apt); return; }
  } else if (pin.item && pin.item.type === 'apt') {
    const lot = emptyLotUnderPin(pin);
    if (lot) { putBack(pin, lot); return; }
    const other = aptUnderPin(pin);
    if (other) { other.wiggle = 1; pin.item.apt.squash = 0.7; Sfx.wiggle(); }   // 町の団地と「こんにちは」
  } else if (pin.item && pin.item.type === 'laundry') {
    pin.item.flutter = 1;
    const apt = aptUnderPin(pin);
    if (apt) { apt.wiggle = 1; Sfx.wiggle(); }
  }
  pin.openT = 0; pin.bounce = 0.5;
  Sfx.click();
}
function tapItem(info, pin, px, py) {
  if (!info) return;
  if (info.type === 'window') { toggleWin(info.w, px, py); pin.omega += rand(-0.6, 0.6); return; }
  if (info.type === 'laundry') { pin.omega += (Math.random() < 0.5 ? -1 : 1) * 2.2; pin.item.flutter = 1; Sfx.flap(); return; }
  if (info.type === 'apt') { pin.omega += (Math.random() < 0.5 ? -1 : 1) * 1.3; info.apt.squash = 0.6; Sfx.wiggle(); }
}
function toggleWin(w, px, py) {
  setWin(w, !w.on, true);
  if (!w.on) Sfx.click();
  sparkleAt(px, py, w.on ? 6 : 2, 0.6, w.on ? '#fff3a0' : '#bfe8ff');
}
function tapTarget(info, px, py) {
  if (!info) {
    rippleAt(px, py);
    if (ENV.night > 0.5 && py < VIEW.h * 0.62) { addSkyStar(px, py); Sfx.star(); }
    else Sfx.ripple();
    return;
  }
  switch (info.type) {
    case 'window': toggleWin(info.w, px, py); break;
    case 'apt': {
      const a = info.apt;
      a.wiggle = 1; a.glow = 1;
      Sfx.wiggle();
      // いちばん近い空の洗濯ばさみが「ここだよ」とはねる
      const r = aptRoofScreenRange(a);
      let best = null, bd = 1e9;
      PINS.forEach((p) => { if (p.kind !== 'empty' || p.item || p.busy) return; const d = Math.abs(pinScreen(p).x - (r.l + r.r) / 2); if (d < bd) { bd = d; best = p; } });
      if (best) { best.bounce = 1.4; best.openT = 0.8; after(0.5, () => { if (!best.dragging && !best.busy) best.openT = 0; }); }
      break;
    }
    case 'cloud': info.rec.sqV += 9; info.rec.v += 2.5; Sfx.boing(); break;
    case 'tree': info.rec.swayV += 1.6; Sfx.rustle(); sparkleAt(px, py, 4, 0.5, '#bff0a0'); break;
    case 'sun': if (SUN) SUN.bounce = 1; Sfx.shimmer(); break;
    case 'prop': {
      const pr = info.prop;
      pr.bounce = 1;
      if (pr.kind === 'pot') { pr.bloom = 1; Sfx.sparkle(); sparkleAt(px, py - 30, 8, 0.8, '#ffd1e8'); }
      else if (pr.kind === 'sandal') { Sfx.wiggle(); }
      else { Sfx.flap(); sparkleAt(px, py - 20, 4, 0.6, '#ffffff'); }
      break;
    }
    default: rippleAt(px, py); Sfx.ripple();
  }
}
function rippleAt(px, py) {
  const d = document.createElement('div');
  d.className = 'ripple';
  d.style.left = px + 'px'; d.style.top = py + 'px';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 800);
}
function setTimeFromPointer(px, py) {
  const nx = (px / VIEW.w) * 2 - 1, ny = -(py / VIEW.h) * 2 + 1;
  let a = Math.atan2((ny - ARC.cy) / ARC.ry, nx / ARC.rx);   // π=左（のぼる）… 0=右（しずむ）
  if (a < -Math.PI / 2) a += Math.PI * 2;
  a = clamp(a, -0.32, Math.PI + 0.32);
  const u = 1 - a / Math.PI;                                  // 0..1（はみ出しは地平線の下）
  let T = drag.sky === 'moon' ? 0.5 + u * 0.5 : u * 0.5;   // つかんだのが太陽か月かで決める
  if (T < 0) T += 1;
  clock.T = ((T % 1) + 1) % 1;
  Sfx.shimmer();
}
canvas.addEventListener('pointerdown', onDown, { passive: false });
window.addEventListener('pointermove', onMove, { passive: false });
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// ------------------------------------------------------------------ hint hand（文字なしのお手本）
const handEl = document.getElementById('hand');
const HINT = { active: false, t: 0, kind: null, a: null, b: null, loops: 0 };
function hideHint() { if (HINT.active) { HINT.active = false; handEl.style.opacity = 0; } }
function chooseHint() {
  // 1) 空の洗濯ばさみ → 団地の上へ
  let best = null, bd = 1e9;
  PINS.forEach((p) => {
    if (p.kind !== 'empty' || p.item || p.busy) return;
    LOTS.forEach((lot) => {
      if (!lot.apt || lot.apt.state !== 'home') return;
      const r = aptRoofScreenRange(lot.apt);
      const d = Math.abs(pinScreen(p).x - (r.l + r.r) / 2);
      if (d < bd) { bd = d; best = { pin: p, x: (r.l + r.r) / 2 }; }
    });
  });
  if (best && (STATE.pinches === 0 || Math.random() < 0.5)) return { kind: 'pin', pin: best.pin, tx: best.x };
  // 2) ぶら下がった団地 → 空いた場所へ
  const hungs = PINS.filter((p) => p.item && p.item.type === 'apt' && !p.busy && !emptyLotUnderPin(p));
  const lot = LOTS.find((l) => !l.apt);
  if (hungs.length && lot && Math.random() < 0.6) { const r = lotScreenRange(lot); return { kind: 'pin', pin: pick(hungs), tx: (r.l + r.r) / 2 }; }
  if (best) return { kind: 'pin', pin: best.pin, tx: best.x };
  // 3) 太陽を下へ
  if (SUN && clock.T < 0.44) return { kind: 'sun' };
  return null;
}
function startHint() {
  const h = chooseHint();
  if (!h) return;
  HINT.active = true; HINT.t = 0; HINT.kind = h.kind; HINT.h = h; HINT.loops = 0;
}
function updateHint(dt) {
  const idle = (performance.now() - STATE.lastInput) / 1000;
  const wait = STATE.firstHintDone ? 14 : 3.5;
  if (!HINT.active) {
    if (STATE.ready && drag.id === null && idle > wait && !PINS.some((p) => p.busy)) startHint();
    return;
  }
  HINT.t += dt;
  const dur = 2.6;
  const f = HINT.t / dur;
  let ax, ay, bx, by;
  if (HINT.kind === 'pin') {
    const s = pinScreen(HINT.h.pin);
    ax = s.x; ay = s.y; bx = HINT.h.tx; by = s.y;
  } else {
    const s = toScreen(SUN.obj.position);
    ax = s.x; ay = s.y;
    const hz = (1 - (horizonNdcY() + 1) / 2) * VIEW.h;
    bx = s.x + VIEW.w * 0.12; by = hz + 10;
  }
  let x, y, op, sc;
  if (f < 0.15) { x = ax; y = ay; op = f / 0.15; sc = 1.1; }
  else if (f < 0.25) { x = ax; y = ay; op = 1; sc = 1.1 - (f - 0.15) * 1.5; }
  else if (f < 0.75) { const e = smooth((f - 0.25) / 0.5); x = lerp(ax, bx, e); y = lerp(ay, by, e); op = 1; sc = 0.95; }
  else if (f < 0.9) { x = bx; y = by; op = 1; sc = 0.95 + (f - 0.75) * 1; }
  else { x = bx; y = by; op = Math.max(0, 1 - (f - 0.9) / 0.1); sc = 1.1; }
  // 指先（SVG の 41,4）を目標に合わせる
  handEl.style.transform = `translate(${x - 41}px, ${y - 4 + 10}px) scale(${sc})`;
  handEl.style.opacity = op * 0.92;
  if (f >= 1) {
    HINT.t = 0; HINT.loops++;
    if (HINT.loops >= 2) { HINT.active = false; handEl.style.opacity = 0; STATE.firstHintDone = true; STATE.lastInput = performance.now(); }
  }
}

// ------------------------------------------------------------------ per-frame updates
const WIND = { base: 0.15, gust: 0, gustT: 9, gv: 0 };
function updateWind(dt, t) {
  WIND.gustT -= dt;
  if (WIND.gustT <= 0) { WIND.gv = 1; WIND.gustT = rand(11, 19); Sfx.gust(); }
  WIND.gust = damp(WIND.gust, WIND.gv, 1.6, dt);
  if (WIND.gust > 0.95) WIND.gv = 0;
  return WIND.base * (0.6 + 0.4 * Math.sin(t * 0.7) + 0.3 * Math.sin(t * 1.9)) + WIND.gust * 0.9;
}
function updatePins(dt, t, wind) {
  solvePins(dt);
  PINS.forEach((p) => {
    // ジョーの開閉
    p.open = damp(p.open, p.openT, 18, dt);
    const ang = 0.16 - p.open * 0.5;   // 閉：下の先がくっつく／開：下が開く
    p.piv[0].rotation.z = ang; p.piv[1].rotation.z = -ang;
    // はずみ
    p.bounce = Math.max(0, p.bounce - dt * 2.2);
    const idleHop = (p.kind === 'empty' && !p.item && !p.dragging) ? Math.max(0, Math.sin(t * 2.4 + p.phase)) * 0.025 : 0;
    p.vis.position.y = Math.sin(p.bounce * Math.PI * 2) * 0.06 * p.bounce + idleHop;
    const sBase = p.kind === 'empty' ? 1.6 : 1.4;
    const s = sBase * (1 + (p.dragging ? 0.12 : 0) + Math.sin(p.bounce * Math.PI * 3) * 0.08 * p.bounce);
    p.vis.scale.setScalar(s);
    // ゆれ（ふりこ）
    if (p.item) {
      const it = p.item;
      const L = it.L;
      const w0 = Math.sqrt(9.8 / Math.max(0.2, L)) * (it.type === 'apt' ? 0.85 : 1);
      const zeta = p.settle ? 0.9 : (it.type === 'apt' ? 0.11 : 0.1);
      const windT = (it.type === 'apt' ? 1.0 : 4.0) * wind;
      const acc = -w0 * w0 * Math.sin(p.theta) - 2 * zeta * w0 * p.omega - (p.ax / Math.max(0.3, L)) * 0.5 * Math.cos(p.theta) + windT * (p.settle ? 0 : 1);
      p.omega += acc * dt;
      p.theta += p.omega * dt;
      p.theta = clamp(p.theta, it.type === 'apt' ? -0.55 : -0.9, it.type === 'apt' ? 0.55 : 0.9);
      if (p.settle) { p.theta = damp(p.theta, 0, 8, dt); }
      p.hanger.rotation.z = p.theta;
      if (it.type === 'laundry') {
        it.flutter = Math.max(0, it.flutter - dt * 0.8);
        it.fl += dt * (3 + wind * 6);
        it.obj.rotation.x = (Math.sin(it.fl) * 0.12 + 0.05) * (0.4 + wind) + Math.sin(t * 9) * 0.25 * it.flutter;
      }
    } else {
      p.theta = damp(p.theta, 0, 5, dt); p.omega = 0;
      p.hanger.rotation.z = p.theta;
    }
  });
}
function updateApts(dt, t) {
  let hoverApt = null, hoverLot = null;
  if (drag.pin && drag.pin.dragging) {
    if (drag.pin.kind === 'empty' && !drag.pin.item) hoverApt = aptUnderPin(drag.pin);
    else if (drag.pin.item && drag.pin.item.type === 'apt') hoverLot = emptyLotUnderPin(drag.pin);
  }
  APTS.forEach((a) => {
    a.wiggle = Math.max(0, a.wiggle - dt * 1.8);
    a.squash = Math.max(0, a.squash - dt * 2.0);
    const target = a === hoverApt ? 1 : 0;
    a.glowT = damp(a.glowT, Math.max(target, a.glow), 10, dt);
    a.glow = Math.max(0, a.glow - dt * 1.5);
    const g = a.glowT * (0.18 + 0.1 * Math.sin(t * 10));
    a.body.material.emissive.setRGB(g, g * 0.92, g * 0.7);
    if (a === hoverApt && Math.random() < dt * 8) { const r = aptRoofScreenRange(a); sparkleAt(rand(r.l, r.r), r.y + rand(-10, 30), 1, 0.4); }
    // 見た目のはずみ（ぶら下がり中は屋上のふちを支点にのびちぢみ）
    const base = a.baseS;
    const wig = Math.sin(a.wiggle * Math.PI * 4) * 0.035 * a.wiggle;
    const sq = Math.sin(a.squash * Math.PI * 3) * 0.06 * a.squash;
    a.obj.scale.set(base * (1 - sq * 0.5), base * (1 + sq), base);
    if (a.state === 'hung' && a.pin && a.pin.item) a.obj.position.y = a.pin.item.home.y - a.R.y * base * sq;
    if (a.state === 'home') a.obj.rotation.z = wig;
  });
  LOTS.forEach((lot) => {
    const show = !lot.apt ? (drag.pin && drag.pin.item && drag.pin.item.type === 'apt' ? (lot === hoverLot ? 0.95 : 0.5) : 0.14) : 0;
    lot.ghostA = damp(lot.ghostA, show, 8, dt);
    lot.ghost.visible = lot.ghostA > 0.01;
    lot.ghost.material.opacity = lot.ghostA * (lot === hoverLot ? 0.85 + 0.15 * Math.sin(t * 12) : 1);
    if (lot === hoverLot && Math.random() < dt * 6) { const r = lotScreenRange(lot); sparkleAt(rand(r.l, r.r), r.y + rand(0, 60), 1, 0.4); }
  });
}
function updateSky(dt, t) {
  ARC.cy = horizonNdcY();
  evalEnv(clock.T);
  skyMat.uniforms.top.value.copy(ENV.top);
  skyMat.uniforms.hor.value.copy(ENV.hor);
  skyMat.uniforms.low.value.copy(ENV.low);
  scene.fog.color.copy(ENV.hor);
  hemi.color.copy(ENV.hs); hemi.groundColor.copy(ENV.hg); hemi.intensity = ENV.hi;
  keyLight.color.copy(ENV.kc); keyLight.intensity = ENV.ki;
  starMat.opacity = smooth((ENV.night - 0.35) / 0.5) * (0.85 + 0.15 * Math.sin(t * 3));
  const T = clock.T;
  // 太陽
  if (SUN) {
    const sunT = T < 0.5 ? T : (T > 0.97 ? T - 1 : null);
    SUN.bounce = Math.max(0, SUN.bounce - dt * 2);
    if (sunT !== null && sunT > -0.04 && sunT < 0.54) {
      const p = arcNdc(clamp(sunT, 0, 0.5));
      let ny = p.y;
      if (sunT < 0) ny = ARC.cy + sunT * 6; else if (sunT > 0.5) ny = ARC.cy - (sunT - 0.5) * 6;
      ndcToWorld(p.x, ny, 700, SUN.obj.position);
      SUN.obj.visible = true; sunHalo.visible = true;
      const s = 34 * (1 + Math.sin(SUN.bounce * Math.PI * 3) * 0.15 * SUN.bounce) * (1 + Math.max(0, (sunT - 0.4)) * 2);
      SUN.obj.scale.setScalar(s);
      sunHalo.position.copy(SUN.obj.position).multiplyScalar(0.98);
      sunHalo.scale.setScalar(s * 4.2);
      const ev = smooth((sunT - 0.38) / 0.12);
      (SUN.meshes || (SUN.meshes = meshesOf(SUN.obj))).forEach((m) => {
        m.material.emissive.setRGB(1.0, lerp(0.82, 0.45, ev), lerp(0.3, 0.2, ev));
        m.material.color.setRGB(1.0, lerp(0.85, 0.5, ev), lerp(0.3, 0.25, ev));
        m.material.emissiveIntensity = 1.0;
      });
      sunHalo.material.color.setRGB(1.0, lerp(0.9, 0.6, ev), lerp(0.7, 0.45, ev));
      sunHalo.material.opacity = 0.75;
      SUN.obj.rotation.z += dt * 0.2;
    } else { SUN.obj.visible = false; sunHalo.visible = false; }
  }
  // 月
  if (T > 0.5 && T < 1.0) {
    const p = arcNdc(T);
    ndcToWorld(p.x, p.y, 700, moon.position);
    const b = moon.userData.bounce || 0;
    moon.userData.bounce = Math.max(0, b - dt * 2);
    moon.scale.setScalar(90 * (1 + Math.sin(b * Math.PI * 3) * 0.15 * b));
    moon.material.opacity = smooth((ENV.night - 0.3) / 0.4);
    moon.visible = moon.material.opacity > 0.01;
  } else moon.visible = false;
  // 雲
  CLOUDS.forEach((c) => {
    c.v = damp(c.v, 1.2, 0.3, dt);
    c.x += c.v * dt * (1 + WIND.gust);
    if (c.x > 190) c.x = -190;
    c.sqV += (-60 * c.sq - 6 * c.sqV) * dt; c.sq += c.sqV * dt;
    c.obj.position.set(c.x, c.y, c.z);
    c.obj.scale.set(c.s * (1 + c.sq * 0.08), c.s * (1 - c.sq * 0.1), c.s);
    (c.meshes || (c.meshes = meshesOf(c.obj))).forEach((m) => { m.material.color.copy(ENV.cloud); m.material.emissive.copy(ENV.cloud).multiplyScalar(0.55); });
  });
  // タップで置いた星
  SKYSTARS.forEach((s) => {
    s.age += dt;
    const vis = smooth((ENV.night - 0.3) / 0.4);
    s.s.material.opacity = Math.min(1, s.age * 2) * vis * (0.75 + 0.25 * Math.sin(t * 4 + s.ph));
    s.s.scale.setScalar(s.size * (1 + 0.15 * Math.sin(t * 3 + s.ph)) * (1 + Math.max(0, 1 - s.age * 3) * 0.8));
  });
  for (let i = SKYSTARS.length - 1; i >= 0; i--) if (ENV.night < 0.05 && SKYSTARS[i].age > 1) { scene.remove(SKYSTARS[i].s); SKYSTARS.splice(i, 1); }
}
function updateTrees(dt, t, wind) {
  TREES.forEach((r) => {
    r.swayV += (-20 * r.sway - 2.4 * r.swayV) * dt;
    r.sway += r.swayV * dt;
    r.obj.rotation.z = r.sway * 0.12 + Math.sin(t * 1.3 + r.phase) * 0.015 * (1 + wind * 2);
  });
}

// ------------------------------------------------------------------ main loop
let last = performance.now(), simT = 0, frameAcc = 0, frameN = 0, lowCount = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now;
  if (!(dt > 0)) dt = 0.016;
  dt = Math.min(dt, 0.05);
  if (!STATE.ready) { renderer.render(scene, camera); return; }
  simT += dt;
  if (drag.kind !== 'sky') clock.T = (clock.T + timeRate(clock.T) * dt * clock.speed) % 1;
  const wind = updateWind(dt, simT);
  updateAnims(dt);
  updatePins(dt, simT, wind);
  updateApts(dt, simT);
  updateSky(dt, simT);
  updateLights(dt);
  updateBgWindows();
  updateTrees(dt, simT, wind);
  updateProps(dt, simT);
  updateSparks(dt);
  updateHint(dt);
  renderer.render(scene, camera);
  // 重いときは解像度を少し下げる
  frameAcc += dt; frameN++;
  if (frameAcc > 2) {
    const avg = frameAcc / frameN;
    if (avg > 0.026 && curPR > 1) { lowCount++; if (lowCount >= 2) { curPR = Math.max(1, curPR - 0.25); renderer.setPixelRatio(curPR); resize(); lowCount = 0; } } else lowCount = 0;
    frameAcc = 0; frameN = 0;
  }
}

// ------------------------------------------------------------------ boot
getRoot().then(({ root, fallback }) => {
  STATE.fallback = fallback;
  setupWorld(root);
  // 押し合いの初期解決
  for (let i = 0; i < 30; i++) solvePins(0.05);
  PINS.forEach((p) => { p.x = p.tx; p.rig.position.x = p.x; p.vx = 0; p.ax = 0; });
  evalEnv(clock.T);
  STATE.ready = true;
  STATE.lastInput = performance.now();
  const ld = document.getElementById('load');
  ld.classList.add('hide');
  setTimeout(() => ld.remove(), 900);
  requestAnimationFrame((t) => { last = t; frame(t); });
}).catch((e) => { console.error(e); });

// ------------------------------------------------------------------ test hooks（自動テスト・スクリーンショット用）
window.__d07 = {
  STATE, PINS, APTS, LOTS, WINS, clock, camera,
  pinScreen: (i) => pinScreen(PINS[i]),
  aptScreen: (i) => aptRoofScreenRange(APTS[i]),
  lotScreen: (i) => lotScreenRange(LOTS[i]),
  setT: (T) => { clock.T = T; },
  litCount: () => WINS.filter((w) => w.on).length,
  bgLitCount: () => (BG ? BG.wins.filter((w) => w.on).length : 0),
  info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, pr: curPR }),
  hint: HINT,
  sunScreen: () => (SUN ? toScreen(SUN.obj.position) : null),
};
})();
