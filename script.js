/* =========================================================
   ZUPCYCLED — scroll story behaviour
   One fixed Three.js canvas. A keychain travels between "keyframes"
   (one per chapter) as you scroll; text blocks slide in from set directions.

   Assets (all optional):
     assets/models/cpu-keychain.glb  -> your own model (procedural keychain used if missing)
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (t) => t * t * (3 - 2 * t);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 860px)');

  const chaps = $$('.chap');
  const dots = $$('.dots a');
  const yr = $('#year'); if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- Text reveals: slide in when visible, slide back out when gone ---------- */
  const tEls = $$('.t');
  if ('IntersectionObserver' in window && !reduce.matches) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => en.target.classList.toggle('in', en.isIntersecting));
    }, { threshold: 0.3, rootMargin: '0px 0px -4% 0px' });
    tEls.forEach((el) => io.observe(el));
  } else {
    tEls.forEach((el) => el.classList.add('in'));
  }

  /* ---------- Keyframes: [x, y, scale, rotY, rotX, rotZ, explode]
     x / y are fractions of half the viewport width / height (-1..1).
     One row per chapter. Desktop and mobile have their own paths. ---------- */
  const KEYS_DESKTOP = [
    [ 0.58,  0.30, 0.62, -0.35, 0.08,  0.00, 0],   // 0 hero: floats top-right
    [-0.46,  0.02, 0.92,  0.90, 0.10,  0.05, 0],   // 1 history: swings to the left
    [ 0.00, -0.40, 0.64,  0.40, 1.15,  0.35, 0],   // 2 thrown away: falls and lies flat
    [ 0.52,  0.04, 0.95,  3.10, 0.10, -0.10, 0],   // 3 recovered: flips to show its pins
    [ 0.22,  0.00, 1.00,  0.80, 0.30,  0.00, 1],   // 4 rebuilt: exploded view
    [-0.44,  0.00, 1.00, -0.50, 0.10,  0.00, 0],   // 5 carried: reassembled
    [ 0.00,  0.52, 0.48,  0.00, 0.00,  0.00, 0]    // 6 get yours: front and centre
  ];
  const KEYS_MOBILE = [
    [ 0.00,  0.36, 0.60, -0.35, 0.08,  0.00, 0],
    [ 0.10, -0.28, 0.68,  0.90, 0.10,  0.05, 0],
    [ 0.00,  0.30, 0.50,  0.40, 1.15,  0.35, 0],
    [ 0.00, -0.28, 0.72,  3.10, 0.10, -0.10, 0],
    [ 0.00,  0.30, 0.76,  0.80, 0.30,  0.00, 1],
    [ 0.00, -0.28, 0.80, -0.50, 0.10,  0.00, 0],
    [ 0.00,  0.52, 0.50,  0.00, 0.00,  0.00, 0]
  ];

  /* ---------- Scroll bookkeeping ---------- */
  let tops = [];
  const measure = () => { tops = chaps.map((c) => c.getBoundingClientRect().top + scrollY); };
  addEventListener('resize', measure, { passive: true });
  addEventListener('load', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  measure();

  /* Where should the object be at this scroll position? */
  function targetPose(y) {
    const K = mobile.matches ? KEYS_MOBILE : KEYS_DESKTOP;
    const probe = y + 1;
    let i = 0;
    for (let n = 0; n < tops.length; n++) if (probe >= tops[n]) i = n;
    const a = K[i], b = K[Math.min(i + 1, K.length - 1)];
    const span = (tops[i + 1] !== undefined ? tops[i + 1] : tops[i] + 1) - tops[i];
    const u = clamp((y - tops[i]) / span, 0, 1);
    const k = smooth(clamp((u - 0.12) / 0.76, 0, 1));          // hold the pose while reading, travel in between
    const out = a.map((v, j) => v + (b[j] - v) * k);
    const arc = Math.sin(u * Math.PI) * (i % 2 ? 1 : -1);      // sweep sideways mid-way so it roams the screen
    out[0] += arc * (mobile.matches ? 0.10 : 0.18);
    out[5] += arc * 0.25;
    out[3] += arc * 0.25;
    return out;
  }

  /* Scroll arrow: fully visible at the top, gone after ~30% of a screen of scrolling */
  const arrow = $('.scroll-arrow');
  let arrowO = -1;
  function updateArrow(y) {
    if (!arrow) return;
    const o = Math.round((1 - clamp(y / (innerHeight * 0.3), 0, 1)) * 100) / 100;
    if (o === arrowO) return;
    arrowO = o;
    arrow.style.opacity = o;
    arrow.style.pointerEvents = o < 0.15 ? 'none' : '';
    arrow.tabIndex = o < 0.15 ? -1 : 0;
  }

  function updateChrome(y) {
    updateArrow(y);
    const probe = y + innerHeight * 0.5;
    let i = 0;
    for (let n = 0; n < tops.length; n++) if (probe >= tops[n]) i = n;
    dots.forEach((d, n) => d.classList.toggle('on', n === i));
  }

  /* ---------- 3D ---------- */
  const noGL = () => document.body.classList.add('no-webgl');

  async function init3D() {
    const canvas = $('#gl');
    let THREE, GLTFLoader, RoomEnvironment;
    try {
      THREE = await import('three');
      ({ GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'));
      ({ RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js'));
    } catch (e) { return noGL(); }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { return noGL(); }

    const small = mobile.matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.75 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); noGL(); });

    const scene = new THREE.Scene();
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

    const FOV = 30, CAM_Z = 11;
    const halfH = Math.tan((FOV * Math.PI) / 360) * CAM_Z;       // visible half-height at z = 0
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
    camera.position.set(0, 0, CAM_Z);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(3, 5, 7);
    scene.add(key);
    const rim = new THREE.PointLight(0xA78BFA, 16, 0, 2);          // faint purple rim light
    rim.position.set(-3.5, 1.5, 3);
    scene.add(rim);

    /* holder  = position / scale / spin   (moves around the screen)
       swing   = pivots from the TOP of the keychain, so it dangles from its ring
       model   = the object itself, centred                                    */
    const holder = new THREE.Group();
    const swing = new THREE.Group();
    holder.add(swing);
    scene.add(holder);

    let model = null, parts = null;

    /* Centre + normalise any object to ~4 units tall, hang the pivot from its top */
    function mount(obj, p) {
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      const c = box.getCenter(new THREE.Vector3());
      const s = 4 / Math.max(size.y, size.x * 1.15, size.z);
      const wrap = new THREE.Group();
      obj.position.sub(c);
      wrap.add(obj);
      wrap.scale.setScalar(s);
      const top = (size.y * s) / 2;
      if (model) swing.remove(model);
      model = wrap; parts = p || null;
      swing.position.set(0, top, 0);
      model.position.set(0, -top, 0);
      swing.add(model);
    }

    /* The keychain itself lives in keychain.js (shared with the shop page) */
    let kc = null;
    try { ({ buildKeychain: kc } = await import('./keychain.js')); } catch (e) { return noGL(); }
    const proc = kc(THREE, renderer, small);
    mount(proc.root, proc.parts);

    /* --- Try the user's own GLB. Missing or invalid file = keep the procedural model --- */
    try {
      new GLTFLoader().load('assets/models/cpu-keychain.glb', (gltf) => mount(gltf.scene, null), undefined, () => {});
    } catch (e) { /* ignore */ }

    /* --- Sizing --- */
    let aspect = 1;
    const resize = () => {
      const w = innerWidth, h = innerHeight;
      renderer.setSize(w, h, false);
      aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    };
    addEventListener('resize', resize, { passive: true });
    resize();

    /* --- Pointer parallax (desktop only) --- */
    const ptr = { x: 0, y: 0 };
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      ptr.x = (e.clientX / innerWidth) * 2 - 1;
      ptr.y = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });

    /* --- Animation loop --- */
    const cur = targetPose(scrollY); cur[2] = 0;      // starts at scale 0 and grows in
    let ex = 0, ang = 0, angV = 0, vel = 0, lastY = scrollY, last = performance.now(), mx = 0, my = 0;

    function frame(now) {
      requestAnimationFrame(frame);
      if (document.hidden) { last = now; return; }
      const dt = Math.min((now - last) / 1000, 0.05) || 0.016; last = now;
      const y = scrollY, t = now / 1000;

      // Scroll speed drives a pendulum, so the keychain swings when you flick the page
      vel += ((y - lastY) / dt - vel) * 0.2; lastY = y;
      if (!reduce.matches) {
        const push = clamp(vel, -3500, 3500) * 0.00055;
        angV += (-24 * ang - 3.4 * angV + push * 24) * dt;
        ang = clamp(ang + angV * dt, -0.55, 0.55);
      } else { ang = 0; }

      // Ease the pose toward the target for smooth, weighty movement
      const tgt = targetPose(y);
      const k = reduce.matches ? 1 : 1 - Math.exp(-dt * 6);
      for (let j = 0; j < cur.length; j++) cur[j] += (tgt[j] - cur[j]) * k;
      mx += (ptr.x - mx) * 0.06; my += (ptr.y - my) * 0.06;

      const bob = reduce.matches ? 0 : Math.sin(t * 0.9) * 0.08;
      holder.position.set(cur[0] * halfH * aspect, cur[1] * halfH + bob, 0);
      holder.scale.setScalar(Math.max(cur[2], 0.0001));
      holder.rotation.set(cur[4] + my * 0.12, cur[3] + mx * 0.25 + (reduce.matches ? 0 : Math.sin(t * 0.5) * 0.06), 0);
      swing.rotation.z = cur[5] + ang + (reduce.matches ? 0 : Math.sin(t * 1.1) * 0.03);

      // Exploded view (procedural model only)
      ex = cur[6];
      if (parts) {
        parts.front.position.z = ex * 1.7;
        parts.ihs.position.z = ex * 0.95;
        parts.caps.position.z = ex * 0.4;
        parts.sub.position.z = 0;
        parts.rear.position.z = -ex * 1.0;
        parts.ring.position.y = ex * 0.7;
      }

      updateChrome(y);
      renderer.render(scene, camera);
    }
    canvas.classList.add('live');
    requestAnimationFrame(frame);
  }

  /* ---------- Policies dialog ---------- */
  const pol = $('#policies'), openPol = $('#open-policies'), closePol = $('#close-policies');
  if (pol && openPol) {
    const root = document.documentElement;
    const show = () => { if (pol.showModal) pol.showModal(); else pol.setAttribute('open', ''); root.classList.add('modal-open'); };
    const hide = () => { if (pol.close) pol.close(); else pol.removeAttribute('open'); };
    openPol.addEventListener('click', show);
    closePol.addEventListener('click', hide);
    pol.addEventListener('close', () => { root.classList.remove('modal-open'); openPol.focus(); });
    pol.addEventListener('click', (e) => { if (e.target === pol) hide(); });      // click on the dark backdrop closes it
  }

  addEventListener('scroll', () => updateChrome(scrollY), { passive: true });
  updateChrome(scrollY);
  init3D().catch(noGL);
})();
