/* =========================================================
   UPCYCLED — homepage behaviour
   Assets:
     assets/models/cpu-keychain.glb   -> your own 3D model (optional; a procedural model is used if missing)
     assets/images/hero-cpu.jpg, manifesto-hardware.jpg, cpu-relic.jpg,
     assets/images/circuit-fragment.jpg, silicon-series.jpg (all optional; CSS placeholders show if missing)
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMQ = matchMedia('(max-width: 860px)');

  const header = $('.site-header');
  const hero = $('.hero');
  const state = { scrollP: 0 };
  const ptr = { x: 0, y: 0 };

  /* ---------- Navigation ---------- */
  const toggle = $('.menu-toggle');
  const menu = $('#menu');
  const setMenu = (open) => {
    header.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.classList.toggle('no-scroll', open);
  };
  toggle.addEventListener('click', () => setMenu(!header.classList.contains('menu-open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  matchMedia('(min-width: 861px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  // Highlight the current section in the nav
  const navLinks = $$('.site-nav li a[href^="#"]');
  if ('IntersectionObserver' in window) {
    const secObs = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        navLinks.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + en.target.id)));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['manifesto', 'objects', 'process'].forEach((id) => { const el = document.getElementById(id); if (el) secObs.observe(el); });
  }

  /* ---------- Images: hide broken ones so the CSS placeholder shows ---------- */
  $$('img').forEach((img) => {
    const hide = () => img.classList.add('is-missing');
    img.addEventListener('error', hide);
    if (img.complete && img.naturalWidth === 0 && img.loading !== 'lazy') hide();
  });

  /* ---------- Scroll reveals ---------- */
  const revealEls = $$('.reveal, [data-line]');
  if ('IntersectionObserver' in window && !reduce.matches) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
  }

  /* ---------- Parallax + hero scroll progress (rAF-throttled) ---------- */
  const layers = $$('[data-speed]');
  const stage = $('#hero-stage');
  let ticking = false;

  function update() {
    ticking = false;
    const y = scrollY, vh = innerHeight;
    header.classList.toggle('scrolled', y > 40);
    state.scrollP = clamp(y / (hero.offsetHeight || vh), 0, 1);
    if (reduce.matches) return;
    const k = mobileMQ.matches ? 0.4 : 1;
    layers.forEach((el) => {
      const r = el.parentElement.getBoundingClientRect();
      if (r.bottom < -250 || r.top > vh + 250) return;
      const center = r.top + r.height / 2 - vh / 2;
      el.style.transform = `translate3d(0, ${(-center * parseFloat(el.dataset.speed) * k).toFixed(1)}px, 0)`;
    });
    if (stage && state.scrollP < 1) stage.style.transform = `translate3d(0, ${(y * 0.1 * k).toFixed(1)}px, 0)`;
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  update();

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    ptr.x = (e.clientX / innerWidth) * 2 - 1;
    ptr.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  const yr = $('#year'); if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- 3D hero ---------- */
  const fallback = () => { if (stage) stage.classList.add('no-webgl'); };

  async function initScene() {
    const canvas = $('#hero-canvas');
    if (!canvas || !stage) return;

    let THREE, GLTFLoader, RoomEnvironment;
    try {
      THREE = await import('three');
      ({ GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'));
      ({ RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js'));
    } catch (err) { return fallback(); }

    const small = mobileMQ.matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, alpha: true, powerPreference: 'high-performance' });
    } catch (err) { return fallback(); }

    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !small;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fallback(); });

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    camera.position.set(0, 0, 11);

    // Lighting: soft key (casts the shadow), faint purple rim
    scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, 0.25));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(3, 6, 6);
    key.castShadow = !small;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
    key.shadow.radius = 6;
    scene.add(key);
    const rim = new THREE.PointLight(0xA78BFA, 14, 0, 2);
    rim.position.set(-3.5, 1.5, 2.5);
    scene.add(rim);

    if (!small) {
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.32 }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -2.5;
      ground.receiveShadow = true;
      scene.add(ground);
    }

    const holder = new THREE.Group();   // receives mouse / scroll / float motion
    scene.add(holder);

    /* --- Procedural fallback model: processor in a metal frame on a keyring --- */
    function buildProcedural() {
      const seg = small ? 6 : 12;
      const root = new THREE.Group();
      const steel = new THREE.MeshStandardMaterial({ color: 0xb4b6bb, metalness: 1, roughness: 0.3 });
      const darkSteel = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, metalness: 0.9, roughness: 0.42 });
      const nickel = new THREE.MeshStandardMaterial({ color: 0xd3d3d7, metalness: 1, roughness: 0.2 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.3 });
      const pcb = new THREE.MeshStandardMaterial({ color: 0x1b2a22, metalness: 0.1, roughness: 0.7 });
      const accent = new THREE.MeshStandardMaterial({ color: 0xA78BFA, emissive: 0xA78BFA, emissiveIntensity: 0.9, roughness: 0.4 });

      const rr = (w, h, r) => {
        const s = new THREE.Shape(), x = -w / 2, y = -h / 2, P = Math.PI;
        s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -P / 2, 0, false);
        s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, P / 2, false);
        s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, P / 2, P, false);
        s.lineTo(x, y + r); s.absarc(x + r, y + r, r, P, P * 1.5, false);
        return s;
      };
      const ext = (shape, depth, b) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: seg });
      const add = (geo, mat, x = 0, y = 0, z = 0) => {
        const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
        m.castShadow = true; m.receiveShadow = true; root.add(m); return m;
      };

      // Frame with square window
      const outer = rr(2.3, 2.3, 0.2);
      outer.holes.push(rr(1.78, 1.78, 0.08));
      add(ext(outer, 0.16, 0.04), steel);

      // Top tab with eyelet hole
      const tab = rr(0.8, 0.7, 0.22);
      const eye = new THREE.Path(); eye.absarc(0, 0, 0.17, 0, Math.PI * 2, true);
      tab.holes.push(eye);
      add(ext(tab, 0.16, 0.04), steel, 0, 1.42, 0);

      // Keyring passing through the eyelet
      const ring = add(new THREE.TorusGeometry(0.62, 0.05, 12, small ? 36 : 64), nickel, 0, 2.04, 0.08);
      ring.rotation.y = Math.PI / 2;

      // Substrate + back pads (LGA)
      add(new THREE.BoxGeometry(1.7, 1.7, 0.1), pcb, 0, 0, 0.08);
      const pads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.055, 0.055, 0.012), gold, 14 * 14);
      const d = new THREE.Object3D(); let n = 0;
      for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
        if (i > 3 && i < 10 && j > 3 && j < 10) continue;
        d.position.set((i - 6.5) * 0.115, (j - 6.5) * 0.115, 0.028); d.updateMatrix(); pads.setMatrixAt(n++, d.matrix);
      }
      pads.count = n; root.add(pads);

      // Heat spreader (IHS) + engraving
      add(ext(rr(1.0, 1.0, 0.1), 0.05, 0.02), nickel, 0, 0, 0.13);
      [[0.22, 0.6], [0.1, 0.4], [-0.02, 0.5]].forEach(([y, w]) => add(new THREE.BoxGeometry(w, 0.025, 0.004), darkSteel, -0.1, y, 0.222));
      add(new THREE.BoxGeometry(0.06, 0.06, 0.004), accent, 0.36, -0.36, 0.222);

      // SMD capacitors around the IHS
      const capGeo = new THREE.BoxGeometry(0.11, 0.055, 0.045);
      [-0.3, 0, 0.3].forEach((t) => {
        add(capGeo, darkSteel, t, 0.68, 0.153); add(capGeo, darkSteel, t, -0.68, 0.153);
        const a = add(capGeo, darkSteel, 0.68, t, 0.153); a.rotation.z = Math.PI / 2;
        const b = add(capGeo, darkSteel, -0.68, t, 0.153); b.rotation.z = Math.PI / 2;
      });

      // Pin-1 marker
      const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.12, 0); tri.lineTo(0, 0.12); tri.closePath();
      add(new THREE.ExtrudeGeometry(tri, { depth: 0.01, bevelEnabled: false }), gold, -0.78, 0.66, 0.131);

      const wrap = new THREE.Group();
      root.position.y = -0.78;
      wrap.add(root);
      wrap.scale.setScalar(0.9);
      return wrap;
    }

    let model = buildProcedural();
    holder.add(model);

    /* --- Try to load the user's GLB; keep the procedural model if it fails --- */
    const GLB_URL = 'assets/models/cpu-keychain.glb';   // <- place your model here
    try {
      new GLTFLoader().load(GLB_URL, (gltf) => {
        const obj = gltf.scene;
        const box = new THREE.Box3().setFromObject(obj);
        const size = box.getSize(new THREE.Vector3());
        const c = box.getCenter(new THREE.Vector3());
        const s = 3.5 / Math.max(size.x, size.y, size.z);
        obj.scale.setScalar(s);
        obj.position.copy(c.multiplyScalar(-s));
        obj.traverse((m) => { if (m.isMesh) { m.castShadow = !small; m.receiveShadow = !small; } });
        const wrap = new THREE.Group(); wrap.add(obj);
        holder.remove(model); model = wrap; holder.add(model);
        renderOnce();
      }, undefined, () => { /* missing/invalid file: keep procedural model */ });
    } catch (err) { /* ignore */ }

    /* --- Sizing --- */
    const resize = () => {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keep the whole object in frame on narrow stages
      camera.position.z = camera.aspect < 0.9 ? 11 / Math.max(camera.aspect, 0.55) * 0.9 : 11;
      camera.updateProjectionMatrix();
      renderOnce();
    };
    new ResizeObserver(resize).observe(stage);

    /* --- Animation --- */
    const clock = new THREE.Clock();
    const cur = { x: 0, y: 0 };
    let raf = 0, visible = true, intro = 0;

    function draw(t, animated) {
      const p = state.scrollP;
      if (animated) {
        cur.x += (ptr.x - cur.x) * 0.06;
        cur.y += (ptr.y - cur.y) * 0.06;
        intro = Math.min(1, intro + 0.015);
      } else { intro = 1; }
      const e = 1 - Math.pow(1 - intro, 3);
      const mx = animated ? cur.x : 0, my = animated ? cur.y : 0;
      const sc = animated ? p : 0;
      holder.rotation.y = -0.3 + mx * 0.45 + sc * 1.6 + (animated ? Math.sin(t * 0.4) * 0.08 : 0);
      holder.rotation.x = my * 0.2 + sc * 0.3;
      holder.rotation.z = animated ? Math.sin(t * 0.7) * 0.035 : 0;
      holder.position.set(mx * 0.18, (animated ? Math.sin(t * 0.9) * 0.09 : 0) + sc * 0.9, 0);
      holder.scale.setScalar((0.9 + 0.1 * e) * (1 - sc * 0.2));
      renderer.render(scene, camera);
    }
    function frame() { raf = requestAnimationFrame(frame); draw(clock.getElapsedTime(), true); }
    function renderOnce() { if (!raf) draw(0, false); }
    function sync() {
      const run = visible && !document.hidden && !reduce.matches;
      if (run && !raf) frame();
      else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    new IntersectionObserver(([en]) => { visible = en.isIntersecting; sync(); }, { threshold: 0 }).observe(stage);
    document.addEventListener('visibilitychange', sync);
    reduce.addEventListener('change', () => { sync(); renderOnce(); });

    resize();
    stage.classList.add('is-live');
    sync();
    renderOnce();
  }

  initScene().catch(fallback);
})();
