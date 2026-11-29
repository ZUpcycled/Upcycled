/* =========================================================
   UPCYCLED — scroll story behaviour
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

  function updateChrome(y) {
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
    renderer.toneMappingExposure = 1.05;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); noGL(); });

    const scene = new THREE.Scene();
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

    const FOV = 30, CAM_Z = 11;
    const halfH = Math.tan((FOV * Math.PI) / 360) * CAM_Z;       // visible half-height at z = 0
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
    camera.position.set(0, 0, CAM_Z);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, 0.3));
    const key = new THREE.DirectionalLight(0xffffff, 1.7);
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

    /* --- Procedural keychain: processor inside a metal frame on a keyring --- */
    function buildProcedural() {
      const seg = small ? 6 : 12;
      const root = new THREE.Group();
      const steel = new THREE.MeshStandardMaterial({ color: 0xb4b6bb, metalness: 1, roughness: 0.3 });
      const darkSteel = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, metalness: 0.9, roughness: 0.42 });
      const nickel = new THREE.MeshStandardMaterial({ color: 0xd3d3d7, metalness: 1, roughness: 0.2 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.3 });
      const pcb = new THREE.MeshStandardMaterial({ color: 0x1b2a22, metalness: 0.1, roughness: 0.7 });
      const accent = new THREE.MeshStandardMaterial({ color: 0xA78BFA, emissive: 0xA78BFA, emissiveIntensity: 0.9, roughness: 0.4 });

      const gFrame = new THREE.Group(), gRing = new THREE.Group(), gSub = new THREE.Group(), gIhs = new THREE.Group(), gCaps = new THREE.Group();
      root.add(gFrame, gRing, gSub, gIhs, gCaps);

      const rr = (w, h, r) => {
        const s = new THREE.Shape(), x = -w / 2, y = -h / 2, P = Math.PI;
        s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -P / 2, 0, false);
        s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, P / 2, false);
        s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, P / 2, P, false);
        s.lineTo(x, y + r); s.absarc(x + r, y + r, r, P, P * 1.5, false);
        return s;
      };
      const ext = (shape, depth, b) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: seg });
      const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };

      // Frame with a square window, plus a tab with an eyelet
      const outer = rr(2.3, 2.3, 0.2);
      outer.holes.push(rr(1.78, 1.78, 0.08));
      add(gFrame, ext(outer, 0.16, 0.04), steel);
      const tab = rr(0.8, 0.7, 0.22);
      const eye = new THREE.Path(); eye.absarc(0, 0, 0.17, 0, Math.PI * 2, true);
      tab.holes.push(eye);
      add(gFrame, ext(tab, 0.16, 0.04), steel, 0, 1.42, 0);

      // Keyring through the eyelet
      const ring = add(gRing, new THREE.TorusGeometry(0.62, 0.05, 12, small ? 36 : 64), nickel, 0, 2.04, 0.08);
      ring.rotation.y = 1.1;

      // Substrate + gold LGA pads on the back
      add(gSub, new THREE.BoxGeometry(1.7, 1.7, 0.1), pcb, 0, 0, 0.08);
      const pads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.055, 0.055, 0.012), gold, 14 * 14);
      const d = new THREE.Object3D(); let n = 0;
      for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
        if (i > 3 && i < 10 && j > 3 && j < 10) continue;
        d.position.set((i - 6.5) * 0.115, (j - 6.5) * 0.115, 0.028); d.updateMatrix(); pads.setMatrixAt(n++, d.matrix);
      }
      pads.count = n; gSub.add(pads);

      // Heat spreader with engraving and a purple pin-1 dot
      add(gIhs, ext(rr(1.0, 1.0, 0.1), 0.05, 0.02), nickel, 0, 0, 0.13);
      [[0.22, 0.6], [0.1, 0.4], [-0.02, 0.5]].forEach(([y, w]) => add(gIhs, new THREE.BoxGeometry(w, 0.025, 0.004), darkSteel, -0.1, y, 0.222));
      add(gIhs, new THREE.BoxGeometry(0.06, 0.06, 0.004), accent, 0.36, -0.36, 0.222);

      // Tiny SMD capacitors around the spreader
      const capGeo = new THREE.BoxGeometry(0.11, 0.055, 0.045);
      [-0.3, 0, 0.3].forEach((t) => {
        add(gCaps, capGeo, darkSteel, t, 0.68, 0.153); add(gCaps, capGeo, darkSteel, t, -0.68, 0.153);
        add(gCaps, capGeo, darkSteel, 0.68, t, 0.153).rotation.z = Math.PI / 2;
        add(gCaps, capGeo, darkSteel, -0.68, t, 0.153).rotation.z = Math.PI / 2;
      });
      const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.12, 0); tri.lineTo(0, 0.12); tri.closePath();
      add(gCaps, new THREE.ExtrudeGeometry(tri, { depth: 0.01, bevelEnabled: false }), gold, -0.78, 0.66, 0.131);

      return { root, parts: { frame: gFrame, ring: gRing, sub: gSub, ihs: gIhs, caps: gCaps } };
    }

    const proc = buildProcedural();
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
        parts.frame.position.z = -ex * 0.9;
        parts.sub.position.z = 0;
        parts.caps.position.z = ex * 0.75;
        parts.ihs.position.z = ex * 1.5;
        parts.ring.position.y = ex * 0.7;
      }

      updateChrome(y);
      renderer.render(scene, camera);
    }
    canvas.classList.add('live');
    requestAnimationFrame(frame);
  }

  addEventListener('scroll', () => updateChrome(scrollY), { passive: true });
  updateChrome(scrollY);
  init3D().catch(noGL);
})();
