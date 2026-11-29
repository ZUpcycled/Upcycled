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

    /* --- Procedural keychain: a realistic LGA-style desktop processor (nickel heat spreader with laser-etched
           text, green substrate, ceramic capacitors, gold contact lands) sandwiched in a machined frame on a keyring.
           Everything is code: extruded shapes, instanced meshes and canvas-drawn textures. No model file needed. --- */
    function buildProcedural() {
      const seg = small ? 6 : 14;
      const TEX = small ? 512 : 1024;
      const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      let seed = 7;
      const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };   // repeatable "random"

      /* Draw a texture on a hidden 2D canvas */
      const tex = (w, h, draw) => {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        draw(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
        return t;
      };

      /* Heat-spreader top: brushed nickel + laser-etched text + data-matrix block */
      const ihsTex = tex(TEX, Math.round(TEX * 0.84), (g, w, h) => {
        g.fillStyle = '#c4c6ca'; g.fillRect(0, 0, w, h);
        const rg = g.createRadialGradient(w * .35, h * .3, 0, w * .5, h * .5, w * .75);
        rg.addColorStop(0, 'rgba(255,255,255,.35)'); rg.addColorStop(1, 'rgba(0,0,0,.18)');
        g.fillStyle = rg; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 1400; i++) {                         // fine horizontal brushing
          g.globalAlpha = 0.05 + rand() * 0.07;
          g.strokeStyle = rand() > 0.5 ? '#ffffff' : '#555a60';
          g.lineWidth = 0.6 + rand() * 1.4;
          const y = rand() * h, x = rand() * w * 0.4;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * (0.4 + rand() * 0.6), y + (rand() - 0.5) * 2); g.stroke();
        }
        g.globalAlpha = 1;
        g.strokeStyle = 'rgba(60,64,70,.55)'; g.lineWidth = w * 0.004;   // inset line
        g.strokeRect(w * .035, h * .04, w * .93, h * .92);
        g.fillStyle = '#464a50'; g.textBaseline = 'alphabetic';
        g.font = `700 ${w * 0.125}px "Space Grotesk", Arial, sans-serif`;
        g.fillText('UPCYCLED', w * .09, h * .34);
        g.font = `500 ${w * 0.04}px "DM Mono", "Courier New", monospace`;
        g.fillText('CORE · RECLAIMED', w * .09, h * .45);
        g.fillText('OBJECT 001 · SR-0001', w * .09, h * .53);
        g.fillText('SECOND LIFE / NEW FORM', w * .09, h * .61);
        g.fillText('© 2026', w * .09, h * .86);
        const cell = w * 0.016, ox = w * .72, oy = h * .66;          // data-matrix style block
        g.fillRect(ox - cell, oy - cell, cell * 16, cell);
        g.fillRect(ox - cell, oy - cell, cell, cell * 16);
        for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) if (rand() > 0.5) g.fillRect(ox + i * cell, oy + j * cell, cell, cell);
        g.fillStyle = '#464a50'; g.beginPath();                      // corner triangle
        g.moveTo(w * .06, h * .08); g.lineTo(w * .13, h * .08); g.lineTo(w * .06, h * .17); g.fill();
      });

      /* Substrate top: green solder mask with faint traces, specks and silkscreen */
      const pcbTex = tex(TEX, Math.round(TEX * 0.84), (g, w, h) => {
        g.fillStyle = '#0e4a33'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 160; i++) {
          g.strokeStyle = `rgba(190,255,220,${0.03 + rand() * 0.05})`; g.lineWidth = 1 + rand() * 2;
          g.beginPath(); const x = rand() * w, y = rand() * h; g.moveTo(x, y);
          g.lineTo(x + (rand() - 0.5) * w * 0.3, y); g.lineTo(x + (rand() - 0.5) * w * 0.3, y + (rand() - 0.5) * h * 0.2); g.stroke();
        }
        for (let i = 0; i < 4500; i++) { g.fillStyle = `rgba(${rand() > .5 ? '255,255,255' : '0,0,0'},${rand() * 0.09})`; g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2); }
        g.strokeStyle = 'rgba(235,240,225,.6)'; g.lineWidth = 3;
        g.strokeRect(w * .02, h * .03, w * .96, h * .94);
        g.fillStyle = '#d8b24a';
        [[.045, .06], [.955, .06], [.045, .94], [.955, .94]].forEach(([px, py]) => g.fillRect(w * px - 8, h * py - 8, 16, 16));
      });

      const frameMat = new THREE.MeshStandardMaterial({ color: 0xc2c5cb, metalness: 0.9, roughness: 0.42 });
      const darkSteel = new THREE.MeshStandardMaterial({ color: 0x25262a, metalness: 0.9, roughness: 0.4 });
      const nickel = new THREE.MeshStandardMaterial({ color: 0xe2e4e8, metalness: 0.9, roughness: 0.3 });
      const ringMat = new THREE.MeshStandardMaterial({ color: 0xdcdde0, metalness: 1, roughness: 0.18 });
      const ihsTopMat = new THREE.MeshStandardMaterial({ map: ihsTex, metalness: 0.8, roughness: 0.38 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.28 });
      const pcbSide = new THREE.MeshStandardMaterial({ color: 0x0d3d2b, metalness: 0.1, roughness: 0.6 });
      const pcbTop = new THREE.MeshStandardMaterial({ map: pcbTex, metalness: 0.05, roughness: 0.55 });
      const capBody = new THREE.MeshStandardMaterial({ color: 0x9a7442, metalness: 0.15, roughness: 0.5 });
      const capEnd = new THREE.MeshStandardMaterial({ color: 0xcfd1d5, metalness: 1, roughness: 0.3 });
      const accent = new THREE.MeshStandardMaterial({ color: 0xA78BFA, emissive: 0xA78BFA, emissiveIntensity: 0.9, roughness: 0.4 });

      const root = new THREE.Group();
      const gFront = new THREE.Group(), gRear = new THREE.Group(), gRing = new THREE.Group(),
            gSub = new THREE.Group(), gCaps = new THREE.Group(), gIhs = new THREE.Group();
      root.add(gFront, gRear, gRing, gSub, gCaps, gIhs);

      const rr = (w, h, r) => {
        const s = new THREE.Shape(), x = -w / 2, y = -h / 2, P = Math.PI;
        s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -P / 2, 0, false);
        s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, P / 2, false);
        s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, P / 2, P, false);
        s.lineTo(x, y + r); s.absarc(x + r, y + r, r, P, P * 1.5, false);
        return s;
      };
      /* A bevelled slab centred on zc */
      const slab = (g, shape, depth, bev, mat, zc, x = 0, y = 0) => {
        const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: seg });
        const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zc - depth / 2); g.add(m); return m;
      };
      const box = (g, w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };

      /* Substrate (the green board) */
      slab(gSub, rr(1.8, 1.5, 0.05), 0.08, 0.004, pcbSide, 0);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(1.79, 1.49), pcbTop); top.position.z = 0.0445; gSub.add(top);
      const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.1, 0); tri.lineTo(0, 0.1); tri.closePath();
      const pin1 = new THREE.Mesh(new THREE.ShapeGeometry(tri), gold); pin1.position.set(-0.8, 0.58, 0.046); gSub.add(pin1);

      /* Gold contact lands on the back, with an empty centre like a real LGA socket chip */
      const lands = [];
      for (let i = 0; i < 25; i++) for (let j = 0; j < 19; j++) {
        const x = (i - 12) * 0.058, y = (j - 9) * 0.058;
        if (Math.abs(x) < 0.3 && Math.abs(y) < 0.2) continue;
        lands.push([x, y]);
      }
      const pads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.04, 0.012), gold, lands.length);
      const o = new THREE.Object3D();
      lands.forEach(([x, y], k) => { o.position.set(x, y, -0.048); o.rotation.set(0, 0, 0); o.updateMatrix(); pads.setMatrixAt(k, o.matrix); });
      pads.frustumCulled = false; gSub.add(pads);
      [[-0.16, 0.08], [0.16, 0.08], [-0.16, -0.08], [0.16, -0.08], [0, 0.1], [0, -0.1]].forEach(([x, y]) => box(gSub, 0.07, 0.04, 0.03, darkSteel, x, y, -0.055));

      /* Ceramic capacitors around the spreader (body + silver end terminals) */
      const spots = [];
      for (let i = 0; i < 9; i++) { const x = -0.44 + i * 0.11; spots.push([x, 0.61, 0], [x, -0.61, 0]); }
      for (let j = 0; j < 8; j++) { const y = -0.4 + j * 0.115; [-0.76, -0.7, 0.7, 0.76].forEach((x) => spots.push([x, y, 1])); }
      const bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.026, 0.024), capBody, spots.length);
      const ends = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.027, 0.026), capEnd, spots.length * 2);
      spots.forEach(([x, y, v], k) => {
        o.rotation.set(0, 0, v ? Math.PI / 2 : 0);
        o.position.set(x, y, 0.0525); o.updateMatrix(); bodies.setMatrixAt(k, o.matrix);
        [-1, 1].forEach((s, q) => {
          const off = new THREE.Vector3(s * 0.0235, 0, 0).applyEuler(o.rotation);
          o.position.set(x + off.x, y + off.y, 0.0525); o.updateMatrix(); ends.setMatrixAt(k * 2 + q, o.matrix);
        });
      });
      bodies.frustumCulled = false; ends.frustumCulled = false; gCaps.add(bodies, ends);

      /* Nickel heat spreader: wide base plate, raised top plate, laser-etched face */
      slab(gIhs, rr(1.3, 1.12, 0.09), 0.03, 0.006, nickel, 0.055);
      slab(gIhs, rr(1.16, 0.98, 0.08), 0.05, 0.012, nickel, 0.095);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.96), ihsTopMat); face.position.z = 0.1345; gIhs.add(face);
      box(gIhs, 0.05, 0.05, 0.004, accent, 0.5, -0.4, 0.137);

      /* Front bezel + rear plate hold the processor like a sandwich; each has a tab with an eyelet */
      const eyeHole = () => { const p = new THREE.Path(); p.absarc(0, 0.12, 0.15, 0, Math.PI * 2, true); return p; };
      const bezel = rr(2.1, 1.8, 0.14); bezel.holes.push(rr(1.62, 1.32, 0.06));
      slab(gFront, bezel, 0.10, 0.015, frameMat, 0.09);
      const tabF = rr(0.74, 0.62, 0.2); tabF.holes.push(eyeHole());
      slab(gFront, tabF, 0.10, 0.015, frameMat, 0.09, 0, 1.12);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {          // four socket-head screws
        const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.026, 18), darkSteel);
        sc.rotation.x = Math.PI / 2; sc.position.set(sx * 0.93, sy * 0.78, 0.168); gFront.add(sc);
        box(gFront, 0.07, 0.012, 0.006, nickel, sx * 0.93, sy * 0.78, 0.184).rotation.z = (sx * sy) * 0.6;
      });
      const rear = rr(2.1, 1.8, 0.14); rear.holes.push(rr(1.6, 1.3, 0.06));
      slab(gRear, rear, 0.10, 0.015, frameMat, -0.09);
      const tabR = rr(0.74, 0.62, 0.2); tabR.holes.push(eyeHole());
      slab(gRear, tabR, 0.10, 0.015, frameMat, -0.09, 0, 1.12);

      /* Polished keyring through both eyelets */
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 14, small ? 40 : 72), ringMat);
      ring.position.set(0, 1.74, 0); ring.rotation.y = Math.PI / 2 - 0.3; gRing.add(ring);

      return { root, parts: { front: gFront, rear: gRear, ring: gRing, sub: gSub, caps: gCaps, ihs: gIhs } };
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

  addEventListener('scroll', () => updateChrome(scrollY), { passive: true });
  updateChrome(scrollY);
  init3D().catch(noGL);
})();
