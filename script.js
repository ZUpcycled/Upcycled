/* UPCYCLED — script.js
   ASSET MAP
   /assets/models/cpu-keychain.glb       -> hero 3D model (optional; procedural fallback is used if missing)
   /assets/images/hero-cpu.jpg           -> faint hero backdrop
   /assets/images/manifesto-hardware.jpg -> manifesto parallax plate
   /assets/images/cpu-relic.jpg, circuit-fragment.jpg, silicon-series.jpg -> object visuals */
(() => {
'use strict';
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width:760px)');
const GLB = 'assets/models/cpu-keychain.glb';

/* Missing images: hide <img>, CSS placeholder shows through */
$$('img').forEach(i => {
  const miss = () => i.classList.add('miss');
  if (i.complete && !i.naturalWidth) miss(); else i.addEventListener('error', miss);
});

/* Nav: solid on scroll + mobile menu */
const nav = $('#nav'), burger = $('#burger'), menu = $('#menu');
const onScroll = () => nav.classList.toggle('solid', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true }); onScroll();
const setMenu = o => { menu.classList.toggle('open', o); burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Close menu' : 'Open menu'); document.body.style.overflow = o ? 'hidden' : ''; };
burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
$$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => e.key === 'Escape' && setMenu(false));
small.addEventListener('change', () => setMenu(false));

/* Scroll reveals */
const rv = $$('.rv');
if ('IntersectionObserver' in window && !reduce) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15, rootMargin: '0px 0px -6% 0px' });
  rv.forEach(el => io.observe(el));
} else rv.forEach(el => el.classList.add('in'));

/* Parallax for [data-speed] (reduced on mobile) */
const px = $$('[data-speed]');
let tick = false;
const par = () => {
  tick = false;
  const k = small.matches ? .4 : 1, vh = innerHeight;
  px.forEach(el => {
    const r = el.parentElement.getBoundingClientRect();
    if (r.bottom < -100 || r.top > vh + 100) return;
    el.style.transform = `translate3d(0,${((r.top + r.height / 2 - vh / 2) * el.dataset.speed * k).toFixed(1)}px,0)`;
  });
};
if (!reduce) { addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(par); } }, { passive: true }); par(); }

/* ================= 3D ================= */
const stage = $('#stage'), canvas = $('#gl');
const fallback = () => stage.classList.add('nogl');
const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });

function start3D() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { return fallback(); }
  renderer.setPixelRatio(Math.min(devicePixelRatio, small.matches ? 1.5 : 1.75));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 60); cam.position.set(0, .2, 12);

  /* Studio environment painted on a canvas -> PMREM, gives metals something to reflect */
  const ec = document.createElement('canvas'); ec.width = 512; ec.height = 256;
  const g = ec.getContext('2d'); g.fillStyle = '#0c0c10'; g.fillRect(0, 0, 512, 256);
  [[40, 40, 140, 70, '#ffffff'], [300, 30, 120, 50, '#e8e4ff'], [210, 150, 90, 40, '#a78bfa'], [430, 120, 60, 90, '#ffffff'], [0, 200, 512, 12, '#222']].forEach(([x, y, w, h, c]) => { g.fillStyle = c; g.fillRect(x, y, w, h); });
  const et = new THREE.CanvasTexture(ec); et.mapping = THREE.EquirectangularReflectionMapping; et.encoding = THREE.sRGBEncoding;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(et).texture; et.dispose(); pm.dispose();

  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xA78BFA, 1.2); rim.position.set(-5, 1, -3); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, .15));

  /* Procedural fallback: CPU in a metal frame on a steel keyring */
  const M = (c, m, r) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
  const nickel = M(0xd4d4da, 1, .26), steel = M(0x8d8d96, 1, .38), pcb = M(0x14151a, .2, .6), gold = M(0xc9a24a, 1, .3);
  const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
  const procedural = () => {
    const o = new THREE.Group();
    o.add(box(2.6, 2.6, .18, pcb));
    o.add(box(1.7, 1.7, .16, nickel, 0, 0, .17));
    o.add(box(1.35, 1.35, .03, steel, 0, 0, .27));
    for (let i = 0; i < 12; i++) { const a = i % 3 === 0; o.add(box(.12, .07, .06, gold, -1.1 + (i % 6) * .44, i < 6 ? 1.12 : -1.12, .12)); }
    o.add(box(3, .22, .34, steel, 0, 1.4, .02), box(3, .22, .34, steel, 0, -1.4, .02), box(.22, 3, .34, steel, 1.4, 0, .02), box(.22, 3, .34, steel, -1.4, 0, .02));
    const lug = new THREE.Mesh(new THREE.TorusGeometry(.36, .1, 14, 32), steel); lug.position.y = 1.8; o.add(lug);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.95, .07, 14, 56), nickel); ring.rotation.y = Math.PI / 2; ring.position.y = 2.9; o.add(ring);
    o.position.y = -1.2; return o;
  };

  const holder = new THREE.Group(), model = new THREE.Group(); holder.add(model); scene.add(holder);
  model.add(procedural());

  /* Optional GLB: swapped in only if it loads */
  if (THREE.GLTFLoader) new THREE.GLTFLoader().load(GLB, gl => {
    const m = gl.scene, b = new THREE.Box3().setFromObject(m), s = new THREE.Vector3(); b.getSize(s);
    m.scale.setScalar(4.4 / Math.max(s.x, s.y, s.z)); b.setFromObject(m); m.position.sub(b.getCenter(new THREE.Vector3()));
    model.clear(); model.add(m); need = true;
  }, undefined, () => { /* no model yet: keep fallback */ });

  /* Soft floor shadow (cheap, no shadow maps) */
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sg = sc.getContext('2d'), gr = sg.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -3; scene.add(shadow);

  const resize = () => { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.position.z = w / h < .9 ? 15 : 12; cam.updateProjectionMatrix(); need = true; };
  new ResizeObserver(resize).observe(stage);

  /* Interaction state, eased */
  let mx = 0, my = 0, cx = 0, cy = 0, sp = 0, cs = 0, visible = true, need = true, t0 = performance.now();
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; need = true; }, { passive: true });
  addEventListener('scroll', () => { sp = Math.min(scrollY / innerHeight, 1.4); need = true; }, { passive: true });
  new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) need = true; }).observe(stage);

  const frame = now => {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    const t = (now - t0) / 1000;
    cx += (mx - cx) * .06; cy += (my - cy) * .06; cs += (sp - cs) * .07;
    const f = reduce ? 0 : 1;
    holder.rotation.y = cx * .38 + cs * 1.1 + Math.sin(t * .5) * .08 * f;
    holder.rotation.x = cy * .2 - cs * .12;
    holder.rotation.z = Math.sin(t * .7) * .035 * f - cx * .04;
    holder.position.set(cx * .25 - cs * .6, Math.sin(t * .9) * .14 * f + cs * .9, -cs * .8);
    shadow.material.opacity = 1 - cs * .6; shadow.scale.setScalar(1 - Math.sin(t * .9) * .05 * f);
    if (reduce && !need && Math.abs(cx - mx) < .001) return;
    renderer.render(scene, cam); need = false;
  };
  resize(); requestAnimationFrame(frame);
}

if (!window.WebGLRenderingContext) fallback();
else {
  const base = 'https://cdn.jsdelivr.net/npm/three@0.128.0/';
  load(base + 'build/three.min.js')
    .then(() => load(base + 'examples/js/loaders/GLTFLoader.js').catch(() => {}))
    .then(() => { try { start3D(); } catch (e) { fallback(); } })
    .catch(fallback);
}
})();
